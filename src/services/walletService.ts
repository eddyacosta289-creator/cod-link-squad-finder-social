import {
  SupabaseProfileRow,
  SupabaseWalletTransactionRow,
  supabase,
} from '../lib/supabase';
import {
  GiftItem,
  OtherPlayerProfile,
  WalletTransactionRecord,
} from '../types/codlink';
import { isSupabaseUuid } from './progressionService';

export interface SendLcOrGiftResult {
  ok: boolean;
  errorMessage?: string;
  updatedBalance?: number;
  isFounderUnlimited?: boolean;
  message?: string;
}

export interface GrantFounderVipResult {
  ok: boolean;
  message: string;
  vipExpiresAt?: string;
}

function isRpcMissingError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST202' ||
    err.code === '42883' ||
    /could not find the function|function .* does not exist/i.test(err.message ?? '')
  );
}

function isMissingColumnOrTableError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST204' ||
    err.code === 'PGRST205' ||
    err.code === '42703' ||
    err.code === '42P01' ||
    /column .* does not exist|relation .* does not exist|schema cache/i.test(
      err.message ?? ''
    )
  );
}

export async function sendLcOrGiftViaRpc(input: {
  recipientId: string;
  amount: number;
  giftName?: string | null;
  giftIcon?: string | null;
  isFounder: boolean;
  selectedGift?: GiftItem;
}): Promise<SendLcOrGiftResult> {
  if (!isSupabaseUuid(input.recipientId)) {
    return {
      ok: false,
      errorMessage: 'El destinatario seleccionado no es válido en Supabase.',
    };
  }

  const safeAmount = Math.max(0, Math.floor(Number(input.amount) || 0));
  if (safeAmount <= 0 && !input.selectedGift) {
    return {
      ok: false,
      errorMessage: 'Ingresa un monto válido de Link Coins mayor a 0.',
    };
  }

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const senderId = session?.user?.id;
    if (!senderId || !isSupabaseUuid(senderId)) {
      return {
        ok: false,
        errorMessage: 'Inicia sesión para usar tu Monedero de Link Coins.',
      };
    }

    if (senderId === input.recipientId) {
      return {
        ok: false,
        errorMessage: 'No puedes enviarte Link Coins o regalos a ti mismo.',
      };
    }

    const { data, error } = await supabase.rpc('send_lc_or_gift', {
      p_recipient_id: input.recipientId,
      p_amount: safeAmount,
      p_gift_name: input.giftName?.trim() || null,
      p_gift_icon: input.giftIcon?.trim() || null,
    });

    if (error) {
      if (isRpcMissingError(error)) {
        return {
          ok: false,
          errorMessage:
            'La función send_lc_or_gift no está disponible aún en Supabase.',
        };
      }
      return {
        ok: false,
        errorMessage:
          error.message || 'No se pudo completar la operación en tu Monedero.',
      };
    }

    if (data && typeof data === 'object') {
      const payload = data as Record<string, unknown>;
      if (payload.ok === false || payload.success === false) {
        return {
          ok: false,
          errorMessage: String(
            payload.error ||
              payload.message ||
              'Saldo insuficiente o transferencia rechazada.'
          ),
        };
      }

      const rawBalance =
        payload.sender_balance ??
        payload.new_balance ??
        payload.balance ??
        payload.link_coins;
      const parsedBalance =
        typeof rawBalance === 'number' && Number.isFinite(rawBalance)
          ? Math.max(0, Math.floor(rawBalance))
          : undefined;

      // Ensure gift showcase row exists in gift_logs when sending a catalog gift
      if (input.selectedGift) {
        await ensureGiftShowcaseRow({
          senderId,
          receiverId: input.recipientId,
          gift: input.selectedGift,
          coinsSpent: safeAmount,
          isFounder: input.isFounder,
        });
      }

      return {
        ok: true,
        updatedBalance: parsedBalance,
        isFounderUnlimited:
          Boolean(payload.is_founder) || input.isFounder,
        message:
          typeof payload.message === 'string' ? payload.message : undefined,
      };
    }

    if (input.selectedGift) {
      await ensureGiftShowcaseRow({
        senderId,
        receiverId: input.recipientId,
        gift: input.selectedGift,
        coinsSpent: safeAmount,
        isFounder: input.isFounder,
      });
    }

    return {
      ok: true,
      isFounderUnlimited: input.isFounder,
    };
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error inesperado al procesar la transferencia de Link Coins.',
    };
  }
}

async function invokeFounderVipRpc(
  rpcName: 'grant_founder_vip' | 'activate_paid_vip',
  targetUserId: string,
  defaultSuccessMessage: string
): Promise<GrantFounderVipResult> {
  if (!isSupabaseUuid(targetUserId)) {
    return {
      ok: false,
      message: 'El jugador seleccionado no es válido en Supabase.',
    };
  }

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const senderId = session?.user?.id;
    if (!senderId || !isSupabaseUuid(senderId)) {
      return {
        ok: false,
        message: 'Debes iniciar sesión con tu cuenta de Fundador.',
      };
    }

    if (senderId === targetUserId) {
      return {
        ok: false,
        message: 'La cuenta de Fundador ya cuenta con privilegios completos.',
      };
    }

    const { data, error } = await supabase.rpc(rpcName, {
      target_user_id: targetUserId,
    });

    if (error) {
      if (isRpcMissingError(error)) {
        return {
          ok: false,
          message: `La función ${rpcName} no está disponible aún en Supabase.`,
        };
      }
      return {
        ok: false,
        message:
          error.message || 'No se pudo activar la membresía VIP de 30 días.',
      };
    }

    if (data && typeof data === 'object') {
      const payload = data as Record<string, unknown>;
      if (payload.ok === false || payload.success === false) {
        return {
          ok: false,
          message: String(
            payload.error ||
              payload.message ||
              'No autorizado para ejecutar esta acción.'
          ),
        };
      }
      const rawExpiry = payload.vip_expires_at;
      const vipExpiresAt =
        typeof rawExpiry === 'string' && rawExpiry.trim()
          ? rawExpiry
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      return {
        ok: true,
        vipExpiresAt,
        message:
          typeof payload.message === 'string' && payload.message.trim()
            ? payload.message
            : defaultSuccessMessage,
      };
    }

    return {
      ok: true,
      vipExpiresAt: new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1000
      ).toISOString(),
      message: defaultSuccessMessage,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo completar la activación VIP.',
    };
  }
}

export async function grantFounderVipViaRpc(
  targetUserId: string
): Promise<GrantFounderVipResult> {
  return invokeFounderVipRpc(
    'grant_founder_vip',
    targetUserId,
    'Regalo de 30 días VIP activado para este jugador.'
  );
}

export async function activatePaidVipViaRpc(
  targetUserId: string
): Promise<GrantFounderVipResult> {
  return invokeFounderVipRpc(
    'activate_paid_vip',
    targetUserId,
    'Suscripción VIP pagada (30 días) activada para este jugador.'
  );
}

async function ensureGiftShowcaseRow(params: {
  senderId: string;
  receiverId: string;
  gift: GiftItem;
  coinsSpent: number;
  isFounder: boolean;
}): Promise<void> {
  try {
    const cutoffIso = new Date(Date.now() - 15_000).toISOString();
    const { data: recentRows } = await supabase
      .from('gift_logs')
      .select('id')
      .eq('sender_id', params.senderId)
      .eq('receiver_id', params.receiverId)
      .eq('gift_id', params.gift.id)
      .gte('created_at', cutoffIso)
      .limit(1);

    if (Array.isArray(recentRows) && recentRows.length > 0) {
      return;
    }

    await supabase.from('gift_logs').insert({
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_id: params.gift.id,
      gift_name: params.gift.name,
      coins_spent: params.isFounder ? 0 : params.coinsSpent,
      is_free: params.isFounder || params.coinsSpent === 0,
      created_at: new Date().toISOString(),
    });
  } catch {
    // Non-blocking showcase sync
  }
}

export function mapWalletTransactionRow(
  row: SupabaseWalletTransactionRow,
  currentUserId: string,
  playersById: Record<string, OtherPlayerProfile>
): WalletTransactionRecord | null {
  const id = String(row.id ?? '').trim();
  if (!id) return null;

  const senderId = (row.sender_id ?? '').trim();
  const receiverId = (row.receiver_id ?? row.recipient_id ?? '').trim();
  const rowUserId = (row.user_id ?? '').trim();
  const rawType = (row.type ?? row.tx_type ?? '').trim().toLowerCase();
  const rawAmount = Number(row.amount ?? row.coins ?? 0);
  const absAmount = Math.max(0, Math.floor(Math.abs(rawAmount)));

  let direction: 'in' | 'out' | 'neutral' = 'neutral';
  if (senderId && senderId === currentUserId && receiverId !== currentUserId) {
    direction = 'out';
  } else if (
    receiverId &&
    receiverId === currentUserId &&
    senderId !== currentUserId
  ) {
    direction = 'in';
  } else if (
    senderId &&
    senderId === currentUserId &&
    receiverId === currentUserId
  ) {
    direction = 'neutral';
  } else if (rawAmount < 0 || /send|sent|debit|gift_sent|transfer_out/.test(rawType)) {
    direction = 'out';
  } else if (
    (rawAmount > 0 ||
      /recharge|topup|deposit|credit|received|gift_received|transfer_in/.test(rawType)) &&
    senderId !== currentUserId
  ) {
    direction =
      rawType.includes('recharge') ||
      rawType.includes('purchase') ||
      rawType.includes('topup') ||
      rawType.includes('received') ||
      rowUserId === currentUserId
        ? 'in'
        : 'neutral';
  }

  const counterpartyId =
    direction === 'out'
      ? receiverId || undefined
      : direction === 'in'
      ? senderId || undefined
      : undefined;
  const counterpartyTag = counterpartyId
    ? playersById[counterpartyId]?.gamerTag || 'Operador'
    : undefined;

  const giftName = row.gift_name?.trim() || undefined;
  const giftIcon = row.gift_icon?.trim() || undefined;

  let description = row.description?.trim() || '';
  if (!description) {
    if (giftName) {
      if (direction === 'out') {
        description = `Regalo "${giftName}" enviado a ${
          counterpartyTag || 'un jugador'
        }`;
      } else {
        description =
          absAmount > 0
            ? `${counterpartyTag || 'Un jugador'} te envió ${absAmount.toLocaleString(
                'es-ES'
              )} LC / ${giftName}`
            : `${counterpartyTag || 'Un jugador'} te envió ${giftName}`;
      }
    } else if (
      rawType.includes('recharge') ||
      rawType.includes('purchase') ||
      rawType.includes('topup')
    ) {
      description = `Recarga de +${absAmount.toLocaleString('es-ES')} Link Coins`;
    } else if (direction === 'out') {
      description = `Envío de ${absAmount.toLocaleString('es-ES')} LC a ${
        counterpartyTag || 'un jugador'
      }`;
    } else if (direction === 'in') {
      description = `${
        counterpartyTag || 'Un jugador'
      } te envió ${absAmount.toLocaleString('es-ES')} LC`;
    } else {
      description = `Movimiento de ${absAmount.toLocaleString('es-ES')} Link Coins`;
    }
  }

  let txType: WalletTransactionRecord['txType'] = 'sent';
  if (
    rawType.includes('recharge') ||
    rawType.includes('purchase') ||
    rawType.includes('topup') ||
    rawType.includes('deposit')
  ) {
    txType = 'recharge';
  } else if (giftName || rawType.includes('gift')) {
    txType = direction === 'in' ? 'gift_received' : 'gift_sent';
  } else {
    txType = direction === 'in' ? 'received' : 'sent';
  }

  let createdAtLabel = 'Reciente';
  if (row.created_at) {
    const parsedTs = Date.parse(row.created_at);
    if (Number.isFinite(parsedTs)) {
      createdAtLabel = new Date(parsedTs).toLocaleString('es-ES', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }

  return {
    id,
    txType,
    amount: absAmount,
    isIncoming: direction === 'in',
    counterpartyId,
    counterpartyTag,
    giftName,
    giftIcon,
    description,
    createdAtLabel,
  };
}

export async function fetchWalletTransactions(
  userId: string,
  playersById: Record<string, OtherPlayerProfile>
): Promise<WalletTransactionRecord[]> {
  if (!isSupabaseUuid(userId)) return [];

  const filterCandidates = [
    `sender_id.eq.${userId},recipient_id.eq.${userId},receiver_id.eq.${userId},user_id.eq.${userId}`,
    `user_id.eq.${userId},sender_id.eq.${userId},recipient_id.eq.${userId}`,
    `user_id.eq.${userId},sender_id.eq.${userId},receiver_id.eq.${userId}`,
    `sender_id.eq.${userId},recipient_id.eq.${userId}`,
    `sender_id.eq.${userId},receiver_id.eq.${userId}`,
    `user_id.eq.${userId}`,
  ];

  try {
    for (const orFilter of filterCandidates) {
      const { data, error } = await supabase
        .from('wallet_transactions')
        .select('*')
        .or(orFilter)
        .order('created_at', { ascending: false })
        .limit(50);

      if (!error && Array.isArray(data)) {
        return (data as SupabaseWalletTransactionRow[])
          .map((r) => mapWalletTransactionRow(r, userId, playersById))
          .filter((r): r is WalletTransactionRecord => Boolean(r));
      }

      if (error && !isMissingColumnOrTableError(error)) {
        return [];
      }
    }

    return [];
  } catch {
    return [];
  }
}

export function subscribeToWalletChanges(
  currentUserId: string,
  onWalletTxChange: (insertedRow?: SupabaseWalletTransactionRow) => void,
  onOwnProfileChange: (row: SupabaseProfileRow) => void
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};

  const channel = supabase
    .channel(`codlink-wallet-${currentUserId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'wallet_transactions' },
      (payload) => {
        const newRow =
          payload.eventType === 'INSERT'
            ? (payload.new as SupabaseWalletTransactionRow | undefined)
            : undefined;
        onWalletTxChange(newRow);
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'profiles',
        filter: `id=eq.${currentUserId}`,
      },
      (payload) => {
        const nextRow = payload.new as SupabaseProfileRow | undefined;
        if (nextRow && nextRow.id === currentUserId) {
          onOwnProfileChange(nextRow);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
