import { MEDIA_ASSETS } from '../data/assetRegistry';
import { SupabaseDirectMessageRow, supabase } from '../lib/supabase';
import {
  ChatMessage,
  OtherPlayerProfile,
  UserProfile,
  VoiceNoteMeta,
} from '../types/codlink';
import { formatRelativeTimeLabel } from './feedService';
import {
  deleteMediaFromCodlinkBucket,
  uploadChatImageMedia,
  uploadVoiceNoteMedia,
} from './mediaStorageService';
import {
  fetchPublicProfilesByIds,
  isPlaceholderOperatorName,
  mapSupabaseRowToOtherPlayer,
} from './presenceService';
import { isSupabaseUuid } from './progressionService';
import {
  isFounderEmail,
  isVipActive,
  normalizeFounderFrameStyle,
} from './sessionService';

const INLINE_IMG_MARKER_REGEX = /\n?\[img:(https?:\/\/[^\]]+)\]\s*$/i;
const DM_CACHE_PREFIX = 'codlink_dm_history_cache_v1_';
const DIRECT_MESSAGE_REAL_COLUMNS =
  'id, sender_id, receiver_id, content, audio_url, created_at, read_at';

export function readCachedDirectMessages(
  userId: string
): Record<string, ChatMessage[]> {
  try {
    if (!userId || typeof window === 'undefined') return {};
    const raw = window.localStorage.getItem(`${DM_CACHE_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ChatMessage[]>;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed;
  } catch {
    return {};
  }
}

export function writeCachedDirectMessages(
  userId: string,
  dmMap: Record<string, ChatMessage[]>
): void {
  try {
    if (!userId || typeof window === 'undefined') return;
    const trimmed: Record<string, ChatMessage[]> = {};
    for (const [peerId, msgs] of Object.entries(dmMap)) {
      if (!Array.isArray(msgs) || msgs.length === 0) continue;
      trimmed[peerId] = msgs.slice(-80);
    }
    window.localStorage.setItem(
      `${DM_CACHE_PREFIX}${userId}`,
      JSON.stringify(trimmed)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function mergeDirectMessageMaps(
  base: Record<string, ChatMessage[]>,
  incoming: Record<string, ChatMessage[]>
): Record<string, ChatMessage[]> {
  const result: Record<string, ChatMessage[]> = { ...base };
  for (const [peerId, msgs] of Object.entries(incoming)) {
    const existing = result[peerId] ?? [];
    const byId = new Map<string, ChatMessage>();
    for (const m of existing) {
      if (m?.id) byId.set(m.id, m);
    }
    for (const m of msgs) {
      if (m?.id) byId.set(m.id, m);
    }
    result[peerId] = Array.from(byId.values()).sort((a, b) =>
      String(a.createdAtIso ?? '').localeCompare(String(b.createdAtIso ?? ''))
    );
  }
  return result;
}

function sanitizeMediaUrl(raw: string | null | undefined): string | undefined {
  const clean = (raw ?? '').trim();
  if (!clean) return undefined;
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean;
  }
  return undefined;
}

function extractImageFromRow(row: SupabaseDirectMessageRow): {
  text: string;
  imageUrl?: string;
} {
  const directUrl = sanitizeMediaUrl(row.image_url);
  const rawContent = String(row.content ?? '');
  const match = rawContent.match(INLINE_IMG_MARKER_REGEX);
  if (match) {
    const markerUrl = sanitizeMediaUrl(match[1]);
    const cleanText = rawContent.replace(INLINE_IMG_MARKER_REGEX, '').trim();
    return {
      text: cleanText,
      imageUrl: directUrl || markerUrl,
    };
  }
  return {
    text: rawContent,
    imageUrl: directUrl,
  };
}

function formatMessageTimeLabel(isoDate?: string | null): string {
  if (!isoDate) {
    return new Date().toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return formatRelativeTimeLabel(isoDate);
  return new Date(ts).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isMissingColumnError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    err.code === '42P01' ||
    /column .* does not exist|schema cache/i.test(err.message ?? '')
  );
}

export function mapDirectMessageRow(
  row: SupabaseDirectMessageRow,
  currentUser: UserProfile,
  playersById: Record<string, OtherPlayerProfile>
): { peerId: string; message: ChatMessage } | null {
  if (!row?.sender_id || !row?.receiver_id) return null;
  const isMine = row.sender_id === currentUser.id;
  const peerId = isMine ? row.receiver_id : row.sender_id;
  const senderPlayer = isMine ? undefined : playersById[row.sender_id];

  const safeAudioUrl = sanitizeMediaUrl(row.audio_url);
  const voiceNote: VoiceNoteMeta | undefined = safeAudioUrl
    ? {
        audioUrl: safeAudioUrl,
        durationSec: Math.max(1, Number(row.audio_duration_sec ?? 3) || 3),
        transcript: row.audio_transcript ?? undefined,
        waveform: Array.isArray(row.audio_waveform)
          ? row.audio_waveform
          : undefined,
      }
    : undefined;

  const { text, imageUrl } = extractImageFromRow(row);

  const senderVipExpiresAt = isMine
    ? currentUser.vipExpiresAt ?? null
    : senderPlayer?.vipExpiresAt ?? null;
  const senderIsFounder = isMine
    ? Boolean(currentUser.isFounder)
    : Boolean(senderPlayer?.isFounder);
  const senderIsVip = isMine
    ? isVipActive(currentUser.isVip, currentUser.vipExpiresAt, currentUser.isFounder)
    : isVipActive(senderPlayer?.isVip, senderPlayer?.vipExpiresAt, senderPlayer?.isFounder);
  const senderGender = isMine
    ? currentUser.gender ?? null
    : senderPlayer?.gender ?? null;

  return {
    peerId,
    message: {
      id: String(row.id),
      senderId: row.sender_id,
      senderName: isMine
        ? currentUser.gamerTag
        : senderPlayer?.gamerTag || 'Operador',
      senderAvatar: isMine
        ? currentUser.avatarUrl
        : senderPlayer?.avatarUrl || MEDIA_ASSETS.avatarGhost,
      senderRankId: isMine
        ? currentUser.equippedRankId
        : senderPlayer?.equippedRankId || 'rank-01',
      senderIsVip,
      senderVipExpiresAt,
      senderGender,
      senderIsFounder,
      senderIsVerifiedCreator: isMine
        ? Boolean(currentUser.isVerifiedCreator)
        : Boolean(senderPlayer?.isVerifiedCreator),
      senderFounderFrameStyle: senderIsFounder
        ? normalizeFounderFrameStyle(
            isMine
              ? currentUser.founderFrameStyle
              : senderPlayer?.founderFrameStyle
          )
        : null,
      text,
      imageUrl,
      timestampLabel: formatMessageTimeLabel(row.created_at),
      createdAtIso: row.created_at ?? undefined,
      readAt: row.read_at ?? null,
      isOptimistic: false,
      voiceNote,
    },
  };
}

export async function fetchDirectMessagesWithProfiles(
  currentUser: UserProfile,
  playersById: Record<string, OtherPlayerProfile>
): Promise<{
  messagesByPeer: Record<string, ChatMessage[]>;
  resolvedPeers: Record<string, OtherPlayerProfile>;
}> {
  const cached = readCachedDirectMessages(currentUser.id);
  const basePeers: Record<string, OtherPlayerProfile> = { ...playersById };
  if (!isSupabaseUuid(currentUser.id)) {
    return { messagesByPeer: cached, resolvedPeers: basePeers };
  }

  try {
    let rawRows: SupabaseDirectMessageRow[] = [];
    let hadPartialError = false;

    // 1. Consulta directa a public.direct_messages con columnas exactas, ordenada por created_at descendente
    //    y SIN filtrar por read_at (muestra el historial completo, leídos y no leídos).
    const orRes = await supabase
      .from('direct_messages')
      .select(DIRECT_MESSAGE_REAL_COLUMNS)
      .or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`)
      .order('created_at', { ascending: false })
      .limit(1000);

    if (!orRes.error && Array.isArray(orRes.data)) {
      rawRows = orRes.data as SupabaseDirectMessageRow[];
    } else {
      // 2. Respaldo con dos consultas separadas (sender_id y receiver_id)
      const [sentRes, recvRes] = await Promise.all([
        supabase
          .from('direct_messages')
          .select(DIRECT_MESSAGE_REAL_COLUMNS)
          .eq('sender_id', currentUser.id)
          .order('created_at', { ascending: false })
          .limit(1000),
        supabase
          .from('direct_messages')
          .select(DIRECT_MESSAGE_REAL_COLUMNS)
          .eq('receiver_id', currentUser.id)
          .order('created_at', { ascending: false })
          .limit(1000),
      ]);

      if (sentRes.error && recvRes.error) {
        return { messagesByPeer: cached, resolvedPeers: basePeers };
      }

      hadPartialError = Boolean(sentRes.error || recvRes.error);
      rawRows = [
        ...((sentRes.data as SupabaseDirectMessageRow[]) ?? []),
        ...((recvRes.data as SupabaseDirectMessageRow[]) ?? []),
      ];
    }

    const byId = new Map<string, SupabaseDirectMessageRow>();
    for (const row of rawRows) {
      if (row?.id) {
        byId.set(String(row.id), row);
      }
    }

    // Orden cronológico interno para cada hilo de chat (la lista de conversaciones se ordena por el más reciente)
    const sortedRows = Array.from(byId.values()).sort((a, b) =>
      String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))
    );

    // 3. Cruzar sender_id / receiver_id con public.profiles.id para mostrar siempre profile.username y profile.avatar_url
    const allPeerIds = new Set<string>();
    for (const row of sortedRows) {
      const peerId =
        row.sender_id === currentUser.id ? row.receiver_id : row.sender_id;
      if (!peerId || peerId === currentUser.id) continue;
      allPeerIds.add(peerId);
    }

    if (allPeerIds.size > 0) {
      try {
        const profileRows = await fetchPublicProfilesByIds(
          Array.from(allPeerIds)
        );
        for (const pRow of profileRows) {
          const mappedPeer = mapSupabaseRowToOtherPlayer(pRow);
          if (!mappedPeer) continue;
          const prevPeer = basePeers[mappedPeer.id];
          const realUsername =
            typeof pRow.username === 'string' && pRow.username.trim()
              ? pRow.username.trim()
              : '';
          const safeTag = realUsername
            ? realUsername
            : !isPlaceholderOperatorName(mappedPeer.gamerTag)
            ? mappedPeer.gamerTag
            : prevPeer?.gamerTag || 'Operador';
          const safeAvatar =
            typeof pRow.avatar_url === 'string' && pRow.avatar_url.trim()
              ? pRow.avatar_url.trim()
              : prevPeer?.avatarUrl || mappedPeer.avatarUrl;
          basePeers[mappedPeer.id] = {
            ...prevPeer,
            ...mappedPeer,
            gamerTag: safeTag,
            avatarUrl: safeAvatar,
          };
        }
      } catch {
        // continuar con los perfiles ya conocidos
      }
    }

    const grouped: Record<string, ChatMessage[]> = {};
    for (const row of sortedRows) {
      const mapped = mapDirectMessageRow(row, currentUser, basePeers);
      if (!mapped) continue;
      if (!grouped[mapped.peerId]) {
        grouped[mapped.peerId] = [];
      }
      grouped[mapped.peerId].push(mapped.message);
    }

    // Si una consulta falló parcialmente, fusionar con caché local
    const finalMap = hadPartialError
      ? mergeDirectMessageMaps(cached, grouped)
      : grouped;

    if (Object.keys(finalMap).length > 0) {
      writeCachedDirectMessages(currentUser.id, finalMap);
    } else if (Object.keys(cached).length > 0) {
      return { messagesByPeer: cached, resolvedPeers: basePeers };
    }

    return { messagesByPeer: finalMap, resolvedPeers: basePeers };
  } catch {
    return { messagesByPeer: cached, resolvedPeers: basePeers };
  }
}

export async function fetchDirectMessagesForUser(
  currentUser: UserProfile,
  playersById: Record<string, OtherPlayerProfile>
): Promise<Record<string, ChatMessage[]>> {
  const { messagesByPeer } = await fetchDirectMessagesWithProfiles(
    currentUser,
    playersById
  );
  return messagesByPeer;
}

export async function sendDirectMessageInSupabase(input: {
  receiverId: string;
  content: string;
  voiceNote?: VoiceNoteMeta;
  imageUrl?: string;
  imageFile?: File;
  currentUser: UserProfile;
  playersById: Record<string, OtherPlayerProfile>;
}): Promise<ChatMessage | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id;
  if (
    !authUid ||
    !isSupabaseUuid(input.receiverId) ||
    authUid === input.receiverId
  ) {
    return null;
  }

  let safeAudioUrl = sanitizeMediaUrl(input.voiceNote?.audioUrl);
  if (input.voiceNote?.audioBlob) {
    safeAudioUrl = await uploadVoiceNoteMedia(input.voiceNote.audioBlob);
  }

  let safeImageUrl = sanitizeMediaUrl(input.imageUrl);
  if (input.imageFile) {
    safeImageUrl = await uploadChatImageMedia(input.imageFile);
  }

  const fullPayload = {
    sender_id: authUid,
    receiver_id: input.receiverId,
    content: input.content,
    audio_url: safeAudioUrl ?? null,
    audio_duration_sec: input.voiceNote?.durationSec ?? null,
    audio_transcript: input.voiceNote?.transcript ?? null,
    audio_waveform: input.voiceNote?.waveform ?? null,
    image_url: safeImageUrl ?? null,
  };

  let inserted: SupabaseDirectMessageRow | null = null;
  const firstRes = await supabase
    .from('direct_messages')
    .insert(fullPayload)
    .select('*')
    .single();

  if (!firstRes.error && firstRes.data) {
    inserted = firstRes.data as SupabaseDirectMessageRow;
  } else if (isMissingColumnError(firstRes.error)) {
    const contentWithFallback = safeImageUrl
      ? `${input.content ? `${input.content}\n` : ''}[img:${safeImageUrl}]`
      : input.content;

    const coreRes = await supabase
      .from('direct_messages')
      .insert({
        sender_id: authUid,
        receiver_id: input.receiverId,
        content: contentWithFallback,
        audio_url: safeAudioUrl ?? null,
      })
      .select('*')
      .single();
    if (!coreRes.error && coreRes.data) {
      inserted = coreRes.data as SupabaseDirectMessageRow;
    }
  }

  if (!inserted) return null;
  const mapped = mapDirectMessageRow(
    inserted,
    input.currentUser,
    input.playersById
  );
  return mapped?.message ?? null;
}

export async function markDirectMessagesAsReadInSupabase(
  peerId: string,
  currentUserId: string
): Promise<string | null> {
  if (!isSupabaseUuid(peerId) || !isSupabaseUuid(currentUserId)) {
    return null;
  }
  const nowIso = new Date().toISOString();
  try {
    const res = await supabase
      .from('direct_messages')
      .update({ read_at: nowIso })
      .eq('sender_id', peerId)
      .eq('receiver_id', currentUserId)
      .is('read_at', null);

    if (res.error) {
      if (isMissingColumnError(res.error)) return null;
      return null;
    }
    return nowIso;
  } catch {
    return null;
  }
}

export async function deleteDirectMessageInSupabase(input: {
  messageId: string;
  senderId?: string;
  isFounder?: boolean;
  imageUrl?: string;
  audioUrl?: string;
}): Promise<boolean> {
  if (!isSupabaseUuid(input.messageId)) {
    return false;
  }

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const authUid = session?.user?.id;
    if (!authUid) return false;

    const founderPrivilege =
      Boolean(input.isFounder) || isFounderEmail(session?.user?.email);

    if (!founderPrivilege && input.senderId && input.senderId !== authUid) {
      return false;
    }

    let query = supabase
      .from('direct_messages')
      .delete()
      .eq('id', input.messageId);

    if (!founderPrivilege) {
      query = query.eq('sender_id', authUid);
    }

    const { error } = await query;
    if (error) {
      return false;
    }

    await Promise.all([
      input.imageUrl
        ? deleteMediaFromCodlinkBucket(input.imageUrl)
        : Promise.resolve(),
      input.audioUrl
        ? deleteMediaFromCodlinkBucket(input.audioUrl)
        : Promise.resolve(),
    ]);

    return true;
  } catch {
    return false;
  }
}

export interface DirectMessageRealtimeEvent {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  row?: SupabaseDirectMessageRow;
  oldRow?: Partial<SupabaseDirectMessageRow>;
}

export function subscribeToDirectMessages(
  currentUserId: string,
  onEvent: (event: DirectMessageRealtimeEvent) => void
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};

  const seenEventKeys = new Set<string>();
  const dispatchUnique = (event: DirectMessageRealtimeEvent) => {
    const rowId = event.row?.id || event.oldRow?.id || '';
    const marker =
      event.eventType === 'UPDATE'
        ? `${event.eventType}:${rowId}:${event.row?.read_at ?? ''}:${event.row?.content ?? ''}`
        : `${event.eventType}:${rowId}`;
    if (rowId && seenEventKeys.has(marker)) return;
    if (rowId) {
      seenEventKeys.add(marker);
      if (seenEventKeys.size > 400) {
        const first = seenEventKeys.values().next().value;
        if (first) seenEventKeys.delete(first);
      }
    }
    onEvent(event);
  };

  const handleScopedChange = (payload: {
    eventType?: string;
    new?: unknown;
    old?: unknown;
  }) => {
    const ev = payload.eventType;
    if (ev === 'INSERT' && payload.new) {
      dispatchUnique({
        eventType: 'INSERT',
        row: payload.new as SupabaseDirectMessageRow,
      });
    } else if (ev === 'UPDATE' && payload.new) {
      dispatchUnique({
        eventType: 'UPDATE',
        row: payload.new as SupabaseDirectMessageRow,
      });
    } else if (ev === 'DELETE' && payload.old) {
      dispatchUnique({
        eventType: 'DELETE',
        oldRow: payload.old as Partial<SupabaseDirectMessageRow>,
      });
    }
  };

  const channel = supabase
    .channel(`codlink-dm-${currentUserId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'direct_messages',
        filter: `receiver_id=eq.${currentUserId}`,
      },
      handleScopedChange
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'direct_messages',
        filter: `sender_id=eq.${currentUserId}`,
      },
      handleScopedChange
    )
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'direct_messages',
      },
      (payload) => {
        if (payload.old) {
          dispatchUnique({
            eventType: 'DELETE',
            oldRow: payload.old as Partial<SupabaseDirectMessageRow>,
          });
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
