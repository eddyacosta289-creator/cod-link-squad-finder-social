import React from 'react';
import { Coins, Crown } from 'lucide-react';
import { NavDestination, UserProfile } from '../types/codlink';
import { CodLinkLogo } from './CodLinkLogo';

interface TopBarProps {
  profile: UserProfile;
  activeNav: NavDestination;
  onNavigate: (dest: NavDestination) => void;
  onOpenEconomy: () => void;
}

const NAV_ITEMS: { id: NavDestination; label: string }[] = [
  { id: 'feed', label: 'Inicio' },
  { id: 'armeria', label: 'Armería' },
  { id: 'escuadra', label: 'Escuadra' },
  { id: 'anuncios', label: 'Anuncios' },
  { id: 'refugio', label: 'Refugio' },
];

export const TopBar: React.FC<TopBarProps> = ({
  profile,
  activeNav,
  onNavigate,
  onOpenEconomy,
}) => {
  return (
    <header className="sticky top-0 z-30 h-[52px] bg-[#0E1116]/90 backdrop-blur-md border-b border-[#222730]">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Logo Oficial COD LINK + Título */}
        <button
          type="button"
          onClick={() => onNavigate('feed')}
          className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-wider text-[#F1F3F5] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2A43B] rounded-xl pr-1"
        >
          <CodLinkLogo size="sm" shape="rounded" />
          <span>COD LINK</span>
        </button>

        {/* Zone 2: Desktop Single-Line Navigation */}
        <nav
          aria-label="Navegación principal"
          className="hidden lg:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#E2A43B] text-[#F1F3F5]'
                    : 'border-transparent text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Link Coins + VIP ($5) trigger & Profile shortcut */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenEconomy}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#181C23] hover:bg-[#1F242E] border border-[#2B313C] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Link Coins y Suscripción VIP ($5)"
          >
            <Coins className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <span className="text-xs font-semibold font-mono-tabular text-[#F1F3F5]">
              {profile.linkCoins.toLocaleString('es-ES')}
            </span>
            <span className="text-[#4B5563]" aria-hidden="true">
              ·
            </span>
            <span
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                profile.isFounder || profile.isVip
                  ? 'text-[#FBBF24]'
                  : 'text-[#9CA3AF]'
              }`}
            >
              <Crown className="w-3.5 h-3.5" aria-hidden="true" />
              {profile.isFounder
                ? 'Fundador'
                : profile.isVip
                ? 'VIP'
                : 'VIP $5'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('refugio')}
            aria-label="Abrir mi Refugio"
            className="w-9 h-9 rounded-xl overflow-hidden border border-[#2E3542] hover:border-[#E2A43B] transition-colors shrink-0 cursor-pointer"
          >
            <img
              src={profile.avatarUrl}
              alt={profile.gamerTag}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>
        </div>
      </div>
    </header>
  );
};
