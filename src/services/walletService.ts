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
import {
  insertGiftTransactionRow,
  insertLinkCoinsTransferTransactionRow,
  isSupabaseUuid,
} from './progressionService';
import {
  FOUNDER_EMAIL,
  FOUNDER_GAMER_TAG,
  isVipActive,
} from './sessionService';

export interface SendLcOrGiftResult {
  ok: boolean;
  errorMessage?: string;
  updatedBalance?: number;
  isFounderUnlimited?: boolean;
  message?: string;
  handledByAtomicRpc?: boolean;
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
  note?: string | null;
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

    const sessionEmail = (session?.user?.email ?? '').toLowerCase().trim();
    const meta = (session?.user?.user_metadata ?? {}) as Record<string, unknown>;
    const metaUsername = String(meta.username ?? '').toLowerCase().trim();
    const metaGamerTag = String(meta.gamer_tag ?? '').toLowerCase().trim();
    const targetTag = FOUNDER_GAMER_TAG.toLowerCase();
    let effectiveFounder =
      Boolean(input.isFounder) &&
      (sessionEmail === FOUNDER_EMAIL ||
        metaUsername === targetTag ||
        metaGamerTag === targetTag);
    if (Boolean(input.isFounder) && !effectiveFounder) {
      const check = await verifyCurrentSessionIsStrictFounder();
      effectiveFounder = check.ok;
    }
    const effectiveAmount = effectiveFounder ? 0 : safeAmount;

    if (!effectiveFounder && safeAmount > 0) {
      const { data: senderRow } = await supabase
        .from('profiles')
        .select('link_coins')
        .eq('id', senderId)
        .maybeSingle();
      const serverCoins = (senderRow as { link_coins?: number | null } | null)
        ?.link_coins;
      if (
        typeof serverCoins === 'number' &&
        Number.isFinite(serverCoins) &&
        serverCoins < safeAmount
      ) {
        return {
          ok: false,
          errorMessage: `Saldo insuficiente. Te faltan ${(
            safeAmount - Math.max(0, Math.floor(serverCoins))
          ).toLocaleString('es-ES')} Link Coins.`,
        };
      }
    }

    if (input.selectedGift) {
      const { data: atomicData, error: atomicError } = await supabase.rpc(
        'send_gift_atomic',
        {
          p_receiver_id: input.recipientId,
          p_gift_id: input.selectedGift.id,
          p_gift_name: input.selectedGift.name,
          p_gift_icon:
            input.selectedGift.iconKey || input.selectedGift.name,
          p_coin_cost: effectiveAmount,
          p_sender_xp: 0,
          p_receiver_xp: 0,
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
                  'No se pudo entregar el regalo. Tu saldo no fue modificado.'
              ),
            };
          }
          const rawBalance =
            payload.sender_balance ??
            payload.new_balance ??
            payload.balance ??
            payload.link_coins;
          const parsedBalance =
            !effectiveFounder &&
            typeof rawBalance === 'number' &&
            Number.isFinite(rawBalance)
              ? Math.max(0, Math.floor(rawBalance))
              : undefined;

          await insertGiftTransactionRow({
            senderId,
            receiverId: input.recipientId,
            gift: input.selectedGift,
            isFounder: effectiveFounder,
            coinsCostOverride: effectiveAmount,
          });

          return {
            ok: true,
            updatedBalance: parsedBalance,
            isFounderUnlimited:
              Boolean(payload.is_founder) || effectiveFounder,
            handledByAtomicRpc: true,
          };
        }
      } else if (!isRpcMissingError(atomicError)) {
        return {
          ok: false,
          errorMessage:
            atomicError.message ||
            'No se pudo entregar el regalo en Supabase. Tu saldo fue conservado.',
        };
      }
    }

    if (!input.selectedGift && safeAmount > 0) {
      const { data: lcData, error: lcError } = await supabase.rpc(
        'transfer_link_coins_atomic',
        {
          p_receiver_id: input.recipientId,
          p_amount: safeAmount,
          p_note: input.note?.trim() || null,
        }
      );

      if (!lcError) {
        if (lcData && typeof lcData === 'object') {
          const payload = lcData as Record<string, unknown>;
          if (payload.ok === false || payload.success === false) {
            return {
              ok: false,
              errorMessage: String(
                payload.error ||
                  payload.message ||
                  'No se pudo completar la transferencia de Link Coins. Tu saldo fue conservado.'
              ),
            };
          }
          const rawBalance =
            payload.sender_balance ??
            payload.new_balance ??
            payload.balance ??
            payload.link_coins;
          const parsedBalance =
            !effectiveFounder &&
            typeof rawBalance === 'number' &&
            Number.isFinite(rawBalance)
              ? Math.max(0, Math.floor(rawBalance))
              : undefined;

          return {
            ok: true,
            updatedBalance: parsedBalance,
            isFounderUnlimited:
              Boolean(payload.is_founder) || effectiveFounder,
            handledByAtomicRpc: true,
          };
        }
      } else if (!isRpcMissingError(lcError)) {
        return {
          ok: false,
          errorMessage:
            lcError.message ||
            'No se pudo completar la transferencia de Link Coins en Supabase.',
        };
      }
    }

    const { data, error } =
      effectiveFounder && !input.selectedGift
        ? {
            data: null,
            error: {
              code: 'PGRST202',
              message: 'function send_lc_or_gift skipped for founder transfer',
            },
          }
        : await supabase.rpc('send_lc_or_gift', {
            p_recipient_id: input.recipientId,
            p_amount: effectiveAmount,
            p_gift_name: input.giftName?.trim() || null,
            p_gift_icon: input.giftIcon?.trim() || null,
          });

    if (error) {
      if (isRpcMissingError(error)) {
        // Respaldo con verificación de entrega y rollback si RLS bloquea actualización del destinatario
        let previousSenderCoins = 0;
        let updatedSenderBal: number | undefined = undefined;
        let debitedSender = false;

        if (!effectiveFounder && safeAmount > 0) {
          const { data: sRow } = await supabase
            .from('profiles')
            .select('link_coins')
            .eq('id', senderId)
            .maybeSingle();
          previousSenderCoins = Math.max(
            0,
            Math.floor(
              Number(
                (sRow as { link_coins?: number | null } | null)?.link_coins ?? 0
              )
            )
          );
          if (previousSenderCoins < safeAmount) {
            return {
              ok: false,
              errorMessage: `Saldo insuficiente. Te faltan ${(
                safeAmount - previousSenderCoins
              ).toLocaleString('es-ES')} Link Coins.`,
            };
          }
          updatedSenderBal = previousSenderCoins - safeAmount;
          const { error: debitErr } = await supabase
            .from('profiles')
            .update({
              link_coins: updatedSenderBal,
              updated_at: new Date().toISOString(),
            })
            .eq('id', senderId);
          if (debitErr) {
            return {
              ok: false,
              errorMessage:
                debitErr.message ||
                'No se pudo descontar Link Coins de tu monedero.',
            };
          }
          debitedSender = true;
        }

        // Solo sumar Link Coins al destinatario cuando se transfiere LC directo (NO en regalos de catálogo)
        if (!input.selectedGift && safeAmount > 0) {
          const { data: rRow, error: rLookupErr } = await supabase
            .from('profiles')
            .select('link_coins')
            .eq('id', input.recipientId)
            .maybeSingle();

          const currentReceiverCoins = Math.max(
            0,
            Math.floor(
              Number(
                (rRow as { link_coins?: number | null } | null)?.link_coins ??
                  0
              )
            )
          );
          const { error: creditErr } = rLookupErr
            ? { error: rLookupErr }
            : await supabase
                .from('profiles')
                .update({
                  link_coins: currentReceiverCoins + safeAmount,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', input.recipientId);

          if (creditErr) {
            if (debitedSender) {
              await supabase
                .from('profiles')
                .update({
                  link_coins: previousSenderCoins,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', senderId)
                .then(() => undefined, () => undefined);
            }
            return {
              ok: false,
              errorMessage:
                'No se pudo acreditar los Link Coins al destinatario. Activa la función SQL transfer_link_coins_atomic en Supabase; tu saldo no fue descontado.',
            };
          }

          const nowIso = new Date().toISOString();
          const senderLabel =
            String(meta.gamer_tag ?? meta.username ?? 'Operador').trim() ||
            'Operador';
          await supabase
            .from('wallet_transactions')
            .insert([
              {
                user_id: senderId,
                sender_id: senderId,
                receiver_id: input.recipientId,
                tx_type: effectiveFounder ? 'founder_grant' : 'sent',
                amount: safeAmount,
                description: effectiveFounder
                  ? `Regalaste +${safeAmount.toLocaleString('es-ES')} LC (Fundador · sin descuento)`
                  : `Envío de ${safeAmount.toLocaleString('es-ES')} LC`,
                created_at: nowIso,
              },
              {
                user_id: input.recipientId,
                sender_id: senderId,
                receiver_id: input.recipientId,
                tx_type: 'received',
                amount: safeAmount,
                description: `${senderLabel} te envió +${safeAmount.toLocaleString('es-ES')} Link Coins`,
                created_at: nowIso,
              },
            ])
            .then(() => undefined, () => undefined);
        }

        if (input.selectedGift) {
          const delivered = await ensureGiftShowcaseRow({
            senderId,
            receiverId: input.recipientId,
            gift: input.selectedGift,
            coinsSpent: effectiveAmount,
            isFounder: effectiveFounder,
          });
          if (!delivered) {
            if (debitedSender) {
              await supabase
                .from('profiles')
                .update({
                  link_coins: previousSenderCoins,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', senderId)
                .then(() => undefined, () => undefined);
            }
            return {
              ok: false,
              errorMessage:
                'No se pudo entregar el regalo en la Vitrina del destinatario. Tu saldo fue restaurado.',
            };
          }
          await insertGiftTransactionRow({
            senderId,
            receiverId: input.recipientId,
            gift: input.selectedGift,
            isFounder: effectiveFounder,
          });
        } else if (safeAmount > 0) {
          await insertLinkCoinsTransferTransactionRow({
            senderId,
            receiverId: input.recipientId,
            amount: safeAmount,
            isFounder: effectiveFounder,
          });
        }

        return {
          ok: true,
          updatedBalance: updatedSenderBal,
          isFounderUnlimited: effectiveFounder,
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
        !effectiveFounder &&
        typeof rawBalance === 'number' &&
        Number.isFinite(rawBalance)
          ? Math.max(0, Math.floor(rawBalance))
          : undefined;

      if (input.selectedGift) {
        await ensureGiftShowcaseRow({
          senderId,
          receiverId: input.recipientId,
          gift: input.selectedGift,
          coinsSpent: effectiveAmount,
          isFounder: effectiveFounder,
        });
        await insertGiftTransactionRow({
          senderId,
          receiverId: input.recipientId,
          gift: input.selectedGift,
          isFounder: effectiveFounder,
        });
      } else if (safeAmount > 0) {
        await insertLinkCoinsTransferTransactionRow({
          senderId,
          receiverId: input.recipientId,
          amount: safeAmount,
          isFounder: effectiveFounder,
        });
      }

      return {
        ok: true,
        updatedBalance: parsedBalance,
        isFounderUnlimited:
          Boolean(payload.is_founder) || effectiveFounder,
        message:
          typeof payload.message === 'string' ? payload.message : undefined,
      };
    }

    if (input.selectedGift) {
      await ensureGiftShowcaseRow({
        senderId,
        receiverId: input.recipientId,
        gift: input.selectedGift,
        coinsSpent: effectiveAmount,
        isFounder: effectiveFounder,
      });
      await insertGiftTransactionRow({
        senderId,
        receiverId: input.recipientId,
        gift: input.selectedGift,
        isFounder: effectiveFounder,
      });
    } else if (safeAmount > 0) {
      await insertLinkCoinsTransferTransactionRow({
        senderId,
        receiverId: input.recipientId,
        amount: safeAmount,
        isFounder: effectiveFounder,
      });
    }

    return {
      ok: true,
      isFounderUnlimited: effectiveFounder,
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

export async function verifyCurrentSessionIsStrictFounder(
  fallbackIdentity?: {
    email?: string | null;
    gamerTag?: string | null;
    username?: string | null;
  } | null
): Promise<{
  ok: boolean;
  userId?: string;
  errorMessage?: string;
}> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user || !isSupabaseUuid(user.id)) {
    return {
      ok: false,
      errorMessage: 'Debes iniciar sesión con la cuenta de Director Fundador.',
    };
  }

  const targetTag = FOUNDER_GAMER_TAG.toLowerCase();
  const cleanEmail = (user.email ?? '').toLowerCase().trim();
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const metaUsername = String(meta.username ?? '').toLowerCase().trim();
  const metaGamerTag = String(meta.gamer_tag ?? '').toLowerCase().trim();
  const fallbackEmail = (fallbackIdentity?.email ?? '').toLowerCase().trim();
  const fallbackUsername = (fallbackIdentity?.username ?? '')
    .toLowerCase()
    .trim();
  const fallbackGamerTag = (fallbackIdentity?.gamerTag ?? '')
    .toLowerCase()
    .trim();

  if (
    cleanEmail === FOUNDER_EMAIL ||
    metaUsername === targetTag ||
    metaGamerTag === targetTag ||
    fallbackEmail === FOUNDER_EMAIL ||
    fallbackUsername === targetTag ||
    fallbackGamerTag === targetTag
  ) {
    return { ok: true, userId: user.id };
  }

  const { data: profileRow } = await supabase
    .from('profiles')
    .select('username, gamer_tag, email')
    .eq('id', user.id)
    .maybeSingle();

  const rowObj = profileRow as {
    username?: string | null;
    gamer_tag?: string | null;
    email?: string | null;
  } | null;
  const dbUsername = String(rowObj?.username ?? '').toLowerCase().trim();
  const dbGamerTag = String(rowObj?.gamer_tag ?? '').toLowerCase().trim();
  const dbEmail = String(rowObj?.email ?? '').toLowerCase().trim();

  if (
    dbEmail === FOUNDER_EMAIL ||
    dbUsername === targetTag ||
    dbGamerTag === targetTag
  ) {
    return { ok: true, userId: user.id };
  }

  return {
    ok: false,
    errorMessage:
      'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).',
  };
}

async function upsertVipSubscriptionRow(params: {
  targetUserId: string;
  giftedByFounder: boolean;
  grantedByEmail: string;
  expiresAtIso: string;
}): Promise<{ ok: boolean; errorMessage?: string }> {
  const nowIso = new Date().toISOString();
  const fullUpdate = {
    is_vip: true,
    gifted_by_founder: params.giftedByFounder,
    granted_by_email: params.grantedByEmail,
    expires_at: params.expiresAtIso,
    updated_at: nowIso,
  };
  const altExpiryUpdate = {
    is_vip: true,
    gifted_by_founder: params.giftedByFounder,
    granted_by_email: params.grantedByEmail,
    vip_expires_at: params.expiresAtIso,
  };
  const minimalUpdate = {
    is_vip: true,
    gifted_by_founder: params.giftedByFounder,
    granted_by_email: params.grantedByEmail,
  };

  try {
    const { data: existingRow, error: lookupError } = await supabase
      .from('vip_subscriptions')
      .select('id')
      .eq('user_id', params.targetUserId)
      .maybeSingle();

    if (lookupError && isMissingColumnOrTableError(lookupError)) {
      // Fallback: attempt direct insert if select failed on column check
    }

    const candidates = [fullUpdate, altExpiryUpdate, minimalUpdate];
    if (existingRow && (existingRow as { id?: string }).id) {
      for (const payload of candidates) {
        const { error } = await supabase
          .from('vip_subscriptions')
          .update(payload)
          .eq('user_id', params.targetUserId);
        if (!error) return { ok: true };
        if (!isMissingColumnOrTableError(error)) {
          return { ok: false, errorMessage: error.message };
        }
      }
    } else {
      for (const payload of candidates) {
        const insertPayload = {
          user_id: params.targetUserId,
          ...payload,
        };
        const { error } = await supabase
          .from('vip_subscriptions')
          .insert(insertPayload);
        if (!error) return { ok: true };
        if (error.code === '23505') {
          const { error: updateErr } = await supabase
            .from('vip_subscriptions')
            .update(payload)
            .eq('user_id', params.targetUserId);
          if (!updateErr) return { ok: true };
        }
        if (!isMissingColumnOrTableError(error)) {
          return { ok: false, errorMessage: error.message };
        }
      }
    }
    return { ok: false, errorMessage: 'No se pudo guardar en vip_subscriptions.' };
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar vip_subscriptions.',
    };
  }
}

export async function grantFounderVipViaRpc(
  targetUserId: string
): Promise<GrantFounderVipResult> {
  if (!isSupabaseUuid(targetUserId)) {
    return {
      ok: false,
      message: 'El jugador seleccionado no es válido en Supabase.',
    };
  }

  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok || !founderCheck.userId) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción disponible exclusivamente para el Director Fundador.',
    };
  }

  if (founderCheck.userId === targetUserId) {
    return {
      ok: false,
      message: 'La cuenta de Fundador ya cuenta con privilegios completos.',
    };
  }

  const defaultExpiry = new Date(
    Date.now() + 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  // 1. Ejecutar RPC si está disponible en Supabase (o continuar con vip_subscriptions + profiles)
  const rpcRes = await invokeFounderVipRpc(
    'grant_founder_vip',
    targetUserId,
    'Suscripción VIP regalada exitosamente por el Director Fundador.'
  );

  const finalExpiry = rpcRes.vipExpiresAt || defaultExpiry;

  // 2. Guardar / actualizar registro oficial en public.vip_subscriptions
  const vipSubRes = await upsertVipSubscriptionRow({
    targetUserId,
    giftedByFounder: true,
    grantedByEmail: FOUNDER_EMAIL,
    expiresAtIso: finalExpiry,
  });

  if (!rpcRes.ok) {
    // Si el RPC no existe todavía pero vip_subscriptions se guardó, también actualizamos profiles como respaldo
    if (vipSubRes.ok) {
      await supabase
        .from('profiles')
        .update({
          is_vip: true,
          vip_expires_at: finalExpiry,
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetUserId)
        .then(() => {}, () => {});

      return {
        ok: true,
        vipExpiresAt: finalExpiry,
        message: 'Suscripción VIP regalada por el Director Fundador (30 días).',
      };
    }
    return rpcRes;
  }

  if (!vipSubRes.ok && vipSubRes.errorMessage) {
    return {
      ok: false,
      message: vipSubRes.errorMessage,
    };
  }

  return {
    ok: true,
    vipExpiresAt: finalExpiry,
    message: rpcRes.message,
  };
}

export async function activatePaidVipViaRpc(
  targetUserId: string
): Promise<GrantFounderVipResult> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción disponible exclusivamente para el Director Fundador.',
    };
  }

  const defaultExpiry = new Date(
    Date.now() + 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  const rpcRes = await invokeFounderVipRpc(
    'activate_paid_vip',
    targetUserId,
    'Suscripción VIP pagada (30 días) activada para este jugador.'
  );

  const finalExpiry = rpcRes.vipExpiresAt || defaultExpiry;
  const vipSubRes = await upsertVipSubscriptionRow({
    targetUserId,
    giftedByFounder: false,
    grantedByEmail: FOUNDER_EMAIL,
    expiresAtIso: finalExpiry,
  });

  if (!rpcRes.ok) {
    if (vipSubRes.ok) {
      await supabase
        .from('profiles')
        .update({
          is_vip: true,
          vip_expires_at: finalExpiry,
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetUserId)
        .then(() => {}, () => {});

      return {
        ok: true,
        vipExpiresAt: finalExpiry,
        message: 'Suscripción VIP pagada (30 días) activada para este jugador.',
      };
    }
    return rpcRes;
  }

  return rpcRes;
}

async function ensureGiftShowcaseRow(params: {
  senderId: string;
  receiverId: string;
  gift: GiftItem;
  coinsSpent: number;
  isFounder: boolean;
}): Promise<boolean> {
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
      return true;
    }

    const { error } = await supabase.from('gift_logs').insert({
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      gift_id: params.gift.id,
      gift_name: params.gift.name,
      coins_spent: params.isFounder ? 0 : params.coinsSpent,
      is_free: params.isFounder || params.coinsSpent === 0,
      created_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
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
  if (
    rowUserId &&
    rowUserId !== currentUserId &&
    ((rawType === 'sent' && rowUserId === senderId) ||
      (rawType === 'founder_grant' && rowUserId === senderId) ||
      (rawType === 'received' && rowUserId === receiverId))
  ) {
    return null;
  }

  const rawAmount = Number(row.amount ?? row.coins ?? 0);
  const absAmount = Math.max(0, Math.floor(Math.abs(rawAmount)));
  const isSelfGiftPurchase =
    rawType === 'gift_purchase' ||
    (senderId === currentUserId &&
      receiverId === currentUserId &&
      Boolean(row.gift_name));

  let direction: 'in' | 'out' | 'neutral' = 'neutral';
  if (isSelfGiftPurchase) {
    direction = 'out';
  } else if (rawType === 'founder_grant' && senderId === currentUserId) {
    direction = 'neutral';
  } else if (senderId && senderId === currentUserId && receiverId !== currentUserId) {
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

  const counterpartyId = isSelfGiftPurchase
    ? undefined
    : direction === 'out'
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
      if (isSelfGiftPurchase) {
        description = `Compra para tu Vitrina: "${giftName}"`;
      } else if (direction === 'out') {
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

export async function fetchActiveVipSubscriptionForUser(
  userId: string
): Promise<{ isVip: boolean; expiresAt: string | null } | null> {
  if (!isSupabaseUuid(userId)) return null;
  try {
    const { data, error } = await supabase
      .from('vip_subscriptions')
      .select('is_vip, expires_at, vip_expires_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      // Fallback query without updated_at / vip_expires_at if schema differs
      const fallback = await supabase
        .from('vip_subscriptions')
        .select('is_vip, expires_at')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();
      if (fallback.error || !fallback.data) return null;
      const row = fallback.data as {
        is_vip?: boolean | null;
        expires_at?: string | null;
      };
      const expiry = row.expires_at ?? null;
      return {
        isVip: isVipActive(Boolean(row.is_vip), expiry),
        expiresAt: expiry,
      };
    }

    if (!data) return null;
    const row = data as {
      is_vip?: boolean | null;
      expires_at?: string | null;
      vip_expires_at?: string | null;
    };
    const expiry = row.expires_at ?? row.vip_expires_at ?? null;
    return {
      isVip: isVipActive(Boolean(row.is_vip), expiry),
      expiresAt: expiry,
    };
  } catch {
    return null;
  }
}

export function subscribeToOwnVipSubscription(
  currentUserId: string,
  onVipChange: (next: { isVip: boolean; expiresAt: string | null }) => void
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};

  const channel = supabase
    .channel(`codlink-vip-sub-${currentUserId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'vip_subscriptions',
        filter: `user_id=eq.${currentUserId}`,
      },
      (payload) => {
        const row = (payload.new ?? {}) as {
          is_vip?: boolean | null;
          expires_at?: string | null;
          vip_expires_at?: string | null;
        };
        const expiry = row.expires_at ?? row.vip_expires_at ?? null;
        onVipChange({
          isVip: isVipActive(Boolean(row.is_vip), expiry),
          expiresAt: expiry,
        });
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
