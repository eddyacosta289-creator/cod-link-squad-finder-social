import { AnnouncementItem, FeedPost, LinkCoinPackage } from '../types/codlink';

export const OPERATOR_AVATAR_PRESETS = [
  {
    id: 'ghost',
    label: 'Phantom Visor',
    url: '/src/assets/images/operator_avatar_ghost_1795576668165.jpg',
  },
  {
    id: 'valkyrie',
    label: 'Recon Nocturno',
    url: '/src/assets/images/operator_avatar_valkyrie_1795576668685.jpg',
  },
];

export const SEED_POSTS: FeedPost[] = [
  {
    id: 'post-1',
    authorId: 'op-reyes',
    authorName: 'Reyes_MX',
    authorAvatar: '/src/assets/images/operator_avatar_ghost_1795576668165.jpg',
    authorRankId: 'rank-11',
    authorIsVip: true,
    category: 'Victoria',
    matchSummary: 'Dominio Ranked · 38 Bajas · MVP',
    victoryMeta: {
      mode: 'Dominio Ranked',
      result: 'Victoria 150 - 138',
      kdaOrKills: '38/6/11',
      mapName: 'Firing Range',
      isMvp: true,
    },
    content:
      'Cerramos la serie de Ranked en Firing Range con remontada en los últimos 40 segundos. Rotación limpia por B y control de spawn con Trophy System. ¿Alguien armando escuadra para subir a Top 5000 esta noche?',
    imageUrl: '/src/assets/images/feed_victory_nuketown_1795576669186.jpg',
    imageAlt: 'Captura táctica de victoria en partida Dominio Ranked',
    createdAtLabel: 'Hace 18 min',
    reactions: {
      like: 42,
      fire: 19,
      respect: 11,
    },
    userReactions: [],
    comments: [
      {
        id: 'c-1',
        authorId: 'op-valkyrie',
        authorName: 'Valkyrie_AR',
        authorAvatar: '/src/assets/images/operator_avatar_valkyrie_1795576668685.jpg',
        authorRankId: 'rank-09',
        authorIsVip: false,
        text: 'Tremendo aguante en bandera B, me apunto si les falta sniper.',
        createdAtLabel: 'Hace 11 min',
      },
    ],
  },
  {
    id: 'post-2',
    authorId: 'op-admin',
    authorName: 'Eddyboom28',
    authorAvatar: '/src/assets/images/operator_avatar_valkyrie_1795576668685.jpg',
    authorRankId: 'rank-12',
    authorIsVip: true,
    authorIsFounder: true,
    isPinned: true,
    category: 'Anuncio',
    content:
      'Actualización activa en COD LINK: ya puedes visitar el Refugio de otros operadores, enviar solicitudes de amistad, chatear en privado 1 a 1 o en salas de escuadra, configurar tu privacidad y subir tu propia foto de perfil.',
    createdAtLabel: 'Hace 2 h',
    reactions: {
      like: 89,
      fire: 34,
      respect: 27,
    },
    userReactions: [],
    comments: [],
  },
  {
    id: 'post-3',
    authorId: 'op-kael',
    authorName: 'KaelSniper',
    authorAvatar: '/src/assets/images/operator_avatar_valkyrie_1795576668685.jpg',
    authorRankId: 'rank-08',
    authorIsVip: false,
    category: 'Armería',
    matchSummary: 'DL Q33 · Quickscope ADS',
    content:
      'Ya dejé subida mi configuración ligera de DL Q33 en la pestaña Armería Meta con código listo para copiar en un toque. Ideal para Buscar y Destruir en Standoff.',
    imageUrl: '/src/assets/images/feed_loadout_sniper_1795576669143.jpg',
    imageAlt: 'Configuración táctica de rifle de francotirador sobre mesa de armería',
    createdAtLabel: 'Hace 4 h',
    reactions: {
      like: 31,
      fire: 22,
      respect: 9,
    },
    userReactions: [],
    comments: [
      {
        id: 'c-2',
        authorId: 'op-reyes',
        authorName: 'Reyes_MX',
        authorAvatar: '/src/assets/images/operator_avatar_ghost_1795576668165.jpg',
        authorRankId: 'rank-11',
        authorIsVip: true,
        text: 'Ya la probé en privadas, apunta rapidísimo.',
        createdAtLabel: 'Hace 3 h',
      },
    ],
  },
  {
    id: 'post-4',
    authorId: 'op-nova',
    authorName: 'Nova_BR',
    authorAvatar: '/src/assets/images/operator_avatar_ghost_1795576668165.jpg',
    authorRankId: 'rank-06',
    authorIsVip: false,
    category: 'Victoria',
    matchSummary: 'BR Isolated · 14 Bajas · MVP',
    victoryMeta: {
      mode: 'Battle Royale Isolated',
      result: 'Victoria #1 / 100',
      kdaOrKills: '14 Bajas',
      mapName: 'Isolated',
      isMvp: true,
    },
    content:
      'Cierre limpio en el tercer círculo de Farm. Priorizamos chaleco cinético y humo táctico para cruzar la colina norte sin bajas en la escuadra.',
    createdAtLabel: 'Hace 6 h',
    reactions: {
      like: 25,
      fire: 8,
      respect: 14,
    },
    userReactions: [],
    comments: [],
  },
];

export const LINK_COIN_PACKAGES: LinkCoinPackage[] = [
  {
    id: 'pack-100',
    coins: 100,
    bonusCoins: 0,
    usdPrice: 1.99,
    label: 'Paquete Recluta',
  },
  {
    id: 'pack-500',
    coins: 500,
    bonusCoins: 50,
    usdPrice: 7.99,
    label: 'Paquete Táctico',
  },
  {
    id: 'pack-1200',
    coins: 1200,
    bonusCoins: 180,
    usdPrice: 14.99,
    label: 'Paquete Comandante',
  },
  {
    id: 'pack-4000',
    coins: 3500,
    bonusCoins: 500,
    usdPrice: 39.99,
    label: 'Paquete Soberano VIP',
  },
];

export const VIP_SUBSCRIPTION_PRICE_USD = 5;
export const OFFICIAL_PAYPAL_EMAIL = 'tu-correo@paypal.com';
export const OFFICIAL_PAYPAL_URL =
  'https://www.paypal.com/myaccount/transfer/homepage/pay';

export const SEED_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'Economía Link Coins, VIP ($5) y 19 Regalos disponibles',
    category: 'Novedad',
    body: 'Cualquier operador (VIP o estándar) puede adquirir Link Coins mediante PayPal y enviar los 19 regalos virtuales con su fondo original intacto. Los miembros VIP ($5) obtienen distintivo dorado y prioridad en escuadras.',
    authorName: 'Eddyboom28',
    authorIsFounder: true,
    pinnedToFeed: true,
    createdAtLabel: 'Hoy',
  },
  {
    id: 'ann-2',
    title: 'Torneo Comunitario Ranked 5v5 · Sábado',
    category: 'Torneo',
    body: 'Prepara tu escuadra en la pestaña Escuadra y publica tus clases en Armería Meta. Se premiará al MVP con Trofeo MVP y Link Coins.',
    authorName: 'Eddyboom28',
    authorIsFounder: true,
    pinnedToFeed: false,
    createdAtLabel: 'Ayer',
  },
  {
    id: 'ann-3',
    title: 'Vitrina de 12 Rangos sin fondo y Privacidad del Refugio',
    category: 'Evento',
    body: 'Recuerda configurar quién puede ver tus Insignias, Rango, Amistades, Muro y Vitrina de regalos desde Configuración de Privacidad en tu Refugio.',
    authorName: 'Eddyboom28',
    authorIsFounder: true,
    pinnedToFeed: false,
    createdAtLabel: 'Hace 2 d',
  },
];
