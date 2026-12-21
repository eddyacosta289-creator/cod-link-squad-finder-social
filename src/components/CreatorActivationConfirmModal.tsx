import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Crown,
  Loader2,
  Receipt,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import {
  CreatorActivationOrigin,
  CREATOR_ACTIVATION_ORIGIN_LABELS,
} from '../services/creatorService';
import { OperatorAvatar } from './OperatorAvatar';

export interface CreatorActivationTarget {
  id: string;
  gamerTag: string;
  avatarUrl?: string;
  role?: string;
  codUid?: string;
  isVip?: boolean;
  vipExpiresAt?: string | null;
  gender?: 'male' | 'female' | null;
  creatorPlatform?: string;
  creatorDisplayName?: string;
  creatorPaymentRef?: string;
  creatorFeePaid?: boolean;
  creatorStatus?: string;
}

interface CreatorActivationConfirmModalProps {
  open: boolean;
  target: CreatorActivationTarget | null;
  defaultOrigin?: CreatorActivationOrigin;
  busy?: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onConfirm: (origin: CreatorActivationOrigin) => void | Promise<void>;
}

export const CreatorActivationConfirmModal: React.FC<
  CreatorActivationConfirmModalProps
> = ({
  open,
  target,
  defaultOrigin,
  busy = false,
  errorMessage,
  onCancel,
  onConfirm,
}) => {
  const hasPaymentEvidence = Boolean(
    target?.creatorPaymentRef?.trim() || target?.creatorFeePaid
  );
  const resolvedDefault: CreatorActivationOrigin =
    defaultOrigin ?? (hasPaymentEvidence ? 'verified_payment' : 'verified_payment');

  const [origin, setOrigin] = useState<CreatorActivationOrigin>(resolvedDefault);

  useEffect(() => {
    if (open && target) {
      setOrigin(
        defaultOrigin ??
          (target.creatorPaymentRef?.trim() || target.creatorFeePaid
            ? 'verified_payment'
            : 'verified_payment')
      );
    }
  }, [open, target, defaultOrigin]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open || !target) return null;

  const paymentStatusLabel = target.creatorFeePaid
    ? 'Pago confirmado'
    : target.creatorPaymentRef?.trim()
    ? `Comprobante declarado · Ref: ${target.creatorPaymentRef.trim()}`
    : 'Sin comprobante registrado';

  const paymentStatusTone = target.creatorFeePaid
    ? 'text-[#6EE7B7]'
    : target.creatorPaymentRef?.trim()
    ? 'text-[#FDE68A]'
    : 'text-[#9CA3AF]';

  const confirmButtonLabel =
    origin === 'verified_payment'
      ? 'Confirmar pago y activar creador'
      : 'Activar creador (Regalo del fundador)';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="creator-activation-modal-title"
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11151C] border border-[#38BDF8]/55 rounded-2xl p-5 shadow-[0_24px_80px_rgba(0,0,0,0.85)] space-y-4"
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <BadgeCheck className="w-5 h-5 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <h3
                id="creator-activation-modal-title"
                className="font-display text-lg font-bold text-[#F9FAFB] leading-snug"
              >
                Confirmar activación de Creador
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
              Revisa el usuario objetivo, el estado del pago/comprobante y el origen antes de activar el rol y vincular la insignia oficial de Creador.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Cerrar confirmación de activación de creador"
            className="w-8 h-8 rounded-lg bg-[#1A1F29] hover:bg-[#242B38] disabled:opacity-40 text-[#CBD5E1] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Resumen del usuario objetivo */}
        <div className="p-3 rounded-xl bg-[#0B0E14] border border-[#222936] flex items-center gap-3">
          <OperatorAvatar
            src={target.avatarUrl || ''}
            alt={target.gamerTag}
            isVip={Boolean(target.isVip)}
            vipExpiresAt={target.vipExpiresAt}
            gender={target.gender}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#F1F3F5] truncate">
              {target.gamerTag}
            </p>
            <p className="text-[11px] text-[#9CA3AF] truncate">
              {target.role || 'Operador'}
              {target.codUid ? ` · ID ${target.codUid}` : ''}
              {target.creatorPlatform ? ` · ${target.creatorPlatform}` : ''}
            </p>
            {target.creatorDisplayName &&
              target.creatorDisplayName !== target.gamerTag && (
                <p className="text-[11px] text-[#7DD3FC] truncate">
                  Canal: {target.creatorDisplayName}
                </p>
              )}
          </div>
        </div>

        {/* Resumen estructurado: usuario, estado de pago/comprobante y origen */}
        <div className="rounded-xl bg-[#0B0E14] border border-[#222936] divide-y divide-[#1A202B] text-xs">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[#8B93A1] inline-flex items-center gap-1.5 shrink-0">
              <User className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
              <span>Usuario objetivo</span>
            </span>
            <span className="font-bold text-[#F1F3F5] truncate">
              @{target.gamerTag}
            </span>
          </div>

          <div className="px-3.5 py-2.5 flex items-start justify-between gap-3">
            <span className="text-[#8B93A1] inline-flex items-center gap-1.5 shrink-0">
              <Receipt className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
              <span>Pago / comprobante</span>
            </span>
            <span className={`font-semibold text-right break-words max-w-[60%] ${paymentStatusTone}`}>
              {paymentStatusLabel}
            </span>
          </div>

          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[#8B93A1] inline-flex items-center gap-1.5 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
              <span>Origen a registrar</span>
            </span>
            <span className="font-bold text-[#BAE6FD] text-right">
              {CREATOR_ACTIVATION_ORIGIN_LABELS[origin]}
            </span>
          </div>
        </div>

        {/* Selector de origen */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            Selecciona el origen de la activación
          </p>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setOrigin('verified_payment')}
              className={`p-3 rounded-xl border text-left flex items-start gap-2.5 cursor-pointer transition-colors disabled:opacity-50 ${
                origin === 'verified_payment'
                  ? 'bg-[#10261A] border-emerald-500/65 text-[#F1F3F5]'
                  : 'bg-[#0C1016] border-[#242B37] text-[#CBD5E1] hover:border-[#3A4354]'
              }`}
            >
              <CheckCircle2
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  origin === 'verified_payment'
                    ? 'text-[#34D399]'
                    : 'text-[#6B7280]'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold">
                  {CREATOR_ACTIVATION_ORIGIN_LABELS.verified_payment}
                </p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Confirma el pago/comprobante, activa el rol y vincula la insignia de Creador.
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setOrigin('founder_grant')}
              className={`p-3 rounded-xl border text-left flex items-start gap-2.5 cursor-pointer transition-colors disabled:opacity-50 ${
                origin === 'founder_grant'
                  ? 'bg-[#211A0E] border-[#E2A43B]/65 text-[#F1F3F5]'
                  : 'bg-[#0C1016] border-[#242B37] text-[#CBD5E1] hover:border-[#3A4354]'
              }`}
            >
              <Crown
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  origin === 'founder_grant'
                    ? 'text-[#FACC15]'
                    : 'text-[#6B7280]'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold">
                  {CREATOR_ACTIVATION_ORIGIN_LABELS.founder_grant}
                </p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Otorga el rol y la insignia de Creador como cortesía directa del Fundador (sin cobro).
                </p>
              </div>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="text-xs px-3 py-2 rounded-xl bg-[#2B1618] border border-[#7F2932] flex flex-wrap items-center justify-between gap-2 text-[#FCA5A5]"
          >
            <span className="min-w-0 flex-1">{errorMessage}</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm(origin)}
              className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#3D1D20] hover:bg-[#4F2428] border border-[#EF4444]/45 text-[11px] font-bold text-[#FECACA] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Reintentar</span>
            </button>
          </div>
        )}

        {/* Acciones: Cancelar / Confirmar pago y activar creador */}
        <div className="flex flex-col-reverse sm:grid sm:grid-cols-[auto_1fr] gap-2.5 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1A2029] hover:bg-[#232B37] disabled:opacity-45 border border-[#2F3746] text-xs font-semibold text-[#E5E7EB] cursor-pointer transition-colors"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(origin)}
            className={`min-h-[42px] px-4 py-2 rounded-xl disabled:opacity-55 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              origin === 'verified_payment'
                ? 'bg-[#22C55E] hover:bg-[#16A34A] text-[#05120A]'
                : 'bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10]'
            }`}
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                <span>Activando creador...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{confirmButtonLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
