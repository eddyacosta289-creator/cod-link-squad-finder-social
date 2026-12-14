import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  Clock,
  Crown,
  Loader2,
  MessageCircle,
  Search,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import { getRankById } from '../data/ranks';
import {
  isRecentlyActiveLastSeen,
  searchPlayersInSupabase,
} from '../services/presenceService';
import { FOUNDER_BADGE_LABEL, isVipActive } from '../services/sessionService';
import { OtherPlayerProfile } from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';

interface PlayerSearchModalProps {
  currentUserId: string;
  acceptedFriendIds: string[];
  outgoingPendingIds: string[];
  incomingPendingIds: string[];
  blockedIds: string[];
  onlinePlayerIds: Set<string>;
  busyPlayerId?: string | null;
  onSendFriendRequest: (playerId: string) => void;
  onAcceptFriendRequest: (playerId: string) => void;
  onOpenPrivateChat: (player: OtherPlayerProfile) => void;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onClose: () => void;
}

export const PlayerSearchModal: React.FC<PlayerSearchModalProps> = ({
  currentUserId,
  acceptedFriendIds,
  outgoingPendingIds,
  incomingPendingIds,
  blockedIds,
  onlinePlayerIds,
  busyPlayerId,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onOpenPrivateChat,
  onVisitPlayer,
  onClose,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<OtherPlayerProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchedOnce, setSearchedOnce] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setSearchedOnce(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const found = await searchPlayersInSupabase(trimmed, currentUserId);
        if (!cancelled) {
          setResults(found.filter((p) => !blockedIds.includes(p.id)));
          setSearchedOnce(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, currentUserId, blockedIds]);

  const trimmedQuery = query.trim();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-search-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-xl bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[#222731] space-y-3">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E2A43B]">
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Búsqueda directa en COD LINK</span>
              </div>
              <h2
                id="player-search-title"
                className="mt-1 font-display text-2xl font-bold text-[#F1F3F5]"
              >
                Buscar jugadores
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Encuentra operadores registrados por su Gamer Tag o ID de COD: Mobile.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar búsqueda de jugadores"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar jugador por Gamer Tag o ID de COD Mobile..."
              maxLength={64}
              className="w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-xl bg-[#0B0D10] border border-[#262C36] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1C212A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1">
          {trimmedQuery.length < 2 ? (
            <div className="py-10 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#0F1216] border border-[#222731] mx-auto flex items-center justify-center text-[#E2A43B]">
                <Search className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-[#E5E7EB]">
                Escribe al menos 2 caracteres
              </p>
              <p className="text-xs text-[#8B93A1] max-w-xs mx-auto leading-relaxed">
                Busca por nombre de usuario (ej. Eddyboom28) o por número de UID de Call of Duty: Mobile.
              </p>
            </div>
          ) : loading ? (
            <div className="py-10 text-center space-y-2">
              <Loader2
                className="w-6 h-6 animate-spin text-[#E2A43B] mx-auto"
                aria-hidden="true"
              />
              <p className="text-xs text-[#9CA3AF]">
                Buscando operadores en Supabase...
              </p>
            </div>
          ) : results.length === 0 && searchedOnce ? (
            <div className="py-10 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#0F1216] border border-[#222731] mx-auto flex items-center justify-center text-[#6B7280]">
                <Users className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-[#E5E7EB]">
                No encontramos jugadores para "{trimmedQuery}"
              </p>
              <p className="text-xs text-[#8B93A1] max-w-xs mx-auto leading-relaxed">
                Verifica el Gamer Tag exacto o prueba con los dígitos de su ID de COD: Mobile.
              </p>
            </div>
          ) : (
            results.map((player) => {
              const rank = getRankById(player.equippedRankId);
              const isFriend = acceptedFriendIds.includes(player.id);
              const isOutgoingPending = outgoingPendingIds.includes(player.id);
              const isIncomingPending = incomingPendingIds.includes(player.id);
              const isBusy = busyPlayerId === player.id;
              const isLiveOnline =
                onlinePlayerIds.has(player.id) ||
                (Boolean(player.isOnline) &&
                  isRecentlyActiveLastSeen(player.lastSeen));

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
                            isVip: isVipActive(
                              player.isVip,
                              player.vipExpiresAt,
                              player.isFounder
                            ),
                            isFounder: Boolean(player.isFounder),
                            isVerifiedCreator: Boolean(
                              player.isVerifiedCreator
                            ),
                            gender: player.gender,
                          })
                        }
                        aria-label={`Ver foto de ${player.gamerTag}`}
                        className="relative shrink-0 rounded-xl cursor-zoom-in"
                      >
                        <OperatorAvatar
                          src={player.avatarUrl}
                          alt={player.gamerTag}
                          isVip={isVipActive(
                            player.isVip,
                            player.vipExpiresAt,
                            player.isFounder
                          )}
                          vipExpiresAt={player.vipExpiresAt}
                          gender={player.gender}
                          isFounder={Boolean(player.isFounder)}
                          founderFrameStyle={player.founderFrameStyle}
                          size="md"
                        />
                        {isLiveOnline && (
                          <span
                            title="Conectado ahora"
                            className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 ring-2 ring-[#0F1216] shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                          />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onVisitPlayer(player);
                        }}
                        className="min-w-0 text-left cursor-pointer group flex-1"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] transition-colors truncate">
                            {player.gamerTag}
                          </span>
                          <RankEmblem rank={rank} size="xs" />
                          {player.isFounder ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                              <Award className="w-2.5 h-2.5" aria-hidden="true" />
                              {FOUNDER_BADGE_LABEL}
                            </span>
                          ) : isVipActive(
                              player.isVip,
                              player.vipExpiresAt,
                              player.isFounder
                            ) ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold text-[#FBBF24]">
                              <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                              VIP
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-[#9CA3AF] truncate">
                          <span>{player.role}</span>
                          {player.codUid ? (
                            <span className="font-mono-tabular text-[#D1D5DB]">
                              {' '}
                              · UID: {player.codUid}
                            </span>
                          ) : null}
                          {isLiveOnline ? (
                            <span className="text-[#34D399] font-medium">
                              {' '}
                              · En línea
                            </span>
                          ) : null}
                        </p>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1C212B]">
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
                        <span>Agregar amigo</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPrivateChat(player);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#181D25] hover:bg-[#212833] border border-[#2D3544] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                      <span>Mensaje</span>
                    </button>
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
