import { VIP_GIFTS_CATALOG } from '../data/gifts';
import { supabase } from '../lib/supabase';
import { GiftItem } from '../types/codlink';
import { formatGiftDateTimeLabel, isSupabaseUuid } from './progressionService';

export const FREE_DAILY_WHEEL_SPINS = 3;

export type WheelPrizeType = 'lc' | 'xp' | 'vip_gift';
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
  freeSpinsUsed: number;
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

function resolveVipGiftById(giftId?: string | null): GiftItem | undefined {
  if (!giftId) return undefined;
  return VIP_GIFTS_CATALOG.find(
    (g) => g.id === giftId || g.name.toLowerCase() === giftId.toLowerCase()
  );
}

export const DEFAULT_WHEEL_PRIZES: WheelPrize[] = [
  {
    id: 'wp-lc-40',
    label: '40 Link Coins',
    shortLabel: '40 LC',
    type: 'lc',
    value: 40,
    weight: 26,
    color: '#13241D',
    accentColor: '#34D399',
  },
  {
    id: 'wp-xp-50',
    label: '50 XP Táctico',
    shortLabel: '50 XP',
    type: 'xp',
    value: 50,
    weight: 24,
    color: '#111E2E',
    accentColor: '#60A5FA',
  },
  {
    id: 'wp-lc-100',
    label: '100 Link Coins',
    shortLabel: '100 LC',
    type: 'lc',
    value: 100,
    weight: 16,
    color: '#241D0F',
    accentColor: '#F59E0B',
  },
  {
    id: 'wp-xp-120',
    label: '120 XP Táctico',
    shortLabel: '120 XP',
    type: 'xp',
    value: 120,
    weight: 14,
    color: '#181A30',
    accentColor: '#818CF8',
  },
  {
    id: 'wp-lc-220',
    label: '220 Link Coins',
    shortLabel: '220 LC',
    type: 'lc',
    value: 220,
    weight: 9,
    color: '#2B200B',
    accentColor: '#FACC15',
  },
  {
    id: 'wp-xp-250',
    label: '250 XP Táctico',
    shortLabel: '250 XP',
    type: 'xp',
    value: 250,
    weight: 7,
    color: '#0E242B',
    accentColor: '#22D3EE',
  },
  {
    id: 'wp-vip-01',
    label: 'Pionero Supremo VIP',
    shortLabel: 'VIP I',
    type: 'vip_gift',
    value: 1,
    weight: 2.5,
    color: '#2E1F0C',
    accentColor: '#FBBF24',
    giftId: 'vip-01',
    gift: resolveVipGiftById('vip-01'),
  },
  {
    id: 'wp-vip-02',
    label: 'Núcleo Neón VIP',
    shortLabel: 'VIP II',
    type: 'vip_gift',
    value: 1,
    weight: 1.5,
    color: '#10213A',
    accentColor: '#38BDF8',
    giftId: 'vip-02',
    gift: resolveVipGiftById('vip-02'),
  },
];

export function getTodayWheelDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWheelChancePercent(
  prize: WheelPrize,
  prizes: WheelPrize[]
): string {
  const total = prizes.reduce((sum, p) => sum + Math.max(0, p.weight), 0);
  if (total <= 0) return '0%';
  const pct = (Math.max(0, prize.weight) / total) * 100;
  return pct < 10 ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`;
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

function readLocalWheelState(userId: string): WheelState {
  const today = getTodayWheelDateKey();
  if (typeof window === 'undefined') {
    return createEmptyWheelState();
  }
  try {
    const raw = window.localStorage.getItem(getLocalStorageKey(userId));
    if (!raw) return createEmptyWheelState();
    const parsed = JSON.parse(raw) as Partial<WheelState>;
    const savedDate = String(parsed.spinDate || '');
    const freeSpinsUsed =
      savedDate === today
        ? Math.max(0, Math.min(FREE_DAILY_WHEEL_SPINS, Number(parsed.freeSpinsUsed) || 0))
        : 0;
    const extraTickets = Math.max(0, Math.floor(Number(parsed.extraTickets) || 0));
    const history = Array.isArray(parsed.history) ? parsed.history.slice(0, 20) : [];
    return {
      spinDate: today,
      freeSpinsUsed,
      extraTickets,
      history,
      source: 'local',
    };
  } catch {
    return createEmptyWheelState();
  }
}

function writeLocalWheelState(userId: string, state: WheelState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getLocalStorageKey(userId),
      JSON.stringify({
        spinDate: state.spinDate,
        freeSpinsUsed: state.freeSpinsUsed,
        extraTickets: state.extraTickets,
        history: state.history.slice(0, 25),
      })
    );
  } catch {
    // ignore storage quota errors
  }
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
    /does not exist|could not find|schema cache/i.test(err.message ?? '')
  );
}

function normalizePrizeType(raw: unknown): WheelPrizeType {
  const tok = String(raw || '').trim().toLowerCase();
  if (tok === 'vip_gift' || tok === 'vip' || tok === 'gift') return 'vip_gift';
  if (tok === 'xp') return 'xp';
  return 'lc';
}

function normalizeSpinSource(raw: unknown): WheelSpinSource {
  const tok = String(raw || '').trim().toLowerCase();
  if (tok === 'ticket' || tok === 'paid') return 'ticket';
  if (tok === 'founder_test' || tok === 'founder') return 'founder_test';
  return 'free';
}

function mapPrizeRow(row: Record<string, unknown>, idx: number): WheelPrize {
  const type = normalizePrizeType(row.prize_type ?? row.type);
  const value = Math.max(1, Number(row.prize_value ?? row.value ?? 1) || 1);
  const giftIdRaw = String(row.gift_id ?? '').trim() || undefined;
  const gift = type === 'vip_gift' ? resolveVipGiftById(giftIdRaw) : undefined;
  const fallback = DEFAULT_WHEEL_PRIZES[idx % DEFAULT_WHEEL_PRIZES.length];
  const label = String(
    row.label ?? row.name ?? gift?.name ?? (type === 'xp' ? `${value} XP` : `${value} LC`)
  ).trim();
  const shortLabel = String(
    row.short_label ??
      (type === 'vip_gift'
        ? `VIP ${idx + 1}`
        : type === 'xp'
        ? `${value} XP`
        : `${value} LC`)
  ).trim();

  return {
    id: String(row.id ?? `wp-db-${idx}`),
    label,
    shortLabel,
    type,
    value,
    weight: Math.max(0.1, Number(row.weight ?? row.probability ?? fallback.weight) || fallback.weight),
    color: String(row.color ?? fallback.color),
    accentColor: String(row.accent_color ?? row.accentColor ?? fallback.accentColor),
    giftId: gift?.id ?? giftIdRaw,
    gift,
  };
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

export async function fetchWheelStateAndPrizes(userId: string): Promise<{
  prizes: WheelPrize[];
  state: WheelState;
}> {
  const today = getTodayWheelDateKey();
  const localState = readLocalWheelState(userId);
  let prizes = DEFAULT_WHEEL_PRIZES;

  if (!isSupabaseUuid(userId)) {
    return { prizes, state: localState };
  }

  let dbConnected = false;

  try {
    const prizeRes = await supabase
      .from('wheel_prizes')
      .select('*')
      .order('sort_order', { ascending: true });
    if (!prizeRes.error && Array.isArray(prizeRes.data) && prizeRes.data.length >= 2) {
      const activeRows = (prizeRes.data as Record<string, unknown>[]).filter(
        (r) => r.is_active !== false
      );
      if (activeRows.length >= 2) {
        prizes = activeRows.map((row, idx) => mapPrizeRow(row, idx));
        dbConnected = true;
      }
    }
  } catch {
    // use DEFAULT_WHEEL_PRIZES
  }

  let freeSpinsUsed = localState.freeSpinsUsed;
  let extraTickets = localState.extraTickets;
  let history = localState.history;

  try {
    const spinsRes = await supabase
      .from('wheel_user_spins')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!spinsRes.error) {
      dbConnected = true;
      if (spinsRes.data) {
        const row = spinsRes.data as Record<string, unknown>;
        const dbDate = String(row.spin_date ?? row.last_spin_date ?? '');
        freeSpinsUsed =
          dbDate === today
            ? Math.max(
                0,
                Math.min(FREE_DAILY_WHEEL_SPINS, Number(row.free_spins_used ?? 0) || 0)
              )
            : 0;
        extraTickets = Math.max(0, Math.floor(Number(row.extra_tickets ?? row.tickets ?? 0) || 0));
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

  writeLocalWheelState(userId, nextState);
  return { prizes, state: nextState };
}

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
        const nextTickets =
          typeof data.extra_tickets === 'number'
            ? data.extra_tickets
            : currentState.extraTickets + pack.tickets;
        const nextState: WheelState = {
          ...currentState,
          extraTickets: nextTickets,
          source: 'supabase',
        };
        writeLocalWheelState(userId, nextState);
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
      if (rpcRes.error && !isMissingTableOrRpcError(rpcRes.error)) {
        // continuar con fallback limpio si RPC no coincide en firma
      }
    } catch {
      // fallback below
    }
  }

  // 2) Persistencia en wheel_user_spins si la tabla existe + espejo local
  const today = getTodayWheelDateKey();
  const nextFreeUsed =
    currentState.spinDate === today ? currentState.freeSpinsUsed : 0;
  const nextTickets = currentState.extraTickets + pack.tickets;
  let usedDb = false;

  if (isSupabaseUuid(userId)) {
    try {
      const upRes = await supabase.from('wheel_user_spins').upsert(
        {
          user_id: userId,
          spin_date: today,
          free_spins_used: nextFreeUsed,
          extra_tickets: nextTickets,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (!upRes.error) {
        usedDb = true;
      }
    } catch {
      // fallback local
    }
  }

  const nextState: WheelState = {
    ...currentState,
    spinDate: today,
    freeSpinsUsed: nextFreeUsed,
    extraTickets: nextTickets,
    source: usedDb ? 'supabase' : currentState.source,
  };
  writeLocalWheelState(userId, nextState);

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
}> {
  const { userId, isFounder, prizes, currentState } = input;
  const today = getTodayWheelDateKey();
  const freeSpinsUsed =
    currentState.spinDate === today ? currentState.freeSpinsUsed : 0;
  const freeRemaining = Math.max(0, FREE_DAILY_WHEEL_SPINS - freeSpinsUsed);
  const hasFree = freeRemaining > 0;
  const hasTicket = currentState.extraTickets > 0;

  if (!hasFree && !hasTicket && !isFounder) {
    return {
      ok: false,
      message: 'Agotaste tus 3 tiros gratis de hoy. Compra un ticket con LC para seguir girando.',
      winningIndex: 0,
      spinSource: 'free',
      nextState: {
        ...currentState,
        spinDate: today,
        freeSpinsUsed,
      },
      handledByRpc: false,
    };
  }

  // 1) Intenta RPC server-side autoritativo si está desplegado en Supabase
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
        const prizeId = String(data.prize_id ?? '');
        let winningIndex = prizes.findIndex((p) => p.id === prizeId);
        if (winningIndex < 0 && data.prize_label) {
          winningIndex = prizes.findIndex(
            (p) =>
              p.label.toLowerCase() === String(data.prize_label).toLowerCase()
          );
        }
        if (winningIndex < 0) winningIndex = 0;
        const winningPrize = prizes[winningIndex];
        const spinSource = normalizeSpinSource(
          data.spin_source ?? (isFounder ? 'founder_test' : hasFree ? 'free' : 'ticket')
        );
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
        const nextFreeUsed =
          typeof data.free_spins_used === 'number'
            ? data.free_spins_used
            : spinSource === 'free'
            ? Math.min(FREE_DAILY_WHEEL_SPINS, freeSpinsUsed + 1)
            : freeSpinsUsed;
        const nextTickets =
          typeof data.extra_tickets === 'number'
            ? data.extra_tickets
            : spinSource === 'ticket'
            ? Math.max(0, currentState.extraTickets - 1)
            : currentState.extraTickets;

        const nextState: WheelState = {
          spinDate: today,
          freeSpinsUsed: nextFreeUsed,
          extraTickets: nextTickets,
          history: [historyEntry, ...currentState.history].slice(0, 20),
          source: 'supabase',
        };
        writeLocalWheelState(userId, nextState);
        return {
          ok: true,
          message: `¡Ganaste ${winningPrize.label}!`,
          winningPrize,
          winningIndex,
          spinSource,
          nextState,
          historyEntry,
          handledByRpc: true,
        };
      }
    } catch {
      // fallback cleanly below
    }
  }

  // 2) Fallback verificado con tablas wheel_user_spins / wheel_history si existen + espejo local
  const winningIndex = pickWeightedPrizeIndex(prizes);
  const winningPrize = prizes[winningIndex];
  const spinSource: WheelSpinSource = isFounder
    ? hasFree
      ? 'free'
      : hasTicket
      ? 'ticket'
      : 'founder_test'
    : hasFree
    ? 'free'
    : 'ticket';

  const nextFreeUsed =
    spinSource === 'free'
      ? Math.min(FREE_DAILY_WHEEL_SPINS, freeSpinsUsed + 1)
      : freeSpinsUsed;
  const nextTickets =
    spinSource === 'ticket'
      ? Math.max(0, currentState.extraTickets - 1)
      : currentState.extraTickets;

  const nowIso = new Date().toISOString();
  let historyId = `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  let usedDb = false;

  if (isSupabaseUuid(userId)) {
    try {
      const upRes = await supabase.from('wheel_user_spins').upsert(
        {
          user_id: userId,
          spin_date: today,
          free_spins_used: nextFreeUsed,
          extra_tickets: nextTickets,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      );
      if (!upRes.error) {
        usedDb = true;
      }
    } catch {
      // ignore if table absent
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
    freeSpinsUsed: nextFreeUsed,
    extraTickets: nextTickets,
    history: [historyEntry, ...currentState.history].slice(0, 20),
    source: usedDb ? 'supabase' : currentState.source,
  };
  writeLocalWheelState(userId, nextState);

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
