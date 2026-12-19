export const MEDALS_STORAGE_BUCKET = 'Medallas tacticas';

export const MEDAL_BASE_URL =
  'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Medallas%20tacticas/';

export const MEDALS_STORAGE_BASE_URL = MEDAL_BASE_URL.replace(/\/+$/, '');

export const MIN_MEDAL_LC_PRICE = 2500;
export const MEDAL_BATCH_DISCOUNT_FACTOR = 0.8;
export const MEDAL_BATCH_QUANTITIES = [5, 10, 15] as const;

export function getEffectiveMedalPriceLc(
  priceLc: number,
  isFounder: boolean
): number {
  if (isFounder) return 0;
  return Math.max(MIN_MEDAL_LC_PRICE, Math.round(Number(priceLc) || 0));
}

export function getMedalBatchPricing(
  unitLcPrice: number,
  quantity: number,
  isFounder: boolean
): {
  baseUnitLc: number;
  discountedUnitLc: number;
  baseTotalLc: number;
  totalLc: number;
  savingsLc: number;
} {
  const safeBaseUnit = Math.max(
    MIN_MEDAL_LC_PRICE,
    Math.round(Number(unitLcPrice) || 0)
  );
  const safeQty = Math.max(1, Math.floor(Number(quantity) || 1));
  const baseTotalLc = safeBaseUnit * safeQty;
  const discountedUnitLc = Math.round(safeBaseUnit * MEDAL_BATCH_DISCOUNT_FACTOR);
  const discountedTotalLc = Math.round(
    safeBaseUnit * safeQty * MEDAL_BATCH_DISCOUNT_FACTOR
  );

  if (isFounder) {
    return {
      baseUnitLc: safeBaseUnit,
      discountedUnitLc: 0,
      baseTotalLc,
      totalLc: 0,
      savingsLc: baseTotalLc,
    };
  }

  return {
    baseUnitLc: safeBaseUnit,
    discountedUnitLc,
    baseTotalLc,
    totalLc: discountedTotalLc,
    savingsLc: Math.max(0, baseTotalLc - discountedTotalLc),
  };
}

export type MedalCategory = 'progresion' | 'social' | 'evento' | 'especial' | 'rol';

export type MedalUnlockMethod =
  | 'merit'
  | 'lc_purchase'
  | 'purchase_lc'
  | 'friend_gift'
  | 'event_grant'
  | 'founder_grant';

export type MedalEventScope =
  | 'armeria'
  | 'muro_victoria'
  | 'escuadras'
  | 'general';

export type MedalIconKey =
  | 'crosshair'
  | 'shield'
  | 'trophy'
  | 'video'
  | 'users'
  | 'shopping-bag'
  | 'sparkles'
  | 'crown'
  | 'heart'
  | 'award'
  | 'target'
  | 'zap'
  | 'life-buoy'
  | 'flame'
  | 'radar'
  | 'swords';

export interface TacticalMedal {
  id: string;
  slug: string;
  dbCode?: string;
  name: string;
  shortName: string;
  description: string;
  meritRequirement: string;
  storagePath: string;
  publicUrl?: string;
  priceLc: number;
  accentColor: string;
  ringColor: string;
  iconKey: MedalIconKey;
  category: MedalCategory;
  sortOrder: number;
}

export const MEDAL_EVENT_SCOPES: {
  id: MedalEventScope;
  label: string;
}[] = [
  { id: 'armeria', label: 'Armería' },
  { id: 'muro_victoria', label: 'Muro de Victoria' },
  { id: 'escuadras', label: 'Escuadras' },
  { id: 'general', label: 'Evento general' },
];

export const MEDAL_CATEGORY_LABELS: Record<MedalCategory, string> = {
  progresion: 'Progresión',
  social: 'Social',
  evento: 'Eventos',
  especial: 'Especial',
  rol: 'Roles Tácticos',
};

export function getMedalOriginLabel(
  method: MedalUnlockMethod,
  eventLabel?: string | null
): string {
  switch (method) {
    case 'merit':
      return 'Desbloqueada por mérito';
    case 'lc_purchase':
    case 'purchase_lc':
      return 'Compra propia con Link Coins';
    case 'friend_gift':
      return 'Regalo de amigo';
    case 'event_grant':
      if (eventLabel && /regalo/i.test(eventLabel)) {
        return 'Regalo de amigo';
      }
      return 'Lote de evento por creador';
    case 'founder_grant':
      return 'Otorgada por el Fundador';
  }
}

export function getMedalEventScopeLabel(scope?: MedalEventScope | string): string {
  switch (scope) {
    case 'armeria':
      return 'Armería';
    case 'muro_victoria':
      return 'Muro de Victoria';
    case 'escuadras':
      return 'Escuadras';
    default:
      return 'Evento general';
  }
}

/**
 * Construye la URL pública exacta del bucket "Medallas tacticas":
 * MEDAL_BASE_URL + encodeURIComponent(storage_path.replace(/^medallas\//, ""))
 */
export function resolveMedalImageUrl(storagePathOrUrl?: string | null): string {
  const raw = String(storagePathOrUrl ?? '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;

  const withoutPrefix = raw
    .replace(/^\/+/, '')
    .replace(/^medallas\//i, '')
    .replace(/^Medallas(?:\s|%20)tacticas\//i, '');

  if (!withoutPrefix) return '';
  return MEDAL_BASE_URL + encodeURIComponent(withoutPrefix);
}

/**
 * Catálogo oficial completo de las 16 Medallas Tácticas de COD LINK
 * con sus nombres de archivo reales verificados HTTP 200 en "Medallas tacticas".
 */
export const TACTICAL_MEDALS_CATALOG: TacticalMedal[] = [
  {
    id: 'medal-armero',
    slug: 'armero',
    dbCode: 'armorer',
    name: 'Armero',
    shortName: 'Armero',
    description:
      'Reconocimiento por aportar clases competitivas y configuraciones de Armería Meta útiles para la comunidad.',
    meritRequirement: 'Publicar al menos 1 clase en la sección Armería.',
    storagePath: '01_armero.jpg',
    priceLc: 2700,
    accentColor: '#F59E0B',
    ringColor: '#FBBF24',
    iconKey: 'crosshair',
    category: 'progresion',
    sortOrder: 1,
  },
  {
    id: 'medal-lider-escuadra',
    slug: 'lider-de-escuadra',
    dbCode: 'squad_leader',
    name: 'Líder de Escuadra',
    shortName: 'Líder Escuadra',
    description:
      'Distintivo de mando para quienes organizan, convocan y dirigen una escuadra táctica activa.',
    meritRequirement: 'Crear o liderar una escuadra activa en COD LINK.',
    storagePath: '02_lider_escuadra.jpg',
    priceLc: 3000,
    accentColor: '#38BDF8',
    ringColor: '#7DD3FC',
    iconKey: 'shield',
    category: 'social',
    sortOrder: 2,
  },
  {
    id: 'medal-muro-victoria',
    slug: 'muro-de-victoria',
    dbCode: 'victory_wall',
    name: 'Muro de Victoria',
    shortName: 'Muro Victoria',
    description:
      'Insignia de combate para operadores que comparten sus victorias destacadas en el Muro de Victoria.',
    meritRequirement: 'Publicar al menos 1 partida ganada en el Muro de Victoria.',
    storagePath: '03_muro_victoria.jpg',
    priceLc: 2800,
    accentColor: '#10B981',
    ringColor: '#34D399',
    iconKey: 'trophy',
    category: 'progresion',
    sortOrder: 3,
  },
  {
    id: 'medal-creadores',
    slug: 'creadores',
    dbCode: 'creators',
    name: 'Creadores',
    shortName: 'Creadores',
    description:
      'Medalla oficial para creadores de contenido verificados que producen clips, guías o eventos.',
    meritRequirement: 'Contar con estado de Creador Verificado activo.',
    storagePath: '04_creadores.jpg',
    priceLc: 3200,
    accentColor: '#A855F7',
    ringColor: '#C084FC',
    iconKey: 'video',
    category: 'evento',
    sortOrder: 4,
  },
  {
    id: 'medal-mejor-amigo',
    slug: 'mejor-amigo',
    dbCode: 'best_friend',
    name: 'Mejor Amigo',
    shortName: 'Mejor Amigo',
    description:
      'Celebra la lealtad y el compañerismo dentro de la red de operadores de COD LINK.',
    meritRequirement: 'Tener 5 o más amistades confirmadas en COD LINK.',
    storagePath: '05_mejor_amigo.jpg',
    priceLc: 2500,
    accentColor: '#EC4899',
    ringColor: '#F472B6',
    iconKey: 'users',
    category: 'social',
    sortOrder: 5,
  },
  {
    id: 'medal-mejor-comprador',
    slug: 'mejor-comprador',
    dbCode: 'top_buyer',
    name: 'Mejor Comprador',
    shortName: 'Mejor Comprador',
    description:
      'Reconoce el apoyo constante a la economía del ecosistema COD LINK y su comunidad.',
    meritRequirement: 'Completar una recarga aprobada o adquirirla con LC.',
    storagePath: '06_mejor_comprador.jpg',
    priceLc: 4200,
    accentColor: '#EAB308',
    ringColor: '#FDE047',
    iconKey: 'shopping-bag',
    category: 'especial',
    sortOrder: 6,
  },
  {
    id: 'medal-suerte',
    slug: 'suerte',
    dbCode: 'luck',
    name: 'Suerte',
    shortName: 'Suerte',
    description:
      'Medalla de fortuna reservada para los afortunados de la Ruleta Táctica y sorteos especiales.',
    meritRequirement: 'Participar activamente en la Ruleta Táctica o premios de sorteo.',
    storagePath: '07_suerte.jpg',
    priceLc: 3100,
    accentColor: '#22C55E',
    ringColor: '#4ADE80',
    iconKey: 'sparkles',
    category: 'especial',
    sortOrder: 7,
  },
  {
    id: 'medal-vip',
    slug: 'vip',
    dbCode: 'vip_badge',
    name: 'VIP',
    shortName: 'VIP',
    description:
      'Distinción dorada para los operadores que cuentan con suscripción VIP activa en COD LINK.',
    meritRequirement: 'Activar una suscripción VIP vigente en COD LINK.',
    storagePath: '08_vip.jpg',
    priceLc: 4800,
    accentColor: '#FBBF24',
    ringColor: '#FDE68A',
    iconKey: 'crown',
    category: 'especial',
    sortOrder: 8,
  },
  {
    id: 'medal-respeto',
    slug: 'respeto',
    dbCode: 'respect',
    name: 'Respeto',
    shortName: 'Respeto',
    description:
      'Honor otorgado por juego limpio, buena actitud en chats y apoyo ejemplar a otros jugadores.',
    meritRequirement: 'Otorgable por mérito comunitario, evento o compra directa.',
    storagePath: '09_respeto.jpg',
    priceLc: 2600,
    accentColor: '#06B6D4',
    ringColor: '#22D3EE',
    iconKey: 'heart',
    category: 'social',
    sortOrder: 9,
  },
  {
    id: 'medal-mejor-jugador-mvp',
    slug: 'mejor-jugador-mvp',
    dbCode: 'mvp',
    name: 'Mejor Jugador (MVP)',
    shortName: 'MVP',
    description:
      'Máximo galardón individual para los MVP de partidas clasificatorias, torneos y eventos.',
    meritRequirement: 'Registrar una victoria destacada como MVP o ganar un evento.',
    storagePath: '10_mejor_jugador.jpg',
    priceLc: 3800,
    accentColor: '#EF4444',
    ringColor: '#F87171',
    iconKey: 'award',
    category: 'evento',
    sortOrder: 10,
  },
  {
    id: 'medal-rol-sniper',
    slug: 'rol-sniper',
    dbCode: 'role_sniper',
    name: 'Rol Sniper',
    shortName: 'Rol Sniper',
    description:
      'Especialización de precisión a larga distancia y control de ángulos clave.',
    meritRequirement: 'Desempeñar el rol Sniper en tu perfil de operador.',
    storagePath: '11_rol_sniper.jpg',
    priceLc: 3300,
    accentColor: '#60A5FA',
    ringColor: '#93C5FD',
    iconKey: 'target',
    category: 'rol',
    sortOrder: 11,
  },
  {
    id: 'medal-rol-rusher',
    slug: 'rol-rusher',
    dbCode: 'role_rusher',
    name: 'Rol Rusher',
    shortName: 'Rol Rusher',
    description:
      'Especialización de entrada agresiva, movilidad extrema y dominio en corto alcance.',
    meritRequirement: 'Desempeñar el rol Rusher en tu perfil de operador.',
    storagePath: '12_rol_rusher.jpg',
    priceLc: 3300,
    accentColor: '#F97316',
    ringColor: '#FB923C',
    iconKey: 'zap',
    category: 'rol',
    sortOrder: 12,
  },
  {
    id: 'medal-rol-soporte',
    slug: 'rol-soporte',
    dbCode: 'role_support',
    name: 'Rol Soporte',
    shortName: 'Rol Soporte',
    description:
      'Especialización en cobertura táctica, reanimaciones, rachas y control de objetivos.',
    meritRequirement: 'Desempeñar el rol Support / Soporte en tu perfil de operador.',
    storagePath: '13_soporte.jpg',
    priceLc: 3300,
    accentColor: '#14B8A6',
    ringColor: '#2DD4BF',
    iconKey: 'life-buoy',
    category: 'rol',
    sortOrder: 13,
  },
  {
    id: 'medal-rol-asalto-slayer',
    slug: 'rol-asalto-slayer',
    dbCode: 'role_slayer',
    name: 'Rol Asalto (Slayer)',
    shortName: 'Rol Slayer',
    description:
      'Especialización de presión constante y liderazgo en eliminaciones para abrir el mapa.',
    meritRequirement: 'Desempeñar el rol Slayer / Asalto en tu perfil de operador.',
    storagePath: '14_asalto.jpg',
    priceLc: 3300,
    accentColor: '#DC2626',
    ringColor: '#FB7185',
    iconKey: 'flame',
    category: 'rol',
    sortOrder: 14,
  },
  {
    id: 'medal-rol-recon',
    slug: 'rol-recon',
    dbCode: 'role_recon',
    name: 'Rol Recon',
    shortName: 'Rol Recon',
    description:
      'Especialización de inteligencia, información en tiempo real y flanqueos estratégicos.',
    meritRequirement: 'Desempeñar el rol Recon / Reconocimiento en tu perfil de operador.',
    storagePath: '15_recon.jpg',
    priceLc: 3300,
    accentColor: '#818CF8',
    ringColor: '#A5B4FC',
    iconKey: 'radar',
    category: 'rol',
    sortOrder: 15,
  },
  {
    id: 'medal-armas-favoritas',
    slug: 'armas-favoritas',
    dbCode: 'favorite_weapons',
    name: 'Armas Favoritas',
    shortName: 'Armas Fav.',
    description:
      'Reconoce la identidad personal de tu arsenal favorito en el Refugio (distinta a Armería Meta).',
    meritRequirement: 'Configurar al menos 1 arma favorita en tu perfil de Refugio.',
    storagePath: '16_mis_armas_favoritas.jpg',
    priceLc: 2900,
    accentColor: '#D97706',
    ringColor: '#F59E0B',
    iconKey: 'swords',
    category: 'progresion',
    sortOrder: 16,
  },
];

export function findTacticalMedalBySlugOrId(
  identifier?: string | null,
  catalog: TacticalMedal[] = TACTICAL_MEDALS_CATALOG
): TacticalMedal | undefined {
  const clean = String(identifier ?? '').trim().toLowerCase();
  if (!clean) return undefined;
  return catalog.find(
    (m) =>
      m.id.toLowerCase() === clean ||
      m.slug.toLowerCase() === clean ||
      (m.dbCode && m.dbCode.toLowerCase() === clean) ||
      m.name.toLowerCase() === clean
  );
}
