import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { TacticalMedal } from '../data/tacticalMedals';
import { formatGiftDisplayName } from '../services/giftStorageService';
import { GiftItem } from '../types/codlink';
import { GiftArtwork } from './GiftArtwork';
import { RouletteConfettiCanvas } from './RouletteConfettiCanvas';
import { TacticalMedalArtwork } from './TacticalMedalArtwork';

export type SpinCelebrationEvent = {
  id?: string;
  mode: 'spin';
  prizeLabel: string;
  prizeType: 'lc' | 'xp' | 'vip_gift' | 'tactical_gift';
  amount?: number;
  gift?: GiftItem;
  rankedUp?: boolean;
  newRankName?: string;
  isFounderTest?: boolean;
  ctaLabel?: string;
  onClaim?: () => void;
};

export type GiftCelebrationEvent = {
  id?: string;
  mode: 'gift';
  senderName: string;
  senderAvatar?: string;
  gift?: GiftItem;
  itemName: string;
  isVip?: boolean;
  rarityLabel?: string;
  requireTapToOpen?: boolean;
  customHeadline?: string;
  subtitle?: string;
  ctaLabel?: string;
  onAction?: () => void;
};

export type MedalCelebrationEvent = {
  id?: string;
  mode: 'medal';
  medal: TacticalMedal;
  acquisitionType: 'unlocked' | 'purchased' | 'granted';
  multiplier?: number;
  categoryLabel?: string;
  subtitle?: string;
  equipLabel?: string;
  onEquip?: () => void;
};

export type LinkCoinGiftCelebrationEvent = {
  id?: string;
  mode: 'linkcoin_gift';
  direction: 'received' | 'sent';
  amount: number;
  counterpartyName: string;
  note?: string;
  isFounderExempt?: boolean;
  ctaLabel?: string;
};

export type LinkCoinPurchaseCelebrationEvent = {
  id?: string;
  mode: 'linkcoin_purchase';
  amount: number;
  packageName?: string;
  statusLabel?: string;
  ctaLabel?: string;
};

export type CelebrationEvent =
  | SpinCelebrationEvent
  | GiftCelebrationEvent
  | MedalCelebrationEvent
  | LinkCoinGiftCelebrationEvent
  | LinkCoinPurchaseCelebrationEvent;

interface RewardCelebrationModalProps {
  event: CelebrationEvent;
  queueTotal?: number;
  onDismiss: () => void;
}

const CONFETTI_PIECES = [
  { cx: '-104px', cy: '82px', cr: '210deg', color: '#FACC15', delay: '0.02s', dur: '1.3s', left: '46%', top: '34%', w: '8px', h: '12px' },
  { cx: '98px', cy: '88px', cr: '-190deg', color: '#E2A43B', delay: '0.04s', dur: '1.36s', left: '54%', top: '34%', w: '9px', h: '6px' },
  { cx: '-134px', cy: '40px', cr: '150deg', color: '#FDE68A', delay: '0.07s', dur: '1.42s', left: '44%', top: '30%', w: '7px', h: '11px' },
  { cx: '136px', cy: '36px', cr: '-240deg', color: '#38BDF8', delay: '0.05s', dur: '1.32s', left: '56%', top: '30%', w: '8px', h: '8px' },
  { cx: '-74px', cy: '122px', cr: '300deg', color: '#34D399', delay: '0.09s', dur: '1.48s', left: '48%', top: '32%', w: '10px', h: '6px' },
  { cx: '72px', cy: '124px', cr: '-280deg', color: '#FBBF24', delay: '0.03s', dur: '1.4s', left: '52%', top: '32%', w: '7px', h: '12px' },
  { cx: '-150px', cy: '-28px', cr: '190deg', color: '#E2A43B', delay: '0.11s', dur: '1.34s', left: '45%', top: '36%', w: '8px', h: '8px' },
  { cx: '148px', cy: '-30px', cr: '-160deg', color: '#FDE68A', delay: '0.1s', dur: '1.38s', left: '55%', top: '36%', w: '9px', h: '6px' },
  { cx: '-44px', cy: '-94px', cr: '240deg', color: '#FACC15', delay: '0.03s', dur: '1.26s', left: '49%', top: '32%', w: '7px', h: '11px' },
  { cx: '46px', cy: '-100px', cr: '-220deg', color: '#60A5FA', delay: '0.06s', dur: '1.4s', left: '51%', top: '32%', w: '8px', h: '8px' },
  { cx: '-112px', cy: '-72px', cr: '175deg', color: '#34D399', delay: '0.08s', dur: '1.32s', left: '47%', top: '30%', w: '10px', h: '6px' },
  { cx: '116px', cy: '-66px', cr: '-210deg', color: '#F59E0B', delay: '0.09s', dur: '1.36s', left: '53%', top: '30%', w: '7px', h: '12px' },
  { cx: '-18px', cy: '-112px', cr: '260deg', color: '#F472B6', delay: '0.05s', dur: '1.38s', left: '50%', top: '28%', w: '6px', h: '10px' },
  { cx: '20px', cy: '128px', cr: '-310deg', color: '#FDE047', delay: '0.07s', dur: '1.44s', left: '50%', top: '34%', w: '9px', h: '7px' },
  { cx: '-156px', cy: '8px', cr: '225deg', color: '#38BDF8', delay: '0.12s', dur: '1.35s', left: '43%', top: '33%', w: '7px', h: '10px' },
  { cx: '158px', cy: '12px', cr: '-235deg', color: '#F472B6', delay: '0.11s', dur: '1.35s', left: '57%', top: '33%', w: '8px', h: '7px' },
];

const BURST_RAYS = Array.from({ length: 12 }, (_, idx) => ({
  angle: idx * 30,
  dist: idx % 2 === 0 ? 112 : 84,
  delay: `${(idx % 3) * 0.04}s`,
}));

const PRIZE_MICRO_SPARKLES = [
  { left: '-18px', top: '6px', size: 'w-3 h-3', color: '#FFFBEB', delay: '0s', dur: '1.5s' },
  { left: '96px', top: '-4px', size: 'w-3.5 h-3.5', color: '#FACC15', delay: '0.35s', dur: '1.7s' },
  { left: '-22px', top: '76px', size: 'w-2.5 h-2.5', color: '#FDE68A', delay: '0.7s', dur: '1.4s' },
  { left: '100px', top: '72px', size: 'w-3 h-3', color: '#FFFFFF', delay: '0.2s', dur: '1.85s' },
  { left: '12px', top: '-18px', size: 'w-2.5 h-2.5', color: '#FBBF24', delay: '0.55s', dur: '1.6s' },
  { left: '68px', top: '98px', size: 'w-2.5 h-2.5', color: '#FDE047', delay: '0.9s', dur: '1.55s' },
];

const COIN_RAIN_PARTICLES = [
  { left: '12%', dx: '18px', delay: '0.05s', dur: '1.55s' },
  { left: '26%', dx: '-12px', delay: '0.32s', dur: '1.4s' },
  { left: '42%', dx: '14px', delay: '0.16s', dur: '1.65s' },
  { left: '58%', dx: '-16px', delay: '0.45s', dur: '1.5s' },
  { left: '74%', dx: '10px', delay: '0.24s', dur: '1.6s' },
  { left: '86%', dx: '-14px', delay: '0.52s', dur: '1.45s' },
];

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

function useAnimatedCounter(
  target: number,
  active: boolean,
  reducedMotion: boolean,
  durationMs = 950
): number {
  const [display, setDisplay] = useState<number>(() =>
    reducedMotion ? target : 0
  );

  useEffect(() => {
    const cleanTarget = Math.max(0, Math.floor(target));
    if (!active || reducedMotion || cleanTarget === 0) {
      setDisplay(cleanTarget);
      return;
    }

    let rafId = 0;
    const startMs = performance.now();

    const step = (now: number) => {
      const elapsed = now - startMs;
      const t = Math.min(1, elapsed / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(cleanTarget * eased));
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setDisplay(cleanTarget);
      }
    };

    setDisplay(0);
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, active, reducedMotion, durationMs]);

  return display;
}

function resolveMedalCategoryLabel(medal: TacticalMedal): string {
  if (medal.category === 'rol') return 'Medalla de Rol Táctico';
  if (medal.category === 'especial') return 'Medalla Especial de Élite';
  if (medal.category === 'evento') return 'Medalla de Evento Oficial';
  if (medal.category === 'social') return 'Medalla Social';
  return 'Medalla de Progresión';
}

export const RewardCelebrationModal: React.FC<RewardCelebrationModalProps> = ({
  event,
  queueTotal = 1,
  onDismiss,
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const [giftPhase, setGiftPhase] = useState<'sealed' | 'shaking' | 'opened'>(
    () =>
      event.mode === 'gift' && event.requireTapToOpen ? 'sealed' : 'opened'
  );
  const shakeTimerRef = useRef<number | null>(null);

  const eventKey = useMemo(
    () => `${event.mode}-${event.id ?? 'ev'}-${queueTotal}`,
    [event.mode, event.id, queueTotal]
  );

  useEffect(() => {
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
    if (event.mode === 'gift' && event.requireTapToOpen) {
      setGiftPhase('sealed');
    } else {
      setGiftPhase('opened');
    }
  }, [event]);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (event.mode === 'gift' && giftPhase === 'sealed') {
        handleOpenGift();
        return;
      }
      onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleOpenGift = () => {
    if (event.mode !== 'gift' || giftPhase !== 'sealed') return;
    if (reducedMotion) {
      setGiftPhase('opened');
      return;
    }
    setGiftPhase('shaking');
    shakeTimerRef.current = window.setTimeout(() => {
      setGiftPhase('opened');
    }, 520);
  };

  const spinTarget =
    event.mode === 'spin' && typeof event.amount === 'number' && event.amount > 0
      ? event.amount
      : 0;
  const animatedSpinCount = useAnimatedCounter(
    spinTarget,
    event.mode === 'spin' && spinTarget > 0,
    reducedMotion,
    850
  );

  const giftCoinTarget =
    event.mode === 'linkcoin_gift' ? event.amount : 0;
  const animatedGiftCoinCount = useAnimatedCounter(
    giftCoinTarget,
    event.mode === 'linkcoin_gift',
    reducedMotion,
    920
  );

  const purchaseTarget =
    event.mode === 'linkcoin_purchase' ? event.amount : 0;
  const animatedPurchaseCount = useAnimatedCounter(
    purchaseTarget,
    event.mode === 'linkcoin_purchase',
    reducedMotion,
    1050
  );

  const handleBackdropClick = () => {
    if (event.mode === 'gift' && giftPhase === 'sealed') {
      handleOpenGift();
      return;
    }
    if (event.mode === 'gift' && giftPhase === 'shaking') {
      return;
    }
    onDismiss();
  };

  const isVipGift =
    event.mode === 'gift' &&
    Boolean(event.isVip || event.gift?.isVipExclusive || event.gift?.tier === 'vip');

  const accentBorderClass =
    event.mode === 'gift' && !isVipGift
      ? 'border-[#38BDF8]/60 shadow-[0_0_52px_rgba(56,189,248,0.22)]'
      : event.mode === 'gift' && isVipGift
      ? 'border-[#FACC15]/75 shadow-[0_0_60px_rgba(249,115,22,0.3)]'
      : event.mode === 'medal'
      ? 'border-[#FBBF24]/70 shadow-[0_0_58px_rgba(226,164,59,0.26)]'
      : event.mode === 'linkcoin_purchase'
      ? 'border-[#34D399]/60 shadow-[0_0_54px_rgba(16,185,129,0.24)]'
      : 'border-[#E2A43B]/70 shadow-[0_0_54px_rgba(226,164,59,0.28)]';

  const hasMoreQueued = queueTotal > 1;

  const modalContent = (
    <div
      key={eventKey}
      role="dialog"
      aria-modal="true"
      aria-live="polite"
      onClick={handleBackdropClick}
      className="celeb-backdrop fixed inset-0 z-[9999] bg-black/82 backdrop-blur-sm flex items-center justify-center p-4"
    >
      {event.mode === 'spin' && (
        <>
          {/* Halo de rayos atmosféricos suaves por detrás del modal en toda la pantalla */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed left-1/2 top-1/2 z-[5] -translate-x-1/2 -translate-y-1/2 h-[min(96vmin,680px)] w-[min(96vmin,680px)] rounded-full opacity-55 transform-gpu will-change-transform"
            style={{
              maskImage: 'radial-gradient(circle, black 22%, transparent 72%)',
              WebkitMaskImage: 'radial-gradient(circle, black 22%, transparent 72%)',
            }}
          >
            <div
              className={`h-full w-full rounded-full transform-gpu will-change-transform ${
                reducedMotion ? '' : 'animate-[spin_18s_linear_infinite]'
              }`}
              style={{
                background:
                  'repeating-conic-gradient(from 0deg, rgba(245, 197, 66, 0.24) 0deg 10deg, transparent 10deg 25deg)',
              }}
            />
          </div>

          {/* Explosión de confeti dorado, chispas y lluvia festiva por toda la pantalla */}
          <RouletteConfettiCanvas
            active
            triggerKey={eventKey}
            reducedMotion={reducedMotion}
            accentType={event.prizeType}
          />
        </>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className={`celeb-card-pop relative z-10 w-full max-w-sm bg-gradient-to-b from-[#171B24] via-[#11141B] to-[#0B0D11] border rounded-3xl p-6 text-center overflow-hidden transform-gpu will-change-transform ${accentBorderClass}`}
      >
        {/* Cerrar rápido */}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar celebración"
          className="absolute top-3.5 right-3.5 z-30 w-8 h-8 rounded-xl bg-[#1A1F2A]/90 hover:bg-[#262E3D] border border-[#2C3445] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* ===================== MODO 1: RULETA GRATIS (spin) ===================== */}
        {event.mode === 'spin' && (
          <div className="relative space-y-4">
            {/* Confeti / chispas internas ligeras */}
            {!reducedMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
              >
                {CONFETTI_PIECES.map((piece, idx) => (
                  <span
                    key={idx}
                    className="celeb-confetti-dot absolute rounded-[2px] transform-gpu will-change-transform"
                    style={
                      {
                        left: piece.left,
                        top: piece.top,
                        width: piece.w,
                        height: piece.h,
                        backgroundColor: piece.color,
                        '--cx': piece.cx,
                        '--cy': piece.cy,
                        '--cr': piece.cr,
                        '--delay': piece.delay,
                        '--dur': piece.dur,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            <div className="relative z-10 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E2A43B]/20 border border-[#E2A43B]/55 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A] shadow-[0_0_16px_rgba(250,204,21,0.22)]">
              <Sparkles className="w-3 h-3 text-[#FACC15]" aria-hidden="true" />
              <span>
                {event.isFounderTest
                  ? 'Ruleta Táctica · Prueba Fundador'
                  : 'Ruleta Táctica'}
              </span>
            </div>

            <div className="relative mx-auto flex items-center justify-center w-24 h-24 my-2">
              {/* Rayos dorados giratorios continuos (conic-gradient) detrás de la caja del premio */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 z-0 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full transform-gpu will-change-transform"
                style={{
                  maskImage: 'radial-gradient(circle, black 30%, transparent 75%)',
                  WebkitMaskImage: 'radial-gradient(circle, black 30%, transparent 75%)',
                }}
              >
                <div
                  className={`w-full h-full rounded-full transform-gpu will-change-transform ${
                    reducedMotion ? '' : 'animate-[spin_12s_linear_infinite]'
                  }`}
                  style={{
                    background:
                      'repeating-conic-gradient(from 0deg, rgba(245, 197, 66, 0.45) 0deg 12deg, transparent 12deg 25deg)',
                  }}
                />
              </div>

              {/* Resplandor radial dorado centrado */}
              <div
                aria-hidden="true"
                className="celeb-radial-glow pointer-events-none absolute left-1/2 top-1/2 z-0 w-72 h-72 rounded-full transform-gpu will-change-transform"
                style={{
                  background:
                    'radial-gradient(circle, rgba(250,204,21,0.46) 0%, rgba(245,158,11,0.2) 42%, transparent 74%)',
                }}
              />

              {/* Ondas de choque doradas expansivas al revelar el premio */}
              {!reducedMotion && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#FACC15]/75 animate-[ping_1.5s_ease-out_infinite] transform-gpu will-change-transform"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#FDE68A]/55 animate-[ping_1.5s_ease-out_0.55s_infinite] transform-gpu will-change-transform"
                  />
                </>
              )}

              {/* Aro de energía brillante y pulsante alrededor del recuadro del premio */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-2 z-0 rounded-[22px] border-2 border-[#FACC15]/75 bg-[#F59E0B]/10 shadow-[0_0_28px_rgba(250,204,21,0.55)] transform-gpu will-change-transform ${
                  reducedMotion ? '' : 'animate-pulse'
                }`}
              />

              {/* Micro-destellos de luz alrededor del recuadro */}
              {!reducedMotion &&
                PRIZE_MICRO_SPARKLES.map((sp, idx) => (
                  <svg
                    key={idx}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className={`codlink-sparkle-twinkle pointer-events-none absolute z-20 ${sp.size}`}
                    style={
                      {
                        left: sp.left,
                        top: sp.top,
                        color: sp.color,
                        '--tw-delay': sp.delay,
                        '--tw-dur': sp.dur,
                      } as React.CSSProperties
                    }
                  >
                    <path
                      fill="currentColor"
                      d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4L12 0Z"
                    />
                  </svg>
                ))}

              <div className="relative z-10 w-24 h-24 rounded-2xl bg-gradient-to-br from-[#35270E] via-[#1C1812] to-[#0E1218] border-2 border-[#FDE047]/90 flex items-center justify-center shadow-[0_0_38px_rgba(250,204,21,0.52),inset_0_0_18px_rgba(250,204,21,0.18)] transform-gpu">
                {event.gift ? (
                  <GiftArtwork gift={event.gift} size="xl" hideVipBadge />
                ) : event.prizeType === 'lc' ? (
                  <Coins className="w-11 h-11 text-[#FACC15] drop-shadow-[0_0_10px_rgba(250,204,21,0.65)]" aria-hidden="true" />
                ) : (
                  <Zap className="w-11 h-11 text-[#60A5FA] drop-shadow-[0_0_10px_rgba(96,165,250,0.65)]" aria-hidden="true" />
                )}
              </div>
            </div>

            <div className="relative z-10 space-y-1.5 pt-1">
              <h2 className="codlink-gold-headline font-display text-2xl sm:text-3xl font-extrabold leading-tight uppercase tracking-tight">
                ¡Ganaste {event.prizeLabel}!
              </h2>
              <p className="font-mono-tabular text-sm sm:text-base font-extrabold text-[#FDE68A] drop-shadow-[0_0_10px_rgba(250,204,21,0.38)]">
                {typeof event.amount === 'number' && event.amount > 0
                  ? `✨ +${animatedSpinCount.toLocaleString('es-ES')} ${
                      event.prizeType === 'lc' ? 'Link Coins' : 'XP'
                    } ✨`
                  : `✨ +1 ${event.prizeLabel} ✨`}
              </p>
              {event.rankedUp && event.newRankName && (
                <p className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-[11px] font-bold text-emerald-300">
                  <Crown className="w-3 h-3" aria-hidden="true" />
                  <span>¡Subiste a {event.newRankName}!</span>
                </p>
              )}
              {event.isFounderTest && (
                <p className="text-[11px] text-[#CBD5E1]">
                  Validado en modo prueba sin alterar saldo económico.
                </p>
              )}
            </div>

            <div className="relative z-10 pt-2">
              <button
                type="button"
                onClick={() => {
                  event.onClaim?.();
                  onDismiss();
                }}
                className="codlink-btn-shimmer w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D99126] via-[#FACC15] to-[#D99126] hover:brightness-105 active:scale-[0.985] text-[#0B0D10] text-sm font-extrabold uppercase tracking-wide cursor-pointer transition-all shadow-[0_8px_26px_rgba(245,158,11,0.45)] transform-gpu"
              >
                {event.ctaLabel || (hasMoreQueued ? 'Reclamar y seguir' : 'Reclamar premio')}
              </button>
            </div>
          </div>
        )}

        {/* ===================== MODO 2: REGALO (gift) ===================== */}
        {event.mode === 'gift' && (
          <div className="relative space-y-4">
            {/* Aura diferenciada VIP (dorado/neón) vs Táctico (azul/verde) */}
            <div
              aria-hidden="true"
              className="celeb-radial-glow pointer-events-none absolute left-1/2 top-16 w-60 h-60 rounded-full"
              style={{
                background: isVipGift
                  ? 'radial-gradient(circle, rgba(250,204,21,0.36) 0%, rgba(244,114,182,0.2) 45%, transparent 74%)'
                  : 'radial-gradient(circle, rgba(56,189,248,0.34) 0%, rgba(52,211,153,0.18) 46%, transparent 74%)',
              }}
            />

            <div
              className={`relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wider ${
                isVipGift
                  ? 'bg-[#FACC15]/18 border-[#FACC15]/55 text-[#FDE68A]'
                  : 'bg-[#38BDF8]/15 border-[#38BDF8]/50 text-[#7DD3FC]'
              }`}
            >
              {isVipGift ? (
                <Crown className="w-3 h-3 text-[#FACC15]" aria-hidden="true" />
              ) : (
                <Gift className="w-3 h-3 text-[#34D399]" aria-hidden="true" />
              )}
              <span>
                {event.rarityLabel || (isVipGift ? 'Regalo VIP Premium' : 'Regalo Táctico')}
              </span>
            </div>

            {giftPhase !== 'opened' ? (
              <button
                type="button"
                onClick={handleOpenGift}
                disabled={giftPhase === 'shaking'}
                className="relative z-10 mx-auto my-2 flex flex-col items-center gap-3 cursor-pointer focus:outline-none group"
              >
                <div
                  className={`${
                    giftPhase === 'shaking' ? 'celeb-gift-shaking' : 'celeb-gift-idle'
                  } w-28 h-28 rounded-3xl border-2 flex items-center justify-center shadow-xl transition-transform group-hover:scale-105 ${
                    isVipGift
                      ? 'bg-gradient-to-br from-[#3B2A0C] via-[#271829] to-[#12161E] border-[#FACC15] shadow-[0_0_32px_rgba(250,204,21,0.38)]'
                      : 'bg-gradient-to-br from-[#0F2436] via-[#0F2924] to-[#12161E] border-[#38BDF8] shadow-[0_0_28px_rgba(56,189,248,0.35)]'
                  }`}
                >
                  <svg
                    viewBox="0 0 64 64"
                    className="w-16 h-16"
                    aria-hidden="true"
                  >
                    <rect
                      x="10"
                      y="26"
                      width="44"
                      height="28"
                      rx="6"
                      fill={isVipGift ? '#E2A43B' : '#0EA5E9'}
                    />
                    <rect
                      x="6"
                      y="18"
                      width="52"
                      height="11"
                      rx="4"
                      fill={isVipGift ? '#FACC15' : '#34D399'}
                    />
                    <rect
                      x="28"
                      y="18"
                      width="8"
                      height="36"
                      fill={isVipGift ? '#F472B6' : '#0B0D10'}
                      fillOpacity="0.85"
                    />
                    <path
                      d="M32 18 C24 8, 14 14, 22 18 Z"
                      fill={isVipGift ? '#F472B6' : '#38BDF8'}
                    />
                    <path
                      d="M32 18 C40 8, 50 14, 42 18 Z"
                      fill={isVipGift ? '#FDE68A' : '#6EE7B7'}
                    />
                  </svg>
                </div>
                <span className="text-sm font-bold text-[#F9FAFB]">
                  {giftPhase === 'shaking' ? 'Abriendo regalo...' : 'Toca para abrir'}
                </span>
                <span className="text-xs text-[#9CA3AF]">
                  Enviado por <strong className="text-[#FDE68A]">{event.senderName}</strong>
                </span>
              </button>
            ) : (
              <>
                <div className="relative z-10 mx-auto w-28 h-28 flex items-center justify-center">
                  {/* Anillo de onda expansiva + explosión radial de destellos al abrir */}
                  {!reducedMotion && (
                    <>
                      <span
                        aria-hidden="true"
                        className="celeb-medal-ring pointer-events-none absolute left-1/2 top-1/2 w-20 h-20 rounded-full border-2"
                        style={{
                          borderColor: isVipGift ? '#FACC15' : '#38BDF8',
                        }}
                      />
                      {BURST_RAYS.map((ray, idx) => (
                        <span
                          key={idx}
                          aria-hidden="true"
                          className="celeb-spark-ray pointer-events-none absolute left-1/2 top-1/2 w-1.5 h-6 rounded-full"
                          style={
                            {
                              background: isVipGift
                                ? idx % 2 === 0
                                  ? '#FACC15'
                                  : '#F472B6'
                                : idx % 2 === 0
                                ? '#38BDF8'
                                : '#34D399',
                              '--angle': `${ray.angle}deg`,
                              '--dist': `${ray.dist}px`,
                              '--delay': ray.delay,
                            } as React.CSSProperties
                          }
                        />
                      ))}
                    </>
                  )}

                  <div
                    className={`celeb-card-pop relative z-10 p-2 rounded-2xl border-2 bg-[#0E1117] ${
                      isVipGift
                        ? 'border-[#FACC15]/85 shadow-[0_0_32px_rgba(250,204,21,0.42)]'
                        : 'border-[#38BDF8]/80 shadow-[0_0_30px_rgba(56,189,248,0.36)]'
                    }`}
                  >
                    {event.gift ? (
                      <GiftArtwork gift={event.gift} size="xl" hideVipBadge />
                    ) : (
                      <Gift
                        className={`w-12 h-12 m-3 ${
                          isVipGift ? 'text-[#FACC15]' : 'text-[#38BDF8]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </div>

                <div className="relative z-10 space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#19202C] border border-[#2F394D] text-[11px] font-semibold text-[#E5E7EB]">
                    <span className="text-[#9CA3AF]">De:</span>
                    <span className="text-[#FDE68A] font-bold">{event.senderName}</span>
                  </div>
                  <h2 className="font-display text-2xl font-extrabold text-[#F9FAFB] leading-snug break-words">
                    {event.customHeadline ||
                      `¡${event.senderName} te regaló ${formatGiftDisplayName(
                        event.itemName
                      ) || event.itemName}!`}
                  </h2>
                  <p className="text-xs text-[#B4BCC8]">
                    {event.subtitle ||
                      'Añadido a tu Vitrina del Refugio · Solo exhibición.'}
                  </p>
                </div>

                <div className="relative z-10 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      event.onAction?.();
                      onDismiss();
                    }}
                    className={`w-full min-h-[46px] px-5 py-2.5 rounded-xl text-[#0B0D10] text-sm font-extrabold cursor-pointer transition-all ${
                      isVipGift
                        ? 'bg-gradient-to-r from-[#E2A43B] via-[#FACC15] to-[#E2A43B] hover:brightness-105'
                        : 'bg-gradient-to-r from-[#38BDF8] to-[#34D399] hover:brightness-105'
                    }`}
                  >
                    {event.ctaLabel || (hasMoreQueued ? 'Aceptar y seguir' : '¡Genial!')}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ===================== MODO 3: MEDALLA (medal) ===================== */}
        {event.mode === 'medal' && (
          <div className="relative space-y-4">
            <div
              aria-hidden="true"
              className="celeb-radial-glow pointer-events-none absolute left-1/2 top-24 w-60 h-60 rounded-full"
              style={{
                background: `radial-gradient(circle, ${event.medal.accentColor}52 0%, rgba(226,164,59,0.18) 44%, transparent 74%)`,
              }}
            />

            <div className="relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E2A43B]/20 border border-[#E2A43B]/50 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
              <Award className="w-3 h-3 text-[#FACC15]" aria-hidden="true" />
              <span>
                {event.categoryLabel || resolveMedalCategoryLabel(event.medal)}
              </span>
            </div>

            <div className="relative z-10 mx-auto w-40 h-40 flex items-center justify-center">
              {/* Anillo expansivo estilo forja */}
              {!reducedMotion && (
                <>
                  <span
                    aria-hidden="true"
                    className="celeb-medal-ring pointer-events-none absolute left-1/2 top-1/2 w-28 h-28 rounded-full border-2"
                    style={{ borderColor: event.medal.ringColor || '#FBBF24' }}
                  />
                  <span
                    aria-hidden="true"
                    className="celeb-medal-ring pointer-events-none absolute left-1/2 top-1/2 w-24 h-24 rounded-full border"
                    style={{
                      borderColor: event.medal.accentColor || '#E2A43B',
                      animationDelay: '0.32s',
                    }}
                  />
                </>
              )}

              <div className="relative">
                <div className="celeb-medal-forge relative rounded-full overflow-hidden">
                  <TacticalMedalArtwork medal={event.medal} size="xl" />
                  {/* Doble barrido diagonal de luz metálica */}
                  {!reducedMotion && (
                    <>
                      <span
                        aria-hidden="true"
                        className="celeb-medal-sweep pointer-events-none absolute inset-y-0 -left-1/2 w-1/2"
                        style={{
                          background:
                            'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.72) 50%, transparent 100%)',
                        }}
                      />
                      <span
                        aria-hidden="true"
                        className="celeb-medal-sweep-2 pointer-events-none absolute inset-y-0 -left-1/2 w-2/5"
                        style={{
                          background:
                            'linear-gradient(90deg, transparent 0%, rgba(250,204,21,0.58) 50%, transparent 100%)',
                        }}
                      />
                    </>
                  )}
                </div>
                {typeof event.multiplier === 'number' && event.multiplier >= 1 && (
                  <span className="absolute -bottom-1 -right-1 z-20 inline-flex items-center justify-center min-w-[36px] h-7 px-2 rounded-full bg-gradient-to-r from-[#E2A43B] via-[#FACC15] to-[#D97706] border-2 border-[#0B0D11] text-[12px] font-black font-mono-tabular text-[#0B0D10] shadow-[0_4px_14px_rgba(250,204,21,0.5)]">
                    x{Math.max(1, event.multiplier)}
                  </span>
                )}
              </div>
            </div>

            <div className="relative z-10 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                {event.acquisitionType === 'purchased'
                  ? '¡Medalla Adquirida!'
                  : '¡Nueva Medalla Desbloqueada!'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F9FAFB] leading-tight break-words">
                {event.medal.name}
              </h2>
              <p className="text-xs text-[#B4BCC8] leading-relaxed">
                {event.subtitle || event.medal.description}
              </p>
            </div>

            <div className="relative z-10 pt-2 flex flex-col sm:flex-row gap-2">
              {event.onEquip && (
                <button
                  type="button"
                  onClick={() => {
                    event.onEquip?.();
                    onDismiss();
                  }}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#E2A43B] via-[#FACC15] to-[#E2A43B] hover:brightness-105 text-[#0B0D10] text-sm font-extrabold cursor-pointer transition-all"
                >
                  {event.equipLabel || 'Equipar en perfil'}
                </button>
              )}
              <button
                type="button"
                onClick={onDismiss}
                className={`${
                  event.onEquip
                    ? 'sm:w-auto px-4 bg-[#1A202B] hover:bg-[#242C3B] border border-[#2F384A] text-[#F1F3F5]'
                    : 'w-full bg-gradient-to-r from-[#E2A43B] via-[#FACC15] to-[#E2A43B] hover:brightness-105 text-[#0B0D10]'
                } min-h-[44px] py-2.5 rounded-xl text-sm font-bold cursor-pointer transition-all`}
              >
                {hasMoreQueued ? 'Aceptar y seguir' : 'Aceptar'}
              </button>
            </div>
          </div>
        )}

        {/* ===================== MODO 4: REGALO LINK COINS (linkcoin_gift) ===================== */}
        {event.mode === 'linkcoin_gift' && (
          <div className="relative space-y-4">
            {/* Lluvia sutil de monedas doradas */}
            {!reducedMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden"
              >
                {COIN_RAIN_PARTICLES.map((coin, idx) => (
                  <span
                    key={idx}
                    className="celeb-coin-rain absolute -top-2 w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#FEF08A] to-[#D97706] border border-[#FDE68A]/80 shadow-[0_0_8px_rgba(250,204,21,0.5)]"
                    style={
                      {
                        left: coin.left,
                        '--dx': coin.dx,
                        '--delay': coin.delay,
                        '--dur': coin.dur,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            <div className="relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E2A43B]/20 border border-[#E2A43B]/50 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
              <Coins className="w-3 h-3 text-[#FACC15]" aria-hidden="true" />
              <span>
                {event.direction === 'received'
                  ? 'Link Coins recibidos'
                  : 'Transferencia confirmada'}
              </span>
            </div>

            <div className="relative z-10 mx-auto w-28 h-24 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="celeb-radial-glow pointer-events-none absolute left-1/2 top-1/2 w-36 h-36 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(250,204,21,0.38) 0%, transparent 72%)',
                }}
              />
              {/* Arco SVG de estela dorada */}
              <svg
                viewBox="0 0 140 80"
                className="absolute inset-0 w-full h-full pointer-events-none opacity-80"
                aria-hidden="true"
              >
                <path
                  d="M 18 64 Q 70 4 122 60"
                  fill="none"
                  stroke="#FACC15"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                />
              </svg>
              <div className="celeb-coin-arc relative z-10 w-16 h-16 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#FACC15] to-[#B45309] border-2 border-[#FFFBEB]/80 shadow-[0_0_26px_rgba(250,204,21,0.5)] flex items-center justify-center">
                <Coins className="w-8 h-8 text-[#451A03]" aria-hidden="true" />
              </div>
            </div>

            <div className="relative z-10 space-y-1.5">
              <h2 className="font-display text-2xl font-extrabold text-[#F9FAFB] leading-snug break-words">
                {event.direction === 'received'
                  ? `¡${event.counterpartyName} te regaló ${event.amount.toLocaleString(
                      'es-ES'
                    )} Link Coins!`
                  : `Enviaste ${event.amount.toLocaleString(
                      'es-ES'
                    )} Link Coins a ${event.counterpartyName}`}
              </h2>
              <p className="font-mono-tabular text-2xl font-extrabold text-[#FACC15]">
                {event.direction === 'received' ? '+' : ''}
                {animatedGiftCoinCount.toLocaleString('es-ES')} LC
              </p>
              {event.note && (
                <p className="text-xs text-[#CBD5E1] italic break-words">
                  “{event.note}”
                </p>
              )}
              {event.isFounderExempt && (
                <p className="text-[11px] font-semibold text-[#6EE7B7]">
                  Privilegio Fundador · Sin descuento de saldo.
                </p>
              )}
            </div>

            <div className="relative z-10 pt-2">
              <button
                type="button"
                onClick={onDismiss}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#E2A43B] via-[#FACC15] to-[#E2A43B] hover:brightness-105 text-[#0B0D10] text-sm font-extrabold cursor-pointer transition-all"
              >
                {event.ctaLabel || (hasMoreQueued ? 'Continuar' : 'Listo')}
              </button>
            </div>
          </div>
        )}

        {/* ===================== MODO 5: COMPRA LINK COINS (linkcoin_purchase) ===================== */}
        {event.mode === 'linkcoin_purchase' && (
          <div className="relative space-y-4">
            <div className="relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              <span>Bóveda verificada</span>
            </div>

            {/* Marco / compuerta luminosa con pulso energético ascendente */}
            <div className="relative z-10 mx-auto w-48 h-28 rounded-2xl bg-[#090C11] border border-emerald-400/55 overflow-hidden flex items-center justify-center shadow-[0_0_28px_rgba(16,185,129,0.22)]">
              {/* Pulso energético ascendente */}
              {!reducedMotion && (
                <span
                  aria-hidden="true"
                  className="celeb-vault-rise pointer-events-none absolute inset-x-6 bottom-0 h-16 rounded-full"
                  style={{
                    background:
                      'linear-gradient(180deg, transparent 0%, rgba(52,211,153,0.45) 50%, rgba(250,204,21,0.5) 100%)',
                    filter: 'blur(8px)',
                  }}
                />
              )}

              {/* Contenido revelado detrás de las compuertas */}
              <div className="relative z-10 flex flex-col items-center gap-1">
                <Coins className="w-7 h-7 text-[#FACC15]" aria-hidden="true" />
                <span className="font-mono-tabular text-2xl font-extrabold text-[#FDE68A]">
                  +{animatedPurchaseCount.toLocaleString('es-ES')}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Link Coins
                </span>
              </div>

              {/* Compuertas metálicas abriéndose desde el centro */}
              <span
                aria-hidden="true"
                className="celeb-vault-left pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-[#1A212C] to-[#263142] border-r border-[#FACC15]/70"
              />
              <span
                aria-hidden="true"
                className="celeb-vault-right pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-[#1A212C] to-[#263142] border-l border-[#FACC15]/70"
              />
            </div>

            <div className="relative z-10 space-y-1.5">
              <h2 className="font-display text-2xl font-extrabold text-[#F9FAFB] leading-snug">
                ¡Recarga Completada! +{event.amount.toLocaleString('es-ES')} Link Coins
              </h2>
              {event.packageName && (
                <p className="text-xs font-semibold text-[#FDE68A]">
                  {event.packageName}
                </p>
              )}
              <p className="text-xs text-emerald-300 inline-flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{event.statusLabel || 'Acreditado en tu monedero privado'}</span>
              </p>
              <p className="text-[10px] text-[#8B93A1] flex items-center justify-center gap-1">
                <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Tu saldo permanece oculto para otros usuarios.</span>
              </p>
            </div>

            <div className="relative z-10 pt-2">
              <button
                type="button"
                onClick={onDismiss}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#10B981] to-[#E2A43B] hover:brightness-105 text-[#0B0D10] text-sm font-extrabold cursor-pointer transition-all"
              >
                {event.ctaLabel || (hasMoreQueued ? 'Continuar' : 'Excelente')}
              </button>
            </div>
          </div>
        )}

        {/* Indicador de cola si hay múltiples celebraciones seguidas */}
        {hasMoreQueued && (
          <p className="relative z-10 mt-3 text-[10px] font-semibold text-[#9CA3AF]">
            1 de {queueTotal} celebraciones pendientes
          </p>
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return modalContent;
  }
  return createPortal(modalContent, document.body);
};
