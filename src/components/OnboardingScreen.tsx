import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Shield,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { OPERATOR_AVATAR_PRESETS } from '../data/seedFeed';
import {
  completeOneTimeProfileSetup,
  loginWithIdentifierPassword,
  registerWithEmailPassword,
  signInWithGoogleOAuth,
} from '../services/authApi';
import { validateFounderReservation } from '../services/sessionService';
import { PlayerGender, PlayerRole, UserProfile } from '../types/codlink';
import { useLanguage } from '../context/LanguageContext';
import { CodLinkLogo } from './CodLinkLogo';
import { ForgotPasswordFlow } from './ForgotPasswordFlow';

interface OnboardingScreenProps {
  completionProfile?: UserProfile | null;
  onAuthenticated: (
    profile: UserProfile,
    options?: { isNewRegistration?: boolean }
  ) => void;
  onSignOut?: () => void;
}

type AuthMode = 'login' | 'register';

const ROLES: { value: PlayerRole; hint: string }[] = [
  { value: 'Rusher', hint: 'Primera línea y presión rápida' },
  { value: 'Sniper', hint: 'Control de líneas largas y pick inicial' },
  { value: 'IGL', hint: 'Rotaciones y lectura táctica' },
  { value: 'Soporte', hint: 'Ancla de punto y rachas' },
  { value: 'Flex', hint: 'Adaptación según mapa y modo' },
];

const GENDER_OPTIONS: {
  value: PlayerGender;
  label: string;
  imageUrl: string;
  accentClass: string;
}[] = [
  {
    value: 'male',
    label: 'Hombre',
    imageUrl: CODLINK_ASSETS.genHombre,
    accentClass: 'border-sky-400/70 bg-sky-500/10 text-sky-100',
  },
  {
    value: 'female',
    label: 'Mujer',
    imageUrl: CODLINK_ASSETS.genMujer,
    accentClass: 'border-fuchsia-400/70 bg-fuchsia-500/10 text-fuchsia-100',
  },
];

interface PasswordStrength {
  score: number;
  label: string;
  barColor: string;
  textColor: string;
}

function evaluatePasswordStrength(pw: string): PasswordStrength {
  if (!pw) {
    return {
      score: 0,
      label: 'Mínimo 6 caracteres',
      barColor: 'bg-[#2C3340]',
      textColor: 'text-[#8B93A1]',
    };
  }
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (pw.length < 6) {
    return {
      score: 1,
      label: 'Muy débil · Faltan caracteres (mín. 6)',
      barColor: 'bg-[#EF4444]',
      textColor: 'text-[#FCA5A5]',
    };
  }
  if (score <= 2) {
    return {
      score: 2,
      label: 'Seguridad media · Agrega mayúsculas o símbolos',
      barColor: 'bg-[#F59E0B]',
      textColor: 'text-[#FCD34D]',
    };
  }
  if (score === 3) {
    return {
      score: 3,
      label: 'Contraseña segura',
      barColor: 'bg-[#10B981]',
      textColor: 'text-[#6EE7B7]',
    };
  }
  return {
    score: 4,
    label: 'Contraseña muy segura',
    barColor: 'bg-[#10B981]',
    textColor: 'text-[#6EE7B7]',
  };
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  completionProfile,
  onAuthenticated,
  onSignOut,
}) => {
  const { t } = useLanguage();
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [gamerTag, setGamerTag] = useState(completionProfile?.gamerTag ?? '');
  const [email, setEmail] = useState(completionProfile?.email ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [codUid, setCodUid] = useState(completionProfile?.codUid ?? '');
  const [role, setRole] = useState<PlayerRole>(
    completionProfile?.role ?? 'Rusher'
  );
  const [gender, setGender] = useState<PlayerGender | null>(
    completionProfile?.gender ?? null
  );
  const [avatarUrl, setAvatarUrl] = useState(
    completionProfile?.avatarUrl || OPERATOR_AVATAR_PRESETS[0].url
  );
  const [error, setError] = useState('');
  const [oauthNotice, setOauthNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);

  useEffect(() => {
    if (!completionProfile) return;
    setGamerTag(completionProfile.gamerTag ?? '');
    setEmail(completionProfile.email ?? '');
    setCodUid(completionProfile.codUid ?? '');
    setRole(completionProfile.role ?? 'Rusher');
    setGender(completionProfile.gender ?? null);
    setAvatarUrl(
      completionProfile.avatarUrl || OPERATOR_AVATAR_PRESETS[0].url
    );
    setError('');
    setOauthNotice('');
  }, [completionProfile]);

  const strength = useMemo(
    () => evaluatePasswordStrength(password),
    [password]
  );

  const handleCompleteOneTimeProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completionProfile) return;
    setError('');

    const trimmedTag = gamerTag.trim();
    const cleanUid = codUid.trim();

    if (trimmedTag.length < 3) {
      setError('Ingresa tu usuario / Gamer Tag (mínimo 3 caracteres).');
      return;
    }
    if (cleanUid.length > 0 && cleanUid.length < 4) {
      setError(
        'Si ingresas tu ID de Call of Duty: Mobile, debe tener al menos 4 dígitos (o déjalo vacío).'
      );
      return;
    }
    if (!gender) {
      setError('Selecciona tu género (Hombre o Mujer) para continuar.');
      return;
    }

    const founderReservationError = validateFounderReservation({
      email: completionProfile.email,
      gamerTag: trimmedTag,
      codUid: cleanUid,
    });
    if (founderReservationError) {
      setError(founderReservationError);
      return;
    }

    setSubmitting(true);
    try {
      const updated = await completeOneTimeProfileSetup({
        profile: completionProfile,
        gamerTag: trimmedTag,
        codUid: cleanUid,
        role,
        gender,
        avatarUrl,
      });
      onAuthenticated(updated, { isNewRegistration: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No pudimos guardar tu perfil inicial.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOauthNotice('');

    if (mode === 'register') {
      const trimmedTag = gamerTag.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanUid = codUid.trim();

      if (trimmedTag.length < 3) {
        setError('Ingresa tu usuario / Gamer Tag (mínimo 3 caracteres).');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError('Ingresa un correo electrónico válido.');
        return;
      }
      if (cleanUid.length > 0 && cleanUid.length < 4) {
        setError(
          'Si ingresas tu ID de Call of Duty: Mobile, debe tener al menos 4 dígitos (o déjalo vacío).'
        );
        return;
      }
      if (!gender) {
        setError('Selecciona tu género (Hombre o Mujer) para continuar.');
        return;
      }
      const founderReservationError = validateFounderReservation({
        email: cleanEmail,
        gamerTag: trimmedTag,
        codUid: cleanUid,
      });
      if (founderReservationError) {
        setError(founderReservationError);
        return;
      }
      if (password.length < 6 || !password.trim()) {
        setError('Crea una contraseña segura de al menos 6 caracteres.');
        return;
      }

      setSubmitting(true);
      try {
        const result = await registerWithEmailPassword({
          gamerTag: trimmedTag,
          email: cleanEmail,
          password,
          codUid: cleanUid,
          role,
          gender,
          avatarUrl,
        });
        if (result.profile) {
          onAuthenticated(result.profile, { isNewRegistration: true });
        } else if (result.requiresEmailConfirmation) {
          setMode('login');
          setIdentifier(result.email);
          setPassword('');
          setOauthNotice(
            `Cuenta creada para ${result.email}. Revisa tu correo para confirmar tu cuenta y luego pulsa "Entrar al feed".`
          );
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Error al crear la cuenta.'
        );
      } finally {
        setSubmitting(false);
      }
    } else {
      const cleanId = identifier.trim();
      if (!cleanId) {
        setError('Ingresa tu correo electrónico o tu nombre de usuario.');
        return;
      }
      if (!password) {
        setError('Ingresa tu contraseña para entrar.');
        return;
      }

      setSubmitting(true);
      try {
        const profile = await loginWithIdentifierPassword({
          identifier: cleanId,
          password,
        });
        onAuthenticated(profile);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Usuario, correo o contraseña incorrectos.'
        );
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleGoogleContinue = async () => {
    setError('');
    setOauthNotice('');

    setGoogleLoading(true);
    try {
      await signInWithGoogleOAuth();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar el acceso con Google en Supabase.'
      );
      setGoogleLoading(false);
    }
  };

  const renderGenderSelector = () => (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm font-medium text-[#E5E7EB]">
          Género del operador
        </label>
        <span className="text-xs font-semibold text-[#E2A43B]">
          Obligatorio
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {GENDER_OPTIONS.map((opt) => {
          const selected = gender === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setGender(opt.value)}
              aria-pressed={selected}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                selected
                  ? `${opt.accentClass} ring-1 ring-current/40`
                  : 'bg-[#0F1216] border-[#242932] text-[#9CA3AF] hover:border-[#374151]'
              }`}
            >
              <div className="w-full h-16 rounded-lg overflow-hidden bg-[#0B0D10] border border-[#1E232D] flex items-center justify-center">
                <img
                  src={opt.imageUrl}
                  alt={opt.label}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between gap-1.5 px-0.5">
                <span className="text-xs font-bold tracking-wide">
                  {opt.label}
                </span>
                {selected && (
                  <CheckCircle2
                    className="w-4 h-4 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (completionProfile) {
    return (
      <div className="min-h-dvh bg-[#0B0D10] text-[#F1F3F5] flex flex-col justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md mx-auto">
          <div className="mb-6">
            <div className="flex items-center gap-3.5 mb-4">
              <CodLinkLogo size="lg" shape="rounded" />
              <div>
                <span className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#F1F3F5] block leading-none">
                  COD LINK
                </span>
                <span className="mt-1 inline-block text-xs font-medium text-[#E2A43B]">
                  Registro único · Último paso
                </span>
              </div>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F1F3F5] text-balance">
              Completa tu perfil una sola vez
            </h1>
            <p className="mt-2 text-sm text-[#9CA3AF] leading-relaxed">
              Configura tu Gamer Tag, género y rol táctico (tu ID de COD: Mobile es opcional). Después entrarás directo al feed en todos tus inicios de sesión.
            </p>
          </div>

          <div
            role="note"
            className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#0D2118] border border-emerald-500/35 px-3.5 py-2.5 text-xs text-[#D1FAE5]"
          >
            <ShieldCheck
              className="w-4 h-4 shrink-0 text-[#34D399] mt-0.5"
              aria-hidden="true"
            />
            <span className="leading-snug font-medium">
              Tu cuenta de juego está segura: nunca pedimos contraseñas, códigos ni tu ID obligatorio de Call of Duty.
            </span>
          </div>

          <form
            onSubmit={handleCompleteOneTimeProfile}
            className="bg-[#14171C] border border-[#242932] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-[#E5E7EB] mb-2">
                Aspecto inicial de operador
              </label>
              <div className="grid grid-cols-2 gap-3">
                {OPERATOR_AVATAR_PRESETS.map((preset) => {
                  const selected = avatarUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setAvatarUrl(preset.url)}
                      className={`min-h-[44px] flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#1D222A] border-[#E2A43B] text-[#F1F3F5]'
                          : 'bg-[#0F1216] border-[#242932] text-[#9CA3AF] hover:border-[#374151]'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover shrink-0 bg-[#1F242D]"
                      />
                      <span className="text-xs font-semibold leading-tight">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="complete-gamer-tag"
                className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
              >
                Usuario / Gamer Tag en COD: Mobile
              </label>
              <input
                id="complete-gamer-tag"
                type="text"
                value={gamerTag}
                onChange={(e) => setGamerTag(e.target.value)}
                placeholder="Ej. Shadow_LATAM"
                maxLength={24}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="complete-cod-uid"
                  className="text-sm font-medium text-[#E5E7EB]"
                >
                  ID de COD Mobile
                </label>
                <span className="text-xs font-medium text-[#9CA3AF]">
                  {t('optionalLabel')}
                </span>
              </div>
              <input
                id="complete-cod-uid"
                type="text"
                inputMode="numeric"
                required={false}
                value={codUid}
                onChange={(e) => setCodUid(e.target.value)}
                placeholder={t('idPlaceholderOptional')}
                maxLength={24}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm font-mono-tabular text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
              />
              <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-[#34D399] font-medium leading-snug">
                <ShieldCheck
                  className="w-3.5 h-3.5 shrink-0 text-[#34D399] mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  Opcional y privado — puedes registrarte solo con tu apodo/alias.
                </span>
              </p>
              <p className="mt-1 flex items-start gap-1.5 text-[11px] text-[#9CA3AF] leading-snug">
                <Shield
                  className="w-3.5 h-3.5 shrink-0 text-[#E2A43B] mt-0.5"
                  aria-hidden="true"
                />
                <span>{t('antiPhishingNote')}</span>
              </p>
            </div>

            {renderGenderSelector()}

            <div>
              <label className="block text-sm font-medium text-[#E5E7EB] mb-2">
                Rol principal
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ROLES.map((item) => {
                  const active = role === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setRole(item.value)}
                      title={item.hint}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
                          : 'bg-[#0F1216] border-[#262C36] text-[#D1D5DB] hover:border-[#3A4252]'
                      }`}
                    >
                      {item.value}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-[#9CA3AF]">
                {ROLES.find((r) => r.value === role)?.hint}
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
              disabled={submitting}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] active:scale-[0.99] text-[#0B0D10] font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserCheck className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Guardar y entrar al feed</span>
            </button>

            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#0F1216] hover:bg-[#191E26] border border-[#242A35] text-xs font-semibold text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Usar otra cuenta</span>
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#0B0D10] text-[#F1F3F5] flex flex-col justify-center px-4 py-8 sm:px-6">
      <div className="w-full max-w-md mx-auto">
        <div className="mb-6">
          <div className="flex items-center gap-3.5 mb-4">
            <CodLinkLogo size="lg" shape="rounded" />
            <div>
              <span className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#F1F3F5] block leading-none">
                COD LINK
              </span>
              <span className="mt-1 inline-block text-xs font-medium text-[#E2A43B]">
                Comunidad táctica · COD: Mobile
              </span>
            </div>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F1F3F5] text-balance">
            {recoveryOpen
              ? 'Recuperar contraseña'
              : mode === 'login'
              ? 'Entrar a COD LINK'
              : 'Crea tu cuenta de operador'}
          </h1>
          <p className="mt-2 text-sm text-[#9CA3AF] leading-relaxed">
            {recoveryOpen
              ? 'Recibe un código numérico de 6 dígitos en tu correo para cambiar tu contraseña y entrar al instante.'
              : mode === 'login'
              ? 'Tu sesión permanece activa automáticamente una vez dentro, incluso al recargar o volver más tarde.'
              : 'Regístrate una sola vez con tu usuario, género, correo y contraseña segura. Al entrar irás directo al feed.'}
          </p>
        </div>

        <div className="bg-[#14171C] border border-[#242932] rounded-2xl p-5 sm:p-6 space-y-5">
          {recoveryOpen ? (
            <ForgotPasswordFlow
              initialIdentifier={identifier}
              onRecovered={onAuthenticated}
              onBackToLogin={(prefill) => {
                setRecoveryOpen(false);
                setMode('login');
                setPassword('');
                setError('');
                setOauthNotice('');
                if (prefill) {
                  setIdentifier(prefill);
                }
              }}
              onGoToRegister={() => {
                setRecoveryOpen(false);
                setMode('register');
                setPassword('');
                setError('');
                setOauthNotice('');
              }}
            />
          ) : (
            <>
              {/* Pestañas simples: Entrar / Crear cuenta */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0B0D10] border border-[#222731]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setOauthNotice('');
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#E2A43B] text-[#0B0D10]'
                      : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Entrar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setOauthNotice('');
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-[#E2A43B] text-[#0B0D10]'
                      : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Crear cuenta</span>
                </button>
              </div>

              <div
                role="note"
                className="flex items-start gap-2.5 rounded-xl bg-[#0D2118] border border-emerald-500/35 px-3.5 py-2.5 text-xs text-[#D1FAE5]"
              >
                <ShieldCheck
                  className="w-4 h-4 shrink-0 text-[#34D399] mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-snug font-medium">
                  Tu cuenta de juego está segura: nunca pedimos contraseñas, códigos ni tu ID obligatorio de Call of Duty.
                </span>
              </div>

              {/* Botón rápido de Google */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleGoogleContinue}
                  disabled={googleLoading || submitting}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#F3F4F6] active:scale-[0.99] text-[#111827] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                >
                  {googleLoading ? (
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <svg
                      className="w-4 h-4 shrink-0"
                      viewBox="0 0 48 48"
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                  )}
                  <span>Continuar con Google</span>
                </button>

                {oauthNotice && (
                  <p
                    role="status"
                    className="text-xs text-[#FCD34D] bg-[#241D11] border border-[#E2A43B]/40 rounded-xl px-3 py-2.5 leading-relaxed"
                  >
                    {oauthNotice}
                  </p>
                )}
              </div>

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-[#232933]" />
                <span className="mx-3 text-[11px] uppercase tracking-wider text-[#6B7280] font-semibold">
                  {mode === 'login' ? 'o entra con tu cuenta' : 'o crea tu cuenta'}
                </span>
                <div className="flex-grow border-t border-[#232933]" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'login' ? (
                  <div>
                    <label
                      htmlFor="login-identifier"
                      className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
                    >
                      Correo electrónico o usuario
                    </label>
                    <div className="relative">
                      <User
                        className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="login-identifier"
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="Ej. Eddyboom28 o operador@correo.com"
                        maxLength={120}
                        autoComplete="username"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-[#E5E7EB] mb-2">
                        Aspecto inicial de operador
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        {OPERATOR_AVATAR_PRESETS.map((preset) => {
                          const selected = avatarUrl === preset.url;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setAvatarUrl(preset.url)}
                              className={`min-h-[44px] flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-[#1D222A] border-[#E2A43B] text-[#F1F3F5]'
                                  : 'bg-[#0F1216] border-[#242932] text-[#9CA3AF] hover:border-[#374151]'
                              }`}
                            >
                              <img
                                src={preset.url}
                                alt={preset.label}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-lg object-cover shrink-0 bg-[#1F242D]"
                              />
                              <span className="text-xs font-semibold leading-tight">
                                {preset.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {renderGenderSelector()}

                    <div>
                      <label
                        htmlFor="gamer-tag"
                        className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
                      >
                        Usuario / Gamer Tag en COD: Mobile
                      </label>
                      <input
                        id="gamer-tag"
                        type="text"
                        value={gamerTag}
                        onChange={(e) => setGamerTag(e.target.value)}
                        placeholder="Ej. Shadow_LATAM o Eddyboom28"
                        maxLength={24}
                        autoComplete="username"
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-email"
                        className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
                      >
                        Correo electrónico
                      </label>
                      <div className="relative">
                        <Mail
                          className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="operador@correo.com"
                          maxLength={120}
                          autoComplete="email"
                          className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Contraseña */}
                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
                  >
                    Contraseña {mode === 'register' ? 'segura' : ''}
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'register'
                          ? 'Mínimo 6 caracteres'
                          : 'Tu contraseña'
                      }
                      maxLength={128}
                      autoComplete={
                        mode === 'register' ? 'new-password' : 'current-password'
                      }
                      className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword
                          ? 'Ocultar contraseña'
                          : 'Mostrar contraseña'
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

                  {mode === 'login' && (
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setOauthNotice('');
                          setRecoveryOpen(true);
                        }}
                        className="text-xs font-semibold text-[#E2A43B] hover:text-[#FBBF24] hover:underline transition-colors cursor-pointer"
                      >
                        ¿Olvidaste tu contraseña?
                      </button>
                    </div>
                  )}

                  {mode === 'register' && (
                    <div className="mt-2 space-y-1.5">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((seg) => (
                          <div
                            key={seg}
                            className={`h-1.5 rounded-full transition-colors ${
                              strength.score >= seg
                                ? strength.barColor
                                : 'bg-[#222731]'
                            }`}
                          />
                        ))}
                      </div>
                      <p className={`text-[11px] font-medium ${strength.textColor}`}>
                        {strength.label}
                      </p>
                    </div>
                  )}
                </div>

                {mode === 'register' && (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="cod-uid"
                          className="text-sm font-medium text-[#E5E7EB]"
                        >
                          ID de COD Mobile
                        </label>
                        <span className="text-xs font-medium text-[#9CA3AF]">
                          {t('optionalLabel')}
                        </span>
                      </div>
                      <input
                        id="cod-uid"
                        type="text"
                        inputMode="numeric"
                        required={false}
                        value={codUid}
                        onChange={(e) => setCodUid(e.target.value)}
                        placeholder={t('idPlaceholderOptional')}
                        maxLength={24}
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm font-mono-tabular text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
                      />
                      <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-[#34D399] font-medium leading-snug">
                        <ShieldCheck
                          className="w-3.5 h-3.5 shrink-0 text-[#34D399] mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          Opcional y privado — puedes registrarte solo con tu apodo/alias.
                        </span>
                      </p>
                      <p className="mt-1 flex items-start gap-1.5 text-[11px] text-[#9CA3AF] leading-snug">
                        <Shield
                          className="w-3.5 h-3.5 shrink-0 text-[#E2A43B] mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{t('antiPhishingNote')}</span>
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#E5E7EB] mb-2">
                        Rol principal
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {ROLES.map((item) => {
                          const active = role === item.value;
                          return (
                            <button
                              key={item.value}
                              type="button"
                              onClick={() => setRole(item.value)}
                              title={item.hint}
                              className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                active
                                  ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
                                  : 'bg-[#0F1216] border-[#262C36] text-[#D1D5DB] hover:border-[#3A4252]'
                              }`}
                            >
                              {item.value}
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-1.5 text-xs text-[#9CA3AF]">
                        {ROLES.find((r) => r.value === role)?.hint}
                      </p>
                    </div>
                  </>
                )}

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
                  disabled={submitting || googleLoading}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] active:scale-[0.99] text-[#0B0D10] font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : mode === 'register' ? (
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {mode === 'register'
                      ? 'Crear cuenta y entrar'
                      : 'Entrar al feed'}
                  </span>
                </button>
              </form>

              <div className="pt-2.5 border-t border-[#20252E] space-y-2 text-xs">
                <div className="flex items-start gap-2 text-[#D1D5DB] bg-[#16130D] border border-[#E2A43B]/25 rounded-xl px-3 py-2">
                  <ShieldCheck
                    className="w-3.5 h-3.5 shrink-0 text-[#E2A43B] mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="leading-snug">
                    {t('antiPhishingNote')}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#6B7280]">
                  <Shield
                    className="w-3.5 h-3.5 shrink-0 text-[#9CA3AF]"
                    aria-hidden="true"
                  />
                  <span>
                    Tu sesión queda guardada de forma permanente hasta que pulses Cerrar sesión en Mi Refugio.
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
