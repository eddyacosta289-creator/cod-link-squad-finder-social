import { MEDIA_ASSETS } from '../data/assetRegistry';
import {
  RANKS_CATALOG,
  calculateRankProgress,
  getRankByOrder,
} from '../data/ranks';
import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  SupabaseBlockedUserRow,
  SupabaseFriendshipRow,
  SupabaseProfileRow,
  supabase,
} from '../lib/supabase';
import {
  NormalizedFriendship,
  OtherPlayerProfile,
  PlayerRole,
} from '../types/codlink';
import {
  FOUNDER_COD_UID,
  FOUNDER_GAMER_TAG,
  isFounderEmail,
  isFounderGamerTag,
  isVipActive,
  normalizeCreatorApplicationStatus,
  normalizeCreatorPlatform,
  normalizeFounderFrameStyle,
  normalizePlayerGender,
  sanitizeCreatorPlatformUrl,
  sanitizeSocialProfileUrl,
} from './sessionService';
import { fromSupabaseVisibility } from './storageAdapter';

export interface SocialRealtimeSnapshot {
  onlinePublicPlayers: OtherPlayerProfile[];
  onlineFriends: OtherPlayerProfile[];
  recentRegisteredPlayers: OtherPlayerProfile[];
  acceptedFriendIds: string[];
  outgoingPendingIds: string[];
  incomingPendingIds: string[];
  blockedByMeIds: string[];
  mutuallyBlockedIds: string[];
  blockedReasonsById: Record<string, string>;
  playersById: Record<string, OtherPlayerProfile>;
  friendships: NormalizedFriendship[];
}

export interface OnlinePresenceUser {
  user_id: string;
  username: string;
  avatar_url: string;
  cod_uid: string;
  online_at?: string;
}

const RECENT_LAST_SEEN_MS = 95_000;

export function isRecentlyActiveLastSeen(
  lastSeen?: string | null,
  nowMs = Date.now()
): boolean {
  if (!lastSeen) return false;
  const ts = new Date(lastSeen).getTime();
  if (!Number.isFinite(ts)) return false;
  return nowMs - ts <= RECENT_LAST_SEEN_MS;
}

const VALID_ROLES: PlayerRole[] = [
  'Rusher',
  'Sniper',
  'IGL',
  'Soporte',
  'Flex',
];

function sanitizeRole(raw: string | null | undefined): PlayerRole {
  return VALID_ROLES.includes(raw as PlayerRole)
    ? (raw as PlayerRole)
    : 'Rusher';
}

export const PUBLIC_PROFILE_SAFE_COLUMNS = [
  'id',
  'username',
  'gamer_tag',
  'cod_uid',
  'role',
  'gender',
  'status_text',
  'avatar_url',
  'xp',
  'rank_level',
  'equipped_rank_id',
  'is_vip',
  'vip_expires_at',
  'is_founder',
  'founder_frame_style',
  'is_creator',
  'is_verified_creator',
  'creator_status',
  'creator_platform',
  'creator_display_name',
  'creator_channel_url',
  'creator_bio',
  'whatsapp_url',
  'tiktok_url',
  'facebook_url',
  'is_online',
  'last_seen',
  'created_at',
  'contact_visibility',
  'privacy_gifts',
  'privacy_settings',
].join(', ');

export function isPlaceholderOperatorName(raw?: string | null): boolean {
  const clean = (raw ?? '').trim().toLowerCase();
  return (
    !clean ||
    clean === 'operador' ||
    clean === 'operador en cod link' ||
    clean === 'operador de cod link' ||
    clean === 'usuario'
  );
}

export function pickProfileDisplayName(
  row?: Partial<SupabaseProfileRow> | null
): string {
  if (!row) return 'Operador';
  const candidates = [
    row.gamer_tag,
    row.username,
    row.display_name,
    row.full_name,
    row.handle,
    row.creator_display_name,
    row.email ? row.email.split('@')[0] : null,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const clean = candidate.trim();
      if (clean && !isPlaceholderOperatorName(clean)) {
        return clean;
      }
    }
  }
  return 'Operador';
}

export async function fetchPublicProfilesByIds(
  ids: string[]
): Promise<SupabaseProfileRow[]> {
  const uniqueIds = Array.from(
    new Set(ids.map((id) => (id ?? '').trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) return [];

  // 1. Consulta directa a public.profiles con select('*') para obtener gamer_tag, username, display_name y full_name
  const directFullRes = await supabase
    .from('profiles')
    .select('*')
    .in('id', uniqueIds);
  if (
    !directFullRes.error &&
    Array.isArray(directFullRes.data) &&
    directFullRes.data.length > 0
  ) {
    return directFullRes.data as SupabaseProfileRow[];
  }

  // 2. Respaldo explícito con columnas de nombre en public.profiles
  const nameColsList = [
    'id, gamer_tag, username, display_name, full_name, avatar_url, role, cod_uid, xp, rank_level, equipped_rank_id, is_vip, vip_expires_at, is_founder, is_creator, is_verified_creator, creator_display_name, is_online, last_seen',
    'id, gamer_tag, username, display_name, full_name, avatar_url, role',
    PUBLIC_PROFILE_SAFE_COLUMNS,
  ];
  for (const cols of nameColsList) {
    const colRes = await supabase
      .from('profiles')
      .select(cols)
      .in('id', uniqueIds);
    if (!colRes.error && Array.isArray(colRes.data) && colRes.data.length > 0) {
      return colRes.data as unknown as SupabaseProfileRow[];
    }
    if (colRes.error && !isMissingColumnErr(colRes.error)) {
      break;
    }
  }

  // 3. Respaldo con vista public_profiles si RLS restringe profiles
  const publicViewRes = await supabase
    .from('public_profiles')
    .select('*')
    .in('id', uniqueIds);
  if (!publicViewRes.error && Array.isArray(publicViewRes.data)) {
    return publicViewRes.data as SupabaseProfileRow[];
  }

  return [];
}

export async function fetchPublicProfileById(
  userId: string
): Promise<OtherPlayerProfile | null> {
  const cleanId = (userId ?? '').trim();
  if (!cleanId) return null;

  try {
    // 1. Consulta directa a profiles por id con select('*') para soportar
    //    full_name / display_name / username / handle / gamer_tag sin errores de columna
    const directFullRes = await supabase
      .from('profiles')
      .select('*')
      .eq('id', cleanId)
      .maybeSingle();

    if (!directFullRes.error && directFullRes.data) {
      const mapped = mapSupabaseRowToOtherPlayer(
        directFullRes.data as SupabaseProfileRow
      );
      if (mapped && !isPlaceholderOperatorName(mapped.gamerTag)) {
        return mapped;
      }
    }

    // 2. Respaldo directo con columnas de nombre públicas (si RLS restringe select('*'))
    if (directFullRes.error) {
      const nameOnlyColumns = [
        'id, full_name, display_name, username, handle, gamer_tag, avatar_url, role, cod_uid, xp, rank_level, equipped_rank_id, is_vip, vip_expires_at, is_founder, is_creator, is_verified_creator, creator_display_name, is_online, last_seen',
        'id, full_name, display_name, username, handle, avatar_url, role',
        'id, username, gamer_tag, creator_display_name, avatar_url, role',
      ];
      for (const cols of nameOnlyColumns) {
        const res = await supabase
          .from('profiles')
          .select(cols)
          .eq('id', cleanId)
          .maybeSingle();
        if (!res.error && res.data) {
          const mapped = mapSupabaseRowToOtherPlayer(
            res.data as unknown as SupabaseProfileRow
          );
          if (mapped && !isPlaceholderOperatorName(mapped.gamerTag)) {
            return mapped;
          }
          break;
        }
        if (res.error && !isMissingColumnErr(res.error)) {
          break;
        }
      }
    }

    // 3. Respaldo con vista public_profiles (si RLS limita lectura directa en profiles)
    const publicViewRes = await supabase
      .from('public_profiles')
      .select('*')
      .eq('id', cleanId)
      .maybeSingle();

    if (!publicViewRes.error && publicViewRes.data) {
      const mapped = mapSupabaseRowToOtherPlayer(
        publicViewRes.data as SupabaseProfileRow
      );
      if (mapped && !isPlaceholderOperatorName(mapped.gamerTag)) {
        return mapped;
      }
    }

    // 4. Respaldo con columnas públicas seguras explícitas
    const safeRes = await supabase
      .from('profiles')
      .select(PUBLIC_PROFILE_SAFE_COLUMNS)
      .eq('id', cleanId)
      .maybeSingle();

    if (!safeRes.error && safeRes.data) {
      return mapSupabaseRowToOtherPlayer(
        safeRes.data as unknown as SupabaseProfileRow
      );
    }

    if (!directFullRes.error && directFullRes.data) {
      return mapSupabaseRowToOtherPlayer(
        directFullRes.data as SupabaseProfileRow
      );
    }
    if (!publicViewRes.error && publicViewRes.data) {
      return mapSupabaseRowToOtherPlayer(
        publicViewRes.data as SupabaseProfileRow
      );
    }
  } catch (err) {
    console.warn('[presenceService] Error al cargar perfil por id:', cleanId, err);
    return null;
  }

  return null;
}

async function fetchPublicProfileDirectoryRows(): Promise<{
  data: SupabaseProfileRow[] | null;
  error: { code?: string; message?: string } | null;
}> {
  // 1. Consulta directa a public.profiles para traer gamer_tag, username, display_name y full_name
  const directRes = await supabase
    .from('profiles')
    .select('*')
    .order('last_seen', { ascending: false, nullsFirst: false })
    .limit(300);

  if (!directRes.error && Array.isArray(directRes.data) && directRes.data.length > 0) {
    return {
      data: directRes.data as SupabaseProfileRow[],
      error: null,
    };
  }

  // 2. Respaldo con vista public_profiles
  const viewRes = await supabase
    .from('public_profiles')
    .select('*')
    .order('last_seen', { ascending: false, nullsFirst: false })
    .limit(300);

  if (!viewRes.error && Array.isArray(viewRes.data)) {
    return {
      data: viewRes.data as SupabaseProfileRow[],
      error: null,
    };
  }

  const colRes = await supabase
    .from('profiles')
    .select(PUBLIC_PROFILE_SAFE_COLUMNS)
    .order('last_seen', { ascending: false, nullsFirst: false })
    .limit(300);

  if (!colRes.error && Array.isArray(colRes.data)) {
    return {
      data: colRes.data as unknown as SupabaseProfileRow[],
      error: null,
    };
  }

  return {
    data: null,
    error: colRes.error ?? viewRes.error ?? directRes.error,
  };
}

export function mapSupabaseRowToOtherPlayer(
  row: SupabaseProfileRow
): OtherPlayerProfile | null {
  const id = (row.id ?? '').trim();
  if (!id) return null;
  const rawTag = pickProfileDisplayName(row);
  const isFounder = row.email
    ? isFounderEmail(row.email)
    : Boolean(row.is_founder) || isFounderGamerTag(rawTag);
  const tag = isFounder ? FOUNDER_GAMER_TAG : rawTag;
  const xp = isFounder
    ? Math.max(Number(row.xp ?? 5000), 5000)
    : Math.max(0, Math.floor(Number(row.xp ?? 0)));
  const progress = calculateRankProgress(xp);
  const rankLevel = isFounder
    ? 12
    : typeof row.rank_level === 'number' && Number.isFinite(row.rank_level)
    ? Math.max(1, Math.min(12, Math.floor(row.rank_level)))
    : progress.rankLevel;
  const resolvedRank = getRankByOrder(rankLevel);
  const unlockedRankIds = RANKS_CATALOG.filter((r) => r.order <= rankLevel).map(
    (r) => r.id
  );

  const vipExpiresAt = isFounder ? null : row.vip_expires_at ?? null;
  const activeVip = isVipActive(row.is_vip, vipExpiresAt, isFounder);
  const gender =
    normalizePlayerGender(row.gender) ?? (isFounder ? 'male' : null);

  return {
    id,
    gamerTag: tag,
    codUid: isFounder ? FOUNDER_COD_UID : String(row.cod_uid ?? ''),
    role: sanitizeRole(row.role),
    gender,
    statusText: String(
      row.status_text ||
        (row.is_online
          ? 'Conectado en COD LINK · Disponible'
          : 'Operador de COD LINK')
    ),
    avatarUrl: String(
      row.avatar_url ||
        (isFounder ? MEDIA_ASSETS.avatarValkyrie : MEDIA_ASSETS.avatarGhost)
    ),
    xp,
    rankLevel,
    equippedRankId: String(
      row.equipped_rank_id || (isFounder ? 'rank-12' : resolvedRank.id)
    ),
    unlockedRankIds,
    isVip: activeVip,
    vipExpiresAt,
    isFounder,
    isCreator: Boolean(row.is_creator || row.is_verified_creator),
    isVerifiedCreator: Boolean(row.is_creator || row.is_verified_creator),
    creatorStatus: normalizeCreatorApplicationStatus(
      row.creator_status,
      Boolean(row.is_creator || row.is_verified_creator)
    ),
    creatorPlatform:
      normalizeCreatorPlatform(row.creator_platform) ??
      (typeof row.creator_platform === 'string' && row.creator_platform.trim()
        ? row.creator_platform.trim()
        : undefined),
    creatorDisplayName:
      typeof row.creator_display_name === 'string' &&
      row.creator_display_name.trim()
        ? row.creator_display_name.trim()
        : undefined,
    creatorChannelUrl: (() => {
      const plat = normalizeCreatorPlatform(row.creator_platform);
      if (row.creator_channel_url && plat) {
        return sanitizeCreatorPlatformUrl(plat, row.creator_channel_url);
      }
      if (plat === 'TikTok') return sanitizeSocialProfileUrl('tiktok', row.tiktok_url);
      if (plat === 'Facebook') return sanitizeSocialProfileUrl('facebook', row.facebook_url);
      return undefined;
    })(),
    creatorBio:
      typeof row.creator_bio === 'string' && row.creator_bio.trim()
        ? row.creator_bio.trim()
        : undefined,
    creatorPayoutInfo:
      typeof row.creator_payout_info === 'string' &&
      row.creator_payout_info.trim()
        ? row.creator_payout_info.trim()
        : undefined,
    creatorPaymentMethod:
      typeof row.creator_payment_method === 'string' &&
      row.creator_payment_method.trim()
        ? row.creator_payment_method.trim()
        : undefined,
    whatsappUrl: sanitizeSocialProfileUrl('whatsapp', row.whatsapp_url),
    tiktokUrl: sanitizeSocialProfileUrl('tiktok', row.tiktok_url),
    facebookUrl: sanitizeSocialProfileUrl('facebook', row.facebook_url),
    founderFrameStyle: isFounder
      ? normalizeFounderFrameStyle(row.founder_frame_style)
      : null,
    isOnline: Boolean(row.is_online),
    lastSeen: row.last_seen ?? undefined,
    isBanned: isFounder ? false : Boolean(row.is_banned),
    banReason: isFounder ? null : row.ban_reason ?? null,
    bannedAt: isFounder ? null : row.banned_at ?? null,
    friendsList: [],
    receivedGifts: [],
    privacy: (() => {
      const rawSettings = (row.privacy_settings ?? {}) as Record<string, unknown>;
      const validLevel = (val: unknown): 'todos' | 'amigos' | 'solo_yo' =>
        val === 'amigos' || val === 'solo_yo' ? val : 'todos';
      return {
        badges: validLevel(rawSettings.badges),
        rank: validLevel(rawSettings.rank),
        friends: validLevel(rawSettings.friends),
        wall: validLevel(rawSettings.wall),
        gifts: validLevel(row.privacy_gifts ?? rawSettings.gifts),
        contactMode: fromSupabaseVisibility(row.contact_visibility),
        showCodUidPublic: rawSettings.showCodUidPublic === true,
      };
    })(),
  };
}

function normalizeFriendshipRow(
  row: SupabaseFriendshipRow
): NormalizedFriendship | null {
  const requesterId = (
    row.sender_id ||
    row.requester_id ||
    row.user_id ||
    ''
  ).trim();
  const addresseeId = (
    row.receiver_id ||
    row.addressee_id ||
    row.friend_id ||
    ''
  ).trim();
  if (!requesterId || !addresseeId) return null;
  const status =
    row.status === 'accepted' || row.status === 'blocked'
      ? row.status
      : 'pending';
  return {
    id: String(row.id),
    requesterId,
    addresseeId,
    status,
    updatedAt: row.updated_at ?? row.created_at ?? undefined,
  };
}

function isMissingColumnErr(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    /column .* does not exist|schema cache/i.test(err.message ?? '')
  );
}

function isMissingTableErr(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /relation .* does not exist|could not find the table/i.test(
      err.message ?? ''
    )
  );
}

let friendRequestsTableAvailable: boolean | null = null;

async function insertFriendshipRowWithFallback(params: {
  senderId: string;
  receiverId: string;
  status: 'pending' | 'accepted' | 'blocked';
  nowIso: string;
}): Promise<void> {
  const candidates: Record<string, unknown>[] = [
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      status: params.status,
      created_at: params.nowIso,
      updated_at: params.nowIso,
    },
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      status: params.status,
    },
    {
      requester_id: params.senderId,
      addressee_id: params.receiverId,
      status: params.status,
      created_at: params.nowIso,
      updated_at: params.nowIso,
    },
    {
      user_id: params.senderId,
      friend_id: params.receiverId,
      status: params.status,
    },
  ];

  for (const payload of candidates) {
    const { error } = await supabase.from('friendships').insert(payload);
    if (!error) return;
    if (!isMissingColumnErr(error)) return;
  }
}

export async function updateOnlinePresence(
  userId: string,
  isOnline: boolean,
  options?: { keepalive?: boolean; accessToken?: string }
): Promise<void> {
  if (!userId) return;
  const nowIso = new Date().toISOString();

  if (options?.keepalive && options.accessToken && typeof fetch === 'function') {
    try {
      const cleanBase = SUPABASE_URL.replace(/\/+$/, '');
      fetch(
        `${cleanBase}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`,
        {
          method: 'PATCH',
          keepalive: true,
          headers: {
            'Content-Type': 'application/json',
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${options.accessToken}`,
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({
            is_online: isOnline,
            last_seen: nowIso,
            updated_at: nowIso,
          }),
        }
      ).catch(() => {});
      return;
    } catch {
      // Fallback below
    }
  }

  try {
    await supabase
      .from('profiles')
      .update({
        is_online: isOnline,
        last_seen: nowIso,
        updated_at: nowIso,
      })
      .eq('id', userId);
  } catch {
    // Ignore schema/network errors
  }
}

export async function setCurrentSessionOffline(): Promise<void> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user?.id) return;
    await updateOnlinePresence(session.user.id, false);
  } catch {
    // ignore
  }
}

async function fetchFriendTableRowsForUser(
  table: 'friendships' | 'friend_requests',
  userId: string
): Promise<NormalizedFriendship[]> {
  if (table === 'friend_requests' && friendRequestsTableAvailable === false) {
    return [];
  }
  const columnPairs: Array<[string, string]> = [
    ['sender_id', 'receiver_id'],
    ['requester_id', 'addressee_id'],
    ['user_id', 'friend_id'],
  ];

  try {
    for (const [colA, colB] of columnPairs) {
      const [resA, resB] = await Promise.all([
        supabase.from(table).select('*').eq(colA, userId).limit(300),
        supabase.from(table).select('*').eq(colB, userId).limit(300),
      ]);

      if (
        isMissingTableErr(resA.error) ||
        isMissingTableErr(resB.error)
      ) {
        if (table === 'friend_requests') {
          friendRequestsTableAvailable = false;
        }
        return [];
      }

      if (!resA.error || !resB.error) {
        if (table === 'friend_requests') {
          friendRequestsTableAvailable = true;
        }
        const combined = [
          ...((resA.data as SupabaseFriendshipRow[]) ?? []),
          ...((resB.data as SupabaseFriendshipRow[]) ?? []),
        ];
        const byId = new Map<string, NormalizedFriendship>();
        for (const row of combined) {
          const norm = normalizeFriendshipRow(row);
          if (norm) byId.set(norm.id, norm);
        }
        return Array.from(byId.values());
      }

      if (!isMissingColumnErr(resA.error) && !isMissingColumnErr(resB.error)) {
        return [];
      }
    }

    return [];
  } catch {
    return [];
  }
}

async function fetchFriendshipsForUser(
  userId: string
): Promise<NormalizedFriendship[]> {
  const [fromFriendships, fromFriendRequests] = await Promise.all([
    fetchFriendTableRowsForUser('friendships', userId),
    fetchFriendTableRowsForUser('friend_requests', userId),
  ]);
  if (fromFriendRequests.length === 0) {
    return fromFriendships;
  }
  const merged = new Map<string, NormalizedFriendship>();
  for (const rel of fromFriendRequests) {
    const pairKey = [rel.requesterId, rel.addresseeId].sort().join(':');
    merged.set(pairKey, rel);
  }
  for (const rel of fromFriendships) {
    const pairKey = [rel.requesterId, rel.addresseeId].sort().join(':');
    const existing = merged.get(pairKey);
    if (!existing || rel.status === 'accepted' || rel.status === 'blocked') {
      merged.set(pairKey, rel);
    }
  }
  return Array.from(merged.values());
}

export async function fetchAcceptedFriendsForPlayer(
  targetUserId: string,
  playersById: Record<string, OtherPlayerProfile>
): Promise<{ id: string; gamerTag: string; role: PlayerRole }[]> {
  if (!targetUserId) return [];
  const friendships = await fetchFriendshipsForUser(targetUserId);
  const blockedIds = new Set<string>();
  const acceptedIds = new Set<string>();

  for (const rel of friendships) {
    const otherId =
      rel.requesterId === targetUserId ? rel.addresseeId : rel.requesterId;
    if (!otherId || otherId === targetUserId) continue;
    if (rel.status === 'blocked') {
      blockedIds.add(otherId);
    } else if (rel.status === 'accepted') {
      acceptedIds.add(otherId);
    }
  }

  return Array.from(acceptedIds)
    .filter((id) => !blockedIds.has(id))
    .map((id) => {
      const player = playersById[id];
      return {
        id,
        gamerTag: player?.gamerTag || 'Operador',
        role: player?.role || 'Rusher',
      };
    });
}

export async function fetchSocialRealtimeSnapshot(
  currentUserId: string
): Promise<SocialRealtimeSnapshot> {
  const empty: SocialRealtimeSnapshot = {
    onlinePublicPlayers: [],
    onlineFriends: [],
    recentRegisteredPlayers: [],
    acceptedFriendIds: [],
    outgoingPendingIds: [],
    incomingPendingIds: [],
    blockedByMeIds: [],
    mutuallyBlockedIds: [],
    blockedReasonsById: {},
    playersById: {},
    friendships: [],
  };

  if (!currentUserId) return empty;

  try {
    const [profilesRes, friendships, blockedUsersRes] = await Promise.all([
      fetchPublicProfileDirectoryRows(),
      fetchFriendshipsForUser(currentUserId),
      supabase
        .from('blocked_users')
        .select('*')
        .or(`blocker_id.eq.${currentUserId},blocked_id.eq.${currentUserId}`)
        .limit(300),
    ]);

    const playersById: Record<string, OtherPlayerProfile> = {};
    const profileRows =
      !profilesRes.error && Array.isArray(profilesRes.data)
        ? (profilesRes.data as SupabaseProfileRow[])
        : [];

    for (const row of profileRows) {
      const mapped = mapSupabaseRowToOtherPlayer(row);
      if (mapped) {
        playersById[mapped.id] = mapped;
      }
    }

    const mutuallyBlockedSet = new Set<string>();
    const blockedByMeSet = new Set<string>();
    const blockedReasonsById: Record<string, string> = {};
    const acceptedSet = new Set<string>();
    const outgoingPendingSet = new Set<string>();
    const incomingPendingSet = new Set<string>();

    if (!blockedUsersRes.error && Array.isArray(blockedUsersRes.data)) {
      for (const row of blockedUsersRes.data as SupabaseBlockedUserRow[]) {
        const blockerId = String(row.blocker_id ?? '').trim();
        const blockedId = String(row.blocked_id ?? '').trim();
        if (!blockerId || !blockedId || blockerId === blockedId) continue;

        if (blockerId === currentUserId) {
          if (playersById[blockedId]?.isFounder) continue;
          blockedByMeSet.add(blockedId);
          mutuallyBlockedSet.add(blockedId);
          const cleanReason = String(row.reason ?? '').trim();
          if (cleanReason) {
            blockedReasonsById[blockedId] = cleanReason;
          }
        } else if (blockedId === currentUserId) {
          mutuallyBlockedSet.add(blockerId);
        }
      }
    }

    for (const rel of friendships) {
      const otherId =
        rel.requesterId === currentUserId ? rel.addresseeId : rel.requesterId;
      if (!otherId || otherId === currentUserId) continue;

      if (rel.status === 'blocked') {
        if (rel.requesterId === currentUserId && playersById[otherId]?.isFounder) {
          continue;
        }
        mutuallyBlockedSet.add(otherId);
        if (rel.requesterId === currentUserId) {
          blockedByMeSet.add(otherId);
        }
      }
    }

    for (const rel of friendships) {
      const otherId =
        rel.requesterId === currentUserId ? rel.addresseeId : rel.requesterId;
      if (!otherId || otherId === currentUserId) continue;
      if (mutuallyBlockedSet.has(otherId)) continue;

      if (rel.status === 'accepted') {
        acceptedSet.add(otherId);
      } else if (rel.status === 'pending') {
        if (rel.requesterId === currentUserId) {
          outgoingPendingSet.add(otherId);
        } else {
          incomingPendingSet.add(otherId);
        }
      }
    }

    const nowMs = Date.now();
    const rowTimestampById: Record<string, number> = {};
    for (const row of profileRows) {
      if (!row.id) continue;
      const seenMs = row.last_seen ? new Date(row.last_seen).getTime() : 0;
      const createdMs = row.created_at ? new Date(row.created_at).getTime() : 0;
      rowTimestampById[row.id] = Math.max(
        Number.isFinite(seenMs) ? seenMs : 0,
        Number.isFinite(createdMs) ? createdMs : 0
      );
    }

    const onlinePublicPlayers = Object.values(playersById)
      .filter((p) => {
        if (p.id === currentUserId) return false;
        if (mutuallyBlockedSet.has(p.id)) return false;
        if (!p.isOnline || !isRecentlyActiveLastSeen(p.lastSeen, nowMs)) {
          return false;
        }
        return p.privacy.contactMode !== 'privado';
      })
      .sort((a, b) => a.gamerTag.localeCompare(b.gamerTag, 'es'));

    const onlineFriends = Object.values(playersById)
      .filter((p) => {
        if (p.id === currentUserId) return false;
        if (mutuallyBlockedSet.has(p.id)) return false;
        if (!acceptedSet.has(p.id)) return false;
        return Boolean(p.isOnline) && isRecentlyActiveLastSeen(p.lastSeen, nowMs);
      })
      .sort((a, b) => a.gamerTag.localeCompare(b.gamerTag, 'es'));

    const recentRegisteredPlayers = Object.values(playersById)
      .filter((p) => {
        if (p.id === currentUserId) return false;
        if (mutuallyBlockedSet.has(p.id)) return false;
        return p.privacy.contactMode !== 'privado';
      })
      .sort(
        (a, b) =>
          (rowTimestampById[b.id] ?? 0) - (rowTimestampById[a.id] ?? 0)
      )
      .slice(0, 20);

    return {
      onlinePublicPlayers,
      onlineFriends,
      recentRegisteredPlayers,
      acceptedFriendIds: Array.from(acceptedSet),
      outgoingPendingIds: Array.from(outgoingPendingSet),
      incomingPendingIds: Array.from(incomingPendingSet),
      blockedByMeIds: Array.from(blockedByMeSet),
      mutuallyBlockedIds: Array.from(mutuallyBlockedSet),
      blockedReasonsById,
      playersById,
      friendships,
    };
  } catch {
    return empty;
  }
}

async function findPairFriendshipRows(
  userA: string,
  userB: string
): Promise<NormalizedFriendship[]> {
  const all = await fetchFriendshipsForUser(userA);
  return all.filter(
    (rel) =>
      (rel.requesterId === userA && rel.addresseeId === userB) ||
      (rel.requesterId === userB && rel.addresseeId === userA)
  );
}

export async function sendFriendRequestInSupabase(
  currentUserId: string,
  targetUserId: string
): Promise<{ status: 'pending' | 'accepted' }> {
  if (!currentUserId || !targetUserId || currentUserId === targetUserId) {
    return { status: 'pending' };
  }

  const existing = await findPairFriendshipRows(currentUserId, targetUserId);
  const blocked = existing.find((r) => r.status === 'blocked');
  if (blocked) {
    throw new Error('No puedes enviar solicitud a un usuario bloqueado.');
  }

  const alreadyAccepted = existing.find((r) => r.status === 'accepted');
  if (alreadyAccepted) {
    return { status: 'accepted' };
  }

  const incoming = existing.find(
    (r) => r.requesterId === targetUserId && r.status === 'pending'
  );
  if (incoming) {
    await supabase
      .from('friendships')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', incoming.id);
    return { status: 'accepted' };
  }

  const outgoing = existing.find(
    (r) => r.requesterId === currentUserId && r.status === 'pending'
  );
  if (outgoing) {
    return { status: 'pending' };
  }

  const nowIso = new Date().toISOString();
  await insertFriendshipRowWithFallback({
    senderId: currentUserId,
    receiverId: targetUserId,
    status: 'pending',
    nowIso,
  });

  return { status: 'pending' };
}

export async function acceptFriendRequestInSupabase(
  currentUserId: string,
  targetUserId: string
): Promise<void> {
  if (!currentUserId || !targetUserId) return;
  const existing = await findPairFriendshipRows(currentUserId, targetUserId);
  const pending = existing.find((r) => r.status === 'pending');
  const nowIso = new Date().toISOString();

  if (pending) {
    const { error } = await supabase
      .from('friendships')
      .update({ status: 'accepted', updated_at: nowIso })
      .eq('id', pending.id);
    if (error && isMissingColumnErr(error)) {
      await supabase
        .from('friendships')
        .update({ status: 'accepted' })
        .eq('id', pending.id);
    }
    if (friendRequestsTableAvailable === true) {
      await supabase
        .from('friend_requests')
        .update({ status: 'accepted', updated_at: nowIso })
        .eq('id', pending.id)
        .then(
          () => {},
          () => {}
        );
    }
    return;
  }

  if (!existing.some((r) => r.status === 'accepted')) {
    await insertFriendshipRowWithFallback({
      senderId: currentUserId,
      receiverId: targetUserId,
      status: 'accepted',
      nowIso,
    });
  }
}

export async function removeFriendshipInSupabase(
  currentUserId: string,
  targetUserId: string
): Promise<void> {
  if (!currentUserId || !targetUserId) return;
  const existing = await findPairFriendshipRows(currentUserId, targetUserId);
  for (const rel of existing) {
    if (rel.status !== 'blocked') {
      await supabase.from('friendships').delete().eq('id', rel.id);
      if (friendRequestsTableAvailable === true) {
        await supabase
          .from('friend_requests')
          .delete()
          .eq('id', rel.id)
          .then(
            () => {},
            () => {}
          );
      }
    }
  }
}

export async function blockUserInSupabase(
  currentUserId: string,
  targetUserId: string,
  reason?: string
): Promise<void> {
  if (!currentUserId || !targetUserId || currentUserId === targetUserId) return;

  try {
    const { data: targetRow } = await supabase
      .from('profiles')
      .select('is_founder, username, gamer_tag, email')
      .eq('id', targetUserId)
      .maybeSingle();
    const typedTarget = targetRow as SupabaseProfileRow | null;
    if (
      typedTarget &&
      (typedTarget.is_founder ||
        isFounderEmail(typedTarget.email ?? undefined) ||
        isFounderGamerTag(
          (typedTarget.username || typedTarget.gamer_tag) ?? undefined,
          typedTarget.email ?? undefined
        ))
    ) {
      return;
    }
  } catch {
    // proceed with caller-level protection
  }

  const cleanReason =
    (reason ?? '').trim().slice(0, 200) || 'Comportamiento tóxico o reporte';

  try {
    const existingBlock = await supabase
      .from('blocked_users')
      .select('id')
      .eq('blocker_id', currentUserId)
      .eq('blocked_id', targetUserId)
      .maybeSingle();

    if (existingBlock.data && (existingBlock.data as { id?: string }).id) {
      await supabase
        .from('blocked_users')
        .update({ reason: cleanReason })
        .eq('id', (existingBlock.data as { id: string }).id)
        .then(
          () => {},
          () => {}
        );
    } else {
      const insRes = await supabase.from('blocked_users').insert({
        blocker_id: currentUserId,
        blocked_id: targetUserId,
        reason: cleanReason,
      });
      if (insRes.error && isMissingColumnErr(insRes.error)) {
        await supabase.from('blocked_users').insert({
          blocker_id: currentUserId,
          blocked_id: targetUserId,
        });
      } else if (insRes.error) {
        await supabase.from('blocked_users').upsert(
          {
            blocker_id: currentUserId,
            blocked_id: targetUserId,
            reason: cleanReason,
          },
          { onConflict: 'blocker_id,blocked_id' }
        );
      }
    }
  } catch {
    // ignore if blocked_users table is unavailable in legacy schema
  }

  const existing = await findPairFriendshipRows(currentUserId, targetUserId);
  const nowIso = new Date().toISOString();

  let updatedForwardBlock = false;
  for (const rel of existing) {
    if (rel.requesterId === currentUserId && !updatedForwardBlock) {
      const { error } = await supabase
        .from('friendships')
        .update({ status: 'blocked', updated_at: nowIso })
        .eq('id', rel.id);
      if (!error) {
        updatedForwardBlock = true;
      } else if (isMissingColumnErr(error)) {
        const retry = await supabase
          .from('friendships')
          .update({ status: 'blocked' })
          .eq('id', rel.id);
        if (!retry.error) updatedForwardBlock = true;
      }
    } else {
      await supabase.from('friendships').delete().eq('id', rel.id);
    }
  }

  if (!updatedForwardBlock) {
    await insertFriendshipRowWithFallback({
      senderId: currentUserId,
      receiverId: targetUserId,
      status: 'blocked',
      nowIso,
    });
  }
}

export async function unblockUserInSupabase(
  currentUserId: string,
  targetUserId: string
): Promise<void> {
  if (!currentUserId || !targetUserId) return;

  try {
    await supabase
      .from('blocked_users')
      .delete()
      .eq('blocker_id', currentUserId)
      .eq('blocked_id', targetUserId);
  } catch {
    // ignore if blocked_users table is unavailable
  }

  const existing = await findPairFriendshipRows(currentUserId, targetUserId);
  for (const rel of existing) {
    if (rel.status === 'blocked' && rel.requesterId === currentUserId) {
      await supabase.from('friendships').delete().eq('id', rel.id);
    }
  }
}

export async function searchPlayersInSupabase(
  query: string,
  currentUserId: string
): Promise<OtherPlayerProfile[]> {
  const safeQ = query
    .trim()
    .replace(/[,()%*_\\]/g, '')
    .slice(0, 48);
  if (safeQ.length < 2 || !currentUserId) return [];

  try {
    // Buscar primero en public.profiles por gamer_tag, username, display_name, full_name o cod_uid
    let { data, error } = await supabase
      .from('profiles')
      .select('*')
      .neq('id', currentUserId)
      .or(
        `gamer_tag.ilike.%${safeQ}%,username.ilike.%${safeQ}%,display_name.ilike.%${safeQ}%,full_name.ilike.%${safeQ}%,cod_uid.ilike.%${safeQ}%`
      )
      .limit(25);

    if (error && isMissingColumnErr(error)) {
      const altRes = await supabase
        .from('profiles')
        .select('*')
        .neq('id', currentUserId)
        .or(`gamer_tag.ilike.%${safeQ}%,username.ilike.%${safeQ}%,cod_uid.ilike.%${safeQ}%`)
        .limit(25);
      data = altRes.data;
      error = altRes.error;
    }

    if (error) {
      const pubRes = await supabase
        .from('public_profiles')
        .select('*')
        .neq('id', currentUserId)
        .or(`username.ilike.%${safeQ}%,cod_uid.ilike.%${safeQ}%`)
        .limit(25);
      data = pubRes.data;
      error = pubRes.error;
    }

    if (error) {
      const colRes = await supabase
        .from('profiles')
        .select(PUBLIC_PROFILE_SAFE_COLUMNS)
        .neq('id', currentUserId)
        .or(`username.ilike.%${safeQ}%,cod_uid.ilike.%${safeQ}%`)
        .limit(25);
      data = colRes.data as unknown as typeof data;
      error = colRes.error;
    }

    if (error || !Array.isArray(data)) {
      return [];
    }

    return (data as SupabaseProfileRow[])
      .map(mapSupabaseRowToOtherPlayer)
      .filter((p): p is OtherPlayerProfile => Boolean(p));
  } catch {
    return [];
  }
}

export function subscribeToOnlineUsersPresence(
  currentUser: OnlinePresenceUser,
  onPresenceSync: (usersById: Record<string, OnlinePresenceUser>) => void
): () => void {
  if (!currentUser.user_id) return () => {};

  const channel = supabase.channel('codlink-online-users', {
    config: {
      presence: {
        key: currentUser.user_id,
      },
    },
  });

  const emitSync = () => {
    const state = channel.presenceState<OnlinePresenceUser>();
    const byId: Record<string, OnlinePresenceUser> = {};

    for (const [presenceKey, entries] of Object.entries(state)) {
      if (!Array.isArray(entries) || entries.length === 0) continue;
      const latest = entries[entries.length - 1];
      const uid = (latest?.user_id || presenceKey || '').trim();
      if (!uid) continue;
      byId[uid] = {
        user_id: uid,
        username: String(latest?.username || 'Operador'),
        avatar_url: String(latest?.avatar_url || ''),
        cod_uid: String(latest?.cod_uid || ''),
        online_at: latest?.online_at,
      };
    }

    onPresenceSync(byId);
  };

  channel
    .on('presence', { event: 'sync' }, emitSync)
    .on('presence', { event: 'join' }, emitSync)
    .on('presence', { event: 'leave' }, emitSync)
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        try {
          await channel.track({
            user_id: currentUser.user_id,
            username: currentUser.username,
            avatar_url: currentUser.avatar_url,
            cod_uid: currentUser.cod_uid,
            online_at: new Date().toISOString(),
          });
          emitSync();
        } catch {
          // ignore transient track failure
        }
      }
    });

  return () => {
    channel.untrack().catch(() => {});
    supabase.removeChannel(channel);
  };
}

export function subscribeToSocialPresence(
  currentUserId: string,
  onChange: () => void
): () => void {
  if (!currentUserId) return () => {};

  const rowInvolvesCurrentUser = (raw: unknown): boolean => {
    if (!raw || typeof raw !== 'object') return true;
    const row = raw as Record<string, unknown>;
    const participants = [
      row.sender_id,
      row.receiver_id,
      row.requester_id,
      row.addressee_id,
      row.user_id,
      row.friend_id,
    ]
      .map((v) => (typeof v === 'string' ? v.trim() : ''))
      .filter(Boolean);
    if (participants.length === 0) return true;
    return participants.includes(currentUserId);
  };

  const handleScopedFriendChange = (payload: {
    new?: unknown;
    old?: unknown;
  }) => {
    if (
      rowInvolvesCurrentUser(payload.new) ||
      rowInvolvesCurrentUser(payload.old)
    ) {
      onChange();
    }
  };

  const channel = supabase
    .channel(`codlink-social-${currentUserId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'profiles' },
      () => {
        onChange();
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'friendships' },
      handleScopedFriendChange
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'friendships' },
      handleScopedFriendChange
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'friendships' },
      handleScopedFriendChange
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'friend_requests' },
      handleScopedFriendChange
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'friend_requests' },
      handleScopedFriendChange
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'friend_requests' },
      handleScopedFriendChange
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'blocked_users' },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
