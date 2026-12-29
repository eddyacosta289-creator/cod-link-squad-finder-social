import { MEDIA_ASSETS } from '../data/assetRegistry';
import {
  SupabaseNotificationRow,
  SupabaseProfileRow,
  SupabaseSquadMemberRow,
  SupabaseSquadRequestRow,
  SupabaseSquadRow,
  supabase,
} from '../lib/supabase';
import {
  NotificationItem,
  OtherPlayerProfile,
  SquadJoinMode,
  SquadRequestRecord,
  SquadRequestStatus,
  SquadRequestType,
  TacticalSquad,
  TacticalSquadMember,
  UserProfile,
} from '../types/codlink';
import { formatRelativeTimeLabel } from './feedService';
import {
  fetchPublicProfilesByIds,
  mapSupabaseRowToOtherPlayer,
} from './presenceService';
import { isSupabaseUuid } from './progressionService';
import {
  FOUNDER_EMAIL,
  FOUNDER_GAMER_TAG,
  isStrictFounderAccount,
  isVipActive,
} from './sessionService';

export const TACTICAL_SQUAD_MODES = [
  'BR',
  'MJ',
  'Buscar y Destruir',
  'Torneo',
] as const;

export const TACTICAL_SQUAD_SPECIALTIES = [
  'Rusher',
  'Francotirador',
  'Soporte',
  'Táctico',
] as const;

export const MAX_SQUAD_MEMBERS = 5;
export const MAX_OWNED_SQUADS_PER_USER = 5;

const LOCAL_SQUAD_COVERS_KEY = 'codlink_squad_covers_v1';

function readLocalSquadCovers(): Record<string, string> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_SQUAD_COVERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getLocalSquadCover(squadId: string): string | undefined {
  if (!squadId) return undefined;
  return readLocalSquadCovers()[squadId] || undefined;
}

export function setLocalSquadCover(squadId: string, url?: string): void {
  if (!squadId || typeof window === 'undefined' || !window.localStorage) return;
  try {
    const map = readLocalSquadCovers();
    if (url && url.trim()) {
      map[squadId] = url.trim();
    } else {
      delete map[squadId];
    }
    window.localStorage.setItem(LOCAL_SQUAD_COVERS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function isMissingColumnError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    /column .* does not exist|schema cache/i.test(err.message ?? '')
  );
}

function isMissingTableOrRlsError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST205' ||
    err.code === '42P01' ||
    /relation .* does not exist/i.test(err.message ?? '')
  );
}

function resolveMemberUserId(row: SupabaseSquadMemberRow): string {
  return String(row.user_id || row.member_id || '').trim();
}

function resolveSquadLeaderId(row: SupabaseSquadRow): string {
  return String(
    row.leader_id || row.leader_user_id || row.creator_id || row.created_by || ''
  ).trim();
}

const CLOSED_SQUAD_MARKER_REGEX = /^\[CERRADA(?:\s[^\]]*)?\]\s*/i;

export function isClosedSquadRow(row: SupabaseSquadRow): boolean {
  const rec = row as SupabaseSquadRow & {
    status?: string | null;
    is_active?: boolean | null;
    closed_at?: string | null;
  };
  const status = String(rec.status ?? '').trim().toLowerCase();
  if (
    status === 'closed' ||
    status === 'inactive' ||
    status === 'archived' ||
    status === 'cerrada' ||
    status === 'disuelta'
  ) {
    return true;
  }
  if (rec.is_active === false) return true;
  if (rec.closed_at && String(rec.closed_at).trim() !== '') return true;
  if (CLOSED_SQUAD_MARKER_REGEX.test(String(rec.description ?? ''))) {
    return true;
  }
  return false;
}

function stripClosedSquadMarker(raw?: string | null): string | undefined {
  const clean = String(raw ?? '').replace(CLOSED_SQUAD_MARKER_REGEX, '').trim();
  return clean || undefined;
}

function resolveSquadJoinMode(row: SupabaseSquadRow): SquadJoinMode {
  const raw = String(row.join_mode || '').trim().toLowerCase();
  return raw === 'solicitud' ? 'solicitud' : 'abierta';
}

function parseSpecialtyWithModePrefix(raw: string): {
  embeddedMode?: string;
  cleanSpecialty: string;
} {
  const match = raw.match(/^\[([^\]]{2,24})\]\s*(.*)$/);
  if (match) {
    return {
      embeddedMode: match[1].trim(),
      cleanSpecialty: match[2].trim() || 'Escuadra Táctica',
    };
  }
  return { cleanSpecialty: raw };
}

function resolveSquadSpecialty(row: SupabaseSquadRow): string {
  const raw = String(
    row.specialty || row.tactical_role || row.role || 'Escuadra Táctica'
  ).trim();
  return parseSpecialtyWithModePrefix(raw).cleanSpecialty;
}

function resolveSquadMode(row: SupabaseSquadRow): string {
  const direct = String(row.mode || row.game_mode || '').trim();
  if (direct) return direct;
  const rawSpec = String(
    row.specialty || row.tactical_role || row.role || ''
  ).trim();
  const parsed = parseSpecialtyWithModePrefix(rawSpec);
  if (parsed.embeddedMode) return parsed.embeddedMode;
  const lower = rawSpec.toLowerCase();
  if (lower.includes('battle royale') || /\bbr\b/.test(lower)) return 'BR';
  if (lower.includes('buscar y destruir') || lower.includes('s&d')) {
    return 'Buscar y Destruir';
  }
  if (lower.includes('torneo') || lower.includes('scrim')) {
    return 'Torneo / Scrim';
  }
  if (lower.includes('ranked')) return 'Ranked';
  return 'MJ';
}

async function fetchMissingProfiles(
  userIds: string[],
  knownMap: Record<string, OtherPlayerProfile>
): Promise<Record<string, OtherPlayerProfile>> {
  const missing = userIds.filter((id) => isSupabaseUuid(id) && !knownMap[id]);
  if (missing.length === 0) return knownMap;
  const nextMap = { ...knownMap };
  try {
    const rows = await fetchPublicProfilesByIds(missing);
    for (const row of rows) {
      const mapped = mapSupabaseRowToOtherPlayer(row);
      if (mapped) {
        nextMap[mapped.id] = mapped;
      }
    }
  } catch {
    // ignore
  }
  return nextMap;
}

async function hydrateSquadRows(
  squadRows: SupabaseSquadRow[],
  rawMemberRows: SupabaseSquadMemberRow[],
  playersById: Record<string, OtherPlayerProfile>
): Promise<TacticalSquad[]> {
  if (squadRows.length === 0) return [];

  const referencedIds = new Set<string>();
  for (const s of squadRows) {
    const lid = resolveSquadLeaderId(s);
    if (lid) referencedIds.add(lid);
  }
  for (const m of rawMemberRows) {
    const uid = resolveMemberUserId(m);
    if (uid) referencedIds.add(uid);
  }

  const enrichedMap = await fetchMissingProfiles(
    Array.from(referencedIds),
    playersById
  );

  const membersBySquad = new Map<string, TacticalSquadMember[]>();
  for (const m of rawMemberRows) {
    const uid = resolveMemberUserId(m);
    if (!m.squad_id || !uid) continue;
    const list = membersBySquad.get(m.squad_id) ?? [];
    if (list.some((item) => item.userId === uid)) continue;
    list.push({
      id: String(m.id),
      squadId: String(m.squad_id),
      userId: uid,
      role: m.role === 'leader' ? 'leader' : 'member',
      micOn: Boolean(m.mic_on ?? false),
      audioOn: m.audio_on !== false,
      camOn: Boolean(m.cam_on ?? false),
      joinedAt: m.joined_at ?? m.created_at ?? null,
      profile: enrichedMap[uid],
    });
    membersBySquad.set(m.squad_id, list);
  }

  return squadRows.map((row) => {
    const leaderId = resolveSquadLeaderId(row);
    const members = [...(membersBySquad.get(row.id) ?? [])];
    if (leaderId && !members.some((m) => m.userId === leaderId)) {
      members.unshift({
        id: `leader-${row.id}`,
        squadId: row.id,
        userId: leaderId,
        role: 'leader',
        micOn: false,
        audioOn: true,
        camOn: false,
        joinedAt: row.created_at ?? null,
        profile: enrichedMap[leaderId],
      });
    }
    members.sort((a, b) => {
      if (a.role === 'leader' && b.role !== 'leader') return -1;
      if (b.role === 'leader' && a.role !== 'leader') return 1;
      return 0;
    });
    const parsedMax = Number(row.max_members ?? MAX_SQUAD_MEMBERS);
    const safeMax = Number.isFinite(parsedMax)
      ? Math.max(2, Math.min(MAX_SQUAD_MEMBERS, Math.floor(parsedMax)))
      : MAX_SQUAD_MEMBERS;

    const leaderProfile = enrichedMap[leaderId];
    const resolvedCover =
      (row.cover_image_url && String(row.cover_image_url).trim()) ||
      (row.image_url && String(row.image_url).trim()) ||
      getLocalSquadCover(String(row.id)) ||
      undefined;

    return {
      id: String(row.id),
      name: String(row.name || 'Escuadra Táctica').trim(),
      mode: resolveSquadMode(row),
      specialty: resolveSquadSpecialty(row),
      description: stripClosedSquadMarker(row.description),
      coverImageUrl: resolvedCover,
      leaderId:
        leaderId || members.find((m) => m.role === 'leader')?.userId || '',
      leaderName: leaderProfile?.gamerTag || undefined,
      joinMode: resolveSquadJoinMode(row),
      maxMembers: Math.min(
        MAX_SQUAD_MEMBERS,
        Math.max(safeMax, Math.min(MAX_SQUAD_MEMBERS, members.length))
      ),
      createdAt: row.created_at ?? null,
      members,
    };
  });
}

export async function fetchAllTacticalSquads(
  currentUserId: string,
  playersById: Record<string, OtherPlayerProfile>
): Promise<TacticalSquad[]> {
  if (!isSupabaseUuid(currentUserId)) return [];

  try {
    const squadsRes = await supabase
      .from('squads')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(60);

    if (squadsRes.error || !Array.isArray(squadsRes.data)) {
      return [];
    }

    const squadRows = (squadsRes.data as SupabaseSquadRow[]).filter(
      (r) => !isClosedSquadRow(r)
    );
    if (squadRows.length === 0) return [];

    const allIds = squadRows.map((r) => String(r.id)).filter(Boolean);
    const membersRes = await supabase
      .from('squad_members')
      .select('*')
      .in('squad_id', allIds)
      .order('created_at', { ascending: true });

    const rawMemberRows: SupabaseSquadMemberRow[] =
      !membersRes.error && Array.isArray(membersRes.data)
        ? (membersRes.data as SupabaseSquadMemberRow[])
        : [];

    return await hydrateSquadRows(squadRows, rawMemberRows, playersById);
  } catch {
    return [];
  }
}

export interface SquadHistoryEntry {
  squad: TacticalSquad;
  isClosed: boolean;
  closedAt: string | null;
}

export async function fetchSquadHistoryFromSupabase(
  currentUserId: string,
  playersById: Record<string, OtherPlayerProfile>
): Promise<SquadHistoryEntry[]> {
  if (!isSupabaseUuid(currentUserId)) return [];

  try {
    const squadsRes = await supabase
      .from('squads')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (squadsRes.error || !Array.isArray(squadsRes.data)) {
      return [];
    }

    const squadRows = squadsRes.data as (SupabaseSquadRow & {
      closed_at?: string | null;
    })[];
    if (squadRows.length === 0) return [];

    const allIds = squadRows.map((r) => String(r.id)).filter(Boolean);
    const membersRes = await supabase
      .from('squad_members')
      .select('*')
      .in('squad_id', allIds)
      .order('created_at', { ascending: true });

    const rawMemberRows: SupabaseSquadMemberRow[] =
      !membersRes.error && Array.isArray(membersRes.data)
        ? (membersRes.data as SupabaseSquadMemberRow[])
        : [];

    const hydrated = await hydrateSquadRows(
      squadRows,
      rawMemberRows,
      playersById
    );
    const rawById = new Map(squadRows.map((r) => [String(r.id), r]));

    return hydrated.map((squad) => {
      const raw = rawById.get(squad.id);
      const isClosed = raw ? isClosedSquadRow(raw) : false;
      const closedAt = raw?.closed_at ? String(raw.closed_at) : null;
      return { squad, isClosed, closedAt };
    });
  } catch {
    return [];
  }
}

export async function fetchMyTacticalSquads(
  currentUserId: string,
  playersById: Record<string, OtherPlayerProfile>
): Promise<TacticalSquad[]> {
  if (!isSupabaseUuid(currentUserId)) return [];

  try {
    const squadIds = new Set<string>();

    const memberQueries = await Promise.allSettled([
      supabase
        .from('squad_members')
        .select('squad_id')
        .eq('user_id', currentUserId),
      supabase
        .from('squads')
        .select('*')
        .eq('leader_id', currentUserId),
    ]);

    const directLeaderSquads: SupabaseSquadRow[] = [];

    const memberRes = memberQueries[0];
    if (
      memberRes.status === 'fulfilled' &&
      !memberRes.value.error &&
      Array.isArray(memberRes.value.data)
    ) {
      for (const row of memberRes.value.data as { squad_id?: string | null }[]) {
        if (row.squad_id) squadIds.add(String(row.squad_id));
      }
    } else if (
      memberRes.status === 'fulfilled' &&
      memberRes.value.error &&
      isMissingColumnError(memberRes.value.error)
    ) {
      const alt = await supabase
        .from('squad_members')
        .select('squad_id')
        .eq('member_id', currentUserId);
      if (!alt.error && Array.isArray(alt.data)) {
        for (const row of alt.data as { squad_id?: string | null }[]) {
          if (row.squad_id) squadIds.add(String(row.squad_id));
        }
      }
    }

    const leaderRes = memberQueries[1];
    if (
      leaderRes.status === 'fulfilled' &&
      !leaderRes.value.error &&
      Array.isArray(leaderRes.value.data)
    ) {
      for (const row of leaderRes.value.data as SupabaseSquadRow[]) {
        if (row.id) {
          squadIds.add(String(row.id));
          directLeaderSquads.push(row);
        }
      }
    }

    // También consultar por leader_user_id si existe la columna
    try {
      const byLeaderUserRes = await supabase
        .from('squads')
        .select('*')
        .eq('leader_user_id', currentUserId);
      if (!byLeaderUserRes.error && Array.isArray(byLeaderUserRes.data)) {
        for (const row of byLeaderUserRes.data as SupabaseSquadRow[]) {
          if (row.id && !squadIds.has(String(row.id))) {
            squadIds.add(String(row.id));
            directLeaderSquads.push(row);
          }
        }
      }
    } catch {
      // ignore if column does not exist
    }

    if (squadIds.size === 0) return [];

    const allIds = Array.from(squadIds);

    const [squadsRes, membersRes] = await Promise.all([
      supabase
        .from('squads')
        .select('*')
        .in('id', allIds)
        .order('created_at', { ascending: false }),
      supabase
        .from('squad_members')
        .select('*')
        .in('squad_id', allIds)
        .order('created_at', { ascending: true }),
    ]);

    const squadRows: SupabaseSquadRow[] = (
      !squadsRes.error && Array.isArray(squadsRes.data)
        ? (squadsRes.data as SupabaseSquadRow[])
        : directLeaderSquads
    ).filter((r) => !isClosedSquadRow(r));

    if (squadRows.length === 0) return [];

    const rawMemberRows: SupabaseSquadMemberRow[] =
      !membersRes.error && Array.isArray(membersRes.data)
        ? (membersRes.data as SupabaseSquadMemberRow[])
        : [];

    return await hydrateSquadRows(squadRows, rawMemberRows, playersById);
  } catch {
    return [];
  }
}

export async function createTacticalSquadInSupabase(input: {
  name: string;
  mode?: string;
  maxMembers?: number;
  joinMode?: SquadJoinMode;
  specialty: string;
  description?: string;
  coverImageUrl?: string;
  leaderName?: string;
  currentUser: UserProfile;
}): Promise<{ ok: boolean; squad?: TacticalSquad; errorMessage?: string }> {
  const cleanName = input.name.trim();
  const cleanMode = (input.mode ?? 'BR').trim() || 'BR';
  const cleanSpecialty = input.specialty.trim() || 'Escuadra Ranked';
  const cleanDescription = input.description?.trim() || undefined;
  const cleanCover = input.coverImageUrl?.trim() || undefined;
  const resolvedLeaderName =
    input.leaderName?.trim() || input.currentUser.gamerTag;
  const isFounder = isStrictFounderAccount(input.currentUser);
  const resolvedJoinMode: SquadJoinMode =
    input.joinMode === 'solicitud' ? 'solicitud' : 'abierta';
  const resolvedMaxMembers = Math.max(
    2,
    Math.min(
      MAX_SQUAD_MEMBERS,
      Math.floor(Number(input.maxMembers ?? MAX_SQUAD_MEMBERS) || MAX_SQUAD_MEMBERS)
    )
  );
  const specialtyWithMode = `[${cleanMode}] ${cleanSpecialty}`;

  if (cleanName.length < 2) {
    return {
      ok: false,
      errorMessage: 'Ingresa un nombre válido para la escuadra (mínimo 2 caracteres).',
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id || input.currentUser.id;
  if (!isSupabaseUuid(authUid)) {
    return {
      ok: false,
      errorMessage: 'Inicia sesión con tu cuenta para crear escuadras.',
    };
  }

  // Límite de hasta 5 escuadras administradas por usuario normal (Fundador sin tope estricto)
  if (!isFounder) {
    try {
      const ownedRes = await supabase
        .from('squads')
        .select('id', { count: 'exact', head: true })
        .eq('leader_id', authUid);
      if (
        !ownedRes.error &&
        typeof ownedRes.count === 'number' &&
        ownedRes.count >= MAX_OWNED_SQUADS_PER_USER
      ) {
        return {
          ok: false,
          errorMessage: `Has alcanzado el límite de ${MAX_OWNED_SQUADS_PER_USER} escuadras administradas. Elimina una para crear otra.`,
        };
      }
    } catch {
      // ignore count check failure
    }
  }

  // Detectar columnas reales de public.squads si ya existen registros para enviar solo campos válidos
  let detectedColumns: Set<string> | null = null;
  try {
    const sampleRes = await supabase.from('squads').select('*').limit(1);
    if (
      !sampleRes.error &&
      Array.isArray(sampleRes.data) &&
      sampleRes.data.length > 0 &&
      sampleRes.data[0] &&
      typeof sampleRes.data[0] === 'object'
    ) {
      detectedColumns = new Set(Object.keys(sampleRes.data[0] as Record<string, unknown>));
    }
  } catch {
    // Si falla el sondeo, usar candidatos seguros basados en leader_id (sin created_by)
  }

  const buildSchemaFilteredPayload = (
    cols: Set<string>
  ): Record<string, unknown> => {
    const payload: Record<string, unknown> = { name: cleanName };
    if (cols.has('mode')) payload.mode = cleanMode;
    else if (cols.has('game_mode')) payload.game_mode = cleanMode;

    if (cols.has('specialty')) {
      payload.specialty =
        cols.has('mode') || cols.has('game_mode')
          ? cleanSpecialty
          : specialtyWithMode;
    } else if (cols.has('tactical_role')) {
      payload.tactical_role =
        cols.has('mode') || cols.has('game_mode')
          ? cleanSpecialty
          : specialtyWithMode;
    } else if (cols.has('role')) {
      payload.role =
        cols.has('mode') || cols.has('game_mode')
          ? cleanSpecialty
          : specialtyWithMode;
    }

    if (cols.has('description')) {
      payload.description = cleanDescription ?? null;
    }
    if (cleanCover) {
      if (cols.has('cover_image_url')) payload.cover_image_url = cleanCover;
      else if (cols.has('image_url')) payload.image_url = cleanCover;
    }
    if (cols.has('join_mode')) payload.join_mode = resolvedJoinMode;
    if (cols.has('max_members')) payload.max_members = resolvedMaxMembers;

    // Asignar líder / creador únicamente en las columnas reales existentes
    if (cols.has('leader_id')) payload.leader_id = authUid;
    if (cols.has('leader_user_id')) payload.leader_user_id = authUid;
    if (!cols.has('leader_id') && !cols.has('leader_user_id')) {
      if (cols.has('creator_id')) payload.creator_id = authUid;
      else if (cols.has('created_by')) payload.created_by = authUid;
    }
    return payload;
  };

  // Candidatos seguros basados en leader_id (jamás se envía created_by a ciegas)
  const fallbackCandidates: Record<string, unknown>[] = [
    ...(cleanCover
      ? [
          {
            name: cleanName,
            mode: cleanMode,
            specialty: cleanSpecialty,
            description: cleanDescription ?? null,
            cover_image_url: cleanCover,
            leader_id: authUid,
            join_mode: resolvedJoinMode,
            max_members: resolvedMaxMembers,
          },
          {
            name: cleanName,
            mode: cleanMode,
            specialty: cleanSpecialty,
            description: cleanDescription ?? null,
            image_url: cleanCover,
            leader_id: authUid,
            join_mode: resolvedJoinMode,
            max_members: resolvedMaxMembers,
          },
        ]
      : []),
    {
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      leader_id: authUid,
      join_mode: resolvedJoinMode,
      max_members: resolvedMaxMembers,
    },
    {
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      leader_id: authUid,
      max_members: resolvedMaxMembers,
    },
    {
      name: cleanName,
      game_mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      leader_id: authUid,
      join_mode: resolvedJoinMode,
      max_members: resolvedMaxMembers,
    },
    {
      name: cleanName,
      game_mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      leader_id: authUid,
      max_members: resolvedMaxMembers,
    },
    {
      name: cleanName,
      specialty: specialtyWithMode,
      description: cleanDescription ?? null,
      leader_id: authUid,
      join_mode: resolvedJoinMode,
      max_members: resolvedMaxMembers,
    },
    {
      name: cleanName,
      specialty: specialtyWithMode,
      description: cleanDescription ?? null,
      leader_id: authUid,
      max_members: resolvedMaxMembers,
    },
    {
      name: cleanName,
      specialty: specialtyWithMode,
      leader_id: authUid,
      max_members: resolvedMaxMembers,
    },
    {
      name: cleanName,
      specialty: specialtyWithMode,
      leader_id: authUid,
    },
    {
      name: cleanName,
      tactical_role: specialtyWithMode,
      leader_id: authUid,
    },
    {
      name: cleanName,
      role: specialtyWithMode,
      leader_id: authUid,
    },
    {
      name: cleanName,
      leader_id: authUid,
    },
    // Respaldo adicional si public.squads usa leader_user_id / creator_id / created_by
    {
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      leader_user_id: authUid,
      join_mode: resolvedJoinMode,
      max_members: resolvedMaxMembers,
    },
    {
      name: cleanName,
      specialty: specialtyWithMode,
      description: cleanDescription ?? null,
      leader_user_id: authUid,
    },
    {
      name: cleanName,
      leader_user_id: authUid,
    },
    {
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      creator_id: authUid,
    },
    {
      name: cleanName,
      creator_id: authUid,
    },
    {
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      created_by: authUid,
    },
    {
      name: cleanName,
      created_by: authUid,
    },
  ];

  const payloadCandidates: Record<string, unknown>[] = detectedColumns
    ? [buildSchemaFilteredPayload(detectedColumns), ...fallbackCandidates]
    : fallbackCandidates;

  let createdSquadRow: SupabaseSquadRow | null = null;
  let lastError: { code?: string; message?: string } | null = null;

  for (const payload of payloadCandidates) {
    const res = await supabase
      .from('squads')
      .insert(payload)
      .select('*')
      .single();
    if (!res.error && res.data) {
      createdSquadRow = res.data as SupabaseSquadRow;
      lastError = null;
      break;
    }
    lastError = res.error;
    if (!isMissingColumnError(res.error)) {
      break;
    }
  }

  if (!createdSquadRow) {
    let friendlyError = 'No se pudo guardar la escuadra en Supabase. Intenta nuevamente.';
    if (isMissingTableOrRlsError(lastError)) {
      friendlyError = 'La tabla squads no está disponible en Supabase todavía.';
    } else if (lastError?.code === '42501') {
      friendlyError = 'No tienes permisos para crear escuadras. Verifica tu sesión e intenta de nuevo.';
    } else if (lastError?.code === '23505') {
      friendlyError = 'Ya existe una escuadra con ese nombre. Elige otro nombre distinto.';
    } else if (isMissingColumnError(lastError)) {
      friendlyError =
        'No se pudo guardar la escuadra porque el esquema de la tabla squads en Supabase no coincide con los campos enviados.';
    } else if (lastError?.message) {
      friendlyError = `No se pudo guardar la escuadra: ${lastError.message}`;
    }
    return {
      ok: false,
      errorMessage: friendlyError,
    };
  }

  // Registrar automáticamente al creador como leader en squad_members
  let memberRowId = `leader-${createdSquadRow.id}`;
  const memberPayloads: Record<string, unknown>[] = [
    {
      squad_id: createdSquadRow.id,
      user_id: authUid,
      role: 'leader',
      mic_on: false,
      audio_on: true,
      cam_on: false,
    },
    { squad_id: createdSquadRow.id, user_id: authUid, role: 'leader' },
    { squad_id: createdSquadRow.id, member_id: authUid, role: 'leader' },
  ];

  let memberInserted = false;
  let lastMemberError: { code?: string; message?: string } | null = null;
  for (const memberPayload of memberPayloads) {
    const mRes = await supabase
      .from('squad_members')
      .insert(memberPayload)
      .select('*')
      .maybeSingle();
    if (!mRes.error) {
      memberInserted = true;
      if (mRes.data && (mRes.data as SupabaseSquadMemberRow).id) {
        memberRowId = String((mRes.data as SupabaseSquadMemberRow).id);
      }
      break;
    }
    lastMemberError = mRes.error;
    if (!isMissingColumnError(mRes.error)) {
      break;
    }
  }
  if (!memberInserted && lastMemberError) {
    console.warn(
      '[tacticalSquadService] No se pudo insertar creador en public.squad_members:',
      lastMemberError
    );
  }

  const creatorAsOther: OtherPlayerProfile = {
    id: authUid,
    gamerTag: input.currentUser.gamerTag,
    codUid: input.currentUser.codUid,
    role: input.currentUser.role,
    gender: input.currentUser.gender,
    statusText: input.currentUser.statusText,
    avatarUrl: input.currentUser.avatarUrl,
    equippedRankId: input.currentUser.equippedRankId,
    unlockedRankIds: input.currentUser.unlockedRankIds,
    xp: input.currentUser.xp,
    rankLevel: input.currentUser.rankLevel,
    isVip: isVipActive(
      input.currentUser.isVip,
      input.currentUser.vipExpiresAt,
      input.currentUser.isFounder
    ),
    vipExpiresAt: input.currentUser.vipExpiresAt,
    isFounder: input.currentUser.isFounder,
    founderFrameStyle: input.currentUser.founderFrameStyle,
    isOnline: true,
    friendsList: [],
    receivedGifts: [],
    privacy: input.currentUser.privacy,
  };

  if (cleanCover) {
    setLocalSquadCover(String(createdSquadRow.id), cleanCover);
  }

  return {
    ok: true,
    squad: {
      id: String(createdSquadRow.id),
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription,
      coverImageUrl: cleanCover,
      leaderId: authUid,
      leaderName: resolvedLeaderName,
      joinMode: resolvedJoinMode,
      maxMembers: resolvedMaxMembers,
      createdAt: createdSquadRow.created_at ?? new Date().toISOString(),
      members: [
        {
          id: memberRowId,
          squadId: String(createdSquadRow.id),
          userId: authUid,
          role: 'leader',
          micOn: false,
          audioOn: true,
          camOn: false,
          joinedAt: new Date().toISOString(),
          profile: creatorAsOther,
        },
      ],
    },
  };
}

export async function updateTacticalSquadInSupabase(input: {
  squad: TacticalSquad;
  name: string;
  mode?: string;
  specialty: string;
  maxMembers?: number;
  joinMode?: SquadJoinMode;
  description?: string;
  coverImageUrl?: string | null;
  newLeaderId?: string;
  currentUser: UserProfile;
}): Promise<{ ok: boolean; squad?: TacticalSquad; message: string }> {
  const { squad, currentUser } = input;
  const isFounder = isStrictFounderAccount(currentUser);
  const isLeader = squad.leaderId === currentUser.id;
  if (!isLeader && !isFounder) {
    return {
      ok: false,
      message: 'Solo el líder de la escuadra o el Fundador pueden editarla.',
    };
  }

  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    return {
      ok: false,
      message: 'El nombre de la escuadra debe tener al menos 2 caracteres.',
    };
  }

  const cleanMode = (input.mode ?? squad.mode ?? 'BR').trim() || 'BR';
  const cleanSpecialty = input.specialty.trim() || squad.specialty;
  const cleanDescription =
    input.description !== undefined
      ? input.description.trim() || undefined
      : squad.description;
  const resolvedJoinMode: SquadJoinMode =
    input.joinMode === 'solicitud'
      ? 'solicitud'
      : input.joinMode === 'abierta'
      ? 'abierta'
      : squad.joinMode;
  const resolvedMax = Math.max(
    Math.max(2, Math.min(MAX_SQUAD_MEMBERS, squad.members.length)),
    Math.min(
      MAX_SQUAD_MEMBERS,
      Math.floor(Number(input.maxMembers ?? squad.maxMembers ?? MAX_SQUAD_MEMBERS))
    )
  );
  const resolvedCover =
    input.coverImageUrl === null
      ? undefined
      : input.coverImageUrl !== undefined
      ? input.coverImageUrl.trim() || undefined
      : squad.coverImageUrl;
  const resolvedLeaderId =
    isFounder && input.newLeaderId && input.newLeaderId.trim()
      ? input.newLeaderId.trim()
      : squad.leaderId;
  const specialtyWithMode = `[${cleanMode}] ${cleanSpecialty}`;

  const updateCandidates: Record<string, unknown>[] = [
    {
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      cover_image_url: resolvedCover ?? null,
      join_mode: resolvedJoinMode,
      max_members: resolvedMax,
      leader_id: resolvedLeaderId,
    },
    {
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      image_url: resolvedCover ?? null,
      join_mode: resolvedJoinMode,
      max_members: resolvedMax,
      leader_id: resolvedLeaderId,
    },
    {
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      join_mode: resolvedJoinMode,
      max_members: resolvedMax,
      leader_id: resolvedLeaderId,
    },
    {
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription ?? null,
      max_members: resolvedMax,
    },
    {
      name: cleanName,
      specialty: specialtyWithMode,
      description: cleanDescription ?? null,
    },
    {
      name: cleanName,
      specialty: specialtyWithMode,
    },
  ];

  let lastError: { code?: string; message?: string } | null = null;
  let updated = false;
  for (const payload of updateCandidates) {
    const res = await supabase
      .from('squads')
      .update(payload)
      .eq('id', squad.id);
    if (!res.error) {
      updated = true;
      lastError = null;
      break;
    }
    lastError = res.error;
    if (!isMissingColumnError(res.error)) {
      break;
    }
  }

  if (!updated) {
    return {
      ok: false,
      message:
        lastError?.message || 'No se pudieron guardar los cambios de la escuadra.',
    };
  }

  setLocalSquadCover(squad.id, resolvedCover);

  return {
    ok: true,
    message: `Escuadra "${cleanName}" actualizada correctamente.`,
    squad: {
      ...squad,
      name: cleanName,
      mode: cleanMode,
      specialty: cleanSpecialty,
      description: cleanDescription,
      coverImageUrl: resolvedCover,
      joinMode: resolvedJoinMode,
      maxMembers: resolvedMax,
      leaderId: resolvedLeaderId,
    },
  };
}

export async function joinTacticalSquadInSupabase(input: {
  squad: TacticalSquad;
  currentUser: UserProfile;
}): Promise<{ ok: boolean; message: string }> {
  const { squad, currentUser } = input;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id || currentUser.id;
  if (!isSupabaseUuid(authUid)) {
    return {
      ok: false,
      message: 'Inicia sesión para unirte a una escuadra.',
    };
  }

  if (
    squad.leaderId === authUid ||
    squad.members.some((m) => m.userId === authUid)
  ) {
    return {
      ok: false,
      message: `Ya formas parte de ${squad.name}.`,
    };
  }

  const isFounder = isStrictFounderAccount(currentUser);
  const maxSlots = Math.min(MAX_SQUAD_MEMBERS, squad.maxMembers || MAX_SQUAD_MEMBERS);
  if (squad.members.length >= maxSlots && !isFounder) {
    return {
      ok: false,
      message: `La escuadra ${squad.name} ya está completa (${maxSlots}/${maxSlots}).`,
    };
  }

  // Verificar cupos actuales directamente en Supabase antes de insertar
  try {
    const liveRes = await supabase
      .from('squad_members')
      .select('id, user_id, member_id')
      .eq('squad_id', squad.id);
    if (!liveRes.error && Array.isArray(liveRes.data)) {
      const liveMemberIds = new Set<string>();
      for (const r of liveRes.data as {
        user_id?: string | null;
        member_id?: string | null;
      }[]) {
        const uid = String(r.user_id || r.member_id || '').trim();
        if (uid) liveMemberIds.add(uid);
      }
      if (squad.leaderId) liveMemberIds.add(squad.leaderId);
      if (liveMemberIds.has(authUid)) {
        return {
          ok: false,
          message: `Ya formas parte de ${squad.name}.`,
        };
      }
      if (liveMemberIds.size >= maxSlots && !isFounder) {
        return {
          ok: false,
          message: `Esta escuadra ya alcanzó su límite de ${maxSlots} cupos.`,
        };
      }
    }
  } catch {
    // continuar con validación local
  }

  const memberPayloads: Record<string, unknown>[] = [
    {
      squad_id: squad.id,
      user_id: authUid,
      role: 'member',
      mic_on: false,
      audio_on: true,
      cam_on: false,
    },
    { squad_id: squad.id, user_id: authUid, role: 'member' },
    { squad_id: squad.id, member_id: authUid, role: 'member' },
  ];

  let inserted = false;
  let lastError: { code?: string; message?: string } | null = null;
  for (const payload of memberPayloads) {
    const res = await supabase.from('squad_members').insert(payload);
    if (!res.error) {
      inserted = true;
      break;
    }
    lastError = res.error;
    if (!isMissingColumnError(res.error)) {
      break;
    }
  }

  if (!inserted) {
    return {
      ok: false,
      message:
        lastError?.message || 'No se pudo completar tu ingreso a la escuadra.',
    };
  }

  if (squad.leaderId && squad.leaderId !== authUid) {
    sendNotificationToRecipientsInSupabase({
      recipientIds: [squad.leaderId],
      senderId: authUid,
      type: 'squad_invite',
      title: `${currentUser.gamerTag} se unió a ${squad.name}`,
      message: `${currentUser.gamerTag} ocupó un cupo en tu escuadra "${squad.name}" (${squad.mode || squad.specialty}).`,
      squadId: squad.id,
    }).catch(() => {});
  }

  return {
    ok: true,
    message: `Te uniste a la escuadra "${squad.name}".`,
  };
}

export async function sendNotificationToRecipientsInSupabase(input: {
  recipientIds: string[];
  senderId: string;
  type:
    | 'squad_invite'
    | 'squad_message'
    | 'private_message'
    | 'friend_request'
    | 'reaction'
    | 'comment'
    | 'share'
    | 'gift'
    | 'coins'
    | 'vip_paid'
    | 'vip_gift'
    | 'vip_payment_report'
    | 'purchase_request'
    | 'purchase_status'
    | 'creator_request'
    | 'creator_status';
  title: string;
  message: string;
  squadId?: string;
  postId?: string;
}): Promise<boolean> {
  if (!isSupabaseUuid(input.senderId)) return false;
  const uniqueRecipients = Array.from(
    new Set(
      input.recipientIds.filter(
        (id) => isSupabaseUuid(id) && id !== input.senderId
      )
    )
  );
  if (uniqueRecipients.length === 0) return false;

  const fallbackType =
    input.type === 'vip_payment_report' ||
    input.type === 'purchase_request' ||
    input.type === 'purchase_status'
      ? 'coins'
      : input.type === 'vip_paid' || input.type === 'vip_gift'
      ? 'gift'
      : input.type === 'creator_request'
      ? 'friend_request'
      : input.type === 'share' || input.type === 'creator_status'
      ? 'reaction'
      : input.type;

  const validPostId =
    input.postId && isSupabaseUuid(input.postId) ? input.postId : null;

  let anyInserted = false;
  for (const recipientId of uniqueRecipients) {
    if (recipientId === input.senderId) continue;
    const candidates: Record<string, unknown>[] = [
      {
        user_id: recipientId,
        recipient_id: recipientId,
        sender_id: input.senderId,
        type: input.type,
        category: input.type,
        title: input.title,
        message: input.message,
        squad_id: input.squadId ?? null,
        post_id: validPostId,
        is_read: false,
        read: false,
      },
      {
        user_id: recipientId,
        recipient_id: recipientId,
        sender_id: input.senderId,
        type: input.type,
        title: input.title,
        message: input.message,
        squad_id: input.squadId ?? null,
        post_id: validPostId,
        is_read: false,
        read: false,
      },
      {
        user_id: recipientId,
        recipient_id: recipientId,
        sender_id: input.senderId,
        type: input.type,
        title: input.title,
        message: input.message,
        squad_id: input.squadId ?? null,
        post_id: validPostId,
        read: false,
      },
      {
        user_id: recipientId,
        recipient_id: recipientId,
        sender_id: input.senderId,
        type: input.type,
        title: input.title,
        message: input.message,
        squad_id: input.squadId ?? null,
        is_read: false,
      },
      {
        user_id: recipientId,
        recipient_id: recipientId,
        sender_id: input.senderId,
        type: input.type,
        title: input.title,
        message: input.message,
        squad_id: input.squadId ?? null,
        read: false,
      },
      {
        user_id: recipientId,
        sender_id: input.senderId,
        type: input.type,
        category: input.type,
        title: input.title,
        message: input.message,
        is_read: false,
      },
      {
        user_id: recipientId,
        sender_id: input.senderId,
        type: input.type,
        title: input.title,
        message: input.message,
        squad_id: input.squadId ?? null,
        is_read: false,
      },
      {
        user_id: recipientId,
        sender_id: input.senderId,
        type: input.type,
        title: input.title,
        message: input.message,
        is_read: false,
      },
      {
        user_id: recipientId,
        sender_id: input.senderId,
        category: input.type,
        title: input.title,
        message: input.message,
        is_read: false,
      },
      {
        user_id: recipientId,
        recipient_id: recipientId,
        sender_id: input.senderId,
        subtype: input.type,
        title: input.title,
        body: input.message,
        channel_id: input.squadId ?? null,
        is_read: false,
      },
      {
        user_id: recipientId,
        actor_id: input.senderId,
        type: input.type,
        title: input.title,
        message: input.message,
        squad_id: input.squadId ?? null,
        is_read: false,
      },
      {
        user_id: recipientId,
        actor_id: input.senderId,
        type: input.type,
        title: input.title,
        message: input.message,
        squad_id: input.squadId ?? null,
        read: false,
      },
      {
        user_id: recipientId,
        recipient_id: recipientId,
        sender_id: input.senderId,
        type: fallbackType,
        title: input.title,
        message: input.message,
        is_read: false,
      },
      {
        user_id: recipientId,
        sender_id: input.senderId,
        type: fallbackType,
        title: input.title,
        message: input.message,
        is_read: false,
      },
      {
        user_id: recipientId,
        recipient_id: recipientId,
        sender_id: input.senderId,
        type: fallbackType,
        title: input.title,
        message: input.message,
        read: false,
      },
      {
        user_id: recipientId,
        recipient_id: recipientId,
        sender_id: input.senderId,
        title: input.title,
        message: input.message,
        is_read: false,
      },
      {
        user_id: recipientId,
        sender_id: input.senderId,
        title: input.title,
        message: input.message,
        is_read: false,
      },
      {
        user_id: recipientId,
        sender_id: input.senderId,
        title: input.title,
        message: input.message,
      },
    ];

    for (const payload of candidates) {
      const res = await supabase.from('notifications').insert(payload);
      if (!res.error) {
        anyInserted = true;
        break;
      }
      const isConstraintOrColError =
        isMissingColumnError(res.error) || res.error.code === '23514';
      if (!isConstraintOrColError) break;
    }
  }
  return anyInserted;
}

export async function reportVipPaymentToFounderInSupabase(input: {
  currentUser: UserProfile;
  paymentMethod: 'paypal' | 'binance_qr';
  founderIdHint?: string;
}): Promise<{ ok: boolean; founderId?: string; message: string }> {
  let founderId =
    input.founderIdHint && isSupabaseUuid(input.founderIdHint)
      ? input.founderIdHint
      : '';

  if (!founderId) {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .or(
          `is_founder.eq.true,email.ilike.${FOUNDER_EMAIL},username.ilike.${FOUNDER_GAMER_TAG}`
        )
        .limit(1);
      if (Array.isArray(data) && data[0]?.id && isSupabaseUuid(data[0].id)) {
        founderId = String(data[0].id);
      }
    } catch {
      // ignore lookup fallback error
    }
  }

  const methodLabel =
    input.paymentMethod === 'paypal'
      ? 'PayPal ($10 USD)'
      : 'Binance Pay (10 USDT)';
  const playerIdLabel = input.currentUser.codUid || 'Sin UID';

  if (founderId && founderId !== input.currentUser.id) {
    await sendNotificationToRecipientsInSupabase({
      recipientIds: [founderId],
      senderId: input.currentUser.id,
      type: 'vip_payment_report',
      title: `Comprobante VIP · ${input.currentUser.gamerTag}`,
      message: `${input.currentUser.gamerTag} (COD ID: ${playerIdLabel} · ID Cuenta: ${input.currentUser.id}) reportó pago VIP por ${methodLabel}.`,
    }).catch(() => false);
  }

  return {
    ok: true,
    founderId: founderId || undefined,
    message: `Comprobante VIP reportado al Director Fundador (${FOUNDER_GAMER_TAG}) con tu Gamer Tag ${input.currentUser.gamerTag} e ID ${playerIdLabel}.`,
  };
}

export async function inviteFriendToSquadInSupabase(input: {
  squad: TacticalSquad;
  friend: OtherPlayerProfile;
  currentUser: UserProfile;
}): Promise<{ ok: boolean; message: string }> {
  const { squad, friend, currentUser } = input;
  const isFounder = isStrictFounderAccount(currentUser);

  if (squad.leaderId !== currentUser.id && !isFounder) {
    return {
      ok: false,
      message: 'Solo el líder de la escuadra o el Fundador pueden invitar operadores.',
    };
  }
  if (friend.id === currentUser.id) {
    return {
      ok: false,
      message: 'Ya eres el líder de esta escuadra.',
    };
  }
  if (squad.members.some((m) => m.userId === friend.id)) {
    return {
      ok: false,
      message: `${friend.gamerTag} ya forma parte de esta escuadra.`,
    };
  }
  const maxMembers = squad.maxMembers || MAX_SQUAD_MEMBERS;
  if (squad.members.length >= maxMembers) {
    return {
      ok: false,
      message: `Escuadra completa (${maxMembers}/${maxMembers}).`,
    };
  }

  const memberPayloads: Record<string, unknown>[] = [
    {
      squad_id: squad.id,
      user_id: friend.id,
      role: 'member',
      mic_on: false,
      audio_on: true,
      cam_on: false,
    },
    { squad_id: squad.id, user_id: friend.id, role: 'member' },
    { squad_id: squad.id, member_id: friend.id, role: 'member' },
  ];

  let inserted = false;
  let lastError: { code?: string; message?: string } | null = null;
  for (const payload of memberPayloads) {
    const res = await supabase.from('squad_members').insert(payload);
    if (!res.error) {
      inserted = true;
      break;
    }
    lastError = res.error;
    if (!isMissingColumnError(res.error)) {
      break;
    }
  }

  if (!inserted) {
    return {
      ok: false,
      message:
        lastError?.message || 'No se pudo agregar al operador a la escuadra.',
    };
  }

  // Notificación únicamente al amigo reclutado (recipient_id != sender_id)
  sendNotificationToRecipientsInSupabase({
    recipientIds: [friend.id],
    senderId: currentUser.id,
    type: 'squad_invite',
    title: `${currentUser.gamerTag} te reclutó a ${squad.name}`,
    message: `Fuiste agregado a la escuadra "${squad.name}" (${squad.specialty}). Entra al Chat Táctico de Escuadra.`,
    squadId: squad.id,
  }).catch(() => {});

  return {
    ok: true,
    message: `${friend.gamerTag} fue reclutado a ${squad.name}.`,
  };
}

export async function removeSquadMemberInSupabase(input: {
  squad: TacticalSquad;
  targetUserId: string;
  currentUserId: string;
  isFounder?: boolean;
}): Promise<{ ok: boolean; message: string }> {
  const { squad, targetUserId, currentUserId, isFounder = false } = input;
  const isLeader = squad.leaderId === currentUserId;
  const isSelfLeave = targetUserId === currentUserId;

  if (!isLeader && !isSelfLeave && !isFounder) {
    return {
      ok: false,
      message: 'Solo el líder o el Fundador pueden expulsar miembros de la escuadra.',
    };
  }
  if (targetUserId === squad.leaderId && !isFounder) {
    return {
      ok: false,
      message: 'El líder no puede salir sin disolver la escuadra.',
    };
  }

  let res = await supabase
    .from('squad_members')
    .delete()
    .eq('squad_id', squad.id)
    .eq('user_id', targetUserId);

  if (res.error && isMissingColumnError(res.error)) {
    res = await supabase
      .from('squad_members')
      .delete()
      .eq('squad_id', squad.id)
      .eq('member_id', targetUserId);
  }

  if (res.error) {
    return {
      ok: false,
      message: res.error.message || 'No se pudo actualizar la escuadra.',
    };
  }

  return {
    ok: true,
    message: isSelfLeave
      ? `Saliste de la escuadra ${squad.name}.`
      : 'Operador expulsado de la escuadra.',
  };
}

export async function dissolveTacticalSquadInSupabase(input: {
  squad: TacticalSquad;
  currentUserId: string;
  isFounder?: boolean;
}): Promise<{ ok: boolean; message: string }> {
  const { squad, currentUserId, isFounder = false } = input;
  if (squad.leaderId !== currentUserId && !isFounder) {
    return {
      ok: false,
      message: 'Solo el líder o el Fundador pueden cerrar esta escuadra.',
    };
  }

  // Asegurar que la escuadra y sus miembros queden persistidos en public.squads y public.squad_members
  // (archivamos en lugar de borrar para conservar el historial y poder rearmarla después).
  const nowIso = new Date().toISOString();
  const baseDesc = stripClosedSquadMarker(squad.description);
  const archivedDesc = `[CERRADA]${baseDesc ? ` ${baseDesc}` : ''}`;

  const archiveCandidates: Record<string, unknown>[] = [
    { status: 'closed', is_active: false, closed_at: nowIso },
    { status: 'closed', closed_at: nowIso },
    { status: 'closed' },
    { is_active: false, closed_at: nowIso },
    { is_active: false },
    { closed_at: nowIso },
    { status: 'inactive' },
    { description: archivedDesc },
  ];

  let archived = false;
  let lastError: { code?: string; message?: string } | null = null;
  for (const payload of archiveCandidates) {
    const res = await supabase
      .from('squads')
      .update(payload)
      .eq('id', squad.id);
    if (!res.error) {
      archived = true;
      lastError = null;
      break;
    }
    lastError = res.error;
    if (!isMissingColumnError(res.error) && res.error.code !== '23514') {
      break;
    }
  }

  if (!archived) {
    return {
      ok: false,
      message:
        lastError?.message ||
        'No se pudo cerrar la escuadra en Supabase conservando el historial.',
    };
  }

  setLocalSquadCover(squad.id, undefined);

  return {
    ok: true,
    message: `Escuadra "${squad.name}" cerrada y guardada en tu historial.`,
  };
}

function resolveNotificationSubtypeAndCategory(
  row: SupabaseNotificationRow
): {
  subtype: NotificationItem['subtype'];
  category: NotificationItem['category'];
} {
  const rawType = String(row.type || '').trim().toLowerCase();
  const rawSubtype = String(row.subtype || '').trim().toLowerCase();
  const rawCategory = String(row.category || '').trim().toLowerCase();
  const tokens = [rawCategory, rawType, rawSubtype].filter(Boolean);
  const hasToken = (...expected: string[]) =>
    tokens.some((tok) => expected.includes(tok));

  const squadId = String(row.squad_id || row.channel_id || '').trim();
  const titleLower = String(row.title || '').toLowerCase();
  const bodyLower = String(row.message || row.body || '').toLowerCase();
  const combinedText = `${titleLower} ${bodyLower}`;

  if (
    hasToken('creator_request') ||
    (combinedText.includes('creador') && combinedText.includes('solicitud'))
  ) {
    return { subtype: 'creator_request', category: 'solicitudes' };
  }
  if (hasToken('creator_status')) {
    return { subtype: 'creator_status', category: 'actividad' };
  }
  if (hasToken('purchase_request')) {
    return { subtype: 'purchase_request', category: 'solicitudes' };
  }
  if (hasToken('purchase_status')) {
    return { subtype: 'purchase_status', category: 'actividad' };
  }
  if (hasToken('vip_payment_report')) {
    return { subtype: 'vip_payment_report', category: 'actividad' };
  }
  if (hasToken('vip_paid')) {
    return { subtype: 'vip_paid', category: 'actividad' };
  }
  if (hasToken('vip_gift')) {
    return { subtype: 'vip_gift', category: 'actividad' };
  }
  if (hasToken('squad_invite', 'invitacion_escuadra')) {
    return { subtype: 'squad_invite', category: 'solicitudes' };
  }
  if (
    hasToken('friend_request', 'solicitud_amistad', 'friend_req') ||
    (!squadId &&
      (combinedText.includes('solicitud de amistad') ||
        combinedText.includes('quiere agregarte en cod link') ||
        combinedText.includes('te envió una solicitud de amistad') ||
        combinedText.includes('solicitud aceptada') ||
        combinedText.includes('solicitud rechazada')))
  ) {
    return { subtype: 'friend_request', category: 'solicitudes' };
  }
  if (
    hasToken(
      'private_message',
      'direct_message',
      'dm',
      'mensaje_privado',
      'chat_privado'
    ) ||
    (!squadId &&
      (titleLower.startsWith('nuevo mensaje de ') ||
        titleLower.includes('mensaje privado') ||
        bodyLower.includes('mensaje privado') ||
        bodyLower.includes('nota de voz recibida') ||
        bodyLower.includes('foto o captura recibida')))
  ) {
    return { subtype: 'private_message', category: 'mensajes' };
  }
  if (
    (hasToken('squad_message', 'squad_chat', 'chat_escuadra') &&
      (Boolean(squadId) ||
        titleLower.includes('escribió en ') ||
        bodyLower.includes('chat de escuadra'))) ||
    (Boolean(squadId) &&
      !hasToken('reaction', 'comment', 'share', 'gift', 'coins'))
  ) {
    return { subtype: 'squad_message', category: 'mensajes' };
  }
  if (hasToken('reaction')) {
    return { subtype: 'reaction', category: 'actividad' };
  }
  if (hasToken('comment')) {
    return { subtype: 'comment', category: 'actividad' };
  }
  if (hasToken('share')) {
    return { subtype: 'share', category: 'actividad' };
  }
  if (hasToken('gift')) {
    return { subtype: 'gift', category: 'actividad' };
  }
  if (hasToken('coins')) {
    return { subtype: 'coins', category: 'actividad' };
  }

  return { subtype: 'reaction', category: 'actividad' };
}

export function mapSupabaseNotificationRow(
  row: SupabaseNotificationRow,
  currentUserId: string,
  playersById: Record<string, OtherPlayerProfile>
): NotificationItem | null {
  const recipientId = String(row.recipient_id || '').trim();
  const userId = String(row.user_id || '').trim();
  const targetId = userId || recipientId;
  const senderId = String(row.sender_id || row.actor_id || '').trim();

  if (!targetId || targetId !== currentUserId) return null;
  if (recipientId && recipientId !== currentUserId) return null;
  if (!senderId || senderId === currentUserId) return null;
  if (recipientId && recipientId === senderId) return null;

  const actor = playersById[senderId];
  const squadId = row.squad_id || row.channel_id || undefined;
  const { subtype, category } = resolveNotificationSubtypeAndCategory(row);
  const titleText = String(row.title || 'Notificación de COD LINK');
  const previewText = String(row.message || row.body || '');
  const combinedLower = `${titleText} ${previewText}`.toLowerCase();

  let requestStatus: NotificationItem['requestStatus'];
  if (subtype === 'friend_request') {
    if (combinedLower.includes('solicitud aceptada')) {
      requestStatus = 'accepted';
    } else if (combinedLower.includes('solicitud rechazada')) {
      requestStatus = 'rejected';
    } else {
      requestStatus = 'pending';
    }
  } else if (subtype === 'squad_invite') {
    if (
      combinedLower.includes('solicitud aceptada') ||
      combinedLower.includes('invitación aceptada') ||
      combinedLower.includes('aceptó tu invitación') ||
      combinedLower.includes('te reclutó') ||
      combinedLower.includes('fuiste agregado') ||
      combinedLower.includes('se unió a')
    ) {
      requestStatus = 'accepted';
    } else if (
      combinedLower.includes('solicitud rechazada') ||
      combinedLower.includes('invitación rechazada') ||
      combinedLower.includes('rechazó tu invitación')
    ) {
      requestStatus = 'rejected';
    } else {
      requestStatus = 'pending';
    }
  }

  const isRead =
    Boolean(row.is_read) ||
    Boolean(row.read) ||
    requestStatus === 'accepted' ||
    requestStatus === 'rejected';

  return {
    id: `notif-db-${row.id}`,
    category,
    subtype,
    actorId: senderId,
    actorName: actor?.gamerTag || 'Operador',
    actorAvatar: actor?.avatarUrl || MEDIA_ASSETS.avatarGhost,
    actorIsVip: actor
      ? isVipActive(actor.isVip, actor.vipExpiresAt, actor.isFounder)
      : false,
    actorVipExpiresAt: actor?.vipExpiresAt ?? null,
    actorGender: actor?.gender ?? null,
    actorIsFounder: Boolean(actor?.isFounder),
    actorFounderFrameStyle: actor?.founderFrameStyle ?? null,
    title: titleText,
    preview: previewText,
    createdAtLabel: formatRelativeTimeLabel(row.created_at),
    read: isRead,
    targetPostId: row.post_id ? String(row.post_id) : undefined,
    targetChannelId: squadId ? String(squadId) : undefined,
    targetSquadId: squadId ? String(squadId) : undefined,
    requestStatus,
  };
}

export async function fetchNotificationsFromSupabase(
  currentUserId: string,
  playersById: Record<string, OtherPlayerProfile>
): Promise<NotificationItem[]> {
  if (!isSupabaseUuid(currentUserId)) return [];
  try {
    let res = await supabase
      .from('notifications')
      .select('*')
      .or(`user_id.eq.${currentUserId},recipient_id.eq.${currentUserId}`)
      .order('created_at', { ascending: false })
      .limit(40);

    if (res.error && isMissingColumnError(res.error)) {
      res = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', currentUserId)
        .order('created_at', { ascending: false })
        .limit(40);
    }

    if (res.error && isMissingColumnError(res.error)) {
      res = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', currentUserId)
        .order('created_at', { ascending: false })
        .limit(40);
    }

    if (res.error || !Array.isArray(res.data)) return [];

    const items: NotificationItem[] = [];
    for (const row of res.data as SupabaseNotificationRow[]) {
      const rawSender = String(row.sender_id || row.actor_id || '').trim();
      if (rawSender === currentUserId) continue;
      const mapped = mapSupabaseNotificationRow(row, currentUserId, playersById);
      if (mapped && mapped.actorId !== currentUserId) items.push(mapped);
    }
    return items;
  } catch {
    return [];
  }
}

function extractDbNotificationId(notifId: string): string | null {
  if (!notifId) return null;
  if (
    notifId.startsWith('notif-fr-') ||
    notifId.startsWith('notif-dm-') ||
    notifId.startsWith('notif-sqmsg-') ||
    notifId.startsWith('notif-wallet-') ||
    notifId.startsWith('notif-gift-') ||
    notifId.startsWith('notif-vip-') ||
    notifId.startsWith('notif-confirm-')
  ) {
    return null;
  }
  const cleanId = notifId.startsWith('notif-db-')
    ? notifId.slice('notif-db-'.length)
    : notifId;
  if (!cleanId) return null;
  if (!isSupabaseUuid(cleanId) && !/^\d+$/.test(cleanId)) {
    return null;
  }
  return cleanId;
}

export async function markNotificationReadInSupabase(
  notifId: string,
  extraFields?: { title?: string; message?: string }
): Promise<boolean> {
  const cleanId = extractDbNotificationId(notifId);
  if (!cleanId) return false;

  const extra =
    extraFields && (extraFields.title || extraFields.message)
      ? {
          ...(extraFields.title ? { title: extraFields.title } : {}),
          ...(extraFields.message ? { message: extraFields.message } : {}),
        }
      : {};

  try {
    const resIsRead = await supabase
      .from('notifications')
      .update({ is_read: true, ...extra })
      .eq('id', cleanId);

    if (!resIsRead.error) {
      // Sincroniza también la columna heredada `read` si existe, sin fallar si no existe.
      supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', cleanId)
        .then(
          () => {},
          () => {}
        );
      return true;
    }

    if (isMissingColumnError(resIsRead.error)) {
      const resIsReadOnly = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', cleanId);
      if (!resIsReadOnly.error) return true;

      const resRead = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', cleanId);
      if (!resRead.error) return true;

      console.error(
        '[COD LINK] Error al marcar notificación como leída en Supabase:',
        resRead.error
      );
      return false;
    }

    console.error(
      '[COD LINK] Error al actualizar is_read en notifications:',
      resIsRead.error
    );
    return false;
  } catch (err) {
    console.error(
      '[COD LINK] Excepción al marcar notificación como leída en Supabase:',
      err
    );
    return false;
  }
}

export async function markFriendRequestNotificationsReadInSupabase(
  currentUserId: string,
  senderId: string,
  statusText?: 'Solicitud aceptada' | 'Solicitud rechazada'
): Promise<void> {
  if (!isSupabaseUuid(currentUserId) || !isSupabaseUuid(senderId)) return;
  const updatePayload: Record<string, unknown> = {
    is_read: true,
    ...(statusText ? { title: statusText } : {}),
  };

  try {
    const byUserAndSender = await supabase
      .from('notifications')
      .update(updatePayload)
      .eq('user_id', currentUserId)
      .eq('sender_id', senderId)
      .eq('is_read', false);

    if (byUserAndSender.error) {
      if (isMissingColumnError(byUserAndSender.error)) {
        const fallback = await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('user_id', currentUserId)
          .eq('sender_id', senderId);
        if (fallback.error && !isMissingColumnError(fallback.error)) {
          console.error(
            '[COD LINK] Error al marcar solicitud de amistad como leída (user_id):',
            fallback.error
          );
        }
      } else {
        console.error(
          '[COD LINK] Error al marcar solicitud de amistad como leída:',
          byUserAndSender.error
        );
      }
    }

    const byRecipientAndSender = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', currentUserId)
      .eq('sender_id', senderId)
      .eq('is_read', false);

    if (
      byRecipientAndSender.error &&
      !isMissingColumnError(byRecipientAndSender.error)
    ) {
      console.error(
        '[COD LINK] Error al marcar solicitud de amistad como leída (recipient_id):',
        byRecipientAndSender.error
      );
    }
  } catch (err) {
    console.error(
      '[COD LINK] Excepción al actualizar solicitud de amistad en notifications:',
      err
    );
  }
}

export async function markAllNotificationsReadInSupabase(
  currentUserId: string
): Promise<boolean> {
  if (!isSupabaseUuid(currentUserId)) return false;

  const updateColumnScope = async (
    col: 'user_id' | 'recipient_id'
  ): Promise<boolean> => {
    const resIsRead = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq(col, currentUserId)
      .eq('is_read', false);

    if (!resIsRead.error) {
      supabase
        .from('notifications')
        .update({ read: true })
        .eq(col, currentUserId)
        .eq('read', false)
        .then(
          () => {},
          () => {}
        );
      return true;
    }

    if (isMissingColumnError(resIsRead.error)) {
      const resRead = await supabase
        .from('notifications')
        .update({ read: true })
        .eq(col, currentUserId)
        .eq('read', false);
      if (!resRead.error) return true;
      if (!isMissingColumnError(resRead.error)) {
        console.error(
          `[COD LINK] Error al marcar todas leídas (${col}.read):`,
          resRead.error
        );
      }
      return false;
    }

    console.error(
      `[COD LINK] Error al marcar todas las notificaciones como leídas (${col}):`,
      resIsRead.error
    );
    return false;
  };

  try {
    const [okUser, okRecipient] = await Promise.all([
      updateColumnScope('user_id'),
      updateColumnScope('recipient_id'),
    ]);
    return okUser || okRecipient;
  } catch (err) {
    console.error(
      '[COD LINK] Excepción al marcar todas las notificaciones como leídas:',
      err
    );
    return false;
  }
}

export async function deleteNotificationInSupabase(
  notifId: string,
  currentUserId: string
): Promise<{ ok: boolean; errorMessage?: string }> {
  const cleanId = extractDbNotificationId(notifId);
  if (!cleanId) {
    // Notificación sintética/local (no existe como fila en public.notifications)
    return { ok: true };
  }
  if (!isSupabaseUuid(currentUserId)) {
    return {
      ok: false,
      errorMessage: 'Sesión inválida para eliminar la notificación.',
    };
  }

  const tryDeleteByOwnerCol = async (
    col: 'user_id' | 'recipient_id'
  ): Promise<{ ok: boolean; skipped?: boolean; deleted?: boolean; error?: string }> => {
    const res = await supabase
      .from('notifications')
      .delete()
      .eq('id', cleanId)
      .eq(col, currentUserId)
      .select('id');

    if (res.error) {
      if (isMissingColumnError(res.error)) {
        return { ok: true, skipped: true, deleted: false };
      }
      return { ok: false, error: res.error.message };
    }
    return { ok: true, deleted: Array.isArray(res.data) && res.data.length > 0 };
  };

  try {
    const rUser = await tryDeleteByOwnerCol('user_id');
    const rRec = rUser.deleted ? { ok: true, deleted: false } : await tryDeleteByOwnerCol('recipient_id');

    if (!rUser.ok && !rRec.ok) {
      return {
        ok: false,
        errorMessage:
          rUser.error ||
          rRec.error ||
          'No se pudo eliminar la notificación en Supabase.',
      };
    }

    if (rUser.error && !rUser.skipped && !rRec.deleted) {
      return { ok: false, errorMessage: rUser.error };
    }
    if (rRec.error && !rRec.skipped && !rUser.deleted) {
      return { ok: false, errorMessage: rRec.error };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error inesperado al eliminar la notificación.',
    };
  }
}

export async function deleteAllNotificationsInSupabase(
  currentUserId: string
): Promise<{ ok: boolean; errorMessage?: string }> {
  if (!isSupabaseUuid(currentUserId)) {
    return {
      ok: false,
      errorMessage: 'Sesión inválida para limpiar las notificaciones.',
    };
  }

  const tryDeleteScope = async (
    col: 'user_id' | 'recipient_id'
  ): Promise<{ ok: boolean; skipped?: boolean; error?: string }> => {
    const res = await supabase
      .from('notifications')
      .delete()
      .eq(col, currentUserId);

    if (res.error) {
      if (isMissingColumnError(res.error)) {
        return { ok: true, skipped: true };
      }
      return { ok: false, error: res.error.message };
    }
    return { ok: true };
  };

  try {
    const [rUser, rRec] = await Promise.all([
      tryDeleteScope('user_id'),
      tryDeleteScope('recipient_id'),
    ]);

    if (!rUser.ok && !rRec.ok) {
      return {
        ok: false,
        errorMessage:
          rUser.error ||
          rRec.error ||
          'No se pudieron eliminar las notificaciones en Supabase.',
      };
    }
    if (!rUser.ok && !rUser.skipped) {
      return { ok: false, errorMessage: rUser.error };
    }
    if (!rRec.ok && !rRec.skipped) {
      return { ok: false, errorMessage: rRec.error };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error inesperado al limpiar las notificaciones.',
    };
  }
}

export function subscribeToTacticalSquads(
  currentUserId: string,
  onChange: () => void
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};
  const channel = supabase
    .channel(`codlink-tactical-squads-${currentUserId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'squads' },
      () => onChange()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'squad_members' },
      () => onChange()
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export function subscribeToNotificationsTable(
  currentUserId: string,
  onInsert: (row: SupabaseNotificationRow) => void,
  onUpdate?: (row: SupabaseNotificationRow) => void,
  onDelete?: (deletedId: string) => void
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};
  const seenRowIds = new Set<string>();

  const matchesRecipientGuard = (
    row: SupabaseNotificationRow | undefined,
    allowMissingSenderOnUpdate = false
  ): row is SupabaseNotificationRow => {
    if (!row) return false;
    const userId = String(row.user_id || '').trim();
    const recipientId = String(row.recipient_id || '').trim();
    const targetId = userId || recipientId;
    const senderId = String(row.sender_id || row.actor_id || '').trim();

    if (!targetId || targetId !== currentUserId) return false;
    if (recipientId && recipientId !== currentUserId) return false;
    if (senderId === currentUserId) return false;
    if (!allowMissingSenderOnUpdate && !senderId) return false;
    if (recipientId && senderId && recipientId === senderId) return false;
    return true;
  };

  const handleInsert = (payload: { new?: unknown }) => {
    const row = payload.new as SupabaseNotificationRow | undefined;
    if (!matchesRecipientGuard(row, false)) return;

    const rawId = row.id ? String(row.id) : '';
    if (rawId && seenRowIds.has(rawId)) return;
    if (rawId) {
      seenRowIds.add(rawId);
      if (seenRowIds.size > 300) {
        const first = seenRowIds.values().next().value;
        if (first) seenRowIds.delete(first);
      }
    }
    onInsert(row);
  };

  const handleUpdate = (payload: { new?: unknown }) => {
    const row = payload.new as SupabaseNotificationRow | undefined;
    if (!matchesRecipientGuard(row, true)) return;
    onUpdate?.(row);
  };

  const handleDelete = (payload: { old?: unknown }) => {
    const oldRow = payload.old as Partial<SupabaseNotificationRow> | undefined;
    if (oldRow?.id) {
      onDelete?.(String(oldRow.id));
    }
  };

  const channel = supabase
    .channel(`codlink-notifications-${currentUserId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${currentUserId}`,
      },
      handleInsert
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${currentUserId}`,
      },
      handleUpdate
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `recipient_id=eq.${currentUserId}`,
      },
      handleInsert
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'notifications',
        filter: `recipient_id=eq.${currentUserId}`,
      },
      handleUpdate
    )
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'notifications',
      },
      handleDelete
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export async function updateSquadMemberMediaStateInSupabase(input: {
  squadId: string;
  userId: string;
  micOn?: boolean;
  audioOn?: boolean;
  camOn?: boolean;
}): Promise<void> {
  if (!input.squadId || !isSupabaseUuid(input.userId)) return;

  const updatePayload: Record<string, boolean> = {};
  if (typeof input.micOn === 'boolean') updatePayload.mic_on = input.micOn;
  if (typeof input.audioOn === 'boolean') updatePayload.audio_on = input.audioOn;
  if (typeof input.camOn === 'boolean') updatePayload.cam_on = input.camOn;
  if (Object.keys(updatePayload).length === 0) return;

  try {
    const res1 = await supabase
      .from('squad_members')
      .update(updatePayload)
      .eq('squad_id', input.squadId)
      .eq('user_id', input.userId);

    if (res1.error && isMissingColumnError(res1.error)) {
      await supabase
        .from('squad_members')
        .update(updatePayload)
        .eq('squad_id', input.squadId)
        .eq('member_id', input.userId);
    }
  } catch {
    // ignore if columns aren't created yet; RTC broadcast keeps live UI in sync
  }
}

export async function checkUsersBlockedForCall(
  currentUserId: string,
  peerId: string
): Promise<boolean> {
  if (!isSupabaseUuid(currentUserId) || !isSupabaseUuid(peerId)) return false;
  try {
    const [blockedRes, friendRes] = await Promise.all([
      supabase
        .from('blocked_users')
        .select('blocker_id, blocked_id')
        .or(
          `and(blocker_id.eq.${currentUserId},blocked_id.eq.${peerId}),and(blocker_id.eq.${peerId},blocked_id.eq.${currentUserId})`
        )
        .limit(1),
      supabase
        .from('friendships')
        .select('status')
        .or(
          `and(requester_id.eq.${currentUserId},addressee_id.eq.${peerId}),and(requester_id.eq.${peerId},addressee_id.eq.${currentUserId})`
        )
        .eq('status', 'blocked')
        .limit(1),
    ]);

    if (!blockedRes.error && Array.isArray(blockedRes.data) && blockedRes.data.length > 0) {
      return true;
    }
    if (!friendRes.error && Array.isArray(friendRes.data) && friendRes.data.length > 0) {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

function normalizeSquadRequestType(raw?: string | null): SquadRequestType {
  const val = String(raw || '').trim().toLowerCase();
  return val === 'invitacion' || val === 'invitation' || val === 'invite'
    ? 'invitacion'
    : 'solicitud';
}

function normalizeSquadRequestStatus(raw?: string | null): SquadRequestStatus {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'aceptada' || val === 'accepted' || val === 'aprobada') {
    return 'aceptada';
  }
  if (val === 'rechazada' || val === 'rejected' || val === 'cancelada') {
    return 'rechazada';
  }
  return 'pendiente';
}

export async function fetchSquadRequestsForUser(
  currentUserId: string,
  playersById: Record<string, OtherPlayerProfile>,
  leaderSquadIds: string[] = []
): Promise<SquadRequestRecord[]> {
  if (!isSupabaseUuid(currentUserId)) return [];

  try {
    const collectedRows = new Map<string, SupabaseSquadRequestRow>();
    const queries: Promise<void>[] = [];

    queries.push(
      (async () => {
        const res = await supabase
          .from('squad_requests')
          .select('*')
          .eq('user_id', currentUserId)
          .order('created_at', { ascending: false })
          .limit(100);
        if (!res.error && Array.isArray(res.data)) {
          for (const row of res.data as SupabaseSquadRequestRow[]) {
            if (row.id) collectedRows.set(String(row.id), row);
          }
        }
      })()
    );

    if (leaderSquadIds.length > 0) {
      queries.push(
        (async () => {
          const res = await supabase
            .from('squad_requests')
            .select('*')
            .in('squad_id', leaderSquadIds)
            .order('created_at', { ascending: false })
            .limit(150);
          if (!res.error && Array.isArray(res.data)) {
            for (const row of res.data as SupabaseSquadRequestRow[]) {
              if (row.id) collectedRows.set(String(row.id), row);
            }
          }
        })()
      );
    }

    queries.push(
      (async () => {
        const res = await supabase
          .from('squad_requests')
          .select('*')
          .eq('leader_user_id', currentUserId)
          .order('created_at', { ascending: false })
          .limit(150);
        if (!res.error && Array.isArray(res.data)) {
          for (const row of res.data as SupabaseSquadRequestRow[]) {
            if (row.id) collectedRows.set(String(row.id), row);
          }
        }
      })()
    );

    await Promise.allSettled(queries);

    const rows = Array.from(collectedRows.values());
    if (rows.length === 0) return [];

    const neededProfileIds = Array.from(
      new Set(
        rows
          .flatMap((r) => [
            String(r.user_id || r.requester_id || r.target_user_id || '').trim(),
            String(r.leader_user_id || r.sender_id || '').trim(),
          ])
          .filter((id) => isSupabaseUuid(id))
      )
    );
    const enriched = await fetchMissingProfiles(neededProfileIds, playersById);

    return rows
      .map((row): SquadRequestRecord | null => {
        const uid = String(
          row.user_id || row.requester_id || row.target_user_id || ''
        ).trim();
        if (!row.squad_id || !uid) return null;
        const lid = String(row.leader_user_id || row.sender_id || '').trim();
        return {
          id: String(row.id),
          squadId: String(row.squad_id),
          userId: uid,
          leaderUserId: lid || undefined,
          requestType: normalizeSquadRequestType(row.request_type),
          status: normalizeSquadRequestStatus(row.status),
          createdAt: row.created_at ?? null,
          createdAtLabel: row.created_at
            ? formatRelativeTimeLabel(row.created_at)
            : 'Ahora mismo',
          userProfile: enriched[uid],
        };
      })
      .filter((item): item is SquadRequestRecord => item !== null)
      .sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
  } catch {
    return [];
  }
}

export async function createSquadJoinRequestInSupabase(input: {
  squad: TacticalSquad;
  currentUser: UserProfile;
}): Promise<{ ok: boolean; message: string; request?: SquadRequestRecord }> {
  const { squad, currentUser } = input;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id || currentUser.id;
  if (!isSupabaseUuid(authUid)) {
    return {
      ok: false,
      message: 'Inicia sesión para enviar solicitudes a escuadras.',
    };
  }

  if (
    squad.leaderId === authUid ||
    squad.members.some((m) => m.userId === authUid)
  ) {
    return {
      ok: false,
      message: `Ya formas parte de ${squad.name}.`,
    };
  }

  const maxSlots = Math.min(MAX_SQUAD_MEMBERS, squad.maxMembers || MAX_SQUAD_MEMBERS);
  if (squad.members.length >= maxSlots) {
    return {
      ok: false,
      message: `La escuadra ${squad.name} ya está completa (${maxSlots}/${maxSlots}).`,
    };
  }

  try {
    const existingRes = await supabase
      .from('squad_requests')
      .select('id, status')
      .eq('squad_id', squad.id)
      .eq('user_id', authUid)
      .eq('status', 'pendiente')
      .limit(1);
    if (!existingRes.error && Array.isArray(existingRes.data) && existingRes.data.length > 0) {
      return {
        ok: true,
        message: `Ya enviaste una solicitud pendiente a "${squad.name}".`,
      };
    }
  } catch {
    // ignore duplicate pre-check failure
  }

  const payloadCandidates: Record<string, unknown>[] = [
    {
      squad_id: squad.id,
      user_id: authUid,
      leader_user_id: squad.leaderId || null,
      request_type: 'solicitud',
      status: 'pendiente',
    },
    {
      squad_id: squad.id,
      user_id: authUid,
      request_type: 'solicitud',
      status: 'pendiente',
    },
  ];

  let insertedRow: SupabaseSquadRequestRow | null = null;
  let lastError: { code?: string; message?: string } | null = null;

  for (const payload of payloadCandidates) {
    const res = await supabase
      .from('squad_requests')
      .insert(payload)
      .select('*')
      .maybeSingle();
    if (!res.error) {
      insertedRow = (res.data as SupabaseSquadRequestRow) ?? null;
      lastError = null;
      break;
    }
    lastError = res.error;
    if (!isMissingColumnError(res.error)) {
      break;
    }
  }

  if (lastError) {
    return {
      ok: false,
      message:
        lastError.message || 'No se pudo enviar la solicitud a la escuadra.',
    };
  }

  if (squad.leaderId && squad.leaderId !== authUid) {
    sendNotificationToRecipientsInSupabase({
      recipientIds: [squad.leaderId],
      senderId: authUid,
      type: 'squad_invite',
      title: `${currentUser.gamerTag} pidió unirse a ${squad.name}`,
      message: `${currentUser.gamerTag} envió una solicitud para ingresar a tu escuadra "${squad.name}".`,
      squadId: squad.id,
    }).catch(() => {});
  }

  return {
    ok: true,
    message: `Solicitud enviada al líder de "${squad.name}".`,
    request: {
      id: String(insertedRow?.id || `sqreq-${Date.now()}`),
      squadId: squad.id,
      userId: authUid,
      leaderUserId: squad.leaderId || undefined,
      requestType: 'solicitud',
      status: 'pendiente',
      createdAt: insertedRow?.created_at ?? new Date().toISOString(),
      createdAtLabel: 'Ahora mismo',
    },
  };
}

export async function sendSquadInvitationInSupabase(input: {
  squad: TacticalSquad;
  targetPlayer: OtherPlayerProfile;
  currentUser: UserProfile;
}): Promise<{ ok: boolean; message: string; request?: SquadRequestRecord }> {
  const { squad, targetPlayer, currentUser } = input;
  const isFounder = isStrictFounderAccount(currentUser);
  if (squad.leaderId !== currentUser.id && !isFounder) {
    return {
      ok: false,
      message: 'Solo el dueño de la escuadra o el Fundador pueden invitar jugadores.',
    };
  }
  if (targetPlayer.id === currentUser.id) {
    return {
      ok: false,
      message: 'Ya eres el dueño de esta escuadra.',
    };
  }
  if (squad.members.some((m) => m.userId === targetPlayer.id)) {
    return {
      ok: false,
      message: `${targetPlayer.gamerTag} ya pertenece a esta escuadra.`,
    };
  }
  const maxSlots = Math.min(MAX_SQUAD_MEMBERS, squad.maxMembers || MAX_SQUAD_MEMBERS);
  if (squad.members.length >= maxSlots && !isFounder) {
    return {
      ok: false,
      message: `La escuadra ya está completa (${maxSlots}/${maxSlots}).`,
    };
  }

  try {
    const existingRes = await supabase
      .from('squad_requests')
      .select('id')
      .eq('squad_id', squad.id)
      .eq('user_id', targetPlayer.id)
      .eq('request_type', 'invitacion')
      .eq('status', 'pendiente')
      .limit(1);
    if (!existingRes.error && Array.isArray(existingRes.data) && existingRes.data.length > 0) {
      return {
        ok: true,
        message: `${targetPlayer.gamerTag} ya tiene una invitación pendiente a ${squad.name}.`,
      };
    }
  } catch {
    // ignore duplicate check error
  }

  const payloadCandidates: Record<string, unknown>[] = [
    {
      squad_id: squad.id,
      user_id: targetPlayer.id,
      leader_user_id: currentUser.id,
      request_type: 'invitacion',
      status: 'pendiente',
    },
    {
      squad_id: squad.id,
      user_id: targetPlayer.id,
      request_type: 'invitacion',
      status: 'pendiente',
    },
  ];

  let insertedRow: SupabaseSquadRequestRow | null = null;
  let lastError: { code?: string; message?: string } | null = null;

  for (const payload of payloadCandidates) {
    const res = await supabase
      .from('squad_requests')
      .insert(payload)
      .select('*')
      .maybeSingle();
    if (!res.error) {
      insertedRow = (res.data as SupabaseSquadRequestRow) ?? null;
      lastError = null;
      break;
    }
    lastError = res.error;
    if (!isMissingColumnError(res.error)) {
      break;
    }
  }

  if (lastError) {
    return {
      ok: false,
      message:
        lastError.message || 'No se pudo enviar la invitación al jugador.',
    };
  }

  // Notificación exclusiva al usuario invitado (nunca al mismo remitente)
  if (targetPlayer.id && targetPlayer.id !== currentUser.id) {
    sendNotificationToRecipientsInSupabase({
      recipientIds: [targetPlayer.id],
      senderId: currentUser.id,
      type: 'squad_invite',
      title: `Invitación a la escuadra ${squad.name}`,
      message: `${currentUser.gamerTag} te envió una invitación para unirte a la escuadra "${squad.name}" (${squad.mode || squad.specialty}).`,
      squadId: squad.id,
    }).catch(() => {});
  }

  return {
    ok: true,
    message: `Invitación enviada a ${targetPlayer.gamerTag}.`,
    request: {
      id: String(insertedRow?.id || `sqinv-${Date.now()}`),
      squadId: squad.id,
      userId: targetPlayer.id,
      leaderUserId: currentUser.id,
      requestType: 'invitacion',
      status: 'pendiente',
      createdAt: insertedRow?.created_at ?? new Date().toISOString(),
      createdAtLabel: 'Ahora mismo',
      userProfile: targetPlayer,
    },
  };
}

export async function respondToSquadRequestInSupabase(input: {
  request: SquadRequestRecord;
  squad: TacticalSquad;
  decision: 'aceptada' | 'rechazada';
  currentUser: UserProfile;
}): Promise<{ ok: boolean; message: string }> {
  const { request, squad, decision, currentUser } = input;
  const isFounder = isStrictFounderAccount(currentUser);
  const isLeader = squad.leaderId === currentUser.id;
  const isTargetUser = request.userId === currentUser.id;

  if (request.requestType === 'solicitud' && !isLeader && !isFounder) {
    return {
      ok: false,
      message: 'Solo el dueño de la escuadra o el Fundador pueden aprobar o rechazar solicitudes.',
    };
  }
  if (request.requestType === 'invitacion' && !isTargetUser && !isLeader && !isFounder) {
    return {
      ok: false,
      message: 'No tienes permiso para responder esta invitación.',
    };
  }

  if (decision === 'aceptada') {
    const maxSlots = Math.min(MAX_SQUAD_MEMBERS, squad.maxMembers || MAX_SQUAD_MEMBERS);
    let alreadyMember =
      squad.leaderId === request.userId ||
      squad.members.some((m) => m.userId === request.userId);
    let liveCount = squad.members.length;

    try {
      const liveRes = await supabase
        .from('squad_members')
        .select('id, user_id, member_id')
        .eq('squad_id', squad.id);
      if (!liveRes.error && Array.isArray(liveRes.data)) {
        const liveIds = new Set<string>();
        for (const r of liveRes.data as {
          user_id?: string | null;
          member_id?: string | null;
        }[]) {
          const uid = String(r.user_id || r.member_id || '').trim();
          if (uid) liveIds.add(uid);
        }
        if (squad.leaderId) liveIds.add(squad.leaderId);
        alreadyMember = liveIds.has(request.userId);
        liveCount = liveIds.size;
      }
    } catch {
      // fallback to local snapshot
    }

    if (!alreadyMember && liveCount >= maxSlots && !isFounder) {
      return {
        ok: false,
        message: `La escuadra "${squad.name}" ya alcanzó su límite de ${maxSlots}/${maxSlots} jugadores.`,
      };
    }

    if (!alreadyMember) {
      const memberPayloads: Record<string, unknown>[] = [
        {
          squad_id: squad.id,
          user_id: request.userId,
          role: 'member',
          mic_on: false,
          audio_on: true,
          cam_on: false,
        },
        { squad_id: squad.id, user_id: request.userId, role: 'member' },
        { squad_id: squad.id, member_id: request.userId, role: 'member' },
      ];

      let inserted = false;
      let insertErr: { code?: string; message?: string } | null = null;
      for (const payload of memberPayloads) {
        const res = await supabase.from('squad_members').insert(payload);
        if (!res.error) {
          inserted = true;
          break;
        }
        insertErr = res.error;
        if (!isMissingColumnError(res.error)) {
          break;
        }
      }

      if (!inserted) {
        return {
          ok: false,
          message:
            insertErr?.message ||
            'No se pudo agregar al jugador a la escuadra.',
        };
      }
    }
  }

  if (isSupabaseUuid(request.id)) {
    await supabase
      .from('squad_requests')
      .update({ status: decision, updated_at: new Date().toISOString() })
      .eq('id', request.id);
  }

  if (decision === 'aceptada') {
    if (request.requestType === 'solicitud' && request.userId !== currentUser.id) {
      sendNotificationToRecipientsInSupabase({
        recipientIds: [request.userId],
        senderId: currentUser.id,
        type: 'squad_invite',
        title: `¡Solicitud aceptada en ${squad.name}!`,
        message: `${currentUser.gamerTag} aceptó tu ingreso a la escuadra "${squad.name}".`,
        squadId: squad.id,
      }).catch(() => {});
    } else if (
      request.requestType === 'invitacion' &&
      squad.leaderId &&
      squad.leaderId !== currentUser.id
    ) {
      sendNotificationToRecipientsInSupabase({
        recipientIds: [squad.leaderId],
        senderId: currentUser.id,
        type: 'squad_invite',
        title: `${currentUser.gamerTag} aceptó tu invitación`,
        message: `${currentUser.gamerTag} se unió a tu escuadra "${squad.name}".`,
        squadId: squad.id,
      }).catch(() => {});
    }
  }

  return {
    ok: true,
    message:
      decision === 'aceptada'
        ? request.requestType === 'invitacion'
          ? `Te uniste a "${squad.name}".`
          : `Jugador aceptado en "${squad.name}".`
        : request.requestType === 'invitacion'
        ? `Invitación de "${squad.name}" rechazada.`
        : 'Solicitud rechazada.',
  };
}

export async function resolveSquadInviteFromNotificationInSupabase(input: {
  squadId: string;
  actorId: string;
  actorName: string;
  notifTitle: string;
  decision: 'aceptada' | 'rechazada';
  currentUser: UserProfile;
  knownSquad?: TacticalSquad;
  playersById?: Record<string, OtherPlayerProfile>;
}): Promise<{
  ok: boolean;
  message: string;
  squadId: string;
  joinedUserId?: string;
  joinedUserName?: string;
  alreadyMember?: boolean;
  isJoinRequestFromUser?: boolean;
}> {
  const {
    squadId,
    actorId,
    actorName,
    notifTitle,
    decision,
    currentUser,
    knownSquad,
    playersById = {},
  } = input;

  if (!isSupabaseUuid(squadId)) {
    return {
      ok: false,
      message: 'Escuadra no válida.',
      squadId,
    };
  }

  const isJoinRequestFromUser = notifTitle.toLowerCase().includes('pidió unirse');
  const targetUserId = isJoinRequestFromUser ? actorId : currentUser.id;
  const targetUserName = isJoinRequestFromUser
    ? actorName || playersById[actorId]?.gamerTag || 'Operador'
    : currentUser.gamerTag;

  let squad = knownSquad;
  if (!squad) {
    try {
      const sqRes = await supabase
        .from('squads')
        .select('*')
        .eq('id', squadId)
        .maybeSingle();
      if (!sqRes.error && sqRes.data) {
        const memRes = await supabase
          .from('squad_members')
          .select('*')
          .eq('squad_id', squadId);
        const rawMemberRows =
          !memRes.error && Array.isArray(memRes.data)
            ? (memRes.data as SupabaseSquadMemberRow[])
            : [];
        const hydrated = await hydrateSquadRows(
          [sqRes.data as SupabaseSquadRow],
          rawMemberRows,
          playersById
        );
        squad = hydrated[0];
      }
    } catch {
      // fallback below
    }
  }

  if (!squad) {
    return {
      ok: false,
      message: 'Esta escuadra ya no está disponible o fue eliminada.',
      squadId,
    };
  }

  let pendingRequest: SquadRequestRecord | null = null;
  try {
    const reqType = isJoinRequestFromUser ? 'solicitud' : 'invitacion';
    const reqRes = await supabase
      .from('squad_requests')
      .select('*')
      .eq('squad_id', squad.id)
      .eq('user_id', targetUserId)
      .eq('request_type', reqType)
      .eq('status', 'pendiente')
      .order('created_at', { ascending: false })
      .limit(1);
    if (!reqRes.error && Array.isArray(reqRes.data) && reqRes.data.length > 0) {
      const r = reqRes.data[0] as SupabaseSquadRequestRow;
      pendingRequest = {
        id: String(r.id),
        squadId: squad.id,
        userId: targetUserId,
        leaderUserId: r.leader_user_id ?? undefined,
        requestType: reqType,
        status: 'pendiente',
        createdAt: r.created_at ?? null,
        createdAtLabel: 'Ahora mismo',
        userProfile: playersById[targetUserId],
      };
    }
  } catch {
    // continuar con join directo si aplica
  }

  if (decision === 'rechazada') {
    if (pendingRequest && isSupabaseUuid(pendingRequest.id)) {
      await supabase
        .from('squad_requests')
        .update({ status: 'rechazada', updated_at: new Date().toISOString() })
        .eq('id', pendingRequest.id);
    }
    return {
      ok: true,
      message: isJoinRequestFromUser
        ? `Solicitud de ${targetUserName} rechazada.`
        : `Invitación a "${squad.name}" rechazada.`,
      squadId: squad.id,
      isJoinRequestFromUser,
    };
  }

  const alreadyMember =
    squad.leaderId === targetUserId ||
    squad.members.some((m) => m.userId === targetUserId);

  if (pendingRequest) {
    const res = await respondToSquadRequestInSupabase({
      request: pendingRequest,
      squad,
      decision: 'aceptada',
      currentUser,
    });
    return {
      ok: res.ok,
      message: res.message,
      squadId: squad.id,
      joinedUserId: res.ok ? targetUserId : undefined,
      joinedUserName: res.ok ? targetUserName : undefined,
      alreadyMember,
      isJoinRequestFromUser,
    };
  }

  if (isJoinRequestFromUser) {
    const isFounder = isStrictFounderAccount(currentUser);
    const maxSlots = Math.min(MAX_SQUAD_MEMBERS, squad.maxMembers || MAX_SQUAD_MEMBERS);
    if (!alreadyMember && squad.members.length >= maxSlots && !isFounder) {
      return {
        ok: false,
        message: `La escuadra "${squad.name}" ya alcanzó su límite de ${maxSlots}/${maxSlots} jugadores.`,
        squadId: squad.id,
        isJoinRequestFromUser,
      };
    }
    const memberProfile = playersById[targetUserId];
    if (memberProfile) {
      const res = await inviteFriendToSquadInSupabase({
        squad,
        friend: memberProfile,
        currentUser,
      });
      return {
        ok: res.ok,
        message: res.message,
        squadId: squad.id,
        joinedUserId: res.ok ? targetUserId : undefined,
        joinedUserName: res.ok ? targetUserName : undefined,
        alreadyMember,
        isJoinRequestFromUser,
      };
    }
    return {
      ok: false,
      message: 'No se encontró la solicitud pendiente. Abre el Panel de Administración.',
      squadId: squad.id,
      isJoinRequestFromUser,
    };
  }

  if (alreadyMember) {
    return {
      ok: true,
      message: `Ya formas parte de "${squad.name}".`,
      squadId: squad.id,
      alreadyMember: true,
      isJoinRequestFromUser: false,
    };
  }

  const joinRes = await joinTacticalSquadInSupabase({
    squad,
    currentUser,
  });

  return {
    ok: joinRes.ok,
    message: joinRes.message,
    squadId: squad.id,
    joinedUserId: joinRes.ok ? currentUser.id : undefined,
    joinedUserName: joinRes.ok ? currentUser.gamerTag : undefined,
    alreadyMember: false,
    isJoinRequestFromUser: false,
  };
}

export function subscribeToSquadRequests(
  currentUserId: string,
  onChange: () => void
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};
  const channel = supabase
    .channel(`codlink-squad-requests-${currentUserId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'squad_requests' },
      () => onChange()
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}


