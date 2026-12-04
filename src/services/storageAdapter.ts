import {
  SUPABASE_URL,
  SupabaseContactVisibility,
  SupabaseProfileRow,
  supabase,
} from '../lib/supabase';
import { UserProfile } from '../types/codlink';

export interface PersistenceBackendStatus {
  primary: 'localStorage';
  supabaseConfigured: boolean;
  supabaseUrl?: string;
}

export function getPersistenceBackendStatus(): PersistenceBackendStatus {
  return {
    primary: 'localStorage',
    supabaseConfigured: Boolean(SUPABASE_URL),
    supabaseUrl: SUPABASE_URL,
  };
}

export function toSupabaseVisibility(
  contactMode: UserProfile['privacy']['contactMode'] | undefined
): SupabaseContactVisibility {
  return contactMode === 'privado' ? 'private' : 'public';
}

export function fromSupabaseVisibility(
  visibility: string | null | undefined
): 'publico' | 'privado' {
  return visibility === 'private' ? 'privado' : 'publico';
}

function isMissingColumnOrSchemaError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    err.code === '42P01' ||
    /column .* does not exist|schema cache/i.test(err.message ?? '')
  );
}

export async function upsertProfileRowInSupabase(
  userId: string,
  profile: UserProfile
): Promise<boolean> {
  if (!userId) return false;

  const nowIso = new Date().toISOString();
  const fullPayload: SupabaseProfileRow = {
    id: userId,
    email: profile.email ?? null,
    username: profile.gamerTag,
    cod_uid: profile.codUid || null,
    role: profile.role,
    avatar_url: profile.avatarUrl,
    status_text: profile.statusText,
    equipped_rank_id: profile.equippedRankId,
    xp: Math.max(0, Math.floor(profile.xp ?? 0)),
    rank_level: Math.max(1, Math.min(12, Math.floor(profile.rankLevel ?? 1))),
    is_vip: Boolean(profile.isVip || profile.isFounder),
    is_founder: Boolean(profile.isFounder),
    link_coins: profile.linkCoins,
    contact_visibility: toSupabaseVisibility(profile.privacy.contactMode),
    recovery_phone: profile.phone ?? null,
    recovery_email: profile.recoveryEmail ?? null,
    is_online: true,
    last_seen: nowIso,
    updated_at: nowIso,
  };

  const { error } = await supabase
    .from('profiles')
    .upsert(fullPayload, { onConflict: 'id' });

  if (!error) return true;

  // Respaldo compatible si la tabla `profiles` usa esquema mínimo o `gamer_tag`
  if (isMissingColumnOrSchemaError(error)) {
    const coreWithProgress = {
      id: userId,
      email: profile.email ?? null,
      username: profile.gamerTag,
      cod_uid: profile.codUid || null,
      xp: Math.max(0, Math.floor(profile.xp ?? 0)),
      rank_level: Math.max(1, Math.min(12, Math.floor(profile.rankLevel ?? 1))),
      link_coins: profile.linkCoins,
      contact_visibility: toSupabaseVisibility(profile.privacy.contactMode),
      recovery_phone: profile.phone ?? null,
      recovery_email: profile.recoveryEmail ?? null,
      updated_at: nowIso,
    };
    const retryProgress = await supabase
      .from('profiles')
      .upsert(coreWithProgress, { onConflict: 'id' });
    if (!retryProgress.error) return true;

    const corePayload = {
      id: userId,
      email: profile.email ?? null,
      username: profile.gamerTag,
      cod_uid: profile.codUid || null,
      contact_visibility: toSupabaseVisibility(profile.privacy.contactMode),
      recovery_phone: profile.phone ?? null,
      recovery_email: profile.recoveryEmail ?? null,
      updated_at: nowIso,
    };
    const retryCore = await supabase
      .from('profiles')
      .upsert(corePayload, { onConflict: 'id' });
    if (!retryCore.error) return true;

    const altPayload = {
      id: userId,
      email: profile.email ?? null,
      gamer_tag: profile.gamerTag,
      cod_uid: profile.codUid || null,
      contact_visibility: toSupabaseVisibility(profile.privacy.contactMode),
      recovery_phone: profile.phone ?? null,
      recovery_email: profile.recoveryEmail ?? null,
    };
    const retryAlt = await supabase
      .from('profiles')
      .upsert(altPayload, { onConflict: 'id' });
    return !retryAlt.error;
  }

  return false;
}

export async function syncProfileToSupabaseIfConfigured(
  profile: UserProfile
): Promise<boolean> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    if (!userId) return false;
    return await upsertProfileRowInSupabase(userId, profile);
  } catch {
    return false;
  }
}
