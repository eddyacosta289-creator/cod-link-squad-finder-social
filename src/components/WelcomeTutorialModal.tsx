import React, { useEffect, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Gift,
  Mic,
  Shield,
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
    id: 'codlink-intro',
    kicker: 'Bienvenido a COD LINK',
    title: 'Tu comunidad táctica de Call of Duty: Mobile',
    summary:
      'COD LINK reúne en un solo lugar a operadores de Call of Duty: Mobile para armar escuadras, coordinar partidas, compartir clases meta y crecer juntos.',
    highlights: [
      {
        title: 'Inicio y Muro de Victorias',
        detail:
          'Publica tus partidas destacadas, capturas MVP y clases de Armería para que toda la comunidad reaccione y comente.',
        icon: Trophy,
      },
      {
        title: 'Escuadras y Comunicación en Vivo',
        detail:
          'Únete a escuadras disponibles o crea la tuya con chats grupales, notas de voz y llamadas de voz o video en tiempo real.',
        icon: Users,
      },
      {
        title: 'Tu Refugio y Eventos Oficiales',
        detail:
          'Sube rangos gratuitos por XP, equipa insignias, recibe regalos tácticos y participa en sorteos y torneos.',
        icon: Shield,
      },
    ],
    tip: 'Puedes volver a abrir este tutorial cuando quieras desde tu Refugio con el botón "Ver tutorial de la app".',
  },
  {
    id: 'squads-and-chat',
    kicker: 'Navegación y Táctica',
    title: 'Escuadras, chats, notas de voz y llamadas en vivo',
    summary:
      'Coordina partidas sin salir de la plataforma usando las salas de Escuadra y los chats privados.',
    highlights: [
      {
        title: 'Buscar o crear escuadras (hasta 5 jugadores)',
        detail:
          'Filtra escuadras abiertas o con solicitud en modos como BR o MJ y consulta en vivo sus integrantes y cupos.',
        icon: Compass,
      },
      {
        title: 'Notas de voz, reacciones e íconos tácticos',
        detail:
          'Envía mensajes de texto, audios rápidos y reacciones tácticas estilo comando en tus chats grupales o privados.',
        icon: Mic,
      },
      {
        title: 'Llamadas de voz y cámara (WebRTC)',
        detail:
          'Activa micrófono, audio y cámara dentro de tu sala de escuadra o inicia llamadas privadas 1 a 1 con tus amigos.',
        icon: Video,
      },
    ],
    tip: 'Si un jugador resulta tóxico, puedes bloquearlo desde su perfil o chat y administrarlo en "Usuarios bloqueados".',
  },
  {
    id: 'refugio-and-events',
    kicker: 'Progresión y Comunidad',
    title: 'Refugio, rangos, regalos y eventos activos',
    summary:
      'Tu Refugio es tu base personal: gestiona tu identidad, progresión gratuita y participación comunitaria.',
    highlights: [
      {
        title: '12 rangos gratis y vitrina de regalos',
        detail:
          'Completa tareas de actividad para ganar XP y desbloquear rangos e insignias; ningún rango se vende.',
        icon: Award,
      },
      {
        title: 'Monedero de Link Coins y VIP ($5/mes)',
        detail:
          'Tu saldo es privado; puedes enviar regalos tácticos, transferir Link Coins o activar marcos VIP animados.',
        icon: Gift,
      },
      {
        title: 'Inscribirte en eventos y competencias',
        detail:
          'Entra a Zona Creadores para ver competencias activas de 2 a 4 días, revisar premios y enviar tu inscripción (con referencia de pago si el evento tiene entrada).',
        icon: Crown,
      },
    ],
    tip: 'También puedes copiar códigos de Armero Meta en la pestaña Armería y guardar tus armas favoritas en tu Refugio.',
  },
  {
    id: 'creators-and-founder',
    kicker: 'Creadores y Fundador',
    title: 'Insignia de Creador de Contenido y eventos',
    summary:
      'Conoce cómo funciona cada rol dentro de COD LINK para aprovechar tanto las funciones gratuitas como el programa de Creadores.',
    highlights: [
      {
        title: 'Cómo obtener la insignia de Creador ($15 USD único)',
        detail:
          'Si deseas organizar eventos pagos o propios y publicar clips destacados, entra a Zona Creadores y solicita la Insignia de Creador con pago único vitalicio de $15 USD.',
        icon: Sparkles,
      },
      {
        title: 'Quién organiza los eventos públicos',
        detail:
          'Solo los Creadores Verificados (y el Director Fundador Eddyboom28) pueden crear eventos y cobrar inscripciones directamente a su cuenta.',
        icon: Trophy,
      },
      {
        title: 'Guía oficial fijada en el Feed',
        detail:
          'En la parte superior de Inicio y en Anuncios encontrarás siempre el comunicado fijado de Eddyboom28 con toda la información actualizada.',
        icon: Shield,
      },
    ],
    tip: 'Los usuarios normales pueden crear y unirse a escuadras, chatear, hacer llamadas, enviar regalos y participar en todos los eventos activos.',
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
          className="px-4 sm:px-6 pt-3.5 grid grid-cols-4 gap-1.5"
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
