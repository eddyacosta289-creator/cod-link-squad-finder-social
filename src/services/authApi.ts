import { PlayerRole, UserProfile } from '../types/codlink';
import {
  loginLocalAccount,
  normalizeUserProfile,
  registerLocalAccount,
  saveProfile,
  upsertRegisteredProfile,
} from './sessionService';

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

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'No se pudo completar la operación.');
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
  } catch (localErr) {
    // Si no existía en localStorage todavía, intentar contra el backend
    const data = await apiRequest<{ profile: UserProfile; token: string }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
    inMemoryAuthToken = data.token;
    const saved = saveProfile(upsertRegisteredProfile(data.profile));
    return saved;
  }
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

export async function logoutSession(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore network error on logout
  } finally {
    inMemoryAuthToken = null;
  }
}
