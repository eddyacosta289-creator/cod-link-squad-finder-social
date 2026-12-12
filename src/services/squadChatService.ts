import { MEDIA_ASSETS } from '../data/assetRegistry';
import { SEED_SQUAD_MESSAGES } from '../data/players';
import { SupabaseSquadMessageRow, supabase } from '../lib/supabase';
import {
  ChatMessage,
  OtherPlayerProfile,
  SquadInviteMeta,
  UserProfile,
  VoiceNoteMeta,
} from '../types/codlink';
import { formatRelativeTimeLabel } from './feedService';
import {
  uploadChatImageMedia,
  uploadVoiceNoteMedia,
} from './mediaStorageService';
import { isSupabaseUuid } from './progressionService';
import { isVipActive, normalizeFounderFrameStyle } from './sessionService';

const INLINE_IMG_MARKER_REGEX = /\n?\[img:(https?:\/\/[^\]]+)\]\s*$/i;

function sanitizeMediaUrl(raw: string | null | undefined): string | undefined {
  const clean = (raw ?? '').trim();
  if (!clean) return undefined;
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean;
  }
  return undefined;
}

function extractImageFromRow(row: SupabaseSquadMessageRow): {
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

function formatTimeLabel(isoDate?: string | null): string {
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

function parseSquadInvite(raw: unknown): SquadInviteMeta | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (!obj.mode) return undefined;
  return {
    mode: obj.mode as SquadInviteMeta['mode'],
    neededRole:
      (obj.neededRole as SquadInviteMeta['neededRole']) || 'Cualquier rol',
    slotsOpen: Math.max(1, Number(obj.slotsOpen ?? 1) || 1),
    joinedTags: Array.isArray(obj.joinedTags)
      ? obj.joinedTags.map((t) => String(t))
      : [],
  };
}

export function mapSquadMessageRow(
  row: SupabaseSquadMessageRow,
  currentUser: UserProfile,
  playersById: Record<string, OtherPlayerProfile>
): { channelId: string; message: ChatMessage } | null {
  const resolvedChannelId = String(row?.squad_id || row?.channel_id || '').trim();
  if (!resolvedChannelId || !row?.sender_id) return null;
  const isMine = row.sender_id === currentUser.id;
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
    channelId: resolvedChannelId,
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
      timestampLabel: formatTimeLabel(row.created_at),
      createdAtIso: row.created_at ?? undefined,
      isOptimistic: false,
      squadInvite: parseSquadInvite(row.squad_invite),
      voiceNote,
    },
  };
}

export async function fetchSquadMessagesFromSupabase(
  currentUser: UserProfile,
  playersById: Record<string, OtherPlayerProfile>
): Promise<{ supported: boolean; chats: Record<string, ChatMessage[]> }> {
  const emptyChats: Record<string, ChatMessage[]> = {
    'sq-ranked': [...(SEED_SQUAD_MESSAGES['sq-ranked'] ?? [])],
    'sq-br': [...(SEED_SQUAD_MESSAGES['sq-br'] ?? [])],
    'sq-byd': [...(SEED_SQUAD_MESSAGES['sq-byd'] ?? [])],
  };

  if (!isSupabaseUuid(currentUser.id)) {
    return { supported: false, chats: emptyChats };
  }

  try {
    const { data, error } = await supabase
      .from('squad_messages')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(500);

    if (error) {
      return { supported: false, chats: emptyChats };
    }

    const grouped: Record<string, ChatMessage[]> = { ...emptyChats };
    for (const row of (data as SupabaseSquadMessageRow[]) ?? []) {
      const mapped = mapSquadMessageRow(row, currentUser, playersById);
      if (!mapped) continue;
      if (!grouped[mapped.channelId]) {
        grouped[mapped.channelId] = [];
      }
      grouped[mapped.channelId].push(mapped.message);
    }

    return { supported: true, chats: grouped };
  } catch {
    return { supported: false, chats: emptyChats };
  }
}

export async function sendSquadMessageInSupabase(input: {
  channelId: string;
  content: string;
  squadInvite?: SquadInviteMeta;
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
  if (!authUid) return null;

  let uploadedVoiceUrl = sanitizeMediaUrl(input.voiceNote?.audioUrl);
  if (input.voiceNote?.audioBlob) {
    uploadedVoiceUrl = await uploadVoiceNoteMedia(input.voiceNote.audioBlob);
  }

  let uploadedImageUrl = sanitizeMediaUrl(input.imageUrl);
  if (input.imageFile) {
    uploadedImageUrl = await uploadChatImageMedia(input.imageFile);
  }

  const isTacticalSquad = isSupabaseUuid(input.channelId);
  const baseFields = {
    sender_id: authUid,
    content: input.content,
    audio_url: uploadedVoiceUrl ?? null,
    audio_duration_sec: input.voiceNote?.durationSec ?? null,
    audio_transcript: input.voiceNote?.transcript ?? null,
    audio_waveform: input.voiceNote?.waveform ?? null,
    squad_invite: input.squadInvite ?? null,
    image_url: uploadedImageUrl ?? null,
  };

  const fallbackContent = uploadedImageUrl
    ? `${input.content ? `${input.content}\n` : ''}[img:${uploadedImageUrl}]`
    : input.content;

  const minimalFields = {
    sender_id: authUid,
    content: fallbackContent,
    audio_url: uploadedVoiceUrl ?? null,
    squad_invite: input.squadInvite ?? null,
  };

  const payloadCandidates: Record<string, unknown>[] = isTacticalSquad
    ? [
        { squad_id: input.channelId, channel_id: input.channelId, ...baseFields },
        { squad_id: input.channelId, ...baseFields },
        { channel_id: input.channelId, ...baseFields },
        { squad_id: input.channelId, channel_id: input.channelId, ...minimalFields },
        { squad_id: input.channelId, ...minimalFields },
        { channel_id: input.channelId, ...minimalFields },
        { squad_id: input.channelId, sender_id: authUid, content: fallbackContent },
        { channel_id: input.channelId, sender_id: authUid, content: fallbackContent },
      ]
    : [
        { channel_id: input.channelId, ...baseFields },
        { channel_id: input.channelId, ...minimalFields },
      ];

  try {
    for (const payload of payloadCandidates) {
      const { data, error } = await supabase
        .from('squad_messages')
        .insert(payload)
        .select('*')
        .single();

      if (!error && data) {
        const mapped = mapSquadMessageRow(
          data as SupabaseSquadMessageRow,
          input.currentUser,
          input.playersById
        );
        return mapped?.message ?? null;
      }

      if (error && !isMissingColumnError(error)) {
        // Also retry if NOT NULL violation on channel_id / squad_id
        if (!/null value in column/i.test(error.message ?? '')) {
          break;
        }
      }
    }

    return null;
  } catch {
    return null;
  }
}

export async function updateSquadInviteInSupabase(
  messageId: string,
  nextInvite: SquadInviteMeta
): Promise<void> {
  if (!isSupabaseUuid(messageId)) return;
  try {
    await supabase
      .from('squad_messages')
      .update({ squad_invite: nextInvite })
      .eq('id', messageId);
  } catch {
    // ignore if table/RLS unavailable
  }
}

export interface SquadMessageRealtimeEvent {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  row?: SupabaseSquadMessageRow;
  oldRow?: Partial<SupabaseSquadMessageRow>;
}

export function subscribeToSquadMessages(
  currentUserId: string,
  onEvent: (event: SquadMessageRealtimeEvent) => void
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};
  const channel = supabase
    .channel(`codlink-squad-${currentUserId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'squad_messages' },
      (payload) => {
        const ev = payload.eventType;
        if (ev === 'INSERT' && payload.new) {
          onEvent({
            eventType: 'INSERT',
            row: payload.new as SupabaseSquadMessageRow,
          });
        } else if (ev === 'UPDATE' && payload.new) {
          onEvent({
            eventType: 'UPDATE',
            row: payload.new as SupabaseSquadMessageRow,
          });
        } else if (ev === 'DELETE' && payload.old) {
          onEvent({
            eventType: 'DELETE',
            oldRow: payload.old as Partial<SupabaseSquadMessageRow>,
          });
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

