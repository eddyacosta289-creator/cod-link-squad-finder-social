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
import { useLanguage } from '../context/LanguageContext';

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
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] rounded-t-3xl sm:rounded-2xl bg-[#12161D] border border-[#2B3444] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="p-4 sm:p-5 border-b border-[#222834] flex items-start justify-between gap-3 bg-[#10141A]">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('policyEyebrow')}</span>
            </div>
            <h2
              id="safety-privacy-policy-title"
              className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#F1F3F5]"
            >
              {t('policyTitle')}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('policyCloseAria')}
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
                {t('policyZeroToleranceTitle')}
              </p>
              <p className="text-[#FEE2E2]/90">{t('policyZeroToleranceBody')}</p>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <Ban className="w-4 h-4 text-[#F87171]" aria-hidden="true" />
              <span>{t('policyS1Title')}</span>
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#CBD5E1] pl-5 list-disc">
              <li>
                <strong>{t('policyS1B1Title')}</strong> {t('policyS1B1Body')}
              </li>
              <li>
                <strong>{t('policyS1B2Title')}</strong> {t('policyS1B2Body')}
              </li>
              <li>
                <strong>{t('policyS1B3Title')}</strong> {t('policyS1B3Body')}
              </li>
              <li>
                <strong>{t('policyS1B4Title')}</strong> {t('policyS1B4Body')}
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
              <span>{t('policyS2Title')}</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#CBD5E1]">
              {t('policyS2Body')}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
              <span>{t('policyS3Title')}</span>
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#CBD5E1] pl-5 list-disc">
              <li>
                <span className="inline-flex items-center gap-1 flex-wrap">
                  <EyeOff
                    className="w-3.5 h-3.5 text-[#34D399]"
                    aria-hidden="true"
                  />
                  <strong>{t('policyS3B1Title')}</strong> {t('policyS3B1Body')}
                </span>
              </li>
              <li>
                <strong>{t('policyS3B2Title')}</strong> {t('policyS3B2Body')}
              </li>
              <li>
                <strong>{t('policyS3B3Title')}</strong> {t('policyS3B3Body')}
              </li>
              <li>
                <strong>{t('policyS3B4Title')}</strong> {t('policyS3B4Body')}
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-2">
              <AlertTriangle
                className="w-4 h-4 text-[#FBBF24]"
                aria-hidden="true"
              />
              <span>{t('policyS4Title')}</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#CBD5E1]">
              {t('policyS4Body')}
            </p>
          </section>

          <div className="p-3 rounded-xl bg-[#101D17] border border-emerald-500/35 flex items-center gap-2 text-xs text-[#A7F3D0]">
            <CheckCircle2
              className="w-4 h-4 text-[#34D399] shrink-0"
              aria-hidden="true"
            />
            <span>{t('policyFooterNotice')}</span>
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
                <BookOpen
                  className="w-4 h-4 text-[#38BDF8]"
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
