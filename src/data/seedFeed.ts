import { MEDIA_ASSETS } from './assetRegistry';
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

export const OFFICIAL_PAYPAL_EMAIL = 'contacto.codlink.83@gmail.com';
export const OFFICIAL_PAYPAL_URL = 'https://www.paypal.com/myaccount/transfer/homepage';
export const VIP_SUBSCRIPTION_PRICE_USD = 5;

export const LINK_COIN_PACKAGES: LinkCoinPackage[] = [
  {
    id: 'lc-pack-1',
    coins: 250,
    bonusCoins: 25,
    usdPrice: 1.99,
    label: 'Paquete Recon',
  },
  {
    id: 'lc-pack-2',
    coins: 600,
    bonusCoins: 100,
    usdPrice: 4.99,
    label: 'Paquete Táctico',
  },
  {
    id: 'lc-pack-3',
    coins: 1500,
    bonusCoins: 300,
    usdPrice: 9.99,
    label: 'Paquete Élite',
  },
  {
    id: 'lc-pack-4',
    coins: 3500,
    bonusCoins: 900,
    usdPrice: 19.99,
    label: 'Paquete Soberano',
  },
];

export const SEED_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'Economía Link Coins y Membresía VIP ($5/mes) Activa',
    category: 'Novedad',
    body: 'Cualquier operador (VIP o estándar) puede adquirir Link Coins mediante PayPal o Binance Pay QR y enviar regalos virtuales en tiempo real. Los miembros VIP ($5) obtienen marco dorado animado y 10 regalos exclusivos VIP.',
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
