import { SUPABASE_URL, supabase } from '../lib/supabase';
import { GiftItem } from '../types/codlink';

export const GIFT_STORAGE_BUCKETS = {
  normal: 'Regalos tacticos',
  vip: 'Regalos VIP premiun',
} as const;

export type GiftTier = keyof typeof GIFT_STORAGE_BUCKETS;

export interface SupabaseGiftRow {
  code: string;
  name: string;
  tier: 'normal' | 'vip' | string;
  bucket_name: string;
  storage_path: string;
  public_url: string;
  price_coins: number;
  is_active: boolean;
  sort_order?: number | null;
  accent_color?: string | null;
  icon_key?: string | null;
}

/**
 * Limpia prefijos numéricos iniciales ("01_", "02_", "01.", etc.) y normaliza
 * separadores únicamente para mostrar el nombre del regalo en pantalla,
 * sin alterar el nombre real del archivo ni la URL en Supabase Storage.
 */
export function formatGiftDisplayName(name: string): string {
  const raw = String(name ?? '').trim();
  if (!raw) return '';

  const withoutExt = raw.replace(/\.(jpe?g|png|webp|gif|svg)$/i, '');
  const withoutLeadingPrefix = withoutExt
    .replace(/^(?:[\s._\-):]+|\d+[\s._\-):]+)+/, '')
    .replace(/^[\s._\-):]+/, '');

  const normalized = withoutLeadingPrefix
    .replace(/[_-]+/g, ' ')
    .replace(/\s*[-.]+\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return normalized || raw;
}

export type GiftUrlInput = Partial<
  Pick<
    GiftItem,
    | 'id'
    | 'name'
    | 'tier'
    | 'isVipExclusive'
    | 'bucketName'
    | 'storagePath'
    | 'originalAssetSlot'
    | 'fallbackAssetSlot'
  >
> & {
  image_url?: string | null;
  imageUrl?: string | null;
  public_url?: string | null;
  bucket_name?: string | null;
  storage_path?: string | null;
};

export interface GiftFallbackStorageEntry {
  tier: GiftTier;
  fileName: string;
}

/**
 * Mapa de respaldo por `gift.id` hacia los archivos reales en los buckets
 * "Regalos tacticos" y "Regalos VIP premiun".
 */
export const GIFT_STORAGE_FALLBACK_FILES: Record<string, GiftFallbackStorageEntry> = {
  'gift-01': { tier: 'normal', fileName: '01_apreton_gg.jpg' },
  'gift-02': { tier: 'normal', fileName: '02_punos_alianza.jpg' },
  'gift-03': { tier: 'normal', fileName: '03_cargador_tactico.jpg' },
  'gift-04': { tier: 'normal', fileName: '04_placa_militar.jpg' },
  'gift-05': { tier: 'normal', fileName: '05_chevron_bronce.jpg' },
  'gift-06': { tier: 'normal', fileName: '06_galon_plata.jpg' },
  'gift-07': { tier: 'normal', fileName: '07_galon_dorado.jpg' },
  'gift-08': { tier: 'normal', fileName: '08_medalla_honor.jpg' },
  'gift-09': { tier: 'normal', fileName: '09_dron_reconocimiento.jpg' },
  'gift-10': { tier: 'normal', fileName: '10_radar_estratega.jpg' },
  'gift-11': { tier: 'normal', fileName: '11_chaleco_operativo.jpg' },
  'gift-12': { tier: 'normal', fileName: '12_espadas_glaciales.jpg' },
  'gift-13': { tier: 'normal', fileName: '13_trofeo_comunidad.jpg' },
  'gift-14': { tier: 'normal', fileName: '14_escudo_elite.jpg' },
  'gift-15': { tier: 'normal', fileName: '15_aguila_purpura.jpg' },
  'gift-16': { tier: 'normal', fileName: '16_cofre_generosidad.jpg' },
  'gift-17': { tier: 'normal', fileName: '17_llave_cod_link.jpg' },
  'gift-18': { tier: 'normal', fileName: '18_calavera_solar.jpg' },
  'gift-19': { tier: 'normal', fileName: '19_emblema_legendario.jpg' },
  'gift-20': { tier: 'normal', fileName: '20_suministro_aereo.jpg' },
  'vip-01': { tier: 'vip', fileName: '01_vip_pionero_supremo.jpg' },
  'vip-02': { tier: 'vip', fileName: '02_vip_nucleo_neon.jpg' },
  'vip-03': { tier: 'vip', fileName: '03_vip_furia_carmesi.jpg' },
  'vip-04': { tier: 'vip', fileName: '04_vip_tormenta_electrica.jpg' },
  'vip-05': { tier: 'vip', fileName: '05_vip_corona_de_titanio.jpg' },
  'vip-06': { tier: 'vip', fileName: '06_vip_hoja_de_plasma.jpg' },
  'vip-07': { tier: 'vip', fileName: '07_vip_vortice_galactico.jpg' },
  'vip-08': { tier: 'vip', fileName: '08_vip_reactor_overdrive.jpg' },
  'vip-09': { tier: 'vip', fileName: '09_vip_aguila_de_neon.jpg' },
  'vip-10': { tier: 'vip', fileName: '10_vip_reliquia_legendaria.jpg' },
  'vip-11': { tier: 'vip', fileName: '11_vip_pistola_de_neon.jpg' },
  'vip-12': { tier: 'vip', fileName: '12_escopeta_furia.jpg' },
  'vip-13': { tier: 'vip', fileName: '13_subfusil_tormenta.jpg' },
  'vip-14': { tier: 'vip', fileName: '14_fusil_soberano.jpg' },
  'vip-15': { tier: 'vip', fileName: '15_arsenal_supremo.jpg' },
};

function normalizeGiftLookupKey(value: string): string {
  return formatGiftDisplayName(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const GIFT_NORMALIZED_NAME_FALLBACK: Record<string, GiftFallbackStorageEntry> = {
  'apreton gg': GIFT_STORAGE_FALLBACK_FILES['gift-01'],
  'punos de alianza': GIFT_STORAGE_FALLBACK_FILES['gift-02'],
  'punos alianza': GIFT_STORAGE_FALLBACK_FILES['gift-02'],
  'cargador tactico': GIFT_STORAGE_FALLBACK_FILES['gift-03'],
  'placa militar': GIFT_STORAGE_FALLBACK_FILES['gift-04'],
  'chevron de bronce': GIFT_STORAGE_FALLBACK_FILES['gift-05'],
  'chevron bronce': GIFT_STORAGE_FALLBACK_FILES['gift-05'],
  'galon de plata': GIFT_STORAGE_FALLBACK_FILES['gift-06'],
  'galon plata': GIFT_STORAGE_FALLBACK_FILES['gift-06'],
  'galon dorado': GIFT_STORAGE_FALLBACK_FILES['gift-07'],
  'medalla de honor': GIFT_STORAGE_FALLBACK_FILES['gift-08'],
  'medalla honor': GIFT_STORAGE_FALLBACK_FILES['gift-08'],
  'dron de reconocimiento': GIFT_STORAGE_FALLBACK_FILES['gift-09'],
  'dron reconocimiento': GIFT_STORAGE_FALLBACK_FILES['gift-09'],
  'radar estratega': GIFT_STORAGE_FALLBACK_FILES['gift-10'],
  'chaleco operativo': GIFT_STORAGE_FALLBACK_FILES['gift-11'],
  'espadas glaciales': GIFT_STORAGE_FALLBACK_FILES['gift-12'],
  'trofeo de comunidad': GIFT_STORAGE_FALLBACK_FILES['gift-13'],
  'trofeo comunidad': GIFT_STORAGE_FALLBACK_FILES['gift-13'],
  'escudo elite': GIFT_STORAGE_FALLBACK_FILES['gift-14'],
  'aguila purpura': GIFT_STORAGE_FALLBACK_FILES['gift-15'],
  'cofre de generosidad': GIFT_STORAGE_FALLBACK_FILES['gift-16'],
  'cofre generosidad': GIFT_STORAGE_FALLBACK_FILES['gift-16'],
  'llave cod link': GIFT_STORAGE_FALLBACK_FILES['gift-17'],
  'calavera solar': GIFT_STORAGE_FALLBACK_FILES['gift-18'],
  'emblema legendario': GIFT_STORAGE_FALLBACK_FILES['gift-19'],
  'suministro aereo': GIFT_STORAGE_FALLBACK_FILES['gift-20'],
  'pionero supremo vip': GIFT_STORAGE_FALLBACK_FILES['vip-01'],
  'nucleo neon vip': GIFT_STORAGE_FALLBACK_FILES['vip-02'],
  'furia carmesi vip': GIFT_STORAGE_FALLBACK_FILES['vip-03'],
  'tormenta electrica vip': GIFT_STORAGE_FALLBACK_FILES['vip-04'],
  'corona de titanio vip': GIFT_STORAGE_FALLBACK_FILES['vip-05'],
  'hoja de plasma vip': GIFT_STORAGE_FALLBACK_FILES['vip-06'],
  'vortice galactico vip': GIFT_STORAGE_FALLBACK_FILES['vip-07'],
  'reactor overdrive vip': GIFT_STORAGE_FALLBACK_FILES['vip-08'],
  'aguila de neon vip': GIFT_STORAGE_FALLBACK_FILES['vip-09'],
  'reliquia legendaria vip': GIFT_STORAGE_FALLBACK_FILES['vip-10'],
  'pistola de neon vip': GIFT_STORAGE_FALLBACK_FILES['vip-11'],
  'escopeta furia vip': GIFT_STORAGE_FALLBACK_FILES['vip-12'],
  'subfusil tormenta vip': GIFT_STORAGE_FALLBACK_FILES['vip-13'],
  'fusil soberano vip': GIFT_STORAGE_FALLBACK_FILES['vip-14'],
  'arsenal supremo vip': GIFT_STORAGE_FALLBACK_FILES['vip-15'],
};

/**
 * Construye una URL pública segura para Supabase Storage evitando path traversal
 * y aplicando encodeURIComponent en el nombre del bucket y en cada segmento del archivo.
 */
export function resolveGiftStoragePublicUrl(
  bucketName: string,
  storagePath: string
): string {
  const cleanBucket = bucketName.trim();
  const cleanSegments = storagePath
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter((seg) => seg.length > 0 && seg !== '.' && seg !== '..');

  if (!cleanBucket || cleanSegments.length === 0) {
    return '';
  }

  const base = SUPABASE_URL.replace(/\/+$/, '');
  const encodedBucket = encodeURIComponent(cleanBucket);
  const encodedPath = cleanSegments.map((seg) => encodeURIComponent(seg)).join('/');
  return `${base}/storage/v1/object/public/${encodedBucket}/${encodedPath}`;
}

export function resolveNormalGiftImageUrl(fileName: string): string {
  return resolveGiftStoragePublicUrl(GIFT_STORAGE_BUCKETS.normal, fileName);
}

export function resolveVipGiftImageUrl(fileName: string): string {
  return resolveGiftStoragePublicUrl(GIFT_STORAGE_BUCKETS.vip, fileName);
}

function normalizeGiftBucketName(rawBucket: string, isVip: boolean): string {
  const trimmed = rawBucket.trim();
  if (!trimmed) {
    return isVip ? GIFT_STORAGE_BUCKETS.vip : GIFT_STORAGE_BUCKETS.normal;
  }
  if (trimmed === 'Regalos normales') {
    return GIFT_STORAGE_BUCKETS.normal;
  }
  if (trimmed === 'Regalos VIP') {
    return GIFT_STORAGE_BUCKETS.vip;
  }
  return trimmed;
}

export function getGiftFallbackStorageEntry(
  gift: Pick<GiftUrlInput, 'id' | 'name'>
): GiftFallbackStorageEntry | undefined {
  const idKey = String(gift.id || '').trim().toLowerCase();
  if (idKey && GIFT_STORAGE_FALLBACK_FILES[idKey]) {
    return GIFT_STORAGE_FALLBACK_FILES[idKey];
  }
  const nameKey = gift.name ? normalizeGiftLookupKey(gift.name) : '';
  if (nameKey && GIFT_NORMALIZED_NAME_FALLBACK[nameKey]) {
    return GIFT_NORMALIZED_NAME_FALLBACK[nameKey];
  }
  return undefined;
}

/**
 * Función centralizada para obtener la URL pública de un regalo en Supabase Storage
 * usando los buckets reales ("Regalos tacticos" y "Regalos VIP premiun") con encodeURIComponent.
 * Si el regalo trae una image_url/storage_path explícita la usa tal cual; de lo contrario,
 * recurre al mapa de respaldo por `gift.id` o nombre normalizado.
 */
export function getGiftPublicUrl(gift: GiftUrlInput): string {
  const explicitUrl = String(
    gift.image_url || gift.imageUrl || gift.public_url || ''
  ).trim();
  if (
    explicitUrl.startsWith('https://') ||
    explicitUrl.startsWith('http://') ||
    explicitUrl.startsWith('/')
  ) {
    return explicitUrl;
  }

  const isVip = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
  const explicitStoragePath = String(
    gift.storage_path || gift.storagePath || ''
  ).trim();

  if (explicitStoragePath) {
    if (
      explicitStoragePath.startsWith('https://') ||
      explicitStoragePath.startsWith('http://')
    ) {
      return explicitStoragePath;
    }
    const rawBucket = String(gift.bucket_name || gift.bucketName || '');
    const bucket = normalizeGiftBucketName(rawBucket, isVip);
    const url = resolveGiftStoragePublicUrl(bucket, explicitStoragePath);
    if (url) return url;
  }

  const fallbackEntry = getGiftFallbackStorageEntry(gift);
  if (fallbackEntry) {
    const bucket = GIFT_STORAGE_BUCKETS[fallbackEntry.tier];
    const url = resolveGiftStoragePublicUrl(bucket, fallbackEntry.fileName);
    if (url) return url;
  }

  return String(gift.originalAssetSlot || '').trim();
}

export function resolveGiftImageUrl(gift: GiftUrlInput): string {
  return getGiftPublicUrl(gift);
}

function buildAlternativeExtensionUrls(url: string): string[] {
  const clean = url.trim();
  if (!clean) return [];

  const [basePart, queryPart] = clean.split('?');
  const extMatch = basePart.match(/\.(jpe?g|png|webp)$/i);
  if (!extMatch) return [];

  const currentExt = `.${extMatch[1].toLowerCase()}`;
  const candidates = ['.jpg', '.png', '.webp', '.jpeg'].filter(
    (ext) => ext !== currentExt
  );
  const stem = basePart.slice(0, -extMatch[0].length);

  return candidates.map((ext) =>
    queryPart ? `${stem}${ext}?${queryPart}` : `${stem}${ext}`
  );
}

export function getGiftCandidateImageUrls(gift: GiftUrlInput): string[] {
  const urls: string[] = [];
  const pushUnique = (value?: string | null) => {
    const trimmed = String(value || '').trim();
    if (trimmed && !urls.includes(trimmed)) {
      urls.push(trimmed);
    }
  };

  const primary = getGiftPublicUrl(gift);
  pushUnique(primary);
  pushUnique(gift.fallbackAssetSlot);

  const mapped = getGiftFallbackStorageEntry(gift);
  if (mapped) {
    pushUnique(
      resolveGiftStoragePublicUrl(
        GIFT_STORAGE_BUCKETS[mapped.tier],
        mapped.fileName
      )
    );
  }

  pushUnique(gift.originalAssetSlot);

  if (primary) {
    for (const altUrl of buildAlternativeExtensionUrls(primary)) {
      pushUnique(altUrl);
    }
  }

  return urls;
}

/**
 * Consulta la tabla `public.gifts` en Supabase y sincroniza precios/URLs activas
 * sobre el catálogo tipado local sin romper si la tabla aún no se ha sembrado.
 */
export async function fetchSyncedGiftsCatalogFromSupabase(
  baseCatalog: GiftItem[]
): Promise<GiftItem[]> {
  try {
    const { data, error } = await supabase
      .from('gifts')
      .select(
        'code, name, tier, bucket_name, storage_path, public_url, price_coins, is_active, sort_order, accent_color, icon_key'
      )
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error || !Array.isArray(data) || data.length === 0) {
      return baseCatalog;
    }

    const byCode = new Map<string, GiftItem>();
    for (const item of baseCatalog) {
      byCode.set(item.id, item);
    }

    const merged: GiftItem[] = [];
    for (const row of data as SupabaseGiftRow[]) {
      const code = String(row.code || '').trim();
      if (!code) continue;
      const existing = byCode.get(code);
      const isVip = String(row.tier || '').toLowerCase() === 'vip';
      const bucket = normalizeGiftBucketName(
        String(row.bucket_name || ''),
        isVip
      );
      const path = String(row.storage_path || '').trim() || existing?.storagePath || '';
      const computedUrl = path
        ? resolveGiftStoragePublicUrl(bucket, path)
        : '';
      const rawPublicUrl = String(row.public_url || '').trim();
      const resolvedUrl =
        computedUrl ||
        (rawPublicUrl.startsWith('https://') ? rawPublicUrl : '') ||
        existing?.originalAssetSlot ||
        '';
      const price = Math.max(0, Math.floor(Number(row.price_coins ?? 0)));
      const rawDisplayName = String(row.name || existing?.name || code);
      const cleanDisplayName =
        formatGiftDisplayName(rawDisplayName) || rawDisplayName;

      merged.push({
        id: code,
        order: Number(row.sort_order ?? existing?.order ?? merged.length + 1),
        name: cleanDisplayName,
        tier: isVip ? 'vip' : 'normal',
        isVipExclusive: isVip,
        acquisition: price === 0 ? 'Gratis' : 'Link Coins',
        coinCost: price,
        originalBgStyle:
          existing?.originalBgStyle ??
          (isVip
            ? 'linear-gradient(135deg, #2D1F0D 0%, #120D05 100%)'
            : 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'),
        accentColor:
          String(row.accent_color || '').trim() ||
          existing?.accentColor ||
          (isVip ? '#FBBF24' : '#60A5FA'),
        iconKey:
          String(row.icon_key || '').trim() || existing?.iconKey || 'award',
        bucketName: bucket,
        storagePath: path || undefined,
        originalAssetSlot: resolvedUrl,
        fallbackAssetSlot: existing?.fallbackAssetSlot,
      });
    }

    return merged.length > 0 ? merged : baseCatalog;
  } catch {
    return baseCatalog;
  }
}
