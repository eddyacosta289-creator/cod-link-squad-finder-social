import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, LogOut, Trash2, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { deleteOwnAccountRpc } from '../services/authApi';

interface SignOutConfirmModalProps {
  open: boolean;
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
}

export const SignOutConfirmModal: React.FC<SignOutConfirmModalProps> = ({
  open,
  onConfirm,
  onCancel,
}) => {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setBusy(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="signout-confirm-title"
      onClick={() => !busy && onCancel()}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-[#12161D] border border-[#2B3444] shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2A1B1E] border border-[#4A252B] flex items-center justify-center shrink-0">
              <LogOut className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />
            </div>
            <h2
              id="signout-confirm-title"
              className="font-display text-lg font-bold text-[#F1F3F5]"
            >
              {t('signOutModalTitle')}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label={t('cancel')}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E2430] cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          {t('signOutModalDesc')}
        </p>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1A202A] hover:bg-[#232B38] border border-[#2E3747] text-xs font-semibold text-[#E5E7EB] cursor-pointer disabled:opacity-50"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirm}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{t('signOutModalConfirm')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface DeleteAccountConfirmModalProps {
  open: boolean;
  gamerTag: string;
  onDeleted: () => Promise<void> | void;
  onCancel: () => void;
}

export const DeleteAccountConfirmModal: React.FC<
  DeleteAccountConfirmModalProps
> = ({ open, gamerTag, onDeleted, onCancel }) => {
  const { t } = useLanguage();
  const [step, setStep] = useState<1 | 2>(1);
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setStep(1);
      setAcknowledged(false);
      setBusy(false);
      setError('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const handleFinalDelete = async () => {
    if (busy || !acknowledged) return;
    setBusy(true);
    setError('');
    try {
      await deleteOwnAccountRpc();
      await onDeleted();
    } catch (err) {
      setError(
        err instanceof Error && err.message.trim()
          ? err.message
          : t('deleteErrorFallback')
      );
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-modal-title"
      onClick={() => !busy && onCancel()}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#12161D] border border-[#EF4444]/45 shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2A1416] border border-[#EF4444]/50 flex items-center justify-center shrink-0">
              {step === 1 ? (
                <AlertTriangle
                  className="w-4 h-4 text-[#F87171]"
                  aria-hidden="true"
                />
              ) : (
                <Trash2
                  className="w-4 h-4 text-[#F87171]"
                  aria-hidden="true"
                />
              )}
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#F87171]">
                {step}/2 · {gamerTag}
              </p>
              <h2
                id="delete-account-modal-title"
                className="font-display text-lg font-bold text-[#F1F3F5]"
              >
                {step === 1 ? t('deleteStep1Title') : t('deleteStep2Title')}
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label={t('cancel')}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E2430] cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-[#221214] border border-[#7F1D1D]/70 text-xs sm:text-sm text-[#FEE2E2]/90 leading-relaxed">
          {step === 1 ? t('deleteStep1Desc') : t('deleteStep2Desc')}
        </div>

        {step === 2 && (
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#0F1216] border border-[#2A313F] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acknowledged}
              disabled={busy}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-0.5 accent-[#EF4444] w-4 h-4 shrink-0 cursor-pointer"
            />
            <span className="text-xs text-[#D1D5DB] leading-snug">
              {t('deleteStep2Check')}
            </span>
          </label>
        )}

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/35 border border-[#991B1B]/60 rounded-lg px-3 py-2"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1A202A] hover:bg-[#232B38] border border-[#2E3747] text-xs font-semibold text-[#E5E7EB] cursor-pointer disabled:opacity-50"
          >
            {t('cancel')}
          </button>
          {step === 1 ? (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#991B1B] hover:bg-[#B91C1C] border border-[#EF4444]/40 text-xs font-bold text-white cursor-pointer"
            >
              {t('deleteStep1Continue')}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || !acknowledged}
              onClick={handleFinalDelete}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              {busy ? (
                <>
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>{t('deletingAccountBtn')}</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('deleteConfirmBtn')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
