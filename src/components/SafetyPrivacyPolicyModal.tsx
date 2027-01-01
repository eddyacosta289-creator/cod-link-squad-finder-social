import React, { useEffect } from 'react';
import {
  Ban,
  BookOpen,
  Calendar,
  CheckCircle2,
  Database,
  EyeOff,
  FileCheck2,
  KeyRound,
  LifeBuoy,
  Lock,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface SafetyPrivacyPolicyModalProps {
  open: boolean;
  accepted?: boolean;
  onAccept?: () => void;
  onOpenTutorial?: () => void;
  onOpenSupport?: () => void;
  onRequestDeleteAccount?: () => void;
  onClose: () => void;
}

export const SafetyPrivacyPolicyModal: React.FC<
  SafetyPrivacyPolicyModalProps
> = ({
  open,
  accepted = false,
  onAccept,
  onOpenTutorial,
  onOpenSupport,
  onRequestDeleteAccount,
  onClose,
}) => {
  const { t } = useLanguage();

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
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92dvh] rounded-t-3xl sm:rounded-2xl bg-[#0F131A] border-t sm:border border-[#E2A43B]/45 shadow-[0_0_45px_rgba(226,164,59,0.16)] flex flex-col overflow-hidden"
      >
        {/* Cabecera */}
        <div className="p-4 sm:p-5 border-b border-[#222A38] flex items-start justify-between gap-3 bg-[#12161F] shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('policyEyebrow')}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-semibold text-[#6EE7B7]">
                <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{t('policyLastUpdated')}</span>
              </span>
            </div>
            <h2
              id="safety-privacy-policy-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5] leading-tight"
            >
              {t('policyTitle')}
            </h2>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              {t('policySubtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('policyCloseAria')}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1A202B] hover:bg-[#242D3C] border border-[#2C3647] flex items-center justify-center text-[#CBD5E1] hover:text-[#F1F3F5] shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Contenido en tarjetas oscuras */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3 text-xs sm:text-sm text-[#D1D5DB] leading-relaxed">
          {/* 1. Cero contraseñas e ID opcional */}
          <section className="p-3.5 sm:p-4 rounded-xl bg-[#0D1A15] border border-emerald-500/45 space-y-1.5">
            <h3 className="text-sm font-bold text-[#6EE7B7] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
              <span>{t('policyZeroPassTitle')}</span>
            </h3>
            <p className="text-xs sm:text-[13px] text-[#D1FAE5]/90 leading-relaxed">
              {t('policyZeroPassBody')}
            </p>
          </section>

          {/* 2. Privacidad financiera */}
          <section className="p-3.5 sm:p-4 rounded-xl bg-[#14171D] border border-[#E2A43B]/40 space-y-1.5">
            <h3 className="text-sm font-bold text-[#FDE68A] flex items-center gap-2">
              <EyeOff className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
              <span>{t('policyFinanceTitle')}</span>
            </h3>
            <p className="text-xs sm:text-[13px] text-[#CBD5E1] leading-relaxed">
              {t('policyFinanceBody')}
            </p>
          </section>

          {/* 3. Comprobantes y compras seguras */}
          <section className="p-3.5 sm:p-4 rounded-xl bg-[#14171D] border border-[#283141] space-y-1.5">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
              <span>{t('policyReceiptsTitle')}</span>
            </h3>
            <p className="text-xs sm:text-[13px] text-[#CBD5E1] leading-relaxed">
              {t('policyReceiptsBody')}
            </p>
          </section>

          {/* 4. Uso de datos y comunicaciones */}
          <section className="p-3.5 sm:p-4 rounded-xl bg-[#14171D] border border-[#283141] space-y-1.5">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
              <span>{t('policyDataTitle')}</span>
            </h3>
            <p className="text-xs sm:text-[13px] text-[#CBD5E1] leading-relaxed">
              {t('policyDataBody')}
            </p>
          </section>

          {/* 5. Normas de la comunidad + tolerancia cero */}
          <section className="p-3.5 sm:p-4 rounded-xl bg-[#14171D] border border-[#283141] space-y-2.5">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <Ban className="w-4 h-4 text-[#F87171] shrink-0" aria-hidden="true" />
              <span>{t('policyRulesTitle')}</span>
            </h3>
            <div className="p-2.5 rounded-lg bg-[#2A1716] border border-[#EF4444]/40 flex items-start gap-2">
              <ShieldAlert
                className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="text-[11px] sm:text-xs space-y-0.5">
                <p className="font-bold text-[#FCA5A5]">
                  {t('policyZeroToleranceTitle')}
                </p>
                <p className="text-[#FEE2E2]/90">{t('policyZeroToleranceBody')}</p>
              </div>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#CBD5E1] pl-5 list-disc">
              <li>
                <strong className="text-[#F1F3F5]">{t('policyRulesB1Title')}</strong>{' '}
                {t('policyRulesB1Body')}
              </li>
              <li>
                <strong className="text-[#F1F3F5]">{t('policyRulesB2Title')}</strong>{' '}
                {t('policyRulesB2Body')}
              </li>
              <li>
                <strong className="text-[#F1F3F5]">{t('policyRulesB3Title')}</strong>{' '}
                {t('policyRulesB3Body')}
              </li>
              <li>
                <strong className="text-[#F1F3F5]">{t('policyRulesB4Title')}</strong>{' '}
                {t('policyRulesB4Body')}
              </li>
            </ul>
            <p className="text-[11px] text-[#9CA3AF] flex items-start gap-1.5 pt-1 border-t border-[#222A38]">
              <Users className="w-3.5 h-3.5 text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t('policyS2Body')}</span>
            </p>
          </section>

          {/* 6. Derechos del usuario y eliminación de cuenta (Habeas Data) */}
          <section className="p-3.5 sm:p-4 rounded-xl bg-[#14171D] border border-[#E2A43B]/35 space-y-2.5">
            <h3 className="text-sm font-bold text-[#FDE68A] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
              <span>{t('policyRightsTitle')}</span>
            </h3>
            <p className="text-xs sm:text-[13px] text-[#CBD5E1] leading-relaxed">
              {t('policyRightsBody')}
            </p>
            {(onOpenSupport || onRequestDeleteAccount) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {onOpenSupport && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSupport();
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1D180F] hover:bg-[#292214] border border-[#E2A43B]/50 text-[11px] font-bold text-[#FDE68A] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <LifeBuoy className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                    <span>{t('policyRightsSupportBtn')}</span>
                  </button>
                )}
                {onRequestDeleteAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequestDeleteAccount();
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2B1618] hover:bg-[#3A1E21] border border-[#EF4444]/45 text-[11px] font-bold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[#F87171]" aria-hidden="true" />
                    <span>{t('policyRightsDeleteBtn')}</span>
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Aviso de cierre + moderación */}
          <div className="p-3 rounded-xl bg-[#0E1915] border border-emerald-500/35 flex items-start gap-2 text-xs text-[#A7F3D0]">
            <CheckCircle2
              className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="font-semibold">{t('policyFooterNotice')}</p>
              <p className="text-[11px] text-[#6EE7B7]/85 inline-flex items-center gap-1">
                <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{t('policyLastUpdated')}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 border-t border-[#222A38] bg-[#10141B] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTutorial();
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-[#2F3B4F] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <BookOpen
                  className="w-4 h-4 text-[#FBBF24]"
                  aria-hidden="true"
                />
                <span>{t('policyViewTutorials')}</span>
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
                {t('policyAcceptBtn')}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold cursor-pointer transition-colors"
              >
                {t('policyUnderstoodBtn')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
