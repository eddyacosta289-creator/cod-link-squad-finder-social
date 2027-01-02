import React from 'react';
import {
  Award,
  Check,
  Search,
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

interface FriendRequestsModalProps {
  requests: OtherPlayerProfile[];
  busyPlayerId?: string | null;
  onAcceptRequest: (playerId: string) => void;
  onRejectRequest: (playerId: string) => void;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onGoToFriends: () => void;
  onOpenPlayerSearch?: () => void;
  onClose: () => void;
}

export const FriendRequestsModal: React.FC<FriendRequestsModalProps> = ({
  requests,
  busyPlayerId,
  onAcceptRequest,
  onRejectRequest,
  onVisitPlayer,
  onGoToFriends,
  onOpenPlayerSearch,
  onClose,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const scrollRef = useModalScrollReset<HTMLDivElement>(true, requests.length);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="friend-requests-modal-title"
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-[#14171C] border-t sm:border border-[#E2A43B]/35 rounded-t-3xl sm:rounded-2xl max-h-[88dvh] flex flex-col overflow-hidden shadow-[0_-12px_40px_rgba(0,0,0,0.65)]">
        <div className="p-5 sm:p-6 pb-4 border-b border-[#222731] shrink-0">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#FBBF24]">
                <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Refugio · Red táctica</span>
              </div>
              <h2
                id="friend-requests-modal-title"
                className="mt-1 font-display text-2xl font-bold text-[#F1F3F5] flex items-center gap-2 flex-wrap"
              >
                <span>Solicitudes de amistad</span>
                <span className="min-w-[24px] h-[24px] px-2 rounded-full bg-[#FACC15] text-[#0B0D10] text-xs font-extrabold font-mono-tabular inline-flex items-center justify-center leading-none">
                  {requests.length}
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Acepta o rechaza tus solicitudes pendientes al instante.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar solicitudes de amistad"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          {requests.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-2xl bg-[#0F1216] border border-[#222731] space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#161B23] border border-[#2A313E] mx-auto flex items-center justify-center text-[#E2A43B]">
                <UserPlus className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#F1F3F5]">
                  No tienes solicitudes de amistad pendientes
                </p>
                <p className="text-xs text-[#9CA3AF] max-w-xs mx-auto leading-relaxed">
                  Cuando otro operador te envíe una solicitud en COD LINK, aparecerá aquí con acceso directo para responder.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToFriends();
                  }}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2E3645] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-[#00E5FF]" aria-hidden="true" />
                  <span>Ver mis amigos</span>
                </button>
                {onOpenPlayerSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPlayerSearch();
                    }}
                    className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Buscar operadores</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            requests.map((reqPlayer) => {
              const rank = getRankById(reqPlayer.equippedRankId);
              const isBusy = busyPlayerId === reqPlayer.id;
              return (
                <div
                  key={reqPlayer.id}
                  className="p-3.5 rounded-2xl bg-[#0F1216] border border-[#E2A43B]/35 space-y-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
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
                          isVerifiedCreator: Boolean(reqPlayer.isVerifiedCreator),
                          gender: reqPlayer.gender,
                        })
                      }
                      aria-label={`Ver foto de ${reqPlayer.gamerTag}`}
                      className="relative shrink-0 rounded-xl cursor-zoom-in"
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
                        size="md"
                      />
                      <span
                        title={reqPlayer.isOnline ? 'En línea' : 'Desconectado'}
                        className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-[#0F1216] ${
                          reqPlayer.isOnline
                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                            : 'bg-[#6B7280]'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onVisitPlayer(reqPlayer);
                      }}
                      className="min-w-0 text-left cursor-pointer group flex-1"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-[#F1F3F5] group-hover:text-[#E2A43B] transition-colors truncate">
                          {reqPlayer.gamerTag}
                        </span>
                        <RankEmblem rank={rank} size="xs" />
                        {reqPlayer.isFounder && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                            <Award className="w-2.5 h-2.5" aria-hidden="true" />
                            {FOUNDER_BADGE_LABEL}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#9CA3AF] truncate">
                        <span
                          className={
                            reqPlayer.isOnline
                              ? 'text-[#34D399] font-medium'
                              : 'text-[#9CA3AF]'
                          }
                        >
                          {reqPlayer.isOnline ? 'En línea' : 'Desconectado'}
                        </span>{' '}
                        · {reqPlayer.role} · {rank.name}
                      </p>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#1C212B]">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onAcceptRequest(reqPlayer.id)}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Aceptar</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRejectRequest(reqPlayer.id)}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-[#1A2029] hover:bg-[#232A36] border border-[#2E3645] text-[#E5E7EB] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Rechazar</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-[#222731] bg-[#101318] shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToFriends();
            }}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2E3645] text-xs font-semibold text-[#F1F3F5] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Users className="w-4 h-4 text-[#00E5FF]" aria-hidden="true" />
            <span>Ir a pestaña Amigos</span>
          </button>
        </div>
      </div>
    </div>
  );
};
