import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { completeSupabasePasswordRecovery } from '../services/authApi';
import { UserProfile } from '../types/codlink';

interface PasswordRecoveryModalProps {
  onComplete: (profile: UserProfile | null) => void;
  onClose: () => void;
}

export const PasswordRecoveryModal: React.FC<PasswordRecoveryModalProps> = ({
  onComplete,
  onClose,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [updatedProfile, setUpdatedProfile] = useState<UserProfile | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6 || !newPassword.trim()) {
      setError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await completeSupabasePasswordRecovery(newPassword);
      setUpdatedProfile(profile);
      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No pudimos actualizar tu contraseña. Solicita un nuevo enlace.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="supa-recovery-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md bg-[#14171C] border border-[#282E3A] rounded-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E2A43B]">
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restablecimiento seguro</span>
            </div>
            <h2
              id="supa-recovery-title"
              className="mt-1 font-display text-2xl font-bold text-[#F1F3F5]"
            >
              {done ? 'Contraseña actualizada' : 'Crea tu nueva contraseña'}
            </h2>
          </div>
          {!done && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {done ? (
          <div className="space-y-4 text-center py-2">
            <div className="w-12 h-12 rounded-2xl bg-[#10B981]/15 border border-[#10B981]/40 text-[#34D399] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Tu contraseña se actualizó correctamente. Ya puedes continuar usando COD LINK con tu sesión activa.
            </p>
            <button
              type="button"
              onClick={() => onComplete(updatedProfile)}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] font-semibold text-sm cursor-pointer"
            >
              Entrar a COD LINK
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Verificamos tu enlace de recuperación. Escribe tu nueva contraseña para completar el restablecimiento.
            </p>

            <div>
              <label
                htmlFor="supa-rec-pw"
                className="block text-xs font-medium text-[#E5E7EB] mb-1.5"
              >
                Nueva contraseña
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="supa-rec-pw"
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  maxLength={128}
                  autoComplete="new-password"
                  className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar' : 'Mostrar'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="supa-rec-confirm"
                className="block text-xs font-medium text-[#E5E7EB] mb-1.5"
              >
                Confirmar nueva contraseña
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="supa-rec-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite la nueva contraseña"
                  maxLength={128}
                  autoComplete="new-password"
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                />
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-lg px-3 py-2"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Guardar nueva contraseña</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
