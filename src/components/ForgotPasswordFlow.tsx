import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  RecoveryRequestResult,
  requestPasswordRecovery,
  verifyRecoveryOtpAndResetPassword,
} from '../services/authApi';
import { RecoveryChannel, UserProfile } from '../types/codlink';

interface ForgotPasswordFlowProps {
  initialIdentifier?: string;
  onRecovered: (profile: UserProfile) => void;
  onBackToLogin: (prefillIdentifier?: string) => void;
  onGoToRegister?: () => void;
}

type RecoveryStep = 'method' | 'verify_code';

export const ForgotPasswordFlow: React.FC<ForgotPasswordFlowProps> = ({
  initialIdentifier = '',
  onRecovered,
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
  const [accountNotFound, setAccountNotFound] = useState(false);

  const [challenge, setChallenge] = useState<RecoveryRequestResult | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      });
      setChallenge(res);
      setOtpCode('');
      setNewPassword('');
      setResendCooldown(30);
      setStep('verify_code');
    } catch (err) {
      const typedErr = err as { code?: string };
      if (typedErr?.code === 'ACCOUNT_NOT_FOUND') {
        setAccountNotFound(true);
      }
      setError(
        err instanceof Error
          ? err.message
          : 'No pudimos enviar el código de verificación a tu correo.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setError('');

    const cleanCode = otpCode.replace(/\D/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Ingresa el código numérico de 6 dígitos.');
      return;
    }
    if (newPassword.length < 6 || !newPassword.trim()) {
      setError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      const recoveredProfile = await verifyRecoveryOtpAndResetPassword({
        email: challenge.targetEmail,
        code: cleanCode,
        newPassword,
      });
      onRecovered(recoveredProfile);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No pudimos validar el código o restablecer la contraseña.'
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
              Ingresa tu correo electrónico o tu número de teléfono de recuperación para enviarte un código numérico de 6 dígitos por correo.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B0D10] border border-[#222731]">
            <button
              type="button"
              onClick={() => {
                setChannel('email');
                setError('');
                setAccountNotFound(false);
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
                setAccountNotFound(false);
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
            <div>
              <label
                htmlFor="recovery-phone"
                className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
              >
                Número de teléfono de recuperación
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
            <span>Enviar código de 6 dígitos</span>
          </button>
        </form>
      )}

      {step === 'verify_code' && challenge && (
        <form onSubmit={handleConfirmReset} className="space-y-4">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
              Ingresa el código de 6 dígitos
            </h2>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Enviamos un código de 6 dígitos a tu correo (
              <span className="font-semibold text-[#F1F3F5]">
                {challenge.maskedDestination}
              </span>
              ). Revisa tu bandeja de entrada o spam.
            </p>
          </div>

          <div>
            <label
              htmlFor="recovery-otp-code"
              className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
            >
              Código de verificación (6 dígitos)
            </label>
            <input
              id="recovery-otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otpCode}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
                setOtpCode(digitsOnly);
              }}
              placeholder="000000"
              maxLength={6}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-center text-lg font-mono-tabular font-bold tracking-[0.4em] text-[#F1F3F5] placeholder:text-[#4B5563] placeholder:tracking-[0.35em] focus:outline-none focus:border-[#E2A43B] transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="recovery-new-password"
              className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
            >
              Nueva contraseña
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="recovery-new-password"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                maxLength={128}
                autoComplete="new-password"
                className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={
                  showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                }
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1B2028] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-[#8B93A1]">
              Mínimo 6 caracteres. Al restablecerla entrarás directo al feed de COD LINK.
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
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] active:scale-[0.99] text-[#0B0D10] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Restablecer contraseña</span>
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
                  : 'Reenviar código'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
