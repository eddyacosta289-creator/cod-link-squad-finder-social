import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Gift,
  History,
  Lock,
  Sparkles,
  Ticket,
  X,
  Zap,
} from 'lucide-react';
import { VIP_GIFTS_CATALOG } from '../data/gifts';
import {
  FREE_DAILY_WHEEL_SPINS,
  WHEEL_TICKET_PACKS,
  WheelPrize,
  WheelSpinSource,
  WheelState,
  WheelTicketPack,
  getWheelChancePercent,
} from '../services/tacticalWheelService';
import { UserProfile } from '../types/codlink';
import { GiftArtwork } from './GiftArtwork';

export interface WheelSpinActionResult {
  ok: boolean;
  message: string;
  winningPrize?: WheelPrize;
  winningIndex: number;
  spinSource?: WheelSpinSource;
  rankedUp?: boolean;
  newRankName?: string;
}

interface TacticalWheelModalProps {
  open: boolean;
  profile: UserProfile;
  isFounder: boolean;
  prizes: WheelPrize[];
  wheelState: WheelState;
  loading?: boolean;
  onClose: () => void;
  onSpin: () => Promise<WheelSpinActionResult>;
  onBuyTickets: (
    pack: WheelTicketPack
  ) => Promise<{ ok: boolean; message: string }>;
}

const SPIN_DURATION_MS = 4200;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildSlicePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function resolveGift(prize: WheelPrize) {
  if (prize.gift) return prize.gift;
  if (!prize.giftId) return undefined;
  return VIP_GIFTS_CATALOG.find((g) => g.id === prize.giftId);
}

function getSourceBadge(source: WheelSpinSource) {
  if (source === 'ticket') {
    return {
      label: 'Ticket',
      className: 'bg-[#3B82F6]/15 border-[#3B82F6]/40 text-[#93C5FD]',
    };
  }
  if (source === 'founder_test') {
    return {
      label: 'Fundador',
      className: 'bg-[#E2A43B]/20 border-[#E2A43B]/50 text-[#FDE68A]',
    };
  }
  return {
    label: 'Gratis',
    className: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  };
}

export const TacticalWheelModal: React.FC<TacticalWheelModalProps> = ({
  open,
  profile,
  isFounder,
  prizes,
  wheelState,
  loading = false,
  onClose,
  onSpin,
  onBuyTickets,
}) => {
  const [rotationDeg, setRotationDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [buyingPackId, setBuyingPackId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<WheelSpinActionResult | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [showOdds, setShowOdds] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
  }, [open]);

  const sliceAngle = useMemo(
    () => (prizes.length > 0 ? 360 / prizes.length : 45),
    [prizes.length]
  );

  if (!open) return null;

  const freeRemaining = Math.max(
    0,
    FREE_DAILY_WHEEL_SPINS - wheelState.freeSpinsUsed
  );
  const canSpin = freeRemaining > 0 || wheelState.extraTickets > 0 || isFounder;

  const spinButtonLabel = spinning
    ? 'Girando ruleta...'
    : freeRemaining > 0
    ? `Girar gratis (${freeRemaining}/${FREE_DAILY_WHEEL_SPINS})`
    : wheelState.extraTickets > 0
    ? `Girar con ticket (${wheelState.extraTickets})`
    : isFounder
    ? 'Girar (Prueba Fundador)'
    : 'Sin tiros disponibles';

  const handleTriggerSpin = async () => {
    if (spinning || loading || prizes.length === 0) return;
    setFeedback(null);
    setLastResult(null);

    const res = await onSpin();
    if (!res.ok || !res.winningPrize) {
      setFeedback({ ok: false, message: res.message });
      return;
    }

    setSpinning(true);

    // Sincronización exacta: el puntero superior apunta a 0°,
    // cada sector ocupa [i * sliceAngle, (i+1) * sliceAngle].
    const targetCenterAngle = res.winningIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * Math.min(10, sliceAngle * 0.35);
    const desiredMod = (360 - ((targetCenterAngle + jitter) % 360) + 360) % 360;
    const currentMod = ((rotationDeg % 360) + 360) % 360;
    const deltaToTarget = (desiredMod - currentMod + 360) % 360;
    const fullSpins = 6 * 360;
    setRotationDeg((prev) => prev + fullSpins + deltaToTarget);

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setSpinning(false);
      setLastResult(res);
      setFeedback({ ok: true, message: res.message });
    }, SPIN_DURATION_MS + 80);
  };

  const handleBuyPack = async (pack: WheelTicketPack) => {
    if (spinning || buyingPackId) return;
    setBuyingPackId(pack.id);
    setFeedback(null);
    const res = await onBuyTickets(pack);
    setFeedback(res);
    setBuyingPackId(null);
  };

  const wonGift = lastResult?.winningPrize
    ? resolveGift(lastResult.winningPrize)
    : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ruleta-tactica-title"
      onClick={() => {
        if (!spinning) onClose();
      }}
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5 pb-20 sm:pb-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[calc(100dvh-6rem)] sm:max-h-[calc(100dvh-2.5rem)] bg-[#0F1218] border border-[#E2A43B]/45 rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col"
      >
        {/* Cabecera */}
        <header className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#1A160D] via-[#131720] to-[#111926] border-b border-[#262C38] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles
                className="w-4 h-4 text-[#FACC15] shrink-0"
                aria-hidden="true"
              />
              <h2
                id="ruleta-tactica-title"
                className="font-display text-lg sm:text-xl font-bold text-[#F9FAFB] leading-tight"
              >
                Ruleta Táctica
              </h2>
              {isFounder && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E2A43B]/20 border border-[#E2A43B]/55 text-[10px] font-bold text-[#FDE68A]">
                  <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                  Modo prueba Fundador
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#9CA3AF] mt-0.5">
              3 tiros gratis diarios · Premios en LC, XP y Regalos VIP Premium directo a tu vitrina.
            </p>
          </div>

          <button
            type="button"
            disabled={spinning}
            onClick={onClose}
            aria-label="Cerrar ruleta"
            className="w-9 h-9 rounded-xl bg-[#181D26] hover:bg-[#232A36] disabled:opacity-40 border border-[#2C3442] text-[#D1D5DB] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Contenido scrollable */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Contadores rápidos */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-[#13191F] border border-emerald-500/35 px-2.5 py-2 text-center">
              <p className="text-[10px] font-semibold text-emerald-300 uppercase tracking-wide">
                Gratis hoy
              </p>
              <p className="font-mono-tabular text-sm sm:text-base font-bold text-[#F9FAFB] mt-0.5">
                {freeRemaining}/{FREE_DAILY_WHEEL_SPINS}
              </p>
            </div>
            <div className="rounded-xl bg-[#131922] border border-[#3B82F6]/35 px-2.5 py-2 text-center">
              <p className="text-[10px] font-semibold text-[#93C5FD] uppercase tracking-wide">
                Tickets extra
              </p>
              <p className="font-mono-tabular text-sm sm:text-base font-bold text-[#F9FAFB] mt-0.5">
                {wheelState.extraTickets}
              </p>
            </div>
            <div className="rounded-xl bg-[#1C180E] border border-[#E2A43B]/40 px-2.5 py-2 text-center">
              <p className="text-[10px] font-semibold text-[#FBBF24] uppercase tracking-wide">
                Tu saldo LC
              </p>
              <p className="font-mono-tabular text-sm sm:text-base font-bold text-[#FDE68A] mt-0.5">
                {isFounder
                  ? 'Exento'
                  : (profile.linkCoins ?? 0).toLocaleString('es-ES')}
              </p>
            </div>
          </div>

          {/* Ruleta SVG + puntero */}
          <div className="flex flex-col items-center gap-3 pt-1">
            <div className="relative w-[268px] h-[268px] sm:w-[310px] sm:h-[310px] select-none">
              {/* Puntero superior */}
              <div
                aria-hidden="true"
                className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none"
              >
                <div className="w-0 h-0 border-l-[11px] border-l-transparent border-r-[11px] border-r-transparent border-t-[22px] border-t-[#FACC15] drop-shadow-[0_3px_10px_rgba(250,204,21,0.75)]" />
              </div>

              {/* Aro metálico exterior */}
              <div className="absolute inset-0 rounded-full p-2 bg-gradient-to-br from-[#FACC15]/70 via-[#383F4C] to-[#E2A43B]/65 shadow-[0_0_35px_rgba(226,164,59,0.22)]">
                <div className="w-full h-full rounded-full bg-[#090B0E] overflow-hidden relative">
                  <svg
                    viewBox="0 0 300 300"
                    className="w-full h-full"
                    style={{
                      transform: `rotate(${rotationDeg}deg)`,
                      transition: spinning
                        ? `transform ${SPIN_DURATION_MS}ms cubic-bezier(0.12, 0.82, 0.14, 1)`
                        : 'none',
                    }}
                  >
                    {prizes.map((prize, idx) => {
                      const start = idx * sliceAngle;
                      const end = start + sliceAngle;
                      const mid = start + sliceAngle / 2;
                      const labelPos = polarToCartesian(150, 150, 96, mid);
                      const isVip = prize.type === 'vip_gift';

                      return (
                        <g key={prize.id}>
                          <path
                            d={buildSlicePath(150, 150, 148, start, end)}
                            fill={prize.color}
                            stroke="#2D3545"
                            strokeWidth="2"
                          />
                          {/* Línea de acento en el borde exterior */}
                          <path
                            d={buildSlicePath(150, 150, 148, start, end)}
                            fill="none"
                            stroke={prize.accentColor}
                            strokeOpacity={isVip ? '0.9' : '0.45'}
                            strokeWidth={isVip ? '3.5' : '2'}
                          />
                          <g
                            transform={`translate(${labelPos.x}, ${labelPos.y}) rotate(${mid})`}
                          >
                            <text
                              x="0"
                              y="-4"
                              textAnchor="middle"
                              fill={prize.accentColor}
                              fontSize={isVip ? '12' : '11'}
                              fontWeight="800"
                              style={{ letterSpacing: '0.03em' }}
                            >
                              {prize.type === 'vip_gift'
                                ? '★ VIP'
                                : prize.type === 'lc'
                                ? 'LC'
                                : 'XP'}
                            </text>
                            <text
                              x="0"
                              y="12"
                              textAnchor="middle"
                              fill="#F9FAFB"
                              fontSize={isVip ? '11' : '13'}
                              fontWeight="800"
                            >
                              {prize.type === 'vip_gift'
                                ? prize.shortLabel.replace(/^VIP\s*/i, 'Premio ')
                                : String(prize.value)}
                            </text>
                          </g>
                        </g>
                      );
                    })}
                    {/* Centro de la ruleta */}
                    <circle
                      cx="150"
                      cy="150"
                      r="28"
                      fill="#0E1218"
                      stroke="#E2A43B"
                      strokeWidth="3"
                    />
                  </svg>

                  {/* Emblema fijo central */}
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#2B2210] to-[#12161E] border border-[#FACC15]/70 flex items-center justify-center shadow-[0_0_18px_rgba(250,204,21,0.3)]">
                      <Sparkles
                        className={`w-5 h-5 text-[#FACC15] ${
                          spinning ? 'animate-spin' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Botón principal de giro */}
            <button
              type="button"
              disabled={!canSpin || spinning || loading}
              onClick={handleTriggerSpin}
              className="w-full max-w-xs min-h-[48px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#E2A43B] via-[#FACC15] to-[#E2A43B] hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed text-[#0B0D10] font-display text-sm sm:text-base font-extrabold tracking-wide shadow-[0_6px_24px_rgba(226,164,59,0.35)] inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>{spinButtonLabel}</span>
            </button>
          </div>

          {/* Resultado / Feedback */}
          {lastResult?.ok && lastResult.winningPrize && (
            <div className="rounded-2xl p-3.5 bg-gradient-to-r from-[#1A160C] via-[#131822] to-[#11211B] border border-[#FACC15]/55 flex flex-wrap items-center gap-3">
              {wonGift ? (
                <div className="w-14 h-14 rounded-xl bg-[#0D1016] border border-[#FACC15]/50 p-1 shrink-0 flex items-center justify-center">
                  <GiftArtwork gift={wonGift} size="sm" hideVipBadge />
                </div>
              ) : (
                <div className="w-12 h-12 rounded-xl bg-[#0E131B] border border-[#E2A43B]/45 flex items-center justify-center shrink-0">
                  {lastResult.winningPrize.type === 'lc' ? (
                    <Coins className="w-6 h-6 text-[#FACC15]" aria-hidden="true" />
                  ) : (
                    <Zap className="w-6 h-6 text-[#60A5FA]" aria-hidden="true" />
                  )}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                  {lastResult.spinSource === 'founder_test'
                    ? 'Resultado de prueba (Fundador)'
                    : '¡Premio obtenido!'}
                </p>
                <p className="text-sm sm:text-base font-bold text-[#F9FAFB] break-words">
                  {lastResult.winningPrize.label}
                </p>
                {lastResult.winningPrize.type === 'vip_gift' ? (
                  <p className="text-[11px] text-emerald-300 mt-0.5 flex items-center gap-1">
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>
                      {isFounder
                        ? 'Premio VIP validado en modo prueba (sin alterar economía real).'
                        : 'Entregado directo a tu Vitrina del Refugio · Solo exhibición (no reenviable).'}
                    </span>
                  </p>
                ) : lastResult.rankedUp && lastResult.newRankName ? (
                  <p className="text-[11px] text-[#6EE7B7] font-semibold mt-0.5">
                    ¡Subiste de rango a {lastResult.newRankName}!
                  </p>
                ) : null}
              </div>
            </div>
          )}

          {feedback && !lastResult?.ok && (
            <p
              role="status"
              className={`text-xs px-3.5 py-2.5 rounded-xl border ${
                feedback.ok
                  ? 'bg-[#12241C] border-emerald-500/40 text-emerald-300'
                  : 'bg-[#291518] border-[#5B2228] text-[#FCA5A5]'
              }`}
            >
              {feedback.message}
            </p>
          )}

          {/* Comprar tickets extra */}
          <section className="rounded-2xl bg-[#141820] border border-[#252C38] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Ticket className="w-4 h-4 text-[#93C5FD]" aria-hidden="true" />
                <h3 className="text-xs sm:text-sm font-bold text-[#F1F3F5]">
                  Tickets extra para más giros
                </h3>
              </div>
              {isFounder && (
                <span className="text-[10px] font-semibold text-[#FDE68A]">
                  0 LC en cuenta Fundador
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WHEEL_TICKET_PACKS.map((pack) => {
                const cost = isFounder ? 0 : pack.lcCost;
                const affordable = isFounder || profile.linkCoins >= cost;
                const isBuying = buyingPackId === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    disabled={spinning || Boolean(buyingPackId) || !affordable}
                    onClick={() => handleBuyPack(pack)}
                    className="min-h-[46px] px-3 py-2 rounded-xl bg-[#0E1218] hover:bg-[#161C26] disabled:opacity-45 border border-[#2B3444] hover:border-[#E2A43B]/60 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-bold text-[#F1F3F5] truncate">
                        {pack.label}
                      </span>
                      {pack.badge && !isFounder && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                          {pack.badge}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-[#FACC15] shrink-0">
                      {isBuying
                        ? 'Comprando...'
                        : isFounder
                        ? '0 LC'
                        : `${cost.toLocaleString('es-ES')} LC`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Tabla desplegable de premios y probabilidades */}
          <section className="rounded-2xl bg-[#13171F] border border-[#232934] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowOdds((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#181D27]"
            >
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#E5E7EB]">
                <Gift className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                Premios y probabilidades ({prizes.length})
              </span>
              {showOdds ? (
                <ChevronUp className="w-4 h-4 text-[#9CA3AF]" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#9CA3AF]" aria-hidden="true" />
              )}
            </button>

            {showOdds && (
              <div className="p-3 pt-0 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {prizes.map((p) => {
                  const g = resolveGift(p);
                  return (
                    <div
                      key={`odd-${p.id}`}
                      className="rounded-xl bg-[#0D1016] border border-[#232934] p-2 flex flex-col items-center text-center gap-1"
                    >
                      {g ? (
                        <div className="w-10 h-10 flex items-center justify-center">
                          <GiftArtwork gift={g} size="sm" hideVipBadge />
                        </div>
                      ) : p.type === 'lc' ? (
                        <Coins
                          className="w-5 h-5 my-2"
                          style={{ color: p.accentColor }}
                          aria-hidden="true"
                        />
                      ) : (
                        <Zap
                          className="w-5 h-5 my-2"
                          style={{ color: p.accentColor }}
                          aria-hidden="true"
                        />
                      )}
                      <p className="text-[11px] font-semibold text-[#F1F3F5] leading-tight line-clamp-2">
                        {p.label}
                      </p>
                      <span
                        className="text-[10px] font-mono-tabular font-bold"
                        style={{ color: p.accentColor }}
                      >
                        {getWheelChancePercent(p, prizes)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Historial reciente */}
          <section className="rounded-2xl bg-[#13171F] border border-[#232934] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#9CA3AF]" aria-hidden="true" />
                <h3 className="text-xs sm:text-sm font-bold text-[#F1F3F5]">
                  Historial reciente
                </h3>
              </div>
              <span className="text-[10px] text-[#8B93A1]">
                {wheelState.history.length} registro
                {wheelState.history.length === 1 ? '' : 's'}
              </span>
            </div>

            {wheelState.history.length === 0 ? (
              <p className="text-xs text-[#8B93A1] py-2">
                Aún no has girado la Ruleta Táctica. Usa tus 3 tiros gratis de hoy.
              </p>
            ) : (
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {wheelState.history.slice(0, 12).map((item) => {
                  const badge = getSourceBadge(item.source);
                  return (
                    <div
                      key={item.id}
                      className="px-2.5 py-2 rounded-xl bg-[#0D1016] border border-[#202631] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {item.prizeType === 'vip_gift' ? (
                          <Gift
                            className="w-3.5 h-3.5 text-[#FACC15] shrink-0"
                            aria-hidden="true"
                          />
                        ) : item.prizeType === 'lc' ? (
                          <Coins
                            className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Zap
                            className="w-3.5 h-3.5 text-[#60A5FA] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-xs font-semibold text-[#F1F3F5] truncate">
                          {item.prizeLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[10px] text-[#8B93A1] hidden sm:inline">
                          {item.createdAtLabel}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <p className="text-[10px] text-[#8B93A1] text-center flex items-center justify-center gap-1">
            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>
              Los Regalos VIP ganados entran directo a tu vitrina solo para exhibición (no reenviables).
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};
