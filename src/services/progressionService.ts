import { getGiftById } from '../data/gifts';
import {
  XP_REWARDS,
  calculateRankProgress,
  getRankByOrder,
} from '../data/ranks';
import { SupabaseGiftLogRow, SupabaseProfileRow, supabase } from '../lib/supabase';
import {
  GiftItem,
  RankItem,
  UserGiftUnitRecord,
  UserProfile,
} from '../types/codlink';
import { FOUNDER_EMAIL, FOUNDER_GAMER_TAG, isVipActive } from './sessionService';

/**
 * Calcula el precio final en Link Coins (LC) de un regalo:
 * - Fundador (Eddyboom28): siempre 0 LC ("Libre (Fundador)").
 * - Regalos VIP Premium con suscripción VIP activa: 20% de descuento automático.
 * - Resto de casos (sin VIP o Regalos Tácticos): precio base completo.
 */
export function getGiftFinalPrice(
  basePrice: number,
  category: string | boolean,
  isVipActiveFlag: boolean,
  isFounder: boolean
): number {
  if (isFounder === true) return 0;
  const safeBase = Math.max(0, Math.floor(Number(basePrice) || 0));
  const normalizedCategory =
    typeof category === 'boolean'
      ? category
        ? 'vip'
        : 'tacticos'
      : String(category ?? '').trim().toLowerCase();
  const isVipCategory =
    normalizedCategory === 'vip' || normalizedCategory.includes('vip');
  if (isVipCategory && isVipActiveFlag === true) {
    return Math.round(safeBase * 0.8);
  }
  return safeBase;
}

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
  receiverTag?: string;
  gift: GiftItem;
  usesLinkCoins: boolean;
  isFounder?: boolean;
  hasActiveVip?: boolean;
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
  handledByAtomicRpc?: boolean;
}> {
  const {
    senderId,
    receiverId,
    receiverTag,
    gift,
    usesLinkCoins,
    isFounder = false,
    hasActiveVip = false,
    localSenderCoinsBefore,
    senderNextXp,
    senderNextRankLevel,
    senderEquippedRankId,
    senderXpAwarded,
    receiverXpAwarded,
  } = input;

  const isSelfPurchase = senderId === receiverId;
  const effectiveReceiverXp = isSelfPurchase ? 0 : receiverXpAwarded;

  // REGLA ESTRICTA: la exención de fundador aplica ÚNICAMENTE cuando el REMITENTE es el fundador,
  // NUNCA cuando el fundador es el destinatario.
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
  } else if (isFounder && !isSupabaseUuid(senderId)) {
    verifiedFounder = true;
  }

  let effectiveHasVip = Boolean(hasActiveVip);
  let startingCoins = Math.max(0, Math.floor(localSenderCoinsBefore));

  if (isSupabaseUuid(senderId) && !verifiedFounder) {
    try {
      const { data: senderRow, error: senderErr } = await supabase
        .from('profiles')
        .select('link_coins, is_vip, vip_expires_at')
        .eq('id', senderId)
        .maybeSingle();

      if (!senderErr && senderRow) {
        const typedSender = senderRow as {
          link_coins?: number | null;
          is_vip?: boolean | null;
          vip_expires_at?: string | null;
        };
        if (
          typeof typedSender.link_coins === 'number' &&
          Number.isFinite(typedSender.link_coins)
        ) {
          startingCoins = Math.max(0, Math.floor(typedSender.link_coins));
        }
        if (typeof typedSender.is_vip === 'boolean') {
          effectiveHasVip = isVipActive(
            typedSender.is_vip,
            typedSender.vip_expires_at ?? null,
            false
          );
        }
      } else {
        const { data: balRow } = await supabase
          .from('profiles')
          .select('link_coins')
          .eq('id', senderId)
          .maybeSingle();

        const serverCoins = (balRow as { link_coins?: number | null } | null)
          ?.link_coins;
        if (typeof serverCoins === 'number' && Number.isFinite(serverCoins)) {
          startingCoins = Math.max(0, Math.floor(serverCoins));
        }
      }
    } catch {
      // keep local fallback
    }
  }

  const isVipGift = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
  const finalCoinCost = getGiftFinalPrice(
    gift.coinCost,
    isVipGift ? 'vip' : 'tacticos',
    effectiveHasVip,
    verifiedFounder
  );
  const effectiveUsesCoins =
    !verifiedFounder && usesLinkCoins && finalCoinCost > 0;
  const isFree = verifiedFounder || finalCoinCost === 0 || !effectiveUsesCoins;

  if (
    !verifiedFounder &&
    effectiveUsesCoins &&
    finalCoinCost > 0 &&
    startingCoins < finalCoinCost
  ) {
    return {
      ok: false,
      errorMessage: `Te faltan ${(finalCoinCost - startingCoins).toLocaleString(
        'es-ES'
      )} Link Coins para ${isSelfPurchase ? 'comprar' : 'enviar'} ${gift.name}.`,
      confirmedSenderCoins: startingCoins,
    };
  }

  let nextSenderCoins = verifiedFounder
    ? startingCoins
    : effectiveUsesCoins && finalCoinCost > 0
    ? Math.max(0, startingCoins - finalCoinCost)
    : startingCoins;

  if (!isSupabaseUuid(senderId)) {
    return {
      ok: true,
      confirmedSenderCoins: nextSenderCoins,
    };
  }

  if (!isSupabaseUuid(receiverId)) {
    return {
      ok: false,
      errorMessage: 'El operador destinatario no tiene una cuenta válida en Supabase.',
      confirmedSenderCoins: startingCoins,
    };
  }

  // 1. Intentar transacción atómica SECURITY DEFINER (send_gift_atomic)
  let atomicRpcMissing = false;
  try {
    const { data: atomicData, error: atomicError } = await supabase.rpc(
      'send_gift_atomic',
      {
        p_receiver_id: receiverId,
        p_gift_id: gift.id,
        p_gift_name: gift.name,
        p_gift_icon: gift.iconKey || gift.name,
        p_coin_cost: isFree ? 0 : finalCoinCost,
        p_sender_xp: senderXpAwarded,
        p_receiver_xp: effectiveReceiverXp,
      }
    );

    if (!atomicError) {
      if (atomicData && typeof atomicData === 'object') {
        const payload = atomicData as Record<string, unknown>;
        if (payload.ok === false || payload.success === false) {
          return {
            ok: false,
            errorMessage: String(
              payload.error ||
                payload.message ||
                'No se pudo completar el envío del regalo. Tu saldo no fue descontado.'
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
        const atomicGiftLogId =
          typeof payload.gift_log_id === 'string' && payload.gift_log_id.trim()
            ? payload.gift_log_id.trim()
            : undefined;

        await syncProgressionFieldsToSupabase(senderId, {
          rankLevel: senderNextRankLevel,
          equippedRankId: senderEquippedRankId,
        });

        await insertGiftTransactionRow({
          senderId,
          receiverId,
          gift,
          isFounder: verifiedFounder,
          coinsCostOverride: isFree ? 0 : finalCoinCost,
        });

        return {
          ok: true,
          confirmedSenderCoins: nextSenderCoins,
          giftLogId: atomicGiftLogId,
          handledByAtomicRpc: true,
        };
      }
    } else {
      atomicRpcMissing =
        atomicError.code === 'PGRST202' ||
        atomicError.code === '42883' ||
        /could not find the function|function .* does not exist/i.test(
          atomicError.message ?? ''
        );
      if (!atomicRpcMissing) {
        return {
          ok: false,
          errorMessage:
            atomicError.message ||
            'No se pudo completar la entrega del regalo. Tu saldo no fue modificado.',
          confirmedSenderCoins: startingCoins,
        };
      }
    }
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error de conexión al procesar el regalo. Tu saldo no fue descontado.',
      confirmedSenderCoins: startingCoins,
    };
  }

  // 2. Respaldo atómico en cliente si send_gift_atomic aún no está creada en Supabase:
  //    Entregar primero o revertir el descuento si falla gift_logs (nunca registrar -LC sin entrega).
  let debitedInFallback = false;
  if (effectiveUsesCoins && !verifiedFounder && finalCoinCost > 0) {
    const { error: debitErr } = await supabase
      .from('profiles')
      .update({
        link_coins: nextSenderCoins,
        updated_at: new Date().toISOString(),
      })
      .eq('id', senderId);

    if (debitErr) {
      return {
        ok: false,
        errorMessage:
          debitErr.message ||
          'No se pudo descontar Link Coins de tu monedero.',
        confirmedSenderCoins: startingCoins,
      };
    }
    debitedInFallback = true;
  }

  // Insertar en public.gift_logs de forma estricta (sin silenciar errores reales)
  const giftLogRes = await insertGiftLogRow({
    senderId,
    receiverId,
    gift,
    isFree,
    coinsSpentOverride: isFree ? 0 : finalCoinCost,
    senderXp: senderXpAwarded,
    receiverXp: effectiveReceiverXp,
  });

  if (!giftLogRes.id) {
    // ROLLBACK inmediato: restaurar link_coins si hubo descuento
    if (debitedInFallback) {
      await supabase
        .from('profiles')
        .update({
          link_coins: startingCoins,
          updated_at: new Date().toISOString(),
        })
        .eq('id', senderId)
        .then(() => undefined, () => undefined);
    }
    return {
      ok: false,
      errorMessage:
        giftLogRes.errorMessage ||
        'No se pudo entregar el regalo en la Vitrina del destinatario. Tu saldo fue conservado.',
      confirmedSenderCoins: startingCoins,
    };
  }

  // Solo después de confirmar gift_logs: registrar en wallet_transactions
  if (effectiveUsesCoins && !verifiedFounder && finalCoinCost > 0) {
    await insertGiftWalletLedgerRow({
      senderId,
      receiverId,
      receiverTag,
      gift,
      amount: finalCoinCost,
      isSelfPurchase,
    });
  }

  await syncProgressionFieldsToSupabase(senderId, {
    xp: senderNextXp,
    rankLevel: senderNextRankLevel,
    equippedRankId: senderEquippedRankId,
  });

  await insertGiftTransactionRow({
    senderId,
    receiverId,
    gift,
    isFounder: verifiedFounder,
    coinsCostOverride: isFree ? 0 : finalCoinCost,
  });

  if (!isSelfPurchase && !isFree && effectiveReceiverXp > 0) {
    await awardRecipientXpInSupabase(receiverId, effectiveReceiverXp);
  }

  return {
    ok: true,
    confirmedSenderCoins: nextSenderCoins,
    giftLogId: giftLogRes.id,
    handledByAtomicRpc: false,
  };
}

export async function insertGiftTransactionRow(params: {
  senderId: string;
  receiverId: string;
  gift: GiftItem;
  isFounder: boolean;
  coinsCostOverride?: number;
}): Promise<string | undefined> {
  if (!isSupabaseUuid(params.senderId) || !isSupabaseUuid(params.receiverId)) {
    return undefined;
  }
  const nowIso = new Date().toISOString();
  const rawCost =
    typeof params.coinsCostOverride === 'number'
      ? params.coinsCostOverride
      : params.gift.coinCost;
  const coinsCost = params.isFounder ? 0 : Math.max(0, Math.floor(rawCost));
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

async function insertGiftWalletLedgerRow(params: {
  senderId: string;
  receiverId: string;
  receiverTag?: string;
  gift: GiftItem;
  amount: number;
  isSelfPurchase: boolean;
}): Promise<void> {
  if (!isSupabaseUuid(params.senderId) || params.amount <= 0) return;
  const nowIso = new Date().toISOString();
  const description = params.isSelfPurchase
    ? `Compra para tu Vitrina: "${params.gift.name}"`
    : `Regalo "${params.gift.name}" enviado a ${params.receiverTag || 'Operador'}`;

  const payloads: Record<string, unknown>[] = [
    {
      user_id: params.senderId,
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      tx_type: params.isSelfPurchase ? 'gift_purchase' : 'gift_sent',
      amount: params.amount,
      gift_name: params.gift.name,
      gift_icon: params.gift.iconKey || params.gift.name,
      description,
      created_at: nowIso,
    },
    {
      user_id: params.senderId,
      sender_id: params.senderId,
      recipient_id: params.receiverId,
      type: params.isSelfPurchase ? 'gift_purchase' : 'gift_sent',
      amount: params.amount,
      gift_name: params.gift.name,
      description,
      created_at: nowIso,
    },
  ];

  for (const payload of payloads) {
    try {
      const { error } = await supabase.from('wallet_transactions').insert(payload);
      if (!error) return;
      if (!isMissingColumnError(error)) return;
    } catch {
      return;
    }
  }
}

export async function insertGiftLogRow(params: {
  senderId: string;
  receiverId: string;
  gift: GiftItem;
  isFree: boolean;
  coinsSpentOverride?: number;
  senderXp: number;
  receiverXp: number;
}): Promise<{ id?: string; errorMessage?: string }> {
  const nowIso = new Date().toISOString();
  const rawSpent =
    typeof params.coinsSpentOverride === 'number'
      ? params.coinsSpentOverride
      : params.gift.coinCost;
  const spent = params.isFree ? 0 : Math.max(0, Math.floor(rawSpent));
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

  let lastErrorMessage: string | undefined;
  for (const payload of payloads) {
    try {
      const { data, error } = await supabase
        .from('gift_logs')
        .insert(payload)
        .select('id')
        .maybeSingle();

      if (!error) {
        const insertedId = (data as { id?: string } | null)?.id;
        return { id: insertedId || `giftlog-${Date.now()}` };
      }
      lastErrorMessage = error.message;
      if (!isMissingColumnError(error)) {
        return { errorMessage: error.message };
      }
    } catch (err) {
      return {
        errorMessage:
          err instanceof Error ? err.message : 'Error al guardar en gift_logs.',
      };
    }
  }
  return { errorMessage: lastErrorMessage || 'No se pudo entregar el regalo en gift_logs.' };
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

export function formatGiftDateTimeLabel(isoDate?: string | null): string {
  if (!isoDate) return 'Ahora mismo';
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return 'Ahora mismo';
  return new Date(ts).toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function aggregateGiftLogs(
  rows: SupabaseGiftLogRow[],
  direction: 'received' | 'sent',
  nameById: Record<string, string>,
  targetUserId?: string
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
    const isSelf = Boolean(targetUserId && otherId === targetUserId);
    const actorTag = isSelf
      ? 'Compra propia'
      : nameById[otherId] || 'Operador';
    const dateLabel = formatGiftDateLabel(row.created_at);
    const existing = byGiftId.get(row.gift_id);
    if (existing) {
      existing.count += 1;
    } else {
      byGiftId.set(row.gift_id, {
        count: 1,
        fromOrToTag: direction === 'received' ? '' : actorTag,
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
  nameById: Record<string, string>,
  options?: {
    includeUnitDetails?: boolean;
    avatarById?: Record<string, string>;
  }
): Promise<{
  receivedGifts: import('../types/codlink').UserGiftRecord[];
  receivedGiftUnits: UserGiftUnitRecord[];
  sentGifts: import('../types/codlink').UserGiftRecord[];
  receivedRawLogs: SupabaseGiftLogRow[];
}> {
  if (!isSupabaseUuid(targetUserId)) {
    return {
      receivedGifts: [],
      receivedGiftUnits: [],
      sentGifts: [],
      receivedRawLogs: [],
    };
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

    const includeUnitDetails = Boolean(options?.includeUnitDetails);
    const resolvedNames: Record<string, string> = { ...nameById };
    const resolvedAvatars: Record<string, string> = {
      ...(options?.avatarById ?? {}),
    };

    if (includeUnitDetails && receivedRawLogs.length > 0) {
      const missingSenderIds = Array.from(
        new Set(
          receivedRawLogs
            .map((r) => (r.sender_id || '').trim())
            .filter(
              (sid) =>
                isSupabaseUuid(sid) &&
                sid !== targetUserId &&
                (!resolvedNames[sid] || !resolvedAvatars[sid])
            )
        )
      );

      if (missingSenderIds.length > 0) {
        try {
          const { data: senderRows } = await supabase
            .from('profiles')
            .select('id, username, gamer_tag, avatar_url')
            .in('id', missingSenderIds);
          if (Array.isArray(senderRows)) {
            for (const sr of senderRows as SupabaseProfileRow[]) {
              const tag = sr.username?.trim() || sr.gamer_tag?.trim();
              if (tag) resolvedNames[sr.id] = tag;
              if (sr.avatar_url) resolvedAvatars[sr.id] = sr.avatar_url;
            }
          }
        } catch {
          // keep fallback names
        }
      }
    }

    const receivedGiftUnits: UserGiftUnitRecord[] = includeUnitDetails
      ? receivedRawLogs
          .filter((row) => Boolean(row?.gift_id))
          .map((row, idx) => {
            const senderId = (row.sender_id || '').trim();
            const isSelfPurchase = senderId === targetUserId;
            const createdAtIso = row.created_at || new Date().toISOString();
            const coinsSpent = Math.max(
              0,
              Math.floor(
                Number(row.coins_spent ?? row.cost ?? row.coin_cost ?? 0) || 0
              )
            );
            return {
              id: String(row.id || `unit-${row.gift_id}-${idx}`),
              giftId: row.gift_id,
              senderId,
              senderTag: isSelfPurchase
                ? row.is_free && coinsSpent === 0
                  ? 'Premio · Ruleta Táctica'
                  : 'Compra propia'
                : resolvedNames[senderId] || 'Operador',
              senderAvatar: resolvedAvatars[senderId],
              isSelfPurchase,
              coinsSpent,
              createdAtIso,
              createdAtLabel: formatGiftDateTimeLabel(createdAtIso),
            };
          })
      : [];

    return {
      receivedGifts: aggregateGiftLogs(
        receivedRawLogs,
        'received',
        resolvedNames,
        targetUserId
      ),
      receivedGiftUnits,
      sentGifts: aggregateGiftLogs(
        sentRawLogs.filter(
          (row) => (row.receiver_id || row.recipient_id || '').trim() !== targetUserId
        ),
        'sent',
        resolvedNames,
        targetUserId
      ),
      receivedRawLogs,
    };
  } catch {
    return {
      receivedGifts: [],
      receivedGiftUnits: [],
      sentGifts: [],
      receivedRawLogs: [],
    };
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

export function resolveGiftXpSummary(
  gift: GiftItem,
  isFounder: boolean,
  isSelfPurchase = false
): {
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
      receiverXp: isSelfPurchase ? 0 : XP_REWARDS.SEND_PAID_GIFT_RECIPIENT,
      isFreeGift: true,
    };
  }
  return {
    senderXp: XP_REWARDS.SEND_PAID_GIFT_SENDER,
    receiverXp: isSelfPurchase ? 0 : XP_REWARDS.SEND_PAID_GIFT_RECIPIENT,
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

