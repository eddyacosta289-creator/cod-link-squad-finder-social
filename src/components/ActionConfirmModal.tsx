import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Loader2,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';

export interface ActionConfirmModalProps {
  open: boolean;
  title: string;
  itemName: string;
  description?: string;
  recipientName?: string;
  costLabel: string;
  isFreeFounder?: boolean;
  badgeLabel?: string;
  warningText?: string;
  detailsSlot?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  busyLabel?: string;
  errorMessage?: string | null;
  accent?: 'amber' | 'sky' | 'emerald' | 'purple';
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

const ACCENT_STYLES: Record<
  NonNullable<ActionConfirmModalProps['accent']>,
  {
    border: string;
    confirmBtn: string;
    badge: string;
    icon: string;
  }
> = {
  amber: {
    border: 'border-[#E2A43B]/55',
    confirmBtn: 'bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10]',
    badge: 'bg-[#E2A43B]/20 border-[#E2A43B]/45 text-[#FDE68A]',
    icon: 'text-[#FBBF24]',
  },
  sky: {
    border: 'border-[#38BDF8]/55',
    confirmBtn: 'bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#07111C]',
    badge: 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#BAE6FD]',
    icon: 'text-[#38BDF8]',
  },
  emerald: {
    border: 'border-emerald-500/55',
    confirmBtn: 'bg-[#22C55E] hover:bg-[#16A34A] text-[#05120A]',
    badge: 'bg-emerald-500/20 border-emerald-500/45 text-[#6EE7B7]',
    icon: 'text-[#34D399]',
  },
  purple: {
    border: 'border-[#A855F7]/55',
    confirmBtn: 'bg-[#A855F7] hover:bg-[#9333EA] text-white',
    badge: 'bg-[#A855F7]/20 border-[#A855F7]/45 text-[#E9D5FF]',
    icon: 'text-[#C084FC]',
  },
};

export const ActionConfirmModal: React.FC<ActionConfirmModalProps> = ({
  open,
  title,
  itemName,
  description,
  recipientName,
  costLabel,
  isFreeFounder = false,
  badgeLabel,
  warningText,
  detailsSlot,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  busy = false,
  busyLabel = 'Procesando...',
  errorMessage,
  accent = 'amber',
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const styles = ACCENT_STYLES[accent];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-confirm-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#11151C] border ${styles.border} rounded-2xl p-5 shadow-[0_24px_80px_rgba(0,0,0,0.85)] space-y-4`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${styles.icon}`}
                aria-hidden="true"
              />
              <h3
                id="action-confirm-modal-title"
                className="font-display text-lg font-bold text-[#F9FAFB] leading-snug"
              >
                {title}
              </h3>
              {badgeLabel && (
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${styles.badge}`}
                >
                  {badgeLabel}
                </span>
              )}
            </div>
            {description && (
              <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Cerrar confirmación"
            className="w-8 h-8 rounded-lg bg-[#1A1F29] hover:bg-[#242B38] disabled:opacity-40 text-[#CBD5E1] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Detalle estructurado de la transacción */}
        <div className="rounded-xl bg-[#0B0E14] border border-[#222936] divide-y divide-[#1A202B] text-xs">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[#8B93A1]">Ítem</span>
            <span className="font-bold text-[#F1F3F5] text-right break-words max-w-[65%]">
              {itemName}
            </span>
          </div>

          {recipientName && (
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-[#8B93A1] inline-flex items-center gap-1">
                <User className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Destinatario</span>
              </span>
              <span className="font-bold text-[#BAE6FD] text-right truncate max-w-[65%]">
                {recipientName}
              </span>
            </div>
          )}

          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[#8B93A1] inline-flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
              <span>Costo</span>
            </span>
            <span
              className={`font-mono-tabular font-extrabold text-sm ${
                isFreeFounder ? 'text-[#6EE7B7]' : 'text-[#FACC15]'
              }`}
            >
              {costLabel}
            </span>
          </div>
        </div>

        {detailsSlot && <div className="space-y-2">{detailsSlot}</div>}

        {warningText && (
          <div className="px-3 py-2 rounded-xl bg-[#18130B] border border-[#E2A43B]/35 text-[11px] text-[#FDE68A] flex items-start gap-2">
            <AlertTriangle
              className="w-3.5 h-3.5 text-[#FBBF24] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{warningText}</span>
          </div>
        )}

        {errorMessage && (
          <p
            role="alert"
            className="text-xs px-3 py-2 rounded-xl bg-[#2B1618] border border-[#7F2932] text-[#FCA5A5]"
          >
            {errorMessage}
          </p>
        )}

        {/* Acciones */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1A2029] hover:bg-[#232B37] disabled:opacity-45 disabled:cursor-not-allowed border border-[#2F3746] text-xs font-semibold text-[#E5E7EB] cursor-pointer transition-colors"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-[42px] px-4 py-2 rounded-xl disabled:opacity-55 disabled:cursor-not-allowed text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${styles.confirmBtn}`}
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                <span>{busyLabel}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{confirmLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
