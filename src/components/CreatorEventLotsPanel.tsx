import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Dice5,
  Gift,
  LifeBuoy,
  Package,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import {
  CREATOR_EVENT_LOT_BAG_UPDATED_EVENT,
  CREATOR_EVENT_LOT_CATALOG,
  CREATOR_EVENT_LOT_DISTRIBUTIONS_UPDATED_EVENT,
  CreatorEventLotBag,
  CreatorEventLotCatalogItem,
  CreatorEventLotDistribution,
  CreatorEventLotId,
  SupportTicketPrefill,
  buildDistributionSupportPrefill,
  canUseCreatorEventLots,
  deliverCreatorEventLotToWinner,
  fetchCreatorEventLotDistributions,
  fetchEventParticipantsForDraw,
  getCreatorEventLotBag,
  refreshCreatorEventLotBag,
} from '../services/creatorEventLotsService';
import {
  BufferedReceiptFile,
  materializePaymentReceiptInMemory,
  uploadPaymentReceiptMedia,
} from '../services/mediaStorageService';
import { createPurchaseRequestInSupabase } from '../services/purchaseRequestsService';
import { isStrictFounderAccount } from '../services/sessionService';
import { creditLinkCoinsDirectAsFounder } from '../services/purchaseRequestsService';
import {
  CreatorEventParticipantRecord,
  CreatorEventRecord,
  OtherPlayerProfile,
  UserProfile,
} from '../types/codlink';
import { FounderPaymentMethodsCard } from './FounderPaymentMethodsCard';
import { OperatorAvatar } from './OperatorAvatar';

interface CreatorEventLotsPanelProps {
  viewMode: 'buy' | 'draw';
  profile: UserProfile;
  events: CreatorEventRecord[];
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  onGoToBuy?: () => void;
  onReportDeliveryIssue?: (prefill: SupportTicketPrefill) => void;
}

function formatDateTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Date(ts).toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const CreatorEventLotsPanel: React.FC<CreatorEventLotsPanelProps> = ({
  viewMode,
  profile,
  events,
  extraPlayersById = {},
  onGoToBuy,
  onReportDeliveryIssue,
}) => {
  const allowed = canUseCreatorEventLots(profile);
  const isFounder = isStrictFounderAccount(profile);

  const [bag, setBag] = useState<CreatorEventLotBag>(() =>
    getCreatorEventLotBag(profile.id)
  );
  const [refreshingBag, setRefreshingBag] = useState(false);

  // Estado compra 20% OFF
  const [selectedBuyLot, setSelectedBuyLot] =
    useState<CreatorEventLotCatalogItem | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'paypal' | 'binance_pay'>(
    'paypal'
  );
  const [receiptFile, setReceiptFile] = useState<BufferedReceiptFile | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const receiptPreviewRef = useRef<string | null>(null);
  receiptPreviewRef.current = receiptPreview;
  const [submittingBuy, setSubmittingBuy] = useState(false);
  const [buyFeedback, setBuyFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Estado sortear / entregar lotes
  const manageableEvents = useMemo(() => {
    if (isFounder) return events;
    return events.filter((ev) => ev.creatorId === profile.id);
  }, [events, isFounder, profile.id]);

  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => manageableEvents[0]?.id ?? ''
  );
  const [participants, setParticipants] = useState<
    CreatorEventParticipantRecord[]
  >([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [selectedWinnerId, setSelectedWinnerId] = useState<string>('');
  const [selectedDrawLotId, setSelectedDrawLotId] =
    useState<CreatorEventLotId>('combo-lote-1');
  const [isRolling, setIsRolling] = useState(false);
  const [rollingTag, setRollingTag] = useState<string>('');
  const [deliverBusy, setDeliverBusy] = useState(false);
  const [deliverFeedback, setDeliverFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [distributions, setDistributions] = useState<
    CreatorEventLotDistribution[]
  >([]);
  const [lastDistribution, setLastDistribution] =
    useState<CreatorEventLotDistribution | null>(null);

  const selectedEvent = useMemo(
    () => manageableEvents.find((ev) => ev.id === selectedEventId) ?? null,
    [manageableEvents, selectedEventId]
  );

  const syncBagAndHistory = useCallback(async () => {
    if (!allowed) return;
    setRefreshingBag(true);
    try {
      const [freshBag, freshDist] = await Promise.all([
        refreshCreatorEventLotBag(profile.id),
        fetchCreatorEventLotDistributions(isFounder ? undefined : profile.id),
      ]);
      setBag(freshBag);
      setDistributions(freshDist);
    } finally {
      setRefreshingBag(false);
    }
  }, [allowed, isFounder, profile.id]);

  useEffect(() => {
    syncBagAndHistory().catch(() => {});
  }, [syncBagAndHistory]);

  useEffect(() => {
    const onBag = (ev: Event) => {
      const detail = (ev as CustomEvent<CreatorEventLotBag>).detail;
      if (detail && detail.creatorId === profile.id) {
        setBag(detail);
      }
    };
    const onDist = (ev: Event) => {
      const detail = (ev as CustomEvent<CreatorEventLotDistribution[]>).detail;
      if (Array.isArray(detail)) {
        setDistributions(
          isFounder ? detail : detail.filter((d) => d.creator_id === profile.id)
        );
      }
    };
    window.addEventListener(CREATOR_EVENT_LOT_BAG_UPDATED_EVENT, onBag);
    window.addEventListener(
      CREATOR_EVENT_LOT_DISTRIBUTIONS_UPDATED_EVENT,
      onDist
    );
    return () => {
      window.removeEventListener(CREATOR_EVENT_LOT_BAG_UPDATED_EVENT, onBag);
      window.removeEventListener(
        CREATOR_EVENT_LOT_DISTRIBUTIONS_UPDATED_EVENT,
        onDist
      );
    };
  }, [isFounder, profile.id]);

  useEffect(() => {
    if (!selectedEventId && manageableEvents[0]?.id) {
      setSelectedEventId(manageableEvents[0].id);
    }
  }, [manageableEvents, selectedEventId]);

  useEffect(() => {
    if (viewMode !== 'draw' || !selectedEventId) {
      setParticipants([]);
      return;
    }
    let active = true;
    setLoadingParticipants(true);
    fetchEventParticipantsForDraw(
      selectedEventId,
      selectedEvent?.participants ?? []
    )
      .then((list) => {
        if (!active) return;
        setParticipants(list);
        if (list.length > 0 && !list.some((p) => p.userId === selectedWinnerId)) {
          setSelectedWinnerId(list[0].userId);
        }
      })
      .finally(() => {
        if (active) setLoadingParticipants(false);
      });
    return () => {
      active = false;
    };
  }, [viewMode, selectedEventId, selectedEvent, selectedWinnerId]);

  useEffect(() => {
    return () => {
      if (receiptPreviewRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(receiptPreviewRef.current);
      }
    };
  }, []);

  if (!allowed) return null;

  const eligibleParticipants = participants.filter(
    (p) => p.paymentStatus !== 'rejected' && Boolean(p.userId)
  );
  const selectedWinner =
    eligibleParticipants.find((p) => p.userId === selectedWinnerId) ?? null;
  const currentLotStock = bag[selectedDrawLotId] ?? 0;
  const hasStockForSelected = isFounder || currentLotStock > 0;

  const clearReceipt = () => {
    if (receiptPreview?.startsWith('blob:')) {
      URL.revokeObjectURL(receiptPreview);
    }
    setReceiptFile(null);
    setReceiptPreview(null);
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    setBuyFeedback(null);
    if (!file) {
      clearReceipt();
      return;
    }
    try {
      const buffered = await materializePaymentReceiptInMemory(file);
      if (receiptPreview?.startsWith('blob:')) {
        URL.revokeObjectURL(receiptPreview);
      }
      setReceiptFile(buffered);
      setReceiptPreview(buffered.previewDataUrl);
    } catch (err) {
      clearReceipt();
      setBuyFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo leer el comprobante en tu dispositivo. Vuelve a seleccionar la imagen.',
      });
    }
  };

  const handleSubmitCreatorLotPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBuyLot || submittingBuy) return;
    if (!receiptFile) {
      setBuyFeedback({
        ok: false,
        message: 'Adjunta la captura de pantalla de tu comprobante de pago.',
      });
      return;
    }
    setSubmittingBuy(true);
    setBuyFeedback(null);
    try {
      const receiptUrl = await uploadPaymentReceiptMedia(receiptFile);
      await createPurchaseRequestInSupabase({
        currentUser: profile,
        requestType: 'creator_event_lot',
        packageId: selectedBuyLot.packageId,
        packageName: `${selectedBuyLot.label} (Creador 20% OFF)`,
        coinsAmount: 0,
        usdAmount: selectedBuyLot.creatorUsdPrice,
        paymentMethod,
        receiptUrl,
        playersById: extraPlayersById,
      });
      clearReceipt();
      setSelectedBuyLot(null);
      setBuyFeedback({
        ok: true,
        message: `¡Solicitud de ${selectedBuyLot.label} enviada (${selectedBuyLot.creatorUsdPrice.toFixed(
          2
        )} USD)! Cuando ${profile.isFounder ? 'se apruebe' : 'Eddyboom28 la apruebe'}, se sumará a tu Bolsa de Lotes de Eventos (no a tu inventario personal).`,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo enviar tu comprobante. Inténtalo nuevamente.';
      if (
        message.toLowerCase().includes('expiró') ||
        message.toLowerCase().includes('notreadableerror')
      ) {
        clearReceipt();
      }
      setBuyFeedback({
        ok: false,
        message,
      });
    } finally {
      setSubmittingBuy(false);
    }
  };

  const handleRandomDraw = () => {
    if (eligibleParticipants.length === 0 || isRolling) return;
    setIsRolling(true);
    setDeliverFeedback(null);
    let ticks = 0;
    const totalTicks = 16;
    const timer = window.setInterval(() => {
      ticks += 1;
      const pick =
        eligibleParticipants[
          Math.floor(Math.random() * eligibleParticipants.length)
        ];
      setRollingTag(pick.gamerTag);
      if (ticks >= totalTicks) {
        window.clearInterval(timer);
        setSelectedWinnerId(pick.userId);
        setRollingTag('');
        setIsRolling(false);
      }
    }, 85);
  };

  const handleDeliverLot = async () => {
    if (!selectedEvent || !selectedWinner || deliverBusy) return;
    if (!hasStockForSelected) {
      setDeliverFeedback({
        ok: false,
        message: 'Sin stock — compra más lotes con 20% OFF.',
      });
      return;
    }
    setDeliverBusy(true);
    setDeliverFeedback(null);
    try {
      const res = await deliverCreatorEventLotToWinner({
        creatorProfile: profile,
        eventId: selectedEvent.id,
        eventTitle: selectedEvent.title,
        winner: {
          userId: selectedWinner.userId,
          gamerTag: selectedWinner.gamerTag,
          avatarUrl: selectedWinner.avatarUrl,
        },
        lotId: selectedDrawLotId,
        playersById: extraPlayersById,
        founderCreditCoinsFn: isFounder
          ? async ({ founderId, targetUserId, coinsAmount, packageName }) => {
              const r = await creditLinkCoinsDirectAsFounder({
                founderId,
                targetUserId,
                coinsAmount,
                packageName,
              });
              return { ok: r.ok, errorMessage: r.errorMessage };
            }
          : undefined,
      });
      setBag(res.nextBag);
      if (res.distribution) {
        setLastDistribution(res.distribution);
        setDistributions((prev) => [
          res.distribution!,
          ...prev.filter((d) => d.id !== res.distribution!.id),
        ]);
      }
      setDeliverFeedback({ ok: res.ok, message: res.message });
    } finally {
      setDeliverBusy(false);
    }
  };

  const handleReportIssue = (dist?: CreatorEventLotDistribution | null) => {
    if (!onReportDeliveryIssue) return;
    if (dist) {
      onReportDeliveryIssue(buildDistributionSupportPrefill(dist));
      return;
    }
    onReportDeliveryIssue({
      category: 'purchase_bundle',
      eventId: selectedEvent?.id || '',
      description: [
        'Fallo de entrega de lote de evento',
        `• event_id: ${selectedEvent?.id || 'No seleccionado'}`,
        `• Evento: ${selectedEvent?.title || 'Sin título'}`,
        `• creator_id: ${profile.id} (${profile.gamerTag})`,
        `• winner_id: ${selectedWinner?.userId || 'No seleccionado'} (${selectedWinner?.gamerTag || 'N/A'})`,
        `• lote_tipo: ${selectedDrawLotId}`,
        '',
        'Describe el fallo observado:',
      ].join('\n'),
    });
  };

  const BagSummaryRow = (
    <div className="grid grid-cols-3 gap-2">
      {CREATOR_EVENT_LOT_CATALOG.map((lot) => {
        const qty = bag[lot.bundleId] ?? 0;
        return (
          <div
            key={`bag-${lot.bundleId}`}
            className="p-2.5 sm:p-3 rounded-xl bg-[#0D1118] border border-[#252E3E] flex flex-col gap-0.5"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
              {lot.shortLabel} disponibles
            </span>
            <span
              className={`font-display text-xl font-bold font-mono-tabular ${
                qty > 0 || isFounder ? 'text-[#F5C451]' : 'text-[#6B7280]'
              }`}
            >
              {isFounder ? `${qty} (∞)` : qty}
            </span>
          </div>
        );
      })}
    </div>
  );

  if (viewMode === 'buy') {
    return (
      <section className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#16130B] via-[#12161E] to-[#0E1520] border border-[#E2A43B]/45 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E2A43B]/15 border border-[#E2A43B]/45 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
              <Sparkles className="w-3 h-3" />
              <span>Exclusivo Creadores Verificados · 20% OFF</span>
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#F5C451]" />
              <span>Comprar Lotes para Eventos (20% OFF)</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Se envían mediante el flujo privado de comprobantes (<code>payment-receipts</code>). Al aprobarse, se suman a tu <strong>Bolsa de Lotes de Eventos</strong> y NO a tu inventario personal.
            </p>
          </div>
          <button
            type="button"
            disabled={refreshingBag}
            onClick={() => syncBagAndHistory().catch(() => {})}
            className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#1A202B] hover:bg-[#232B39] border border-[#2C3545] text-[11px] font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshingBag ? 'animate-spin' : ''}`}
            />
            <span>Actualizar bolsa</span>
          </button>
        </div>

        {BagSummaryRow}

        {buyFeedback && (
          <div
            role="status"
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              buyFeedback.ok
                ? 'bg-emerald-500/12 border-emerald-400/45 text-emerald-200'
                : 'bg-red-500/12 border-red-400/45 text-red-200'
            }`}
          >
            {buyFeedback.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{buyFeedback.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {CREATOR_EVENT_LOT_CATALOG.map((lot) => {
            const isSelected = selectedBuyLot?.bundleId === lot.bundleId;
            return (
              <div
                key={lot.bundleId}
                className={`p-3.5 rounded-2xl border flex flex-col justify-between gap-3 transition-all ${
                  isSelected
                    ? 'bg-[#1D180E] border-[#F5C451] shadow-[0_0_24px_rgba(245,196,81,0.18)]'
                    : 'bg-[#0D1118] border-[#252E3E] hover:border-[#E2A43B]/60'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-[#F1F3F5]">
                      {lot.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-bold text-emerald-300">
                      -20% OFF
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-2xl font-bold font-mono-tabular text-[#F5C451]">
                      ${lot.creatorUsdPrice.toFixed(2)}
                    </span>
                    <span className="text-xs font-mono-tabular line-through text-[#6B7280]">
                      ${lot.originalUsdPrice.toFixed(2)} USD
                    </span>
                  </div>

                  <ul className="space-y-1 text-[11px] text-[#CBD5E1] pt-1 border-t border-[#1F2735]">
                    <li className="flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-[#FACC15]" />
                      <span>{lot.coins.toLocaleString('es-ES')} Link Coins</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>
                        {lot.tacticalPicks} vales tácticos + {lot.vipPicks} vales VIP
                      </span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{lot.wheelTickets} Tickets de Ruleta</span>
                    </li>
                    {lot.medals > 0 && (
                      <li className="flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5 text-[#F5C451]" />
                        <span>{lot.medals} Medallas Tácticas</span>
                      </li>
                    )}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedBuyLot(lot);
                    setBuyFeedback(null);
                  }}
                  className={`w-full min-h-[38px] px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#F5C451] text-[#0B0D10]'
                      : 'bg-[#19202C] hover:bg-[#232C3B] border border-[#2F3B4F] text-[#F1F3F5]'
                  }`}
                >
                  {isSelected
                    ? 'Seleccionado — subir comprobante'
                    : `Comprar ${lot.shortLabel} ($${lot.creatorUsdPrice.toFixed(2)})`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Flujo de Recarga asistida / Comprobante privado (payment-receipts) */}
        {selectedBuyLot && (
          <form
            onSubmit={handleSubmitCreatorLotPurchase}
            className="p-4 rounded-2xl bg-[#0B0E14] border border-[#E2A43B]/45 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#FDE68A]">
                Comprobante para {selectedBuyLot.label} · ${selectedBuyLot.creatorUsdPrice.toFixed(2)} USD
              </p>
              <button
                type="button"
                onClick={() => {
                  clearReceipt();
                  setBuyFeedback(null);
                  setSelectedBuyLot(null);
                }}
                className="text-xs text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
              >
                Cancelar
              </button>
            </div>

            <FounderPaymentMethodsCard
              amountUsd={selectedBuyLot.creatorUsdPrice}
              conceptLabel={`${selectedBuyLot.label} (Bolsa Creador 20% OFF)`}
              gamerTag={profile.gamerTag}
              codUid={profile.codUid}
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('paypal')}
                className={`min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer ${
                  paymentMethod === 'paypal'
                    ? 'bg-[#0070BA]/25 border-[#0070BA] text-[#93C5FD]'
                    : 'bg-[#12161E] border-[#252D3B] text-[#9CA3AF]'
                }`}
              >
                Pagué por PayPal
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('binance_pay')}
                className={`min-h-[36px] rounded-xl border text-xs font-bold cursor-pointer ${
                  paymentMethod === 'binance_pay'
                    ? 'bg-[#F0B90B]/20 border-[#F0B90B] text-[#FDE68A]'
                    : 'bg-[#12161E] border-[#252D3B] text-[#9CA3AF]'
                }`}
              >
                Pagué por Binance Pay
              </button>
            </div>

            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#151B25] hover:bg-[#1D2533] border border-[#2C3648] text-xs font-semibold text-[#E5E7EB] cursor-pointer">
                <Upload className="w-4 h-4 text-[#F5C451]" />
                <span>
                  {receiptFile
                    ? 'Cambiar comprobante'
                    : 'Subir captura del comprobante (privado)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleReceiptChange}
                  className="sr-only"
                />
              </label>
              {receiptPreview && (
                <div className="flex items-start gap-3">
                  <img
                    src={receiptPreview}
                    alt="Vista previa del comprobante"
                    className="max-h-36 rounded-xl border border-[#2C3648] bg-black object-contain"
                  />
                  <button
                    type="button"
                    onClick={clearReceipt}
                    className="text-xs text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Quitar
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#9CA3AF]">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Solicitud etiquetada como <code className="text-[#7DD3FC]">creator_event_lot</code>. Al aprobarse se acredita exclusivamente en tu Bolsa de Eventos.
              </span>
            </div>

            <button
              type="submit"
              disabled={submittingBuy || !receiptFile}
              className="w-full min-h-[42px] rounded-xl bg-[#E2A43B] hover:bg-[#F5C451] text-[#0B0D10] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              <span>
                {submittingBuy
                  ? 'Subiendo comprobante...'
                  : `Enviar solicitud · $${selectedBuyLot.creatorUsdPrice.toFixed(2)} USD`}
              </span>
            </button>
          </form>
        )}
      </section>
    );
  }

  // viewMode === 'draw' -> Pestaña "Sortear / Entregar Lotes"
  return (
    <section className="space-y-4">
      <div className="p-4 sm:p-5 rounded-2xl bg-[#11151D] border border-[#E2A43B]/40 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <Dice5 className="w-5 h-5 text-[#F5C451]" />
              <span>Sortear / Entregar Lotes</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Elige un evento, selecciona al ganador manualmente o sortea aleatoriamente y entrega 1 lote desde tu Bolsa con notificación prioritaria.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={refreshingBag}
              onClick={() => syncBagAndHistory().catch(() => {})}
              className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#1A202B] hover:bg-[#232B39] border border-[#2C3545] text-[11px] font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshingBag ? 'animate-spin' : ''}`}
              />
              <span>Sincronizar</span>
            </button>
            {onReportDeliveryIssue && (
              <button
                type="button"
                onClick={() => handleReportIssue(lastDistribution)}
                className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#2A181A] hover:bg-[#381F22] border border-[#7F2932] text-[11px] font-bold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LifeBuoy className="w-3.5 h-3.5" />
                <span>Reportar fallo de entrega</span>
              </button>
            )}
          </div>
        </div>

        {BagSummaryRow}

        {deliverFeedback && (
          <div
            role="status"
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              deliverFeedback.ok
                ? 'bg-emerald-500/12 border-emerald-400/45 text-emerald-200'
                : 'bg-red-500/12 border-red-400/45 text-red-200'
            }`}
          >
            {deliverFeedback.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{deliverFeedback.message}</span>
          </div>
        )}

        {/* Paso 1: Seleccionar Evento y Lote */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
              1. Evento (creator_events)
            </label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="w-full min-h-[40px] rounded-xl bg-[#0B0E14] border border-[#283142] px-3 text-xs font-semibold text-[#F1F3F5] focus:border-[#E2A43B] focus:outline-none"
            >
              {manageableEvents.length === 0 ? (
                <option value="">No hay eventos disponibles</option>
              ) : (
                manageableEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.participants?.length ?? 0} inscritos)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
              2. Lote a entregar desde tu Bolsa
            </label>
            <select
              value={selectedDrawLotId}
              onChange={(e) =>
                setSelectedDrawLotId(e.target.value as CreatorEventLotId)
              }
              className="w-full min-h-[40px] rounded-xl bg-[#0B0E14] border border-[#283142] px-3 text-xs font-semibold text-[#F1F3F5] focus:border-[#E2A43B] focus:outline-none"
            >
              {CREATOR_EVENT_LOT_CATALOG.map((lot) => (
                <option key={lot.bundleId} value={lot.bundleId}>
                  {lot.label} — {lot.coins.toLocaleString('es-ES')} LC +{' '}
                  {lot.tacticalPicks} Tácticos + {lot.vipPicks} VIP (Stock:{' '}
                  {isFounder ? `${bag[lot.bundleId]} / ∞` : bag[lot.bundleId]})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Paso 2: Participantes y Sorteo */}
        <div className="p-3.5 rounded-2xl bg-[#0B0E14] border border-[#222A38] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#F1F3F5]">
              <Users className="w-4 h-4 text-[#38BDF8]" />
              <span>
                Participantes inscritos ({eligibleParticipants.length})
              </span>
            </div>
            <button
              type="button"
              disabled={eligibleParticipants.length === 0 || isRolling}
              onClick={handleRandomDraw}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/55 text-xs font-bold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Dice5 className={`w-4 h-4 ${isRolling ? 'animate-spin' : ''}`} />
              <span>
                {isRolling ? `Sorteando... ${rollingTag}` : 'Sortear ganador aleatorio'}
              </span>
            </button>
          </div>

          {loadingParticipants ? (
            <p className="text-xs text-[#9CA3AF] py-4 text-center">
              Cargando participantes de creator_event_participants...
            </p>
          ) : eligibleParticipants.length === 0 ? (
            <p className="text-xs text-[#9CA3AF] py-4 text-center">
              Aún no hay participantes inscritos o confirmados en este evento.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
              {eligibleParticipants.map((p) => {
                const active = p.userId === selectedWinnerId;
                const isRollingHighlight =
                  isRolling && rollingTag === p.gamerTag;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedWinnerId(p.userId)}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-all ${
                      active
                        ? 'bg-[#211B0E] border-[#F5C451] shadow-[0_0_16px_rgba(245,196,81,0.22)]'
                        : isRollingHighlight
                        ? 'bg-sky-500/15 border-sky-400'
                        : 'bg-[#12161E] border-[#242B37] hover:border-[#3A4458]'
                    }`}
                  >
                    <OperatorAvatar
                      src={p.avatarUrl || ''}
                      alt={p.gamerTag}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#F1F3F5] truncate">
                        {p.gamerTag}
                      </p>
                      <p className="text-[10px] text-[#8B93A1] truncate">
                        {p.paymentStatus === 'confirmed'
                          ? 'Pago confirmado'
                          : 'Inscrito'}
                      </p>
                    </div>
                    {active && (
                      <Trophy className="w-4 h-4 text-[#F5C451] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Paso 3: Botón de Entrega */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {!hasStockForSelected ? (
            <div className="flex flex-wrap items-center gap-2.5 w-full justify-between p-3 rounded-xl bg-[#2A1719] border border-[#6E2730]">
              <span className="text-xs font-bold text-[#FCA5A5]">
                Sin stock — compra más lotes con 20% OFF
              </span>
              {onGoToBuy && (
                <button
                  type="button"
                  onClick={onGoToBuy}
                  className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#F5C451] text-[#0B0D10] text-xs font-bold cursor-pointer"
                >
                  Comprar con 20% OFF
                </button>
              )}
            </div>
          ) : null}

          <button
            type="button"
            disabled={
              deliverBusy ||
              !hasStockForSelected ||
              !selectedEvent ||
              !selectedWinner
            }
            onClick={handleDeliverLot}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#E2A43B] to-[#F5C451] hover:brightness-110 text-[#0B0D10] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
            <span>
              {deliverBusy
                ? 'Entregando lote al ganador...'
                : !hasStockForSelected
                ? 'Sin stock — compra más lotes con 20% OFF'
                : selectedWinner
                ? `Entregar Lote al ganador (${selectedWinner.gamerTag})`
                : 'Selecciona un ganador para entregar'}
            </span>
          </button>
        </div>
      </div>

      {/* Historial de Auditoría (event_medal_distributions) */}
      <div className="p-4 rounded-2xl bg-[#11151D] border border-[#242B37] space-y-3">
        <h4 className="font-display text-sm sm:text-base font-bold text-[#F1F3F5]">
          Auditoría de entregas de lotes ({distributions.length})
        </h4>
        {distributions.length === 0 ? (
          <p className="text-xs text-[#8B93A1]">
            Aún no hay entregas registradas desde tu Bolsa de Lotes de Eventos.
          </p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {distributions.map((dist) => (
              <div
                key={dist.id}
                className="p-3 rounded-xl bg-[#0B0E14] border border-[#222A38] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-bold text-[#F1F3F5]">
                    {dist.lote_label} → {dist.winner_tag}{' '}
                    <span className="text-[#9CA3AF] font-normal">
                      · {dist.event_title}
                    </span>
                  </p>
                  <p className="text-[10px] text-[#8B93A1] font-mono-tabular">
                    event_id: {dist.event_id} · ${dist.precio_creador.toFixed(2)} USD ·{' '}
                    {formatDateTime(dist.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                      dist.estado === 'entregado'
                        ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                        : dist.estado === 'pendiente_acreditacion_lc'
                        ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                        : 'bg-red-500/15 border-red-400/45 text-red-200'
                    }`}
                  >
                    {dist.estado}
                  </span>
                  {onReportDeliveryIssue && (
                    <button
                      type="button"
                      onClick={() => handleReportIssue(dist)}
                      className="text-[10px] font-semibold text-[#FCA5A5] hover:underline cursor-pointer"
                    >
                      Reportar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
