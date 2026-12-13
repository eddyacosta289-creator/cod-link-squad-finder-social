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
    bonusCoins: 0,
    usdPrice: 9.99,
    label: 'Paquete Élite',
    imageUrl: CODLINK_ASSETS.linkCoin6,
  },
  {
    id: 'lc-pack-4',
    coins: 3000,
    bonusCoins: 0,
    usdPrice: 22.99,
    label: 'Paquete Soberano',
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
  'COD LINK es la comunidad táctica para jugadores de Call of Duty: Mobile. Aquí encuentras compañeros de escuadra, chats con notas de voz y llamadas de voz o video en vivo, clases meta de Armería, muro de victorias, rangos gratuitos por actividad y eventos oficiales.';

export const FOUNDER_OFFICIAL_NEWS_BULLETS: OfficialFeatureHighlight[] = [
  {
    id: 'feed-armeria-victorias',
    title: 'Inicio, Muro de Victorias y Armería Meta',
    detail:
      'Comparte capturas de tus mejores partidas, reacciona y comenta con íconos tácticos, y copia o publica códigos de Armero Meta.',
  },
  {
    id: 'escuadras-voz-video',
    title: 'Escuadras Tácticas, Chats y Llamadas en Vivo',
    detail:
      'Crea o únete a escuadras de hasta 5 operadores (BR o MJ), conversa en salas grupales o chats privados con notas de voz y activa micrófono, audio y cámara en tiempo real.',
  },
  {
    id: 'refugio-rangos-vitrina',
    title: 'Tu Refugio, 12 Rangos Gratis y Vitrina de Regalos',
    detail:
      'Sube del Rango 1 al 12 gratis completando tareas de XP, equipa insignias, muestra tus regalos recibidos y controla tu privacidad y lista de usuarios bloqueados.',
  },
  {
    id: 'monedero-vip-creadores',
    title: 'Monedero Link Coins, VIP ($5/mes) y Zona Creadores',
    detail:
      'Administra tu saldo privado de Link Coins para enviar regalos, activa tu marco VIP animado por género y disfruta clips y eventos en Zona Creadores.',
  },
];

export const FOUNDER_OFFICIAL_ROLE_GUIDES: OfficialRoleGuide[] = [
  {
    id: 'normal',
    roleTitle: 'Usuarios normales',
    subtitle: 'Comunidad y escuadras',
    capabilities:
      'Exploran el feed y la Armería, arman o se unen a escuadras normales, chatean y hacen llamadas de voz/video, envían regalos y reacciones, se inscriben en eventos públicos y pueden solicitar su insignia de Creador de Contenido desde su Refugio.',
  },
  {
    id: 'creator',
    roleTitle: 'Creadores verificados',
    subtitle: 'Contenido y eventos autónomos',
    capabilities:
      'Una vez aprobados por el Fundador, publican videos en Zona Creadores y desbloquean en su Refugio el panel para crear, editar, cerrar y publicar eventos, torneos, escuadras de evento o dinámicas libremente sin necesidad de aprobación evento por evento.',
  },
  {
    id: 'founder',
    roleTitle: 'Fundador (Eddyboom28)',
    subtitle: 'Dirección y moderación',
    capabilities:
      'Dirige la plataforma, revisa, aprueba o pone en revisión las solicitudes de creadores (o asigna/revoca insignias manualmente) y publica eventos, regalos y dinámicas globales para toda la comunidad.',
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
    'ROLES DENTRO DE COD LINK:\n' +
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
