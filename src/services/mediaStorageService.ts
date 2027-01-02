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

function isNetworkFetchError(errOrMessage: unknown): boolean {
  const msg =
    errOrMessage instanceof Error
      ? errOrMessage.message
      : typeof errOrMessage === 'string'
      ? errOrMessage
      : formatSupabaseError(errOrMessage);
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('fetch failed') ||
    lower.includes('err_network')
  );
}

function mapStorageUploadError(
  rawMessage?: string | null,
  context?: { bucket?: string; path?: string }
): string {
  const msg = (rawMessage ?? '').trim();
  const lower = msg.toLowerCase();
  const bucketLabel = context?.bucket || CODLINK_MEDIA_BUCKET;
  const pathPrefix = context?.path
    ? context.path.split('/').slice(0, 2).join('/')
    : '';
  const targetLabel = pathPrefix
    ? `"${bucketLabel}" (${pathPrefix}/...)`
    : `"${bucketLabel}"`;

  if (!msg) {
    return `No se pudo subir la imagen a Supabase Storage (${targetLabel}).`;
  }
  if (isNetworkFetchError(msg)) {
    return `Error de red al subir la imagen a ${targetLabel}. Revisa tu conexión a internet o si tu red/navegador bloquea la subida a Supabase Storage. Detalle: ${msg}.`;
  }
  if (lower.includes('bucket not found') || lower.includes('not found')) {
    return `El bucket de almacenamiento ${targetLabel} no existe o no está accesible en Supabase Storage.`;
  }
  if (lower.includes('jwt') || lower.includes('token') || lower.includes('401')) {
    return `Tu sesión de Supabase expiró o no es válida para subir la imagen a ${targetLabel}. Vuelve a iniciar sesión. Detalle: ${msg}.`;
  }
  if (
    lower.includes('row-level security') ||
    lower.includes('unauthorized') ||
    lower.includes('not authorized') ||
    lower.includes('permission') ||
    lower.includes('403')
  ) {
    return `Permisos insuficientes (RLS) para subir la imagen a ${targetLabel}. Detalle: ${msg}.`;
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
    return 'El formato de imagen no está permitido por el bucket de almacenamiento. Usa JPG, PNG, WEBP o GIF.';
  }
  return `No se pudo subir la imagen a ${targetLabel}. Detalle: ${msg}`;
}

async function uploadToCodlinkBucket(params: {
  path: string;
  file: Blob;
  contentType: string;
  upsert: boolean;
  cacheBuster?: boolean;
}): Promise<string> {
  let uploadError: unknown = null;
  try {
    const { error } = await supabase.storage
      .from(CODLINK_MEDIA_BUCKET)
      .upload(params.path, params.file, {
        contentType: params.contentType,
        upsert: params.upsert,
        cacheControl: '3600',
      });
    uploadError = error ?? null;
  } catch (thrown) {
    uploadError = thrown;
  }

  if (uploadError) {
    throw new Error(
      mapStorageUploadError(formatSupabaseError(uploadError), {
        bucket: CODLINK_MEDIA_BUCKET,
        path: params.path,
      })
    );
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

function extractReadableStorageError(err: unknown): string {
  const parts: string[] = [];
  let message = '';
  let name = '';
  let status = '';
  let code = '';

  if (err && typeof err === 'object') {
    const obj = err as {
      name?: unknown;
      message?: unknown;
      error_description?: unknown;
      error?: unknown;
      status?: unknown;
      statusCode?: unknown;
      code?: unknown;
    };
    if (typeof obj.name === 'string' && obj.name.trim()) {
      name = obj.name.trim();
    }
    const rawStatus = obj.status ?? obj.statusCode;
    if (rawStatus !== undefined && rawStatus !== null && String(rawStatus).trim()) {
      status = String(rawStatus).trim();
    }
    if (typeof obj.code === 'string' && obj.code.trim()) {
      code = obj.code.trim();
    }
    if (typeof obj.message === 'string' && obj.message.trim()) {
      message = obj.message.trim();
    } else if (
      typeof obj.error_description === 'string' &&
      obj.error_description.trim()
    ) {
      message = obj.error_description.trim();
    } else if (typeof obj.error === 'string' && obj.error.trim()) {
      message = obj.error.trim();
    }
  } else if (typeof err === 'string' && err.trim()) {
    message = err.trim();
  }

  if (!message) {
    message = formatSupabaseError(err);
  }

  const metaParts: string[] = [];
  if (status) metaParts.push(`status: ${status}`);
  if (code && code !== status) metaParts.push(`code: ${code}`);
  if (name && name !== 'Error' && !message.includes(name)) {
    metaParts.push(name);
  }

  if (metaParts.length > 0) {
    parts.push(`[${metaParts.join(' · ')}]`);
  }
  parts.push(message);

  if (isNetworkFetchError(message)) {
    const onlineLabel =
      typeof navigator !== 'undefined'
        ? navigator.onLine
          ? 'red activa'
          : 'sin conexión'
        : 'estado de red desconocido';
    parts.push(`(${onlineLabel} · revisa bloqueo de red, VPN o CORS de Storage)`);
  }

  return parts.join(' ');
}

function sanitizeStorageFileName(rawName: string | undefined, fallbackExt: string): string {
  const base = (rawName ?? '').trim();
  if (!base) {
    return `imagen.${fallbackExt}`;
  }
  const cleaned = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) {
    return `imagen.${fallbackExt}`;
  }
  return cleaned;
}

async function readFileBytesSafely(file: File): Promise<Uint8Array<ArrayBuffer>> {
  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch (readErr) {
    const errObj = readErr as { name?: string; message?: string } | null;
    const detail = [errObj?.name, errObj?.message].filter(Boolean).join(': ');
    throw new Error(
      `No se pudo leer la imagen desde el dispositivo (posible referencia content:// expirada en Android). Vuelve a seleccionarla.${
        detail ? ` Detalle: ${detail}` : ''
      }`
    );
  }
  if (!buffer || buffer.byteLength <= 0) {
    throw new Error(
      'El archivo de imagen está vacío o corrupto (0 bytes). Vuelve a elegir otra foto.'
    );
  }
  return new Uint8Array(buffer);
}

export async function materializeImageFileInMemory(file: File): Promise<File> {
  if (!file) {
    throw new Error('No hay ningún archivo de imagen seleccionado.');
  }
  const rawFileType = (file.type ?? '').trim();
  const normalizedMime = normalizeMime(rawFileType);
  const fileExt = (file.name || '').split('.').pop()?.trim().toLowerCase() ?? '';
  const fromExt = IMAGE_EXT_MIME[fileExt];
  const resolvedType =
    rawFileType || fromExt?.mime || (normalizedMime.startsWith('image/') ? normalizedMime : 'image/jpeg');
  const bytes = await readFileBytesSafely(file);
  const safeName = sanitizeStorageFileName(file.name, fromExt?.ext || 'jpg');
  return new File([bytes], safeName, {
    type: resolvedType,
    lastModified: file.lastModified || Date.now(),
  });
}

async function prepareChatImageForUpload(file: File): Promise<{
  bytes: Uint8Array<ArrayBuffer>;
  blob: Blob;
  contentType: string;
  fileName: string;
}> {
  if (!file) {
    throw new Error('No hay ninguna imagen pendiente para subir.');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error(
      'La imagen seleccionada es demasiado grande (máximo 20 MB antes de comprimir).'
    );
  }

  const rawFileType = (file.type ?? '').trim();
  const normalizedMime = normalizeMime(rawFileType);
  const fileExt = (file.name || '').split('.').pop()?.trim().toLowerCase() ?? '';
  const fromExt = IMAGE_EXT_MIME[fileExt];
  const fallbackExt = IMAGE_MIME_EXT[normalizedMime] || fromExt?.ext || 'jpg';
  const inferredMime = IMAGE_MIME_EXT[normalizedMime]
    ? rawFileType || normalizedMime
    : fromExt?.mime || (normalizedMime.startsWith('image/') ? rawFileType : '');

  if (!inferredMime && !fromExt) {
    throw new Error(
      'Formato de imagen no permitido. Usa JPG, PNG, WEBP o GIF.'
    );
  }

  const safeFileName = sanitizeStorageFileName(file.name, fallbackExt);
  // Materializar en memoria primero para evitar rutas content:// sin resolver o archivos vacíos en Android
  const sourceBytes = await readFileBytesSafely(file);
  const sourceContentType = rawFileType || inferredMime || 'image/jpeg';
  const sourceBlob = new Blob([sourceBytes], { type: sourceContentType });

  // Para fotos normales (<= 5 MB y formato estándar), subir Blob válido en memoria
  const isStandardChatImage = Boolean(IMAGE_MIME_EXT[normalizedMime]);
  if (isStandardChatImage && sourceBytes.byteLength <= MAX_MEDIA_BYTES) {
    return {
      bytes: sourceBytes,
      blob: sourceBlob,
      contentType: sourceContentType,
      fileName: safeFileName,
    };
  }

  // GIFs animados: validar límite sin recodificar
  const isGif = normalizedMime === 'image/gif' || fileExt === 'gif';
  if (isGif) {
    if (sourceBytes.byteLength > MAX_MEDIA_BYTES) {
      throw new Error('El GIF debe pesar máximo 5 MB.');
    }
    return {
      bytes: sourceBytes,
      blob: new Blob([sourceBytes], { type: rawFileType || 'image/gif' }),
      contentType: rawFileType || 'image/gif',
      fileName: safeFileName,
    };
  }

  // Solo comprimir/convertir si supera 5 MB o tiene formato móvil no estándar (ej. HEIC)
  if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
    const objectUrl = URL.createObjectURL(sourceBlob);
    try {
      const img = await loadImageElement(objectUrl);
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      const maxDim = 1600;
      if (srcW > 0 && srcH > 0) {
        const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const qualitySteps = [0.85, 0.72, 0.58];
          for (const q of qualitySteps) {
            const compressed = await encodeCanvasBlob(canvas, 'image/jpeg', q);
            if (
              compressed &&
              compressed.size > 0 &&
              compressed.size <= MAX_MEDIA_BYTES
            ) {
              const compressedBytes = new Uint8Array(await compressed.arrayBuffer());
              const baseNoExt = safeFileName.replace(/\.[^.]+$/, '') || 'imagen';
              return {
                bytes: compressedBytes,
                blob: new Blob([compressedBytes], { type: 'image/jpeg' }),
                contentType: 'image/jpeg',
                fileName: `${baseNoExt}.jpg`,
              };
            }
          }
        }
      }
    } catch {
      // Continuar con los bytes originales en memoria si no se pudo decodificar en canvas
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  if (sourceBytes.byteLength > MAX_MEDIA_BYTES) {
    throw new Error('La imagen debe pesar máximo 5 MB.');
  }

  return {
    bytes: sourceBytes,
    blob: sourceBlob,
    contentType: sourceContentType,
    fileName: safeFileName,
  };
}

export async function uploadChatImageMedia(file: File): Promise<string> {
  // Verificar sesión activa + access_token válido antes de intentar subir
  const { session, userId, errorMessage } = await ensureActiveSupabaseSession();
  if (!userId || !session?.access_token) {
    const authErr = new Error(
      `[status: 401] ${errorMessage || 'Tu sesión no está activa. Vuelve a iniciar sesión para subir imágenes.'}`
    );
    console.error('[chat-images] Sesión inactiva al intentar subir foto:', {
      hasSession: Boolean(session),
      hasAccessToken: Boolean(session?.access_token),
      userId,
      errorMessage,
    });
    throw authErr;
  }

  const { bytes, blob, contentType, fileName } = await prepareChatImageForUpload(file);
  // Ruta estrictamente en bucket público codlink-media (sin tocar payment-receipts ni RLS)
  const path = `chat-images/${userId}/${Date.now()}_${fileName}`;

  const tryUpload = async (
    uploadPath: string,
    body: Blob | Uint8Array<ArrayBuffer>,
    mode: 'blob-formdata' | 'raw-bytes'
  ): Promise<string> => {
    const { error } = await supabase.storage
      .from(CODLINK_MEDIA_BUCKET)
      .upload(uploadPath, body, {
        upsert: false,
        contentType,
      });

    if (error) {
      console.error(`[chat-images] Storage upload error (${mode}):`, {
        bucket: CODLINK_MEDIA_BUCKET,
        path: uploadPath,
        contentType,
        byteLength: bytes.byteLength,
        name: (error as { name?: string }).name,
        status: (error as { status?: number; statusCode?: string }).status ??
          (error as { statusCode?: string }).statusCode,
        message: error.message,
        error,
      });
      throw error;
    }

    const { data } = supabase.storage
      .from(CODLINK_MEDIA_BUCKET)
      .getPublicUrl(uploadPath);

    const publicUrl = (data?.publicUrl ?? '').trim();
    if (!publicUrl) {
      throw new Error('No se pudo obtener la URL pública de la imagen.');
    }

    return publicUrl;
  };

  try {
    return await tryUpload(path, blob, 'blob-formdata');
  } catch (firstErr) {
    // Reintentar con Uint8Array binario directo si Android/WebView falló con FormData ("Failed to fetch")
    if (isNetworkFetchError(firstErr)) {
      console.warn(
        '[chat-images] Reintentando subida como bytes binarios sin FormData tras error de red:',
        firstErr
      );
      const retryPath = `chat-images/${userId}/${Date.now()}_${fileName}`;
      try {
        return await tryUpload(retryPath, bytes, 'raw-bytes');
      } catch (retryErr) {
        console.error('[chat-images] Error completo al subir imagen (reintento raw-bytes):', {
          bucket: CODLINK_MEDIA_BUCKET,
          path: retryPath,
          contentType,
          fileName: file.name,
          fileType: file.type,
          byteLength: bytes.byteLength,
          online: typeof navigator !== 'undefined' ? navigator.onLine : undefined,
          error: retryErr,
        });
        throw new Error(extractReadableStorageError(retryErr));
      }
    }

    console.error('[chat-images] Error completo al subir imagen a codlink-media:', {
      bucket: CODLINK_MEDIA_BUCKET,
      path,
      contentType,
      fileName: file.name,
      fileType: file.type,
      byteLength: bytes.byteLength,
      online: typeof navigator !== 'undefined' ? navigator.onLine : undefined,
      error: firstErr,
    });
    throw new Error(extractReadableStorageError(firstErr));
  }
}

export const PAYMENT_RECEIPTS_BUCKET = 'payment-receipts';
export const PRIVATE_RECEIPT_PREFIX = 'private-storage://payment-receipts/';
const SIGNED_RECEIPT_TTL_SECONDS = 3600; // 1 hora
const SIGNED_RECEIPT_CACHE_TTL_MS = 50 * 60 * 1000; // 50 minutos
const SIGNED_URL_CACHE = new Map<string, { url: string; expiresAt: number }>();

const PRIVATE_BUCKET_URL_MARKERS = [
  `/storage/v1/object/public/${PAYMENT_RECEIPTS_BUCKET}/`,
  `/storage/v1/object/authenticated/${PAYMENT_RECEIPTS_BUCKET}/`,
  `/storage/v1/object/sign/${PAYMENT_RECEIPTS_BUCKET}/`,
];

const BARE_RECEIPT_PATH_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[a-zA-Z0-9._-]+$/i;

function isSafeStorageObjectPath(objectPath: string): boolean {
  const clean = objectPath.trim();
  if (!clean || clean.startsWith('/') || clean.includes('..') || clean.includes('\\')) {
    return false;
  }
  return /^[a-zA-Z0-9._/-]+$/.test(clean);
}

function extractPrivateReceiptPath(raw: string | null | undefined): string | null {
  const clean = (raw ?? '').trim();
  if (!clean) return null;

  if (clean.startsWith(PRIVATE_RECEIPT_PREFIX)) {
    const tail = clean.slice(PRIVATE_RECEIPT_PREFIX.length);
    return isSafeStorageObjectPath(tail) ? tail : null;
  }

  for (const marker of PRIVATE_BUCKET_URL_MARKERS) {
    const idx = clean.indexOf(marker);
    if (idx === -1) continue;
    const tail = clean.slice(idx + marker.length).split('?')[0].split('#')[0];
    try {
      const decoded = decodeURIComponent(tail);
      return isSafeStorageObjectPath(decoded) ? decoded : null;
    } catch {
      return null;
    }
  }

  if (BARE_RECEIPT_PATH_REGEX.test(clean) && isSafeStorageObjectPath(clean)) {
    return clean;
  }

  return null;
}

export function isPrivateReceiptUrlRef(raw: string | null | undefined): boolean {
  return extractPrivateReceiptPath(raw) !== null;
}

export async function resolvePaymentReceiptDisplayUrl(
  rawUrl: string | null | undefined
): Promise<string> {
  const clean = (rawUrl ?? '').trim();
  if (!clean) return '';

  // 1. Comprobantes en el bucket privado "payment-receipts" -> Signed URL temporal (3600s)
  const privateObjectPath = extractPrivateReceiptPath(clean);
  if (privateObjectPath) {
    const cacheKey = `${PAYMENT_RECEIPTS_BUCKET}:${privateObjectPath}`;
    const cached = SIGNED_URL_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.url;
    }

    try {
      const { data, error } = await supabase.storage
        .from(PAYMENT_RECEIPTS_BUCKET)
        .createSignedUrl(privateObjectPath, SIGNED_RECEIPT_TTL_SECONDS);
      if (!error && data?.signedUrl) {
        SIGNED_URL_CACHE.set(cacheKey, {
          url: data.signedUrl,
          expiresAt: Date.now() + SIGNED_RECEIPT_CACHE_TTL_MS,
        });
        return data.signedUrl;
      }
    } catch {
      return '';
    }
    return '';
  }

  // 2. Compatibilidad de lectura para comprobantes antiguos con URL pública HTTPS/HTTP guardada
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean;
  }
  return '';
}

export function validatePaymentReceiptFile(file: File): void {
  if (!file || file.size <= 0) {
    throw new Error('La captura seleccionada está vacía.');
  }
  const mime = normalizeMime(file.type);
  const fileExt = file.name.split('.').pop()?.trim().toLowerCase() ?? '';
  const hasKnownExt = Boolean(IMAGE_EXT_MIME[fileExt]);
  const hasKnownMime = Boolean(IMAGE_MIME_EXT[mime]);
  if (!hasKnownMime && !hasKnownExt && !mime.startsWith('image/')) {
    throw new Error('Formato de imagen no permitido. Usa JPG, PNG, WEBP o GIF.');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('La imagen seleccionada es demasiado pesada (máx. 20 MB antes de comprimir).');
  }
}

export interface BufferedReceiptFile {
  /** Copia independiente en memoria (desligada del URI content:// de Android). */
  blob: Blob;
  /** Bytes crudos en memoria para compresión y reintentos binarios. */
  bytes: Uint8Array<ArrayBuffer>;
  /** Vista previa local segura generada desde la copia en memoria (dataURL). */
  previewDataUrl: string;
  /** Nombre original sanitizado para mostrar en la UI. */
  name: string;
  /** MIME resuelto de la imagen. */
  mime: string;
  /** Extensión de archivo resuelta. */
  ext: string;
  /** Tamaño exacto en bytes de la copia en memoria. */
  size: number;
}

const EXPIRED_ANDROID_FILE_MESSAGE =
  'No se pudo leer la imagen porque el permiso temporal del archivo expiró en tu dispositivo (error de galería Android / content://). Por favor, vuelve a seleccionar la captura.';

function isNotReadableFileError(err: unknown): boolean {
  const errObj = err as { name?: string; message?: string } | null;
  const combined = [errObj?.name, errObj?.message, typeof err === 'string' ? err : '']
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return (
    combined.includes('notreadableerror') ||
    combined.includes('not readable') ||
    combined.includes('permission') ||
    combined.includes('could not be read') ||
    combined.includes('content://') ||
    combined.includes('file_read_error') ||
    combined.includes('expired') ||
    combined.includes('expirada')
  );
}

function readBlobAsArrayBufferViaFileReader(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('FileReader_unavailable'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer && reader.result.byteLength > 0) {
        resolve(reader.result);
      } else {
        reject(new Error('empty_array_buffer'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('file_read_error'));
    reader.readAsArrayBuffer(blob);
  });
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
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
    reader.onerror = () => reject(reader.error ?? new Error('file_read_error'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBytes(dataUrl: string): Uint8Array<ArrayBuffer> {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('invalid_data_url');
  }
  const base64 = dataUrl.slice(commaIdx + 1);
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    view[i] = binary.charCodeAt(i);
  }
  return view;
}

function bytesToDataUrl(bytes: Uint8Array, mime: string): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

function resolveReceiptMimeAndExt(file: { name: string; type: string }): {
  mime: string;
  ext: string;
} {
  const rawMime = normalizeMime(file.type);
  if (IMAGE_MIME_EXT[rawMime]) {
    return { mime: rawMime, ext: IMAGE_MIME_EXT[rawMime] };
  }
  const fileExt = (file.name || '').split('.').pop()?.trim().toLowerCase() ?? '';
  const fromExt = IMAGE_EXT_MIME[fileExt];
  if (fromExt) {
    return { mime: fromExt.mime, ext: fromExt.ext };
  }
  if (rawMime.startsWith('image/')) {
    return { mime: rawMime, ext: 'jpg' };
  }
  return { mime: 'image/jpeg', ext: 'jpg' };
}

export async function readReceiptFileAsDataUrl(file: File): Promise<string> {
  const buffered = await materializePaymentReceiptInMemory(file);
  return buffered.previewDataUrl;
}

/**
 * Lee y materializa INMEDIATAMENTE el comprobante en memoria (ArrayBuffer -> Uint8Array -> Blob + dataURL)
 * para evitar el error NotReadableError cuando Android revoca o expira la URI content:// original.
 */
export async function materializePaymentReceiptInMemory(
  file: File
): Promise<BufferedReceiptFile> {
  validatePaymentReceiptFile(file);
  const { mime, ext } = resolveReceiptMimeAndExt(file);
  const safeName = sanitizeStorageFileName(file.name, ext);

  let bytes: Uint8Array<ArrayBuffer> | null = null;
  let previewDataUrl = '';
  let lastReadError: unknown = null;

  // 1. Intento principal: await file.arrayBuffer()
  try {
    const buffer = await file.arrayBuffer();
    if (buffer && buffer.byteLength > 0) {
      bytes = new Uint8Array(buffer.slice(0));
    }
  } catch (err) {
    lastReadError = err;
  }

  // 2. Fallback: FileReader.readAsArrayBuffer()
  if (!bytes || bytes.byteLength <= 0) {
    try {
      const buffer = await readBlobAsArrayBufferViaFileReader(file);
      if (buffer && buffer.byteLength > 0) {
        bytes = new Uint8Array(buffer.slice(0));
      }
    } catch (err) {
      lastReadError = err;
    }
  }

  // 3. Fallback: FileReader.readAsDataURL() -> decodificar a bytes en memoria
  if (!bytes || bytes.byteLength <= 0) {
    try {
      const rawDataUrl = await readBlobAsDataUrl(file);
      const decoded = dataUrlToBytes(rawDataUrl);
      if (decoded.byteLength > 0) {
        bytes = decoded;
        previewDataUrl = rawDataUrl;
      }
    } catch (err) {
      lastReadError = err;
    }
  }

  if (!bytes || bytes.byteLength <= 0) {
    if (isNotReadableFileError(lastReadError)) {
      throw new Error(EXPIRED_ANDROID_FILE_MESSAGE);
    }
    throw new Error(
      'No se pudo copiar la imagen a memoria en este dispositivo. Vuelve a seleccionar otra captura JPG, PNG o WEBP.'
    );
  }

  if (bytes.byteLength > 20 * 1024 * 1024) {
    throw new Error(
      'La imagen seleccionada es demasiado pesada (máx. 20 MB antes de comprimir).'
    );
  }

  const memoryBlob = new Blob([bytes], { type: mime });

  // Generar la vista previa EXCLUSIVAMENTE desde la copia en memoria (nunca desde el File original)
  if (!previewDataUrl) {
    try {
      previewDataUrl = await readBlobAsDataUrl(memoryBlob);
    } catch {
      previewDataUrl = bytesToDataUrl(bytes, mime);
    }
  }

  return {
    blob: memoryBlob,
    bytes,
    previewDataUrl,
    name: safeName,
    mime,
    ext,
    size: bytes.byteLength,
  };
}

function isBufferedReceiptFile(
  input: File | BufferedReceiptFile
): input is BufferedReceiptFile {
  return (
    typeof input === 'object' &&
    input !== null &&
    'bytes' in input &&
    input.bytes instanceof Uint8Array &&
    'blob' in input &&
    input.blob instanceof Blob &&
    'previewDataUrl' in input &&
    typeof input.previewDataUrl === 'string'
  );
}

const RECEIPT_UPLOAD_MAX_ATTEMPTS = 3; // 1 intento inicial + 2 reintentos automáticos
const RECEIPT_UPLOAD_BACKOFF_MS = [650, 1500];
const RECEIPT_DEFAULT_MAX_WIDTH = 1280;
const RECEIPT_DEFAULT_QUALITY = 0.75;

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isRetryableReceiptNetworkError(rawMessage?: string | null): boolean {
  const lower = (rawMessage ?? '').trim().toLowerCase();
  if (!lower) return false;
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network error') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('fetch') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('econnreset') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504') ||
    lower.includes('429')
  );
}

async function prepareReceiptImageForUpload(
  source: BufferedReceiptFile,
  options?: { maxWidth?: number; quality?: number }
): Promise<{
  blob: Blob;
  bytes: Uint8Array<ArrayBuffer>;
  mime: string;
  ext: string;
}> {
  if (!source || !source.bytes || source.bytes.byteLength <= 0) {
    throw new Error(EXPIRED_ANDROID_FILE_MESSAGE);
  }

  const isGif = source.mime === 'image/gif' || source.ext === 'gif';
  if (isGif && source.bytes.byteLength <= 1.2 * 1024 * 1024) {
    return {
      blob: new Blob([source.bytes], { type: 'image/gif' }),
      bytes: source.bytes,
      mime: 'image/gif',
      ext: 'gif',
    };
  }

  const maxWidth = options?.maxWidth ?? RECEIPT_DEFAULT_MAX_WIDTH;
  const quality = options?.quality ?? RECEIPT_DEFAULT_QUALITY;

  // Comprimir siempre en cliente con Canvas → JPEG (calidad 0.75, ancho máx. 1280px)
  // leyendo EXCLUSIVAMENTE desde la copia ya materializada en memoria.
  if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
    let drawSource: HTMLImageElement | ImageBitmap | null = null;
    let srcW = 0;
    let srcH = 0;
    let objectUrl: string | null = null;
    try {
      try {
        const img = await loadImageElement(source.previewDataUrl);
        drawSource = img;
        srcW = img.naturalWidth || img.width;
        srcH = img.naturalHeight || img.height;
      } catch {
        try {
          objectUrl = URL.createObjectURL(source.blob);
          const img = await loadImageElement(objectUrl);
          drawSource = img;
          srcW = img.naturalWidth || img.width;
          srcH = img.naturalHeight || img.height;
        } catch {
          if (typeof createImageBitmap === 'function') {
            const bitmap = await createImageBitmap(source.blob);
            drawSource = bitmap;
            srcW = bitmap.width;
            srcH = bitmap.height;
          }
        }
      }

      if (drawSource && srcW > 0 && srcH > 0) {
        const scale = srcW > maxWidth ? maxWidth / srcW : 1;
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Fondo blanco limpio para capturas PNG con transparencia
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(drawSource, 0, 0, targetW, targetH);

          const compressed = await encodeCanvasBlob(canvas, 'image/jpeg', quality);
          if (compressed && compressed.size > 0 && compressed.size <= MAX_MEDIA_BYTES) {
            const bytes = new Uint8Array(await compressed.arrayBuffer());
            return {
              blob: new Blob([bytes], { type: 'image/jpeg' }),
              bytes,
              mime: 'image/jpeg',
              ext: 'jpg',
            };
          }

          // Segunda pasada más liviana si la captura sigue pesando demasiado
          const smaller = await encodeCanvasBlob(canvas, 'image/jpeg', 0.6);
          if (smaller && smaller.size > 0 && smaller.size <= MAX_MEDIA_BYTES) {
            const bytes = new Uint8Array(await smaller.arrayBuffer());
            return {
              blob: new Blob([bytes], { type: 'image/jpeg' }),
              bytes,
              mime: 'image/jpeg',
              ext: 'jpg',
            };
          }
        }
      }
    } catch {
      // Fallback a los bytes ya materializados en memoria si Canvas no pudo decodificar
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (drawSource && 'close' in drawSource && typeof drawSource.close === 'function') {
        drawSource.close();
      }
    }
  }

  if (source.bytes.byteLength > MAX_MEDIA_BYTES) {
    throw new Error('La imagen debe pesar máximo 5 MB.');
  }

  return {
    blob: new Blob([source.bytes], { type: source.mime }),
    bytes: source.bytes,
    mime: source.mime,
    ext: source.ext,
  };
}

function mapPrivateReceiptUploadError(rawMessage?: string | null): string {
  const msg = (rawMessage ?? '').trim();
  const lower = msg.toLowerCase();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Sin conexión a internet. Revisa tu red e intenta subir el comprobante de nuevo.';
  }
  if (isNotReadableFileError(msg)) {
    return EXPIRED_ANDROID_FILE_MESSAGE;
  }
  if (isRetryableReceiptNetworkError(msg)) {
    return 'No se pudo subir el comprobante tras 2 reintentos automáticos por red inestable. Revisa tu conexión e inténtalo nuevamente (no se creó ninguna solicitud).';
  }
  if (!msg) {
    return 'No se pudo subir el comprobante al bucket privado payment-receipts.';
  }
  if (lower.includes('bucket not found') || lower.includes('not found')) {
    return 'El bucket privado "payment-receipts" no existe o no está accesible en Supabase Storage.';
  }
  if (
    lower.includes('row-level security') ||
    lower.includes('unauthorized') ||
    lower.includes('not authorized') ||
    lower.includes('permission') ||
    lower.includes('403')
  ) {
    return 'Permisos insuficientes (RLS) para subir tu comprobante al bucket privado payment-receipts.';
  }
  return mapStorageUploadError(msg, { bucket: PAYMENT_RECEIPTS_BUCKET });
}

export async function uploadPaymentReceiptMedia(
  input: BufferedReceiptFile | File
): Promise<string> {
  const authUid = await requireAuthenticatedUserId();
  const buffered = isBufferedReceiptFile(input)
    ? input
    : await materializePaymentReceiptInMemory(input);

  let prepared = await prepareReceiptImageForUpload(buffered, {
    maxWidth: RECEIPT_DEFAULT_MAX_WIDTH,
    quality: RECEIPT_DEFAULT_QUALITY,
  });
  let lastErrorMessage = '';

  for (let attempt = 1; attempt <= RECEIPT_UPLOAD_MAX_ATTEMPTS; attempt += 1) {
    if (attempt === 3) {
      // Último reintento automático con compresión adicional usando la misma copia en memoria
      try {
        prepared = await prepareReceiptImageForUpload(buffered, {
          maxWidth: 1024,
          quality: 0.65,
        });
      } catch {
        // conservar versión ya comprimida
      }
    }

    const objectName = `${authUid}/${Date.now()}-${randomSuffix()}.${prepared.ext}`;
    const body = attempt === 1 ? prepared.blob : prepared.bytes;
    try {
      const { error } = await supabase.storage
        .from(PAYMENT_RECEIPTS_BUCKET)
        .upload(objectName, body, {
          contentType: prepared.mime,
          upsert: false,
          cacheControl: '3600',
        });

      if (!error) {
        return `${PRIVATE_RECEIPT_PREFIX}${objectName}`;
      }

      lastErrorMessage = error.message || '';
      const retryable = isRetryableReceiptNetworkError(lastErrorMessage);
      if (!retryable || attempt >= RECEIPT_UPLOAD_MAX_ATTEMPTS) {
        throw new Error(mapPrivateReceiptUploadError(lastErrorMessage));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err ?? '');
      // Si ya fue mapeado como error definitivo (RLS, bucket no encontrado, archivo inválido/expirado), relanzar directo
      if (
        msg.includes('Permisos insuficientes') ||
        msg.includes('bucket privado "payment-receipts" no existe') ||
        msg.includes('Formato de imagen no permitido') ||
        msg.includes('demasiado pesada') ||
        msg.includes('Sin conexión a internet') ||
        msg.includes('No se pudo subir el comprobante tras 2 reintentos') ||
        msg.includes('expiró en tu dispositivo')
      ) {
        throw err;
      }
      lastErrorMessage = msg;
      const retryable = isRetryableReceiptNetworkError(lastErrorMessage);
      if (!retryable || attempt >= RECEIPT_UPLOAD_MAX_ATTEMPTS) {
        throw new Error(mapPrivateReceiptUploadError(lastErrorMessage));
      }
    }

    const waitMs =
      RECEIPT_UPLOAD_BACKOFF_MS[attempt - 1] ??
      RECEIPT_UPLOAD_BACKOFF_MS[RECEIPT_UPLOAD_BACKOFF_MS.length - 1];
    await delayMs(waitMs);
  }

  throw new Error(mapPrivateReceiptUploadError(lastErrorMessage));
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

  const privatePath = extractPrivateReceiptPath(raw);
  if (privatePath) {
    return { bucket: PAYMENT_RECEIPTS_BUCKET, path: privatePath };
  }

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

