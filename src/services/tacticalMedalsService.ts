import {
  MIN_MEDAL_LC_PRICE,
  MedalEventScope,
  MedalUnlockMethod,
  TACTICAL_MEDALS_CATALOG,
  TacticalMedal,
  findTacticalMedalBySlugOrId,
  getEffectiveMedalPriceLc,
  getMedalBatchPricing,
  resolveMedalImageUrl,
} from '../data/tacticalMedals';
import { supabase } from '../lib/supabase';
import { isSupabaseUuid } from './progressionService';
import { isStrictFounderAccount } from './sessionService';
import { sendNotificationToRecipientsInSupabase } from './tacticalSquadService';
import { UserProfile } from '../types/codlink';

export interface UserMedalRecord {
  id: string;
  userId: string;
  medalId: string;
  medalSlug: string;
  unlockMethod: MedalUnlockMethod;
  unlockedAt: string;
  grantedBy?: string | null;
  grantedByName?: string | null;
  eventLabel?: string | null;
  coinsPaid?: number;
}

export interface CreatorMedalBatchRecord {
  id: string;
  creatorId: string;
  creatorName?: string | null;
  medalId: string;
  medalSlug: string;
  medalName: string;
  totalQty: number;
  remainingQty: number;
  unitCostLc: number;
  totalCostLc: number;
  eventScope: MedalEventScope;
  eventLabel: string;
  createdAt: string;
}

export type EventMedalLotStatus = 'active' | 'postponed' | 'exhausted';

export interface EventMedalLotItem {
  medalId: string;
  medalSlug: string;
  medalName: string;
  qty: number;
  remainingQty: number;
  unitBaseLc: number;
  unitDiscountedLc: number;
}

export type EventLotPackageSource = 'event_package_usd' | 'lc_extra' | 'legacy';
export type EventLotPackageTier = 'basic' | 'intermediate' | 'elite';

export interface EventMedalLotRecord {
  id: string;
  creatorId: string;
  creatorName?: string | null;
  totalQty: number;
  remainingQty: number;
  baseTotalLc: number;
  totalCostLc: number;
  savingsLc: number;
  eventScope: MedalEventScope;
  eventLabel: string;
  status: EventMedalLotStatus;
  items: EventMedalLotItem[];
  sourceTable: 'event_medal_lots' | 'creator_medal_batches';
  packageSource?: EventLotPackageSource;
  packageTier?: EventLotPackageTier | null;
  maxPlayers?: number | null;
  packagePriceUsd?: number | null;
  creditedToCreator?: boolean;
  createdAt: string;
  updatedAt?: string;
}

const LOCAL_USER_MEDALS_PREFIX = 'codlink_user_medals_v1_';
const LOCAL_BATCHES_PREFIX = 'codlink_creator_medal_batches_v1_';
const LOCAL_EVENT_LOTS_PREFIX = 'codlink_event_medal_lots_v1_';

export const CANNOT_CREDIT_TO_CREATOR_CODE = 'cannot_credit_to_creator';
export const CANNOT_CREDIT_TO_CREATOR_MESSAGE =
  'No permitido: las medallas de un Lote de Eventos no pueden acreditarse ni enviarse a la cuenta del propio creador (cannot_credit_to_creator).';

export const EVENT_LOT_NO_SELF_CREDIT_NOTICE =
  'Estas medallas NO se acreditan ni se exhiben en tu perfil/Refugio; quedan reservadas exclusivamente para repartir en eventos';

/**
 * Detecta si un registro pertenece a una compra o reserva de lote de eventos.
 * Esos registros NUNCA deben aparecer en la vitrina personal ni en los contadores
 * del perfil/Refugio del creador.
 */
function isExcludedEventLotRawRow(row: Record<string, unknown>): boolean {
  const method = String(row.unlock_method ?? '').trim().toLowerCase();
  const source = String(row.source ?? row.origin ?? '').trim().toLowerCase();
  if (
    method === 'event_lot' ||
    method === 'event_lot_purchase' ||
    method === 'batch_purchase' ||
    method === 'lot_purchase' ||
    method === 'event_medal_lot' ||
    source === 'event_medal_lots' ||
    source === 'creator_medal_batches' ||
    source === 'event_lot_purchase' ||
    source === 'batch_purchase'
  ) {
    return true;
  }
  return false;
}

function isExcludedEventLotLocalRecord(record: UserMedalRecord): boolean {
  const method = String(record.unlockMethod ?? '').trim().toLowerCase();
  return (
    method === 'event_lot' ||
    method === 'event_lot_purchase' ||
    method === 'batch_purchase' ||
    method === 'lot_purchase' ||
    method === 'event_medal_lot'
  );
}

export function isCannotCreditToCreatorError(err: unknown): boolean {
  if (!err) return false;
  if (typeof err === 'string') {
    return /cannot_credit_to_creator/i.test(err);
  }
  if (typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    const hay = [
      obj.code,
      obj.error,
      obj.error_code,
      obj.message,
      obj.details,
      obj.hint,
    ]
      .filter(Boolean)
      .map((v) => String(v))
      .join(' ');
    return /cannot_credit_to_creator/i.test(hay);
  }
  return false;
}

function readLocalEventLots(creatorId: string): EventMedalLotRecord[] {
  if (typeof window === 'undefined' || !creatorId) return [];
  try {
    const raw = window.localStorage.getItem(`${LOCAL_EVENT_LOTS_PREFIX}${creatorId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EventMedalLotRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalEventLots(
  creatorId: string,
  lots: EventMedalLotRecord[]
): void {
  if (typeof window === 'undefined' || !creatorId) return;
  try {
    window.localStorage.setItem(
      `${LOCAL_EVENT_LOTS_PREFIX}${creatorId}`,
      JSON.stringify(lots)
    );
  } catch {
    // ignore storage errors
  }
}

function isSchemaMismatchError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    /does not exist|could not find|schema cache|column .* does not exist/i.test(
      err.message ?? ''
    )
  );
}

function readLocalUserMedals(userId: string): UserMedalRecord[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = window.localStorage.getItem(`${LOCAL_USER_MEDALS_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UserMedalRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalUserMedals(userId: string, records: UserMedalRecord[]): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(
      `${LOCAL_USER_MEDALS_PREFIX}${userId}`,
      JSON.stringify(records)
    );
  } catch {
    // ignore storage errors
  }
}

function readLocalBatches(creatorId: string): CreatorMedalBatchRecord[] {
  if (typeof window === 'undefined' || !creatorId) return [];
  try {
    const raw = window.localStorage.getItem(`${LOCAL_BATCHES_PREFIX}${creatorId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CreatorMedalBatchRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalBatches(
  creatorId: string,
  batches: CreatorMedalBatchRecord[]
): void {
  if (typeof window === 'undefined' || !creatorId) return;
  try {
    window.localStorage.setItem(
      `${LOCAL_BATCHES_PREFIX}${creatorId}`,
      JSON.stringify(batches)
    );
  } catch {
    // ignore storage errors
  }
}

function normalizeUnlockMethod(raw: unknown): MedalUnlockMethod {
  const tok = String(raw ?? '').trim().toLowerCase();
  if (tok === 'lc_purchase' || tok === 'purchase_lc' || tok === 'purchase' || tok === 'lc') {
    return 'lc_purchase';
  }
  if (tok === 'friend_gift') {
    return 'friend_gift';
  }
  if (tok === 'event_grant' || tok === 'event' || tok === 'creator_grant') {
    return 'event_grant';
  }
  if (tok === 'founder_grant' || tok === 'founder') {
    return 'founder_grant';
  }
  return 'merit';
}

function normalizeEventScope(raw: unknown): MedalEventScope {
  const tok = String(raw ?? '').trim().toLowerCase();
  if (tok === 'armeria') return 'armeria';
  if (tok === 'muro_victoria' || tok === 'victoria') return 'muro_victoria';
  if (tok === 'escuadras' || tok === 'squad') return 'escuadras';
  return 'general';
}

/**
 * Carga el catálogo vivo de tactical_medals desde Supabase y lo fusiona con las 16
 * medallas oficiales garantizando siempre el catálogo completo.
 */
export async function fetchTacticalMedalsCatalog(): Promise<TacticalMedal[]> {
  try {
    const { data, error } = await supabase
      .from('tactical_medals')
      .select('*')
      .limit(50);

    if (error || !Array.isArray(data) || data.length === 0) {
      return TACTICAL_MEDALS_CATALOG;
    }

    const byKey = new Map<string, Record<string, unknown>>();
    for (const row of data as Record<string, unknown>[]) {
      const slug = String(row.slug ?? row.code ?? row.medal_code ?? '').trim().toLowerCase();
      const name = String(row.name ?? row.title ?? '').trim().toLowerCase();
      const id = String(row.id ?? '').trim().toLowerCase();
      if (slug) byKey.set(slug, row);
      if (name) byKey.set(name, row);
      if (id) byKey.set(id, row);
    }

    return TACTICAL_MEDALS_CATALOG.map((base) => {
      const matched =
        (base.dbCode ? byKey.get(base.dbCode.toLowerCase()) : undefined) ??
        byKey.get(base.slug.toLowerCase()) ??
        byKey.get(base.name.toLowerCase()) ??
        byKey.get(base.id.toLowerCase());
      if (!matched) return base;

      const rawPath = String(
        matched.storage_path ?? matched.file_name ?? matched.public_url ?? ''
      ).trim();
      const priceCandidate = Number(
        matched.lc_price ??
          matched.price_coins ??
          matched.price_lc ??
          matched.coin_cost ??
          base.priceLc
      );
      return {
        ...base,
        id: String(matched.id ?? base.id),
        name: String(matched.name ?? matched.title ?? base.name).trim() || base.name,
        description:
          String(matched.description ?? base.description).trim() || base.description,
        storagePath: rawPath || base.storagePath,
        publicUrl: matched.public_url
          ? resolveMedalImageUrl(String(matched.public_url))
          : resolveMedalImageUrl(rawPath || base.storagePath),
        priceLc:
          Number.isFinite(priceCandidate) && priceCandidate > 0
            ? Math.max(MIN_MEDAL_LC_PRICE, base.priceLc, Math.round(priceCandidate))
            : Math.max(MIN_MEDAL_LC_PRICE, base.priceLc),
      };
    });
  } catch {
    return TACTICAL_MEDALS_CATALOG;
  }
}

/**
 * Consulta la colección estrictamente PÚBLICA de medallas desbloqueadas de un perfil.
 * Nunca consulta ni expone saldos de Link Coins de terceros.
 */
export async function fetchUserMedalsPublic(
  userId: string,
  catalog: TacticalMedal[] = TACTICAL_MEDALS_CATALOG
): Promise<UserMedalRecord[]> {
  const localRecords = readLocalUserMedals(userId).filter(
    (r) => !isExcludedEventLotLocalRecord(r)
  );
  if (!isSupabaseUuid(userId)) {
    return [...localRecords].sort(
      (a, b) => Date.parse(b.unlockedAt) - Date.parse(a.unlockedAt)
    );
  }

  try {
    const { data, error } = await supabase
      .from('user_medals')
      .select('*')
      .eq('user_id', userId)
      .order('unlocked_at', { ascending: false })
      .limit(500);

    if (error || !Array.isArray(data)) {
      return [...localRecords].sort(
        (a, b) => Date.parse(b.unlockedAt) - Date.parse(a.unlockedAt)
      );
    }

    const remoteMapped: UserMedalRecord[] = (data as Record<string, unknown>[])
      .filter((row) => !isExcludedEventLotRawRow(row))
      .map((row, idx) => {
        const rawMedalRef = String(
          row.medal_id ?? row.medal_slug ?? row.slug ?? row.code ?? ''
        ).trim();
        const found = findTacticalMedalBySlugOrId(rawMedalRef, catalog);
        return {
          id: String(row.id ?? `um-${userId}-${idx}-${rawMedalRef}`),
          userId: String(row.user_id ?? userId),
          medalId: found?.id ?? rawMedalRef,
          medalSlug: found?.slug ?? rawMedalRef.toLowerCase(),
          unlockMethod: normalizeUnlockMethod(row.unlock_method),
          unlockedAt: String(
            row.unlocked_at ?? row.created_at ?? new Date().toISOString()
          ),
          grantedBy: row.granted_by ? String(row.granted_by) : null,
          grantedByName: row.granted_by_name ? String(row.granted_by_name) : null,
          eventLabel: row.event_label ? String(row.event_label) : null,
          coinsPaid: Number(row.coins_paid ?? row.price_paid ?? 0) || 0,
        };
      });

    // Preservar TODAS las copias unitarias (sin colapsar por medalSlug).
    // Fusionamos por id y evitamos duplicar una copia local que ya exista en Supabase
    // con el mismo slug, método y marca de tiempo aproximada (<= 5s).
    const merged: UserMedalRecord[] = [...remoteMapped];
    const seenIds = new Set(remoteMapped.map((r) => r.id));

    for (const local of localRecords) {
      if (seenIds.has(local.id)) continue;
      const localTs = Date.parse(local.unlockedAt) || 0;
      const matchesRemoteCopy = remoteMapped.some((rem) => {
        if (rem.medalSlug.toLowerCase() !== local.medalSlug.toLowerCase()) {
          return false;
        }
        if (rem.unlockMethod !== local.unlockMethod) return false;
        const remTs = Date.parse(rem.unlockedAt) || 0;
        const sameTime = Math.abs(remTs - localTs) <= 5000;
        const sameEvent =
          String(rem.eventLabel ?? '').trim().toLowerCase() ===
          String(local.eventLabel ?? '').trim().toLowerCase();
        return sameTime && sameEvent;
      });
      if (!matchesRemoteCopy) {
        merged.push(local);
        seenIds.add(local.id);
      }
    }

    merged.sort((a, b) => Date.parse(b.unlockedAt) - Date.parse(a.unlockedAt));
    writeLocalUserMedals(userId, merged);
    return merged;
  } catch {
    return [...localRecords].sort(
      (a, b) => Date.parse(b.unlockedAt) - Date.parse(a.unlockedAt)
    );
  }
}

async function insertUserMedalRow(
  record: UserMedalRecord
): Promise<{ ok: boolean; insertedId?: string; duplicateConstraint?: boolean }> {
  if (!isSupabaseUuid(record.userId)) return { ok: false };

  const safeGrantedBy =
    record.grantedBy && isSupabaseUuid(record.grantedBy)
      ? record.grantedBy
      : null;

  const candidates: Record<string, unknown>[] = [
    {
      user_id: record.userId,
      medal_id: record.medalId,
      medal_slug: record.medalSlug,
      unlock_method: record.unlockMethod,
      unlocked_at: record.unlockedAt,
      granted_by: safeGrantedBy,
      granted_by_name: record.grantedByName ?? null,
      event_label: record.eventLabel ?? null,
      coins_paid: record.coinsPaid ?? 0,
    },
    {
      user_id: record.userId,
      medal_id: record.medalId,
      medal_slug: record.medalSlug,
      unlock_method: record.unlockMethod,
      unlocked_at: record.unlockedAt,
      granted_by: safeGrantedBy,
      event_label: record.eventLabel ?? null,
    },
    {
      user_id: record.userId,
      medal_id: record.medalId,
      unlock_method: record.unlockMethod,
      unlocked_at: record.unlockedAt,
      granted_by: safeGrantedBy,
      event_label: record.eventLabel ?? null,
    },
    {
      user_id: record.userId,
      medal_slug: record.medalSlug,
      unlock_method: record.unlockMethod,
      unlocked_at: record.unlockedAt,
      granted_by: safeGrantedBy,
      event_label: record.eventLabel ?? null,
    },
  ];

  for (const payload of candidates) {
    try {
      const { data, error } = await supabase
        .from('user_medals')
        .insert(payload)
        .select('id')
        .maybeSingle();
      if (!error) {
        return {
          ok: true,
          insertedId: data?.id ? String(data.id) : undefined,
        };
      }
      if (error.code === '23505') {
        // Si Supabase aún tuviera un UNIQUE(user_id, medal_id), no bloqueamos la acumulación local
        return { ok: false, duplicateConstraint: true };
      }
      if (!isSchemaMismatchError(error)) break;
    } catch {
      break;
    }
  }
  return { ok: false };
}

function createUniqueMedalRecordId(medalSlug: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `um-${Date.now()}-${rand}-${medalSlug}`;
}

function saveLocalMedalRecord(record: UserMedalRecord): UserMedalRecord[] {
  if (isExcludedEventLotLocalRecord(record)) {
    return readLocalUserMedals(record.userId).filter(
      (r) => !isExcludedEventLotLocalRecord(r)
    );
  }
  const current = readLocalUserMedals(record.userId).filter(
    (r) => !isExcludedEventLotLocalRecord(r)
  );
  const existsById = current.some((r) => r.id === record.id);
  const next = existsById ? current : [record, ...current];
  writeLocalUserMedals(record.userId, next);
  return next;
}

const inFlightMeritUnlocks = new Set<string>();

/**
 * Desbloqueo gratuito por mérito al alcanzar la meta de constancia (10 a 30 acciones).
 * Evita duplicados por el mismo trigger de mérito y registra siempre la fecha real actual.
 */
export async function unlockMedalByMerit(input: {
  userId: string;
  medal: TacticalMedal;
  existingMedals: UserMedalRecord[];
}): Promise<{ ok: boolean; record?: UserMedalRecord; alreadyUnlocked?: boolean; message: string }> {
  const { userId, medal, existingMedals } = input;
  const slugLower = medal.slug.toLowerCase();
  const hasMeritCopy = existingMedals.some(
    (m) =>
      m.medalSlug.toLowerCase() === slugLower && m.unlockMethod === 'merit'
  );
  if (hasMeritCopy) {
    return {
      ok: true,
      alreadyUnlocked: true,
      message: `Ya desbloqueaste la medalla "${medal.name}" por mérito.`,
    };
  }

  const lockKey = `${userId}:${slugLower}`;
  if (inFlightMeritUnlocks.has(lockKey)) {
    return {
      ok: false,
      alreadyUnlocked: true,
      message: `Evaluación de "${medal.name}" en curso.`,
    };
  }

  inFlightMeritUnlocks.add(lockKey);
  try {
    const nowIso = new Date().toISOString();
    const record: UserMedalRecord = {
      id: createUniqueMedalRecordId(medal.slug),
      userId,
      medalId: medal.id,
      medalSlug: medal.slug,
      unlockMethod: 'merit',
      unlockedAt: nowIso,
      eventLabel: `Mérito alcanzado (${medal.meritTarget} ${medal.meritUnitLabel})`,
      coinsPaid: 0,
    };

    const inserted = await insertUserMedalRow(record);
    const finalRecord: UserMedalRecord = inserted.insertedId
      ? { ...record, id: inserted.insertedId }
      : record;
    saveLocalMedalRecord(finalRecord);

    return {
      ok: true,
      record: finalRecord,
      message: `¡Medalla "${medal.name}" desbloqueada gratis por mérito (${medal.meritTarget} / ${medal.meritTarget})!`,
    };
  } finally {
    inFlightMeritUnlocks.delete(lockKey);
  }
}

/**
 * Compra directa de una medalla con Link Coins EXCLUSIVAMENTE para uno mismo.
 * No es transferible ni reenviable desde vitrina.
 */
export async function purchaseMedalForSelf(input: {
  profile: UserProfile;
  medal: TacticalMedal;
  existingMedals: UserMedalRecord[];
}): Promise<{
  ok: boolean;
  record?: UserMedalRecord;
  newLinkCoins?: number;
  message: string;
}> {
  const { profile, medal } = input;
  const isFounder = isStrictFounderAccount(profile);

  const effectiveCost = getEffectiveMedalPriceLc(medal.priceLc, isFounder);
  if (!isFounder && profile.linkCoins < effectiveCost) {
    return {
      ok: false,
      message: `Saldo insuficiente. Necesitas ${effectiveCost.toLocaleString(
        'es-ES'
      )} LC para adquirir "${medal.name}".`,
    };
  }

  const nextBalance = isFounder
    ? profile.linkCoins
    : Math.max(0, profile.linkCoins - effectiveCost);

  if (!isFounder && isSupabaseUuid(profile.id) && effectiveCost > 0) {
    try {
      const { error: balErr } = await supabase
        .from('profiles')
        .update({ link_coins: nextBalance })
        .eq('id', profile.id);
      if (balErr) {
        return {
          ok: false,
          message: 'No se pudo procesar el descuento de Link Coins en Supabase.',
        };
      }
    } catch {
      return {
        ok: false,
        message: 'Error de conexión al descontar Link Coins.',
      };
    }
  }

  const record: UserMedalRecord = {
    id: createUniqueMedalRecordId(medal.slug),
    userId: profile.id,
    medalId: medal.id,
    medalSlug: medal.slug,
    unlockMethod: isFounder ? 'founder_grant' : 'lc_purchase',
    unlockedAt: new Date().toISOString(),
    grantedBy: isFounder ? profile.id : null,
    grantedByName: isFounder ? profile.gamerTag : null,
    eventLabel: isFounder ? 'Añadida por el Fundador' : null,
    coinsPaid: effectiveCost,
  };

  const inserted = await insertUserMedalRow(record);
  const finalRecord: UserMedalRecord = inserted.insertedId
    ? { ...record, id: inserted.insertedId }
    : record;
  saveLocalMedalRecord(finalRecord);

  return {
    ok: true,
    record: finalRecord,
    newLinkCoins: nextBalance,
    message: isFounder
      ? `Copia de "${medal.name}" añadida a tu perfil (0 LC · Fundador).`
      : `¡Compraste "${medal.name}" para tu perfil por ${effectiveCost.toLocaleString(
          'es-ES'
        )} LC!`,
  };
}

/**
 * Canje gratuito (0 LC) de 1 vale de medalla incluido en un lote aprobado.
 * Registra la medalla en user_medals y caché local SIN descontar link_coins.
 */
export async function redeemBundleMedalForSelf(input: {
  userId: string;
  medal: TacticalMedal;
  eventLabel?: string;
  grantedByName?: string;
}): Promise<{
  ok: boolean;
  record?: UserMedalRecord;
  syncedRemote?: boolean;
  message: string;
}> {
  const { userId, medal, eventLabel, grantedByName } = input;
  const cleanUserId = String(userId ?? '').trim();
  if (!cleanUserId) {
    return {
      ok: false,
      message: 'Sesión inválida para canjear la medalla.',
    };
  }

  const nowIso = new Date().toISOString();
  const record: UserMedalRecord = {
    id: createUniqueMedalRecordId(medal.slug),
    userId: cleanUserId,
    medalId: medal.id,
    medalSlug: medal.slug,
    unlockMethod: 'event_grant',
    unlockedAt: nowIso,
    grantedBy: null,
    grantedByName: grantedByName?.trim() || 'Canje de lote',
    eventLabel: eventLabel?.trim() || 'Canje de lote (0 LC)',
    coinsPaid: 0,
  };

  const inserted = await insertUserMedalRow(record);
  const finalRecord: UserMedalRecord = inserted.insertedId
    ? { ...record, id: inserted.insertedId }
    : record;
  saveLocalMedalRecord(finalRecord);

  return {
    ok: true,
    record: finalRecord,
    syncedRemote: inserted.ok,
    message: `¡Canjeaste "${medal.name}" gratis (0 LC) con tu vale de lote!`,
  };
}

/**
 * Otorgamiento directo exclusivo del Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).
 */
export async function grantMedalAsFounder(input: {
  founderProfile: UserProfile;
  recipientId: string;
  recipientName: string;
  medal: TacticalMedal;
  eventLabel?: string;
}): Promise<{ ok: boolean; record?: UserMedalRecord; message: string }> {
  const { founderProfile, recipientId, recipientName, medal, eventLabel } = input;
  if (!isStrictFounderAccount(founderProfile)) {
    return {
      ok: false,
      message: 'Solo el Director Fundador puede otorgar medallas directamente.',
    };
  }

  const record: UserMedalRecord = {
    id: createUniqueMedalRecordId(medal.slug),
    userId: recipientId,
    medalId: medal.id,
    medalSlug: medal.slug,
    unlockMethod: 'founder_grant',
    unlockedAt: new Date().toISOString(),
    grantedBy: founderProfile.id,
    grantedByName: founderProfile.gamerTag,
    eventLabel: eventLabel?.trim() || 'Otorgamiento directo del Fundador',
    coinsPaid: 0,
  };

  const inserted = await insertUserMedalRow(record);
  const finalRecord: UserMedalRecord = inserted.insertedId
    ? { ...record, id: inserted.insertedId }
    : record;
  saveLocalMedalRecord(finalRecord);

  if (recipientId !== founderProfile.id && isSupabaseUuid(recipientId)) {
    sendNotificationToRecipientsInSupabase({
      recipientIds: [recipientId],
      senderId: founderProfile.id,
      type: 'gift',
      title: `¡Recibiste la medalla "${medal.name}"!`,
      message: `${founderProfile.gamerTag} te otorgó la medalla táctica "${medal.name}"${
        finalRecord.eventLabel ? ` (${finalRecord.eventLabel})` : ''
      }.`,
    }).catch(() => {});
  }

  return {
    ok: true,
    record: finalRecord,
    message: `Otorgaste una copia de "${medal.name}" a ${recipientName} (0 LC · Fundador).`,
  };
}

/**
 * Compra una medalla NUEVA desde el catálogo para enviársela a un amigo.
 * Descuenta LC al comprador (0 LC si es Fundador) y la registra en user_medals
 * del destinatario con unlock_method = 'event_grant' y granted_by = comprador.
 * Las medallas ya existentes en vitrina NO se pueden reenviar.
 */
export async function purchaseAndSendMedalToFriend(input: {
  profile: UserProfile;
  recipientId: string;
  recipientName: string;
  medal: TacticalMedal;
}): Promise<{
  ok: boolean;
  record?: UserMedalRecord;
  newLinkCoins?: number;
  message: string;
}> {
  const { profile, recipientId, recipientName, medal } = input;
  const isFounder = isStrictFounderAccount(profile);

  if (!recipientId || recipientId === profile.id) {
    return {
      ok: false,
      message: 'Selecciona un jugador destinatario distinto a tu cuenta.',
    };
  }

  const effectiveCost = getEffectiveMedalPriceLc(medal.priceLc, isFounder);
  if (!isFounder && profile.linkCoins < effectiveCost) {
    return {
      ok: false,
      message: `Saldo insuficiente. Necesitas ${effectiveCost.toLocaleString(
        'es-ES'
      )} LC para enviar "${medal.name}" a ${recipientName}.`,
    };
  }

  const nextBalance = isFounder
    ? profile.linkCoins
    : Math.max(0, profile.linkCoins - effectiveCost);

  if (!isFounder && isSupabaseUuid(profile.id) && effectiveCost > 0) {
    try {
      const { error: balErr } = await supabase
        .from('profiles')
        .update({ link_coins: nextBalance })
        .eq('id', profile.id);
      if (balErr) {
        return {
          ok: false,
          message: 'No se pudo procesar el descuento de Link Coins en Supabase.',
        };
      }
    } catch {
      return {
        ok: false,
        message: 'Error de conexión al descontar Link Coins.',
      };
    }
  }

  const record: UserMedalRecord = {
    id: createUniqueMedalRecordId(medal.slug),
    userId: recipientId,
    medalId: medal.id,
    medalSlug: medal.slug,
    unlockMethod: isFounder ? 'founder_grant' : 'event_grant',
    unlockedAt: new Date().toISOString(),
    grantedBy: profile.id,
    grantedByName: profile.gamerTag,
    eventLabel: isFounder
      ? `Regalo del Fundador (${profile.gamerTag})`
      : `Regalo de amigo (@${profile.gamerTag})`,
    coinsPaid: effectiveCost,
  };

  const inserted = await insertUserMedalRow(record);
  const finalRecord: UserMedalRecord = inserted.insertedId
    ? { ...record, id: inserted.insertedId }
    : record;
  saveLocalMedalRecord(finalRecord);

  if (isSupabaseUuid(recipientId)) {
    sendNotificationToRecipientsInSupabase({
      recipientIds: [recipientId],
      senderId: profile.id,
      type: 'gift',
      title: `¡${profile.gamerTag} te envió la medalla "${medal.name}"!`,
      message: `${profile.gamerTag} te regaló la medalla táctica "${medal.name}" desde el catálogo.`,
    }).catch(() => {});
  }

  return {
    ok: true,
    record: finalRecord,
    newLinkCoins: nextBalance,
    message: isFounder
      ? `Enviaste "${medal.name}" a ${recipientName} (0 LC · Fundador).`
      : `¡Enviaste "${medal.name}" a ${recipientName} por ${effectiveCost.toLocaleString(
          'es-ES'
        )} LC!`,
  };
}

/**
 * Carga lotes de medallas de creador (creator_medal_batches) con remaining_qty.
 */
export async function fetchCreatorMedalBatches(
  creatorId: string,
  includeAllForFounder = false,
  catalog: TacticalMedal[] = TACTICAL_MEDALS_CATALOG
): Promise<CreatorMedalBatchRecord[]> {
  const localBatches = readLocalBatches(creatorId);
  if (!isSupabaseUuid(creatorId)) {
    return localBatches;
  }

  try {
    let query = supabase
      .from('creator_medal_batches')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (!includeAllForFounder) {
      query = query.eq('creator_id', creatorId);
    }

    const { data, error } = await query;
    if (error || !Array.isArray(data)) {
      return localBatches;
    }

    const mapped: CreatorMedalBatchRecord[] = (data as Record<string, unknown>[]).map(
      (row, idx) => {
        const ref = String(row.medal_id ?? row.medal_slug ?? '').trim();
        const found = findTacticalMedalBySlugOrId(ref, catalog);
        const totalQty = Math.max(
          1,
          Math.floor(Number(row.total_qty ?? row.quantity ?? 1) || 1)
        );
        const remainingQty = Math.max(
          0,
          Math.floor(
            Number(row.remaining_qty ?? row.remaining ?? totalQty) || 0
          )
        );
        const unitCostLc = Math.max(
          0,
          Math.floor(Number(row.unit_cost_lc ?? found?.priceLc ?? 0) || 0)
        );
        return {
          id: String(row.id ?? `batch-${idx}`),
          creatorId: String(row.creator_id ?? creatorId),
          creatorName: row.creator_name ? String(row.creator_name) : null,
          medalId: found?.id ?? ref,
          medalSlug: found?.slug ?? ref.toLowerCase(),
          medalName: found?.name ?? String(row.medal_name ?? 'Medalla'),
          totalQty,
          remainingQty,
          unitCostLc,
          totalCostLc: Math.max(
            0,
            Math.floor(Number(row.total_cost_lc ?? unitCostLc * totalQty) || 0)
          ),
          eventScope: normalizeEventScope(row.event_scope ?? row.scope),
          eventLabel: String(row.event_label ?? 'Evento comunitario').trim(),
          createdAt: String(row.created_at ?? new Date().toISOString()),
        };
      }
    );

    writeLocalBatches(creatorId, mapped);
    return mapped;
  } catch {
    return localBatches;
  }
}

/**
 * Compra de un lote de medallas en Zona Creadores / Eventos (creator_medal_batches).
 * El Fundador tiene exención total (0 LC).
 */
export async function purchaseCreatorMedalBatch(input: {
  profile: UserProfile;
  medal: TacticalMedal;
  quantity: number;
  eventScope: MedalEventScope;
  eventLabel: string;
}): Promise<{
  ok: boolean;
  batch?: CreatorMedalBatchRecord;
  newLinkCoins?: number;
  message: string;
}> {
  const { profile, medal, quantity, eventScope, eventLabel } = input;
  const isFounder = isStrictFounderAccount(profile);
  const canBuyBatch =
    isFounder || Boolean(profile.isCreator || profile.isVerifiedCreator);

  if (!canBuyBatch) {
    return {
      ok: false,
      message:
        'Solo Creadores Verificados y el Director Fundador pueden comprar lotes de medallas para eventos.',
    };
  }

  const safeQty = Math.max(1, Math.min(25, Math.floor(quantity)));
  const cleanLabel = eventLabel.trim() || `Evento ${medal.name}`;
  const pricing = getMedalBatchPricing(medal.priceLc, safeQty, isFounder);
  const totalCostLc = pricing.totalLc;

  if (!isFounder && profile.linkCoins < totalCostLc) {
    return {
      ok: false,
      message: `Saldo insuficiente. El lote de ${safeQty} medallas (20% OFF) cuesta ${totalCostLc.toLocaleString(
        'es-ES'
      )} LC.`,
    };
  }

  const nextBalance = isFounder
    ? profile.linkCoins
    : Math.max(0, profile.linkCoins - totalCostLc);

  if (!isFounder && isSupabaseUuid(profile.id) && totalCostLc > 0) {
    try {
      const { error: balErr } = await supabase
        .from('profiles')
        .update({ link_coins: nextBalance })
        .eq('id', profile.id);
      if (balErr) {
        return {
          ok: false,
          message: 'No se pudo descontar el costo del lote en Supabase.',
        };
      }
    } catch {
      return {
        ok: false,
        message: 'Error de conexión al descontar Link Coins del lote.',
      };
    }
  }

  const nowIso = new Date().toISOString();
  let batchId = `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (isSupabaseUuid(profile.id)) {
    const insertCandidates: Record<string, unknown>[] = [
      {
        creator_id: profile.id,
        medal_id: medal.id,
        medal_slug: medal.slug,
        medal_name: medal.name,
        total_qty: safeQty,
        remaining_qty: safeQty,
        unit_cost_lc: pricing.discountedUnitLc,
        total_cost_lc: totalCostLc,
        event_scope: eventScope,
        event_label: cleanLabel,
        created_at: nowIso,
      },
      {
        creator_id: profile.id,
        medal_id: medal.id,
        total_qty: safeQty,
        remaining_qty: safeQty,
        event_scope: eventScope,
        event_label: cleanLabel,
        created_at: nowIso,
      },
      {
        creator_id: profile.id,
        medal_slug: medal.slug,
        quantity: safeQty,
        remaining_qty: safeQty,
        event_label: cleanLabel,
        created_at: nowIso,
      },
    ];
    for (const payload of insertCandidates) {
      try {
        const res = await supabase
          .from('creator_medal_batches')
          .insert(payload)
          .select('id')
          .maybeSingle();
        if (!res.error) {
          if (res.data?.id) batchId = String(res.data.id);
          break;
        }
        if (!isSchemaMismatchError(res.error)) break;
      } catch {
        break;
      }
    }
  }

  const batch: CreatorMedalBatchRecord = {
    id: batchId,
    creatorId: profile.id,
    creatorName: profile.gamerTag,
    medalId: medal.id,
    medalSlug: medal.slug,
    medalName: medal.name,
    totalQty: safeQty,
    remainingQty: safeQty,
    unitCostLc: pricing.discountedUnitLc,
    totalCostLc,
    eventScope,
    eventLabel: cleanLabel,
    createdAt: nowIso,
  };

  const current = readLocalBatches(profile.id);
  writeLocalBatches(profile.id, [batch, ...current]);

  return {
    ok: true,
    batch,
    newLinkCoins: nextBalance,
    message: isFounder
      ? `Lote de ${safeQty}× "${medal.name}" creado (0 LC · Fundador).`
      : `Compraste un lote de ${safeQty}× "${medal.name}" por ${totalCostLc.toLocaleString(
          'es-ES'
        )} LC.`,
  };
}

/**
 * Entrega 1 medalla del lote activo a un ganador:
 * unlock_method = 'event_grant', granted_by = creatorId, event_label = batch.eventLabel.
 */
export async function awardMedalFromBatch(input: {
  profile: UserProfile;
  batch: CreatorMedalBatchRecord;
  recipientId: string;
  recipientName: string;
  catalog?: TacticalMedal[];
}): Promise<{
  ok: boolean;
  updatedBatch?: CreatorMedalBatchRecord;
  message: string;
}> {
  const {
    profile,
    batch,
    recipientId,
    recipientName,
    catalog = TACTICAL_MEDALS_CATALOG,
  } = input;
  const isFounder = isStrictFounderAccount(profile);

  if (!isFounder && batch.creatorId !== profile.id) {
    return {
      ok: false,
      message: 'Solo el creador propietario de este lote o el Fundador pueden entregar medallas.',
    };
  }

  if (!recipientId || recipientId === batch.creatorId || recipientId === profile.id) {
    return {
      ok: false,
      message: CANNOT_CREDIT_TO_CREATOR_MESSAGE,
    };
  }

  if (batch.remainingQty <= 0) {
    return {
      ok: false,
      message: 'Este lote ya no tiene medallas disponibles (remaining_qty = 0).',
    };
  }

  const medal = findTacticalMedalBySlugOrId(batch.medalSlug, catalog);
  const nextRemaining = Math.max(0, batch.remainingQty - 1);

  if (isSupabaseUuid(batch.id)) {
    try {
      const { error: updErr } = await supabase
        .from('creator_medal_batches')
        .update({ remaining_qty: nextRemaining })
        .eq('id', batch.id);
      if (updErr && !isSchemaMismatchError(updErr)) {
        return {
          ok: false,
          message: 'No se pudo actualizar el inventario del lote en Supabase.',
        };
      }
    } catch {
      // continue cleanly with local update fallback
    }
  }

  const awardRecord: UserMedalRecord = {
    id: createUniqueMedalRecordId(batch.medalSlug),
    userId: recipientId,
    medalId: medal?.id ?? batch.medalId,
    medalSlug: batch.medalSlug,
    unlockMethod: isFounder && batch.creatorId !== profile.id
      ? 'founder_grant'
      : 'event_grant',
    unlockedAt: new Date().toISOString(),
    grantedBy: profile.id,
    grantedByName: profile.gamerTag,
    eventLabel: batch.eventLabel,
    coinsPaid: 0,
  };

  const inserted = await insertUserMedalRow(awardRecord);
  const finalAwardRecord: UserMedalRecord = inserted.insertedId
    ? { ...awardRecord, id: inserted.insertedId }
    : awardRecord;
  saveLocalMedalRecord(finalAwardRecord);

  const updatedBatch: CreatorMedalBatchRecord = {
    ...batch,
    remainingQty: nextRemaining,
  };
  const currentBatches = readLocalBatches(profile.id);
  writeLocalBatches(
    profile.id,
    currentBatches.map((b) => (b.id === batch.id ? updatedBatch : b))
  );

  if (recipientId !== profile.id && isSupabaseUuid(recipientId)) {
    sendNotificationToRecipientsInSupabase({
      recipientIds: [recipientId],
      senderId: profile.id,
      type: 'gift',
      title: `¡Ganaste la medalla "${batch.medalName}"!`,
      message: `${profile.gamerTag} te entregó la medalla "${batch.medalName}" por el evento "${batch.eventLabel}".`,
    }).catch(() => {});
  }

  return {
    ok: true,
    updatedBatch,
    message: `Entregaste 1 medalla "${batch.medalName}" a ${recipientName}. Restantes en el lote: ${nextRemaining}.`,
  };
}

function normalizeLotStatus(
  rawStatus: unknown,
  remainingQty: number
): EventMedalLotStatus {
  if (remainingQty <= 0) return 'exhausted';
  const tok = String(rawStatus ?? '').trim().toLowerCase();
  if (tok === 'postponed' || tok === 'pospuesto' || tok === 'saved' || tok === 'reserved') {
    return 'postponed';
  }
  return 'active';
}

function parseLotItemsFromRow(
  row: Record<string, unknown>,
  catalog: TacticalMedal[]
): EventMedalLotItem[] {
  const rawItems =
    row.items ?? row.medal_items ?? row.breakdown ?? row.medals_breakdown;

  if (Array.isArray(rawItems) && rawItems.length > 0) {
    return rawItems
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const e = entry as Record<string, unknown>;
        const ref = String(
          e.medal_slug ?? e.medalSlug ?? e.medal_id ?? e.medalId ?? e.slug ?? ''
        ).trim();
        const found = findTacticalMedalBySlugOrId(ref, catalog);
        const qty = Math.max(0, Math.floor(Number(e.qty ?? e.quantity ?? e.count ?? 0) || 0));
        if (qty <= 0) return null;
        const rem = Math.max(
          0,
          Math.min(
            qty,
            Math.floor(
              Number(
                e.remaining_qty ?? e.remainingQty ?? e.remaining ?? qty
              ) || 0
            )
          )
        );
        const unitBaseLc = Math.max(
          MIN_MEDAL_LC_PRICE,
          Math.round(Number(e.unit_base_lc ?? e.unitBaseLc ?? found?.priceLc ?? MIN_MEDAL_LC_PRICE) || MIN_MEDAL_LC_PRICE)
        );
        const unitDiscountedLc = Math.max(
          0,
          Math.round(
            Number(
              e.unit_discounted_lc ??
                e.unitDiscountedLc ??
                getMedalBatchPricing(unitBaseLc, 1, false).discountedUnitLc
            ) || 0
          )
        );
        return {
          medalId: found?.id ?? String(e.medal_id ?? e.medalId ?? ref),
          medalSlug: found?.slug ?? ref.toLowerCase(),
          medalName: found?.name ?? String(e.medal_name ?? e.medalName ?? 'Medalla'),
          qty,
          remainingQty: rem,
          unitBaseLc,
          unitDiscountedLc,
        } satisfies EventMedalLotItem;
      })
      .filter((x): x is EventMedalLotItem => Boolean(x));
  }

  // Fallback para filas de una sola medalla (esquema legado)
  const singleRef = String(row.medal_id ?? row.medal_slug ?? '').trim();
  const found = findTacticalMedalBySlugOrId(singleRef, catalog);
  const totalQty = Math.max(1, Math.floor(Number(row.total_qty ?? row.quantity ?? 1) || 1));
  const remainingQty = Math.max(
    0,
    Math.min(totalQty, Math.floor(Number(row.remaining_qty ?? row.remaining ?? totalQty) || 0))
  );
  const unitBaseLc = found?.priceLc ?? MIN_MEDAL_LC_PRICE;
  const unitDiscountedLc = Math.max(
    0,
    Math.round(
      Number(
        row.unit_cost_lc ??
          getMedalBatchPricing(unitBaseLc, 1, false).discountedUnitLc
      ) || 0
    )
  );
  return [
    {
      medalId: found?.id ?? singleRef,
      medalSlug: found?.slug ?? singleRef.toLowerCase(),
      medalName: found?.name ?? String(row.medal_name ?? 'Medalla'),
      qty: totalQty,
      remainingQty,
      unitBaseLc,
      unitDiscountedLc,
    },
  ];
}

function batchToEventLot(
  batch: CreatorMedalBatchRecord,
  catalog: TacticalMedal[]
): EventMedalLotRecord {
  const found = findTacticalMedalBySlugOrId(batch.medalSlug, catalog);
  const baseUnit = found?.priceLc ?? MIN_MEDAL_LC_PRICE;
  const baseTotalLc = baseUnit * batch.totalQty;
  const savingsLc = Math.max(0, baseTotalLc - batch.totalCostLc);
  return {
    id: batch.id,
    creatorId: batch.creatorId,
    creatorName: batch.creatorName ?? null,
    totalQty: batch.totalQty,
    remainingQty: batch.remainingQty,
    baseTotalLc,
    totalCostLc: batch.totalCostLc,
    savingsLc,
    eventScope: batch.eventScope,
    eventLabel: batch.eventLabel,
    status: batch.remainingQty <= 0 ? 'exhausted' : 'active',
    items: [
      {
        medalId: batch.medalId,
        medalSlug: batch.medalSlug,
        medalName: batch.medalName,
        qty: batch.totalQty,
        remainingQty: batch.remainingQty,
        unitBaseLc: baseUnit,
        unitDiscountedLc: batch.unitCostLc,
      },
    ],
    sourceTable: 'creator_medal_batches',
    createdAt: batch.createdAt,
  };
}

/**
 * Carga la "Bolsa de Eventos (Solo Reparto)" desde event_medal_lots (y fusiona
 * compatibilidad con lotes legados en creator_medal_batches).
 * NUNCA agrega ni mezcla estos registros en user_medals del creador.
 */
export async function fetchEventMedalLots(
  creatorId: string,
  includeAllForFounder = false,
  catalog: TacticalMedal[] = TACTICAL_MEDALS_CATALOG
): Promise<EventMedalLotRecord[]> {
  const localLots = readLocalEventLots(creatorId);
  const byId = new Map<string, EventMedalLotRecord>();
  for (const lot of localLots) {
    byId.set(lot.id, lot);
  }

  let loadedFromEventTable = false;
  if (isSupabaseUuid(creatorId)) {
    try {
      let query = supabase
        .from('event_medal_lots')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(120);

      if (!includeAllForFounder) {
        query = query.eq('creator_id', creatorId);
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        loadedFromEventTable = true;
        for (const row of data as Record<string, unknown>[]) {
          const id = String(row.id ?? '');
          if (!id) continue;
          const items = parseLotItemsFromRow(row, catalog);
          const totalQty = Math.max(
            items.reduce((s, it) => s + it.qty, 0),
            Math.floor(Number(row.total_qty ?? row.quantity ?? 0) || 0)
          );
          const computedRemaining = items.reduce((s, it) => s + it.remainingQty, 0);
          const remainingQty = Math.max(
            0,
            Math.floor(
              Number(row.remaining_qty ?? computedRemaining) || 0
            )
          );
          const baseTotalLc = items.reduce((s, it) => s + it.unitBaseLc * it.qty, 0);
          const totalCostLc = Math.max(
            0,
            Math.floor(
              Number(
                row.total_cost_lc ??
                  row.cost_lc ??
                  items.reduce((s, it) => s + it.unitDiscountedLc * it.qty, 0)
              ) || 0
            )
          );
          const rawPkgSrc = String(row.package_source ?? '').trim().toLowerCase();
          const packageSource: EventLotPackageSource =
            rawPkgSrc === 'event_package_usd'
              ? 'event_package_usd'
              : rawPkgSrc === 'lc_extra'
              ? 'lc_extra'
              : 'legacy';
          const rawPkgTier = String(row.package_tier ?? '').trim().toLowerCase();
          const packageTier: EventLotPackageTier | null =
            rawPkgTier === 'basic' ||
            rawPkgTier === 'intermediate' ||
            rawPkgTier === 'elite'
              ? rawPkgTier
              : null;
          const lot: EventMedalLotRecord = {
            id,
            creatorId: String(row.creator_id ?? creatorId),
            creatorName: row.creator_name ? String(row.creator_name) : null,
            totalQty: Math.max(1, totalQty),
            remainingQty,
            baseTotalLc,
            totalCostLc,
            savingsLc: Math.max(0, baseTotalLc - totalCostLc),
            eventScope: normalizeEventScope(row.event_scope ?? row.scope),
            eventLabel: String(row.event_label ?? 'Bolsa de Eventos').trim(),
            status: normalizeLotStatus(row.status, remainingQty),
            items,
            sourceTable: 'event_medal_lots',
            packageSource,
            packageTier,
            maxPlayers: Number.isFinite(Number(row.max_players))
              ? Number(row.max_players)
              : null,
            packagePriceUsd: Number.isFinite(Number(row.package_price_usd))
              ? Number(row.package_price_usd)
              : null,
            creditedToCreator: false,
            createdAt: String(row.created_at ?? new Date().toISOString()),
            updatedAt: row.updated_at ? String(row.updated_at) : undefined,
          };
          byId.set(lot.id, lot);
        }
      }
    } catch {
      // ignore and fall back cleanly
    }
  }

  // Fusionar lotes existentes en creator_medal_batches para mantener compatibilidad total
  try {
    const legacyBatches = await fetchCreatorMedalBatches(
      creatorId,
      includeAllForFounder,
      catalog
    );
    for (const batch of legacyBatches) {
      if (!byId.has(batch.id)) {
        byId.set(batch.id, batchToEventLot(batch, catalog));
      }
    }
  } catch {
    // ignore
  }

  const merged = Array.from(byId.values()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
  if (loadedFromEventTable || merged.length > 0) {
    writeLocalEventLots(creatorId, merged);
  }
  return merged;
}

export interface MixedLotAllocationInput {
  medal: TacticalMedal;
  qty: number;
}

/**
 * Compra de un Lote Mixto para Eventos (event_medal_lots).
 * POLÍTICA ESTRICTA:
 * - NO acredita ni exhibe ninguna medalla en user_medals / Refugio del creador.
 * - Descuenta -20% sobre precios reales desde Supabase (piso 2500 LC).
 * - Fundador mantiene exención total de 0 LC sin descontar saldo.
 */
export async function purchaseMixedEventMedalLot(input: {
  profile: UserProfile;
  allocations: MixedLotAllocationInput[];
  eventScope: MedalEventScope;
  eventLabel: string;
  packageSource?: EventLotPackageSource;
  packageTier?: EventLotPackageTier | null;
  maxPlayers?: number | null;
  packagePriceUsd?: number | null;
  skipLcCharge?: boolean;
}): Promise<{
  ok: boolean;
  lot?: EventMedalLotRecord;
  newLinkCoins?: number;
  message: string;
}> {
  const {
    profile,
    allocations,
    eventScope,
    eventLabel,
    packageSource = 'lc_extra',
    packageTier = null,
    maxPlayers = null,
    packagePriceUsd = null,
    skipLcCharge = false,
  } = input;
  const isFounder = isStrictFounderAccount(profile);
  const canBuyLot =
    isFounder || Boolean(profile.isCreator || profile.isVerifiedCreator);

  if (!canBuyLot) {
    return {
      ok: false,
      message:
        'Solo Creadores Verificados y el Director Fundador pueden comprar lotes mixtos para eventos.',
    };
  }

  const cleanAllocations = allocations
    .map((a) => ({
      medal: a.medal,
      qty: Math.max(0, Math.floor(Number(a.qty) || 0)),
    }))
    .filter((a) => a.qty > 0);

  const totalQty = cleanAllocations.reduce((sum, a) => sum + a.qty, 0);
  if (totalQty <= 0) {
    return {
      ok: false,
      message: 'Asigna al menos 1 medalla para crear el lote mixto.',
    };
  }
  if (totalQty > 100) {
    return {
      ok: false,
      message: 'El tamaño máximo permitido por lote es de 100 medallas.',
    };
  }

  const items: EventMedalLotItem[] = cleanAllocations.map(({ medal, qty }) => {
    const qp = getMedalBatchPricing(medal.priceLc, qty, isFounder);
    return {
      medalId: medal.id,
      medalSlug: medal.slug,
      medalName: medal.name,
      qty,
      remainingQty: qty,
      unitBaseLc: qp.baseUnitLc,
      unitDiscountedLc: qp.discountedUnitLc,
    };
  });

  const baseTotalLc = items.reduce((s, it) => s + it.unitBaseLc * it.qty, 0);
  const effectiveSkipCharge = skipLcCharge || isFounder;
  const totalCostLc = effectiveSkipCharge
    ? 0
    : items.reduce((s, it) => s + getMedalBatchPricing(it.unitBaseLc, it.qty, false).totalLc, 0);
  const savingsLc = effectiveSkipCharge ? baseTotalLc : Math.max(0, baseTotalLc - totalCostLc);
  const cleanLabel = eventLabel.trim() || `Lote Mixto (${totalQty} medallas)`;

  if (!effectiveSkipCharge && profile.linkCoins < totalCostLc) {
    return {
      ok: false,
      message: `Saldo insuficiente. El lote mixto de ${totalQty} medallas (-20% OFF) cuesta ${totalCostLc.toLocaleString(
        'es-ES'
      )} LC.`,
    };
  }

  const nextBalance = effectiveSkipCharge
    ? profile.linkCoins
    : Math.max(0, profile.linkCoins - totalCostLc);

  if (!effectiveSkipCharge && isSupabaseUuid(profile.id) && totalCostLc > 0) {
    try {
      const { error: balErr } = await supabase
        .from('profiles')
        .update({ link_coins: nextBalance })
        .eq('id', profile.id);
      if (balErr) {
        return {
          ok: false,
          message: 'No se pudo procesar el descuento de Link Coins en Supabase.',
        };
      }
    } catch {
      return {
        ok: false,
        message: 'Error de conexión al descontar Link Coins del lote mixto.',
      };
    }
  }

  const nowIso = new Date().toISOString();
  let lotId = `lot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  let sourceTable: 'event_medal_lots' | 'creator_medal_batches' = 'event_medal_lots';
  let insertedIntoEventLots = false;

  const dbItemsPayload = items.map((it) => ({
    medal_id: it.medalId,
    medal_slug: it.medalSlug,
    medal_name: it.medalName,
    qty: it.qty,
    remaining_qty: it.remainingQty,
    unit_base_lc: it.unitBaseLc,
    unit_discounted_lc: it.unitDiscountedLc,
  }));

  if (isSupabaseUuid(profile.id)) {
    const lotCandidates: Record<string, unknown>[] = [
      {
        creator_id: profile.id,
        creator_name: profile.gamerTag,
        total_qty: totalQty,
        remaining_qty: totalQty,
        base_total_lc: baseTotalLc,
        total_cost_lc: totalCostLc,
        event_scope: eventScope,
        event_label: cleanLabel,
        status: 'active',
        items: dbItemsPayload,
        package_source: packageSource,
        package_tier: packageTier,
        max_players: maxPlayers,
        package_price_usd: packagePriceUsd,
        credited_to_creator: false,
        created_at: nowIso,
      },
      {
        creator_id: profile.id,
        total_qty: totalQty,
        remaining_qty: totalQty,
        total_cost_lc: totalCostLc,
        event_scope: eventScope,
        event_label: cleanLabel,
        status: 'active',
        items: dbItemsPayload,
        package_source: packageSource,
        credited_to_creator: false,
        created_at: nowIso,
      },
      {
        creator_id: profile.id,
        quantity: totalQty,
        remaining_qty: totalQty,
        event_label: cleanLabel,
        medal_items: dbItemsPayload,
        created_at: nowIso,
      },
    ];

    for (const payload of lotCandidates) {
      try {
        const res = await supabase
          .from('event_medal_lots')
          .insert(payload)
          .select('id')
          .maybeSingle();
        if (!res.error) {
          insertedIntoEventLots = true;
          sourceTable = 'event_medal_lots';
          if (res.data?.id) lotId = String(res.data.id);
          break;
        }
        if (!isSchemaMismatchError(res.error)) break;
      } catch {
        break;
      }
    }

    // Respaldo compatible si event_medal_lots aún no existe en Supabase:
    // guardar cada ítem en creator_medal_batches sin acreditar NADA en user_medals.
    if (!insertedIntoEventLots) {
      sourceTable = 'creator_medal_batches';
      for (const item of items) {
        const itemCost = isFounder
          ? 0
          : getMedalBatchPricing(item.unitBaseLc, item.qty, false).totalLc;
        const batchPayloads: Record<string, unknown>[] = [
          {
            creator_id: profile.id,
            medal_id: item.medalId,
            medal_slug: item.medalSlug,
            medal_name: item.medalName,
            total_qty: item.qty,
            remaining_qty: item.qty,
            unit_cost_lc: item.unitDiscountedLc,
            total_cost_lc: itemCost,
            event_scope: eventScope,
            event_label: cleanLabel,
            created_at: nowIso,
          },
          {
            creator_id: profile.id,
            medal_id: item.medalId,
            total_qty: item.qty,
            remaining_qty: item.qty,
            event_scope: eventScope,
            event_label: cleanLabel,
            created_at: nowIso,
          },
        ];
        for (const bp of batchPayloads) {
          try {
            const bRes = await supabase
              .from('creator_medal_batches')
              .insert(bp)
              .select('id')
              .maybeSingle();
            if (!bRes.error) break;
            if (!isSchemaMismatchError(bRes.error)) break;
          } catch {
            break;
          }
        }
      }
    }
  }

  const lot: EventMedalLotRecord = {
    id: lotId,
    creatorId: profile.id,
    creatorName: profile.gamerTag,
    totalQty,
    remainingQty: totalQty,
    baseTotalLc,
    totalCostLc,
    savingsLc,
    eventScope,
    eventLabel: cleanLabel,
    status: 'active',
    items,
    sourceTable,
    packageSource,
    packageTier,
    maxPlayers,
    packagePriceUsd,
    creditedToCreator: false,
    createdAt: nowIso,
  };

  const currentLots = readLocalEventLots(profile.id);
  writeLocalEventLots(profile.id, [lot, ...currentLots]);

  return {
    ok: true,
    lot,
    newLinkCoins: nextBalance,
    message:
      packageSource === 'event_package_usd'
        ? `Lote incluido (${totalQty} medallas) guardado en tu Bolsa de Eventos. NO se acreditó en tu perfil/Refugio.`
        : isFounder
        ? `Lote extra de ${totalQty} medallas guardado en Bolsa de Eventos (0 LC · Fundador). No se acreditó en tu perfil.`
        : `Lote extra de ${totalQty} medallas guardado en Bolsa de Eventos por ${totalCostLc.toLocaleString(
            'es-ES'
          )} LC. No se acreditó en tu perfil.`,
  };
}

/**
 * Reasigna un lote a otro evento o lo marca como pospuesto conservando intacto
 * su saldo de medallas (remaining_qty).
 */
export async function reassignEventMedalLot(input: {
  profile: UserProfile;
  lot: EventMedalLotRecord;
  eventLabel: string;
  eventScope: MedalEventScope;
  status: EventMedalLotStatus;
}): Promise<{ ok: boolean; updatedLot?: EventMedalLotRecord; message: string }> {
  const { profile, lot, eventLabel, eventScope, status } = input;
  const isFounder = isStrictFounderAccount(profile);
  if (!isFounder && lot.creatorId !== profile.id) {
    return {
      ok: false,
      message: 'Solo el creador propietario o el Fundador pueden reasignar este lote.',
    };
  }

  const cleanLabel = eventLabel.trim() || lot.eventLabel;
  const nextStatus: EventMedalLotStatus =
    lot.remainingQty <= 0 ? 'exhausted' : status;
  const nowIso = new Date().toISOString();

  if (isSupabaseUuid(lot.id)) {
    const tableName =
      lot.sourceTable === 'event_medal_lots'
        ? 'event_medal_lots'
        : 'creator_medal_batches';
    const updateCandidates: Record<string, unknown>[] =
      tableName === 'event_medal_lots'
        ? [
            {
              event_label: cleanLabel,
              event_scope: eventScope,
              status: nextStatus,
              updated_at: nowIso,
            },
            {
              event_label: cleanLabel,
              event_scope: eventScope,
            },
          ]
        : [
            {
              event_label: cleanLabel,
              event_scope: eventScope,
            },
          ];

    for (const payload of updateCandidates) {
      try {
        const { error } = await supabase
          .from(tableName)
          .update(payload)
          .eq('id', lot.id);
        if (!error) break;
        if (!isSchemaMismatchError(error)) break;
      } catch {
        break;
      }
    }
  }

  const updatedLot: EventMedalLotRecord = {
    ...lot,
    eventLabel: cleanLabel,
    eventScope,
    status: nextStatus,
    updatedAt: nowIso,
  };

  const localLots = readLocalEventLots(profile.id);
  writeLocalEventLots(
    profile.id,
    localLots.map((l) => (l.id === lot.id ? updatedLot : l))
  );

  return {
    ok: true,
    updatedLot,
    message:
      nextStatus === 'postponed'
        ? `Lote reservado como "Pospuesto" con ${updatedLot.remainingQty} medalla(s) intactas para "${cleanLabel}".`
        : `Lote reasignado al evento "${cleanLabel}" con ${updatedLot.remainingQty} medalla(s) disponibles.`,
  };
}

/**
 * Reparte 1 medalla de un lote mixto EXCLUSIVAMENTE a otro participante mediante
 * el RPC `distribute_event_medal`.
 * Bloquea cualquier intento de auto-acreditación (creador -> creador) y captura
 * explícitamente el error `cannot_credit_to_creator`.
 */
export async function distributeEventMedalFromLot(input: {
  profile: UserProfile;
  lot: EventMedalLotRecord;
  medalSlug: string;
  recipientId: string;
  recipientName: string;
  catalog?: TacticalMedal[];
}): Promise<{
  ok: boolean;
  errorCode?: string;
  updatedLot?: EventMedalLotRecord;
  message: string;
}> {
  const {
    profile,
    lot,
    medalSlug,
    recipientId,
    recipientName,
    catalog = TACTICAL_MEDALS_CATALOG,
  } = input;

  const isFounder = isStrictFounderAccount(profile);
  if (!isFounder && lot.creatorId !== profile.id) {
    return {
      ok: false,
      message: 'Solo el creador propietario de este lote o el Fundador pueden repartir medallas.',
    };
  }

  // Bloqueo estricto en cliente: nunca permitir auto-acreditación
  if (
    !recipientId ||
    recipientId === profile.id ||
    recipientId === lot.creatorId
  ) {
    return {
      ok: false,
      errorCode: CANNOT_CREDIT_TO_CREATOR_CODE,
      message: CANNOT_CREDIT_TO_CREATOR_MESSAGE,
    };
  }

  const itemIndex = lot.items.findIndex(
    (it) => it.medalSlug.toLowerCase() === medalSlug.toLowerCase()
  );
  if (itemIndex === -1) {
    return {
      ok: false,
      message: 'La medalla seleccionada no pertenece a este lote.',
    };
  }

  const targetItem = lot.items[itemIndex];
  if (targetItem.remainingQty <= 0 || lot.remainingQty <= 0) {
    return {
      ok: false,
      message: `No quedan unidades disponibles de "${targetItem.medalName}" en este lote.`,
    };
  }

  const catalogMedal = findTacticalMedalBySlugOrId(targetItem.medalSlug, catalog);
  const resolvedMedalId = catalogMedal?.id ?? targetItem.medalId;

  let rpcSucceeded = false;
  let rpcMissing = false;

  if (isSupabaseUuid(recipientId) && isSupabaseUuid(lot.id)) {
    const rpcPayloads: Record<string, unknown>[] = [
      {
        p_lot_id: lot.id,
        p_medal_id: resolvedMedalId,
        p_medal_slug: targetItem.medalSlug,
        p_recipient_id: recipientId,
        p_event_label: lot.eventLabel,
      },
      {
        p_lot_id: lot.id,
        p_medal_slug: targetItem.medalSlug,
        p_recipient_id: recipientId,
      },
      {
        p_lot_id: lot.id,
        p_medal_id: resolvedMedalId,
        p_recipient_id: recipientId,
      },
    ];

    for (const args of rpcPayloads) {
      try {
        const { data, error } = await supabase.rpc('distribute_event_medal', args);

        if (isCannotCreditToCreatorError(error) || isCannotCreditToCreatorError(data)) {
          return {
            ok: false,
            errorCode: CANNOT_CREDIT_TO_CREATOR_CODE,
            message: CANNOT_CREDIT_TO_CREATOR_MESSAGE,
          };
        }

        if (
          data &&
          typeof data === 'object' &&
          (data as Record<string, unknown>).ok === false
        ) {
          const dErr = String(
            (data as Record<string, unknown>).error ??
              (data as Record<string, unknown>).code ??
              (data as Record<string, unknown>).message ??
              ''
          );
          if (/cannot_credit_to_creator/i.test(dErr)) {
            return {
              ok: false,
              errorCode: CANNOT_CREDIT_TO_CREATOR_CODE,
              message: CANNOT_CREDIT_TO_CREATOR_MESSAGE,
            };
          }
          return {
            ok: false,
            message: dErr || 'No se pudo entregar la medalla del lote.',
          };
        }

        if (!error) {
          rpcSucceeded = true;
          break;
        }

        // Si el RPC existe pero devolvió un error distinto a "función no existe", detenerse
        const errCode = String(error.code ?? '');
        const errMsg = String(error.message ?? '');
        const isMissingFn =
          errCode === 'PGRST202' ||
          errCode === '42883' ||
          /could not find the function|function .* does not exist/i.test(errMsg);
        if (!isMissingFn) {
          return {
            ok: false,
            message: errMsg || 'Error al ejecutar distribute_event_medal en Supabase.',
          };
        }
        rpcMissing = true;
      } catch (err) {
        if (isCannotCreditToCreatorError(err)) {
          return {
            ok: false,
            errorCode: CANNOT_CREDIT_TO_CREATOR_CODE,
            message: CANNOT_CREDIT_TO_CREATOR_MESSAGE,
          };
        }
        rpcMissing = true;
        break;
      }
    }
  } else {
    rpcMissing = true;
  }

  const nextItems = lot.items.map((it, idx) =>
    idx === itemIndex
      ? { ...it, remainingQty: Math.max(0, it.remainingQty - 1) }
      : it
  );
  const nextRemainingTotal = nextItems.reduce((s, it) => s + it.remainingQty, 0);
  const nextStatus: EventMedalLotStatus =
    nextRemainingTotal <= 0 ? 'exhausted' : lot.status;

  // Fallback seguro cuando el RPC distribute_event_medal aún no está desplegado:
  // solo se acredita al PARTICIPANTE externo (recipientId !== creatorId ya validado arriba).
  if (!rpcSucceeded && rpcMissing) {
    if (isSupabaseUuid(lot.id)) {
      const tableName =
        lot.sourceTable === 'event_medal_lots'
          ? 'event_medal_lots'
          : 'creator_medal_batches';
      const updPayload =
        tableName === 'event_medal_lots'
          ? {
              remaining_qty: nextRemainingTotal,
              status: nextStatus,
              items: nextItems.map((it) => ({
                medal_id: it.medalId,
                medal_slug: it.medalSlug,
                medal_name: it.medalName,
                qty: it.qty,
                remaining_qty: it.remainingQty,
                unit_base_lc: it.unitBaseLc,
                unit_discounted_lc: it.unitDiscountedLc,
              })),
            }
          : { remaining_qty: nextRemainingTotal };

      try {
        await supabase.from(tableName).update(updPayload).eq('id', lot.id);
      } catch {
        // continue cleanly with local update fallback
      }
    }

    const awardRecord: UserMedalRecord = {
      id: createUniqueMedalRecordId(targetItem.medalSlug),
      userId: recipientId,
      medalId: resolvedMedalId,
      medalSlug: targetItem.medalSlug,
      unlockMethod:
        isFounder && lot.creatorId !== profile.id
          ? 'founder_grant'
          : 'event_grant',
      unlockedAt: new Date().toISOString(),
      grantedBy: profile.id,
      grantedByName: profile.gamerTag,
      eventLabel: lot.eventLabel,
      coinsPaid: 0,
    };

    const inserted = await insertUserMedalRow(awardRecord);
    const finalRecord: UserMedalRecord = inserted.insertedId
      ? { ...awardRecord, id: inserted.insertedId }
      : awardRecord;
    saveLocalMedalRecord(finalRecord);
  }

  const updatedLot: EventMedalLotRecord = {
    ...lot,
    remainingQty: nextRemainingTotal,
    status: nextStatus,
    items: nextItems,
    updatedAt: new Date().toISOString(),
  };

  const localLots = readLocalEventLots(profile.id);
  writeLocalEventLots(
    profile.id,
    localLots.map((l) => (l.id === lot.id ? updatedLot : l))
  );

  if (isSupabaseUuid(recipientId)) {
    sendNotificationToRecipientsInSupabase({
      recipientIds: [recipientId],
      senderId: profile.id,
      type: 'gift',
      title: `¡Ganaste la medalla "${targetItem.medalName}"!`,
      message: `${profile.gamerTag} te entregó la medalla "${targetItem.medalName}" desde la Bolsa de Eventos "${lot.eventLabel}".`,
    }).catch(() => {});
  }

  return {
    ok: true,
    updatedLot,
    message: `Entregaste 1× "${targetItem.medalName}" a ${recipientName}. Restantes en el lote: ${nextRemainingTotal}.`,
  };
}

export interface MedalMeritProgress {
  current: number;
  target: number;
  unitLabel: string;
  eligible: boolean;
  /** true cuando proviene de la tabla real user_merit_progress en Supabase */
  fromDbProgress?: boolean;
}

export type MedalMeritProgressMap = Record<string, MedalMeritProgress>;

export const MERIT_UPDATED_EVENT = 'codlink:merit-updated';

export interface TrackMeritActionResult {
  ok: boolean;
  medalId: string;
  medalSlug?: string;
  medalName?: string;
  unlocked: boolean;
  awardsGranted: number;
  progress: number;
  target: number;
  totalOwned: number;
}

/**
 * Llama al RPC repetible de Supabase track_merit_action(p_medal_id, p_increment).
 * Cuando el usuario llega a la meta, Supabase otorga la medalla en user_medals con
 * fecha real, reinicia current_count a 0 y devuelve { unlocked, awards_granted,
 * progress, target, total_owned }.
 */
export async function trackMeritAction(
  pMedalId: string,
  pIncrement = 1
): Promise<TrackMeritActionResult> {
  const cleanId = String(pMedalId ?? '').trim();
  const safeIncrement = Math.max(1, Math.floor(Number(pIncrement) || 1));
  const matched = findTacticalMedalBySlugOrId(cleanId, TACTICAL_MEDALS_CATALOG);

  if (!cleanId) {
    return {
      ok: false,
      medalId: cleanId,
      unlocked: false,
      awardsGranted: 0,
      progress: 0,
      target: matched?.meritTarget ?? 10,
      totalOwned: 0,
    };
  }

  const candidateIds: string[] = [cleanId];
  if (matched?.slug && matched.slug.toLowerCase() !== cleanId.toLowerCase()) {
    candidateIds.push(matched.slug);
  }
  if (
    matched?.dbCode &&
    matched.dbCode.toLowerCase() !== cleanId.toLowerCase() &&
    !candidateIds.some((id) => id.toLowerCase() === matched.dbCode!.toLowerCase())
  ) {
    candidateIds.push(matched.dbCode);
  }

  let lastErrorMessage = '';

  try {
    for (let i = 0; i < candidateIds.length; i++) {
      const candidate = candidateIds[i];
      const { data, error } = await supabase.rpc('track_merit_action', {
        p_medal_id: candidate,
        p_increment: safeIncrement,
      });

      if (error || data == null) {
        lastErrorMessage = error?.message || 'Respuesta vacía del RPC track_merit_action';
        // Solo intentar alias alternativo si el error sugiere clave/medalla no encontrada
        const canRetryAlias =
          i < candidateIds.length - 1 &&
          (!error ||
            /not found|no exist|unknown|invalid|desconocid|encontr/i.test(
              error.message ?? ''
            ));
        if (canRetryAlias) {
          continue;
        }
        console.warn(
          `[COD LINK][trackMeritAction] Error al registrar progreso para "${candidate}":`,
          lastErrorMessage
        );
        return {
          ok: false,
          medalId: cleanId,
          medalSlug: matched?.slug,
          medalName: matched?.name,
          unlocked: false,
          awardsGranted: 0,
          progress: 0,
          target: matched?.meritTarget ?? 10,
          totalOwned: 0,
        };
      }

      const rawObj = (Array.isArray(data) ? data[0] : data) as
        | Record<string, unknown>
        | undefined;
      if (!rawObj) {
        lastErrorMessage = 'Objeto vacío devuelto por track_merit_action';
        continue;
      }

      const result: TrackMeritActionResult = {
        ok: true,
        medalId: candidate,
        medalSlug: matched?.slug,
        medalName: matched?.name,
        unlocked: Boolean(rawObj.unlocked ?? rawObj.awarded ?? false),
        awardsGranted: Math.max(
          0,
          Math.floor(Number(rawObj.awards_granted ?? rawObj.granted_count ?? 0) || 0)
        ),
        progress: Math.max(
          0,
          Math.floor(
            Number(
              rawObj.progress ??
                rawObj.current_count ??
                rawObj.new_count ??
                rawObj.count ??
                0
            ) || 0
          )
        ),
        target: Math.max(
          1,
          Math.floor(
            Number(
              rawObj.target ?? rawObj.target_count ?? matched?.meritTarget ?? 10
            ) || 10
          )
        ),
        totalOwned: Math.max(
          0,
          Math.floor(
            Number(
              rawObj.total_owned ?? rawObj.copies_count ?? rawObj.owned_count ?? 0
            ) || 0
          )
        ),
      };

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent<TrackMeritActionResult>(MERIT_UPDATED_EVENT, {
            detail: result,
          })
        );
      }

      return result;
    }

    if (lastErrorMessage) {
      console.warn(
        `[COD LINK][trackMeritAction] No se pudo incrementar mérito "${cleanId}":`,
        lastErrorMessage
      );
    }

    return {
      ok: false,
      medalId: cleanId,
      medalSlug: matched?.slug,
      medalName: matched?.name,
      unlocked: false,
      awardsGranted: 0,
      progress: 0,
      target: matched?.meritTarget ?? 10,
      totalOwned: 0,
    };
  } catch (err) {
    console.warn(
      `[COD LINK][trackMeritAction] Excepción para "${cleanId}":`,
      err
    );
    return {
      ok: false,
      medalId: cleanId,
      medalSlug: matched?.slug,
      medalName: matched?.name,
      unlocked: false,
      awardsGranted: 0,
      progress: 0,
      target: matched?.meritTarget ?? 10,
      totalOwned: 0,
    };
  }
}

/**
 * Lee directamente el progreso real desde user_merit_progress en Supabase.
 */
export async function fetchUserMeritProgressRows(
  userId: string,
  catalog: TacticalMedal[] = TACTICAL_MEDALS_CATALOG
): Promise<Record<string, { current: number; target: number }>> {
  const map: Record<string, { current: number; target: number }> = {};
  if (!isSupabaseUuid(userId)) return map;

  try {
    const { data, error } = await supabase
      .from('user_merit_progress')
      .select('*')
      .eq('user_id', userId)
      .limit(50);

    if (error || !Array.isArray(data)) return map;

    for (const row of data as Record<string, unknown>[]) {
      const ref = String(
        row.medal_id ?? row.medal_slug ?? row.medal_code ?? ''
      ).trim();
      if (!ref) continue;
      const found = findTacticalMedalBySlugOrId(ref, catalog);
      const key = (found?.slug ?? ref).toLowerCase();
      const current = Math.max(
        0,
        Math.floor(
          Number(
            row.current_count ??
              row.progress ??
              row.actions_count ??
              row.count ??
              0
          ) || 0
        )
      );
      const target = Math.max(
        1,
        Math.floor(
          Number(row.target_count ?? row.target ?? found?.meritTarget ?? 10) || 10
        )
      );
      map[key] = { current, target };
    }
  } catch {
    // silent fallback
  }

  return map;
}

export interface MeritEvaluationHints {
  isOwnProfile?: boolean;
  role?: string;
  isVip?: boolean;
  isCreator?: boolean;
  isFounder?: boolean;
  loadoutsCount?: number;
  victoriesCount?: number;
  mvpCount?: number;
  leadsSquadCount?: number;
  friendsCount?: number;
  favoriteWeaponsCount?: number;
  ownedMeritSlugs?: Set<string>;
}

function classifyRoleSlug(roleRaw?: string): string | null {
  const role = String(roleRaw ?? '').trim().toLowerCase();
  if (!role) return null;
  if (role.includes('sniper')) return 'rol-sniper';
  if (role.includes('rusher')) return 'rol-rusher';
  if (role.includes('support') || role.includes('soporte')) return 'rol-soporte';
  if (role.includes('slayer') || role.includes('asalto')) return 'rol-asalto-slayer';
  if (role.includes('recon')) return 'rol-recon';
  return null;
}

/**
 * Evalúa el progreso real de constancia (10 a 30 acciones) para las 16 medallas
 * consultando únicamente conteos de actividad en Supabase (sin exponer saldos LC).
 */
export async function fetchUserMeritProgress(
  userId: string,
  catalog: TacticalMedal[] = TACTICAL_MEDALS_CATALOG,
  hints: MeritEvaluationHints = {}
): Promise<MedalMeritProgressMap> {
  const counts = {
    loadouts: Math.max(0, hints.loadoutsCount ?? 0),
    victories: Math.max(0, hints.victoriesCount ?? 0),
    mvp: Math.max(0, hints.mvpCount ?? 0),
    squadsLed: Math.max(0, hints.leadsSquadCount ?? 0),
    creatorContribs: 0,
    maxGiftsSameFriend: 0,
    totalPurchasesOrGifts: 0,
    wheelSpins: 0,
    reactionsReceived: 0,
    favoriteWeapons: Math.max(0, hints.favoriteWeaponsCount ?? 0),
    totalPosts: Math.max(0, (hints.loadoutsCount ?? 0) + (hints.victoriesCount ?? 0)),
  };

  if (isSupabaseUuid(userId)) {
    const tasks = await Promise.allSettled([
      // 1. Publicaciones (Armería, Muro de Victoria, MVP, total)
      supabase
        .from('posts')
        .select('id, category, victory_meta')
        .eq('author_id', userId)
        .limit(500),
      // 2. Escuadras lideradas
      supabase
        .from('squads')
        .select('id', { count: 'exact', head: true })
        .eq('leader_id', userId),
      // 3. Videos de creador
      supabase
        .from('creator_videos')
        .select('id', { count: 'exact', head: true })
        .eq('creator_id', userId),
      // 4. Eventos de creador
      supabase
        .from('creator_events')
        .select('id', { count: 'exact', head: true })
        .eq('creator_id', userId),
      // 5. Regalos enviados (para Mejor Amigo: mismo jugador, y Mejor Comprador: total)
      supabase
        .from('gift_logs')
        .select('receiver_id, recipient_id, sender_id, is_free')
        .eq('sender_id', userId)
        .limit(500),
      // 6. Giros de Ruleta Táctica (Suerte)
      supabase
        .from('wheel_history')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId),
      // 7. Solo en perfil propio: transacciones completadas (sin exponer saldos de terceros)
      hints.isOwnProfile
        ? supabase
            .from('wallet_transactions')
            .select('id, status')
            .eq('user_id', userId)
            .limit(300)
        : Promise.resolve({ data: null, error: null }),
    ]);

    // Posts + reacciones recibidas
    const postsResult = tasks[0];
    if (
      postsResult.status === 'fulfilled' &&
      !postsResult.value.error &&
      Array.isArray(postsResult.value.data)
    ) {
      const rows = postsResult.value.data as Record<string, unknown>[];
      let loadoutsDb = 0;
      let victoriesDb = 0;
      let mvpDb = 0;
      const postIds: string[] = [];

      for (const row of rows) {
        if (row.id) postIds.push(String(row.id));
        const cat = String(row.category ?? '').toLowerCase();
        if (cat.includes('armer')) loadoutsDb += 1;
        if (cat.includes('victoria') || cat.includes('muro')) victoriesDb += 1;
        const meta = row.victory_meta as Record<string, unknown> | null;
        if (meta && (meta.isMvp === true || meta.is_mvp === true)) {
          mvpDb += 1;
        }
      }

      counts.loadouts = Math.max(counts.loadouts, loadoutsDb);
      counts.victories = Math.max(counts.victories, victoriesDb);
      counts.mvp = Math.max(counts.mvp, mvpDb);
      counts.totalPosts = Math.max(counts.totalPosts, rows.length);

      // Contar reconocimientos / reacciones recibidas en posts propios
      if (postIds.length > 0) {
        const slicedIds = postIds.slice(0, 120);
        try {
          const rxRes = await supabase
            .from('post_reactions')
            .select('id', { count: 'exact', head: true })
            .in('post_id', slicedIds);
          if (!rxRes.error && typeof rxRes.count === 'number') {
            counts.reactionsReceived = Math.max(
              counts.reactionsReceived,
              rxRes.count
            );
          } else {
            const lkRes = await supabase
              .from('post_likes')
              .select('id', { count: 'exact', head: true })
              .in('post_id', slicedIds);
            if (!lkRes.error && typeof lkRes.count === 'number') {
              counts.reactionsReceived = Math.max(
                counts.reactionsReceived,
                lkRes.count
              );
            }
          }
        } catch {
          // silent fallback
        }
      }
    }

    // Escuadras lideradas
    const squadResult = tasks[1];
    if (
      squadResult.status === 'fulfilled' &&
      !squadResult.value.error &&
      typeof squadResult.value.count === 'number'
    ) {
      counts.squadsLed = Math.max(counts.squadsLed, squadResult.value.count);
    }

    // Aportes de creador
    let videosCount = 0;
    let eventsCount = 0;
    const vidResult = tasks[2];
    if (
      vidResult.status === 'fulfilled' &&
      !vidResult.value.error &&
      typeof vidResult.value.count === 'number'
    ) {
      videosCount = vidResult.value.count;
    }
    const evResult = tasks[3];
    if (
      evResult.status === 'fulfilled' &&
      !evResult.value.error &&
      typeof evResult.value.count === 'number'
    ) {
      eventsCount = evResult.value.count;
    }
    counts.creatorContribs = videosCount + eventsCount + counts.totalPosts;

    // Regalos enviados
    const giftsResult = tasks[4];
    if (
      giftsResult.status === 'fulfilled' &&
      !giftsResult.value.error &&
      Array.isArray(giftsResult.value.data)
    ) {
      const perFriend = new Map<string, number>();
      let paidOrSentCount = 0;
      for (const row of giftsResult.value.data as Record<string, unknown>[]) {
        const isFree = row.is_free === true;
        if (!isFree) paidOrSentCount += 1;
        const recipient = String(row.receiver_id ?? row.recipient_id ?? '').trim();
        if (recipient && recipient !== userId) {
          const next = (perFriend.get(recipient) ?? 0) + 1;
          perFriend.set(recipient, next);
          if (next > counts.maxGiftsSameFriend) {
            counts.maxGiftsSameFriend = next;
          }
        }
      }
      counts.totalPurchasesOrGifts = Math.max(
        counts.totalPurchasesOrGifts,
        paidOrSentCount
      );
    }

    // Giros de Ruleta Táctica
    const wheelResult = tasks[5];
    if (
      wheelResult.status === 'fulfilled' &&
      !wheelResult.value.error &&
      typeof wheelResult.value.count === 'number'
    ) {
      counts.wheelSpins = Math.max(counts.wheelSpins, wheelResult.value.count);
    }

    // Transacciones completadas (solo perfil propio)
    const txResult = tasks[6];
    if (
      txResult.status === 'fulfilled' &&
      txResult.value &&
      !txResult.value.error &&
      Array.isArray(txResult.value.data)
    ) {
      const approvedTx = (txResult.value.data as Record<string, unknown>[]).filter(
        (r) => {
          const st = String(r.status ?? '').toLowerCase();
          return !st || st === 'approved' || st === 'completed' || st === 'aprobada';
        }
      ).length;
      counts.totalPurchasesOrGifts = Math.max(
        counts.totalPurchasesOrGifts,
        approvedTx
      );
    }
  }

  // Asegurar que favoritos al menos considere las clases en Armería
  counts.favoriteWeapons = Math.max(counts.favoriteWeapons, counts.loadouts);
  const vipActions = hints.isVip || hints.isFounder
    ? counts.totalPurchasesOrGifts + counts.wheelSpins + counts.loadouts + counts.victories
    : 0;
  const activeRoleSlug = classifyRoleSlug(hints.role);
  const roleMatchesCount = counts.victories + counts.loadouts;

  const progressMap: MedalMeritProgressMap = {};
  for (const medal of catalog) {
    const target = Math.max(1, medal.meritTarget || 10);
    let current = 0;

    switch (medal.slug) {
      case 'armero':
        current = counts.loadouts;
        break;
      case 'lider-de-escuadra':
        current = counts.squadsLed;
        break;
      case 'muro-de-victoria':
        current = counts.victories;
        break;
      case 'creadores':
        current = counts.creatorContribs;
        break;
      case 'mejor-amigo':
        current = counts.maxGiftsSameFriend;
        break;
      case 'mejor-comprador':
        current = counts.totalPurchasesOrGifts;
        break;
      case 'suerte':
        current = counts.wheelSpins;
        break;
      case 'vip':
        current = vipActions;
        break;
      case 'respeto':
        current = counts.reactionsReceived;
        break;
      case 'mejor-jugador-mvp':
        current = counts.mvp;
        break;
      case 'armas-favoritas':
        current = counts.favoriteWeapons;
        break;
      case 'rol-sniper':
      case 'rol-rusher':
      case 'rol-soporte':
      case 'rol-asalto-slayer':
      case 'rol-recon':
        current = activeRoleSlug === medal.slug ? roleMatchesCount : 0;
        break;
      default:
        current = 0;
    }

    progressMap[medal.slug.toLowerCase()] = {
      current,
      target,
      unitLabel: medal.meritUnitLabel || 'acciones',
      eligible: current >= target,
      fromDbProgress: false,
    };
  }

  // Priorizar los valores autoritativos de user_merit_progress (que se reinician a 0 tras otorgar x1, x2, x3...)
  // Si user_merit_progress está en 0 pero el usuario NO ha obtenido todavía la medalla por mérito y sí hay
  // actividad histórica real (ej. giros en wheel_history para "Suerte"), mostrar el conteo de ciclo real.
  if (isSupabaseUuid(userId)) {
    const dbProgressMap = await fetchUserMeritProgressRows(userId, catalog);
    const ownedMerit = hints.ownedMeritSlugs;
    for (const [slugKey, dbEntry] of Object.entries(dbProgressMap)) {
      const prev = progressMap[slugKey];
      const medal = catalog.find((m) => m.slug.toLowerCase() === slugKey);
      const hasMeritCopy = Boolean(ownedMerit?.has(slugKey));
      const useFallbackHistorical =
        dbEntry.current === 0 &&
        !hasMeritCopy &&
        (prev?.current ?? 0) > 0 &&
        slugKey === 'suerte';

      const safeTarget = Math.max(1, dbEntry.target || medal?.meritTarget || 30);
      const effectiveCurrent = useFallbackHistorical
        ? prev!.current >= safeTarget && !hasMeritCopy
          ? safeTarget
          : prev!.current % safeTarget
        : dbEntry.current;

      progressMap[slugKey] = {
        current: effectiveCurrent,
        target: dbEntry.target,
        unitLabel: prev?.unitLabel ?? medal?.meritUnitLabel ?? 'acciones',
        eligible: effectiveCurrent >= dbEntry.target,
        fromDbProgress: !useFallbackHistorical,
      };
    }
  }

  return progressMap;
}

/**
 * Evalúa automáticamente el progreso del usuario propio y otorga las medallas
 * de mérito que alcanzaron su umbral (evitando duplicados por el mismo trigger).
 */
export async function evaluateAndAutoUnlockMerits(input: {
  userId: string;
  catalog: TacticalMedal[];
  existingMedals: UserMedalRecord[];
  progressMap: MedalMeritProgressMap;
}): Promise<UserMedalRecord[]> {
  const { userId, catalog, existingMedals, progressMap } = input;
  if (!userId) return [];

  const unlocked: UserMedalRecord[] = [];
  const runningList = [...existingMedals];

  for (const medal of catalog) {
    const slugLower = medal.slug.toLowerCase();
    const prog = progressMap[slugLower];
    // Si esta medalla ya usa el RPC repetible user_merit_progress, no interferir localmente
    if (!prog || !prog.eligible || prog.fromDbProgress) continue;

    const alreadyMeritUnlocked = runningList.some(
      (m) =>
        m.medalSlug.toLowerCase() === slugLower && m.unlockMethod === 'merit'
    );
    if (alreadyMeritUnlocked) continue;

    const res = await unlockMedalByMerit({
      userId,
      medal,
      existingMedals: runningList,
    });
    if (res.ok && res.record && !res.alreadyUnlocked) {
      unlocked.push(res.record);
      runningList.push(res.record);
    }
  }

  return unlocked;
}

