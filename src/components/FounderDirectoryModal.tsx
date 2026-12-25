import React, { useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Gift,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { fetchAllProfilesForFounderCreatorManager } from '../services/creatorService';
import { isVipActive } from '../services/sessionService';
import {
  FounderCreatorAccountRecord,
  FounderVipSubscriptionRecord,
  OtherPlayerProfile,
  UserProfile,
} from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';

export type FounderDirectoryMode = 'all_users' | 'vip_active' | 'vip_gifted';

interface FounderDirectoryModalProps {
  open: boolean;
  mode: FounderDirectoryMode;
  profile: UserProfile;
  vipSubscriptions: FounderVipSubscriptionRecord[];
  extraPlayersById: Record<string, OtherPlayerProfile>;
  onVisitPlayer?: (player: OtherPlayerProfile) => void;
  onOpenPrivateChat?: (player: OtherPlayerProfile) => void;
  onOpenSendGift?: (player: OtherPlayerProfile) => void;
  onManageVip?: (target: {
    id: string;
    gamerTag: string;
    avatarUrl: string;
    isVip: boolean;
    vipExpiresAt: string | null;
    gender?: OtherPlayerProfile['gender'];
  }) => void;
  onSwitchMode: (nextMode: FounderDirectoryMode) => void;
  onClose: () => void;
}

function formatExpiryLabel(iso?: string | null): string {
  if (!iso || !iso.trim()) return 'Sin vencimiento';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Sin vencimiento';
  return new Date(ts).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function toOtherPlayerFromRecord(
  user: FounderCreatorAccountRecord,
  fallback?: OtherPlayerProfile
): OtherPlayerProfile {
  if (fallback) {
    return {
      ...fallback,
      id: user.id,
      gamerTag: user.gamerTag || fallback.gamerTag,
      codUid: user.codUid || fallback.codUid,
      avatarUrl: user.avatarUrl || fallback.avatarUrl,
      isVip: user.isVip,
      vipExpiresAt: user.vipExpiresAt ?? fallback.vipExpiresAt,
      isCreator: user.isCreator,
      isVerifiedCreator: user.isVerifiedCreator,
      founderFrameStyle: user.founderFrameStyle ?? fallback.founderFrameStyle,
      isBanned: user.isBanned,
    };
  }
  return {
    id: user.id,
    gamerTag: user.gamerTag || 'Operador',
    codUid: user.codUid || '',
    role: user.role || 'Rusher',
    gender: user.gender ?? null,
    statusText: user.isVip ? 'Suscriptor VIP activo' : 'Operador registrado',
    avatarUrl: user.avatarUrl || '',
    equippedRankId: 'rank-01',
    unlockedRankIds: ['rank-01'],
    xp: 0,
    rankLevel: 1,
    isVip: user.isVip,
    vipExpiresAt: user.vipExpiresAt ?? null,
    isFounder: user.isFounder,
    isCreator: user.isCreator,
    isVerifiedCreator: user.isVerifiedCreator,
    founderFrameStyle: user.founderFrameStyle ?? null,
    isBanned: user.isBanned,
    banReason: user.banReason ?? null,
    bannedAt: user.bannedAt ?? null,
    friendsList: [],
    receivedGifts: [],
    privacy: {
      badges: 'todos',
      rank: 'todos',
      friends: 'todos',
      wall: 'todos',
      gifts: 'todos',
    },
  };
}

function toOtherPlayerFromVip(
  sub: FounderVipSubscriptionRecord,
  fallback?: OtherPlayerProfile
): OtherPlayerProfile {
  if (fallback) {
    return {
      ...fallback,
      isVip: sub.isVip,
      vipExpiresAt: sub.expiresAt ?? fallback.vipExpiresAt,
    };
  }
  return {
    id: sub.userId,
    gamerTag: sub.gamerTag || sub.userId.slice(0, 8),
    codUid: '',
    role: 'Rusher',
    gender: null,
    statusText: sub.isVip ? 'Suscriptor VIP activo' : 'VIP expirado',
    avatarUrl: sub.avatarUrl || '',
    equippedRankId: 'rank-01',
    unlockedRankIds: ['rank-01'],
    xp: 0,
    rankLevel: 1,
    isVip: sub.isVip,
    vipExpiresAt: sub.expiresAt ?? null,
    friendsList: [],
    receivedGifts: [],
    privacy: {
      badges: 'todos',
      rank: 'todos',
      friends: 'todos',
      wall: 'todos',
      gifts: 'todos',
    },
  };
}

export const FounderDirectoryModal: React.FC<FounderDirectoryModalProps> = ({
  open,
  mode,
  profile,
  vipSubscriptions,
  extraPlayersById,
  onVisitPlayer,
  onOpenPrivateChat,
  onOpenSendGift,
  onManageVip,
  onSwitchMode,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState('');
  const [registeredUsers, setRegisteredUsers] = useState<
    FounderCreatorAccountRecord[]
  >([]);
  const [hasLoadedUsers, setHasLoadedUsers] = useState(false);

  const loadAllUsers = async () => {
    setLoadingUsers(true);
    setUsersError('');
    try {
      const res = await fetchAllProfilesForFounderCreatorManager(profile);
      if (res.ok) {
        setRegisteredUsers(res.users);
        setHasLoadedUsers(true);
      } else {
        setUsersError(res.errorMessage || 'No se pudo cargar el listado de operadores.');
      }
    } catch (err) {
      setUsersError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el listado de operadores.'
      );
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && mode === 'all_users' && !hasLoadedUsers && !loadingUsers) {
      loadAllUsers().catch(() => {});
    }
  }, [open, mode, hasLoadedUsers, loadingUsers]);

  const vipSubByUserId = useMemo(() => {
    const map = new Map<string, FounderVipSubscriptionRecord>();
    for (const sub of vipSubscriptions) {
      map.set(sub.userId, sub);
    }
    return map;
  }, [vipSubscriptions]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return registeredUsers.filter((u) => {
      if (!q) return true;
      return (
        u.gamerTag.toLowerCase().includes(q) ||
        (u.codUid || '').toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [registeredUsers, query]);

  const filteredVipSubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vipSubscriptions.filter((sub) => {
      if (mode === 'vip_active' && !sub.isVip) return false;
      if (mode === 'vip_gifted' && !sub.giftedByFounder) return false;
      if (!q) return true;
      const cached = extraPlayersById[sub.userId];
      const name = (sub.gamerTag || cached?.gamerTag || '').toLowerCase();
      const uid = (cached?.codUid || '').toLowerCase();
      return (
        name.includes(q) ||
        uid.includes(q) ||
        sub.userId.toLowerCase().includes(q)
      );
    });
  }, [vipSubscriptions, mode, query, extraPlayersById]);

  if (!open) return null;

  const title =
    mode === 'vip_active'
      ? 'VIP activos'
      : mode === 'vip_gifted'
      ? 'VIP regalados por el Fundador'
      : 'Operadores registrados';

  const activeVipCount = vipSubscriptions.filter((s) => s.isVip).length;
  const giftedVipCount = vipSubscriptions.filter((s) => s.giftedByFounder).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="founder-directory-title"
      className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-black/82 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl bg-[#14171C] border-t sm:border border-[#E2A43B]/45 rounded-t-3xl sm:rounded-2xl max-h-[88dvh] flex flex-col overflow-hidden shadow-[0_0_32px_rgba(0,0,0,0.6)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#222731] space-y-3 shrink-0">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[#FBBF24]">
                {mode === 'vip_active' ? (
                  <Crown className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : mode === 'vip_gifted' ? (
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <h2
                  id="founder-directory-title"
                  className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] truncate"
                >
                  {title}
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                {mode === 'all_users'
                  ? 'Listado real de cuentas en COD LINK con acciones rápidas.'
                  : mode === 'vip_active'
                  ? 'Suscriptores con membresía VIP vigente y origen.'
                  : 'Suscripciones otorgadas directamente por el Director Fundador.'}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {mode === 'all_users' && (
                <button
                  type="button"
                  disabled={loadingUsers}
                  onClick={() => loadAllUsers()}
                  aria-label="Actualizar operadores"
                  className="w-9 h-9 rounded-xl bg-[#1D232D] hover:bg-[#262E3B] border border-[#323B4A] text-[#E2A43B] flex items-center justify-center cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${loadingUsers ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar listado"
                className="w-9 h-9 rounded-xl bg-[#1C212A] hover:bg-[#262D39] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter pills inside modal */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#0D1015] border border-[#222731]">
            <button
              type="button"
              onClick={() => onSwitchMode('all_users')}
              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-bold truncate cursor-pointer transition-colors ${
                mode === 'all_users'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              Usuarios
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('vip_active')}
              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-bold truncate cursor-pointer transition-colors ${
                mode === 'vip_active'
                  ? 'bg-[#15291E] border border-emerald-500/45 text-[#6EE7B7]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              VIP ({activeVipCount})
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('vip_gifted')}
              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-bold truncate cursor-pointer transition-colors ${
                mode === 'vip_gifted'
                  ? 'bg-[#2B2212] border border-[#E2A43B]/55 text-[#FDE68A]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              Regalados ({giftedVipCount})
            </button>
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar por Gamer Tag o ID..."
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
          {mode === 'all_users' ? (
            loadingUsers && registeredUsers.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#9CA3AF]">
                Cargando operadores registrados...
              </div>
            ) : usersError ? (
              <div className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]">
                {usersError}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#9CA3AF]">
                No se encontraron operadores con ese filtro.
              </div>
            ) : (
              filteredUsers.map((user) => {
                const cached = extraPlayersById[user.id];
                const playerObj = toOtherPlayerFromRecord(user, cached);
                const sub = vipSubByUserId.get(user.id);
                const userVipActive = isVipActive(
                  user.isVip,
                  user.vipExpiresAt,
                  Boolean(user.isFounder)
                );
                return (
                  <div
                    key={user.id}
                    className="p-3 rounded-xl bg-[#0E1116] border border-[#222731] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <OperatorAvatar
                        src={user.avatarUrl}
                        alt={user.gamerTag}
                        isVip={userVipActive}
                        vipExpiresAt={user.vipExpiresAt}
                        isFounder={Boolean(user.isFounder)}
                        founderFrameStyle={user.founderFrameStyle}
                        gender={user.gender}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
                            {user.gamerTag}
                          </span>
                          {user.isVerifiedCreator && (
                            <VerifiedCreatorBadge size="xs" />
                          )}
                          {userVipActive && (
                            <span className="px-1.5 py-0.5 rounded bg-[#2B2212] border border-[#E2A43B]/45 text-[9px] font-bold text-[#FDE68A]">
                              VIP{sub?.giftedByFounder ? ' regalado' : ''}
                            </span>
                          )}
                          {user.isBanned && (
                            <span className="px-1.5 py-0.5 rounded bg-[#2B1618] border border-[#EF4444]/45 text-[9px] font-bold text-[#FCA5A5] inline-flex items-center gap-0.5">
                              <ShieldAlert className="w-2.5 h-2.5" aria-hidden="true" />
                              Baneado
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono-tabular text-[#8B93A1] truncate">
                          ID: {user.codUid || 'Sin ID'} · {user.role || 'Operador'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:justify-end shrink-0">
                      {onVisitPlayer && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onVisitPlayer(playerObj);
                          }}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#1A2029] hover:bg-[#242D3B] border border-[#323B4A] text-[11px] font-semibold text-[#F1F3F5] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                          <span>Perfil</span>
                        </button>
                      )}
                      {onOpenPrivateChat && user.id !== profile.id && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenPrivateChat(playerObj);
                          }}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#162235] hover:bg-[#1E2E47] border border-[#3B82F6]/45 text-[11px] font-semibold text-[#93C5FD] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Chat</span>
                        </button>
                      )}
                      {onOpenSendGift && user.id !== profile.id && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenSendGift(playerObj);
                          }}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#261D10] hover:bg-[#332715] border border-[#E2A43B]/45 text-[11px] font-semibold text-[#FDE68A] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Gift className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                          <span>Regalar</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )
          ) : filteredVipSubs.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#9CA3AF]">
              No hay suscripciones en esta categoría.
            </div>
          ) : (
            filteredVipSubs.map((sub) => {
              const cached = extraPlayersById[sub.userId];
              const playerObj = toOtherPlayerFromVip(sub, cached);
              const displayName = playerObj.gamerTag;
              const displayAvatar = playerObj.avatarUrl;
              return (
                <div
                  key={sub.id}
                  className="p-3 rounded-xl bg-[#0E1116] border border-[#222731] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <OperatorAvatar
                      src={displayAvatar}
                      alt={displayName}
                      isVip={sub.isVip}
                      vipExpiresAt={sub.expiresAt}
                      gender={cached?.gender}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
                          {displayName}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                            sub.giftedByFounder
                              ? 'bg-[#2B2212] border-[#E2A43B]/45 text-[#FDE68A]'
                              : 'bg-[#172130] border-[#334155] text-[#CBD5E1]'
                          }`}
                        >
                          {sub.giftedByFounder ? 'Regalado por Fundador' : 'Pagado'}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                            sub.isVip
                              ? 'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]'
                              : 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                          }`}
                        >
                          {sub.isVip ? 'Activo' : 'Expirado'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8B93A1] truncate">
                        Vence: {formatExpiryLabel(sub.expiresAt)}
                        {sub.grantedByEmail ? ` · Por ${sub.grantedByEmail}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:justify-end shrink-0">
                    {onVisitPlayer && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onVisitPlayer(playerObj);
                        }}
                        className="min-h-[32px] px-2.5 rounded-lg bg-[#1A2029] hover:bg-[#242D3B] border border-[#323B4A] text-[11px] font-semibold text-[#F1F3F5] cursor-pointer"
                      >
                        Perfil
                      </button>
                    )}
                    {onOpenPrivateChat && sub.userId !== profile.id && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPrivateChat(playerObj);
                        }}
                        className="min-h-[32px] px-2.5 rounded-lg bg-[#162235] hover:bg-[#1E2E47] border border-[#3B82F6]/45 text-[11px] font-semibold text-[#93C5FD] cursor-pointer"
                      >
                        Chat
                      </button>
                    )}
                    {onManageVip && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onManageVip({
                            id: sub.userId,
                            gamerTag: displayName,
                            avatarUrl: displayAvatar,
                            isVip: sub.isVip,
                            vipExpiresAt: sub.expiresAt ?? null,
                            gender: cached?.gender,
                          });
                        }}
                        className="min-h-[32px] px-2.5 rounded-lg bg-[#261D10] hover:bg-[#332715] border border-[#E2A43B]/45 text-[11px] font-bold text-[#FDE68A] cursor-pointer"
                      >
                        {sub.isVip ? 'Gestionar' : 'Reactivar'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
