import { createClient } from '@supabase/supabase-js';

export const SUPABASE_PROJECT_ID = 'cqpvwmklbnnjjsatjspp';

const FALLBACK_SUPABASE_URL = 'https://cqpvwmklbnnjjsatjspp.supabase.co';
const FALLBACK_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_RN0rvO9FW30TmIJIdhlZYw__mghYerB';

const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const envAnonKey = (
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)
)?.trim();

export const SUPABASE_URL = envUrl || FALLBACK_SUPABASE_URL;
export const SUPABASE_ANON_KEY = envAnonKey || FALLBACK_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type SupabaseContactVisibility = 'public' | 'private';

export interface SupabaseProfileRow {
  id: string;
  email?: string | null;
  username?: string | null;
  gamer_tag?: string | null;
  cod_uid?: string | null;
  role?: string | null;
  avatar_url?: string | null;
  status_text?: string | null;
  equipped_rank_id?: string | null;
  is_vip?: boolean | null;
  is_founder?: boolean | null;
  link_coins?: number | null;
  contact_visibility?: SupabaseContactVisibility | null;
  recovery_phone?: string | null;
  recovery_email?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}
