import React from 'react';
import { Crown, Sparkles, X } from 'lucide-react';
import { FOUNDER_EMAIL, FOUNDER_GAMER_TAG } from '../services/sessionService';
import { OtherPlayerProfile } from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';

interface FounderVipConfirmModalProps {
  player: OtherPlayerProfile;
  submitting?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const FounderVipConfirmModal: React.FC<FounderVipConfirmModalProps> = ({
  player,
  submitting = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="founder-vip-confirm-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={() => {
        if (!submitting) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-[#14171C] border border-[#E2A43B]/55 rounded-2xl p-5 sm:p-6 space-y-4 shadow-[0_0_32px_rgba(226,164,59,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FBBF24]">
            <Crown className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Regalo Exclusivo de Director Fundador</span>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Cerrar confirmación VIP"
            className="w-8 h-8 rounded-lg bg-[#1C212A] hover:bg-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h3
          id="founder-vip-confirm-title"
          className="font-display text-xl font-bold text-[#F1F3F5]"
        >
          ¿Regalar Suscripción VIP a {player.gamerTag}?
        </h3>

        <div className="p-3.5 rounded-xl bg-[#0E1116] border border-[#242934] flex items-center gap-3">
          <OperatorAvatar
            src={player.avatarUrl}
            alt={player.gamerTag}
            isVip={player.isVip}
            vipExpiresAt={player.vipExpiresAt}
            isFounder={Boolean(player.isFounder)}
            founderFrameStyle={player.founderFrameStyle}
            gender={player.gender}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#F1F3F5] truncate">
              {player.gamerTag}
            </p>
            <p className="text-xs text-[#9CA3AF] truncate">
              {player.role} · ID {player.codUid || 'Operador'}
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#6EE7B7]">
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>30 días VIP · Sin descuento de saldo ({FOUNDER_GAMER_TAG})</span>
            </p>
          </div>
        </div>

        <p className="text-xs text-[#B4BCC8] leading-relaxed">
          Al confirmar, se registrará la suscripción activa en{' '}
          <span className="text-[#FDE68A] font-medium">vip_subscriptions</span>{' '}
          a nombre de{' '}
          <span className="text-[#F1F3F5] font-medium">{FOUNDER_EMAIL}</span> y
          el jugador recibirá su marco VIP al instante.
        </p>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B2028] hover:bg-[#242A35] border border-[#2E3543] text-xs font-semibold text-[#E5E7EB] cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
          >
            <Crown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {submitting ? 'Activando VIP...' : 'Confirmar regalo VIP'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
