import { CODLINK_ASSETS, MEDIA_ASSETS } from './assetRegistry';
import {
  AnnouncementItem,
  FeedPost,
  LinkCoinPackage,
  NotificationItem,
} from '../types/codlink';

export const OPERATOR_AVATAR_PRESETS = [
  {
    id: 'ghost',
    label: 'Phantom Visor',
    url: MEDIA_ASSETS.avatarGhost,
  },
  {
    id: 'valkyrie',
    label: 'Recon Nocturno',
    url: MEDIA_ASSETS.avatarValkyrie,
  },
];

// El feed se carga directamente desde public.posts en Supabase (sin publicaciones simuladas).
export const SEED_POSTS: FeedPost[] = [];

// Enlaces e IDs configurables de pago oficial (PayPal y Binance Pay)
export const OFFICIAL_PAYPAL_EMAIL =
  import.meta.env.VITE_PAYPAL_EMAIL?.trim() || 'contacto.codlink.83@gmail.com';
export const OFFICIAL_PAYPAL_URL =
  import.meta.env.VITE_PAYPAL_VIP_URL?.trim() ||
  'https://www.paypal.com/myaccount/transfer/homepage';
export const OFFICIAL_BINANCE_PAY_ID =
  import.meta.env.VITE_BINANCE_PAY_ID?.trim() || '';
export const OFFICIAL_BINANCE_PAY_URL =
  import.meta.env.VITE_BINANCE_PAY_URL?.trim() || 'https://pay.binance.com';
export const VIP_SUBSCRIPTION_PRICE_USD = 10;
export const VIP_SUBSCRIPTION_PRICE_USDT = 10;

// Reglas económicas de regalos y bonos
export const TACTICAL_GIFT_MIN_LC_RULE = 350;
export const VIP_GIFT_BONUS_MIN_LC = 2000;

/**
 * Cálculo oficial de precios de Link Coins (USD / USDT):
 * - Tarifa base: 500 LC = $7.50 USD/USDT ($0.015 por LC)
 */
export function calculateLinkCoinPackageUsd(coins: number): number {
  const safeCoins = Math.max(0, Number(coins) || 0);
  const finalUsd = safeCoins * 0.015;
  return Math.round(finalUsd * 100) / 100;
}

export const LINK_COIN_PACKAGES: LinkCoinPackage[] = [
  {
    id: 'lc-pack-1',
    coins: 500,
    bonusCoins: 0,
    usdPrice: 7.5,
    label: 'Paquete Recon',
    imageUrl: CODLINK_ASSETS.monedaLc,
  },
  {
    id: 'lc-pack-2',
    coins: 1000,
    bonusCoins: 0,
    usdPrice: 15.0,
    label: 'Paquete Táctico',
    imageUrl: CODLINK_ASSETS.monedaCalavera,
  },
  {
    id: 'lc-pack-3',
    coins: 1500,
    bonusCoins: 300,
    usdPrice: 22.5,
    label: 'Paquete Élite (+Bono 300 LC)',
    badgeLabel: 'Bono +300 LC',
    imageUrl: CODLINK_ASSETS.linkCoin6,
  },
  {
    id: 'lc-pack-4',
    coins: 2000,
    bonusCoins: 600,
    usdPrice: 30.0,
    label: 'Paquete Comandante (+Bono 600 LC)',
    badgeLabel: 'Bono +600 LC',
    imageUrl: CODLINK_ASSETS.lcTorvellino,
  },
];

export const PROMOTIONAL_COMBO_BUNDLES: LinkCoinPackage[] = [
  {
    id: 'combo-lote-1',
    coins: 850,
    bonusCoins: 0,
    usdPrice: 10.5,
    label: 'Lote 1',
    badgeLabel: 'Combo Inicial',
    isCombo: true,
    imageUrl: CODLINK_ASSETS.monedaCalavera,
    bundleBreakdown: [
      { kind: 'lc', label: 'Link Coins', quantity: 850 },
      { kind: 'tactical_gift', label: 'Regalos Tácticos', quantity: 3 },
      { kind: 'vip_gift', label: 'Regalos VIP', quantity: 2 },
      { kind: 'wheel_ticket', label: 'Tickets de Ruleta', quantity: 3 },
    ],
  },
  {
    id: 'combo-lote-2',
    coins: 1700,
    bonusCoins: 0,
    usdPrice: 18.5,
    label: 'Lote 2',
    badgeLabel: 'Más Elegido',
    isCombo: true,
    imageUrl: CODLINK_ASSETS.linkCoin6,
    bundleBreakdown: [
      { kind: 'lc', label: 'Link Coins', quantity: 1700 },
      { kind: 'tactical_gift', label: 'Regalos Tácticos', quantity: 5 },
      { kind: 'vip_gift', label: 'Regalos VIP', quantity: 3 },
      { kind: 'wheel_ticket', label: 'Tickets de Ruleta', quantity: 5 },
    ],
  },
  {
    id: 'combo-lote-3',
    coins: 2700,
    bonusCoins: 0,
    usdPrice: 35.0,
    label: 'Lote 3',
    badgeLabel: 'Élite Total',
    isCombo: true,
    imageUrl: CODLINK_ASSETS.lcTorvellino,
    bundleBreakdown: [
      { kind: 'lc', label: 'Link Coins', quantity: 2700 },
      { kind: 'tactical_gift', label: 'Regalos Tácticos', quantity: 7 },
      { kind: 'vip_gift', label: 'Regalos VIP', quantity: 5 },
      { kind: 'wheel_ticket', label: 'Tickets de Ruleta', quantity: 7 },
      { kind: 'medal', label: 'Medallas', quantity: 3 },
    ],
  },
];

export function formatPackageSummaryLabel(pkg: LinkCoinPackage): string {
  if (pkg.bundleBreakdown && pkg.bundleBreakdown.length > 0) {
    const parts = pkg.bundleBreakdown.map((item) => {
      const qty = item.quantity.toLocaleString('es-ES');
      return item.kind === 'lc' ? `${qty} LC` : `${qty} ${item.label}`;
    });
    return `${pkg.label} · ${parts.join(' + ')}`;
  }
  const totalCoins = pkg.coins + pkg.bonusCoins;
  return `${pkg.label} (${totalCoins.toLocaleString('es-ES')} LC)`;
}

export const LINK_COIN_PASS_CHESTS: LinkCoinPackage[] = [
  {
    id: 'lc-chest-weekly',
    coins: 600,
    bonusCoins: 90,
    usdPrice: 7.8,
    label: 'Cofre Semanal de LC',
    imageUrl: CODLINK_ASSETS.linkCoin6,
  },
  {
    id: 'lc-pass-monthly',
    coins: 1500,
    bonusCoins: 300,
    usdPrice: 19.5,
    label: 'Pase Mensual de LC',
    imageUrl: CODLINK_ASSETS.lcTorvellino,
  },
];

export const ASSISTED_RECHARGE_PRESETS: LinkCoinPackage[] = [
  {
    id: 'lc-assisted-500',
    coins: 500,
    bonusCoins: 0,
    usdPrice: 7.5,
    label: 'Recarga asistida · 500 LC',
    imageUrl: CODLINK_ASSETS.monedaLc,
  },
  {
    id: 'lc-assisted-1000',
    coins: 1000,
    bonusCoins: 0,
    usdPrice: 15.0,
    label: 'Recarga asistida · 1.000 LC',
    imageUrl: CODLINK_ASSETS.monedaCalavera,
  },
  {
    id: 'lc-assisted-1500',
    coins: 1500,
    bonusCoins: 300,
    usdPrice: 22.5,
    label: 'Recarga asistida · 1.800 LC (1.500 + 300 bono)',
    imageUrl: CODLINK_ASSETS.linkCoin6,
  },
  {
    id: 'lc-assisted-2000',
    coins: 2000,
    bonusCoins: 600,
    usdPrice: 30.0,
    label: 'Recarga asistida · 2.600 LC (2.000 + 600 bono)',
    imageUrl: CODLINK_ASSETS.lcTorvellino,
  },
];

export interface OfficialFeatureHighlight {
  id: string;
  title: string;
  detail: string;
}

export interface OfficialRoleGuide {
  id: 'normal' | 'creator' | 'founder';
  roleTitle: string;
  subtitle: string;
  capabilities: string;
}

export const FOUNDER_OFFICIAL_NEWS_TITLE =
  'Preguntas Frecuentes (FAQ) y Guía Oficial de COD LINK — Eddyboom28 (Fundador)';

export const FOUNDER_OFFICIAL_NEWS_INTRO =
  'Respuestas oficiales sobre cómo funciona COD LINK, tu Refugio, Escuadras, Armería Meta, Link Coins privadas, Ruleta Táctica, Medallas de Honor, suscripción VIP y Eventos para Creadores.';

export const FOUNDER_OFFICIAL_NEWS_BULLETS: OfficialFeatureHighlight[] = [
  {
    id: 'faq-que-es-codlink',
    title: '¿Qué es COD LINK?',
    detail:
      'Una plataforma social y táctica para jugadores de Call of Duty y shooters tácticos. Crea tu Refugio, busca escuadra, comparte clases en Armería Meta, publica logros en el Muro de Victoria, chatea en tiempo real sin el spam de WhatsApp o Telegram, colecciona Medallas de Honor y participa en eventos reales.',
  },
  {
    id: 'faq-que-puedo-hacer',
    title: '¿Qué puedo hacer dentro de la plataforma?',
    detail:
      '1) Personalizar tu Refugio con rangos, trofeos, armas favoritas y tus Medallas Tácticas públicas. 2) Subir partidas y capturas al Muro de Victoria. 3) Consultar y compartir configuraciones en Armería Meta. 4) Organizar partidas en Escuadras y Privados (chat en tiempo real con notas de voz). 5) Usar la Ruleta Táctica, enviar Regalos Tácticos/VIP y coleccionar o regalar Medallas de Honor. 6) Lanzar Eventos oficiales si eres creador y premiar ganadores con lotes de medallas.',
  },
  {
    id: 'faq-que-no-permitido',
    title: '¿Qué NO está permitido?',
    detail:
      'Spam, estafas, suplantación de identidad, enlaces sospechosos, acoso o manipulación de eventos. Tampoco está permitido reenviar o revender medallas que ya estén en tu perfil/vitrina.',
  },
  {
    id: 'faq-link-coins',
    title: '¿Cómo funcionan las Link Coins (LC)?',
    detail:
      'Es la moneda virtual oficial de COD LINK para Ruleta Táctica, regalos, medallas y lotes de eventos. Por seguridad y privacidad, el saldo de LC de cada usuario es privado y nadie más puede verlo.',
  },
  {
    id: 'faq-medallas-honor',
    title: '¿Qué son las Medallas Tácticas / Mis Medallas de Honor?',
    detail:
      '16 insignias públicas (Armero, Líder de Escuadra, Muro de Victoria, Creadores, Mejor Amigo, Mejor Comprador, Suerte, VIP, Respeto, MVP, Roles tácticos y Armas Favoritas). Al tocar cualquiera se abre en grande con su fecha exacta y origen (mérito, compra propia con LC, regalo de amigo o evento). Las medallas ya en vitrina NO se pueden transferir; solo se regalan comprándolas nuevas desde el catálogo.',
  },
  {
    id: 'faq-suscripcion-vip',
    title: '¿Qué incluye la suscripción VIP?',
    detail:
      'Distintivo especial con marcos brillantes, 20% de descuento en beneficios aplicables de la economía y acceso a Regalos VIP Premium.',
  },
  {
    id: 'faq-eventos-creadores',
    title: '¿Cómo funcionan los Eventos para Creadores?',
    detail:
      'Organizar y activar un evento cuesta 10 USD (tarifa del evento). De forma independiente, el creador puede comprar lotes de 5, 10 o 15 medallas con 20% de descuento por insignia para premiar a los ganadores con el nombre del evento grabado.',
  },
  {
    id: 'faq-seguridad-compras',
    title: '¿Es seguro participar y comprar en COD LINK?',
    detail:
      'Sí. Cada entrega de medallas, lote de evento y movimiento queda registrado con fecha y origen. Si una recarga o activación no se refleja de forma automática, el equipo administrador y fundador la verifica y activa manualmente para transparencia total.',
  },
];

export const FOUNDER_OFFICIAL_ROLE_GUIDES: OfficialRoleGuide[] = [
  {
    id: 'normal',
    roleTitle: 'Usuarios normales y VIP',
    subtitle: 'Comunidad, Ruleta Táctica y Medallas',
    capabilities:
      'Personalizan su Refugio, suben logros al Muro de Victoria, comparten clases en Armería Meta, arman escuadras, chatean con notas de voz, usan la Ruleta Táctica, coleccionan o regalan Medallas de Honor (saldo LC siempre privado) y participan en eventos reales.',
  },
  {
    id: 'creator',
    roleTitle: 'Creadores verificados ($15 USD único)',
    subtitle: 'Eventos ($10 USD) y lotes de medallas (-20% OFF)',
    capabilities:
      'Tras confirmar la insignia de Creador Verificado, publican clips y activan eventos por 10 USD (tarifa del evento). De forma independiente, pueden comprar lotes de 5, 10 o 15 medallas con 20% de descuento por insignia para premiar ganadores con el nombre del evento grabado.',
  },
  {
    id: 'founder',
    roleTitle: 'Fundador (Eddyboom28)',
    subtitle: 'Dirección, verificación y transparencia',
    capabilities:
      'Administra COD LINK, verifica recargas, activaciones VIP, insignias de Creador y eventos de 10 USD, y respalda manualmente cualquier movimiento que no se refleje de forma automática.',
  },
];

export const FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT: AnnouncementItem = {
  id: 'ann-official-founder-guide',
  title: FOUNDER_OFFICIAL_NEWS_TITLE,
  category: 'Novedad',
  body: [
    FOUNDER_OFFICIAL_NEWS_INTRO,
    FOUNDER_OFFICIAL_NEWS_BULLETS.map(
      (item) => `• ${item.title}\n${item.detail}`
    ).join('\n\n'),
    'ROLES EN COD LINK:\n' +
      FOUNDER_OFFICIAL_ROLE_GUIDES.map(
        (role) => `• ${role.roleTitle}: ${role.capabilities}`
      ).join('\n'),
  ].join('\n\n'),
  authorName: 'Eddyboom28',
  authorIsFounder: true,
  pinnedToFeed: true,
  createdAtLabel: 'Fijado · FAQ Oficial',
};

export const SEED_ANNOUNCEMENTS: AnnouncementItem[] = [
  FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT,
  {
    id: 'ann-1',
    title: 'Economía Link Coins y Membresía VIP ($10/mes) Activa',
    category: 'Novedad',
    body: 'Cualquier operador (VIP o estándar) puede adquirir Link Coins mediante PayPal o Binance Pay QR y enviar regalos virtuales en tiempo real. Los miembros VIP ($10) obtienen marco VIP resplandeciente animado según su género y descuento en regalos exclusivos VIP de tienda.',
    authorName: 'Eddyboom28',
    authorIsFounder: true,
    pinnedToFeed: false,
    createdAtLabel: 'Oficial',
  },
  {
    id: 'ann-2',
    title: 'Sistema de 12 Rangos 100% Gratis por Tareas (XP)',
    category: 'Evento',
    body: 'Sube del Rango 1 al Rango 12 publicando victorias, comentando, agregando amigos y enviando regalos. Ningún rango se vende.',
    authorName: 'Eddyboom28',
    authorIsFounder: true,
    pinnedToFeed: false,
    createdAtLabel: 'Oficial',
  },
];

// Las notificaciones se alimentan desde eventos reales de Supabase (solicitudes, mensajes, regalos).
export const SEED_NOTIFICATIONS: NotificationItem[] = [];
