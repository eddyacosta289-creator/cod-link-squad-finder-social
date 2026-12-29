import {
  RANKS_CATALOG,
  XP_REWARDS,
  calculateRankProgress,
} from '../data/ranks';
import {
  CreatorApplicationStatus,
  CreatorMainPlatform,
  FeedPost,
  FounderFrameStyle,
  PlayerGender,
  PlayerRole,
  PrivacySettings,
  ReactionType,
  UserProfile,
} from '../types/codlink';

export const FOUNDER_GAMER_TAG = 'Eddyboom28';
export const FOUNDER_EMAIL = 'eddy.acosta289@gmail.com';
export const FOUNDER_COD_UID = '7452208116296253444';
export const FOUNDER_BADGE_LABEL = 'Director Fundador · Creador Oficial';
export const FOUNDER_RESERVED_ERROR =
  'Este usuario e ID están reservados exclusivamente para el Director Fundador';
export const FOUNDER_ACTIVATION_SCHEDULE_NOTICE =
  '🕒 Horario de activación del Fundador: Puedes realizar tu compra o solicitud a cualquier hora. Las activaciones manuales de Link Coins, membresías/insignias VIP y cuentas de Creadores se procesan en el horario oficial de 9:00 p. m. a 10:00 p. m. (si el Fundador está disponible antes, se activará más temprano).';
export const CREATOR_ACTIVATION_PRICE_USD = 15;
export const CREATOR_EVENT_FEE_USD = 10;
export const CODLINK_INVITE_URL =
  'https://cod-link-squad-finder-social.vercel.app/';

export type SocialPlatformKind = 'whatsapp' | 'tiktok' | 'facebook';

export const CREATOR_PLATFORM_OPTIONS: CreatorMainPlatform[] = [
  'TikTok',
  'Facebook',
  'Instagram',
  'YouTube',
  'Kick',
];

export function normalizeCreatorPlatform(
  raw: unknown
): CreatorMainPlatform | undefined {
  if (typeof raw !== 'string') return undefined;
  const clean = raw.trim().toLowerCase();
  if (!clean) return undefined;
  if (clean === 'tiktok') return 'TikTok';
  if (clean === 'facebook') return 'Facebook';
  if (clean === 'instagram') return 'Instagram';
  if (clean === 'youtube') return 'YouTube';
  if (clean === 'kick') return 'Kick';
  return undefined;
}

export function sanitizeCreatorPlatformUrl(
  platform: CreatorMainPlatform,
  raw: string | null | undefined
): string | undefined {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return undefined;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return undefined;
  }

  if (platform === 'TikTok') {
    return sanitizeSocialProfileUrl('tiktok', trimmed);
  }
  if (platform === 'Facebook') {
    return sanitizeSocialProfileUrl('facebook', trimmed);
  }

  let candidate = trimmed;
  if (platform === 'Instagram') {
    if (trimmed.startsWith('@') && !trimmed.includes(' ')) {
      const handle = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '');
      return handle ? `https://www.instagram.com/${handle}` : undefined;
    }
    if (
      !/^https?:\/\//i.test(trimmed) &&
      !/instagram\.com/i.test(trimmed) &&
      /^[a-zA-Z0-9._]{2,40}$/.test(trimmed)
    ) {
      return `https://www.instagram.com/${trimmed}`;
    }
    if (/^(www\.|m\.)?instagram\.com\//i.test(trimmed)) {
      candidate = `https://${trimmed}`;
    }
  } else if (platform === 'YouTube') {
    if (trimmed.startsWith('@') && !trimmed.includes(' ')) {
      const handle = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '');
      return handle ? `https://www.youtube.com/@${handle}` : undefined;
    }
    if (/^(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(trimmed)) {
      candidate = `https://${trimmed}`;
    }
  } else if (platform === 'Kick') {
    if (trimmed.startsWith('@') && !trimmed.includes(' ')) {
      const handle = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9_-]/g, '');
      return handle ? `https://kick.com/${handle}` : undefined;
    }
    if (
      !/^https?:\/\//i.test(trimmed) &&
      !/kick\.com/i.test(trimmed) &&
      /^[a-zA-Z0-9_-]{2,40}$/.test(trimmed)
    ) {
      return `https://kick.com/${trimmed}`;
    }
    if (/^(www\.)?kick\.com\//i.test(trimmed)) {
      candidate = `https://${trimmed}`;
    }
  }

  if (!/^https?:\/\//i.test(candidate)) {
    return undefined;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return undefined;
    }
    const host = parsed.hostname.toLowerCase();
    if (platform === 'Instagram') {
      if (host !== 'instagram.com' && !host.endsWith('.instagram.com')) {
        return undefined;
      }
    } else if (platform === 'YouTube') {
      if (
        host !== 'youtube.com' &&
        !host.endsWith('.youtube.com') &&
        host !== 'youtu.be'
      ) {
        return undefined;
      }
    } else if (platform === 'Kick') {
      if (host !== 'kick.com' && !host.endsWith('.kick.com')) {
        return undefined;
      }
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function sanitizeSocialProfileUrl(
  platform: SocialPlatformKind,
  raw: string | null | undefined
): string | undefined {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return undefined;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return undefined;
  }

  let candidate = trimmed;

  if (platform === 'whatsapp') {
    const cleanPhone = trimmed.replace(/[\s\-().]/g, '');
    if (/^\+?\d{7,15}$/.test(cleanPhone)) {
      const digits = cleanPhone.replace(/\D/g, '');
      return `https://wa.me/${digits}`;
    }
    if (/^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com)\//i.test(trimmed)) {
      candidate = `https://${trimmed}`;
    }
  } else if (platform === 'tiktok') {
    if (trimmed.startsWith('@') && !trimmed.includes(' ')) {
      const handle = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '');
      return handle ? `https://www.tiktok.com/@${handle}` : undefined;
    }
    if (
      !/^https?:\/\//i.test(trimmed) &&
      !/tiktok\.com/i.test(trimmed) &&
      /^[a-zA-Z0-9._-]{2,40}$/.test(trimmed)
    ) {
      return `https://www.tiktok.com/@${trimmed}`;
    }
    if (/^(www\.|vm\.|m\.)?tiktok\.com\//i.test(trimmed)) {
      candidate = `https://${trimmed}`;
    }
  } else if (platform === 'facebook') {
    if (trimmed.startsWith('@') && !trimmed.includes(' ')) {
      const slug = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '');
      return slug ? `https://www.facebook.com/${slug}` : undefined;
    }
    if (
      !/^https?:\/\//i.test(trimmed) &&
      !/(facebook|fb)\.(com|watch)/i.test(trimmed) &&
      /^[a-zA-Z0-9._-]{2,60}$/.test(trimmed)
    ) {
      return `https://www.facebook.com/${trimmed}`;
    }
    if (/^(www\.|m\.)?(facebook\.com|fb\.com|fb\.watch)\//i.test(trimmed)) {
      candidate = `https://${trimmed}`;
    }
  }

  if (!/^https?:\/\//i.test(candidate)) {
    return undefined;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return undefined;
    }
    const host = parsed.hostname.toLowerCase();
    if (platform === 'whatsapp') {
      if (
        host !== 'wa.me' &&
        host !== 'whatsapp.com' &&
        !host.endsWith('.whatsapp.com')
      ) {
        return undefined;
      }
    } else if (platform === 'tiktok') {
      if (host !== 'tiktok.com' && !host.endsWith('.tiktok.com')) {
        return undefined;
      }
    } else if (platform === 'facebook') {
      if (
        host !== 'facebook.com' &&
        !host.endsWith('.facebook.com') &&
        host !== 'fb.com' &&
        !host.endsWith('.fb.com') &&
        host !== 'fb.watch'
      ) {
        return undefined;
      }
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export async function shareOrCopyCodLinkInvite(
  inviterTag?: string
): Promise<{ ok: boolean; mode: 'shared' | 'copied' | 'error'; message: string }> {
  const shareText = inviterTag
    ? `Únete a COD LINK con ${inviterTag} para armar escuadra, competir en torneos y conectar con creadores:`
    : 'Prueba COD LINK: encuentra escuadra, participa en torneos y conecta con creadores de COD Mobile:';

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({
        title: 'COD LINK · Comunidad Táctica COD Mobile',
        text: shareText,
        url: CODLINK_INVITE_URL,
      });
      return {
        ok: true,
        mode: 'shared',
        message: 'Invitación compartida.',
      };
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, mode: 'error', message: '' };
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(CODLINK_INVITE_URL);
      return {
        ok: true,
        mode: 'copied',
        message: '¡Enlace de invitación copiado!',
      };
    }
  } catch {
    // fallback below
  }

  return {
    ok: false,
    mode: 'error',
    message: `Copia el enlace: ${CODLINK_INVITE_URL}`,
  };
}

const ALL_RANK_IDS = RANKS_CATALOG.map((r) => r.id);

export function normalizeCodUidDigits(raw: string | undefined): string {
  return (raw ?? '').replace(/[\s-]/g, '').trim();
}

export function isFounderEmail(email: string | undefined): boolean {
  const cleanEmail = (email ?? '').trim().toLowerCase();
  return cleanEmail === FOUNDER_EMAIL;
}

export function isFounderGamerTag(
  gamerTag: string | undefined,
  email?: string
): boolean {
  const cleanEmail = (email ?? '').trim().toLowerCase();
  if (cleanEmail) {
    return cleanEmail === FOUNDER_EMAIL;
  }
  const cleanTag = (gamerTag ?? '').trim().toLowerCase();
  return cleanTag === FOUNDER_GAMER_TAG.toLowerCase();
}

export function isStrictFounderAccount(
  identity?: {
    email?: string | null;
    gamerTag?: string | null;
    username?: string | null;
    isFounder?: boolean | null;
  } | null
): boolean {
  if (!identity) return false;
  const cleanEmail = (identity.email ?? '').toLowerCase().trim();
  const cleanUsername = (identity.username ?? '').toLowerCase().trim();
  const cleanGamerTag = (identity.gamerTag ?? '').toLowerCase().trim();
  const targetTag = FOUNDER_GAMER_TAG.toLowerCase();
  return (
    cleanEmail === FOUNDER_EMAIL ||
    cleanUsername === targetTag ||
    cleanGamerTag === targetTag
  );
}

export function isReservedFounderIdentity(
  gamerTag?: string,
  codUid?: string
): boolean {
  const cleanTag = (gamerTag ?? '').trim().toLowerCase();
  const cleanUid = normalizeCodUidDigits(codUid);
  return (
    cleanTag === FOUNDER_GAMER_TAG.toLowerCase() ||
    cleanUid === FOUNDER_COD_UID
  );
}

export function validateFounderReservation(input: {
  email?: string;
  gamerTag?: string;
  codUid?: string;
}): string | null {
  if (isFounderEmail(input.email)) {
    return null;
  }
  if (isReservedFounderIdentity(input.gamerTag, input.codUid)) {
    return FOUNDER_RESERVED_ERROR;
  }
  return null;
}

export const DEFAULT_PRIVACY: PrivacySettings = {
  badges: 'todos',
  rank: 'todos',
  friends: 'todos',
  wall: 'todos',
  gifts: 'todos',
  contactMode: 'publico',
  showCodUidPublic: false,
};

export function normalizePlayerGender(
  raw: string | null | undefined
): PlayerGender | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase();
  if (clean === 'male' || clean === 'hombre' || clean === 'm') return 'male';
  if (clean === 'female' || clean === 'mujer' || clean === 'f') return 'female';
  return null;
}

export function normalizeCreatorApplicationStatus(
  raw: unknown,
  isVerifiedCreator?: boolean | null
): CreatorApplicationStatus {
  const clean = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (clean === 'pending' || clean === 'pendiente') return 'pending';
  if (
    clean === 'in_review' ||
    clean === 'in-review' ||
    clean === 'en_revision' ||
    clean === 'review'
  ) {
    return 'in_review';
  }
  if (clean === 'approved' || clean === 'aprobado') return 'approved';
  if (clean === 'rejected' || clean === 'rechazado') return 'rejected';
  if (isVerifiedCreator) return 'approved';
  return 'none';
}

export function normalizeFounderFrameStyle(
  raw: unknown
): FounderFrameStyle {
  if (typeof raw !== 'string') return 'founder_png';
  const clean = raw.trim().toLowerCase();
  if (clean === 'original_glow') return 'original_glow';
  if (clean === 'none') return 'none';
  return 'founder_png';
}

export function loadCachedFounderFrameStyle(
  userId: string | undefined
): FounderFrameStyle | null {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`codlink-founder-frame-${userId}`);
    if (!raw) return null;
    return normalizeFounderFrameStyle(raw);
  } catch {
    return null;
  }
}

export function saveCachedFounderFrameStyle(
  userId: string | undefined,
  style: FounderFrameStyle
): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`codlink-founder-frame-${userId}`, style);
  } catch {
    // ignore storage errors
  }
}

export function loadHasSeenOnboardingFlag(
  userId: string | undefined
): boolean | null {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`codlink-onboarding-seen-${userId}`);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

export function saveHasSeenOnboardingFlag(
  userId: string | undefined,
  seen: boolean
): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `codlink-onboarding-seen-${userId}`,
      seen ? 'true' : 'false'
    );
  } catch {
    // ignore storage errors
  }
}

export function loadHasSeenCreatorOnboardingFlag(
  userId: string | undefined
): boolean | null {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(
      `codlink-creator-onboarding-seen-${userId}`
    );
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

export function saveHasSeenCreatorOnboardingFlag(
  userId: string | undefined,
  seen: boolean
): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `codlink-creator-onboarding-seen-${userId}`,
      seen ? 'true' : 'false'
    );
  } catch {
    // ignore storage errors
  }
}

function loadStringArrayFlag(storageKey: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim());
  } catch {
    return [];
  }
}

function saveStringArrayFlag(storageKey: string, values: string[], maxItems = 300): void {
  if (typeof window === 'undefined') return;
  try {
    const deduped = Array.from(
      new Set(
        values
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim())
      )
    ).slice(-maxItems);
    window.localStorage.setItem(storageKey, JSON.stringify(deduped));
  } catch {
    // ignore storage errors
  }
}

export function loadAwardedFriendXpIds(userId: string | undefined): string[] {
  if (!userId) return [];
  return loadStringArrayFlag(`codlink-awarded-friend-xp-${userId}`);
}

export function saveAwardedFriendXpIds(
  userId: string | undefined,
  ids: string[]
): void {
  if (!userId) return;
  saveStringArrayFlag(`codlink-awarded-friend-xp-${userId}`, ids, 300);
}

export function loadLikedPostXpIds(userId: string | undefined): string[] {
  if (!userId) return [];
  return loadStringArrayFlag(`codlink-liked-post-xp-${userId}`);
}

export function saveLikedPostXpIds(
  userId: string | undefined,
  ids: string[]
): void {
  if (!userId) return;
  saveStringArrayFlag(`codlink-liked-post-xp-${userId}`, ids, 300);
}

export interface CachedProfileSetupState {
  gender?: PlayerGender | null;
  role?: PlayerRole;
  codUid?: string;
  profileCompleted?: boolean;
}

const VALID_ROLES: PlayerRole[] = ['Rusher', 'Sniper', 'IGL', 'Soporte', 'Flex'];

export function loadCachedProfileSetupState(
  userId: string | undefined
): CachedProfileSetupState | null {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`codlink-profile-setup-${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const gender =
      typeof parsed.gender === 'string' ? normalizePlayerGender(parsed.gender) : null;
    const role =
      typeof parsed.role === 'string' && VALID_ROLES.includes(parsed.role as PlayerRole)
        ? (parsed.role as PlayerRole)
        : undefined;
    const codUid =
      typeof parsed.codUid === 'string' ? parsed.codUid.trim() : undefined;
    const profileCompleted =
      typeof parsed.profileCompleted === 'boolean' ? parsed.profileCompleted : undefined;
    return { gender, role, codUid, profileCompleted };
  } catch {
    return null;
  }
}

export function saveCachedProfileSetupState(
  userId: string | undefined,
  state: CachedProfileSetupState
): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    const prev = loadCachedProfileSetupState(userId);
    const nextGender = normalizePlayerGender(state.gender) ?? prev?.gender ?? null;
    const nextRole =
      state.role && VALID_ROLES.includes(state.role)
        ? state.role
        : prev?.role;
    const nextUid =
      typeof state.codUid === 'string'
        ? state.codUid.trim()
        : prev?.codUid;
    const nextCompleted = Boolean(
      state.profileCompleted ||
        prev?.profileCompleted ||
        nextGender !== null
    );
    window.localStorage.setItem(
      `codlink-profile-setup-${userId}`,
      JSON.stringify({
        gender: nextGender,
        role: nextRole,
        codUid: nextUid,
        profileCompleted: nextCompleted,
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function isVipActive(
  isVip?: boolean | null,
  vipExpiresAt?: string | null,
  isFounder?: boolean | null
): boolean {
  if (isFounder) return true;
  if (!isVip) return false;
  if (vipExpiresAt && vipExpiresAt.trim()) {
    const ts = Date.parse(vipExpiresAt);
    return Number.isFinite(ts) && ts > Date.now();
  }
  return true;
}

export function isGoogleAuthAvatarUrl(url?: string | null): boolean {
  const clean = (url ?? '').trim().toLowerCase();
  if (!clean) return false;
  return (
    clean.includes('googleusercontent.com') ||
    clean.includes('lh3.google') ||
    clean.includes('ggpht.com')
  );
}

export function isCustomSupabaseAvatarUrl(url?: string | null): boolean {
  const clean = (url ?? '').trim().toLowerCase();
  if (!clean) return false;
  return (
    clean.includes('/storage/v1/object/') ||
    clean.includes('supabase.co/storage')
  );
}

export function normalizeUserProfile(raw: UserProfile): UserProfile {
  const cleanEmail = raw.email?.trim().toLowerCase();
  const isFounder = Boolean(cleanEmail === FOUNDER_EMAIL);
  const rawPrivacy = raw.privacy ?? DEFAULT_PRIVACY;
  const cachedSetup = loadCachedProfileSetupState(raw.id);
  const completedTaskIds = Array.isArray(raw.completedTaskIds)
    ? [...raw.completedTaskIds]
    : [];

  let safeTag = raw.gamerTag?.trim() || 'Operador';
  let safeUid =
    typeof raw.codUid === 'string'
      ? raw.codUid.trim()
      : cachedSetup?.codUid || '';

  if (isFounder) {
    safeTag = FOUNDER_GAMER_TAG;
    safeUid = FOUNDER_COD_UID;
  } else {
    if (safeTag.toLowerCase() === FOUNDER_GAMER_TAG.toLowerCase()) {
      safeTag = cleanEmail?.split('@')[0] || 'Operador';
    }
    if (normalizeCodUidDigits(safeUid) === FOUNDER_COD_UID) {
      safeUid = '';
    }
  }

  let xp = isFounder
    ? Math.max(Number(raw.xp ?? 5000), 5000)
    : Math.max(0, Math.floor(Number(raw.xp ?? 0)));

  const hasProfileData = Boolean(safeTag) && safeUid.length >= 4;
  if (!completedTaskIds.includes('profile_complete') && hasProfileData) {
    completedTaskIds.push('profile_complete');
    if (!isFounder && xp < XP_REWARDS.PROFILE_COMPLETE) {
      xp += XP_REWARDS.PROFILE_COMPLETE;
    }
  }

  const progress = calculateRankProgress(xp);
  const rawRankLevel =
    typeof raw.rankLevel === 'number' && Number.isFinite(raw.rankLevel)
      ? Math.max(1, Math.min(RANKS_CATALOG.length, Math.floor(raw.rankLevel)))
      : 1;
  const rawUnlockedIds = Array.isArray(raw.unlockedRankIds)
    ? raw.unlockedRankIds.filter((id) => ALL_RANK_IDS.includes(id))
    : [];
  const highestUnlockedOrder = rawUnlockedIds.reduce((maxOrder, id) => {
    const match = RANKS_CATALOG.find((r) => r.id === id);
    return match ? Math.max(maxOrder, match.order) : maxOrder;
  }, 1);
  const equippedOrder =
    raw.equippedRankId && ALL_RANK_IDS.includes(raw.equippedRankId)
      ? RANKS_CATALOG.find((r) => r.id === raw.equippedRankId)?.order ?? 1
      : 1;

  const effectiveRankLevel = isFounder
    ? RANKS_CATALOG.length
    : Math.max(
        progress.rankLevel,
        rawRankLevel,
        highestUnlockedOrder,
        equippedOrder
      );

  const unlockedSet = new Set<string>(
    isFounder
      ? [...ALL_RANK_IDS]
      : [
          ...progress.unlockedRankIds,
          ...rawUnlockedIds,
          ...RANKS_CATALOG.filter((r) => r.order <= effectiveRankLevel).map(
            (r) => r.id
          ),
        ]
  );
  const unlockedRankIds = RANKS_CATALOG.filter((r) => unlockedSet.has(r.id)).map(
    (r) => r.id
  );

  const equippedRankId = isFounder
    ? raw.equippedRankId && ALL_RANK_IDS.includes(raw.equippedRankId)
      ? raw.equippedRankId
      : 'rank-12'
    : raw.equippedRankId && unlockedRankIds.includes(raw.equippedRankId)
    ? raw.equippedRankId
    : RANKS_CATALOG.find((r) => r.order === effectiveRankLevel)?.id ??
      progress.currentRank.id;

  const normalizedGender =
    normalizePlayerGender(raw.gender) ?? cachedSetup?.gender ?? null;
  const resolvedRole: PlayerRole = VALID_ROLES.includes(raw.role)
    ? raw.role
    : cachedSetup?.role && VALID_ROLES.includes(cachedSetup.role)
    ? cachedSetup.role
    : 'Rusher';

  const resolvedFounderFrame = isFounder
    ? normalizeFounderFrameStyle(
        raw.founderFrameStyle ?? loadCachedFounderFrameStyle(raw.id)
      )
    : 'founder_png';
  const vipExpiresAt = isFounder ? null : raw.vipExpiresAt ?? null;
  const activeVip = isVipActive(raw.isVip, vipExpiresAt, isFounder);
  const hasCompleteGenderAndUid =
    Boolean(safeTag) && normalizedGender !== null;
  const profileCompleted =
    isFounder ||
    raw.profileCompleted === true ||
    cachedSetup?.profileCompleted === true ||
    hasCompleteGenderAndUid
      ? true
      : typeof raw.profileCompleted === 'boolean'
      ? raw.profileCompleted
      : Boolean(safeTag) && safeUid.length >= 4;

  const isVerifiedCreator = Boolean(raw.isVerifiedCreator ?? raw.isCreator);
  const isCreator = Boolean(raw.isCreator ?? raw.isVerifiedCreator);
  const creatorStatus = normalizeCreatorApplicationStatus(
    raw.creatorStatus,
    isCreator || isVerifiedCreator
  );
  const creatorBio =
    typeof raw.creatorBio === 'string' && raw.creatorBio.trim()
      ? raw.creatorBio.trim()
      : undefined;
  const creatorPlatform =
    normalizeCreatorPlatform(raw.creatorPlatform) ??
    (typeof raw.creatorPlatform === 'string' && raw.creatorPlatform.trim()
      ? raw.creatorPlatform.trim()
      : undefined);
  const creatorDisplayName =
    typeof raw.creatorDisplayName === 'string' && raw.creatorDisplayName.trim()
      ? raw.creatorDisplayName.trim()
      : undefined;
  const creatorRequestedAt =
    typeof raw.creatorRequestedAt === 'string' && raw.creatorRequestedAt.trim()
      ? raw.creatorRequestedAt.trim()
      : null;
  const creatorActivatedAt =
    typeof raw.creatorActivatedAt === 'string' && raw.creatorActivatedAt.trim()
      ? raw.creatorActivatedAt.trim()
      : null;
  const creatorPaymentRef =
    typeof raw.creatorPaymentRef === 'string' && raw.creatorPaymentRef.trim()
      ? raw.creatorPaymentRef.trim()
      : undefined;
  const creatorFeePaid = Boolean(raw.creatorFeePaid);
  const creatorPayoutInfo =
    typeof raw.creatorPayoutInfo === 'string' && raw.creatorPayoutInfo.trim()
      ? raw.creatorPayoutInfo.trim()
      : undefined;
  const creatorPaymentMethod =
    typeof raw.creatorPaymentMethod === 'string' &&
    raw.creatorPaymentMethod.trim()
      ? raw.creatorPaymentMethod.trim()
      : undefined;
  const whatsappUrl = sanitizeSocialProfileUrl('whatsapp', raw.whatsappUrl);
  const tiktokUrl = sanitizeSocialProfileUrl('tiktok', raw.tiktokUrl);
  const facebookUrl = sanitizeSocialProfileUrl('facebook', raw.facebookUrl);
  const creatorChannelUrl =
    creatorPlatform === 'TikTok'
      ? tiktokUrl
      : creatorPlatform === 'Facebook'
      ? facebookUrl
      : creatorPlatform === 'Instagram' ||
        creatorPlatform === 'YouTube' ||
        creatorPlatform === 'Kick'
      ? sanitizeCreatorPlatformUrl(creatorPlatform, raw.creatorChannelUrl)
      : typeof raw.creatorChannelUrl === 'string' &&
        /^https?:\/\//i.test(raw.creatorChannelUrl.trim())
      ? raw.creatorChannelUrl.trim()
      : undefined;

  const mergedAwardedFriendXpIds = Array.from(
    new Set([
      ...(Array.isArray(raw.awardedFriendXpIds) ? raw.awardedFriendXpIds : []),
      ...loadAwardedFriendXpIds(raw.id),
    ])
  );
  const mergedLikedPostXpIds = Array.from(
    new Set([
      ...(Array.isArray(raw.likedPostXpIds) ? raw.likedPostXpIds : []),
      ...loadLikedPostXpIds(raw.id),
    ])
  );

  return {
    ...raw,
    id: raw.id?.trim() || '',
    email: cleanEmail,
    gamerTag: safeTag,
    codUid: safeUid,
    role: resolvedRole,
    gender: normalizedGender ?? (isFounder ? 'male' : null),
    isFounder,
    isCreator,
    isVerifiedCreator,
    creatorStatus,
    creatorPlatform,
    creatorDisplayName,
    creatorChannelUrl,
    creatorBio,
    creatorRequestedAt,
    creatorActivatedAt,
    creatorPaymentRef,
    creatorFeePaid,
    creatorPayoutInfo,
    creatorPaymentMethod,
    whatsappUrl,
    tiktokUrl,
    facebookUrl,
    founderFrameStyle: resolvedFounderFrame,
    isVip: activeVip,
    vipExpiresAt,
    isBanned: isFounder ? false : Boolean(raw.isBanned),
    banReason: isFounder ? null : raw.banReason ?? null,
    bannedAt: isFounder ? null : raw.bannedAt ?? null,
    linkCoins: isFounder
      ? Math.max(Number(raw.linkCoins ?? 0), 50000)
      : Math.max(0, Number(raw.linkCoins ?? 120)),
    xp,
    rankLevel: isFounder ? 12 : progress.rankLevel,
    completedTaskIds,
    likedPostXpIds: mergedLikedPostXpIds,
    awardedFriendXpIds: mergedAwardedFriendXpIds,
    syncedGiftLogIds: Array.isArray(raw.syncedGiftLogIds)
      ? raw.syncedGiftLogIds
      : [],
    equippedRankId,
    unlockedRankIds,
    privacy: {
      ...DEFAULT_PRIVACY,
      ...rawPrivacy,
      contactMode:
        rawPrivacy.contactMode === 'privado' ? 'privado' : 'publico',
      showCodUidPublic: rawPrivacy.showCodUidPublic === true,
    },
    friendIds: Array.isArray(raw.friendIds) ? raw.friendIds : [],
    pendingFriendIds: Array.isArray(raw.pendingFriendIds)
      ? raw.pendingFriendIds
      : [],
    blockedIds: Array.isArray(raw.blockedIds) ? raw.blockedIds : [],
    receivedGifts: Array.isArray(raw.receivedGifts) ? raw.receivedGifts : [],
    sentGifts: Array.isArray(raw.sentGifts) ? raw.sentGifts : [],
    onboardingCompleted: profileCompleted,
    profileCompleted,
    hasSeenOnboarding:
      typeof raw.hasSeenOnboarding === 'boolean'
        ? raw.hasSeenOnboarding
        : loadHasSeenOnboardingFlag(raw.id) ?? undefined,
    hasSeenCreatorOnboarding:
      typeof raw.hasSeenCreatorOnboarding === 'boolean'
        ? raw.hasSeenCreatorOnboarding
        : loadHasSeenCreatorOnboardingFlag(raw.id) ?? undefined,
  };
}

export function normalizePhoneDigits(raw: string | undefined): string {
  return (raw ?? '').replace(/\D/g, '');
}

export function sanitizePhoneDisplay(raw: string | undefined): string {
  const cleaned = (raw ?? '')
    .trim()
    .replace(/[^\d+\s()-]/g, '')
    .slice(0, 24);
  const digits = normalizePhoneDigits(cleaned);
  if (digits.length < 7 || digits.length > 15) return '';
  return cleaned;
}

export function maskEmail(email: string): string {
  const [local, domain = ''] = email.split('@');
  if (!local) return '***';
  return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}

export function createOneTimeProfile(input: {
  id: string;
  gamerTag: string;
  email?: string;
  authProvider?: 'password' | 'google' | 'facebook';
  codUid: string;
  role: PlayerRole;
  gender?: PlayerGender | null;
  avatarUrl: string;
  profileCompleted?: boolean;
}): UserProfile {
  const cleanEmail = input.email?.trim().toLowerCase();
  const rawInputTag = input.gamerTag.trim();
  const isFounder = cleanEmail === FOUNDER_EMAIL;

  let cleanTag = isFounder ? FOUNDER_GAMER_TAG : rawInputTag;
  let cleanUid = isFounder ? FOUNDER_COD_UID : input.codUid.trim();

  if (!isFounder) {
    if (cleanTag.toLowerCase() === FOUNDER_GAMER_TAG.toLowerCase()) {
      cleanTag = cleanEmail?.split('@')[0] || 'Operador';
    }
    if (normalizeCodUidDigits(cleanUid) === FOUNDER_COD_UID) {
      cleanUid = '';
    }
  }

  const initialXp = isFounder
    ? 5000
    : cleanUid.length >= 4
    ? XP_REWARDS.PROFILE_COMPLETE
    : 0;
  const initialProgress = calculateRankProgress(initialXp);
  const normalizedGender =
    normalizePlayerGender(input.gender) ?? (isFounder ? 'male' : null);
  const profileCompleted =
    typeof input.profileCompleted === 'boolean'
      ? input.profileCompleted
      : isFounder || normalizedGender !== null;

  return {
    id: input.id.trim(),
    email: cleanEmail,
    authProvider: input.authProvider ?? 'password',
    gamerTag: cleanTag || (isFounder ? FOUNDER_GAMER_TAG : 'Operador'),
    codUid: cleanUid,
    role: input.role,
    gender: normalizedGender,
    statusText: isFounder
      ? 'Director Fundador · Creador Oficial de COD LINK'
      : 'En línea · Disponible para Ranked',
    avatarUrl: input.avatarUrl,
    xp: initialXp,
    rankLevel: isFounder ? 12 : initialProgress.rankLevel,
    completedTaskIds:
      isFounder || cleanUid.length >= 4 ? ['profile_complete'] : [],
    likedPostXpIds: [],
    awardedFriendXpIds: [],
    syncedGiftLogIds: [],
    equippedRankId: isFounder ? 'rank-12' : initialProgress.currentRank.id,
    unlockedRankIds: isFounder
      ? [...ALL_RANK_IDS]
      : initialProgress.unlockedRankIds,
    isVip: isFounder,
    vipExpiresAt: null,
    isFounder,
    founderFrameStyle: 'founder_png',
    linkCoins: isFounder ? 50000 : 120,
    receivedGifts: [],
    sentGifts: [],
    privacy: { ...DEFAULT_PRIVACY },
    friendIds: [],
    pendingFriendIds: [],
    blockedIds: [],
    onboardingCompleted: profileCompleted,
    profileCompleted,
    createdAt: new Date().toISOString(),
  };
}

export function toggleReactionOnPost(
  posts: FeedPost[],
  postId: string,
  reaction: ReactionType
): FeedPost[] {
  return posts.map((post) => {
    if (post.id !== postId) return post;
    const hasReacted = post.userReactions.includes(reaction);
    let nextUserReactions: ReactionType[];
    const nextReactions: Record<string, number> = {
      like: Math.max(0, post.reactions.like ?? 0),
      dislike: Math.max(0, post.reactions.dislike ?? 0),
      fire: Math.max(0, post.reactions.fire ?? 0),
      heart: Math.max(0, post.reactions.heart ?? 0),
    };
    for (const [k, v] of Object.entries(post.reactions)) {
      if (!(k in nextReactions)) {
        nextReactions[k] = Math.max(0, v ?? 0);
      }
    }

    if (hasReacted) {
      nextUserReactions = post.userReactions.filter((r) => r !== reaction);
      nextReactions[reaction] = Math.max(0, (nextReactions[reaction] ?? 0) - 1);
    } else {
      const opposite: ReactionType | null =
        reaction === 'like'
          ? 'dislike'
          : reaction === 'dislike'
          ? 'like'
          : null;
      const hadOpposite =
        opposite !== null && post.userReactions.includes(opposite);
      nextUserReactions = post.userReactions.filter((r) => r !== opposite);
      nextUserReactions.push(reaction);
      nextReactions[reaction] = (nextReactions[reaction] ?? 0) + 1;
      if (hadOpposite && opposite) {
        nextReactions[opposite] = Math.max(0, (nextReactions[opposite] ?? 0) - 1);
      }
    }

    return {
      ...post,
      userReactions: nextUserReactions,
      reactions: nextReactions,
    };
  });
}
