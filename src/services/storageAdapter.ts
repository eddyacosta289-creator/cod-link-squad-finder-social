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
  isCustomSupabaseAvatarUrl,
  isFounderEmail,
  isGoogleAuthAvatarUrl,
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

function extractMissingColumnName(
  err: { code?: string; message?: string } | null
): string | null {
  const msg = err?.message ?? '';
  const pgrstMatch = msg.match(/Could not find the '([^']+)' column/i);
  if (pgrstMatch?.[1]) return pgrstMatch[1];
  const pgMatch = msg.match(/column "?([a-zA-Z0-9_]+)"? (?:of relation "[^"]+" )?does not exist/i);
  if (pgMatch?.[1]) return pgMatch[1];
  return null;
}

async function patchOptionalSetupColumns(
  userId: string,
  profile: UserProfile
): Promise<void> {
  const entries: Array<[string, unknown]> = [
    ['role', profile.role],
    ['gender', profile.gender ?? null],
    [
      'profile_completed',
      typeof profile.profileCompleted === 'boolean'
        ? profile.profileCompleted
        : true,
    ],
  ];
  for (const [col, val] of entries) {
    if (val === undefined) continue;
    await supabase
      .from('profiles')
      .update({ [col]: val })
      .eq('id', userId)
      .then(() => undefined, () => undefined);
  }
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

  // Proteger siempre la foto personalizada guardada en public.profiles (especialmente Supabase Storage)
  let safeAvatarToWrite: string | undefined = profile.avatarUrl?.trim() || undefined;
  const incomingIsGoogleOrEmpty =
    !safeAvatarToWrite || isGoogleAuthAvatarUrl(safeAvatarToWrite);
  if (incomingIsGoogleOrEmpty) {
    try {
      const { data: existingAvatarRow } = await supabase
        .from('profiles')
        .select('avatar_url')
        .eq('id', userId)
        .maybeSingle();
      const dbAvatar =
        typeof (existingAvatarRow as { avatar_url?: string | null } | null)
          ?.avatar_url === 'string'
          ? String(
              (existingAvatarRow as { avatar_url?: string | null }).avatar_url
            ).trim()
          : '';
      if (
        dbAvatar &&
        (isCustomSupabaseAvatarUrl(dbAvatar) || !isGoogleAuthAvatarUrl(dbAvatar))
      ) {
        safeAvatarToWrite = dbAvatar;
      } else if (dbAvatar && !safeAvatarToWrite) {
        safeAvatarToWrite = dbAvatar;
      }
    } catch {
      // Si no se pudo leer el avatar previo, evitar sobreescribir con Google
      if (incomingIsGoogleOrEmpty) {
        safeAvatarToWrite = undefined;
      }
    }
  }

  const nowIso = new Date().toISOString();
  const baseFullPayload: SupabaseProfileRow = {
    id: userId,
    email: profile.email ?? null,
    username: safeUsername,
    cod_uid: safeCodUid,
    role: profile.role,
    gender: profile.gender ?? null,
    ...(safeAvatarToWrite ? { avatar_url: safeAvatarToWrite } : {}),
    status_text: profile.statusText,
    equipped_rank_id: profile.equippedRankId,
    xp: Math.max(0, Math.floor(profile.xp ?? 0)),
    rank_level: Math.max(1, Math.min(12, Math.floor(profile.rankLevel ?? 1))),
    ...(isOfficialFounder
      ? {
          is_vip: true,
          vip_expires_at: null,
          is_founder: true,
          link_coins: profile.linkCoins,
        }
      : {}),
    profile_completed:
      typeof profile.profileCompleted === 'boolean'
        ? profile.profileCompleted
        : true,
    contact_visibility: toSupabaseVisibility(profile.privacy.contactMode),
    privacy_gifts: profile.privacy.gifts,
    privacy_settings: profile.privacy as unknown as Record<string, unknown>,
    recovery_phone: profile.phone ?? null,
    recovery_email: profile.recoveryEmail ?? null,
    whatsapp_url: profile.whatsappUrl ?? null,
    tiktok_url: profile.tiktokUrl ?? null,
    facebook_url: profile.facebookUrl ?? null,
    is_online: true,
    last_seen: nowIso,
    updated_at: nowIso,
  };

  const fullPayloadWithFrame: Record<string, unknown> = founderFrame
    ? { ...baseFullPayload, founder_frame_style: founderFrame }
    : { ...baseFullPayload };

  const dynamicPayload: Record<string, unknown> = { ...fullPayloadWithFrame };
  let lastError: { code?: string; message?: string } | null = null;

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const { error } = await supabase
      .from('profiles')
      .upsert(dynamicPayload, { onConflict: 'id' });
    if (!error) return true;
    lastError = error;
    if (!isMissingColumnOrSchemaError(error)) {
      return false;
    }
    const missingCol = extractMissingColumnName(error);
    if (!missingCol || missingCol === 'id' || !(missingCol in dynamicPayload)) {
      break;
    }
    delete dynamicPayload[missingCol];
  }

  // Respaldo compatible si el error de esquema no especificó el nombre exacto de columna
  if (isMissingColumnOrSchemaError(lastError)) {
    const legacyFullPayload: SupabaseProfileRow = {
      id: userId,
      email: profile.email ?? null,
      username: safeUsername,
      cod_uid: safeCodUid,
      role: profile.role,
      gender: profile.gender ?? null,
      profile_completed:
        typeof profile.profileCompleted === 'boolean'
          ? profile.profileCompleted
          : true,
      avatar_url: profile.avatarUrl,
      status_text: profile.statusText,
      equipped_rank_id: profile.equippedRankId,
      xp: Math.max(0, Math.floor(profile.xp ?? 0)),
      rank_level: Math.max(1, Math.min(12, Math.floor(profile.rankLevel ?? 1))),
      ...(isOfficialFounder
        ? {
            is_vip: true,
            is_founder: true,
            link_coins: profile.linkCoins,
          }
        : {}),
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
      role: profile.role,
      xp: Math.max(0, Math.floor(profile.xp ?? 0)),
      rank_level: Math.max(1, Math.min(12, Math.floor(profile.rankLevel ?? 1))),
      contact_visibility: toSupabaseVisibility(profile.privacy.contactMode),
      recovery_phone: profile.phone ?? null,
      recovery_email: profile.recoveryEmail ?? null,
      updated_at: nowIso,
    };
    const retryProgress = await supabase
      .from('profiles')
      .upsert(coreWithProgress, { onConflict: 'id' });
    if (!retryProgress.error) {
      await patchOptionalSetupColumns(userId, profile);
      return true;
    }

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
    if (!retryCore.error) {
      await patchOptionalSetupColumns(userId, profile);
      return true;
    }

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
    if (!retryAlt.error) {
      await patchOptionalSetupColumns(userId, profile);
      return true;
    }
    return false;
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
