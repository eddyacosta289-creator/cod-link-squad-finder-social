import { SupabasePostReactionRow, supabase } from '../lib/supabase';
import {
  ChatMessageReactionSummary,
  ChatReactionType,
} from '../types/codlink';
import { isSupabaseUuid } from './progressionService';

export interface ChatReactionOption {
  type: ChatReactionType;
  emoji: string;
  label: string;
}

export const CHAT_REACTION_OPTIONS: ChatReactionOption[] = [
  { type: 'fire', emoji: '🔥', label: 'Fuego' },
  { type: 'gun', emoji: '🔫', label: 'Pistola' },
  { type: 'like', emoji: '👍', label: 'Me gusta' },
  { type: 'dislike', emoji: '👎', label: 'No me gusta' },
  { type: 'heart', emoji: '❤️', label: 'Corazón' },
];

export function createEmptyChatReactionSummary(): ChatMessageReactionSummary {
  return {
    counts: {
      fire: 0,
      gun: 0,
      like: 0,
      dislike: 0,
      heart: 0,
    },
    userReactions: [],
  };
}

function normalizeChatReactionType(
  raw: string | null | undefined
): ChatReactionType | null {
  if (
    raw === 'fire' ||
    raw === 'gun' ||
    raw === 'like' ||
    raw === 'dislike' ||
    raw === 'heart'
  ) {
    return raw;
  }
  return null;
}

function isSchemaColumnError(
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

export async function fetchChatMessageReactionsFromSupabase(
  currentUserId?: string
): Promise<Record<string, ChatMessageReactionSummary>> {
  const result: Record<string, ChatMessageReactionSummary> = {};

  try {
    let res = await supabase
      .from('post_reactions')
      .select('*')
      .eq('target_type', 'chat_message')
      .limit(3000);

    if (res.error && isSchemaColumnError(res.error)) {
      res = await supabase.from('post_reactions').select('*').limit(3000);
    }

    if (res.error || !Array.isArray(res.data)) {
      return result;
    }

    const seenKeys = new Set<string>();
    for (const row of res.data as SupabasePostReactionRow[]) {
      if (row.target_type && row.target_type !== 'chat_message') continue;
      const targetId = String(row.target_id || row.post_id || '').trim();
      const userId = String(row.user_id || '').trim();
      const reaction = normalizeChatReactionType(row.reaction_type);
      if (!targetId || !userId || !reaction) continue;

      const dedupeKey = `${targetId}:${userId}:${reaction}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      if (!result[targetId]) {
        result[targetId] = createEmptyChatReactionSummary();
      }
      result[targetId].counts[reaction] += 1;

      if (currentUserId && userId === currentUserId) {
        if (!result[targetId].userReactions.includes(reaction)) {
          result[targetId].userReactions.push(reaction);
        }
      }
    }

    return result;
  } catch {
    return result;
  }
}

export async function toggleChatMessageReactionInSupabase(input: {
  messageId: string;
  reaction: ChatReactionType;
  isRemoving: boolean;
}): Promise<void> {
  if (!isSupabaseUuid(input.messageId)) return;

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const authUid = session?.user?.id;
    if (!authUid) return;

    if (input.isRemoving) {
      const delRes = await supabase
        .from('post_reactions')
        .delete()
        .eq('target_id', input.messageId)
        .eq('target_type', 'chat_message')
        .eq('user_id', authUid)
        .eq('reaction_type', input.reaction);

      if (delRes.error && isSchemaColumnError(delRes.error)) {
        await supabase
          .from('post_reactions')
          .delete()
          .eq('post_id', input.messageId)
          .eq('user_id', authUid)
          .eq('reaction_type', input.reaction);
      }
      return;
    }

    const opposite: ChatReactionType | null =
      input.reaction === 'like'
        ? 'dislike'
        : input.reaction === 'dislike'
        ? 'like'
        : null;

    if (opposite) {
      const oppDel = await supabase
        .from('post_reactions')
        .delete()
        .eq('target_id', input.messageId)
        .eq('target_type', 'chat_message')
        .eq('user_id', authUid)
        .eq('reaction_type', opposite);

      if (oppDel.error && isSchemaColumnError(oppDel.error)) {
        await supabase
          .from('post_reactions')
          .delete()
          .eq('post_id', input.messageId)
          .eq('user_id', authUid)
          .eq('reaction_type', opposite);
      }
    }

    const payloads: Record<string, unknown>[] = [
      {
        target_id: input.messageId,
        target_type: 'chat_message',
        user_id: authUid,
        reaction_type: input.reaction,
      },
      {
        post_id: input.messageId,
        target_id: input.messageId,
        target_type: 'chat_message',
        user_id: authUid,
        reaction_type: input.reaction,
      },
      {
        post_id: input.messageId,
        user_id: authUid,
        reaction_type: input.reaction,
      },
    ];

    for (const payload of payloads) {
      const res = await supabase.from('post_reactions').insert(payload);
      if (!res.error || res.error.code === '23505') {
        return;
      }
      if (!isSchemaColumnError(res.error) && res.error.code !== '23502') {
        return;
      }
    }
  } catch {
    // ignore optional chat reaction error
  }
}

export function subscribeToChatMessageReactions(
  currentUserId: string,
  onChange: () => void
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};

  const channel = supabase
    .channel(`codlink-chat-reactions-${currentUserId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'post_reactions' },
      (payload) => {
        const newRow = payload.new as Partial<SupabasePostReactionRow> | undefined;
        if (
          payload.eventType === 'DELETE' ||
          !newRow?.target_type ||
          newRow.target_type === 'chat_message'
        ) {
          onChange();
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
