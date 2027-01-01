import { supabase } from '../lib/supabase';
import { isSupabaseUuid } from './progressionService';

export type HiddenHistoryCategory =
  | 'walletTxIds'
  | 'purchaseRequestIds'
  | 'receivedGiftIds';

export interface HiddenHistoryState {
  walletTxIds: string[];
  purchaseRequestIds: string[];
  receivedGiftIds: string[];
  hiddenAtById: Record<string, string>;
}

export interface BundleGrantFlagsState {
  grantedVoucherReqIds: string[];
  grantedWheelReqIds: string[];
}

export const HISTORY_VISIBILITY_UPDATED_EVENT =
  'codlink:history-visibility-updated';

const LOCAL_HIDDEN_PREFIX = 'codlink_hidden_history_v1_';
const LOCAL_BUNDLE_GRANTS_PREFIX = 'codlink_bundle_grants_v1_';
const MAX_IDS_PER_CATEGORY = 250;
const MAX_GRANT_IDS = 300;
const MAX_HIDDEN_AT_KEYS = 400;

function createEmptyHiddenState(): HiddenHistoryState {
  return {
    walletTxIds: [],
    purchaseRequestIds: [],
    receivedGiftIds: [],
    hiddenAtById: {},
  };
}

function createEmptyBundleGrantState(): BundleGrantFlagsState {
  return {
    grantedVoucherReqIds: [],
    grantedWheelReqIds: [],
  };
}

function uniqueTail(values: unknown, maxLen: number): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of values) {
    const clean = String(item ?? '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out.length > maxLen ? out.slice(out.length - maxLen) : out;
}

function normalizeHiddenState(
  raw?: Partial<HiddenHistoryState> | null
): HiddenHistoryState {
  const walletTxIds = uniqueTail(raw?.walletTxIds, MAX_IDS_PER_CATEGORY);
  const purchaseRequestIds = uniqueTail(
    raw?.purchaseRequestIds,
    MAX_IDS_PER_CATEGORY
  );
  const receivedGiftIds = uniqueTail(
    raw?.receivedGiftIds,
    MAX_IDS_PER_CATEGORY
  );
  const hiddenAtById: Record<string, string> = {};
  if (raw?.hiddenAtById && typeof raw.hiddenAtById === 'object') {
    const entries = Object.entries(raw.hiddenAtById).slice(-MAX_HIDDEN_AT_KEYS);
    for (const [key, val] of entries) {
      if (key && typeof val === 'string' && val) {
        hiddenAtById[key] = val;
      }
    }
  }
  return {
    walletTxIds,
    purchaseRequestIds,
    receivedGiftIds,
    hiddenAtById,
  };
}

function mergeHiddenStates(
  a: HiddenHistoryState,
  b: HiddenHistoryState
): HiddenHistoryState {
  return normalizeHiddenState({
    walletTxIds: [...a.walletTxIds, ...b.walletTxIds],
    purchaseRequestIds: [...a.purchaseRequestIds, ...b.purchaseRequestIds],
    receivedGiftIds: [...a.receivedGiftIds, ...b.receivedGiftIds],
    hiddenAtById: {
      ...a.hiddenAtById,
      ...b.hiddenAtById,
    },
  });
}

function normalizeGrantState(
  raw?: Partial<BundleGrantFlagsState> | null
): BundleGrantFlagsState {
  return {
    grantedVoucherReqIds: uniqueTail(raw?.grantedVoucherReqIds, MAX_GRANT_IDS),
    grantedWheelReqIds: uniqueTail(raw?.grantedWheelReqIds, MAX_GRANT_IDS),
  };
}

function mergeGrantStates(
  a: BundleGrantFlagsState,
  b: BundleGrantFlagsState
): BundleGrantFlagsState {
  return normalizeGrantState({
    grantedVoucherReqIds: [
      ...a.grantedVoucherReqIds,
      ...b.grantedVoucherReqIds,
    ],
    grantedWheelReqIds: [...a.grantedWheelReqIds, ...b.grantedWheelReqIds],
  });
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function emitHiddenUpdated(userId: string, state: HiddenHistoryState): void {
  try {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent(HISTORY_VISIBILITY_UPDATED_EVENT, {
        detail: { userId, state },
      })
    );
  } catch {
    // ignore
  }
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

export function getHiddenHistoryState(userId: string): HiddenHistoryState {
  const cleanId = String(userId ?? '').trim();
  if (!cleanId) return createEmptyHiddenState();
  const raw = readLocalJson<Partial<HiddenHistoryState> | null>(
    `${LOCAL_HIDDEN_PREFIX}${cleanId}`,
    null
  );
  return normalizeHiddenState(raw);
}

function saveLocalHiddenState(userId: string, state: HiddenHistoryState): void {
  const cleanId = String(userId ?? '').trim();
  if (!cleanId) return;
  const normalized = normalizeHiddenState(state);
  writeLocalJson(`${LOCAL_HIDDEN_PREFIX}${cleanId}`, normalized);
  emitHiddenUpdated(cleanId, normalized);
}

/**
 * Hidrata desde Supabase Auth user_metadata los registros ocultos del historial
 * para que funcionen igual al recargar o cambiar de dispositivo, sin tocar RLS.
 */
export async function hydrateHiddenHistoryFromSupabase(
  userId: string
): Promise<HiddenHistoryState> {
  const cleanId = String(userId ?? '').trim();
  const local = getHiddenHistoryState(cleanId);
  if (!cleanId || !isSupabaseUuid(cleanId)) return local;

  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user || data.user.id !== cleanId) return local;
    const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
    const remoteRaw =
      meta.hidden_history && typeof meta.hidden_history === 'object'
        ? (meta.hidden_history as Partial<HiddenHistoryState>)
        : null;
    if (!remoteRaw) return local;
    const merged = mergeHiddenStates(local, normalizeHiddenState(remoteRaw));
    saveLocalHiddenState(cleanId, merged);
    return merged;
  } catch {
    return local;
  }
}

/**
 * Oculta de forma lógica (soft-hide) uno o varios registros del historial visual del usuario.
 * NO borra ni revierte saldos (LC), medallas, regalos en vitrina, tickets ni la auditoría del Fundador.
 */
export async function hideHistoryItems(
  userId: string,
  category: HiddenHistoryCategory,
  ids: string[]
): Promise<HiddenHistoryState> {
  const cleanId = String(userId ?? '').trim();
  const cleanIds = uniqueTail(ids, MAX_IDS_PER_CATEGORY);
  const current = getHiddenHistoryState(cleanId);
  if (!cleanId || cleanIds.length === 0) return current;

  const nowIso = new Date().toISOString();
  const nextHiddenAt: Record<string, string> = { ...current.hiddenAtById };
  for (const itemId of cleanIds) {
    nextHiddenAt[itemId] = nowIso;
  }

  const nextState = normalizeHiddenState({
    ...current,
    [category]: [...current[category], ...cleanIds],
    hiddenAtById: nextHiddenAt,
  });

  saveLocalHiddenState(cleanId, nextState);

  if (isSupabaseUuid(cleanId)) {
    try {
      const { data } = await supabase.auth.getUser();
      if (data?.user && data.user.id === cleanId) {
        const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
        const remoteRaw =
          meta.hidden_history && typeof meta.hidden_history === 'object'
            ? (meta.hidden_history as Partial<HiddenHistoryState>)
            : null;
        const merged = remoteRaw
          ? mergeHiddenStates(normalizeHiddenState(remoteRaw), nextState)
          : nextState;
        await supabase.auth.updateUser({
          data: {
            hidden_history: merged,
          },
        });
        saveLocalHiddenState(cleanId, merged);
        return merged;
      }
    } catch {
      // keep local soft-hide state cleanly
    }
  }

  return nextState;
}

export function getLocalBundleGrantFlags(userId: string): BundleGrantFlagsState {
  const cleanId = String(userId ?? '').trim();
  if (!cleanId) return createEmptyBundleGrantState();
  const raw = readLocalJson<Partial<BundleGrantFlagsState> | null>(
    `${LOCAL_BUNDLE_GRANTS_PREFIX}${cleanId}`,
    null
  );
  return normalizeGrantState(raw);
}

function saveLocalBundleGrantFlags(
  userId: string,
  state: BundleGrantFlagsState
): void {
  const cleanId = String(userId ?? '').trim();
  if (!cleanId) return;
  writeLocalJson(
    `${LOCAL_BUNDLE_GRANTS_PREFIX}${cleanId}`,
    normalizeGrantState(state)
  );
}

/**
 * Lee las banderas idempotentes de acreditación de lotes (tickets_granted / vouchers_granted)
 * combinando caché local, user_metadata de la sesión actual y columnas opcionales de purchase_requests.
 */
export async function getGrantedBundleIdsFromSupabase(
  userId: string,
  requestIds: string[] = []
): Promise<BundleGrantFlagsState> {
  const cleanId = String(userId ?? '').trim();
  let merged = getLocalBundleGrantFlags(cleanId);
  if (!cleanId || !isSupabaseUuid(cleanId)) return merged;

  // 1) Leer desde Supabase Auth user_metadata si el usuario coincide con la sesión activa
  try {
    const { data, error } = await supabase.auth.getUser();
    if (!error && data?.user && data.user.id === cleanId) {
      const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
      const remoteRaw =
        meta.bundle_grants && typeof meta.bundle_grants === 'object'
          ? (meta.bundle_grants as Partial<BundleGrantFlagsState>)
          : null;
      if (remoteRaw) {
        merged = mergeGrantStates(merged, normalizeGrantState(remoteRaw));
      }
    }
  } catch {
    // ignore
  }

  // 2) Leer columnas opcionales de control en purchase_requests (si existen en el esquema)
  const cleanReqIds = uniqueTail(requestIds, MAX_GRANT_IDS).filter(isSupabaseUuid);
  if (cleanReqIds.length > 0) {
    try {
      const { data, error } = await supabase
        .from('purchase_requests')
        .select('id, tickets_granted, vouchers_granted')
        .in('id', cleanReqIds);
      if (!error && Array.isArray(data)) {
        const remoteVoucherIds: string[] = [];
        const remoteWheelIds: string[] = [];
        for (const row of data as Record<string, unknown>[]) {
          const rid = String(row.id ?? '').trim();
          if (!rid) continue;
          if (row.vouchers_granted === true) remoteVoucherIds.push(rid);
          if (row.tickets_granted === true) remoteWheelIds.push(rid);
        }
        if (remoteVoucherIds.length > 0 || remoteWheelIds.length > 0) {
          merged = mergeGrantStates(merged, {
            grantedVoucherReqIds: remoteVoucherIds,
            grantedWheelReqIds: remoteWheelIds,
          });
        }
      }
    } catch {
      // optional columns may not exist
    }
  }

  saveLocalBundleGrantFlags(cleanId, merged);
  return merged;
}

/**
 * Marca permanentemente un conjunto de request_id como ya acreditados (vales y/o tickets de ruleta)
 * en caché local, Supabase Auth user_metadata (si la sesión pertenece al usuario) y columnas
 * opcionales de purchase_requests (sin modificar políticas RLS).
 */
export async function markBundleGrantFlagsInSupabase(
  userId: string,
  requestIds: string[],
  flags: { vouchersGranted?: boolean; ticketsGranted?: boolean }
): Promise<BundleGrantFlagsState> {
  const cleanId = String(userId ?? '').trim();
  const cleanReqIds = uniqueTail(requestIds, MAX_GRANT_IDS);
  const current = getLocalBundleGrantFlags(cleanId);
  if (!cleanId || cleanReqIds.length === 0) return current;

  const addition: BundleGrantFlagsState = {
    grantedVoucherReqIds: flags.vouchersGranted ? cleanReqIds : [],
    grantedWheelReqIds: flags.ticketsGranted ? cleanReqIds : [],
  };
  let merged = mergeGrantStates(current, addition);
  saveLocalBundleGrantFlags(cleanId, merged);

  if (isSupabaseUuid(cleanId)) {
    // 1) Persistir en user_metadata si es la sesión del mismo usuario
    try {
      const { data } = await supabase.auth.getUser();
      if (data?.user && data.user.id === cleanId) {
        const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
        const remoteRaw =
          meta.bundle_grants && typeof meta.bundle_grants === 'object'
            ? (meta.bundle_grants as Partial<BundleGrantFlagsState>)
            : null;
        if (remoteRaw) {
          merged = mergeGrantStates(normalizeGrantState(remoteRaw), merged);
        }
        await supabase.auth.updateUser({
          data: {
            bundle_grants: merged,
          },
        });
        saveLocalBundleGrantFlags(cleanId, merged);
      }
    } catch {
      // non-blocking
    }

    // 2) Best-effort en purchase_requests si las columnas existen en el esquema
    const uuidReqIds = cleanReqIds.filter(isSupabaseUuid);
    if (uuidReqIds.length > 0 && (flags.vouchersGranted || flags.ticketsGranted)) {
      const payload: Record<string, unknown> = {};
      if (flags.vouchersGranted) payload.vouchers_granted = true;
      if (flags.ticketsGranted) payload.tickets_granted = true;
      try {
        const res = await supabase
          .from('purchase_requests')
          .update(payload)
          .in('id', uuidReqIds);
        if (res.error && !isMissingSchemaOrTableError(res.error)) {
          // ignore RLS refusal for buyer session safely
        }
      } catch {
        // non-blocking
      }
    }
  }

  return merged;
}
