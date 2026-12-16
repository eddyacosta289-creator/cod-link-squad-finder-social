import React from 'react';
import { Award, Bell, Coins, Crown, MessageCircle, RefreshCw, Search } from 'lucide-react';
import {
  isStrictFounderAccount,
  isVipActive as checkVipActive,
} from '../services/sessionService';
import { NavDestination, UserProfile } from '../types/codlink';
import { CodLinkLogo } from './CodLinkLogo';
import { OperatorAvatar } from './OperatorAvatar';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  profile: UserProfile;
  activeNav: NavDestination;
  unreadNotificationsCount: number;
  unreadPrivateMessagesCount?: number;
  pendingFriendRequestsCount?: number;
  pendingPurchaseRequestsCount?: number;
  onlinePlayersCount: number;
  hasAppUpdate?: boolean;
  isUpdatingApp?: boolean;
  onUpdateApp?: () => void;
  onNavigate: (dest: NavDestination) => void;
  onOpenEconomy: (focus?: 'coins' | 'vip' | 'wallet' | 'send' | 'history') => void;
  onOpenNotifications: () => void;
  onOpenConnectedPlayers: () => void;
  onOpenPlayerSearch: () => void;
}

const BASE_NAV_ITEMS: { id: NavDestination; label: string }[] = [
  { id: 'feed', label: 'Inicio' },
  { id: 'armeria', label: 'Armería' },
  { id: 'escuadra', label: 'Escuadra' },
  { id: 'privados', label: 'Privados' },
  { id: 'creadores', label: 'Zona Creadores' },
  { id: 'anuncios', label: 'Anuncios' },
  { id: 'refugio', label: 'Refugio' },
];

export const TopBar: React.FC<TopBarProps> = ({
  profile,
  activeNav,
  unreadNotificationsCount,
  unreadPrivateMessagesCount = 0,
  pendingFriendRequestsCount = 0,
  pendingPurchaseRequestsCount = 0,
  onlinePlayersCount,
  hasAppUpdate = false,
  isUpdatingApp = false,
  onUpdateApp,
  onNavigate,
  onOpenEconomy,
  onOpenNotifications,
  onOpenConnectedPlayers,
  onOpenPlayerSearch,
}) => {
  const isFounderAccount = isStrictFounderAccount(profile);
  const navItems: { id: NavDestination; label: string }[] = isFounderAccount
    ? [...BASE_NAV_ITEMS, { id: 'founder', label: 'Panel Fundador' }]
    : BASE_NAV_ITEMS;
  const isVipActive = checkVipActive(
    profile.isVip,
    profile.vipExpiresAt,
    isFounderAccount
  ) && !isFounderAccount;

  const getNavBadgeCount = (dest: NavDestination): number => {
    if (dest === 'privados') return unreadPrivateMessagesCount;
    if (dest === 'refugio') return pendingFriendRequestsCount;
    if (dest === 'founder' && isFounderAccount) {
      return pendingPurchaseRequestsCount;
    }
    return 0;
  };

  return (
    <header className="sticky top-0 z-30 h-[54px] w-full max-w-full overflow-hidden bg-[#0E1116]/90 backdrop-blur-md border-b border-[#222730]">
      <div className="w-full max-w-7xl mx-auto h-full px-2 sm:px-6 flex items-center justify-between gap-1 sm:gap-4 min-w-0">
        {/* Zone 1: Logo Oficial COD LINK + Título */}
        <button
          type="button"
          onClick={() => onNavigate('feed')}
          className="inline-flex items-center gap-1.5 sm:gap-2.5 font-display text-base sm:text-xl font-bold tracking-wider text-[#F1F3F5] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2A43B] rounded-xl pr-0.5"
        >
          <CodLinkLogo size="sm" shape="rounded" />
          <span className="hidden min-[460px]:inline">COD LINK</span>
        </button>

        {/* Zone 2: Desktop Single-Line Navigation */}
        <nav
          aria-label="Navegación principal"
          className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-[13px] xl:text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeNav === item.id;
            const badgeCount = getNavBadgeCount(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'border-[#3B82F6] text-[#F1F3F5] font-semibold'
                    : 'border-transparent text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <span>{item.label}</span>
                {badgeCount > 0 && (
                  <span
                    className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none ${
                      item.id === 'refugio'
                        ? 'bg-[#FACC15] text-[#0B0D10]'
                        : 'bg-[#EF4444] text-white'
                    }`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Conectados + Lupa + PWA + Monedero + VIP + Campana + Perfil */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 min-w-0">
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenConnectedPlayers}
              title="Ver jugadores conectados en tiempo real"
              className="min-h-[32px] sm:min-h-[36px] px-1.5 sm:px-3 py-1 rounded-full bg-[#16231C] hover:bg-[#1C2D24] border border-emerald-500/45 text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
              <span className="hidden md:inline">Conectados</span>
              <span className="px-1 sm:px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-[#6EE7B7] font-mono-tabular font-bold text-[10px] sm:text-[11px] leading-none">
                {onlinePlayersCount}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenPlayerSearch}
              aria-label="Buscar jugadores"
              title="Buscar jugador por Gamer Tag o ID de COD Mobile"
              className="w-8 h-8 sm:w-[36px] sm:h-[36px] rounded-full bg-[#181C23] hover:bg-[#212733] border border-[#2B313C] hover:border-[#E2A43B]/60 flex items-center justify-center text-[#E5E7EB] hover:text-[#E2A43B] transition-colors shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>
          </div>

          <PWAInstallButton />

          {onUpdateApp && (
            <button
              type="button"
              onClick={onUpdateApp}
              disabled={isUpdatingApp}
              aria-label={
                hasAppUpdate
                  ? 'Nueva versión disponible: actualizar app y limpiar caché'
                  : 'Actualizar app y limpiar caché'
              }
              title={
                hasAppUpdate
                  ? 'Nueva versión detectada · Toca para actualizar y limpiar cachés'
                  : 'Actualizar app y limpiar cachés viejas'
              }
              className={`relative min-h-[32px] sm:min-h-[36px] rounded-full border flex items-center justify-center gap-1 transition-colors shrink-0 cursor-pointer disabled:opacity-60 ${
                hasAppUpdate
                  ? 'px-2 sm:px-2.5 bg-[#211B10] hover:bg-[#2C2314] border-[#E2A43B]/65 text-[#FDE68A]'
                  : 'w-8 sm:w-[36px] bg-[#181C23] hover:bg-[#212733] border-[#2B313C] text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${
                  isUpdatingApp ? 'animate-spin text-[#E2A43B]' : ''
                }`}
                aria-hidden="true"
              />
              {hasAppUpdate && (
                <>
                  <span className="hidden md:inline text-[11px] font-semibold">
                    {isUpdatingApp ? 'Actualizando...' : 'Actualizar'}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FBBF24] animate-pulse md:hidden" />
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenEconomy('wallet')}
            className="min-h-[32px] sm:min-h-[36px] px-1.5 sm:px-3.5 py-1 rounded-full bg-gradient-to-r from-[#0F2418] via-[#153322] to-[#0F2418] hover:from-[#153322] hover:to-[#1B422C] border border-[#22C55E]/70 shadow-[0_0_12px_rgba(34,197,94,0.2)] flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={
              isFounderAccount
                ? 'Monedero Link Coins · Saldo Ilimitado (Fundador)'
                : 'Abrir Monedero de Link Coins'
            }
          >
            <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
            {isFounderAccount ? (
              <span className="text-[11px] sm:text-xs font-bold font-mono-tabular text-[#4ADE80]">
                ∞ <span className="hidden sm:inline">Ilimitado</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold">
                <span className="font-mono-tabular text-[#4ADE80]">
                  {profile.linkCoins.toLocaleString('es-ES')}
                  <span className="hidden min-[380px]:inline"> LC</span>
                </span>
                <span className="hidden sm:inline text-[#FDE68A] font-semibold">
                  · Monedero
                </span>
              </span>
            )}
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
            className={`min-h-[32px] sm:min-h-[36px] px-1.5 sm:px-3.5 py-1 rounded-xl text-[10px] sm:text-xs font-bold inline-flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              isFounderAccount
                ? 'bg-[#211B10] hover:bg-[#2B2314] border-[#FACC15]/60 text-[#FACC15]'
                : isVipActive
                ? 'bg-[#10261A] hover:bg-[#163323] border-[#22C55E]/55 text-[#4ADE80]'
                : 'bg-[#FACC15] hover:bg-[#EAB308] border-[#FACC15] text-[#0B0D10]'
            }`}
          >
            {isFounderAccount ? (
              <>
                <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Fundador</span>
              </>
            ) : isVipActive ? (
              <>
                <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">VIP Activo</span>
              </>
            ) : (
              <>
                <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>VIP</span>
                <span className="hidden min-[420px]:inline">$5</span>
                <span className="hidden sm:inline">/mes</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('privados')}
            aria-label={
              unreadPrivateMessagesCount > 0
                ? `Mensajes Privados (${unreadPrivateMessagesCount} sin leer)`
                : 'Mensajes Privados (1 a 1)'
            }
            title="Mensajes Privados (1 a 1)"
            className={`relative w-8 h-8 sm:min-w-[38px] sm:min-h-[38px] px-1.5 sm:px-2 rounded-xl border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              activeNav === 'privados'
                ? 'bg-[#1D2432] border-[#3B82F6]/70 text-[#60A5FA]'
                : 'bg-[#181C23] hover:bg-[#1F242E] border-[#2B313C] text-[#E5E7EB] hover:text-[#60A5FA]'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            {unreadPrivateMessagesCount > 0 && (
              <span
                aria-label={`${unreadPrivateMessagesCount} mensajes privados sin leer`}
                className="absolute -top-1 -right-1 sm:-top-1.5 sm:-right-1.5 min-w-[16px] h-[16px] sm:min-w-[18px] sm:h-[18px] px-1 rounded-full bg-[#EF4444] text-[#FFFFFF] text-[9px] sm:text-[10px] font-bold font-mono-tabular flex items-center justify-center shadow-[0_0_8px_rgba(239,68,68,0.85)] ring-2 ring-[#0E1116]"
              >
                {unreadPrivateMessagesCount > 99
                  ? '99+'
                  : unreadPrivateMessagesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={
              unreadNotificationsCount > 0
                ? `Notificaciones (${unreadNotificationsCount} sin leer)`
                : 'Notificaciones'
            }
            title="Centro de Notificaciones"
            className="relative w-8 h-8 sm:min-w-[38px] sm:min-h-[38px] px-1.5 sm:px-2 rounded-xl bg-[#181C23] hover:bg-[#1F242E] border border-[#2B313C] flex items-center justify-center text-[#E5E7EB] hover:text-[#FBBF24] transition-colors shrink-0 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            {unreadNotificationsCount > 0 && (
              <span
                aria-label={`${unreadNotificationsCount} alertas sin leer`}
                className="absolute -top-1 -right-1 sm:-top-1.5 sm:-right-1.5 min-w-[16px] h-[16px] sm:min-w-[18px] sm:h-[18px] px-1 rounded-full bg-[#EF4444] text-[#FFFFFF] text-[9px] sm:text-[10px] font-bold font-mono-tabular flex items-center justify-center shadow-[0_0_8px_rgba(239,68,68,0.85)] ring-2 ring-[#0E1116]"
              >
                {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
              </span>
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
              vipExpiresAt={profile.vipExpiresAt}
              isFounder={isFounderAccount}
              founderFrameStyle={profile.founderFrameStyle}
              gender={profile.gender}
              size="sm"
            />
          </button>
        </div>
      </div>
    </header>
  );
};
