import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  User,
} from 'lucide-react';
import {
  RecoveryRequestResult,
  requestPasswordRecovery,
} from '../services/authApi';
import { RecoveryChannel } from '../types/codlink';

interface ForgotPasswordFlowProps {
  initialIdentifier?: string;
  onBackToLogin: (prefillIdentifier?: string) => void;
  onGoToRegister?: () => void;
}

type RecoveryStep = 'method' | 'email_sent';

export const ForgotPasswordFlow: React.FC<ForgotPasswordFlowProps> = ({
  initialIdentifier = '',
  onBackToLogin,
  onGoToRegister,
}) => {
  const initialIsEmail = initialIdentifier.includes('@');
  const [step, setStep] = useState<RecoveryStep>('method');
  const [channel, setChannel] = useState<RecoveryChannel>('email');
  const [emailInput, setEmailInput] = useState(
    initialIsEmail ? initialIdentifier : ''
  );
  const [phoneInput, setPhoneInput] = useState('');
  const [accountHint, setAccountHint] = useState(
    initialIdentifier && !initialIsEmail ? initialIdentifier : ''
  );
  const [hintRequiredHighlight, setHintRequiredHighlight] = useState(false);
  const [accountNotFound, setAccountNotFound] = useState(false);

  const [challenge, setChallenge] = useState<RecoveryRequestResult | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleRequestCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setHintRequiredHighlight(false);
    setAccountNotFound(false);

    const contact = channel === 'email' ? emailInput.trim() : phoneInput.trim();
    if (channel === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
        setError('Ingresa un correo electrónico válido.');
        return;
      }
    } else {
      const digits = contact.replace(/\D/g, '');
      if (digits.length < 7 || digits.length > 15) {
        setError('Ingresa un número de teléfono válido (7 a 15 dígitos).');
        return;
      }
    }

    setLoading(true);
    try {
      const res = await requestPasswordRecovery({
        channel,
        contact,
        accountHint: channel === 'phone' ? accountHint.trim() : undefined,
      });
      setChallenge(res);
      setResendCooldown(30);
      setStep('email_sent');
    } catch (err) {
      const typedErr = err as { code?: string; needsAccountHint?: boolean };
      if (typedErr?.needsAccountHint) {
        setHintRequiredHighlight(true);
      }
      if (typedErr?.code === 'ACCOUNT_NOT_FOUND') {
        setAccountNotFound(true);
      }
      setError(
        err instanceof Error
          ? err.message
          : 'No pudimos enviar el correo de recuperación.'
      );
    } finally {
      setLoading(false);
    }
  };

  const stepIndex = step === 'method' ? 1 : 2;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onBackToLogin(challenge?.targetEmail || undefined)}
          className="min-h-[36px] px-2.5 py-1 -ml-2 rounded-lg text-xs font-semibold text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1B2028] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Volver al inicio de sesión</span>
        </button>

        <span className="text-[11px] font-mono-tabular font-semibold text-[#E2A43B]">
          Paso {stepIndex} / 2
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5" aria-hidden="true">
        {[1, 2].map((idx) => (
          <div
            key={idx}
            className={`h-1.5 rounded-full transition-colors ${
              stepIndex >= idx ? 'bg-[#E2A43B]' : 'bg-[#222731]'
            }`}
          />
        ))}
      </div>

      {step === 'method' && (
        <form onSubmit={handleRequestCode} className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
              Recuperar acceso a tu cuenta
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
              Elige buscar tu cuenta por correo electrónico o número de teléfono para recibir un enlace seguro de restablecimiento.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B0D10] border border-[#222731]">
            <button
              type="button"
              onClick={() => {
                setChannel('email');
                setError('');
                setHintRequiredHighlight(false);
              }}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                channel === 'email'
                  ? 'bg-[#E2A43B] text-[#0B0D10]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Correo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setChannel('phone');
                setError('');
                setHintRequiredHighlight(false);
              }}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                channel === 'phone'
                  ? 'bg-[#E2A43B] text-[#0B0D10]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Teléfono</span>
            </button>
          </div>

          {channel === 'email' ? (
            <div>
              <label
                htmlFor="recovery-email"
                className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
              >
                Correo electrónico de tu cuenta
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="recovery-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="operador@correo.com"
                  maxLength={120}
                  autoComplete="email"
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="recovery-phone"
                  className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
                >
                  Número de teléfono
                </label>
                <div className="relative">
                  <Phone
                    className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="recovery-phone"
                    type="tel"
                    inputMode="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="Ej. +52 55 1234 5678"
                    maxLength={24}
                    autoComplete="tel"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm font-mono-tabular text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="recovery-account-hint"
                    className="text-xs font-medium text-[#D1D5DB]"
                  >
                    Usuario o correo vinculado
                  </label>
                  <span className="text-[11px] text-[#8B93A1]">
                    {hintRequiredHighlight
                      ? 'Necesario para localizar tu cuenta'
                      : 'Si aún no guardaste tu teléfono'}
                  </span>
                </div>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="recovery-account-hint"
                    type="text"
                    value={accountHint}
                    onChange={(e) => setAccountHint(e.target.value)}
                    placeholder="Ej. Eddyboom28 o operador@correo.com"
                    maxLength={120}
                    className={`w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-xl bg-[#0B0D10] border text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none transition-colors ${
                      hintRequiredHighlight
                        ? 'border-[#E2A43B]'
                        : 'border-[#262C36] focus:border-[#E2A43B]'
                    }`}
                  />
                </div>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="text-xs bg-[#7F1D1D]/25 border border-[#991B1B]/50 rounded-xl p-3 space-y-2.5"
            >
              <p className="font-medium text-[#FCA5A5] leading-relaxed">
                {error}
              </p>
              {accountNotFound && (
                <div className="pt-2 border-t border-[#991B1B]/40 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onBackToLogin()}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1A1F28] hover:bg-[#232A36] border border-[#313947] text-[11px] font-semibold text-[#F1F3F5] cursor-pointer"
                  >
                    Volver al inicio de sesión
                  </button>
                  {onGoToRegister && (
                    <button
                      type="button"
                      onClick={onGoToRegister}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[11px] font-semibold text-[#0B0D10] cursor-pointer"
                    >
                      Crear cuenta nueva
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] active:scale-[0.99] text-[#0B0D10] font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Enviar enlace de recuperación</span>
          </button>
        </form>
      )}

      {step === 'email_sent' && challenge && (
        <div className="py-2 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#10B981]/15 border border-[#10B981]/40 text-[#34D399] mx-auto flex items-center justify-center">
            <Mail className="w-6 h-6" aria-hidden="true" />
          </div>

          <div className="text-center space-y-1.5">
            <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
              Correo de restablecimiento enviado
            </h2>
            <p className="text-xs text-[#9CA3AF] leading-relaxed max-w-sm mx-auto">
              {challenge.channel === 'phone'
                ? 'Localizamos tu correo de recuperación asociado al teléfono y enviamos un enlace seguro de restablecimiento a '
                : 'Enviamos un enlace seguro para restablecer tu contraseña a '}
              <span className="font-semibold text-[#F1F3F5]">
                {challenge.maskedDestination}
              </span>
              . Abre el correo y sigue el enlace para elegir tu nueva contraseña.
            </p>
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
            type="button"
            onClick={() => onBackToLogin(challenge.targetEmail || emailInput.trim() || undefined)}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] active:scale-[0.99] text-[#0B0D10] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>Regresar al inicio de sesión</span>
          </button>

          <div className="flex items-center justify-between gap-2 pt-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setStep('method');
                setError('');
              }}
              className="text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
            >
              Cambiar correo / teléfono
            </button>
            <button
              type="button"
              disabled={resendCooldown > 0 || loading}
              onClick={() => handleRequestCode()}
              className="inline-flex items-center gap-1 font-semibold text-[#E2A43B] hover:text-[#FBBF24] disabled:opacity-50 cursor-pointer disabled:cursor-default"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>
                {resendCooldown > 0
                  ? `Reenviar en ${resendCooldown}s`
                  : 'Reenviar correo'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
