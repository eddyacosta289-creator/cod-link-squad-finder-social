import { MEDIA_ASSETS } from '../data/assetRegistry';
import {
  ARMERIA_META_LOADOUTS,
  SEED_PRIVATE_CHATS,
  SEED_SQUAD_MESSAGES,
} from '../data/players';
import {
  RANKS_CATALOG,
  XP_REWARDS,
  calculateRankProgress,
} from '../data/ranks';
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
  contactMode: 'publico',
};

export interface LocalAccountRecord {
  id: string;
  email: string;
  recoveryEmailLower?: string;
  phoneNormalized?: string;
  gamerTagLower: string;
  authProvider: 'password' | 'google';
  passwordSalt?: string;
  passwordDigest?: string;
  profile: UserProfile;
}

export function normalizeUserProfile(raw: UserProfile): UserProfile {
  const isFounder = isFounderGamerTag(raw.gamerTag);
  const rawPrivacy = raw.privacy ?? DEFAULT_PRIVACY;
  const completedTaskIds = Array.isArray(raw.completedTaskIds)
    ? [...raw.completedTaskIds]
    : [];

  let xp = isFounder
    ? Math.max(Number(raw.xp ?? 5000), 5000)
    : Math.max(0, Math.floor(Number(raw.xp ?? 0)));

  const hasProfileData =
    Boolean(raw.gamerTag?.trim()) && (raw.codUid ?? '').trim().length >= 4;
  if (!completedTaskIds.includes('profile_complete') && hasProfileData) {
    completedTaskIds.push('profile_complete');
    if (!isFounder && xp < XP_REWARDS.PROFILE_COMPLETE) {
      xp += XP_REWARDS.PROFILE_COMPLETE;
    }
  }

  const progress = calculateRankProgress(xp);
  const unlockedRankIds = isFounder
    ? [...ALL_RANK_IDS]
    : progress.unlockedRankIds;

  const equippedRankId = isFounder
    ? raw.equippedRankId && ALL_RANK_IDS.includes(raw.equippedRankId)
      ? raw.equippedRankId
      : 'rank-12'
    : raw.equippedRankId && unlockedRankIds.includes(raw.equippedRankId)
    ? raw.equippedRankId
    : progress.currentRank.id;

  return {
    ...raw,
    gamerTag: isFounder ? FOUNDER_GAMER_TAG : raw.gamerTag,
    isFounder,
    isVip: isFounder ? true : Boolean(raw.isVip),
    linkCoins: isFounder
      ? Math.max(Number(raw.linkCoins ?? 0), 50000)
      : Number(raw.linkCoins ?? 120),
    xp,
    rankLevel: isFounder ? 12 : progress.rankLevel,
    completedTaskIds,
    likedPostXpIds: Array.isArray(raw.likedPostXpIds) ? raw.likedPostXpIds : [],
    awardedFriendXpIds: Array.isArray(raw.awardedFriendXpIds)
      ? raw.awardedFriendXpIds
      : [],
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
    },
    friendIds: Array.isArray(raw.friendIds) ? raw.friendIds : ['op-reyes'],
    pendingFriendIds: Array.isArray(raw.pendingFriendIds)
      ? raw.pendingFriendIds
      : [],
    blockedIds: Array.isArray(raw.blockedIds) ? raw.blockedIds : [],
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

export function readAccountsRegistry(): LocalAccountRecord[] {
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

export function findLocalAccountByIdentifier(
  identifier: string
): LocalAccountRecord | undefined {
  const cleanId = identifier.trim().toLowerCase();
  if (!cleanId) return undefined;
  return readAccountsRegistry().find(
    (a) =>
      a.email === cleanId ||
      a.recoveryEmailLower === cleanId ||
      a.gamerTagLower === cleanId
  );
}

export function findLocalRecoveryEmailByPhone(
  phoneDigits: string,
  accountHint?: string
): string | undefined {
  const registry = readAccountsRegistry();
  const matched = findLocalAccountByPhone(registry, phoneDigits);
  if (matched) {
    return matched.recoveryEmailLower || matched.email;
  }
  const cleanHint = (accountHint ?? '').trim().toLowerCase();
  if (cleanHint) {
    const byHint = registry.find(
      (a) =>
        a.email === cleanHint ||
        a.recoveryEmailLower === cleanHint ||
        a.gamerTagLower === cleanHint
    );
    if (byHint) {
      return byHint.recoveryEmailLower || byHint.email;
    }
  }
  return undefined;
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

function maskPhone(phone: string): string {
  const digits = normalizePhoneDigits(phone);
  if (digits.length <= 4) return '****';
  return `***-***-${digits.slice(-4)}`;
}

export function upsertRegisteredProfile(
  profile: UserProfile,
  authMeta?: { passwordSalt?: string; passwordDigest?: string }
): UserProfile {
  const normalized = normalizeUserProfile(profile);
  const registry = readAccountsRegistry();
  const cleanEmail = (normalized.email ?? '').trim().toLowerCase();
  const cleanRecoveryEmail = (normalized.recoveryEmail ?? '').trim().toLowerCase();
  const cleanPhoneDisplay = sanitizePhoneDisplay(normalized.phone);
  const phoneDigits = cleanPhoneDisplay
    ? normalizePhoneDigits(cleanPhoneDisplay)
    : undefined;
  const tagLower = normalized.gamerTag.trim().toLowerCase();

  const existingIdx = registry.findIndex(
    (acc) =>
      acc.id === normalized.id ||
      (cleanEmail && acc.email === cleanEmail) ||
      acc.gamerTagLower === tagLower
  );

  const profileWithContacts: UserProfile = {
    ...normalized,
    recoveryEmail: cleanRecoveryEmail || undefined,
    phone: cleanPhoneDisplay || undefined,
  };

  if (existingIdx >= 0) {
    const current = registry[existingIdx];
    registry[existingIdx] = {
      ...current,
      id: profileWithContacts.id,
      email: cleanEmail || current.email,
      recoveryEmailLower:
        normalized.recoveryEmail !== undefined
          ? cleanRecoveryEmail || undefined
          : current.recoveryEmailLower,
      phoneNormalized:
        normalized.phone !== undefined ? phoneDigits : current.phoneNormalized,
      gamerTagLower: tagLower,
      authProvider: profileWithContacts.authProvider ?? current.authProvider,
      passwordSalt: authMeta?.passwordSalt ?? current.passwordSalt,
      passwordDigest: authMeta?.passwordDigest ?? current.passwordDigest,
      profile: {
        ...profileWithContacts,
        recoveryEmail:
          normalized.recoveryEmail !== undefined
            ? cleanRecoveryEmail || undefined
            : current.profile.recoveryEmail,
        phone:
          normalized.phone !== undefined
            ? cleanPhoneDisplay || undefined
            : current.profile.phone,
      },
    };
  } else {
    registry.push({
      id: profileWithContacts.id,
      email: cleanEmail || `${tagLower}@codlink.local`,
      recoveryEmailLower: cleanRecoveryEmail || undefined,
      phoneNormalized: phoneDigits,
      gamerTagLower: tagLower,
      authProvider: profileWithContacts.authProvider ?? 'password',
      passwordSalt: authMeta?.passwordSalt,
      passwordDigest: authMeta?.passwordDigest,
      profile: profileWithContacts,
    });
  }

  writeAccountsRegistry(registry);
  return profileWithContacts;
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
  const cleanUid = input.codUid.trim();
  const isFounder = isFounderGamerTag(cleanTag);
  const registry = readAccountsRegistry();

  if (cleanUid.length < 4) {
    throw new Error('Ingresa tu ID de jugador de Call of Duty: Mobile.');
  }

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

export async function syncLocalAccountPassword(input: {
  identifier: string;
  password: string;
  serverProfile?: UserProfile;
  linkedPhone?: string;
}): Promise<void> {
  const cleanId = input.identifier.trim().toLowerCase();
  const registry = readAccountsRegistry();
  const salt = generateSaltHex();
  const digest = await digestPassword(input.password, salt);

  const matchIdx = registry.findIndex(
    (a) => a.email === cleanId || a.gamerTagLower === cleanId
  );

  if (matchIdx >= 0) {
    const current = registry[matchIdx];
    const nextPhoneDisplay = sanitizePhoneDisplay(
      input.linkedPhone ?? input.serverProfile?.phone ?? current.profile.phone
    );
    const updatedProfile = normalizeUserProfile({
      ...(input.serverProfile ?? current.profile),
      phone: nextPhoneDisplay || undefined,
      authProvider: 'password',
    });
    registry[matchIdx] = {
      ...current,
      authProvider: 'password',
      phoneNormalized: nextPhoneDisplay
        ? normalizePhoneDigits(nextPhoneDisplay)
        : current.phoneNormalized,
      passwordSalt: salt,
      passwordDigest: digest,
      profile: updatedProfile,
    };
    writeAccountsRegistry(registry);
    return;
  }

  if (input.serverProfile) {
    upsertRegisteredProfile(
      {
        ...input.serverProfile,
        authProvider: 'password',
        phone: input.linkedPhone || input.serverProfile.phone,
      },
      { passwordSalt: salt, passwordDigest: digest }
    );
  }
}

interface LocalRecoveryChallenge {
  challengeId: string;
  accountIndexId: string;
  isFounderBootstrap: boolean;
  pendingPhoneDisplay?: string;
  pendingPhoneDigits?: string;
  otpSalt: string;
  otpDigest: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: number;
  resetTokenDigest?: string;
  verifiedExpiresAt?: number;
}

const LOCAL_RECOVERY_CHALLENGES = new Map<string, LocalRecoveryChallenge>();

function generateSixDigitOtp(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function findLocalAccountByPhone(
  registry: LocalAccountRecord[],
  digits: string
): LocalAccountRecord | undefined {
  if (!digits) return undefined;
  const exact = registry.find(
    (a) =>
      a.phoneNormalized === digits ||
      normalizePhoneDigits(a.profile.phone) === digits
  );
  if (exact) return exact;
  if (digits.length >= 10) {
    const tail = digits.slice(-10);
    const matches = registry.filter((a) => {
      const stored =
        a.phoneNormalized || normalizePhoneDigits(a.profile.phone);
      return stored.length >= 10 && stored.slice(-10) === tail;
    });
    if (matches.length === 1) return matches[0];
  }
  return undefined;
}

export async function requestLocalRecoveryChallenge(input: {
  channel: 'email' | 'phone';
  contact: string;
  accountHint?: string;
}): Promise<{
  challengeId: string;
  channel: 'email' | 'phone';
  maskedDestination: string;
  expiresInSeconds: number;
  deliveryMode: 'preview';
  previewOtp: string;
}> {
  const registry = readAccountsRegistry();
  const rawContact = input.contact.trim();
  const hint = (input.accountHint ?? '').trim().toLowerCase();

  let matched: LocalAccountRecord | undefined;
  let isFounderBootstrap = false;
  let maskedDestination = '';
  let pendingPhoneDisplay: string | undefined;
  let pendingPhoneDigits: string | undefined;

  if (input.channel === 'email') {
    const cleanEmail = rawContact.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Ingresa un correo electrónico válido.');
    }
    matched = registry.find(
      (a) =>
        a.email === cleanEmail ||
        a.recoveryEmailLower === cleanEmail ||
        a.profile.recoveryEmail?.toLowerCase() === cleanEmail
    );
    if (!matched && cleanEmail === 'contacto.codlink.83@gmail.com') {
      isFounderBootstrap = true;
    }
    if (!matched && !isFounderBootstrap) {
      const err = new Error(
        'No encontramos ese correo en los registros guardados. Verifica si te registraste con otro correo, usuario o mediante Continuar con Google.'
      ) as Error & { code?: string };
      err.code = 'ACCOUNT_NOT_FOUND';
      throw err;
    }
    maskedDestination = maskEmail(cleanEmail);
  } else {
    const displayPhone = sanitizePhoneDisplay(rawContact);
    const digits = normalizePhoneDigits(rawContact);
    if (!displayPhone || digits.length < 7 || digits.length > 15) {
      throw new Error(
        'Ingresa un número de teléfono válido (7 a 15 dígitos).'
      );
    }
    matched = findLocalAccountByPhone(registry, digits);
    if (!matched && hint) {
      matched = registry.find(
        (a) =>
          a.email === hint ||
          a.recoveryEmailLower === hint ||
          a.gamerTagLower === hint
      );
      if (matched) {
        pendingPhoneDisplay = displayPhone;
        pendingPhoneDigits = digits;
      } else if (isFounderGamerTag(hint) || hint === 'contacto.codlink.83@gmail.com') {
        isFounderBootstrap = true;
        pendingPhoneDisplay = displayPhone;
        pendingPhoneDigits = digits;
      }
    }
    if (!matched && !isFounderBootstrap) {
      const err = new Error(
        'No encontramos ese número en los registros guardados. Verifica si te registraste con otro correo, usuario o Google, o indica tu correo/usuario abajo para vincularlo.'
      ) as Error & { code?: string; needsAccountHint?: boolean };
      err.code = 'ACCOUNT_NOT_FOUND';
      err.needsAccountHint = true;
      throw err;
    }
    maskedDestination = maskPhone(displayPhone);
  }

  const otp = generateSixDigitOtp();
  const otpSalt = generateSaltHex();
  const otpDigest = await digestPassword(otp, otpSalt);
  const challengeId = `local-chg-${generateSaltHex().slice(0, 16)}`;
  const expiresInSeconds = 600;

  LOCAL_RECOVERY_CHALLENGES.set(challengeId, {
    challengeId,
    accountIndexId: matched ? matched.id : 'op-admin',
    isFounderBootstrap,
    pendingPhoneDisplay,
    pendingPhoneDigits,
    otpSalt,
    otpDigest,
    attempts: 0,
    maxAttempts: 5,
    expiresAt: Date.now() + expiresInSeconds * 1000,
  });

  return {
    challengeId,
    channel: input.channel,
    maskedDestination,
    expiresInSeconds,
    deliveryMode: 'preview',
    previewOtp: otp,
  };
}

export async function verifyLocalRecoveryOtp(input: {
  challengeId: string;
  otp: string;
}): Promise<{ verified: boolean; resetToken: string }> {
  const cleanOtp = input.otp.replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw new Error('Ingresa el código de verificación de 6 dígitos.');
  }
  const challenge = LOCAL_RECOVERY_CHALLENGES.get(input.challengeId);
  if (!challenge || challenge.expiresAt < Date.now()) {
    if (challenge) LOCAL_RECOVERY_CHALLENGES.delete(input.challengeId);
    throw new Error('El código expiró o no es válido. Solicita uno nuevo.');
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    LOCAL_RECOVERY_CHALLENGES.delete(input.challengeId);
    throw new Error(
      'Se agotaron los intentos de verificación. Solicita un nuevo código.'
    );
  }

  const attemptDigest = await digestPassword(cleanOtp, challenge.otpSalt);
  if (attemptDigest !== challenge.otpDigest) {
    challenge.attempts += 1;
    const remaining = challenge.maxAttempts - challenge.attempts;
    if (remaining <= 0) {
      LOCAL_RECOVERY_CHALLENGES.delete(input.challengeId);
      throw new Error(
        'Código incorrecto. Se agotaron los intentos; solicita un nuevo código.'
      );
    }
    throw new Error(
      `Código incorrecto. Te quedan ${remaining} ${
        remaining === 1 ? 'intento' : 'intentos'
      }.`
    );
  }

  const resetToken = generateSaltHex() + generateSaltHex();
  challenge.resetTokenDigest = await digestPassword(resetToken, challenge.otpSalt);
  challenge.verifiedExpiresAt = Date.now() + 10 * 60 * 1000;
  challenge.otpDigest = '';
  return { verified: true, resetToken };
}

export async function completeLocalPasswordReset(input: {
  challengeId: string;
  resetToken: string;
  newPassword: string;
}): Promise<{ ok: boolean; loginIdentifier: string; linkedPhone?: string }> {
  if (
    input.newPassword.length < 8 ||
    input.newPassword.length > 128 ||
    !input.newPassword.trim()
  ) {
    throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
  }

  const challenge = LOCAL_RECOVERY_CHALLENGES.get(input.challengeId);
  if (
    !challenge ||
    !challenge.resetTokenDigest ||
    (challenge.verifiedExpiresAt ?? 0) < Date.now()
  ) {
    if (challenge) LOCAL_RECOVERY_CHALLENGES.delete(input.challengeId);
    throw new Error(
      'Tu sesión de recuperación expiró. Solicita un nuevo código.'
    );
  }

  const tokenDigest = await digestPassword(input.resetToken, challenge.otpSalt);
  if (tokenDigest !== challenge.resetTokenDigest) {
    throw new Error('Token de recuperación inválido.');
  }

  const salt = generateSaltHex();
  const digest = await digestPassword(input.newPassword, salt);
  const registry = readAccountsRegistry();

  if (challenge.isFounderBootstrap) {
    const founderProfile = createOneTimeProfile({
      gamerTag: FOUNDER_GAMER_TAG,
      email: 'contacto.codlink.83@gmail.com',
      authProvider: 'password',
      codUid: '7001-0028-2026',
      role: 'IGL',
      avatarUrl: MEDIA_ASSETS.avatarValkyrie,
    });
    if (challenge.pendingPhoneDisplay) {
      founderProfile.phone = challenge.pendingPhoneDisplay;
    }
    upsertRegisteredProfile(founderProfile, {
      passwordSalt: salt,
      passwordDigest: digest,
    });
    clearSessionForSwitch();
    LOCAL_RECOVERY_CHALLENGES.delete(input.challengeId);
    return {
      ok: true,
      loginIdentifier: founderProfile.email || founderProfile.gamerTag,
      linkedPhone: founderProfile.phone,
    };
  }

  const idx = registry.findIndex((a) => a.id === challenge.accountIndexId);
  if (idx < 0) {
    LOCAL_RECOVERY_CHALLENGES.delete(input.challengeId);
    throw new Error('No se encontró la cuenta para actualizar la contraseña.');
  }

  const target = registry[idx];
  const nextPhone =
    challenge.pendingPhoneDisplay ?? target.profile.phone ?? undefined;
  const nextPhoneDigits =
    challenge.pendingPhoneDigits ?? target.phoneNormalized;

  registry[idx] = {
    ...target,
    authProvider: 'password',
    phoneNormalized: nextPhoneDigits,
    passwordSalt: salt,
    passwordDigest: digest,
    profile: normalizeUserProfile({
      ...target.profile,
      authProvider: 'password',
      phone: nextPhone,
    }),
  };
  writeAccountsRegistry(registry);
  LOCAL_RECOVERY_CHALLENGES.delete(input.challengeId);

  return {
    ok: true,
    loginIdentifier: registry[idx].email || registry[idx].profile.gamerTag,
    linkedPhone: nextPhone,
  };
}

export async function changeLocalAccountPassword(input: {
  profile: UserProfile;
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  if (
    input.newPassword.length < 8 ||
    input.newPassword.length > 128 ||
    !input.newPassword.trim()
  ) {
    throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
  }

  const registry = readAccountsRegistry();
  const cleanEmail = (input.profile.email ?? '').trim().toLowerCase();
  const tagLower = input.profile.gamerTag.trim().toLowerCase();
  const idx = registry.findIndex(
    (a) =>
      a.id === input.profile.id ||
      (cleanEmail && a.email === cleanEmail) ||
      a.gamerTagLower === tagLower
  );

  if (idx >= 0) {
    const target = registry[idx];
    if (target.passwordSalt && target.passwordDigest) {
      if (!input.currentPassword) {
        throw new Error('Ingresa tu contraseña actual.');
      }
      const attempt = await digestPassword(
        input.currentPassword,
        target.passwordSalt
      );
      if (attempt !== target.passwordDigest) {
        throw new Error('La contraseña actual no es correcta.');
      }
    }
    const salt = generateSaltHex();
    const digest = await digestPassword(input.newPassword, salt);
    registry[idx] = {
      ...target,
      authProvider: 'password',
      passwordSalt: salt,
      passwordDigest: digest,
      profile: normalizeUserProfile({
        ...input.profile,
        authProvider: 'password',
      }),
    };
    writeAccountsRegistry(registry);
    return;
  }

  const salt = generateSaltHex();
  const digest = await digestPassword(input.newPassword, salt);
  upsertRegisteredProfile(
    { ...input.profile, authProvider: 'password' },
    { passwordSalt: salt, passwordDigest: digest }
  );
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

  const initialXp = isFounder
    ? 5000
    : cleanUid.length >= 4
    ? XP_REWARDS.PROFILE_COMPLETE
    : 0;
  const initialProgress = calculateRankProgress(initialXp);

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
    blockedIds: [],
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
