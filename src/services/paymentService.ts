import { SupabasePaymentRequestRow, supabase } from '../lib/supabase';
import { PaymentRequestRecord, PaymentRequestStatus } from '../types/codlink';
import { formatRelativeTimeLabel } from './feedService';
import { isSupabaseUuid } from './progressionService';

function sanitizeStatus(raw: string | null | undefined): PaymentRequestStatus {
  if (raw === 'approved' || raw === 'rejected') return raw;
  return 'pending';
}

function mapPaymentRequestRow(
  row: SupabasePaymentRequestRow
): PaymentRequestRecord {
  return {
    id: String(row.id),
    userId: row.user_id,
    requestType: row.request_type === 'vip' ? 'vip' : 'coins',
    packageId: row.package_id ?? undefined,
    packageLabel: String(
      row.package_label ||
        (row.request_type === 'vip' ? 'Membresía VIP ($5)' : 'Link Coins')
    ),
    coinsAmount:
      typeof row.coins_amount === 'number' && Number.isFinite(row.coins_amount)
        ? Math.max(0, Math.floor(row.coins_amount))
        : undefined,
    amountUsd: Math.max(0, Number(row.amount_usd ?? 0) || 0),
    paymentMethod:
      row.payment_method === 'binance_qr' ? 'binance_qr' : 'paypal',
    status: sanitizeStatus(row.status),
    createdAtLabel: formatRelativeTimeLabel(row.created_at),
  };
}

export async function fetchUserPaymentRequests(
  userId: string
): Promise<PaymentRequestRecord[]> {
  if (!isSupabaseUuid(userId)) return [];
  try {
    const { data, error } = await supabase
      .from('payment_requests')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error || !Array.isArray(data)) return [];
    return (data as SupabasePaymentRequestRow[]).map(mapPaymentRequestRow);
  } catch {
    return [];
  }
}

export async function submitPaymentRequestInSupabase(input: {
  requestType: 'coins' | 'vip';
  packageId?: string;
  packageLabel: string;
  coinsAmount?: number;
  amountUsd: number;
  paymentMethod: 'paypal' | 'binance_qr';
}): Promise<PaymentRequestRecord> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id;
  if (!authUid) {
    throw new Error('Inicia sesión para registrar una solicitud de pago.');
  }

  const fullPayload = {
    user_id: authUid,
    request_type: input.requestType,
    package_id: input.packageId ?? null,
    package_label: input.packageLabel,
    coins_amount:
      typeof input.coinsAmount === 'number'
        ? Math.max(0, Math.floor(input.coinsAmount))
        : null,
    amount_usd: Number(input.amountUsd.toFixed(2)),
    payment_method: input.paymentMethod,
    status: 'pending',
  };

  const firstRes = await supabase
    .from('payment_requests')
    .insert(fullPayload)
    .select('*')
    .single();

  if (!firstRes.error && firstRes.data) {
    return mapPaymentRequestRow(firstRes.data as SupabasePaymentRequestRow);
  }

  const msg = firstRes.error?.message ?? '';
  if (
    firstRes.error?.code === 'PGRST204' ||
    firstRes.error?.code === '42703' ||
    /column .* does not exist|schema cache/i.test(msg)
  ) {
    const minimalRes = await supabase
      .from('payment_requests')
      .insert({
        user_id: authUid,
        request_type: input.requestType,
        amount_usd: Number(input.amountUsd.toFixed(2)),
        payment_method: input.paymentMethod,
        status: 'pending',
      })
      .select('*')
      .single();

    if (!minimalRes.error && minimalRes.data) {
      return mapPaymentRequestRow(minimalRes.data as SupabasePaymentRequestRow);
    }
  }

  throw new Error(
    firstRes.error?.message ||
      'No se pudo registrar la solicitud de pago en Supabase.'
  );
}

export function subscribeToPaymentRequests(
  userId: string,
  onChange: () => void
): () => void {
  if (!isSupabaseUuid(userId)) return () => {};
  const channel = supabase
    .channel(`codlink-payments-${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'payment_requests',
        filter: `user_id=eq.${userId}`,
      },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
