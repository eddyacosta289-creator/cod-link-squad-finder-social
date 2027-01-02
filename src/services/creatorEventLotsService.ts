import { supabase } from '../lib/supabase';
import {
  CreatorEventParticipantRecord,
  OtherPlayerProfile,
  PurchaseRequestRecord,
  UserProfile,
} from '../types/codlink';
import {
  BundleSpec,
  addVouchersLocally,
  creditWheelTicketsForUser,
  getBundleSpecById,
  syncVouchersDeltaToSupabase,
} from './bundleFulfillmentService';
import { sendDirectMessageInSupabase } from './directMessagesService';
import { isSupabaseUuid } from './progressionService';
import {
  FOUNDER_GAMER_TAG,
  isStrictFounderAccount,
} from './sessionService';
import { sendNotificationToRecipientsInSupabase } from './tacticalSquadService';
import { verifyCurrentSessionIsStrictFounder } from './walletService';

export type CreatorEventLotId = 'combo-lote-1' | 'combo-lote-2' | 'combo-lote-3';

export interface CreatorEventLotCatalogItem {
  bundleId: CreatorEventLotId;
  packageId: string;
  label: string;
  shortLabel: string;
  originalUsdPrice: number;
  creatorUsdPrice: number;
  discountPercent: 20;
  coins: number;
  tacticalPicks: number;
  vipPicks: number;
  wheelTickets: number;
  medals: number;
  accentColor: string;
}

export const CREATOR_EVENT_LOT_PACKAGE_PREFIX = 'creator_event_lot:';
export const CREATOR_EVENT_LOT_BAG_UPDATED_EVENT =
  'codlink:creator-event-lot-bag-updated';
export const CREATOR_EVENT_LOT_DISTRIBUTIONS_UPDATED_EVENT =
  'codlink:creator-event-lot-distributions-updated';

const LOCAL_BAG_PREFIX = 'codlink_creator_event_lot_bag_v1_';
const LOCAL_APPROVED_REQS_KEY = 'codlink_creator_event_lot_approved_reqs_v1';
const LOCAL_DISTRIBUTIONS_KEY = 'codlink_creator_event_lot_distributions_v1';

export const CREATOR_EVENT_LOT_CATALOG: CreatorEventLotCatalogItem[] = [
  {
    bundleId: 'combo-lote-1',
    packageId: `${CREATOR_EVENT_LOT_PACKAGE_PREFIX}combo-lote-1`,
    label: 'Lote 1 Evento',
    shortLabel: 'Lote 1',
    originalUsdPrice: 10.5,
    creatorUsdPrice: 8.4,
    discountPercent: 20,
    coins: 850,
    tacticalPicks: 3,
    vipPicks: 2,
    wheelTickets: 3,
    medals: 0,
    accentColor: '#38BDF8',
  },
  {
    bundleId: 'combo-lote-2',
    packageId: `${CREATOR_EVENT_LOT_PACKAGE_PREFIX}combo-lote-2`,
    label: 'Lote 2 Evento',
    shortLabel: 'Lote 2',
    originalUsdPrice: 18.5,
    creatorUsdPrice: 14.8,
    discountPercent: 20,
    coins: 1700,
    tacticalPicks: 5,
    vipPicks: 3,
    wheelTickets: 5,
    medals: 0,
    accentColor: '#E2A43B',
  },
  {
    bundleId: 'combo-lote-3',
    packageId: `${CREATOR_EVENT_LOT_PACKAGE_PREFIX}combo-lote-3`,
    label: 'Lote 3 Evento',
    shortLabel: 'Lote 3',
    originalUsdPrice: 35.0,
    creatorUsdPrice: 28.0,
    discountPercent: 20,
    coins: 2700,
    tacticalPicks: 7,
    vipPicks: 5,
    wheelTickets: 7,
    medals: 3,
    accentColor: '#F5C451',
  },
];

export interface CreatorEventLotBag {
  creatorId: string;
  'combo-lote-1': number;
  'combo-lote-2': number;
  'combo-lote-3': number;
  updatedAt: string;
}

export interface CreatorEventLotDistribution {
  id: string;
  event_id: string;
  event_title: string;
  creator_id: string;
  creator_tag: string;
  winner_id: string;
  winner_tag: string;
  lote_tipo: CreatorEventLotId;
  lote_label: string;
  precio_creador: number;
  coins_amount: number;
  wheel_tickets: number;
  medals_granted: number;
  tactical_picks: number;
  vip_picks: number;
  estado: 'entregado' | 'pendiente_acreditacion_lc' | 'error';
  detail?: string;
  created_at: string;
}

export interface SupportTicketPrefill {
  category: 'purchase_bundle' | 'missing_gift' | 'app_bug' | 'audio_video' | 'other';
  description: string;
  eventId?: string;
  distributionId?: string;
}

export function canUseCreatorEventLots(profile?: UserProfile | null): boolean {
  if (!profile) return false;
  return (
    isStrictFounderAccount(profile) ||
    Boolean(profile.isVerifiedCreator || profile.isCreator)
  );
}

export function getCreatorEventLotById(
  rawId?: string | null
): CreatorEventLotCatalogItem | null {
  const clean = (rawId ?? '').trim().toLowerCase();
  const normalized = clean.startsWith(CREATOR_EVENT_LOT_PACKAGE_PREFIX)
    ? clean.slice(CREATOR_EVENT_LOT_PACKAGE_PREFIX.length)
    : clean;
  return (
    CREATOR_EVENT_LOT_CATALOG.find((item) => item.bundleId === normalized) ?? null
  );
}

export function isCreatorEventLotRequest(
  req?: Pick<PurchaseRequestRecord, 'requestType' | 'packageId' | 'packageName'> | null
): boolean {
  if (!req) return false;
  if (req.requestType === 'creator_event_lot') return true;
  if ((req.packageId ?? '').toLowerCase().startsWith(CREATOR_EVENT_LOT_PACKAGE_PREFIX)) {
    return true;
  }
  return false;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function emitEvent(name: string, detail?: unknown): void {
  try {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent(name, { detail }));
  } catch {
    // ignore
  }
}

function emptyBag(creatorId: string): CreatorEventLotBag {
  return {
    creatorId,
    'combo-lote-1': 0,
    'combo-lote-2': 0,
    'combo-lote-3': 0,
    updatedAt: new Date().toISOString(),
  };
}

export function getCreatorEventLotBag(creatorId: string): CreatorEventLotBag {
  const cleanId = (creatorId ?? '').trim();
  if (!cleanId) return emptyBag('');
  const stored = readJson<Partial<CreatorEventLotBag> | null>(
    `${LOCAL_BAG_PREFIX}${cleanId}`,
    null
  );
  if (!stored) return emptyBag(cleanId);
  return {
    creatorId: cleanId,
    'combo-lote-1': Math.max(0, Math.floor(Number(stored['combo-lote-1'] ?? 0) || 0)),
    'combo-lote-2': Math.max(0, Math.floor(Number(stored['combo-lote-2'] ?? 0) || 0)),
    'combo-lote-3': Math.max(0, Math.floor(Number(stored['combo-lote-3'] ?? 0) || 0)),
    updatedAt:
      typeof stored.updatedAt === 'string' && stored.updatedAt
        ? stored.updatedAt
        : new Date().toISOString(),
  };
}

function saveCreatorEventLotBag(bag: CreatorEventLotBag): void {
  const normalized: CreatorEventLotBag = {
    creatorId: bag.creatorId,
    'combo-lote-1': Math.max(0, Math.floor(Number(bag['combo-lote-1'] ?? 0) || 0)),
    'combo-lote-2': Math.max(0, Math.floor(Number(bag['combo-lote-2'] ?? 0) || 0)),
    'combo-lote-3': Math.max(0, Math.floor(Number(bag['combo-lote-3'] ?? 0) || 0)),
    updatedAt: new Date().toISOString(),
  };
  writeJson(`${LOCAL_BAG_PREFIX}${normalized.creatorId}`, normalized);
  emitEvent(CREATOR_EVENT_LOT_BAG_UPDATED_EVENT, normalized);
}

function isApprovedReqTracked(requestId: string): boolean {
  const ids = readJson<string[]>(LOCAL_APPROVED_REQS_KEY, []);
  return Array.isArray(ids) && ids.includes(requestId);
}

function markApprovedReqTracked(requestId: string): void {
  const ids = readJson<string[]>(LOCAL_APPROVED_REQS_KEY, []);
  const next = Array.from(
    new Set([...(Array.isArray(ids) ? ids : []), requestId])
  ).slice(-400);
  writeJson(LOCAL_APPROVED_REQS_KEY, next);
}

/**
 * Sincroniza la Bolsa de Lotes de Eventos del creador con public.event_medal_lots
 * y mantiene compatibilidad con el respaldo local si las filas aún no están en BD.
 */
export async function refreshCreatorEventLotBag(
  creatorId: string
): Promise<CreatorEventLotBag> {
  const cleanId = (creatorId ?? '').trim();
  const local = getCreatorEventLotBag(cleanId);
  if (!cleanId || !isSupabaseUuid(cleanId)) return local;

  try {
    const { data, error } = await supabase
      .from('event_medal_lots')
      .select('*')
      .eq('creator_id', cleanId)
      .like('medal_slug', `${CREATOR_EVENT_LOT_PACKAGE_PREFIX}%`);

    if (!error && Array.isArray(data) && data.length > 0) {
      const counts: Record<CreatorEventLotId, number> = {
        'combo-lote-1': 0,
        'combo-lote-2': 0,
        'combo-lote-3': 0,
      };
      for (const raw of data) {
        const row = raw as Record<string, unknown>;
        const lotItem = getCreatorEventLotById(String(row.medal_slug ?? ''));
        if (!lotItem) continue;
        const qty = Math.max(
          0,
          Math.floor(Number(row.remaining_qty ?? row.remaining ?? 0) || 0)
        );
        counts[lotItem.bundleId] += qty;
      }
      const synced: CreatorEventLotBag = {
        creatorId: cleanId,
        'combo-lote-1': counts['combo-lote-1'],
        'combo-lote-2': counts['combo-lote-2'],
        'combo-lote-3': counts['combo-lote-3'],
        updatedAt: new Date().toISOString(),
      };
      saveCreatorEventLotBag(synced);
      return synced;
    }
  } catch {
    // fallback to local bag state
  }

  return local;
}

/**
 * Al aprobar el Fundador una compra de tipo `creator_event_lot`, suma +1 lote
 * EXCLUSIVAMENTE a la Bolsa de Lotes de Eventos del creador (NO al inventario personal).
 */
export async function addLotToCreatorBagOnApproval(params: {
  founderProfile: UserProfile;
  request: PurchaseRequestRecord;
}): Promise<{ ok: boolean; lot?: CreatorEventLotCatalogItem; message: string }> {
  const { founderProfile, request } = params;
  const founderCheck = await verifyCurrentSessionIsStrictFounder(founderProfile);
  if (!founderCheck.ok || !founderCheck.userId) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Solo el Director Fundador puede aprobar lotes para creadores.',
    };
  }

  const lotItem = getCreatorEventLotById(request.packageId);
  if (!lotItem) {
    return {
      ok: false,
      message: 'No se pudo identificar el tipo de lote de evento en esta solicitud.',
    };
  }

  if (isApprovedReqTracked(request.id)) {
    return {
      ok: true,
      lot: lotItem,
      message: `${lotItem.label} ya fue agregado previamente a la Bolsa de Eventos de ${request.gamerTag}.`,
    };
  }

  // 1) Intentar registrar el lote en public.event_medal_lots (NO personal)
  if (isSupabaseUuid(request.userId)) {
    try {
      await supabase.from('event_medal_lots').insert({
        creator_id: request.userId,
        medal_slug: lotItem.packageId,
        medal_name: `${lotItem.label} (20% OFF)`,
        event_label: `Bolsa de Lotes · Solicitud ${request.id.slice(0, 8)}`,
        purchased_qty: 1,
        remaining_qty: 1,
        unit_price_lc: 0,
        total_paid_lc: 0,
        payment_method: 'creator_event_lot',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Fallback local bag remains authoritative if table schema differs
    }
  }

  // 2) Sumar +1 a la Bolsa de Lotes del creador
  const currentBag = getCreatorEventLotBag(request.userId);
  const nextBag: CreatorEventLotBag = {
    ...currentBag,
    [lotItem.bundleId]: currentBag[lotItem.bundleId] + 1,
    updatedAt: new Date().toISOString(),
  };
  saveCreatorEventLotBag(nextBag);
  markApprovedReqTracked(request.id);

  // 3) Notificación prioritaria (campanita + DM) al creador
  if (request.userId !== founderCheck.userId && isSupabaseUuid(request.userId)) {
    const title = `⚡ ¡${lotItem.label} agregado a tu Bolsa de Eventos!`;
    const body = `${FOUNDER_GAMER_TAG} aprobó tu compra de ${lotItem.label} ($${lotItem.creatorUsdPrice.toFixed(
      2
    )} USD · 20% OFF). Ya tienes ${nextBag[lotItem.bundleId]} disponible(s) en "Sortear / Entregar Lotes" dentro de Zona Creadores. No se sumó a tu inventario personal.`;

    sendNotificationToRecipientsInSupabase({
      recipientIds: [request.userId],
      senderId: founderCheck.userId,
      type: 'purchase_status',
      title,
      message: body,
    }).catch(() => {});

    sendDirectMessageInSupabase({
      receiverId: request.userId,
      currentUser: founderProfile,
      playersById: {},
      content: `⚡ [BOLSA DE LOTES DE EVENTOS · APROBADO]\n${body}`,
    }).catch(() => {});
  }

  return {
    ok: true,
    lot: lotItem,
    message: `Compra aprobada: se agregó +1 ${lotItem.label} a la Bolsa de Lotes de Eventos de ${request.gamerTag} (sin acreditarse a su inventario personal).`,
  };
}

/**
 * Carga participantes reales de un evento desde public.creator_event_participants
 * cruzando con public.profiles (`id`, `username`, `avatar_url`, `cod_uid`).
 */
export async function fetchEventParticipantsForDraw(
  eventId: string,
  fallbackParticipants: CreatorEventParticipantRecord[] = []
): Promise<CreatorEventParticipantRecord[]> {
  if (!eventId || !isSupabaseUuid(eventId)) return fallbackParticipants;

  try {
    const { data, error } = await supabase
      .from('creator_event_participants')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at', { ascending: true });

    if (error || !Array.isArray(data) || data.length === 0) {
      return fallbackParticipants;
    }

    const userIds = Array.from(
      new Set(
        data
          .map((row) => String((row as Record<string, unknown>).user_id ?? '').trim())
          .filter((id) => isSupabaseUuid(id))
      )
    );

    const profileMap = new Map<
      string,
      { username: string; avatar_url?: string; cod_uid?: string }
    >();
    if (userIds.length > 0) {
      const profRes = await supabase
        .from('profiles')
        .select('id, username, avatar_url, cod_uid')
        .in('id', userIds);
      if (!profRes.error && Array.isArray(profRes.data)) {
        for (const p of profRes.data) {
          const pr = p as Record<string, unknown>;
          profileMap.set(String(pr.id), {
            username: String(pr.username ?? '').trim() || 'Operador',
            avatar_url:
              typeof pr.avatar_url === 'string' ? pr.avatar_url : undefined,
            cod_uid: typeof pr.cod_uid === 'string' ? pr.cod_uid : undefined,
          });
        }
      }
    }

    return data.map((raw): CreatorEventParticipantRecord => {
      const r = raw as Record<string, unknown>;
      const uid = String(r.user_id ?? '').trim();
      const prof = profileMap.get(uid);
      const rawStatus = String(r.payment_status ?? '').trim().toLowerCase();
      const paymentStatus: CreatorEventParticipantRecord['paymentStatus'] =
        rawStatus === 'confirmed'
          ? 'confirmed'
          : rawStatus === 'rejected'
          ? 'rejected'
          : 'pending';
      const joinedIso =
        typeof r.created_at === 'string'
          ? r.created_at
          : new Date().toISOString();
      return {
        id: String(r.id ?? `${eventId}-${uid}`),
        eventId,
        userId: uid,
        gamerTag:
          prof?.username ||
          String(r.gamer_tag ?? r.username ?? 'Operador').trim() ||
          'Operador',
        avatarUrl:
          prof?.avatar_url ||
          (typeof r.avatar_url === 'string' ? r.avatar_url : ''),
        role: 'Flex',
        isVip: false,
        isFounder: false,
        isVerifiedCreator: false,
        squadName:
          typeof r.squad_name === 'string' ? r.squad_name : undefined,
        paymentRef:
          typeof r.payment_ref === 'string' ? r.payment_ref : undefined,
        paymentStatus,
        joinedAt: joinedIso,
        joinedAtLabel: new Date(joinedIso).toLocaleDateString('es-ES', {
          day: '2-digit',
          month: 'short',
        }),
      };
    });
  } catch {
    return fallbackParticipants;
  }
}

function readLocalDistributions(): CreatorEventLotDistribution[] {
  const rows = readJson<CreatorEventLotDistribution[]>(LOCAL_DISTRIBUTIONS_KEY, []);
  return Array.isArray(rows) ? rows : [];
}

function appendLocalDistribution(entry: CreatorEventLotDistribution): void {
  const current = readLocalDistributions();
  const next = [entry, ...current.filter((d) => d.id !== entry.id)].slice(0, 200);
  writeJson(LOCAL_DISTRIBUTIONS_KEY, next);
  emitEvent(CREATOR_EVENT_LOT_DISTRIBUTIONS_UPDATED_EVENT, next);
}

export async function fetchCreatorEventLotDistributions(
  creatorId?: string
): Promise<CreatorEventLotDistribution[]> {
  const local = readLocalDistributions().filter(
    (d) => !creatorId || d.creator_id === creatorId
  );

  try {
    let query = supabase
      .from('event_medal_distributions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(60);
    if (creatorId && isSupabaseUuid(creatorId)) {
      query = query.eq('creator_id', creatorId);
    }
    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      const dbRows: CreatorEventLotDistribution[] = data
        .map((raw) => {
          const r = raw as Record<string, unknown>;
          const loteIdRaw = String(r.lote_tipo ?? r.medal_slug ?? '').trim();
          const lotItem = getCreatorEventLotById(loteIdRaw);
          if (!lotItem && !loteIdRaw.includes('lote')) return null;
          return {
            id: String(r.id ?? ''),
            event_id: String(r.event_id ?? ''),
            event_title: String(r.event_title ?? r.event_label ?? 'Evento'),
            creator_id: String(r.creator_id ?? ''),
            creator_tag: String(r.creator_tag ?? 'Creador'),
            winner_id: String(r.winner_id ?? r.recipient_id ?? ''),
            winner_tag: String(r.winner_tag ?? r.recipient_name ?? 'Ganador'),
            lote_tipo: (lotItem?.bundleId ?? 'combo-lote-1') as CreatorEventLotId,
            lote_label: lotItem?.label ?? loteIdRaw,
            precio_creador:
              Number(r.precio_creador ?? lotItem?.creatorUsdPrice ?? 0) || 0,
            coins_amount: Number(r.coins_amount ?? lotItem?.coins ?? 0) || 0,
            wheel_tickets:
              Number(r.wheel_tickets ?? lotItem?.wheelTickets ?? 0) || 0,
            medals_granted: Number(r.medals_granted ?? lotItem?.medals ?? 0) || 0,
            tactical_picks:
              Number(r.tactical_picks ?? lotItem?.tacticalPicks ?? 0) || 0,
            vip_picks: Number(r.vip_picks ?? lotItem?.vipPicks ?? 0) || 0,
            estado:
              (r.estado as CreatorEventLotDistribution['estado']) || 'entregado',
            detail: typeof r.detail === 'string' ? r.detail : undefined,
            created_at: String(r.created_at ?? new Date().toISOString()),
          } as CreatorEventLotDistribution;
        })
        .filter((item): item is CreatorEventLotDistribution => Boolean(item));

      const byId = new Map<string, CreatorEventLotDistribution>();
      for (const row of dbRows) byId.set(row.id, row);
      for (const row of local) {
        if (!byId.has(row.id)) byId.set(row.id, row);
      }
      return Array.from(byId.values()).sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
      );
    }
  } catch {
    // fallback to local list
  }

  return local.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

async function decrementOneLotFromSupabaseBag(
  creatorId: string,
  lotItem: CreatorEventLotCatalogItem
): Promise<boolean> {
  if (!isSupabaseUuid(creatorId)) return false;
  try {
    const { data, error } = await supabase
      .from('event_medal_lots')
      .select('id, remaining_qty')
      .eq('creator_id', creatorId)
      .eq('medal_slug', lotItem.packageId)
      .gt('remaining_qty', 0)
      .order('created_at', { ascending: true })
      .limit(1);

    if (error || !Array.isArray(data) || data.length === 0) return false;
    const row = data[0] as { id: string; remaining_qty: number };
    const nextQty = Math.max(0, Number(row.remaining_qty) - 1);
    const upd = await supabase
      .from('event_medal_lots')
      .update({ remaining_qty: nextQty, updated_at: new Date().toISOString() })
      .eq('id', row.id)
      .gt('remaining_qty', 0);
    return !upd.error;
  } catch {
    return false;
  }
}

/**
 * Entrega 1 Lote desde la Bolsa de Lotes de Eventos del Creador Verificado al ganador.
 * - Verifica stock >= 1 (excepto cuenta fundadora Eddyboom28 por reglas de exención).
 * - Descuenta 1 unidad de forma atómica de la bolsa del creador.
 * - Entrega el flujo de Lote al ganador (LC fijos + Tickets + Medallas si Lote 3 + vales Tácticos/VIP).
 * - Registra auditoría en public.event_medal_distributions (y respaldo local).
 * - Dispara notificaciones prioritarias (Monedero, campanita y Mensajes Privados).
 */
export async function deliverCreatorEventLotToWinner(params: {
  creatorProfile: UserProfile;
  eventId: string;
  eventTitle: string;
  winner: {
    userId: string;
    gamerTag: string;
    avatarUrl?: string;
    codUid?: string;
  };
  lotId: CreatorEventLotId;
  playersById?: Record<string, OtherPlayerProfile>;
  founderCreditCoinsFn?: (input: {
    founderId: string;
    targetUserId: string;
    coinsAmount: number;
    packageName: string;
  }) => Promise<{ ok: boolean; errorMessage?: string }>;
}): Promise<{
  ok: boolean;
  message: string;
  distribution?: CreatorEventLotDistribution;
  nextBag: CreatorEventLotBag;
}> {
  const { creatorProfile, eventId, eventTitle, winner, lotId } = params;
  const currentBag = getCreatorEventLotBag(creatorProfile.id);

  if (!canUseCreatorEventLots(creatorProfile)) {
    return {
      ok: false,
      message: 'Solo Creadores Verificados o el Fundador pueden entregar lotes de evento.',
      nextBag: currentBag,
    };
  }

  const lotItem = getCreatorEventLotById(lotId);
  const spec: BundleSpec | null = getBundleSpecById(lotId);
  if (!lotItem || !spec) {
    return {
      ok: false,
      message: 'Selecciona un tipo de lote válido (Lote 1, Lote 2 o Lote 3).',
      nextBag: currentBag,
    };
  }

  if (!winner.userId) {
    return {
      ok: false,
      message: 'Selecciona un participante ganador válido.',
      nextBag: currentBag,
    };
  }

  const isFounder = isStrictFounderAccount(creatorProfile);
  const available = currentBag[lotId];
  if (!isFounder && available <= 0) {
    return {
      ok: false,
      message: 'Sin stock — compra más lotes con 20% OFF.',
      nextBag: currentBag,
    };
  }

  // 1) Intentar RPC atómico en Supabase si está desplegado
  try {
    const rpcRes = await supabase.rpc('creator_deliver_event_bundle', {
      p_creator_id: creatorProfile.id,
      p_event_id: eventId,
      p_winner_id: winner.userId,
      p_lote_tipo: lotItem.bundleId,
      p_precio_creador: lotItem.creatorUsdPrice,
    });
    if (!rpcRes.error && rpcRes.data && (rpcRes.data as { ok?: boolean }).ok) {
      const nextBag: CreatorEventLotBag = isFounder
        ? currentBag
        : {
            ...currentBag,
            [lotId]: Math.max(0, currentBag[lotId] - 1),
            updatedAt: new Date().toISOString(),
          };
      if (!isFounder) saveCreatorEventLotBag(nextBag);

      const nowIso = new Date().toISOString();
      const dist: CreatorEventLotDistribution = {
        id: String((rpcRes.data as { distribution_id?: string }).distribution_id || `dist-${Date.now()}`),
        event_id: eventId,
        event_title: eventTitle,
        creator_id: creatorProfile.id,
        creator_tag: creatorProfile.gamerTag,
        winner_id: winner.userId,
        winner_tag: winner.gamerTag,
        lote_tipo: lotItem.bundleId,
        lote_label: lotItem.label,
        precio_creador: lotItem.creatorUsdPrice,
        coins_amount: spec.coins,
        wheel_tickets: spec.wheelTickets,
        medals_granted: 0,
        tactical_picks: spec.tacticalPicks,
        vip_picks: spec.vipPicks,
        estado: 'entregado',
        created_at: nowIso,
      };
      appendLocalDistribution(dist);

      return {
        ok: true,
        message: `${lotItem.label} entregado a ${winner.gamerTag} en "${eventTitle}".`,
        distribution: dist,
        nextBag,
      };
    }
  } catch {
    // Fallback below if RPC is not deployed yet
  }

  // 2) Descontar 1 unidad de la Bolsa de Lotes del creador (exento Fundador)
  let nextBag = currentBag;
  if (!isFounder) {
    await decrementOneLotFromSupabaseBag(creatorProfile.id, lotItem);
    nextBag = {
      ...currentBag,
      [lotId]: Math.max(0, currentBag[lotId] - 1),
      updatedAt: new Date().toISOString(),
    };
    saveCreatorEventLotBag(nextBag);
  }

  // 3) Entregar componentes del lote al ganador (medallas SIEMPRE como vales 0 LC, nunca auto-otorgadas)
  const distId = `dist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  let coinsCreditedOk = false;
  if (isFounder && params.founderCreditCoinsFn && isSupabaseUuid(winner.userId)) {
    const creditRes = await params.founderCreditCoinsFn({
      founderId: creatorProfile.id,
      targetUserId: winner.userId,
      coinsAmount: spec.coins,
      packageName: `${lotItem.label} · Evento: ${eventTitle}`,
    });
    coinsCreditedOk = creditRes.ok;
  } else if (isSupabaseUuid(winner.userId)) {
    // Registrar transacción de evento sin tocar políticas RLS
    try {
      const txRes = await supabase.from('wallet_transactions').insert({
        user_id: winner.userId,
        sender_id: creatorProfile.id,
        receiver_id: winner.userId,
        tx_type: 'creator_event_lot',
        type: 'recharge',
        amount: spec.coins,
        description: `Premio Evento "${eventTitle}" · ${lotItem.label} entregado por ${creatorProfile.gamerTag} [req:${distId}]`,
      });
      if (!txRes.error) coinsCreditedOk = true;
    } catch {
      coinsCreditedOk = false;
    }
  }

  const isSameWinner = winner.userId === creatorProfile.id;
  await creditWheelTicketsForUser(winner.userId, spec.wheelTickets, {
    requestId: distId,
    skipLocalPendingFallback: !isSameWinner,
  });

  const medalsGranted = 0;
  const pendingMedals = Math.max(0, Math.floor(spec.medals));

  if (isSameWinner) {
    addVouchersLocally({
      userId: winner.userId,
      tacticalDelta: spec.tacticalPicks,
      vipDelta: spec.vipPicks,
      medalsDelta: pendingMedals,
      requestId: distId,
    });
  }
  await syncVouchersDeltaToSupabase({
    userId: winner.userId,
    tacticalDelta: spec.tacticalPicks,
    vipDelta: spec.vipPicks,
    medalsDelta: pendingMedals,
    forceNotRedeemed: true,
  });

  const estado: CreatorEventLotDistribution['estado'] = coinsCreditedOk
    ? 'entregado'
    : 'pendiente_acreditacion_lc';

  const nowIso = new Date().toISOString();
  const distribution: CreatorEventLotDistribution = {
    id: distId,
    event_id: eventId,
    event_title: eventTitle,
    creator_id: creatorProfile.id,
    creator_tag: creatorProfile.gamerTag,
    winner_id: winner.userId,
    winner_tag: winner.gamerTag,
    lote_tipo: lotItem.bundleId,
    lote_label: lotItem.label,
    precio_creador: lotItem.creatorUsdPrice,
    coins_amount: spec.coins,
    wheel_tickets: spec.wheelTickets,
    medals_granted: medalsGranted,
    tactical_picks: spec.tacticalPicks,
    vip_picks: spec.vipPicks,
    estado,
    detail: coinsCreditedOk
      ? 'Lote completo acreditado (medallas entregadas como vales 0 LC para elegir en el Monedero).'
      : 'Vales tácticos, VIP y medallas (0 LC) registrados; LC pendientes de validación/acreditación de Fundador si RLS bloquea abono directo.',
    created_at: nowIso,
  };

  // 4) Auditoría en public.event_medal_distributions + respaldo local
  try {
    await supabase.from('event_medal_distributions').insert({
      id: distribution.id,
      event_id: distribution.event_id,
      event_title: distribution.event_title,
      creator_id: distribution.creator_id,
      winner_id: distribution.winner_id,
      lote_tipo: distribution.lote_tipo,
      precio_creador: distribution.precio_creador,
      estado: distribution.estado,
      created_at: distribution.created_at,
    });
  } catch {
    // local audit mirror below guarantees traceability for Support / Claims
  }
  appendLocalDistribution(distribution);

  // 5) Notificación prioritaria (campanita + Mensajes Privados)
  if (winner.userId !== creatorProfile.id && isSupabaseUuid(winner.userId)) {
    const prizeLine = `+${spec.coins.toLocaleString('es-ES')} LC, +${
      spec.wheelTickets
    } tickets de ruleta${
      pendingMedals > 0 ? `, ${pendingMedals} vales de medallas (0 LC)` : ''
    }, ${spec.tacticalPicks} vales tácticos y ${spec.vipPicks} vales VIP`;

    sendNotificationToRecipientsInSupabase({
      recipientIds: [winner.userId],
      senderId: creatorProfile.id,
      type: 'gift',
      title: `⚡ ¡Ganaste un ${lotItem.label} en "${eventTitle}"!`,
      message: `${creatorProfile.gamerTag} te entregó ${lotItem.label}: ${prizeLine}. Revisa tu Monedero para elegir tus regalos y medallas gratis (0 LC).`,
    }).catch(() => {});

    sendDirectMessageInSupabase({
      receiverId: winner.userId,
      currentUser: creatorProfile,
      playersById: params.playersById ?? {},
      content: `⚡ [AVISO PRIORITARIO · PREMIO DE EVENTO]\n¡Felicidades! Ganaste el ${lotItem.label} en el evento "${eventTitle}" organizado por ${creatorProfile.gamerTag}.\n• ${prizeLine}\n\nAbre tu Monedero para elegir tus medallas gratis (0 LC) y canjear tus vales tácticos y VIP.`,
    }).catch(() => {});
  }

  return {
    ok: true,
    distribution,
    nextBag,
    message: coinsCreditedOk
      ? `${lotItem.label} entregado a ${winner.gamerTag} con notificación prioritaria.`
      : `${lotItem.label} registrado para ${winner.gamerTag} (tickets y vales emitidos; si los LC no se reflejan por RLS, usa "Reportar fallo de entrega").`,
  };
}

export function buildDistributionSupportPrefill(
  dist: CreatorEventLotDistribution
): SupportTicketPrefill {
  return {
    category: 'purchase_bundle',
    eventId: dist.event_id,
    distributionId: dist.id,
    description: [
      `Fallo de entrega de lote de evento (${dist.lote_label})`,
      `• event_id: ${dist.event_id}`,
      `• Evento: ${dist.event_title}`,
      `• distribution_id: ${dist.id}`,
      `• creator_id: ${dist.creator_id} (${dist.creator_tag})`,
      `• winner_id: ${dist.winner_id} (${dist.winner_tag})`,
      `• lote_tipo: ${dist.lote_tipo}`,
      `• precio_creador: $${dist.precio_creador.toFixed(2)} USD (20% OFF)`,
      `• estado: ${dist.estado}`,
      `• created_at: ${dist.created_at}`,
      '',
      'Detalle adicional del creador:',
    ].join('\n'),
  };
}
