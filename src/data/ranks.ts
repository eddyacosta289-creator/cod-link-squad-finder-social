import { resolveAssetByName } from './assetRegistry';
import { RankItem } from '../types/codlink';

const rank01 = resolveAssetByName('01.recluta.png');
const rank02 = resolveAssetByName('02.cadete.png');
const rank03 = resolveAssetByName('03.veterano.png');
const rank04 = resolveAssetByName('04.vanguardia.png');
const rank05 = resolveAssetByName('05.tirador.png');
const rank06 = resolveAssetByName('06.reactor.png');
const rank07 = resolveAssetByName('07.estrella.de.plata.png');
const rank08 = resolveAssetByName('08.halcon.tactico.png');
const rank09 = resolveAssetByName('09.comandante.dorado.png');
const rank10 = resolveAssetByName('10.espectro.png');
const rank11 = resolveAssetByName('11.rey.esmeralda.png');
const rank12 = resolveAssetByName('12.soberano.png');

export const XP_REWARDS = {
  PROFILE_COMPLETE: 100,
  CREATE_POST: 25,
  COMMENT_OR_LIKE: 10,
  FRIEND_ACCEPTED: 30,
  SEND_FREE_GIFT: 5,
  SEND_PAID_GIFT_SENDER: 20,
  SEND_PAID_GIFT_RECIPIENT: 25,
} as const;

export interface XpTaskDefinition {
  id: 'profile_complete' | 'create_post' | 'comment_or_like' | 'friend_accepted' | 'send_gift';
  title: string;
  description: string;
  xpLabel: string;
  xpAmount: number;
  repeatable: boolean;
}

export const XP_TASKS_CATALOG: XpTaskDefinition[] = [
  {
    id: 'profile_complete',
    title: 'Completar registro y datos de perfil',
    description: 'Completa tu cuenta, usuario e ID de Call of Duty: Mobile en COD LINK.',
    xpLabel: '+100 XP',
    xpAmount: XP_REWARDS.PROFILE_COMPLETE,
    repeatable: false,
  },
  {
    id: 'create_post',
    title: 'Publicar en el muro o vitrina de victorias',
    description: 'Comparte una publicación en el feed, una victoria destacada o clase de Armería.',
    xpLabel: '+25 XP',
    xpAmount: XP_REWARDS.CREATE_POST,
    repeatable: true,
  },
  {
    id: 'comment_or_like',
    title: 'Comentar o dar me gusta en publicaciones',
    description: 'Interactúa con las publicaciones de otros operadores de la comunidad.',
    xpLabel: '+10 XP',
    xpAmount: XP_REWARDS.COMMENT_OR_LIKE,
    repeatable: true,
  },
  {
    id: 'friend_accepted',
    title: 'Conseguir un nuevo amigo aceptado',
    description: 'Envía o acepta solicitudes de amistad para ampliar tu escuadra.',
    xpLabel: '+30 XP',
    xpAmount: XP_REWARDS.FRIEND_ACCEPTED,
    repeatable: true,
  },
  {
    id: 'send_gift',
    title: 'Enviar un regalo a otro jugador',
    description:
      'Puños gratis ilimitados (+5 XP) o regalos de Link Coins (+20 XP remitente · +25 XP receptor).',
    xpLabel: '+5 / +20 XP',
    xpAmount: XP_REWARDS.SEND_FREE_GIFT,
    repeatable: true,
  },
];

export const RANKS_CATALOG: RankItem[] = [
  {
    id: 'rank-01',
    order: 1,
    name: 'Recluta',
    tierLabel: 'Inicial I',
    minPoints: 0,
    primaryColor: '#9CA3AF',
    secondaryColor: '#374151',
    pngAssetSlot: rank01,
    shape: 'chevron-1',
  },
  {
    id: 'rank-02',
    order: 2,
    name: 'Cadete',
    tierLabel: 'Inicial II',
    minPoints: 150,
    primaryColor: '#A7B3C5',
    secondaryColor: '#475569',
    pngAssetSlot: rank02,
    shape: 'chevron-2',
  },
  {
    id: 'rank-03',
    order: 3,
    name: 'Veterano',
    tierLabel: 'Táctico I',
    minPoints: 350,
    primaryColor: '#CD7F32',
    secondaryColor: '#5C3414',
    pngAssetSlot: rank03,
    shape: 'wing-bronze',
  },
  {
    id: 'rank-04',
    order: 4,
    name: 'Vanguardia',
    tierLabel: 'Táctico II',
    minPoints: 600,
    primaryColor: '#CBD5E1',
    secondaryColor: '#475569',
    pngAssetSlot: rank04,
    shape: 'wing-silver',
  },
  {
    id: 'rank-05',
    order: 5,
    name: 'Tirador',
    tierLabel: 'Élite I',
    minPoints: 900,
    primaryColor: '#60A5FA',
    secondaryColor: '#1E3A8A',
    pngAssetSlot: rank05,
    shape: 'shield-cobalt',
  },
  {
    id: 'rank-06',
    order: 6,
    name: 'Reactor',
    tierLabel: 'Élite II',
    minPoints: 1250,
    primaryColor: '#38BDF8',
    secondaryColor: '#0F172A',
    pngAssetSlot: rank06,
    shape: 'shield-steel',
  },
  {
    id: 'rank-07',
    order: 7,
    name: 'Estrella de Plata',
    tierLabel: 'Profesional I',
    minPoints: 1650,
    primaryColor: '#E2E8F0',
    secondaryColor: '#334155',
    pngAssetSlot: rank07,
    shape: 'crest-amber',
  },
  {
    id: 'rank-08',
    order: 8,
    name: 'Halcón Táctico',
    tierLabel: 'Profesional II',
    minPoints: 2150,
    primaryColor: '#F59E0B',
    secondaryColor: '#78350F',
    pngAssetSlot: rank08,
    shape: 'crest-crimson',
  },
  {
    id: 'rank-09',
    order: 9,
    name: 'Comandante Dorado',
    tierLabel: 'Maestro I',
    minPoints: 2750,
    primaryColor: '#FBBF24',
    secondaryColor: '#92400E',
    pngAssetSlot: rank09,
    shape: 'star-emerald',
  },
  {
    id: 'rank-10',
    order: 10,
    name: 'Espectro',
    tierLabel: 'Maestro II',
    minPoints: 3450,
    primaryColor: '#A78BFA',
    secondaryColor: '#312E81',
    pngAssetSlot: rank10,
    shape: 'star-platinum',
  },
  {
    id: 'rank-11',
    order: 11,
    name: 'Rey Esmeralda',
    tierLabel: 'Gran Maestro',
    minPoints: 4200,
    primaryColor: '#10B981',
    secondaryColor: '#064E3B',
    pngAssetSlot: rank11,
    shape: 'crown-legend',
  },
  {
    id: 'rank-12',
    order: 12,
    name: 'Soberano',
    tierLabel: 'Leyenda Top',
    minPoints: 5000,
    primaryColor: '#F59E0B',
    secondaryColor: '#451A03',
    pngAssetSlot: rank12,
    shape: 'apex-mythic',
  },
];

export function getRankById(rankId: string): RankItem {
  return RANKS_CATALOG.find((r) => r.id === rankId) ?? RANKS_CATALOG[0];
}

export function getRankByOrder(level: number): RankItem {
  const clamped = Math.max(1, Math.min(RANKS_CATALOG.length, Math.floor(level || 1)));
  return RANKS_CATALOG.find((r) => r.order === clamped) ?? RANKS_CATALOG[0];
}

export interface RankProgressInfo {
  xp: number;
  rankLevel: number;
  currentRank: RankItem;
  nextRank: RankItem | null;
  unlockedRankIds: string[];
  xpIntoCurrentRank: number;
  xpSpanForNextRank: number;
  xpRemainingToNext: number;
  progressPercent: number;
}

export function calculateRankProgress(rawXp: number): RankProgressInfo {
  const xp = Math.max(0, Math.floor(Number.isFinite(rawXp) ? rawXp : 0));
  let currentRank = RANKS_CATALOG[0];

  for (const rank of RANKS_CATALOG) {
    if (xp >= rank.minPoints) {
      currentRank = rank;
    }
  }

  const nextRank =
    RANKS_CATALOG.find((r) => r.order === currentRank.order + 1) ?? null;

  const unlockedRankIds = RANKS_CATALOG.filter(
    (r) => r.order <= currentRank.order
  ).map((r) => r.id);

  if (!nextRank) {
    return {
      xp,
      rankLevel: currentRank.order,
      currentRank,
      nextRank: null,
      unlockedRankIds,
      xpIntoCurrentRank: xp - currentRank.minPoints,
      xpSpanForNextRank: 0,
      xpRemainingToNext: 0,
      progressPercent: 100,
    };
  }

  const span = Math.max(1, nextRank.minPoints - currentRank.minPoints);
  const into = Math.max(0, xp - currentRank.minPoints);
  const remaining = Math.max(0, nextRank.minPoints - xp);
  const progressPercent = Math.min(100, Math.max(0, Math.round((into / span) * 100)));

  return {
    xp,
    rankLevel: currentRank.order,
    currentRank,
    nextRank,
    unlockedRankIds,
    xpIntoCurrentRank: into,
    xpSpanForNextRank: span,
    xpRemainingToNext: remaining,
    progressPercent,
  };
}
