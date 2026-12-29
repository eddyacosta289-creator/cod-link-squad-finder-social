import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCheck,
  Clock,
  MessageCircle,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import { MEDIA_ASSETS } from '../data/assetRegistry';
import { getRankById } from '../data/ranks';
import {
  fetchDirectMessagesWithProfiles,
  mergeDirectMessageMaps,
  readCachedDirectMessages,
  writeCachedDirectMessages,
} from '../services/directMessagesService';
import {
  fetchPublicProfilesByIds,
  isPlaceholderOperatorName,
  mapSupabaseRowToOtherPlayer,
} from '../services/presenceService';
import { extractPurchaseRequestFromMessageText } from '../services/purchaseRequestsService';
import {
  FOUNDER_BADGE_LABEL,
  isVipActive,
} from '../services/sessionService';
import {
  ChatMessage,
  OtherPlayerProfile,
  UserProfile,
} from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';
import { formatVoiceDuration } from './VoiceChatControls';

interface PrivateMessagesViewProps {
  profile: UserProfile;
  privateChats: Record<string, ChatMessage[]>;
  blockedIds?: string[];
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  onOpenPrivateChat: (player: OtherPlayerProfile) => void;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onGoToSquads?: () => void;
  squadsCount?: number;
  onSyncDirectMessages?: (dmMap: Record<string, ChatMessage[]>) => void;
}

type PrivateFilterTab = 'todos' | 'activos' | 'sin_leer' | 'amigos';

export const PrivateMessagesView: React.FC<PrivateMessagesViewProps> = ({
  profile,
  privateChats,
  blockedIds = [],
  extraPlayersById = {},
  onOpenPrivateChat,
  onVisitPlayer,
  onGoToSquads,
  squadsCount = 0,
  onSyncDirectMessages,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<PrivateFilterTab>('todos');
  const [loadingDirectHistory, setLoadingDirectHistory] = useState(false);

  const [localChats, setLocalChats] = useState<Record<string, ChatMessage[]>>(
    () => readCachedDirectMessages(profile.id)
  );
  const [resolvedPeersById, setResolvedPeersById] = useState<
    Record<string, OtherPlayerProfile>
  >({});
  const fetchedIdsRef = useRef<Set<string>>(new Set());
  const onSyncRef = useRef(onSyncDirectMessages);
  onSyncRef.current = onSyncDirectMessages;
  const extraPlayersRef = useRef(extraPlayersById);
  extraPlayersRef.current = extraPlayersById;
  const profileRef = useRef(profile);
  profileRef.current = profile;

  // Consulta directa a public.direct_messages al abrir "Mensajes Privados" (pestaña "Todos" por defecto)
  useEffect(() => {
    if (!profile.id) return;
    let active = true;
    const cached = readCachedDirectMessages(profile.id);
    if (Object.keys(cached).length > 0) {
      setLocalChats((prev) => mergeDirectMessageMaps(cached, prev));
    }

    setLoadingDirectHistory(true);
    fetchDirectMessagesWithProfiles(profileRef.current, extraPlayersRef.current)
      .then(({ messagesByPeer, resolvedPeers }) => {
        if (!active) return;
        if (resolvedPeers && Object.keys(resolvedPeers).length > 0) {
          setResolvedPeersById((prev) => {
            const next = { ...prev };
            for (const peer of Object.values(resolvedPeers)) {
              if (!peer?.id) continue;
              const existing = next[peer.id];
              const safeTag = !isPlaceholderOperatorName(peer.gamerTag)
                ? peer.gamerTag
                : existing?.gamerTag || 'Operador';
              next[peer.id] = { ...existing, ...peer, gamerTag: safeTag };
            }
            return next;
          });
        }
        if (Object.keys(messagesByPeer).length > 0) {
          setLocalChats((prev) => {
            const merged = mergeDirectMessageMaps(prev, messagesByPeer);
            writeCachedDirectMessages(profileRef.current.id, merged);
            return merged;
          });
          onSyncRef.current?.(messagesByPeer);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingDirectHistory(false);
      });

    return () => {
      active = false;
    };
  }, [profile.id]);

  // Fusionar historial directo de Supabase + caché local + prop privateChats sin vaciar conversaciones
  const mergedChats = useMemo(
    () => mergeDirectMessageMaps(localChats, privateChats),
    [localChats, privateChats]
  );

  // Asegurar que los perfiles de conversaciones existentes se resuelvan desde public.profiles
  // usando profile.username y profile.avatar_url (fallback "Operador" solo si username está vacío)
  useEffect(() => {
    const missingIds = Object.keys(mergedChats).filter((peerId) => {
      if (!peerId || peerId === profile.id || blockedIds.includes(peerId)) {
        return false;
      }
      if (fetchedIdsRef.current.has(peerId)) return false;
      const fromProps = extraPlayersById[peerId];
      const fromLocal = resolvedPeersById[peerId];
      const hasRealName =
        (fromProps && !isPlaceholderOperatorName(fromProps.gamerTag)) ||
        (fromLocal && !isPlaceholderOperatorName(fromLocal.gamerTag));
      return !hasRealName;
    });
    if (missingIds.length === 0) return;
    missingIds.forEach((id) => fetchedIdsRef.current.add(id));

    let active = true;
    fetchPublicProfilesByIds(missingIds)
      .then((rows) => {
        if (!active || !Array.isArray(rows) || rows.length === 0) return;
        setResolvedPeersById((prev) => {
          const next = { ...prev };
          for (const row of rows) {
            const mapped = mapSupabaseRowToOtherPlayer(row);
            if (!mapped) continue;
            const prevEntry = next[mapped.id];
            const safeName = !isPlaceholderOperatorName(mapped.gamerTag)
              ? mapped.gamerTag
              : prevEntry?.gamerTag || 'Operador';
            next[mapped.id] = { ...prevEntry, ...mapped, gamerTag: safeName };
          }
          return next;
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [mergedChats, extraPlayersById, resolvedPeersById, profile.id, blockedIds]);

  const otherPlayers = useMemo(() => {
    const byId = new Map<string, OtherPlayerProfile>();

    for (const p of Object.values(extraPlayersById)) {
      if (!p?.id || p.id === profile.id || blockedIds.includes(p.id)) continue;
      if (
        !isPlaceholderOperatorName(profile.gamerTag) &&
        p.gamerTag.toLowerCase() === profile.gamerTag.toLowerCase()
      ) {
        continue;
      }
      const cached = resolvedPeersById[p.id];
      const safeTag = !isPlaceholderOperatorName(p.gamerTag)
        ? p.gamerTag
        : cached && !isPlaceholderOperatorName(cached.gamerTag)
        ? cached.gamerTag
        : p.gamerTag || 'Operador';
      byId.set(p.id, { ...(cached ?? {}), ...p, gamerTag: safeTag });
    }

    // Incluir también perfiles ya resueltos desde public.profiles
    for (const p of Object.values(resolvedPeersById)) {
      if (!p?.id || p.id === profile.id || blockedIds.includes(p.id)) continue;
      if (byId.has(p.id)) continue;
      byId.set(p.id, p);
    }

    // Incluir siempre conversaciones históricas de public.direct_messages aunque no estén en extraPlayersById
    for (const [peerId, msgs] of Object.entries(mergedChats)) {
      if (!peerId || peerId === profile.id || blockedIds.includes(peerId)) continue;
      if (!Array.isArray(msgs) || msgs.length === 0) continue;
      if (byId.has(peerId)) continue;
      const cached = resolvedPeersById[peerId];
      const peerMsg = [...msgs]
        .reverse()
        .find((m) => m.senderId === peerId && !isPlaceholderOperatorName(m.senderName));
      const resolvedTag =
        cached && !isPlaceholderOperatorName(cached.gamerTag)
          ? cached.gamerTag
          : peerMsg?.senderName || 'Operador';
      byId.set(
        peerId,
        cached
          ? { ...cached, gamerTag: resolvedTag }
          : {
              id: peerId,
              gamerTag: resolvedTag,
              codUid: '',
              role: 'Flex',
              statusText: '',
              avatarUrl: peerMsg?.senderAvatar || MEDIA_ASSETS.avatarGhost,
              equippedRankId: peerMsg?.senderRankId || 'rank-01',
              unlockedRankIds: [peerMsg?.senderRankId || 'rank-01'],
              xp: 0,
              isVip: Boolean(peerMsg?.senderIsVip),
              vipExpiresAt: peerMsg?.senderVipExpiresAt ?? null,
              gender: peerMsg?.senderGender ?? undefined,
              isFounder: Boolean(peerMsg?.senderIsFounder),
              isVerifiedCreator: Boolean(peerMsg?.senderIsVerifiedCreator),
              founderFrameStyle: peerMsg?.senderFounderFrameStyle ?? null,
              isOnline: false,
              friendsList: [],
              receivedGifts: [],
              privacy: {
                badges: 'todos',
                rank: 'todos',
                friends: 'todos',
                wall: 'todos',
                gifts: 'todos',
              },
            }
      );
    }

    return Array.from(byId.values());
  }, [
    extraPlayersById,
    resolvedPeersById,
    mergedChats,
    profile.id,
    profile.gamerTag,
    blockedIds,
  ]);

  const unreadByPeerId: Record<string, number> = {};
  let totalUnreadDirectMessages = 0;
  for (const player of otherPlayers) {
    const unread = (mergedChats[player.id] ?? []).filter(
      (m) => !m.isOptimistic && m.senderId !== profile.id && !m.readAt
    ).length;
    if (unread > 0) {
      unreadByPeerId[player.id] = unread;
      totalUnreadDirectMessages += unread;
    }
  }

  const activeThreadsCount = otherPlayers.filter(
    (p) => (mergedChats[p.id]?.length ?? 0) > 0
  ).length;

  const filteredPlayers = otherPlayers
    .filter((player) => {
      const threadLen = mergedChats[player.id]?.length ?? 0;
      const unread = unreadByPeerId[player.id] ?? 0;
      if (filterTab === 'activos' && threadLen === 0) return false;
      if (filterTab === 'sin_leer' && unread === 0) return false;
      if (filterTab === 'amigos' && !profile.friendIds.includes(player.id)) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        player.gamerTag.toLowerCase().includes(q) ||
        player.role.toLowerCase().includes(q) ||
        (player.codUid ?? '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const aUnread = unreadByPeerId[a.id] ?? 0;
      const bUnread = unreadByPeerId[b.id] ?? 0;
      if (aUnread !== bUnread) return bUnread - aUnread;

      const aThread = mergedChats[a.id] ?? [];
      const bThread = mergedChats[b.id] ?? [];
      const aLastIso = aThread[aThread.length - 1]?.createdAtIso;
      const bLastIso = bThread[bThread.length - 1]?.createdAtIso;
      const aTs = aLastIso ? Date.parse(aLastIso) : 0;
      const bTs = bLastIso ? Date.parse(bLastIso) : 0;
      if (aTs !== bTs) return bTs - aTs;

      if (aThread.length !== bThread.length) {
        return bThread.length - aThread.length;
      }
      const aFriend = profile.friendIds.includes(a.id) ? 1 : 0;
      const bFriend = profile.friendIds.includes(b.id) ? 1 : 0;
      if (aFriend !== bFriend) return bFriend - aFriend;
      const aOnline = a.isOnline ? 1 : 0;
      const bOnline = b.isOnline ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return a.gamerTag.localeCompare(b.gamerTag);
    });

  const tabs: { id: PrivateFilterTab; label: string; count?: number }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'activos', label: 'Activos', count: activeThreadsCount },
    { id: 'sin_leer', label: 'Sin leer', count: totalUnreadDirectMessages },
    { id: 'amigos', label: 'Amigos' },
  ];

  return (
    <div className="space-y-3 max-w-full overflow-x-hidden">
      {/* Encabezado compacto con filtros y buscador visibles sin scroll */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <MessageCircle
                className="w-5 h-5 text-[#60A5FA] shrink-0"
                aria-hidden="true"
              />
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5]">
                Mensajes Privados
              </h1>
              {totalUnreadDirectMessages > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#EF4444] text-white text-[11px] font-bold font-mono-tabular shadow-[0_0_8px_rgba(239,68,68,0.55)]">
                  {totalUnreadDirectMessages > 99
                    ? '99+'
                    : totalUnreadDirectMessages}{' '}
                  sin leer
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Chats directos 1 a 1 · {activeThreadsCount}{' '}
              {activeThreadsCount === 1
                ? 'conversación activa'
                : 'conversaciones activas'}
            </p>
          </div>

          {onGoToSquads && (
            <button
              type="button"
              onClick={onGoToSquads}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#191E26] hover:bg-[#222936] border border-[#2B3342] text-xs font-semibold text-[#D1D5DB] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0"
            >
              <Users className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
              <span>Ir a Escuadras ({squadsCount})</span>
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar operador por Gamer Tag, rol o ID..."
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="grid grid-cols-4 sm:flex items-center gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731] w-full sm:w-auto shrink-0">
            {tabs.map((tab) => {
              const active = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`min-h-[34px] px-2 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#1F252F] text-[#E2A43B] ring-1 ring-[#E2A43B]/45'
                      : 'text-[#8B93A1] hover:text-[#F1F3F5]'
                  }`}
                >
                  <span className="truncate">{tab.label}</span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span
                      className={`min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none ${
                        tab.id === 'sin_leer'
                          ? 'bg-[#EF4444] text-white'
                          : 'bg-[#262D3B] text-[#E5E7EB]'
                      }`}
                    >
                      {tab.count > 99 ? '99+' : tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bandeja 1 a 1 */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-3 sm:p-4 space-y-2.5">
        {filteredPlayers.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-xl bg-[#0F1216] border border-[#222731] space-y-2">
            <MessageCircle className="w-8 h-8 text-[#4B5563] mx-auto" />
            <p className="text-sm font-semibold text-[#E5E7EB]">
              {loadingDirectHistory
                ? 'Cargando historial de mensajes...'
                : filterTab === 'sin_leer'
                ? 'No tienes mensajes privados sin leer'
                : filterTab === 'activos'
                ? 'Aún no tienes conversaciones 1 a 1 activas'
                : 'No se encontraron operadores con ese filtro'}
            </p>
            {!loadingDirectHistory && (
              <p className="text-xs text-[#9CA3AF]">
                {filterTab === 'activos' || filterTab === 'sin_leer'
                  ? 'Toca "Todos" para iniciar un chat directo con cualquier operador.'
                  : 'Prueba otro nombre o quita el filtro actual.'}
              </p>
            )}
            {filterTab !== 'todos' && !loadingDirectHistory && (
              <button
                type="button"
                onClick={() => setFilterTab('todos')}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold cursor-pointer"
              >
                Ver todos los operadores
              </button>
            )}
          </div>
        ) : (
          filteredPlayers.map((player) => {
            const thread = mergedChats[player.id] ?? [];
            const lastMsg = thread[thread.length - 1];
            const unreadCount = unreadByPeerId[player.id] ?? 0;
            const cleanLastMsgText = lastMsg
              ? extractPurchaseRequestFromMessageText(lastMsg.text).cleanText
              : '';
            const rank = getRankById(player.equippedRankId);
            const isFriend = profile.friendIds.includes(player.id);

            return (
              <div
                key={player.id}
                onClick={() => onOpenPrivateChat(player)}
                className={`p-3 sm:p-3.5 rounded-xl border flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                  unreadCount > 0
                    ? 'bg-[#171318] border-[#EF4444]/60 hover:border-[#EF4444]'
                    : 'bg-[#0F1216] border-[#222731] hover:border-[#394252]'
                }`}
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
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
                        isVerifiedCreator: Boolean(player.isVerifiedCreator),
                        gender: player.gender,
                      });
                    }}
                    aria-label={`Ver foto de ${player.gamerTag}`}
                    className="shrink-0 rounded-xl cursor-zoom-in"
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
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onVisitPlayer(player);
                        }}
                        className="text-sm font-semibold text-[#F1F3F5] hover:text-[#E2A43B] transition-colors truncate cursor-pointer text-left"
                      >
                        {player.gamerTag}
                      </button>
                      <RankEmblem rank={rank} size="xs" />
                      {player.isFounder && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                          <Award className="w-2.5 h-2.5" aria-hidden="true" />
                          {FOUNDER_BADGE_LABEL}
                        </span>
                      )}
                      {player.isVerifiedCreator && (
                        <VerifiedCreatorBadge size="xs" />
                      )}
                      {isFriend && (
                        <span className="text-[11px] text-[#6EE7B7]">
                          · Amigo
                        </span>
                      )}
                      {player.isOnline && (
                        <span className="text-[11px] text-emerald-400">
                          · En línea
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-0.5 text-xs truncate ${
                        unreadCount > 0
                          ? 'text-[#F1F3F5] font-medium'
                          : 'text-[#8B93A1]'
                      }`}
                    >
                      {lastMsg
                        ? `${
                            lastMsg.senderId === profile.id ? 'Tú: ' : ''
                          }${
                            lastMsg.voiceNote && !cleanLastMsgText
                              ? `Nota de voz (${formatVoiceDuration(
                                  lastMsg.voiceNote.durationSec
                                )})`
                              : lastMsg.imageUrl && !cleanLastMsgText
                              ? '📷 Foto o captura'
                              : cleanLastMsgText
                          }`
                        : `${player.role} · Toca para enviar mensaje 1 a 1`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {unreadCount > 0 && (
                    <span
                      aria-label={`${unreadCount} mensajes sin leer`}
                      className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#EF4444] text-white text-[11px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none shadow-[0_0_8px_rgba(239,68,68,0.55)]"
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                  {lastMsg && (
                    <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-mono-tabular text-[#8B93A1]">
                      <span>{lastMsg.timestampLabel}</span>
                      {lastMsg.senderId === profile.id &&
                        (lastMsg.isOptimistic ||
                        lastMsg.id.startsWith('pm-opt-') ? (
                          <Clock className="w-3 h-3 text-[#6B7280]" />
                        ) : lastMsg.readAt ? (
                          <CheckCheck
                            className="w-3.5 h-3.5 text-sky-400"
                            aria-label="Visto"
                          />
                        ) : (
                          <Check
                            className="w-3 h-3 text-[#9CA3AF]"
                            aria-label="Enviado"
                          />
                        ))}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenPrivateChat(player);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {thread.length > 0 ? 'Abrir chat' : 'Mensaje'}
                  </button>
                </div>
              </div>
            );
          })
        )}

        {blockedIds.length > 0 && onGoToSquads && (
          <div className="pt-2 border-t border-[#1E232C] flex items-center justify-between gap-2 text-xs text-[#8B93A1]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#FCA5A5]" />
              <span>Los usuarios bloqueados se gestionan en Escuadras · Bloqueados.</span>
            </span>
          </div>
        )}
      </section>
    </div>
  );
};
