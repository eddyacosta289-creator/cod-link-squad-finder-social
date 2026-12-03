import { PlayerRole, RecoveryChannel, UserProfile } from '../types/codlink';
import {
  changeLocalAccountPassword,
  completeLocalPasswordReset,
  loginLocalAccount,
  normalizeUserProfile,
  registerLocalAccount,
  requestLocalRecoveryChallenge,
  saveProfile,
  syncLocalAccountPassword,
  upsertRegisteredProfile,
  verifyLocalRecoveryOtp,
} from './sessionService';
import { syncProfileToSupabaseIfConfigured } from './storageAdapter';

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

export async function registerWithEmailPassword(input: {
  gamerTag: string;
  email: string;
  password: string;
  codUid: string;
  role: PlayerRole;
  avatarUrl: string;
}): Promise<UserProfile> {
  const localProfile = await registerLocalAccount(input);

  // Sincronización en paralelo con el backend cuando esté disponible
  try {
    const data = await apiRequest<{ profile: UserProfile; token: string }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
    inMemoryAuthToken = data.token;
    const merged = normalizeUserProfile({
      ...data.profile,
      ...localProfile,
      isFounder: localProfile.isFounder || data.profile.isFounder,
      isVip: localProfile.isVip || data.profile.isVip,
      linkCoins: Math.max(localProfile.linkCoins, data.profile.linkCoins),
    });
    return saveProfile(merged);
  } catch {
    return localProfile;
  }
}

export async function loginWithIdentifierPassword(input: {
  identifier: string;
  password: string;
}): Promise<UserProfile> {
  try {
    const localProfile = await loginLocalAccount(input);
    // Re-sincronizar sesión en backend silenciosamente
    try {
      const data = await apiRequest<{ profile: UserProfile; token: string }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify(input),
        }
      );
      inMemoryAuthToken = data.token;
    } catch {
      // Continuar con sesión persistente en localStorage
    }
    return localProfile;
  } catch {
    // Si no existía o la contraseña cambió en el servidor, validar contra el backend
    const data = await apiRequest<{ profile: UserProfile; token: string }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
    inMemoryAuthToken = data.token;
    await syncLocalAccountPassword({
      identifier: input.identifier,
      password: input.password,
      serverProfile: data.profile,
    });
    const saved = saveProfile(upsertRegisteredProfile(data.profile));
    return saved;
  }
}

export interface RecoveryRequestResult {
  challengeId: string;
  channel: RecoveryChannel;
  maskedDestination: string;
  expiresInSeconds: number;
  deliveryMode: 'preview';
  previewOtp?: string;
  source: 'server' | 'local';
}

export async function requestPasswordRecovery(input: {
  channel: RecoveryChannel;
  contact: string;
  accountHint?: string;
}): Promise<RecoveryRequestResult> {
  try {
    const data = await apiRequest<{
      challengeId: string;
      channel: RecoveryChannel;
      maskedDestination: string;
      expiresInSeconds: number;
      deliveryMode: 'preview';
      previewOtp?: string;
    }>('/api/auth/recovery/request', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return { ...data, source: 'server' };
  } catch (err) {
    const status = (err as { status?: number })?.status;
    const isServerRateLimit = status === 429;
    const isValidation400 = status === 400;
    if (isServerRateLimit || isValidation400) {
      throw err;
    }

    try {
      const localRes = await requestLocalRecoveryChallenge(input);
      return { ...localRes, source: 'local' };
    } catch (localErr) {
      if (status === 404) {
        throw err;
      }
      throw localErr;
    }
  }
}

export async function verifyPasswordRecoveryOtp(input: {
  challengeId: string;
  otp: string;
  source: 'server' | 'local';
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
  source: 'server' | 'local';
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
  syncProfileToSupabaseIfConfigured(locallySaved).catch(() => {});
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

export async function logoutSession(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore network error on logout
  } finally {
    inMemoryAuthToken = null;
  }
}
