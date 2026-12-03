import { UserProfile } from '../types/codlink';

export interface PersistenceBackendStatus {
  primary: 'localStorage';
  supabaseConfigured: boolean;
  supabaseUrl?: string;
}

export function getPersistenceBackendStatus(): PersistenceBackendStatus {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const anonKey = (
    import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  )?.trim();
  const supabaseConfigured = Boolean(url && anonKey);

  return {
    primary: 'localStorage',
    supabaseConfigured,
    supabaseUrl: supabaseConfigured ? url : undefined,
  };
}

/**
 * Sincroniza de forma segura la metadata no sensible del perfil hacia Supabase REST
 * (tabla `codlink_profiles`) cuando `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`
 * están configurados en el entorno; si no, opera 100% con localStorage + servidor local.
 */
export async function syncProfileToSupabaseIfConfigured(
  profile: UserProfile
): Promise<boolean> {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const anonKey = (
    import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  )?.trim();

  if (!url || !anonKey) return false;

  try {
    const cleanBase = url.replace(/\/+$/, '');
    const res = await fetch(`${cleanBase}/rest/v1/codlink_profiles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id: profile.id,
        gamer_tag: profile.gamerTag,
        email: profile.email ?? null,
        recovery_email: profile.recoveryEmail ?? null,
        phone: profile.phone ?? null,
        cod_uid: profile.codUid,
        role: profile.role,
        privacy: profile.privacy,
        updated_at: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
