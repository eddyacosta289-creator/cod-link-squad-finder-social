import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  CreditCard,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { NavDestination, UserProfile } from '../types/codlink';
import { CodLinkLogo } from './CodLinkLogo';

interface CreatorTutorialModalProps {
  profile: UserProfile;
  onComplete: () => void;
  onSkip: () => void;
  onNavigate?: (dest: NavDestination) => void;
}

interface CreatorGuideStep {
  id: string;
  kicker: string;
  title: string;
  summary: string;
  highlights: {
    title: string;
    detail: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
  tip: string;
}

const CREATOR_GUIDE_STEPS: CreatorGuideStep[] = [
  {
    id: 'creator-payout',
    kicker: 'Guía del Creador Verificado',
    title: 'Configura tu método de cobro propio',
    summary:
      '¡Felicidades! Tu insignia de Creador Verificado está activa. Antes de lanzar torneos con inscripción de pago, define dónde recibirás el dinero de tus participantes.',
    highlights: [
      {
        title: 'Cobro directo sin intermediarios',
        detail:
          'Guarda tu correo PayPal, Binance ID, Nequi, Zelle o método preferido en el Centro de Creador y Competencias de tu Refugio.',
        icon: Wallet,
      },
      {
        title: 'Visible al inscribirse',
        detail:
          'Cuando un jugador o escuadra se registre en tu evento activo, verá tu método de cobro y deberá adjuntar su referencia de pago.',
        icon: CreditCard,
      },
    ],
    tip: 'Mantén tus datos de cobro actualizados antes de abrir cupos pagos para evitar confusiones.',
  },
  {
    id: 'creator-events-format',
    kicker: 'Eventos de 2, 3 o 4 días',
    title: 'Crea competencias Por Escuadras o Internas',
    summary:
      'Diseña competencias rápidas en segundos desde tu Refugio definiendo duración, modalidad, cupos máximos, premios y precio de entrada.',
    highlights: [
      {
        title: 'Modalidad Por Escuadras o Interno',
        detail:
          'Organiza torneos entre escuadras (donde cada capitán registra el nombre de su escuadra) o dinámicas internas individuales.',
        icon: Users,
      },
      {
        title: 'Duración fija de 2, 3 o 4 días',
        detail:
          'Elige la duración ideal para mantener el ritmo competitivo alto, publica las reglas y fija los premios claramente.',
        icon: Trophy,
      },
    ],
    tip: 'Los creadores verificados usan exactamente la misma economía normal de Link Coins y VIP que la comunidad.',
  },
  {
    id: 'creator-publish-fee',
    kicker: 'Publicación Oficial ($10 USD)',
    title: 'Activa tu evento con Eddyboom28',
    summary:
      'Cada evento que publiques como Creador Verificado tiene un costo único de publicación de $10 USD pagados al Director Fundador.',
    highlights: [
      {
        title: 'Paga por PayPal o Binance Pay QR',
        detail:
          'Al crear el evento verás los métodos oficiales del Fundador. Envía los $10 USD y pega tu referencia en el formulario.',
        icon: Coins,
      },
      {
        title: 'Validación rápida (Pendiente → Activo)',
        detail:
          'Tu evento quedará en estado "Esperando confirmación de pago ($10 USD)" hasta que Eddyboom28 lo confirme y lo active en Zona Creadores.',
        icon: ShieldCheck,
      },
    ],
    tip: 'Una vez activo, todos los usuarios de COD LINK podrán ver el evento e inscribirse.',
  },
  {
    id: 'creator-manage-participants',
    kicker: 'Control Total en tu Refugio',
    title: 'Confirma inscritos, cierra y entrega premios',
    summary:
      'Desde la lista de tus eventos en el Refugio puedes revisar cada inscripción y verificar manualmente quién ya te pagó.',
    highlights: [
      {
        title: 'Verifica referencias de pago',
        detail:
          'Cada participante aparece con su nombre de escuadra y referencia de pago. Usa "Confirmar pago" o "Rechazar" según tu comprobación.',
        icon: CheckCircle2,
      },
      {
        title: 'Cierra el evento al finalizar',
        detail:
          'Cuando se llenen los cupos o termine la competencia de 2–4 días, pulsa "Cerrar / Finalizar evento" y entrega los premios prometidos.',
        icon: Sparkles,
      },
    ],
    tip: 'Puedes reabrir esta "Guía del Creador" cuando quieras desde el Centro de Creador y Competencias en tu Refugio.',
  },
];

export const CreatorTutorialModal: React.FC<CreatorTutorialModalProps> = ({
  profile,
  onComplete,
  onSkip,
  onNavigate,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const totalSteps = CREATOR_GUIDE_STEPS.length;
  const currentStep = CREATOR_GUIDE_STEPS[stepIndex];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === totalSteps - 1;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSkip();
      } else if (e.key === 'ArrowRight' && !isLastStep) {
        setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
      } else if (e.key === 'ArrowLeft' && !isFirstStep) {
        setStepIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFirstStep, isLastStep, onSkip, totalSteps]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="creator-tutorial-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-xl bg-[#0F1520] border border-[#38BDF8]/45 rounded-2xl overflow-hidden shadow-2xl my-auto">
        <div className="px-4 sm:px-6 py-4 bg-[#121D2D] border-b border-[#25354B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CodLinkLogo size="sm" shape="rounded" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#7DD3FC] truncate flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <span>{currentStep.kicker}</span>
              </p>
              <p className="text-[11px] text-[#9CA3AF] font-mono-tabular tabular-nums">
                Creador {profile.gamerTag} · Paso {stepIndex + 1} de {totalSteps}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            aria-label="Cerrar guía del creador"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#182538] hover:bg-[#22334C] border border-[#2F4463] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div
          className="px-4 sm:px-6 pt-3.5 grid grid-cols-4 gap-1.5"
          aria-hidden="true"
        >
          {CREATOR_GUIDE_STEPS.map((step, idx) => (
            <button
              key={step.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              className={`h-1.5 rounded-full transition-colors cursor-pointer ${
                idx <= stepIndex
                  ? 'bg-[#38BDF8]'
                  : 'bg-[#1D293B] hover:bg-[#2C3E58]'
              }`}
              title={`Ir al paso ${idx + 1}`}
            />
          ))}
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="space-y-1.5">
            <h2
              id="creator-tutorial-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5] leading-snug"
            >
              {currentStep.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#C5CCD6] leading-relaxed">
              {currentStep.summary}
            </p>
          </div>

          <div className="divide-y divide-[#1E2B3E] border border-[#233248] rounded-xl bg-[#0B1018] overflow-hidden">
            {currentStep.highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-3.5 flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#132134] border border-[#38BDF8]/35 flex items-center justify-center text-[#7DD3FC] shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs sm:text-sm font-bold text-[#F1F3F5]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#9CA3AF] leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 rounded-xl bg-[#131D2B] border border-[#283B54] flex flex-wrap items-center justify-between gap-2 text-xs text-[#D1D5DB]">
            <p className="leading-relaxed flex-1 min-w-[200px]">
              {currentStep.tip}
            </p>
            {isLastStep && onNavigate && (
              <button
                type="button"
                onClick={() => {
                  onComplete();
                  onNavigate('refugio');
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0F2A44] hover:bg-[#173A5C] border border-[#38BDF8]/50 text-[11px] font-semibold text-[#BAE6FD] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Abrir Centro de Creador
              </button>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-6 py-4 bg-[#121D2D] border-t border-[#25354B] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#182334] hover:bg-[#223047] border border-[#2D3E58] text-xs font-semibold text-[#9CA3AF] hover:text-[#F1F3F5] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Omitir
            </button>

            {!isFirstStep && (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1A273A] hover:bg-[#24354F] border border-[#324663] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Anterior</span>
              </button>
            )}
          </div>

          {isLastStep ? (
            <button
              type="button"
              onClick={onComplete}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#07111C] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>Entendido</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1))
              }
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#07111C] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>Siguiente</span>
              <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
