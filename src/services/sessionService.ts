import {
  ARMERIA_META_LOADOUTS,
  SEED_PRIVATE_CHATS,
  SEED_SQUAD_MESSAGES,
} from '../data/players';
import { SEED_ANNOUNCEMENTS, SEED_POSTS } from '../data/seedFeed';
import {
  AnnouncementItem,
  ArmeriaLoadout,
  ChatMessage,
  CoinTransferRecord,
  FeedPost,
  PlayerRole,
  PrivacySettings,
  ReactionType,
  UserGiftRecord,
  UserProfile,
} from '../types/codlink';

const PROFILE_STORAGE_KEY = 'codlink_profile_session_v1';
const FEED_STORAGE_KEY = 'codlink_feed_posts_v1';
const PRIVATE_CHATS_KEY = 'codlink_private_chats_v1';
const SQUAD_CHATS_KEY = 'codlink_squad_chats_v1';
const LOADOUTS_STORAGE_KEY = 'codlink_armeria_loadouts_v1';
const ANNOUNCEMENTS_STORAGE_KEY = 'codlink_announcements_v1';
const RECIPIENT_GIFTS_KEY = 'codlink_recipient_gifts_v1';
const COIN_TRANSFERS_KEY = 'codlink_coin_transfers_v1';
const PLAYER_COINS_EXTRAS_KEY = 'codlink_player_coins_extras_v1';

export const FOUNDER_GAMER_TAG = 'Eddyboom28';

export function isFounderGamerTag(gamerTag: string | undefined): boolean {
  return (gamerTag ?? '').trim().toLowerCase() === FOUNDER_GAMER_TAG.toLowerCase();
}

export const DEFAULT_PRIVACY: PrivacySettings = {
  badges: 'todos',
  rank: 'todos',
  friends: 'todos',
  wall: 'todos',
  gifts: 'todos',
};

/**
 * Capa de servicios preparada para Supabase (Auth + PostgreSQL).
 * Mantiene persistencia local estable y retrocompatible para sesiones existentes.
 */
export const supabaseSchemaMap = {
  authTable: 'auth.users',
  profilesTable: 'public.profiles',
  postsTable: 'public.posts',
  ranksTable: 'public.ranks_catalog',
  giftsTable: 'public.gifts_catalog',
  transactionsTable: 'public.wallet_transactions',
  friendshipsTable: 'public.friendships',
  privateMessagesTable: 'public.private_messages',
  squadMessagesTable: 'public.squad_messages',
} as const;

export function getStoredProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || !parsed.onboardingCompleted || !parsed.gamerTag) {
      return null;
    }
    const isFounder = isFounderGamerTag(parsed.gamerTag);
    return {
      ...parsed,
      isFounder,
      isVip: isFounder ? true : Boolean(parsed.isVip),
      linkCoins: isFounder
        ? Math.max(Number(parsed.linkCoins ?? 0), 50000)
        : Number(parsed.linkCoins ?? 120),
      privacy: parsed.privacy ?? { ...DEFAULT_PRIVACY },
      friendIds: Array.isArray(parsed.friendIds) ? parsed.friendIds : ['op-reyes'],
      pendingFriendIds: Array.isArray(parsed.pendingFriendIds)
        ? parsed.pendingFriendIds
        : [],
    } as UserProfile;
  } catch {
    return null;
  }
}

export function createOneTimeProfile(input: {
  gamerTag: string;
  codUid: string;
  role: PlayerRole;
  avatarUrl: string;
}): UserProfile {
  const cleanTag = input.gamerTag.trim();
  const cleanUid =
    input.codUid.trim() ||
    `${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(
      1000 + Math.random() * 9000
    )}-${Math.floor(1000 + Math.random() * 9000)}`;

  // Solo la cuenta oficial del fundador (Eddyboom28) recibe rol Creador / Fundador
  const isFounder = isFounderGamerTag(cleanTag);

  const newProfile: UserProfile = {
    id: `usr-${Date.now()}`,
    gamerTag: isFounder ? FOUNDER_GAMER_TAG : cleanTag,
    codUid: cleanUid,
    role: input.role,
    statusText: isFounder
      ? 'Fundador de COD LINK · Administración activa'
      : 'En línea · Disponible para Ranked',
    avatarUrl: input.avatarUrl,
    equippedRankId: isFounder ? 'rank-12' : 'rank-05',
    unlockedRankIds: [
      'rank-01',
      'rank-02',
      'rank-03',
      'rank-04',
      'rank-05',
      'rank-06',
    ],
    isVip: isFounder,
    isFounder,
    linkCoins: isFounder ? 50000 : 120,
    receivedGifts: [
      {
        giftId: 'gift-01',
        count: 3,
        direction: 'received',
        fromOrToTag: 'Reyes_MX',
        lastDateLabel: 'Hoy',
      },
      {
        giftId: 'gift-05',
        count: 1,
        direction: 'received',
        fromOrToTag: 'Valkyrie_AR',
        lastDateLabel: 'Ayer',
      },
      {
        giftId: 'gift-10',
        count: 1,
        direction: 'received',
        fromOrToTag: 'Eddyboom28',
        lastDateLabel: 'Hoy',
      },
    ],
    sentGifts: [
      {
        giftId: 'gift-02',
        count: 2,
        direction: 'sent',
        fromOrToTag: 'KaelSniper',
        lastDateLabel: 'Hoy',
      },
    ],
    privacy: { ...DEFAULT_PRIVACY },
    friendIds: ['op-reyes'],
    pendingFriendIds: [],
    onboardingCompleted: true,
    createdAt: new Date().toISOString(),
  };

  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(newProfile));
  return newProfile;
}

export function saveProfile(profile: UserProfile): UserProfile {
  const isFounder = isFounderGamerTag(profile.gamerTag);
  const sanitized: UserProfile = {
    ...profile,
    isFounder,
    isVip: isFounder ? true : Boolean(profile.isVip),
  };
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(sanitized));
  return sanitized;
}

export function clearSessionForSwitch(): void {
  localStorage.removeItem(PROFILE_STORAGE_KEY);
}

export function getStoredPosts(): FeedPost[] {
  try {
    const raw = localStorage.getItem(FEED_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(FEED_STORAGE_KEY, JSON.stringify(SEED_POSTS));
      return SEED_POSTS;
    }
    const parsed = JSON.parse(raw) as FeedPost[];
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_POSTS;
    return parsed.map((p) => {
      const seedMatch = SEED_POSTS.find((s) => s.id === p.id);
      const isSeedAdmin = p.authorId === 'op-admin';
      return {
        ...p,
        authorName: isSeedAdmin ? FOUNDER_GAMER_TAG : p.authorName,
        authorIsFounder: isSeedAdmin
          ? true
          : isFounderGamerTag(p.authorName),
        isPinned: p.isPinned ?? seedMatch?.isPinned,
        victoryMeta:
          !p.victoryMeta && seedMatch?.victoryMeta
            ? seedMatch.victoryMeta
            : p.victoryMeta,
      };
    });
  } catch {
    return SEED_POSTS;
  }
}

export function savePosts(posts: FeedPost[]): FeedPost[] {
  localStorage.setItem(FEED_STORAGE_KEY, JSON.stringify(posts));
  return posts;
}

export function toggleReactionOnPost(
  posts: FeedPost[],
  postId: string,
  reaction: ReactionType
): FeedPost[] {
  const updated = posts.map((post) => {
    if (post.id !== postId) return post;
    const hasReacted = post.userReactions.includes(reaction);
    const nextUserReactions = hasReacted
      ? post.userReactions.filter((r) => r !== reaction)
      : [...post.userReactions, reaction];
    const delta = hasReacted ? -1 : 1;
    return {
      ...post,
      userReactions: nextUserReactions,
      reactions: {
        ...post.reactions,
        [reaction]: Math.max(0, post.reactions[reaction] + delta),
      },
    };
  });
  return savePosts(updated);
}

export function getStoredPrivateChats(): Record<string, ChatMessage[]> {
  try {
    const raw = localStorage.getItem(PRIVATE_CHATS_KEY);
    if (!raw) {
      localStorage.setItem(PRIVATE_CHATS_KEY, JSON.stringify(SEED_PRIVATE_CHATS));
      return SEED_PRIVATE_CHATS;
    }
    return JSON.parse(raw) as Record<string, ChatMessage[]>;
  } catch {
    return SEED_PRIVATE_CHATS;
  }
}

export function savePrivateChats(
  chats: Record<string, ChatMessage[]>
): Record<string, ChatMessage[]> {
  localStorage.setItem(PRIVATE_CHATS_KEY, JSON.stringify(chats));
  return chats;
}

export function getStoredSquadChats(): Record<string, ChatMessage[]> {
  try {
    const raw = localStorage.getItem(SQUAD_CHATS_KEY);
    if (!raw) {
      localStorage.setItem(SQUAD_CHATS_KEY, JSON.stringify(SEED_SQUAD_MESSAGES));
      return SEED_SQUAD_MESSAGES;
    }
    const parsed = JSON.parse(raw) as Record<string, ChatMessage[]>;
    const normalized: Record<string, ChatMessage[]> = {};
    for (const [channelId, msgs] of Object.entries(parsed)) {
      normalized[channelId] = msgs.map((m) =>
        m.senderId === 'op-admin'
          ? { ...m, senderName: FOUNDER_GAMER_TAG, senderIsFounder: true }
          : { ...m, senderIsFounder: isFounderGamerTag(m.senderName) }
      );
    }
    return normalized;
  } catch {
    return SEED_SQUAD_MESSAGES;
  }
}

export function saveSquadChats(
  chats: Record<string, ChatMessage[]>
): Record<string, ChatMessage[]> {
  localStorage.setItem(SQUAD_CHATS_KEY, JSON.stringify(chats));
  return chats;
}

export function getStoredLoadouts(): ArmeriaLoadout[] {
  try {
    const raw = localStorage.getItem(LOADOUTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(
        LOADOUTS_STORAGE_KEY,
        JSON.stringify(ARMERIA_META_LOADOUTS)
      );
      return ARMERIA_META_LOADOUTS;
    }
    const parsed = JSON.parse(raw) as ArmeriaLoadout[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : ARMERIA_META_LOADOUTS;
  } catch {
    return ARMERIA_META_LOADOUTS;
  }
}

export function saveLoadouts(loadouts: ArmeriaLoadout[]): ArmeriaLoadout[] {
  localStorage.setItem(LOADOUTS_STORAGE_KEY, JSON.stringify(loadouts));
  return loadouts;
}

export function getStoredAnnouncements(): AnnouncementItem[] {
  try {
    const raw = localStorage.getItem(ANNOUNCEMENTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(
        ANNOUNCEMENTS_STORAGE_KEY,
        JSON.stringify(SEED_ANNOUNCEMENTS)
      );
      return SEED_ANNOUNCEMENTS;
    }
    const parsed = JSON.parse(raw) as AnnouncementItem[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed.map((a) => ({
          ...a,
          authorName:
            a.authorName === 'Comando COD LINK'
              ? FOUNDER_GAMER_TAG
              : a.authorName,
          authorIsFounder: true,
        }))
      : SEED_ANNOUNCEMENTS;
  } catch {
    return SEED_ANNOUNCEMENTS;
  }
}

export function saveAnnouncements(
  items: AnnouncementItem[]
): AnnouncementItem[] {
  localStorage.setItem(ANNOUNCEMENTS_STORAGE_KEY, JSON.stringify(items));
  return items;
}

export function getStoredRecipientGiftExtras(): Record<string, UserGiftRecord[]> {
  try {
    const raw = localStorage.getItem(RECIPIENT_GIFTS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, UserGiftRecord[]>;
  } catch {
    return {};
  }
}

export function saveRecipientGiftExtras(
  extras: Record<string, UserGiftRecord[]>
): Record<string, UserGiftRecord[]> {
  localStorage.setItem(RECIPIENT_GIFTS_KEY, JSON.stringify(extras));
  return extras;
}

export function getStoredCoinTransfers(): CoinTransferRecord[] {
  try {
    const raw = localStorage.getItem(COIN_TRANSFERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CoinTransferRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCoinTransfers(
  records: CoinTransferRecord[]
): CoinTransferRecord[] {
  localStorage.setItem(COIN_TRANSFERS_KEY, JSON.stringify(records));
  return records;
}

export function getStoredPlayerCoinExtras(): Record<string, number> {
  try {
    const raw = localStorage.getItem(PLAYER_COINS_EXTRAS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, number>;
  } catch {
    return {};
  }
}

export function savePlayerCoinExtras(
  extras: Record<string, number>
): Record<string, number> {
  localStorage.setItem(PLAYER_COINS_EXTRAS_KEY, JSON.stringify(extras));
  return extras;
}

