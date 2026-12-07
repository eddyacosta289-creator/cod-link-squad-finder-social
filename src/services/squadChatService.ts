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
  if (!row?.channel_id || !row?.sender_id) return null;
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
    channelId: row.channel_id,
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
      .limit(400);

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

  try {
    const { data, error } = await supabase
      .from('squad_messages')
      .insert({
        channel_id: input.channelId,
        sender_id: authUid,
        content: input.content,
        audio_url: uploadedVoiceUrl ?? null,
        audio_duration_sec: input.voiceNote?.durationSec ?? null,
        audio_transcript: input.voiceNote?.transcript ?? null,
        audio_waveform: input.voiceNote?.waveform ?? null,
        squad_invite: input.squadInvite ?? null,
        image_url: uploadedImageUrl ?? null,
      })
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

    if (error && isMissingColumnError(error)) {
      const fallbackContent = uploadedImageUrl
        ? `${input.content ? `${input.content}\n` : ''}[img:${uploadedImageUrl}]`
        : input.content;

      const retry = await supabase
        .from('squad_messages')
        .insert({
          channel_id: input.channelId,
          sender_id: authUid,
          content: fallbackContent,
          audio_url: uploadedVoiceUrl ?? null,
          squad_invite: input.squadInvite ?? null,
        })
        .select('*')
        .single();

      if (!retry.error && retry.data) {
        const mapped = mapSquadMessageRow(
          retry.data as SupabaseSquadMessageRow,
          input.currentUser,
          input.playersById
        );
        return mapped?.message ?? null;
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

export function subscribeToSquadMessages(
  currentUserId: string,
  onRowEvent: () => void
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};
  const channel = supabase
    .channel(`codlink-squad-${currentUserId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'squad_messages' },
      () => {
        onRowEvent();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
