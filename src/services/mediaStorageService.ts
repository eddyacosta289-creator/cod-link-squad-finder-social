import { supabase } from '../lib/supabase';

export const CODLINK_MEDIA_BUCKET = 'codlink-media';
const MAX_MEDIA_BYTES = 5 * 1024 * 1024; // 5 MB

const IMAGE_MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const AUDIO_MIME_EXT: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/aac': 'aac',
};

const MAX_CREATOR_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

const VIDEO_MIME_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/ogg': 'ogv',
};

function normalizeMime(rawType: string | undefined | null): string {
  return (rawType ?? '').split(';')[0].trim().toLowerCase();
}

function randomSuffix(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0].toString(36);
  }
  return Math.random().toString(36).slice(2, 8);
}

async function requireAuthenticatedUserId(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const uid = session?.user?.id;
  if (!uid) {
    throw new Error('Inicia sesión para subir archivos a COD LINK.');
  }
  return uid;
}

async function uploadToCodlinkBucket(params: {
  path: string;
  file: Blob;
  contentType: string;
  upsert: boolean;
  cacheBuster?: boolean;
}): Promise<string> {
  const { error } = await supabase.storage
    .from(CODLINK_MEDIA_BUCKET)
    .upload(params.path, params.file, {
      contentType: params.contentType,
      upsert: params.upsert,
      cacheControl: '3600',
    });

  if (error) {
    throw new Error(
      error.message ||
        'No se pudo subir el archivo a Supabase Storage (codlink-media).'
    );
  }

  const { data } = supabase.storage
    .from(CODLINK_MEDIA_BUCKET)
    .getPublicUrl(params.path);

  const publicUrl = (data?.publicUrl ?? '').trim();
  if (!publicUrl) {
    throw new Error('No se pudo obtener la URL pública del archivo.');
  }

  if (params.cacheBuster) {
    const sep = publicUrl.includes('?') ? '&' : '?';
    return `${publicUrl}${sep}t=${Date.now()}`;
  }
  return publicUrl;
}

function validateImageFile(file: File): { mime: string; ext: string } {
  const mime = normalizeMime(file.type);
  const ext = IMAGE_MIME_EXT[mime];
  if (!ext) {
    throw new Error(
      'Formato de imagen no permitido. Usa JPG, PNG, WEBP o GIF.'
    );
  }
  if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) {
    throw new Error('La imagen debe pesar máximo 5 MB.');
  }
  return { mime, ext };
}

function validateAudioBlob(blob: Blob): { mime: string; ext: string } {
  const rawMime = normalizeMime(blob.type);
  const mime = rawMime && AUDIO_MIME_EXT[rawMime] ? rawMime : 'audio/webm';
  const ext = AUDIO_MIME_EXT[mime] ?? 'webm';
  if (blob.size <= 0 || blob.size > MAX_MEDIA_BYTES) {
    throw new Error('La nota de voz debe pesar máximo 5 MB.');
  }
  return { mime, ext };
}

export async function uploadAvatarMedia(file: File): Promise<string> {
  const authUid = await requireAuthenticatedUserId();
  const { mime } = validateImageFile(file);
  return uploadToCodlinkBucket({
    path: `avatars/${authUid}`,
    file,
    contentType: mime,
    upsert: true,
    cacheBuster: true,
  });
}

export async function uploadPostImageMedia(file: File): Promise<string> {
  const authUid = await requireAuthenticatedUserId();
  const { mime, ext } = validateImageFile(file);
  const path = `posts/${authUid}/${Date.now()}-${randomSuffix()}.${ext}`;
  return uploadToCodlinkBucket({
    path,
    file,
    contentType: mime,
    upsert: false,
  });
}

export async function uploadArmoryImageMedia(file: File): Promise<string> {
  const authUid = await requireAuthenticatedUserId();
  const { mime, ext } = validateImageFile(file);
  const path = `posts/${authUid}/armory-${Date.now()}-${randomSuffix()}.${ext}`;
  return uploadToCodlinkBucket({
    path,
    file,
    contentType: mime,
    upsert: false,
  });
}

export async function uploadChatImageMedia(file: File): Promise<string> {
  const authUid = await requireAuthenticatedUserId();
  const { mime, ext } = validateImageFile(file);
  const path = `chat-images/${authUid}/${Date.now()}-${randomSuffix()}.${ext}`;
  return uploadToCodlinkBucket({
    path,
    file,
    contentType: mime,
    upsert: false,
  });
}

export function validatePaymentReceiptFile(file: File): void {
  validateImageFile(file);
}

export async function uploadPaymentReceiptMedia(file: File): Promise<string> {
  const authUid = await requireAuthenticatedUserId();
  const { mime, ext } = validateImageFile(file);
  const path = `payment-receipts/${authUid}/${Date.now()}-${randomSuffix()}.${ext}`;
  const url = await uploadToCodlinkBucket({
    path,
    file,
    contentType: mime,
    upsert: false,
  });
  if (!url.startsWith('https://') && !url.startsWith('http://')) {
    throw new Error('URL de comprobante inválida.');
  }
  return url;
}

export async function uploadVoiceNoteMedia(blob: Blob): Promise<string> {
  const authUid = await requireAuthenticatedUserId();
  const { mime, ext } = validateAudioBlob(blob);
  const path = `voice-notes/${authUid}/${Date.now()}-${randomSuffix()}.${ext}`;
  return uploadToCodlinkBucket({
    path,
    file: blob,
    contentType: mime,
    upsert: false,
  });
}

export function validateCreatorVideoFile(file: File): {
  mime: string;
  ext: string;
} {
  const mime = normalizeMime(file.type);
  let ext = VIDEO_MIME_EXT[mime];
  if (!ext) {
    const fileExt = file.name.split('.').pop()?.trim().toLowerCase() ?? '';
    if (fileExt === 'mp4' || fileExt === 'webm' || fileExt === 'mov' || fileExt === 'ogv') {
      ext = fileExt;
    }
  }
  if (!ext) {
    throw new Error(
      'Formato de video no permitido. Usa MP4, WEBM, MOV u OGV.'
    );
  }
  if (file.size <= 0 || file.size > MAX_CREATOR_VIDEO_BYTES) {
    throw new Error('El video debe pesar máximo 50 MB.');
  }
  return {
    mime: mime || (ext === 'mov' ? 'video/quicktime' : `video/${ext}`),
    ext,
  };
}

export async function uploadCreatorVideoMedia(file: File): Promise<string> {
  const authUid = await requireAuthenticatedUserId();
  const { mime, ext } = validateCreatorVideoFile(file);
  const path = `creator-videos/${authUid}/${Date.now()}-${randomSuffix()}.${ext}`;
  return uploadToCodlinkBucket({
    path,
    file,
    contentType: mime,
    upsert: false,
  });
}

export function extractCodlinkMediaPath(publicUrl?: string | null): string | null {
  const raw = (publicUrl ?? '').trim();
  if (!raw) return null;
  const marker = `/storage/v1/object/public/${CODLINK_MEDIA_BUCKET}/`;
  const idx = raw.indexOf(marker);
  if (idx === -1) return null;
  const afterMarker = raw.slice(idx + marker.length).split('?')[0].split('#')[0];
  if (!afterMarker) return null;
  try {
    return decodeURIComponent(afterMarker);
  } catch {
    return afterMarker;
  }
}

export async function deleteMediaFromCodlinkBucket(
  publicUrl?: string | null
): Promise<void> {
  const path = extractCodlinkMediaPath(publicUrl);
  if (!path) return;
  try {
    await supabase.storage.from(CODLINK_MEDIA_BUCKET).remove([path]);
  } catch {
    // ignore optional storage cleanup errors
  }
}

