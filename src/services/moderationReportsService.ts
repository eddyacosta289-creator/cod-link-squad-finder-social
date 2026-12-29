import { supabase } from '../lib/supabase';
import { PlayerGender, UserProfile } from '../types/codlink';
import { isSupabaseUuid } from './progressionService';
import { verifyCurrentSessionIsStrictFounder } from './walletService';
import { formatSafeModerationError } from '../utils/moderationGuard';

export const USER_REPORT_REASONS = [
  'Acoso',
  'Spam',
  'Grosero',
  'Suplantación',
  'Contenido prohibido/pornografía',
  'Otro',
] as const;

export type UserReportReason = (typeof USER_REPORT_REASONS)[number];

export type UserReportContext = 'profile' | 'private_chat';

export type UserReportStatus = 'pending' | 'banned' | 'dismissed';

export interface UserReportRecord {
  id: string;
  reporterId: string;
  reportedUserId: string;
  reporterHandle: string;
  reportedHandle: string;
  reporterAvatar?: string;
  reportedAvatar?: string;
  reportedIsVip?: boolean;
  reportedVipExpiresAt?: string | null;
  reportedGender?: PlayerGender;
  reportedIsCreator?: boolean;
  reportedIsBanned?: boolean;
  reportedBanReason?: string | null;
  context: UserReportContext;
  reason: string;
  details: string | null;
  status: UserReportStatus;
  createdAt: string;
  reviewedAt: string | null;
}

export interface ModerationFeedRecord {
  id: string;
  targetUserId: string | null;
  targetHandle: string;
  actionType: 'ban' | 'unban' | string;
  reason: string;
  createdAt: string;
}

export interface SubmitUserReportResult {
  ok: boolean;
  message: string;
  id?: string;
}

export interface UpdateReportStatusResult {
  ok: boolean;
  message: string;
}

function normalizeContext(raw: unknown): UserReportContext {
  const s = String(raw ?? '').toLowerCase();
  if (s.includes('chat') || s.includes('private') || s.includes('privado')) {
    return 'private_chat';
  }
  return 'profile';
}

function normalizeStatus(raw: unknown): UserReportStatus {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'banned' || s === 'baneado') return 'banned';
  if (s === 'dismissed' || s === 'descartado' || s === 'closed') {
    return 'dismissed';
  }
  return 'pending';
}

export function formatReportContextLabel(context: UserReportContext): string {
  return context === 'private_chat' ? 'Chat privado' : 'Perfil';
}

export async function submitUserReport(params: {
  reporterId: string;
  reportedUserId: string;
  context: UserReportContext;
  reason: string;
  details?: string;
}): Promise<SubmitUserReportResult> {
  if (!isSupabaseUuid(params.reporterId) || !isSupabaseUuid(params.reportedUserId)) {
    return {
      ok: false,
      message: 'No se pudo validar el identificador de las cuentas.',
    };
  }
  if (params.reporterId === params.reportedUserId) {
    return {
      ok: false,
      message: 'No puedes reportar tu propia cuenta.',
    };
  }

  const cleanReason = params.reason.trim();
  if (!cleanReason) {
    return {
      ok: false,
      message: 'Selecciona un motivo para enviar el reporte.',
    };
  }

  const cleanDetails = params.details?.trim() || null;
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from('user_reports')
    .insert({
      reporter_id: params.reporterId,
      reported_user_id: params.reportedUserId,
      context: params.context,
      reason: cleanReason,
      details: cleanDetails,
      status: 'pending',
      created_at: nowIso,
    })
    .select('id')
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      message: formatSafeModerationError(
        error,
        'No se pudo registrar el reporte en Supabase. Intenta nuevamente.'
      ),
    };
  }

  return {
    ok: true,
    id: typeof data?.id === 'string' ? data.id : undefined,
    message:
      'Reporte enviado al Director Fundador. Será revisado conforme a la Política de Seguridad.',
  };
}

export async function fetchUserReportsForFounder(
  _currentUser?: UserProfile | null
): Promise<{ ok: boolean; reports: UserReportRecord[]; errorMessage?: string }> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      reports: [],
      errorMessage:
        founderCheck.errorMessage ||
        'Acción exclusiva para el Director Fundador.',
    };
  }

  const { data: rows, error } = await supabase
    .from('user_reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(120);

  if (error) {
    return {
      ok: false,
      reports: [],
      errorMessage:
        error.message || 'No se pudieron cargar los reportes de usuarios.',
    };
  }

  const rawRows = (rows ?? []) as Array<Record<string, unknown>>;
  if (rawRows.length === 0) {
    return { ok: true, reports: [] };
  }

  const userIds = Array.from(
    new Set(
      rawRows
        .flatMap((r) => [
          typeof r.reporter_id === 'string' ? r.reporter_id : '',
          typeof r.reported_user_id === 'string' ? r.reported_user_id : '',
        ])
        .filter((id) => isSupabaseUuid(id))
    )
  );

  const profileMap = new Map<string, Record<string, unknown>>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select(
        'id, gamer_tag, avatar_url, is_vip, vip_expires_at, gender, is_verified_creator, is_banned, ban_reason'
      )
      .in('id', userIds);

    for (const p of (profiles ?? []) as Array<Record<string, unknown>>) {
      if (typeof p.id === 'string') {
        profileMap.set(p.id, p);
      }
    }
  }

  const reports: UserReportRecord[] = rawRows.map((r) => {
    const reporterId = String(r.reporter_id ?? '');
    const reportedUserId = String(r.reported_user_id ?? '');
    const reporter = profileMap.get(reporterId);
    const reported = profileMap.get(reportedUserId);

    const rawGender = String(reported?.gender ?? '').toLowerCase();
    const gender: PlayerGender | undefined =
      rawGender === 'female' || rawGender === 'mujer'
        ? 'female'
        : rawGender === 'male' || rawGender === 'hombre'
        ? 'male'
        : undefined;

    return {
      id: String(r.id ?? `${reporterId}-${reportedUserId}-${r.created_at ?? ''}`),
      reporterId,
      reportedUserId,
      reporterHandle: String(
        reporter?.gamer_tag ||
          reporter?.username ||
          (reporter as { display_name?: string | null } | undefined)
            ?.display_name ||
          (reporter as { full_name?: string | null } | undefined)?.full_name ||
          r.reporter_handle ||
          'Operador'
      ),
      reportedHandle: String(
        reported?.gamer_tag ||
          reported?.username ||
          (reported as { display_name?: string | null } | undefined)
            ?.display_name ||
          (reported as { full_name?: string | null } | undefined)?.full_name ||
          r.reported_handle ||
          'Usuario'
      ),
      reporterAvatar:
        typeof reporter?.avatar_url === 'string' ? reporter.avatar_url : undefined,
      reportedAvatar:
        typeof reported?.avatar_url === 'string' ? reported.avatar_url : undefined,
      reportedIsVip: Boolean(reported?.is_vip),
      reportedVipExpiresAt:
        typeof reported?.vip_expires_at === 'string'
          ? reported.vip_expires_at
          : null,
      reportedGender: gender,
      reportedIsCreator: Boolean(reported?.is_verified_creator),
      reportedIsBanned: Boolean(reported?.is_banned),
      reportedBanReason:
        typeof reported?.ban_reason === 'string' ? reported.ban_reason : null,
      context: normalizeContext(r.context),
      reason: String(r.reason ?? 'Sin motivo'),
      details:
        typeof r.details === 'string' && r.details.trim()
          ? r.details.trim()
          : null,
      status: normalizeStatus(r.status),
      createdAt:
        typeof r.created_at === 'string' && r.created_at
          ? r.created_at
          : new Date().toISOString(),
      reviewedAt:
        typeof r.reviewed_at === 'string' && r.reviewed_at ? r.reviewed_at : null,
    };
  });

  return { ok: true, reports };
}

export async function updateUserReportStatusAsFounder(params: {
  reportId: string;
  status: 'banned' | 'dismissed';
  currentUser?: UserProfile | null;
}): Promise<UpdateReportStatusResult> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción exclusiva para el Director Fundador.',
    };
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from('user_reports')
    .update({
      status: params.status,
      reviewed_at: nowIso,
    })
    .eq('id', params.reportId);

  if (error) {
    // Reintento por si la columna reviewed_at no existe en el esquema
    const { error: fallbackError } = await supabase
      .from('user_reports')
      .update({ status: params.status })
      .eq('id', params.reportId);

    if (fallbackError) {
      return {
        ok: false,
        message: formatSafeModerationError(
          fallbackError || error,
          'No se pudo actualizar el estado del reporte.'
        ),
      };
    }
  }

  return {
    ok: true,
    message:
      params.status === 'banned'
        ? 'Reporte marcado como baneado.'
        : 'Reporte descartado.',
  };
}

export async function insertModerationFeedBan(params: {
  targetUserId: string;
  targetHandle?: string;
  reason: string;
}): Promise<void> {
  let resolvedHandle = params.targetHandle?.trim().replace(/^@+/, '') || '';

  if (!resolvedHandle && isSupabaseUuid(params.targetUserId)) {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('gamer_tag')
        .eq('id', params.targetUserId)
        .maybeSingle();
      if (typeof data?.gamer_tag === 'string' && data.gamer_tag.trim()) {
        resolvedHandle = data.gamer_tag.trim().replace(/^@+/, '');
      }
    } catch {
      // Continuar con respaldo genérico
    }
  }

  const cleanReason =
    params.reason.trim() || 'Incumplimiento de la Política de Seguridad y Privacidad';

  try {
    await supabase.from('moderation_feed').insert({
      target_user_id: params.targetUserId,
      target_handle: resolvedHandle || 'usuario',
      action_type: 'ban',
      reason: cleanReason,
      created_at: new Date().toISOString(),
    });
  } catch {
    // No interrumpir el baneo si moderation_feed aún no está disponible
  }
}

export async function fetchModerationFeed(
  limit = 8
): Promise<ModerationFeedRecord[]> {
  try {
    const { data, error } = await supabase
      .from('moderation_feed')
      .select('id, target_user_id, target_handle, action_type, reason, created_at')
      .eq('action_type', 'ban')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error || !Array.isArray(data)) return [];

    return data.map((row) => {
      const r = row as Record<string, unknown>;
      return {
        id: String(r.id ?? `${r.target_user_id ?? 'ban'}-${r.created_at ?? ''}`),
        targetUserId:
          typeof r.target_user_id === 'string' ? r.target_user_id : null,
        targetHandle: String(r.target_handle ?? 'usuario').replace(/^@+/, ''),
        actionType: String(r.action_type ?? 'ban'),
        reason: String(r.reason ?? 'Incumplimiento de normas'),
        createdAt:
          typeof r.created_at === 'string' && r.created_at
            ? r.created_at
            : new Date().toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export interface ModerationAuditLogRecord {
  id: string;
  actionType: string;
  targetUserId: string | null;
  targetHandle: string;
  actorLabel: string;
  reason: string | null;
  createdAt: string;
}

export async function fetchModerationAuditLogForFounder(
  limit = 40
): Promise<{
  ok: boolean;
  entries: ModerationAuditLogRecord[];
  errorMessage?: string;
}> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      entries: [],
      errorMessage:
        founderCheck.errorMessage ||
        'Acción exclusiva para el Director Fundador.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('moderation_audit_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      return {
        ok: false,
        entries: [],
        errorMessage: formatSafeModerationError(
          error,
          'No se pudo cargar el registro de auditoría (moderation_audit_log).'
        ),
      };
    }

    const rawRows = (data ?? []) as Array<Record<string, unknown>>;
    if (rawRows.length === 0) {
      return { ok: true, entries: [] };
    }

    const targetIds = Array.from(
      new Set(
        rawRows
          .map((r) =>
            typeof r.target_user_id === 'string' ? r.target_user_id : ''
          )
          .filter((id) => isSupabaseUuid(id))
      )
    );

    const handleMap = new Map<string, string>();
    if (targetIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, gamer_tag')
        .in('id', targetIds);
      for (const p of (profiles ?? []) as Array<Record<string, unknown>>) {
        if (typeof p.id === 'string' && typeof p.gamer_tag === 'string') {
          handleMap.set(p.id, p.gamer_tag);
        }
      }
    }

    const entries: ModerationAuditLogRecord[] = rawRows.map((r, idx) => {
      const targetUserId =
        typeof r.target_user_id === 'string' ? r.target_user_id : null;
      const rawHandle =
        typeof r.target_handle === 'string' && r.target_handle.trim()
          ? r.target_handle.trim()
          : targetUserId
          ? handleMap.get(targetUserId) ?? 'Usuario'
          : 'Usuario';

      const actionType = String(
        r.action_type ?? r.action ?? 'cambio_moderacion'
      );
      const actorLabel = String(
        r.actor_email ?? r.performed_by_email ?? r.performed_by ?? 'Fundador'
      );
      const reasonRaw = r.reason ?? r.details ?? r.note;
      const reason =
        typeof reasonRaw === 'string' && reasonRaw.trim()
          ? reasonRaw.trim()
          : null;

      return {
        id: String(r.id ?? `audit-${idx}-${r.created_at ?? ''}`),
        actionType,
        targetUserId,
        targetHandle: rawHandle.replace(/^@+/, ''),
        actorLabel,
        reason,
        createdAt:
          typeof r.created_at === 'string' && r.created_at
            ? r.created_at
            : new Date().toISOString(),
      };
    });

    return { ok: true, entries };
  } catch (err) {
    return {
      ok: false,
      entries: [],
      errorMessage: formatSafeModerationError(
        err,
        'Error de red al consultar moderation_audit_log.'
      ),
    };
  }
}
