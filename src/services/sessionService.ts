import { MEDIA_ASSETS } from '../data/assetRegistry';
import {
  ARMERIA_META_LOADOUTS,
  SEED_PRIVATE_CHATS,
  SEED_SQUAD_MESSAGES,
} from '../data/players';
import { RANKS_CATALOG } from '../data/ranks';
import {
  SEED_ANNOUNCEMENTS,
  SEED_NOTIFICATIONS,
  SEED_POSTS,
} from '../data/seedFeed';
import {
  AnnouncementItem,
  ArmeriaLoadout,
  ChatMessage,
  CoinTransferRecord,
  FeedPost,
  NotificationItem,
  PlayerRole,
  PrivacySettings,
  ReactionType,
  UserGiftRecord,
  UserProfile,
} from '../types/codlink';

const PROFILE_STORAGE_KEY = 'codlink_profile_session_v1';
const ACCOUNTS_REGISTRY_KEY = 'codlink_accounts_registry_v1';
const FEED_STORAGE_KEY = 'codlink_feed_posts_v1';
const PRIVATE_CHATS_KEY = 'codlink_private_chats_v1';
const SQUAD_CHATS_KEY = 'codlink_squad_chats_v1';
const LOADOUTS_STORAGE_KEY = 'codlink_armeria_loadouts_v1';
const ANNOUNCEMENTS_STORAGE_KEY = 'codlink_announcements_v1';
const RECIPIENT_GIFTS_KEY = 'codlink_recipient_gifts_v1';
const COIN_TRANSFERS_KEY = 'codlink_coin_transfers_v1';
const PLAYER_COINS_EXTRAS_KEY = 'codlink_player_coins_extras_v1';
const NOTIFICATIONS_STORAGE_KEY = 'codlink_notifications_v1';

export const FOUNDER_GAMER_TAG = 'Eddyboom28';
const ALL_RANK_IDS = RANKS_CATALOG.map((r) => r.id);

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

export interface LocalAccountRecord {
  id: string;
  email: string;
  gamerTagLower: string;
  authProvider: 'password' | 'google';
  passwordSalt?: string;
  passwordDigest?: string;
  profile: UserProfile;
}

export function normalizeUserProfile(raw: UserProfile): UserProfile {
  const isFounder = isFounderGamerTag(raw.gamerTag);
  return {
    ...raw,
    gamerTag: isFounder ? FOUNDER_GAMER_TAG : raw.gamerTag,
    isFounder,
    isVip: isFounder ? true : Boolean(raw.isVip),
    linkCoins: isFounder
      ? Math.max(Number(raw.linkCoins ?? 0), 50000)
      : Number(raw.linkCoins ?? 120),
    equippedRankId: isFounder
      ? raw.equippedRankId || 'rank-12'
      : raw.equippedRankId || 'rank-05',
    unlockedRankIds: isFounder
      ? [...ALL_RANK_IDS]
      : Array.isArray(raw.unlockedRankIds) && raw.unlockedRankIds.length > 0
      ? raw.unlockedRankIds
      : ['rank-01', 'rank-02', 'rank-03', 'rank-04', 'rank-05', 'rank-06'],
    privacy: raw.privacy ?? { ...DEFAULT_PRIVACY },
    friendIds: Array.isArray(raw.friendIds) ? raw.friendIds : ['op-reyes'],
    pendingFriendIds: Array.isArray(raw.pendingFriendIds)
      ? raw.pendingFriendIds
      : [],
    receivedGifts: Array.isArray(raw.receivedGifts) ? raw.receivedGifts : [],
    sentGifts: Array.isArray(raw.sentGifts) ? raw.sentGifts : [],
    onboardingCompleted: true,
  };
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function digestPassword(password: string, salt: string): Promise<string> {
  const payload = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer), (b) =>
      b.toString(16).padStart(2, '0')
    ).join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function readAccountsRegistry(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalAccountRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccountsRegistry(records: LocalAccountRecord[]): void {
  try {
    localStorage.setItem(ACCOUNTS_REGISTRY_KEY, JSON.stringify(records));
  } catch {
    // ignore storage quota failures
  }
}

export function hasRegisteredAccounts(): boolean {
  return readAccountsRegistry().length > 0;
}

export function upsertRegisteredProfile(
  profile: UserProfile,
  authMeta?: { passwordSalt?: string; passwordDigest?: string }
): UserProfile {
  const normalized = normalizeUserProfile(profile);
  const registry = readAccountsRegistry();
  const cleanEmail = (normalized.email ?? '').trim().toLowerCase();
  const tagLower = normalized.gamerTag.trim().toLowerCase();

  const existingIdx = registry.findIndex(
    (acc) =>
      acc.id === normalized.id ||
      (cleanEmail && acc.email === cleanEmail) ||
      acc.gamerTagLower === tagLower
  );

  if (existingIdx >= 0) {
    const current = registry[existingIdx];
    registry[existingIdx] = {
      ...current,
      id: normalized.id,
      email: cleanEmail || current.email,
      gamerTagLower: tagLower,
      authProvider: normalized.authProvider ?? current.authProvider,
      passwordSalt: authMeta?.passwordSalt ?? current.passwordSalt,
      passwordDigest: authMeta?.passwordDigest ?? current.passwordDigest,
      profile: normalized,
    };
  } else {
    registry.push({
      id: normalized.id,
      email: cleanEmail || `${tagLower}@codlink.local`,
      gamerTagLower: tagLower,
      authProvider: normalized.authProvider ?? 'password',
      passwordSalt: authMeta?.passwordSalt,
      passwordDigest: authMeta?.passwordDigest,
      profile: normalized,
    });
  }

  writeAccountsRegistry(registry);
  return normalized;
}

export async function registerLocalAccount(input: {
  gamerTag: string;
  email: string;
  password: string;
  codUid: string;
  role: PlayerRole;
  avatarUrl: string;
}): Promise<UserProfile> {
  const cleanTag = input.gamerTag.trim();
  const cleanEmail = input.email.trim().toLowerCase();
  const isFounder = isFounderGamerTag(cleanTag);
  const registry = readAccountsRegistry();

  if (!isFounder) {
    if (registry.some((a) => a.email === cleanEmail)) {
      throw new Error(
        'Este correo ya está registrado. Cambia a "Entrar" para iniciar sesión.'
      );
    }
    if (registry.some((a) => a.gamerTagLower === cleanTag.toLowerCase())) {
      throw new Error(
        'Ese nombre de jugador ya está en uso. Elige otro o entra con tu cuenta.'
      );
    }
  }

  const existingFounder = isFounder
    ? registry.find((a) => isFounderGamerTag(a.profile.gamerTag))
    : undefined;

  const salt = generateSaltHex();
  const digest = await digestPassword(input.password, salt);

  const profile = existingFounder
    ? normalizeUserProfile({
        ...existingFounder.profile,
        email: cleanEmail,
        authProvider: 'password',
        codUid: input.codUid.trim() || existingFounder.profile.codUid,
        role: input.role,
        avatarUrl: input.avatarUrl || existingFounder.profile.avatarUrl,
      })
    : createOneTimeProfile({
        gamerTag: cleanTag,
        email: cleanEmail,
        authProvider: 'password',
        codUid: input.codUid,
        role: input.role,
        avatarUrl: input.avatarUrl,
      });

  const saved = upsertRegisteredProfile(profile, {
    passwordSalt: salt,
    passwordDigest: digest,
  });
  return saveProfile(saved);
}

export async function loginLocalAccount(input: {
  identifier: string;
  password: string;
}): Promise<UserProfile> {
  const cleanId = input.identifier.trim().toLowerCase();
  const registry = readAccountsRegistry();
  let match = registry.find(
    (a) => a.email === cleanId || a.gamerTagLower === cleanId
  );

  // Recuperación inmediata para la cuenta oficial de Fundador Eddyboom28
  if (!match && isFounderGamerTag(cleanId)) {
    if (input.password.length < 8) {
      throw new Error(
        'Ingresa tu contraseña (mínimo 8 caracteres) para activar la cuenta Fundador.'
      );
    }
    const salt = generateSaltHex();
    const digest = await digestPassword(input.password, salt);
    const founderProfile = createOneTimeProfile({
      gamerTag: FOUNDER_GAMER_TAG,
      email: 'contacto.codlink.83@gmail.com',
      authProvider: 'password',
      codUid: '7001-0028-2026',
      role: 'IGL',
      avatarUrl: MEDIA_ASSETS.avatarValkyrie,
    });
    const saved = upsertRegisteredProfile(founderProfile, {
      passwordSalt: salt,
      passwordDigest: digest,
    });
    return saveProfile(saved);
  }

  if (!match) {
    throw new Error('No encontramos una cuenta con ese correo o usuario.');
  }

  if (match.authProvider === 'google' && !match.passwordDigest) {
    throw new Error(
      'Esta cuenta se creó con Google. Pulsa "Continuar con Google".'
    );
  }

  if (match.passwordSalt && match.passwordDigest) {
    const attemptDigest = await digestPassword(
      input.password,
      match.passwordSalt
    );
    if (attemptDigest !== match.passwordDigest) {
      throw new Error('Usuario, correo o contraseña incorrectos.');
    }
  }

  const normalized = saveProfile(match.profile);
  return normalized;
}

export function getStoredProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || !parsed.onboardingCompleted || !parsed.gamerTag) {
      return null;
    }
    return normalizeUserProfile(parsed as UserProfile);
  } catch {
    return null;
  }
}

export function createOneTimeProfile(input: {
  gamerTag: string;
  email?: string;
  authProvider?: 'password' | 'google';
  codUid: string;
  role: PlayerRole;
  avatarUrl: string;
}): UserProfile {
  const cleanTag = input.gamerTag.trim();
  const cleanUid = input.codUid.trim();
  const isFounder = isFounderGamerTag(cleanTag);

  const newProfile: UserProfile = {
    id: isFounder ? 'op-admin' : `usr-${Date.now()}`,
    email: input.email?.trim().toLowerCase(),
    authProvider: input.authProvider ?? 'password',
    gamerTag: isFounder ? FOUNDER_GAMER_TAG : cleanTag,
    codUid: cleanUid,
    role: input.role,
    statusText: isFounder
      ? 'Fundador de COD LINK · Administración activa'
      : 'En línea · Disponible para Ranked',
    avatarUrl: input.avatarUrl,
    equippedRankId: isFounder ? 'rank-12' : 'rank-05',
    unlockedRankIds: isFounder
      ? [...ALL_RANK_IDS]
      : ['rank-01', 'rank-02', 'rank-03', 'rank-04', 'rank-05', 'rank-06'],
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
  const sanitized = normalizeUserProfile(profile);
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(sanitized));
  upsertRegisteredProfile(sanitized);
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

export function getStoredNotifications(): NotificationItem[] {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(
        NOTIFICATIONS_STORAGE_KEY,
        JSON.stringify(SEED_NOTIFICATIONS)
      );
      return SEED_NOTIFICATIONS;
    }
    const parsed = JSON.parse(raw) as NotificationItem[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : SEED_NOTIFICATIONS;
  } catch {
    return SEED_NOTIFICATIONS;
  }
}

export function saveNotifications(
  items: NotificationItem[]
): NotificationItem[] {
  localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(items));
  return items;
}
