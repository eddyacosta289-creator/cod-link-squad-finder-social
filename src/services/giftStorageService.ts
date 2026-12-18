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

export function resolveGiftImageUrl(
  gift: Pick<
    GiftItem,
    'bucketName' | 'storagePath' | 'originalAssetSlot' | 'isVipExclusive' | 'tier'
  >
): string {
  if (gift.bucketName && gift.storagePath) {
    const isVip = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
    const normalizedBucket = normalizeGiftBucketName(gift.bucketName, isVip);
    const storageUrl = resolveGiftStoragePublicUrl(
      normalizedBucket,
      gift.storagePath
    );
    if (storageUrl) return storageUrl;
  }
  return gift.originalAssetSlot || '';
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
