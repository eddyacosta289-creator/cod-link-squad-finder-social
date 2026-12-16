import React from 'react';
import {
  BarChart3,
  Crosshair,
  Megaphone,
  MessageCircle,
  Shield,
  Users,
  Video,
} from 'lucide-react';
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
  { id: 'escuadra', label: 'Escuadra', icon: Users },
  {
    id: 'privados',
    label: 'Privados',
    ariaLabel: 'Mensajes Privados (1 a 1)',
    icon: MessageCircle,
  },
  {
    id: 'creadores',
    label: 'Creadores',
    ariaLabel: 'Zona Creadores',
    icon: Video,
  },
  { id: 'anuncios', label: 'Anuncios', icon: Megaphone },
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
  const tabs = isFounder
    ? [
        ...MOBILE_TABS,
        {
          id: 'founder' as NavDestination,
          label: 'Panel',
          ariaLabel: 'Panel Fundador',
          icon: BarChart3,
        },
      ]
    : MOBILE_TABS;

  const getTabBadge = (id: NavDestination): number => {
    if (id === 'privados') return unreadPrivateMessagesCount;
    if (id === 'refugio') return pendingFriendRequestsCount;
    if (id === 'founder' && isFounder) return pendingPurchaseRequestsCount;
    return 0;
  };

  return (
    <nav
      aria-label="Navegación inferior móvil"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 w-full max-w-full overflow-x-hidden bg-[#0E1116]/95 backdrop-blur-md border-t border-[#222730] pb-safe"
    >
      <div
        className={`grid ${
          isFounder ? 'grid-cols-8' : 'grid-cols-7'
        } h-[56px] sm:h-[58px] items-center w-full max-w-lg mx-auto px-0.5 sm:px-1`}
      >
        {tabs.map((tab) => {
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
              className={`min-w-0 w-full min-h-[44px] px-0.5 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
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
                      className={
                        isFounder
                          ? 'w-[17px] h-[17px] min-[390px]:w-[19px] min-[390px]:h-[19px]'
                          : 'w-[18px] h-[18px] min-[390px]:w-5 min-[390px]:h-5'
                      }
                      aria-hidden="true"
                    />
                  )
                )}
                {badgeCount > 0 && (
                  <span
                    className={`absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-bold font-mono-tabular flex items-center justify-center leading-none ring-2 ring-[#0E1116] ${
                      tab.id === 'refugio'
                        ? 'bg-[#FACC15] text-[#0B0D10]'
                        : 'bg-[#EF4444] text-white'
                    }`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </span>
              <span
                className={`block w-full text-center font-medium tracking-tight truncate leading-tight ${
                  isFounder
                    ? 'text-[8.5px] min-[390px]:text-[9.5px]'
                    : 'text-[9px] min-[390px]:text-[10px]'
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

