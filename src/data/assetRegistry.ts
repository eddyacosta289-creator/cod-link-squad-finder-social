import { SUPABASE_URL } from '../lib/supabase';

const assetModules = import.meta.glob<string>(
  '../assets/**/*.{png,jpg,jpeg,webp}',
  {
    eager: true,
    import: 'default',
  }
);

const ASSETS_BY_FILENAME = new Map<string, string>();

for (const [rawPath, resolvedUrl] of Object.entries(assetModules)) {
  const normalizedPath = rawPath.normalize('NFC').toLowerCase();
  const fileName = normalizedPath.split('/').pop();
  if (fileName && typeof resolvedUrl === 'string') {
    ASSETS_BY_FILENAME.set(fileName, resolvedUrl);
  }
}

export function resolveAssetByName(
  fileName: string,
  fallbackUrl = ''
): string {
  const key = fileName.normalize('NFC').toLowerCase();
  return ASSETS_BY_FILENAME.get(key) ?? fallbackUrl;
}

const CODLINK_ASSETS_BASE_URL = `${SUPABASE_URL.replace(
  /\/+$/,
  ''
)}/storage/v1/object/public/codlink-assets`;

export const CODLINK_ASSETS = {
  marFundador: `${CODLINK_ASSETS_BASE_URL}/mar_fundador.png`,
  marVipHombre: `${CODLINK_ASSETS_BASE_URL}/mar_vip_hombre.png`,
  marVipMujer: `${CODLINK_ASSETS_BASE_URL}/mar_vip_mujer.png`,
  genHombre: `${CODLINK_ASSETS_BASE_URL}/gen_hombre.png`,
  genMujer: `${CODLINK_ASSETS_BASE_URL}/gen_mujer.png`,
  lcTorvellino: `${CODLINK_ASSETS_BASE_URL}/lc_torvellino.png`,
  linkCoin6: `${CODLINK_ASSETS_BASE_URL}/link_coin6.png`,
  monedaCalavera: `${CODLINK_ASSETS_BASE_URL}/moneda_calavera.png`,
  monedaLc: `${CODLINK_ASSETS_BASE_URL}/moneda_lc.png`,
} as const;

export const MEDIA_ASSETS = {
  logoCodLink: resolveAssetByName('logo.cod.link.jpg'),
  binancePayQr: resolveAssetByName('binance-pay-qr.png'),
  avatarGhost: resolveAssetByName(
    'operator_avatar_ghost_1795576668165.jpg',
    '/src/assets/images/operator_avatar_ghost_1795576668165.jpg'
  ),
  avatarValkyrie: resolveAssetByName(
    'operator_avatar_valkyrie_1795576668685.jpg',
    '/src/assets/images/operator_avatar_valkyrie_1795576668685.jpg'
  ),
  feedVictoryNuketown: resolveAssetByName(
    'feed_victory_nuketown_1795576669186.jpg',
    '/src/assets/images/feed_victory_nuketown_1795576669186.jpg'
  ),
  feedLoadoutSniper: resolveAssetByName(
    'feed_loadout_sniper_1795576669143.jpg',
    '/src/assets/images/feed_loadout_sniper_1795576669143.jpg'
  ),
};
