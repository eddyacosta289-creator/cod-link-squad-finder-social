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
export const VIP_SUBSCRIPTION_PRICE_USD = 5;
export const VIP_SUBSCRIPTION_PRICE_USDT = 5;

export const LINK_COIN_PACKAGES: LinkCoinPackage[] = [
  {
    id: 'lc-pack-1',
    coins: 100,
    bonusCoins: 0,
    usdPrice: 1.0,
    label: 'Paquete Recon',
    imageUrl: CODLINK_ASSETS.monedaLc,
  },
  {
    id: 'lc-pack-2',
    coins: 500,
    bonusCoins: 0,
    usdPrice: 4.5,
    label: 'Paquete Táctico',
    imageUrl: CODLINK_ASSETS.monedaCalavera,
  },
  {
    id: 'lc-pack-3',
    coins: 1200,
    bonusCoins: 60,
    usdPrice: 9.99,
    label: 'Paquete Élite (+5% bonus)',
    imageUrl: CODLINK_ASSETS.linkCoin6,
  },
  {
    id: 'lc-pack-4',
    coins: 2500,
    bonusCoins: 300,
    usdPrice: 19.99,
    label: 'Paquete Comandante (+12% bonus)',
    imageUrl: CODLINK_ASSETS.lcTorvellino,
  },
];

export const LINK_COIN_PASS_CHESTS: LinkCoinPackage[] = [
  {
    id: 'lc-chest-weekly',
    coins: 600,
    bonusCoins: 90,
    usdPrice: 4.99,
    label: 'Cofre Semanal de LC',
    imageUrl: CODLINK_ASSETS.linkCoin6,
  },
  {
    id: 'lc-pass-monthly',
    coins: 1500,
    bonusCoins: 300,
    usdPrice: 11.99,
    label: 'Pase Mensual de LC',
    imageUrl: CODLINK_ASSETS.lcTorvellino,
  },
];

export const ASSISTED_RECHARGE_PRESETS: LinkCoinPackage[] = [
  {
    id: 'lc-assisted-500',
    coins: 500,
    bonusCoins: 0,
    usdPrice: 4.5,
    label: 'Recarga asistida · 500 LC',
    imageUrl: CODLINK_ASSETS.monedaCalavera,
  },
  {
    id: 'lc-assisted-1200',
    coins: 1200,
    bonusCoins: 60,
    usdPrice: 9.99,
    label: 'Recarga asistida · 1,260 LC',
    imageUrl: CODLINK_ASSETS.linkCoin6,
  },
  {
    id: 'lc-assisted-2500',
    coins: 2500,
    bonusCoins: 300,
    usdPrice: 19.99,
    label: 'Recarga asistida · 2,800 LC',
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
  'Guía Oficial de COD LINK — Cómo funciona la comunidad por Eddyboom28 (Fundador)';

export const FOUNDER_OFFICIAL_NEWS_INTRO =
  'COD LINK es la comunidad táctica para jugadores de Call of Duty: Mobile. Aquí encuentras escuadras, chats con notas de voz, llamadas de voz y video en vivo, clases meta de Armería, muro de victorias, 12 rangos gratuitos por actividad y torneos o competencias oficiales.';

export const FOUNDER_OFFICIAL_NEWS_BULLETS: OfficialFeatureHighlight[] = [
  {
    id: 'feed-armeria-victorias',
    title: 'Inicio, Muro de Victorias y Armería Meta',
    detail:
      'Publica capturas de tus partidas, reacciona y comenta con íconos tácticos, y copia o comparte códigos de Armero Meta.',
  },
  {
    id: 'escuadras-voz-video',
    title: 'Escuadras Tácticas, Chats y Llamadas en Vivo',
    detail:
      'Crea o únete a escuadras de hasta 5 operadores (BR o MJ), conversa en salas o chats privados con notas de voz y activa micrófono, audio y cámara en tiempo real.',
  },
  {
    id: 'refugio-rangos-vitrina',
    title: 'Tu Refugio, 12 Rangos Gratis y Eventos Activos',
    detail:
      'Sube del Rango 1 al 12 gratis completando tareas de XP, muestra tus regalos recibidos, controla tu privacidad y participa en eventos activos de Zona Creadores.',
  },
  {
    id: 'monedero-vip-creadores',
    title: 'Creadores Verificados ($15 USD único) y Eventos ($10 USD)',
    detail:
      'Adquiere tu insignia de Creador Verificado por $15 USD pago único vitalicio, configura tu método de cobro propio y lanza eventos de 2, 3 o 4 días por $10 USD al Fundador.',
  },
];

export const FOUNDER_OFFICIAL_ROLE_GUIDES: OfficialRoleGuide[] = [
  {
    id: 'normal',
    roleTitle: 'Usuarios normales',
    subtitle: 'Comunidad, escuadras y eventos',
    capabilities:
      'Exploran el feed y la Armería, arman o se unen a escuadras, chatean y hacen llamadas de voz/video, envían regalos, se inscriben en eventos activos pagando directamente al organizador cuando aplique y pueden solicitar su insignia de Creador Verificado ($15 USD pago único) desde Zona Creadores.',
  },
  {
    id: 'creator',
    roleTitle: 'Creadores verificados ($15 USD único)',
    subtitle: 'Videos y eventos con cobro propio',
    capabilities:
      'Tras confirmar el pago único de $15 USD con el Fundador, suben clips en Zona Creadores, configuran su método de cobro propio y crean eventos de 2, 3 o 4 días ($10 USD al Fundador por evento), gestionando inscripciones y confirmando pagos de sus participantes.',
  },
  {
    id: 'founder',
    roleTitle: 'Fundador (Eddyboom28)',
    subtitle: 'Dirección y confirmaciones',
    capabilities:
      'Administra COD LINK, verifica los pagos de $15 USD para activar Creadores Verificados, confirma los pagos de $10 USD para activar eventos en Zona Creadores y publica competencias globales exentas de tarifa.',
  },
];

export const FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT: AnnouncementItem = {
  id: 'ann-official-founder-guide',
  title: FOUNDER_OFFICIAL_NEWS_TITLE,
  category: 'Novedad',
  body: [
    FOUNDER_OFFICIAL_NEWS_INTRO,
    FOUNDER_OFFICIAL_NEWS_BULLETS.map(
      (item) => `• ${item.title}: ${item.detail}`
    ).join('\n'),
    'ROLES Y MONETIZACIÓN EN COD LINK:\n' +
      FOUNDER_OFFICIAL_ROLE_GUIDES.map(
        (role) => `• ${role.roleTitle}: ${role.capabilities}`
      ).join('\n'),
  ].join('\n\n'),
  authorName: 'Eddyboom28',
  authorIsFounder: true,
  pinnedToFeed: true,
  createdAtLabel: 'Fijado · Guía Oficial',
};

export const SEED_ANNOUNCEMENTS: AnnouncementItem[] = [
  FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT,
  {
    id: 'ann-1',
    title: 'Economía Link Coins y Membresía VIP ($5/mes) Activa',
    category: 'Novedad',
    body: 'Cualquier operador (VIP o estándar) puede adquirir Link Coins mediante PayPal o Binance Pay QR y enviar regalos virtuales en tiempo real. Los miembros VIP ($5) obtienen marco VIP resplandeciente animado según su género y 10 regalos exclusivos VIP.',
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
