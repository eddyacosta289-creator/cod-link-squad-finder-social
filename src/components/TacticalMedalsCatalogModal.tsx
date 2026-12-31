import React from 'react';
import { X } from 'lucide-react';
import { OtherPlayerProfile, UserProfile } from '../types/codlink';
import { TacticalMedalsShowcase } from './TacticalMedalsShowcase';

interface TacticalMedalsCatalogModalProps {
  profile: UserProfile;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  bundleMedalMode?: boolean;
  onBundleMedalRedeemed?: (remaining: number) => void;
  onOwnLinkCoinsChanged?: (newBalance: number) => void;
  onOpenFounderChat?: () => void;
  onClose: () => void;
}

export const TacticalMedalsCatalogModal: React.FC<
  TacticalMedalsCatalogModalProps
> = ({
  profile,
  extraPlayersById = {},
  bundleMedalMode = false,
  onBundleMedalRedeemed,
  onOwnLinkCoinsChanged,
  onOpenFounderChat,
  onClose,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Catálogo de Medallas Tácticas"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-3xl bg-[#0F1216] border-t sm:border border-[#2C3340] rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto p-3 sm:p-5 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar catálogo de medallas"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-[#1A1F27] hover:bg-[#252C38] text-[#E5E7EB] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <TacticalMedalsShowcase
          currentUser={profile}
          targetUserId={profile.id}
          targetUserName={profile.gamerTag}
          isOwnProfile={true}
          extraPlayersById={extraPlayersById}
          bundleMedalMode={bundleMedalMode}
          onBundleMedalRedeemed={onBundleMedalRedeemed}
          meritContext={{
            isCreator: Boolean(profile.isCreator || profile.isVerifiedCreator),
            isVip: Boolean(profile.isVip || profile.isFounder),
            role: profile.role,
            friendsCount: profile.friendIds?.length ?? 0,
          }}
          onOwnLinkCoinsChanged={onOwnLinkCoinsChanged}
          onOpenFounderChat={
            onOpenFounderChat
              ? () => {
                  onClose();
                  onOpenFounderChat();
                }
              : undefined
          }
        />
      </div>
    </div>
  );
};
