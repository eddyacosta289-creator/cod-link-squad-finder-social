import React, { useEffect, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Crown,
  Dices,
  Gift,
  Lock,
  Medal,
  Mic,
  Shield,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Video,
  X,
} from 'lucide-react';
import { NavDestination, UserProfile } from '../types/codlink';
import { CodLinkLogo } from './CodLinkLogo';

interface WelcomeTutorialModalProps {
  profile: UserProfile;
  onComplete: () => void;
  onSkip: () => void;
  onNavigate?: (dest: NavDestination) => void;
}

interface TutorialStep {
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

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'refugio-profile',
    kicker: 'Paso 1 · Tu Identidad Táctica',
    title: 'Tu Refugio y perfil público',
    summary:
      'Tu Refugio es tu perfil público dentro de COD LINK: muestra tu identidad, tu progreso real y los reconocimientos que has ganado o recibido.',
    highlights: [
      {
        title: 'Rangos gratuitos por XP y armas favoritas',
        detail:
          'Sube los 12 rangos jugando y participando en la comunidad (ningún rango se vende) y destaca tus armas favoritas en tu perfil.',
        icon: Shield,
      },
      {
        title: 'Vitrina de Regalos Tácticos y VIP',
        detail:
          'Exhibe los regalos recibidos y los premios ganados en la Ruleta Táctica. Los regalos en vitrina son de exhibición y no se reenvían.',
        icon: Gift,
      },
      {
        title: 'Mis medallas de honor con historial unitario público',
        detail:
          'Cada Medalla Táctica puede acumular múltiples copias (x2, x3) y muestra públicamente el historial de cada copia con su fecha y origen exacto.',
        icon: Medal,
      },
    ],
    tip: 'Puedes volver a abrir este tutorial cuando quieras desde tu Refugio o Configuración con el botón "Ver tutorial de la app".',
  },
  {
    id: 'armory-victory-wall',
    kicker: 'Paso 2 · Comunidad y Meta',
    title: 'Armería Meta y Muro de Victoria',
    summary:
      'Comparte tu nivel con la comunidad publicando clases competitivas y tus mejores partidas en los feeds principales.',
    highlights: [
      {
        title: 'Subir configuraciones y códigos en Armería Meta',
        detail:
          'Publica tus accesorios y códigos de armero para que otros jugadores los copien, prueben y reaccionen.',
        icon: Crosshair,
      },
      {
        title: 'Publicar capturas en el Muro de Victoria',
        detail:
          'Sube tus capturas MVP, rachas o victorias de escuadra para sumar likes, comentarios y reconocimiento.',
        icon: Trophy,
      },
      {
        title: 'Anuncios oficiales fijados',
        detail:
          'En la parte superior de Inicio encontrarás siempre el comunicado oficial y el FAQ actualizado de Eddyboom28.',
        icon: Sparkles,
      },
    ],
    tip: 'Usa imágenes limpias y describe brevemente tu build o partida para conseguir más interacción en el feed.',
  },
  {
    id: 'squads-private-chats',
    kicker: 'Paso 3 · Comunicación en Tiempo Real',
    title: 'Escuadras y Privados sin spam ni estafas',
    summary:
      'Coordina tus partidas directamente dentro de COD LINK en un entorno limpio y moderado, sin depender de grupos de WhatsApp o Telegram.',
    highlights: [
      {
        title: 'Escuadras activas (hasta 5 jugadores)',
        detail:
          'Crea o únete a salas abiertas o con solicitud para BR o MJ y organiza roles con tu equipo en segundos.',
        icon: Users,
      },
      {
        title: 'Chats privados 1 a 1 con notas de voz',
        detail:
          'Habla en tiempo real con amigos o con el fundador (Eddyboom28), envía notas de voz rápidas y reacciones tácticas.',
        icon: Mic,
      },
      {
        title: 'Llamadas en vivo y entorno seguro',
        detail:
          'Usa audio y video WebRTC dentro de tu escuadra o privado. Si detectas toxicidad o spam, bloquea al usuario al instante.',
        icon: Video,
      },
    ],
    tip: 'Nunca compartas contraseñas ni datos bancarios fuera de los canales oficiales verificados de Eddyboom28.',
  },
  {
    id: 'lc-vip-gifts',
    kicker: 'Paso 4 · Economía Privada',
    title: 'Link Coins (LC), VIP y Regalos',
    summary:
      'Administra tu economía de forma privada y apoya a tus compañeros con regalos tácticos o VIP sin exponer tu saldo.',
    highlights: [
      {
        title: 'Saldo LC completamente privado',
        detail:
          'Tu balance de Link Coins está oculto para los demás usuarios normales; solo tú puedes verlo en tu monedero.',
        icon: Lock,
      },
      {
        title: 'Suscripción VIP (-20% y marcos brillantes)',
        detail:
          'Con VIP activo obtienes 20% de descuento en regalos y compras elegibles, además de marcos brillantes exclusivos en tu perfil.',
        icon: Crown,
      },
      {
        title: 'Regalos Tácticos y Regalos VIP Premium',
        detail:
          'Envía insignias y regalos desde el catálogo para decorar la vitrina de otro operador. Toda compra o envío pide confirmación previa.',
        icon: Gift,
      },
    ],
    tip: 'Si necesitas recargar desde Venezuela, Colombia u otro país, escribe al privado a Eddyboom28 para consultar los métodos vigentes.',
  },
  {
    id: 'tactical-wheel',
    kicker: 'Paso 5 · Premios Diarios',
    title: 'Ruleta Táctica (reinicio 7:00 PM)',
    summary:
      'Abre la Ruleta Táctica directamente desde la tarjeta principal en Inicio y prueba tu suerte todos los días.',
    highlights: [
      {
        title: '3 tickets gratis diarios a las 7:00 PM (19:00)',
        detail:
          'Cada día a las 7:00 PM (19:00) se reinician automáticamente tus 3 giros gratuitos con cuenta regresiva en vivo.',
        icon: Dices,
      },
      {
        title: 'Premios directos a tu vitrina',
        detail:
          'Si ganas un Regalo Táctico al azar, se guarda de forma real en tu vitrina y se ve en tu perfil incluso tras recargar la página. También puedes ganar premios de hasta 1000 Link Coins.',
        icon: Award,
      },
      {
        title: 'Tickets extra con Link Coins',
        detail:
          'Puedes adquirir giros adicionales con LC cuando desees; cada compra muestra una ventana de confirmación antes de descontar saldo.',
        icon: ShieldCheck,
      },
    ],
    tip: 'Revisa el contador de la ruleta para no perder tus 3 giros gratis antes del reinicio de las 7:00 PM.',
  },
  {
    id: 'tactical-medals',
    kicker: 'Paso 6 · Colección Exclusiva',
    title: 'Las 16 Medallas Tácticas de Honor',
    summary:
      'Colecciona las 16 Medallas Tácticas oficiales o entrega una nueva a tus aliados y ganadores de eventos.',
    highlights: [
      {
        title: 'No transferibles desde la vitrina',
        detail:
          'Las medallas y regalos que ya están en tu vitrina o en "Mis medallas de honor" son permanentes y no se pueden reenviar ni revender.',
        icon: Lock,
      },
      {
        title: 'Solo se regalan comprándolas nuevas en el catálogo',
        detail:
          'Para obsequiar una medalla a otro jugador debes seleccionarla en el catálogo oficial y usar "Regalar" con su precio real en LC.',
        icon: Medal,
      },
      {
        title: 'Historial unitario 100% público (x2, x3)',
        detail:
          'Puedes acumular varias copias de la misma medalla. Cualquier visitante puede abrir sus detalles y ver cada copia (evento, compra propia con LC o regalo) con su fecha.',
        icon: Award,
      },
      {
        title: 'Confirmación flotante en cada operación',
        detail:
          'Antes de comprar, regalar o canjear cualquier medalla verás un cuadro de confirmación con el nombre, destinatario y costo exacto.',
        icon: ShieldCheck,
      },
    ],
    tip: 'También puedes participar en eventos oficiales de Zona Creadores para ganar Medallas Tácticas entregadas directamente por los organizadores.',
  },
];

export const WelcomeTutorialModal: React.FC<WelcomeTutorialModalProps> = ({
  profile,
  onComplete,
  onSkip,
  onNavigate,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const totalSteps = TUTORIAL_STEPS.length;
  const currentStep = TUTORIAL_STEPS[stepIndex];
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

  const handleFinish = () => {
    onComplete();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-tutorial-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-xl bg-[#11151C] border border-[#2B3343] rounded-2xl overflow-hidden shadow-2xl my-auto">
        {/* Cabecera compacta */}
        <div className="px-4 sm:px-6 py-4 bg-[#151A23] border-b border-[#242B38] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CodLinkLogo size="sm" shape="rounded" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#E2A43B] truncate">
                {currentStep.kicker}
              </p>
              <p className="text-[11px] text-[#9CA3AF] font-mono-tabular tabular-nums">
                Operador {profile.gamerTag} · Paso {stepIndex + 1} de {totalSteps}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            aria-label="Cerrar tutorial"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1B212C] hover:bg-[#242C3A] border border-[#2E3748] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Barra de progreso por pasos */}
        <div
          className="px-4 sm:px-6 pt-3.5 grid grid-cols-6 gap-1.5"
          aria-hidden="true"
        >
          {TUTORIAL_STEPS.map((step, idx) => (
            <button
              key={step.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              className={`h-1.5 rounded-full transition-colors cursor-pointer ${
                idx <= stepIndex
                  ? 'bg-[#E2A43B]'
                  : 'bg-[#222936] hover:bg-[#313A4B]'
              }`}
              title={`Ir al paso ${idx + 1}`}
            />
          ))}
        </div>

        {/* Contenido del paso */}
        <div className="p-4 sm:p-6 space-y-4">
          <div className="space-y-1.5">
            <h2
              id="welcome-tutorial-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5] leading-snug"
            >
              {currentStep.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#C5CCD6] leading-relaxed">
              {currentStep.summary}
            </p>
          </div>

          <div className="divide-y divide-[#202633] border border-[#222936] rounded-xl bg-[#0D1016] overflow-hidden">
            {currentStep.highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-3.5 flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#161C26] border border-[#2A3343] flex items-center justify-center text-[#E2A43B] shrink-0">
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

          <div className="p-3 rounded-xl bg-[#161B23] border border-[#273040] flex flex-wrap items-center justify-between gap-2 text-xs text-[#D1D5DB]">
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
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1D2736] hover:bg-[#263448] border border-[#38BDF8]/45 text-[11px] font-semibold text-[#7DD3FC] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Ir a mi Refugio
              </button>
            )}
          </div>
        </div>

        {/* Controles de navegación del tutorial */}
        <div className="px-4 sm:px-6 py-4 bg-[#151A23] border-t border-[#242B38] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#191F29] hover:bg-[#222A37] border border-[#2C3545] text-xs font-semibold text-[#9CA3AF] hover:text-[#F1F3F5] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Omitir
            </button>

            {!isFirstStep && (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B222E] hover:bg-[#252E3E] border border-[#30394A] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Anterior</span>
              </button>
            )}
          </div>

          {isLastStep ? (
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>Finalizar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1))
              }
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
