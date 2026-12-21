import React, { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { OperatorAvatar } from './OperatorAvatar';

export interface FounderBanTarget {
  id: string;
  gamerTag: string;
  avatarUrl?: string;
  role?: string;
  isVip?: boolean;
  vipExpiresAt?: string | null;
  isCreator?: boolean;
  isBanned?: boolean;
  banReason?: string | null;
  gender?: 'male' | 'female' | null;
}

const BAN_REASON_PRESETS = [
  'Acoso / hostigamiento',
  'Spam / estafa',
  'Contenido prohibido / pornografía',
  'Suplantación de identidad',
];

interface FounderBanConfirmModalProps {
  open: boolean;
  target: FounderBanTarget | null;
  busy?: boolean;
  errorMessage?: string | null;
  onConfirm: (payload: { banned: boolean; reason?: string }) => void | Promise<void>;
  onCancel: () => void;
}

export const FounderBanConfirmModal: React.FC<FounderBanConfirmModalProps> = ({
  open,
  target,
  busy = false,
  errorMessage,
  onConfirm,
  onCancel,
}) => {
  const [reason, setReason] = useState(BAN_REASON_PRESETS[0]);

  useEffect(() => {
    if (open) {
      setReason(target?.banReason?.trim() || BAN_REASON_PRESETS[0]);
    }
  }, [open, target?.id, target?.banReason]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open || !target) return null;

  const isUnbanning = Boolean(target.isBanned);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="founder-ban-modal-title"
      onClick={() => {
        if (!busy) onCancel();
      }}
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl bg-[#14171C] border shadow-2xl overflow-hidden ${
          isUnbanning ? 'border-emerald-500/55' : 'border-[#EF4444]/60'
        }`}
      >
        <div className="p-4 border-b border-[#232935] flex items-start justify-between gap-3">
          <div>
            <p
              className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                isUnbanning ? 'text-[#34D399]' : 'text-[#F87171]'
              }`}
            >
              {isUnbanning ? (
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Ban className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Moderación · Fundador
            </p>
            <h2
              id="founder-ban-modal-title"
              className="mt-0.5 font-display text-lg font-bold text-[#F1F3F5]"
            >
              {isUnbanning ? 'Quitar baneo de cuenta' : 'Banear cuenta de inmediato'}
            </h2>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Cerrar modal de baneo"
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
              isVip={Boolean(target.isVip)}
              vipExpiresAt={target.vipExpiresAt}
              gender={target.gender}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#F1F3F5] truncate">
                {target.gamerTag}
              </p>
              <p className="text-[11px] text-[#9CA3AF]">
                {target.role || 'Operador'}
                {target.isCreator ? ' · Creador' : ''}
                {target.isVip ? ' · VIP' : ''}
              </p>
            </div>
          </div>

          {isUnbanning ? (
            <div className="p-3 rounded-xl bg-[#102419] border border-emerald-500/40 text-xs text-[#A7F3D0] space-y-1">
              <p className="font-bold">Se restaurará el acceso inmediato</p>
              <p className="opacity-90">
                El usuario podrá volver a entrar al feed, chats, Refugio, ruleta y
                compras.
              </p>
              {target.banReason && (
                <p className="pt-1 text-[11px] text-[#D1FAE5]/85">
                  Motivo previo: {target.banReason}
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                  Motivo de suspensión
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {BAN_REASON_PRESETS.map((preset) => {
                    const active = reason === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setReason(preset)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#2C1618] border-[#EF4444] text-[#FCA5A5]'
                            : 'bg-[#0E1116] border-[#252B36] text-[#CBD5E1] hover:border-[#3A4354]'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  maxLength={220}
                  placeholder="Describe el motivo (opcional o personalizado)..."
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0D10] border border-[#2A3240] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#EF4444] resize-none"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-[#2C1618] border border-[#5B2228] flex items-start gap-2 text-[11px] text-[#FCA5A5]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  El baneo aplica por igual a usuarios normales, VIP y creadores.
                  Bloqueará el acceso a feed, chats, Refugio, ruleta y compras al
                  instante.
                </span>
              </div>
            </>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-[#2C1618] border border-[#5B2228] flex flex-wrap items-center justify-between gap-2 text-xs text-[#FCA5A5]"
            >
              <span className="min-w-0 flex-1">{errorMessage}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onConfirm({
                    banned: !isUnbanning,
                    reason: isUnbanning ? undefined : reason.trim(),
                  })
                }
                className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#3D1D20] hover:bg-[#4F2428] border border-[#EF4444]/45 text-[11px] font-bold text-[#FECACA] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Reintentar</span>
              </button>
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
                banned: !isUnbanning,
                reason: isUnbanning ? undefined : reason.trim(),
              })
            }
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-55 cursor-pointer transition-colors ${
              isUnbanning
                ? 'bg-[#22C55E] hover:bg-[#16A34A] text-[#05120A]'
                : 'bg-[#EF4444] hover:bg-[#DC2626] text-white'
            }`}
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : isUnbanning ? (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {busy
                ? 'Aplicando...'
                : isUnbanning
                ? 'Confirmar desbaneo'
                : 'Confirmar baneo'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
