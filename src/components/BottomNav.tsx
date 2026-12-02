import React from 'react';
import {
  Crosshair,
  Megaphone,
  Shield,
  Users,
} from 'lucide-react';
import { NavDestination } from '../types/codlink';
import { CodLinkLogo } from './CodLinkLogo';

interface BottomNavProps {
  activeNav: NavDestination;
  onNavigate: (dest: NavDestination) => void;
}

const MOBILE_TABS: {
  id: NavDestination;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'feed', label: 'Inicio' },
  { id: 'armeria', label: 'Armería', icon: Crosshair },
  { id: 'escuadra', label: 'Escuadra', icon: Users },
  { id: 'anuncios', label: 'Anuncios', icon: Megaphone },
  { id: 'refugio', label: 'Refugio', icon: Shield },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeNav,
  onNavigate,
}) => {
  return (
    <nav
      aria-label="Navegación inferior móvil"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0E1116]/95 backdrop-blur-md border-t border-[#222730] pb-safe"
    >
      <div className="grid grid-cols-5 h-[58px] items-center max-w-lg mx-auto px-1">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeNav === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active ? 'text-[#E2A43B]' : 'text-[#8B93A1] hover:text-[#E5E7EB]'
              }`}
            >
              {tab.id === 'feed' ? (
                <CodLinkLogo
                  size="xs"
                  shape="circle"
                  className={
                    active
                      ? 'ring-2 ring-[#E2A43B]/75'
                      : 'opacity-85 hover:opacity-100'
                  }
                />
              ) : (
                Icon && <Icon className="w-5 h-5" aria-hidden="true" />
              )}
              <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
