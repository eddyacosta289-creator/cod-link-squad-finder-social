import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Coins,
  Crown,
  Globe,
  LogOut,
  Megaphone,
  Menu,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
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
  wheelFreeRemaining?: number;
  wheelExtraTickets?: number;
  hasAppUpdate?: boolean;
  isUpdatingApp?: boolean;
  onUpdateApp?: () => void;
  onNavigate: (dest: NavDestination) => void;
  onOpenEconomy: (focus?: 'coins' | 'vip' | 'wallet' | 'send' | 'history') => void;
  onOpenNotifications: () => void;
  onOpenConnectedPlayers: () => void;
  onOpenPlayerSearch: () => void;
  onOpenWheel?: () => void;
  onOpenTutorial?: () => void;
  onOpenSettings?: () => void;
  onRequestSignOut?: () => void;
  onRequestDeleteAccount?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  profile,
  activeNav,
  unreadNotificationsCount,
  unreadPrivateMessagesCount = 0,
  pendingFriendRequestsCount = 0,
  pendingPurchaseRequestsCount = 0,
  onlinePlayersCount,
  wheelFreeRemaining = 0,
  wheelExtraTickets = 0,
  hasAppUpdate = false,
  isUpdatingApp = false,
  onUpdateApp,
  onNavigate,
  onOpenEconomy,
  onOpenNotifications,
  onOpenConnectedPlayers,
  onOpenPlayerSearch,
  onOpenWheel,
  onOpenTutorial,
  onOpenSettings,
  onRequestSignOut,
  onRequestDeleteAccount,
}) => {
  const { lang, setLang, t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const isFounderAccount = isStrictFounderAccount(profile);
  const totalWheelTickets =
    Math.max(0, wheelFreeRemaining) + Math.max(0, wheelExtraTickets);

  const baseNavItems: { id: NavDestination; label: string }[] = [
    { id: 'feed', label: t('navFeed') },
    { id: 'armeria', label: t('navArmeria') },
    { id: 'escuadra', label: t('navEscuadra') },
    { id: 'privados', label: t('navPrivados') },
    { id: 'creadores', label: t('navCreadores') },
    { id: 'anuncios', label: t('navAnuncios') },
    { id: 'refugio', label: t('navRefugio') },
  ];
  const navItems: { id: NavDestination; label: string }[] = isFounderAccount
    ? [...baseNavItems, { id: 'founder', label: t('navFounder') }]
    : baseNavItems;

  const isVipActive =
    checkVipActive(profile.isVip, profile.vipExpiresAt, isFounderAccount) &&
    !isFounderAccount;

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const getNavBadgeCount = (dest: NavDestination): number => {
    if (dest === 'privados') return unreadPrivateMessagesCount;
    if (dest === 'refugio') return pendingFriendRequestsCount;
    if (dest === 'founder' && isFounderAccount) {
      return pendingPurchaseRequestsCount;
    }
    return 0;
  };

  return (
    <header className="sticky top-0 z-[90] h-[54px] w-full max-w-full bg-[#0E1116]/95 backdrop-blur-md border-b border-[#222730]">
      <div className="w-full max-w-7xl mx-auto h-full px-2 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
        {/* Zone 1 (Left): Logo Oficial COD LINK + Menú Hamburguesa (≡) a la derecha inmediata */}
        <div ref={menuRef} className="relative flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onNavigate('feed');
            }}
            className="inline-flex items-center gap-1.5 sm:gap-2.5 font-display text-base sm:text-xl font-bold tracking-wider text-[#F1F3F5] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2A43B] rounded-xl pr-0.5"
          >
            <CodLinkLogo size="sm" shape="rounded" />
            <span className="hidden min-[460px]:inline">COD LINK</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={t('openMenuAria')}
            aria-expanded={menuOpen}
            className={`w-8 h-8 sm:w-[34px] sm:h-[34px] rounded-xl border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              menuOpen ||
              activeNav === 'creadores' ||
              activeNav === 'anuncios' ||
              activeNav === 'founder'
                ? 'bg-[#1D2B44] border-[#3B82F6]/70 text-[#93C5FD]'
                : 'bg-[#181C23] hover:bg-[#1F242E] border-[#2B313C] text-[#E5E7EB]'
            }`}
          >
            {menuOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {menuOpen && (
            <div className="absolute left-0 top-full mt-2 w-64 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-72px)] overflow-y-auto rounded-2xl bg-[#11151B] border border-[#2C3442] shadow-2xl p-2 z-[110] space-y-1">
              <div className="flex items-center justify-between gap-2 px-2.5 pt-1 pb-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#8B93A1]">
                  {t('menuTitle')}
                </p>
                <div
                  role="group"
                  aria-label={t('languageLabel')}
                  className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0B0D10] border border-[#242B37]"
                >
                  <Globe
                    className="w-3 h-3 text-[#8B93A1] mx-1 shrink-0"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={() => setLang('es')}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                      lang === 'es'
                        ? 'bg-[#E2A43B] text-[#0B0D10]'
                        : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                    }`}
                  >
                    ES
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                      lang === 'en'
                        ? 'bg-[#E2A43B] text-[#0B0D10]'
                        : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate('creadores');
                }}
                className={`w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 cursor-pointer ${
                  activeNav === 'creadores'
                    ? 'bg-[#18293D] text-[#7DD3FC]'
                    : 'text-[#E5E7EB] hover:bg-[#1A2029]'
                }`}
              >
                <Video className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
                <span>{t('creatorsEvents')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate('anuncios');
                }}
                className={`w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 cursor-pointer ${
                  activeNav === 'anuncios'
                    ? 'bg-[#18293D] text-[#7DD3FC]'
                    : 'text-[#E5E7EB] hover:bg-[#1A2029]'
                }`}
              >
                <Megaphone className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
                <span>{t('officialAnnouncements')}</span>
              </button>

              {onOpenWheel && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenWheel();
                  }}
                  className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 text-[#FDE68A] hover:bg-[#231C0F] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
                    <span>{t('freeWheelMenu')}</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#FACC15]/20 text-[#FACC15] font-mono-tabular font-bold text-[10px]">
                    {totalWheelTickets}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenEconomy('wallet');
                }}
                className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 text-[#6EE7B7] hover:bg-[#112319] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Coins className="w-4 h-4 text-[#4ADE80] shrink-0" aria-hidden="true" />
                  <span>{t('myWallet')}</span>
                </span>
                <span className="font-mono-tabular font-bold text-[11px]">
                  {isFounderAccount
                    ? '∞'
                    : `${profile.linkCoins.toLocaleString(
                        lang === 'en' ? 'en-US' : 'es-ES'
                      )} LC`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenEconomy('vip');
                }}
                className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-[#FDE68A] hover:bg-[#1F1A10] cursor-pointer"
              >
                <Crown className="w-4 h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
                <span>
                  {isVipActive ? t('vipBenefitsActive') : t('vipPlanPrice')}
                </span>
              </button>

              {onOpenTutorial && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenTutorial();
                  }}
                  className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-[#CBD5E1] hover:bg-[#1A2029] cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
                  <span>{t('guideTutorial')}</span>
                </button>
              )}

              {onUpdateApp && (
                <button
                  type="button"
                  disabled={isUpdatingApp}
                  onClick={() => {
                    setMenuOpen(false);
                    onUpdateApp();
                  }}
                  className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-[#CBD5E1] hover:bg-[#1A2029] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-4 h-4 shrink-0 ${isUpdatingApp ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {hasAppUpdate ? t('updateNewVersion') : t('updateApp')}
                  </span>
                </button>
              )}

              {isFounderAccount && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate('founder');
                  }}
                  className={`w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer border border-[#E2A43B]/35 ${
                    activeNav === 'founder'
                      ? 'bg-[#2A2010] text-[#FDE68A]'
                      : 'bg-[#1A150D] text-[#FBBF24] hover:bg-[#241C10]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('navFounder')}</span>
                  </span>
                  {pendingPurchaseRequestsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-bold font-mono-tabular">
                      {pendingPurchaseRequestsCount}
                    </span>
                  )}
                </button>
              )}

              <div className="my-1 border-t border-[#222834]" />

              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-[#E5E7EB] hover:bg-[#1A2029] cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-[#E2A43B] shrink-0" aria-hidden="true" />
                  <span>{t('settingsLabel')}</span>
                </button>
              )}

              {onRequestSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onRequestSignOut();
                  }}
                  className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-[#FCA5A5] hover:bg-[#241618] cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('signOutLabel')}</span>
                </button>
              )}

              {onRequestDeleteAccount && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onRequestDeleteAccount();
                  }}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-2.5 text-[#F87171]/90 hover:text-[#FCA5A5] hover:bg-[#241214] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('deleteAccountLabel')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Zone 2: Desktop Single-Line Navigation */}
        <nav
          aria-label={t('mainNavAria')}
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

        {/* Zone 3 (Right): Ruleta + Conectados + Lupa + PWA + Actualizar + LC + VIP + Campana + Avatar */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 min-w-0">
          {onOpenWheel && (
            <button
              type="button"
              onClick={onOpenWheel}
              title={`${t('wheelShort')} · ${totalWheelTickets} ticket(s) · 19:00`}
              aria-label={`${t('wheelShort')} (${totalWheelTickets})`}
              className="relative min-h-[32px] sm:min-h-[36px] px-2 sm:px-2.5 py-1 rounded-full bg-gradient-to-r from-[#2B1F09] via-[#3A280A] to-[#2B1F09] hover:brightness-110 border border-[#FACC15]/70 text-[#FDE68A] text-[10px] sm:text-xs font-bold inline-flex items-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_0_12px_rgba(250,204,21,0.18)]"
            >
              <Sparkles
                className="w-3.5 h-3.5 text-[#FACC15] shrink-0"
                aria-hidden="true"
              />
              <span className="hidden min-[380px]:inline">
                {t('wheelShort')}
              </span>
              <span className="hidden md:inline">{t('wheelFree')}</span>
              {totalWheelTickets > 0 && (
                <span className="px-1 py-0.5 rounded-full bg-[#FACC15] text-[#0B0D10] font-mono-tabular font-extrabold text-[9px] leading-none">
                  {totalWheelTickets}
                </span>
              )}
            </button>
          )}

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenConnectedPlayers}
              title={t('connectedTitle')}
              className="min-h-[32px] sm:min-h-[36px] px-1.5 sm:px-2.5 py-1 rounded-full bg-[#16231C] hover:bg-[#1C2D24] border border-emerald-500/45 text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
              <span className="hidden xl:inline">{t('connectedLabel')}</span>
              <span className="px-1 py-0.5 rounded-md bg-emerald-500/20 text-[#6EE7B7] font-mono-tabular font-bold text-[10px] sm:text-[11px] leading-none">
                {onlinePlayersCount}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenPlayerSearch}
              aria-label={t('searchPlayersAria')}
              title={t('searchPlayersTitle')}
              className="w-8 h-8 sm:w-[34px] sm:h-[34px] rounded-full bg-[#181C23] hover:bg-[#212733] border border-[#2B313C] hover:border-[#E2A43B]/60 flex items-center justify-center text-[#E5E7EB] hover:text-[#E2A43B] transition-colors shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="hidden sm:inline-flex shrink-0">
            <PWAInstallButton />
          </div>

          {onUpdateApp && (
            <button
              type="button"
              onClick={onUpdateApp}
              disabled={isUpdatingApp}
              aria-label={t('updateApp')}
              title={t('updateApp')}
              className={`relative hidden sm:flex min-h-[34px] rounded-full border items-center justify-center gap-1 transition-colors shrink-0 cursor-pointer disabled:opacity-60 ${
                hasAppUpdate
                  ? 'px-2.5 bg-[#211B10] hover:bg-[#2C2314] border-[#E2A43B]/65 text-[#FDE68A]'
                  : 'w-[34px] bg-[#181C23] hover:bg-[#212733] border-[#2B313C] text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${
                  isUpdatingApp ? 'animate-spin text-[#E2A43B]' : ''
                }`}
                aria-hidden="true"
              />
              {hasAppUpdate && (
                <span className="hidden md:inline text-[11px] font-semibold">
                  {isUpdatingApp ? t('updating') : t('updateApp')}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenEconomy('wallet')}
            className="hidden min-[430px]:flex min-h-[32px] sm:min-h-[36px] px-2 sm:px-3 py-1 rounded-full bg-gradient-to-r from-[#0F2418] via-[#153322] to-[#0F2418] hover:from-[#153322] hover:to-[#1B422C] border border-[#22C55E]/70 shadow-[0_0_12px_rgba(34,197,94,0.2)] items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={t('myWallet')}
          >
            <Coins
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FACC15] shrink-0"
              aria-hidden="true"
            />
            {isFounderAccount ? (
              <span className="text-[11px] sm:text-xs font-bold font-mono-tabular text-[#4ADE80]">
                ∞ <span className="hidden xl:inline">{t('unlimitedShort')}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold">
                <span className="font-mono-tabular text-[#4ADE80]">
                  {profile.linkCoins.toLocaleString(
                    lang === 'en' ? 'en-US' : 'es-ES'
                  )}
                  <span className="hidden sm:inline"> LC</span>
                </span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenEconomy('vip')}
            title={isVipActive ? t('vipBenefitsActive') : t('vipPlanPrice')}
            className={`hidden md:inline-flex min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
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
                <span>{t('founderBadge')}</span>
              </>
            ) : isVipActive ? (
              <>
                <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>VIP</span>
              </>
            ) : (
              <>
                <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>VIP $5</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={
              unreadNotificationsCount > 0
                ? `${t('notificationsLabel')} (${unreadNotificationsCount})`
                : t('notificationsLabel')
            }
            title={t('notificationsLabel')}
            className="relative w-8 h-8 sm:w-[34px] sm:h-[34px] rounded-xl bg-[#181C23] hover:bg-[#1F242E] border border-[#2B313C] flex items-center justify-center text-[#E5E7EB] hover:text-[#FBBF24] transition-colors shrink-0 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            {unreadNotificationsCount > 0 && (
              <span
                aria-label={`${unreadNotificationsCount}`}
                className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#EF4444] text-[#FFFFFF] text-[9px] font-bold font-mono-tabular flex items-center justify-center shadow-[0_0_8px_rgba(239,68,68,0.85)] ring-2 ring-[#0E1116]"
              >
                {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('refugio')}
            aria-label={t('openRefugioAria')}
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
