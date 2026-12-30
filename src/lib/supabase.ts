import { createClient, type Session } from '@supabase/supabase-js';

export const SUPABASE_PROJECT_ID = 'cqpvwmklbnnjjsatjspp';

const FALLBACK_SUPABASE_URL = 'https://cqpvwmklbnnjjsatjspp.supabase.co';
const FALLBACK_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_RN0rvO9FW30TmIJIdhlZYw__mghYerB';

function sanitizeEnvValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^["']|["']$/g, '').trim();
}

const rawEnvUrl = sanitizeEnvValue(import.meta.env.VITE_SUPABASE_URL).replace(
  /\/+$/,
  ''
);
const envUrl =
  rawEnvUrl.startsWith('https://') || rawEnvUrl.startsWith('http://')
    ? rawEnvUrl
    : '';
const envAnonKey =
  sanitizeEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY) ||
  sanitizeEnvValue(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

export const SUPABASE_URL = envUrl || FALLBACK_SUPABASE_URL;
export const SUPABASE_ANON_KEY = envAnonKey || FALLBACK_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storageKey: 'codlink-auth-token',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export function formatSupabaseError(err: unknown): string {
  if (!err) return 'Error desconocido de Supabase.';
  if (typeof err === 'string') return err;
  if (typeof err === 'object') {
    const obj = err as {
      message?: unknown;
      error_description?: unknown;
      error?: unknown;
      status?: unknown;
      statusCode?: unknown;
      code?: unknown;
    };
    const msg =
      typeof obj.message === 'string' && obj.message.trim()
        ? obj.message.trim()
        : typeof obj.error_description === 'string' &&
          obj.error_description.trim()
        ? obj.error_description.trim()
        : typeof obj.error === 'string' && obj.error.trim()
        ? obj.error.trim()
        : err instanceof Error && err.message
        ? err.message
        : String(err);
    const statusVal = obj.status ?? obj.statusCode ?? obj.code;
    if (
      statusVal !== undefined &&
      statusVal !== null &&
      String(statusVal).trim() !== '' &&
      !msg.includes(String(statusVal))
    ) {
      return `${msg} (status: ${String(statusVal)})`;
    }
    return msg;
  }
  return String(err);
}

export async function ensureActiveSupabaseSession(): Promise<{
  session: Session | null;
  userId: string | null;
  errorMessage?: string;
}> {
  try {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) {
      const refreshed = await supabase.auth.refreshSession().catch(() => null);
      if (refreshed?.data?.session?.user?.id) {
        return {
          session: refreshed.data.session,
          userId: refreshed.data.session.user.id,
        };
      }
      return {
        session: null,
        userId: null,
        errorMessage: formatSupabaseError(error),
      };
    }

    if (!session) {
      return { session: null, userId: null };
    }

    const expiresAtMs = (session.expires_at ?? 0) * 1000;
    const needsRefresh =
      !session.access_token ||
      (expiresAtMs > 0 && expiresAtMs - Date.now() < 120_000);

    if (needsRefresh) {
      const { data: refreshData, error: refreshError } =
        await supabase.auth.refreshSession();
      if (!refreshError && refreshData.session?.user?.id) {
        return {
          session: refreshData.session,
          userId: refreshData.session.user.id,
        };
      }
      if (expiresAtMs > 0 && expiresAtMs <= Date.now()) {
        return {
          session: null,
          userId: null,
          errorMessage: refreshError
            ? formatSupabaseError(refreshError)
            : 'Tu sesión expiró. Vuelve a iniciar sesión.',
        };
      }
    }

    return {
      session,
      userId: session.user?.id ?? null,
    };
  } catch (err) {
    return {
      session: null,
      userId: null,
      errorMessage: formatSupabaseError(err),
    };
  }
}

export type SupabaseContactVisibility = 'public' | 'private';

export type SupabaseFriendshipStatus = 'pending' | 'accepted' | 'blocked';

export interface SupabaseProfileRow {
  id: string;
  email?: string | null;
  full_name?: string | null;
  display_name?: string | null;
  username?: string | null;
  handle?: string | null;
  gamer_tag?: string | null;
  cod_uid?: string | null;
  role?: string | null;
  avatar_url?: string | null;
  status_text?: string | null;
  equipped_rank_id?: string | null;
  xp?: number | null;
  rank_level?: number | null;
  is_vip?: boolean | null;
  vip_expires_at?: string | null;
  is_founder?: boolean | null;
  is_creator?: boolean | null;
  is_verified_creator?: boolean | null;
  creator_status?: string | null;
  creator_platform?: string | null;
  creator_display_name?: string | null;
  creator_channel_url?: string | null;
  creator_requested_at?: string | null;
  creator_activated_at?: string | null;
  creator_bio?: string | null;
  creator_payment_ref?: string | null;
  creator_fee_paid?: boolean | null;
  creator_payout_info?: string | null;
  creator_payment_method?: string | null;
  whatsapp_url?: string | null;
  tiktok_url?: string | null;
  facebook_url?: string | null;
  founder_frame_style?: string | null;
  gender?: string | null;
  profile_completed?: boolean | null;
  has_seen_onboarding?: boolean | null;
  has_seen_creator_onboarding?: boolean | null;
  link_coins?: number | null;
  contact_visibility?: SupabaseContactVisibility | null;
  privacy_gifts?: string | null;
  privacy_settings?: Record<string, unknown> | null;
  recovery_phone?: string | null;
  recovery_email?: string | null;
  is_online?: boolean | null;
  last_seen?: string | null;
  is_banned?: boolean | null;
  ban_reason?: string | null;
  banned_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SupabaseFriendshipRow {
  id: string;
  sender_id?: string | null;
  receiver_id?: string | null;
  requester_id?: string | null;
  addressee_id?: string | null;
  user_id?: string | null;
  friend_id?: string | null;
  status: SupabaseFriendshipStatus;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SupabaseBlockedUserRow {
  id?: string;
  blocker_id: string;
  blocked_id: string;
  reason?: string | null;
  created_at?: string | null;
}

export interface SupabaseGiftLogRow {
  id: string;
  sender_id: string;
  receiver_id?: string | null;
  recipient_id?: string | null;
  gift_id: string;
  gift_name?: string | null;
  coins_spent?: number | null;
  cost?: number | null;
  coin_cost?: number | null;
  is_free: boolean;
  sender_xp?: number | null;
  receiver_xp?: number | null;
  created_at?: string | null;
}

export interface SupabaseWalletTransactionRow {
  id: string;
  user_id?: string | null;
  sender_id?: string | null;
  receiver_id?: string | null;
  recipient_id?: string | null;
  tx_type?: string | null;
  type?: string | null;
  amount: number;
  coins?: number | null;
  gift_name?: string | null;
  gift_icon?: string | null;
  description?: string | null;
  note?: string | null;
  created_at?: string | null;
}

export interface SupabasePostRow {
  id: string;
  author_id: string;
  category?: string | null;
  content?: string | null;
  match_summary?: string | null;
  victory_meta?: unknown;
  armeria_meta?: unknown;
  event_meta?: unknown;
  image_url?: string | null;
  image_alt?: string | null;
  is_pinned?: boolean | null;
  reactions?: unknown;
  created_at?: string | null;
  profiles?: SupabaseProfileRow | SupabaseProfileRow[] | null;
  post_comments?: SupabasePostCommentRow[] | null;
}

export interface SupabasePostLikeRow {
  id?: string;
  post_id: string;
  user_id: string;
  reaction_type?: string | null;
  created_at?: string | null;
}

export interface SupabasePostReactionRow {
  id?: string;
  post_id?: string | null;
  target_id?: string | null;
  target_type?: string | null;
  user_id: string;
  reaction_type?: string | null;
  created_at?: string | null;
}

export interface SupabasePostShareRow {
  id?: string;
  post_id: string;
  user_id: string;
  share_channel?: string | null;
  channel?: string | null;
  target_post_id?: string | null;
  created_at?: string | null;
}

export interface SupabasePostCommentRow {
  id: string;
  post_id: string;
  author_id: string;
  content?: string | null;
  text?: string | null;
  created_at?: string | null;
  profiles?: SupabaseProfileRow | SupabaseProfileRow[] | null;
}

export interface SupabaseDirectMessageRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  content?: string | null;
  image_url?: string | null;
  audio_url?: string | null;
  audio_duration_sec?: number | null;
  audio_transcript?: string | null;
  audio_waveform?: number[] | null;
  read_at?: string | null;
  created_at?: string | null;
}

export interface SupabaseArmoryItemRow {
  id: string;
  author_id: string;
  item_type?: 'loadout' | 'victory' | string | null;
  weapon_name?: string | null;
  weapon_class?: string | null;
  mode?: 'MJ' | 'BR' | string | null;
  gunsmith_code?: string | null;
  image_url?: string | null;
  attachments?: unknown;
  tactical_note?: string | null;
  victory_meta?: unknown;
  created_at?: string | null;
  profiles?: SupabaseProfileRow | SupabaseProfileRow[] | null;
}

export interface SupabasePurchaseRequestRow {
  id: string;
  user_id: string;
  username?: string | null;
  gamer_tag?: string | null;
  game_id?: string | null;
  request_type?: 'link_coins' | 'vip' | 'creator_event_lot' | string | null;
  package_id?: string | null;
  package_name?: string | null;
  coins_amount?: number | null;
  usd_amount?: number | null;
  payment_method?: string | null;
  receipt_url?: string | null;
  status?: 'pendiente' | 'aprobado' | 'cancelado' | string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SupabaseSquadMessageRow {
  id: string;
  squad_id?: string | null;
  channel_id?: string | null;
  sender_id: string;
  content?: string | null;
  image_url?: string | null;
  audio_url?: string | null;
  audio_duration_sec?: number | null;
  audio_transcript?: string | null;
  audio_waveform?: number[] | null;
  squad_invite?: unknown;
  created_at?: string | null;
}

export interface SupabaseSquadRow {
  id: string;
  name: string;
  mode?: string | null;
  game_mode?: string | null;
  specialty?: string | null;
  tactical_role?: string | null;
  role?: string | null;
  description?: string | null;
  cover_image_url?: string | null;
  image_url?: string | null;
  leader_id?: string | null;
  leader_user_id?: string | null;
  creator_id?: string | null;
  created_by?: string | null;
  join_mode?: 'abierta' | 'solicitud' | string | null;
  max_members?: number | null;
  created_at?: string | null;
}

export interface SupabaseSquadMemberRow {
  id: string;
  squad_id: string;
  user_id?: string | null;
  member_id?: string | null;
  role?: string | null;
  mic_on?: boolean | null;
  audio_on?: boolean | null;
  cam_on?: boolean | null;
  joined_at?: string | null;
  created_at?: string | null;
}

export interface SupabaseSquadRequestRow {
  id: string;
  squad_id: string;
  user_id?: string | null;
  requester_id?: string | null;
  target_user_id?: string | null;
  leader_user_id?: string | null;
  sender_id?: string | null;
  request_type?: 'solicitud' | 'invitacion' | string | null;
  status?: 'pendiente' | 'aceptada' | 'rechazada' | string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SupabaseNotificationRow {
  id: string;
  recipient_id?: string | null;
  user_id?: string | null;
  sender_id?: string | null;
  actor_id?: string | null;
  type?: string | null;
  subtype?: string | null;
  category?: string | null;
  title?: string | null;
  message?: string | null;
  body?: string | null;
  squad_id?: string | null;
  channel_id?: string | null;
  post_id?: string | null;
  read?: boolean | null;
  is_read?: boolean | null;
  created_at?: string | null;
}

export interface SupabasePasswordResetCodeRow {
  id: string;
  email: string;
  code: string;
  used: boolean;
  expires_at: string;
  created_at?: string | null;
}

export interface SupabaseGiftTransactionRow {
  id: string;
  sender_id: string;
  receiver_id?: string | null;
  recipient_id?: string | null;
  gift_id?: string | null;
  gift_name?: string | null;
  coins_cost?: number | null;
  is_founder_free?: boolean | null;
  created_at?: string | null;
}

export interface SupabaseVipSubscriptionRow {
  id: string;
  user_id: string;
  is_vip?: boolean | null;
  gifted_by_founder?: boolean | null;
  granted_by_email?: string | null;
  expires_at?: string | null;
  vip_expires_at?: string | null;
  started_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SupabaseFounderTopGiftRow {
  gift_name?: string | null;
  total_sent?: number | string | null;
  founder_free_count?: number | string | null;
  total_coins_moved?: number | string | null;
}

export interface SupabaseCreatorVideoRow {
  id: string;
  creator_id?: string | null;
  user_id?: string | null;
  author_id?: string | null;
  creator_username?: string | null;
  creator_name?: string | null;
  title?: string | null;
  description?: string | null;
  video_url?: string | null;
  url?: string | null;
  source_type?: string | null;
  video_source?: string | null;
  thumbnail_url?: string | null;
  supports_count?: number | string | null;
  likes_count?: number | string | null;
  created_at?: string | null;
  profiles?: SupabaseProfileRow | SupabaseProfileRow[] | null;
}

export interface SupabaseCreatorEventRow {
  id: string;
  creator_id?: string | null;
  creator_user_id?: string | null;
  user_id?: string | null;
  author_id?: string | null;
  creator_username?: string | null;
  creator_name?: string | null;
  event_type?: string | null;
  modality?: string | null;
  type?: string | null;
  title?: string | null;
  description?: string | null;
  prize_rules?: string | null;
  prize_or_rules?: string | null;
  reward_details?: string | null;
  rules?: string | null;
  prize?: string | null;
  entry_fee?: string | number | null;
  cover_image_url?: string | null;
  flyer_url?: string | null;
  duration_days?: number | null;
  event_date?: string | null;
  scheduled_at?: string | null;
  status?: string | null;
  is_closed?: boolean | null;
  published_to_feed?: boolean | null;
  max_participants?: number | null;
  publish_payment_ref?: string | null;
  publish_fee_paid?: boolean | null;
  creator_payment_method?: string | null;
  creator_payout_info?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  profiles?: SupabaseProfileRow | SupabaseProfileRow[] | null;
}

export interface SupabaseCreatorEventParticipantRow {
  id: string;
  event_id?: string | null;
  creator_event_id?: string | null;
  user_id?: string | null;
  participant_id?: string | null;
  username?: string | null;
  gamer_tag?: string | null;
  squad_name?: string | null;
  payment_ref?: string | null;
  payment_status?: string | null;
  created_at?: string | null;
  profiles?: SupabaseProfileRow | SupabaseProfileRow[] | null;
}

