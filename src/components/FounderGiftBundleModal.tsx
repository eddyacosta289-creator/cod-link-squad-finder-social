import React from 'react';
import { X } from 'lucide-react';
import { isStrictFounderAccount } from '../services/sessionService';
import { OtherPlayerProfile, UserProfile } from '../types/codlink';
import { FounderGiftBundleCard } from './FounderGiftBundleCard';

interface FounderGiftBundleModalProps {
  profile: UserProfile;
  initialRecipient?: OtherPlayerProfile | null;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  onBundleDelivered?: () => Promise<void> | void;
  onClose: () => void;
}

export const FounderGiftBundleModal: React.FC<FounderGiftBundleModalProps> = ({
  profile,
  initialRecipient = null,
  extraPlayersById = {},
  onBundleDelivered,
  onClose,
}) => {
  if (!isStrictFounderAccount(profile)) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Regalar Lote"
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-2xl bg-[#0F1216] border-t sm:border border-[#F5C451]/60 rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto p-2 sm:p-3 shadow-[0_0_45px_rgba(245,196,81,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-end pb-1">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal Regalar Lote"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-[#1A1F27] hover:bg-[#252C38] text-[#E5E7EB] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <FounderGiftBundleCard
          profile={profile}
          initialRecipient={initialRecipient}
          extraPlayersById={extraPlayersById}
          onBundleDelivered={onBundleDelivered}
        />
      </div>
    </div>
  );
};
