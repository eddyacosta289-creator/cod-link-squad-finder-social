import { MEDIA_ASSETS } from '../data/assetRegistry';
import { getRankByOrder } from '../data/ranks';
import {
  SupabaseArmoryItemRow,
  SupabaseProfileRow,
  supabase,
} from '../lib/supabase';
import {
  ArmeriaLoadout,
  ArmoryVictoryRecord,
  OtherPlayerProfile,
  UserProfile,
  VictoryHighlight,
} from '../types/codlink';
import { formatRelativeTimeLabel, sanitizeMediaUrl } from './feedService';
import {
  FOUNDER_GAMER_TAG,
  isFounderEmail,
  isFounderGamerTag,
  isVipActive,
  normalizeFounderFrameStyle,
  normalizePlayerGender,
} from './sessionService';

function unwrapJoinedProfile(
  joined: SupabaseProfileRow | SupabaseProfileRow[] | null | undefined
): SupabaseProfileRow | null {
  if (!joined) return null;
  if (Array.isArray(joined)) return joined[0] ?? null;
  return joined;
}

function isSchemaQueryError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST200' ||
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    err.code === '42P01' ||
    /relationship|column .* does not exist|schema cache/i.test(
      err.message ?? ''
    )
  );
}

function mapArmoryRow(
  row: SupabaseArmoryItemRow,
  profilesMap: Record<string, OtherPlayerProfile>
): ArmeriaLoadout | null {
  if (row.item_type === 'victory') return null;
  const weaponName = String(row.weapon_name ?? '').trim();
  const gunsmithCode = String(row.gunsmith_code ?? '').trim();
  if (!weaponName) return null;

  const rowExtra = row as SupabaseArmoryItemRow & {
    class_title?: string | null;
    playstyle_role?: string | null;
  };
  const joined = unwrapJoinedProfile(row.profiles);
  const fallback = profilesMap[row.author_id];
  const rawAuthorName = String(
    joined?.username ||
      joined?.gamer_tag ||
      fallback?.gamerTag ||
      joined?.email?.split('@')[0] ||
      'Operador'
  ).trim();
  const joinedEmail = joined?.email ?? undefined;
  const isFounder = joinedEmail
    ? isFounderEmail(joinedEmail)
    : Boolean(
        joined?.is_founder ||
          fallback?.isFounder ||
          isFounderGamerTag(rawAuthorName)
      );
  const authorName = isFounder ? FOUNDER_GAMER_TAG : rawAuthorName;
  const rankLevel = isFounder
    ? 12
    : typeof joined?.rank_level === 'number' &&
      Number.isFinite(joined.rank_level)
    ? Math.max(1, Math.min(12, Math.floor(joined.rank_level)))
    : fallback?.rankLevel ?? 1;

  const authorVipExpiresAt = isFounder
    ? null
    : joined?.vip_expires_at ?? fallback?.vipExpiresAt ?? null;
  const authorIsVip = isVipActive(
    joined?.is_vip ?? fallback?.isVip,
    authorVipExpiresAt,
    isFounder
  );
  const authorGender =
    normalizePlayerGender(joined?.gender ?? fallback?.gender) ??
    (isFounder ? 'male' : null);

  return {
    id: String(row.id),
    classTitle: rowExtra.class_title
      ? String(rowExtra.class_title).trim()
      : undefined,
    weaponName,
    weaponClass: String(row.weapon_class || 'Personalizada').trim(),
    playstyleRole: rowExtra.playstyle_role
      ? String(rowExtra.playstyle_role).trim()
      : undefined,
    mode: row.mode === 'BR' ? 'BR' : 'MJ',
    gunsmithCode,
    authorId: row.author_id,
    authorName,
    authorAvatar:
      sanitizeMediaUrl(joined?.avatar_url) ||
      fallback?.avatarUrl ||
      MEDIA_ASSETS.avatarGhost,
    authorRankId:
      joined?.equipped_rank_id ||
      fallback?.equippedRankId ||
      getRankByOrder(rankLevel).id,
    authorIsVip,
    authorVipExpiresAt,
    authorGender,
    authorIsFounder: isFounder,
    authorFounderFrameStyle: isFounder
      ? normalizeFounderFrameStyle(
          joined?.founder_frame_style ?? fallback?.founderFrameStyle
        )
      : null,
    imageUrl:
      sanitizeMediaUrl(row.image_url) || MEDIA_ASSETS.feedLoadoutSniper,
    attachments: Array.isArray(row.attachments)
      ? row.attachments.map((a) => String(a))
      : [],
    tacticalNote: String(row.tactical_note ?? '').trim(),
  };
}

export async function fetchArmoryLoadoutsFromSupabase(
  profilesMap: Record<string, OtherPlayerProfile>
): Promise<ArmeriaLoadout[]> {
  try {
    const joinedRes = await supabase
      .from('armory_items')
      .select(
        '*, profiles:author_id(id, email, username, gamer_tag, avatar_url, rank_level, equipped_rank_id, is_vip, vip_expires_at, gender, is_founder)'
      )
      .order('created_at', { ascending: false })
      .limit(100);

    if (!joinedRes.error && Array.isArray(joinedRes.data)) {
      return (joinedRes.data as SupabaseArmoryItemRow[])
        .map((row) => mapArmoryRow(row, profilesMap))
        .filter((item): item is ArmeriaLoadout => Boolean(item));
    }

    if (isSchemaQueryError(joinedRes.error)) {
      const plainRes = await supabase
        .from('armory_items')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (!plainRes.error && Array.isArray(plainRes.data)) {
        return (plainRes.data as SupabaseArmoryItemRow[])
          .map((row) => mapArmoryRow(row, profilesMap))
          .filter((item): item is ArmeriaLoadout => Boolean(item));
      }
    }

    return [];
  } catch {
    return [];
  }
}

export async function createArmoryLoadoutInSupabase(input: {
  profile: UserProfile;
  classTitle?: string;
  weaponName: string;
  weaponClass: string;
  playstyleRole?: string;
  mode: 'MJ' | 'BR';
  gunsmithCode: string;
  imageUrl: string;
  attachments: string[];
  tacticalNote: string;
}): Promise<ArmeriaLoadout> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id;
  if (!authUid) {
    throw new Error('Inicia sesión para guardar clases en la Armería.');
  }

  const safeImageUrl = sanitizeMediaUrl(input.imageUrl);
  const fullPayload = {
    author_id: authUid,
    item_type: 'loadout',
    class_title: input.classTitle?.trim() || null,
    weapon_name: input.weaponName.trim(),
    weapon_class: input.weaponClass.trim() || 'Personalizada',
    playstyle_role: input.playstyleRole?.trim() || null,
    mode: input.mode,
    gunsmith_code: input.gunsmithCode.trim(),
    image_url: safeImageUrl ?? null,
    attachments: input.attachments,
    tactical_note: input.tacticalNote.trim(),
  };

  let inserted: SupabaseArmoryItemRow | null = null;
  const firstRes = await supabase
    .from('armory_items')
    .insert(fullPayload)
    .select(
      '*, profiles:author_id(id, email, username, gamer_tag, avatar_url, rank_level, equipped_rank_id, is_vip, vip_expires_at, gender, is_founder)'
    )
    .single();

  if (!firstRes.error && firstRes.data) {
    inserted = firstRes.data as SupabaseArmoryItemRow;
  } else if (isSchemaQueryError(firstRes.error)) {
    const fallbackRes = await supabase
      .from('armory_items')
      .insert({
        author_id: authUid,
        weapon_name: input.weaponName.trim(),
        weapon_class: input.weaponClass.trim() || 'Personalizada',
        mode: input.mode,
        gunsmith_code: input.gunsmithCode.trim(),
        image_url: safeImageUrl ?? null,
        attachments: input.attachments,
        tactical_note: input.tacticalNote.trim(),
      })
      .select('*')
      .single();

    if (fallbackRes.error || !fallbackRes.data) {
      throw new Error('No se pudo guardar la clase en Supabase.');
    }
    inserted = fallbackRes.data as SupabaseArmoryItemRow;
  } else {
    throw new Error(
      firstRes.error?.message || 'No se pudo guardar la clase en Supabase.'
    );
  }

  const mapped = mapArmoryRow(inserted, {});
  if (mapped) {
    return {
      ...mapped,
      classTitle: mapped.classTitle || input.classTitle?.trim() || undefined,
      playstyleRole:
        mapped.playstyleRole || input.playstyleRole?.trim() || undefined,
    };
  }

  return {
    id: String(inserted.id),
    classTitle: input.classTitle?.trim() || undefined,
    weaponName: input.weaponName.trim(),
    weaponClass: input.weaponClass.trim() || 'Personalizada',
    playstyleRole: input.playstyleRole?.trim() || undefined,
    mode: input.mode,
    gunsmithCode: input.gunsmithCode.trim(),
    authorId: authUid,
    authorName: input.profile.gamerTag,
    authorAvatar: input.profile.avatarUrl,
    authorRankId: input.profile.equippedRankId,
    authorIsVip: isVipActive(
      input.profile.isVip,
      input.profile.vipExpiresAt,
      input.profile.isFounder
    ),
    authorVipExpiresAt: input.profile.vipExpiresAt ?? null,
    authorGender: input.profile.gender ?? null,
    authorIsFounder: Boolean(input.profile.isFounder),
    authorFounderFrameStyle: input.profile.isFounder
      ? normalizeFounderFrameStyle(input.profile.founderFrameStyle)
      : null,
    imageUrl: safeImageUrl || MEDIA_ASSETS.feedLoadoutSniper,
    attachments: input.attachments,
    tacticalNote: input.tacticalNote.trim(),
  };
}

function parseVictoryRowMeta(
  raw: unknown,
  row: SupabaseArmoryItemRow
): VictoryHighlight {
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    return {
      title: obj.title ? String(obj.title).trim() : undefined,
      mode: String(obj.mode ?? (row.mode === 'BR' ? 'Battle Royale Escuadra' : 'Ranked MJ')),
      result: String(obj.result ?? (row.weapon_name || 'Victoria Destacada')),
      kdaOrKills: String(obj.kdaOrKills ?? 'MVP'),
      mapName: String(obj.mapName ?? ''),
      squadName: obj.squadName ? String(obj.squadName).trim() : undefined,
      isMvp: Boolean(obj.isMvp),
    };
  }
  return {
    mode: row.mode === 'BR' ? 'Battle Royale Escuadra' : 'Ranked MJ',
    result: row.weapon_name || 'Victoria Destacada',
    kdaOrKills: 'MVP',
    mapName: '',
    isMvp: false,
  };
}

export async function fetchArmoryVictoriesFromSupabase(
  authorId?: string
): Promise<ArmoryVictoryRecord[]> {
  try {
    let query = supabase
      .from('armory_items')
      .select('*')
      .eq('item_type', 'victory')
      .order('created_at', { ascending: false })
      .limit(50);

    if (authorId) {
      query = query.eq('author_id', authorId);
    }

    const res = await query;
    if (res.error || !Array.isArray(res.data)) {
      return [];
    }

    return (res.data as SupabaseArmoryItemRow[]).map((row) => ({
      id: String(row.id),
      authorId: row.author_id,
      tacticalNote: String(row.tactical_note ?? '').trim(),
      imageUrl: sanitizeMediaUrl(row.image_url),
      victoryMeta: parseVictoryRowMeta(row.victory_meta, row),
      createdAtLabel: formatRelativeTimeLabel(row.created_at),
    }));
  } catch {
    return [];
  }
}

export async function createArmoryVictoryInSupabase(input: {
  tacticalNote: string;
  imageUrl?: string;
  victoryMeta?: VictoryHighlight;
}): Promise<ArmoryVictoryRecord | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id;
  if (!authUid) return null;

  const safeImageUrl = sanitizeMediaUrl(input.imageUrl);
  try {
    const res = await supabase
      .from('armory_items')
      .insert({
        author_id: authUid,
        item_type: 'victory',
        weapon_name: input.victoryMeta?.result || 'Victoria Destacada',
        mode: input.victoryMeta?.mode?.includes('BR') ? 'BR' : 'MJ',
        image_url: safeImageUrl ?? null,
        tactical_note: input.tacticalNote.trim(),
        victory_meta: input.victoryMeta ?? null,
      })
      .select('*')
      .single();

    if (res.error || !res.data) return null;
    const row = res.data as SupabaseArmoryItemRow;
    return {
      id: String(row.id),
      authorId: row.author_id,
      tacticalNote: String(row.tactical_note ?? input.tacticalNote).trim(),
      imageUrl: sanitizeMediaUrl(row.image_url) ?? safeImageUrl,
      victoryMeta: parseVictoryRowMeta(row.victory_meta, row),
      createdAtLabel: formatRelativeTimeLabel(row.created_at),
    };
  } catch {
    return null;
  }
}

export function subscribeToArmoryChanges(
  userId: string,
  onChange: () => void
): () => void {
  if (!userId) return () => {};
  const channel = supabase
    .channel(`codlink-armory-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'armory_items' },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
