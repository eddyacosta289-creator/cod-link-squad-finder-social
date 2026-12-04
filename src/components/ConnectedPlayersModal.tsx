import React, { useState } from 'react';
import {
  Award,
  Ban,
  Check,
  Clock,
  Gift,
  Search,
  ShieldOff,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getRankById } from '../data/ranks';
import { FOUNDER_BADGE_LABEL } from '../services/sessionService';
import { OtherPlayerProfile } from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';

interface ConnectedPlayersModalProps {
  players: OtherPlayerProfile[];
  acceptedFriendIds: string[];
  outgoingPendingIds: string[];
  incomingPendingIds: string[];
  blockedPlayers: OtherPlayerProfile[];
  busyPlayerId?: string | null;
  onSendFriendRequest: (playerId: string) => void;
  onAcceptFriendRequest: (playerId: string) => void;
  onOpenSendGift: (player: OtherPlayerProfile) => void;
  onBlockPlayer: (playerId: string) => void;
  onUnblockPlayer: (playerId: string) => void;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onClose: () => void;
}

export const ConnectedPlayersModal: React.FC<ConnectedPlayersModalProps> = ({
  players,
  acceptedFriendIds,
  outgoingPendingIds,
  incomingPendingIds,
  blockedPlayers,
  busyPlayerId,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onOpenSendGift,
  onBlockPlayer,
  onUnblockPlayer,
  onVisitPlayer,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [showBlocked, setShowBlocked] = useState(false);

  const cleanQuery = query.trim().toLowerCase();
  const filteredPlayers = cleanQuery
    ? players.filter(
        (p) =>
          p.gamerTag.toLowerCase().includes(cleanQuery) ||
          p.role.toLowerCase().includes(cleanQuery)
      )
    : players;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="connected-players-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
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
                className="mt-1 font-display text-2xl font-bold text-[#F1F3F5] flex items-center gap-2"
              >
                <span>Conectados</span>
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono-tabular text-[#6EE7B7]">
                  {players.length}
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Operadores en línea con perfil público disponibles para jugar, regalar o agregar.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar lista de conectados"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {players.length > 3 && (
            <div className="mt-3 relative">
              <Search
                className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nombre de usuario o rol..."
                className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1">
          {filteredPlayers.length === 0 ? (
            <div className="py-10 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#0F1216] border border-[#222731] mx-auto flex items-center justify-center text-[#6B7280]">
                <Users className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-[#E5E7EB]">
                {cleanQuery
                  ? 'Sin coincidencias en jugadores conectados'
                  : 'No hay otros jugadores públicos conectados ahora'}
              </p>
              <p className="text-xs text-[#8B93A1] max-w-xs mx-auto leading-relaxed">
                Cuando otros operadores inicien sesión con visibilidad Pública aparecerán aquí automáticamente en tiempo real.
              </p>
            </div>
          ) : (
            filteredPlayers.map((player) => {
              const rank = getRankById(player.equippedRankId);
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
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onVisitPlayer(player);
                      }}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                    >
                      <div className="relative shrink-0">
                        <OperatorAvatar
                          src={player.avatarUrl}
                          alt={player.gamerTag}
                          isVip={player.isVip}
                          isFounder={Boolean(player.isFounder)}
                          size="md"
                        />
                        <span
                          title="En línea"
                          className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 ring-2 ring-[#0F1216] shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] transition-colors truncate">
                            {player.gamerTag}
                          </span>
                          <RankEmblem rank={rank} size="xs" />
                          {player.isFounder && (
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
                          · {player.role} · Rango {rank.order}: {rank.name}
                        </p>
                      </div>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#1C212B]">
                    {isFriend ? (
                      <span className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#16241D] border border-[#274636] text-xs font-semibold text-[#6EE7B7] inline-flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Amigos</span>
                      </span>
                    ) : isIncomingPending ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onAcceptFriendRequest(player.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Aceptar solicitud</span>
                      </button>
                    ) : isOutgoingPending ? (
                      <span className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#191D24] border border-[#2C3340] text-xs font-semibold text-[#E2A43B] inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Solicitud enviada</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onSendFriendRequest(player.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Enviar solicitud de amistad</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        onClose();
                        onOpenSendGift(player);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1C1811] hover:bg-[#272116] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Enviar regalo</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onBlockPlayer(player.id)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1E1517] hover:bg-[#2B1C20] border border-[#4A252B] text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ml-auto"
                    >
                      <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Bloquear</span>
                    </button>
                  </div>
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
