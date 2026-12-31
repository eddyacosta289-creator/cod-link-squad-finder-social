import { supabase } from '../lib/supabase';
import {
  OtherPlayerProfile,
  UserProfile,
} from '../types/codlink';
import {
  UserBundleVouchers,
  getUserBundleVouchers,
  refreshUserBundleVouchersFromSupabase,
} from './bundleFulfillmentService';
import { sendDirectMessageInSupabase } from './directMessagesService';
import { isSupabaseUuid } from './progressionService';
import { isStrictFounderAccount } from './sessionService';
import { sendNotificationToRecipientsInSupabase } from './tacticalSquadService';

export type SupportTicketCategory =
  | 'app_bug'
  | 'missing_gift'
  | 'purchase_bundle'
  | 'audio_video'
  | 'other';

export type SupportTicketStatus =
  | 'abierto'
  | 'en_revision'
  | 'verificado'
  | 'rechazado_falso'
  | 'resuelto';

export const SUPPORT_CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  app_bug: 'Fallo de app',
  missing_gift: 'Regalo faltante',
  purchase_bundle: 'Compra / Lote',
  audio_video: 'Audio / Video',
  other: 'Otro',
};

export const SUPPORT_STATUS_LABELS: Record<SupportTicketStatus, string> = {
  abierto: 'Abierto',
  en_revision: 'En revisión',
  verificado: 'Verificado',
  rechazado_falso: 'Rechazado / Falso',
  resuelto: 'Resuelto',
};

export const SUPPORT_STATUS_STYLES: Record<SupportTicketStatus, string> = {
  abierto: 'bg-sky-500/20 border-sky-400/50 text-sky-300',
  en_revision: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
  verificado: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
  rechazado_falso: 'bg-red-500/20 border-red-400/50 text-red-300',
  resuelto: 'bg-[#E2A43B]/20 border-[#E2A43B]/50 text-[#FDE68A]',
};

export interface CapturedClientError {
  timestamp: string;
  source: 'console' | 'runtime' | 'rejection' | 'network';
  message: string;
}

export interface AuditWalletTxRow {
  id: string;
  type: string;
  amount: number;
  description: string;
  created_at: string;
}

export interface AuditGiftLogRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  gift_id: string;
  gift_name: string;
  coins_spent: number;
  created_at: string;
}

export interface AuditPurchaseRow {
  id: string;
  package_id: string;
  package_name: string;
  request_type: string;
  coins_amount: number;
  usd_amount: number;
  status: string;
  created_at: string;
}

export interface SupportAuditEvidence {
  capturedAt: string;
  route: string;
  walletTransactions: AuditWalletTxRow[];
  giftLogs: AuditGiftLogRow[];
  purchaseRequests: AuditPurchaseRow[];
  vouchers: UserBundleVouchers;
  recentErrors: CapturedClientError[];
  dataNotes: string[];
}

export interface SupportVerificationFinding {
  id: string;
  tone: 'verified' | 'warning' | 'mismatch' | 'info';
  label: string;
  detail: string;
}

export interface SupportTicketRecord {
  id: string;
  userId: string;
  username: string;
  email: string;
  codUid: string;
  avatarUrl?: string;
  category: SupportTicketCategory;
  description: string;
  screenshotUrl?: string | null;
  status: SupportTicketStatus;
  staffReply?: string | null;
  staffReplyBy?: string | null;
  repliedAt?: string | null;
  evidence: SupportAuditEvidence;
  findings: SupportVerificationFinding[];
  createdAt: string;
  updatedAt: string;
}

const LOCAL_TICKETS_KEY = 'codlink_support_tickets_v1';
const MAX_CAPTURED_ERRORS = 12;
const capturedErrorsBuffer: CapturedClientError[] = [];
let errorCaptureInitialized = false;

export function initSupportErrorCapture(): void {
  if (errorCaptureInitialized || typeof window === 'undefined') return;
  errorCaptureInitialized = true;

  const pushError = (
    source: CapturedClientError['source'],
    raw: unknown
  ) => {
    try {
      const msg =
        raw instanceof Error
          ? `${raw.name}: ${raw.message}`
          : typeof raw === 'string'
          ? raw
          : JSON.stringify(raw);
      const safeMsg = String(msg || 'Error desconocido').slice(0, 280);
      capturedErrorsBuffer.push({
        timestamp: new Date().toISOString(),
        source,
        message: safeMsg,
      });
      if (capturedErrorsBuffer.length > MAX_CAPTURED_ERRORS) {
        capturedErrorsBuffer.splice(
          0,
          capturedErrorsBuffer.length - MAX_CAPTURED_ERRORS
        );
      }
    } catch {
      // ignore serialization errors
    }
  };

  window.addEventListener('error', (ev) => {
    pushError('runtime', ev.error ?? ev.message);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    pushError('rejection', ev.reason);
  });

  const origConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    pushError('console', args.map((a) => String(a ?? '')).join(' '));
    origConsoleError(...args);
  };
}

export function getRecentCapturedErrors(): CapturedClientError[] {
  return [...capturedErrorsBuffer].slice(-8).reverse();
}

export function hasLimitedSupportRole(
  profile?: UserProfile | null
): boolean {
  if (!profile) return false;
  if (isStrictFounderAccount(profile)) return true;
  const roleTag = (profile as { appRole?: string }).appRole;
  return typeof roleTag === 'string' && roleTag.toLowerCase() === 'support';
}

function readLocalTickets(): SupportTicketRecord[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(LOCAL_TICKETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SupportTicketRecord[]) : [];
  } catch {
    return [];
  }
}

export const SUPPORT_TICKETS_UPDATED_EVENT =
  'codlink:support-tickets-updated';

function writeLocalTickets(list: SupportTicketRecord[]): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(
      LOCAL_TICKETS_KEY,
      JSON.stringify(list.slice(0, 120))
    );
    window.dispatchEvent(new Event(SUPPORT_TICKETS_UPDATED_EVENT));
  } catch {
    // ignore quota errors
  }
}

/**
 * Recolecta evidencia de solo lectura vinculada exclusivamente al user_id solicitado.
 * Nunca modifica saldos, regalos, comprobantes ni políticas RLS.
 */
export async function collectUserAuditEvidence(
  userId: string,
  routeHint?: string
): Promise<SupportAuditEvidence> {
  const cleanId = (userId ?? '').trim();
  const capturedAt = new Date().toISOString();
  const route =
    routeHint ||
    (typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.hash || ''}`
      : '/');
  const dataNotes: string[] = [];

  let walletTransactions: AuditWalletTxRow[] = [];
  let giftLogs: AuditGiftLogRow[] = [];
  let purchaseRequests: AuditPurchaseRow[] = [];
  let vouchers: UserBundleVouchers = getUserBundleVouchers(cleanId);

  if (cleanId && isSupabaseUuid(cleanId)) {
    const [txRes, giftRes, reqRes, freshVouchers] = await Promise.all([
      supabase
        .from('wallet_transactions')
        .select('*')
        .or(`user_id.eq.${cleanId},sender_id.eq.${cleanId},receiver_id.eq.${cleanId}`)
        .order('created_at', { ascending: false })
        .limit(10)
        .then((r) => r),
      supabase
        .from('gift_logs')
        .select('*')
        .or(`sender_id.eq.${cleanId},receiver_id.eq.${cleanId}`)
        .order('created_at', { ascending: false })
        .limit(10)
        .then((r) => r),
      supabase
        .from('purchase_requests')
        .select('*')
        .eq('user_id', cleanId)
        .order('created_at', { ascending: false })
        .limit(10)
        .then((r) => r),
      refreshUserBundleVouchersFromSupabase(cleanId).catch(() => vouchers),
    ]);

    vouchers = freshVouchers;

    if (!txRes.error && Array.isArray(txRes.data)) {
      walletTransactions = txRes.data.map((row) => {
        const r = row as Record<string, unknown>;
        return {
          id: String(r.id ?? ''),
          type: String(r.tx_type ?? r.type ?? 'movimiento'),
          amount: Number(r.amount ?? 0) || 0,
          description: String(r.description ?? r.note ?? 'Sin descripción'),
          created_at: String(r.created_at ?? ''),
        };
      });
    } else if (txRes.error) {
      dataNotes.push(`wallet_transactions: ${txRes.error.message}`);
    }

    if (!giftRes.error && Array.isArray(giftRes.data)) {
      giftLogs = giftRes.data.map((row) => {
        const r = row as Record<string, unknown>;
        return {
          id: String(r.id ?? ''),
          sender_id: String(r.sender_id ?? ''),
          receiver_id: String(r.receiver_id ?? ''),
          gift_id: String(r.gift_id ?? ''),
          gift_name: String(r.gift_name ?? r.gift_id ?? 'Regalo'),
          coins_spent: Number(r.coins_spent ?? r.coin_cost ?? 0) || 0,
          created_at: String(r.created_at ?? ''),
        };
      });
    } else if (giftRes.error) {
      dataNotes.push(`gift_logs: ${giftRes.error.message}`);
    }

    if (!reqRes.error && Array.isArray(reqRes.data)) {
      purchaseRequests = reqRes.data.map((row) => {
        const r = row as Record<string, unknown>;
        return {
          id: String(r.id ?? ''),
          package_id: String(r.package_id ?? ''),
          package_name: String(r.package_name ?? 'Solicitud'),
          request_type: String(r.request_type ?? 'link_coins'),
          coins_amount: Number(r.coins_amount ?? 0) || 0,
          usd_amount: Number(r.usd_amount ?? 0) || 0,
          status: String(r.status ?? 'pendiente'),
          created_at: String(r.created_at ?? ''),
        };
      });
    } else if (reqRes.error) {
      dataNotes.push(`purchase_requests: ${reqRes.error.message}`);
    }
  } else {
    dataNotes.push('ID de usuario sin formato UUID o sesión local.');
  }

  return {
    capturedAt,
    route,
    walletTransactions,
    giftLogs,
    purchaseRequests,
    vouchers,
    recentErrors: getRecentCapturedErrors(),
    dataNotes,
  };
}

export function computeSystemVerificationFindings(
  category: SupportTicketCategory,
  description: string,
  evidence: SupportAuditEvidence
): SupportVerificationFinding[] {
  const findings: SupportVerificationFinding[] = [];
  const lower = (description || '').toLowerCase();

  // 1. Verificación de regalos en gift_logs
  const hasGifts = evidence.giftLogs.length > 0;
  if (category === 'missing_gift' || lower.includes('regalo') || lower.includes('vitrina')) {
    if (hasGifts) {
      findings.push({
        id: 'gift-present',
        tone: 'verified',
        label: `Regalos verificados en gift_logs (${evidence.giftLogs.length})`,
        detail: `Último: "${evidence.giftLogs[0].gift_name}" (${evidence.giftLogs[0].coins_spent.toLocaleString('es-ES')} LC).`,
      });
    } else {
      findings.push({
        id: 'gift-none',
        tone: 'mismatch',
        label: 'Sin registros recientes en gift_logs',
        detail: 'No aparecen regalos enviados ni recibidos para este user_id en la consulta reciente.',
      });
    }
  }

  // 2. Verificación de débitos / abonos en wallet_transactions
  const hasDebits = evidence.walletTransactions.some(
    (t) =>
      t.amount < 0 ||
      t.type.toLowerCase().includes('send') ||
      t.type.toLowerCase().includes('gift') ||
      t.type.toLowerCase().includes('spend') ||
      t.type.toLowerCase().includes('wheel')
  );
  if (
    category === 'purchase_bundle' ||
    category === 'missing_gift' ||
    lower.includes('saldo') ||
    lower.includes('cobr') ||
    lower.includes('descont') ||
    lower.includes('lc') ||
    lower.includes('lote')
  ) {
    if (evidence.walletTransactions.length === 0) {
      findings.push({
        id: 'tx-none',
        tone: 'mismatch',
        label: 'No se encontró débito en wallet_transactions',
        detail: 'La cuenta no registra movimientos recientes en public.wallet_transactions.',
      });
    } else if (!hasDebits) {
      findings.push({
        id: 'tx-no-debit',
        tone: 'warning',
        label: 'Sin débitos recientes en wallet_transactions',
        detail: `Se encontraron ${evidence.walletTransactions.length} movimiento(s), ninguno marcado como débito o envío reciente.`,
      });
    } else {
      findings.push({
        id: 'tx-found',
        tone: 'verified',
        label: `Movimientos verificados en wallet_transactions (${evidence.walletTransactions.length})`,
        detail: `Último movimiento: "${evidence.walletTransactions[0].description}".`,
      });
    }
  }

  // 3. Verificación de lotes y vales pendientes
  const totalVouchers =
    evidence.vouchers.tactical_picks_remaining +
    evidence.vouchers.vip_picks_remaining;
  const approvedBundle = evidence.purchaseRequests.find(
    (r) =>
      r.status === 'aprobado' &&
      (r.package_id.toLowerCase().includes('lote') ||
        r.package_name.toLowerCase().includes('lote'))
  );
  const pendingReq = evidence.purchaseRequests.find(
    (r) => r.status === 'pendiente'
  );

  if (approvedBundle && totalVouchers > 0) {
    findings.push({
      id: 'bundle-pending-redeem',
      tone: 'warning',
      label: 'Lote aprobado pendiente de canje',
      detail: `${approvedBundle.package_name} aprobado · Quedan ${evidence.vouchers.tactical_picks_remaining} vales tácticos y ${evidence.vouchers.vip_picks_remaining} vales VIP por canjear.`,
    });
  } else if (totalVouchers > 0) {
    findings.push({
      id: 'vouchers-available',
      tone: 'info',
      label: `Vales disponibles sin canjear (${totalVouchers})`,
      detail: `${evidence.vouchers.tactical_picks_remaining} tácticos y ${evidence.vouchers.vip_picks_remaining} VIP.`,
    });
  }

  if (pendingReq) {
    findings.push({
      id: 'req-pending',
      tone: 'warning',
      label: 'Comprobante pendiente de revisión',
      detail: `${pendingReq.package_name} ($${pendingReq.usd_amount.toFixed(2)} USD) aún figura como pendiente.`,
    });
  }

  // 4. Errores de consola / red capturados
  if (evidence.recentErrors.length > 0) {
    findings.push({
      id: 'client-errors',
      tone: 'warning',
      label: `Errores de cliente capturados (${evidence.recentErrors.length})`,
      detail: evidence.recentErrors[0].message,
    });
  } else if (category === 'app_bug' || category === 'audio_video') {
    findings.push({
      id: 'no-client-errors',
      tone: 'info',
      label: 'Sin errores de consola recientes en sesión',
      detail: 'No se capturaron excepciones de JS/red en este navegador antes del envío.',
    });
  }

  if (findings.length === 0) {
    findings.push({
      id: 'audit-ready',
      tone: 'info',
      label: 'Auditoría de solo lectura adjunta',
      detail: `${evidence.walletTransactions.length} tx · ${evidence.giftLogs.length} regalos · ${evidence.purchaseRequests.length} solicitudes.`,
    });
  }

  return findings;
}

async function uploadSupportScreenshot(
  userId: string,
  file: File
): Promise<string | null> {
  try {
    const ext = (file.name.split('.').pop() || 'jpg')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `support-tickets/${userId}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from('codlink-media')
      .upload(path, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || 'image/jpeg',
      });
    if (error) return null;
    const { data } = supabase.storage.from('codlink-media').getPublicUrl(path);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

export async function submitSupportTicket(input: {
  profile: UserProfile;
  category: SupportTicketCategory;
  description: string;
  screenshotFile?: File | null;
  routeHint?: string;
}): Promise<{ ok: boolean; ticket?: SupportTicketRecord; message: string }> {
  const cleanDesc = input.description.trim();
  if (cleanDesc.length < 10) {
    return {
      ok: false,
      message: 'Describe el problema o reclamo con al menos 10 caracteres.',
    };
  }

  const evidence = await collectUserAuditEvidence(
    input.profile.id,
    input.routeHint
  );
  const findings = computeSystemVerificationFindings(
    input.category,
    cleanDesc,
    evidence
  );

  let screenshotUrl: string | null = null;
  if (input.screenshotFile) {
    screenshotUrl = await uploadSupportScreenshot(
      input.profile.id,
      input.screenshotFile
    );
  }

  const nowIso = new Date().toISOString();
  const ticket: SupportTicketRecord = {
    id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId: input.profile.id,
    username: input.profile.gamerTag || 'Operador',
    email: input.profile.email || '',
    codUid: input.profile.codUid || '',
    avatarUrl: input.profile.avatarUrl,
    category: input.category,
    description: cleanDesc,
    screenshotUrl,
    status: 'abierto',
    staffReply: null,
    staffReplyBy: null,
    repliedAt: null,
    evidence,
    findings,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Intentar guardar en public.support_tickets si la tabla existe en Supabase
  try {
    const dbRes = await supabase
      .from('support_tickets')
      .insert({
        id: ticket.id,
        user_id: ticket.userId,
        username: ticket.username,
        email: ticket.email,
        cod_uid: ticket.codUid,
        category: ticket.category,
        description: ticket.description,
        screenshot_url: ticket.screenshotUrl,
        status: ticket.status,
        evidence_json: ticket.evidence,
        findings_json: ticket.findings,
        created_at: ticket.createdAt,
        updated_at: ticket.updatedAt,
      })
      .select()
      .maybeSingle();
    if (!dbRes.error && dbRes.data) {
      const row = dbRes.data as Record<string, unknown>;
      if (row.id) ticket.id = String(row.id);
    }
  } catch {
    // Respaldo transparente en caché local si la tabla aún no existe
  }

  const current = readLocalTickets();
  writeLocalTickets([ticket, ...current.filter((t) => t.id !== ticket.id)]);

  return {
    ok: true,
    ticket,
    message:
      'Ticket de soporte enviado con evidencia real de auditoría adjunta. El equipo lo revisará pronto.',
  };
}

function mapDbTicketRow(raw: Record<string, unknown>): SupportTicketRecord {
  const evidenceRaw = (raw.evidence_json ?? raw.evidence) as
    | SupportAuditEvidence
    | undefined;
  const fallbackEvidence: SupportAuditEvidence = {
    capturedAt: String(raw.created_at ?? new Date().toISOString()),
    route: '/',
    walletTransactions: [],
    giftLogs: [],
    purchaseRequests: [],
    vouchers: getUserBundleVouchers(String(raw.user_id ?? '')),
    recentErrors: [],
    dataNotes: [],
  };
  const evidence = evidenceRaw ?? fallbackEvidence;
  const category = (raw.category as SupportTicketCategory) || 'other';
  const description = String(raw.description ?? '');
  const findings = Array.isArray(raw.findings_json)
    ? (raw.findings_json as SupportVerificationFinding[])
    : computeSystemVerificationFindings(category, description, evidence);

  return {
    id: String(raw.id ?? ''),
    userId: String(raw.user_id ?? ''),
    username: String(raw.username ?? 'Operador'),
    email: String(raw.email ?? ''),
    codUid: String(raw.cod_uid ?? ''),
    avatarUrl:
      typeof raw.avatar_url === 'string' ? raw.avatar_url : undefined,
    category,
    description,
    screenshotUrl:
      typeof raw.screenshot_url === 'string' ? raw.screenshot_url : null,
    status: (raw.status as SupportTicketStatus) || 'abierto',
    staffReply:
      typeof raw.staff_reply === 'string' ? raw.staff_reply : null,
    staffReplyBy:
      typeof raw.staff_reply_by === 'string' ? raw.staff_reply_by : null,
    repliedAt: typeof raw.replied_at === 'string' ? raw.replied_at : null,
    evidence,
    findings,
    createdAt: String(raw.created_at ?? new Date().toISOString()),
    updatedAt: String(raw.updated_at ?? raw.created_at ?? new Date().toISOString()),
  };
}

export async function fetchSupportTicketsForStaff(
  currentUser: UserProfile | null
): Promise<SupportTicketRecord[]> {
  if (!hasLimitedSupportRole(currentUser)) return [];

  const localList = readLocalTickets();
  try {
    const res = await supabase
      .from('support_tickets')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (!res.error && Array.isArray(res.data)) {
      const dbTickets = res.data.map((r) =>
        mapDbTicketRow(r as Record<string, unknown>)
      );
      const byId = new Map<string, SupportTicketRecord>();
      for (const t of dbTickets) byId.set(t.id, t);
      for (const t of localList) {
        if (!byId.has(t.id)) byId.set(t.id, t);
      }
      return Array.from(byId.values()).sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
      );
    }
  } catch {
    // fallback to local list
  }

  return localList.sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
}

export async function fetchMySupportTickets(
  userId: string
): Promise<SupportTicketRecord[]> {
  const cleanId = (userId ?? '').trim();
  if (!cleanId) return [];

  const localMine = readLocalTickets().filter((t) => t.userId === cleanId);
  try {
    const res = await supabase
      .from('support_tickets')
      .select('*')
      .eq('user_id', cleanId)
      .order('created_at', { ascending: false })
      .limit(40);
    if (!res.error && Array.isArray(res.data)) {
      const dbMine = res.data.map((r) =>
        mapDbTicketRow(r as Record<string, unknown>)
      );
      const byId = new Map<string, SupportTicketRecord>();
      for (const t of dbMine) byId.set(t.id, t);
      for (const t of localMine) {
        if (!byId.has(t.id)) byId.set(t.id, t);
      }
      return Array.from(byId.values()).sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
      );
    }
  } catch {
    // fallback to local
  }
  return localMine.sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
}

export async function updateSupportTicketAsStaff(input: {
  ticket: SupportTicketRecord;
  status: SupportTicketStatus;
  reply?: string;
  staffUser: UserProfile;
  playersById?: Record<string, OtherPlayerProfile>;
}): Promise<{ ok: boolean; ticket: SupportTicketRecord; message: string }> {
  if (!hasLimitedSupportRole(input.staffUser)) {
    return {
      ok: false,
      ticket: input.ticket,
      message: 'No tienes permiso para responder tickets de soporte.',
    };
  }

  const nowIso = new Date().toISOString();
  const cleanReply = (input.reply ?? '').trim();
  const updated: SupportTicketRecord = {
    ...input.ticket,
    status: input.status,
    staffReply: cleanReply || input.ticket.staffReply || null,
    staffReplyBy: cleanReply
      ? input.staffUser.gamerTag
      : input.ticket.staffReplyBy ?? null,
    repliedAt: cleanReply ? nowIso : input.ticket.repliedAt ?? null,
    updatedAt: nowIso,
  };

  try {
    await supabase
      .from('support_tickets')
      .update({
        status: updated.status,
        staff_reply: updated.staffReply,
        staff_reply_by: updated.staffReplyBy,
        replied_at: updated.repliedAt,
        updated_at: updated.updatedAt,
      })
      .eq('id', updated.id);
  } catch {
    // keep local mirror updated even if table is not migrated yet
  }

  const current = readLocalTickets();
  writeLocalTickets([
    updated,
    ...current.filter((t) => t.id !== updated.id),
  ]);

  if (
    updated.userId &&
    updated.userId !== input.staffUser.id &&
    isSupabaseUuid(updated.userId)
  ) {
    const statusLabel = SUPPORT_STATUS_LABELS[updated.status];
    const body = cleanReply
      ? `Estado: ${statusLabel}. Respuesta de ${input.staffUser.gamerTag}: "${cleanReply}"`
      : `Tu ticket de soporte cambió a estado: ${statusLabel}.`;

    sendNotificationToRecipientsInSupabase({
      recipientIds: [updated.userId],
      senderId: input.staffUser.id,
      type: 'private_message',
      title: `Soporte COD LINK · ${statusLabel}`,
      message: body,
    }).catch(() => {});

    if (cleanReply) {
      sendDirectMessageInSupabase({
        receiverId: updated.userId,
        currentUser: input.staffUser,
        playersById: input.playersById ?? {},
        content: `[SOPORTE COD LINK · ${statusLabel.toUpperCase()}]\n${cleanReply}`,
      }).catch(() => {});
    }
  }

  return {
    ok: true,
    ticket: updated,
    message: `Ticket actualizado a "${SUPPORT_STATUS_LABELS[updated.status]}".`,
  };
}
