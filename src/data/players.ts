import { MEDIA_ASSETS } from './assetRegistry';
import {
  ArmeriaLoadout,
  ChatMessage,
  OtherPlayerProfile,
  SquadChannel,
} from '../types/codlink';

// Los operadores visibles provienen exclusivamente de public.profiles en Supabase.
export const COMMUNITY_PLAYERS: OtherPlayerProfile[] = [];

export function getOtherPlayerById(_id: string): OtherPlayerProfile | undefined {
  return undefined;
}

export const SQUAD_CHANNELS: SquadChannel[] = [
  {
    id: 'sq-ranked',
    name: 'Sala Ranked 5v5',
    modeLabel: 'MJ Ranked',
    activeMembers: 1,
    description: 'Coordinación rápida para Dominio, Punto Caliente y subir a Leyenda.',
  },
  {
    id: 'sq-br',
    name: 'Escuadra BR Isolated',
    modeLabel: 'Battle Royale',
    activeMembers: 1,
    description: 'Búsqueda de dúos y escuadras con comunicación de voz en BR.',
  },
  {
    id: 'sq-byd',
    name: 'Buscar y Destruir Pro',
    modeLabel: 'Buscar y Destruir',
    activeMembers: 1,
    description: 'Estrategias, smokes y clutches en Standoff, Firing Range y Terminal.',
  },
];

export const SEED_SQUAD_MESSAGES: Record<string, ChatMessage[]> = {
  'sq-ranked': [],
  'sq-br': [],
  'sq-byd': [],
};

export const SEED_PRIVATE_CHATS: Record<string, ChatMessage[]> = {};

export const ARMERIA_META_LOADOUTS: ArmeriaLoadout[] = [
  {
    id: 'arm-1',
    weaponName: 'DL Q33 · Quickscope',
    weaponClass: 'Francotirador',
    mode: 'MJ',
    gunsmithCode: 'DLQ33-1C2B4D7A8E',
    authorId: '',
    authorName: 'Armería Oficial',
    authorRankId: 'rank-01',
    authorIsVip: false,
    imageUrl: MEDIA_ASSETS.feedLoadoutSniper,
    attachments: [
      'Cañón ligero MIP',
      'Culata Combat YKM',
      'Láser táctico OWC',
      'FMJ',
      'Cargador ampliado A',
    ],
    tacticalNote:
      'Máxima velocidad de apuntado (ADS) para Buscar y Destruir en Standoff y Firing Range.',
  },
  {
    id: 'arm-2',
    weaponName: 'BP50 · Control Total',
    weaponClass: 'Fusil de asalto',
    mode: 'MJ',
    gunsmithCode: 'BP50-3F6A8C9B2D',
    authorId: '',
    authorName: 'Armería Oficial',
    authorRankId: 'rank-01',
    authorIsVip: false,
    imageUrl: MEDIA_ASSETS.feedVictoryNuketown,
    attachments: [
      'Silenciador Maxim',
      'Cañón Leroy 438mm',
      'Culata eliminada',
      'Empuñadura punteada',
      'Tambor de 60 balas',
    ],
    tacticalNote:
      'Cadencia agresiva con retroceso estable para limpiar puntos calientes en Ranked.',
  },
  {
    id: 'arm-3',
    weaponName: 'AK117 · Escuadra BR',
    weaponClass: 'Fusil de asalto',
    mode: 'BR',
    gunsmithCode: 'AK117-2A5D7F1E9C',
    authorId: '',
    authorName: 'Armería Oficial',
    authorRankId: 'rank-01',
    authorIsVip: false,
    imageUrl: MEDIA_ASSETS.feedLoadoutSniper,
    attachments: [
      'Silenciador monolítico',
      'Cañón tirador OWC',
      'Mira de punto rojo clásica',
      'Empuñadura frontal de operador',
      'Cargador ampliado 48',
    ],
    tacticalNote:
      'Excelente seguimiento a media y larga distancia en Isolated y Blackout.',
  },
];
