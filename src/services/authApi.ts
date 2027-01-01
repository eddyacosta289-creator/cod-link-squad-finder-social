import type { User as SupabaseUser } from '@supabase/supabase-js';
import { MEDIA_ASSETS } from '../data/assetRegistry';
import {
  RANKS_CATALOG,
  XP_REWARDS,
  calculateRankProgress,
} from '../data/ranks';
import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  SupabaseProfileRow,
  supabase,
} from '../lib/supabase';
import {
  PlayerGender,
  PlayerRole,
  RecoveryChannel,
  UserProfile,
} from '../types/codlink';
import {
  setCurrentSessionOffline,
  untrackOnlineUsersPresence,
  updateOnlinePresence,
} from './presenceService';
import {
  FOUNDER_COD_UID,
  FOUNDER_EMAIL,
  FOUNDER_GAMER_TAG,
  createOneTimeProfile,
  isFounderEmail,
  isGoogleAuthAvatarUrl,
  isVipActive,
  loadAwardedFriendXpIds,
  loadCachedFounderFrameStyle,
  loadCachedProfileSetupState,
  loadHasSeenCreatorOnboardingFlag,
  loadHasSeenOnboardingFlag,
  loadLikedPostXpIds,
  maskEmail,
  normalizeCodUidDigits,
  normalizeCreatorApplicationStatus,
  normalizeCreatorPlatform,
  normalizeFounderFrameStyle,
  normalizePhoneDigits,
  normalizePlayerGender,
  normalizeUserProfile,
  sanitizeCreatorPlatformUrl,
  sanitizePhoneDisplay,
  sanitizeSocialProfileUrl,
  saveAwardedFriendXpIds,
  saveCachedFounderFrameStyle,
  saveCachedProfileSetupState,
  saveHasSeenCreatorOnboardingFlag,
  saveHasSeenOnboardingFlag,
  saveLikedPostXpIds,
  validateFounderReservation,
} from './sessionService';
import {
  fromSupabaseVisibility,
  syncProfileToSupabaseIfConfigured,
  upsertProfileRowInSupabase,
} from './storageAdapter';
import { fetchActiveVipSubscriptionForUser } from './walletService';

function mapSupabaseAuthError(err: { message?: string; status?: number }): string {
  const msg = (err.message ?? '').toLowerCase();
  if (msg.includes('already registered') || msg.includes('already exists')) {
    return 'Este correo ya está registrado. Cambia a "Entrar" para iniciar sesión.';
  }
  if (msg.includes('invalid login credentials')) {
    return 'Usuario, correo o contraseña incorrectos.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Tu correo aún no ha sido confirmado. Revisa tu bandeja de entrada o spam para activar tu cuenta.';
  }
  if (msg.includes('rate limit') || err.status === 429) {
    return 'Realizaste varios intentos seguidos. Espera un momento e inténtalo nuevamente.';
  }
  if (msg.includes('password') && msg.includes('least')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Ingresa un correo electrónico válido.';
  }
  if (msg.includes('same password')) {
    return 'La nueva contraseña debe ser diferente a la actual.';
  }
  if (
    msg.includes('otp_expired') ||
    msg.includes('token has expired') ||
    msg.includes('invalid token') ||
    msg.includes('otp') && msg.includes('invalid')
  ) {
    return 'El código de 6 dígitos es incorrecto o ha expirado. Revisa tu correo o solicita uno nuevo.';
  }
  if (msg.includes('provider is not enabled')) {
    return 'Este proveedor de inicio de sesión no está habilitado en Authentication > Providers de Supabase.';
  }
  return err.message || 'No se pudo completar la autenticación.';
}

let otpRecoveryInProgress = false;

export function isOtpRecoveryInProgress(): boolean {
  return otpRecoveryInProgress;
}

async function fetchSupabaseProfileRowById(
  userId: string
): Promise<{ row: SupabaseProfileRow | null; unreadable: boolean }> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      return { row: null, unreadable: true };
    }
    return { row: (data as SupabaseProfileRow | null) ?? null, unreadable: false };
  } catch {
    return { row: null, unreadable: true };
  }
}

async function lookupSupabaseProfileByUsername(
  username: string
): Promise<{ row: SupabaseProfileRow | null; unreadable: boolean }> {
  const clean = username.trim();
  if (!clean) return { row: null, unreadable: false };

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .ilike('username', clean)
      .limit(1);

    if (!error) {
      const first = (data?.[0] as SupabaseProfileRow | undefined) ?? null;
      return { row: first, unreadable: false };
    }

    const fallback = await supabase
      .from('profiles')
      .select('*')
      .ilike('gamer_tag', clean)
      .limit(1);

    if (!fallback.error) {
      const first =
        (fallback.data?.[0] as SupabaseProfileRow | undefined) ?? null;
      return { row: first, unreadable: false };
    }

    return { row: null, unreadable: true };
  } catch {
    return { row: null, unreadable: true };
  }
}

function buildUserProfileFromSupabase(
  supaUser: SupabaseUser,
  row: SupabaseProfileRow | null,
  fallbackProfile?: Partial<UserProfile>
): UserProfile {
  const meta = (supaUser.user_metadata ?? {}) as Record<string, unknown>;
  const cleanEmail = (
    row?.email ||
    supaUser.email ||
    fallbackProfile?.email ||
    ''
  )
    .trim()
    .toLowerCase();

  const isFounder = cleanEmail === FOUNDER_EMAIL;

  let rawTag = String(
    row?.username ||
      row?.gamer_tag ||
      meta.username ||
      meta.gamer_tag ||
      meta.full_name ||
      fallbackProfile?.gamerTag ||
      cleanEmail.split('@')[0] ||
      'Operador'
  ).trim();

  const hasExplicitRowUid = row !== null && row !== undefined && 'cod_uid' in row;
  let resolvedUid = String(
    hasExplicitRowUid
      ? row.cod_uid ?? ''
      : fallbackProfile?.codUid ?? meta.cod_uid ?? ''
  ).trim();

  if (isFounder) {
    rawTag = FOUNDER_GAMER_TAG;
    resolvedUid = FOUNDER_COD_UID;
  } else {
    if (rawTag.toLowerCase() === FOUNDER_GAMER_TAG.toLowerCase()) {
      rawTag = cleanEmail.split('@')[0] || 'Operador';
    }
    if (normalizeCodUidDigits(resolvedUid) === FOUNDER_COD_UID) {
      resolvedUid = '';
    }
  }

  const cachedSetup = loadCachedProfileSetupState(supaUser.id);
  const validRoles: PlayerRole[] = [
    'Rusher',
    'Sniper',
    'IGL',
    'Soporte',
    'Flex',
  ];
  const rawRole = String(
    row?.role ||
      meta.role ||
      fallbackProfile?.role ||
      cachedSetup?.role ||
      'Rusher'
  );
  const role: PlayerRole = validRoles.includes(rawRole as PlayerRole)
    ? (rawRole as PlayerRole)
    : 'Rusher';

  if (!isFounder && !hasExplicitRowUid && !resolvedUid && cachedSetup?.codUid) {
    resolvedUid = cachedSetup.codUid;
  }

  const rawProvider = String(supaUser.app_metadata?.provider || '').toLowerCase();
  const authProvider: UserProfile['authProvider'] =
    rawProvider === 'google'
      ? 'google'
      : rawProvider === 'facebook'
      ? 'facebook'
      : 'password';

  const resolvedGender =
    normalizePlayerGender(
      row?.gender ??
        (typeof meta.gender === 'string' ? meta.gender : undefined) ??
        fallbackProfile?.gender ??
        cachedSetup?.gender
    ) ?? (isFounder ? 'male' : null);

  const resolvedFounderFrame = isFounder
    ? normalizeFounderFrameStyle(
        row?.founder_frame_style ??
          (typeof meta.founder_frame_style === 'string'
            ? meta.founder_frame_style
            : undefined) ??
          fallbackProfile?.founderFrameStyle ??
          loadCachedFounderFrameStyle(supaUser.id)
      )
    : 'founder_png';

  const vipExpiresAt = isFounder
    ? null
    : row?.vip_expires_at ?? fallbackProfile?.vipExpiresAt ?? null;
  const activeVip = isVipActive(
    row?.is_vip ?? fallbackProfile?.isVip,
    vipExpiresAt,
    isFounder
  );

  const hasGenderAndUid = resolvedGender !== null;

  let profileCompleted: boolean;
  if (isFounder) {
    profileCompleted = true;
  } else if (
    fallbackProfile?.profileCompleted === true ||
    row?.profile_completed === true ||
    meta.profile_completed === true ||
    cachedSetup?.profileCompleted === true ||
    hasGenderAndUid
  ) {
    profileCompleted = true;
  } else if (typeof fallbackProfile?.profileCompleted === 'boolean') {
    profileCompleted = fallbackProfile.profileCompleted;
  } else if (typeof row?.profile_completed === 'boolean') {
    profileCompleted = row.profile_completed;
  } else if (typeof meta.profile_completed === 'boolean') {
    profileCompleted = meta.profile_completed;
  } else {
    profileCompleted = false;
  }

  if (profileCompleted && (resolvedGender !== null || isFounder)) {
    saveCachedProfileSetupState(supaUser.id, {
      gender: resolvedGender,
      role,
      codUid: resolvedUid,
      profileCompleted: true,
    });
  }

  if (
    row &&
    !isFounder &&
    profileCompleted &&
    (row.profile_completed !== true ||
      (resolvedGender !== null && normalizePlayerGender(row.gender) !== resolvedGender) ||
      row.role !== role)
  ) {
    supabase
      .from('profiles')
      .update({
        profile_completed: true,
        ...(resolvedGender !== null ? { gender: resolvedGender } : {}),
        role,
      })
      .eq('id', supaUser.id)
      .then(() => undefined, () => undefined);
  }

  const dbAvatarUrl =
    typeof row?.avatar_url === 'string' && row.avatar_url.trim()
      ? row.avatar_url.trim()
      : '';
  const fallbackAvatarUrl =
    typeof fallbackProfile?.avatarUrl === 'string' &&
    fallbackProfile.avatarUrl.trim()
      ? fallbackProfile.avatarUrl.trim()
      : '';
  const googleMetaAvatar = String(meta.avatar_url || meta.picture || '').trim();
  const resolvedAvatarUrl =
    dbAvatarUrl ||
    (fallbackAvatarUrl && !isGoogleAuthAvatarUrl(fallbackAvatarUrl)
      ? fallbackAvatarUrl
      : '') ||
    googleMetaAvatar ||
    fallbackAvatarUrl ||
    MEDIA_ASSETS.avatarGhost;

  const base = createOneTimeProfile({
    id: supaUser.id,
    gamerTag: rawTag,
    email: cleanEmail,
    authProvider,
    codUid: resolvedUid,
    role,
    gender: resolvedGender,
    avatarUrl: resolvedAvatarUrl,
    profileCompleted,
  });

  const contactMode = row?.contact_visibility
    ? fromSupabaseVisibility(row.contact_visibility)
    : fallbackProfile?.privacy?.contactMode ?? base.privacy.contactMode;

  const supaXp =
    typeof row?.xp === 'number' && Number.isFinite(row.xp)
      ? Math.max(0, Math.floor(row.xp))
      : undefined;
  const supaRankLevel =
    typeof row?.rank_level === 'number' && Number.isFinite(row.rank_level)
      ? Math.max(1, Math.min(RANKS_CATALOG.length, Math.floor(row.rank_level)))
      : undefined;
  const rawRowExtra = (row ?? {}) as Record<string, unknown>;
  const dbBadgeArray = [
    ...(Array.isArray(rawRowExtra.rank_badges) ? rawRowExtra.rank_badges : []),
    ...(Array.isArray(rawRowExtra.unlocked_badges)
      ? rawRowExtra.unlocked_badges
      : []),
  ].filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
  const dbEquippedOrder =
    typeof row?.equipped_rank_id === 'string'
      ? RANKS_CATALOG.find((r) => r.id === row.equipped_rank_id)?.order ?? 1
      : 1;

  const completedTaskIds = Array.from(
    new Set([
      ...(base.completedTaskIds ?? []),
      ...(fallbackProfile?.completedTaskIds ?? []),
      ...(resolvedUid.trim().length >= 4 ? ['profile_complete'] : []),
    ])
  );

  const rawXp = isFounder
    ? Math.max(supaXp ?? 0, fallbackProfile?.xp ?? 0, 5000)
    : Math.max(
        supaXp ?? 0,
        fallbackProfile?.xp ?? 0,
        base.xp ?? 0,
        completedTaskIds.includes('profile_complete')
          ? XP_REWARDS.PROFILE_COMPLETE
          : 0
      );
  const rankProgress = calculateRankProgress(rawXp);
  const resolvedRankLevel = isFounder
    ? RANKS_CATALOG.length
    : Math.max(
        rankProgress.rankLevel,
        supaRankLevel ?? 1,
        fallbackProfile?.rankLevel ?? 1,
        dbEquippedOrder
      );
  const combinedUnlockedRankIds = isFounder
    ? RANKS_CATALOG.map((r) => r.id)
    : Array.from(
        new Set([
          ...rankProgress.unlockedRankIds,
          ...(fallbackProfile?.unlockedRankIds ?? []),
          ...dbBadgeArray,
          ...RANKS_CATALOG.filter((r) => r.order <= resolvedRankLevel).map(
            (r) => r.id
          ),
        ])
      );

  const localSeenFlag = loadHasSeenOnboardingFlag(supaUser.id);
  const resolvedHasSeenOnboarding =
    typeof fallbackProfile?.hasSeenOnboarding === 'boolean'
      ? fallbackProfile.hasSeenOnboarding
      : localSeenFlag === true ||
        row?.has_seen_onboarding === true ||
        meta.has_seen_onboarding === true
      ? true
      : localSeenFlag === false ||
        row?.has_seen_onboarding === false ||
        meta.has_seen_onboarding === false
      ? false
      : undefined;

  const localSeenCreatorFlag = loadHasSeenCreatorOnboardingFlag(supaUser.id);
  const resolvedHasSeenCreatorOnboarding =
    typeof fallbackProfile?.hasSeenCreatorOnboarding === 'boolean'
      ? fallbackProfile.hasSeenCreatorOnboarding
      : localSeenCreatorFlag === true ||
        row?.has_seen_creator_onboarding === true ||
        meta.has_seen_creator_onboarding === true
      ? true
      : localSeenCreatorFlag === false ||
        row?.has_seen_creator_onboarding === false ||
        meta.has_seen_creator_onboarding === false
      ? false
      : undefined;

  const metaAwardedFriends = Array.isArray(meta.awarded_friend_xp_ids)
    ? meta.awarded_friend_xp_ids.filter(
        (id): id is string => typeof id === 'string' && id.trim().length > 0
      )
    : [];
  const metaLikedPosts = Array.isArray(meta.liked_post_xp_ids)
    ? meta.liked_post_xp_ids.filter(
        (id): id is string => typeof id === 'string' && id.trim().length > 0
      )
    : [];
  const combinedAwardedFriendXpIds = Array.from(
    new Set([
      ...(fallbackProfile?.awardedFriendXpIds ?? []),
      ...metaAwardedFriends,
      ...loadAwardedFriendXpIds(supaUser.id),
    ])
  );
  const combinedLikedPostXpIds = Array.from(
    new Set([
      ...(fallbackProfile?.likedPostXpIds ?? []),
      ...metaLikedPosts,
      ...loadLikedPostXpIds(supaUser.id),
    ])
  );
  if (combinedAwardedFriendXpIds.length > 0) {
    saveAwardedFriendXpIds(supaUser.id, combinedAwardedFriendXpIds);
  }
  if (combinedLikedPostXpIds.length > 0) {
    saveLikedPostXpIds(supaUser.id, combinedLikedPostXpIds);
  }

  return normalizeUserProfile({
    ...base,
    ...fallbackProfile,
    id: supaUser.id,
    email: cleanEmail || base.email,
    authProvider,
    gamerTag: rawTag,
    codUid: resolvedUid,
    role,
    gender: resolvedGender,
    avatarUrl: resolvedAvatarUrl,
    statusText: String(
      row?.status_text || fallbackProfile?.statusText || base.statusText
    ),
    xp: rawXp,
    rankLevel: resolvedRankLevel,
    completedTaskIds,
    likedPostXpIds: combinedLikedPostXpIds,
    awardedFriendXpIds: combinedAwardedFriendXpIds,
    unlockedRankIds: combinedUnlockedRankIds,
    equippedRankId: String(
      row?.equipped_rank_id ||
        fallbackProfile?.equippedRankId ||
        RANKS_CATALOG.find((r) => r.order === resolvedRankLevel)?.id ||
        rankProgress.currentRank.id
    ),
    isFounder,
    isCreator: Boolean(
      row?.is_creator ||
        row?.is_verified_creator ||
        fallbackProfile?.isCreator ||
        fallbackProfile?.isVerifiedCreator
    ),
    isVerifiedCreator: Boolean(
      row?.is_creator ||
        row?.is_verified_creator ||
        fallbackProfile?.isCreator ||
        fallbackProfile?.isVerifiedCreator
    ),
    creatorStatus: normalizeCreatorApplicationStatus(
      row?.creator_status ?? fallbackProfile?.creatorStatus,
      Boolean(
        row?.is_creator ||
          row?.is_verified_creator ||
          fallbackProfile?.isCreator ||
          fallbackProfile?.isVerifiedCreator
      )
    ),
    creatorPlatform:
      normalizeCreatorPlatform(
        row?.creator_platform ?? fallbackProfile?.creatorPlatform
      ) ??
      (typeof row?.creator_platform === 'string' && row.creator_platform.trim()
        ? row.creator_platform.trim()
        : fallbackProfile?.creatorPlatform),
    creatorDisplayName:
      typeof row?.creator_display_name === 'string' &&
      row.creator_display_name.trim()
        ? row.creator_display_name.trim()
        : fallbackProfile?.creatorDisplayName,
    creatorChannelUrl: (() => {
      const plat = normalizeCreatorPlatform(
        row?.creator_platform ?? fallbackProfile?.creatorPlatform
      );
      if (row?.creator_channel_url && plat) {
        return (
          sanitizeCreatorPlatformUrl(plat, row.creator_channel_url) ??
          fallbackProfile?.creatorChannelUrl
        );
      }
      if (plat === 'TikTok') {
        return (
          sanitizeSocialProfileUrl('tiktok', row?.tiktok_url) ??
          fallbackProfile?.tiktokUrl ??
          fallbackProfile?.creatorChannelUrl
        );
      }
      if (plat === 'Facebook') {
        return (
          sanitizeSocialProfileUrl('facebook', row?.facebook_url) ??
          fallbackProfile?.facebookUrl ??
          fallbackProfile?.creatorChannelUrl
        );
      }
      return fallbackProfile?.creatorChannelUrl;
    })(),
    creatorBio:
      typeof row?.creator_bio === 'string' && row.creator_bio.trim()
        ? row.creator_bio.trim()
        : fallbackProfile?.creatorBio,
    creatorRequestedAt:
      row?.creator_requested_at ?? fallbackProfile?.creatorRequestedAt ?? null,
    creatorActivatedAt:
      row?.creator_activated_at ?? fallbackProfile?.creatorActivatedAt ?? null,
    creatorPaymentRef:
      typeof row?.creator_payment_ref === 'string' &&
      row.creator_payment_ref.trim()
        ? row.creator_payment_ref.trim()
        : fallbackProfile?.creatorPaymentRef,
    creatorFeePaid: Boolean(
      row?.creator_fee_paid ?? fallbackProfile?.creatorFeePaid
    ),
    creatorPayoutInfo:
      typeof row?.creator_payout_info === 'string' &&
      row.creator_payout_info.trim()
        ? row.creator_payout_info.trim()
        : fallbackProfile?.creatorPayoutInfo,
    creatorPaymentMethod:
      typeof row?.creator_payment_method === 'string' &&
      row.creator_payment_method.trim()
        ? row.creator_payment_method.trim()
        : fallbackProfile?.creatorPaymentMethod,
    whatsappUrl:
      sanitizeSocialProfileUrl('whatsapp', row?.whatsapp_url) ??
      fallbackProfile?.whatsappUrl,
    tiktokUrl:
      sanitizeSocialProfileUrl('tiktok', row?.tiktok_url) ??
      fallbackProfile?.tiktokUrl,
    facebookUrl:
      sanitizeSocialProfileUrl('facebook', row?.facebook_url) ??
      fallbackProfile?.facebookUrl,
    founderFrameStyle: resolvedFounderFrame,
    isVip: activeVip,
    vipExpiresAt,
    isBanned: isFounder ? false : Boolean(row?.is_banned ?? fallbackProfile?.isBanned),
    banReason: isFounder
      ? null
      : typeof row?.ban_reason === 'string'
      ? row.ban_reason
      : row?.ban_reason === null
      ? null
      : fallbackProfile?.banReason ?? null,
    bannedAt: isFounder
      ? null
      : row?.banned_at !== undefined
      ? row.banned_at
      : fallbackProfile?.bannedAt ?? null,
    linkCoins: isFounder
      ? Math.max(Number(row?.link_coins ?? 0), 50000)
      : Math.max(Number(row?.link_coins ?? base.linkCoins), 0),
    phone: row?.recovery_phone ?? fallbackProfile?.phone ?? undefined,
    recoveryEmail:
      row?.recovery_email ?? fallbackProfile?.recoveryEmail ?? undefined,
    privacy: (() => {
      const rowSettings = (row?.privacy_settings ?? {}) as Record<string, unknown>;
      const metaSettings = (
        meta.privacy && typeof meta.privacy === 'object' ? meta.privacy : {}
      ) as Record<string, unknown>;
      const validLevel = (
        val: unknown,
        fb: 'todos' | 'amigos' | 'solo_yo'
      ): 'todos' | 'amigos' | 'solo_yo' =>
        val === 'todos' || val === 'amigos' || val === 'solo_yo' ? val : fb;
      return {
        ...base.privacy,
        ...fallbackProfile?.privacy,
        badges: validLevel(
          rowSettings.badges ?? metaSettings.badges,
          fallbackProfile?.privacy?.badges ?? base.privacy.badges
        ),
        rank: validLevel(
          rowSettings.rank ?? metaSettings.rank,
          fallbackProfile?.privacy?.rank ?? base.privacy.rank
        ),
        friends: validLevel(
          rowSettings.friends ?? metaSettings.friends,
          fallbackProfile?.privacy?.friends ?? base.privacy.friends
        ),
        wall: validLevel(
          rowSettings.wall ?? metaSettings.wall,
          fallbackProfile?.privacy?.wall ?? base.privacy.wall
        ),
        gifts: validLevel(
          row?.privacy_gifts ?? rowSettings.gifts ?? metaSettings.gifts,
          fallbackProfile?.privacy?.gifts ?? base.privacy.gifts
        ),
        contactMode,
        showCodUidPublic:
          typeof rowSettings.showCodUidPublic === 'boolean'
            ? rowSettings.showCodUidPublic
            : typeof metaSettings.showCodUidPublic === 'boolean'
            ? metaSettings.showCodUidPublic
            : typeof fallbackProfile?.privacy?.showCodUidPublic === 'boolean'
            ? fallbackProfile.privacy.showCodUidPublic
            : false,
      };
    })(),
    onboardingCompleted: profileCompleted,
    profileCompleted,
    hasSeenOnboarding: resolvedHasSeenOnboarding,
    hasSeenCreatorOnboarding: resolvedHasSeenCreatorOnboarding,
  });
}

export async function fetchAuthProviders(): Promise<{
  googleConfigured: boolean;
  facebookConfigured: boolean;
}> {
  try {
    const cleanBase = SUPABASE_URL.replace(/\/+$/, '');
    const res = await fetch(`${cleanBase}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!res.ok) {
      return { googleConfigured: false, facebookConfigured: false };
    }
    const settings = (await res.json()) as {
      external?: { google?: boolean; facebook?: boolean };
    };
    return {
      googleConfigured: Boolean(settings?.external?.google),
      facebookConfigured: Boolean(settings?.external?.facebook),
    };
  } catch {
    return { googleConfigured: false, facebookConfigured: false };
  }
}

export async function signInWithGoogleOAuth(): Promise<void> {
  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
    },
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }
}

export async function signInWithFacebookOAuth(): Promise<void> {
  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'facebook',
    options: {
      redirectTo,
    },
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }
}

export async function restoreSupabaseSession(): Promise<UserProfile | null> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return null;

    const [{ row }, vipSub] = await Promise.all([
      fetchSupabaseProfileRowById(session.user.id),
      fetchActiveVipSubscriptionForUser(session.user.id),
    ]);
    const merged = buildUserProfileFromSupabase(session.user, row, {
      isVip: vipSub?.isVip ? true : undefined,
      vipExpiresAt: vipSub?.expiresAt ?? undefined,
    });
    if (!row) {
      await upsertProfileRowInSupabase(session.user.id, merged).catch(() => {});
    } else {
      updateOnlinePresence(session.user.id, true).catch(() => {});
    }
    return merged;
  } catch {
    return null;
  }
}

export interface RegisterAccountResult {
  profile: UserProfile | null;
  requiresEmailConfirmation: boolean;
  email: string;
}

export async function registerWithEmailPassword(input: {
  gamerTag: string;
  email: string;
  password: string;
  codUid: string;
  role: PlayerRole;
  gender: PlayerGender;
  avatarUrl: string;
}): Promise<RegisterAccountResult> {
  const cleanEmail = input.email.trim().toLowerCase();
  const isFounder = isFounderEmail(cleanEmail);
  const cleanTag = isFounder ? FOUNDER_GAMER_TAG : input.gamerTag.trim();
  const cleanUid = isFounder ? FOUNDER_COD_UID : input.codUid.trim();
  const normalizedGender = normalizePlayerGender(input.gender);

  if (cleanTag.length < 3) {
    throw new Error('Ingresa tu usuario / Gamer Tag (mínimo 3 caracteres).');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Ingresa un correo electrónico válido.');
  }
  if (cleanUid.length > 0 && cleanUid.length < 4) {
    throw new Error(
      'Si ingresas tu ID de Call of Duty: Mobile, debe tener al menos 4 dígitos (o déjalo vacío).'
    );
  }
  if (!normalizedGender) {
    throw new Error('Selecciona tu género (Hombre o Mujer) para tu perfil.');
  }
  if (input.password.length < 6 || !input.password.trim()) {
    throw new Error('Crea una contraseña segura de al menos 6 caracteres.');
  }

  const reservationError = validateFounderReservation({
    email: cleanEmail,
    gamerTag: input.gamerTag.trim(),
    codUid: input.codUid.trim(),
  });
  if (reservationError) {
    throw new Error(reservationError);
  }

  const { row: existingUsername } = await lookupSupabaseProfileByUsername(
    cleanTag
  );
  if (existingUsername) {
    throw new Error(
      'Ese nombre de jugador ya está en uso. Elige otro o entra con tu cuenta.'
    );
  }

  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: input.password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        username: cleanTag,
        gamer_tag: cleanTag,
        cod_uid: cleanUid,
        role: input.role,
        gender: normalizedGender,
        avatar_url: input.avatarUrl,
        contact_visibility: 'public',
        profile_completed: true,
        has_seen_onboarding: false,
      },
    },
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }

  if (!data.user) {
    throw new Error('No se pudo completar el registro en Supabase.');
  }

  saveHasSeenOnboardingFlag(data.user.id, false);

  const builtProfile = buildUserProfileFromSupabase(data.user, null, {
    gamerTag: cleanTag,
    email: cleanEmail,
    codUid: cleanUid,
    role: input.role,
    gender: normalizedGender,
    avatarUrl: input.avatarUrl,
    isFounder,
    profileCompleted: true,
    onboardingCompleted: true,
    hasSeenOnboarding: false,
    privacy: {
      badges: 'todos',
      rank: 'todos',
      friends: 'todos',
      wall: 'todos',
      gifts: 'todos',
      contactMode: 'publico',
      showCodUidPublic: false,
    },
  });

  if (data.session) {
    await upsertProfileRowInSupabase(data.user.id, builtProfile).catch(() => false);
    return {
      profile: builtProfile,
      requiresEmailConfirmation: false,
      email: cleanEmail,
    };
  }

  await upsertProfileRowInSupabase(data.user.id, builtProfile).catch(() => false);

  return {
    profile: null,
    requiresEmailConfirmation: true,
    email: cleanEmail,
  };
}

export async function loginWithIdentifierPassword(input: {
  identifier: string;
  password: string;
}): Promise<UserProfile> {
  const cleanId = input.identifier.trim();
  if (!cleanId) {
    throw new Error('Ingresa tu correo electrónico o tu nombre de usuario.');
  }
  if (!input.password) {
    throw new Error('Ingresa tu contraseña para entrar.');
  }

  let resolvedEmail = cleanId.includes('@') ? cleanId.toLowerCase() : '';

  if (!resolvedEmail) {
    const { row } = await lookupSupabaseProfileByUsername(cleanId);
    if (row?.email) {
      resolvedEmail = row.email.trim().toLowerCase();
    } else if (cleanId.toLowerCase() === FOUNDER_GAMER_TAG.toLowerCase()) {
      resolvedEmail = FOUNDER_EMAIL;
    }
  }

  if (!resolvedEmail) {
    throw new Error(
      'No encontramos un correo asociado a ese nombre de usuario. Entra con tu correo o crea una cuenta.'
    );
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: resolvedEmail,
    password: input.password,
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }

  if (!data.user) {
    throw new Error('No se pudo iniciar sesión en Supabase.');
  }

  const [{ row }, vipSub] = await Promise.all([
    fetchSupabaseProfileRowById(data.user.id),
    fetchActiveVipSubscriptionForUser(data.user.id),
  ]);
  const merged = buildUserProfileFromSupabase(data.user, row, {
    isVip: vipSub?.isVip ? true : undefined,
    vipExpiresAt: vipSub?.expiresAt ?? undefined,
  });
  if (!row) {
    await upsertProfileRowInSupabase(data.user.id, merged).catch(() => {});
  } else {
    await updateOnlinePresence(data.user.id, true).catch(() => {});
  }

  return merged;
}

export interface RecoveryRequestResult {
  challengeId: string;
  channel: RecoveryChannel;
  maskedDestination: string;
  expiresInSeconds: number;
  deliveryMode: 'supabase_edge_otp';
  targetEmail: string;
  source: 'supabase';
}

interface SendResetCodeResponse {
  ok?: boolean;
  email?: string;
  maskedEmail?: string;
  masked_email?: string;
  error?: string;
  message?: string;
}

interface ConfirmPasswordCodeResponse {
  ok?: boolean;
  error?: string;
  message?: string;
}

async function extractEdgeFunctionErrorMessage(
  err: unknown,
  fallback: string
): Promise<{ message: string; isNotFound: boolean }> {
  const errObj = err as {
    message?: string;
    context?: Response;
  } | null;

  const ctx = errObj?.context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const cloned = typeof ctx.clone === 'function' ? ctx.clone() : ctx;
      const body = (await cloned.json()) as {
        error?: string;
        message?: string;
        code?: string;
      };
      if (body?.code === 'NOT_FOUND') {
        return {
          message:
            'La función de recuperación (send-reset-code) aún no está desplegada en Supabase.',
          isNotFound: true,
        };
      }
      if (body?.error || body?.message) {
        return {
          message: String(body.error || body.message),
          isNotFound: ctx.status === 404,
        };
      }
    } catch {
      // ignore non-JSON body
    }
  }

  const msg = String(errObj?.message ?? '').trim();
  if (msg.toLowerCase().includes('requested function was not found')) {
    return {
      message:
        'La función de recuperación (send-reset-code) aún no está desplegada en Supabase.',
      isNotFound: true,
    };
  }
  return {
    message: msg || fallback,
    isNotFound: false,
  };
}

export async function requestPasswordRecovery(input: {
  channel: RecoveryChannel;
  contact: string;
}): Promise<RecoveryRequestResult> {
  const rawContact = input.contact.trim();

  if (input.channel === 'email') {
    const cleanEmail = rawContact.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Ingresa un correo electrónico válido.');
    }
  } else {
    const displayPhone = sanitizePhoneDisplay(rawContact);
    const digits = normalizePhoneDigits(rawContact);
    if (!displayPhone || digits.length < 7 || digits.length > 15) {
      throw new Error(
        'Ingresa un número de teléfono válido (7 a 15 dígitos).'
      );
    }
  }

  const identifier =
    input.channel === 'email' ? rawContact.toLowerCase() : rawContact;

  const { data, error } =
    await supabase.functions.invoke<SendResetCodeResponse>('send-reset-code', {
      body: { identifier },
    });

  if (error) {
    const parsed = await extractEdgeFunctionErrorMessage(
      error,
      'No pudimos enviar el código de verificación a tu correo.'
    );
    const wrapped = new Error(parsed.message) as Error & { code?: string };
    if (
      parsed.isNotFound ||
      parsed.message.toLowerCase().includes('no encontramos') ||
      parsed.message.toLowerCase().includes('not found')
    ) {
      wrapped.code = 'ACCOUNT_NOT_FOUND';
    }
    throw wrapped;
  }

  if (!data || data.ok !== true) {
    const errMsg =
      data?.error ||
      data?.message ||
      'No encontramos una cuenta asociada a ese correo o teléfono de recuperación.';
    const wrapped = new Error(errMsg) as Error & { code?: string };
    wrapped.code = 'ACCOUNT_NOT_FOUND';
    throw wrapped;
  }

  const targetEmail = (
    data.email ||
    (input.channel === 'email' ? rawContact.toLowerCase() : '')
  )
    .trim()
    .toLowerCase();

  if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
    throw new Error(
      'No pudimos identificar el correo vinculado a tu cuenta.'
    );
  }

  const maskedDestination = (
    data.maskedEmail ||
    data.masked_email ||
    maskEmail(targetEmail)
  ).trim();

  return {
    challengeId: `edge-otp-${Date.now()}`,
    channel: input.channel,
    maskedDestination,
    expiresInSeconds: 15 * 60,
    deliveryMode: 'supabase_edge_otp',
    targetEmail,
    source: 'supabase',
  };
}

export async function verifyRecoveryOtpAndResetPassword(input: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<UserProfile> {
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanCode = input.code.replace(/\D/g, '').trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Correo electrónico de recuperación inválido.');
  }
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new Error('Ingresa el código numérico de 6 dígitos.');
  }
  if (
    input.newPassword.length < 6 ||
    input.newPassword.length > 128 ||
    !input.newPassword.trim()
  ) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    'confirm_password_code',
    {
      p_email: cleanEmail,
      p_code: cleanCode,
      p_new_password: input.newPassword,
    }
  );

  if (rpcError) {
    throw new Error(
      rpcError.message ||
        'No pudimos validar el código de 6 dígitos ni restablecer la contraseña.'
    );
  }

  const result = rpcData as ConfirmPasswordCodeResponse | null;
  if (!result || result.ok !== true) {
    throw new Error(
      result?.error ||
        result?.message ||
        'El código de 6 dígitos es incorrecto o ya expiró.'
    );
  }

  const { data: signInData, error: signInError } =
    await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: input.newPassword,
    });

  if (signInError || !signInData.user) {
    throw new Error(
      signInError
        ? mapSupabaseAuthError(signInError)
        : 'Tu contraseña se restableció, pero no pudimos iniciar sesión automáticamente. Entra con tu nueva clave.'
    );
  }

  const { row } = await fetchSupabaseProfileRowById(signInData.user.id);
  const merged = buildUserProfileFromSupabase(signInData.user, row);
  if (!row) {
    await upsertProfileRowInSupabase(signInData.user.id, merged).catch(
      () => {}
    );
  } else {
    await updateOnlinePresence(signInData.user.id, true).catch(() => {});
  }
  return merged;
}

export async function completeSupabasePasswordRecovery(
  newPassword: string
): Promise<UserProfile | null> {
  if (
    newPassword.length < 6 ||
    newPassword.length > 128 ||
    !newPassword.trim()
  ) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }

  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }

  const supaUser = data.user;
  if (!supaUser) return null;

  const { row } = await fetchSupabaseProfileRowById(supaUser.id);
  return buildUserProfileFromSupabase(supaUser, row);
}

export async function completeOneTimeProfileSetup(input: {
  profile: UserProfile;
  gamerTag: string;
  codUid: string;
  role: PlayerRole;
  gender: PlayerGender;
  avatarUrl: string;
}): Promise<UserProfile> {
  const isFounder =
    isFounderEmail(input.profile.email) &&
    input.gamerTag.trim() === FOUNDER_GAMER_TAG;
  const cleanTag = isFounder ? FOUNDER_GAMER_TAG : input.gamerTag.trim();
  const cleanUid = isFounder ? FOUNDER_COD_UID : input.codUid.trim();
  const normalizedGender = normalizePlayerGender(input.gender);

  if (cleanTag.length < 3) {
    throw new Error('Ingresa tu usuario / Gamer Tag (mínimo 3 caracteres).');
  }
  if (cleanUid.length > 0 && cleanUid.length < 4) {
    throw new Error(
      'Si ingresas tu ID de Call of Duty: Mobile, debe tener al menos 4 dígitos (o déjalo vacío).'
    );
  }
  if (!normalizedGender) {
    throw new Error('Selecciona tu género (Hombre o Mujer) para continuar.');
  }

  const reservationError = validateFounderReservation({
    email: input.profile.email,
    gamerTag: input.gamerTag.trim(),
    codUid: input.codUid.trim(),
  });
  if (reservationError) {
    throw new Error(reservationError);
  }

  const { row: existingUsername } = await lookupSupabaseProfileByUsername(
    cleanTag
  );
  if (existingUsername && existingUsername.id !== input.profile.id) {
    throw new Error(
      'Ese nombre de jugador ya está en uso. Elige otro Gamer Tag.'
    );
  }

  const alreadySeen = loadHasSeenOnboardingFlag(input.profile.id) === true;
  if (!alreadySeen) {
    saveHasSeenOnboardingFlag(input.profile.id, false);
  }

  const updated = normalizeUserProfile({
    ...input.profile,
    gamerTag: cleanTag,
    codUid: cleanUid,
    role: input.role,
    gender: normalizedGender,
    avatarUrl: input.avatarUrl,
    onboardingCompleted: true,
    profileCompleted: true,
    hasSeenOnboarding: alreadySeen,
  });

  saveCachedProfileSetupState(updated.id, {
    gender: updated.gender ?? null,
    role: updated.role,
    codUid: updated.codUid,
    profileCompleted: true,
  });

  await supabase.auth
    .updateUser({
      data: {
        username: updated.gamerTag,
        gamer_tag: updated.gamerTag,
        cod_uid: updated.codUid,
        role: updated.role,
        gender: updated.gender,
        avatar_url: updated.avatarUrl,
        profile_completed: true,
        has_seen_onboarding: alreadySeen,
      },
    })
    .catch(() => {});

  await upsertProfileRowInSupabase(updated.id, updated).catch(() => false);
  return updated;
}

export async function markOnboardingTutorialSeenInSupabase(
  userId: string
): Promise<void> {
  if (!userId) return;
  saveHasSeenOnboardingFlag(userId, true);
  try {
    await supabase.auth
      .updateUser({
        data: { has_seen_onboarding: true },
      })
      .catch(() => {});
    await supabase
      .from('profiles')
      .update({
        has_seen_onboarding: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);
  } catch {
    // ignore if column has_seen_onboarding is not present in profiles
  }
}

export async function markCreatorTutorialSeenInSupabase(
  userId: string
): Promise<void> {
  if (!userId) return;
  saveHasSeenCreatorOnboardingFlag(userId, true);
  try {
    await supabase.auth
      .updateUser({
        data: { has_seen_creator_onboarding: true },
      })
      .catch(() => {});
    await supabase
      .from('profiles')
      .update({
        has_seen_creator_onboarding: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);
  } catch {
    // ignore if column has_seen_creator_onboarding is not present in profiles
  }
}

export async function syncProfileToServer(
  profile: UserProfile
): Promise<UserProfile> {
  const normalized = normalizeUserProfile(profile);
  if (normalized.isFounder && normalized.founderFrameStyle) {
    saveCachedFounderFrameStyle(normalized.id, normalized.founderFrameStyle);
  }
  saveAwardedFriendXpIds(normalized.id, normalized.awardedFriendXpIds ?? []);
  saveLikedPostXpIds(normalized.id, normalized.likedPostXpIds ?? []);
  if (normalized.profileCompleted === true || normalized.gender) {
    saveCachedProfileSetupState(normalized.id, {
      gender: normalized.gender ?? null,
      role: normalized.role,
      codUid: normalized.codUid,
      profileCompleted: true,
    });
  }

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const meta = (session?.user?.user_metadata ?? {}) as Record<string, unknown>;
    const metaUpdate: Record<string, unknown> = {};
    if (normalized.gender && meta.gender !== normalized.gender) {
      metaUpdate.gender = normalized.gender;
    }
    if (normalized.role && meta.role !== normalized.role) {
      metaUpdate.role = normalized.role;
    }
    if (String(meta.cod_uid ?? '') !== normalized.codUid) {
      metaUpdate.cod_uid = normalized.codUid;
    }
    if (normalized.gamerTag && meta.username !== normalized.gamerTag) {
      metaUpdate.username = normalized.gamerTag;
      metaUpdate.gamer_tag = normalized.gamerTag;
    }
    if (normalized.profileCompleted === true && meta.profile_completed !== true) {
      metaUpdate.profile_completed = true;
    }
    if (
      normalized.avatarUrl &&
      !normalized.avatarUrl.startsWith('data:') &&
      !isGoogleAuthAvatarUrl(normalized.avatarUrl) &&
      meta.avatar_url !== normalized.avatarUrl
    ) {
      metaUpdate.avatar_url = normalized.avatarUrl;
    }
    if (
      normalized.isFounder &&
      normalized.founderFrameStyle &&
      meta.founder_frame_style !== normalized.founderFrameStyle
    ) {
      metaUpdate.founder_frame_style = normalized.founderFrameStyle;
    }
    const nextAwardedFriends = (normalized.awardedFriendXpIds ?? []).slice(-200);
    const prevMetaFriends = Array.isArray(meta.awarded_friend_xp_ids)
      ? meta.awarded_friend_xp_ids
      : [];
    if (
      nextAwardedFriends.length > 0 &&
      JSON.stringify(prevMetaFriends) !== JSON.stringify(nextAwardedFriends)
    ) {
      metaUpdate.awarded_friend_xp_ids = nextAwardedFriends;
    }
    const nextLikedPosts = (normalized.likedPostXpIds ?? []).slice(-200);
    const prevMetaLikes = Array.isArray(meta.liked_post_xp_ids)
      ? meta.liked_post_xp_ids
      : [];
    if (
      nextLikedPosts.length > 0 &&
      JSON.stringify(prevMetaLikes) !== JSON.stringify(nextLikedPosts)
    ) {
      metaUpdate.liked_post_xp_ids = nextLikedPosts;
    }
    if (
      normalized.privacy &&
      JSON.stringify(meta.privacy ?? null) !== JSON.stringify(normalized.privacy)
    ) {
      metaUpdate.privacy = normalized.privacy;
    }
    if (Object.keys(metaUpdate).length > 0) {
      await supabase.auth.updateUser({ data: metaUpdate }).catch(() => {});
    }
  } catch {
    // non-blocking metadata sync
  }

  await syncProfileToSupabaseIfConfigured(normalized);
  return normalized;
}

export async function changeAccountPassword(input: {
  profile: UserProfile;
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  if (
    input.newPassword.length < 6 ||
    input.newPassword.length > 128 ||
    !input.newPassword.trim()
  ) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    throw new Error('Inicia sesión para actualizar tu contraseña.');
  }

  if (
    input.profile.authProvider !== 'google' &&
    input.profile.authProvider !== 'facebook' &&
    input.profile.email &&
    input.currentPassword
  ) {
    const verify = await supabase.auth.signInWithPassword({
      email: input.profile.email.trim().toLowerCase(),
      password: input.currentPassword,
    });
    if (verify.error) {
      throw new Error('La contraseña actual no es correcta.');
    }
  }

  const { error } = await supabase.auth.updateUser({
    password: input.newPassword,
  });
  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }
}

export async function logoutSession(): Promise<void> {
  try {
    await Promise.allSettled([
      untrackOnlineUsersPresence(),
      setCurrentSessionOffline(),
    ]);
    await supabase.auth.signOut();
  } catch {
    // ignore signOut failure
  }
}

export async function deleteOwnAccountRpc(): Promise<void> {
  const { error } = await supabase.rpc('delete_own_account');
  if (error) {
    throw new Error(
      error.message ||
        'No se pudo eliminar la cuenta en Supabase. Inténtalo de nuevo.'
    );
  }
}

