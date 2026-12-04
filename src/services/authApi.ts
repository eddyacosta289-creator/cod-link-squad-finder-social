import type { User as SupabaseUser } from '@supabase/supabase-js';
import { MEDIA_ASSETS } from '../data/assetRegistry';
import {
  RANKS_CATALOG,
  XP_REWARDS,
  calculateRankProgress,
} from '../data/ranks';
import { SupabaseProfileRow, supabase } from '../lib/supabase';
import { PlayerRole, RecoveryChannel, UserProfile } from '../types/codlink';
import {
  FOUNDER_GAMER_TAG,
  changeLocalAccountPassword,
  completeLocalPasswordReset,
  createOneTimeProfile,
  findLocalAccountByIdentifier,
  findLocalRecoveryEmailByPhone,
  getStoredProfile,
  isFounderGamerTag,
  loginLocalAccount,
  maskEmail,
  normalizePhoneDigits,
  normalizeUserProfile,
  requestLocalRecoveryChallenge,
  sanitizePhoneDisplay,
  saveProfile,
  syncLocalAccountPassword,
  upsertRegisteredProfile,
  verifyLocalRecoveryOtp,
} from './sessionService';
import {
  setCurrentSessionOffline,
  updateOnlinePresence,
} from './presenceService';
import {
  fromSupabaseVisibility,
  syncProfileToSupabaseIfConfigured,
  upsertProfileRowInSupabase,
} from './storageAdapter';

let inMemoryAuthToken: string | null = null;

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    code?: string;
    needsAccountHint?: boolean;
  };
  if (!res.ok) {
    const err = new Error(
      data.error || 'No se pudo completar la operación.'
    ) as Error & {
      status?: number;
      code?: string;
      needsAccountHint?: boolean;
    };
    err.status = res.status;
    err.code = data.code;
    err.needsAccountHint = data.needsAccountHint;
    throw err;
  }
  return data;
}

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
    return 'La contraseña debe tener al menos 8 caracteres.';
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Ingresa un correo electrónico válido.';
  }
  if (msg.includes('same password')) {
    return 'La nueva contraseña debe ser diferente a la actual.';
  }
  return err.message || 'No se pudo completar la autenticación.';
}

function isNetworkFailure(err: unknown): boolean {
  const msg =
    err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed')
  );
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

async function lookupSupabaseProfileByEmail(
  email: string
): Promise<{ row: SupabaseProfileRow | null; unreadable: boolean }> {
  const clean = email.trim().toLowerCase();
  if (!clean) return { row: null, unreadable: false };

  try {
    const byPrimary = await supabase
      .from('profiles')
      .select('*')
      .ilike('email', clean)
      .limit(1);

    if (!byPrimary.error && byPrimary.data && byPrimary.data.length > 0) {
      return {
        row: byPrimary.data[0] as SupabaseProfileRow,
        unreadable: false,
      };
    }

    const byRecovery = await supabase
      .from('profiles')
      .select('*')
      .ilike('recovery_email', clean)
      .limit(1);

    if (!byRecovery.error && byRecovery.data && byRecovery.data.length > 0) {
      return {
        row: byRecovery.data[0] as SupabaseProfileRow,
        unreadable: false,
      };
    }

    return {
      row: null,
      unreadable: Boolean(byPrimary.error && byRecovery.error),
    };
  } catch {
    return { row: null, unreadable: true };
  }
}

async function lookupSupabaseProfileByPhone(
  phoneRaw: string
): Promise<{ row: SupabaseProfileRow | null; unreadable: boolean }> {
  const digits = normalizePhoneDigits(phoneRaw);
  const display = sanitizePhoneDisplay(phoneRaw);
  if (!digits) return { row: null, unreadable: false };

  try {
    if (display) {
      const exactRes = await supabase
        .from('profiles')
        .select('*')
        .eq('recovery_phone', display)
        .limit(1);

      if (!exactRes.error && exactRes.data && exactRes.data.length > 0) {
        return {
          row: exactRes.data[0] as SupabaseProfileRow,
          unreadable: false,
        };
      }
    }

    const listRes = await supabase
      .from('profiles')
      .select('*')
      .not('recovery_phone', 'is', null)
      .limit(100);

    if (listRes.error) {
      return { row: null, unreadable: true };
    }

    const rows = (listRes.data as SupabaseProfileRow[]) ?? [];
    const exactDigits = rows.find(
      (r) => normalizePhoneDigits(r.recovery_phone ?? '') === digits
    );
    if (exactDigits) {
      return { row: exactDigits, unreadable: false };
    }

    if (digits.length >= 10) {
      const tail = digits.slice(-10);
      const tailMatches = rows.filter((r) => {
        const stored = normalizePhoneDigits(r.recovery_phone ?? '');
        return stored.length >= 10 && stored.slice(-10) === tail;
      });
      if (tailMatches.length === 1) {
        return { row: tailMatches[0], unreadable: false };
      }
    }

    return { row: null, unreadable: false };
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

  const rawTag = String(
    row?.username ||
      row?.gamer_tag ||
      meta.username ||
      meta.gamer_tag ||
      fallbackProfile?.gamerTag ||
      cleanEmail.split('@')[0] ||
      'Operador'
  ).trim();

  const cachedLocal =
    findLocalAccountByIdentifier(cleanEmail)?.profile ??
    findLocalAccountByIdentifier(rawTag)?.profile;

  const isFounder = isFounderGamerTag(rawTag);
  const validRoles: PlayerRole[] = [
    'Rusher',
    'Sniper',
    'IGL',
    'Soporte',
    'Flex',
  ];
  const rawRole = String(
    row?.role || meta.role || fallbackProfile?.role || cachedLocal?.role || 'Rusher'
  );
  const role: PlayerRole = validRoles.includes(rawRole as PlayerRole)
    ? (rawRole as PlayerRole)
    : 'Rusher';

  const base = createOneTimeProfile({
    gamerTag: isFounder ? FOUNDER_GAMER_TAG : rawTag,
    email: cleanEmail,
    authProvider:
      supaUser.app_metadata?.provider === 'google' ? 'google' : 'password',
    codUid: String(
      row?.cod_uid ||
        meta.cod_uid ||
        fallbackProfile?.codUid ||
        cachedLocal?.codUid ||
        ''
    ),
    role,
    avatarUrl: String(
      row?.avatar_url ||
        meta.avatar_url ||
        fallbackProfile?.avatarUrl ||
        cachedLocal?.avatarUrl ||
        MEDIA_ASSETS.avatarGhost
    ),
  });

  const privacyBase = cachedLocal?.privacy ?? fallbackProfile?.privacy ?? base.privacy;
  const contactMode = row?.contact_visibility
    ? fromSupabaseVisibility(row.contact_visibility)
    : privacyBase.contactMode;

  const supaXp =
    typeof row?.xp === 'number' && Number.isFinite(row.xp)
      ? Math.max(0, Math.floor(row.xp))
      : undefined;
  const resolvedUid = String(
    row?.cod_uid ||
      meta.cod_uid ||
      fallbackProfile?.codUid ||
      cachedLocal?.codUid ||
      base.codUid
  );
  const completedTaskIds = Array.from(
    new Set([
      ...(base.completedTaskIds ?? []),
      ...(cachedLocal?.completedTaskIds ?? []),
      ...(fallbackProfile?.completedTaskIds ?? []),
      ...(resolvedUid.trim().length >= 4 ? ['profile_complete'] : []),
    ])
  );
  const rawXp = isFounder
    ? Math.max(supaXp ?? 0, Number(cachedLocal?.xp ?? 0), 5000)
    : Math.max(
        supaXp ?? Number(cachedLocal?.xp ?? base.xp ?? 0),
        completedTaskIds.includes('profile_complete')
          ? XP_REWARDS.PROFILE_COMPLETE
          : 0
      );
  const rankProgress = calculateRankProgress(rawXp);

  return normalizeUserProfile({
    ...base,
    ...cachedLocal,
    ...fallbackProfile,
    id: supaUser.id,
    email: cleanEmail || base.email,
    gamerTag: isFounder ? FOUNDER_GAMER_TAG : rawTag,
    codUid: resolvedUid,
    role,
    avatarUrl: String(
      row?.avatar_url ||
        meta.avatar_url ||
        fallbackProfile?.avatarUrl ||
        cachedLocal?.avatarUrl ||
        base.avatarUrl
    ),
    statusText: String(
      row?.status_text ||
        fallbackProfile?.statusText ||
        cachedLocal?.statusText ||
        base.statusText
    ),
    xp: rawXp,
    rankLevel: isFounder ? 12 : rankProgress.rankLevel,
    completedTaskIds,
    unlockedRankIds: isFounder
      ? RANKS_CATALOG.map((r) => r.id)
      : rankProgress.unlockedRankIds,
    equippedRankId: String(
      row?.equipped_rank_id ||
        fallbackProfile?.equippedRankId ||
        cachedLocal?.equippedRankId ||
        rankProgress.currentRank.id
    ),
    isFounder,
    isVip: isFounder
      ? true
      : Boolean(row?.is_vip ?? fallbackProfile?.isVip ?? cachedLocal?.isVip),
    linkCoins: isFounder
      ? Math.max(
          Number(row?.link_coins ?? 0),
          Number(cachedLocal?.linkCoins ?? 0),
          50000
        )
      : Math.max(
          Number(row?.link_coins ?? cachedLocal?.linkCoins ?? base.linkCoins),
          0
        ),
    phone:
      row?.recovery_phone ??
      fallbackProfile?.phone ??
      cachedLocal?.phone ??
      undefined,
    recoveryEmail:
      row?.recovery_email ??
      fallbackProfile?.recoveryEmail ??
      cachedLocal?.recoveryEmail ??
      undefined,
    privacy: {
      ...privacyBase,
      contactMode,
    },
    onboardingCompleted: true,
  });
}

export async function fetchAuthProviders(): Promise<{
  googleConfigured: boolean;
  googleClientId: string;
}> {
  return apiRequest('/api/auth/providers', { method: 'GET' });
}

export async function fetchCurrentSession(): Promise<UserProfile | null> {
  const data = await apiRequest<{
    authenticated: boolean;
    profile: UserProfile | null;
  }>('/api/auth/me', { method: 'GET' });
  return data.authenticated && data.profile
    ? normalizeUserProfile(data.profile)
    : null;
}

export async function restoreSupabaseSession(): Promise<UserProfile | null> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return null;

    const { row } = await fetchSupabaseProfileRowById(session.user.id);
    const localStored = getStoredProfile();
    const fallback =
      localStored &&
      (localStored.id === session.user.id ||
        (localStored.email ?? '').toLowerCase() ===
          (session.user.email ?? '').toLowerCase())
        ? localStored
        : undefined;

    const merged = buildUserProfileFromSupabase(session.user, row, fallback);
    if (!row) {
      upsertProfileRowInSupabase(session.user.id, merged).catch(() => {});
    } else {
      updateOnlinePresence(session.user.id, true).catch(() => {});
    }
    return saveProfile(merged);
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
  avatarUrl: string;
}): Promise<RegisterAccountResult> {
  const cleanTag = input.gamerTag.trim();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanUid = input.codUid.trim();
  const isFounder = isFounderGamerTag(cleanTag);

  if (cleanTag.length < 3) {
    throw new Error('Ingresa tu usuario / Gamer Tag (mínimo 3 caracteres).');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Ingresa un correo electrónico válido.');
  }
  if (cleanUid.length < 4) {
    throw new Error(
      'Ingresa tu ID de jugador de Call of Duty: Mobile (obligatorio).'
    );
  }
  if (input.password.length < 8 || !input.password.trim()) {
    throw new Error('Crea una contraseña segura de al menos 8 caracteres.');
  }

  if (!isFounder) {
    const { row: existingUsername } = await lookupSupabaseProfileByUsername(
      cleanTag
    );
    if (existingUsername) {
      throw new Error(
        'Ese nombre de jugador ya está en uso. Elige otro o entra con tu cuenta.'
      );
    }
  }

  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: input.password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        username: isFounder ? FOUNDER_GAMER_TAG : cleanTag,
        gamer_tag: isFounder ? FOUNDER_GAMER_TAG : cleanTag,
        cod_uid: cleanUid,
        role: input.role,
        avatar_url: input.avatarUrl,
        contact_visibility: 'public',
      },
    },
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }

  if (!data.user) {
    throw new Error('No se pudo completar el registro en Supabase.');
  }

  const builtProfile = buildUserProfileFromSupabase(data.user, null, {
    gamerTag: isFounder ? FOUNDER_GAMER_TAG : cleanTag,
    email: cleanEmail,
    codUid: cleanUid,
    role: input.role,
    avatarUrl: input.avatarUrl,
    privacy: {
      badges: 'todos',
      rank: 'todos',
      friends: 'todos',
      wall: 'todos',
      gifts: 'todos',
      contactMode: 'publico',
    },
  });

  await upsertProfileRowInSupabase(data.user.id, builtProfile).catch(() => {});
  await syncLocalAccountPassword({
    identifier: cleanEmail,
    password: input.password,
    serverProfile: builtProfile,
  }).catch(() => {});

  if (data.session) {
    const saved = saveProfile(builtProfile);
    return {
      profile: saved,
      requiresEmailConfirmation: false,
      email: cleanEmail,
    };
  }

  upsertRegisteredProfile(builtProfile);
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
    } else {
      const localMatch = findLocalAccountByIdentifier(cleanId);
      if (localMatch?.email && localMatch.email.includes('@')) {
        resolvedEmail = localMatch.email.toLowerCase();
      } else if (isFounderGamerTag(cleanId)) {
        resolvedEmail = 'contacto.codlink.83@gmail.com';
      }
    }
  }

  if (!resolvedEmail) {
    throw new Error(
      'No encontramos un correo asociado a ese nombre de usuario. Entra con tu correo o crea una cuenta.'
    );
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: resolvedEmail,
      password: input.password,
    });

    if (error) {
      // Respaldo de acceso inmediato para la cuenta Fundador si aún no existe en Supabase Auth
      if (
        isFounderGamerTag(cleanId) &&
        error.message.toLowerCase().includes('invalid login credentials')
      ) {
        const { row: founderRow } =
          await lookupSupabaseProfileByUsername(FOUNDER_GAMER_TAG);
        if (!founderRow) {
          return await loginLocalAccount({
            identifier: cleanId,
            password: input.password,
          });
        }
      }
      throw new Error(mapSupabaseAuthError(error));
    }

    if (!data.user) {
      throw new Error('No se pudo iniciar sesión en Supabase.');
    }

    const { row } = await fetchSupabaseProfileRowById(data.user.id);
    const merged = buildUserProfileFromSupabase(data.user, row);
    if (!row) {
      await upsertProfileRowInSupabase(data.user.id, merged).catch(() => {});
    } else {
      await updateOnlinePresence(data.user.id, true).catch(() => {});
    }

    await syncLocalAccountPassword({
      identifier: merged.email || resolvedEmail,
      password: input.password,
      serverProfile: merged,
      linkedPhone: merged.phone,
    });

    return saveProfile(upsertRegisteredProfile(merged));
  } catch (err) {
    if (isNetworkFailure(err)) {
      return await loginLocalAccount(input);
    }
    throw err;
  }
}

export interface RecoveryRequestResult {
  challengeId: string;
  channel: RecoveryChannel;
  maskedDestination: string;
  expiresInSeconds: number;
  deliveryMode: 'supabase_email' | 'preview';
  previewOtp?: string;
  targetEmail?: string;
  source: 'supabase' | 'server' | 'local';
}

export async function requestPasswordRecovery(input: {
  channel: RecoveryChannel;
  contact: string;
  accountHint?: string;
}): Promise<RecoveryRequestResult> {
  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;

  if (input.channel === 'email') {
    const cleanEmail = input.contact.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Ingresa un correo electrónico válido.');
    }

    const { row, unreadable } = await lookupSupabaseProfileByEmail(cleanEmail);
    const localAcc = findLocalAccountByIdentifier(cleanEmail);

    if (
      !unreadable &&
      !row &&
      !localAcc &&
      cleanEmail !== 'contacto.codlink.83@gmail.com'
    ) {
      const err = new Error(
        'No encontramos ese correo en los registros guardados. Verifica si te registraste con otro correo, usuario o mediante Continuar con Google.'
      ) as Error & { code?: string };
      err.code = 'ACCOUNT_NOT_FOUND';
      throw err;
    }

    const targetEmail = (row?.email || localAcc?.email || cleanEmail)
      .trim()
      .toLowerCase();

    const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
      redirectTo,
    });

    if (error) {
      if (isNetworkFailure(error)) {
        const localRes = await requestLocalRecoveryChallenge(input);
        return { ...localRes, source: 'local' };
      }
      throw new Error(mapSupabaseAuthError(error));
    }

    return {
      challengeId: `supa-rec-${Date.now()}`,
      channel: 'email',
      maskedDestination: maskEmail(targetEmail),
      expiresInSeconds: 3600,
      deliveryMode: 'supabase_email',
      targetEmail,
      source: 'supabase',
    };
  }

  // Canal teléfono: localizar su correo de recuperación en public.profiles (o localStorage) y enviar restablecimiento
  const rawPhone = input.contact.trim();
  const displayPhone = sanitizePhoneDisplay(rawPhone);
  const digits = normalizePhoneDigits(rawPhone);

  if (!displayPhone || digits.length < 7 || digits.length > 15) {
    throw new Error('Ingresa un número de teléfono válido (7 a 15 dígitos).');
  }

  let matchedRow: SupabaseProfileRow | null = null;
  const byPhone = await lookupSupabaseProfileByPhone(rawPhone);
  matchedRow = byPhone.row;

  const cleanHint = (input.accountHint ?? '').trim();
  if (!matchedRow && cleanHint) {
    if (cleanHint.includes('@')) {
      const byEmail = await lookupSupabaseProfileByEmail(cleanHint);
      matchedRow = byEmail.row;
    } else {
      const byTag = await lookupSupabaseProfileByUsername(cleanHint);
      matchedRow = byTag.row;
    }
  }

  let targetEmail =
    matchedRow?.recovery_email?.trim().toLowerCase() ||
    matchedRow?.email?.trim().toLowerCase() ||
    findLocalRecoveryEmailByPhone(digits, cleanHint);

  if (
    !targetEmail &&
    cleanHint &&
    (isFounderGamerTag(cleanHint) ||
      cleanHint.toLowerCase() === 'contacto.codlink.83@gmail.com')
  ) {
    targetEmail = 'contacto.codlink.83@gmail.com';
  }

  if (!targetEmail && cleanHint.includes('@') && byPhone.unreadable) {
    targetEmail = cleanHint.toLowerCase();
  }

  if (!targetEmail) {
    const err = new Error(
      'No encontramos un correo de recuperación asociado a ese número de teléfono. Verifica tu número o ingresa tu usuario/correo vinculado para localizar tu cuenta.'
    ) as Error & { code?: string; needsAccountHint?: boolean };
    err.code = 'ACCOUNT_NOT_FOUND';
    err.needsAccountHint = true;
    throw err;
  }

  const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
    redirectTo,
  });

  if (error) {
    if (isNetworkFailure(error)) {
      const localRes = await requestLocalRecoveryChallenge(input);
      return { ...localRes, source: 'local' };
    }
    throw new Error(mapSupabaseAuthError(error));
  }

  return {
    challengeId: `supa-rec-${Date.now()}`,
    channel: 'phone',
    maskedDestination: maskEmail(targetEmail),
    expiresInSeconds: 3600,
    deliveryMode: 'supabase_email',
    targetEmail,
    source: 'supabase',
  };
}

export async function verifyPasswordRecoveryOtp(input: {
  challengeId: string;
  otp: string;
  source: 'supabase' | 'server' | 'local';
}): Promise<{ verified: boolean; resetToken: string }> {
  if (input.source === 'local' || input.challengeId.startsWith('local-chg-')) {
    return verifyLocalRecoveryOtp({
      challengeId: input.challengeId,
      otp: input.otp,
    });
  }
  return apiRequest<{ verified: boolean; resetToken: string }>(
    '/api/auth/recovery/verify',
    {
      method: 'POST',
      body: JSON.stringify({
        challengeId: input.challengeId,
        otp: input.otp,
      }),
    }
  );
}

export async function resetPasswordWithRecoveryToken(input: {
  challengeId: string;
  resetToken: string;
  newPassword: string;
  source: 'supabase' | 'server' | 'local';
}): Promise<{ ok: boolean; loginIdentifier: string; linkedPhone?: string }> {
  if (input.source === 'local' || input.challengeId.startsWith('local-chg-')) {
    return completeLocalPasswordReset({
      challengeId: input.challengeId,
      resetToken: input.resetToken,
      newPassword: input.newPassword,
    });
  }

  const res = await apiRequest<{
    ok: boolean;
    loginIdentifier: string;
    linkedPhone?: string;
  }>('/api/auth/recovery/reset', {
    method: 'POST',
    body: JSON.stringify({
      challengeId: input.challengeId,
      resetToken: input.resetToken,
      newPassword: input.newPassword,
    }),
  });

  await syncLocalAccountPassword({
    identifier: res.loginIdentifier,
    password: input.newPassword,
    linkedPhone: res.linkedPhone,
  });

  return res;
}

export async function completeSupabasePasswordRecovery(
  newPassword: string
): Promise<UserProfile | null> {
  if (
    newPassword.length < 8 ||
    newPassword.length > 128 ||
    !newPassword.trim()
  ) {
    throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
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
  const merged = buildUserProfileFromSupabase(supaUser, row);
  await syncLocalAccountPassword({
    identifier: merged.email || merged.gamerTag,
    password: newPassword,
    serverProfile: merged,
    linkedPhone: merged.phone,
  });
  return saveProfile(merged);
}

export async function authenticateWithGoogleToken(input: {
  accessToken: string;
  codUid?: string;
  role?: PlayerRole;
}): Promise<UserProfile> {
  const data = await apiRequest<{ profile: UserProfile; token: string }>(
    '/api/auth/google',
    {
      method: 'POST',
      body: JSON.stringify(input),
    }
  );
  inMemoryAuthToken = data.token;
  const saved = saveProfile(upsertRegisteredProfile(data.profile));
  return saved;
}

export async function syncProfileToServer(
  profile: UserProfile
): Promise<UserProfile> {
  const locallySaved = saveProfile(profile);
  await syncProfileToSupabaseIfConfigured(locallySaved).catch(() => {});
  try {
    const data = await apiRequest<{ profile: UserProfile }>(
      '/api/auth/profile',
      {
        method: 'PUT',
        body: JSON.stringify(locallySaved),
      }
    );
    return saveProfile({
      ...data.profile,
      ...locallySaved,
      isFounder: locallySaved.isFounder,
      isVip: locallySaved.isFounder ? true : locallySaved.isVip,
    });
  } catch {
    return locallySaved;
  }
}

export async function changeAccountPassword(input: {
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

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.user) {
    if (
      input.profile.authProvider !== 'google' &&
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

    await syncLocalAccountPassword({
      identifier: input.profile.email || input.profile.gamerTag,
      password: input.newPassword,
      serverProfile: input.profile,
      linkedPhone: input.profile.phone,
    });
    return;
  }

  await changeLocalAccountPassword(input);
  try {
    await apiRequest<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
      }),
    });
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 400) {
      throw err;
    }
  }
}

export async function fetchPublicProfilesVisibilityMap(): Promise<
  Record<string, 'publico' | 'privado'>
> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('username, contact_visibility')
      .limit(200);
    if (error || !data) return {};
    const map: Record<string, 'publico' | 'privado'> = {};
    for (const row of data as Array<{
      username?: string | null;
      contact_visibility?: string | null;
    }>) {
      const tag = (row.username ?? '').trim().toLowerCase();
      if (tag) {
        map[tag] = fromSupabaseVisibility(row.contact_visibility);
      }
    }
    return map;
  } catch {
    return {};
  }
}

export async function logoutSession(): Promise<void> {
  try {
    await setCurrentSessionOffline();
    await supabase.auth.signOut();
  } catch {
    // ignore signOut failure
  }
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore network error on logout
  } finally {
    inMemoryAuthToken = null;
  }
}
