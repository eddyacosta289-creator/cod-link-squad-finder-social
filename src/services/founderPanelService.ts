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
  FounderWheelActivityRecord,
  FounderWheelSummary,
  UserProfile,
} from '../types/codlink';
import { ALL_GIFTS_CATALOG } from '../data/gifts';
import {
  getFounderRetentionCutoffIso,
  isWithinFounderRetention,
} from '../utils/founderRetention';
import { getCompleteStorageGiftsCatalog } from './giftStorageService';
import { verifyCurrentSessionIsStrictFounder } from './walletService';

function toFiniteNumber(raw: unknown): number {
  const num = Number(raw ?? 0);
  return Number.isFinite(num) ? Math.max(0, Math.floor(num)) : 0;
}

function normalizeWheelPrizeType(
  raw: unknown
): FounderWheelActivityRecord['prizeType'] {
  const tok = String(raw ?? '').trim().toLowerCase();
  if (tok === 'vip_gift' || tok === 'vip' || tok === 'vip_random') {
    return 'vip_gift';
  }
  if (
    tok === 'tactical_gift' ||
    tok === 'tactical' ||
    tok === 'normal_gift' ||
    tok === 'gift'
  ) {
    return 'tactical_gift';
  }
  if (tok === 'xp') return 'xp';
  return 'lc';
}

function normalizeWheelSpinSource(
  raw: unknown
): FounderWheelActivityRecord['source'] {
  const tok = String(raw ?? '').trim().toLowerCase();
  if (tok === 'ticket' || tok === 'paid') return 'ticket';
  if (tok === 'founder_test' || tok === 'founder') return 'founder_test';
  return 'free';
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
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      errorMessage:
        founderCheck.errorMessage ||
        'Acceso denegado. El Panel Fundador es exclusivo para Eddyboom28 (eddy.acosta289@gmail.com).',
    };
  }

  try {
    const [
      topGiftsRes,
      vipSubsRes,
      profilesCountRes,
      wheelHistoryRes,
      wheelSpinsRes,
    ] = await Promise.all([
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
      supabase
        .from('wheel_history')
        .select('*')
        .gte('created_at', getFounderRetentionCutoffIso())
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('wheel_user_spins')
        .select('*')
        .limit(300),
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

    const rawWheelHistory =
      !wheelHistoryRes.error && Array.isArray(wheelHistoryRes.data)
        ? (wheelHistoryRes.data as Record<string, unknown>[])
        : [];

    const rawWheelSpins =
      !wheelSpinsRes.error && Array.isArray(wheelSpinsRes.data)
        ? (wheelSpinsRes.data as Record<string, unknown>[])
        : [];

    const nowMs = Date.now();
    const userIds = Array.from(
      new Set([
        ...rawVipRows.map((r) => r.user_id),
        ...rawWheelHistory.map((r) => String(r.user_id ?? '')),
      ].filter(Boolean))
    );

    const profileMap = new Map<string, { gamerTag: string; avatarUrl: string }>();
    if (userIds.length > 0) {
      const { data: profileRows } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', userIds);

      if (Array.isArray(profileRows)) {
        for (const p of profileRows as SupabaseProfileRow[]) {
          profileMap.set(p.id, {
            gamerTag:
              (typeof p.username === 'string' && p.username.trim()) ||
              'Operador',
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

    const wheelActivity: FounderWheelActivityRecord[] = rawWheelHistory
      .map((row, idx) => {
        const userId = String(row.user_id ?? '');
        const meta = profileMap.get(userId);
        return {
          id: String(row.id ?? `wh-${idx}`),
          userId,
          gamerTag: meta?.gamerTag,
          avatarUrl: meta?.avatarUrl,
          prizeLabel: String(row.prize_label ?? row.label ?? 'Premio táctico'),
          prizeType: normalizeWheelPrizeType(row.prize_type ?? row.type),
          prizeValue: Math.max(1, toFiniteNumber(row.prize_value ?? row.value ?? 1)),
          giftId: row.gift_id ? String(row.gift_id) : null,
          source: normalizeWheelSpinSource(row.source ?? row.spin_source),
          createdAt: String(row.created_at ?? new Date().toISOString()),
        };
      })
      .filter((entry) => isWithinFounderRetention(entry.createdAt));

    const catalog = getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG);
    let tacticalGiftsSentCount = 0;
    let vipGiftsSentCount = 0;
    let founderFreeGiftsCount = 0;
    let giftCoinsMovedTotal = 0;
    for (const stat of topGifts) {
      const lowerName = stat.giftName.toLowerCase();
      const matched = catalog.find(
        (g) => g.name.trim().toLowerCase() === lowerName
      );
      const isVipGift = Boolean(matched?.isVipExclusive || matched?.tier === 'vip');
      if (isVipGift) {
        vipGiftsSentCount += stat.totalSent;
      } else {
        tacticalGiftsSentCount += stat.totalSent;
      }
      founderFreeGiftsCount += stat.founderFreeCount;
      giftCoinsMovedTotal += stat.totalCoinsMoved;
    }

    let finalWheelActivity = wheelActivity;
    let wheelUsedFallback = false;
    if (finalWheelActivity.length === 0 && typeof window !== 'undefined') {
      try {
        const localEntries: FounderWheelActivityRecord[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (!key || !key.startsWith('codlink_wheel_state_')) continue;
          const raw = window.localStorage.getItem(key);
          if (!raw) continue;
          const parsed = JSON.parse(raw) as {
            history?: Array<{
              id?: string;
              prizeLabel?: string;
              prizeType?: string;
              prizeValue?: number;
              giftId?: string;
              source?: string;
              createdAtIso?: string;
            }>;
          };
          const userId = key.replace('codlink_wheel_state_', '');
          if (Array.isArray(parsed.history)) {
            for (const h of parsed.history) {
              localEntries.push({
                id: String(h.id ?? `local-${i}-${localEntries.length}`),
                userId,
                gamerTag: profileMap.get(userId)?.gamerTag,
                avatarUrl: profileMap.get(userId)?.avatarUrl,
                prizeLabel: String(h.prizeLabel ?? 'Premio táctico'),
                prizeType: normalizeWheelPrizeType(h.prizeType),
                prizeValue: Math.max(1, toFiniteNumber(h.prizeValue ?? 1)),
                giftId: h.giftId ? String(h.giftId) : null,
                source: normalizeWheelSpinSource(h.source),
                createdAt: String(h.createdAtIso ?? new Date().toISOString()),
              });
            }
          }
        }
        const recentLocalEntries = localEntries.filter((entry) =>
          isWithinFounderRetention(entry.createdAt)
        );
        if (recentLocalEntries.length > 0) {
          recentLocalEntries.sort(
            (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
          );
          finalWheelActivity = recentLocalEntries.slice(0, 50);
          wheelUsedFallback = true;
        }
      } catch {
        // ignore localStorage read errors
      }
    }

    const totalPaidTicketsHeld = rawWheelSpins.reduce((sum, row) => {
      return (
        sum +
        toFiniteNumber(
          row.paid_tickets ?? row.extra_tickets ?? row.extra_spins ?? row.tickets ?? 0
        )
      );
    }, 0);

    const wheelSummary: FounderWheelSummary = {
      totalSpins: finalWheelActivity.length,
      freeSpins: finalWheelActivity.filter((item) => item.source === 'free').length,
      ticketSpins: finalWheelActivity.filter((item) => item.source === 'ticket').length,
      founderTestSpins: finalWheelActivity.filter(
        (item) => item.source === 'founder_test'
      ).length,
      totalPaidTicketsHeld,
      recentActivity: finalWheelActivity.slice(0, 25),
      usedFallback: wheelUsedFallback,
    };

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
        tacticalGiftsSentCount,
        vipGiftsSentCount,
        founderFreeGiftsCount,
        giftCoinsMovedTotal,
        activeVipCount,
        giftedByFounderCount,
        totalVipRecordsCount: vipSubscriptions.length,
        totalRegisteredUsers,
        vipSubscriptions,
        wheelSummary,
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
