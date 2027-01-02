import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { NavDestination } from '../types/codlink';
import { CodLinkLogo } from './CodLinkLogo';
import {
  TacticalArmoryIcon,
  TacticalMessagesIcon,
  TacticalRefugioIcon,
  TacticalSquadIcon,
} from './TacticalIcons';

interface BottomNavProps {
  activeNav: NavDestination;
  isFounder?: boolean;
  unreadPrivateMessagesCount?: number;
  pendingFriendRequestsCount?: number;
  pendingPurchaseRequestsCount?: number;
  onNavigate: (dest: NavDestination) => void;
  onOpenFriendRequests?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeNav,
  isFounder = false,
  unreadPrivateMessagesCount = 0,
  pendingFriendRequestsCount = 0,
  pendingPurchaseRequestsCount = 0,
  onNavigate,
  onOpenFriendRequests,
}) => {
  const { t } = useLanguage();

  const mobileTabs: {
    id: NavDestination;
    label: string;
    ariaLabel?: string;
    icon?: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'feed', label: t('navFeed') },
    { id: 'armeria', label: t('navArmeria'), icon: TacticalArmoryIcon },
    { id: 'escuadra', label: t('navEscuadra'), icon: TacticalSquadIcon },
    {
      id: 'privados',
      label: t('navPrivados'),
      ariaLabel: t('navPrivados'),
      icon: TacticalMessagesIcon,
    },
    { id: 'refugio', label: t('navRefugio'), icon: TacticalRefugioIcon },
  ];

  const getTabBadge = (id: NavDestination): number => {
    if (id === 'privados') return unreadPrivateMessagesCount;
    if (id === 'refugio') {
      return (
        pendingFriendRequestsCount + (isFounder ? pendingPurchaseRequestsCount : 0)
      );
    }
    return 0;
  };

  return (
    <nav
      aria-label={t('mobileNavAria')}
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 w-full max-w-full overflow-x-hidden bg-[#0A0D12]/95 backdrop-blur-md border-t border-[#F5C451]/25 pb-safe shadow-[0_-8px_24px_rgba(0,0,0,0.48)]"
    >
      <div className="h-[1px] w-full hud-gold-hairline opacity-70 pointer-events-none" />
      <div className="grid grid-cols-5 h-[58px] items-center w-full max-w-lg mx-auto px-1">
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeNav === tab.id;
          const badgeCount = getTabBadge(tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              aria-label={
                badgeCount > 0
                  ? `${tab.ariaLabel || tab.label} (${badgeCount})`
                  : tab.ariaLabel || tab.label
              }
              title={tab.ariaLabel || tab.label}
              onClick={() => {
                if (
                  tab.id === 'refugio' &&
                  pendingFriendRequestsCount > 0 &&
                  onOpenFriendRequests
                ) {
                  onOpenFriendRequests();
                  return;
                }
                onNavigate(tab.id);
              }}
              className={`relative min-w-0 w-full min-h-[46px] px-1 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'text-[#F5C451] bg-gradient-to-b from-[#F5C451]/14 to-transparent hud-brackets-gold'
                  : 'text-[#8B96A9] hover:text-[#F1F3F5]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2px] bg-[#F5C451] shadow-[0_0_10px_rgba(245,196,81,0.9)]"
                />
              )}
              <span className="relative inline-flex items-center justify-center shrink-0">
                {tab.id === 'feed' ? (
                  <CodLinkLogo
                    size="xs"
                    shape="circle"
                    className={
                      active
                        ? 'ring-2 ring-[#F5C451]/90 shadow-[0_0_10px_rgba(245,196,81,0.45)]'
                        : 'opacity-85 hover:opacity-100'
                    }
                  />
                ) : (
                  Icon && (
                    <Icon
                      className={`w-[20px] h-[20px] ${
                        active ? 'drop-shadow-[0_0_6px_rgba(245,196,81,0.5)]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  )
                )}
                {badgeCount > 0 && (
                  <span
                    className={`absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-bold font-mono-tabular flex items-center justify-center leading-none ring-2 ring-[#0A0D12] ${
                      tab.id === 'refugio'
                        ? 'bg-[#F5C451] text-[#0A0D12]'
                        : 'bg-[#FF4D4D] text-white'
                    }`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </span>
              <span
                className={`block w-full text-center font-semibold text-[10.5px] min-[390px]:text-[11px] leading-tight whitespace-nowrap tracking-wide ${
                  active ? 'font-bold' : ''
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
