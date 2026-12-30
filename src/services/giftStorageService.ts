import { SUPABASE_URL, supabase } from '../lib/supabase';
import { GiftItem } from '../types/codlink';

export const GIFT_STORAGE_BUCKETS = {
  normal: 'Regalos tacticos',
  vip: 'Regalos VIP premlun',
} as const;

export type GiftTier = keyof typeof GIFT_STORAGE_BUCKETS;

/**
 * Fuente única de verdad de precios del catálogo de regalos (COD LINK).
 * Escalones de 5 regalos con incremento del 30% por bloque (redondeado a múltiplos de 5):
 * - Puños de Alianza (`gift-02`): 0 LC
 * - Tácticos Bloque 1 (5): 350 LC
 * - Tácticos Bloque 2 (5): 455 LC
 * - Tácticos Bloque 3 (5): 590 LC
 * - Tácticos Bloque 4 (5): 770 LC
 * - Tácticos Bloque 5 (5): 1000 LC
 * - Tácticos Bloque 6 (5): 1300 LC
 * - Tácticos Bloque 7 (5): 1690 LC
 * - Tácticos Bloque 8 (3 restantes): 2195 LC
 * - VIP continúa la misma progresión de bloques de 5 (+30% c/u):
 *   2855 LC, 3710 LC, 4825 LC, 6270 LC, 8150 LC
 */
export const GIFT_PRICE_CATALOG_VERSION = '2026-12-29-blocks-30pct-v1';
export const GIFT_CATALOG_CACHE_KEY = 'codlink:gifts_catalog_cache:v1';
export const GIFT_PRICE_BLOCK_SIZE = 5;
export const FREE_GIFT_ID = 'gift-02';

export const TACTICAL_GIFT_PRICE_BLOCKS = [
  350, 455, 590, 770, 1000, 1300, 1690, 2195,
] as const;

export const VIP_GIFT_PRICE_BLOCKS = [
  2855, 3710, 4825, 6270, 8150,
] as const;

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

export interface GiftStorageCatalogEntry {
  id: string;
  tier: GiftTier;
  bucket: string;
  fileName: string;
  displayName: string;
  order: number;
  coinCost: number;
  accentColor: string;
  iconKey: string;
  originalBgStyle: string;
  legacyFileNames?: string[];
  aliases?: string[];
}

export interface GiftFallbackStorageEntry {
  tier: GiftTier;
  fileName: string;
}

/**
 * Limpia prefijos numéricos iniciales ("01_", "02_", "01.", etc.), extensión .jpg
 * y normaliza separadores únicamente para mostrar el nombre limpio del regalo en UI,
 * sin alterar el nombre real del archivo en Supabase Storage.
 */
export function formatGiftDisplayName(name: string): string {
  const raw = String(name ?? '').trim();
  if (!raw) return '';

  const hadExtension = /\.(jpe?g|png|webp|gif|svg)$/i.test(raw);
  const hadRawSeparators =
    /^(?:\d+[\s._\-):]+)+/.test(raw) || /[_]/.test(raw) || (/\./.test(raw) && !/\s/.test(raw));

  const withoutExt = raw.replace(/\.(jpe?g|png|webp|gif|svg)$/i, '');
  const withoutLeadingPrefix = withoutExt
    .replace(/^(?:[\s._\-):]+|\d+[\s._\-):]+)+/, '')
    .replace(/^[\s._\-):]+/, '');

  const cleaned = withoutLeadingPrefix
    .replace(hadRawSeparators || hadExtension ? /[._-]+/g : /[_-]+/g, ' ')
    .replace(/\s*[-.]+\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleaned) return raw;

  // Si venía como nombre técnico de archivo (ej. "apreton.gg", "caja.suministro.vip"),
  // lo capitalizamos manteniendo siglas como VIP, GG, COD y LINK.
  if (hadRawSeparators || hadExtension) {
    const upperTokens = new Set(['vip', 'gg', 'cod', 'link']);
    const lowerWords = new Set(['de', 'del', 'la', 'el', 'y']);
    return cleaned
      .split(' ')
      .map((word, index) => {
        const lower = word.toLowerCase();
        if (upperTokens.has(lower)) return lower.toUpperCase();
        if (index > 0 && lowerWords.has(lower)) return lower;
        return lower.charAt(0).toUpperCase() + lower.slice(1);
      })
      .join(' ');
  }

  return cleaned;
}

/**
 * Diccionario explícito con TODOS los archivos reales en Supabase Storage:
 * - 39 archivos en bucket "Regalos tacticos"
 * - 25 archivos en bucket "Regalos VIP premlun"
 */
export const TACTICAL_GIFT_STORAGE_ENTRIES: GiftStorageCatalogEntry[] = [
  {
    id: 'gift-02',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '02.punos.alianza.jpg',
    displayName: 'Puños de Alianza',
    order: 1,
    coinCost: 0,
    accentColor: '#34D399',
    iconKey: 'hand-metal',
    originalBgStyle: 'linear-gradient(135deg, #27221B 0%, #14110D 100%)',
    legacyFileNames: ['02_punos_alianza.jpg'],
    aliases: ['punos alianza', 'punos de alianza'],
  },
  {
    id: 'gift-01',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '01.apreton.gg.jpg',
    displayName: 'Apretón GG',
    order: 2,
    coinCost: 35,
    accentColor: '#60A5FA',
    iconKey: 'hand-metal',
    originalBgStyle: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
    legacyFileNames: ['01_apreton_gg.jpg'],
    aliases: ['apreton gg'],
  },
  {
    id: 'gift-t-01',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '01_pionero.jpg',
    displayName: 'Pionero',
    order: 3,
    coinCost: 42,
    accentColor: '#38BDF8',
    iconKey: 'award',
    originalBgStyle: 'linear-gradient(135deg, #172536 0%, #0B121B 100%)',
    aliases: ['pionero'],
  },
  {
    id: 'gift-t-02',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '02_chispa_de_combate.jpg',
    displayName: 'Chispa de Combate',
    order: 4,
    coinCost: 49,
    accentColor: '#FB923C',
    iconKey: 'flame',
    originalBgStyle: 'linear-gradient(135deg, #2E1B12 0%, #140B07 100%)',
    aliases: ['chispa de combate'],
  },
  {
    id: 'gift-03',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '03.cargador.municion.jpg',
    displayName: 'Cargador de Munición',
    order: 5,
    coinCost: 56,
    accentColor: '#60A5FA',
    iconKey: 'box',
    originalBgStyle: 'linear-gradient(135deg, #1B2430 0%, #0E131A 100%)',
    legacyFileNames: ['03_cargador_tactico.jpg'],
    aliases: ['cargador tactico', 'cargador municion', 'cargador de municion'],
  },
  {
    id: 'gift-t-03',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '03_balistica_ligera.jpg',
    displayName: 'Balística Ligera',
    order: 6,
    coinCost: 70,
    accentColor: '#93C5FD',
    iconKey: 'target',
    originalBgStyle: 'linear-gradient(135deg, #1A2433 0%, #0C1119 100%)',
    aliases: ['balistica ligera'],
  },
  {
    id: 'gift-04',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '04.placa.militar.jpg',
    displayName: 'Placa Militar',
    order: 7,
    coinCost: 84,
    accentColor: '#CBD5E1',
    iconKey: 'tag',
    originalBgStyle: 'linear-gradient(135deg, #22262E 0%, #111419 100%)',
    legacyFileNames: ['04_placa_militar.jpg'],
    aliases: ['placa militar'],
  },
  {
    id: 'gift-t-04',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '04_cobertura_tactica.jpg',
    displayName: 'Cobertura Táctica',
    order: 8,
    coinCost: 98,
    accentColor: '#60A5FA',
    iconKey: 'hard-hat',
    originalBgStyle: 'linear-gradient(135deg, #1C2636 0%, #0D121A 100%)',
    aliases: ['cobertura tactica'],
  },
  {
    id: 'gift-05',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '05.chevron.bronce.jpg',
    displayName: 'Chevrón de Bronce',
    order: 9,
    coinCost: 112,
    accentColor: '#CD7F32',
    iconKey: 'award',
    originalBgStyle: 'linear-gradient(135deg, #2D1E14 0%, #150E09 100%)',
    legacyFileNames: ['05_chevron_bronce.jpg'],
    aliases: ['chevron bronce', 'chevron de bronce'],
  },
  {
    id: 'gift-t-05',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '05_radar_activo.jpg',
    displayName: 'Radar Activo',
    order: 10,
    coinCost: 126,
    accentColor: '#34D399',
    iconKey: 'radar',
    originalBgStyle: 'linear-gradient(135deg, #122922 0%, #081410 100%)',
    aliases: ['radar activo'],
  },
  {
    id: 'gift-06',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '06.galon.plata.jpg',
    displayName: 'Galón de Plata',
    order: 11,
    coinCost: 140,
    accentColor: '#E2E8F0',
    iconKey: 'award',
    originalBgStyle: 'linear-gradient(135deg, #242A34 0%, #111419 100%)',
    legacyFileNames: ['06_galon_plata.jpg'],
    aliases: ['galon plata', 'galon de plata'],
  },
  {
    id: 'gift-t-06',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '06_racha_corta.jpg',
    displayName: 'Racha Corta',
    order: 12,
    coinCost: 161,
    accentColor: '#F59E0B',
    iconKey: 'zap',
    originalBgStyle: 'linear-gradient(135deg, #2D2112 0%, #140F08 100%)',
    aliases: ['racha corta'],
  },
  {
    id: 'gift-07',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '07.galon.dorado.jpg',
    displayName: 'Galón Dorado',
    order: 13,
    coinCost: 182,
    accentColor: '#FBBF24',
    iconKey: 'award',
    originalBgStyle: 'linear-gradient(135deg, #332611 0%, #171107 100%)',
    legacyFileNames: ['07_galon_dorado.jpg'],
    aliases: ['galon dorado'],
  },
  {
    id: 'gift-t-07',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '07_botiquin_de_campo.jpg',
    displayName: 'Botiquín de Campo',
    order: 14,
    coinCost: 203,
    accentColor: '#4ADE80',
    iconKey: 'package',
    originalBgStyle: 'linear-gradient(135deg, #152D21 0%, #09150F 100%)',
    aliases: ['botiquin de campo'],
  },
  {
    id: 'gift-08',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '08.medalla.honor.jpg',
    displayName: 'Medalla de Honor',
    order: 15,
    coinCost: 224,
    accentColor: '#F59E0B',
    iconKey: 'award',
    originalBgStyle: 'linear-gradient(135deg, #2A2013 0%, #120E08 100%)',
    legacyFileNames: ['08_medalla_honor.jpg'],
    aliases: ['medalla honor', 'medalla de honor'],
  },
  {
    id: 'gift-t-08',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '08_cargador_rapido.jpg',
    displayName: 'Cargador Rápido',
    order: 16,
    coinCost: 252,
    accentColor: '#38BDF8',
    iconKey: 'box',
    originalBgStyle: 'linear-gradient(135deg, #182738 0%, #0B121B 100%)',
    aliases: ['cargador rapido'],
  },
  {
    id: 'gift-09',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '09.dron.reconocimiento.jpg',
    displayName: 'Dron de Reconocimiento',
    order: 17,
    coinCost: 280,
    accentColor: '#38BDF8',
    iconKey: 'navigation',
    originalBgStyle: 'linear-gradient(135deg, #162635 0%, #0B131C 100%)',
    legacyFileNames: ['09_dron_reconocimiento.jpg'],
    aliases: ['dron reconocimiento', 'dron de reconocimiento'],
  },
  {
    id: 'gift-t-09',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '09_granada_de_humo.jpg',
    displayName: 'Granada de Humo',
    order: 18,
    coinCost: 315,
    accentColor: '#94A3B8',
    iconKey: 'cloud',
    originalBgStyle: 'linear-gradient(135deg, #232934 0%, #101319 100%)',
    aliases: ['granada de humo'],
  },
  {
    id: 'gift-10',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '10.radar.estratega.jpg',
    displayName: 'Radar Estratega',
    order: 19,
    coinCost: 350,
    accentColor: '#34D399',
    iconKey: 'radar',
    originalBgStyle: 'linear-gradient(135deg, #132A24 0%, #091512 100%)',
    legacyFileNames: ['10_radar_estratega.jpg'],
    aliases: ['radar estratega'],
  },
  {
    id: 'gift-t-10',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '10_mirilla_de_precision.jpg',
    displayName: 'Mirilla de Precisión',
    order: 20,
    coinCost: 385,
    accentColor: '#60A5FA',
    iconKey: 'crosshair',
    originalBgStyle: 'linear-gradient(135deg, #192639 0%, #0B111B 100%)',
    aliases: ['mirilla de precision'],
  },
  {
    id: 'gift-11',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '11_chaleco_operativo.jpg',
    displayName: 'Chaleco Operativo',
    order: 21,
    coinCost: 420,
    accentColor: '#93C5FD',
    iconKey: 'hard-hat',
    originalBgStyle: 'linear-gradient(135deg, #1E293B 0%, #0C121D 100%)',
    legacyFileNames: ['11_chaleco_operatovo.jpg'],
    aliases: ['chaleco operativo'],
  },
  {
    id: 'gift-12',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '12.espadas.glaciales.jpg',
    displayName: 'Espadas Glaciales',
    order: 22,
    coinCost: 490,
    accentColor: '#67E8F9',
    iconKey: 'sword',
    originalBgStyle: 'linear-gradient(135deg, #152D3B 0%, #09151D 100%)',
    legacyFileNames: ['12_espadas_glaciales.jpg'],
    aliases: ['espadas glaciales'],
  },
  {
    id: 'gift-t-12',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '12_dron_explorador.jpg',
    displayName: 'Dron Explorador',
    order: 23,
    coinCost: 539,
    accentColor: '#38BDF8',
    iconKey: 'navigation',
    originalBgStyle: 'linear-gradient(135deg, #142838 0%, #09131C 100%)',
    aliases: ['dron explorador'],
  },
  {
    id: 'gift-13',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '13.trofeo.comunidad.jpg',
    displayName: 'Trofeo de Comunidad',
    order: 24,
    coinCost: 588,
    accentColor: '#FCD34D',
    iconKey: 'trophy',
    originalBgStyle: 'linear-gradient(135deg, #322410 0%, #150F06 100%)',
    legacyFileNames: ['13_trofeo_comunidad.jpg'],
    aliases: ['trofeo comunidad', 'trofeo de comunidad'],
  },
  {
    id: 'gift-t-13',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '13_sello_de_escuadra.jpg',
    displayName: 'Sello de Escuadra',
    order: 25,
    coinCost: 644,
    accentColor: '#60A5FA',
    iconKey: 'award',
    originalBgStyle: 'linear-gradient(135deg, #1A273D 0%, #0C121D 100%)',
    aliases: ['sello de escuadra'],
  },
  {
    id: 'gift-14',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '14.escudo.elite.jpg',
    displayName: 'Escudo Élite',
    order: 26,
    coinCost: 700,
    accentColor: '#60A5FA',
    iconKey: 'hard-hat',
    originalBgStyle: 'linear-gradient(135deg, #1C273A 0%, #0C121C 100%)',
    legacyFileNames: ['14_escudo_elite.jpg'],
    aliases: ['escudo elite'],
  },
  {
    id: 'gift-t-14',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '14_pulso_sonico.jpg',
    displayName: 'Pulso Sónico',
    order: 27,
    coinCost: 770,
    accentColor: '#38BDF8',
    iconKey: 'radio',
    originalBgStyle: 'linear-gradient(135deg, #13283B 0%, #08121C 100%)',
    aliases: ['pulso sonico'],
  },
  {
    id: 'gift-15',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '15.aguila.purpura.jpg',
    displayName: 'Águila Púrpura',
    order: 28,
    coinCost: 840,
    accentColor: '#C084FC',
    iconKey: 'plane',
    originalBgStyle: 'linear-gradient(135deg, #2B1A3D 0%, #130B1D 100%)',
    legacyFileNames: ['15_aguila_purpura.jpg'],
    aliases: ['aguila purpura'],
  },
  {
    id: 'gift-t-15',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '15_estrella_de_campana.jpg',
    displayName: 'Estrella de Campaña',
    order: 29,
    coinCost: 910,
    accentColor: '#FBBF24',
    iconKey: 'award',
    originalBgStyle: 'linear-gradient(135deg, #332610 0%, #161006 100%)',
    aliases: ['estrella de campana'],
  },
  {
    id: 'gift-16',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '16.cofre.generosidad.jpg',
    displayName: 'Cofre de Generosidad',
    order: 30,
    coinCost: 980,
    accentColor: '#F59E0B',
    iconKey: 'package',
    originalBgStyle: 'linear-gradient(135deg, #352310 0%, #181007 100%)',
    legacyFileNames: ['16_cofre_generosidad.jpg'],
    aliases: ['cofre generosidad', 'cofre de generosidad'],
  },
  {
    id: 'gift-t-16',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '16_pistola_tactica.jpg',
    displayName: 'Pistola Táctica',
    order: 31,
    coinCost: 1050,
    accentColor: '#93C5FD',
    iconKey: 'crosshair',
    originalBgStyle: 'linear-gradient(135deg, #1E2838 0%, #0D121A 100%)',
    aliases: ['pistola tactica'],
  },
  {
    id: 'gift-17',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '17.llave.cod.link.jpg',
    displayName: 'Llave COD LINK',
    order: 32,
    coinCost: 1120,
    accentColor: '#34D399',
    iconKey: 'target',
    originalBgStyle: 'linear-gradient(135deg, #1D2D27 0%, #0C1512 100%)',
    legacyFileNames: ['17_llave_cod_link.jpg'],
    aliases: ['llave cod link'],
  },
  {
    id: 'gift-t-17',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '17_escopeta_de_combate.jpg',
    displayName: 'Escopeta de Combate',
    order: 33,
    coinCost: 1190,
    accentColor: '#FB923C',
    iconKey: 'flame',
    originalBgStyle: 'linear-gradient(135deg, #361C12 0%, #170B06 100%)',
    aliases: ['escopeta de combate'],
  },
  {
    id: 'gift-18',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '18.calavera.solar.jpg',
    displayName: 'Calavera Solar',
    order: 34,
    coinCost: 1260,
    accentColor: '#FB923C',
    iconKey: 'flame',
    originalBgStyle: 'linear-gradient(135deg, #3B1E11 0%, #190B06 100%)',
    legacyFileNames: ['18_calavera_solar.jpg'],
    aliases: ['calavera solar'],
  },
  {
    id: 'gift-t-18',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '18_subfusil_agil.jpg',
    displayName: 'Subfusil Ágil',
    order: 35,
    coinCost: 1330,
    accentColor: '#38BDF8',
    iconKey: 'zap',
    originalBgStyle: 'linear-gradient(135deg, #14273A 0%, #08121B 100%)',
    aliases: ['subfusil agil'],
  },
  {
    id: 'gift-19',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '19.emblema.legendario.jpg',
    displayName: 'Emblema Legendario',
    order: 36,
    coinCost: 1400,
    accentColor: '#FBBF24',
    iconKey: 'crown',
    originalBgStyle: 'linear-gradient(135deg, #3B270B 0%, #181004 100%)',
    legacyFileNames: ['19_emblema_legendario.jpg'],
    aliases: ['emblema legendario'],
  },
  {
    id: 'gift-t-19',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '19_fusil_de_asalto.jpg',
    displayName: 'Fusil de Asalto',
    order: 37,
    coinCost: 1470,
    accentColor: '#60A5FA',
    iconKey: 'target',
    originalBgStyle: 'linear-gradient(135deg, #1A283D 0%, #0B121C 100%)',
    aliases: ['fusil de asalto'],
  },
  {
    id: 'gift-20',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '11.suministro.aereo.jpg',
    displayName: 'Suministro Aéreo',
    order: 38,
    coinCost: 1540,
    accentColor: '#38BDF8',
    iconKey: 'package',
    originalBgStyle: 'linear-gradient(135deg, #162635 0%, #0A131D 100%)',
    legacyFileNames: ['20_suministro_aereo.jpg'],
    aliases: ['suministro aereo'],
  },
  {
    id: 'gift-t-20',
    tier: 'normal',
    bucket: GIFT_STORAGE_BUCKETS.normal,
    fileName: '20_Duo_de_pistolas.jpg',
    displayName: 'Dúo de Pistolas',
    order: 39,
    coinCost: 1610,
    accentColor: '#FBBF24',
    iconKey: 'crosshair',
    originalBgStyle: 'linear-gradient(135deg, #2D2312 0%, #141007 100%)',
    aliases: ['duo de pistolas'],
  },
];

export const VIP_GIFT_STORAGE_ENTRIES: GiftStorageCatalogEntry[] = [
  {
    id: 'vip-ext-01',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '01_botiquin_tactico.jpg',
    displayName: 'Botiquín Táctico',
    order: 1,
    coinCost: 1680,
    accentColor: '#4ADE80',
    iconKey: 'package',
    originalBgStyle: 'linear-gradient(135deg, #142B1D 0%, #09130D 100%)',
    aliases: ['botiquin tactico', 'botiquin tactico vip'],
  },
  {
    id: 'vip-01',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '01_vip_pionero_supremo.jpg',
    displayName: 'Pionero Supremo VIP',
    order: 2,
    coinCost: 1680,
    accentColor: '#FBBF24',
    iconKey: 'crown',
    originalBgStyle: 'linear-gradient(135deg, #2A2010 0%, #110D06 100%)',
    aliases: ['pionero supremo', 'pionero supremo vip', 'vip pionero supremo'],
  },
  {
    id: 'vip-ext-02',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '02.granada.toxica.jpg',
    displayName: 'Granada Tóxica',
    order: 3,
    coinCost: 1820,
    accentColor: '#A3E635',
    iconKey: 'radiation',
    originalBgStyle: 'linear-gradient(135deg, #1E2E12 0%, #0D1407 100%)',
    aliases: ['granada toxica', 'granada toxica vip'],
  },
  {
    id: 'vip-02',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '02_vip_nucleo_neon.jpg',
    displayName: 'Núcleo Neón VIP',
    order: 4,
    coinCost: 1960,
    accentColor: '#38BDF8',
    iconKey: 'zap',
    originalBgStyle: 'linear-gradient(135deg, #112438 0%, #07111C 100%)',
    aliases: ['nucleo neon', 'nucleo neon vip', 'vip nucleo neon'],
  },
  {
    id: 'vip-ext-03',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '03.caja.suministro.vip.jpg',
    displayName: 'Caja Suministro VIP',
    order: 5,
    coinCost: 2100,
    accentColor: '#FBBF24',
    iconKey: 'package',
    originalBgStyle: 'linear-gradient(135deg, #33240F 0%, #160F06 100%)',
    aliases: ['caja suministro vip'],
  },
  {
    id: 'vip-03',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '03_vip_furia_carmesi.jpg',
    displayName: 'Furia Carmesí VIP',
    order: 6,
    coinCost: 2240,
    accentColor: '#F87171',
    iconKey: 'flame',
    originalBgStyle: 'linear-gradient(135deg, #381418 0%, #17080A 100%)',
    aliases: ['furia carmesi', 'furia carmesi vip', 'vip furia carmesi'],
  },
  {
    id: 'vip-ext-04',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '04.baliza.extraccion.jpg',
    displayName: 'Baliza de Extracción',
    order: 7,
    coinCost: 2380,
    accentColor: '#38BDF8',
    iconKey: 'radio',
    originalBgStyle: 'linear-gradient(135deg, #12283B 0%, #07111A 100%)',
    aliases: ['baliza extraccion', 'baliza de extraccion'],
  },
  {
    id: 'vip-04',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '04_vip_tormenta_electrica.jpg',
    displayName: 'Tormenta Eléctrica VIP',
    order: 8,
    coinCost: 2520,
    accentColor: '#60A5FA',
    iconKey: 'zap',
    originalBgStyle: 'linear-gradient(135deg, #1A2742 0%, #0B111E 100%)',
    aliases: [
      'tormenta electrica',
      'tormenta electrica vip',
      'vip tormenta electrica',
    ],
  },
  {
    id: 'vip-ext-05',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '05.mira.optica.avanzada.jpg',
    displayName: 'Mira Óptica Avanzada',
    order: 9,
    coinCost: 2660,
    accentColor: '#22D3EE',
    iconKey: 'crosshair',
    originalBgStyle: 'linear-gradient(135deg, #102B36 0%, #061319 100%)',
    aliases: ['mira optica avanzada'],
  },
  {
    id: 'vip-05',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '05_vip_corona_de_titanio.jpg',
    displayName: 'Corona de Titanio VIP',
    order: 10,
    coinCost: 2800,
    accentColor: '#E2E8F0',
    iconKey: 'crown',
    originalBgStyle: 'linear-gradient(135deg, #272D38 0%, #111419 100%)',
    aliases: [
      'corona de titanio',
      'corona de titanio vip',
      'vip corona de titanio',
    ],
  },
  {
    id: 'vip-ext-06',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '06.placa.reconocido.jpg',
    displayName: 'Placa Reconocido',
    order: 11,
    coinCost: 2940,
    accentColor: '#E2E8F0',
    iconKey: 'tag',
    originalBgStyle: 'linear-gradient(135deg, #262C36 0%, #101318 100%)',
    aliases: ['placa reconocido'],
  },
  {
    id: 'vip-06',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '06_vip_hoja_de_plasma.jpg',
    displayName: 'Hoja de Plasma VIP',
    order: 12,
    coinCost: 3080,
    accentColor: '#C084FC',
    iconKey: 'sword',
    originalBgStyle: 'linear-gradient(135deg, #2B1A3D 0%, #120B1B 100%)',
    aliases: ['hoja de plasma', 'hoja de plasma vip', 'vip hoja de plasma'],
  },
  {
    id: 'vip-ext-07',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '07.condecoracion.estrella.jpg',
    displayName: 'Condecoración Estrella',
    order: 13,
    coinCost: 3290,
    accentColor: '#FBBF24',
    iconKey: 'award',
    originalBgStyle: 'linear-gradient(135deg, #362610 0%, #171006 100%)',
    aliases: ['condecoracion estrella'],
  },
  {
    id: 'vip-07',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '07_vip_vortice_galactico.jpg',
    displayName: 'Vórtice Galáctico VIP',
    order: 14,
    coinCost: 3500,
    accentColor: '#A78BFA',
    iconKey: 'radar',
    originalBgStyle: 'linear-gradient(135deg, #231B3E 0%, #0E0B1A 100%)',
    aliases: [
      'vortice galactico',
      'vortice galactico vip',
      'vip vortice galactico',
    ],
  },
  {
    id: 'vip-ext-08',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '08.helicoptero.dorado.jpg',
    displayName: 'Helicóptero Dorado',
    order: 15,
    coinCost: 3710,
    accentColor: '#FACC15',
    iconKey: 'plane',
    originalBgStyle: 'linear-gradient(135deg, #3B2B10 0%, #181106 100%)',
    aliases: ['helicoptero dorado'],
  },
  {
    id: 'vip-08',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '08_vip_reactor_overdrive.jpg',
    displayName: 'Reactor Overdrive VIP',
    order: 16,
    coinCost: 3920,
    accentColor: '#FB923C',
    iconKey: 'radiation',
    originalBgStyle: 'linear-gradient(135deg, #3A1F0E 0%, #170C05 100%)',
    aliases: [
      'reactor overdrive',
      'reactor overdrive vip',
      'vip reactor overdrive',
    ],
  },
  {
    id: 'vip-ext-09',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '09.ojiva.nuclear.dorada.jpg',
    displayName: 'Ojiva Nuclear Dorada',
    order: 17,
    coinCost: 4130,
    accentColor: '#FDE047',
    iconKey: 'radiation',
    originalBgStyle: 'linear-gradient(135deg, #402C0C 0%, #1A1205 100%)',
    aliases: ['ojiva nuclear dorada'],
  },
  {
    id: 'vip-09',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '09_vip_aguila_de_neon.jpg',
    displayName: 'Águila de Neón VIP',
    order: 18,
    coinCost: 4340,
    accentColor: '#22D3EE',
    iconKey: 'plane',
    originalBgStyle: 'linear-gradient(135deg, #0E2B38 0%, #06131A 100%)',
    aliases: ['aguila de neon', 'aguila de neon vip', 'vip aguila de neon'],
  },
  {
    id: 'vip-ext-10',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '10.corona.soberana.vip.jpg',
    displayName: 'Corona Soberana VIP',
    order: 19,
    coinCost: 4550,
    accentColor: '#FACC15',
    iconKey: 'crown',
    originalBgStyle: 'linear-gradient(135deg, #3D2B10 0%, #1A1206 100%)',
    aliases: ['corona soberana', 'corona soberana vip'],
  },
  {
    id: 'vip-10',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '10_vip_reliquia_legendaria.jpg',
    displayName: 'Reliquia Legendaria VIP',
    order: 20,
    coinCost: 4760,
    accentColor: '#FACC15',
    iconKey: 'trophy',
    originalBgStyle: 'linear-gradient(135deg, #3D2B10 0%, #1A1206 100%)',
    aliases: [
      'reliquia legendaria',
      'reliquia legendaria vip',
      'vip reliquia legendaria',
    ],
  },
  {
    id: 'vip-11',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '11_vip_pistola_de_neon.jpg',
    displayName: 'Pistola de Neón VIP',
    order: 21,
    coinCost: 5320,
    accentColor: '#F472B6',
    iconKey: 'crosshair',
    originalBgStyle: 'linear-gradient(135deg, #38172B 0%, #170912 100%)',
    aliases: ['pistola de neon', 'pistola de neon vip', 'vip pistola de neon'],
  },
  {
    id: 'vip-12',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '12_vip_escopeta_furia.jpg',
    displayName: 'Escopeta Furia VIP',
    order: 22,
    coinCost: 5880,
    accentColor: '#EF4444',
    iconKey: 'flame',
    originalBgStyle: 'linear-gradient(135deg, #3D1414 0%, #180707 100%)',
    legacyFileNames: ['12_escopeta_furia.jpg'],
    aliases: ['escopeta furia', 'escopeta furia vip', 'vip escopeta furia'],
  },
  {
    id: 'vip-13',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '13_vip_subfusil_tormenta.jpg',
    displayName: 'Subfusil Tormenta VIP',
    order: 23,
    coinCost: 6440,
    accentColor: '#38BDF8',
    iconKey: 'zap',
    originalBgStyle: 'linear-gradient(135deg, #132A3E 0%, #07121C 100%)',
    legacyFileNames: ['13_subfusil_tormenta.jpg'],
    aliases: [
      'subfusil tormenta',
      'subfusil tormenta vip',
      'vip subfusil tormenta',
    ],
  },
  {
    id: 'vip-14',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '14_vip_fusil_soberano.jpg',
    displayName: 'Fusil Soberano VIP',
    order: 24,
    coinCost: 7000,
    accentColor: '#FBBF24',
    iconKey: 'target',
    originalBgStyle: 'linear-gradient(135deg, #42290E 0%, #1B1005 100%)',
    legacyFileNames: ['14_fusil_soberano.jpg'],
    aliases: ['fusil soberano', 'fusil soberano vip', 'vip fusil soberano'],
  },
  {
    id: 'vip-15',
    tier: 'vip',
    bucket: GIFT_STORAGE_BUCKETS.vip,
    fileName: '15_vip_arsenal_supremo.jpg',
    displayName: 'Arsenal Supremo VIP',
    order: 25,
    coinCost: 8400,
    accentColor: '#FDE047',
    iconKey: 'crown',
    originalBgStyle: 'linear-gradient(135deg, #47300D 0%, #1E1305 100%)',
    legacyFileNames: ['15_arsenal_supremo.jpg'],
    aliases: ['arsenal supremo', 'arsenal supremo vip', 'vip arsenal supremo'],
  },
];

function applyBlockPricingToEntries(
  tacticalEntries: GiftStorageCatalogEntry[],
  vipEntries: GiftStorageCatalogEntry[]
): Record<string, number> {
  const priceById: Record<string, number> = {};

  const sortedTactical = [...tacticalEntries].sort((a, b) => a.order - b.order);
  let paidTacticalIndex = 0;
  for (const entry of sortedTactical) {
    if (entry.id === FREE_GIFT_ID) {
      entry.coinCost = 0;
      priceById[entry.id] = 0;
      continue;
    }
    const blockIdx = Math.min(
      TACTICAL_GIFT_PRICE_BLOCKS.length - 1,
      Math.floor(paidTacticalIndex / GIFT_PRICE_BLOCK_SIZE)
    );
    const price = TACTICAL_GIFT_PRICE_BLOCKS[blockIdx];
    entry.coinCost = price;
    priceById[entry.id] = price;
    paidTacticalIndex += 1;
  }

  const sortedVip = [...vipEntries].sort((a, b) => a.order - b.order);
  sortedVip.forEach((entry, vipIndex) => {
    const blockIdx = Math.min(
      VIP_GIFT_PRICE_BLOCKS.length - 1,
      Math.floor(vipIndex / GIFT_PRICE_BLOCK_SIZE)
    );
    const price = VIP_GIFT_PRICE_BLOCKS[blockIdx];
    entry.coinCost = price;
    priceById[entry.id] = price;
  });

  return priceById;
}

export const AUTHORITATIVE_GIFT_PRICE_BY_ID: Record<string, number> =
  applyBlockPricingToEntries(
    TACTICAL_GIFT_STORAGE_ENTRIES,
    VIP_GIFT_STORAGE_ENTRIES
  );

export function getAuthoritativeGiftPrice(
  giftId: string | undefined | null,
  fallbackPrice = 0
): number {
  const key = String(giftId || '').trim();
  if (key && Object.prototype.hasOwnProperty.call(AUTHORITATIVE_GIFT_PRICE_BY_ID, key)) {
    return AUTHORITATIVE_GIFT_PRICE_BY_ID[key];
  }
  return Math.max(0, Math.floor(Number(fallbackPrice) || 0));
}

export const ALL_GIFT_STORAGE_ENTRIES: GiftStorageCatalogEntry[] = [
  ...TACTICAL_GIFT_STORAGE_ENTRIES,
  ...VIP_GIFT_STORAGE_ENTRIES,
];

function normalizeGiftLookupKey(value: string): string {
  return formatGiftDisplayName(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const TACTICAL_ENTRY_BY_ID: Record<string, GiftStorageCatalogEntry> = {};
const TACTICAL_ENTRY_BY_FILENAME_LOWER: Record<string, GiftStorageCatalogEntry> = {};
const TACTICAL_ENTRY_BY_NORMALIZED_NAME: Record<string, GiftStorageCatalogEntry> = {};

const VIP_ENTRY_BY_ID: Record<string, GiftStorageCatalogEntry> = {};
const VIP_ENTRY_BY_FILENAME_LOWER: Record<string, GiftStorageCatalogEntry> = {};
const VIP_ENTRY_BY_NORMALIZED_NAME: Record<string, GiftStorageCatalogEntry> = {};

const ENTRY_BY_ID: Record<string, GiftStorageCatalogEntry> = {};
const ENTRY_BY_FILENAME_LOWER: Record<string, GiftStorageCatalogEntry> = {};
const ENTRY_BY_NORMALIZED_NAME: Record<string, GiftStorageCatalogEntry> = {};

export const GIFT_STORAGE_FALLBACK_FILES: Record<string, GiftFallbackStorageEntry> =
  {};

function registerEntryInMaps(
  entry: GiftStorageCatalogEntry,
  byId: Record<string, GiftStorageCatalogEntry>,
  byFile: Record<string, GiftStorageCatalogEntry>,
  byName: Record<string, GiftStorageCatalogEntry>
) {
  byId[entry.id.toLowerCase()] = entry;
  byFile[entry.fileName.toLowerCase()] = entry;

  for (const legacy of entry.legacyFileNames ?? []) {
    byFile[legacy.toLowerCase()] = entry;
  }

  const normalizedDisplay = normalizeGiftLookupKey(entry.displayName);
  if (normalizedDisplay) {
    byName[normalizedDisplay] = entry;
  }
  const normalizedFile = normalizeGiftLookupKey(entry.fileName);
  if (normalizedFile) {
    byName[normalizedFile] = entry;
  }
  for (const alias of entry.aliases ?? []) {
    const cleanAlias = alias
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
    if (cleanAlias) {
      byName[cleanAlias] = entry;
    }
  }
}

for (const entry of TACTICAL_GIFT_STORAGE_ENTRIES) {
  GIFT_STORAGE_FALLBACK_FILES[entry.id] = {
    tier: entry.tier,
    fileName: entry.fileName,
  };
  registerEntryInMaps(
    entry,
    TACTICAL_ENTRY_BY_ID,
    TACTICAL_ENTRY_BY_FILENAME_LOWER,
    TACTICAL_ENTRY_BY_NORMALIZED_NAME
  );
  registerEntryInMaps(
    entry,
    ENTRY_BY_ID,
    ENTRY_BY_FILENAME_LOWER,
    ENTRY_BY_NORMALIZED_NAME
  );
}

for (const entry of VIP_GIFT_STORAGE_ENTRIES) {
  GIFT_STORAGE_FALLBACK_FILES[entry.id] = {
    tier: entry.tier,
    fileName: entry.fileName,
  };
  registerEntryInMaps(
    entry,
    VIP_ENTRY_BY_ID,
    VIP_ENTRY_BY_FILENAME_LOWER,
    VIP_ENTRY_BY_NORMALIZED_NAME
  );
  registerEntryInMaps(
    entry,
    ENTRY_BY_ID,
    ENTRY_BY_FILENAME_LOWER,
    ENTRY_BY_NORMALIZED_NAME
  );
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

function decodeOnceSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Construye una URL pública de Supabase Storage evitando doble encodeURIComponent:
 * decodifica una vez si ya venía codificado y codifica cada segmento por separado.
 * `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodeURIComponent(filename)}`
 */
export function resolveGiftStoragePublicUrl(
  bucketName: string,
  storagePath: string
): string {
  const cleanBucket = decodeOnceSafe(bucketName.trim());
  const cleanSegments = storagePath
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map((seg) => decodeOnceSafe(seg.trim()))
    .filter((seg) => seg.length > 0 && seg !== '.' && seg !== '..');

  if (!cleanBucket || cleanSegments.length === 0) {
    return '';
  }

  const supabaseUrl = SUPABASE_URL.replace(/\/+$/, '');
  const encodedBucket = encodeURIComponent(cleanBucket);
  const encodedFile = cleanSegments
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `${supabaseUrl}/storage/v1/object/public/${encodedBucket}/${encodedFile}`;
}

export function resolveNormalGiftImageUrl(fileName: string): string {
  return resolveGiftStoragePublicUrl(GIFT_STORAGE_BUCKETS.normal, fileName);
}

export function resolveVipGiftImageUrl(fileName: string): string {
  return resolveGiftStoragePublicUrl(GIFT_STORAGE_BUCKETS.vip, fileName);
}

function normalizeGiftBucketName(rawBucket: string, isVip: boolean): string {
  if (isVip) {
    return GIFT_STORAGE_BUCKETS.vip;
  }
  const trimmed = decodeOnceSafe(rawBucket.trim());
  if (!trimmed) {
    return GIFT_STORAGE_BUCKETS.normal;
  }
  if (trimmed === 'Regalos normales' || trimmed === 'Regalos tácticos') {
    return GIFT_STORAGE_BUCKETS.normal;
  }
  if (
    trimmed === 'Regalos VIP' ||
    trimmed === 'Regalos VIP premium' ||
    trimmed === 'Regalos VIP premiun'
  ) {
    return GIFT_STORAGE_BUCKETS.vip;
  }
  return trimmed;
}

function extractFileNameFromPathOrUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const withoutQuery = trimmed.split('?')[0];
  const lastSegment = withoutQuery.split('/').pop() || '';
  return decodeOnceSafe(lastSegment).trim();
}

export function resolveExplicitGiftStorageEntry(
  gift: Pick<
    GiftUrlInput,
    | 'id'
    | 'name'
    | 'tier'
    | 'isVipExclusive'
    | 'storagePath'
    | 'storage_path'
    | 'originalAssetSlot'
  >
): GiftStorageCatalogEntry | undefined {
  const isVip = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
  const idKey = String(gift.id || '').trim().toLowerCase();
  const rawFileName = extractFileNameFromPathOrUrl(
    gift.storage_path || gift.storagePath || gift.originalAssetSlot
  );
  const fileKey = rawFileName.toLowerCase();
  const nameKey = gift.name ? normalizeGiftLookupKey(gift.name) : '';

  if (isVip) {
    if (idKey && VIP_ENTRY_BY_ID[idKey]) {
      return VIP_ENTRY_BY_ID[idKey];
    }
    if (fileKey && VIP_ENTRY_BY_FILENAME_LOWER[fileKey]) {
      return VIP_ENTRY_BY_FILENAME_LOWER[fileKey];
    }
    if (nameKey && VIP_ENTRY_BY_NORMALIZED_NAME[nameKey]) {
      return VIP_ENTRY_BY_NORMALIZED_NAME[nameKey];
    }
    return undefined;
  }

  if (idKey && ENTRY_BY_ID[idKey]) {
    return ENTRY_BY_ID[idKey];
  }
  if (fileKey && ENTRY_BY_FILENAME_LOWER[fileKey]) {
    return ENTRY_BY_FILENAME_LOWER[fileKey];
  }
  if (nameKey && ENTRY_BY_NORMALIZED_NAME[nameKey]) {
    return ENTRY_BY_NORMALIZED_NAME[nameKey];
  }

  return undefined;
}

export function getGiftFallbackStorageEntry(
  gift: Pick<
    GiftUrlInput,
    'id' | 'name' | 'tier' | 'isVipExclusive' | 'storagePath' | 'storage_path'
  >
): GiftFallbackStorageEntry | undefined {
  const entry = resolveExplicitGiftStorageEntry(gift);
  if (!entry) return undefined;
  return { tier: entry.tier, fileName: entry.fileName };
}

function getRawExplicitGiftUrl(gift: GiftUrlInput): string {
  const candidate = String(
    gift.public_url || gift.image_url || gift.imageUrl || gift.originalAssetSlot || ''
  ).trim();
  if (
    candidate.startsWith('https://') ||
    candidate.startsWith('http://') ||
    candidate.startsWith('/')
  ) {
    return candidate;
  }
  return '';
}

/**
 * Obtiene la URL pública real de un regalo en Supabase Storage usando el diccionario explícito
 * de archivos reales ("Regalos tacticos" y "Regalos VIP premlun") sin doble encodeURIComponent.
 * Los regalos VIP usan exclusivamente el bucket "Regalos VIP premlun".
 */
export function getGiftPublicUrl(gift: GiftUrlInput): string {
  const isVip = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
  const mappedEntry = resolveExplicitGiftStorageEntry(gift);
  if (mappedEntry) {
    const bucket = isVip ? GIFT_STORAGE_BUCKETS.vip : mappedEntry.bucket;
    return resolveGiftStoragePublicUrl(bucket, mappedEntry.fileName);
  }

  const explicitUrl = String(
    gift.image_url || gift.imageUrl || gift.public_url || ''
  ).trim();
  if (
    explicitUrl.startsWith('https://') ||
    explicitUrl.startsWith('http://') ||
    explicitUrl.startsWith('/')
  ) {
    const fileFromUrl = extractFileNameFromPathOrUrl(explicitUrl);
    if (isVip && fileFromUrl) {
      return resolveVipGiftImageUrl(fileFromUrl);
    }
    const remapped = fileFromUrl
      ? ENTRY_BY_FILENAME_LOWER[fileFromUrl.toLowerCase()]
      : undefined;
    if (remapped) {
      return resolveGiftStoragePublicUrl(remapped.bucket, remapped.fileName);
    }
    return explicitUrl;
  }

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

  return String(gift.originalAssetSlot || '').trim();
}

export function resolveGiftImageUrl(gift: GiftUrlInput): string {
  return getGiftPublicUrl(gift);
}

/**
 * Devuelve la URL principal (codificada una sola vez) y, si falla, un único fallback
 * a la URL sin re-codificar (por si el servicio ya devolvió publicUrl).
 */
export function getGiftCandidateImageUrls(gift: GiftUrlInput): string[] {
  const urls: string[] = [];
  const isVip = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
  const pushUnique = (value?: string | null) => {
    const trimmed = String(value || '').trim();
    if (trimmed && !urls.includes(trimmed)) {
      urls.push(trimmed);
    }
  };

  const primary = getGiftPublicUrl(gift);
  pushUnique(primary);

  // Un solo fallback a la URL sin re-codificar (ej. publicUrl/image_url ya devuelto por el servicio).
  const rawPublicUrl = getRawExplicitGiftUrl(gift);
  if (rawPublicUrl && rawPublicUrl !== primary) {
    pushUnique(rawPublicUrl);
  }

  if (isVip) {
    return urls.slice(0, 2);
  }

  const mapped = resolveExplicitGiftStorageEntry(gift);
  if (mapped) {
    pushUnique(resolveGiftStoragePublicUrl(mapped.bucket, mapped.fileName));
    return urls;
  }

  if (gift.fallbackAssetSlot) {
    const fallbackFile = extractFileNameFromPathOrUrl(
      gift.fallbackAssetSlot
    ).toLowerCase();
    if (!fallbackFile || !TACTICAL_ENTRY_BY_FILENAME_LOWER[fallbackFile]) {
      pushUnique(gift.fallbackAssetSlot);
    }
  }

  pushUnique(gift.originalAssetSlot);

  return urls;
}

function buildGiftItemFromStorageEntry(
  entry: GiftStorageCatalogEntry,
  existing?: GiftItem
): GiftItem {
  const isVip = entry.tier === 'vip';
  const publicUrl = resolveGiftStoragePublicUrl(entry.bucket, entry.fileName);
  const coinCost = getAuthoritativeGiftPrice(entry.id, entry.coinCost);

  return {
    id: entry.id,
    order: entry.order,
    name: formatGiftDisplayName(entry.displayName) || entry.displayName,
    tier: entry.tier,
    isVipExclusive: isVip ? true : existing?.isVipExclusive,
    acquisition: coinCost === 0 && !isVip ? 'Gratis' : 'Link Coins',
    coinCost,
    originalBgStyle: existing?.originalBgStyle ?? entry.originalBgStyle,
    accentColor: existing?.accentColor ?? entry.accentColor,
    iconKey: existing?.iconKey ?? entry.iconKey,
    bucketName: entry.bucket,
    storagePath: entry.fileName,
    originalAssetSlot: publicUrl,
  };
}

/**
 * Devuelve el catálogo completo y exacto desde Supabase Storage:
 * 39 Regalos Tácticos ("Regalos tacticos") + 25 Regalos VIP Premium ("Regalos VIP premlun"),
 * con nombres limpios y URLs públicas exactas.
 */
export function getCompleteStorageGiftsCatalog(
  baseCatalog: GiftItem[] = []
): GiftItem[] {
  const baseById = new Map<string, GiftItem>();
  for (const item of baseCatalog) {
    baseById.set(item.id, item);
  }

  return ALL_GIFT_STORAGE_ENTRIES.map((entry) =>
    buildGiftItemFromStorageEntry(entry, baseById.get(entry.id))
  );
}

let cachedSyncedCatalog: GiftItem[] | null = null;

interface GiftCatalogCachePayload {
  version: string;
  items: GiftItem[];
  updatedAt: number;
}

function writeCachedGiftsCatalog(items: GiftItem[]): void {
  cachedSyncedCatalog = items;
  if (typeof window === 'undefined') return;
  try {
    const payload: GiftCatalogCachePayload = {
      version: GIFT_PRICE_CATALOG_VERSION,
      items,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(GIFT_CATALOG_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

function readCachedGiftsCatalog(): GiftItem[] | null {
  if (cachedSyncedCatalog && cachedSyncedCatalog.length > 0) {
    return cachedSyncedCatalog;
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GIFT_CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GiftCatalogCachePayload>;
    if (
      parsed.version !== GIFT_PRICE_CATALOG_VERSION ||
      !Array.isArray(parsed.items) ||
      parsed.items.length === 0
    ) {
      window.localStorage.removeItem(GIFT_CATALOG_CACHE_KEY);
      return null;
    }
    const normalized = parsed.items.map((item) => {
      const coinCost = getAuthoritativeGiftPrice(item.id, item.coinCost);
      const isVip = Boolean(item.isVipExclusive) || item.tier === 'vip';
      return {
        ...item,
        coinCost,
        acquisition: coinCost === 0 && !isVip ? ('Gratis' as const) : ('Link Coins' as const),
      };
    });
    cachedSyncedCatalog = normalized;
    return normalized;
  } catch {
    try {
      window.localStorage.removeItem(GIFT_CATALOG_CACHE_KEY);
    } catch {
      // ignore
    }
    return null;
  }
}

/**
 * Limpia la caché local y en memoria del catálogo de regalos (usado por "Actualizar aplicación").
 */
export function clearGiftCatalogCache(): void {
  cachedSyncedCatalog = null;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GIFT_CATALOG_CACHE_KEY);
    const keyMatcher = /gift.*catalog|catalog.*gift|codlink:gifts/i;
    for (const storage of [window.localStorage, window.sessionStorage]) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key && keyMatcher.test(key)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => storage.removeItem(key));
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Consulta la tabla `public.gifts` en Supabase (si existe y tiene filas activas)
 * y sincroniza sobre el catálogo completo de 39 Regalos Tácticos + 25 Regalos VIP Premium,
 * manteniendo SIEMPRE los precios autoritativos de bloques (fuente única de verdad).
 */
export async function fetchSyncedGiftsCatalogFromSupabase(
  baseCatalog: GiftItem[]
): Promise<GiftItem[]> {
  const completeBase = getCompleteStorageGiftsCatalog(baseCatalog);
  // Descartar caché si pertenece a una versión anterior de precios
  readCachedGiftsCatalog();

  try {
    const { data, error } = await supabase
      .from('gifts')
      .select(
        'code, name, tier, bucket_name, storage_path, public_url, price_coins, is_active, sort_order, accent_color, icon_key'
      )
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error || !Array.isArray(data) || data.length === 0) {
      writeCachedGiftsCatalog(completeBase);
      return completeBase;
    }

    const byKey = new Map<string, GiftItem>();
    for (const item of completeBase) {
      byKey.set(item.id, item);
      if (item.storagePath) {
        byKey.set(item.storagePath.toLowerCase(), item);
      }
    }

    for (const row of data as SupabaseGiftRow[]) {
      const code = String(row.code || '').trim();
      if (!code) continue;
      const matchedEntry = resolveExplicitGiftStorageEntry({
        id: code,
        name: row.name,
        storage_path: row.storage_path,
        originalAssetSlot: row.public_url,
      });
      const existing =
        byKey.get(code) ??
        (matchedEntry ? byKey.get(matchedEntry.id) : undefined);

      const isVip =
        matchedEntry?.tier === 'vip' ||
        String(row.tier || '').toLowerCase() === 'vip';
      const bucket = matchedEntry
        ? matchedEntry.bucket
        : normalizeGiftBucketName(String(row.bucket_name || ''), isVip);
      const path = matchedEntry
        ? matchedEntry.fileName
        : String(row.storage_path || '').trim() || existing?.storagePath || '';
      const computedUrl = path
        ? resolveGiftStoragePublicUrl(bucket, path)
        : '';
      const rawPublicUrl = String(row.public_url || '').trim();
      const resolvedUrl =
        computedUrl ||
        (rawPublicUrl.startsWith('https://') ? rawPublicUrl : '') ||
        existing?.originalAssetSlot ||
        '';
      const dbPrice = Math.max(0, Math.floor(Number(row.price_coins ?? 0)));
      const targetId = existing?.id ?? code;
      const price = getAuthoritativeGiftPrice(targetId, dbPrice);
      const rawDisplayName = String(
        matchedEntry?.displayName || row.name || existing?.name || code
      );
      const cleanDisplayName =
        formatGiftDisplayName(rawDisplayName) || rawDisplayName;

      const updated: GiftItem = {
        id: targetId,
        order: Number(row.sort_order ?? existing?.order ?? byKey.size + 1),
        name: cleanDisplayName,
        tier: isVip ? 'vip' : 'normal',
        isVipExclusive: isVip,
        acquisition: price === 0 && !isVip ? 'Gratis' : 'Link Coins',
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
      };

      byKey.set(updated.id, updated);
    }

    const mergedUnique = new Map<string, GiftItem>();
    for (const item of completeBase) {
      mergedUnique.set(item.id, byKey.get(item.id) ?? item);
    }
    for (const item of byKey.values()) {
      if (!mergedUnique.has(item.id)) {
        mergedUnique.set(item.id, item);
      }
    }

    const finalCatalog = Array.from(mergedUnique.values());
    writeCachedGiftsCatalog(finalCatalog);
    return finalCatalog;
  } catch {
    return completeBase;
  }
}
