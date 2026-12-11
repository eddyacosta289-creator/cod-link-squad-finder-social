import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCheck,
  Clock,
  Crown,
  LogOut,
  MessageCircle,
  Plus,
  Search,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { SQUAD_CHANNELS } from '../data/players';
import { getRankById } from '../data/ranks';
import { extractPurchaseRequestFromMessageText } from '../services/purchaseRequestsService';
import {
  FOUNDER_BADGE_LABEL,
  isFounderEmail,
  isFounderGamerTag,
  isVipActive,
} from '../services/sessionService';
import {
  ChatMessage,
  ChatMessageReactionSummary,
  ChatReactionType,
  OtherPlayerProfile,
  SquadInviteMeta,
  TacticalSquad,
  UserProfile,
  VoiceNoteMeta,
} from '../types/codlink';
import {
  ChatReactionCounters,
  ChatReactionPicker,
  ChatReactionTriggerButton,
} from './ChatMessageReactions';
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
  tacticalSquads?: TacticalSquad[];
  selectedChannelId?: string | null;
  onSelectChannelId?: (channelId: string) => void;
  onOpenCreateSquad?: () => void;
  onInviteFriendToSquad?: (
    squad: TacticalSquad,
    friend: OtherPlayerProfile
  ) => Promise<{ ok: boolean; message: string }>;
  onRemoveSquadMember?: (
    squad: TacticalSquad,
    targetUserId: string
  ) => Promise<{ ok: boolean; message: string }>;
  onDissolveSquad?: (
    squad: TacticalSquad
  ) => Promise<{ ok: boolean; message: string }>;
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
  messageReactions?: Record<string, ChatMessageReactionSummary>;
  onToggleSquadMessageReaction?: (
    channelId: string,
    msg: ChatMessage,
    reaction: ChatReactionType
  ) => void;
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
  tacticalSquads = [],
  selectedChannelId = null,
  onSelectChannelId,
  onOpenCreateSquad,
  onInviteFriendToSquad,
  onRemoveSquadMember,
  onDissolveSquad,
  blockedIds = [],
  extraPlayersById = {},
  incomingPendingPlayers = [],
  onAcceptFriendRequest,
  onRejectFriendRequest,
  onSendSquadMessage,
  onToggleJoinSquadInvite,
  messageReactions = {},
  onToggleSquadMessageReaction,
  onOpenPrivateChat,
  onVisitPlayer,
}) => {
  const [spaceTab, setSpaceTab] = useState<ChatSpaceTab>('grupal');
  const [internalChannelId, setInternalChannelId] = useState<string>(
    tacticalSquads[0]?.id || SQUAD_CHANNELS[0].id
  );
  const [draft, setDraft] = useState('');
  const [expandedImageUrl, setExpandedImageUrl] = useState<string | null>(null);
  const [openReactionMsgId, setOpenReactionMsgId] = useState<string | null>(
    null
  );

  // Gestión de escuadra táctica (invitar amigos, expulsar, salir, disolver)
  const [inviteFriendOpen, setInviteFriendOpen] = useState(false);
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const [squadBusyAction, setSquadBusyAction] = useState<string | null>(null);
  const [squadFeedback, setSquadFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [confirmDissolveId, setConfirmDissolveId] = useState<string | null>(
    null
  );

  // Formulario "+ Armar escuadra" dentro del chat comunitario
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

  const rawActiveId = selectedChannelId || internalChannelId;
  const activeTacticalSquad = tacticalSquads.find((s) => s.id === rawActiveId);
  const activePublicChannel =
    SQUAD_CHANNELS.find((c) => c.id === rawActiveId) ??
    (!activeTacticalSquad ? SQUAD_CHANNELS[0] : undefined);
  const resolvedChannelId =
    activeTacticalSquad?.id ?? activePublicChannel?.id ?? SQUAD_CHANNELS[0].id;

  const setActiveChannel = (nextId: string) => {
    setInternalChannelId(nextId);
    onSelectChannelId?.(nextId);
    setInviteFriendOpen(false);
    setConfirmDissolveId(null);
    setSquadFeedback(null);
  };

  useEffect(() => {
    if (selectedChannelId) {
      setSpaceTab('grupal');
      setInternalChannelId(selectedChannelId);
    }
  }, [selectedChannelId]);

  // Si disolvieron o salieron de la escuadra activa, volver a otra escuadra o sala pública
  useEffect(() => {
    const isValidTactical = tacticalSquads.some((s) => s.id === rawActiveId);
    const isValidPublic = SQUAD_CHANNELS.some((c) => c.id === rawActiveId);
    if (!isValidTactical && !isValidPublic) {
      setActiveChannel(tacticalSquads[0]?.id || SQUAD_CHANNELS[0].id);
    }
  }, [tacticalSquads.length, rawActiveId]);

  const currentMessages = (squadMessages[resolvedChannelId] ?? []).filter(
    (msg) => !blockedIds.includes(msg.senderId)
  );

  useEffect(() => {
    if (spaceTab === 'grupal') {
      squadBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [currentMessages.length, resolvedChannelId, spaceTab]);

  const handleSendGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSendSquadMessage(resolvedChannelId, clean);
    setDraft('');
  };

  const handleSendRecruitInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const text =
      inviteNote.trim() ||
      `Busco +${inviteSlots} (${inviteRole}) para ${inviteMode}. ¿Quién se suma?`;

    onSendSquadMessage(resolvedChannelId, text, {
      mode: inviteMode,
      neededRole: inviteRole,
      slotsOpen: inviteSlots,
      joinedTags: [profile.gamerTag],
    });
    setInviteNote('');
    setRecruitOpen(false);
  };

  const handleInviteFriend = async (
    squad: TacticalSquad,
    friend: OtherPlayerProfile
  ) => {
    if (!onInviteFriendToSquad) return;
    setSquadBusyAction(`invite-${friend.id}`);
    setSquadFeedback(null);
    const res = await onInviteFriendToSquad(squad, friend);
    setSquadFeedback(res);
    setSquadBusyAction(null);
  };

  const handleRemoveMember = async (
    squad: TacticalSquad,
    targetUserId: string
  ) => {
    if (!onRemoveSquadMember) return;
    setSquadBusyAction(`remove-${targetUserId}`);
    setSquadFeedback(null);
    const res = await onRemoveSquadMember(squad, targetUserId);
    setSquadFeedback(res);
    setSquadBusyAction(null);
  };

  const handleDissolve = async (squad: TacticalSquad) => {
    if (!onDissolveSquad) return;
    setSquadBusyAction(`dissolve-${squad.id}`);
    setSquadFeedback(null);
    const res = await onDissolveSquad(squad);
    setSquadFeedback(res);
    setConfirmDissolveId(null);
    setSquadBusyAction(null);
  };

  const otherPlayers = Object.values(extraPlayersById).filter(
    (p) =>
      p.id !== profile.id &&
      p.gamerTag.toLowerCase() !== profile.gamerTag.toLowerCase() &&
      !blockedIds.includes(p.id)
  );

  const acceptedFriendsForInvite = otherPlayers.filter((p) =>
    profile.friendIds.includes(p.id)
  );

  const unreadByPeerId: Record<string, number> = {};
  let totalUnreadDirectMessages = 0;
  for (const player of otherPlayers) {
    const unread = (privateChats[player.id] ?? []).filter(
      (m) => !m.isOptimistic && m.senderId !== profile.id && !m.readAt
    ).length;
    if (unread > 0) {
      unreadByPeerId[player.id] = unread;
      totalUnreadDirectMessages += unread;
    }
  }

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
      const aUnread = unreadByPeerId[a.id] ?? 0;
      const bUnread = unreadByPeerId[b.id] ?? 0;
      if (aUnread !== bUnread) return bUnread - aUnread;
      const aLen = privateChats[a.id]?.length ?? 0;
      const bLen = privateChats[b.id]?.length ?? 0;
      if (aLen !== bLen) return bLen - aLen;
      return 0;
    });

  const isLeaderOfActiveSquad = Boolean(
    activeTacticalSquad && activeTacticalSquad.leaderId === profile.id
  );
  const activeSquadMaxMembers = activeTacticalSquad?.maxMembers || 5;
  const activeSquadIsFull = Boolean(
    activeTacticalSquad &&
      activeTacticalSquad.members.length >= activeSquadMaxMembers
  );

  const invitableFriends = activeTacticalSquad
    ? acceptedFriendsForInvite
        .filter(
          (f) => !activeTacticalSquad.members.some((m) => m.userId === f.id)
        )
        .filter((f) => {
          const q = friendSearchQuery.trim().toLowerCase();
          if (!q) return true;
          return (
            f.gamerTag.toLowerCase().includes(q) ||
            (f.codUid ?? '').toLowerCase().includes(q)
          );
        })
    : [];

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Encabezado de Comunicaciones y Botón Crear Escuadra */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#F1F3F5]">
              Escuadras Tácticas y Chat
            </h1>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Crea tus escuadras, recluta hasta 4 amigos y coordina en tiempo real o en chats privados 1 a 1.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenCreateSquad && (
              <button
                type="button"
                onClick={onOpenCreateSquad}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Crear Escuadra</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731] w-full sm:w-fit">
              <button
                type="button"
                onClick={() => setSpaceTab('grupal')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  spaceTab === 'grupal'
                    ? 'bg-[#1F252F] text-[#E2A43B]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Escuadras ({tacticalSquads.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSpaceTab('privados')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  spaceTab === 'privados'
                    ? 'bg-[#1F252F] text-[#E2A43B]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>1 a 1 ({activePrivateThreadsCount})</span>
                {totalUnreadDirectMessages > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none">
                    {totalUnreadDirectMessages > 99
                      ? '99+'
                      : totalUnreadDirectMessages}
                  </span>
                )}
              </button>
            </div>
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
                Solicitudes de amistad recibidas
              </h2>
              <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-[#FACC15] text-[#0B0D10] text-[11px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none">
                {incomingPendingPlayers.length}
              </span>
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
        <div className="space-y-4">
          {/* Lista "Mis Escuadras" */}
          <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#F1F3F5]">
                  Mis Escuadras ({tacticalSquads.length})
                </h2>
              </div>
              {onOpenCreateSquad && (
                <button
                  type="button"
                  onClick={onOpenCreateSquad}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1B212B] hover:bg-[#242C38] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Nueva escuadra</span>
                </button>
              )}
            </div>

            {tacticalSquads.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-xs text-[#9CA3AF]">
                  Todavía no tienes escuadras tácticas personalizadas. Crea una para invitar hasta 4 amigos y abrir su chat privado de escuadra.
                </p>
                {onOpenCreateSquad && (
                  <button
                    type="button"
                    onClick={onOpenCreateSquad}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Crear Escuadra
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {tacticalSquads.map((squad) => {
                  const isActive = squad.id === resolvedChannelId;
                  const isLeader = squad.leaderId === profile.id;
                  const maxSlots = squad.maxMembers || 5;
                  return (
                    <button
                      key={squad.id}
                      type="button"
                      onClick={() => setActiveChannel(squad.id)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#1F252F] border-[#E2A43B] ring-1 ring-[#E2A43B]/35'
                          : 'bg-[#0F1216] border-[#232832] hover:border-[#394252]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-[#F1F3F5] truncate">
                              {squad.name}
                            </span>
                            {isLeader && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                                <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                                Líder
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#E2A43B] truncate">
                            {squad.specialty}
                          </p>
                        </div>
                        <span className="px-1.5 py-0.5 rounded bg-[#181D26] border border-[#2A313E] text-[10px] font-mono-tabular font-semibold text-[#D1D5DB] shrink-0">
                          {squad.members.length} / {maxSlots} operadores
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bg-[#14171C] border border-[#232832] rounded-2xl overflow-hidden flex flex-col">
            {/* Barra de salas comunitarias globales */}
            <div className="p-3 border-b border-[#222731] flex flex-wrap items-center gap-1.5 bg-[#101318]">
              <span className="text-[11px] font-semibold text-[#8B93A1] shrink-0 px-1 w-full sm:w-auto">
                Salas globales:
              </span>
              {SQUAD_CHANNELS.map((ch) => {
                const active = ch.id === resolvedChannelId;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChannel(ch.id)}
                    className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-left shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1F252F] border-[#E2A43B] text-[#F1F3F5]'
                        : 'bg-[#14171C] border-[#232832] text-[#9CA3AF] hover:text-[#F1F3F5]'
                    }`}
                  >
                    <p className="text-xs font-semibold whitespace-nowrap">
                      {ch.name}
                    </p>
                    <p className="text-[10px] text-[#8B93A1] whitespace-nowrap">
                      {ch.modeLabel}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Cabecera de Escuadra Táctica o Sala Comunitaria */}
            {activeTacticalSquad ? (
              <div className="p-4 border-b border-[#222731] bg-[#12151B] space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-lg font-bold text-[#F1F3F5]">
                        {activeTacticalSquad.name}
                      </h2>
                      <span className="px-2 py-0.5 rounded-md bg-[#E2A43B]/15 border border-[#E2A43B]/40 text-[11px] font-semibold text-[#FBBF24]">
                        {activeTacticalSquad.specialty}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#1B2029] border border-[#2D3543] text-[11px] font-mono-tabular font-semibold text-[#D1D5DB]">
                        {activeTacticalSquad.members.length} / {activeSquadMaxMembers}{' '}
                        operadores
                      </span>
                    </div>
                    {activeTacticalSquad.description && (
                      <p className="mt-1 text-xs text-[#9CA3AF]">
                        {activeTacticalSquad.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isLeaderOfActiveSquad ? (
                      <>
                        <button
                          type="button"
                          disabled={activeSquadIsFull}
                          onClick={() => setInviteFriendOpen((v) => !v)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                            activeSquadIsFull
                              ? 'bg-[#1B2028] border border-[#2C3340] text-[#8B93A1] cursor-not-allowed'
                              : 'bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] cursor-pointer'
                          }`}
                        >
                          <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {activeSquadIsFull
                              ? `Escuadra completa (${activeSquadMaxMembers}/${activeSquadMaxMembers})`
                              : 'Invitar Operadores'}
                          </span>
                        </button>

                        {confirmDissolveId === activeTacticalSquad.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={
                                squadBusyAction ===
                                `dissolve-${activeTacticalSquad.id}`
                              }
                              onClick={() => handleDissolve(activeTacticalSquad)}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#991B1B] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                            >
                              Confirmar disolver
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDissolveId(null)}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#1C212A] text-xs text-[#D1D5DB] cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDissolveId(activeTacticalSquad.id)
                            }
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#261619] hover:bg-[#341D21] border border-[#5B2228] text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Disolver</span>
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={squadBusyAction === `remove-${profile.id}`}
                        onClick={() =>
                          handleRemoveMember(activeTacticalSquad, profile.id)
                        }
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#261619] hover:bg-[#341D21] border border-[#5B2228] text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Salir de la escuadra</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Roster actual de integrantes */}
                <div className="flex flex-wrap items-center gap-2">
                  {activeTacticalSquad.members.map((member) => {
                    const isSelf = member.userId === profile.id;
                    const memberIsLeader =
                      member.userId === activeTacticalSquad.leaderId;
                    const memberPlayer = isSelf
                      ? undefined
                      : member.profile ?? extraPlayersById[member.userId];
                    const memberName = isSelf
                      ? profile.gamerTag
                      : memberPlayer?.gamerTag || 'Operador';
                    const memberGender = isSelf
                      ? profile.gender
                      : memberPlayer?.gender;
                    const memberIsFounder = isSelf
                      ? isFounderEmail(profile.email) || Boolean(profile.isFounder)
                      : Boolean(memberPlayer?.isFounder);
                    const memberIsVip = isSelf
                      ? isVipActive(
                          profile.isVip,
                          profile.vipExpiresAt,
                          memberIsFounder
                        )
                      : isVipActive(
                          memberPlayer?.isVip,
                          memberPlayer?.vipExpiresAt,
                          memberIsFounder
                        );
                    const genderIcon =
                      memberGender === 'male'
                        ? CODLINK_ASSETS.genHombre
                        : memberGender === 'female'
                        ? CODLINK_ASSETS.genMujer
                        : null;

                    return (
                      <div
                        key={member.userId}
                        className="px-2.5 py-1.5 rounded-xl bg-[#0D1014] border border-[#232934] flex items-center gap-2"
                      >
                        <button
                          type="button"
                          disabled={!memberPlayer}
                          onClick={() =>
                            memberPlayer && onVisitPlayer(memberPlayer)
                          }
                          className={`flex items-center gap-2 min-w-0 ${
                            memberPlayer ? 'cursor-pointer' : 'cursor-default'
                          }`}
                        >
                          <OperatorAvatar
                            src={
                              isSelf
                                ? profile.avatarUrl
                                : memberPlayer?.avatarUrl ||
                                  CODLINK_ASSETS.monedaCalavera
                            }
                            alt={memberName}
                            isVip={memberIsVip}
                            vipExpiresAt={
                              isSelf
                                ? profile.vipExpiresAt
                                : memberPlayer?.vipExpiresAt
                            }
                            gender={memberGender}
                            isFounder={memberIsFounder}
                            founderFrameStyle={
                              isSelf
                                ? profile.founderFrameStyle
                                : memberPlayer?.founderFrameStyle
                            }
                            size="xs"
                          />
                          <div className="flex items-center gap-1 min-w-0">
                            {genderIcon && (
                              <img
                                src={genderIcon}
                                alt=""
                                aria-hidden="true"
                                referrerPolicy="no-referrer"
                                className="w-4 h-3 rounded object-cover shrink-0"
                              />
                            )}
                            <span className="text-xs font-semibold text-[#F1F3F5] truncate max-w-[110px]">
                              {memberName}
                            </span>
                            {memberIsLeader && (
                              <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[9px] font-bold text-[#FBBF24]">
                                <Crown
                                  className="w-2.5 h-2.5"
                                  aria-hidden="true"
                                />
                                Líder
                              </span>
                            )}
                          </div>
                        </button>

                        {isLeaderOfActiveSquad && !memberIsLeader && (
                          <button
                            type="button"
                            disabled={
                              squadBusyAction === `remove-${member.userId}`
                            }
                            onClick={() =>
                              handleRemoveMember(
                                activeTacticalSquad,
                                member.userId
                              )
                            }
                            title={`Expulsar a ${memberName}`}
                            aria-label={`Expulsar a ${memberName}`}
                            className="p-1 rounded-md text-[#FCA5A5] hover:bg-[#2A1B1E] cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Panel del Líder para invitar hasta 4 amigos */}
                {isLeaderOfActiveSquad &&
                  inviteFriendOpen &&
                  !activeSquadIsFull && (
                    <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#E2A43B]/40 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#FBBF24]">
                          Invitar amigos a {activeTacticalSquad.name} (quedan{' '}
                          {activeSquadMaxMembers -
                            activeTacticalSquad.members.length}{' '}
                          cupos)
                        </p>
                        <button
                          type="button"
                          onClick={() => setInviteFriendOpen(false)}
                          className="text-xs text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
                        >
                          Cerrar
                        </button>
                      </div>

                      <div className="relative">
                        <Search
                          className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          value={friendSearchQuery}
                          onChange={(e) => setFriendSearchQuery(e.target.value)}
                          placeholder="Buscar amigo por Gamer Tag o ID..."
                          className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                        />
                      </div>

                      {invitableFriends.length === 0 ? (
                        <p className="text-xs text-[#8B93A1]">
                          {acceptedFriendsForInvite.length === 0
                            ? 'Agrega amigos primero en COD LINK para poder reclutarlos a tu escuadra.'
                            : 'Todos tus amigos disponibles ya están en esta escuadra o no coinciden con la búsqueda.'}
                        </p>
                      ) : (
                        <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                          {invitableFriends.map((friend) => (
                            <div
                              key={friend.id}
                              className="p-2 rounded-xl bg-[#14171C] border border-[#232832] flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2 min-w-0">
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
                                  size="xs"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                                    {friend.gamerTag}
                                  </p>
                                  <p className="text-[10px] text-[#8B93A1] truncate">
                                    {friend.role} · ID:{' '}
                                    {friend.codUid || 'Operador'}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={
                                  squadBusyAction === `invite-${friend.id}`
                                }
                                onClick={() =>
                                  handleInviteFriend(activeTacticalSquad, friend)
                                }
                                className="min-h-[32px] px-3 py-1 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-bold shrink-0 cursor-pointer"
                              >
                                {squadBusyAction === `invite-${friend.id}`
                                  ? 'Reclutando...'
                                  : 'Reclutar'}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                {squadFeedback && (
                  <p
                    role="status"
                    className={`text-xs px-3 py-2 rounded-xl border ${
                      squadFeedback.ok
                        ? 'bg-[#16271F] border-emerald-500/40 text-[#A7F3D0]'
                        : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
                    }`}
                  >
                    {squadFeedback.message}
                  </p>
                )}
              </div>
            ) : (
              activePublicChannel && (
                <>
                  <div className="px-4 py-2.5 border-b border-[#1E232C] bg-[#12151B] flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-[#9CA3AF]">
                      {activePublicChannel.description}
                    </p>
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
                              setInviteMode(
                                e.target.value as SquadInviteMeta['mode']
                              )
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
                            onChange={(e) =>
                              setInviteSlots(Number(e.target.value))
                            }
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
                </>
              )
            )}

            {/* Hilo de mensajes grupales */}
            <div
              onClick={() => setOpenReactionMsgId(null)}
              className="p-3 sm:p-4 space-y-3.5 min-h-[320px] max-h-[440px] overflow-y-auto overflow-x-hidden bg-[#0B0D10]"
            >
              {currentMessages.length === 0 ? (
                <div className="py-12 text-center">
                  <Shield className="w-8 h-8 text-[#4B5563] mx-auto mb-2" />
                  <p className="text-xs font-semibold text-[#D1D5DB]">
                    {activeTacticalSquad
                      ? `Chat Táctico de ${activeTacticalSquad.name}`
                      : 'Sala comunitaria lista'}
                  </p>
                  <p className="mt-1 text-[11px] text-[#8B93A1]">
                    Envía el primer mensaje táctico, nota de voz o captura a tu escuadra.
                  </p>
                </div>
              ) : (
                currentMessages.map((msg) => {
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
                        targetPlayer?.vipExpiresAt ?? msg.senderVipExpiresAt,
                        senderIsFounder
                      );
                  const senderGender = isMine
                    ? profile.gender
                    : targetPlayer?.gender ?? msg.senderGender;
                  const senderVipExpiresAt = isMine
                    ? profile.vipExpiresAt
                    : targetPlayer?.vipExpiresAt ?? msg.senderVipExpiresAt;
                  const senderFounderFrameStyle = isMine
                    ? profile.founderFrameStyle
                    : targetPlayer?.founderFrameStyle ??
                      msg.senderFounderFrameStyle;
                  const senderIsSquadLeader = Boolean(
                    activeTacticalSquad &&
                      msg.senderId === activeTacticalSquad.leaderId
                  );
                  const genderIcon =
                    senderGender === 'male'
                      ? CODLINK_ASSETS.genHombre
                      : senderGender === 'female'
                      ? CODLINK_ASSETS.genMujer
                      : null;

                  const invite = msg.squadInvite;
                  const hasJoined = invite?.joinedTags.includes(
                    profile.gamerTag
                  );
                  const msgReactions = messageReactions[msg.id];
                  const isPickerOpen = openReactionMsgId === msg.id;

                  return (
                    <div key={msg.id} className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        disabled={!targetPlayer}
                        onClick={() =>
                          targetPlayer && onVisitPlayer(targetPlayer)
                        }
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
                        onClick={(e) => {
                          if (!onToggleSquadMessageReaction) return;
                          if (
                            (e.target as HTMLElement).closest(
                              'button, a, audio'
                            )
                          ) {
                            return;
                          }
                          e.stopPropagation();
                          setOpenReactionMsgId((prev) =>
                            prev === msg.id ? null : msg.id
                          );
                        }}
                        className={`flex-1 min-w-0 rounded-xl px-3 sm:px-3.5 py-2.5 border ${
                          onToggleSquadMessageReaction ? 'cursor-pointer' : ''
                        } ${
                          invite
                            ? 'bg-[#171510] border-[#E2A43B]/40'
                            : 'bg-[#14171C] border-[#222731]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            {genderIcon && (
                              <img
                                src={genderIcon}
                                alt=""
                                aria-hidden="true"
                                referrerPolicy="no-referrer"
                                className="w-4 h-3 rounded object-cover shrink-0"
                              />
                            )}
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
                            {senderIsSquadLeader && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                                <Crown
                                  className="w-2.5 h-2.5"
                                  aria-hidden="true"
                                />
                                Líder
                              </span>
                            )}
                            {senderIsFounder && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                                <Award
                                  className="w-2.5 h-2.5"
                                  aria-hidden="true"
                                />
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
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular text-[#6B7280]">
                              <span>{msg.timestampLabel}</span>
                              {isMine &&
                                (msg.isOptimistic || msg.id.startsWith('sqm-opt-') ? (
                                  <Clock
                                    className="w-3 h-3 text-[#6B7280]"
                                    aria-label="Enviando"
                                  />
                                ) : (
                                  <Check
                                    className="w-3 h-3 text-emerald-400"
                                    aria-label="Enviado"
                                  />
                                ))}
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
                            <VoiceNotePlayer
                              voiceNote={msg.voiceNote}
                              variant="dark"
                            />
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
                                · {invite.joinedTags.length}/
                                {invite.slotsOpen + 1} en lista
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                onToggleJoinSquadInvite(
                                  resolvedChannelId,
                                  msg.id
                                )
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

                        {onToggleSquadMessageReaction && (
                          <div className="mt-1.5 flex flex-col items-start">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <ChatReactionTriggerButton
                                isOpen={isPickerOpen}
                                onToggleOpen={() =>
                                  setOpenReactionMsgId((prev) =>
                                    prev === msg.id ? null : msg.id
                                  )
                                }
                              />
                              <ChatReactionCounters
                                summary={msgReactions}
                                onToggle={(reaction) =>
                                  onToggleSquadMessageReaction(
                                    resolvedChannelId,
                                    msg,
                                    reaction
                                  )
                                }
                              />
                            </div>
                            {isPickerOpen && (
                              <ChatReactionPicker
                                summary={msgReactions}
                                onSelect={(reaction) => {
                                  onToggleSquadMessageReaction(
                                    resolvedChannelId,
                                    msg,
                                    reaction
                                  );
                                  setOpenReactionMsgId(null);
                                }}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={squadBottomRef} />
            </div>

            <div className="p-3 sm:p-4 border-t border-[#222731] bg-[#14171C]">
              <VoiceChatBar
                draft={draft}
                onDraftChange={setDraft}
                onSubmitText={handleSendGroup}
                onSendVoiceNote={(voiceNote) =>
                  onSendSquadMessage(resolvedChannelId, '', undefined, voiceNote)
                }
                onSendImageMessage={(imageUrl, caption) =>
                  onSendSquadMessage(
                    resolvedChannelId,
                    caption,
                    undefined,
                    undefined,
                    imageUrl
                  )
                }
                placeholder={`Escribe en ${
                  activeTacticalSquad?.name ||
                  activePublicChannel?.name ||
                  'la escuadra'
                }...`}
                submitAriaLabel="Enviar al chat de escuadra"
              />
            </div>
          </section>
        </div>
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
                const unreadCount = unreadByPeerId[player.id] ?? 0;
                const cleanLastMsgText = lastMsg
                  ? extractPurchaseRequestFromMessageText(lastMsg.text).cleanText
                  : '';
                const rank = getRankById(player.equippedRankId);
                const isFriend = profile.friendIds.includes(player.id);

                return (
                  <div
                    key={player.id}
                    className={`p-3.5 rounded-xl bg-[#0F1216] border flex items-center justify-between gap-3 ${
                      unreadCount > 0
                        ? 'border-[#EF4444]/55 bg-[#151216]'
                        : 'border-[#222731]'
                    }`}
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
                        <p
                          className={`text-xs truncate ${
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
                            : `${player.role} · Sin mensajes aún`}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {unreadCount > 0 && (
                        <span
                          aria-label={`${unreadCount} mensajes sin leer`}
                          className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#EF4444] text-white text-[11px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none"
                        >
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                      {lastMsg && (
                        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono-tabular text-[#6B7280]">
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
