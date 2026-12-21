import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Loader2,
  ShieldAlert,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { FounderVipSource } from '../services/founderModerationService';
import { isVipActive } from '../services/sessionService';
import { OperatorAvatar } from './OperatorAvatar';

export interface FounderVipControlTarget {
  id: string;
  gamerTag: string;
  avatarUrl?: string;
  isVip?: boolean;
  vipExpiresAt?: string | null;
  gender?: 'male' | 'female' | null;
}

export type FounderVipControlMode = 'promo_1m' | 'paid_manual' | 'revoke';

interface FounderVipControlModalProps {
  open: boolean;
  target: FounderVipControlTarget | null;
  initialMode?: FounderVipControlMode;
  busy?: boolean;
  errorMessage?: string | null;
  onConfirm: (payload: {
    enabled: boolean;
    durationDays: number;
    source: FounderVipSource;
    note?: string;
  }) => void | Promise<void>;
  onCancel: () => void;
}

export const FounderVipControlModal: React.FC<FounderVipControlModalProps> = ({
  open,
  target,
  initialMode = 'promo_1m',
  busy = false,
  errorMessage,
  onConfirm,
  onCancel,
}) => {
  const [mode, setMode] = useState<FounderVipControlMode>(initialMode);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setNote('');
    }
  }, [open, initialMode, target?.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open || !target) return null;

  const currentlyActive = isVipActive(target.isVip, target.vipExpiresAt, false);
  const expiryLabel = target.vipExpiresAt
    ? new Date(target.vipExpiresAt).toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : null;

  const isRevoke = mode === 'revoke';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="founder-vip-control-title"
      onClick={() => {
        if (!busy) onCancel();
      }}
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#14171C] border border-[#E2A43B]/55 shadow-2xl overflow-hidden"
      >
        <div className="p-4 border-b border-[#232935] flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FBBF24] flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" aria-hidden="true" />
              Control VIP · Fundador
            </p>
            <h2
              id="founder-vip-control-title"
              className="mt-0.5 font-display text-lg font-bold text-[#F1F3F5]"
            >
              Gestionar suscripción VIP
            </h2>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Cerrar control VIP"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E2430] disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="p-3 rounded-xl bg-[#0E1116] border border-[#232A36] flex items-center gap-3">
            <OperatorAvatar
              src={target.avatarUrl || ''}
              alt={target.gamerTag}
              isVip={currentlyActive}
              vipExpiresAt={target.vipExpiresAt}
              gender={target.gender}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#F1F3F5] truncate">
                {target.gamerTag}
              </p>
              <p className="text-[11px] text-[#9CA3AF]">
                Estado actual:{' '}
                {currentlyActive ? (
                  <span className="text-[#6EE7B7] font-semibold">
                    VIP Activo{expiryLabel ? ` hasta ${expiryLabel}` : ''}
                  </span>
                ) : expiryLabel ? (
                  <span className="text-[#FCA5A5] font-semibold">
                    VIP Expirado ({expiryLabel})
                  </span>
                ) : (
                  <span className="text-[#CBD5E1]">Sin VIP</span>
                )}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
              Selecciona una acción
            </p>

            <button
              type="button"
              onClick={() => setMode('promo_1m')}
              className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                mode === 'promo_1m'
                  ? 'bg-[#221B0D] border-[#E2A43B] text-[#FDE68A]'
                  : 'bg-[#0E1116] border-[#252B36] text-[#CBD5E1] hover:border-[#3A4354]'
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs">
                <p className="font-bold">Activar VIP 1 mes (Promo · 30 días)</p>
                <p className="text-[11px] opacity-80">
                  Ejecuta founder_set_vip (p_duration_days: 30, p_source: promo_1m).
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('paid_manual')}
              className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                mode === 'paid_manual'
                  ? 'bg-[#102419] border-emerald-500 text-[#A7F3D0]'
                  : 'bg-[#0E1116] border-[#252B36] text-[#CBD5E1] hover:border-[#3A4354]'
              }`}
            >
              <Crown className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs">
                <p className="font-bold">Activar VIP manual / pagado (30 días)</p>
                <p className="text-[11px] opacity-80">
                  Ejecuta founder_set_vip (p_duration_days: 30, p_source: paid_manual).
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('revoke')}
              className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                mode === 'revoke'
                  ? 'bg-[#2C1618] border-[#EF4444] text-[#FCA5A5]'
                  : 'bg-[#0E1116] border-[#252B36] text-[#CBD5E1] hover:border-[#3A4354]'
              }`}
            >
              <XCircle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs">
                <p className="font-bold">Desactivar / revocar VIP al instante</p>
                <p className="text-[11px] opacity-80">
                  Ejecuta founder_set_vip (p_enabled: false) para retirar beneficios VIP.
                </p>
              </div>
            </button>
          </div>

          {mode === 'paid_manual' && (
            <div className="space-y-1.5">
              <label
                htmlFor="founder-vip-note"
                className="block text-[11px] font-semibold text-[#9CA3AF]"
              >
                Nota de origen (opcional)
              </label>
              <input
                id="founder-vip-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={140}
                placeholder="Ej: Pago verificado PayPal / Binance ref #1234"
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#2A3240] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          {isRevoke && (
            <div className="p-2.5 rounded-xl bg-[#2C1618] border border-[#5B2228] flex items-start gap-2 text-[11px] text-[#FCA5A5]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                El usuario perderá el marco VIP, el -20% VIP y el acceso a beneficios
                exclusivos al instante.
              </span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
            >
              {errorMessage}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#232935] flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1A2029] hover:bg-[#232B37] text-xs font-semibold text-[#D1D5DB] disabled:opacity-45 cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onConfirm({
                enabled: !isRevoke,
                durationDays: isRevoke ? 0 : 30,
                source: mode === 'paid_manual' ? 'paid_manual' : 'promo_1m',
                note: mode === 'paid_manual' ? note.trim() || undefined : undefined,
              })
            }
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-55 cursor-pointer transition-colors ${
              isRevoke
                ? 'bg-[#EF4444] hover:bg-[#DC2626] text-white'
                : mode === 'paid_manual'
                ? 'bg-[#22C55E] hover:bg-[#16A34A] text-[#05120A]'
                : 'bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10]'
            }`}
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {busy
                ? 'Aplicando...'
                : isRevoke
                ? 'Confirmar revocación VIP'
                : mode === 'paid_manual'
                ? 'Confirmar VIP pagado'
                : 'Confirmar VIP 1 mes'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
