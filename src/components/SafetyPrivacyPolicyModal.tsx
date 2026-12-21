import React, { useEffect } from 'react';
import {
  AlertTriangle,
  Ban,
  BookOpen,
  CheckCircle2,
  EyeOff,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

interface SafetyPrivacyPolicyModalProps {
  open: boolean;
  accepted?: boolean;
  onAccept?: () => void;
  onOpenTutorial?: () => void;
  onClose: () => void;
}

export const SafetyPrivacyPolicyModal: React.FC<
  SafetyPrivacyPolicyModalProps
> = ({ open, accepted = false, onAccept, onOpenTutorial, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="safety-privacy-policy-title"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] rounded-t-3xl sm:rounded-2xl bg-[#12161D] border border-[#2B3444] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="p-4 sm:p-5 border-b border-[#222834] flex items-start justify-between gap-3 bg-[#10141A]">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Normativa Oficial · COD LINK</span>
            </div>
            <h2
              id="safety-privacy-policy-title"
              className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#F1F3F5]"
            >
              Política de Seguridad y Privacidad + Normas y Tutoriales
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Política de Seguridad y Privacidad"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E2430] shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-sm text-[#D1D5DB] leading-relaxed">
          <div className="p-3.5 rounded-xl bg-[#2A1916] border border-[#EF4444]/45 flex items-start gap-2.5">
            <ShieldAlert
              className="w-5 h-5 text-[#F87171] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-bold text-[#FCA5A5]">
                Tolerancia cero · Baneo inmediato
              </p>
              <p className="text-[#FEE2E2]/90">
                Esta política aplica <strong>por igual</strong> a{' '}
                <strong>usuarios normales, miembros VIP y creadores verificados</strong>.
                Cualquier infracción grave conlleva la suspensión inmediata de la
                cuenta y el bloqueo de acceso al feed, chats, escuadras, Refugio,
                ruleta y compras.
              </p>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <Ban className="w-4 h-4 text-[#F87171]" aria-hidden="true" />
              <span>1. Conductas prohibidas (baneo inmediato)</span>
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#CBD5E1] pl-5 list-disc">
              <li>
                <strong>Acoso, amenazas u hostigamiento:</strong> insultos
                reiterados, discriminación, doxxing o intimidación hacia cualquier
                jugador en feed, privados o chats de escuadra.
              </li>
              <li>
                <strong>Suplantación de identidad:</strong> hacerse pasar por el
                Director Fundador (Eddyboom28), moderadores, creadores oficiales u
                otros jugadores.
              </li>
              <li>
                <strong>Spam, estafas o fraudes:</strong> envío masivo de enlaces
                maliciosos, publicidad engañosa, comprobantes falsos o intentos de
                robar cuentas/datos.
              </li>
              <li>
                <strong>Contenido prohibido o pornografía:</strong> subir,
                compartir o enviar imágenes, videos, avatares o enlaces con
                pornografía, contenido sexual explícito, violencia extrema o
                material ilegal.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
              <span>2. Igualdad de reglas para toda la comunidad</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#CBD5E1]">
              Tener una suscripción VIP activa, medallas coleccionables o la
              insignia de Creador Verificado <strong>no exime</strong> del
              cumplimiento de estas normas. Las sanciones se aplican con el mismo
              criterio en toda la plataforma.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
              <span>3. Privacidad y protección de tu cuenta</span>
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#CBD5E1] pl-5 list-disc">
              <li>
                <span className="inline-flex items-center gap-1">
                  <EyeOff className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                  <strong>Saldos privados:</strong> tu saldo de Link Coins nunca es
                  visible para otros usuarios.
                </span>
              </li>
              <li>
                <strong>Control en tu Refugio:</strong> puedes configurar quién ve
                tu rango, amistades, muro, insignias y modo de contacto desde
                <em> Mi Refugio y Privacidad</em>.
              </li>
              <li>
                <strong>Regalos y medallas protegidos:</strong> los artículos
                exhibidos en tu vitrina no se pueden reenviar ni transferir a
                terceros.
              </li>
              <li>
                <strong>Notificaciones independientes:</strong> eliminar alertas de
                tu bandeja nunca borra tu historial real de chats, regalos ni
                medallas.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
              <span>4. Moderación, reportes y bloqueos</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#CBD5E1]">
              Puedes bloquear y reportar a cualquier usuario directamente desde su
              perfil o chat. El Director Fundador revisa los reportes y puede
              suspender cuentas o revocar beneficios VIP de inmediato para mantener
              una comunidad segura y competitiva.
            </p>
          </section>

          <div className="p-3 rounded-xl bg-[#101D17] border border-emerald-500/35 flex items-center gap-2 text-xs text-[#A7F3D0]">
            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
            <span>
              Al usar COD LINK aceptas respetar esta Política de Seguridad y
              Privacidad.
            </span>
          </div>
        </div>

        <div className="p-4 border-t border-[#222834] bg-[#10141A] flex flex-wrap items-center justify-between gap-2">
          <div>
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTutorial();
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#122030] hover:bg-[#192D44] border border-[#38BDF8]/45 text-xs font-semibold text-[#BAE6FD] inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <BookOpen className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                <span>Ver tutoriales</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            {onAccept && !accepted ? (
              <button
                type="button"
                onClick={() => {
                  onAccept();
                  onClose();
                }}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold cursor-pointer transition-colors"
              >
                Entendido / Aceptar
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold cursor-pointer transition-colors"
              >
                Entendido
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
