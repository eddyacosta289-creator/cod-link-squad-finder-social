import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Ban,
  Check,
  Clock,
  Crown,
  ImagePlus,
  Inbox,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Search,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  Trash2,
  Unlock,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { SQUAD_CHANNELS } from '../data/players';
import { getRankById } from '../data/ranks';
import { uploadSquadCoverMedia } from '../services/mediaStorageService';
import {
  FOUNDER_BADGE_LABEL,
  isFounderEmail,
  isFounderGamerTag,
  isVipActive,
} from '../services/sessionService';
import { MAX_OWNED_SQUADS_PER_USER } from '../services/tacticalSquadService';
import {
  ChatMessage,
  ChatMessageReactionSummary,
  ChatReactionType,
  OtherPlayerProfile,
  SquadInviteMeta,
  SquadJoinMode,
  SquadRequestRecord,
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
import { SquadVoiceVideoRoom } from './SquadVoiceVideoRoom';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';
import {
  ChatImageBubble,
  ChatImageLightbox,
  VoiceChatBar,
  VoiceNotePlayer,
} from './VoiceChatControls';

interface EscuadraViewProps {
  profile: UserProfile;
  squadMessages: Record<string, ChatMessage[]>;
  tacticalSquads?: TacticalSquad[];
  allTacticalSquads?: TacticalSquad[];
  squadRequests?: SquadRequestRecord[];
  selectedChannelId?: string | null;
  onSelectChannelId?: (channelId: string) => void;
  onOpenCreateSquad?: () => void;
  onCreateSquad?: (input: {
    name: string;
    mode: string;
    maxMembers: number;
    joinMode?: SquadJoinMode;
    specialty: string;
    description?: string;
    coverImageUrl?: string;
    leaderName?: string;
  }) => Promise<boolean>;
  onUpdateSquad?: (input: {
    squad: TacticalSquad;
    name: string;
    mode: string;
    specialty: string;
    maxMembers: number;
    joinMode?: SquadJoinMode;
    description?: string;
    coverImageUrl?: string | null;
    newLeaderId?: string;
  }) => Promise<{ ok: boolean; message: string }>;
  createSquadError?: string;
  onJoinSquad?: (
    squad: TacticalSquad
  ) => Promise<{ ok: boolean; message: string }>;
  onRequestJoinSquad?: (
    squad: TacticalSquad
  ) => Promise<{ ok: boolean; message: string }>;
  onInviteFriendToSquad?: (
    squad: TacticalSquad,
    friend: OtherPlayerProfile
  ) => Promise<{ ok: boolean; message: string }>;
  onInvitePlayerToSquad?: (
    squad: TacticalSquad,
    targetPlayer: OtherPlayerProfile
  ) => Promise<{ ok: boolean; message: string }>;
  onRespondSquadRequest?: (
    request: SquadRequestRecord,
    squad: TacticalSquad,
    decision: 'aceptada' | 'rechazada'
  ) => Promise<{ ok: boolean; message: string }>;
  onRemoveSquadMember?: (
    squad: TacticalSquad,
    targetUserId: string
  ) => Promise<{ ok: boolean; message: string }>;
  onDissolveSquad?: (
    squad: TacticalSquad
  ) => Promise<{ ok: boolean; message: string }>;
  blockedIds?: string[];
  blockedByMeIds?: string[];
  blockedReasonsById?: Record<string, string>;
  onBlockPlayer?: (playerId: string, reason?: string) => Promise<void> | void;
  onUnblockPlayer?: (playerId: string) => void;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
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

type ChatSpaceTab = 'grupal' | 'bloqueados';
type AvailableSquadFilter = 'all' | 'open' | 'BR' | 'MJ';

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

const SQUAD_CLASS_ROLES = [
  'Rusher',
  'Sniper',
  'Support',
  'Slayer',
  'Recon',
  'IGL',
  'Flex',
] as const;

function getSquadModeBadgeClasses(mode?: string): string {
  const m = (mode || '').toUpperCase();
  if (m === 'BR') {
    return 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300';
  }
  if (m === 'MJ') {
    return 'bg-sky-500/15 border-sky-400/50 text-sky-300';
  }
  return 'bg-[#E2A43B]/15 border-[#E2A43B]/45 text-[#FBBF24]';
}

export const EscuadraView: React.FC<EscuadraViewProps> = ({
  profile,
  squadMessages,
  tacticalSquads = [],
  allTacticalSquads,
  squadRequests = [],
  selectedChannelId = null,
  onSelectChannelId,
  onOpenCreateSquad,
  onCreateSquad,
  onUpdateSquad,
  createSquadError = '',
  onJoinSquad,
  onRequestJoinSquad,
  onInviteFriendToSquad,
  onInvitePlayerToSquad,
  onRespondSquadRequest,
  onRemoveSquadMember,
  onDissolveSquad,
  blockedIds = [],
  blockedByMeIds = [],
  blockedReasonsById = {},
  onBlockPlayer,
  onUnblockPlayer,
  extraPlayersById = {},
  onSendSquadMessage,
  onToggleJoinSquadInvite,
  messageReactions = {},
  onToggleSquadMessageReaction,
  onOpenPrivateChat,
  onVisitPlayer,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const [spaceTab, setSpaceTab] = useState<ChatSpaceTab>('grupal');
  const [internalChannelId, setInternalChannelId] = useState<string>(
    tacticalSquads[0]?.id || SQUAD_CHANNELS[0].id
  );
  const [draft, setDraft] = useState('');
  const [expandedImageUrl, setExpandedImageUrl] = useState<string | null>(null);
  const [openReactionMsgId, setOpenReactionMsgId] = useState<string | null>(
    null
  );

  // Gestión de escuadra táctica (invitar jugadores, solicitudes, expulsar, salir, disolver)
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
  const [confirmLeaveId, setConfirmLeaveId] = useState<string | null>(null);

  // Formulario inline compacto "Crear escuadra"
  const [inlineCreateOpen, setInlineCreateOpen] = useState(
    tacticalSquads.length === 0
  );
  const [creatorNameInput, setCreatorNameInput] = useState(
    profile.gamerTag || ''
  );
  const [newSquadName, setNewSquadName] = useState('');
  const [newSquadRole, setNewSquadRole] = useState<string>(
    SQUAD_CLASS_ROLES[0]
  );
  const [newSquadMode, setNewSquadMode] = useState<'BR' | 'MJ'>('BR');
  const [newSquadJoinMode, setNewSquadJoinMode] =
    useState<SquadJoinMode>('abierta');
  const [newSquadCoverUrl, setNewSquadCoverUrl] = useState('');
  const [uploadingInlineCover, setUploadingInlineCover] = useState(false);
  const inlineCoverInputRef = useRef<HTMLInputElement | null>(null);
  const [creatingInline, setCreatingInline] = useState(false);
  const [inlineCreateError, setInlineCreateError] = useState('');
  const [inlineCreateSuccess, setInlineCreateSuccess] = useState('');

  // Modal de edición de escuadra (dueño/líder o Fundador)
  const [editingSquad, setEditingSquad] = useState<TacticalSquad | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<string>(SQUAD_CLASS_ROLES[0]);
  const [editMode, setEditMode] = useState<string>('BR');
  const [editJoinMode, setEditJoinMode] = useState<SquadJoinMode>('abierta');
  const [editMaxMembers, setEditMaxMembers] = useState<number>(5);
  const [editDescription, setEditDescription] = useState('');
  const [editCoverUrl, setEditCoverUrl] = useState<string>('');
  const [editNewLeaderId, setEditNewLeaderId] = useState<string>('');
  const [uploadingEditCover, setUploadingEditCover] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');
  const editCoverInputRef = useRef<HTMLInputElement | null>(null);

  // Panel de administración (solo líder/creador o Fundador)
  const [adminPanelOpen, setAdminPanelOpen] = useState(true);
  const [adminSearchQuery, setAdminSearchQuery] = useState('');
  const [localBlockedBySquad, setLocalBlockedBySquad] = useState<
    Record<string, string[]>
  >({});

  // Formulario "+ Armar escuadra" dentro del chat comunitario
  const [recruitOpen, setRecruitOpen] = useState(false);
  const [inviteMode, setInviteMode] =
    useState<SquadInviteMeta['mode']>('MJ Ranked');
  const [inviteRole, setInviteRole] =
    useState<SquadInviteMeta['neededRole']>('Rusher');
  const [inviteSlots, setInviteSlots] = useState<number>(1);
  const [inviteNote, setInviteNote] = useState('');

  // Filtros en Buscar Escuadras
  const [squadSearchQuery, setSquadSearchQuery] = useState('');
  const [availableFilter, setAvailableFilter] =
    useState<AvailableSquadFilter>('all');
  const [availableFeedback, setAvailableFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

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

  const handleInvitePlayer = async (
    squad: TacticalSquad,
    targetPlayer: OtherPlayerProfile
  ) => {
    const handler = onInvitePlayerToSquad ?? onInviteFriendToSquad;
    if (!handler) return;
    setSquadBusyAction(`invite-${targetPlayer.id}`);
    setSquadFeedback(null);
    const res = await handler(squad, targetPlayer);
    setSquadFeedback(res);
    setSquadBusyAction(null);
  };

  const handleRequestJoin = async (squad: TacticalSquad) => {
    if (!onRequestJoinSquad) return;
    setSquadBusyAction(`req-${squad.id}`);
    setAvailableFeedback(null);
    const res = await onRequestJoinSquad(squad);
    setAvailableFeedback(res);
    setSquadBusyAction(null);
  };

  const handleRespondRequest = async (
    req: SquadRequestRecord,
    squad: TacticalSquad,
    decision: 'aceptada' | 'rechazada',
    targetContext: 'available' | 'squad' = 'squad'
  ) => {
    if (!onRespondSquadRequest) return;
    setSquadBusyAction(`resp-${req.id}-${decision}`);
    if (targetContext === 'available') {
      setAvailableFeedback(null);
    } else {
      setSquadFeedback(null);
    }
    const res = await onRespondSquadRequest(req, squad, decision);
    if (targetContext === 'available') {
      setAvailableFeedback(res);
    } else {
      setSquadFeedback(res);
    }
    setSquadBusyAction(null);
    if (res.ok && decision === 'aceptada' && req.userId === profile.id) {
      setActiveChannel(squad.id);
    }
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
    setConfirmLeaveId(null);
    setSquadBusyAction(null);
  };

  const handleJoinSquad = async (squad: TacticalSquad) => {
    if (!onJoinSquad) return;
    setSquadBusyAction(`join-${squad.id}`);
    setAvailableFeedback(null);
    const res = await onJoinSquad(squad);
    setAvailableFeedback(res);
    setSquadBusyAction(null);
    if (res.ok) {
      setActiveChannel(squad.id);
    }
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

  const openEditSquadModal = (squad: TacticalSquad) => {
    setEditingSquad(squad);
    setEditName(squad.name);
    setEditRole(squad.specialty || SQUAD_CLASS_ROLES[0]);
    setEditMode(squad.mode || 'BR');
    setEditJoinMode(squad.joinMode === 'solicitud' ? 'solicitud' : 'abierta');
    setEditMaxMembers(Math.min(5, Math.max(2, squad.maxMembers || 5)));
    setEditDescription(squad.description || '');
    setEditCoverUrl(squad.coverImageUrl || '');
    setEditNewLeaderId(squad.leaderId || '');
    setEditError('');
  };

  const handleInlineCoverUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setInlineCreateError('');
    setUploadingInlineCover(true);
    try {
      const res = await uploadSquadCoverMedia(file);
      setNewSquadCoverUrl(res.url);
    } catch (err) {
      setInlineCreateError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la imagen de portada.'
      );
    } finally {
      setUploadingInlineCover(false);
      if (inlineCoverInputRef.current) inlineCoverInputRef.current.value = '';
    }
  };

  const handleEditCoverUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditError('');
    setUploadingEditCover(true);
    try {
      const res = await uploadSquadCoverMedia(file);
      setEditCoverUrl(res.url);
    } catch (err) {
      setEditError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la imagen de portada.'
      );
    } finally {
      setUploadingEditCover(false);
      if (editCoverInputRef.current) editCoverInputRef.current.value = '';
    }
  };

  const handleSaveEditedSquad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSquad || !onUpdateSquad) return;
    setEditError('');
    const cleanName = editName.trim();
    if (cleanName.length < 2) {
      setEditError('El nombre debe tener al menos 2 caracteres.');
      return;
    }
    setSavingEdit(true);
    try {
      const res = await onUpdateSquad({
        squad: editingSquad,
        name: cleanName,
        mode: editMode,
        specialty: editRole.trim() || 'Rusher',
        maxMembers: Math.min(5, Math.max(editingSquad.members.length, editMaxMembers)),
        joinMode: editJoinMode,
        description: editDescription.trim() || undefined,
        coverImageUrl: editCoverUrl ? editCoverUrl : null,
        newLeaderId:
          isFounderUser && editNewLeaderId && editNewLeaderId !== editingSquad.leaderId
            ? editNewLeaderId
            : undefined,
      });
      if (!res.ok) {
        setEditError(res.message);
        return;
      }
      setSquadFeedback({ ok: true, message: res.message });
      setEditingSquad(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleInlineCreateSquad = async (e: React.FormEvent) => {
    e.preventDefault();
    setInlineCreateError('');
    setInlineCreateSuccess('');
    if (
      !isFounderUser &&
      ownedSquadsCount >= MAX_OWNED_SQUADS_PER_USER
    ) {
      setInlineCreateError(
        `Has alcanzado el límite de ${MAX_OWNED_SQUADS_PER_USER} escuadras administradas. Elimina una para crear otra.`
      );
      return;
    }
    const cleanLeader = creatorNameInput.trim() || profile.gamerTag;
    const cleanName = newSquadName.trim();
    if (cleanName.length < 2) {
      setInlineCreateError(
        'Ingresa un nombre para la escuadra (mínimo 2 caracteres).'
      );
      return;
    }
    if (!onCreateSquad) {
      onOpenCreateSquad?.();
      return;
    }
    setCreatingInline(true);
    try {
      const ok = await onCreateSquad({
        name: cleanName,
        mode: newSquadMode,
        maxMembers: 5,
        joinMode: newSquadJoinMode,
        specialty: newSquadRole,
        description: `Creada por ${cleanLeader} · Clase principal: ${newSquadRole}`,
        coverImageUrl: newSquadCoverUrl || undefined,
        leaderName: cleanLeader,
      });
      if (ok) {
        setNewSquadName('');
        setNewSquadCoverUrl('');
        setInlineCreateSuccess(`Escuadra "${cleanName}" creada correctamente.`);
        setInlineCreateOpen(false);
      } else {
        setInlineCreateError(
          createSquadError || 'No se pudo crear la escuadra. Intenta nuevamente.'
        );
      }
    } finally {
      setCreatingInline(false);
    }
  };

  const handleBlockUserFromSquad = async (
    squad: TacticalSquad,
    targetUserId: string,
    targetName: string
  ) => {
    if (!targetUserId || targetUserId === profile.id) return;
    setSquadBusyAction(`block-${targetUserId}`);
    setSquadFeedback(null);
    try {
      const isCurrentlyMember = squad.members.some(
        (m) => m.userId === targetUserId
      );
      if (isCurrentlyMember && onRemoveSquadMember) {
        await onRemoveSquadMember(squad, targetUserId);
      }
      if (onBlockPlayer) {
        await onBlockPlayer(
          targetUserId,
          `Bloqueado de la escuadra "${squad.name}"`
        );
      }
      setLocalBlockedBySquad((prev) => ({
        ...prev,
        [squad.id]: Array.from(
          new Set([...(prev[squad.id] ?? []), targetUserId])
        ),
      }));
      setSquadFeedback({
        ok: true,
        message: `${targetName} fue bloqueado de la escuadra "${squad.name}".`,
      });
    } finally {
      setSquadBusyAction(null);
    }
  };

  const otherPlayers = Object.values(extraPlayersById).filter(
    (p) =>
      p.id !== profile.id &&
      p.gamerTag.toLowerCase() !== profile.gamerTag.toLowerCase() &&
      !blockedIds.includes(p.id)
  );

  const isFounderUser =
    isFounderEmail(profile.email) ||
    Boolean(
      profile.isFounder && isFounderGamerTag(profile.gamerTag, profile.email)
    );
  const ownedSquadsCount = (
    allTacticalSquads && allTacticalSquads.length > 0
      ? allTacticalSquads
      : tacticalSquads
  ).filter((s) => s.leaderId === profile.id).length;
  const reachedOwnedSquadsLimit =
    !isFounderUser && ownedSquadsCount >= MAX_OWNED_SQUADS_PER_USER;
  const isLeaderOfActiveSquad = Boolean(
    activeTacticalSquad && activeTacticalSquad.leaderId === profile.id
  );
  const canAdminActiveSquad = Boolean(
    activeTacticalSquad && (isLeaderOfActiveSquad || isFounderUser)
  );
  const isMemberOfActiveSquad = Boolean(
    activeTacticalSquad &&
      (activeTacticalSquad.leaderId === profile.id ||
        activeTacticalSquad.members.some((m) => m.userId === profile.id))
  );
  const activeSquadMaxMembers = Math.min(
    5,
    Math.max(2, activeTacticalSquad?.maxMembers || 5)
  );
  const activeSquadIsFull = Boolean(
    activeTacticalSquad &&
      activeTacticalSquad.members.length >= activeSquadMaxMembers
  );

  const invitableOperators = activeTacticalSquad
    ? otherPlayers
        .filter(
          (p) => !activeTacticalSquad.members.some((m) => m.userId === p.id)
        )
        .filter((p) => {
          const q = friendSearchQuery.trim().toLowerCase();
          if (!q) return true;
          return (
            p.gamerTag.toLowerCase().includes(q) ||
            (p.codUid ?? '').toLowerCase().includes(q) ||
            p.role.toLowerCase().includes(q)
          );
        })
        .sort((a, b) => {
          const aFriend = profile.friendIds.includes(a.id) ? 1 : 0;
          const bFriend = profile.friendIds.includes(b.id) ? 1 : 0;
          if (aFriend !== bFriend) return bFriend - aFriend;
          const aOnline = a.isOnline ? 1 : 0;
          const bOnline = b.isOnline ? 1 : 0;
          if (aOnline !== bOnline) return bOnline - aOnline;
          return a.gamerTag.localeCompare(b.gamerTag);
        })
    : [];

  const pendingJoinRequestsForActiveSquad = activeTacticalSquad
    ? squadRequests.filter(
        (r) =>
          r.squadId === activeTacticalSquad.id &&
          r.requestType === 'solicitud' &&
          r.status === 'pendiente' &&
          !blockedIds.includes(r.userId) &&
          !activeTacticalSquad.members.some((m) => m.userId === r.userId)
      )
    : [];

  const pendingInvitedUserIdsForActiveSquad = new Set(
    activeTacticalSquad
      ? squadRequests
          .filter(
            (r) =>
              r.squadId === activeTacticalSquad.id &&
              r.requestType === 'invitacion' &&
              r.status === 'pendiente'
          )
          .map((r) => r.userId)
      : []
  );

  const myBlockedIds = Array.from(
    new Set([...(profile.blockedIds ?? []), ...blockedByMeIds])
  ).filter((id) => id && id !== profile.id);

  const visibleAllSquads = (
    allTacticalSquads && allTacticalSquads.length > 0
      ? allTacticalSquads
      : tacticalSquads
  ).filter((s) => !blockedIds.includes(s.leaderId));

  const incomingInvitesForMe = squadRequests.filter(
    (r) =>
      r.userId === profile.id &&
      r.requestType === 'invitacion' &&
      r.status === 'pendiente' &&
      !blockedIds.includes(r.leaderUserId || '')
  );

  const myPendingRequestSquadIds = new Set(
    squadRequests
      .filter(
        (r) =>
          r.userId === profile.id &&
          r.requestType === 'solicitud' &&
          r.status === 'pendiente'
      )
      .map((r) => r.squadId)
  );

  const incomingInviteBySquadId: Record<string, SquadRequestRecord> = {};
  for (const inv of incomingInvitesForMe) {
    if (!incomingInviteBySquadId[inv.squadId]) {
      incomingInviteBySquadId[inv.squadId] = inv;
    }
  }

  const filteredAvailableSquads = visibleAllSquads.filter((sq) => {
    const maxSlots = Math.min(5, sq.maxMembers || 5);
    if (availableFilter === 'open' && sq.members.length >= maxSlots) {
      return false;
    }
    if (availableFilter === 'BR' && (sq.mode || '').toUpperCase() !== 'BR') {
      return false;
    }
    if (availableFilter === 'MJ' && (sq.mode || '').toUpperCase() !== 'MJ') {
      return false;
    }
    const q = squadSearchQuery.trim().toLowerCase();
    if (q) {
      const hay = `${sq.name} ${sq.mode || ''} ${sq.specialty} ${
        sq.description || ''
      }`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-3 max-w-full overflow-x-hidden">
      {/* Encabezado compacto exclusivo de Escuadras (hasta 5 jugadores) y Bloqueados */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5]">
              Escuadras Tácticas y Chat
            </h1>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Equipos de hasta 5 jugadores (BR o MJ), cupos abiertos y salas de escuadra.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {(onCreateSquad || onOpenCreateSquad) && (
              <button
                type="button"
                onClick={() => {
                  setSpaceTab('grupal');
                  setInlineCreateOpen((prev) => !prev);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Crear Escuadra</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731] w-full sm:w-fit">
              <button
                type="button"
                onClick={() => setSpaceTab('grupal')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  spaceTab === 'grupal'
                    ? 'bg-[#1F252F] text-[#E2A43B] ring-1 ring-[#E2A43B]/45'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Escuadras ({visibleAllSquads.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSpaceTab('bloqueados')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  spaceTab === 'bloqueados'
                    ? 'bg-[#281518] text-[#FCA5A5] ring-1 ring-[#EF4444]/40'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Bloqueados</span>
                {myBlockedIds.length > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none">
                    {myBlockedIds.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {spaceTab === 'grupal' ? (
        <div className="space-y-4">
          {/* Lista "Mis Escuadras" */}
          <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <Shield className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#F1F3F5]">
                  Mis Escuadras ({tacticalSquads.length})
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[#1A202B] border border-[#2C3546] text-[10px] font-semibold text-[#CBD5E1]">
                  {isFounderUser
                    ? `Administradas: ${ownedSquadsCount} · Sin límite (Fundador)`
                    : `Administradas: ${ownedSquadsCount}/${MAX_OWNED_SQUADS_PER_USER}`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenCreateSquad && (
                  <button
                    type="button"
                    onClick={onOpenCreateSquad}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1B212B] hover:bg-[#242C38] border border-[#2F394A] text-xs font-semibold text-[#D1D5DB] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Avanzado</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInlineCreateOpen((v) => !v)}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1B212B] hover:bg-[#242C38] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer"
                >
                  {inlineCreateOpen ? (
                    <>
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ocultar formulario</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Crear escuadra</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {inlineCreateSuccess && (
              <p
                role="status"
                className="text-xs px-3 py-2 rounded-xl border bg-[#16271F] border-emerald-500/40 text-[#A7F3D0]"
              >
                {inlineCreateSuccess}
              </p>
            )}

            {/* Formulario compacto inline para crear escuadra */}
            {inlineCreateOpen && (
              <form
                onSubmit={handleInlineCreateSquad}
                className="rounded-xl bg-[#0F1218] border border-[#E2A43B]/45 overflow-hidden"
              >
                {/* Encabezado con nombre grande y líder/creador a un lado */}
                <div className="relative bg-[#131722] border-b border-[#252D3D]">
                  {newSquadCoverUrl && (
                    <div className="relative h-28 sm:h-36 w-full bg-[#090B0E]">
                      <img
                        src={newSquadCoverUrl}
                        alt="Portada de la nueva escuadra"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0F1218] via-[#0F1218]/35 to-transparent" />
                      <button
                        type="button"
                        onClick={() => setNewSquadCoverUrl('')}
                        aria-label="Quitar portada"
                        className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/75 hover:bg-[#7F1D1D] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <p className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5] leading-tight truncate">
                        {newSquadName.trim() || 'Nueva Escuadra'}
                      </p>
                      <p className="text-[11px] text-[#E2A43B]">
                        {newSquadRole} · {newSquadMode} · Máx. 5 integrantes · Permanente
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E2A43B]/15 border border-[#E2A43B]/45 text-xs font-bold text-[#FBBF24] shrink-0">
                      <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        Líder: {creatorNameInput.trim() || profile.gamerTag}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="p-3.5 sm:p-4 space-y-3">
                  {/* Carga de portada / captura */}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={inlineCoverInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleInlineCoverUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingInlineCover}
                      onClick={() => inlineCoverInputRef.current?.click()}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#191F29] hover:bg-[#222A38] border border-[#313A4B] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <ImagePlus
                        className="w-4 h-4 text-[#E2A43B]"
                        aria-hidden="true"
                      />
                      <span>
                        {uploadingInlineCover
                          ? 'Subiendo imagen...'
                          : newSquadCoverUrl
                          ? 'Cambiar imagen / captura'
                          : 'Subir imagen o captura de portada'}
                      </span>
                    </button>
                    {reachedOwnedSquadsLimit && (
                      <span className="text-[11px] font-semibold text-[#FCA5A5]">
                        Límite alcanzado ({MAX_OWNED_SQUADS_PER_USER}/
                        {MAX_OWNED_SQUADS_PER_USER} escuadras).
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    <div>
                      <label
                        htmlFor="inline-squad-leader"
                        className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                      >
                        Líder / creador
                      </label>
                      <input
                        id="inline-squad-leader"
                        type="text"
                        value={creatorNameInput}
                        onChange={(e) => setCreatorNameInput(e.target.value)}
                        placeholder="Tu nombre de operador"
                        maxLength={32}
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#141820] border border-[#283040] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="inline-squad-name"
                        className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                      >
                        Nombre de la escuadra
                      </label>
                      <input
                        id="inline-squad-name"
                        type="text"
                        required
                        value={newSquadName}
                        onChange={(e) => setNewSquadName(e.target.value)}
                        placeholder="Ej. Lobos Tácticos"
                        maxLength={40}
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#141820] border border-[#283040] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="inline-squad-role"
                        className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                      >
                        Rol / clase principal
                      </label>
                      <select
                        id="inline-squad-role"
                        value={newSquadRole}
                        onChange={(e) => setNewSquadRole(e.target.value)}
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#141820] border border-[#283040] text-xs text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                      >
                        {SQUAD_CLASS_ROLES.map((roleOpt) => (
                          <option key={roleOpt} value={roleOpt}>
                            {roleOpt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="block text-[11px] font-medium text-[#CBD5E1] mb-1">
                        Modo
                      </span>
                      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[#141820] border border-[#283040] min-h-[38px]">
                        {(['BR', 'MJ'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setNewSquadMode(m)}
                            className={`rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                              newSquadMode === m
                                ? 'bg-[#E2A43B] text-[#0B0D10]'
                                : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="inline-squad-access"
                        className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                      >
                        Acceso
                      </label>
                      <select
                        id="inline-squad-access"
                        value={newSquadJoinMode}
                        onChange={(e) =>
                          setNewSquadJoinMode(
                            e.target.value === 'solicitud'
                              ? 'solicitud'
                              : 'abierta'
                          )
                        }
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#141820] border border-[#283040] text-xs text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                      >
                        <option value="abierta">Entrada libre</option>
                        <option value="solicitud">Con aprobación</option>
                      </select>
                    </div>
                  </div>

                  {inlineCreateError && (
                    <p className="text-xs text-[#FCA5A5] font-medium">
                      {inlineCreateError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setInlineCreateOpen(false)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1C212A] hover:bg-[#262D3A] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={creatingInline || reachedOwnedSquadsLimit}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {creatingInline ? 'Creando...' : 'Crear escuadra'}
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            )}

            {tacticalSquads.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-xs text-[#9CA3AF]">
                  {visibleAllSquads.length === 0
                    ? 'Aún no hay escuadras registradas. Crea la primera escuadra usando el formulario de arriba.'
                    : 'Todavía no perteneces a ninguna escuadra. Crea una o únete a una escuadra disponible abajo.'}
                </p>
                {!inlineCreateOpen && (
                  <button
                    type="button"
                    onClick={() => setInlineCreateOpen(true)}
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
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-2 ${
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
                            {squad.mode && (
                              <span
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${getSquadModeBadgeClasses(
                                  squad.mode
                                )}`}
                              >
                                {squad.mode}
                              </span>
                            )}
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
                          {squad.members.length} / {maxSlots} cupos
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[#1D222B]">
                        {squad.members.slice(0, 5).map((m) => {
                          const isSelf = m.userId === profile.id;
                          const mp = isSelf
                            ? undefined
                            : m.profile ?? extraPlayersById[m.userId];
                          const mName = isSelf
                            ? profile.gamerTag
                            : mp?.gamerTag || 'Operador';
                          return (
                            <span
                              key={m.userId}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#141820] border border-[#232934] text-[10px] text-[#D1D5DB]"
                            >
                              {m.userId === squad.leaderId && (
                                <Crown
                                  className="w-2.5 h-2.5 text-[#FBBF24] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="truncate max-w-[78px]">
                                {mName}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Invitaciones recibidas a escuadras */}
          {incomingInvitesForMe.length > 0 && (
            <section className="bg-[#16150E] border border-[#E2A43B]/50 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Inbox className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-[#FBBF24]">
                    Invitaciones a Escuadras ({incomingInvitesForMe.length})
                  </h2>
                </div>
                <span className="text-[11px] text-[#D1D5DB]">
                  Acepta o rechaza con un toque
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {incomingInvitesForMe.map((inv) => {
                  const invSquad = visibleAllSquads.find(
                    (s) => s.id === inv.squadId
                  );
                  if (!invSquad) return null;
                  const maxSlots = Math.min(5, invSquad.maxMembers || 5);
                  const isFull = invSquad.members.length >= maxSlots;
                  const leaderPlayer = extraPlayersById[invSquad.leaderId];
                  return (
                    <div
                      key={`inv-card-${inv.id}`}
                      className="p-3 rounded-xl bg-[#0F1216] border border-[#2D2A1B] flex flex-wrap items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[#F1F3F5] truncate">
                            {invSquad.name}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${getSquadModeBadgeClasses(
                              invSquad.mode
                            )}`}
                          >
                            {invSquad.mode || 'MJ'}
                          </span>
                          <span className="text-[10px] font-mono-tabular text-[#D1D5DB]">
                            {invSquad.members.length}/{maxSlots} jugadores
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#9CA3AF] truncate">
                          Líder: {leaderPlayer?.gamerTag || 'Comandante'} ·{' '}
                          {inv.createdAtLabel}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={
                            isFull ||
                            squadBusyAction === `resp-${inv.id}-aceptada`
                          }
                          onClick={() =>
                            handleRespondRequest(
                              inv,
                              invSquad,
                              'aceptada',
                              'available'
                            )
                          }
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#051B0E] text-xs font-bold cursor-pointer"
                        >
                          {isFull
                            ? 'Completa'
                            : squadBusyAction === `resp-${inv.id}-aceptada`
                            ? 'Entrando...'
                            : 'Aceptar'}
                        </button>
                        <button
                          type="button"
                          disabled={
                            squadBusyAction === `resp-${inv.id}-rechazada`
                          }
                          onClick={() =>
                            handleRespondRequest(
                              inv,
                              invSquad,
                              'rechazada',
                              'available'
                            )
                          }
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#261619] hover:bg-[#341D21] border border-[#5B2228] text-xs font-semibold text-[#FCA5A5] cursor-pointer"
                        >
                          Rechazar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Buscar Escuadras: explorar, ver integrantes y unirse o pedir solicitud */}
          <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#F1F3F5]">
                  Buscar Escuadras ({filteredAvailableSquads.length})
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={squadSearchQuery}
                    onChange={(e) => setSquadSearchQuery(e.target.value)}
                    placeholder="Buscar escuadra..."
                    className="min-h-[32px] w-44 sm:w-52 pl-8 pr-2.5 py-1 rounded-xl bg-[#0D1014] border border-[#222731] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731] w-fit">
                  {(
                    [
                      { id: 'all', label: 'Todas' },
                      { id: 'open', label: 'Con cupos' },
                      { id: 'BR', label: 'BR' },
                      { id: 'MJ', label: 'MJ' },
                    ] as { id: AvailableSquadFilter; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAvailableFilter(f.id)}
                      className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                        availableFilter === f.id
                          ? 'bg-[#1F252F] text-[#E2A43B]'
                          : 'text-[#8B93A1] hover:text-[#F1F3F5]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {availableFeedback && (
              <p
                role="status"
                className={`text-xs px-3 py-2 rounded-xl border ${
                  availableFeedback.ok
                    ? 'bg-[#16271F] border-emerald-500/40 text-[#A7F3D0]'
                    : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
                }`}
              >
                {availableFeedback.message}
              </p>
            )}

            {filteredAvailableSquads.length === 0 ? (
              <div className="p-5 rounded-xl bg-[#0F1216] border border-[#222731] text-center space-y-1.5">
                <p className="text-xs font-semibold text-[#D1D5DB]">
                  {visibleAllSquads.length === 0
                    ? 'Aún no hay escuadras registradas'
                    : 'No hay escuadras disponibles con ese filtro todavía.'}
                </p>
                <p className="text-[11px] text-[#8B93A1]">
                  Crea una escuadra nueva en modo BR o MJ para que otros operadores puedan unirse.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredAvailableSquads.map((squad) => {
                  const maxSlots = Math.min(5, squad.maxMembers || 5);
                  const openSlots = Math.max(0, maxSlots - squad.members.length);
                  const isFull = squad.members.length >= maxSlots;
                  const isLeader = squad.leaderId === profile.id;
                  const isMember =
                    isLeader ||
                    squad.members.some((m) => m.userId === profile.id);
                  const isApprovalMode = squad.joinMode === 'solicitud';
                  const hasSentRequest = myPendingRequestSquadIds.has(squad.id);
                  const incomingInvite = incomingInviteBySquadId[squad.id];

                  const canManageCard = isLeader || isFounderUser;
                  const cardLeaderName =
                    squad.leaderName ||
                    (isLeader
                      ? profile.gamerTag
                      : extraPlayersById[squad.leaderId]?.gamerTag ||
                        squad.members.find((m) => m.userId === squad.leaderId)
                          ?.profile?.gamerTag ||
                        'Líder');
                  const pendingCountForCard = squadRequests.filter(
                    (r) =>
                      r.squadId === squad.id &&
                      r.requestType === 'solicitud' &&
                      r.status === 'pendiente'
                  ).length;

                  return (
                    <article
                      key={`avail-${squad.id}`}
                      className={`rounded-xl bg-[#0F1216] border overflow-hidden ${
                        isMember || canManageCard
                          ? 'border-[#E2A43B]/45'
                          : isFull
                          ? 'border-[#2D2124] opacity-90'
                          : isApprovalMode
                          ? 'border-[#E2A43B]/35'
                          : 'border-emerald-500/35'
                      }`}
                    >
                      {/* Portada configurada de la escuadra */}
                      {squad.coverImageUrl && (
                        <div className="relative h-32 sm:h-36 w-full bg-[#090B0E] overflow-hidden">
                          <img
                            src={squad.coverImageUrl}
                            alt={`Portada de ${squad.name}`}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0F1216] via-[#0F1216]/25 to-transparent" />
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/75 border border-white/15 text-[11px] font-mono-tabular font-bold text-[#F1F3F5]">
                            {squad.members.length}/{maxSlots}
                          </span>
                        </div>
                      )}

                      <div className="p-3.5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] leading-tight truncate">
                              {squad.name}
                            </h3>
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${getSquadModeBadgeClasses(
                                squad.mode
                              )}`}
                            >
                              {squad.mode || 'MJ'}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                                isApprovalMode
                                  ? 'bg-[#E2A43B]/15 border-[#E2A43B]/40 text-[#FBBF24]'
                                  : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                              }`}
                            >
                              {isApprovalMode ? (
                                <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                              ) : (
                                <Unlock className="w-2.5 h-2.5" aria-hidden="true" />
                              )}
                              {isApprovalMode ? 'Con aprobación' : 'Entrada libre'}
                            </span>
                            {isLeader && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                                <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                                Tu escuadra
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-2 flex-wrap text-[11px]">
                            <span className="text-[#E2A43B] font-semibold">
                              Rol: {squad.specialty}
                            </span>
                            <span className="text-[#CBD5E1] inline-flex items-center gap-1">
                              <Crown className="w-3 h-3 text-[#FBBF24]" aria-hidden="true" />
                              Líder: <strong className="text-[#F1F3F5]">{cardLeaderName}</strong>
                            </span>
                          </div>
                          {squad.description && (
                            <p className="mt-1 text-[11px] text-[#9CA3AF] line-clamp-2">
                              {squad.description}
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0 space-y-1">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#181D26] border border-[#2A313E] text-[11px] font-mono-tabular font-bold text-[#F1F3F5]">
                            {squad.members.length}/{maxSlots}
                          </span>
                          <p
                            className={`text-[10px] font-semibold ${
                              isFull ? 'text-[#FCA5A5]' : 'text-emerald-400'
                            }`}
                          >
                            {isFull
                              ? 'Completa (5/5)'
                              : `${openSlots} ${
                                  openSlots === 1 ? 'lugar libre' : 'lugares libres'
                                }`}
                          </p>
                          {canManageCard && pendingCountForCard > 0 && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FACC15]">
                              {pendingCountForCard} solic.
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Integrantes de la escuadra */}
                      <div className="space-y-1.5 pt-2 border-t border-[#1D222B]">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-[#8B93A1]">
                          Integrantes ({squad.members.length}/{maxSlots} jugadores)
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {squad.members.map((member) => {
                            const isSelf = member.userId === profile.id;
                            const memberIsLeader =
                              member.userId === squad.leaderId;
                            const memberPlayer = isSelf
                              ? undefined
                              : member.profile ?? extraPlayersById[member.userId];
                            const memberName = isSelf
                              ? profile.gamerTag
                              : memberPlayer?.gamerTag || 'Operador';
                            const memberIsFounder = isSelf
                              ? isFounderEmail(profile.email) ||
                                Boolean(profile.isFounder)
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

                            const memberIsVerifiedCreator = isSelf
                              ? Boolean(profile.isVerifiedCreator)
                              : Boolean(memberPlayer?.isVerifiedCreator);

                            return (
                              <div
                                key={`${squad.id}-${member.userId}`}
                                className={`px-2 py-1 rounded-lg bg-[#141820] border border-[#242A36] flex items-center gap-1.5 ${
                                  memberPlayer ? 'hover:border-[#E2A43B]/60' : ''
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPhotoViewer({
                                      imageUrl: isSelf
                                        ? profile.avatarUrl
                                        : memberPlayer?.avatarUrl ||
                                          CODLINK_ASSETS.monedaCalavera,
                                      gamerTag: memberName,
                                      role: isSelf
                                        ? profile.role
                                        : memberPlayer?.role,
                                      isVip: memberIsVip,
                                      isFounder: memberIsFounder,
                                      isVerifiedCreator: memberIsVerifiedCreator,
                                      gender: isSelf
                                        ? profile.gender
                                        : memberPlayer?.gender,
                                    })
                                  }
                                  aria-label={`Ver foto de ${memberName}`}
                                  className="shrink-0 rounded-md cursor-zoom-in"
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
                                    gender={
                                      isSelf
                                        ? profile.gender
                                        : memberPlayer?.gender
                                    }
                                    isFounder={memberIsFounder}
                                    founderFrameStyle={
                                      isSelf
                                        ? profile.founderFrameStyle
                                        : memberPlayer?.founderFrameStyle
                                    }
                                    size="xs"
                                  />
                                </button>
                                <button
                                  type="button"
                                  disabled={!memberPlayer}
                                  onClick={() =>
                                    memberPlayer && onVisitPlayer(memberPlayer)
                                  }
                                  className={`flex items-center gap-1.5 min-w-0 ${
                                    memberPlayer
                                      ? 'cursor-pointer hover:text-[#E2A43B]'
                                      : 'cursor-default'
                                  }`}
                                >
                                  <span className="text-[11px] font-semibold text-[#F1F3F5] truncate max-w-[100px]">
                                    {memberName}
                                  </span>
                                  {memberIsVerifiedCreator && (
                                    <VerifiedCreatorBadge size="xs" compact />
                                  )}
                                  {memberIsLeader && (
                                    <Crown
                                      className="w-3 h-3 text-[#FBBF24] shrink-0"
                                      aria-label="Líder"
                                    />
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Acciones dinámicas según cupos y join_mode */}
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        {isMember ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setActiveChannel(squad.id)}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1F252F] hover:bg-[#28303D] border border-[#E2A43B]/50 text-xs font-bold text-[#FBBF24] cursor-pointer transition-colors"
                            >
                              Abrir chat
                            </button>
                            {!isLeader && onRemoveSquadMember && (
                              confirmLeaveId === squad.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={
                                      squadBusyAction === `remove-${profile.id}`
                                    }
                                    onClick={() =>
                                      handleRemoveMember(squad, profile.id)
                                    }
                                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#991B1B] hover:bg-[#B91C1C] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                                  >
                                    Confirmar salir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmLeaveId(null)}
                                    className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#1C212A] text-xs text-[#D1D5DB] cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmLeaveId(squad.id)}
                                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#261619] hover:bg-[#341D21] border border-[#5B2228] text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Salir de escuadra</span>
                                </button>
                              )
                            )}
                          </>
                        ) : isFull ? (
                          <button
                            type="button"
                            disabled
                            className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#23171A] border border-[#5B2228]/70 text-xs font-bold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-not-allowed opacity-85"
                          >
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Escuadra Completa</span>
                          </button>
                        ) : incomingInvite ? (
                          <>
                            <button
                              type="button"
                              disabled={
                                squadBusyAction ===
                                `resp-${incomingInvite.id}-aceptada`
                              }
                              onClick={() =>
                                handleRespondRequest(
                                  incomingInvite,
                                  squad,
                                  'aceptada',
                                  'available'
                                )
                              }
                              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#07140D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Aceptar invitación</span>
                            </button>
                            <button
                              type="button"
                              disabled={
                                squadBusyAction ===
                                `resp-${incomingInvite.id}-rechazada`
                              }
                              onClick={() =>
                                handleRespondRequest(
                                  incomingInvite,
                                  squad,
                                  'rechazada',
                                  'available'
                                )
                              }
                              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#261619] hover:bg-[#341D21] border border-[#5B2228] text-xs font-semibold text-[#FCA5A5] cursor-pointer"
                            >
                              Rechazar
                            </button>
                          </>
                        ) : hasSentRequest ? (
                          <button
                            type="button"
                            disabled
                            className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#241E11] border border-[#E2A43B]/45 text-[#FBBF24] text-xs font-bold inline-flex items-center gap-1.5 cursor-not-allowed opacity-90"
                          >
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Solicitud enviada</span>
                          </button>
                        ) : isApprovalMode ? (
                          onRequestJoinSquad && (
                            <button
                              type="button"
                              disabled={squadBusyAction === `req-${squad.id}`}
                              onClick={() => handleRequestJoin(squad)}
                              className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#EAB308] hover:bg-[#FACC15] disabled:opacity-50 text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Send className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {squadBusyAction === `req-${squad.id}`
                                  ? 'Enviando...'
                                  : 'Pedir solicitud'}
                              </span>
                            </button>
                          )
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            {onRequestJoinSquad && (
                              <button
                                type="button"
                                disabled={squadBusyAction === `req-${squad.id}`}
                                onClick={() => handleRequestJoin(squad)}
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#251E10] hover:bg-[#332914] border border-[#E2A43B]/55 disabled:opacity-50 text-[#FACC15] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {squadBusyAction === `req-${squad.id}`
                                    ? 'Enviando...'
                                    : 'Pedir solicitud'}
                                </span>
                              </button>
                            )}
                            {onJoinSquad && (
                              <button
                                type="button"
                                disabled={squadBusyAction === `join-${squad.id}`}
                                onClick={() => handleJoinSquad(squad)}
                                className="min-h-[36px] px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#07140D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {squadBusyAction === `join-${squad.id}`
                                    ? 'Uniéndote...'
                                    : 'Unirse a la escuadra'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Acciones de administración (dueño/líder o Fundador) */}
                      {canManageCard && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#1D222B]">
                          <button
                            type="button"
                            onClick={() => openEditSquadModal(squad)}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1A2130] hover:bg-[#242E42] border border-[#3B82F6]/45 text-[11px] font-semibold text-[#93C5FD] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                            <span>Editar escuadra</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveChannel(squad.id);
                              setAdminPanelOpen(true);
                            }}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1F1A10] hover:bg-[#2B2416] border border-[#E2A43B]/45 text-[11px] font-semibold text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Shield className="w-3 h-3" aria-hidden="true" />
                            <span>
                              Gestionar
                              {pendingCountForCard > 0
                                ? ` (${pendingCountForCard})`
                                : ''}
                            </span>
                          </button>
                          {confirmDissolveId === squad.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={
                                  squadBusyAction === `dissolve-${squad.id}`
                                }
                                onClick={() => handleDissolve(squad)}
                                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#991B1B] hover:bg-[#B91C1C] text-white text-[11px] font-bold cursor-pointer"
                              >
                                Confirmar eliminar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDissolveId(null)}
                                className="min-h-[32px] px-2 py-1 rounded-lg bg-[#1C212A] text-[11px] text-[#D1D5DB] cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDissolveId(squad.id)}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#261619] hover:bg-[#341D21] border border-[#5B2228] text-[11px] font-semibold text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Eliminar escuadra</span>
                            </button>
                          )}
                        </div>
                      )}
                      </div>
                    </article>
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
              <div className="border-b border-[#222731] bg-[#12151B]">
                {activeTacticalSquad.coverImageUrl && (
                  <div className="relative h-36 sm:h-44 w-full bg-[#090B0E] overflow-hidden">
                    <img
                      src={activeTacticalSquad.coverImageUrl}
                      alt={`Portada de ${activeTacticalSquad.name}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#12151B] via-[#12151B]/35 to-transparent" />
                  </div>
                )}
                <div className="p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5]">
                        {activeTacticalSquad.name}
                      </h2>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E2A43B]/15 border border-[#E2A43B]/45 text-[11px] font-bold text-[#FBBF24]">
                        <Crown className="w-3 h-3" aria-hidden="true" />
                        Líder:{' '}
                        {activeTacticalSquad.leaderName ||
                          extraPlayersById[activeTacticalSquad.leaderId]?.gamerTag ||
                          (isLeaderOfActiveSquad ? profile.gamerTag : 'Líder')}
                      </span>
                      {activeTacticalSquad.mode && (
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${getSquadModeBadgeClasses(
                            activeTacticalSquad.mode
                          )}`}
                        >
                          {activeTacticalSquad.mode}
                        </span>
                      )}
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
                    {isMemberOfActiveSquad && !isLeaderOfActiveSquad && onRemoveSquadMember && (
                      confirmLeaveId === activeTacticalSquad.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={squadBusyAction === `remove-${profile.id}`}
                            onClick={() =>
                              handleRemoveMember(activeTacticalSquad, profile.id)
                            }
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#991B1B] hover:bg-[#B91C1C] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                          >
                            {squadBusyAction === `remove-${profile.id}`
                              ? 'Saliendo...'
                              : 'Confirmar salir'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmLeaveId(null)}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#1C212A] text-xs text-[#D1D5DB] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmLeaveId(activeTacticalSquad.id)
                          }
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#261619] hover:bg-[#341D21] border border-[#5B2228] text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Salir de escuadra</span>
                        </button>
                      )
                    )}
                    {canAdminActiveSquad && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditSquadModal(activeTacticalSquad)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1A2130] hover:bg-[#242E42] border border-[#3B82F6]/45 text-xs font-semibold text-[#93C5FD] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Editar escuadra</span>
                        </button>

                        <button
                          type="button"
                          disabled={activeSquadIsFull && !isFounderUser}
                          onClick={() => setInviteFriendOpen((v) => !v)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                            activeSquadIsFull && !isFounderUser
                              ? 'bg-[#1B2028] border border-[#2C3340] text-[#8B93A1] cursor-not-allowed'
                              : 'bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] cursor-pointer'
                          }`}
                        >
                          <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {activeSquadIsFull && !isFounderUser
                              ? `Escuadra Completa (${activeSquadMaxMembers}/${activeSquadMaxMembers})`
                              : 'Invitar jugadores'}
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
                              Confirmar eliminar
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
                            <span>Eliminar escuadra</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Recuadro táctico de 5 espacios con Voz, Audio y Cámara WebRTC */}
                <SquadVoiceVideoRoom
                  squad={activeTacticalSquad}
                  currentUser={profile}
                  extraPlayersById={extraPlayersById}
                  isMemberOfSquad={isMemberOfActiveSquad}
                  isLeaderOfSquad={canAdminActiveSquad}
                  busyRemoveAction={squadBusyAction}
                  onVisitPlayer={onVisitPlayer}
                  onRemoveMember={
                    onRemoveSquadMember ? handleRemoveMember : undefined
                  }
                />

                {/* Bandeja exclusiva del Dueño o Fundador: Solicitudes pendientes */}
                {canAdminActiveSquad &&
                  pendingJoinRequestsForActiveSquad.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-[#16150E] border border-[#E2A43B]/45 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Inbox
                            className="w-4 h-4 text-[#FBBF24]"
                            aria-hidden="true"
                          />
                          <p className="text-xs font-bold text-[#FBBF24]">
                            Solicitudes pendientes (
                            {pendingJoinRequestsForActiveSquad.length})
                          </p>
                        </div>
                        {activeSquadIsFull && (
                          <span className="text-[11px] font-semibold text-[#FCA5A5]">
                            Escuadra Completa ({activeSquadMaxMembers}/
                            {activeSquadMaxMembers})
                          </span>
                        )}
                      </div>

                      <div className="space-y-2">
                        {pendingJoinRequestsForActiveSquad.map((req) => {
                          const applicant =
                            req.userProfile ?? extraPlayersById[req.userId];
                          const applicantName =
                            applicant?.gamerTag || 'Operador';
                          const applicantIsVip = applicant
                            ? isVipActive(
                                applicant.isVip,
                                applicant.vipExpiresAt,
                                applicant.isFounder
                              )
                            : false;

                          return (
                            <div
                              key={`req-tray-${req.id}`}
                              className="p-2.5 rounded-xl bg-[#0F1216] border border-[#2A261B] flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPhotoViewer({
                                      imageUrl:
                                        applicant?.avatarUrl ||
                                        CODLINK_ASSETS.monedaCalavera,
                                      gamerTag: applicantName,
                                      role: applicant?.role,
                                      isVip: applicantIsVip,
                                      isFounder: Boolean(applicant?.isFounder),
                                      isVerifiedCreator: Boolean(
                                        applicant?.isVerifiedCreator
                                      ),
                                      gender: applicant?.gender,
                                    })
                                  }
                                  aria-label={`Ver foto de ${applicantName}`}
                                  className="shrink-0 rounded-lg cursor-zoom-in"
                                >
                                  <OperatorAvatar
                                    src={
                                      applicant?.avatarUrl ||
                                      CODLINK_ASSETS.monedaCalavera
                                    }
                                    alt={applicantName}
                                    isVip={applicantIsVip}
                                    vipExpiresAt={applicant?.vipExpiresAt}
                                    gender={applicant?.gender}
                                    isFounder={Boolean(applicant?.isFounder)}
                                    founderFrameStyle={
                                      applicant?.founderFrameStyle
                                    }
                                    size="xs"
                                  />
                                </button>
                                <button
                                  type="button"
                                  disabled={!applicant}
                                  onClick={() =>
                                    applicant && onVisitPlayer(applicant)
                                  }
                                  className={`min-w-0 text-left ${
                                    applicant
                                      ? 'cursor-pointer group'
                                      : 'cursor-default'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] truncate">
                                      {applicantName}
                                    </span>
                                    {applicant?.isVerifiedCreator && (
                                      <VerifiedCreatorBadge size="xs" compact />
                                    )}
                                  </div>
                                  <p className="text-[10px] text-[#9CA3AF]">
                                    {applicant?.role || 'Operador'} ·{' '}
                                    {req.createdAtLabel}
                                  </p>
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={
                                    activeSquadIsFull ||
                                    squadBusyAction ===
                                      `resp-${req.id}-aceptada`
                                  }
                                  onClick={() =>
                                    handleRespondRequest(
                                      req,
                                      activeTacticalSquad,
                                      'aceptada',
                                      'squad'
                                    )
                                  }
                                  className="min-h-[32px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#051B0E] text-xs font-bold cursor-pointer"
                                >
                                  {squadBusyAction === `resp-${req.id}-aceptada`
                                    ? 'Aceptando...'
                                    : 'Aceptar'}
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    squadBusyAction ===
                                    `resp-${req.id}-rechazada`
                                  }
                                  onClick={() =>
                                    handleRespondRequest(
                                      req,
                                      activeTacticalSquad,
                                      'rechazada',
                                      'squad'
                                    )
                                  }
                                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#261619] hover:bg-[#341D21] border border-[#5B2228] text-xs font-semibold text-[#FCA5A5] cursor-pointer"
                                >
                                  Rechazar
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                {/* Buscador rápido del Dueño o Fundador: Invitar jugadores registrados */}
                {canAdminActiveSquad &&
                  inviteFriendOpen &&
                  !activeSquadIsFull && (
                    <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#E2A43B]/40 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#FBBF24]">
                          Invitar jugadores a {activeTacticalSquad.name} (quedan{' '}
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
                          placeholder="Buscar operador por Gamer Tag, rol o ID..."
                          className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                        />
                      </div>

                      {invitableOperators.length === 0 ? (
                        <p className="text-xs text-[#8B93A1]">
                          No hay operadores disponibles que coincidan con la búsqueda.
                        </p>
                      ) : (
                        <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                          {invitableOperators.slice(0, 30).map((player) => {
                            const alreadyInvited =
                              pendingInvitedUserIdsForActiveSquad.has(
                                player.id
                              );
                            const isFriend = profile.friendIds.includes(
                              player.id
                            );
                            return (
                              <div
                                key={player.id}
                                className="p-2 rounded-xl bg-[#14171C] border border-[#232832] flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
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
                                    className="shrink-0 rounded-lg cursor-zoom-in"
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
                                      size="xs"
                                    />
                                  </button>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                                        {player.gamerTag}
                                      </p>
                                      {player.isVerifiedCreator && (
                                        <VerifiedCreatorBadge size="xs" compact />
                                      )}
                                      {isFriend && (
                                        <span className="text-[10px] font-semibold text-emerald-400">
                                          · Amigo
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[10px] text-[#8B93A1] truncate">
                                      {player.role} ·{' '}
                                      {player.privacy.showCodUidPublic === true &&
                                      player.codUid
                                        ? `ID: ${player.codUid}`
                                        : 'ID protegido'}
                                    </p>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  disabled={
                                    alreadyInvited ||
                                    squadBusyAction === `invite-${player.id}`
                                  }
                                  onClick={() =>
                                    handleInvitePlayer(
                                      activeTacticalSquad,
                                      player
                                    )
                                  }
                                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-bold shrink-0 transition-colors ${
                                    alreadyInvited
                                      ? 'bg-[#1D232E] border border-[#2E3747] text-[#9CA3AF] cursor-not-allowed'
                                      : 'bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] cursor-pointer'
                                  }`}
                                >
                                  {alreadyInvited
                                    ? 'Invitado'
                                    : squadBusyAction === `invite-${player.id}`
                                    ? 'Invitando...'
                                    : 'Invitar'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                {/* Panel de Administración exclusivo para el Líder/Creador y el Fundador */}
                {canAdminActiveSquad && (
                  <div className="rounded-xl bg-[#12161E] border border-[#E2A43B]/45 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setAdminPanelOpen((v) => !v)}
                      className="w-full px-3.5 py-2.5 bg-[#191610] hover:bg-[#221D13] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <Shield
                          className="w-4 h-4 text-[#FBBF24] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-xs font-bold text-[#FBBF24]">
                          Panel de Administración
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FDE68A]">
                          {isLeaderOfActiveSquad
                            ? 'Creador / Líder'
                            : 'Moderación Fundador'}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-[#9CA3AF] shrink-0">
                        {adminPanelOpen ? 'Ocultar' : 'Gestionar'}
                      </span>
                    </button>

                    {adminPanelOpen && (
                      <div className="p-3.5 space-y-4 border-t border-[#2A261B]">
                        {/* 1. Integrantes actuales: Expulsar o Bloquear */}
                        <div className="space-y-2">
                          <p className="text-[11px] font-bold text-[#E5E7EB]">
                            Integrantes ({activeTacticalSquad.members.length}/
                            {activeSquadMaxMembers})
                          </p>
                          <div className="space-y-1.5">
                            {activeTacticalSquad.members.map((member) => {
                              const isSelf = member.userId === profile.id;
                              const isSqLeader =
                                member.userId === activeTacticalSquad.leaderId;
                              const mp = isSelf
                                ? undefined
                                : member.profile ??
                                  extraPlayersById[member.userId];
                              const mName = isSelf
                                ? profile.gamerTag
                                : mp?.gamerTag || 'Operador';
                              const targetIsFounder = Boolean(
                                mp?.isFounder || isFounderGamerTag(mName)
                              );
                              const canModerateMember =
                                !isSelf &&
                                (!targetIsFounder || isFounderUser) &&
                                (!isSqLeader || isFounderUser);
                              return (
                                <div
                                  key={`admin-m-${member.userId}`}
                                  className="p-2 rounded-xl bg-[#0D1016] border border-[#232934] flex flex-wrap items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <OperatorAvatar
                                      src={
                                        isSelf
                                          ? profile.avatarUrl
                                          : mp?.avatarUrl ||
                                            CODLINK_ASSETS.monedaCalavera
                                      }
                                      alt={mName}
                                      isVip={
                                        isSelf
                                          ? isVipActive(
                                              profile.isVip,
                                              profile.vipExpiresAt,
                                              isFounderUser
                                            )
                                          : isVipActive(
                                              mp?.isVip,
                                              mp?.vipExpiresAt,
                                              targetIsFounder
                                            )
                                      }
                                      isFounder={
                                        isSelf ? isFounderUser : targetIsFounder
                                      }
                                      size="xs"
                                    />
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                                        {mName}
                                        {isSqLeader ? ' · Líder' : ''}
                                        {isSelf ? ' (Tú)' : ''}
                                      </p>
                                      <p className="text-[10px] text-[#8B93A1]">
                                        {isSelf
                                          ? profile.role
                                          : mp?.role || 'Operador'}
                                      </p>
                                    </div>
                                  </div>

                                  {canModerateMember && (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {onRemoveSquadMember && (
                                        <button
                                          type="button"
                                          disabled={
                                            squadBusyAction ===
                                            `remove-${member.userId}`
                                          }
                                          onClick={() =>
                                            handleRemoveMember(
                                              activeTacticalSquad,
                                              member.userId
                                            )
                                          }
                                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#2A1D12] hover:bg-[#3A2716] border border-[#F97316]/45 text-[11px] font-semibold text-[#FDBA74] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                        >
                                          <UserMinus
                                            className="w-3 h-3"
                                            aria-hidden="true"
                                          />
                                          <span>Expulsar</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        disabled={
                                          squadBusyAction ===
                                          `block-${member.userId}`
                                        }
                                        onClick={() =>
                                          handleBlockUserFromSquad(
                                            activeTacticalSquad,
                                            member.userId,
                                            mName
                                          )
                                        }
                                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#2B1215] hover:bg-[#3A161A] border border-[#EF4444]/55 text-[11px] font-semibold text-[#FECACA] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                      >
                                        <Ban
                                          className="w-3 h-3"
                                          aria-hidden="true"
                                        />
                                        <span>Bloquear</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* 2. Invitación a escuadra o bloqueo de usuarios */}
                        <div className="space-y-2 pt-2 border-t border-[#232934]">
                          <p className="text-[11px] font-bold text-[#E5E7EB]">
                            Invitación a escuadra o bloqueo de operadores
                          </p>
                          <div className="relative">
                            <Search
                              className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden="true"
                            />
                            <input
                              type="text"
                              value={adminSearchQuery}
                              onChange={(e) =>
                                setAdminSearchQuery(e.target.value)
                              }
                              placeholder="Buscar operador por Gamer Tag o ID..."
                              className="w-full min-h-[36px] pl-8 pr-3 py-1 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                            />
                          </div>
                          {(() => {
                            const q = adminSearchQuery.trim().toLowerCase();
                            const candidates = otherPlayers
                              .filter(
                                (p) =>
                                  !activeTacticalSquad.members.some(
                                    (m) => m.userId === p.id
                                  )
                              )
                              .filter((p) => {
                                if (!q) return true;
                                return (
                                  p.gamerTag.toLowerCase().includes(q) ||
                                  (p.codUid ?? '').toLowerCase().includes(q) ||
                                  p.role.toLowerCase().includes(q)
                                );
                              })
                              .slice(0, 8);
                            if (candidates.length === 0) {
                              return (
                                <p className="text-[11px] text-[#8B93A1]">
                                  No hay operadores disponibles para mostrar.
                                </p>
                              );
                            }
                            return (
                              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                                {candidates.map((player) => {
                                  const alreadyInvited =
                                    pendingInvitedUserIdsForActiveSquad.has(
                                      player.id
                                    );
                                  const targetIsFounder = Boolean(
                                    player.isFounder ||
                                      isFounderGamerTag(player.gamerTag)
                                  );
                                  return (
                                    <div
                                      key={`admin-cand-${player.id}`}
                                      className="p-2 rounded-xl bg-[#0D1016] border border-[#232934] flex flex-wrap items-center justify-between gap-2"
                                    >
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                                          {player.gamerTag}
                                        </p>
                                        <p className="text-[10px] text-[#8B93A1] truncate">
                                          {player.role}
                                        </p>
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          disabled={
                                            (activeSquadIsFull && !isFounderUser) ||
                                            alreadyInvited ||
                                            squadBusyAction ===
                                              `invite-${player.id}`
                                          }
                                          onClick={() =>
                                            handleInvitePlayer(
                                              activeTacticalSquad,
                                              player
                                            )
                                          }
                                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-45 text-[#0B0D10] text-[11px] font-bold cursor-pointer"
                                        >
                                          {alreadyInvited
                                            ? 'Invitación enviada'
                                            : activeSquadIsFull && !isFounderUser
                                            ? 'Llena'
                                            : squadBusyAction ===
                                              `invite-${player.id}`
                                            ? 'Enviando...'
                                            : 'Invitación a escuadra'}
                                        </button>
                                        {(!targetIsFounder || isFounderUser) && (
                                          <button
                                            type="button"
                                            disabled={
                                              squadBusyAction ===
                                              `block-${player.id}`
                                            }
                                            onClick={() =>
                                              handleBlockUserFromSquad(
                                                activeTacticalSquad,
                                                player.id,
                                                player.gamerTag
                                              )
                                            }
                                            className="min-h-[30px] px-2 py-1 rounded-lg bg-[#2B1215] hover:bg-[#3A161A] border border-[#EF4444]/50 text-[11px] font-semibold text-[#FECACA] cursor-pointer disabled:opacity-50"
                                          >
                                            Bloquear
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </div>

                        {/* 3. Bloqueados de esta escuadra */}
                        {(() => {
                          const sqBlockedIds = Array.from(
                            new Set([
                              ...(localBlockedBySquad[activeTacticalSquad.id] ??
                                []),
                              ...myBlockedIds,
                            ])
                          ).filter((id) => id && id !== profile.id);
                          if (sqBlockedIds.length === 0) return null;
                          return (
                            <div className="space-y-1.5 pt-2 border-t border-[#232934]">
                              <p className="text-[11px] font-bold text-[#FCA5A5]">
                                Bloqueados ({sqBlockedIds.length})
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {sqBlockedIds.map((bId) => {
                                  const bPlayer = extraPlayersById[bId];
                                  return (
                                    <span
                                      key={`sq-blk-${bId}`}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#261619] border border-[#5B2228] text-[11px] text-[#FECACA]"
                                    >
                                      <span>
                                        {bPlayer?.gamerTag || 'Usuario'}
                                      </span>
                                      {onUnblockPlayer && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setLocalBlockedBySquad((prev) => ({
                                              ...prev,
                                              [activeTacticalSquad.id]: (
                                                prev[activeTacticalSquad.id] ??
                                                []
                                              ).filter((id) => id !== bId),
                                            }));
                                            onUnblockPlayer(bId);
                                          }}
                                          className="text-[#6EE7B7] hover:underline font-semibold cursor-pointer"
                                        >
                                          Desbloquear
                                        </button>
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}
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
                  if (msg.systemType === 'join' || msg.systemType === 'leave') {
                    const isJoin = msg.systemType === 'join';
                    return (
                      <div
                        key={msg.id}
                        role="status"
                        className="flex items-center justify-center my-1"
                      >
                        <div
                          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold max-w-full ${
                            isJoin
                              ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                              : 'bg-rose-500/15 border-rose-500/45 text-rose-300'
                          }`}
                        >
                          {isJoin ? (
                            <UserPlus
                              className="w-3.5 h-3.5 shrink-0 text-emerald-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <UserMinus
                              className="w-3.5 h-3.5 shrink-0 text-rose-400"
                              aria-hidden="true"
                            />
                          )}
                          <span className="break-words">{msg.text}</span>
                          <span className="text-[10px] font-mono-tabular opacity-75 shrink-0">
                            {msg.timestampLabel}
                          </span>
                        </div>
                      </div>
                    );
                  }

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
                  const senderIsVerifiedCreator = isMine
                    ? Boolean(profile.isVerifiedCreator)
                    : Boolean(
                        targetPlayer?.isVerifiedCreator ??
                          msg.senderIsVerifiedCreator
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
                        onClick={() =>
                          openPhotoViewer({
                            imageUrl: avatar,
                            gamerTag: isMine ? profile.gamerTag : msg.senderName,
                            role: isMine
                              ? profile.role
                              : targetPlayer?.role,
                            isVip: senderIsVip,
                            isFounder: senderIsFounder,
                            isVerifiedCreator: senderIsVerifiedCreator,
                            gender: senderGender,
                          })
                        }
                        aria-label={`Ver foto de ${
                          isMine ? profile.gamerTag : msg.senderName
                        }`}
                        className="shrink-0 rounded-xl cursor-zoom-in"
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
                            {senderIsVerifiedCreator && (
                              <VerifiedCreatorBadge size="xs" />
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-[#F1F3F5]">
                Usuarios bloqueados
              </h2>
              <span className="px-2 py-0.5 rounded-lg bg-[#1E1316] border border-[#4A2227] text-xs font-mono-tabular font-semibold text-[#FCA5A5]">
                {myBlockedIds.length}
              </span>
            </div>
            <span className="text-xs text-[#8B93A1]">
              Escudo Anti-Tóxicos · Mensajes e interacciones bloqueadas
            </span>
          </div>

          {myBlockedIds.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#0F1216] border border-[#222731] text-center space-y-1.5">
              <Shield className="w-7 h-7 text-[#4B5563] mx-auto" />
              <p className="text-xs font-semibold text-[#D1D5DB]">
                No tienes usuarios bloqueados
              </p>
              <p className="text-[11px] text-[#8B93A1]">
                Cuando bloquees a un jugador desde el chat privado o su perfil, aparecerá aquí y podrás desbloquearlo en cualquier momento.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {myBlockedIds.map((blockedId) => {
                const blockedPlayer = extraPlayersById[blockedId];
                const reasonText = blockedReasonsById[blockedId];
                return (
                  <div
                    key={blockedId}
                    className="p-3.5 rounded-xl bg-[#0F1216] border border-[#3B2024] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          blockedPlayer?.avatarUrl &&
                          openPhotoViewer({
                            imageUrl: blockedPlayer.avatarUrl,
                            gamerTag:
                              blockedPlayer.gamerTag || 'Usuario bloqueado',
                            role: blockedPlayer.role,
                          })
                        }
                        aria-label={`Ver foto de ${
                          blockedPlayer?.gamerTag || 'Usuario bloqueado'
                        }`}
                        className="shrink-0 rounded-xl cursor-zoom-in"
                      >
                        <OperatorAvatar
                          src={blockedPlayer?.avatarUrl || ''}
                          alt={blockedPlayer?.gamerTag || 'Usuario bloqueado'}
                          isVip={false}
                          size="sm"
                        />
                      </button>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                          {blockedPlayer?.gamerTag || 'Usuario bloqueado'}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF] truncate">
                          {reasonText || 'Bloqueado por comportamiento tóxico'}
                        </p>
                      </div>
                    </div>

                    {onUnblockPlayer && (
                      <button
                        type="button"
                        onClick={() => onUnblockPlayer(blockedId)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1A2420] hover:bg-[#23352D] border border-emerald-500/40 text-xs font-semibold text-[#6EE7B7] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                      >
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Desbloquear</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <ChatImageLightbox
        imageUrl={expandedImageUrl}
        onClose={() => setExpandedImageUrl(null)}
      />

      {/* Modal para editar escuadra (dueño/líder o Fundador) */}
      {editingSquad && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-squad-modal-title"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          onClick={() => {
            if (!savingEdit) setEditingSquad(null);
          }}
        >
          <form
            onSubmit={handleSaveEditedSquad}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-[#14171C] border border-[#E2A43B]/55 overflow-hidden shadow-2xl my-auto"
          >
            {/* Encabezado grande con nombre y líder */}
            <div className="relative bg-[#0E1117] border-b border-[#252B36]">
              {editCoverUrl && (
                <div className="relative h-36 w-full bg-[#090B0E]">
                  <img
                    src={editCoverUrl}
                    alt={`Portada de ${editName || editingSquad.name}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0E1117] via-[#0E1117]/35 to-transparent" />
                  <button
                    type="button"
                    onClick={() => setEditCoverUrl('')}
                    aria-label="Quitar imagen de portada"
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-black/75 hover:bg-[#7F1D1D] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
              <div className="px-5 py-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2
                      id="edit-squad-modal-title"
                      className="font-display text-2xl font-bold text-[#F1F3F5] truncate"
                    >
                      {editName.trim() || editingSquad.name}
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E2A43B]/15 border border-[#E2A43B]/45 text-[11px] font-bold text-[#FBBF24]">
                      <Crown className="w-3 h-3" aria-hidden="true" />
                      <span>
                        Líder:{' '}
                        {editingSquad.leaderName ||
                          extraPlayersById[editingSquad.leaderId]?.gamerTag ||
                          (editingSquad.leaderId === profile.id
                            ? profile.gamerTag
                            : 'Líder')}
                      </span>
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9CA3AF]">
                    Editar escuadra · Permanencia activa hasta que el dueño o Fundador la elimine.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingSquad(null)}
                  aria-label="Cerrar edición"
                  className="w-8 h-8 rounded-lg bg-[#1C212A] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-3.5 max-h-[72dvh] overflow-y-auto">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={editCoverInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleEditCoverUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingEditCover}
                  onClick={() => editCoverInputRef.current?.click()}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#191F29] hover:bg-[#222A38] border border-[#313A4B] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ImagePlus
                    className="w-4 h-4 text-[#E2A43B]"
                    aria-hidden="true"
                  />
                  <span>
                    {uploadingEditCover
                      ? 'Subiendo portada...'
                      : editCoverUrl
                      ? 'Cambiar imagen / captura'
                      : 'Subir imagen o captura de portada'}
                  </span>
                </button>
              </div>

              <div>
                <label
                  htmlFor="edit-squad-name"
                  className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                >
                  Nombre de la escuadra
                </label>
                <input
                  id="edit-squad-name"
                  type="text"
                  required
                  maxLength={40}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#0B0D10] border border-[#283040] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="edit-squad-role"
                    className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                  >
                    Rol / tipo
                  </label>
                  <select
                    id="edit-squad-role"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#283040] text-xs text-[#F1F3F5]"
                  >
                    {!SQUAD_CLASS_ROLES.includes(
                      editRole as (typeof SQUAD_CLASS_ROLES)[number]
                    ) && <option value={editRole}>{editRole}</option>}
                    {SQUAD_CLASS_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-squad-mode"
                    className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                  >
                    Modo
                  </label>
                  <select
                    id="edit-squad-mode"
                    value={editMode}
                    onChange={(e) => setEditMode(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#283040] text-xs text-[#F1F3F5]"
                  >
                    <option value="BR">BR</option>
                    <option value="MJ">MJ</option>
                    <option value="Ranked">Ranked</option>
                    <option value="Buscar y Destruir">Buscar y Destruir</option>
                    <option value="Torneo / Scrim">Torneo / Scrim</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-squad-max"
                    className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                  >
                    Cupo máximo (hasta 5)
                  </label>
                  <select
                    id="edit-squad-max"
                    value={editMaxMembers}
                    onChange={(e) => setEditMaxMembers(Number(e.target.value))}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#283040] text-xs text-[#F1F3F5]"
                  >
                    {[2, 3, 4, 5].map((n) => (
                      <option
                        key={n}
                        value={n}
                        disabled={n < editingSquad.members.length}
                      >
                        {n} integrantes
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-squad-access"
                    className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                  >
                    Acceso
                  </label>
                  <select
                    id="edit-squad-access"
                    value={editJoinMode}
                    onChange={(e) =>
                      setEditJoinMode(
                        e.target.value === 'solicitud' ? 'solicitud' : 'abierta'
                      )
                    }
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#283040] text-xs text-[#F1F3F5]"
                  >
                    <option value="abierta">Entrada libre</option>
                    <option value="solicitud">Con aprobación</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-squad-desc"
                  className="block text-[11px] font-medium text-[#CBD5E1] mb-1"
                >
                  Descripción / nota táctica
                </label>
                <input
                  id="edit-squad-desc"
                  type="text"
                  maxLength={100}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#283040] text-xs text-[#F1F3F5]"
                />
              </div>

              {isFounderUser && editingSquad.members.length > 1 && (
                <div>
                  <label
                    htmlFor="edit-squad-leader-transfer"
                    className="block text-[11px] font-medium text-[#FBBF24] mb-1"
                  >
                    Transferir liderazgo (Fundador)
                  </label>
                  <select
                    id="edit-squad-leader-transfer"
                    value={editNewLeaderId}
                    onChange={(e) => setEditNewLeaderId(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#E2A43B]/45 text-xs text-[#F1F3F5]"
                  >
                    {editingSquad.members.map((m) => {
                      const mp =
                        m.profile ?? extraPlayersById[m.userId];
                      const mTag =
                        m.userId === profile.id
                          ? profile.gamerTag
                          : mp?.gamerTag || 'Operador';
                      return (
                        <option key={m.userId} value={m.userId}>
                          {mTag}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {editError && (
                <p className="text-xs text-[#FCA5A5] font-medium">{editError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#222731]">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingSquad(null)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1C212A] hover:bg-[#262D3A] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-bold cursor-pointer"
                >
                  {savingEdit ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
