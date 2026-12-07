import {
  SUPABASE_URL,
  SupabaseContactVisibility,
  SupabaseProfileRow,
  supabase,
} from '../lib/supabase';
import { UserProfile } from '../types/codlink';
import {
  FOUNDER_COD_UID,
  FOUNDER_GAMER_TAG,
  isFounderEmail,
  normalizeFounderFrameStyle,
  saveCachedFounderFrameStyle,
  validateFounderReservation,
} from './sessionService';

export interface PersistenceBackendStatus {
  primary: 'supabase';
  supabaseConfigured: boolean;
  supabaseUrl?: string;
}

export function getPersistenceBackendStatus(): PersistenceBackendStatus {
  return {
    primary: 'supabase',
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

  const reservationError = validateFounderReservation({
    email: profile.email,
    gamerTag: profile.gamerTag,
    codUid: profile.codUid,
  });
  if (reservationError) {
    throw new Error(reservationError);
  }

  const isOfficialFounder = isFounderEmail(profile.email);
  const safeUsername = isOfficialFounder ? FOUNDER_GAMER_TAG : profile.gamerTag;
  const safeCodUid = isOfficialFounder
    ? FOUNDER_COD_UID
    : profile.codUid || null;
  const founderFrame = isOfficialFounder
    ? normalizeFounderFrameStyle(profile.founderFrameStyle)
    : null;

  if (isOfficialFounder && founderFrame) {
    saveCachedFounderFrameStyle(userId, founderFrame);
  }

  const nowIso = new Date().toISOString();
  const baseFullPayload: SupabaseProfileRow = {
    id: userId,
    email: profile.email ?? null,
    username: safeUsername,
    cod_uid: safeCodUid,
    role: profile.role,
    gender: profile.gender ?? null,
    avatar_url: profile.avatarUrl,
    status_text: profile.statusText,
    equipped_rank_id: profile.equippedRankId,
    xp: Math.max(0, Math.floor(profile.xp ?? 0)),
    rank_level: Math.max(1, Math.min(12, Math.floor(profile.rankLevel ?? 1))),
    is_vip: isOfficialFounder ? true : Boolean(profile.isVip),
    vip_expires_at: isOfficialFounder ? null : profile.vipExpiresAt ?? null,
    is_founder: isOfficialFounder,
    profile_completed:
      typeof profile.profileCompleted === 'boolean'
        ? profile.profileCompleted
        : true,
    link_coins: profile.linkCoins,
    contact_visibility: toSupabaseVisibility(profile.privacy.contactMode),
    recovery_phone: profile.phone ?? null,
    recovery_email: profile.recoveryEmail ?? null,
    is_online: true,
    last_seen: nowIso,
    updated_at: nowIso,
  };

  const fullPayloadWithFrame: SupabaseProfileRow = founderFrame
    ? { ...baseFullPayload, founder_frame_style: founderFrame }
    : baseFullPayload;

  const { error } = await supabase
    .from('profiles')
    .upsert(fullPayloadWithFrame, { onConflict: 'id' });

  if (!error) return true;

  // Respaldo compatible si la tabla `profiles` aún no tiene `founder_frame_style` o usa esquema mínimo
  if (isMissingColumnOrSchemaError(error)) {
    if (founderFrame) {
      const retryBaseFull = await supabase
        .from('profiles')
        .upsert(baseFullPayload, { onConflict: 'id' });
      if (!retryBaseFull.error) return true;
    }

    const legacyFullPayload: SupabaseProfileRow = {
      id: userId,
      email: profile.email ?? null,
      username: safeUsername,
      cod_uid: safeCodUid,
      role: profile.role,
      avatar_url: profile.avatarUrl,
      status_text: profile.statusText,
      equipped_rank_id: profile.equippedRankId,
      xp: Math.max(0, Math.floor(profile.xp ?? 0)),
      rank_level: Math.max(1, Math.min(12, Math.floor(profile.rankLevel ?? 1))),
      is_vip: isOfficialFounder ? true : Boolean(profile.isVip),
      is_founder: isOfficialFounder,
      link_coins: profile.linkCoins,
      contact_visibility: toSupabaseVisibility(profile.privacy.contactMode),
      recovery_phone: profile.phone ?? null,
      recovery_email: profile.recoveryEmail ?? null,
      is_online: true,
      last_seen: nowIso,
      updated_at: nowIso,
    };
    const retryLegacyFull = await supabase
      .from('profiles')
      .upsert(legacyFullPayload, { onConflict: 'id' });
    if (!retryLegacyFull.error) return true;

    const coreWithProgress = {
      id: userId,
      email: profile.email ?? null,
      username: safeUsername,
      cod_uid: safeCodUid,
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
      username: safeUsername,
      cod_uid: safeCodUid,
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
      gamer_tag: safeUsername,
      cod_uid: safeCodUid,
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
