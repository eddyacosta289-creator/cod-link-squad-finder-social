import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  Save,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { SafetyPrivacyPolicyModal } from './SafetyPrivacyPolicyModal';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { changeAccountPassword } from '../services/authApi';
import { sanitizePhoneDisplay } from '../services/sessionService';
import { getPersistenceBackendStatus } from '../services/storageAdapter';
import {
  ContactPrivacyMode,
  PlayerGender,
  UserProfile,
} from '../types/codlink';

interface AccountSettingsPanelProps {
  profile: UserProfile;
  onUpdateProfile: (next: UserProfile) => void;
  onOpenPrivacy: () => void;
  onOpenTutorial?: () => void;
  onOpenCreatorTutorial?: () => void;
  hasAppUpdate?: boolean;
  isUpdatingApp?: boolean;
  onUpdateApp?: () => void;
  onResetSession?: () => void;
  onRequestSignOut?: () => void;
  onRequestDeleteAccount?: () => void;
}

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

export const AccountSettingsPanel: React.FC<AccountSettingsPanelProps> = ({
  profile,
  onUpdateProfile,
  onOpenPrivacy,
  onOpenTutorial,
  onOpenCreatorTutorial,
  hasAppUpdate = false,
  isUpdatingApp = false,
  onUpdateApp,
  onResetSession,
  onRequestSignOut,
  onRequestDeleteAccount,
}) => {
  const { lang, setLang, t } = useLanguage();
  const [phoneInput, setPhoneInput] = useState(profile.phone ?? '');
  const [recoveryEmailInput, setRecoveryEmailInput] = useState(
    profile.recoveryEmail ?? ''
  );
  const [contactError, setContactError] = useState('');
  const [contactSaved, setContactSaved] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSaved, setPwSaved] = useState(false);
  const [genderSaved, setGenderSaved] = useState(false);
  const [safetyPolicyOpen, setSafetyPolicyOpen] = useState(false);

  const contactMode: ContactPrivacyMode =
    profile.privacy.contactMode === 'privado' ? 'privado' : 'publico';
  const showCodUidPublic = profile.privacy.showCodUidPublic === true;

  const persistence = useMemo(() => getPersistenceBackendStatus(), []);
  const strength = useMemo(
    () => evaluatePasswordStrength(newPassword),
    [newPassword]
  );

  const handleSaveContacts = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    setContactSaved(false);

    const trimmedPhone = phoneInput.trim();
    let nextPhone: string | undefined;
    if (trimmedPhone) {
      const clean = sanitizePhoneDisplay(trimmedPhone);
      if (!clean) {
        setContactError(
          'Ingresa un número de teléfono válido (7 a 15 dígitos).'
        );
        return;
      }
      nextPhone = clean;
    }

    const trimmedRecoveryEmail = recoveryEmailInput.trim().toLowerCase();
    let nextRecoveryEmail: string | undefined;
    if (trimmedRecoveryEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedRecoveryEmail)) {
        setContactError('Ingresa un correo de recuperación válido.');
        return;
      }
      nextRecoveryEmail = trimmedRecoveryEmail;
    }

    onUpdateProfile({
      ...profile,
      phone: nextPhone,
      recoveryEmail: nextRecoveryEmail,
    });
    setContactSaved(true);
    window.setTimeout(() => setContactSaved(false), 3000);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSaved(false);

    const isOAuthAccount =
      profile.authProvider === 'google' || profile.authProvider === 'facebook';

    if (!isOAuthAccount && !currentPassword) {
      setPwError('Ingresa tu contraseña actual.');
      return;
    }
    if (newPassword.length < 6 || !newPassword.trim()) {
      setPwError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Las nuevas contraseñas no coinciden.');
      return;
    }

    setPwLoading(true);
    try {
      await changeAccountPassword({
        profile,
        currentPassword,
        newPassword,
      });
      if (isOAuthAccount) {
        onUpdateProfile({ ...profile, authProvider: 'password' });
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSaved(true);
      window.setTimeout(() => setPwSaved(false), 3500);
    } catch (err) {
      setPwError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la contraseña.'
      );
    } finally {
      setPwLoading(false);
    }
  };

  const handleSelectContactMode = (mode: ContactPrivacyMode) => {
    if (contactMode === mode) return;
    onUpdateProfile({
      ...profile,
      privacy: {
        ...profile.privacy,
        contactMode: mode,
      },
    });
  };

  const handleToggleShowCodUidPublic = () => {
    onUpdateProfile({
      ...profile,
      privacy: {
        ...profile.privacy,
        showCodUidPublic: !showCodUidPublic,
      },
    });
  };

  const handleSelectGender = (gender: PlayerGender) => {
    if (profile.gender === gender) return;
    onUpdateProfile({ ...profile, gender });
    setGenderSaved(true);
    window.setTimeout(() => setGenderSaved(false), 3000);
  };

  return (
    <section
      id="account-settings-section"
      className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#E2A43B]">
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('settingsEyebrow')}</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#F1F3F5]">
            {t('settingsTitle')}
          </h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            {t('settingsSubtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPrivacy}
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#E2A43B]" />
          <span>{t('showcasePrivacyBtn')}</span>
        </button>
      </div>

      {/* 0. Selector de idioma (ES / EN) */}
      <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <span>{t('languageSectionTitle')}</span>
          </p>
          <p className="text-xs text-[#8B93A1] mt-0.5">
            {t('languageSectionDesc')}
          </p>
        </div>
        <div
          role="group"
          aria-label={t('languageLabel')}
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B0D10] border border-[#242B37]"
        >
          <button
            type="button"
            onClick={() => setLang('es')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              lang === 'es'
                ? 'bg-[#E2A43B] text-[#0B0D10]'
                : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
            }`}
          >
            ES · Español
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              lang === 'en'
                ? 'bg-[#E2A43B] text-[#0B0D10]'
                : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
            }`}
          >
            EN · English
          </button>
        </div>
      </div>

      {/* 1. Género de operador (Hombre / Mujer) */}
      <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-[#F1F3F5]">
              {t('operatorGenderTitle')}
            </p>
            <p className="text-xs text-[#8B93A1]">
              {t('operatorGenderDesc')}
            </p>
          </div>
          {!profile.gender && (
            <span className="text-[11px] font-semibold text-[#FCD34D]">
              {t('undefinedGender')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectGender('male')}
            className={`p-3 rounded-xl border text-left transition-colors flex items-center gap-3 cursor-pointer ${
              profile.gender === 'male'
                ? 'bg-[#101C2E] border-[#3B82F6] text-[#F1F3F5]'
                : 'bg-[#0B0D10] border-[#252B36] text-[#9CA3AF] hover:border-[#374151]'
            }`}
          >
            <img
              src={CODLINK_ASSETS.genHombre}
              alt={t('male')}
              className="w-8 h-8 object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#F1F3F5]">{t('male')}</p>
              <p className="text-[11px] text-[#93C5FD]">
                {profile.gender === 'male' ? t('selectedLabel') : t('chooseLabel')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectGender('female')}
            className={`p-3 rounded-xl border text-left transition-colors flex items-center gap-3 cursor-pointer ${
              profile.gender === 'female'
                ? 'bg-[#261224] border-[#EC4899] text-[#F1F3F5]'
                : 'bg-[#0B0D10] border-[#252B36] text-[#9CA3AF] hover:border-[#374151]'
            }`}
          >
            <img
              src={CODLINK_ASSETS.genMujer}
              alt={t('female')}
              className="w-8 h-8 object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#F1F3F5]">{t('female')}</p>
              <p className="text-[11px] text-[#F9A8D4]">
                {profile.gender === 'female'
                  ? t('selectedLabel')
                  : t('chooseLabel')}
              </p>
            </div>
          </button>
        </div>

        {genderSaved && (
          <p className="text-xs text-[#6EE7B7] inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            {t('genderSaved')}
          </p>
        )}
      </div>

      {/* 2. Privacidad para contactar con otros jugadores (Público / Privado) */}
      <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] space-y-3">
        <div>
          <p className="text-sm font-semibold text-[#F1F3F5]">
            {t('contactPrivacyTitle')}
          </p>
          <p className="text-xs text-[#8B93A1]">
            {t('contactPrivacyDesc')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectContactMode('publico')}
            className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
              contactMode === 'publico'
                ? 'bg-[#1D1A12] border-[#E2A43B] text-[#F1F3F5]'
                : 'bg-[#0B0D10] border-[#252B36] text-[#9CA3AF] hover:border-[#374151]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F1F3F5]">
                <Globe className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                {t('publicLabel')}
              </span>
              {contactMode === 'publico' && (
                <span className="text-[11px] font-semibold text-[#E2A43B]">
                  {t('activeLabel')}
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-[#9CA3AF] leading-relaxed">
              {t('publicDesc')}
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSelectContactMode('privado')}
            className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
              contactMode === 'privado'
                ? 'bg-[#1D1A12] border-[#E2A43B] text-[#F1F3F5]'
                : 'bg-[#0B0D10] border-[#252B36] text-[#9CA3AF] hover:border-[#374151]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F1F3F5]">
                <Lock className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                {t('privateLabel')}
              </span>
              {contactMode === 'privado' && (
                <span className="text-[11px] font-semibold text-[#E2A43B]">
                  {t('activeLabel')}
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-[#9CA3AF] leading-relaxed">
              {t('privateDesc')}
            </p>
          </button>
        </div>

        <div className="pt-3 border-t border-[#1E232D] space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p
                id="toggle-show-cod-uid-label"
                className="text-xs sm:text-sm font-semibold text-[#F1F3F5]"
              >
                {t('showIdPublic')}
              </p>
              <p className="text-[11px] text-[#9CA3AF] leading-snug mt-0.5">
                {showCodUidPublic
                  ? t('showIdPublicOnLong')
                  : t('showIdPublicOffLong')}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showCodUidPublic}
              aria-labelledby="toggle-show-cod-uid-label"
              onClick={handleToggleShowCodUidPublic}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                showCodUidPublic
                  ? 'bg-[#E2A43B] border-[#E2A43B]'
                  : 'bg-[#1D222B] border-[#323A49]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                  showCodUidPublic
                    ? 'translate-x-6 bg-[#0B0D10]'
                    : 'translate-x-1 bg-[#9CA3AF]'
                }`}
              />
            </button>
          </div>
          <p className="flex items-start gap-1.5 text-[11px] text-[#9CA3AF] leading-snug">
            <ShieldCheck
              className="w-3.5 h-3.5 shrink-0 text-[#E2A43B] mt-0.5"
              aria-hidden="true"
            />
            <span>{t('antiPhishingNote')}</span>
          </p>
        </div>
      </div>

      {/* 2. Teléfono y correo de recuperación */}
      <form
        onSubmit={handleSaveContacts}
        className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <p className="text-sm font-semibold text-[#F1F3F5]">
              {t('recoveryTitle')}
            </p>
            <p className="text-xs text-[#8B93A1]">
              {t('primaryEmailLabel')}{' '}
              <span className="text-[#D1D5DB] font-medium">
                {profile.email || t('noPrimaryEmail')}
              </span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="acc-phone"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              {t('phoneLabel')}
            </label>
            <div className="relative">
              <Phone
                className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="acc-phone"
                type="tel"
                inputMode="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Ej. +52 55 1234 5678"
                maxLength={24}
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#0B0D10] border border-[#262C36] text-xs sm:text-sm font-mono-tabular text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="acc-recovery-email"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              {t('recoveryEmailLabel')}
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="acc-recovery-email"
                type="email"
                value={recoveryEmailInput}
                onChange={(e) => setRecoveryEmailInput(e.target.value)}
                placeholder="respaldo@correo.com"
                maxLength={120}
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#0B0D10] border border-[#262C36] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
            </div>
          </div>
        </div>

        {contactError && (
          <p
            role="alert"
            className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-lg px-3 py-2"
          >
            {contactError}
          </p>
        )}

        {contactSaved && (
          <p
            role="status"
            className="text-xs font-medium text-[#A7F3D0] bg-[#1A241E] border border-[#2B4736] rounded-lg px-3 py-2 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
            <span>{t('recoverySaved')}</span>
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('saveRecoveryBtn')}</span>
          </button>
        </div>
      </form>

      {/* 3. Seguridad y cambio de contraseña */}
      <form
        onSubmit={handleChangePassword}
        className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-[#F1F3F5] flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
              <span>
                {profile.authProvider === 'google' ||
                profile.authProvider === 'facebook'
                  ? t('backupPasswordTitle')
                  : t('changePasswordTitle')}
              </span>
            </p>
            <p className="text-xs text-[#8B93A1]">
              {t('changePasswordDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#161B23] hover:bg-[#1E2530] border border-[#29313F] text-[11px] font-medium text-[#D1D5DB] inline-flex items-center gap-1 cursor-pointer"
          >
            {showPasswords ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>{t('hideLabel')}</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>{t('showLabel')}</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {profile.authProvider !== 'google' &&
            profile.authProvider !== 'facebook' && (
            <div>
              <label
                htmlFor="acc-current-pw"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                {t('currentPasswordLabel')}
              </label>
              <input
                id="acc-current-pw"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={t('currentPasswordLabel')}
                maxLength={128}
                autoComplete="current-password"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0B0D10] border border-[#262C36] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="acc-new-pw"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              {t('newPasswordLabel')}
            </label>
            <input
              id="acc-new-pw"
              type={showPasswords ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t('newPasswordLabel')}
              maxLength={128}
              autoComplete="new-password"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0B0D10] border border-[#262C36] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />
          </div>

          <div>
            <label
              htmlFor="acc-confirm-pw"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              {t('confirmNewPasswordLabel')}
            </label>
            <input
              id="acc-confirm-pw"
              type={showPasswords ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t('confirmNewPasswordLabel')}
              maxLength={128}
              autoComplete="new-password"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0B0D10] border border-[#262C36] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />
          </div>
        </div>

        {newPassword && (
          <div className="space-y-1">
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((seg) => (
                <div
                  key={seg}
                  className={`h-1.5 rounded-full transition-colors ${
                    strength.score >= seg ? strength.barColor : 'bg-[#222731]'
                  }`}
                />
              ))}
            </div>
            <p className={`text-[11px] font-medium ${strength.textColor}`}>
              {strength.label}
            </p>
          </div>
        )}

        {pwError && (
          <p
            role="alert"
            className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-lg px-3 py-2"
          >
            {pwError}
          </p>
        )}

        {pwSaved && (
          <p
            role="status"
            className="text-xs font-medium text-[#A7F3D0] bg-[#1A241E] border border-[#2B4736] rounded-lg px-3 py-2 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
            <span>{t('passwordSaved')}</span>
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pwLoading}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E242E] hover:bg-[#272F3C] border border-[#323A49] text-[#F1F3F5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Lock className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
            <span>
              {pwLoading ? t('updatingPasswordBtn') : t('updatePasswordBtn')}
            </span>
          </button>
        </div>
      </form>

      {/* 4. Política de Seguridad, Normas, Tutoriales y Sesión */}
      <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] space-y-3">
        <div>
          <p className="text-sm font-semibold text-[#F1F3F5]">
            {t('policySectionTitle')}
          </p>
          <p className="text-xs text-[#8B93A1]">
            {profile.email
              ? `${t('activeSessionPrefix')} ${profile.email} · ${t('policySectionDescSuffix')}`
              : t('policySectionDescNoEmail')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSafetyPolicyOpen(true)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#241B0D] hover:bg-[#312412] border border-[#E2A43B]/55 text-xs font-bold text-[#FDE68A] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
            <span>{t('policyButtonLabel')}</span>
          </button>

          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#122030] hover:bg-[#192D44] border border-[#38BDF8]/45 text-xs font-semibold text-[#BAE6FD] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
              <span>{t('viewAppTutorialBtn')}</span>
            </button>
          )}

          {onOpenCreatorTutorial && (
            <button
              type="button"
              onClick={onOpenCreatorTutorial}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E2838] border border-[#38BDF8]/35 text-xs font-semibold text-[#BAE6FD] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
              <span>{t('creatorGuideBtn')}</span>
            </button>
          )}

          {onUpdateApp && (
            <button
              type="button"
              onClick={onUpdateApp}
              disabled={isUpdatingApp}
              title={t('updateApp')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                hasAppUpdate
                  ? 'bg-[#211B10] hover:bg-[#2C2314] border-[#E2A43B]/60 text-[#FDE68A]'
                  : 'bg-[#171B22] hover:bg-[#202631] border-[#2C3340] text-[#D1D5DB]'
              }`}
            >
              <RefreshCw
                className={`w-4 h-4 ${
                  isUpdatingApp
                    ? 'animate-spin text-[#E2A43B]'
                    : hasAppUpdate
                    ? 'text-[#FBBF24]'
                    : 'text-[#9CA3AF]'
                }`}
                aria-hidden="true"
              />
              <span>
                {isUpdatingApp
                  ? t('cleaningCacheBtn')
                  : hasAppUpdate
                  ? t('updateAppNewVersionBtn')
                  : t('updateApp')}
              </span>
            </button>
          )}

          {(onRequestSignOut || onResetSession) && (
            <button
              type="button"
              onClick={onRequestSignOut || onResetSession}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E1517] hover:bg-[#2A1B1E] border border-[#4A252B] text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-2 transition-colors cursor-pointer ml-auto"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{t('signOutLabel')}</span>
            </button>
          )}
        </div>
      </div>

      {onRequestDeleteAccount && (
        <div className="p-4 rounded-xl bg-[#161012] border border-[#4A2024] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-[#FCA5A5]">
              {t('dangerZoneTitle')}
            </p>
            <p className="text-[11px] text-[#B89094] mt-0.5 leading-snug">
              {t('dangerZoneDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={onRequestDeleteAccount}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#2A1215] hover:bg-[#3A181C] border border-[#7F1D1D] text-xs font-semibold text-[#F87171] hover:text-[#FCA5A5] inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('deleteAccountLabel')}</span>
          </button>
        </div>
      )}

      <SafetyPrivacyPolicyModal
        open={safetyPolicyOpen}
        accepted
        onOpenTutorial={onOpenTutorial}
        onClose={() => setSafetyPolicyOpen(false)}
      />

      {/* 5. Persistencia en Supabase */}
      <div className="pt-2 border-t border-[#20252E] flex items-center justify-between gap-2 text-xs text-[#8B93A1] flex-wrap">
        <span className="inline-flex items-center gap-1.5">
          <Database className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
          <span>
            {t('supabaseSavedPrefix')}{' '}
            {persistence.supabaseConfigured ? 'Supabase' : 'servidor'}.
          </span>
        </span>
      </div>
    </section>
  );
};
