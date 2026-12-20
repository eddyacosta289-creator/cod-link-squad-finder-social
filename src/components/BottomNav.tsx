import React from 'react';
import { Crosshair, MessageCircle, Shield, Users } from 'lucide-react';
import { NavDestination } from '../types/codlink';
import { CodLinkLogo } from './CodLinkLogo';

interface BottomNavProps {
  activeNav: NavDestination;
  isFounder?: boolean;
  unreadPrivateMessagesCount?: number;
  pendingFriendRequestsCount?: number;
  pendingPurchaseRequestsCount?: number;
  onNavigate: (dest: NavDestination) => void;
}

const MOBILE_TABS: {
  id: NavDestination;
  label: string;
  ariaLabel?: string;
  icon?: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'feed', label: 'Inicio' },
  { id: 'armeria', label: 'Armería', icon: Crosshair },
  { id: 'escuadra', label: 'Escuadras', icon: Users },
  {
    id: 'privados',
    label: 'Privados',
    ariaLabel: 'Mensajes Privados (1 a 1)',
    icon: MessageCircle,
  },
  { id: 'refugio', label: 'Refugio', icon: Shield },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeNav,
  isFounder = false,
  unreadPrivateMessagesCount = 0,
  pendingFriendRequestsCount = 0,
  pendingPurchaseRequestsCount = 0,
  onNavigate,
}) => {
  const getTabBadge = (id: NavDestination): number => {
    if (id === 'privados') return unreadPrivateMessagesCount;
    if (id === 'refugio') {
      return pendingFriendRequestsCount + (isFounder ? pendingPurchaseRequestsCount : 0);
    }
    return 0;
  };

  return (
    <nav
      aria-label="Navegación inferior móvil"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 w-full max-w-full overflow-x-hidden bg-[#0E1116]/95 backdrop-blur-md border-t border-[#222730] pb-safe"
    >
      <div className="grid grid-cols-5 h-[58px] items-center w-full max-w-lg mx-auto px-1">
        {MOBILE_TABS.map((tab) => {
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
              onClick={() => onNavigate(tab.id)}
              className={`min-w-0 w-full min-h-[46px] px-1 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active ? 'text-[#3B82F6]' : 'text-[#8B93A1] hover:text-[#E5E7EB]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center shrink-0">
                {tab.id === 'feed' ? (
                  <CodLinkLogo
                    size="xs"
                    shape="circle"
                    className={
                      active
                        ? 'ring-2 ring-[#3B82F6]/85'
                        : 'opacity-85 hover:opacity-100'
                    }
                  />
                ) : (
                  Icon && (
                    <Icon
                      className="w-[20px] h-[20px]"
                      aria-hidden="true"
                    />
                  )
                )}
                {badgeCount > 0 && (
                  <span
                    className={`absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-bold font-mono-tabular flex items-center justify-center leading-none ring-2 ring-[#0E1116] ${
                      tab.id === 'refugio'
                        ? 'bg-[#FACC15] text-[#0B0D10]'
                        : 'bg-[#EF4444] text-white'
                    }`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </span>
              <span className="block w-full text-center font-semibold text-[10.5px] min-[390px]:text-[11px] leading-tight whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};


