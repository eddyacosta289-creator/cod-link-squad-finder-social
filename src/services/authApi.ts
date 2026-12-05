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
import { PlayerRole, RecoveryChannel, UserProfile } from '../types/codlink';
import {
  setCurrentSessionOffline,
  updateOnlinePresence,
} from './presenceService';
import {
  FOUNDER_COD_UID,
  FOUNDER_EMAIL,
  FOUNDER_GAMER_TAG,
  createOneTimeProfile,
  isFounderEmail,
  maskEmail,
  normalizeCodUidDigits,
  normalizePhoneDigits,
  normalizeUserProfile,
  sanitizePhoneDisplay,
  validateFounderReservation,
} from './sessionService';
import {
  fromSupabaseVisibility,
  syncProfileToSupabaseIfConfigured,
  upsertProfileRowInSupabase,
} from './storageAdapter';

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
    return 'El acceso con Google no está habilitado en Authentication > Providers de Supabase.';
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

  const isFounder = isFounderEmail(cleanEmail);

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

  let resolvedUid = String(
    row?.cod_uid || meta.cod_uid || fallbackProfile?.codUid || ''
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

  const validRoles: PlayerRole[] = [
    'Rusher',
    'Sniper',
    'IGL',
    'Soporte',
    'Flex',
  ];
  const rawRole = String(
    row?.role || meta.role || fallbackProfile?.role || 'Rusher'
  );
  const role: PlayerRole = validRoles.includes(rawRole as PlayerRole)
    ? (rawRole as PlayerRole)
    : 'Rusher';

  const base = createOneTimeProfile({
    id: supaUser.id,
    gamerTag: rawTag,
    email: cleanEmail,
    authProvider:
      supaUser.app_metadata?.provider === 'google' ? 'google' : 'password',
    codUid: resolvedUid,
    role,
    avatarUrl: String(
      row?.avatar_url ||
        meta.avatar_url ||
        fallbackProfile?.avatarUrl ||
        MEDIA_ASSETS.avatarGhost
    ),
  });

  const contactMode = row?.contact_visibility
    ? fromSupabaseVisibility(row.contact_visibility)
    : fallbackProfile?.privacy?.contactMode ?? base.privacy.contactMode;

  const supaXp =
    typeof row?.xp === 'number' && Number.isFinite(row.xp)
      ? Math.max(0, Math.floor(row.xp))
      : undefined;

  const completedTaskIds = Array.from(
    new Set([
      ...(base.completedTaskIds ?? []),
      ...(fallbackProfile?.completedTaskIds ?? []),
      ...(resolvedUid.trim().length >= 4 ? ['profile_complete'] : []),
    ])
  );

  const rawXp = isFounder
    ? Math.max(supaXp ?? 0, 5000)
    : Math.max(
        supaXp ?? base.xp ?? 0,
        completedTaskIds.includes('profile_complete')
          ? XP_REWARDS.PROFILE_COMPLETE
          : 0
      );
  const rankProgress = calculateRankProgress(rawXp);

  return normalizeUserProfile({
    ...base,
    ...fallbackProfile,
    id: supaUser.id,
    email: cleanEmail || base.email,
    gamerTag: rawTag,
    codUid: resolvedUid,
    role,
    avatarUrl: String(
      row?.avatar_url ||
        meta.avatar_url ||
        fallbackProfile?.avatarUrl ||
        base.avatarUrl
    ),
    statusText: String(
      row?.status_text || fallbackProfile?.statusText || base.statusText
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
        rankProgress.currentRank.id
    ),
    isFounder,
    isVip: isFounder ? true : Boolean(row?.is_vip ?? fallbackProfile?.isVip),
    linkCoins: isFounder
      ? Math.max(Number(row?.link_coins ?? 0), 50000)
      : Math.max(Number(row?.link_coins ?? base.linkCoins), 0),
    phone: row?.recovery_phone ?? fallbackProfile?.phone ?? undefined,
    recoveryEmail:
      row?.recovery_email ?? fallbackProfile?.recoveryEmail ?? undefined,
    privacy: {
      ...base.privacy,
      ...fallbackProfile?.privacy,
      contactMode,
    },
    onboardingCompleted: true,
  });
}

export async function fetchAuthProviders(): Promise<{
  googleConfigured: boolean;
}> {
  try {
    const cleanBase = SUPABASE_URL.replace(/\/+$/, '');
    const res = await fetch(`${cleanBase}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!res.ok) return { googleConfigured: false };
    const settings = (await res.json()) as {
      external?: { google?: boolean };
    };
    return { googleConfigured: Boolean(settings?.external?.google) };
  } catch {
    return { googleConfigured: false };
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

export async function restoreSupabaseSession(): Promise<UserProfile | null> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return null;

    const { row } = await fetchSupabaseProfileRowById(session.user.id);
    const merged = buildUserProfileFromSupabase(session.user, row);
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
  avatarUrl: string;
}): Promise<RegisterAccountResult> {
  const cleanEmail = input.email.trim().toLowerCase();
  const isFounder = isFounderEmail(cleanEmail);
  const cleanTag = isFounder ? FOUNDER_GAMER_TAG : input.gamerTag.trim();
  const cleanUid = isFounder ? FOUNDER_COD_UID : input.codUid.trim();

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
        avatar_url: input.avatarUrl,
        contact_visibility: 'public',
        is_founder: isFounder,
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
    gamerTag: cleanTag,
    email: cleanEmail,
    codUid: cleanUid,
    role: input.role,
    avatarUrl: input.avatarUrl,
    isFounder,
    privacy: {
      badges: 'todos',
      rank: 'todos',
      friends: 'todos',
      wall: 'todos',
      gifts: 'todos',
      contactMode: 'publico',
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

  const { row } = await fetchSupabaseProfileRowById(data.user.id);
  const merged = buildUserProfileFromSupabase(data.user, row);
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
  expiresAt: string;
  deliveryMode: 'supabase_table_otp';
  targetEmail: string;
  testCode: string;
  source: 'supabase';
}

function generateSixDigitRecoveryCode(): string {
  const range = 900_000; // 100000..999999 inclusive
  const maxValid = Math.floor(0x1_0000_0000 / range) * range;
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0] ?? 0;
  } while (value >= maxValid);
  return String(100_000 + (value % range));
}

function mapPasswordResetTableError(err: {
  message?: string;
  code?: string;
}): string {
  const msg = (err.message ?? '').toLowerCase();
  if (
    err.code === '42P01' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  ) {
    return 'La tabla public.password_reset_codes no está disponible en Supabase.';
  }
  if (
    err.code === '42501' ||
    msg.includes('row-level security') ||
    msg.includes('permission denied')
  ) {
    return 'Supabase bloqueó el acceso a public.password_reset_codes por permisos RLS. Habilita las políticas de lectura, inserción y actualización para recuperación.';
  }
  return err.message || 'No se pudo procesar el código de recuperación en Supabase.';
}

export async function requestPasswordRecovery(input: {
  channel: RecoveryChannel;
  contact: string;
  accountHint?: string;
}): Promise<RecoveryRequestResult> {
  let targetEmail = '';
  let resolvedChannel: RecoveryChannel = input.channel;

  if (input.channel === 'email') {
    const cleanEmail = input.contact.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Ingresa un correo electrónico válido.');
    }

    const { row, unreadable } = await lookupSupabaseProfileByEmail(cleanEmail);

    if (!unreadable && !row && cleanEmail !== FOUNDER_EMAIL) {
      const err = new Error(
        'No encontramos ese correo en los registros de COD LINK. Verifica si te registraste con otro correo, usuario o mediante Continuar con Google.'
      ) as Error & { code?: string };
      err.code = 'ACCOUNT_NOT_FOUND';
      throw err;
    }

    targetEmail = (row?.email || row?.recovery_email || cleanEmail)
      .trim()
      .toLowerCase();
  } else {
    resolvedChannel = 'phone';
    const rawPhone = input.contact.trim();
    const displayPhone = sanitizePhoneDisplay(rawPhone);
    const digits = normalizePhoneDigits(rawPhone);

    if (!displayPhone || digits.length < 7 || digits.length > 15) {
      throw new Error(
        'Ingresa un número de teléfono válido (7 a 15 dígitos).'
      );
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

    targetEmail =
      matchedRow?.email?.trim().toLowerCase() ||
      matchedRow?.recovery_email?.trim().toLowerCase() ||
      '';

    if (
      !targetEmail &&
      cleanHint &&
      (cleanHint.toLowerCase() === FOUNDER_GAMER_TAG.toLowerCase() ||
        cleanHint.toLowerCase() === FOUNDER_EMAIL)
    ) {
      targetEmail = FOUNDER_EMAIL;
    }

    if (!targetEmail && cleanHint.includes('@') && byPhone.unreadable) {
      targetEmail = cleanHint.toLowerCase();
    }

    if (!targetEmail) {
      const err = new Error(
        'No encontramos un correo asociado a ese número de teléfono en public.profiles. Verifica tu número o ingresa tu usuario/correo vinculado.'
      ) as Error & { code?: string; needsAccountHint?: boolean };
      err.code = 'ACCOUNT_NOT_FOUND';
      err.needsAccountHint = true;
      throw err;
    }
  }

  const code = generateSixDigitRecoveryCode();
  const expiresInSeconds = 15 * 60;
  const expiresAt = new Date(
    Date.now() + expiresInSeconds * 1000
  ).toISOString();

  await supabase
    .from('password_reset_codes')
    .update({ used: true })
    .eq('email', targetEmail)
    .eq('used', false)
    .then(
      () => undefined,
      () => undefined
    );

  const { error: insertError } = await supabase
    .from('password_reset_codes')
    .insert({
      email: targetEmail,
      code,
      used: false,
      expires_at: expiresAt,
    });

  if (insertError) {
    throw new Error(mapPasswordResetTableError(insertError));
  }

  return {
    challengeId: `prc-${Date.now()}`,
    channel: resolvedChannel,
    maskedDestination: maskEmail(targetEmail),
    expiresInSeconds,
    expiresAt,
    deliveryMode: 'supabase_table_otp',
    targetEmail,
    testCode: code,
    source: 'supabase',
  };
}

interface PasswordResetCodeRecord {
  id: string;
  email: string;
  code: string;
  used: boolean;
  expires_at: string;
  created_at?: string | null;
}

export async function verifyRecoveryOtpAndResetPassword(input: {
  email: string;
  code: string;
  newPassword: string;
  otpAlreadyVerified?: boolean;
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

  const { data: matchingRows, error: lookupError } = await supabase
    .from('password_reset_codes')
    .select('id, email, code, used, expires_at, created_at')
    .eq('email', cleanEmail)
    .eq('code', cleanCode)
    .order('created_at', { ascending: false })
    .limit(5);

  if (lookupError) {
    throw new Error(mapPasswordResetTableError(lookupError));
  }

  const rows = (matchingRows as PasswordResetCodeRecord[] | null) ?? [];
  if (rows.length === 0) {
    throw new Error(
      'El código de 6 dígitos es incorrecto. Verifica los números o solicita uno nuevo.'
    );
  }

  const latest = rows[0]!;
  const activeUnused = rows.find((r) => r.used === false);

  if (!activeUnused) {
    throw new Error(
      'Este código ya fue utilizado. Solicita un nuevo código de 6 dígitos.'
    );
  }

  const expiresMs = new Date(activeUnused.expires_at).getTime();
  if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
    throw new Error(
      'El código de 6 dígitos ha expirado (validez de 15 minutos). Solicita uno nuevo.'
    );
  }

  const targetRow = activeUnused || latest;
  let passwordUpdated = false;

  // 1) Intentar RPC SECURITY DEFINER en Supabase si existe
  const rpcResult = await supabase.rpc('reset_password_with_code', {
    p_email: cleanEmail,
    p_code: cleanCode,
    p_new_password: input.newPassword,
  });

  if (!rpcResult.error) {
    passwordUpdated = true;
  } else {
    const rpcMsg = (rpcResult.error.message ?? '').toLowerCase();
    const rpcMissing =
      rpcResult.error.code === 'PGRST202' ||
      rpcMsg.includes('could not find the function');
    if (!rpcMissing) {
      throw new Error(
        rpcResult.error.message ||
          'No se pudo validar o actualizar la contraseña mediante RPC.'
      );
    }
  }

  // 2) Intentar endpoint de servidor con SUPABASE_SERVICE_ROLE_KEY si está configurado
  if (!passwordUpdated) {
    try {
      const apiRes = await fetch('/api/auth/supabase-reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          email: cleanEmail,
          code: cleanCode,
          newPassword: input.newPassword,
        }),
      });

      if (apiRes.ok) {
        passwordUpdated = true;
      } else {
        const body = (await apiRes.json().catch(() => ({}))) as {
          error?: string;
          code?: string;
        };
        if (body.code !== 'SERVICE_ROLE_NOT_CONFIGURED' && apiRes.status !== 404) {
          throw new Error(
            body.error || 'No se pudo actualizar la contraseña en el servidor.'
          );
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message && !err.message.includes('fetch')) {
        throw err;
      }
    }
  }

  // 3) Si el usuario ya tiene una sesión activa para el mismo correo, usar updateUser
  if (!passwordUpdated) {
    const { data: sessionData } = await supabase.auth.getSession();
    const sessionEmail = sessionData.session?.user?.email?.trim().toLowerCase();
    if (sessionEmail && sessionEmail === cleanEmail) {
      const { data: consumedRows, error: markError } = await supabase
        .from('password_reset_codes')
        .update({ used: true })
        .eq('id', targetRow.id)
        .eq('used', false)
        .select('id');

      if (markError) {
        throw new Error(mapPasswordResetTableError(markError));
      }
      if (!consumedRows || consumedRows.length === 0) {
        throw new Error(
          'Este código ya fue utilizado. Solicita un nuevo código de 6 dígitos.'
        );
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: input.newPassword,
      });
      if (updateErr) {
        throw new Error(mapSupabaseAuthError(updateErr));
      }
      passwordUpdated = true;
    }
  }

  if (!passwordUpdated) {
    throw new Error(
      'Código verificado en public.password_reset_codes, pero falta habilitar el cambio de clave en Supabase Auth: crea la función SQL reset_password_with_code en Supabase o configura SUPABASE_SERVICE_ROLE_KEY en el servidor.'
    );
  }

  // Garantizar que el registro quede marcado como usado = true
  await supabase
    .from('password_reset_codes')
    .update({ used: true })
    .eq('id', targetRow.id)
    .eq('used', false)
    .then(
      () => undefined,
      () => undefined
    );

  // Iniciar sesión automáticamente con la nueva contraseña
  const { data: signInData, error: signInError } =
    await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: input.newPassword,
    });

  if (signInError || !signInData.user) {
    const { data: currentRes } = await supabase.auth.getUser();
    if (!currentRes.user) {
      throw new Error(
        'Contraseña actualizada y código marcado como usado, pero no pudimos abrir la sesión automáticamente. Entra desde el inicio de sesión con tu nueva contraseña.'
      );
    }
    const { row } = await fetchSupabaseProfileRowById(currentRes.user.id);
    const merged = buildUserProfileFromSupabase(currentRes.user, row);
    if (!row) {
      await upsertProfileRowInSupabase(currentRes.user.id, merged).catch(
        () => {}
      );
    } else {
      await updateOnlinePresence(currentRes.user.id, true).catch(() => {});
    }
    return merged;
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

export async function syncProfileToServer(
  profile: UserProfile
): Promise<UserProfile> {
  const normalized = normalizeUserProfile(profile);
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
    await setCurrentSessionOffline();
    await supabase.auth.signOut();
  } catch {
    // ignore signOut failure
  }
}
