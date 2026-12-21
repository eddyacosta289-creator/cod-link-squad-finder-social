import { supabase } from '../lib/supabase';
import { isSupabaseUuid } from './progressionService';
import { FOUNDER_EMAIL } from './sessionService';
import { verifyCurrentSessionIsStrictFounder } from './walletService';
import { insertModerationFeedBan } from './moderationReportsService';

export type FounderVipSource = 'promo_1m' | 'paid_manual';

export interface FounderSetVipResult {
  ok: boolean;
  message: string;
  isVip?: boolean;
  vipExpiresAt?: string | null;
  source?: FounderVipSource | null;
}

export interface FounderSetBanResult {
  ok: boolean;
  message: string;
  isBanned?: boolean;
  banReason?: string | null;
  bannedAt?: string | null;
}

function isRpcMissingOrMismatch(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST202' ||
    err.code === '42883' ||
    /could not find the function|function .* does not exist/i.test(
      err.message ?? ''
    )
  );
}

export async function founderSetVip(params: {
  targetUserId: string;
  enabled: boolean;
  durationDays?: number;
  source?: FounderVipSource;
  note?: string;
}): Promise<FounderSetVipResult> {
  if (!isSupabaseUuid(params.targetUserId)) {
    return {
      ok: false,
      message: 'El usuario seleccionado no tiene un ID válido en Supabase.',
    };
  }

  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok || !founderCheck.userId) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).',
    };
  }

  if (founderCheck.userId === params.targetUserId && !params.enabled) {
    return {
      ok: false,
      message: 'No puedes revocar el VIP de la cuenta del Director Fundador.',
    };
  }

  const durationDays = params.enabled
    ? Math.max(1, Math.floor(params.durationDays ?? 30))
    : 0;
  const source: FounderVipSource = params.source ?? 'promo_1m';
  const cleanNote = params.note?.trim() || null;
  const expectedExpiry = params.enabled
    ? new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString()
    : null;

  const candidatePayloads: Record<string, unknown>[] = params.enabled
    ? [
        {
          p_user_id: params.targetUserId,
          p_enabled: true,
          p_duration_days: durationDays,
          p_source: source,
          ...(cleanNote ? { p_note: cleanNote } : {}),
        },
        {
          p_user_id: params.targetUserId,
          p_enabled: true,
          p_duration_days: durationDays,
          p_source: source,
        },
        {
          p_target_user_id: params.targetUserId,
          p_enabled: true,
          p_duration_days: durationDays,
          p_source: source,
        },
      ]
    : [
        {
          p_user_id: params.targetUserId,
          p_enabled: false,
        },
        {
          p_user_id: params.targetUserId,
          p_enabled: false,
          p_duration_days: 0,
          p_source: null,
        },
        {
          p_target_user_id: params.targetUserId,
          p_enabled: false,
        },
      ];

  let lastError: { code?: string; message?: string } | null = null;
  let rpcSucceeded = false;
  let returnedExpiry: string | null = expectedExpiry;

  for (const payload of candidatePayloads) {
    try {
      const { data, error } = await supabase.rpc('founder_set_vip', payload);
      if (!error) {
        if (data && typeof data === 'object') {
          const obj = data as Record<string, unknown>;
          if (obj.ok === false || obj.success === false) {
            return {
              ok: false,
              message: String(
                obj.error ||
                  obj.message ||
                  'No se pudo actualizar la suscripción VIP.'
              ),
            };
          }
          const rawExp = obj.vip_expires_at ?? obj.expires_at;
          if (typeof rawExp === 'string' && rawExp.trim()) {
            returnedExpiry = rawExp.trim();
          } else if (rawExp === null && !params.enabled) {
            returnedExpiry = null;
          }
        }
        rpcSucceeded = true;
        break;
      }
      lastError = error;
      if (!isRpcMissingOrMismatch(error)) {
        return {
          ok: false,
          message:
            error.message || 'No se pudo actualizar la suscripción VIP en Supabase.',
        };
      }
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Error de red al actualizar la suscripción VIP.',
      };
    }
  }

  if (!rpcSucceeded) {
    // Respaldo directo en profiles si el RPC aún no coincide o no está expuesto
    const nowIso = new Date().toISOString();
    const { error: directErr } = await supabase
      .from('profiles')
      .update({
        is_vip: params.enabled,
        vip_expires_at: params.enabled ? expectedExpiry : null,
        updated_at: nowIso,
      })
      .eq('id', params.targetUserId);

    if (directErr) {
      return {
        ok: false,
        message:
          lastError?.message ||
          directErr.message ||
          'No se pudo ejecutar founder_set_vip en Supabase.',
      };
    }

    await supabase
      .from('vip_subscriptions')
      .upsert(
        {
          user_id: params.targetUserId,
          is_vip: params.enabled,
          gifted_by_founder: params.enabled ? source === 'promo_1m' : false,
          granted_by_email: FOUNDER_EMAIL,
          expires_at: params.enabled ? expectedExpiry : nowIso,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      )
      .then(
        () => {},
        () => {}
      );
  }

  const finalExpiry = params.enabled ? returnedExpiry ?? expectedExpiry : null;
  const sourceLabel =
    source === 'paid_manual'
      ? `VIP manual / pagado (${durationDays} días)${cleanNote ? ` · ${cleanNote}` : ''}`
      : `VIP promo (${durationDays} días)`;

  return {
    ok: true,
    isVip: params.enabled,
    vipExpiresAt: finalExpiry,
    source: params.enabled ? source : null,
    message: params.enabled
      ? `${sourceLabel} activado correctamente.`
      : 'Suscripción VIP desactivada al instante.',
  };
}

export async function founderSetBan(params: {
  targetUserId: string;
  targetHandle?: string;
  banned: boolean;
  reason?: string;
}): Promise<FounderSetBanResult> {
  if (!isSupabaseUuid(params.targetUserId)) {
    return {
      ok: false,
      message: 'El usuario seleccionado no tiene un ID válido en Supabase.',
    };
  }

  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok || !founderCheck.userId) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).',
    };
  }

  if (founderCheck.userId === params.targetUserId) {
    return {
      ok: false,
      message: 'No puedes banear la cuenta del Director Fundador.',
    };
  }

  const cleanReason = params.banned
    ? params.reason?.trim() || 'Incumplimiento de la Política de Seguridad y Privacidad'
    : null;
  const nowIso = new Date().toISOString();

  const candidatePayloads: Record<string, unknown>[] = params.banned
    ? [
        {
          p_user_id: params.targetUserId,
          p_banned: true,
          p_reason: cleanReason,
        },
        {
          p_user_id: params.targetUserId,
          p_is_banned: true,
          p_ban_reason: cleanReason,
        },
        {
          p_target_user_id: params.targetUserId,
          p_banned: true,
          p_reason: cleanReason,
        },
      ]
    : [
        {
          p_user_id: params.targetUserId,
          p_banned: false,
          p_reason: null,
        },
        {
          p_user_id: params.targetUserId,
          p_is_banned: false,
          p_ban_reason: null,
        },
        {
          p_target_user_id: params.targetUserId,
          p_banned: false,
          p_reason: null,
        },
      ];

  let lastError: { code?: string; message?: string } | null = null;
  let rpcSucceeded = false;

  for (const payload of candidatePayloads) {
    try {
      const { data, error } = await supabase.rpc('founder_set_ban', payload);
      if (!error) {
        if (data && typeof data === 'object') {
          const obj = data as Record<string, unknown>;
          if (obj.ok === false || obj.success === false) {
            return {
              ok: false,
              message: String(
                obj.error ||
                  obj.message ||
                  'No se pudo actualizar el estado de baneo.'
              ),
            };
          }
        }
        rpcSucceeded = true;
        break;
      }
      lastError = error;
      if (!isRpcMissingOrMismatch(error)) {
        return {
          ok: false,
          message:
            error.message ||
            'No se pudo actualizar el baneo de la cuenta en Supabase.',
        };
      }
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Error de red al actualizar el estado de la cuenta.',
      };
    }
  }

  if (!rpcSucceeded) {
    const { error: directErr } = await supabase
      .from('profiles')
      .update({
        is_banned: params.banned,
        ban_reason: params.banned ? cleanReason : null,
        banned_at: params.banned ? nowIso : null,
        updated_at: nowIso,
      })
      .eq('id', params.targetUserId);

    if (directErr) {
      return {
        ok: false,
        message:
          lastError?.message ||
          directErr.message ||
          'No se pudo ejecutar founder_set_ban en Supabase.',
      };
    }
  }

  if (params.banned && cleanReason) {
    await insertModerationFeedBan({
      targetUserId: params.targetUserId,
      targetHandle: params.targetHandle,
      reason: cleanReason,
    });
  }

  return {
    ok: true,
    isBanned: params.banned,
    banReason: params.banned ? cleanReason : null,
    bannedAt: params.banned ? nowIso : null,
    message: params.banned
      ? `Cuenta baneada de inmediato. Motivo: ${cleanReason}.`
      : 'Baneo retirado. El usuario puede volver a acceder a COD LINK.',
  };
}
