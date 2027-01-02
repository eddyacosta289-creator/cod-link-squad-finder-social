import React, { useState } from 'react';
import {
  Award,
  Ban,
  Check,
  Clock,
  Eye,
  Gift,
  MessageCircle,
  Search,
  ShieldOff,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import { getRankById } from '../data/ranks';
import { FOUNDER_BADGE_LABEL } from '../services/sessionService';
import { OtherPlayerProfile } from '../types/codlink';
import { useModalScrollReset } from '../utils/scroll';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';

interface ConnectedPlayersModalProps {
  currentUserId: string;
  players: OtherPlayerProfile[];
  recentPlayers: OtherPlayerProfile[];
  acceptedFriendIds: string[];
  outgoingPendingIds: string[];
  incomingPendingIds: string[];
  blockedPlayers: OtherPlayerProfile[];
  busyPlayerId?: string | null;
  onSendFriendRequest: (playerId: string) => void;
  onAcceptFriendRequest: (playerId: string) => void;
  onOpenPrivateChat: (player: OtherPlayerProfile) => void;
  onOpenSendGift: (player: OtherPlayerProfile) => void;
  onBlockPlayer: (playerId: string) => void;
  onUnblockPlayer: (playerId: string) => void;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onClose: () => void;
}

export const ConnectedPlayersModal: React.FC<ConnectedPlayersModalProps> = ({
  currentUserId,
  players,
  recentPlayers,
  acceptedFriendIds,
  outgoingPendingIds,
  incomingPendingIds,
  blockedPlayers,
  busyPlayerId,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onOpenPrivateChat,
  onOpenSendGift,
  onBlockPlayer,
  onUnblockPlayer,
  onVisitPlayer,
  onClose,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const scrollRef = useModalScrollReset<HTMLDivElement>(true);
  const [query, setQuery] = useState('');
  const [showBlocked, setShowBlocked] = useState(false);

  const cleanQuery = query.trim().toLowerCase();
  const matchesQuery = (p: OtherPlayerProfile) =>
    !cleanQuery ||
    p.gamerTag.toLowerCase().includes(cleanQuery) ||
    p.role.toLowerCase().includes(cleanQuery);

  const dedupedOnline = Array.from(
    new Map(
      players
        .filter((p) => Boolean(p && p.id))
        .map((p) => [p.id, p] as const)
    ).values()
  );
  const onlineIds = new Set(dedupedOnline.map((p) => p.id));
  const dedupedCommunity = Array.from(
    new Map(
      recentPlayers
        .filter((p) => Boolean(p && p.id) && !onlineIds.has(p.id))
        .map((p) => [p.id, p] as const)
    ).values()
  ).sort((a, b) => a.gamerTag.localeCompare(b.gamerTag, 'es'));

  const filteredOnline = dedupedOnline.filter(matchesQuery);
  const filteredRecent = dedupedCommunity.filter(matchesQuery);

  const renderPlayerCard = (player: OtherPlayerProfile, isLiveOnline: boolean) => {
    const rank = getRankById(player.equippedRankId);
    const isSelf = player.id === currentUserId;
    const isFriend = acceptedFriendIds.includes(player.id);
    const isOutgoingPending = outgoingPendingIds.includes(player.id);
    const isIncomingPending = incomingPendingIds.includes(player.id);
    const isBusy = busyPlayerId === player.id;

    return (
      <div
        key={player.id}
        className="p-3.5 rounded-2xl bg-[#0F1216] border border-[#232934] space-y-3"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() =>
                openPhotoViewer({
                  imageUrl: player.avatarUrl,
                  gamerTag: player.gamerTag,
                  role: player.role,
                  isVip: player.isVip,
                  isFounder: Boolean(player.isFounder),
                  isVerifiedCreator: Boolean(player.isVerifiedCreator),
                  gender: player.gender,
                })
              }
              aria-label={`Ver foto de ${player.gamerTag}`}
              className="relative shrink-0 rounded-xl cursor-zoom-in"
            >
              <OperatorAvatar
                src={player.avatarUrl}
                alt={player.gamerTag}
                isVip={player.isVip}
                vipExpiresAt={player.vipExpiresAt}
                isFounder={Boolean(player.isFounder)}
                founderFrameStyle={player.founderFrameStyle}
                gender={player.gender}
                size="md"
                shape="hex"
              />
              <span
                title={isLiveOnline ? 'En línea' : 'Desconectado'}
                className={`absolute -bottom-0.5 -right-0.5 z-30 w-3.5 h-3.5 rounded-full ring-2 ring-[#0F1216] ${
                  isLiveOnline
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                    : 'bg-[#4B5563]'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                if (isSelf) return;
                onClose();
                onVisitPlayer(player);
              }}
              className={`min-w-0 text-left flex-1 ${
                isSelf ? 'cursor-default' : 'cursor-pointer group'
              }`}
            >
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] transition-colors truncate">
                  {player.gamerTag}
                </span>
                {isSelf && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-[#6EE7B7]">
                    Tú
                  </span>
                )}
                <RankEmblem rank={rank} size="xs" />
                {player.isFounder && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                    <Award className="w-2.5 h-2.5" aria-hidden="true" />
                    {FOUNDER_BADGE_LABEL}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#9CA3AF] truncate">
                <span
                  className={
                    isLiveOnline
                      ? 'text-[#34D399] font-medium'
                      : 'text-[#8B93A1]'
                  }
                >
                  {isLiveOnline ? 'En línea' : 'Desconectado'}
                </span>{' '}
                · {player.role} · Rango {rank.order}: {rank.name}
              </p>
            </button>
          </div>
        </div>

        {!isSelf && (
          <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-[#1C212B]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onVisitPlayer(player);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#181D25] hover:bg-[#222936] border border-[#2D3544] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-[#9CA3AF]" aria-hidden="true" />
              <span>Ver perfil</span>
            </button>

            {isFriend ? (
              <span className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#16241D] border border-[#274636] text-xs font-semibold text-[#6EE7B7] inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Amigos</span>
              </span>
            ) : isIncomingPending ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onAcceptFriendRequest(player.id)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Aceptar</span>
              </button>
            ) : isOutgoingPending ? (
              <span className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#191D24] border border-[#2C3340] text-xs font-semibold text-[#E2A43B] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Solicitud enviada</span>
              </span>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onSendFriendRequest(player.id)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Agregar amigo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPrivateChat(player);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#181D25] hover:bg-[#222936] border border-[#2D3544] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
              <span>Chatear</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                onClose();
                onOpenSendGift(player);
              }}
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#1C1811] hover:bg-[#272116] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
              title="Enviar regalo"
            >
              <Gift className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Regalar</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => onBlockPlayer(player.id)}
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#1E1517] hover:bg-[#2B1C20] border border-[#4A252B] text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ml-auto"
              title="Bloquear jugador"
            >
              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="connected-players-title"
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-xl bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[#222731]">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Presencia en tiempo real</span>
              </div>
              <h2
                id="connected-players-title"
                className="mt-1 font-display text-2xl font-bold text-[#F1F3F5] flex items-center gap-2 flex-wrap"
              >
                <span>Comunidad COD LINK</span>
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono-tabular text-[#6EE7B7]">
                  {dedupedOnline.length} en línea
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Conectados ahora primero y luego todos los operadores registrados en la comunidad.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar lista de comunidad"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-3 relative">
            <Search
              className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por Gamer Tag o rol..."
              className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />
          </div>
        </div>

        <div
          ref={scrollRef}
          className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6EE7B7]">
                En línea ahora ({filteredOnline.length})
              </h3>
            </div>
            {filteredOnline.length === 0 ? (
              <div className="py-6 text-center space-y-2 rounded-2xl bg-[#0F1216] border border-[#222731] px-4">
                <Users
                  className="w-5 h-5 text-[#6B7280] mx-auto"
                  aria-hidden="true"
                />
                <p className="text-xs font-semibold text-[#E5E7EB]">
                  {cleanQuery
                    ? 'Sin coincidencias en jugadores en línea'
                    : 'No hay otros operadores conectados en este instante'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOnline.map((player) => renderPlayerCard(player, true))}
              </div>
            )}
          </div>

          {filteredRecent.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between pt-1 border-t border-[#222731]">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">
                  Todos los registrados ({filteredRecent.length})
                </h3>
              </div>
              <div className="space-y-3">
                {filteredRecent.map((player) => renderPlayerCard(player, false))}
              </div>
            </div>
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
                  : `Gestionar bloqueados (${blockedPlayers.length})`}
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
