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

const LOCAL_USER_MEDALS_PREFIX = 'codlink_user_medals_v1_';
const LOCAL_BATCHES_PREFIX = 'codlink_creator_medal_batches_v1_';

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
            ? Math.max(MIN_MEDAL_LC_PRICE, Math.round(priceCandidate))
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
  const localRecords = readLocalUserMedals(userId);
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
  const current = readLocalUserMedals(record.userId);
  const existsById = current.some((r) => r.id === record.id);
  const next = existsById ? current : [record, ...current];
  writeLocalUserMedals(record.userId, next);
  return next;
}

/**
 * Desbloqueo gratuito por mérito al cumplir la tarea correspondiente.
 */
export async function unlockMedalByMerit(input: {
  userId: string;
  medal: TacticalMedal;
  existingMedals: UserMedalRecord[];
}): Promise<{ ok: boolean; record?: UserMedalRecord; message: string }> {
  const { userId, medal, existingMedals } = input;
  if (existingMedals.some((m) => m.medalSlug === medal.slug)) {
    return {
      ok: true,
      message: `Ya tienes la medalla "${medal.name}" desbloqueada.`,
    };
  }

  const record: UserMedalRecord = {
    id: createUniqueMedalRecordId(medal.slug),
    userId,
    medalId: medal.id,
    medalSlug: medal.slug,
    unlockMethod: 'merit',
    unlockedAt: new Date().toISOString(),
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
    message: `¡Medalla "${medal.name}" desbloqueada gratis por mérito!`,
  };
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
