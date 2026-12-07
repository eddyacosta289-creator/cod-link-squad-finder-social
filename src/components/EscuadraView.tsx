import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  MessageCircle,
  Plus,
  Search,
  Shield,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { SQUAD_CHANNELS } from '../data/players';
import { getRankById } from '../data/ranks';
import {
  FOUNDER_BADGE_LABEL,
  isFounderEmail,
  isFounderGamerTag,
  isVipActive,
} from '../services/sessionService';
import {
  ChatMessage,
  OtherPlayerProfile,
  SquadInviteMeta,
  UserProfile,
  VoiceNoteMeta,
} from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';
import {
  ChatImageBubble,
  ChatImageLightbox,
  VoiceChatBar,
  VoiceNotePlayer,
  formatVoiceDuration,
} from './VoiceChatControls';

interface EscuadraViewProps {
  profile: UserProfile;
  squadMessages: Record<string, ChatMessage[]>;
  privateChats: Record<string, ChatMessage[]>;
  blockedIds?: string[];
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  incomingPendingPlayers?: OtherPlayerProfile[];
  onAcceptFriendRequest?: (playerId: string) => void;
  onRejectFriendRequest?: (playerId: string) => void;
  onSendSquadMessage: (
    channelId: string,
    text: string,
    squadInvite?: SquadInviteMeta,
    voiceNote?: VoiceNoteMeta,
    imageUrl?: string
  ) => void;
  onToggleJoinSquadInvite: (channelId: string, messageId: string) => void;
  onOpenPrivateChat: (player: OtherPlayerProfile) => void;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
}

type ChatSpaceTab = 'grupal' | 'privados';

const INVITE_MODES: SquadInviteMeta['mode'][] = [
  'MJ Ranked',
  'Battle Royale',
  'Buscar y Destruir',
  'Torneo / Scrim',
];

const INVITE_ROLES: SquadInviteMeta['neededRole'][] = [
  'Cualquier rol',
  'Rusher',
  'Sniper',
  'IGL',
  'Soporte',
  'Flex',
];

export const EscuadraView: React.FC<EscuadraViewProps> = ({
  profile,
  squadMessages,
  privateChats,
  blockedIds = [],
  extraPlayersById = {},
  incomingPendingPlayers = [],
  onAcceptFriendRequest,
  onRejectFriendRequest,
  onSendSquadMessage,
  onToggleJoinSquadInvite,
  onOpenPrivateChat,
  onVisitPlayer,
}) => {
  const [spaceTab, setSpaceTab] = useState<ChatSpaceTab>('grupal');
  const [activeChannelId, setActiveChannelId] = useState<string>(
    SQUAD_CHANNELS[0].id
  );
  const [draft, setDraft] = useState('');
  const [expandedImageUrl, setExpandedImageUrl] = useState<string | null>(null);

  // Formulario "+ Armar escuadra" dentro del chat grupal
  const [recruitOpen, setRecruitOpen] = useState(false);
  const [inviteMode, setInviteMode] =
    useState<SquadInviteMeta['mode']>('MJ Ranked');
  const [inviteRole, setInviteRole] =
    useState<SquadInviteMeta['neededRole']>('Rusher');
  const [inviteSlots, setInviteSlots] = useState<number>(1);
  const [inviteNote, setInviteNote] = useState('');

  // Filtros en Mensajes 1 a 1
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyFriends, setOnlyFriends] = useState(false);

  const squadBottomRef = useRef<HTMLDivElement | null>(null);

  const activeChannel =
    SQUAD_CHANNELS.find((c) => c.id === activeChannelId) ?? SQUAD_CHANNELS[0];
  const currentMessages = (squadMessages[activeChannel.id] ?? []).filter(
    (msg) => !blockedIds.includes(msg.senderId)
  );

  useEffect(() => {
    if (spaceTab === 'grupal') {
      squadBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [currentMessages.length, activeChannel.id, spaceTab]);

  const handleSendGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSendSquadMessage(activeChannel.id, clean);
    setDraft('');
  };

  const handleSendRecruitInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const text =
      inviteNote.trim() ||
      `Busco +${inviteSlots} (${inviteRole}) para ${inviteMode}. ¿Quién se suma?`;

    onSendSquadMessage(activeChannel.id, text, {
      mode: inviteMode,
      neededRole: inviteRole,
      slotsOpen: inviteSlots,
      joinedTags: [profile.gamerTag],
    });
    setInviteNote('');
    setRecruitOpen(false);
  };

  const otherPlayers = Object.values(extraPlayersById).filter(
    (p) =>
      p.id !== profile.id &&
      p.gamerTag.toLowerCase() !== profile.gamerTag.toLowerCase() &&
      !blockedIds.includes(p.id)
  );

  const activePrivateThreadsCount = otherPlayers.filter(
    (p) => (privateChats[p.id]?.length ?? 0) > 0
  ).length;

  const filteredPrivatePlayers = otherPlayers
    .filter((player) => {
      if (onlyFriends && !profile.friendIds.includes(player.id)) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        player.gamerTag.toLowerCase().includes(q) ||
        player.role.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const aLen = privateChats[a.id]?.length ?? 0;
      const bLen = privateChats[b.id]?.length ?? 0;
      if (aLen !== bLen) return bLen - aLen;
      return 0;
    });

  return (
    <div className="space-y-4">
      {/* Selector claro entre Chat de Escuadra (Grupal) y Mensajes 1 a 1 */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#F1F3F5]">
              Comunicaciones de Escuadra
            </h1>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Canales grupales para coordinar partidas y chats privados 1 a 1 separados.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731] w-full sm:w-fit">
            <button
              type="button"
              onClick={() => setSpaceTab('grupal')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                spaceTab === 'grupal'
                  ? 'bg-[#E2A43B] text-[#0B0D10]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chat de Escuadra</span>
            </button>
            <button
              type="button"
              onClick={() => setSpaceTab('privados')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                spaceTab === 'privados'
                  ? 'bg-[#E2A43B] text-[#0B0D10]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Mensajes 1 a 1 ({activePrivateThreadsCount})
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Solicitudes de amistad entrantes en tiempo real */}
      {incomingPendingPlayers.length > 0 && (
        <section className="bg-[#14171C] border border-[#E2A43B]/35 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#F1F3F5]">
                Solicitudes de amistad recibidas ({incomingPendingPlayers.length})
              </h2>
            </div>
            <span className="text-[11px] font-mono-tabular text-[#6EE7B7]">
              +30 XP al aceptar
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {incomingPendingPlayers.map((sender) => (
              <div
                key={sender.id}
                className="p-3 rounded-xl bg-[#0F1216] border border-[#242A35] flex items-center justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => onVisitPlayer(sender)}
                  className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                >
                  <OperatorAvatar
                    src={sender.avatarUrl}
                    alt={sender.gamerTag}
                    isVip={isVipActive(
                      sender.isVip,
                      sender.vipExpiresAt,
                      sender.isFounder
                    )}
                    vipExpiresAt={sender.vipExpiresAt}
                    gender={sender.gender}
                    isFounder={Boolean(sender.isFounder)}
                    founderFrameStyle={sender.founderFrameStyle}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] truncate">
                      {sender.gamerTag}
                    </p>
                    <p className="text-[11px] text-[#8B93A1] truncate">
                      {sender.role} · ID: {sender.codUid || 'Operador'}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onAcceptFriendRequest && (
                    <button
                      type="button"
                      onClick={() => onAcceptFriendRequest(sender.id)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Aceptar</span>
                    </button>
                  )}
                  {onRejectFriendRequest && (
                    <button
                      type="button"
                      onClick={() => onRejectFriendRequest(sender.id)}
                      aria-label={`Rechazar solicitud de ${sender.gamerTag}`}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1A1F27] hover:bg-[#2A1B1E] border border-[#2C3442] text-xs font-medium text-[#FCA5A5] cursor-pointer"
                    >
                      Rechazar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {spaceTab === 'grupal' ? (
        <section className="bg-[#14171C] border border-[#232832] rounded-2xl overflow-hidden flex flex-col">
          {/* Canales grupales */}
          <div className="p-3 border-b border-[#222731] flex items-center gap-2 overflow-x-auto no-scrollbar bg-[#101318]">
            {SQUAD_CHANNELS.map((ch) => {
              const active = ch.id === activeChannel.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setActiveChannelId(ch.id)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-left shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1F252F] border-[#E2A43B] text-[#F1F3F5]'
                      : 'bg-[#14171C] border-[#232832] text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  <p className="text-xs font-semibold whitespace-nowrap">
                    {ch.name}
                  </p>
                  <p className="text-[11px] text-[#8B93A1] whitespace-nowrap">
                    {ch.modeLabel} · {ch.activeMembers} en sala
                  </p>
                </button>
              );
            })}
          </div>

          {/* Barra informativa de sala + botón + Armar escuadra */}
          <div className="px-4 py-2.5 border-b border-[#1E232C] bg-[#12151B] flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#9CA3AF]">{activeChannel.description}</p>
            <button
              type="button"
              onClick={() => setRecruitOpen((v) => !v)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1D232D] hover:bg-[#262E3B] border border-[#313947] text-xs font-semibold text-[#E2A43B] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {recruitOpen ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>Cerrar</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Armar escuadra</span>
                </>
              )}
            </button>
          </div>

          {/* Formulario rápido de reclutamiento en el chat grupal */}
          {recruitOpen && (
            <form
              onSubmit={handleSendRecruitInvite}
              className="p-4 border-b border-[#252B36] bg-[#151921] space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor="sq-mode"
                    className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                  >
                    Modo
                  </label>
                  <select
                    id="sq-mode"
                    value={inviteMode}
                    onChange={(e) =>
                      setInviteMode(e.target.value as SquadInviteMeta['mode'])
                    }
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5]"
                  >
                    {INVITE_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sq-role"
                    className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                  >
                    Rol buscado
                  </label>
                  <select
                    id="sq-role"
                    value={inviteRole}
                    onChange={(e) =>
                      setInviteRole(
                        e.target.value as SquadInviteMeta['neededRole']
                      )
                    }
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5]"
                  >
                    {INVITE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sq-slots"
                    className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                  >
                    Cupos faltantes
                  </label>
                  <select
                    id="sq-slots"
                    value={inviteSlots}
                    onChange={(e) => setInviteSlots(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5]"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        +{n} {n === 1 ? 'jugador' : 'jugadores'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={inviteNote}
                  onChange={(e) => setInviteNote(e.target.value)}
                  placeholder="Nota opcional (ej. Rango Maestro+, micrófono activo)"
                  maxLength={90}
                  className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280]"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Enviar convocatoria
                </button>
              </div>
            </form>
          )}

          {/* Hilo de mensajes grupales */}
          <div className="p-4 space-y-3.5 min-h-[320px] max-h-[440px] overflow-y-auto bg-[#0B0D10]">
            {currentMessages.map((msg) => {
              const isMine = msg.senderId === profile.id;
              const avatar = isMine ? profile.avatarUrl : msg.senderAvatar;
              const rank = getRankById(
                isMine ? profile.equippedRankId : msg.senderRankId
              );
              const targetPlayer = !isMine
                ? extraPlayersById[msg.senderId]
                : undefined;
              const senderIsFounder = isMine
                ? isFounderEmail(profile.email) ||
                  Boolean(
                    profile.isFounder &&
                      isFounderGamerTag(profile.gamerTag, profile.email)
                  )
                : Boolean(
                    msg.senderIsFounder ||
                      targetPlayer?.isFounder ||
                      isFounderGamerTag(msg.senderName)
                  );
              const senderIsVip = isMine
                ? isVipActive(
                    profile.isVip,
                    profile.vipExpiresAt,
                    senderIsFounder
                  )
                : isVipActive(
                    targetPlayer ? targetPlayer.isVip : msg.senderIsVip,
                    targetPlayer?.vipExpiresAt,
                    senderIsFounder
                  );
              const senderGender = isMine
                ? profile.gender
                : targetPlayer?.gender;
              const senderVipExpiresAt = isMine
                ? profile.vipExpiresAt
                : targetPlayer?.vipExpiresAt;
              const senderFounderFrameStyle = isMine
                ? profile.founderFrameStyle
                : targetPlayer?.founderFrameStyle ?? msg.senderFounderFrameStyle;

              const invite = msg.squadInvite;
              const hasJoined = invite?.joinedTags.includes(profile.gamerTag);

              return (
                <div key={msg.id} className="flex items-start gap-2.5">
                  <button
                    type="button"
                    disabled={!targetPlayer}
                    onClick={() => targetPlayer && onVisitPlayer(targetPlayer)}
                    className={`shrink-0 ${
                      targetPlayer ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <OperatorAvatar
                      src={avatar}
                      alt={msg.senderName}
                      isVip={senderIsVip}
                      vipExpiresAt={senderVipExpiresAt}
                      gender={senderGender}
                      isFounder={senderIsFounder}
                      founderFrameStyle={senderFounderFrameStyle}
                      size="sm"
                    />
                  </button>
                  <div
                    className={`flex-1 min-w-0 rounded-xl px-3.5 py-2.5 border ${
                      invite
                        ? 'bg-[#171510] border-[#E2A43B]/40'
                        : 'bg-[#14171C] border-[#222731]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <button
                          type="button"
                          disabled={!targetPlayer}
                          onClick={() =>
                            targetPlayer && onVisitPlayer(targetPlayer)
                          }
                          className={`text-xs font-semibold text-[#F1F3F5] truncate ${
                            targetPlayer
                              ? 'hover:text-[#E2A43B] cursor-pointer'
                              : 'cursor-default'
                          }`}
                        >
                          {isMine ? profile.gamerTag : msg.senderName}
                        </button>
                        <RankEmblem rank={rank} size="xs" />
                        {senderIsFounder && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                            <Award className="w-2.5 h-2.5" aria-hidden="true" />
                            {FOUNDER_BADGE_LABEL}
                          </span>
                        )}
                        {senderIsVip && (
                          <span className="text-[11px] font-semibold text-[#E2A43B]">
                            · VIP
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {targetPlayer && (
                          <button
                            type="button"
                            onClick={() => onOpenPrivateChat(targetPlayer)}
                            title={`Mensaje privado a ${targetPlayer.gamerTag}`}
                            className="text-[11px] text-[#E2A43B] hover:underline cursor-pointer"
                          >
                            Privado
                          </button>
                        )}
                        <span className="text-[11px] font-mono-tabular text-[#6B7280]">
                          {msg.timestampLabel}
                        </span>
                      </div>
                    </div>

                    {msg.text && (
                      <p className="mt-1 text-sm text-[#E5E7EB] leading-relaxed break-words">
                        {msg.text}
                      </p>
                    )}

                    {msg.imageUrl && (
                      <ChatImageBubble
                        imageUrl={msg.imageUrl}
                        onExpand={setExpandedImageUrl}
                        variant="dark"
                      />
                    )}

                    {msg.voiceNote && (
                      <div className="mt-1.5">
                        <VoiceNotePlayer voiceNote={msg.voiceNote} variant="dark" />
                      </div>
                    )}

                    {invite && (
                      <div className="mt-2.5 pt-2.5 border-t border-[#E2A43B]/20 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs text-[#D1D5DB] flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[#FBBF24] inline-flex items-center gap-1">
                            <Shield className="w-3.5 h-3.5" />
                            {invite.mode}
                          </span>
                          <span>· Rol: {invite.neededRole}</span>
                          <span className="font-mono-tabular text-[#9CA3AF]">
                            · {invite.joinedTags.length}/{invite.slotsOpen + 1}{' '}
                            en lista
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onToggleJoinSquadInvite(activeChannel.id, msg.id)
                          }
                          className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            hasJoined
                              ? 'bg-[#172C22] border border-[#2D6249] text-[#6EE7B7]'
                              : 'bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10]'
                          }`}
                        >
                          {hasJoined && <Check className="w-3.5 h-3.5" />}
                          <span>
                            {hasJoined ? 'Anotado' : 'Unirme a escuadra'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={squadBottomRef} />
          </div>

          <div className="p-3 sm:p-4 border-t border-[#222731] bg-[#14171C]">
            <VoiceChatBar
              draft={draft}
              onDraftChange={setDraft}
              onSubmitText={handleSendGroup}
              onSendVoiceNote={(voiceNote) =>
                onSendSquadMessage(activeChannel.id, '', undefined, voiceNote)
              }
              onSendImageMessage={(imageUrl, caption) =>
                onSendSquadMessage(
                  activeChannel.id,
                  caption,
                  undefined,
                  undefined,
                  imageUrl
                )
              }
              placeholder={`Escribe en ${activeChannel.name}...`}
              submitAriaLabel="Enviar al chat de escuadra"
            />
          </div>
        </section>
      ) : (
        <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar operador o rol..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731] w-fit">
              <button
                type="button"
                onClick={() => setOnlyFriends(false)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  !onlyFriends
                    ? 'bg-[#1F242D] text-[#F1F3F5]'
                    : 'text-[#8B93A1]'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setOnlyFriends(true)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  onlyFriends
                    ? 'bg-[#1F242D] text-[#E2A43B]'
                    : 'text-[#8B93A1]'
                }`}
              >
                Amigos
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredPrivatePlayers.length === 0 ? (
              <p className="text-xs text-[#8B93A1] py-6 text-center">
                No se encontraron operadores con ese filtro.
              </p>
            ) : (
              filteredPrivatePlayers.map((player) => {
                const thread = privateChats[player.id] ?? [];
                const lastMsg = thread[thread.length - 1];
                const rank = getRankById(player.equippedRankId);
                const isFriend = profile.friendIds.includes(player.id);

                return (
                  <div
                    key={player.id}
                    className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onVisitPlayer(player)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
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
                          {isFriend && (
                            <span className="text-[11px] text-[#6EE7B7]">
                              · Amigo
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#8B93A1] truncate">
                          {lastMsg
                            ? `${
                                lastMsg.senderId === profile.id ? 'Tú: ' : ''
                              }${
                                lastMsg.voiceNote && !lastMsg.text.trim()
                                  ? `Nota de voz (${formatVoiceDuration(
                                      lastMsg.voiceNote.durationSec
                                    )})`
                                  : lastMsg.imageUrl && !lastMsg.text.trim()
                                  ? '📷 Foto o captura'
                                  : lastMsg.text
                              }`
                            : `${player.role} · Sin mensajes aún`}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {lastMsg && (
                        <span className="hidden sm:inline text-[11px] font-mono-tabular text-[#6B7280]">
                          {lastMsg.timestampLabel}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenPrivateChat(player)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                      >
                        {thread.length > 0 ? 'Abrir chat' : 'Mensaje'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      <ChatImageLightbox
        imageUrl={expandedImageUrl}
        onClose={() => setExpandedImageUrl(null)}
      />
    </div>
  );
};
