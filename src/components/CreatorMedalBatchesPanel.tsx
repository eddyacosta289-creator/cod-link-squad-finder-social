import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Info,
  Package,
  RefreshCw,
  Search,
  Send,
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
  CreatorMedalBatchRecord,
  awardMedalFromBatch,
  fetchCreatorMedalBatches,
  fetchTacticalMedalsCatalog,
  purchaseCreatorMedalBatch,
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

export const CreatorMedalBatchesPanel: React.FC<CreatorMedalBatchesPanelProps> = ({
  profile,
  extraPlayersById = {},
  onLinkCoinsChanged,
  viewMode = 'all',
}) => {
  const showBuyForm = viewMode === 'all' || viewMode === 'batches';
  const showAwardList = viewMode === 'all' || viewMode === 'award';
  const isFounder = isStrictFounderAccount(profile);
  const canManageBatches =
    isFounder || Boolean(profile.isCreator || profile.isVerifiedCreator);

  const [catalog, setCatalog] = useState<TacticalMedal[]>(TACTICAL_MEDALS_CATALOG);
  const [batches, setBatches] = useState<CreatorMedalBatchRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Compra de nuevo lote (5, 10 o 15 con 20% OFF)
  const [selectedMedalSlug, setSelectedMedalSlug] = useState<string>(
    TACTICAL_MEDALS_CATALOG[9].slug // MVP por defecto
  );
  const [quantity, setQuantity] = useState<number>(5);
  const [eventScope, setEventScope] = useState<MedalEventScope>('general');
  const [eventLabel, setEventLabel] = useState<string>('');
  const [buyingBatch, setBuyingBatch] = useState(false);

  // Entrega de 1 medalla del lote a un ganador
  const [activeBatchId, setActiveBatchId] = useState<string | null>(null);
  const [playerQuery, setPlayerQuery] = useState('');
  const [remotePlayers, setRemotePlayers] = useState<OtherPlayerProfile[]>([]);
  const [selectedWinner, setSelectedWinner] =
    useState<OtherPlayerProfile | null>(null);
  const [awarding, setAwarding] = useState(false);

  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [confirmBatchAction, setConfirmBatchAction] = useState<
    | { kind: 'buy_batch' }
    | { kind: 'award_medal'; batch: CreatorMedalBatchRecord; winner: OtherPlayerProfile }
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
      const loadedBatches = await fetchCreatorMedalBatches(
        profile.id,
        isFounder,
        loadedCatalog
      );
      setBatches(loadedBatches);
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

  const selectedMedal = useMemo(
    () => catalog.find((m) => m.slug === selectedMedalSlug) ?? catalog[0],
    [catalog, selectedMedalSlug]
  );

  const pricing = useMemo(
    () => getMedalBatchPricing(selectedMedal.priceLc, quantity, isFounder),
    [selectedMedal.priceLc, quantity, isFounder]
  );

  const candidatePlayers = useMemo(() => {
    const byId = new Map<string, OtherPlayerProfile>();
    for (const p of [...remotePlayers, ...Object.values(extraPlayersById)]) {
      if (!p?.id || p.id === profile.id) continue;
      if (!byId.has(p.id)) byId.set(p.id, p);
    }
    const q = playerQuery.trim().toLowerCase();
    const list = Array.from(byId.values());
    if (!q) return list.slice(0, 6);
    return list
      .filter(
        (p) =>
          p.gamerTag.toLowerCase().includes(q) ||
          p.codUid.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [remotePlayers, extraPlayersById, profile.id, playerQuery]);

  if (!canManageBatches) return null;

  const executeBuyBatch = async () => {
    if (buyingBatch) return;
    setFeedback(null);
    setBuyingBatch(true);
    try {
      const res = await purchaseCreatorMedalBatch({
        profile,
        medal: selectedMedal,
        quantity,
        eventScope,
        eventLabel: eventLabel.trim() || `Evento ${selectedMedal.name}`,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.batch) {
        setBatches((prev) => [res.batch!, ...prev]);
        setEventLabel('');
        if (typeof res.newLinkCoins === 'number') {
          onLinkCoinsChanged?.(res.newLinkCoins);
        }
      }
      setConfirmBatchAction(null);
    } finally {
      setBuyingBatch(false);
    }
  };

  const handleBuyBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (buyingBatch) return;
    setConfirmBatchAction({ kind: 'buy_batch' });
  };

  const handleAwardFromBatch = async (batch: CreatorMedalBatchRecord) => {
    if (!selectedWinner || awarding) return;
    setFeedback(null);
    setAwarding(true);
    try {
      const res = await awardMedalFromBatch({
        profile,
        batch,
        recipientId: selectedWinner.id,
        recipientName: selectedWinner.gamerTag,
        catalog,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.updatedBatch) {
        setBatches((prev) =>
          prev.map((b) => (b.id === batch.id ? res.updatedBatch! : b))
        );
        setSelectedWinner(null);
        setPlayerQuery('');
        if (res.updatedBatch.remainingQty <= 0) {
          setActiveBatchId(null);
        }
      }
    } finally {
      setAwarding(false);
    }
  };

  return (
    <section className="bg-[#14171C] border border-[#A855F7]/40 rounded-2xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <h2 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2 flex-wrap">
            <Award className="w-5 h-5 text-[#C084FC]" aria-hidden="true" />
            <span>
              {viewMode === 'award'
                ? 'Premiar Ganadores de Eventos'
                : 'Lotes de Medallas para Eventos'}
            </span>
            {viewMode !== 'award' && (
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
            {viewMode === 'award'
              ? 'Selecciona un lote activo y entrega 1 medalla al ganador (descuenta remaining_qty y guarda el nombre y fecha real del evento).'
              : 'Compra lotes de 5, 10 o 15 medallas con 20% de descuento. Canales de pago y tarifa de evento (10 USD) son independientes.'}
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

      {/* Separación explícita: Evento (10 USD) vs. Lotes de Medallas (LC con 20% OFF) */}
      <div className="p-3 rounded-xl bg-[#111923] border border-[#38BDF8]/40 text-[11px] sm:text-xs text-[#D1D5DB] flex items-start gap-2">
        <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          La tarifa de publicación de un evento (<strong className="text-[#FDE68A]">10 USD</strong>) es totalmente independiente de la compra de lotes de medallas (<strong className="text-[#6EE7B7]">Link Coins con 20% OFF</strong>).
        </span>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
            feedback.ok
              ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
              : 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
          }`}
        >
          {feedback.ok && (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Formulario para comprar lote de medallas (5, 10 o 15 con 20% OFF) */}
      {showBuyForm && (
      <form
        onSubmit={handleBuyBatch}
        className="p-4 rounded-xl bg-[#0E1116] border border-[#232832] space-y-3.5"
      >
        <div className="flex items-center gap-3">
          <TacticalMedalArtwork medal={selectedMedal} size="md" />
          <div className="min-w-0 flex-1">
            <label
              htmlFor="batch-medal-select"
              className="block text-[11px] font-semibold text-[#9CA3AF] mb-1"
            >
              Medalla del lote (16 disponibles)
            </label>
            <select
              id="batch-medal-select"
              value={selectedMedalSlug}
              onChange={(e) => setSelectedMedalSlug(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#14171C] border border-[#2C3442] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#C084FC]"
            >
              {catalog.map((m) => (
                <option key={m.slug} value={m.slug}>
                  {m.name} (
                  {isFounder
                    ? '0 LC · Fundador'
                    : `Base ${m.priceLc.toLocaleString('es-ES')} LC · -20% en lote`}
                  )
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="batch-scope-select"
              className="block text-[11px] font-semibold text-[#9CA3AF] mb-1"
            >
              Sección / tipo de evento
            </label>
            <select
              id="batch-scope-select"
              value={eventScope}
              onChange={(e) => setEventScope(e.target.value as MedalEventScope)}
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
              htmlFor="batch-event-label"
              className="block text-[11px] font-semibold text-[#9CA3AF] mb-1"
            >
              Nombre del evento (visible en la medalla)
            </label>
            <input
              id="batch-event-label"
              type="text"
              value={eventLabel}
              onChange={(e) => setEventLabel(e.target.value)}
              placeholder="Ej. Torneo Relámpago BR"
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#14171C] border border-[#2C3442] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#C084FC]"
            />
          </div>
        </div>

        {/* Selector de lotes 5, 10, 15 con 20% OFF */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-[#9CA3AF]">
            Tamaño del lote (20% OFF por medalla):
          </p>
          <div className="grid grid-cols-3 gap-2">
            {MEDAL_BATCH_QUANTITIES.map((qty) => {
              const qp = getMedalBatchPricing(selectedMedal.priceLc, qty, isFounder);
              const selected = quantity === qty;
              return (
                <button
                  key={qty}
                  type="button"
                  onClick={() => setQuantity(qty)}
                  className={`p-2.5 rounded-xl border text-center cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#261B38] border-[#C084FC] text-[#F3E8FF]'
                      : 'bg-[#14171C] border-[#2C3442] text-[#CBD5E1] hover:border-[#4B5563]'
                  }`}
                >
                  <p className="text-xs sm:text-sm font-bold font-mono-tabular">
                    Lote {qty}
                  </p>
                  <p className="text-[10px] text-[#9CA3AF] line-through font-mono-tabular">
                    {qp.baseTotalLc.toLocaleString('es-ES')} LC
                  </p>
                  <p className="text-[11px] sm:text-xs font-extrabold text-[#6EE7B7] font-mono-tabular">
                    {isFounder
                      ? '0 LC'
                      : `${qp.totalLc.toLocaleString('es-ES')} LC`}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Resumen de precio unitario con 20% OFF */}
        <div className="p-3 rounded-xl bg-[#14171C] border border-[#2C3442] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <p className="text-[#9CA3AF]">
              Referencia unitaria:{' '}
              <span className="line-through font-mono-tabular">
                {pricing.baseUnitLc.toLocaleString('es-ES')} LC
              </span>{' '}
              →{' '}
              <strong className="text-[#6EE7B7] font-mono-tabular">
                {isFounder
                  ? '0 LC'
                  : `${pricing.discountedUnitLc.toLocaleString('es-ES')} LC`}
              </strong>{' '}
              c/u (-20%)
            </p>
            {!isFounder && (
              <p className="text-[11px] text-[#FBBF24] font-mono-tabular">
                Ahorras {pricing.savingsLc.toLocaleString('es-ES')} LC en este lote
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={buyingBatch}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Coins className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {buyingBatch
                ? 'Procesando...'
                : isFounder
                ? `Crear lote ${quantity}× (0 LC)`
                : `Comprar lote (${pricing.totalLc.toLocaleString('es-ES')} LC)`}
            </span>
          </button>
        </div>
      </form>
      )}

      {/* Inventario de lotes activos y entrega a ganadores */}
      {showAwardList && (
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#DDD6FE] flex items-center gap-1.5">
          <Package className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
          <span>Mis lotes activos ({batches.length})</span>
        </h3>

        {batches.length === 0 ? (
          <p className="text-xs text-[#8B93A1] p-3.5 rounded-xl bg-[#0E1116] border border-[#222731]">
            Todavía no tienes lotes comprados. Crea un lote de 5, 10 o 15 medallas arriba para premiar a los ganadores.
          </p>
        ) : (
          <div className="space-y-2.5">
            {batches.map((batch) => {
              const medalObj =
                catalog.find((m) => m.slug === batch.medalSlug) ?? catalog[0];
              const isExpanded = activeBatchId === batch.id;
              const depleted = batch.remainingQty <= 0;
              return (
                <div
                  key={batch.id}
                  className="p-3.5 rounded-xl bg-[#0E1116] border border-[#252B36] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TacticalMedalArtwork medal={medalObj} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
                          {batch.medalName}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF] truncate">
                          {batch.eventLabel} · {getMedalEventScopeLabel(batch.eventScope)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-mono-tabular font-bold ${
                          depleted
                            ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                            : 'bg-emerald-500/15 border-emerald-500/40 text-[#6EE7B7]'
                        }`}
                      >
                        {batch.remainingQty} / {batch.totalQty} disp.
                      </span>
                      {!depleted && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveBatchId(isExpanded ? null : batch.id);
                            setSelectedWinner(null);
                            setFeedback(null);
                          }}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#C084FC]/50 text-[#F3E8FF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Entregar</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && !depleted && (
                    <div className="pt-3 border-t border-[#222731] space-y-2.5">
                      <div className="relative">
                        <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={playerQuery}
                          onChange={(e) => setPlayerQuery(e.target.value)}
                          placeholder="Buscar ganador por Gamer Tag o ID..."
                          className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl bg-[#14171C] border border-[#2C3442] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#C084FC]"
                        />
                      </div>

                      <div className="max-h-36 overflow-y-auto space-y-1">
                        {candidatePlayers.map((p) => {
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
                        })}
                      </div>

                      <button
                        type="button"
                        disabled={!selectedWinner || awarding}
                        onClick={() => {
                          if (!selectedWinner) return;
                          setConfirmBatchAction({
                            kind: 'award_medal',
                            batch,
                            winner: selectedWinner,
                          });
                        }}
                        className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#05120A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Award className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {awarding
                            ? 'Entregando...'
                            : selectedWinner
                            ? `Entregar 1 medalla a ${selectedWinner.gamerTag}`
                            : 'Selecciona un ganador'}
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

      <ActionConfirmModal
        open={Boolean(confirmBatchAction)}
        title={
          confirmBatchAction?.kind === 'award_medal'
            ? 'Confirmar entrega de medalla'
            : 'Confirmar compra de lote'
        }
        itemName={
          confirmBatchAction?.kind === 'award_medal'
            ? `${confirmBatchAction.batch.medalName} (1 unidad del lote)`
            : `${selectedMedal.name} × ${quantity} unidades (-20% OFF)`
        }
        recipientName={
          confirmBatchAction?.kind === 'award_medal'
            ? confirmBatchAction.winner.gamerTag
            : undefined
        }
        description={
          confirmBatchAction?.kind === 'award_medal'
            ? `Se descontará 1 unidad de remaining_qty del evento "${confirmBatchAction.batch.eventLabel}" y quedará grabada en el perfil público del ganador.`
            : `Etiqueta del evento: "${
                eventLabel.trim() || `Evento ${selectedMedal.name}`
              }" · ${getMedalEventScopeLabel(eventScope)}. La tarifa de publicación del evento (10 USD) es independiente.`
        }
        costLabel={
          confirmBatchAction?.kind === 'award_medal'
            ? '1 unidad de tu lote'
            : isFounder
            ? '0 LC (Fundador)'
            : `${pricing.totalLc.toLocaleString('es-ES')} LC`
        }
        isFreeFounder={
          confirmBatchAction?.kind === 'award_medal' ? true : isFounder
        }
        confirmLabel={
          confirmBatchAction?.kind === 'award_medal'
            ? 'Entregar medalla'
            : 'Confirmar compra'
        }
        cancelLabel="Cancelar"
        busy={buyingBatch || awarding}
        busyLabel={
          confirmBatchAction?.kind === 'award_medal'
            ? 'Entregando...'
            : 'Comprando lote...'
        }
        accent={confirmBatchAction?.kind === 'award_medal' ? 'emerald' : 'purple'}
        onCancel={() => {
          if (!buyingBatch && !awarding) setConfirmBatchAction(null);
        }}
        onConfirm={async () => {
          if (!confirmBatchAction) return;
          if (confirmBatchAction.kind === 'buy_batch') {
            await executeBuyBatch();
          } else {
            await handleAwardFromBatch(confirmBatchAction.batch);
            setConfirmBatchAction(null);
          }
        }}
      />
    </section>
  );
};
