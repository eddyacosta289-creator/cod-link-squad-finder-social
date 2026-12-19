import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Medal,
  Package,
  ShieldCheck,
  Sparkles,
  Trophy,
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
    id: 'creator-launch-event',
    kicker: 'Paso 1 · Eventos Oficiales ($10 USD)',
    title: 'Crea y lanza tu evento oficial',
    summary:
      'Desde Zona Creadores puedes organizar dinámicas y competencias oficiales para la comunidad en cualquiera de las categorías habilitadas.',
    highlights: [
      {
        title: 'Armería, Muro de Victoria, Escuadras o General',
        detail:
          'Define el formato de tu evento (clases en Armería, capturas en Muro de Victoria, torneos por Escuadras o dinámica general), cupos, duración y premios.',
        icon: Trophy,
      },
      {
        title: 'Tarifa de publicación independiente de $10 USD',
        detail:
          'Cada evento oficial requiere un pago único de $10 USD al Director Fundador (Eddyboom28). Esta tarifa es independiente de la compra de lotes de medallas.',
        icon: Coins,
      },
      {
        title: 'Configura tu método de cobro propio',
        detail:
          'Si tu evento tiene inscripción paga, guarda tu método preferido (PayPal, Binance, Zelle, Nequi, etc.) para recibir los pagos de tus participantes.',
        icon: Wallet,
      },
    ],
    tip: 'Tu evento pasará a estado Activo en cuanto Eddyboom28 confirme tu referencia de los $10 USD.',
  },
  {
    id: 'creator-medal-batches',
    kicker: 'Paso 2 · Lotes con 20% OFF',
    title: 'Compra lotes de medallas (5, 10 o 15 unidades)',
    summary:
      'En "Lotes de Medallas para Eventos" (creator_medal_batches) puedes abastecer tus premios oficiales con un descuento exclusivo de creador.',
    highlights: [
      {
        title: 'Elige cualquiera de las 16 Medallas Tácticas',
        detail:
          'Selecciona la medalla oficial que premiará tu competencia y elige el tamaño del lote: 5, 10 o 15 unidades.',
        icon: Package,
      },
      {
        title: '20% de descuento por insignia en Link Coins (LC)',
        detail:
          'El lote aplica automáticamente un 20% OFF por medalla sobre el precio real vigente en el catálogo (tactical_medals).',
        icon: Sparkles,
      },
      {
        title: 'Separado de la tarifa del evento ($10 USD)',
        detail:
          'Los lotes de medallas se pagan con tu saldo LC desde tu cuenta y se administran aparte del costo de publicación de $10 USD.',
        icon: Coins,
      },
    ],
    tip: 'Puedes vincular el nombre de tu evento al lote para identificar fácilmente qué premios entregarás.',
  },
  {
    id: 'creator-award-winners',
    kicker: 'Paso 3 · Premiación Oficial',
    title: 'Entrega 1 medalla del lote a cada ganador',
    summary:
      'Al finalizar tu evento o definir ganadores, entrega cada medalla directamente desde tu panel de lotes activos.',
    highlights: [
      {
        title: 'Descuento exacto del inventario (remaining_qty)',
        detail:
          'Cada vez que premias a un ganador, se entrega exactamente 1 unidad y el contador remaining_qty del lote se descuenta automáticamente.',
        icon: Medal,
      },
      {
        title: 'Registro permanente en el perfil público',
        detail:
          'La medalla aparece de inmediato en "Mis medallas de honor" del perfil público del ganador junto con el nombre del evento y la fecha de entrega.',
        icon: CheckCircle2,
      },
    ],
    tip: 'Verifica el gamer tag del ganador antes de confirmar para asegurar que la insignia llegue al operador correcto.',
  },
  {
    id: 'creator-confirmation-transparency',
    kicker: 'Paso 4 · Seguridad y Transparencia',
    title: 'Confirmación previa en cada acción',
    summary:
      'COD LINK protege tu saldo LC y el inventario de tus eventos evitando cargos o entregas accidentales.',
    highlights: [
      {
        title: 'Ventana de confirmación obligatoria',
        detail:
          'Tanto la compra de un lote como la entrega de 1 medalla a un ganador muestran una confirmación flotante con ítem, destinatario, evento y costo exacto.',
        icon: ShieldCheck,
      },
      {
        title: 'Transparencia total en tus operaciones',
        detail:
          'Los botones se bloquean durante el procesamiento para evitar clics dobles y cada operación queda reflejada al instante en tu panel.',
        icon: CheckCircle2,
      },
    ],
    tip: 'Puedes reabrir esta guía cuando lo necesites desde el botón "Guía del Creador" en Zona Creadores.',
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
                  onNavigate('creadores');
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0F2A44] hover:bg-[#173A5C] border border-[#38BDF8]/50 text-[11px] font-semibold text-[#BAE6FD] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Abrir Zona Creadores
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
