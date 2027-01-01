import { ALL_GIFTS_CATALOG } from '../data/gifts';
import {
  PROMOTIONAL_COMBO_BUNDLES,
  TACTICAL_GIFT_MIN_LC_RULE,
} from '../data/seedFeed';
import {
  TACTICAL_MEDALS_CATALOG,
  TacticalMedal,
} from '../data/tacticalMedals';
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
  UserMedalRecord,
  fetchUserMedalsPublic,
  grantMedalAsFounder,
  redeemBundleMedalForSelf,
} from './tacticalMedalsService';
import {
  WHEEL_TICKETS_UPDATED_EVENT,
  incrementLocalWheelTickets,
} from './tacticalWheelService';
import { sendDirectMessageInSupabase } from './directMessagesService';
import { sendNotificationToRecipientsInSupabase } from './tacticalSquadService';
import { verifyCurrentSessionIsStrictFounder } from './walletService';
import {
  getGrantedBundleIdsFromSupabase,
  markBundleGrantFlagsInSupabase,
} from './historyVisibilityService';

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

export interface ApprovedBundleBreakdown {
  requestId: string;
  userId: string;
  bundleId: BundleSpec['id'];
  bundleLabel: string;
  lc: number;
  tactical_vouchers: number;
  vip_vouchers: number;
  medals: number;
  wheel_tickets: number;
  medals_granted: number;
  medals_pending: number;
  wheel_tickets_synced: boolean;
  createdAt: string;
}

export interface WalletPendingBadgeBreakdown {
  tactical: number;
  vip: number;
  medals: number;
  wheelTickets: number;
  total: number;
}

export interface UserBundleVouchers {
  userId: string;
  tactical_picks_remaining: number;
  vip_picks_remaining: number;
  medals_picks_remaining: number;
  vouchers_redeemed: boolean;
  claimedLogIds: string[];
  reconciledRequestIds: string[];
  reconciledWheelRequestIds: string[];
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
const LOCAL_APPROVED_BREAKDOWN_KEY = 'codlink_approved_bundle_ledger_v1';
const LOCAL_AUDIT_KEY = 'codlink_bundle_audit_v1';
const MAX_AUDIT_ENTRIES = 120;

const inFlightRedemptions = new Set<string>();
const inFlightMedalRedemptions = new Set<string>();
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
  const tactical = Math.max(
    0,
    Math.floor(Number(raw?.tactical_picks_remaining ?? 0) || 0)
  );
  const vip = Math.max(
    0,
    Math.floor(Number(raw?.vip_picks_remaining ?? 0) || 0)
  );
  const medals = Math.max(
    0,
    Math.floor(Number(raw?.medals_picks_remaining ?? 0) || 0)
  );
  const hasPending = tactical > 0 || vip > 0 || medals > 0;
  const claimedLogIds = Array.isArray(raw?.claimedLogIds)
    ? Array.from(
        new Set(raw.claimedLogIds.map((v) => String(v)).filter(Boolean))
      ).slice(-200)
    : [];
  const reconciledRequestIds = Array.isArray(raw?.reconciledRequestIds)
    ? Array.from(
        new Set(raw.reconciledRequestIds.map((v) => String(v)).filter(Boolean))
      ).slice(-400)
    : [];
  const reconciledWheelRequestIds = Array.isArray(
    raw?.reconciledWheelRequestIds
  )
    ? Array.from(
        new Set(
          raw.reconciledWheelRequestIds.map((v) => String(v)).filter(Boolean)
        )
      ).slice(-400)
    : [];
  // Nunca marcar vouchers_redeemed=true si queda cualquier saldo pendiente > 0
  const explicitRedeemed =
    typeof raw?.vouchers_redeemed === 'boolean'
      ? raw.vouchers_redeemed
      : !hasPending && claimedLogIds.length > 0;

  return {
    userId,
    tactical_picks_remaining: tactical,
    vip_picks_remaining: vip,
    medals_picks_remaining: medals,
    vouchers_redeemed: hasPending ? false : explicitRedeemed,
    claimedLogIds,
    reconciledRequestIds,
    reconciledWheelRequestIds,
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

/**
 * Fuente única para el desglose completo de lotes aprobados (deduplicado por requestId).
 */
export function getApprovedBundleBreakdownMap(): Record<
  string,
  ApprovedBundleBreakdown
> {
  const stored = readJsonStorage<Record<string, ApprovedBundleBreakdown>>(
    LOCAL_APPROVED_BREAKDOWN_KEY,
    {}
  );
  return stored && typeof stored === 'object' ? stored : {};
}

export function saveApprovedBundleBreakdown(
  entry: ApprovedBundleBreakdown
): ApprovedBundleBreakdown {
  const map = getApprovedBundleBreakdownMap();
  const next: Record<string, ApprovedBundleBreakdown> = {
    ...map,
    [entry.requestId]: entry,
  };
  writeJsonStorage(LOCAL_APPROVED_BREAKDOWN_KEY, next);
  return entry;
}

/**
 * Calcula de forma deduplicada el badge/contador del Monedero sumando únicamente
 * saldos restantes > 0 (tácticos, VIP, medallas pendientes y tickets extra de ruleta).
 */
export function computeWalletPendingBadgeBreakdown(
  vouchers?: Partial<UserBundleVouchers> | null,
  wheelExtraTickets?: number | null
): WalletPendingBadgeBreakdown {
  const tactical = Math.max(
    0,
    Math.floor(Number(vouchers?.tactical_picks_remaining ?? 0) || 0)
  );
  const vip = Math.max(
    0,
    Math.floor(Number(vouchers?.vip_picks_remaining ?? 0) || 0)
  );
  const medals = Math.max(
    0,
    Math.floor(Number(vouchers?.medals_picks_remaining ?? 0) || 0)
  );
  const wheelTickets = Math.max(0, Math.floor(Number(wheelExtraTickets ?? 0) || 0));
  return {
    tactical,
    vip,
    medals,
    wheelTickets,
    total: tactical + vip + medals + wheelTickets,
  };
}

export function hasPendingUserBundleVouchers(
  vouchers?: Partial<UserBundleVouchers> | null
): boolean {
  if (!vouchers) return false;
  const counts = computeWalletPendingBadgeBreakdown(vouchers, 0);
  return counts.tactical > 0 || counts.vip > 0 || counts.medals > 0;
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

function parseRemoteVoucherRow(row: Record<string, unknown>): {
  tactical: number;
  vip: number;
  medals: number;
  vouchersRedeemed?: boolean;
  updatedAt?: string;
} {
  const tactical = Math.max(
    0,
    Math.floor(
      Number(
        row.tactical_picks_remaining ??
          row.tactical_vouchers ??
          row.tactical_remaining ??
          0
      ) || 0
    )
  );
  const vip = Math.max(
    0,
    Math.floor(
      Number(
        row.vip_picks_remaining ??
          row.vip_vouchers ??
          row.vip_remaining ??
          0
      ) || 0
    )
  );
  const medals = Math.max(
    0,
    Math.floor(
      Number(
        row.medals_picks_remaining ??
          row.medals_remaining ??
          row.medals ??
          0
      ) || 0
    )
  );
  const hasPending = tactical > 0 || vip > 0 || medals > 0;
  const vouchersRedeemed = hasPending
    ? false
    : typeof row.vouchers_redeemed === 'boolean'
    ? row.vouchers_redeemed
    : undefined;
  const updatedAt =
    typeof row.updated_at === 'string' && row.updated_at
      ? row.updated_at
      : undefined;
  return { tactical, vip, medals, vouchersRedeemed, updatedAt };
}

function buildVoucherWritePayloads(params: {
  userId?: string;
  tactical: number;
  vip: number;
  medals: number;
  vouchersRedeemed: boolean;
  updatedAt: string;
}): Record<string, unknown>[] {
  const baseId = params.userId ? { user_id: params.userId } : {};
  return [
    {
      ...baseId,
      tactical_picks_remaining: params.tactical,
      vip_picks_remaining: params.vip,
      medals_picks_remaining: params.medals,
      vouchers_redeemed: params.vouchersRedeemed,
      updated_at: params.updatedAt,
    },
    {
      ...baseId,
      tactical_picks_remaining: params.tactical,
      vip_picks_remaining: params.vip,
      medals_remaining: params.medals,
      vouchers_redeemed: params.vouchersRedeemed,
      updated_at: params.updatedAt,
    },
    {
      ...baseId,
      tactical_picks_remaining: params.tactical,
      vip_picks_remaining: params.vip,
      vouchers_redeemed: params.vouchersRedeemed,
      updated_at: params.updatedAt,
    },
    {
      ...baseId,
      tactical_picks_remaining: params.tactical,
      vip_picks_remaining: params.vip,
      updated_at: params.updatedAt,
    },
    {
      ...baseId,
      tactical_vouchers: params.tactical,
      vip_vouchers: params.vip,
      medals_remaining: params.medals,
      vouchers_redeemed: params.vouchersRedeemed,
      updated_at: params.updatedAt,
    },
    {
      ...baseId,
      tactical_vouchers: params.tactical,
      vip_vouchers: params.vip,
      vouchers_redeemed: params.vouchersRedeemed,
      updated_at: params.updatedAt,
    },
    {
      ...baseId,
      tactical_vouchers: params.tactical,
      vip_vouchers: params.vip,
      updated_at: params.updatedAt,
    },
  ];
}

export async function syncVouchersDeltaToSupabase(params: {
  userId: string;
  tacticalDelta: number;
  vipDelta: number;
  medalsDelta?: number;
  forceNotRedeemed?: boolean;
}): Promise<boolean> {
  if (!isSupabaseUuid(params.userId)) return false;
  const current = getUserBundleVouchers(params.userId);
  const medalsDelta = Math.floor(Number(params.medalsDelta ?? 0) || 0);
  const nowIso = new Date().toISOString();
  try {
    const existingRes = await supabase
      .from('user_bundle_vouchers')
      .select('*')
      .eq('user_id', params.userId)
      .maybeSingle();

    if (existingRes.error && isMissingSchemaOrTableError(existingRes.error)) {
      return false;
    }

    if (!existingRes.error && existingRes.data) {
      const parsed = parseRemoteVoucherRow(
        existingRes.data as Record<string, unknown>
      );
      const nextTactical = Math.max(0, parsed.tactical + params.tacticalDelta);
      const nextVip = Math.max(0, parsed.vip + params.vipDelta);
      const nextMedals = Math.max(0, parsed.medals + medalsDelta);
      const isGranting =
        params.forceNotRedeemed ||
        params.tacticalDelta > 0 ||
        params.vipDelta > 0 ||
        medalsDelta > 0;
      const nextRedeemed = isGranting
        ? false
        : nextTactical === 0 && nextVip === 0 && nextMedals === 0;

      const payloads = buildVoucherWritePayloads({
        tactical: nextTactical,
        vip: nextVip,
        medals: nextMedals,
        vouchersRedeemed: nextRedeemed,
        updatedAt: nowIso,
      });

      for (const payload of payloads) {
        const upd = await supabase
          .from('user_bundle_vouchers')
          .update(payload)
          .eq('user_id', params.userId);
        if (!upd.error) {
          saveUserBundleVouchers({
            ...current,
            tactical_picks_remaining: nextTactical,
            vip_picks_remaining: nextVip,
            medals_picks_remaining: nextMedals,
            vouchers_redeemed: nextRedeemed,
            updatedAt: nowIso,
          });
          return true;
        }
        if (!isMissingSchemaOrTableError(upd.error)) break;
      }
      return false;
    }

    if (!existingRes.error && !existingRes.data) {
      const nextTactical = Math.max(0, params.tacticalDelta);
      const nextVip = Math.max(0, params.vipDelta);
      const nextMedals = Math.max(0, medalsDelta);
      const nextRedeemed = false;
      const payloads = buildVoucherWritePayloads({
        userId: params.userId,
        tactical: nextTactical,
        vip: nextVip,
        medals: nextMedals,
        vouchersRedeemed: nextRedeemed,
        updatedAt: nowIso,
      });
      for (const payload of payloads) {
        const ins = await supabase.from('user_bundle_vouchers').insert(payload);
        if (!ins.error) {
          return true;
        }
        if (!isMissingSchemaOrTableError(ins.error)) break;
      }
    }
  } catch {
    // Optional table may not be provisioned yet
  }
  return false;
}

async function fetchRemoteVoucherRow(userId: string): Promise<{
  found: boolean;
  tactical: number;
  vip: number;
  medals: number;
  vouchersRedeemed?: boolean;
  updatedAt?: string;
}> {
  if (!isSupabaseUuid(userId)) {
    return { found: false, tactical: 0, vip: 0, medals: 0 };
  }
  try {
    const { data, error } = await supabase
      .from('user_bundle_vouchers')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (!error && data) {
      const parsed = parseRemoteVoucherRow(data as Record<string, unknown>);
      return { found: true, ...parsed };
    }
  } catch {
    // keep local snapshot
  }
  return { found: false, tactical: 0, vip: 0, medals: 0 };
}

export async function refreshUserBundleVouchersFromSupabase(
  userId: string
): Promise<UserBundleVouchers> {
  const local = getUserBundleVouchers(userId);
  const remote = await fetchRemoteVoucherRow(userId);
  if (remote.found) {
    const hasPendingRemote =
      remote.tactical > 0 || remote.vip > 0 || remote.medals > 0;
    const synced = normalizeVouchers(userId, {
      tactical_picks_remaining: remote.tactical,
      vip_picks_remaining: remote.vip,
      medals_picks_remaining: remote.medals,
      vouchers_redeemed: hasPendingRemote
        ? false
        : typeof remote.vouchersRedeemed === 'boolean'
        ? remote.vouchersRedeemed
        : local.vouchers_redeemed,
      claimedLogIds: local.claimedLogIds,
      reconciledRequestIds: local.reconciledRequestIds,
      updatedAt: remote.updatedAt || local.updatedAt,
    });
    saveUserBundleVouchers(synced);
    return synced;
  }
  return local;
}

/**
 * Reconcilia de forma segura los lotes aprobados del usuario en TODAS las cuentas:
 * - Si Supabase ya tiene fila autoritativa con saldo > 0, la sincroniza sin duplicar.
 * - Si Supabase ya marcó vouchers_redeemed = true con saldo 0, respeta "Canjeado" sin reactivar.
 * - Si el fundador aprobó desde otro navegador y user_bundle_vouchers no guardó la fila (o faltan columnas),
 *   acredita localmente los vales pendientes (tácticos, VIP y medallas) dejando vouchers_redeemed = false
 *   e intenta sincronizar con Supabase sin duplicar nunca por request.id.
 */
const inFlightReconciliations = new Map<string, Promise<UserBundleVouchers>>();

export async function reconcileApprovedBundleVouchersForUser(
  userId: string,
  purchaseRequests: PurchaseRequestRecord[]
): Promise<UserBundleVouchers> {
  const cleanId = (userId ?? '').trim();
  if (!cleanId) return normalizeVouchers('');

  const existing = inFlightReconciliations.get(cleanId);
  if (existing) return existing;

  const task = (async (): Promise<UserBundleVouchers> => {
    // Deduplicar estrictamente por request.id para evitar inflar contadores
    const dedupMap = new Map<string, PurchaseRequestRecord>();
    for (const req of purchaseRequests) {
      if (
        req.userId === cleanId &&
        req.status === 'aprobado' &&
        resolveBundleSpecFromPurchaseRequest(req) &&
        !dedupMap.has(req.id)
      ) {
        dedupMap.set(req.id, req);
      }
    }
    const myApprovedBundles = Array.from(dedupMap.values());

    const remote = await fetchRemoteVoucherRow(cleanId);
    // Re-leer el estado local después del await para evitar condiciones de carrera
    const local = getUserBundleVouchers(cleanId);

    if (myApprovedBundles.length === 0) {
      if (remote.found) {
        const hasPendingRemote =
          remote.tactical > 0 || remote.vip > 0 || remote.medals > 0;
        const synced = normalizeVouchers(cleanId, {
          tactical_picks_remaining: remote.tactical,
          vip_picks_remaining: remote.vip,
          medals_picks_remaining: remote.medals,
          vouchers_redeemed: hasPendingRemote
            ? false
            : typeof remote.vouchersRedeemed === 'boolean'
            ? remote.vouchersRedeemed
            : local.vouchers_redeemed,
          claimedLogIds: local.claimedLogIds,
          reconciledRequestIds: local.reconciledRequestIds,
          reconciledWheelRequestIds: local.reconciledWheelRequestIds,
          updatedAt: remote.updatedAt || local.updatedAt,
        });
        saveUserBundleVouchers(synced);
        return synced;
      }
      return local;
    }

    const allApprovedIds = myApprovedBundles.map((r) => r.id);
    const ledger = getApprovedBundleBreakdownMap();
    const serverGrants = await getGrantedBundleIdsFromSupabase(
      cleanId,
      allApprovedIds
    );
    const grantedWheelSet = new Set<string>([
      ...local.reconciledWheelRequestIds,
      ...serverGrants.grantedWheelReqIds,
    ]);
    const grantedVoucherSet = new Set<string>([
      ...local.reconciledRequestIds,
      ...serverGrants.grantedVoucherReqIds,
    ]);

    // Caso 1: Supabase ya tiene fila autoritativa en user_bundle_vouchers con todos los vales en 0.
    // Se respeta SIEMPRE como consumido/canjeado para evitar que vales o tickets "revivan" al recargar o cambiar de dispositivo.
    if (
      remote.found &&
      remote.tactical === 0 &&
      remote.vip === 0 &&
      remote.medals === 0
    ) {
      const newlyMarkedIds = allApprovedIds.filter(
        (rid) => !grantedVoucherSet.has(rid) || !grantedWheelSet.has(rid)
      );
      if (newlyMarkedIds.length > 0) {
        markBundleGrantFlagsInSupabase(cleanId, newlyMarkedIds, {
          vouchersGranted: true,
          ticketsGranted: true,
        }).catch(() => {});
      }
      const mergedIds = Array.from(
        new Set([...Array.from(grantedVoucherSet), ...allApprovedIds])
      );
      const mergedWheelIds = Array.from(
        new Set([...Array.from(grantedWheelSet), ...allApprovedIds])
      );
      const synced = normalizeVouchers(cleanId, {
        tactical_picks_remaining: 0,
        vip_picks_remaining: 0,
        medals_picks_remaining: 0,
        vouchers_redeemed: true,
        claimedLogIds: local.claimedLogIds,
        reconciledRequestIds: mergedIds,
        reconciledWheelRequestIds: mergedWheelIds,
        updatedAt: remote.updatedAt || local.updatedAt,
      });
      saveUserBundleVouchers(synced);
      return synced;
    }

    // Asegurar que los tickets de ruleta de cualquier lote aprobado se acrediten UNA SOLA VEZ en toda la vida del request_id
    const nextWheelReconciledIds = new Set<string>(grantedWheelSet);
    const newlyWheelGrantedIds: string[] = [];
    let wheelTicketsToCreditNow = 0;
    for (const req of myApprovedBundles) {
      const spec = resolveBundleSpecFromPurchaseRequest(req);
      if (!spec || spec.wheelTickets <= 0) continue;
      const recorded = ledger[req.id];
      if (
        nextWheelReconciledIds.has(req.id) ||
        recorded?.wheel_tickets_synced === true
      ) {
        nextWheelReconciledIds.add(req.id);
        continue;
      }
      wheelTicketsToCreditNow += spec.wheelTickets;
      nextWheelReconciledIds.add(req.id);
      newlyWheelGrantedIds.push(req.id);
    }

    // Si hay tickets de ruleta de lotes aprobados sin acreditar aún en esta cuenta, acreditarlos UNA SOLA VEZ
    // y guardar bandera persistente tickets_granted en Supabase para evitar que vuelvan a sumarse tras recargar o re-desplegar.
    if (wheelTicketsToCreditNow > 0 && newlyWheelGrantedIds.length > 0) {
      await markBundleGrantFlagsInSupabase(cleanId, newlyWheelGrantedIds, {
        ticketsGranted: true,
      });
      await creditWheelTicketsForUser(cleanId, wheelTicketsToCreditNow);
    }

    // Caso 2: Supabase tiene saldos pendientes activos -> fuente de verdad (no duplicar vales)
    if (
      remote.found &&
      (remote.tactical > 0 || remote.vip > 0 || remote.medals > 0)
    ) {
      const mergedIds = Array.from(
        new Set([...Array.from(grantedVoucherSet), ...allApprovedIds])
      );
      const newlyMarkedVoucherIds = allApprovedIds.filter(
        (rid) => !grantedVoucherSet.has(rid)
      );
      if (newlyMarkedVoucherIds.length > 0) {
        markBundleGrantFlagsInSupabase(cleanId, newlyMarkedVoucherIds, {
          vouchersGranted: true,
        }).catch(() => {});
      }
      const synced = normalizeVouchers(cleanId, {
        tactical_picks_remaining: remote.tactical,
        vip_picks_remaining: remote.vip,
        medals_picks_remaining: remote.medals,
        vouchers_redeemed: false,
        claimedLogIds: local.claimedLogIds,
        reconciledRequestIds: mergedIds,
        reconciledWheelRequestIds: Array.from(nextWheelReconciledIds),
        updatedAt: remote.updatedAt || local.updatedAt,
      });
      saveUserBundleVouchers(synced);
      return synced;
    }

    // Caso 3: Hay lotes aprobados sin registrar/reconciliar todavía para este usuario
    const unreconciled = myApprovedBundles.filter(
      (req) =>
        !grantedVoucherSet.has(req.id) &&
        !hasGrantedRequestId(req.id)
    );

    if (unreconciled.length === 0) {
      let nextMedalsRemaining = local.medals_picks_remaining;
      if (nextMedalsRemaining > 0) {
        try {
          const ownedNow = await fetchUserMedalsPublic(cleanId);
          if (ownedNow.length > 0) {
            let expectedPendingMedals = 0;
            for (const req of myApprovedBundles) {
              const spec = resolveBundleSpecFromPurchaseRequest(req);
              if (!spec || spec.medals <= 0) continue;
              const needle = spec.label.toLowerCase();
              const alreadyGranted = ownedNow.filter((m) =>
                String(m.eventLabel ?? '')
                  .toLowerCase()
                  .includes(needle)
              ).length;
              expectedPendingMedals += Math.max(0, spec.medals - alreadyGranted);
            }
            nextMedalsRemaining = Math.min(
              nextMedalsRemaining,
              expectedPendingMedals
            );
          }
        } catch {
          // conservar conteo actual si falla consulta
        }
      }

      if (
        wheelTicketsToCreditNow > 0 ||
        nextMedalsRemaining !== local.medals_picks_remaining
      ) {
        const updated = normalizeVouchers(cleanId, {
          ...local,
          medals_picks_remaining: nextMedalsRemaining,
          reconciledWheelRequestIds: Array.from(nextWheelReconciledIds),
          updatedAt: new Date().toISOString(),
        });
        saveUserBundleVouchers(updated);
        return updated;
      }
      return local;
    }

    // Consultar medallas ya entregadas para NO contar como pendientes medallas que ya recibió el jugador (caso Luisaura / Lote 3)
    let ownedMedals: Array<{ eventLabel?: string | null; unlockedAt?: string | null }> = [];
    const needsMedalCheck = unreconciled.some(
      (req) => (resolveBundleSpecFromPurchaseRequest(req)?.medals ?? 0) > 0
    );
    if (needsMedalCheck) {
      try {
        ownedMedals = await fetchUserMedalsPublic(cleanId);
      } catch {
        ownedMedals = [];
      }
    }

    let addTactical = 0;
    let addVip = 0;
    let addMedals = 0;
    const newlyReconciled: string[] = [];

    for (const req of unreconciled) {
      const spec = resolveBundleSpecFromPurchaseRequest(req);
      if (!spec) continue;
      let pendingMedalsForReq = spec.medals;
      if (spec.medals > 0 && ownedMedals.length > 0) {
        const labelNeedle = spec.label.toLowerCase();
        const matchingByLabel = ownedMedals.filter((m) =>
          String(m.eventLabel ?? '')
            .toLowerCase()
            .includes(labelNeedle)
        ).length;
        pendingMedalsForReq = Math.max(0, spec.medals - matchingByLabel);
      }

      addTactical += spec.tacticalPicks;
      addVip += spec.vipPicks;
      addMedals += pendingMedalsForReq;
      newlyReconciled.push(req.id);

      saveApprovedBundleBreakdown({
        requestId: req.id,
        userId: cleanId,
        bundleId: spec.id,
        bundleLabel: spec.label,
        lc: spec.coins,
        tactical_vouchers: spec.tacticalPicks,
        vip_vouchers: spec.vipPicks,
        medals: spec.medals,
        wheel_tickets: spec.wheelTickets,
        medals_granted: Math.max(0, spec.medals - pendingMedalsForReq),
        medals_pending: pendingMedalsForReq,
        wheel_tickets_synced: nextWheelReconciledIds.has(req.id),
        createdAt: new Date().toISOString(),
      });
    }

    if (newlyReconciled.length === 0) {
      return local;
    }

    const nextTactical = local.tactical_picks_remaining + addTactical;
    const nextVip = local.vip_picks_remaining + addVip;
    const nextMedals = local.medals_picks_remaining + addMedals;

    const reconciled = normalizeVouchers(cleanId, {
      tactical_picks_remaining: nextTactical,
      vip_picks_remaining: nextVip,
      medals_picks_remaining: nextMedals,
      vouchers_redeemed: nextTactical === 0 && nextVip === 0 && nextMedals === 0,
      claimedLogIds: local.claimedLogIds,
      reconciledRequestIds: Array.from(
        new Set([...Array.from(grantedVoucherSet), ...newlyReconciled])
      ),
      reconciledWheelRequestIds: Array.from(nextWheelReconciledIds),
      updatedAt: new Date().toISOString(),
    });
    saveUserBundleVouchers(reconciled);

    // Persistir bandera idempotente vouchers_granted por request_id en Supabase
    markBundleGrantFlagsInSupabase(cleanId, newlyReconciled, {
      vouchersGranted: true,
    }).catch(() => {});

    // Intento no bloqueante de persistir los saldos pendientes en Supabase si el usuario tiene permisos
    syncVouchersDeltaToSupabase({
      userId: cleanId,
      tacticalDelta: addTactical,
      vipDelta: addVip,
      medalsDelta: addMedals,
      forceNotRedeemed: nextTactical > 0 || nextVip > 0 || nextMedals > 0,
    }).catch(() => {});

    return reconciled;
  })();

  inFlightReconciliations.set(cleanId, task);
  try {
    return await task;
  } finally {
    inFlightReconciliations.delete(cleanId);
  }
}

/**
 * Acredita únicamente paid_tickets / extra_tickets / extra_spins en wheel_user_spins
 * de forma incremental (current + ticketsToAdd), sin alterar free_used ni spin_date.
 * También actualiza el caché local del jugador para que no vuelva a 0 tras recargar.
 */
export async function creditWheelTicketsForUser(
  userId: string,
  ticketsToAdd: number
): Promise<{ ok: boolean; nextPaidTickets?: number; syncedRemote?: boolean }> {
  const safeAdd = Math.max(0, Math.floor(ticketsToAdd));
  if (safeAdd <= 0 || !userId) return { ok: false };

  const nowIso = new Date().toISOString();
  const todayKey = nowIso.slice(0, 10);

  if (isSupabaseUuid(userId)) {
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
        const detectedCol =
          'paid_tickets' in row
            ? 'paid_tickets'
            : 'extra_tickets' in row
            ? 'extra_tickets'
            : 'extra_spins' in row
            ? 'extra_spins'
            : 'tickets' in row
            ? 'tickets'
            : null;
        const orderedCols = Array.from(
          new Set<string>([
            ...(detectedCol ? [detectedCol] : []),
            'paid_tickets',
            'extra_tickets',
            'extra_spins',
            'tickets',
          ])
        );
        const hasUpdatedAt = 'updated_at' in row;
        const updates: Record<string, unknown>[] = [];
        for (const col of orderedCols) {
          if (hasUpdatedAt) updates.push({ [col]: nextPaid, updated_at: nowIso });
          updates.push({ [col]: nextPaid });
        }
        for (const payload of updates) {
          const upd = await supabase
            .from('wheel_user_spins')
            .update(payload)
            .eq('user_id', userId);
          if (!upd.error) {
            incrementLocalWheelTickets(userId, safeAdd, {
              exactTotalPaidTickets: nextPaid,
            });
            dispatchSafeEvent(WHEEL_TICKETS_UPDATED_EVENT, {
              userId,
              ticketsAdded: safeAdd,
              totalPaidTickets: nextPaid,
            });
            return { ok: true, nextPaidTickets: nextPaid, syncedRemote: true };
          }
          if (!isMissingSchemaOrTableError(upd.error)) break;
        }
      } else if (!existingRes.error && !existingRes.data) {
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
            incrementLocalWheelTickets(userId, safeAdd, {
              exactTotalPaidTickets: safeAdd,
            });
            dispatchSafeEvent(WHEEL_TICKETS_UPDATED_EVENT, {
              userId,
              ticketsAdded: safeAdd,
              totalPaidTickets: safeAdd,
            });
            return { ok: true, nextPaidTickets: safeAdd, syncedRemote: true };
          }
          if (!isMissingSchemaOrTableError(ins.error)) break;
        }
      }
    } catch {
      // Fallback local incremental pendiente de sincronización con la sesión propia del jugador
    }
  }

  // Persistir localmente como incremento pendiente para que nunca quede en 0 tras recargar
  const updatedLocal = incrementLocalWheelTickets(userId, safeAdd, {
    markPendingSync: true,
  });
  dispatchSafeEvent(WHEEL_TICKETS_UPDATED_EVENT, {
    userId,
    ticketsAdded: safeAdd,
    totalPaidTickets: updatedLocal.extraTickets,
  });
  return {
    ok: false,
    nextPaidTickets: updatedLocal.extraTickets,
    syncedRemote: false,
  };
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
  medalsDelta?: number;
  requestId?: string;
}): UserBundleVouchers {
  const current = getUserBundleVouchers(params.userId);
  const addTactical = Math.max(0, Math.floor(params.tacticalDelta));
  const addVip = Math.max(0, Math.floor(params.vipDelta));
  const addMedals = Math.max(0, Math.floor(params.medalsDelta ?? 0));
  const nextReconciled = params.requestId
    ? Array.from(new Set([...current.reconciledRequestIds, params.requestId]))
    : current.reconciledRequestIds;
  const next: UserBundleVouchers = {
    ...current,
    tactical_picks_remaining: Math.max(
      0,
      current.tactical_picks_remaining + addTactical
    ),
    vip_picks_remaining: Math.max(0, current.vip_picks_remaining + addVip),
    medals_picks_remaining: Math.max(
      0,
      current.medals_picks_remaining + addMedals
    ),
    // Al acreditar un lote siempre queda en false hasta que el usuario canjee realmente
    vouchers_redeemed: false,
    reconciledRequestIds: nextReconciled,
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
    const fulfillment = await applyBundleBreakdownShared({
      founderProfile,
      targetUserId: request.userId,
      targetGamerTag: request.gamerTag,
      spec,
      eventLabel: `${spec.label} · Compra aprobada`,
      breakdownKey: request.id,
    });

    markGrantedRequestId(request.id);
    await markBundleGrantFlagsInSupabase(request.userId, [request.id], {
      vouchersGranted: true,
      ticketsGranted: true,
    }).catch(() => {});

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
      wheelTicketsCredited: fulfillment.wheelTicketsCredited,
      medalsCredited: fulfillment.medalsGranted,
      tacticalPicksGranted: spec.tacticalPicks,
      vipPicksGranted: spec.vipPicks,
      actorId: founderProfile.id,
      actorTag: founderProfile.gamerTag,
      createdAt: nowIso,
      createdAtLabel: formatAuditDate(nowIso),
      requestId: request.id,
    });

    const summaryText = `+${spec.wheelTickets} tickets de ruleta${
      fulfillment.wheelTicketsSyncedRemote
        ? ' (acreditados en EXTRA)'
        : ' (sumados localmente y listos al sincronizar)'
    }${
      fulfillment.medalsGranted > 0
        ? `, ${fulfillment.medalsGranted} medallas`
        : fulfillment.pendingMedals > 0
        ? `, ${fulfillment.pendingMedals} medallas pendientes`
        : ''
    }, ${spec.tacticalPicks} vales tácticos y ${spec.vipPicks} vales VIP listos para canjear en Vitrina.`;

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
          fulfillment.medalsGranted > 0
            ? `\n• +${fulfillment.medalsGranted} medallas tácticas`
            : fulfillment.pendingMedals > 0
            ? `\n• +${fulfillment.pendingMedals} medallas pendientes`
            : ''
        }\n• ${spec.tacticalPicks} vales tácticos y ${spec.vipPicks} vales VIP listos para canjear.\n\nAbre tu Monedero o Vitrina y toca "Aprobado · Canjear" o "Elegir Tácticos / VIP" para reclamar tus regalos.`,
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
        fulfillment.wheelTicketsSyncedRemote
          ? ' ✅ acreditados en EXTRA'
          : ' ⏳ pendientes de sincronizar en la sesión del jugador'
      }${
        fulfillment.medalsGranted > 0
          ? `\n• +${fulfillment.medalsGranted} medallas`
          : fulfillment.pendingMedals > 0
          ? `\n• +${fulfillment.pendingMedals} medallas pendientes`
          : ''
      }`,
    }).catch(() => {});

    return {
      applied: true,
      bundle: spec,
      medalsGranted: fulfillment.medalsGranted,
      wheelTicketsCredited: fulfillment.wheelTicketsCredited,
      summaryText,
    };
  } finally {
    inFlightBundleApprovals.delete(request.id);
  }
}

/**
 * Función única compartida para TODAS las cuentas que guarda el desglose completo
 * del lote (lc, tactical_vouchers, vip_vouchers, medals, wheel_tickets) y acredita
 * incrementalmente los tickets de ruleta, medallas y vales pendientes sin duplicados.
 */
async function applyBundleBreakdownShared(params: {
  founderProfile: UserProfile;
  targetUserId: string;
  targetGamerTag: string;
  spec: BundleSpec;
  eventLabel: string;
  breakdownKey: string;
}): Promise<{
  medalsGranted: number;
  pendingMedals: number;
  wheelTicketsCredited: number;
  wheelTicketsSyncedRemote: boolean;
  breakdown: ApprovedBundleBreakdown;
}> {
  const { founderProfile, targetUserId, targetGamerTag, spec, eventLabel, breakdownKey } =
    params;

  const ticketRes = await creditWheelTicketsForUser(
    targetUserId,
    spec.wheelTickets
  );
  const wheelTicketsSyncedRemote = Boolean(ticketRes.syncedRemote);
  const wheelTicketsCredited =
    ticketRes.ok || typeof ticketRes.nextPaidTickets === 'number'
      ? spec.wheelTickets
      : 0;

  const medalsGranted =
    spec.medals > 0
      ? await grantBundleMedalsToUser({
          founderProfile,
          targetUserId,
          targetGamerTag,
          count: spec.medals,
          eventLabel,
        })
      : 0;

  const pendingMedals = Math.max(0, spec.medals - medalsGranted);

  const currentVouchers = getUserBundleVouchers(targetUserId);
  const nextWheelIds = Array.from(
    new Set([...currentVouchers.reconciledWheelRequestIds, breakdownKey])
  );

  const nextLocal = addVouchersLocally({
    userId: targetUserId,
    tacticalDelta: spec.tacticalPicks,
    vipDelta: spec.vipPicks,
    medalsDelta: pendingMedals,
    requestId: breakdownKey,
  });
  saveUserBundleVouchers({
    ...nextLocal,
    reconciledWheelRequestIds: nextWheelIds,
  });

  await syncVouchersDeltaToSupabase({
    userId: targetUserId,
    tacticalDelta: spec.tacticalPicks,
    vipDelta: spec.vipPicks,
    medalsDelta: pendingMedals,
    forceNotRedeemed: true,
  });

  const breakdown = saveApprovedBundleBreakdown({
    requestId: breakdownKey,
    userId: targetUserId,
    bundleId: spec.id,
    bundleLabel: spec.label,
    lc: spec.coins,
    tactical_vouchers: spec.tacticalPicks,
    vip_vouchers: spec.vipPicks,
    medals: spec.medals,
    wheel_tickets: spec.wheelTickets,
    medals_granted: medalsGranted,
    medals_pending: pendingMedals,
    wheel_tickets_synced: wheelTicketsSyncedRemote,
    createdAt: new Date().toISOString(),
  });

  return {
    medalsGranted,
    pendingMedals,
    wheelTicketsCredited,
    wheelTicketsSyncedRemote,
    breakdown,
  };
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

  // 2-4) Acreditar tickets de ruleta, medallas y vales usando la misma función compartida
  const giftKey = `gift-${recipient.id}-${spec.id}-${Date.now()}`;
  const fulfillment = await applyBundleBreakdownShared({
    founderProfile,
    targetUserId: recipient.id,
    targetGamerTag: recipient.gamerTag,
    spec,
    eventLabel: `${spec.label} · ${cleanReason}`,
    breakdownKey: giftKey,
  });
  const medalsGranted = fulfillment.medalsGranted;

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

    const nextTactical =
      kind === 'tactical'
        ? Math.max(0, current.tactical_picks_remaining - 1)
        : current.tactical_picks_remaining;
    const nextVip =
      kind === 'vip'
        ? Math.max(0, current.vip_picks_remaining - 1)
        : current.vip_picks_remaining;
    const nextMedals = current.medals_picks_remaining;
    const allRedeemed = nextTactical === 0 && nextVip === 0 && nextMedals === 0;

    const nextVouchers: UserBundleVouchers = {
      ...current,
      tactical_picks_remaining: nextTactical,
      vip_picks_remaining: nextVip,
      medals_picks_remaining: nextMedals,
      vouchers_redeemed: allRedeemed,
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
      medalsDelta: 0,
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

/**
 * Canjea 1 vale de medalla de lote (0 LC) para la propia cuenta:
 * - Descuenta 1 de medals_picks_remaining y del request_id correspondiente en el ledger local.
 * - Registra la medalla en user_medals + caché local con coins_paid = 0 (sin tocar link_coins).
 * - Actualiza el badge del Monedero inmediatamente vía BUNDLE_VOUCHERS_UPDATED_EVENT y sincroniza con Supabase.
 */
export async function redeemBundleMedalVoucher(params: {
  profile: UserProfile;
  medal: TacticalMedal;
}): Promise<{
  ok: boolean;
  message: string;
  vouchers: UserBundleVouchers;
  record?: UserMedalRecord;
  redeemedRequestId?: string;
}> {
  const { profile, medal } = params;
  const userId = String(profile?.id ?? '').trim();
  const current = getUserBundleVouchers(userId);
  const lockKey = `${userId}:medal`;

  if (!userId) {
    return {
      ok: false,
      message: 'Inicia sesión para canjear tus medallas de lote.',
      vouchers: current,
    };
  }

  if (inFlightMedalRedemptions.has(lockKey)) {
    return {
      ok: false,
      message: 'Ya hay un canje de medalla en proceso. Espera un momento.',
      vouchers: current,
    };
  }

  if (current.medals_picks_remaining <= 0) {
    return {
      ok: false,
      message: 'No tienes medallas de lote pendientes por canjear.',
      vouchers: current,
    };
  }

  inFlightMedalRedemptions.add(lockKey);
  try {
    // Localizar el request_id más antiguo con medallas pendientes para este usuario
    const ledger = getApprovedBundleBreakdownMap();
    const matchingBreakdowns = Object.values(ledger)
      .filter(
        (entry) =>
          entry &&
          entry.userId === userId &&
          Math.max(0, Math.floor(Number(entry.medals_pending) || 0)) > 0
      )
      .sort((a, b) => Date.parse(a.createdAt || '') - Date.parse(b.createdAt || ''));

    const matchedBreakdown = matchingBreakdowns[0];
    const eventLabel = matchedBreakdown
      ? `${matchedBreakdown.bundleLabel} · Canje de lote (0 LC)`
      : 'Canje de lote (0 LC)';

    const grantRes = await redeemBundleMedalForSelf({
      userId,
      medal,
      eventLabel,
      grantedByName: 'Canje de lote',
    });

    if (!grantRes.ok || !grantRes.record) {
      return {
        ok: false,
        message: grantRes.message || 'No se pudo registrar la medalla.',
        vouchers: current,
      };
    }

    // Descontar 1 del saldo de medallas pendientes (re-leyendo el estado más reciente)
    const latest = getUserBundleVouchers(userId);
    const nextMedals = Math.max(0, latest.medals_picks_remaining - 1);
    const nextTactical = latest.tactical_picks_remaining;
    const nextVip = latest.vip_picks_remaining;
    const allRedeemed = nextTactical === 0 && nextVip === 0 && nextMedals === 0;
    const claimId = `voucher-medal-${userId}-${medal.slug}-${Date.now()}`;

    const nextVouchers: UserBundleVouchers = {
      ...latest,
      medals_picks_remaining: nextMedals,
      vouchers_redeemed: allRedeemed,
      claimedLogIds: [...latest.claimedLogIds, claimId].slice(-200),
      updatedAt: new Date().toISOString(),
    };

    // Actualizar el ledger por request_id para mantener trazabilidad exacta
    if (matchedBreakdown) {
      saveApprovedBundleBreakdown({
        ...matchedBreakdown,
        medals_pending: Math.max(0, matchedBreakdown.medals_pending - 1),
        medals_granted: Math.max(0, matchedBreakdown.medals_granted + 1),
      });
    }

    // Guardar y notificar al Monedero (punto rojo + banner dorado) en tiempo real
    saveUserBundleVouchers(nextVouchers);

    // Sincronización no bloqueante con Supabase
    syncVouchersDeltaToSupabase({
      userId,
      tacticalDelta: 0,
      vipDelta: 0,
      medalsDelta: -1,
    }).catch(() => {});

    return {
      ok: true,
      message:
        nextMedals > 0
          ? `¡Canjeaste "${medal.name}" gratis (0 LC)! Te ${
              nextMedals === 1 ? 'queda 1 medalla' : `quedan ${nextMedals} medallas`
            } por elegir.`
          : `¡Canjeaste "${medal.name}" gratis (0 LC)! Ya completaste tus medallas de lote.`,
      vouchers: nextVouchers,
      record: grantRes.record,
      redeemedRequestId: matchedBreakdown?.requestId,
    };
  } finally {
    inFlightMedalRedemptions.delete(lockKey);
  }
}
