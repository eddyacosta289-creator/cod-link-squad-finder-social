import { ALL_GIFTS_CATALOG } from '../data/gifts';
import { supabase } from '../lib/supabase';
import { GiftItem } from '../types/codlink';
import { getCompleteStorageGiftsCatalog } from './giftStorageService';
import { formatGiftDateTimeLabel, isSupabaseUuid } from './progressionService';

export const FREE_DAILY_WHEEL_SPINS = 3;
export const WHEEL_RESET_HOUR_LOCAL = 19; // 7:00 PM
export const WHEEL_TICKETS_UPDATED_EVENT = 'codlink:wheel-tickets-updated';

export type WheelPrizeType = 'lc' | 'xp' | 'vip_gift' | 'tactical_gift';
export type WheelSpinSource = 'free' | 'ticket' | 'founder_test';

export interface WheelPrize {
  id: string;
  label: string;
  shortLabel: string;
  type: WheelPrizeType;
  value: number;
  weight: number;
  color: string;
  accentColor: string;
  giftId?: string;
  gift?: GiftItem;
  isRandomGiftPool?: boolean;
}

export interface WheelHistoryItem {
  id: string;
  prizeId: string;
  prizeLabel: string;
  prizeType: WheelPrizeType;
  prizeValue: number;
  giftId?: string;
  source: WheelSpinSource;
  createdAtIso: string;
  createdAtLabel: string;
}

export interface WheelState {
  spinDate: string;
  /** Tiros gratis consumidos hoy (free_used: 0..3) */
  freeSpinsUsed: number;
  /** Tickets comprados con LC (paid_tickets: >= 0) — estrictamente separado de free_used */
  extraTickets: number;
  history: WheelHistoryItem[];
  source: 'supabase' | 'local';
}

export interface WheelTicketPack {
  id: string;
  tickets: number;
  lcCost: number;
  label: string;
  badge?: string;
}

export const WHEEL_TICKET_PACKS: WheelTicketPack[] = [
  {
    id: 'wheel-pack-1',
    tickets: 1,
    lcCost: 100,
    label: '1 ticket extra',
  },
  {
    id: 'wheel-pack-3',
    tickets: 3,
    lcCost: 250,
    label: '3 tickets extra',
    badge: '-17%',
  },
];

const LOCAL_STORAGE_PREFIX = 'codlink_wheel_state_v1_';

function getCompleteGiftCatalog(): GiftItem[] {
  return getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG);
}

export function getAllVipGiftsPool(): GiftItem[] {
  return getCompleteGiftCatalog().filter(
    (g) => g.tier === 'vip' || Boolean(g.isVipExclusive)
  );
}

export function getAllTacticalGiftsPool(): GiftItem[] {
  return getCompleteGiftCatalog().filter(
    (g) => g.tier !== 'vip' && !g.isVipExclusive
  );
}

function resolveGiftById(giftId?: string | null): GiftItem | undefined {
  if (!giftId) return undefined;
  const clean = giftId.trim().toLowerCase();
  return getCompleteGiftCatalog().find(
    (g) => g.id.toLowerCase() === clean || g.name.toLowerCase() === clean
  );
}

function pickRandomItem<T>(items: T[]): T | undefined {
  if (!items.length) return undefined;
  const idx = Math.floor(Math.random() * items.length);
  return items[idx];
}

/**
 * Estructura exacta de los 8 segmentos de la Ruleta Táctica (constante compartida):
 * - 2 segmentos: Link Coins altos (200 LC y 300 LC · épicos/baja probabilidad)
 * - 2 segmentos: "Regalo Táctico al azar" (39 Regalos Tácticos reales)
 * - 2 segmentos: Link Coins (40 LC y 120 LC)
 * - 2 segmentos: XP Táctico (50 XP y 150 XP)
 * Los Regalos VIP son EXCLUSIVOS de la tienda/catálogo (nunca en la ruleta).
 * Todos los pesos/probabilidades permanecen sin cambios.
 */
export const DEFAULT_WHEEL_PRIZES: WheelPrize[] = [
  {
    id: 'wp-lc-40',
    label: '40 Link Coins',
    shortLabel: '40 LC',
    type: 'lc',
    value: 40,
    weight: 24,
    color: '#13241D',
    accentColor: '#34D399',
  },
  {
    id: 'wp-tactical-1',
    label: 'Regalo Táctico al azar',
    shortLabel: 'Táctico',
    type: 'tactical_gift',
    value: 1,
    weight: 11,
    color: '#181E2B',
    accentColor: '#38BDF8',
    isRandomGiftPool: true,
  },
  {
    id: 'wp-xp-50',
    label: '50 XP Táctico',
    shortLabel: '50 XP',
    type: 'xp',
    value: 50,
    weight: 24,
    color: '#141B30',
    accentColor: '#818CF8',
  },
  {
    id: 'wp-lc-200',
    label: '200 Link Coins',
    shortLabel: '200 LC',
    type: 'lc',
    value: 200,
    weight: 3,
    color: '#2E1F0C',
    accentColor: '#FBBF24',
  },
  {
    id: 'wp-lc-120',
    label: '120 Link Coins',
    shortLabel: '120 LC',
    type: 'lc',
    value: 120,
    weight: 13,
    color: '#261E0D',
    accentColor: '#FACC15',
  },
  {
    id: 'wp-tactical-2',
    label: 'Regalo Táctico al azar',
    shortLabel: 'Táctico',
    type: 'tactical_gift',
    value: 1,
    weight: 11,
    color: '#11242B',
    accentColor: '#22D3EE',
    isRandomGiftPool: true,
  },
  {
    id: 'wp-xp-150',
    label: '150 XP Táctico',
    shortLabel: '150 XP',
    type: 'xp',
    value: 150,
    weight: 13,
    color: '#1C1630',
    accentColor: '#A78BFA',
  },
  {
    id: 'wp-lc-300',
    label: '300 Link Coins',
    shortLabel: '300 LC',
    type: 'lc',
    value: 300,
    weight: 1,
    color: '#301A12',
    accentColor: '#F59E0B',
  },
];

function toDateKeyLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Inicio del ciclo diario vigente (reinicio diario a las 19:00 / 7:00 PM hora local).
 */
export function getCurrentWheelCycleStart(now: Date = new Date()): Date {
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    WHEEL_RESET_HOUR_LOCAL,
    0,
    0,
    0
  );
  if (now.getTime() < start.getTime()) {
    start.setDate(start.getDate() - 1);
  }
  return start;
}

/**
 * Próxima fecha/hora exacta de reinicio (19:00 / 7:00 PM).
 */
export function getNextWheelResetDate(now: Date = new Date()): Date {
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    WHEEL_RESET_HOUR_LOCAL,
    0,
    0,
    0
  );
  if (now.getTime() >= next.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  return next;
}

export function formatWheelResetCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Clave del ciclo diario vigente (reinicia todos los días a las 19:00 / 7:00 PM).
 */
export function getTodayWheelDateKey(now: Date = new Date()): string {
  return toDateKeyLocal(getCurrentWheelCycleStart(now));
}

export function createEmptyWheelState(): WheelState {
  return {
    spinDate: getTodayWheelDateKey(),
    freeSpinsUsed: 0,
    extraTickets: 0,
    history: [],
    source: 'local',
  };
}

function getLocalStorageKey(userId: string): string {
  return `${LOCAL_STORAGE_PREFIX}${userId || 'guest'}`;
}

function clampFreeUsed(val: unknown): number {
  const n = Math.floor(Number(val) || 0);
  return Math.max(0, Math.min(FREE_DAILY_WHEEL_SPINS, n));
}

function clampPaidTickets(val: unknown): number {
  const n = Math.floor(Number(val) || 0);
  return Math.max(0, n);
}

interface LocalWheelSnapshot extends WheelState {
  pendingBundleTickets: number;
}

function readLocalWheelSnapshot(userId: string): LocalWheelSnapshot {
  const now = new Date();
  const cycleKey = getTodayWheelDateKey(now);
  const cycleStartMs = getCurrentWheelCycleStart(now).getTime();
  if (typeof window === 'undefined') {
    return { ...createEmptyWheelState(), pendingBundleTickets: 0 };
  }
  try {
    const raw = window.localStorage.getItem(getLocalStorageKey(userId));
    if (!raw) return { ...createEmptyWheelState(), pendingBundleTickets: 0 };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const savedDate = String(parsed.spinDate || '');
    const savedUpdatedAt = parsed.updatedAt ? Date.parse(String(parsed.updatedAt)) : NaN;
    const rawFree = parsed.freeUsed ?? parsed.freeSpinsUsed ?? 0;
    const rawPaid = parsed.paidTickets ?? parsed.extraTickets ?? 0;
    const rawPending = parsed.pendingBundleTickets ?? 0;
    const isSameCycle =
      Number.isFinite(savedUpdatedAt)
        ? savedUpdatedAt >= cycleStartMs
        : savedDate === cycleKey;
    const freeSpinsUsed = isSameCycle ? clampFreeUsed(rawFree) : 0;
    const extraTickets = clampPaidTickets(rawPaid);
    const pendingBundleTickets = clampPaidTickets(rawPending);
    const history = Array.isArray(parsed.history)
      ? (parsed.history as WheelHistoryItem[]).slice(0, 20)
      : [];
    return {
      spinDate: cycleKey,
      freeSpinsUsed,
      extraTickets,
      history,
      source: 'local',
      pendingBundleTickets,
    };
  } catch {
    return { ...createEmptyWheelState(), pendingBundleTickets: 0 };
  }
}

function readLocalWheelState(userId: string): WheelState {
  const snap = readLocalWheelSnapshot(userId);
  return {
    spinDate: snap.spinDate,
    freeSpinsUsed: snap.freeSpinsUsed,
    extraTickets: snap.extraTickets,
    history: snap.history,
    source: snap.source,
  };
}

function writeLocalWheelState(
  userId: string,
  state: WheelState,
  pendingBundleTickets?: number
): void {
  if (typeof window === 'undefined') return;
  try {
    const existingPending =
      typeof pendingBundleTickets === 'number'
        ? clampPaidTickets(pendingBundleTickets)
        : readLocalWheelSnapshot(userId).pendingBundleTickets;
    window.localStorage.setItem(
      getLocalStorageKey(userId),
      JSON.stringify({
        spinDate: state.spinDate,
        freeUsed: state.freeSpinsUsed,
        freeSpinsUsed: state.freeSpinsUsed,
        paidTickets: state.extraTickets,
        extraTickets: state.extraTickets,
        pendingBundleTickets: existingPending,
        updatedAt: new Date().toISOString(),
        history: state.history.slice(0, 25),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Suma incrementalmente tickets de ruleta en caché local (current + ticketsToAdd)
 * sin sobrescribir tiros gratis ni historial.
 */
export function incrementLocalWheelTickets(
  userId: string,
  ticketsToAdd: number,
  options?: { markPendingSync?: boolean; exactTotalPaidTickets?: number }
): WheelState {
  const safeAdd = Math.max(0, Math.floor(ticketsToAdd));
  const snap = readLocalWheelSnapshot(userId);
  const nextExtra =
    typeof options?.exactTotalPaidTickets === 'number'
      ? Math.max(0, Math.floor(options.exactTotalPaidTickets))
      : snap.extraTickets + safeAdd;
  const nextPending = options?.markPendingSync
    ? snap.pendingBundleTickets + safeAdd
    : typeof options?.exactTotalPaidTickets === 'number'
    ? 0
    : snap.pendingBundleTickets;
  const nextState: WheelState = {
    spinDate: snap.spinDate,
    freeSpinsUsed: snap.freeSpinsUsed,
    extraTickets: nextExtra,
    history: snap.history,
    source: snap.source,
  };
  writeLocalWheelState(userId, nextState, nextPending);
  return nextState;
}

function isMissingTableOrRpcError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    err.code === 'PGRST202' ||
    err.code === '42883' ||
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    /does not exist|could not find|schema cache|column .* does not exist/i.test(
      err.message ?? ''
    )
  );
}

function normalizePrizeType(raw: unknown): WheelPrizeType {
  const tok = String(raw || '').trim().toLowerCase();
  if (tok === 'vip_gift' || tok === 'vip' || tok === 'vip_random') {
    return 'vip_gift';
  }
  if (
    tok === 'tactical_gift' ||
    tok === 'tactical' ||
    tok === 'normal_gift' ||
    tok === 'gift'
  ) {
    return 'tactical_gift';
  }
  if (tok === 'xp') return 'xp';
  return 'lc';
}

function normalizeSpinSource(raw: unknown): WheelSpinSource {
  const tok = String(raw || '').trim().toLowerCase();
  if (tok === 'ticket' || tok === 'paid') return 'ticket';
  if (tok === 'founder_test' || tok === 'founder') return 'founder_test';
  return 'free';
}

function mapHistoryRow(row: Record<string, unknown>): WheelHistoryItem {
  const createdAtIso = String(row.created_at ?? new Date().toISOString());
  const prizeType = normalizePrizeType(row.prize_type ?? row.type);
  const giftId = String(row.gift_id ?? '').trim() || undefined;
  return {
    id: String(row.id ?? `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    prizeId: String(row.prize_id ?? ''),
    prizeLabel: String(row.prize_label ?? row.label ?? 'Premio táctico'),
    prizeType,
    prizeValue: Math.max(1, Number(row.prize_value ?? row.value ?? 1) || 1),
    giftId,
    source: normalizeSpinSource(row.source ?? row.spin_source),
    createdAtIso,
    createdAtLabel: formatGiftDateTimeLabel(createdAtIso),
  };
}

type WheelPaidColumn = 'paid_tickets' | 'extra_tickets' | 'extra_spins' | 'tickets';
type WheelFreeColumn = 'free_used' | 'free_spins_used';

function detectPaidTicketColumn(
  row?: Record<string, unknown> | null
): WheelPaidColumn | null {
  if (!row) return null;
  if ('paid_tickets' in row) return 'paid_tickets';
  if ('extra_tickets' in row) return 'extra_tickets';
  if ('extra_spins' in row) return 'extra_spins';
  if ('tickets' in row) return 'tickets';
  return null;
}

function detectFreeUsedColumn(
  row?: Record<string, unknown> | null
): WheelFreeColumn | null {
  if (!row) return null;
  if ('free_used' in row) return 'free_used';
  if ('free_spins_used' in row) return 'free_spins_used';
  return null;
}

function buildWheelTicketUpdateCandidates(
  existingRow: Record<string, unknown> | null,
  nextPaid: number,
  nowIso: string
): Record<string, unknown>[] {
  const detected = detectPaidTicketColumn(existingRow);
  const orderedCols: WheelPaidColumn[] = Array.from(
    new Set<WheelPaidColumn>([
      ...(detected ? [detected] : []),
      'paid_tickets',
      'extra_tickets',
      'extra_spins',
      'tickets',
    ])
  );
  const hasUpdatedAt = existingRow ? 'updated_at' in existingRow : true;
  const candidates: Record<string, unknown>[] = [];
  for (const col of orderedCols) {
    if (hasUpdatedAt) {
      candidates.push({ [col]: nextPaid, updated_at: nowIso });
    }
    candidates.push({ [col]: nextPaid });
  }
  return candidates;
}

function readCountersFromRow(
  row: Record<string, unknown>,
  cycleKey: string,
  cycleStartMs: number = getCurrentWheelCycleStart().getTime()
): { freeUsed: number; paidTickets: number; dbDate: string } {
  const dbDate = String(row.spin_date ?? row.last_spin_date ?? cycleKey);
  const rawFree = row.free_used ?? row.free_spins_used ?? 0;
  const rawPaid =
    row.paid_tickets ?? row.extra_tickets ?? row.extra_spins ?? row.tickets ?? 0;
  const updatedAtRaw = row.updated_at ? String(row.updated_at) : '';
  const updatedAtMs = updatedAtRaw ? Date.parse(updatedAtRaw) : NaN;

  // Comparación segura en UTC (epoch ms) contra el último corte de las 19:00 (7:00 PM)
  const isSameCycle = Number.isFinite(updatedAtMs)
    ? updatedAtMs >= cycleStartMs
    : dbDate === cycleKey;

  return {
    dbDate,
    freeUsed: isSameCycle ? clampFreeUsed(rawFree) : 0,
    paidTickets: clampPaidTickets(rawPaid),
  };
}

function pickWeightedPrizeIndex(prizes: WheelPrize[]): number {
  const totalWeight = prizes.reduce((sum, p) => sum + Math.max(0, p.weight), 0);
  if (totalWeight <= 0) return 0;
  let roll = Math.random() * totalWeight;
  for (let i = 0; i < prizes.length; i++) {
    roll -= Math.max(0, prizes[i].weight);
    if (roll <= 0) return i;
  }
  return prizes.length - 1;
}

function resolveSegmentPrize(
  segment: WheelPrize,
  forcedGiftId?: string | null
): WheelPrize {
  if (segment.type === 'tactical_gift') {
    const forced = resolveGiftById(forcedGiftId);
    const chosen =
      forced && forced.tier !== 'vip' && !forced.isVipExclusive
        ? forced
        : pickRandomItem(getAllTacticalGiftsPool());
    if (chosen) {
      return {
        ...segment,
        label: chosen.name,
        giftId: chosen.id,
        gift: chosen,
      };
    }
  }
  return segment;
}

export async function fetchWheelStateAndPrizes(userId: string): Promise<{
  prizes: WheelPrize[];
  state: WheelState;
}> {
  const today = getTodayWheelDateKey();
  const localSnap = readLocalWheelSnapshot(userId);
  const localState: WheelState = {
    spinDate: localSnap.spinDate,
    freeSpinsUsed: localSnap.freeSpinsUsed,
    extraTickets: localSnap.extraTickets,
    history: localSnap.history,
    source: localSnap.source,
  };
  // Siempre garantiza la estructura exacta de 8 segmentos:
  // 2 premios mayores LC (200 LC y 300 LC), 2 Táctico al azar, 2 LC base (40 y 120), 2 XP.
  const prizes = DEFAULT_WHEEL_PRIZES;

  if (!isSupabaseUuid(userId)) {
    return { prizes, state: localState };
  }

  let dbConnected = false;
  let freeSpinsUsed = localState.freeSpinsUsed;
  let extraTickets = localState.extraTickets;
  let pendingBundleTickets = localSnap.pendingBundleTickets;
  let history = localState.history;
  const nowIso = new Date().toISOString();

  try {
    const spinsRes = await supabase
      .from('wheel_user_spins')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!spinsRes.error) {
      dbConnected = true;
      if (spinsRes.data) {
        const rawRow = spinsRes.data as Record<string, unknown>;
        const parsed = readCountersFromRow(rawRow, today);
        freeSpinsUsed = parsed.freeUsed;
        extraTickets = parsed.paidTickets;

        // Si había tickets pendientes acreditados de un lote aún sin subir a wheel_user_spins,
        // los sumamos incrementalmente una sola vez detectando la columna real (incluyendo extra_spins).
        if (pendingBundleTickets > 0) {
          const targetPaid = parsed.paidTickets + pendingBundleTickets;
          const updates = buildWheelTicketUpdateCandidates(
            rawRow,
            targetPaid,
            nowIso
          );
          let flushed = false;
          for (const payload of updates) {
            const upd = await supabase
              .from('wheel_user_spins')
              .update(payload)
              .eq('user_id', userId);
            if (!upd.error) {
              flushed = true;
              break;
            }
            if (!isMissingTableOrRpcError(upd.error)) break;
          }
          if (flushed) {
            extraTickets = targetPaid;
            pendingBundleTickets = 0;
          }
        }
      } else if (pendingBundleTickets > 0) {
        // Solo crear fila nueva desde tickets de lote explícitamente pendientes (no desde caché viejo)
        const seedPaid = pendingBundleTickets;
        const inserts: Record<string, unknown>[] = [
          {
            user_id: userId,
            spin_date: today,
            free_used: freeSpinsUsed,
            paid_tickets: seedPaid,
            updated_at: nowIso,
          },
          {
            user_id: userId,
            spin_date: today,
            free_spins_used: freeSpinsUsed,
            extra_tickets: seedPaid,
            updated_at: nowIso,
          },
          {
            user_id: userId,
            spin_date: today,
            free_used: freeSpinsUsed,
            extra_spins: seedPaid,
            updated_at: nowIso,
          },
        ];
        let created = false;
        for (const payload of inserts) {
          const ins = await supabase.from('wheel_user_spins').insert(payload);
          if (!ins.error) {
            created = true;
            break;
          }
          if (!isMissingTableOrRpcError(ins.error)) break;
        }
        extraTickets = seedPaid;
        if (created) pendingBundleTickets = 0;
      } else {
        // No hay fila en Supabase ni tickets pendientes: confiar en 0 sin revivir valores antiguos locales
        extraTickets = 0;
      }
    }
  } catch {
    // fallback to localState
  }

  try {
    const histRes = await supabase
      .from('wheel_history')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);
    if (!histRes.error && Array.isArray(histRes.data)) {
      dbConnected = true;
      history = (histRes.data as Record<string, unknown>[]).map(mapHistoryRow);
    }
  } catch {
    // fallback to localState history
  }

  const nextState: WheelState = {
    spinDate: today,
    freeSpinsUsed,
    extraTickets,
    history,
    source: dbConnected ? 'supabase' : 'local',
  };

  writeLocalWheelState(userId, nextState, pendingBundleTickets);
  return { prizes, state: nextState };
}

/**
 * Compra de tickets extra con LC:
 * Incrementa ÚNICAMENTE paid_tickets (extraTickets) y NUNCA reinicia ni altera free_used.
 */
export async function buyWheelTickets(input: {
  userId: string;
  isFounder: boolean;
  pack: WheelTicketPack;
  currentLinkCoins: number;
  currentState: WheelState;
}): Promise<{
  ok: boolean;
  message: string;
  nextState: WheelState;
  lcSpent: number;
  newLinkCoins?: number;
  handledByRpc: boolean;
}> {
  const { userId, isFounder, pack, currentLinkCoins, currentState } = input;
  const effectiveCost = isFounder ? 0 : pack.lcCost;

  if (!isFounder && currentLinkCoins < effectiveCost) {
    return {
      ok: false,
      message: `Necesitas ${effectiveCost.toLocaleString('es-ES')} LC para comprar ${pack.label}.`,
      nextState: currentState,
      lcSpent: 0,
      handledByRpc: false,
    };
  }

  // Preserva estrictamente free_used actual (no lo reinicia ni lo recarga)
  const preservedFreeUsed = clampFreeUsed(currentState.freeSpinsUsed);
  const preservedSpinDate = currentState.spinDate || getTodayWheelDateKey();

  // 1) Intenta RPC autoritativo en Supabase si existe
  if (isSupabaseUuid(userId)) {
    try {
      const rpcRes = await supabase.rpc('buy_wheel_tickets', {
        p_tickets: pack.tickets,
        p_cost_lc: effectiveCost,
        p_is_founder: isFounder,
      });
      if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === 'object') {
        const data = rpcRes.data as Record<string, unknown>;
        if (data.ok === false) {
          return {
            ok: false,
            message: String(data.message || 'No se pudieron comprar los tickets.'),
            nextState: currentState,
            lcSpent: 0,
            handledByRpc: true,
          };
        }
        const nextPaidTickets =
          typeof data.paid_tickets === 'number'
            ? clampPaidTickets(data.paid_tickets)
            : typeof data.extra_tickets === 'number'
            ? clampPaidTickets(data.extra_tickets)
            : typeof data.extra_spins === 'number'
            ? clampPaidTickets(data.extra_spins)
            : currentState.extraTickets + pack.tickets;

        // Nunca baja ni reinicia free_used al comprar tickets
        const rpcFree =
          typeof data.free_used === 'number'
            ? Math.max(preservedFreeUsed, clampFreeUsed(data.free_used))
            : typeof data.free_spins_used === 'number'
            ? Math.max(preservedFreeUsed, clampFreeUsed(data.free_spins_used))
            : preservedFreeUsed;

        const nextState: WheelState = {
          ...currentState,
          spinDate: preservedSpinDate,
          freeSpinsUsed: rpcFree,
          extraTickets: nextPaidTickets,
          source: 'supabase',
        };
        writeLocalWheelState(userId, nextState, 0);
        return {
          ok: true,
          message: isFounder
            ? `+${pack.tickets} ticket${pack.tickets > 1 ? 's' : ''} de prueba (0 LC · Fundador).`
            : `Compraste ${pack.label} por ${effectiveCost.toLocaleString('es-ES')} LC.`,
          nextState,
          lcSpent: effectiveCost,
          newLinkCoins:
            typeof data.link_coins === 'number' ? data.link_coins : undefined,
          handledByRpc: true,
        };
      }
    } catch {
      // fallback below
    }
  }

  // 2) Persistencia estricta en wheel_user_spins: SOLO incrementa paid_tickets sin tocar free_used
  let nextFreeUsed = preservedFreeUsed;
  let nextPaidTickets = currentState.extraTickets + pack.tickets;
  let usedDb = false;
  const nowIso = new Date().toISOString();
  const today = getTodayWheelDateKey();

  if (isSupabaseUuid(userId)) {
    try {
      const existingRes = await supabase
        .from('wheel_user_spins')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (!existingRes.error && existingRes.data) {
        const rawRow = existingRes.data as Record<string, unknown>;
        const existingRow = readCountersFromRow(rawRow, today);
        // Preservar siempre el free_used real registrado en servidor
        nextFreeUsed = Math.max(preservedFreeUsed, existingRow.freeUsed);
        nextPaidTickets = existingRow.paidTickets + pack.tickets;

        // Solo actualiza la columna real (paid_tickets / extra_tickets / extra_spins / tickets)
        const updateCandidates = buildWheelTicketUpdateCandidates(
          rawRow,
          nextPaidTickets,
          nowIso
        );
        for (const payload of updateCandidates) {
          const upd = await supabase
            .from('wheel_user_spins')
            .update(payload)
            .eq('user_id', userId);
          if (!upd.error) {
            usedDb = true;
            break;
          }
          if (!isMissingTableOrRpcError(upd.error)) break;
        }
      } else if (!existingRes.error && !existingRes.data) {
        const insertCandidates: Record<string, unknown>[] = [
          {
            user_id: userId,
            spin_date: preservedSpinDate,
            free_used: nextFreeUsed,
            paid_tickets: nextPaidTickets,
            updated_at: nowIso,
          },
          {
            user_id: userId,
            spin_date: preservedSpinDate,
            free_spins_used: nextFreeUsed,
            extra_tickets: nextPaidTickets,
            updated_at: nowIso,
          },
          {
            user_id: userId,
            spin_date: preservedSpinDate,
            free_used: nextFreeUsed,
            extra_spins: nextPaidTickets,
            updated_at: nowIso,
          },
        ];
        for (const payload of insertCandidates) {
          const ins = await supabase.from('wheel_user_spins').insert(payload);
          if (!ins.error) {
            usedDb = true;
            break;
          }
          if (!isMissingTableOrRpcError(ins.error)) break;
        }
      }
    } catch {
      // fallback local
    }
  }

  const nextState: WheelState = {
    ...currentState,
    spinDate: preservedSpinDate,
    freeSpinsUsed: nextFreeUsed,
    extraTickets: nextPaidTickets,
    source: usedDb ? 'supabase' : currentState.source,
  };
  writeLocalWheelState(userId, nextState, usedDb ? 0 : undefined);

  return {
    ok: true,
    message: isFounder
      ? `+${pack.tickets} ticket${pack.tickets > 1 ? 's' : ''} de prueba (0 LC · Fundador).`
      : `Compraste ${pack.label} por ${effectiveCost.toLocaleString('es-ES')} LC.`,
    nextState,
    lcSpent: effectiveCost,
    newLinkCoins: isFounder
      ? currentLinkCoins
      : Math.max(0, currentLinkCoins - effectiveCost),
    handledByRpc: false,
  };
}

/**
 * Giro de la Ruleta Táctica:
 * - Consume primero los tiros gratis diarios mientras free_used < 3.
 * - Solo cuando estén en 0/3 gratis, consume paid_tickets (extraTickets).
 * - Los premios de LC incluyen 40 LC, 120 LC, 200 LC y 300 LC (épicos).
 * - Los segmentos "Regalo Táctico al azar" eligen entre los 39 Tácticos reales.
 * - Los Regalos VIP son EXCLUSIVOS de la tienda/catálogo (nunca entregados por la ruleta).
 */
export async function spinTacticalWheel(input: {
  userId: string;
  isFounder: boolean;
  prizes: WheelPrize[];
  currentState: WheelState;
}): Promise<{
  ok: boolean;
  message: string;
  winningPrize?: WheelPrize;
  winningIndex: number;
  spinSource: WheelSpinSource;
  nextState: WheelState;
  historyEntry?: WheelHistoryItem;
  handledByRpc: boolean;
  newLinkCoins?: number;
}> {
  const { userId, isFounder, prizes, currentState } = input;
  const activePrizes =
    prizes.length === 8 && prizes.every((p) => p.type !== 'vip_gift')
      ? prizes
      : DEFAULT_WHEEL_PRIZES;
  const today = getTodayWheelDateKey();

  const freeUsed =
    currentState.spinDate === today ? clampFreeUsed(currentState.freeSpinsUsed) : 0;
  const paidTickets = clampPaidTickets(currentState.extraTickets);
  const freeRemaining = Math.max(0, FREE_DAILY_WHEEL_SPINS - freeUsed);
  const hasFree = freeRemaining > 0;
  const hasTicket = paidTickets > 0;

  if (!hasFree && !hasTicket && !isFounder) {
    return {
      ok: false,
      message:
        'Agotaste tus 3 tiros gratis de hoy. Compra un ticket con LC para seguir girando.',
      winningIndex: 0,
      spinSource: 'free',
      nextState: {
        ...currentState,
        spinDate: today,
        freeSpinsUsed: freeUsed,
        extraTickets: paidTickets,
      },
      handledByRpc: false,
    };
  }

  // 1) Intenta RPC server-side autoritativo si existe
  if (isSupabaseUuid(userId)) {
    try {
      const rpcRes = await supabase.rpc('spin_tactical_wheel', {
        p_is_founder: isFounder,
      });
      if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === 'object') {
        const data = rpcRes.data as Record<string, unknown>;
        if (data.ok === false) {
          return {
            ok: false,
            message: String(data.message || 'No se pudo realizar el giro.'),
            winningIndex: 0,
            spinSource: 'free',
            nextState: currentState,
            handledByRpc: true,
          };
        }

        const rawPrizeId = String(data.prize_id ?? '');
        const prizeId =
          rawPrizeId === 'wp-lc-500'
            ? 'wp-lc-200'
            : rawPrizeId === 'wp-lc-1000'
            ? 'wp-lc-300'
            : rawPrizeId;
        const rpcType = data.prize_type ? normalizePrizeType(data.prize_type) : undefined;
        const rpcWasLegacyVip =
          rpcType === 'vip_gift' || prizeId.startsWith('wp-vip');
        let winningIndex = rpcWasLegacyVip
          ? -1
          : activePrizes.findIndex((p) => p.id === prizeId);
        if (winningIndex < 0 && !rpcWasLegacyVip && rpcType) {
          winningIndex = activePrizes.findIndex((p) => p.type === rpcType);
        }
        let remapped = false;
        if (winningIndex < 0) {
          winningIndex = pickWeightedPrizeIndex(activePrizes);
          remapped = true;
        }

        const winningPrize = resolveSegmentPrize(
          activePrizes[winningIndex],
          !rpcWasLegacyVip && data.gift_id ? String(data.gift_id) : undefined
        );
        const rpcBalanceCandidate =
          data.new_link_coins ?? data.link_coins ?? data.balance;
        const newLinkCoins =
          !remapped &&
          typeof rpcBalanceCandidate === 'number' &&
          Number.isFinite(rpcBalanceCandidate)
            ? Math.max(0, Math.floor(rpcBalanceCandidate))
            : undefined;
        const spinSource: WheelSpinSource = hasFree
          ? 'free'
          : hasTicket
          ? 'ticket'
          : isFounder
          ? 'founder_test'
          : normalizeSpinSource(data.spin_source);

        const nextFreeUsed =
          typeof data.free_used === 'number'
            ? clampFreeUsed(data.free_used)
            : typeof data.free_spins_used === 'number'
            ? clampFreeUsed(data.free_spins_used)
            : spinSource === 'free'
            ? Math.min(FREE_DAILY_WHEEL_SPINS, freeUsed + 1)
            : freeUsed;
        const nextPaidTickets =
          typeof data.paid_tickets === 'number'
            ? clampPaidTickets(data.paid_tickets)
            : typeof data.extra_tickets === 'number'
            ? clampPaidTickets(data.extra_tickets)
            : typeof data.extra_spins === 'number'
            ? clampPaidTickets(data.extra_spins)
            : spinSource === 'ticket'
            ? Math.max(0, paidTickets - 1)
            : paidTickets;

        const nowIso = new Date().toISOString();
        const historyEntry: WheelHistoryItem = {
          id: String(data.history_id ?? `wh-${Date.now()}`),
          prizeId: winningPrize.id,
          prizeLabel: winningPrize.label,
          prizeType: winningPrize.type,
          prizeValue: winningPrize.value,
          giftId: winningPrize.giftId,
          source: spinSource,
          createdAtIso: nowIso,
          createdAtLabel: formatGiftDateTimeLabel(nowIso),
        };
        const nextState: WheelState = {
          spinDate: today,
          freeSpinsUsed: nextFreeUsed,
          extraTickets: nextPaidTickets,
          history: [historyEntry, ...currentState.history].slice(0, 20),
          source: 'supabase',
        };
        writeLocalWheelState(userId, nextState, 0);
        return {
          ok: true,
          message:
            isFounder && spinSource === 'founder_test'
              ? `[Prueba Fundador] Resultado: ${winningPrize.label}`
              : `¡Ganaste ${winningPrize.label}!`,
          winningPrize,
          winningIndex,
          spinSource,
          nextState,
          historyEntry,
          handledByRpc: !remapped,
          newLinkCoins,
        };
      }
    } catch {
      // fallback cleanly below
    }
  }

  // 2) Fallback verificado con separación estricta de contadores:
  // primero consume free_used (< 3), luego paid_tickets.
  const winningIndex = pickWeightedPrizeIndex(activePrizes);
  const winningPrize = resolveSegmentPrize(activePrizes[winningIndex]);

  const spinSource: WheelSpinSource = hasFree
    ? 'free'
    : hasTicket
    ? 'ticket'
    : 'founder_test';

  const nextFreeUsed =
    spinSource === 'free'
      ? Math.min(FREE_DAILY_WHEEL_SPINS, freeUsed + 1)
      : freeUsed;
  const nextPaidTickets =
    spinSource === 'ticket' ? Math.max(0, paidTickets - 1) : paidTickets;

  const nowIso = new Date().toISOString();
  let historyId = `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  let usedDb = false;

  let persistedPaidTickets = nextPaidTickets;
  let persistedFreeUsed = nextFreeUsed;

  if (isSupabaseUuid(userId)) {
    try {
      const existingRes = await supabase
        .from('wheel_user_spins')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (!existingRes.error && existingRes.data) {
        const rawRow = existingRes.data as Record<string, unknown>;
        const existingCounters = readCountersFromRow(rawRow, today);
        persistedFreeUsed =
          spinSource === 'free'
            ? Math.min(FREE_DAILY_WHEEL_SPINS, Math.max(existingCounters.freeUsed, freeUsed) + 1)
            : Math.max(existingCounters.freeUsed, freeUsed);
        persistedPaidTickets =
          spinSource === 'ticket'
            ? Math.max(0, existingCounters.paidTickets - 1)
            : existingCounters.paidTickets;

        const paidCol = detectPaidTicketColumn(rawRow);
        const freeCol = detectFreeUsedColumn(rawRow);
        const hasUpdatedAt = 'updated_at' in rawRow;
        const hasSpinDate = 'spin_date' in rawRow;
        const updateCandidates: Record<string, unknown>[] = [];

        if (paidCol && freeCol) {
          const detectedPayload: Record<string, unknown> = {
            [freeCol]: persistedFreeUsed,
            [paidCol]: persistedPaidTickets,
          };
          if (hasSpinDate) detectedPayload.spin_date = today;
          if (hasUpdatedAt) detectedPayload.updated_at = nowIso;
          updateCandidates.push(detectedPayload);
        } else if (paidCol) {
          const detectedOnlyPaid: Record<string, unknown> = {
            [paidCol]: persistedPaidTickets,
          };
          if (hasUpdatedAt) detectedOnlyPaid.updated_at = nowIso;
          updateCandidates.push(detectedOnlyPaid);
        }

        updateCandidates.push(
          {
            spin_date: today,
            free_used: persistedFreeUsed,
            paid_tickets: persistedPaidTickets,
            updated_at: nowIso,
          },
          {
            spin_date: today,
            free_spins_used: persistedFreeUsed,
            extra_tickets: persistedPaidTickets,
            updated_at: nowIso,
          },
          {
            spin_date: today,
            free_used: persistedFreeUsed,
            extra_spins: persistedPaidTickets,
            updated_at: nowIso,
          },
          {
            free_used: persistedFreeUsed,
            paid_tickets: persistedPaidTickets,
          },
          {
            free_spins_used: persistedFreeUsed,
            extra_tickets: persistedPaidTickets,
          },
          {
            free_used: persistedFreeUsed,
            extra_spins: persistedPaidTickets,
          },
          { paid_tickets: persistedPaidTickets },
          { extra_tickets: persistedPaidTickets },
          { extra_spins: persistedPaidTickets }
        );

        for (const payload of updateCandidates) {
          const upd = await supabase
            .from('wheel_user_spins')
            .update(payload)
            .eq('user_id', userId);
          if (!upd.error) {
            usedDb = true;
            break;
          }
          if (!isMissingTableOrRpcError(upd.error)) break;
        }
      } else if (!existingRes.error && !existingRes.data) {
        const spinPayloadCandidates: Record<string, unknown>[] = [
          {
            user_id: userId,
            spin_date: today,
            free_used: persistedFreeUsed,
            paid_tickets: persistedPaidTickets,
            updated_at: nowIso,
          },
          {
            user_id: userId,
            spin_date: today,
            free_spins_used: persistedFreeUsed,
            extra_tickets: persistedPaidTickets,
            updated_at: nowIso,
          },
          {
            user_id: userId,
            spin_date: today,
            free_used: persistedFreeUsed,
            extra_spins: persistedPaidTickets,
            updated_at: nowIso,
          },
        ];
        for (const payload of spinPayloadCandidates) {
          const upRes = await supabase
            .from('wheel_user_spins')
            .upsert(payload, { onConflict: 'user_id' });
          if (!upRes.error) {
            usedDb = true;
            break;
          }
          if (!isMissingTableOrRpcError(upRes.error)) break;
        }
      }
    } catch {
      // keep local fallback
    }

    try {
      const histRes = await supabase
        .from('wheel_history')
        .insert({
          user_id: userId,
          prize_id: winningPrize.id,
          prize_label: winningPrize.label,
          prize_type: winningPrize.type,
          prize_value: winningPrize.value,
          gift_id: winningPrize.giftId ?? null,
          source: spinSource,
          created_at: nowIso,
        })
        .select('id')
        .maybeSingle();
      if (!histRes.error && histRes.data?.id) {
        historyId = String(histRes.data.id);
        usedDb = true;
      }
    } catch {
      // ignore if table absent
    }
  }

  const historyEntry: WheelHistoryItem = {
    id: historyId,
    prizeId: winningPrize.id,
    prizeLabel: winningPrize.label,
    prizeType: winningPrize.type,
    prizeValue: winningPrize.value,
    giftId: winningPrize.giftId,
    source: spinSource,
    createdAtIso: nowIso,
    createdAtLabel: formatGiftDateTimeLabel(nowIso),
  };

  const nextState: WheelState = {
    spinDate: today,
    freeSpinsUsed: persistedFreeUsed,
    extraTickets: persistedPaidTickets,
    history: [historyEntry, ...currentState.history].slice(0, 20),
    source: usedDb ? 'supabase' : currentState.source,
  };
  writeLocalWheelState(userId, nextState, 0);

  return {
    ok: true,
    message:
      isFounder && spinSource === 'founder_test'
        ? `[Prueba Fundador] Resultado: ${winningPrize.label}`
        : `¡Ganaste ${winningPrize.label}!`,
    winningPrize,
    winningIndex,
    spinSource,
    nextState,
    historyEntry,
    handledByRpc: false,
  };
}
