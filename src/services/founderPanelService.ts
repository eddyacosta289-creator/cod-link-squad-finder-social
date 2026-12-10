import {
  SupabaseFounderTopGiftRow,
  SupabaseProfileRow,
  SupabaseVipSubscriptionRow,
  supabase,
} from '../lib/supabase';
import {
  FounderPanelMetrics,
  FounderTopGiftStat,
  FounderVipSubscriptionRecord,
  UserProfile,
} from '../types/codlink';
import { isStrictFounderAccount } from './sessionService';

function toFiniteNumber(raw: unknown): number {
  const num = Number(raw ?? 0);
  return Number.isFinite(num) ? Math.max(0, Math.floor(num)) : 0;
}

function isVipRowActive(row: SupabaseVipSubscriptionRow, nowMs: number): boolean {
  if (!row.is_vip) return false;
  const rawExpiry = row.expires_at ?? row.vip_expires_at ?? null;
  if (rawExpiry && rawExpiry.trim()) {
    const parsed = Date.parse(rawExpiry);
    if (Number.isFinite(parsed)) {
      return parsed > nowMs;
    }
  }
  return true;
}

export async function fetchFounderPanelMetrics(
  currentUser: UserProfile | null
): Promise<{
  ok: boolean;
  metrics?: FounderPanelMetrics;
  errorMessage?: string;
}> {
  if (!isStrictFounderAccount(currentUser)) {
    return {
      ok: false,
      errorMessage:
        'Acceso denegado. El Panel Fundador es exclusivo para Eddyboom28 (eddy.acosta289@gmail.com).',
    };
  }

  try {
    const [topGiftsRes, vipSubsRes, profilesCountRes] = await Promise.all([
      supabase
        .from('founder_top_gifts')
        .select('gift_name, total_sent, founder_free_count, total_coins_moved')
        .order('total_sent', { ascending: false })
        .limit(50),
      supabase
        .from('vip_subscriptions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(300),
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true }),
    ]);

    if (topGiftsRes.error && vipSubsRes.error && profilesCountRes.error) {
      return {
        ok: false,
        errorMessage:
          topGiftsRes.error.message ||
          'No pudimos consultar las métricas de Supabase.',
      };
    }

    const topGifts: FounderTopGiftStat[] = Array.isArray(topGiftsRes.data)
      ? (topGiftsRes.data as SupabaseFounderTopGiftRow[])
          .map((row) => ({
            giftName: String(row.gift_name ?? 'Regalo').trim() || 'Regalo',
            totalSent: toFiniteNumber(row.total_sent),
            founderFreeCount: toFiniteNumber(row.founder_free_count),
            totalCoinsMoved: toFiniteNumber(row.total_coins_moved),
          }))
          .sort((a, b) => b.totalSent - a.totalSent)
      : [];

    const rawVipRows = Array.isArray(vipSubsRes.data)
      ? (vipSubsRes.data as SupabaseVipSubscriptionRow[])
      : [];

    const nowMs = Date.now();
    const userIds = Array.from(
      new Set(rawVipRows.map((r) => r.user_id).filter(Boolean))
    );

    const profileMap = new Map<string, { gamerTag: string; avatarUrl: string }>();
    if (userIds.length > 0) {
      const { data: profileRows } = await supabase
        .from('profiles')
        .select('id, username, gamer_tag, avatar_url')
        .in('id', userIds);

      if (Array.isArray(profileRows)) {
        for (const p of profileRows as SupabaseProfileRow[]) {
          profileMap.set(p.id, {
            gamerTag: String(p.username || p.gamer_tag || 'Operador').trim(),
            avatarUrl: String(p.avatar_url || ''),
          });
        }
      }
    }

    const vipSubscriptions: FounderVipSubscriptionRecord[] = rawVipRows.map(
      (row) => {
        const meta = profileMap.get(row.user_id);
        return {
          id: String(row.id ?? row.user_id),
          userId: row.user_id,
          gamerTag: meta?.gamerTag,
          avatarUrl: meta?.avatarUrl,
          isVip: isVipRowActive(row, nowMs),
          giftedByFounder: Boolean(row.gifted_by_founder),
          grantedByEmail: row.granted_by_email ?? null,
          expiresAt: row.expires_at ?? row.vip_expires_at ?? null,
          createdAt: row.created_at ?? null,
        };
      }
    );

    const activeVipCount = vipSubscriptions.filter((v) => v.isVip).length;
    const giftedByFounderCount = vipSubscriptions.filter(
      (v) => v.giftedByFounder
    ).length;

    const totalRegisteredUsers =
      typeof profilesCountRes.count === 'number' ? profilesCountRes.count : 0;

    return {
      ok: true,
      metrics: {
        topGifts,
        activeVipCount,
        giftedByFounderCount,
        totalVipRecordsCount: vipSubscriptions.length,
        totalRegisteredUsers,
        vipSubscriptions,
        loadedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error al cargar métricas del Panel Fundador.',
    };
  }
}
