import { ALL_GIFTS_CATALOG } from '../data/gifts';
import {
  PROMOTIONAL_COMBO_BUNDLES,
  TACTICAL_GIFT_MIN_LC_RULE,
} from '../data/seedFeed';
import { TACTICAL_MEDALS_CATALOG } from '../data/tacticalMedals';
import { SupabaseWalletTransactionRow, supabase } from '../lib/supabase';
import {
  GiftItem,
  LinkCoinPackage,
  OtherPlayerProfile,
  PurchaseRequestRecord,
  UserGiftUnitRecord,
  UserProfile,
} from '../types/codlink';
import {
  formatGiftDisplayName,
  getCompleteStorageGiftsCatalog,
} from './giftStorageService';
import { formatGiftDateTimeLabel, isSupabaseUuid } from './progressionService';
import {
  FOUNDER_GAMER_TAG,
  isStrictFounderAccount,
} from './sessionService';
import {
  fetchUserMedalsPublic,
  grantMedalAsFounder,
} from './tacticalMedalsService';
import { WHEEL_TICKETS_UPDATED_EVENT } from './tacticalWheelService';
import { sendDirectMessageInSupabase } from './directMessagesService';
import { sendNotificationToRecipientsInSupabase } from './tacticalSquadService';
import { verifyCurrentSessionIsStrictFounder } from './walletService';

export interface BundleSpec {
  id: 'combo-lote-1' | 'combo-lote-2' | 'combo-lote-3';
  label: string;
  usdPrice: number;
  coins: number;
  wheelTickets: number;
  medals: number;
  tacticalPicks: number;
  vipPicks: number;
  pkg: LinkCoinPackage;
}

export interface UserBundleVouchers {
  userId: string;
  tactical_picks_remaining: number;
  vip_picks_remaining: number;
  claimedLogIds: string[];
  updatedAt: string;
}

export interface BundleAuditEntry {
  id: string;
  userId: string;
  gamerTag: string;
  bundleId: string;
  bundleLabel: string;
  source: 'purchase_approved' | 'founder_gift';
  reasonLabel: string;
  coinsCredited: number;
  wheelTicketsCredited: number;
  medalsCredited: number;
  tacticalPicksGranted: number;
  vipPicksGranted: number;
  actorId: string;
  actorTag: string;
  createdAt: string;
  createdAtLabel: string;
  requestId?: string;
}

export const BUNDLE_GIFT_REASON_PRESETS: string[] = [
  'Premio de comunidad',
  'Regalo especial del fundador',
  'Evento / Torneo',
  'Reconocimiento destacado',
];

export const BUNDLE_VOUCHERS_UPDATED_EVENT = 'codlink:bundle-vouchers-updated';
export const BUNDLE_AUDIT_UPDATED_EVENT = 'codlink:bundle-audit-updated';

const LOCAL_VOUCHERS_PREFIX = 'codlink_bundle_vouchers_v1_';
const LOCAL_GRANTED_REQUESTS_KEY = 'codlink_bundle_granted_requests_v1';
const LOCAL_AUDIT_KEY = 'codlink_bundle_audit_v1';
const MAX_AUDIT_ENTRIES = 120;

const inFlightRedemptions = new Set<string>();
const inFlightBundleApprovals = new Set<string>();

function getBundleQty(
  pkg: LinkCoinPackage,
  kind: 'lc' | 'tactical_gift' | 'vip_gift' | 'wheel_ticket' | 'medal'
): number {
  const item = pkg.bundleBreakdown?.find((b) => b.kind === kind);
  return Math.max(0, Math.floor(Number(item?.quantity ?? 0) || 0));
}

export const BUNDLE_SPECS: BundleSpec[] = PROMOTIONAL_COMBO_BUNDLES.map(
  (pkg) => ({
    id: pkg.id as BundleSpec['id'],
    label: pkg.label,
    usdPrice: pkg.usdPrice,
    coins: pkg.coins,
    wheelTickets: getBundleQty(pkg, 'wheel_ticket'),
    medals: getBundleQty(pkg, 'medal'),
    tacticalPicks: getBundleQty(pkg, 'tactical_gift'),
    vipPicks: getBundleQty(pkg, 'vip_gift'),
    pkg,
  })
);

export function getBundleSpecById(id: string | undefined | null): BundleSpec | null {
  const clean = (id ?? '').trim().toLowerCase();
  return BUNDLE_SPECS.find((s) => s.id === clean) ?? null;
}

export function resolveBundleSpecFromPurchaseRequest(
  req: Pick<PurchaseRequestRecord, 'packageId' | 'packageName'>
): BundleSpec | null {
  const byId = getBundleSpecById(req.packageId);
  if (byId) return byId;

  const cleanName = String(req.packageName ?? '').trim();
  const match = cleanName.match(/\blote\s*([123])\b/i);
  if (match && match[1]) {
    return getBundleSpecById(`combo-lote-${match[1]}`);
  }
  return null;
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage quota ignored
  }
}

function dispatchSafeEvent(name: string, detail?: unknown): void {
  try {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent(name, { detail }));
  } catch {
    // ignore
  }
}

function formatAuditDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Reciente';
  }
}

function normalizeVouchers(
  userId: string,
  raw?: Partial<UserBundleVouchers> | null
): UserBundleVouchers {
  return {
    userId,
    tactical_picks_remaining: Math.max(
      0,
      Math.floor(Number(raw?.tactical_picks_remaining ?? 0) || 0)
    ),
    vip_picks_remaining: Math.max(
      0,
      Math.floor(Number(raw?.vip_picks_remaining ?? 0) || 0)
    ),
    claimedLogIds: Array.isArray(raw?.claimedLogIds)
      ? Array.from(
          new Set(raw.claimedLogIds.map((v) => String(v)).filter(Boolean))
        ).slice(-200)
      : [],
    updatedAt:
      typeof raw?.updatedAt === 'string' && raw.updatedAt
        ? raw.updatedAt
        : new Date().toISOString(),
  };
}

export function getUserBundleVouchers(userId: string): UserBundleVouchers {
  const cleanId = (userId ?? '').trim();
  if (!cleanId) return normalizeVouchers('');
  const stored = readJsonStorage<Partial<UserBundleVouchers> | null>(
    `${LOCAL_VOUCHERS_PREFIX}${cleanId}`,
    null
  );
  return normalizeVouchers(cleanId, stored);
}

function saveUserBundleVouchers(vouchers: UserBundleVouchers): void {
  const normalized = normalizeVouchers(vouchers.userId, {
    ...vouchers,
    updatedAt: new Date().toISOString(),
  });
  writeJsonStorage(
    `${LOCAL_VOUCHERS_PREFIX}${normalized.userId}`,
    normalized
  );
  dispatchSafeEvent(BUNDLE_VOUCHERS_UPDATED_EVENT, normalized);
}

export function getBundleAuditLog(): BundleAuditEntry[] {
  const rows = readJsonStorage<BundleAuditEntry[]>(LOCAL_AUDIT_KEY, []);
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((item) => item && typeof item.id === 'string')
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

function appendBundleAuditEntry(entry: BundleAuditEntry): void {
  const current = getBundleAuditLog();
  if (current.some((item) => item.id === entry.id)) return;
  const next = [entry, ...current].slice(0, MAX_AUDIT_ENTRIES);
  writeJsonStorage(LOCAL_AUDIT_KEY, next);
  dispatchSafeEvent(BUNDLE_AUDIT_UPDATED_EVENT, next);
}

function hasGrantedRequestId(requestId: string): boolean {
  const ids = readJsonStorage<string[]>(LOCAL_GRANTED_REQUESTS_KEY, []);
  return Array.isArray(ids) && ids.includes(requestId);
}

function markGrantedRequestId(requestId: string): void {
  const ids = readJsonStorage<string[]>(LOCAL_GRANTED_REQUESTS_KEY, []);
  const next = Array.from(new Set([...(Array.isArray(ids) ? ids : []), requestId])).slice(-400);
  writeJsonStorage(LOCAL_GRANTED_REQUESTS_KEY, next);
}

function isMissingSchemaOrTableError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST202' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST205' ||
    err.code === '42P01' ||
    err.code === '42703' ||
    err.code === '42883' ||
    /does not exist|schema cache|could not find/i.test(err.message ?? '')
  );
}

export async function syncVouchersDeltaToSupabase(params: {
  userId: string;
  tacticalDelta: number;
  vipDelta: number;
}): Promise<boolean> {
  if (!isSupabaseUuid(params.userId)) return false;
  const current = getUserBundleVouchers(params.userId);
  try {
    const existingRes = await supabase
      .from('user_bundle_vouchers')
      .select('tactical_picks_remaining, vip_picks_remaining')
      .eq('user_id', params.userId)
      .maybeSingle();

    if (existingRes.error && isMissingSchemaOrTableError(existingRes.error)) {
      return false;
    }

    if (!existingRes.error && existingRes.data) {
      const row = existingRes.data as {
        tactical_picks_remaining?: number | null;
        vip_picks_remaining?: number | null;
      };
      const nextTactical = Math.max(
        0,
        Math.floor(Number(row.tactical_picks_remaining ?? 0) || 0) +
          params.tacticalDelta
      );
      const nextVip = Math.max(
        0,
        Math.floor(Number(row.vip_picks_remaining ?? 0) || 0) + params.vipDelta
      );
      const upd = await supabase
        .from('user_bundle_vouchers')
        .update({
          tactical_picks_remaining: nextTactical,
          vip_picks_remaining: nextVip,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', params.userId);
      if (!upd.error) {
        saveUserBundleVouchers({
          ...current,
          tactical_picks_remaining: nextTactical,
          vip_picks_remaining: nextVip,
        });
        return true;
      }
      return false;
    }

    if (!existingRes.error && !existingRes.data) {
      const nextTactical = Math.max(0, params.tacticalDelta);
      const nextVip = Math.max(0, params.vipDelta);
      const ins = await supabase.from('user_bundle_vouchers').insert({
        user_id: params.userId,
        tactical_picks_remaining: nextTactical,
        vip_picks_remaining: nextVip,
        updated_at: new Date().toISOString(),
      });
      return !ins.error;
    }
  } catch {
    // Optional table may not be provisioned yet
  }
  return false;
}

export async function refreshUserBundleVouchersFromSupabase(
  userId: string
): Promise<UserBundleVouchers> {
  const local = getUserBundleVouchers(userId);
  if (!isSupabaseUuid(userId)) return local;
  try {
    const { data, error } = await supabase
      .from('user_bundle_vouchers')
      .select('tactical_picks_remaining, vip_picks_remaining, updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    if (!error && data) {
      const row = data as {
        tactical_picks_remaining?: number | null;
        vip_picks_remaining?: number | null;
        updated_at?: string | null;
      };
      const synced = normalizeVouchers(userId, {
        tactical_picks_remaining: Number(row.tactical_picks_remaining ?? 0),
        vip_picks_remaining: Number(row.vip_picks_remaining ?? 0),
        claimedLogIds: local.claimedLogIds,
        updatedAt: row.updated_at || local.updatedAt,
      });
      saveUserBundleVouchers(synced);
      return synced;
    }
  } catch {
    // keep local snapshot
  }
  return local;
}

/**
 * Acredita únicamente paid_tickets / extra_tickets / extra_spins en wheel_user_spins
 * sin alterar free_used ni spin_date. Emite evento para sincronizar el contador EXTRA en vivo.
 */
export async function creditWheelTicketsForUser(
  userId: string,
  ticketsToAdd: number
): Promise<{ ok: boolean; nextPaidTickets?: number }> {
  const safeAdd = Math.max(0, Math.floor(ticketsToAdd));
  if (safeAdd <= 0 || !isSupabaseUuid(userId)) return { ok: false };

  const nowIso = new Date().toISOString();
  const todayKey = nowIso.slice(0, 10);

  try {
    const existingRes = await supabase
      .from('wheel_user_spins')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!existingRes.error && existingRes.data) {
      const row = existingRes.data as Record<string, unknown>;
      const currentPaid = Math.max(
        0,
        Math.floor(
          Number(
            row.paid_tickets ??
              row.extra_tickets ??
              row.extra_spins ??
              row.tickets ??
              0
          ) || 0
        )
      );
      const nextPaid = currentPaid + safeAdd;
      const updates: Record<string, unknown>[] = [
        { paid_tickets: nextPaid, updated_at: nowIso },
        { extra_tickets: nextPaid, updated_at: nowIso },
        { extra_spins: nextPaid, updated_at: nowIso },
        { paid_tickets: nextPaid },
        { extra_tickets: nextPaid },
        { extra_spins: nextPaid },
      ];
      for (const payload of updates) {
        const upd = await supabase
          .from('wheel_user_spins')
          .update(payload)
          .eq('user_id', userId);
        if (!upd.error) {
          dispatchSafeEvent(WHEEL_TICKETS_UPDATED_EVENT, {
            userId,
            ticketsAdded: safeAdd,
            totalPaidTickets: nextPaid,
          });
          return { ok: true, nextPaidTickets: nextPaid };
        }
        if (!isMissingSchemaOrTableError(upd.error)) break;
      }
      return { ok: false };
    }

    if (!existingRes.error && !existingRes.data) {
      const inserts: Record<string, unknown>[] = [
        {
          user_id: userId,
          spin_date: todayKey,
          free_used: 0,
          paid_tickets: safeAdd,
          updated_at: nowIso,
        },
        {
          user_id: userId,
          spin_date: todayKey,
          free_spins_used: 0,
          extra_tickets: safeAdd,
          updated_at: nowIso,
        },
        {
          user_id: userId,
          spin_date: todayKey,
          free_used: 0,
          extra_spins: safeAdd,
          updated_at: nowIso,
        },
      ];
      for (const payload of inserts) {
        const ins = await supabase.from('wheel_user_spins').insert(payload);
        if (!ins.error) {
          dispatchSafeEvent(WHEEL_TICKETS_UPDATED_EVENT, {
            userId,
            ticketsAdded: safeAdd,
            totalPaidTickets: safeAdd,
          });
          return { ok: true, nextPaidTickets: safeAdd };
        }
        if (!isMissingSchemaOrTableError(ins.error)) break;
      }
    }
  } catch {
    // ignore optional DB fallback
  }
  return { ok: false };
}

export async function grantBundleMedalsToUser(params: {
  founderProfile: UserProfile;
  targetUserId: string;
  targetGamerTag: string;
  count: number;
  eventLabel: string;
}): Promise<number> {
  const safeCount = Math.max(0, Math.floor(params.count));
  if (safeCount <= 0) return 0;

  let ownedSlugs = new Set<string>();
  try {
    const owned = await fetchUserMedalsPublic(params.targetUserId);
    ownedSlugs = new Set(owned.map((m) => m.medalSlug));
  } catch {
    // fallback to catalog order
  }

  const unowned = TACTICAL_MEDALS_CATALOG.filter((m) => !ownedSlugs.has(m.slug));
  const candidates =
    unowned.length >= safeCount
      ? unowned.slice(0, safeCount)
      : [...unowned, ...TACTICAL_MEDALS_CATALOG.filter((m) => ownedSlugs.has(m.slug))].slice(
          0,
          safeCount
        );

  let granted = 0;
  for (const medal of candidates) {
    const res = await grantMedalAsFounder({
      founderProfile: params.founderProfile,
      recipientId: params.targetUserId,
      recipientName: params.targetGamerTag,
      medal,
      eventLabel: params.eventLabel,
    });
    if (res.ok) granted += 1;
  }
  return granted;
}

export function addVouchersLocally(params: {
  userId: string;
  tacticalDelta: number;
  vipDelta: number;
}): UserBundleVouchers {
  const current = getUserBundleVouchers(params.userId);
  const next: UserBundleVouchers = {
    ...current,
    tactical_picks_remaining: Math.max(
      0,
      current.tactical_picks_remaining + Math.max(0, Math.floor(params.tacticalDelta))
    ),
    vip_picks_remaining: Math.max(
      0,
      current.vip_picks_remaining + Math.max(0, Math.floor(params.vipDelta))
    ),
    updatedAt: new Date().toISOString(),
  };
  saveUserBundleVouchers(next);
  return next;
}

/**
 * Entrega los beneficios adicionales de un Lote (tickets de ruleta, medallas si aplica y vales tácticos/VIP)
 * cuando una orden de compra de Lote 1 / 2 / 3 es aprobada por el fundador.
 * Idempotente por request.id para evitar duplicados.
 */
export async function fulfillBundleExtrasForApprovedRequest(params: {
  founderProfile: UserProfile;
  request: PurchaseRequestRecord;
}): Promise<{
  applied: boolean;
  bundle?: BundleSpec;
  medalsGranted: number;
  wheelTicketsCredited: number;
  summaryText: string;
}> {
  const { founderProfile, request } = params;
  const spec = resolveBundleSpecFromPurchaseRequest(request);
  if (!spec) {
    return { applied: false, medalsGranted: 0, wheelTicketsCredited: 0, summaryText: '' };
  }

  if (
    hasGrantedRequestId(request.id) ||
    inFlightBundleApprovals.has(request.id)
  ) {
    return {
      applied: false,
      bundle: spec,
      medalsGranted: 0,
      wheelTicketsCredited: 0,
      summaryText: `Los vales de ${spec.label} ya fueron acreditados previamente.`,
    };
  }

  inFlightBundleApprovals.add(request.id);
  try {
    const ticketRes = await creditWheelTicketsForUser(request.userId, spec.wheelTickets);
    const wheelTicketsCredited = ticketRes.ok ? spec.wheelTickets : 0;

    const medalsGranted =
      spec.medals > 0
        ? await grantBundleMedalsToUser({
            founderProfile,
            targetUserId: request.userId,
            targetGamerTag: request.gamerTag,
            count: spec.medals,
            eventLabel: `${spec.label} · Compra aprobada`,
          })
        : 0;

    addVouchersLocally({
      userId: request.userId,
      tacticalDelta: spec.tacticalPicks,
      vipDelta: spec.vipPicks,
    });
    await syncVouchersDeltaToSupabase({
      userId: request.userId,
      tacticalDelta: spec.tacticalPicks,
      vipDelta: spec.vipPicks,
    });

    markGrantedRequestId(request.id);

    const nowIso = new Date().toISOString();
    appendBundleAuditEntry({
      id: `audit-req-${request.id}`,
      userId: request.userId,
      gamerTag: request.gamerTag,
      bundleId: spec.id,
      bundleLabel: spec.label,
      source: 'purchase_approved',
      reasonLabel: 'Compra aprobada',
      coinsCredited: spec.coins,
      wheelTicketsCredited: wheelTicketsCredited,
      medalsCredited: medalsGranted,
      tacticalPicksGranted: spec.tacticalPicks,
      vipPicksGranted: spec.vipPicks,
      actorId: founderProfile.id,
      actorTag: founderProfile.gamerTag,
      createdAt: nowIso,
      createdAtLabel: formatAuditDate(nowIso),
      requestId: request.id,
    });

    const summaryText = `+${spec.wheelTickets} tickets de ruleta${
      ticketRes.ok ? ' (acreditados en EXTRA)' : ''
    }${medalsGranted > 0 ? `, ${medalsGranted} medallas` : ''}, ${spec.tacticalPicks} vales tácticos y ${spec.vipPicks} vales VIP listos para canjear en Vitrina.`;

    if (request.userId !== founderProfile.id && isSupabaseUuid(request.userId)) {
      const priorityTitle = `⚡ ¡${spec.label} Aprobado! Canjea tus vales`;
      const priorityBody = `${FOUNDER_GAMER_TAG} aprobó tu ${spec.label}: +${spec.coins.toLocaleString(
        'es-ES'
      )} LC y ${summaryText} Entra a tu Monedero o Vitrina para elegir tus regalos ahora.`;

      sendNotificationToRecipientsInSupabase({
        recipientIds: [request.userId],
        senderId: founderProfile.id,
        type: 'coins',
        title: priorityTitle,
        message: priorityBody,
      }).catch(() => {});

      sendDirectMessageInSupabase({
        receiverId: request.userId,
        currentUser: founderProfile,
        playersById: {},
        content: `⚡ [AVISO PRIORITARIO · ${spec.label.toUpperCase()} APROBADO]\nTu pago de ${spec.label} fue aprobado.\n• +${spec.coins.toLocaleString(
          'es-ES'
        )} LC acreditados\n• +${spec.wheelTickets} tickets de ruleta (sumados a tu contador EXTRA)${
          medalsGranted > 0 ? `\n• +${medalsGranted} medallas tácticas` : ''
        }\n• ${spec.tacticalPicks} vales tácticos y ${spec.vipPicks} vales VIP listos para canjear.\n\nAbre tu Monedero o Vitrina y toca "Aprobado" o "Elegir Tácticos / VIP" para reclamar tus regalos.`,
      }).catch(() => {});
    }

    // Enviar aviso privado de confirmación/desglose exacto a Eddyboom28
    sendDirectMessageInSupabase({
      receiverId: founderProfile.id,
      currentUser: founderProfile,
      playersById: {},
      content: `📋 [RESUMEN PRIVADO · ${spec.label.toUpperCase()} APROBADO]\nDestinatario: ${request.gamerTag}\n• +${spec.coins.toLocaleString(
        'es-ES'
      )} LC\n• +${spec.tacticalPicks} vales tácticos\n• +${spec.vipPicks} vales VIP\n• +${spec.wheelTickets} tickets de ruleta${
        ticketRes.ok ? ' ✅ acreditados en EXTRA' : ' ⚠️ revisar tabla wheel_user_spins'
      }${medalsGranted > 0 ? `\n• +${medalsGranted} medallas` : ''}`,
    }).catch(() => {});

    return {
      applied: true,
      bundle: spec,
      medalsGranted,
      wheelTicketsCredited,
      summaryText,
    };
  } finally {
    inFlightBundleApprovals.delete(request.id);
  }
}

/**
 * Regalo directo de Lote 1 / 2 / 3 EXCLUSIVO de la cuenta fundadora (Eddyboom28 / eddy.acosta289@gmail.com).
 * NO descuenta Link Coins, regalos ni saldo a la cuenta fundadora.
 */
export async function giftBundleAsFounder(params: {
  founderProfile: UserProfile;
  recipient: OtherPlayerProfile;
  bundleId: BundleSpec['id'];
  reasonLabel: string;
  creditCoinsFn: (input: {
    founderId: string;
    targetUserId: string;
    coinsAmount: number;
    packageName: string;
  }) => Promise<{ ok: boolean; errorMessage?: string }>;
}): Promise<{ ok: boolean; message: string; auditEntry?: BundleAuditEntry }> {
  const { founderProfile, recipient, bundleId, creditCoinsFn } = params;
  const cleanReason =
    params.reasonLabel.trim().slice(0, 80) || 'Regalo especial del fundador';

  // Doble barrera de autorización: perfil local + sesión activa en Supabase
  if (!isStrictFounderAccount(founderProfile)) {
    return {
      ok: false,
      message:
        'Acción restringida exclusivamente a la cuenta fundadora (Eddyboom28).',
    };
  }
  const sessionCheck = await verifyCurrentSessionIsStrictFounder(founderProfile);
  if (!sessionCheck.ok || !sessionCheck.userId) {
    return {
      ok: false,
      message:
        sessionCheck.errorMessage ||
        'Acción restringida exclusivamente a la cuenta fundadora (Eddyboom28).',
    };
  }

  const spec = getBundleSpecById(bundleId);
  if (!spec) {
    return {
      ok: false,
      message: 'Selecciona un lote válido (Lote 1, Lote 2 o Lote 3).',
    };
  }

  if (!recipient?.id) {
    return {
      ok: false,
      message: 'Selecciona un destinatario válido.',
    };
  }

  // 1) Acreditar Link Coins fijos SIN descontar saldo al fundador
  if (isSupabaseUuid(recipient.id) && spec.coins > 0) {
    const creditRes = await creditCoinsFn({
      founderId: sessionCheck.userId,
      targetUserId: recipient.id,
      coinsAmount: spec.coins,
      packageName: `${spec.label} (Regalo Fundador · ${cleanReason})`,
    });
    if (!creditRes.ok) {
      return {
        ok: false,
        message:
          creditRes.errorMessage ||
          'No se pudieron acreditar los Link Coins del lote al destinatario.',
      };
    }
  }

  // 2) Acreditar tickets de ruleta extra
  await creditWheelTicketsForUser(recipient.id, spec.wheelTickets);

  // 3) Otorgar medallas si el lote las incluye (Lote 3 -> 3 medallas)
  const medalsGranted =
    spec.medals > 0
      ? await grantBundleMedalsToUser({
          founderProfile,
          targetUserId: recipient.id,
          targetGamerTag: recipient.gamerTag,
          count: spec.medals,
          eventLabel: `${spec.label} · ${cleanReason}`,
        })
      : 0;

  // 4) Habilitar vales de canje tácticos y VIP
  addVouchersLocally({
    userId: recipient.id,
    tacticalDelta: spec.tacticalPicks,
    vipDelta: spec.vipPicks,
  });
  await syncVouchersDeltaToSupabase({
    userId: recipient.id,
    tacticalDelta: spec.tacticalPicks,
    vipDelta: spec.vipPicks,
  });

  // 5) Auditoría en wallet_transactions (no bloqueante) y registro local de lotes
  const nowIso = new Date().toISOString();
  const auditEntry: BundleAuditEntry = {
    id: `audit-gift-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId: recipient.id,
    gamerTag: recipient.gamerTag,
    bundleId: spec.id,
    bundleLabel: spec.label,
    source: 'founder_gift',
    reasonLabel: cleanReason,
    coinsCredited: spec.coins,
    wheelTicketsCredited: spec.wheelTickets,
    medalsCredited: medalsGranted,
    tacticalPicksGranted: spec.tacticalPicks,
    vipPicksGranted: spec.vipPicks,
    actorId: sessionCheck.userId,
    actorTag: founderProfile.gamerTag,
    createdAt: nowIso,
    createdAtLabel: formatAuditDate(nowIso),
  };
  appendBundleAuditEntry(auditEntry);

  if (isSupabaseUuid(recipient.id)) {
    const txDescription = `Regalo Fundador · ${spec.label} (${cleanReason}) · +${spec.coins.toLocaleString(
      'es-ES'
    )} LC, +${spec.wheelTickets} tickets${
      medalsGranted > 0 ? `, +${medalsGranted} medallas` : ''
    }, ${spec.tacticalPicks} vales tácticos, ${spec.vipPicks} vales VIP · 0 LC descontados al fundador`;
    const txCandidates: Partial<SupabaseWalletTransactionRow>[] = [
      {
        user_id: recipient.id,
        sender_id: sessionCheck.userId,
        receiver_id: recipient.id,
        recipient_id: recipient.id,
        tx_type: 'founder_bundle_gift',
        type: 'recharge',
        amount: spec.coins,
        description: txDescription,
      },
      {
        user_id: recipient.id,
        type: 'recharge',
        amount: spec.coins,
        description: txDescription,
      },
    ];
    for (const payload of txCandidates) {
      try {
        const res = await supabase.from('wallet_transactions').insert(payload);
        if (!res.error) break;
        if (!isMissingSchemaOrTableError(res.error)) break;
      } catch {
        break;
      }
    }
  }

  // 6) Notificar al destinatario (campanita + mensaje privado prioritario)
  if (recipient.id !== sessionCheck.userId && isSupabaseUuid(recipient.id)) {
    const giftSummary = `Motivo: ${cleanReason}. Recibiste +${spec.coins.toLocaleString(
      'es-ES'
    )} LC, +${spec.wheelTickets} tickets de ruleta${
      medalsGranted > 0 ? `, ${medalsGranted} medallas` : ''
    }, ${spec.tacticalPicks} vales tácticos y ${spec.vipPicks} vales VIP. Abre tu Monedero o Vitrina para elegir tus regalos.`;

    sendNotificationToRecipientsInSupabase({
      recipientIds: [recipient.id],
      senderId: sessionCheck.userId,
      type: 'gift',
      title: `⚡ ¡${FOUNDER_GAMER_TAG} te regaló el ${spec.label}!`,
      message: giftSummary,
    }).catch(() => {});

    sendDirectMessageInSupabase({
      receiverId: recipient.id,
      currentUser: founderProfile,
      playersById: { [recipient.id]: recipient },
      content: `⚡ [AVISO PRIORITARIO · ${spec.label.toUpperCase()} RECIBIDO]\n${FOUNDER_GAMER_TAG} te envió el ${spec.label} (${cleanReason}).\n${giftSummary}`,
    }).catch(() => {});
  }

  return {
    ok: true,
    auditEntry,
    message: `${spec.label} entregado a ${recipient.gamerTag} (${cleanReason}): +${spec.coins.toLocaleString(
      'es-ES'
    )} LC, +${spec.wheelTickets} tickets${
      medalsGranted > 0 ? `, ${medalsGranted} medallas` : ''
    }, ${spec.tacticalPicks} vales tácticos y ${spec.vipPicks} vales VIP. Sin descuento para la cuenta fundadora.`,
  };
}

export function getEligibleVoucherGifts(kind: 'tactical' | 'vip'): GiftItem[] {
  const catalog = getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG);
  if (kind === 'vip') {
    return catalog.filter((g) => Boolean(g.isVipExclusive) || g.tier === 'vip');
  }
  return catalog.filter(
    (g) =>
      !g.isVipExclusive &&
      g.tier !== 'vip' &&
      g.coinCost >= TACTICAL_GIFT_MIN_LC_RULE
  );
}

/**
 * Canjea 1 vale de elección de lote por un regalo elegible y lo añade a la Vitrina del usuario
 * sin descontar Link Coins y bloqueando reclamos duplicados o por encima del saldo de vales.
 */
export async function redeemBundleVoucherGift(params: {
  profile: UserProfile;
  kind: 'tactical' | 'vip';
  gift: GiftItem;
}): Promise<{
  ok: boolean;
  message: string;
  vouchers: UserBundleVouchers;
  unit?: UserGiftUnitRecord;
}> {
  const { profile, kind, gift } = params;
  const lockKey = `${profile.id}:${kind}`;
  const current = getUserBundleVouchers(profile.id);

  if (inFlightRedemptions.has(lockKey)) {
    return {
      ok: false,
      message: 'Ya hay un canje en proceso. Espera un momento.',
      vouchers: current,
    };
  }

  const isVipGift = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
  if (kind === 'vip' && !isVipGift) {
    return {
      ok: false,
      message: 'Ese regalo no pertenece a la categoría VIP.',
      vouchers: current,
    };
  }
  if (kind === 'tactical' && (isVipGift || gift.coinCost < TACTICAL_GIFT_MIN_LC_RULE)) {
    return {
      ok: false,
      message: `Los vales tácticos aplican para regalos no VIP desde ${TACTICAL_GIFT_MIN_LC_RULE.toLocaleString(
        'es-ES'
      )} LC en adelante.`,
      vouchers: current,
    };
  }

  const remaining =
    kind === 'vip'
      ? current.vip_picks_remaining
      : current.tactical_picks_remaining;

  if (remaining <= 0) {
    return {
      ok: false,
      message:
        kind === 'vip'
          ? 'No tienes canjes VIP pendientes disponibles.'
          : 'No tienes canjes tácticos pendientes disponibles.',
      vouchers: current,
    };
  }

  inFlightRedemptions.add(lockKey);
  try {
    const claimId = `voucher-${kind}-${profile.id}-${gift.id}-${Date.now()}`;
    if (current.claimedLogIds.includes(claimId)) {
      return {
        ok: false,
        message: 'Este canje ya fue registrado.',
        vouchers: current,
      };
    }

    const nextVouchers: UserBundleVouchers = {
      ...current,
      tactical_picks_remaining:
        kind === 'tactical'
          ? Math.max(0, current.tactical_picks_remaining - 1)
          : current.tactical_picks_remaining,
      vip_picks_remaining:
        kind === 'vip'
          ? Math.max(0, current.vip_picks_remaining - 1)
          : current.vip_picks_remaining,
      claimedLogIds: [...current.claimedLogIds, claimId].slice(-200),
      updatedAt: new Date().toISOString(),
    };

    // Descontar el vale de inmediato (guarda anti-duplicados)
    saveUserBundleVouchers(nextVouchers);

    // Sincronizar con tabla opcional en Supabase si existe
    syncVouchersDeltaToSupabase({
      userId: profile.id,
      tacticalDelta: kind === 'tactical' ? -1 : 0,
      vipDelta: kind === 'vip' ? -1 : 0,
    }).catch(() => {});

    // Registrar regalo en gift_logs (0 LC, exhibición en Vitrina)
    const nowIso = new Date().toISOString();
    let insertedLogId: string | undefined;
    if (isSupabaseUuid(profile.id)) {
      try {
        const { data, error } = await supabase
          .from('gift_logs')
          .insert({
            sender_id: profile.id,
            receiver_id: profile.id,
            gift_id: gift.id,
            gift_name: gift.name,
            coins_spent: 0,
            is_free: true,
            created_at: nowIso,
          })
          .select('id')
          .maybeSingle();
        if (!error && data?.id) {
          insertedLogId = String(data.id);
        }
      } catch {
        // local unit still stored cleanly in profile state
      }
    }

    const unit: UserGiftUnitRecord = {
      id: insertedLogId || claimId,
      giftId: gift.id,
      senderId: profile.id,
      senderTag: kind === 'vip' ? 'Canje Lote · VIP' : 'Canje Lote · Táctico',
      senderAvatar: profile.avatarUrl,
      isSelfPurchase: true,
      coinsSpent: 0,
      createdAtIso: nowIso,
      createdAtLabel: formatGiftDateTimeLabel(nowIso),
    };

    const readableName = formatGiftDisplayName(gift.name) || gift.name;
    return {
      ok: true,
      message: `¡Canjeaste "${readableName}" y se añadió a tu Vitrina!`,
      vouchers: nextVouchers,
      unit,
    };
  } finally {
    inFlightRedemptions.delete(lockKey);
  }
}
