import {
  ensureActiveSupabaseSession,
  formatSupabaseError,
  supabase,
} from '../lib/supabase';

export const CODLINK_MEDIA_BUCKET = 'codlink-media';
export const EVENTS_MEDIA_BUCKET = 'events';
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
  const { userId, errorMessage } = await ensureActiveSupabaseSession();
  if (!userId) {
    throw new Error(
      errorMessage || 'Inicia sesión para subir archivos a COD LINK.'
    );
  }
  return userId;
}

const IMAGE_EXT_MIME: Record<string, { mime: string; ext: string }> = {
  jpg: { mime: 'image/jpeg', ext: 'jpg' },
  jpeg: { mime: 'image/jpeg', ext: 'jpg' },
  png: { mime: 'image/png', ext: 'png' },
  webp: { mime: 'image/webp', ext: 'webp' },
  gif: { mime: 'image/gif', ext: 'gif' },
  heic: { mime: 'image/heic', ext: 'heic' },
  heif: { mime: 'image/heif', ext: 'heif' },
  avif: { mime: 'image/avif', ext: 'avif' },
  bmp: { mime: 'image/bmp', ext: 'bmp' },
};

function mapStorageUploadError(rawMessage?: string | null): string {
  const msg = (rawMessage ?? '').trim();
  const lower = msg.toLowerCase();
  if (!msg) {
    return 'No se pudo subir la imagen a Supabase Storage (codlink-media).';
  }
  if (lower.includes('bucket not found') || lower.includes('not found')) {
    return 'El bucket de almacenamiento "codlink-media" no existe o no está accesible en Supabase Storage.';
  }
  if (
    lower.includes('row-level security') ||
    lower.includes('unauthorized') ||
    lower.includes('not authorized') ||
    lower.includes('permission') ||
    lower.includes('403')
  ) {
    return 'El almacenamiento de Supabase tiene restricciones de permisos (RLS) para subir tu foto en este momento. Puedes elegir un operador rápido mientras se habilita.';
  }
  if (
    lower.includes('payload too large') ||
    lower.includes('maximum allowed size') ||
    lower.includes('exceeded') ||
    lower.includes('413')
  ) {
    return 'La imagen supera el tamaño máximo permitido por el servidor (5 MB). Prueba con otra foto.';
  }
  if (lower.includes('mime') || lower.includes('content type')) {
    return 'El formato de imagen no está permitido por el bucket de almacenamiento. Usa JPG, PNG o WEBP.';
  }
  return msg;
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
    throw new Error(mapStorageUploadError(error.message));
  }

  const { data } = supabase.storage
    .from(CODLINK_MEDIA_BUCKET)
    .getPublicUrl(params.path);

  const publicUrl = (data?.publicUrl ?? '').trim();
  if (!publicUrl) {
    throw new Error('No se pudo obtener la URL pública de la imagen.');
  }

  if (params.cacheBuster) {
    const sep = publicUrl.includes('?') ? '&' : '?';
    return `${publicUrl}${sep}t=${Date.now()}`;
  }
  return publicUrl;
}

function validateImageFile(file: File): { mime: string; ext: string } {
  const mime = normalizeMime(file.type);
  let ext = IMAGE_MIME_EXT[mime];
  let resolvedMime = mime;

  if (!ext) {
    const fileExt = file.name.split('.').pop()?.trim().toLowerCase() ?? '';
    const fromExt = IMAGE_EXT_MIME[fileExt];
    if (fromExt) {
      ext = fromExt.ext;
      resolvedMime = fromExt.mime;
    }
  }

  if (!ext) {
    throw new Error(
      'Formato de imagen no permitido. Usa JPG, PNG, WEBP o GIF.'
    );
  }
  if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) {
    throw new Error('La imagen debe pesar máximo 5 MB.');
  }
  return { mime: resolvedMime, ext };
}

async function prepareAvatarImageForUpload(file: File): Promise<{
  blob: Blob;
  mime: string;
  ext: string;
}> {
  if (file.size <= 0) {
    throw new Error('El archivo seleccionado está vacío.');
  }

  const rawMime = normalizeMime(file.type);
  const fileExt = file.name.split('.').pop()?.trim().toLowerCase() ?? '';
  const isGif = rawMime === 'image/gif' || fileExt === 'gif';
  if (isGif && file.size <= MAX_MEDIA_BYTES) {
    return { blob: file, mime: 'image/gif', ext: 'gif' };
  }

  // Intentar normalizar y optimizar fotos de cámara/teléfono en cliente
  if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const imageEl = new Image();
        imageEl.onload = () => resolve(imageEl);
        imageEl.onerror = () => reject(new Error('decode_failed'));
        imageEl.src = objectUrl;
      });

      const maxDim = 1024;
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      const shouldOptimize =
        file.size > 1.2 * 1024 * 1024 ||
        srcW > maxDim ||
        srcH > maxDim ||
        !IMAGE_MIME_EXT[rawMime];

      if (shouldOptimize && srcW > 0 && srcH > 0) {
        const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const optimizedBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
          );
          if (
            optimizedBlob &&
            optimizedBlob.size > 0 &&
            optimizedBlob.size <= MAX_MEDIA_BYTES
          ) {
            return { blob: optimizedBlob, mime: 'image/jpeg', ext: 'jpg' };
          }
        }
      }
    } catch {
      // Fall back to direct image validation below
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  if (file.size > 25 * 1024 * 1024) {
    throw new Error('La imagen seleccionada es demasiado pesada (máx. 5 MB).');
  }

  const { mime, ext } = validateImageFile(file);
  if (!IMAGE_MIME_EXT[mime]) {
    throw new Error(
      'Tu navegador no pudo convertir esta imagen. Selecciona una foto JPG, PNG o WEBP.'
    );
  }
  return { blob: file, mime, ext };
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
  const { blob, mime, ext } = await prepareAvatarImageForUpload(file);

  const candidateUploads = [
    {
      path: `avatars/${authUid}/${Date.now()}-${randomSuffix()}.${ext}`,
      upsert: false,
      cacheBuster: false,
    },
    {
      path: `avatars/${authUid}.${ext}`,
      upsert: true,
      cacheBuster: true,
    },
    {
      path: `avatars/${authUid}`,
      upsert: true,
      cacheBuster: true,
    },
  ];

  let lastError: Error | null = null;
  for (const candidate of candidateUploads) {
    try {
      return await uploadToCodlinkBucket({
        path: candidate.path,
        file: blob,
        contentType: mime,
        upsert: candidate.upsert,
        cacheBuster: candidate.cacheBuster,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      lastError = err instanceof Error ? err : new Error(msg);
      const isRlsOrPermission =
        /restricciones de permisos|rls|row-level security|403|unauthorized/i.test(
          msg
        );
      if (!isRlsOrPermission) {
        throw lastError;
      }
    }
  }

  throw (
    lastError ??
    new Error('No se pudo subir la foto de perfil a Supabase Storage.')
  );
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

export async function uploadSquadCoverMedia(
  file: File
): Promise<{ url: string; source: 'supabase' | 'local' }> {
  const { mime, ext } = validateImageFile(file);
  try {
    const authUid = await requireAuthenticatedUserId();
    const path = `squads/${authUid}/${Date.now()}-${randomSuffix()}.${ext}`;
    const url = await uploadToCodlinkBucket({
      path,
      file,
      contentType: mime,
      upsert: false,
    });
    return { url, source: 'supabase' };
  } catch {
    const dataUrl = await readFileAsDataUrl(file);
    return { url: dataUrl, source: 'local' };
  }
}

const MAX_EVENT_COVER_RAW_BYTES = 25 * 1024 * 1024; // 25 MB antes de comprimir
const TARGET_EVENT_COVER_MAX_BYTES = 400 * 1024; // < 400 KB
const EVENT_COVER_MAX_WIDTH = 1200;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('FileReader_unavailable'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.length > 0) {
        resolve(reader.result);
      } else {
        reject(new Error('empty_data_url'));
      }
    };
    reader.onerror = () => reject(new Error('file_read_error'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image_decode_failed'));
    img.src = src;
  });
}

function encodeCanvasBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    } catch {
      resolve(null);
    }
  });
}

function validateRawImageSelection(
  file: File,
  maxBytes: number,
  maxLabel: string
): { mime: string; ext: string } {
  if (!file || file.size <= 0) {
    throw new Error('El archivo seleccionado está vacío.');
  }

  const mime = normalizeMime(file.type);
  let ext = IMAGE_MIME_EXT[mime];
  let resolvedMime = mime;

  if (!ext) {
    const fileExt = file.name.split('.').pop()?.trim().toLowerCase() ?? '';
    const fromExt = IMAGE_EXT_MIME[fileExt];
    if (fromExt) {
      ext = fromExt.ext;
      resolvedMime = fromExt.mime;
    } else if (mime.startsWith('image/')) {
      ext = mime.replace('image/', '') || 'jpg';
      resolvedMime = mime;
    }
  }

  if (!ext) {
    throw new Error(
      'Formato de imagen no permitido. Usa una foto o imagen de tu galería.'
    );
  }
  if (file.size > maxBytes) {
    throw new Error(`La imagen supera el máximo permitido (${maxLabel}).`);
  }
  return { mime: resolvedMime, ext };
}

export function validateEventCoverFile(file: File): {
  mime: string;
  ext: string;
} {
  return validateRawImageSelection(file, MAX_EVENT_COVER_RAW_BYTES, '25 MB');
}

async function prepareEventCoverForUpload(file: File): Promise<{
  blob: Blob;
  mime: string;
  ext: string;
}> {
  const { mime: initialMime, ext: initialExt } = validateEventCoverFile(file);

  if (
    typeof document === 'undefined' ||
    typeof Image === 'undefined'
  ) {
    if (file.size < TARGET_EVENT_COVER_MAX_BYTES && IMAGE_MIME_EXT[initialMime]) {
      return { blob: file, mime: initialMime, ext: initialExt };
    }
    throw new Error(
      'Tu navegador no permite optimizar la imagen antes de subirla.'
    );
  }

  let objectUrl: string | null = null;
  let drawSource: HTMLImageElement | ImageBitmap;
  let srcW = 0;
  let srcH = 0;

  try {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const img = await loadImageElement(dataUrl);
      drawSource = img;
      srcW = img.naturalWidth || img.width;
      srcH = img.naturalHeight || img.height;
    } catch {
      try {
        objectUrl = URL.createObjectURL(file);
        const img = await loadImageElement(objectUrl);
        drawSource = img;
        srcW = img.naturalWidth || img.width;
        srcH = img.naturalHeight || img.height;
      } catch {
        if (typeof createImageBitmap === 'function') {
          const bitmap = await createImageBitmap(file);
          drawSource = bitmap;
          srcW = bitmap.width;
          srcH = bitmap.height;
        } else {
          throw new Error('image_decode_failed');
        }
      } finally {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
          objectUrl = null;
        }
      }
    }
  } catch {
    throw new Error('image_decode_failed');
  }

  if (srcW <= 0 || srcH <= 0) {
    if ('close' in drawSource && typeof drawSource.close === 'function') {
      drawSource.close();
    }
    throw new Error('image_decode_failed');
  }

  const maxWidths = [EVENT_COVER_MAX_WIDTH, 1000, 840, 720, 600];
  const qualities = [0.82, 0.72, 0.62, 0.5, 0.4];
  const preferredFormats: Array<{ mime: string; ext: string }> = [
    { mime: 'image/webp', ext: 'webp' },
    { mime: 'image/jpeg', ext: 'jpg' },
  ];

  let smallestFallback: { blob: Blob; mime: string; ext: string } | null = null;

  try {
    for (const maxW of maxWidths) {
      const scale = srcW > maxW ? maxW / srcW : 1;
      const targetW = Math.max(1, Math.round(srcW * scale));
      const targetH = Math.max(1, Math.round(srcH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('No se pudo inicializar el lienzo de compresión.');
      }

      ctx.fillStyle = '#0B0D10';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(drawSource, 0, 0, targetW, targetH);

      for (const quality of qualities) {
        const candidates: Array<{ blob: Blob; mime: string; ext: string }> = [];

        for (const fmt of preferredFormats) {
          const blob = await encodeCanvasBlob(canvas, fmt.mime, quality);
          if (blob && blob.size > 0 && blob.type === fmt.mime) {
            candidates.push({ blob, mime: fmt.mime, ext: fmt.ext });
          }
        }

        candidates.sort((a, b) => a.blob.size - b.blob.size);

        if (candidates.length > 0) {
          const best = candidates[0];
          if (!smallestFallback || best.blob.size < smallestFallback.blob.size) {
            smallestFallback = best;
          }
          if (best.blob.size < TARGET_EVENT_COVER_MAX_BYTES) {
            return best;
          }
        }
      }
    }

    if (smallestFallback && smallestFallback.blob.size < TARGET_EVENT_COVER_MAX_BYTES) {
      return smallestFallback;
    }

    throw new Error(
      'No se pudo comprimir el flyer por debajo de 400 KB. Prueba con otra imagen.'
    );
  } finally {
    if ('close' in drawSource && typeof drawSource.close === 'function') {
      drawSource.close();
    }
  }
}

export async function uploadEventCoverMedia(file: File): Promise<string> {
  const authUid = await requireAuthenticatedUserId();
  const { blob, mime, ext } = await prepareEventCoverForUpload(file);
  const filePath = `${authUid}/${Date.now()}-${randomSuffix()}.${ext}`;

  try {
    const { error } = await supabase.storage
      .from(EVENTS_MEDIA_BUCKET)
      .upload(filePath, blob, {
        contentType: mime,
        upsert: false,
        cacheControl: '3600',
      });

    if (error) {
      throw new Error(formatSupabaseError(error));
    }

    const { data } = supabase.storage
      .from(EVENTS_MEDIA_BUCKET)
      .getPublicUrl(filePath);

    const publicUrl = (data?.publicUrl ?? '').trim();
    if (!publicUrl) {
      throw new Error(
        'No se pudo obtener getPublicUrl() de la imagen en Storage.'
      );
    }

    return publicUrl;
  } catch (err) {
    throw new Error(formatSupabaseError(err));
  }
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

function extractStorageBucketAndPath(
  publicUrl?: string | null
): { bucket: string; path: string } | null {
  const raw = (publicUrl ?? '').trim();
  if (!raw) return null;
  for (const bucket of [EVENTS_MEDIA_BUCKET, CODLINK_MEDIA_BUCKET]) {
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = raw.indexOf(marker);
    if (idx === -1) continue;
    const afterMarker = raw.slice(idx + marker.length).split('?')[0].split('#')[0];
    if (!afterMarker) continue;
    try {
      return { bucket, path: decodeURIComponent(afterMarker) };
    } catch {
      return { bucket, path: afterMarker };
    }
  }
  return null;
}

export function extractCodlinkMediaPath(publicUrl?: string | null): string | null {
  return extractStorageBucketAndPath(publicUrl)?.path ?? null;
}

export async function deleteMediaFromCodlinkBucket(
  publicUrl?: string | null
): Promise<void> {
  const target = extractStorageBucketAndPath(publicUrl);
  if (!target) return;
  try {
    await supabase.storage.from(target.bucket).remove([target.path]);
  } catch {
    // ignore optional storage cleanup errors
  }
}

