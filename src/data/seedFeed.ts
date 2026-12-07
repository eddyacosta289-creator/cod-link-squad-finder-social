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

export const FOUNDER_OFFICIAL_NEWS_TITLE =
  'Novedades Oficiales de COD LINK — Por Eddyboom28 (Director Fundador)';

export const FOUNDER_OFFICIAL_NEWS_BULLETS: OfficialFeatureHighlight[] = [
  {
    id: 'refugio-armeria-victorias',
    title: 'Tu Refugio, Armería Meta, Mis Armas Favoritas y Muro de Victorias',
    detail:
      'Personaliza tu Refugio táctico, publica y copia clases meta con código de Armero, guarda Mis Armas Favoritas y presume tus mejores partidas en el Muro de Victorias.',
  },
  {
    id: 'escuadras-tacticas',
    title: 'Múltiples Escuadras Tácticas y Chat Grupal en tiempo real',
    detail:
      'Crea varias escuadras por especialidad (Sniper, Rush, Escopetas, Ranked y más), invita hasta 4 amigos (5 operadores en total) y coordina en su chat grupal con audio, imágenes e invitaciones.',
  },
  {
    id: 'identidad-rangos-vitrina',
    title: 'Identidad de género, Rangos, Insignias y Vitrina de Regalos',
    detail:
      'Elige tu género (Hombre / Mujer), desbloquea los 12 rangos gratuitos mediante XP por tareas, equipa tus insignias y muestra tus regalos recibidos y enviados en tu vitrina.',
  },
  {
    id: 'privacidad-monedero',
    title: 'Privacidad total del Monedero de Link Coins',
    detail:
      'Tu saldo de Link Coins está protegido por privacidad: únicamente tú como dueño de la cuenta puedes ver tu balance disponible y tu historial.',
  },
  {
    id: 'suscripcion-vip',
    title: 'Suscripción VIP ($5/mes): Marcos Animados y 10 Regalos VIP',
    detail:
      'Obtén marco VIP animado según tu género (Azul Neón para Hombre o Rosado/Fucsia con destellos para Mujer) y desbloquea los 10 Regalos VIP exclusivos. Las Link Coins se adquieren por separado.',
  },
  {
    id: 'mensajes-voz-notificaciones',
    title: 'Mensajes privados y Notas de Voz con alertas exclusivas',
    detail:
      'Envía mensajes privados, capturas y notas de voz con notificaciones y sonido dirigidos únicamente al destinatario correspondiente.',
  },
];

export const FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT: AnnouncementItem = {
  id: 'ann-official-founder-guide',
  title: FOUNDER_OFFICIAL_NEWS_TITLE,
  category: 'Novedad',
  body: FOUNDER_OFFICIAL_NEWS_BULLETS.map(
    (item) => `• ${item.title}: ${item.detail}`
  ).join('\n\n'),
  authorName: 'Eddyboom28',
  authorIsFounder: true,
  pinnedToFeed: true,
  createdAtLabel: 'Fijado · Oficial',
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
