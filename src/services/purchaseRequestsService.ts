import {
  SupabasePurchaseRequestRow,
  SupabaseWalletTransactionRow,
  supabase,
} from '../lib/supabase';
import {
  OtherPlayerProfile,
  PurchaseRequestRecord,
  PurchaseRequestStatus,
  UserProfile,
} from '../types/codlink';
import { sendDirectMessageInSupabase } from './directMessagesService';
import { formatRelativeTimeLabel } from './feedService';
import { isSupabaseUuid } from './progressionService';
import {
  FOUNDER_EMAIL,
  FOUNDER_GAMER_TAG,
  isFounderGamerTag,
} from './sessionService';
import {
  PRIVATE_RECEIPT_PREFIX,
  deleteMediaFromCodlinkBucket,
} from './mediaStorageService';
import { getFounderRetentionCutoffIso } from '../utils/founderRetention';
import { sendNotificationToRecipientsInSupabase } from './tacticalSquadService';
import {
  activatePaidVipViaRpc,
  verifyCurrentSessionIsStrictFounder,
} from './walletService';
import { fulfillBundleExtrasForApprovedRequest } from './bundleFulfillmentService';
import {
  PROMOTIONAL_COMBO_BUNDLES,
  VIP_SUBSCRIPTION_PRICE_USD,
} from '../data/seedFeed';
import {
  CREATOR_EVENT_LOT_PACKAGE_PREFIX,
  addLotToCreatorBagOnApproval,
  isCreatorEventLotRequest,
} from './creatorEventLotsService';

const PURCHASE_REQ_MARKER_REGEX = /\[\[purchase_req:([a-zA-Z0-9-]+)\]\]/i;

export function buildPurchaseMessageMarker(requestId: string): string {
  return `[[purchase_req:${requestId}]]`;
}

export function extractPurchaseRequestFromMessageText(text: string): {
  purchaseRequestId: string | null;
  cleanText: string;
} {
  const match = text.match(PURCHASE_REQ_MARKER_REGEX);
  if (!match) {
    return { purchaseRequestId: null, cleanText: text };
  }
  const cleanText = text.replace(PURCHASE_REQ_MARKER_REGEX, '').trim();
  return {
    purchaseRequestId: match[1] ? String(match[1]).trim() : null,
    cleanText,
  };
}

const BARE_RECEIPT_PATH_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[a-zA-Z0-9._-]+$/i;

function sanitizeSafeUrl(raw: string | null | undefined): string {
  const clean = (raw ?? '').trim();
  if (clean.startsWith(PRIVATE_RECEIPT_PREFIX)) {
    const tail = clean.slice(PRIVATE_RECEIPT_PREFIX.length);
    if (tail && !tail.includes('..') && !tail.includes('\\') && /^[a-zA-Z0-9._/-]+$/.test(tail)) {
      return clean;
    }
    return '';
  }
  if (
    BARE_RECEIPT_PATH_REGEX.test(clean) &&
    !clean.includes('..') &&
    !clean.includes('\\')
  ) {
    return `${PRIVATE_RECEIPT_PREFIX}${clean}`;
  }
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean;
  }
  return '';
}

function isRpcMissingError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST202' ||
    err.code === '42883' ||
    /could not find the function|function .* does not exist/i.test(err.message ?? '')
  );
}

function normalizePurchaseStatus(
  raw: string | null | undefined
): PurchaseRequestStatus {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'aprobado' || val === 'approved') return 'aprobado';
  if (val === 'cancelado' || val === 'rejected' || val === 'cancelled') {
    return 'cancelado';
  }
  return 'pendiente';
}

function isMissingColumnError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /column .* does not exist|relation .* does not exist|schema cache/i.test(
      err.message ?? ''
    )
  );
}

export function mapPurchaseRequestRow(
  row: SupabasePurchaseRequestRow
): PurchaseRequestRecord | null {
  if (!row?.id) return null;
  const rawType = String(row.request_type ?? '').toLowerCase();
  const rawPkgId = String(row.package_id ?? '').trim().toLowerCase();
  const reqType: PurchaseRequestRecord['requestType'] =
    rawType === 'creator_event_lot' ||
    rawPkgId.startsWith(CREATOR_EVENT_LOT_PACKAGE_PREFIX)
      ? 'creator_event_lot'
      : rawType === 'vip'
      ? 'vip'
      : 'link_coins';
  const rawMethod = String(row.payment_method ?? '').toLowerCase();
  const paymentMethod: 'paypal' | 'binance_pay' =
    rawMethod.includes('binance') ? 'binance_pay' : 'paypal';

  const rawPkgName = String(
    row.package_name ||
      (reqType === 'vip'
        ? 'Suscripción VIP COD LINK (1 mes)'
        : 'Paquete Link Coins')
  ).trim();
  const matchedCombo = PROMOTIONAL_COMBO_BUNDLES.find(
    (b) =>
      b.id.toLowerCase() === rawPkgId ||
      rawPkgName.toLowerCase().includes(b.label.toLowerCase())
  );
  const rawCoins = Math.max(0, Math.floor(Number(row.coins_amount ?? 0) || 0));
  const rawUsd = Math.max(0, Number(row.usd_amount ?? 0) || 0);
  const resolvedCoins =
    rawCoins > 0
      ? rawCoins
      : reqType === 'link_coins' && matchedCombo
      ? matchedCombo.coins + matchedCombo.bonusCoins
      : 0;
  const resolvedUsd =
    rawUsd > 0
      ? rawUsd
      : reqType === 'vip'
      ? VIP_SUBSCRIPTION_PRICE_USD
      : matchedCombo
      ? matchedCombo.usdPrice
      : 0;

  return {
    id: String(row.id),
    userId: String(row.user_id ?? '').trim(),
    username: String(
      row.gamer_tag ||
        row.username ||
        (row as { display_name?: string | null }).display_name ||
        (row as { full_name?: string | null }).full_name ||
        'Operador'
    ).trim(),
    gamerTag: String(
      row.gamer_tag ||
        row.username ||
        (row as { display_name?: string | null }).display_name ||
        (row as { full_name?: string | null }).full_name ||
        'Operador'
    ).trim(),
    gameId: String(row.game_id || '').trim(),
    requestType: reqType,
    packageId: row.package_id ? String(row.package_id).trim() : undefined,
    packageName: rawPkgName,
    coinsAmount: resolvedCoins,
    usdAmount: resolvedUsd,
    paymentMethod,
    receiptUrl: sanitizeSafeUrl(row.receipt_url),
    status: normalizePurchaseStatus(row.status),
    createdAt: row.created_at ?? null,
    createdAtLabel: formatRelativeTimeLabel(row.created_at),
  };
}

export async function resolveFounderUserId(
  playersById?: Record<string, OtherPlayerProfile>
): Promise<string | null> {
  if (playersById) {
    const cachedFounder = Object.values(playersById).find(
      (p) => Boolean(p.isFounder) || isFounderGamerTag(p.gamerTag)
    );
    if (cachedFounder && isSupabaseUuid(cachedFounder.id)) {
      return cachedFounder.id;
    }
  }

  try {
    const { data } = await supabase
      .from('profiles')
      .select('id, username, email')
      .or(`username.eq.${FOUNDER_GAMER_TAG},email.eq.${FOUNDER_EMAIL}`)
      .limit(5);

    if (Array.isArray(data)) {
      const strict = data.find((r) => {
        const email = String((r as { email?: string }).email ?? '').toLowerCase();
        const tag = String(
          (r as { username?: string }).username || ''
        ).trim();
        return email === FOUNDER_EMAIL || tag === FOUNDER_GAMER_TAG;
      });
      const chosen = strict ?? data[0];
      if (chosen?.id && isSupabaseUuid(String(chosen.id))) {
        return String(chosen.id);
      }
    }
  } catch {
    // ignore lookup fallback errors
  }

  return null;
}

export async function createPurchaseRequestInSupabase(input: {
  currentUser: UserProfile;
  requestType: 'link_coins' | 'vip' | 'creator_event_lot';
  packageId: string;
  packageName: string;
  coinsAmount: number;
  usdAmount: number;
  paymentMethod: 'paypal' | 'binance_pay';
  paymentMethodLabel?: string;
  receiptUrl: string;
  playersById?: Record<string, OtherPlayerProfile>;
}): Promise<PurchaseRequestRecord> {
  const safeReceiptUrl = sanitizeSafeUrl(input.receiptUrl);
  if (!safeReceiptUrl) {
    throw new Error(
      'Debes adjuntar y subir la captura de pantalla de tu comprobante antes de enviar la solicitud.'
    );
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id;
  if (!authUid || !isSupabaseUuid(authUid)) {
    throw new Error('Inicia sesión para enviar tu solicitud de compra.');
  }

  const matchedInputCombo = PROMOTIONAL_COMBO_BUNDLES.find(
    (b) =>
      b.id.toLowerCase() === input.packageId.trim().toLowerCase() ||
      input.packageName.toLowerCase().includes(b.label.toLowerCase())
  );
  const rawCleanCoins = Math.max(0, Math.floor(Number(input.coinsAmount) || 0));
  const rawCleanUsd = Number(Math.max(0, Number(input.usdAmount) || 0).toFixed(2));
  const cleanCoins =
    rawCleanCoins > 0
      ? rawCleanCoins
      : input.requestType === 'link_coins' && matchedInputCombo
      ? matchedInputCombo.coins + matchedInputCombo.bonusCoins
      : 0;
  const cleanUsd =
    rawCleanUsd > 0
      ? rawCleanUsd
      : input.requestType === 'vip'
      ? VIP_SUBSCRIPTION_PRICE_USD
      : matchedInputCombo
      ? matchedInputCombo.usdPrice
      : 0;

  if (cleanUsd <= 0) {
    throw new Error(
      'Monto inválido ($0.00). Selecciona un paquete o lote válido antes de enviar tu solicitud.'
    );
  }
  if (input.requestType === 'link_coins' && cleanCoins <= 0) {
    throw new Error(
      'No se pudo determinar la cantidad de Link Coins (0 LC). Vuelve a elegir el paquete o lote.'
    );
  }

  const payload = {
    user_id: authUid,
    username: input.currentUser.gamerTag,
    gamer_tag: input.currentUser.gamerTag,
    game_id: input.currentUser.codUid || 'Sin ID',
    request_type: input.requestType,
    package_id: input.packageId,
    package_name: input.packageName,
    coins_amount: cleanCoins,
    usd_amount: cleanUsd,
    payment_method: input.paymentMethod,
    receipt_url: safeReceiptUrl,
    status: 'pendiente' as const,
  };

  const { data: createdData, error: insertError } = await supabase
    .from('purchase_requests')
    .insert(payload)
    .select('*')
    .single();

  if (insertError || !createdData) {
    throw new Error(
      insertError?.message ||
        'No se pudo guardar la solicitud de compra en Supabase.'
    );
  }

  const createdRow = createdData as SupabasePurchaseRequestRow;

  const mapped = mapPurchaseRequestRow(createdRow);
  if (!mapped) {
    throw new Error('Respuesta inválida al guardar la solicitud de compra.');
  }

  // Enviar notificación + mensaje directo con la captura visible al Director Fundador (Eddyboom28)
  const founderId = await resolveFounderUserId(input.playersById);
  if (founderId && founderId !== authUid) {
    const methodLabel =
      input.paymentMethodLabel?.trim() ||
      (input.paymentMethod === 'binance_pay' ? 'Binance Pay' : 'PayPal');
    const benefitLabel =
      input.requestType === 'vip'
        ? 'Suscripción VIP (30 días)'
        : `+${cleanCoins.toLocaleString('es-ES')} Link Coins`;

    const dmMessageText = [
      `Comprobante de compra enviado para revisión:`,
      `• Paquete: ${input.packageName} (${benefitLabel})`,
      `• Monto: $${cleanUsd.toFixed(2)} USD vía ${methodLabel}`,
      `• Jugador: ${input.currentUser.gamerTag} · COD ID: ${
        input.currentUser.codUid || 'Sin ID'
      }`,
      buildPurchaseMessageMarker(mapped.id),
    ].join('\n');

    await Promise.allSettled([
      sendDirectMessageInSupabase({
        receiverId: founderId,
        content: dmMessageText,
        imageUrl: safeReceiptUrl,
        currentUser: input.currentUser,
        playersById: input.playersById ?? {},
      }),
      sendNotificationToRecipientsInSupabase({
        recipientIds: [founderId],
        senderId: authUid,
        type: 'purchase_request',
        title: `Nueva solicitud de compra · ${input.currentUser.gamerTag}`,
        message: `${input.currentUser.gamerTag} (ID: ${
          input.currentUser.codUid || 'Sin ID'
        }) envió comprobante por ${input.packageName} ($${cleanUsd.toFixed(
          2
        )} USD vía ${methodLabel}).`,
      }),
    ]);
  }

  return mapped;
}

export async function fetchOwnPurchaseRequests(
  userId: string
): Promise<PurchaseRequestRecord[]> {
  if (!isSupabaseUuid(userId)) return [];
  try {
    const { data, error } = await supabase
      .from('purchase_requests')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(40);

    if (error || !Array.isArray(data)) return [];
    return (data as SupabasePurchaseRequestRow[])
      .map(mapPurchaseRequestRow)
      .filter((r): r is PurchaseRequestRecord => Boolean(r));
  } catch {
    return [];
  }
}

export interface FounderPurchaseRequestsSnapshot {
  requests: PurchaseRequestRecord[];
  pendingCount: number;
  errorMessage?: string;
}

export async function fetchFounderPurchaseRequestsSnapshot(
  currentUser: UserProfile | null
): Promise<FounderPurchaseRequestsSnapshot> {
  const check = await verifyCurrentSessionIsStrictFounder();
  if (!check.ok) {
    return {
      requests: [],
      pendingCount: 0,
      errorMessage: check.errorMessage,
    };
  }

  try {
    const [pendingRes, recentRes] = await Promise.all([
      supabase
        .from('purchase_requests')
        .select('*', { count: 'exact' })
        .eq('status', 'pendiente')
        .order('created_at', { ascending: false }),
      supabase
        .from('purchase_requests')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(150),
    ]);

    const errorMessages = [
      pendingRes.error?.message,
      recentRes.error?.message,
    ].filter((m): m is string => Boolean(m && m.trim()));
    const uniqueErrorMessage =
      errorMessages.length > 0
        ? Array.from(new Set(errorMessages)).join(' · ')
        : undefined;

    const byId = new Map<string, PurchaseRequestRecord>();

    const ingestRows = (rows: unknown) => {
      if (!Array.isArray(rows)) return;
      for (const rawRow of rows) {
        const mapped = mapPurchaseRequestRow(
          rawRow as SupabasePurchaseRequestRow
        );
        if (mapped && !byId.has(mapped.id)) {
          byId.set(mapped.id, mapped);
        }
      }
    };

    ingestRows(pendingRes.data);
    ingestRows(recentRes.data);

    const requests = Array.from(byId.values()).sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
    });

    const mappedPendingCount = requests.filter(
      (r) => r.status === 'pendiente'
    ).length;
    const directPendingCount =
      typeof pendingRes.count === 'number'
        ? pendingRes.count
        : Array.isArray(pendingRes.data)
        ? pendingRes.data.length
        : 0;

    return {
      requests,
      pendingCount: Math.max(directPendingCount, mappedPendingCount),
      errorMessage: uniqueErrorMessage,
    };
  } catch (err) {
    return {
      requests: [],
      pendingCount: 0,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error al consultar purchase_requests.',
    };
  }
}

export async function fetchAllPurchaseRequestsForFounder(
  currentUser: UserProfile | null
): Promise<PurchaseRequestRecord[]> {
  const snapshot = await fetchFounderPurchaseRequestsSnapshot(currentUser);
  return snapshot.requests;
}

export function subscribeToPurchaseRequests(
  currentUserId: string,
  isStrictFounder: boolean,
  onChange: (change?: {
    eventType?: string;
    newRow?: SupabasePurchaseRequestRow;
  }) => void,
  channelSuffix = 'main'
): () => void {
  if (!isSupabaseUuid(currentUserId)) return () => {};

  const filterConfig = isStrictFounder
    ? {
        event: '*' as const,
        schema: 'public',
        table: 'purchase_requests',
      }
    : {
        event: '*' as const,
        schema: 'public',
        table: 'purchase_requests',
        filter: `user_id=eq.${currentUserId}`,
      };

  const channel = supabase
    .channel(`codlink-purchase-requests-${channelSuffix}-${currentUserId}`)
    .on('postgres_changes', filterConfig, (payload) => {
      onChange({
        eventType: payload.eventType,
        newRow: payload.new as SupabasePurchaseRequestRow | undefined,
      });
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        onChange();
      }
    });

  return () => {
    supabase.removeChannel(channel);
  };
}

async function updatePurchaseStatusRow(
  requestId: string,
  nextStatus: PurchaseRequestStatus,
  onlyIfNotApproved = false
): Promise<{ ok: boolean; errorMessage?: string }> {
  const nowIso = new Date().toISOString();
  const buildQuery = (payload: Record<string, unknown>) => {
    let q = supabase.from('purchase_requests').update(payload).eq('id', requestId);
    if (onlyIfNotApproved) {
      q = q.neq('status', 'aprobado');
    }
    return q.select('id');
  };

  let res = await buildQuery({ status: nextStatus, updated_at: nowIso });
  if (res.error && isMissingColumnError(res.error)) {
    res = await buildQuery({ status: nextStatus });
  }

  if (res.error) {
    return {
      ok: false,
      errorMessage:
        res.error.message || 'No se pudo actualizar el estado de la solicitud.',
    };
  }

  if (onlyIfNotApproved && (!Array.isArray(res.data) || res.data.length === 0)) {
    return {
      ok: false,
      errorMessage: 'Esta solicitud ya fue aprobada anteriormente.',
    };
  }

  return { ok: true };
}

const inFlightCoinCredits = new Set<string>();

export async function creditLinkCoinsDirectAsFounder(params: {
  founderId: string;
  targetUserId: string;
  coinsAmount: number;
  packageName: string;
  approvalKey?: string;
  skipTransactionLog?: boolean;
}): Promise<{ ok: boolean; errorMessage?: string; alreadyCredited?: boolean }> {
  const approvalKey = (params.approvalKey ?? '').trim();
  const lockKey = approvalKey ? `${params.targetUserId}:${approvalKey}` : '';
  if (lockKey && inFlightCoinCredits.has(lockKey)) {
    return {
      ok: true,
      alreadyCredited: true,
    };
  }

  if (lockKey) inFlightCoinCredits.add(lockKey);
  try {
    // Guardia idempotente por request_id / approval_key contra wallet_transactions
    if (approvalKey) {
      try {
        const existingTx = await supabase
          .from('wallet_transactions')
          .select('id')
          .eq('user_id', params.targetUserId)
          .ilike('description', `%[req:${approvalKey}]%`)
          .limit(1);
        if (!existingTx.error && Array.isArray(existingTx.data) && existingTx.data.length > 0) {
          return { ok: true, alreadyCredited: true };
        }
      } catch {
        // continuar con actualización normal si la consulta no está disponible
      }
    }

    const { data: targetRow, error: readErr } = await supabase
      .from('profiles')
      .select('link_coins')
      .eq('id', params.targetUserId)
      .maybeSingle();

    if (readErr || !targetRow) {
      return {
        ok: false,
        errorMessage:
          readErr?.message ||
          'No se pudo encontrar el monedero del jugador en Supabase.',
      };
    }

    const currentCoins = Math.max(
      0,
      Math.floor(
        Number((targetRow as { link_coins?: number | null }).link_coins ?? 0) || 0
      )
    );
    const nextBalance = currentCoins + params.coinsAmount;

    const { error: updateErr } = await supabase
      .from('profiles')
      .update({
        link_coins: nextBalance,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.targetUserId);

    if (updateErr) {
      return {
        ok: false,
        errorMessage:
          updateErr.message ||
          'No se pudo acreditar el saldo de Link Coins al jugador.',
      };
    }

    // Registrar movimiento en wallet_transactions (omitido si el llamador escribe un asiento canónico único)
    if (!params.skipTransactionLog) {
      const keyTag = approvalKey ? ` [req:${approvalKey}]` : '';
      const txPayloads: Partial<SupabaseWalletTransactionRow>[] = [
        {
          user_id: params.targetUserId,
          sender_id: params.founderId,
          receiver_id: params.targetUserId,
          recipient_id: params.targetUserId,
          tx_type: 'recharge',
          type: 'recharge',
          amount: params.coinsAmount,
          description: `Compra aprobada: ${params.packageName} (+${params.coinsAmount.toLocaleString(
            'es-ES'
          )} LC)${keyTag}`,
        },
        {
          user_id: params.targetUserId,
          sender_id: params.founderId,
          receiver_id: params.targetUserId,
          type: 'recharge',
          amount: params.coinsAmount,
          description: `Recarga aprobada: +${params.coinsAmount.toLocaleString(
            'es-ES'
          )} Link Coins${keyTag}`,
        },
        {
          user_id: params.targetUserId,
          type: 'recharge',
          amount: params.coinsAmount,
          description: `Recarga aprobada: +${params.coinsAmount.toLocaleString(
            'es-ES'
          )} Link Coins${keyTag}`,
        },
      ];

      for (const tx of txPayloads) {
        const txRes = await supabase.from('wallet_transactions').insert(tx);
        if (!txRes.error) break;
        if (!isMissingColumnError(txRes.error)) break;
      }
    }

    return { ok: true };
  } finally {
    if (lockKey) inFlightCoinCredits.delete(lockKey);
  }
}

export const PURCHASE_REQUEST_APPROVED_EVENT =
  'codlink:purchase-request-approved';

const inFlightPurchaseApprovals = new Set<string>();

function dispatchPurchaseApprovedEvent(request: PurchaseRequestRecord): void {
  try {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent(PURCHASE_REQUEST_APPROVED_EVENT, {
        detail: {
          requestId: request.id,
          userId: request.userId,
          packageId: request.packageId,
          requestType: request.requestType,
          status: 'aprobado',
        },
      })
    );
  } catch {
    // ignore
  }
}

async function finalizeApprovedPurchaseExtras(params: {
  request: PurchaseRequestRecord;
  founderId: string;
  currentUser?: UserProfile | null;
}): Promise<{ bundleNote: string; bundleApplied: boolean }> {
  const { request, founderId, currentUser } = params;
  let bundleNote = '';
  let bundleApplied = false;

  if (request.requestType !== 'vip' && currentUser) {
    const bundleRes = await fulfillBundleExtrasForApprovedRequest({
      founderProfile: currentUser,
      request,
    }).catch(() => null);
    if (bundleRes?.applied) {
      bundleApplied = true;
      if (bundleRes.summaryText) {
        bundleNote = ` ${bundleRes.summaryText}`;
      }
    }
  }

  if (!bundleApplied && request.userId !== founderId) {
    const isVip = request.requestType === 'vip';
    const creditsText = Math.max(0, Math.floor(request.coinsAmount)).toLocaleString(
      'es-ES'
    );
    const priorityTitle = isVip
      ? '⚡ ¡Compra VIP aprobada!'
      : `⚡ ¡Compra aprobada! +${creditsText} LC`;
    const priorityMsg = isVip
      ? `${FOUNDER_GAMER_TAG} aprobó tu comprobante por ${request.packageName}. Tu Suscripción VIP de 30 días ya está activa.`
      : `${FOUNDER_GAMER_TAG} aprobó tu pago por ${request.packageName} y acreditó +${creditsText} Link Coins en tu monedero.`;

    sendNotificationToRecipientsInSupabase({
      recipientIds: [request.userId],
      senderId: founderId,
      type: isVip ? 'vip_paid' : 'coins',
      title: priorityTitle,
      message: priorityMsg,
    }).catch(() => {});

    if (currentUser) {
      sendDirectMessageInSupabase({
        receiverId: request.userId,
        currentUser,
        playersById: {},
        content: `⚡ [AVISO PRIORITARIO · COMPRA APROBADA]\n${priorityMsg}`,
      }).catch(() => {});
    }
  }

  dispatchPurchaseApprovedEvent(request);
  return { bundleNote, bundleApplied };
}

/**
 * Función única compartida e idempotente por request.id para aprobar compras y lotes
 * desde el Chat Privado o desde el Panel del Fundador en TODAS las cuentas.
 */
export async function approvePurchaseRequest(
  request: PurchaseRequestRecord,
  currentUser?: UserProfile | null
): Promise<{ ok: boolean; message: string }> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder(currentUser);
  if (!founderCheck.ok || !founderCheck.userId) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción disponible exclusivamente para el Director Fundador.',
    };
  }

  if (request.status === 'aprobado') {
    return {
      ok: false,
      message: 'Esta solicitud ya fue aprobada y acreditada.',
    };
  }

  if (inFlightPurchaseApprovals.has(request.id)) {
    return {
      ok: false,
      message: 'Esta solicitud ya se está aprobando. Espera un momento.',
    };
  }

  inFlightPurchaseApprovals.add(request.id);
  try {
    // Opción A: Lotes prepagados para Eventos de Creadores Verificados (20% OFF)
    // Se suman EXCLUSIVAMENTE a la Bolsa de Lotes de Eventos del creador, NO a su inventario personal.
    if (isCreatorEventLotRequest(request)) {
      const updateRes = await updatePurchaseStatusRow(request.id, 'aprobado', true);
      if (!updateRes.ok) {
        return {
          ok: false,
          message:
            updateRes.errorMessage ||
            'No se pudo aprobar la compra de lote para evento.',
        };
      }
      if (!currentUser) {
        dispatchPurchaseApprovedEvent(request);
        return {
          ok: true,
          message: `Solicitud ${request.packageName} aprobada para ${request.gamerTag}.`,
        };
      }
      const bagRes = await addLotToCreatorBagOnApproval({
        founderProfile: currentUser,
        request,
      });
      if (!bagRes.ok) {
        return {
          ok: false,
          message: bagRes.message,
        };
      }
      dispatchPurchaseApprovedEvent(request);
      return {
        ok: true,
        message: bagRes.message,
      };
    }

    // Preferir RPC atómico SECURITY DEFINER en Supabase cuando esté desplegado
    try {
      const { data: rpcData, error: rpcErr } = await supabase.rpc(
        'founder_approve_purchase_request',
        { p_request_id: request.id }
      );
      if (!rpcErr) {
        const obj = (rpcData ?? {}) as {
          ok?: boolean;
          error?: string;
          message?: string;
        };
        if (obj.ok === false) {
          return {
            ok: false,
            message: obj.error || obj.message || 'No se pudo aprobar la solicitud.',
          };
        }

        const { bundleNote } = await finalizeApprovedPurchaseExtras({
          request,
          founderId: founderCheck.userId,
          currentUser,
        });

        return {
          ok: true,
          message:
            (obj.message ||
              (request.requestType === 'vip'
                ? `Compra VIP aprobada para ${request.gamerTag}. Membresía activa por 30 días.`
                : `Pago aprobado: se acreditaron +${Math.max(
                    0,
                    Math.floor(request.coinsAmount)
                  ).toLocaleString('es-ES')} LC a ${request.gamerTag}.`)) +
            bundleNote,
        };
      }
      if (!isRpcMissingError(rpcErr)) {
        return {
          ok: false,
          message: rpcErr.message || 'No se pudo aprobar la solicitud en Supabase.',
        };
      }
    } catch {
      // Antes de caer al respaldo RLS, verificar que el RPC no haya aprobado ya en DB
      try {
        const { data: checkRow } = await supabase
          .from('purchase_requests')
          .select('status')
          .eq('id', request.id)
          .maybeSingle();
        if (
          checkRow &&
          String((checkRow as { status?: string }).status ?? '').toLowerCase() ===
            'aprobado'
        ) {
          const { bundleNote } = await finalizeApprovedPurchaseExtras({
            request,
            founderId: founderCheck.userId,
            currentUser,
          });
          return {
            ok: true,
            message:
              (request.requestType === 'vip'
                ? `Compra VIP aprobada para ${request.gamerTag}. Membresía activa por 30 días.`
                : `Pago aprobado en DB: +${Math.max(
                    0,
                    Math.floor(request.coinsAmount)
                  ).toLocaleString('es-ES')} LC para ${request.gamerTag}.`) +
              bundleNote,
          };
        }
      } catch {
        // continuar al respaldo idempotente solo si no se confirmó aprobación
      }
    }

    const updateRes = await updatePurchaseStatusRow(request.id, 'aprobado', true);
    if (!updateRes.ok) {
      return {
        ok: false,
        message:
          updateRes.errorMessage || 'No se pudo aprobar la solicitud.',
      };
    }

    if (request.requestType === 'vip') {
      const vipRes = await activatePaidVipViaRpc(request.userId);
      if (!vipRes.ok) {
        await updatePurchaseStatusRow(request.id, 'pendiente', false).catch(
          () => {}
        );
        return {
          ok: false,
          message: vipRes.message || 'No se pudo activar la membresía VIP.',
        };
      }

      await finalizeApprovedPurchaseExtras({
        request,
        founderId: founderCheck.userId,
        currentUser,
      });

      return {
        ok: true,
        message: `Compra VIP aprobada para ${request.gamerTag}. Membresía activa por 30 días.`,
      };
    }

    const coinsToCredit = Math.max(0, Math.floor(request.coinsAmount));
    if (coinsToCredit <= 0) {
      await updatePurchaseStatusRow(request.id, 'pendiente', false).catch(
        () => {}
      );
      return {
        ok: false,
        message: 'El paquete seleccionado no tiene una cantidad válida de Link Coins.',
      };
    }

    const creditRes = await creditLinkCoinsDirectAsFounder({
      founderId: founderCheck.userId,
      targetUserId: request.userId,
      coinsAmount: coinsToCredit,
      packageName: request.packageName,
      approvalKey: request.id,
    });

    if (!creditRes.ok) {
      await updatePurchaseStatusRow(request.id, 'pendiente', false).catch(
        () => {}
      );
      return {
        ok: false,
        message:
          creditRes.errorMessage ||
          'No se pudieron acreditar los Link Coins al jugador.',
      };
    }

    const { bundleNote } = await finalizeApprovedPurchaseExtras({
      request,
      founderId: founderCheck.userId,
      currentUser,
    });

    return {
      ok: true,
      message: creditRes.alreadyCredited
        ? `Pago aprobado (ya acreditado previamente sin duplicar): +${coinsToCredit.toLocaleString(
            'es-ES'
          )} LC para ${request.gamerTag}.${bundleNote ? ` ${bundleNote.trim()}` : ''}`
        : `Pago aprobado en DB: se acreditaron +${coinsToCredit.toLocaleString(
            'es-ES'
          )} LC a ${request.gamerTag}.${bundleNote ? ` ${bundleNote.trim()}` : ''}`,
    };
  } finally {
    inFlightPurchaseApprovals.delete(request.id);
  }
}

export const approvePurchaseRequestAsFounder = approvePurchaseRequest;

export async function markPurchaseRequestPendingAsFounder(
  request: PurchaseRequestRecord,
  currentUser?: UserProfile | null
): Promise<{ ok: boolean; message: string }> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder(currentUser);
  if (!founderCheck.ok) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción disponible exclusivamente para el Director Fundador.',
    };
  }

  if (request.status === 'aprobado') {
    return {
      ok: false,
      message: 'Esta solicitud ya fue aprobada y acreditada.',
    };
  }

  try {
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      'founder_set_purchase_status',
      { p_request_id: request.id, p_status: 'pendiente' }
    );
    if (!rpcErr) {
      const obj = (rpcData ?? {}) as { ok?: boolean; error?: string; message?: string };
      if (obj.ok === false) {
        return {
          ok: false,
          message: obj.error || obj.message || 'No se pudo marcar como pendiente.',
        };
      }
      return {
        ok: true,
        message: `Solicitud de ${request.gamerTag} marcada en estado Pendiente (en revisión).`,
      };
    }
    if (!isRpcMissingError(rpcErr)) {
      return {
        ok: false,
        message: rpcErr.message || 'No se pudo marcar la solicitud como pendiente.',
      };
    }
  } catch {
    // Respaldo a actualización RLS-protected
  }

  const res = await updatePurchaseStatusRow(request.id, 'pendiente', false);
  if (!res.ok) {
    return {
      ok: false,
      message:
        res.errorMessage || 'No se pudo marcar la solicitud como pendiente.',
    };
  }

  return {
    ok: true,
    message: `Solicitud de ${request.gamerTag} marcada en estado Pendiente (en revisión).`,
  };
}

export async function cancelPurchaseRequestAsFounder(
  request: PurchaseRequestRecord,
  currentUser?: UserProfile | null
): Promise<{ ok: boolean; message: string }> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder(currentUser);
  if (!founderCheck.ok || !founderCheck.userId) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción disponible exclusivamente para el Director Fundador.',
    };
  }

  if (request.status === 'aprobado') {
    return {
      ok: false,
      message: 'No se puede cancelar una solicitud que ya fue aprobada y acreditada.',
    };
  }

  try {
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      'founder_set_purchase_status',
      { p_request_id: request.id, p_status: 'cancelado' }
    );
    if (!rpcErr) {
      const obj = (rpcData ?? {}) as { ok?: boolean; error?: string; message?: string };
      if (obj.ok === false) {
        return {
          ok: false,
          message: obj.error || obj.message || 'No se pudo cancelar la solicitud.',
        };
      }
      return {
        ok: true,
        message: `Solicitud de ${request.gamerTag} cancelada sin acreditar monedas ni VIP.`,
      };
    }
    if (!isRpcMissingError(rpcErr)) {
      return {
        ok: false,
        message: rpcErr.message || 'No se pudo cancelar la solicitud.',
      };
    }
  } catch {
    // Respaldo a actualización RLS-protected
  }

  const res = await updatePurchaseStatusRow(request.id, 'cancelado', false);
  if (!res.ok) {
    return {
      ok: false,
      message: res.errorMessage || 'No se pudo cancelar la solicitud.',
    };
  }

  if (request.userId !== founderCheck.userId) {
    sendNotificationToRecipientsInSupabase({
      recipientIds: [request.userId],
      senderId: founderCheck.userId,
      type: 'purchase_status',
      title: `Solicitud cancelada · ${request.packageName}`,
      message: `Tu solicitud de compra (${request.packageName}) fue cancelada tras la revisión del comprobante. No se acreditó saldo ni VIP.`,
    }).catch(() => {});
  }

  return {
    ok: true,
    message: `Solicitud de ${request.gamerTag} cancelada sin acreditar monedas ni VIP.`,
  };
}

export async function deletePurchaseRequestAsFounder(
  request: PurchaseRequestRecord,
  currentUser?: UserProfile | null
): Promise<{ ok: boolean; message: string }> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder(currentUser);
  if (!founderCheck.ok) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción disponible exclusivamente para el Director Fundador.',
    };
  }

  try {
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      'founder_delete_purchase_request',
      { p_request_id: request.id }
    );
    if (!rpcErr) {
      const obj = (rpcData ?? {}) as { ok?: boolean; error?: string; message?: string };
      if (obj.ok === false) {
        return {
          ok: false,
          message: obj.error || obj.message || 'No se pudo eliminar la solicitud.',
        };
      }
      if (request.receiptUrl) {
        deleteMediaFromCodlinkBucket(request.receiptUrl).catch(() => {});
      }
      return {
        ok: true,
        message: `Registro de solicitud de ${request.gamerTag} eliminado.`,
      };
    }
    if (!isRpcMissingError(rpcErr)) {
      return {
        ok: false,
        message:
          rpcErr.message ||
          'No se pudo eliminar el registro de solicitud en Supabase.',
      };
    }
  } catch {
    // Respaldo a borrado RLS-protected
  }

  const res = await supabase
    .from('purchase_requests')
    .delete()
    .eq('id', request.id);

  if (res.error) {
    return {
      ok: false,
      message:
        res.error.message ||
        'No se pudo eliminar el registro de solicitud en Supabase.',
    };
  }

  if (request.receiptUrl) {
    deleteMediaFromCodlinkBucket(request.receiptUrl).catch(() => {});
  }

  return {
    ok: true,
    message: `Registro de solicitud de ${request.gamerTag} eliminado.`,
  };
}

/**
 * Limpieza de retención de 7 días EXCLUSIVA del Panel del Fundador:
 * elimina únicamente registros operativos resueltos con > 7 días (purchase_requests
 * aprobadas/canceladas + archivos huérfanos en payment-receipts, wheel_history,
 * moderation_audit_log y notificaciones operativas ya leídas del fundador).
 * NO borra ni altera lc_balance, vitrinas, medallas ni historial personal de jugadores.
 */
export async function cleanupExpiredFounderOperationalRecords(
  currentUser?: UserProfile | null
): Promise<{
  ok: boolean;
  message: string;
  deletedCount: number;
}> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder(currentUser);
  if (!founderCheck.ok) {
    return {
      ok: false,
      deletedCount: 0,
      message:
        founderCheck.errorMessage ||
        'Acción disponible exclusivamente para el Director Fundador.',
    };
  }

  // 1) Intentar RPC atómico en Supabase cuando esté desplegado
  try {
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      'founder_cleanup_expired_operational_records'
    );
    if (!rpcErr) {
      const obj = (rpcData ?? {}) as {
        ok?: boolean;
        error?: string;
        deleted_purchase_requests?: number;
        deleted_wheel_history?: number;
        deleted_audit_log?: number;
        deleted_founder_notifications?: number;
        receipt_urls?: string[];
      };
      if (obj.ok === false) {
        return {
          ok: false,
          deletedCount: 0,
          message: obj.error || 'No se pudo ejecutar la limpieza de retención.',
        };
      }
      const urls = Array.isArray(obj.receipt_urls) ? obj.receipt_urls : [];
      for (const u of urls) {
        if (u) {
          deleteMediaFromCodlinkBucket(u).catch(() => {});
        }
      }
      const reqCount = Math.max(0, Number(obj.deleted_purchase_requests ?? 0) || 0);
      const wheelCount = Math.max(0, Number(obj.deleted_wheel_history ?? 0) || 0);
      const auditCount = Math.max(0, Number(obj.deleted_audit_log ?? 0) || 0);
      const notifCount = Math.max(0, Number(obj.deleted_founder_notifications ?? 0) || 0);
      const total = reqCount + wheelCount + auditCount + notifCount;
      return {
        ok: true,
        deletedCount: total,
        message:
          total > 0
            ? `Limpieza 7d completada: ${reqCount} solicitudes resueltas, ${urls.length} capturas huérfanas, ${wheelCount} giros, ${auditCount} auditorías y ${notifCount} alertas expiradas.`
            : 'No hay registros operativos resueltos con más de 7 días para limpiar.',
      };
    }
    if (!isRpcMissingError(rpcErr)) {
      return {
        ok: false,
        deletedCount: 0,
        message: rpcErr.message || 'No se pudo limpiar registros expirados.',
      };
    }
  } catch {
    // Fallback RLS-protected para solicitudes resueltas > 7 días
  }

  const cutoffIso = getFounderRetentionCutoffIso();
  try {
    const expiredRes = await supabase
      .from('purchase_requests')
      .select('id, receipt_url, status, created_at')
      .in('status', ['aprobado', 'cancelado'])
      .lt('created_at', cutoffIso)
      .limit(100);

    if (expiredRes.error) {
      return {
        ok: false,
        deletedCount: 0,
        message:
          expiredRes.error.message ||
          'No se pudieron consultar registros expirados (>7 días).',
      };
    }

    const rows = Array.isArray(expiredRes.data)
      ? (expiredRes.data as { id: string; receipt_url?: string | null }[])
      : [];

    if (rows.length === 0) {
      return {
        ok: true,
        deletedCount: 0,
        message: 'No hay solicitudes resueltas con más de 7 días para limpiar.',
      };
    }

    const ids = rows.map((r) => r.id).filter(Boolean);
    const delRes = await supabase
      .from('purchase_requests')
      .delete()
      .in('id', ids);

    if (delRes.error) {
      return {
        ok: false,
        deletedCount: 0,
        message:
          delRes.error.message ||
          'No se pudieron eliminar las solicitudes expiradas.',
      };
    }

    for (const r of rows) {
      if (r.receipt_url) {
        deleteMediaFromCodlinkBucket(r.receipt_url).catch(() => {});
      }
    }

    return {
      ok: true,
      deletedCount: rows.length,
      message: `Limpieza 7d completada: ${rows.length} solicitudes resueltas eliminadas junto a sus capturas expiradas.`,
    };
  } catch {
    return {
      ok: false,
      deletedCount: 0,
      message: 'Error de red al ejecutar la retención de 7 días.',
    };
  }
}
