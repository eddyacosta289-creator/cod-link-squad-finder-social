import { getGiftById } from '../data/gifts';
import {
  XP_REWARDS,
  calculateRankProgress,
  getRankByOrder,
} from '../data/ranks';
import { SupabaseGiftLogRow, SupabaseProfileRow, supabase } from '../lib/supabase';
import { GiftItem, RankItem, UserProfile } from '../types/codlink';
import { FOUNDER_EMAIL, FOUNDER_GAMER_TAG } from './sessionService';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isSupabaseUuid(value: string | undefined | null): boolean {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

function isMissingColumnError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    err.code === '42P01' ||
    /column .* does not exist|schema cache/i.test(err.message ?? '')
  );
}

export function applyXpGainToProfile(
  profile: UserProfile,
  deltaXp: number
): {
  profile: UserProfile;
  rankedUp: boolean;
  newRank: RankItem;
  xpAdded: number;
} {
  const safeDelta = Math.max(0, Math.floor(deltaXp));
  const prevXp = Math.max(0, Math.floor(profile.xp ?? 0));
  const prevLevel = Math.max(
    1,
    Math.min(12, Math.floor(profile.rankLevel ?? calculateRankProgress(prevXp).rankLevel))
  );

  const rawNextXp = prevXp + safeDelta;
  const nextXp = profile.isFounder ? Math.max(rawNextXp, 5000) : rawNextXp;
  const progress = calculateRankProgress(nextXp);
  const rankedUp = progress.rankLevel > prevLevel;

  const unlockedSet = new Set([
    ...(profile.unlockedRankIds ?? []),
    ...progress.unlockedRankIds,
  ]);
  const unlockedRankIds = Array.from(unlockedSet);

  const nextEquippedRankId = rankedUp
    ? progress.currentRank.id
    : unlockedRankIds.includes(profile.equippedRankId)
    ? profile.equippedRankId
    : progress.currentRank.id;

  return {
    profile: {
      ...profile,
      xp: nextXp,
      rankLevel: progress.rankLevel,
      unlockedRankIds,
      equippedRankId: nextEquippedRankId,
    },
    rankedUp,
    newRank: progress.currentRank,
    xpAdded: safeDelta,
  };
}

export function grantProfileCompletionTaskIfEligible(profile: UserProfile): {
  profile: UserProfile;
  awarded: boolean;
} {
  const completed = Array.isArray(profile.completedTaskIds)
    ? profile.completedTaskIds
    : [];
  const hasRequiredData =
    profile.onboardingCompleted &&
    profile.gamerTag.trim().length >= 3 &&
    profile.codUid.trim().length >= 4;

  if (!hasRequiredData || completed.includes('profile_complete')) {
    return { profile, awarded: false };
  }

  const nextCompleted = [...completed, 'profile_complete'];
  const gained = applyXpGainToProfile(
    { ...profile, completedTaskIds: nextCompleted },
    XP_REWARDS.PROFILE_COMPLETE
  );
  return {
    profile: gained.profile,
    awarded: true,
  };
}

export async function syncProgressionFieldsToSupabase(
  userId: string,
  fields: {
    xp?: number;
    rankLevel?: number;
    equippedRankId?: string;
    linkCoins?: number;
  }
): Promise<void> {
  if (!isSupabaseUuid(userId)) return;
  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    updated_at: nowIso,
  };
  if (typeof fields.xp === 'number') payload.xp = Math.max(0, Math.floor(fields.xp));
  if (typeof fields.rankLevel === 'number') {
    payload.rank_level = Math.max(1, Math.min(12, Math.floor(fields.rankLevel)));
  }
  if (fields.equippedRankId) payload.equipped_rank_id = fields.equippedRankId;
  if (typeof fields.linkCoins === 'number') {
    payload.link_coins = Math.max(0, Math.floor(fields.linkCoins));
  }

  try {
    const { error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', userId);

    if (error && isMissingColumnError(error)) {
      const minimal: Record<string, unknown> = {};
      if (typeof fields.xp === 'number') minimal.xp = Math.max(0, Math.floor(fields.xp));
      if (typeof fields.rankLevel === 'number') {
        minimal.rank_level = Math.max(1, Math.min(12, Math.floor(fields.rankLevel)));
      }
      if (typeof fields.linkCoins === 'number') {
        minimal.link_coins = Math.max(0, Math.floor(fields.linkCoins));
      }
      if (Object.keys(minimal).length > 0) {
        await supabase.from('profiles').update(minimal).eq('id', userId);
      }
    }
  } catch {
    // Ignore transient network errors
  }
}

export async function verifyAndSyncGiftTransactionInSupabase(input: {
  senderId: string;
  receiverId: string;
  gift: GiftItem;
  usesLinkCoins: boolean;
  isFounder?: boolean;
  localSenderCoinsBefore: number;
  senderNextXp: number;
  senderNextRankLevel: number;
  senderEquippedRankId: string;
  senderXpAwarded: number;
  receiverXpAwarded: number;
}): Promise<{
  ok: boolean;
  errorMessage?: string;
  confirmedSenderCoins: number;
  giftLogId?: string;
}> {
  const {
    senderId,
    receiverId,
    gift,
    usesLinkCoins,
    isFounder = false,
    localSenderCoinsBefore,
    senderNextXp,
    senderNextRankLevel,
    senderEquippedRankId,
    senderXpAwarded,
    receiverXpAwarded,
  } = input;

  let verifiedFounder = false;
  if (isFounder && isSupabaseUuid(senderId)) {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const sessionEmail = (session?.user?.email ?? '').trim().toLowerCase();
      const meta = (session?.user?.user_metadata ?? {}) as Record<
        string,
        unknown
      >;
      const metaUser = String(meta.username ?? meta.gamer_tag ?? '').trim();
      if (sessionEmail === FOUNDER_EMAIL) {
        if (metaUser === FOUNDER_GAMER_TAG) {
          verifiedFounder = true;
        } else {
          const { data: pRow } = await supabase
            .from('profiles')
            .select('username, gamer_tag')
            .eq('id', senderId)
            .maybeSingle();
          const rowTag = String(
            (pRow as { username?: string; gamer_tag?: string } | null)
              ?.username ||
              (pRow as { username?: string; gamer_tag?: string } | null)
                ?.gamer_tag ||
              ''
          ).trim();
          verifiedFounder = rowTag === FOUNDER_GAMER_TAG;
        }
      }
    } catch {
      verifiedFounder = false;
    }
  } else if (isFounder) {
    verifiedFounder = true;
  }

  const effectiveUsesCoins = !verifiedFounder && usesLinkCoins && gift.coinCost > 0;
  const isFree = verifiedFounder || gift.coinCost === 0 || !effectiveUsesCoins;
  let startingCoins = Math.max(0, Math.floor(localSenderCoinsBefore));

  // Si hay sesión real de Supabase y no es Fundador, verificamos saldo actual
  if (isSupabaseUuid(senderId) && !verifiedFounder) {
    try {
      const { data: senderRow } = await supabase
        .from('profiles')
        .select('link_coins')
        .eq('id', senderId)
        .maybeSingle();

      const serverCoins = (senderRow as { link_coins?: number | null } | null)
        ?.link_coins;
      if (typeof serverCoins === 'number' && Number.isFinite(serverCoins)) {
        startingCoins = Math.max(0, Math.floor(serverCoins));
      }
    } catch {
      // keep local fallback
    }
  }

  if (
    !verifiedFounder &&
    effectiveUsesCoins &&
    gift.coinCost > 0 &&
    startingCoins < gift.coinCost
  ) {
    return {
      ok: false,
      errorMessage: `Te faltan ${(gift.coinCost - startingCoins).toLocaleString(
        'es-ES'
      )} Link Coins para enviar ${gift.name}.`,
      confirmedSenderCoins: startingCoins,
    };
  }

  let nextSenderCoins = verifiedFounder
    ? startingCoins
    : effectiveUsesCoins && gift.coinCost > 0
    ? Math.max(0, startingCoins - gift.coinCost)
    : startingCoins;

  if (!isSupabaseUuid(senderId)) {
    return {
      ok: true,
      confirmedSenderCoins: nextSenderCoins,
    };
  }

  let rpcAlreadyLoggedGift = false;
  if (effectiveUsesCoins && gift.coinCost > 0 && isSupabaseUuid(receiverId)) {
    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc(
        'send_lc_or_gift',
        {
          p_recipient_id: receiverId,
          p_amount: gift.coinCost,
          p_gift_name: gift.name,
          p_gift_icon: gift.iconKey || gift.name,
        }
      );

      if (!rpcError) {
        if (rpcData && typeof rpcData === 'object') {
          const payload = rpcData as Record<string, unknown>;
          if (payload.ok === false || payload.success === false) {
            return {
              ok: false,
              errorMessage: String(
                payload.error ||
                  payload.message ||
                  'No se pudo enviar el regalo desde tu Monedero.'
              ),
              confirmedSenderCoins: startingCoins,
            };
          }
          const rawBal =
            payload.sender_balance ??
            payload.new_balance ??
            payload.balance ??
            payload.link_coins;
          if (!verifiedFounder && typeof rawBal === 'number' && Number.isFinite(rawBal)) {
            nextSenderCoins = Math.max(0, Math.floor(rawBal));
          }
        }
        // Check if RPC already created gift_logs row
        const cutoffIso = new Date(Date.now() - 12_000).toISOString();
        const { data: recentGift } = await supabase
          .from('gift_logs')
          .select('id')
          .eq('sender_id', senderId)
          .eq('receiver_id', receiverId)
          .eq('gift_id', gift.id)
          .gte('created_at', cutoffIso)
          .limit(1);
        if (Array.isArray(recentGift) && recentGift.length > 0) {
          rpcAlreadyLoggedGift = true;
        }
      } else {
        const missingRpc =
          rpcError.code === 'PGRST202' ||
          rpcError.code === '42883' ||
          /could not find the function|function .* does not exist/i.test(
            rpcError.message ?? ''
          );
        if (!missingRpc && !verifiedFounder) {
          return {
            ok: false,
            errorMessage:
              rpcError.message || 'No se pudo enviar el regalo.',
            confirmedSenderCoins: startingCoins,
          };
        }
      }
    } catch {
      // fallback to profile/gift_logs sync below
    }
  }

  // 1. Actualizar xp, rank_level y saldo (solo si no es Fundador y no se descontó vía RPC)
  await syncProgressionFieldsToSupabase(senderId, {
    xp: senderNextXp,
    rankLevel: senderNextRankLevel,
    equippedRankId: senderEquippedRankId,
    linkCoins: effectiveUsesCoins && !verifiedFounder ? nextSenderCoins : undefined,
  });

  // 2. Registrar transacción en public.gift_logs si aún no existe
  let giftLogId: string | undefined;
  if (isSupabaseUuid(receiverId) && !rpcAlreadyLoggedGift) {
    giftLogId = await insertGiftLogRow({
      senderId,
      receiverId,
      gift,
      isFree,
      senderXp: senderXpAwarded,
      receiverXp: receiverXpAwarded,
    });
  }

  // 2b. Registrar en public.gift_transactions (usado por ranking founder_top_gifts)
  if (isSupabaseUuid(receiverId)) {
    await insertGiftTransactionRow({
      senderId,
      receiverId,
      gift,
      isFounder: verifiedFounder,
    });
  }

  // 3. Otorgar XP adicional al receptor en public.profiles cuando es regalo de pago
  if (isSupabaseUuid(receiverId) && !isFree && receiverXpAwarded > 0) {
    await awardRecipientXpInSupabase(receiverId, receiverXpAwarded);
  }

  return {
    ok: true,
    confirmedSenderCoins: nextSenderCoins,
    giftLogId,
  };
}

export async function insertGiftTransactionRow(params: {
  senderId: string;
  receiverId: string;
  gift: GiftItem;
  isFounder: boolean;
}): Promise<string | undefined> {
  if (!isSupabaseUuid(params.senderId) || !isSupabaseUuid(params.receiverId)) {
    return undefined;
  }
  const nowIso = new Date().toISOString();
  const coinsCost = params.isFounder ? 0 : Math.max(0, Math.floor(params.gift.coinCost));
  const isFounderFree = Boolean(params.isFounder);

  const payloads: Record<string, unknown>[] = [
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_id: params.gift.id,
      gift_name: params.gift.name,
      coins_cost: coinsCost,
      is_founder_free: isFounderFree,
      created_at: nowIso,
    },
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_name: params.gift.name,
      coins_cost: coinsCost,
      is_founder_free: isFounderFree,
      created_at: nowIso,
    },
    {
      sender_id: params.senderId,
      recipient_id: params.receiverId,
      gift_id: params.gift.id,
      gift_name: params.gift.name,
      coins_cost: coinsCost,
      is_founder_free: isFounderFree,
      created_at: nowIso,
    },
    {
      sender_id: params.senderId,
      recipient_id: params.receiverId,
      gift_name: params.gift.name,
      coins_cost: coinsCost,
      is_founder_free: isFounderFree,
    },
    {
      sender_id: params.senderId,
      gift_name: params.gift.name,
      coins_cost: coinsCost,
      is_founder_free: isFounderFree,
    },
  ];

  for (const payload of payloads) {
    try {
      const { data, error } = await supabase
        .from('gift_transactions')
        .insert(payload)
        .select('id')
        .maybeSingle();

      if (!error) {
        return (data as { id?: string } | null)?.id;
      }
      if (!isMissingColumnError(error)) {
        return undefined;
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function insertLinkCoinsTransferTransactionRow(params: {
  senderId: string;
  receiverId: string;
  amount: number;
  isFounder: boolean;
}): Promise<string | undefined> {
  if (!isSupabaseUuid(params.senderId) || !isSupabaseUuid(params.receiverId)) {
    return undefined;
  }
  const cleanAmount = Math.max(0, Math.floor(params.amount));
  const coinsCost = params.isFounder ? 0 : cleanAmount;
  const isFounderFree = Boolean(params.isFounder);
  const nowIso = new Date().toISOString();
  const giftName =
    cleanAmount > 0
      ? `Regalo Link Coins (${cleanAmount.toLocaleString('es-ES')} LC)`
      : 'Regalo Link Coins';

  const payloads: Record<string, unknown>[] = [
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_id: 'link-coins-transfer',
      gift_name: giftName,
      coins_cost: coinsCost,
      is_founder_free: isFounderFree,
      created_at: nowIso,
    },
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_name: giftName,
      coins_cost: coinsCost,
      is_founder_free: isFounderFree,
      created_at: nowIso,
    },
    {
      sender_id: params.senderId,
      recipient_id: params.receiverId,
      gift_id: 'link-coins-transfer',
      gift_name: giftName,
      coins_cost: coinsCost,
      is_founder_free: isFounderFree,
      created_at: nowIso,
    },
    {
      sender_id: params.senderId,
      recipient_id: params.receiverId,
      gift_name: giftName,
      coins_cost: coinsCost,
      is_founder_free: isFounderFree,
    },
  ];

  for (const payload of payloads) {
    try {
      const { data, error } = await supabase
        .from('gift_transactions')
        .insert(payload)
        .select('id')
        .maybeSingle();

      if (!error) {
        return (data as { id?: string } | null)?.id;
      }
      if (!isMissingColumnError(error)) {
        return undefined;
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

async function insertGiftLogRow(params: {
  senderId: string;
  receiverId: string;
  gift: GiftItem;
  isFree: boolean;
  senderXp: number;
  receiverXp: number;
}): Promise<string | undefined> {
  const nowIso = new Date().toISOString();
  const spent = params.isFree ? 0 : params.gift.coinCost;
  const payloads: Record<string, unknown>[] = [
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_id: params.gift.id,
      gift_name: params.gift.name,
      coins_spent: spent,
      cost: spent,
      is_free: params.isFree,
      sender_xp: params.senderXp,
      receiver_xp: params.receiverXp,
      created_at: nowIso,
    },
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_id: params.gift.id,
      gift_name: params.gift.name,
      coins_spent: spent,
      is_free: params.isFree,
      created_at: nowIso,
    },
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_id: params.gift.id,
      gift_name: params.gift.name,
      cost: spent,
      is_free: params.isFree,
      sender_xp: params.senderXp,
      receiver_xp: params.receiverXp,
      created_at: nowIso,
    },
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_id: params.gift.id,
      gift_name: params.gift.name,
      coin_cost: spent,
      is_free: params.isFree,
      created_at: nowIso,
    },
    {
      sender_id: params.senderId,
      recipient_id: params.receiverId,
      gift_id: params.gift.id,
      gift_name: params.gift.name,
      coins_spent: spent,
      is_free: params.isFree,
    },
    {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_id: params.gift.id,
      is_free: params.isFree,
    },
  ];

  for (const payload of payloads) {
    try {
      const { data, error } = await supabase
        .from('gift_logs')
        .insert(payload)
        .select('id')
        .maybeSingle();

      if (!error) {
        return (data as { id?: string } | null)?.id;
      }
      if (!isMissingColumnError(error)) {
        return undefined;
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

async function awardRecipientXpInSupabase(
  receiverId: string,
  xpDelta: number
): Promise<boolean> {
  if (!isSupabaseUuid(receiverId) || xpDelta <= 0) return false;
  try {
    const { data: recRow, error: readErr } = await supabase
      .from('profiles')
      .select('xp, rank_level, equipped_rank_id')
      .eq('id', receiverId)
      .maybeSingle();

    if (readErr) return false;

    const typed = recRow as SupabaseProfileRow | null;
    const prevXp = Math.max(0, Math.floor(Number(typed?.xp ?? 0)));
    const nextXp = prevXp + xpDelta;
    const progress = calculateRankProgress(nextXp);
    const prevLevel = Math.max(
      1,
      Math.floor(Number(typed?.rank_level ?? calculateRankProgress(prevXp).rankLevel))
    );
    const nextEquipped =
      progress.rankLevel > prevLevel
        ? progress.currentRank.id
        : typed?.equipped_rank_id || getRankByOrder(progress.rankLevel).id;

    const { data: updatedRows, error: updateErr } = await supabase
      .from('profiles')
      .update({
        xp: nextXp,
        rank_level: progress.rankLevel,
        equipped_rank_id: nextEquipped,
        updated_at: new Date().toISOString(),
      })
      .eq('id', receiverId)
      .select('id');

    return !updateErr && Array.isArray(updatedRows) && updatedRows.length > 0;
  } catch {
    return false;
  }
}

export async function fetchIncomingGiftLogsForUser(
  userId: string
): Promise<SupabaseGiftLogRow[]> {
  if (!isSupabaseUuid(userId)) return [];
  try {
    const { data, error } = await supabase
      .from('gift_logs')
      .select('*')
      .eq('receiver_id', userId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (!error && Array.isArray(data)) {
      return data as SupabaseGiftLogRow[];
    }

    if (error && isMissingColumnError(error)) {
      const alt = await supabase
        .from('gift_logs')
        .select('*')
        .eq('recipient_id', userId)
        .limit(100);
      if (!alt.error && Array.isArray(alt.data)) {
        return alt.data as SupabaseGiftLogRow[];
      }
    }
    return [];
  } catch {
    return [];
  }
}

function formatGiftDateLabel(isoDate?: string | null): string {
  if (!isoDate) return 'Reciente';
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return 'Reciente';
  return new Date(ts).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
  });
}

function aggregateGiftLogs(
  rows: SupabaseGiftLogRow[],
  direction: 'received' | 'sent',
  nameById: Record<string, string>
): import('../types/codlink').UserGiftRecord[] {
  const byGiftId = new Map<
    string,
    { count: number; fromOrToTag: string; lastDateLabel: string }
  >();

  for (const row of rows) {
    if (!row?.gift_id) continue;
    const otherId =
      direction === 'received'
        ? row.sender_id
        : row.receiver_id || row.recipient_id || '';
    const actorTag = nameById[otherId] || 'Operador';
    const dateLabel = formatGiftDateLabel(row.created_at);
    const existing = byGiftId.get(row.gift_id);
    if (existing) {
      existing.count += 1;
    } else {
      byGiftId.set(row.gift_id, {
        count: 1,
        fromOrToTag: actorTag,
        lastDateLabel: dateLabel,
      });
    }
  }

  return Array.from(byGiftId.entries()).map(([giftId, entry]) => ({
    giftId,
    count: entry.count,
    direction,
    fromOrToTag: entry.fromOrToTag,
    lastDateLabel: entry.lastDateLabel,
  }));
}

export async function fetchUserGiftLogsSummary(
  targetUserId: string,
  nameById: Record<string, string>
): Promise<{
  receivedGifts: import('../types/codlink').UserGiftRecord[];
  sentGifts: import('../types/codlink').UserGiftRecord[];
  receivedRawLogs: SupabaseGiftLogRow[];
}> {
  if (!isSupabaseUuid(targetUserId)) {
    return { receivedGifts: [], sentGifts: [], receivedRawLogs: [] };
  }

  try {
    const [receivedRawLogs, sentRes] = await Promise.all([
      fetchIncomingGiftLogsForUser(targetUserId),
      supabase
        .from('gift_logs')
        .select('*')
        .eq('sender_id', targetUserId)
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    const sentRawLogs =
      !sentRes.error && Array.isArray(sentRes.data)
        ? (sentRes.data as SupabaseGiftLogRow[])
        : [];

    return {
      receivedGifts: aggregateGiftLogs(receivedRawLogs, 'received', nameById),
      sentGifts: aggregateGiftLogs(sentRawLogs, 'sent', nameById),
      receivedRawLogs,
    };
  } catch {
    return { receivedGifts: [], sentGifts: [], receivedRawLogs: [] };
  }
}

export function subscribeToIncomingGiftLogs(
  currentUserId: string,
  onIncomingLog: (row: SupabaseGiftLogRow) => void
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};

  const channel = supabase
    .channel(`codlink-gift-logs-${currentUserId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'gift_logs' },
      (payload) => {
        const row = payload.new as SupabaseGiftLogRow | undefined;
        if (!row) return;
        const targetId = (row.receiver_id || row.recipient_id || '').trim();
        const senderId = (row.sender_id || '').trim();
        if (
          targetId === currentUserId &&
          senderId &&
          senderId !== currentUserId
        ) {
          onIncomingLog(row);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export function resolveGiftXpSummary(gift: GiftItem, isFounder: boolean): {
  senderXp: number;
  receiverXp: number;
  isFreeGift: boolean;
} {
  const isFree = gift.coinCost === 0;
  if (isFree) {
    return {
      senderXp: XP_REWARDS.SEND_FREE_GIFT,
      receiverXp: 0,
      isFreeGift: true,
    };
  }
  if (isFounder) {
    return {
      senderXp: XP_REWARDS.SEND_FREE_GIFT,
      receiverXp: XP_REWARDS.SEND_PAID_GIFT_RECIPIENT,
      isFreeGift: true,
    };
  }
  return {
    senderXp: XP_REWARDS.SEND_PAID_GIFT_SENDER,
    receiverXp: XP_REWARDS.SEND_PAID_GIFT_RECIPIENT,
    isFreeGift: false,
  };
}

export function describeIncomingGiftLog(
  row: SupabaseGiftLogRow,
  senderName: string
): string {
  const gift = getGiftById(row.gift_id);
  const giftLabel = gift?.name || row.gift_name || 'un regalo';
  const recXp = Number(
    row.receiver_xp ?? (row.is_free ? 0 : XP_REWARDS.SEND_PAID_GIFT_RECIPIENT)
  );
  if (!row.is_free && recXp > 0) {
    return `${senderName} te envió ${giftLabel} (+${recXp} XP).`;
  }
  return `${senderName} te envió ${giftLabel}.`;
}

