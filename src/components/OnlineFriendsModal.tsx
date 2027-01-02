import React, { useState } from 'react';
import {
  Award,
  Ban,
  Check,
  Gift,
  MessageCircle,
  Settings2,
  ShieldOff,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import { getRankById } from '../data/ranks';
import { FOUNDER_BADGE_LABEL, isVipActive } from '../services/sessionService';
import { OtherPlayerProfile } from '../types/codlink';
import { useModalScrollReset } from '../utils/scroll';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';

interface OnlineFriendsModalProps {
  friends: OtherPlayerProfile[];
  incomingPendingPlayers?: OtherPlayerProfile[];
  blockedPlayers: OtherPlayerProfile[];
  busyPlayerId?: string | null;
  onAcceptFriendRequest?: (playerId: string) => void;
  onRejectFriendRequest?: (playerId: string) => void;
  onOpenChat: (player: OtherPlayerProfile) => void;
  onOpenSendGift: (player: OtherPlayerProfile) => void;
  onRemoveFriend: (playerId: string) => void;
  onBlockPlayer: (playerId: string) => void;
  onUnblockPlayer: (playerId: string) => void;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onClose: () => void;
}

export const OnlineFriendsModal: React.FC<OnlineFriendsModalProps> = ({
  friends,
  incomingPendingPlayers = [],
  blockedPlayers,
  busyPlayerId,
  onAcceptFriendRequest,
  onRejectFriendRequest,
  onOpenChat,
  onOpenSendGift,
  onRemoveFriend,
  onBlockPlayer,
  onUnblockPlayer,
  onVisitPlayer,
  onClose,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const scrollRef = useModalScrollReset<HTMLDivElement>(true);
  const [managingId, setManagingId] = useState<string | null>(null);
  const [showBlocked, setShowBlocked] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="online-friends-title"
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-xl bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[#222731]">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Amistades en tiempo real</span>
              </div>
              <h2
                id="online-friends-title"
                className="mt-1 font-display text-2xl font-bold text-[#F1F3F5] flex items-center gap-2"
              >
                <span>Amigos conectados</span>
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono-tabular text-[#6EE7B7]">
                  {friends.length}
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Solo tus amigos aceptados que están activos ahora mismo en COD LINK.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar amigos conectados"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          {incomingPendingPlayers.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#161922] border border-[#E2A43B]/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Solicitudes pendientes recibidas</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#E2A43B]/20 text-[#FBBF24] text-[10px] font-mono-tabular font-bold">
                  {incomingPendingPlayers.length}
                </span>
              </div>
              <div className="space-y-2">
                {incomingPendingPlayers.map((reqPlayer) => {
                  const isBusy = busyPlayerId === reqPlayer.id;
                  return (
                    <div
                      key={reqPlayer.id}
                      className="p-2.5 rounded-xl bg-[#0F1216] border border-[#242A35] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            openPhotoViewer({
                              imageUrl: reqPlayer.avatarUrl,
                              gamerTag: reqPlayer.gamerTag,
                              role: reqPlayer.role,
                              isVip: isVipActive(
                                reqPlayer.isVip,
                                reqPlayer.vipExpiresAt,
                                reqPlayer.isFounder
                              ),
                              isFounder: Boolean(reqPlayer.isFounder),
                              isVerifiedCreator: Boolean(
                                reqPlayer.isVerifiedCreator
                              ),
                              gender: reqPlayer.gender,
                            })
                          }
                          aria-label={`Ver foto de ${reqPlayer.gamerTag}`}
                          className="shrink-0 rounded-xl cursor-zoom-in"
                        >
                          <OperatorAvatar
                            src={reqPlayer.avatarUrl}
                            alt={reqPlayer.gamerTag}
                            isVip={isVipActive(
                              reqPlayer.isVip,
                              reqPlayer.vipExpiresAt,
                              reqPlayer.isFounder
                            )}
                            vipExpiresAt={reqPlayer.vipExpiresAt}
                            gender={reqPlayer.gender}
                            isFounder={Boolean(reqPlayer.isFounder)}
                            founderFrameStyle={reqPlayer.founderFrameStyle}
                            size="sm"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onVisitPlayer(reqPlayer);
                          }}
                          className="min-w-0 text-left cursor-pointer group"
                        >
                          <p className="text-xs font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] truncate">
                            {reqPlayer.gamerTag}
                          </p>
                          <p className="text-[11px] text-[#9CA3AF]">
                            {reqPlayer.role} · {reqPlayer.isOnline ? 'En línea' : 'Desconectado'}
                          </p>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onAcceptFriendRequest?.(reqPlayer.id)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Aceptar</span>
                        </button>
                        {onRejectFriendRequest && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onRejectFriendRequest(reqPlayer.id)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1A2029] hover:bg-[#232A36] border border-[#2E3645] text-xs font-medium text-[#D1D5DB] cursor-pointer disabled:opacity-50"
                          >
                            Rechazar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {friends.length === 0 ? (
            <div className="py-10 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#0F1216] border border-[#222731] mx-auto flex items-center justify-center text-[#6B7280]">
                <Users className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-[#E5E7EB]">
                Ningún amigo conectado en este momento
              </p>
              <p className="text-xs text-[#8B93A1] max-w-xs mx-auto leading-relaxed">
                Cuando tus amigos aceptados se conecten, aparecerán aquí con acceso directo para chatear o enviarles un regalo.
              </p>
            </div>
          ) : (
            friends.map((friend) => {
              const rank = getRankById(friend.equippedRankId);
              const isManaging = managingId === friend.id;
              const isBusy = busyPlayerId === friend.id;

              return (
                <div
                  key={friend.id}
                  className="p-3.5 rounded-2xl bg-[#0F1216] border border-[#232934] space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          openPhotoViewer({
                            imageUrl: friend.avatarUrl,
                            gamerTag: friend.gamerTag,
                            role: friend.role,
                            isVip: isVipActive(
                              friend.isVip,
                              friend.vipExpiresAt,
                              friend.isFounder
                            ),
                            isFounder: Boolean(friend.isFounder),
                            isVerifiedCreator: Boolean(
                              friend.isVerifiedCreator
                            ),
                            gender: friend.gender,
                          })
                        }
                        aria-label={`Ver foto de ${friend.gamerTag}`}
                        className="relative shrink-0 rounded-xl cursor-zoom-in"
                      >
                        <OperatorAvatar
                          src={friend.avatarUrl}
                          alt={friend.gamerTag}
                          isVip={isVipActive(
                            friend.isVip,
                            friend.vipExpiresAt,
                            friend.isFounder
                          )}
                          vipExpiresAt={friend.vipExpiresAt}
                          gender={friend.gender}
                          isFounder={Boolean(friend.isFounder)}
                          founderFrameStyle={friend.founderFrameStyle}
                          size="md"
                        />
                        <span
                          title="Amigo en línea"
                          className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 ring-2 ring-[#0F1216] shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onVisitPlayer(friend);
                        }}
                        className="min-w-0 text-left cursor-pointer group flex-1"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] transition-colors truncate">
                            {friend.gamerTag}
                          </span>
                          <RankEmblem rank={rank} size="xs" />
                          {friend.isFounder && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                              <Award className="w-2.5 h-2.5" aria-hidden="true" />
                              {FOUNDER_BADGE_LABEL}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#9CA3AF] truncate">
                          <span className="text-[#34D399] font-medium">
                            En línea
                          </span>{' '}
                          · {friend.role} · {rank.name}
                        </p>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#1C212B]">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        onClose();
                        onOpenChat(friend);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Chatear</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        onClose();
                        onOpenSendGift(friend);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1C1811] hover:bg-[#272116] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Enviar regalo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setManagingId((prev) =>
                          prev === friend.id ? null : friend.id
                        )
                      }
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ml-auto ${
                        isManaging
                          ? 'bg-[#222834] border-[#3B4456] text-[#F1F3F5]'
                          : 'bg-[#171B22] hover:bg-[#1E242E] border-[#29313F] text-[#D1D5DB]'
                      }`}
                    >
                      <Settings2 className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                      <span>Gestionar amistad</span>
                    </button>
                  </div>

                  {isManaging && (
                    <div className="p-2.5 rounded-xl bg-[#13171E] border border-[#252B36] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#9CA3AF]">
                        Opciones de amistad con {friend.gamerTag}:
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onRemoveFriend(friend.id)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1A2029] hover:bg-[#232A36] border border-[#2E3645] text-[11px] font-semibold text-[#E5E7EB] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <UserMinus className="w-3.5 h-3.5 text-[#E2A43B]" />
                          <span>Quitar amigo</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onBlockPlayer(friend.id)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1E1517] hover:bg-[#2B1C20] border border-[#4A252B] text-[11px] font-semibold text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Bloquear</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {blockedPlayers.length > 0 && (
          <div className="px-5 py-3 border-t border-[#222731] bg-[#101318] space-y-2">
            <button
              type="button"
              onClick={() => setShowBlocked((v) => !v)}
              className="text-xs font-medium text-[#9CA3AF] hover:text-[#F1F3F5] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldOff className="w-3.5 h-3.5 text-[#FCA5A5]" />
              <span>
                {showBlocked
                  ? `Ocultar bloqueados (${blockedPlayers.length})`
                  : `Usuarios bloqueados (${blockedPlayers.length})`}
              </span>
            </button>

            {showBlocked && (
              <div className="space-y-1.5 max-h-32 overflow-y-auto pt-1">
                {blockedPlayers.map((bp) => (
                  <div
                    key={bp.id}
                    className="px-3 py-2 rounded-xl bg-[#14171C] border border-[#242934] flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-[#D1D5DB] truncate">
                      {bp.gamerTag}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUnblockPlayer(bp.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#1B2029] hover:bg-[#242B37] text-[#E2A43B] font-semibold cursor-pointer"
                    >
                      Desbloquear
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
