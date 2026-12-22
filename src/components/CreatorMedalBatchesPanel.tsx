import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Award,
  CalendarClock,
  CheckCircle2,
  Coins,
  Edit3,
  Info,
  Minus,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  MEDAL_BATCH_QUANTITIES,
  MEDAL_EVENT_SCOPES,
  MedalEventScope,
  TACTICAL_MEDALS_CATALOG,
  TacticalMedal,
  getMedalBatchPricing,
  getMedalEventScopeLabel,
} from '../data/tacticalMedals';
import { searchPlayersInSupabase } from '../services/presenceService';
import { isStrictFounderAccount } from '../services/sessionService';
import {
  CANNOT_CREDIT_TO_CREATOR_CODE,
  EVENT_LOT_NO_SELF_CREDIT_NOTICE,
  EventMedalLotItem,
  EventMedalLotRecord,
  EventMedalLotStatus,
  distributeEventMedalFromLot,
  fetchEventMedalLots,
  fetchTacticalMedalsCatalog,
  purchaseMixedEventMedalLot,
  reassignEventMedalLot,
} from '../services/tacticalMedalsService';
import { OtherPlayerProfile, UserProfile } from '../types/codlink';
import { ActionConfirmModal } from './ActionConfirmModal';
import { OperatorAvatar } from './OperatorAvatar';
import { TacticalMedalArtwork } from './TacticalMedalArtwork';

interface CreatorMedalBatchesPanelProps {
  profile: UserProfile;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  onLinkCoinsChanged?: (newBalance: number) => void;
  viewMode?: 'all' | 'batches' | 'award';
}

type PanelInnerTab = 'builder' | 'bag';
type BagFilter = 'with_balance' | 'postponed' | 'all';

export const CreatorMedalBatchesPanel: React.FC<CreatorMedalBatchesPanelProps> = ({
  profile,
  extraPlayersById = {},
  onLinkCoinsChanged,
  viewMode = 'all',
}) => {
  const isFounder = isStrictFounderAccount(profile);
  const canManageBatches =
    isFounder || Boolean(profile.isCreator || profile.isVerifiedCreator);

  const [innerTab, setInnerTab] = useState<PanelInnerTab>(
    viewMode === 'award' ? 'bag' : 'builder'
  );
  useEffect(() => {
    setInnerTab(viewMode === 'award' ? 'bag' : 'builder');
  }, [viewMode]);

  const [catalog, setCatalog] = useState<TacticalMedal[]>(TACTICAL_MEDALS_CATALOG);
  const [lots, setLots] = useState<EventMedalLotRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [bagFilter, setBagFilter] = useState<BagFilter>('with_balance');

  // Armador de Lote Mixto
  const [targetLotSize, setTargetLotSize] = useState<number>(10);
  const [customSizeMode, setCustomSizeMode] = useState(false);
  const [customSizeInput, setCustomSizeInput] = useState('10');
  const [allocations, setAllocations] = useState<Record<string, number>>({});
  const [eventScope, setEventScope] = useState<MedalEventScope>('general');
  const [eventLabel, setEventLabel] = useState<string>('');
  const [buyingLot, setBuyingLot] = useState(false);

  // Reparto exclusivo a participantes desde la Bolsa de Eventos
  const [activeLotId, setActiveLotId] = useState<string | null>(null);
  const [selectedAwardMedalSlug, setSelectedAwardMedalSlug] = useState<string>('');
  const [playerQuery, setPlayerQuery] = useState('');
  const [remotePlayers, setRemotePlayers] = useState<OtherPlayerProfile[]>([]);
  const [selectedWinner, setSelectedWinner] =
    useState<OtherPlayerProfile | null>(null);
  const [awarding, setAwarding] = useState(false);

  // Reasignación / pospuesto de lote conservando saldo intacto
  const [editingLotId, setEditingLotId] = useState<string | null>(null);
  const [editEventLabel, setEditEventLabel] = useState('');
  const [editEventScope, setEditEventScope] = useState<MedalEventScope>('general');
  const [editStatus, setEditStatus] = useState<EventMedalLotStatus>('active');
  const [savingReassign, setSavingReassign] = useState(false);

  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
    isSelfBlock?: boolean;
  } | null>(null);

  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'buy_mixed_lot' }
    | {
        kind: 'distribute_medal';
        lot: EventMedalLotRecord;
        item: EventMedalLotItem;
        winner: OtherPlayerProfile;
      }
    | null
  >(null);

  const loadData = useCallback(async () => {
    if (!canManageBatches) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const loadedCatalog = await fetchTacticalMedalsCatalog();
      setCatalog(loadedCatalog);
      const loadedLots = await fetchEventMedalLots(
        profile.id,
        isFounder,
        loadedCatalog
      );
      setLots(loadedLots);
    } finally {
      setLoading(false);
    }
  }, [canManageBatches, profile.id, isFounder]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const q = playerQuery.trim();
    if (q.length < 2) {
      setRemotePlayers([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const results = await searchPlayersInSupabase(q, profile.id);
      if (!cancelled) setRemotePlayers(results);
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [playerQuery, profile.id]);

  // Resumen en tiempo real del Armador Mixto
  const allocationEntries = useMemo(() => {
    return catalog
      .map((medal) => {
        const qty = Math.max(0, Math.floor(allocations[medal.slug] ?? 0));
        if (qty <= 0) return null;
        const qp = getMedalBatchPricing(medal.priceLc, qty, isFounder);
        return {
          medal,
          qty,
          baseUnitLc: qp.baseUnitLc,
          discountedUnitLc: qp.discountedUnitLc,
          baseTotalLc: qp.baseTotalLc,
          totalLc: qp.totalLc,
          savingsLc: qp.savingsLc,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  }, [catalog, allocations, isFounder]);

  const assignedTotal = useMemo(
    () => allocationEntries.reduce((sum, e) => sum + e.qty, 0),
    [allocationEntries]
  );

  const remainingToAssign = Math.max(0, targetLotSize - assignedTotal);
  const isOverAssigned = assignedTotal > targetLotSize;
  const isExactLotReady = targetLotSize > 0 && assignedTotal === targetLotSize;

  const mixedPricing = useMemo(() => {
    const baseTotalLc = allocationEntries.reduce((s, e) => s + e.baseTotalLc, 0);
    const totalLc = isFounder
      ? 0
      : allocationEntries.reduce((s, e) => s + e.totalLc, 0);
    const savingsLc = Math.max(0, baseTotalLc - totalLc);
    return { baseTotalLc, totalLc, savingsLc };
  }, [allocationEntries, isFounder]);

  // KPIs de la Bolsa de Eventos (Solo Reparto)
  const bagStats = useMemo(() => {
    const withBalance = lots.filter((l) => l.remainingQty > 0);
    const postponed = lots.filter(
      (l) => l.remainingQty > 0 && l.status === 'postponed'
    );
    const totalRemainingMedals = withBalance.reduce(
      (s, l) => s + l.remainingQty,
      0
    );
    return {
      withBalanceCount: withBalance.length,
      postponedCount: postponed.length,
      totalRemainingMedals,
    };
  }, [lots]);

  const visibleLots = useMemo(() => {
    switch (bagFilter) {
      case 'postponed':
        return lots.filter((l) => l.remainingQty > 0 && l.status === 'postponed');
      case 'all':
        return lots;
      case 'with_balance':
      default:
        return lots.filter((l) => l.remainingQty > 0);
    }
  }, [lots, bagFilter]);

  // Detectar si el creador está intentando buscarse o acreditarse a sí mismo
  const queryMatchesCreatorSelf = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    if (q.length < 2) return false;
    const ownTag = String(profile.gamerTag ?? '').trim().toLowerCase();
    const ownId = String(profile.id ?? '').trim().toLowerCase();
    const ownUid = String(profile.codUid ?? '').trim().toLowerCase();
    return Boolean(
      (ownTag && ownTag.includes(q)) ||
        (ownId && ownId === q) ||
        (ownUid && ownUid.includes(q))
    );
  }, [playerQuery, profile.gamerTag, profile.id, profile.codUid]);

  const candidatePlayers = useMemo(() => {
    const activeLot = lots.find((l) => l.id === activeLotId) ?? null;
    const byId = new Map<string, OtherPlayerProfile>();
    for (const p of [...remotePlayers, ...Object.values(extraPlayersById)]) {
      if (!p?.id) continue;
      // Bloquear estrictamente al propio creador y al dueño del lote
      if (p.id === profile.id) continue;
      if (activeLot && p.id === activeLot.creatorId) continue;
      if (!byId.has(p.id)) byId.set(p.id, p);
    }
    const q = playerQuery.trim().toLowerCase();
    const list = Array.from(byId.values());
    if (!q) return list.slice(0, 6);
    return list
      .filter(
        (p) =>
          p.gamerTag.toLowerCase().includes(q) ||
          (p.codUid && p.codUid.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [remotePlayers, extraPlayersById, profile.id, playerQuery, lots, activeLotId]);

  if (!canManageBatches) return null;

  const adjustMedalQty = (slug: string, delta: number) => {
    setFeedback(null);
    setAllocations((prev) => {
      const current = Math.max(0, Math.floor(prev[slug] ?? 0));
      const next = Math.max(0, current + delta);
      if (delta > 0 && assignedTotal >= targetLotSize) {
        return prev;
      }
      if (next === 0) {
        const copy = { ...prev };
        delete copy[slug];
        return copy;
      }
      return { ...prev, [slug]: next };
    });
  };

  const handleSelectPresetSize = (qty: number) => {
    setCustomSizeMode(false);
    setTargetLotSize(qty);
    setCustomSizeInput(String(qty));
    setFeedback(null);
  };

  const handleCustomSizeChange = (val: string) => {
    setCustomSizeInput(val);
    const parsed = Math.floor(Number(val));
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
      setTargetLotSize(parsed);
    }
  };

  const handleResetBuilder = () => {
    setAllocations({});
    setFeedback(null);
  };

  const handleOpenBuyConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (buyingLot) return;
    if (!isExactLotReady) {
      setFeedback({
        ok: false,
        message: isOverAssigned
          ? `Has asignado ${assignedTotal} medallas y el lote elegido es de ${targetLotSize}. Ajusta las cantidades.`
          : `Faltan ${remainingToAssign} medalla(s) por asignar para completar tu lote de ${targetLotSize}.`,
      });
      return;
    }
    setFeedback(null);
    setConfirmAction({ kind: 'buy_mixed_lot' });
  };

  const executeBuyMixedLot = async () => {
    if (buyingLot || !isExactLotReady) return;
    setFeedback(null);
    setBuyingLot(true);
    try {
      const res = await purchaseMixedEventMedalLot({
        profile,
        allocations: allocationEntries.map((e) => ({
          medal: e.medal,
          qty: e.qty,
        })),
        eventScope,
        eventLabel: eventLabel.trim() || `Bolsa de Eventos (${targetLotSize} medallas)`,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.lot) {
        setLots((prev) => [res.lot!, ...prev]);
        setAllocations({});
        setEventLabel('');
        if (typeof res.newLinkCoins === 'number') {
          onLinkCoinsChanged?.(res.newLinkCoins);
        }
        setInnerTab('bag');
        setBagFilter('with_balance');
      }
      setConfirmAction(null);
    } finally {
      setBuyingLot(false);
    }
  };

  const executeDistributeMedal = async (
    lot: EventMedalLotRecord,
    item: EventMedalLotItem,
    winner: OtherPlayerProfile
  ) => {
    if (awarding) return;

    // Doble barrera explícita en UI antes de llamar al RPC
    if (winner.id === profile.id || winner.id === lot.creatorId) {
      setFeedback({
        ok: false,
        isSelfBlock: true,
        message:
          'Acción bloqueada: no puedes enviarte ni auto-acreditarte medallas de tu propio Lote de Eventos (cannot_credit_to_creator).',
      });
      setConfirmAction(null);
      return;
    }

    setFeedback(null);
    setAwarding(true);
    try {
      const res = await distributeEventMedalFromLot({
        profile,
        lot,
        medalSlug: item.medalSlug,
        recipientId: winner.id,
        recipientName: winner.gamerTag,
        catalog,
      });
      setFeedback({
        ok: res.ok,
        isSelfBlock: res.errorCode === CANNOT_CREDIT_TO_CREATOR_CODE,
        message: res.message,
      });
      if (res.ok && res.updatedLot) {
        setLots((prev) =>
          prev.map((l) => (l.id === lot.id ? res.updatedLot! : l))
        );
        setSelectedWinner(null);
        setPlayerQuery('');
        const nextAvail = res.updatedLot.items.find((i) => i.remainingQty > 0);
        if (!nextAvail) {
          setActiveLotId(null);
          setSelectedAwardMedalSlug('');
        } else if (
          res.updatedLot.items.find((i) => i.medalSlug === selectedAwardMedalSlug)
            ?.remainingQty === 0
        ) {
          setSelectedAwardMedalSlug(nextAvail.medalSlug);
        }
      }
      setConfirmAction(null);
    } finally {
      setAwarding(false);
    }
  };

  const handleSaveReassign = async (lot: EventMedalLotRecord) => {
    if (savingReassign) return;
    setSavingReassign(true);
    setFeedback(null);
    try {
      const res = await reassignEventMedalLot({
        profile,
        lot,
        eventLabel: editEventLabel,
        eventScope: editEventScope,
        status: editStatus,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.updatedLot) {
        setLots((prev) =>
          prev.map((l) => (l.id === lot.id ? res.updatedLot! : l))
        );
        setEditingLotId(null);
      }
    } finally {
      setSavingReassign(false);
    }
  };

  const showBuilderTab = viewMode !== 'award' || innerTab === 'builder';
  const showBagTab = viewMode !== 'batches' || innerTab === 'bag';

  return (
    <section className="bg-[#14171C] border border-[#A855F7]/40 rounded-2xl p-4 sm:p-6 space-y-4">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <h2 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2 flex-wrap">
            <Award className="w-5 h-5 text-[#C084FC]" aria-hidden="true" />
            <span>
              {innerTab === 'bag'
                ? 'Bolsa de Eventos (Solo Reparto)'
                : 'Armador de Lotes Mixtos'}
            </span>
            {innerTab === 'builder' && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/45 text-[10px] font-bold text-[#6EE7B7]">
                -20% OFF en lotes
              </span>
            )}
            {isFounder && (
              <span className="px-2 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                0 LC · Fundador
              </span>
            )}
          </h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            {innerTab === 'bag'
              ? 'Tus lotes quedan aislados del Refugio con saldo intacto incluso si el evento se pospone. Solo puedes repartirlos a otros participantes.'
              : 'Reparte tu lote (5, 10, 15 o personalizado) entre las 16 Medallas Tácticas con 20% OFF. Nunca se acreditan a tu perfil.'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1E1A2A] hover:bg-[#282238] border border-[#A855F7]/40 text-xs font-semibold text-[#DDD6FE] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Selector interno entre Armador y Bolsa de Eventos (Solo Reparto) */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0D1015] border border-[#232832]">
        <button
          type="button"
          onClick={() => setInnerTab('builder')}
          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            innerTab === 'builder'
              ? 'bg-[#261B38] border border-[#C084FC]/60 text-[#F3E8FF]'
              : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
          }`}
        >
          <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Armar Lote Mixto</span>
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('bag')}
          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            innerTab === 'bag'
              ? 'bg-[#12263D] border border-[#38BDF8]/60 text-[#BAE6FD]'
              : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
          }`}
        >
          <Package className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            Bolsa de Eventos ({bagStats.totalRemainingMedals})
          </span>
        </button>
      </div>

      {/* Política estricta visible siempre: NO auto-acreditación + separación 10 USD */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] sm:text-xs">
        <div className="p-3 rounded-xl bg-[#1C140A] border border-[#E2A43B]/45 text-[#FDE68A] flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-[#FBBF24]">Política estricta:</strong>{' '}
            {EVENT_LOT_NO_SELF_CREDIT_NOTICE}.
          </span>
        </div>
        <div className="p-3 rounded-xl bg-[#111923] border border-[#38BDF8]/40 text-[#D1D5DB] flex items-start gap-2">
          <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            La tarifa de publicación de evento (<strong className="text-[#FDE68A]">10 USD</strong>) es totalmente independiente de la compra de lotes (<strong className="text-[#6EE7B7]">LC con -20% OFF</strong>).
          </span>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
            feedback.ok
              ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
              : feedback.isSelfBlock
              ? 'bg-[#331418] border-[#EF4444]/65 text-[#FECACA]'
              : 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* ==================== ARMADOR DE LOTE MIXTO ==================== */}
      {innerTab === 'builder' && showBuilderTab && (
        <form
          onSubmit={handleOpenBuyConfirm}
          className="p-4 rounded-xl bg-[#0E1116] border border-[#232832] space-y-4"
        >
          {/* 1. Tamaño del lote + evento */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#E5E7EB]">
                1. Elige el tamaño total del lote
              </p>
              <span className="text-[11px] font-mono-tabular text-[#9CA3AF]">
                Máx. 100 medallas por lote
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {MEDAL_BATCH_QUANTITIES.map((qty) => {
                const selected = !customSizeMode && targetLotSize === qty;
                return (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => handleSelectPresetSize(qty)}
                    className={`min-h-[42px] px-2 py-2 rounded-xl border text-center cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#261B38] border-[#C084FC] text-[#F3E8FF]'
                        : 'bg-[#14171C] border-[#2C3442] text-[#CBD5E1] hover:border-[#4B5563]'
                    }`}
                  >
                    <span className="block text-xs sm:text-sm font-bold font-mono-tabular">
                      {qty}
                    </span>
                    <span className="block text-[9px] text-[#9CA3AF]">
                      medallas
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setCustomSizeMode(true);
                  setCustomSizeInput(String(targetLotSize));
                }}
                className={`min-h-[42px] px-2 py-2 rounded-xl border text-center cursor-pointer transition-colors ${
                  customSizeMode
                    ? 'bg-[#261B38] border-[#C084FC] text-[#F3E8FF]'
                    : 'bg-[#14171C] border-[#2C3442] text-[#CBD5E1] hover:border-[#4B5563]'
                }`}
              >
                <span className="block text-[11px] sm:text-xs font-bold">
                  Otro
                </span>
                <span className="block text-[9px] text-[#9CA3AF]">
                  elegir #
                </span>
              </button>
            </div>

            {customSizeMode && (
              <div className="flex items-center gap-2.5">
                <label
                  htmlFor="custom-lot-size-input"
                  className="text-xs text-[#9CA3AF] shrink-0"
                >
                  Cantidad personalizada:
                </label>
                <input
                  id="custom-lot-size-input"
                  type="number"
                  min={1}
                  max={100}
                  value={customSizeInput}
                  onChange={(e) => handleCustomSizeChange(e.target.value)}
                  className="w-24 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#14171C] border border-[#C084FC]/60 text-sm font-mono-tabular font-bold text-[#F1F3F5] focus:outline-none focus:border-[#C084FC]"
                />
                <span className="text-[11px] text-[#6EE7B7]">
                  (1 a 100 medallas)
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label
                  htmlFor="mixed-batch-scope"
                  className="block text-[11px] font-semibold text-[#9CA3AF] mb-1"
                >
                  Sección / tipo de evento
                </label>
                <select
                  id="mixed-batch-scope"
                  value={eventScope}
                  onChange={(e) =>
                    setEventScope(e.target.value as MedalEventScope)
                  }
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#14171C] border border-[#2C3442] text-xs text-[#F1F3F5] focus:outline-none focus:border-[#C084FC]"
                >
                  {MEDAL_EVENT_SCOPES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="mixed-batch-label"
                  className="block text-[11px] font-semibold text-[#9CA3AF] mb-1"
                >
                  Nombre del evento (puedes reasignarlo luego)
                </label>
                <input
                  id="mixed-batch-label"
                  type="text"
                  value={eventLabel}
                  onChange={(e) => setEventLabel(e.target.value)}
                  placeholder="Ej. Torneo Relámpago BR"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#14171C] border border-[#2C3442] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#C084FC]"
                />
              </div>
            </div>
          </div>

          {/* 2. Barra de progreso de reparto */}
          <div className="p-3 rounded-xl bg-[#14171C] border border-[#2C3442] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#F1F3F5]">
                2. Reparte las {targetLotSize} medallas entre las 16 opciones
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md border font-mono-tabular font-bold text-[11px] ${
                    isOverAssigned
                      ? 'bg-[#2B1618] border-[#EF4444]/60 text-[#FCA5A5]'
                      : isExactLotReady
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-[#6EE7B7]'
                      : 'bg-[#1D2432] border-[#38BDF8]/40 text-[#BAE6FD]'
                  }`}
                >
                  {assignedTotal} / {targetLotSize} asignadas
                </span>
                {assignedTotal > 0 && (
                  <button
                    type="button"
                    onClick={handleResetBuilder}
                    className="min-h-[26px] px-2 py-0.5 rounded-md bg-[#1F2530] hover:bg-[#2A3240] text-[10px] font-semibold text-[#CBD5E1] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Limpiar</span>
                  </button>
                )}
              </div>
            </div>

            <div className="h-2 w-full rounded-full bg-[#0B0D10] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  isOverAssigned
                    ? 'bg-[#EF4444]'
                    : isExactLotReady
                    ? 'bg-emerald-400'
                    : 'bg-[#C084FC]'
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((assignedTotal / Math.max(1, targetLotSize)) * 100)
                  )}%`,
                }}
              />
            </div>

            <p className="text-[11px] text-[#9CA3AF]">
              {isOverAssigned ? (
                <span className="text-[#FCA5A5] font-semibold">
                  Sobran {assignedTotal - targetLotSize} medalla(s). Reduce alguna cantidad para continuar.
                </span>
              ) : isExactLotReady ? (
                <span className="text-[#6EE7B7] font-semibold">
                  Lote completo ({targetLotSize} / {targetLotSize}). Pulsa revisar para ver el desglose antes de confirmar.
                </span>
              ) : (
                <span>
                  Te faltan{' '}
                  <strong className="text-[#FDE68A] font-mono-tabular">
                    {remainingToAssign}
                  </strong>{' '}
                  medalla(s) por asignar (ej. 3 Mejor Amigo, 3 Rusher, 4 Sniper).
                </span>
              )}
            </p>
          </div>

          {/* Grid de las 16 Medallas Tácticas */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
            {catalog.map((medal) => {
              const qty = Math.max(0, Math.floor(allocations[medal.slug] ?? 0));
              const unitPricing = getMedalBatchPricing(
                medal.priceLc,
                1,
                isFounder
              );
              const canIncrement = assignedTotal < targetLotSize;

              return (
                <div
                  key={medal.slug}
                  className={`p-2.5 rounded-xl border flex flex-col items-center text-center gap-1.5 transition-colors ${
                    qty > 0
                      ? 'bg-[#1D152C] border-[#C084FC]/65'
                      : 'bg-[#12161E] border-[#252B36]'
                  }`}
                >
                  <TacticalMedalArtwork medal={medal} size="sm" />
                  <p className="text-[11px] font-bold text-[#F1F3F5] leading-tight line-clamp-2 min-h-[28px] flex items-center">
                    {medal.shortName}
                  </p>
                  <p className="text-[10px] font-mono-tabular text-[#6EE7B7]">
                    {isFounder
                      ? '0 LC c/u'
                      : `${unitPricing.discountedUnitLc.toLocaleString('es-ES')} LC c/u`}
                  </p>

                  <div className="w-full flex items-center justify-between gap-1 pt-1 mt-auto">
                    <button
                      type="button"
                      onClick={() => adjustMedalQty(medal.slug, -1)}
                      disabled={qty <= 0}
                      aria-label={`Quitar 1 ${medal.name}`}
                      className="w-7 h-7 rounded-lg bg-[#1E2430] hover:bg-[#2A3344] disabled:opacity-35 text-[#E5E7EB] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span
                      className={`text-xs font-mono-tabular font-extrabold min-w-[20px] ${
                        qty > 0 ? 'text-[#E9D5FF]' : 'text-[#6B7280]'
                      }`}
                    >
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustMedalQty(medal.slug, 1)}
                      disabled={!canIncrement}
                      aria-label={`Agregar 1 ${medal.name}`}
                      className="w-7 h-7 rounded-lg bg-[#A855F7]/25 hover:bg-[#A855F7]/40 disabled:opacity-35 border border-[#C084FC]/45 text-[#F3E8FF] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Resumen de desglose y botón de confirmar */}
          <div className="p-3.5 rounded-xl bg-[#14171C] border border-[#2C3442] space-y-3">
            {allocationEntries.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {allocationEntries.map((entry) => (
                  <span
                    key={entry.medal.slug}
                    className="px-2 py-0.5 rounded-md bg-[#261B38] border border-[#C084FC]/40 text-[10px] font-semibold text-[#E9D5FF]"
                  >
                    {entry.qty}× {entry.medal.shortName}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs">
                <p className="text-[#9CA3AF]">
                  Total del lote (-20% OFF):{' '}
                  {!isFounder && mixedPricing.baseTotalLc > 0 && (
                    <span className="line-through font-mono-tabular mr-1.5">
                      {mixedPricing.baseTotalLc.toLocaleString('es-ES')} LC
                    </span>
                  )}
                  <strong className="text-sm font-mono-tabular font-extrabold text-[#6EE7B7]">
                    {isFounder
                      ? '0 LC'
                      : `${mixedPricing.totalLc.toLocaleString('es-ES')} LC`}
                  </strong>
                </p>
                {!isFounder && mixedPricing.savingsLc > 0 && (
                  <p className="text-[11px] text-[#FBBF24] font-mono-tabular">
                    Ahorras {mixedPricing.savingsLc.toLocaleString('es-ES')} LC (-20% en lotes)
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={!isExactLotReady || buyingLot}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-45 disabled:cursor-not-allowed text-[#0B0D10] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Coins className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {buyingLot
                    ? 'Procesando...'
                    : isFounder
                    ? `Revisar y crear (${targetLotSize}× · 0 LC)`
                    : `Revisar y comprar (${mixedPricing.totalLc.toLocaleString('es-ES')} LC)`}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ==================== BOLSA DE EVENTOS (SOLO REPARTO) ==================== */}
      {innerTab === 'bag' && showBagTab && (
        <div className="space-y-3">
          {/* Resumen KPI */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-[#0E1116] border border-[#252B36]">
              <p className="text-sm sm:text-base font-mono-tabular font-extrabold text-[#6EE7B7]">
                {bagStats.totalRemainingMedals}
              </p>
              <p className="text-[10px] text-[#9CA3AF]">Medallas disp.</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0E1116] border border-[#252B36]">
              <p className="text-sm sm:text-base font-mono-tabular font-extrabold text-[#BAE6FD]">
                {bagStats.withBalanceCount}
              </p>
              <p className="text-[10px] text-[#9CA3AF]">Lotes con saldo</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0E1116] border border-[#252B36]">
              <p className="text-sm sm:text-base font-mono-tabular font-extrabold text-[#FDE68A]">
                {bagStats.postponedCount}
              </p>
              <p className="text-[10px] text-[#9CA3AF]">Pospuestos</p>
            </div>
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'with_balance', label: `Con saldo (${bagStats.withBalanceCount})` },
                  { id: 'postponed', label: `Pospuestos (${bagStats.postponedCount})` },
                  { id: 'all', label: `Historial (${lots.length})` },
                ] as { id: BagFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBagFilter(tab.id)}
                  className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    bagFilter === tab.id
                      ? 'bg-[#12263D] border-[#38BDF8]/65 text-[#BAE6FD]'
                      : 'bg-[#0E1116] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visibleLots.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF] space-y-2">
              <p className="flex items-center gap-1.5 font-semibold text-[#CBD5E1]">
                <Archive className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                <span>
                  {bagFilter === 'postponed'
                    ? 'No tienes lotes marcados como pospuestos.'
                    : 'No hay lotes en esta vista.'}
                </span>
              </p>
              <p>
                Los lotes que compres se guardan aquí con su saldo intacto para repartir únicamente a otros participantes. Nunca se acreditan ni se exhiben en tu perfil/Refugio.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleLots.map((lot) => {
                const isExpanded = activeLotId === lot.id;
                const isEditing = editingLotId === lot.id;
                const depleted = lot.remainingQty <= 0;
                const availableItems = lot.items.filter((i) => i.remainingQty > 0);
                const selectedItem =
                  availableItems.find(
                    (i) => i.medalSlug === selectedAwardMedalSlug
                  ) ?? availableItems[0];

                return (
                  <div
                    key={lot.id}
                    className={`p-3.5 rounded-xl bg-[#0E1116] border space-y-3 ${
                      lot.status === 'postponed'
                        ? 'border-[#E2A43B]/45'
                        : 'border-[#252B36]'
                    }`}
                  >
                    {/* Cabecera del lote */}
                    <div className="flex flex-wrap items-start justify-between gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs sm:text-sm font-bold text-[#F1F3F5]">
                            {lot.eventLabel}
                          </p>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase tracking-wide ${
                              depleted
                                ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                                : lot.status === 'postponed'
                                ? 'bg-[#2A1F0C] border-[#E2A43B]/50 text-[#FDE68A]'
                                : 'bg-emerald-500/15 border-emerald-500/40 text-[#6EE7B7]'
                            }`}
                          >
                            {depleted
                              ? 'Agotado'
                              : lot.status === 'postponed'
                              ? 'Pospuesto · Saldo intacto'
                              : 'Solo Reparto'}
                          </span>
                          {lot.packageSource === 'event_package_usd' && (
                            <span className="px-1.5 py-0.5 rounded border border-[#E2A43B]/45 bg-[#241B0D] text-[9px] font-bold uppercase tracking-wide text-[#FDE68A]">
                              Paquete USD
                              {lot.packageTier
                                ? ` · ${
                                    lot.packageTier === 'elite'
                                      ? 'Élite'
                                      : lot.packageTier === 'intermediate'
                                      ? 'Intermedio'
                                      : 'Básico'
                                  }`
                                : ''}
                            </span>
                          )}
                          {lot.packageSource === 'lc_extra' && (
                            <span className="px-1.5 py-0.5 rounded border border-[#C084FC]/45 bg-[#241835] text-[9px] font-bold uppercase tracking-wide text-[#E9D5FF]">
                              Extra LC
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#9CA3AF]">
                          {getMedalEventScopeLabel(lot.eventScope)} ·{' '}
                          {lot.packageSource === 'event_package_usd'
                            ? lot.packagePriceUsd != null
                              ? `$${Number(lot.packagePriceUsd).toFixed(2)} USD${
                                  lot.maxPlayers ? ` · ${lot.maxPlayers} jug.` : ''
                                }`
                              : 'Incluido en paquete USD'
                            : lot.totalCostLc === 0
                            ? '0 LC (Fundador)'
                            : `${lot.totalCostLc.toLocaleString('es-ES')} LC`}
                          {' · '}
                          {new Date(lot.createdAt).toLocaleDateString('es-ES')}
                        </p>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-mono-tabular font-bold shrink-0 ${
                          depleted
                            ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                            : 'bg-emerald-500/15 border-emerald-500/40 text-[#6EE7B7]'
                        }`}
                      >
                        {lot.remainingQty} / {lot.totalQty} disp.
                      </span>
                    </div>

                    {/* Desglose de medallas del lote */}
                    <div className="flex flex-wrap gap-1.5">
                      {lot.items.map((item) => {
                        const medalObj = catalog.find(
                          (m) => m.slug === item.medalSlug
                        );
                        return (
                          <div
                            key={`${lot.id}-${item.medalSlug}`}
                            className={`px-2 py-1 rounded-lg border inline-flex items-center gap-1.5 text-[10px] font-semibold ${
                              item.remainingQty > 0
                                ? 'bg-[#161B25] border-[#2E384B] text-[#E5E7EB]'
                                : 'bg-[#121419] border-[#232730] text-[#6B7280] line-through'
                            }`}
                          >
                            {medalObj && (
                              <TacticalMedalArtwork medal={medalObj} size="xs" />
                            )}
                            <span>{medalObj?.shortName ?? item.medalName}</span>
                            <span className="font-mono-tabular text-[#6EE7B7]">
                              {item.remainingQty}/{item.qty}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Botones de acción */}
                    {!depleted && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const nextOpen = !isExpanded;
                            setActiveLotId(nextOpen ? lot.id : null);
                            setSelectedWinner(null);
                            setPlayerQuery('');
                            setFeedback(null);
                            if (nextOpen && availableItems[0]) {
                              setSelectedAwardMedalSlug(
                                availableItems[0].medalSlug
                              );
                            }
                          }}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#C084FC]/50 text-[#F3E8FF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {isExpanded ? 'Cerrar reparto' : 'Repartir a participante'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingLotId(null);
                            } else {
                              setEditingLotId(lot.id);
                              setEditEventLabel(lot.eventLabel);
                              setEditEventScope(lot.eventScope);
                              setEditStatus(
                                lot.status === 'exhausted' ? 'active' : lot.status
                              );
                            }
                          }}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-[#18202B] hover:bg-[#222E3E] border border-[#38BDF8]/40 text-[#BAE6FD] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {lot.status === 'postponed' ? (
                            <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>Reasignar / Posponer</span>
                        </button>
                      </div>
                    )}

                    {/* Editor de reasignación o pospuesto */}
                    {isEditing && !depleted && (
                      <div className="p-3 rounded-xl bg-[#121822] border border-[#38BDF8]/35 space-y-2.5">
                        <p className="text-[11px] font-bold text-[#BAE6FD]">
                          Guardar o reasignar este lote sin perder las {lot.remainingQty} medalla(s) restantes
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={editEventLabel}
                            onChange={(e) => setEditEventLabel(e.target.value)}
                            placeholder="Nuevo nombre de evento"
                            className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0B0D10] border border-[#2C3442] text-xs text-[#F1F3F5] focus:outline-none focus:border-[#38BDF8]"
                          />
                          <select
                            value={editEventScope}
                            onChange={(e) =>
                              setEditEventScope(e.target.value as MedalEventScope)
                            }
                            className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0B0D10] border border-[#2C3442] text-xs text-[#F1F3F5] focus:outline-none focus:border-[#38BDF8]"
                          >
                            {MEDAL_EVENT_SCOPES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditStatus('active')}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                              editStatus === 'active'
                                ? 'bg-emerald-500/20 border-emerald-500/50 text-[#6EE7B7]'
                                : 'bg-[#0B0D10] border-[#2C3442] text-[#9CA3AF]'
                            }`}
                          >
                            Activo
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditStatus('postponed')}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                              editStatus === 'postponed'
                                ? 'bg-[#2A1F0C] border-[#E2A43B]/60 text-[#FDE68A]'
                                : 'bg-[#0B0D10] border-[#2C3442] text-[#9CA3AF]'
                            }`}
                          >
                            Pospuesto (guardar para después)
                          </button>
                        </div>

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingLotId(null)}
                            className="min-h-[32px] px-3 py-1 rounded-lg bg-[#1A2029] text-[11px] font-semibold text-[#CBD5E1] cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={savingReassign}
                            onClick={() => handleSaveReassign(lot)}
                            className="min-h-[32px] px-3 py-1 rounded-lg bg-[#38BDF8] hover:bg-[#0EA5E9] disabled:opacity-50 text-[#07111C] text-[11px] font-extrabold cursor-pointer"
                          >
                            {savingReassign ? 'Guardando...' : 'Guardar cambios'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Panel de reparto exclusivo a otro participante */}
                    {isExpanded && !depleted && selectedItem && (
                      <div className="pt-3 border-t border-[#222731] space-y-2.5">
                        <div className="p-2.5 rounded-lg bg-[#18130B] border border-[#E2A43B]/35 text-[11px] text-[#FDE68A] flex items-start gap-2">
                          <ShieldCheck
                            className="w-3.5 h-3.5 text-[#FBBF24] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>
                            Reparto exclusivo a <strong>otros participantes</strong>. No está permitido auto-acreditarte medallas de tu propio lote.
                          </span>
                        </div>

                        {/* Selector de qué medalla del lote entregar */}
                        <div className="space-y-1">
                          <p className="text-[11px] font-semibold text-[#9CA3AF]">
                            1. Elige la medalla a entregar:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {availableItems.map((it) => {
                              const picked =
                                selectedItem.medalSlug === it.medalSlug;
                              const medalObj = catalog.find(
                                (m) => m.slug === it.medalSlug
                              );
                              return (
                                <button
                                  key={it.medalSlug}
                                  type="button"
                                  onClick={() =>
                                    setSelectedAwardMedalSlug(it.medalSlug)
                                  }
                                  className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                    picked
                                      ? 'bg-[#261B38] border-[#C084FC] text-[#F3E8FF]'
                                      : 'bg-[#14171C] border-[#2C3442] text-[#CBD5E1]'
                                  }`}
                                >
                                  {medalObj && (
                                    <TacticalMedalArtwork
                                      medal={medalObj}
                                      size="xs"
                                    />
                                  )}
                                  <span>{medalObj?.shortName ?? it.medalName}</span>
                                  <span className="font-mono-tabular text-[#6EE7B7]">
                                    ({it.remainingQty})
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Buscador de participante (bloquea al propio creador) */}
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-[#9CA3AF]">
                            2. Selecciona el participante ganador:
                          </p>
                          <div className="relative">
                            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={playerQuery}
                              onChange={(e) => setPlayerQuery(e.target.value)}
                              placeholder="Buscar participante por Gamer Tag o ID..."
                              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl bg-[#14171C] border border-[#2C3442] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#C084FC]"
                            />
                          </div>

                          {queryMatchesCreatorSelf && (
                            <div
                              role="alert"
                              className="p-2.5 rounded-lg bg-[#331418] border border-[#EF4444]/60 text-[11px] text-[#FECACA] flex items-start gap-2"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#F87171]" />
                              <span>
                                Bloqueado: tu cuenta ({profile.gamerTag}) está excluida del reparto. Un creador no puede auto-acreditarse medallas de su propio lote.
                              </span>
                            </div>
                          )}

                          <div className="max-h-40 overflow-y-auto space-y-1">
                            {candidatePlayers.length === 0 ? (
                              <p className="text-[11px] text-[#8B93A1] p-2.5 rounded-lg bg-[#14171C] border border-[#222731]">
                                Escribe al menos 2 letras para buscar a un participante distinto a tu cuenta.
                              </p>
                            ) : (
                              candidatePlayers.map((p) => {
                                const picked = selectedWinner?.id === p.id;
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setSelectedWinner(p)}
                                    className={`w-full p-2 rounded-lg border flex items-center justify-between gap-2 text-left cursor-pointer ${
                                      picked
                                        ? 'bg-[#1F1A2E] border-[#C084FC]'
                                        : 'bg-[#14171C] border-[#222731] hover:border-[#3A4354]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <OperatorAvatar
                                        src={p.avatarUrl}
                                        alt={p.gamerTag}
                                        size="xs"
                                      />
                                      <span className="text-xs font-semibold text-[#F1F3F5] truncate">
                                        {p.gamerTag}
                                      </span>
                                    </div>
                                    {picked && (
                                      <CheckCircle2
                                        className="w-4 h-4 text-[#C084FC] shrink-0"
                                        aria-hidden="true"
                                      />
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!selectedWinner || !selectedItem || awarding}
                          onClick={() => {
                            if (!selectedWinner || !selectedItem) return;
                            setConfirmAction({
                              kind: 'distribute_medal',
                              lot,
                              item: selectedItem,
                              winner: selectedWinner,
                            });
                          }}
                          className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#05120A] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Award className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {awarding
                              ? 'Repartiendo...'
                              : selectedWinner
                              ? `Entregar 1× "${selectedItem.medalName}" a ${selectedWinner.gamerTag}`
                              : 'Selecciona un participante'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal flotante de Confirmar / Cancelar antes de cobrar el Lote Mixto o repartir */}
      <ActionConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.kind === 'distribute_medal'
            ? 'Confirmar reparto a participante'
            : 'Confirmar compra de Lote Mixto'
        }
        itemName={
          confirmAction?.kind === 'distribute_medal'
            ? `1× ${confirmAction.item.medalName}`
            : `Lote Mixto de ${targetLotSize} medallas (-20% OFF)`
        }
        recipientName={
          confirmAction?.kind === 'distribute_medal'
            ? confirmAction.winner.gamerTag
            : 'Bolsa de Eventos (Solo Reparto)'
        }
        description={
          confirmAction?.kind === 'distribute_medal'
            ? `Se ejecutará distribute_event_medal para entregar 1 unidad desde "${confirmAction.lot.eventLabel}" directamente a ${confirmAction.winner.gamerTag}.`
            : `Evento: "${
                eventLabel.trim() || `Bolsa de Eventos (${targetLotSize} medallas)`
              }" · ${getMedalEventScopeLabel(eventScope)}.`
        }
        costLabel={
          confirmAction?.kind === 'distribute_medal'
            ? '1 unidad de tu Bolsa de Eventos'
            : isFounder
            ? '0 LC (Fundador)'
            : `${mixedPricing.totalLc.toLocaleString('es-ES')} LC`
        }
        isFreeFounder={
          confirmAction?.kind === 'distribute_medal' ? true : isFounder
        }
        detailsSlot={
          confirmAction?.kind === 'buy_mixed_lot' ? (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-[#0B0E14] border border-[#252D3D] p-3 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#DDD6FE]">
                  Desglose exacto del lote
                </p>
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {allocationEntries.map((entry) => (
                    <div
                      key={entry.medal.slug}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <TacticalMedalArtwork medal={entry.medal} size="xs" />
                        <span className="font-semibold text-[#F1F3F5] truncate">
                          {entry.qty}× {entry.medal.name}
                        </span>
                      </div>
                      <span className="font-mono-tabular font-bold text-[#6EE7B7] shrink-0">
                        {isFounder
                          ? '0 LC'
                          : `${entry.totalLc.toLocaleString('es-ES')} LC`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#111923] border border-[#38BDF8]/40 text-[11px] text-[#BAE6FD] flex items-start gap-2">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#38BDF8]" />
                <span>
                  Recordatorio: la tarifa de publicación del evento (
                  <strong className="text-[#FDE68A]">10 USD</strong>) es totalmente independiente de este lote en LC.
                </span>
              </div>
            </div>
          ) : undefined
        }
        warningText={
          confirmAction?.kind === 'buy_mixed_lot'
            ? EVENT_LOT_NO_SELF_CREDIT_NOTICE
            : 'No permitido auto-acreditarte medallas de tu propio lote (cannot_credit_to_creator).'
        }
        confirmLabel={
          confirmAction?.kind === 'distribute_medal'
            ? 'Confirmar reparto'
            : 'Confirmar compra'
        }
        cancelLabel="Cancelar"
        busy={buyingLot || awarding}
        busyLabel={
          confirmAction?.kind === 'distribute_medal'
            ? 'Repartiendo...'
            : 'Creando lote...'
        }
        accent={
          confirmAction?.kind === 'distribute_medal' ? 'emerald' : 'purple'
        }
        onCancel={() => {
          if (!buyingLot && !awarding) setConfirmAction(null);
        }}
        onConfirm={async () => {
          if (!confirmAction) return;
          if (confirmAction.kind === 'buy_mixed_lot') {
            await executeBuyMixedLot();
          } else {
            await executeDistributeMedal(
              confirmAction.lot,
              confirmAction.item,
              confirmAction.winner
            );
          }
        }}
      />
    </section>
  );
};
