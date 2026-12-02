import React from 'react';
import { Award, Coins, Crown } from 'lucide-react';
import { isFounderGamerTag } from '../services/sessionService';
import { NavDestination, UserProfile } from '../types/codlink';
import { CodLinkLogo } from './CodLinkLogo';
import { OperatorAvatar } from './OperatorAvatar';

interface TopBarProps {
  profile: UserProfile;
  activeNav: NavDestination;
  onNavigate: (dest: NavDestination) => void;
  onOpenEconomy: (focus?: 'coins' | 'vip') => void;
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
  const isFounderAccount = Boolean(
    profile.isFounder && isFounderGamerTag(profile.gamerTag)
  );
  const isVipActive = Boolean(profile.isVip && !isFounderAccount);

  return (
    <header className="sticky top-0 z-30 h-[54px] bg-[#0E1116]/90 backdrop-blur-md border-b border-[#222730]">
      <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Logo Oficial COD LINK + Título */}
        <button
          type="button"
          onClick={() => onNavigate('feed')}
          className="inline-flex items-center gap-2 sm:gap-2.5 font-display text-lg sm:text-xl font-bold tracking-wider text-[#F1F3F5] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2A43B] rounded-xl pr-1"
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

        {/* Zone 3: Saldo Link Coins + Botón visible VIP ($5/mes) + Perfil */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenEconomy('coins')}
            className="min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#181C23] hover:bg-[#1F242E] border border-[#2B313C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Comprar Link Coins vía PayPal"
          >
            <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#E2A43B]" aria-hidden="true" />
            <span className="text-xs font-semibold font-mono-tabular text-[#F1F3F5]">
              {profile.linkCoins.toLocaleString('es-ES')}
            </span>
            <span className="hidden sm:inline text-[11px] font-medium text-[#9CA3AF]">
              LC
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenEconomy('vip')}
            title={
              isFounderAccount
                ? 'Cuenta Fundador · Ver Tienda Link Coins y VIP'
                : isVipActive
                ? 'Suscripción VIP activa · Ver beneficios y tienda'
                : 'Suscribirse al plan VIP ($5/mes) vía PayPal'
            }
            className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              isFounderAccount
                ? 'bg-[#211B10] hover:bg-[#2B2314] border-[#E2A43B]/55 text-[#FBBF24]'
                : isVipActive
                ? 'bg-[#172820] hover:bg-[#1D3329] border-emerald-500/45 text-[#6EE7B7]'
                : 'bg-[#E2A43B] hover:bg-[#EBAC44] border-[#E2A43B] text-[#0B0D10]'
            }`}
          >
            {isFounderAccount ? (
              <>
                <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Fundador</span>
              </>
            ) : isVipActive ? (
              <>
                <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>VIP Activo</span>
              </>
            ) : (
              <>
                <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>VIP $5/mes</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('refugio')}
            aria-label="Abrir mi Refugio"
            className="rounded-xl hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
          >
            <OperatorAvatar
              src={profile.avatarUrl}
              alt={profile.gamerTag}
              isVip={Boolean(profile.isVip)}
              isFounder={isFounderAccount}
              size="sm"
            />
          </button>
        </div>
      </div>
    </header>
  );
};
