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

// Las clases de armería provienen exclusivamente de public.armory_items en Supabase.
export const ARMERIA_META_LOADOUTS: ArmeriaLoadout[] = [];

