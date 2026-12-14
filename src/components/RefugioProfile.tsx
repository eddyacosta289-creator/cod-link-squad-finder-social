import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Crosshair,
  Crown,
  Edit3,
  ExternalLink,
  Gift,
  History,
  ImagePlus,
  Lock,
  MessageCircle,
  Plus,
  Search,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { GIFTS_CATALOG, VIP_GIFTS_CATALOG, getGiftById } from '../data/gifts';
import {
  RANKS_CATALOG,
  XP_TASKS_CATALOG,
  calculateRankProgress,
  getRankById,
} from '../data/ranks';
import { OPERATOR_AVATAR_PRESETS } from '../data/seedFeed';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import {
  isCreatorEventActive,
  isCreatorEventClosed,
  isCreatorEventPendingPayment,
  isPaidEventEntry,
} from '../services/creatorService';
import {
  uploadAvatarMedia,
  validateEventCoverFile,
} from '../services/mediaStorageService';
import {
  CREATOR_ACTIVATION_PRICE_USD,
  CREATOR_EVENT_FEE_USD,
  FOUNDER_BADGE_LABEL,
  FOUNDER_COD_UID,
  FOUNDER_GAMER_TAG,
  isFounderEmail,
  isFounderGamerTag,
  isStrictFounderAccount,
  isVipActive,
  normalizeCodUidDigits,
  validateFounderReservation,
} from '../services/sessionService';
import {
  ArmeriaLoadout,
  CreatorEventDurationDays,
  CreatorEventModality,
  CreatorEventParticipantRecord,
  CreatorEventRecord,
  CreatorEventType,
  FeedPost,
  FounderFrameStyle,
  OtherPlayerProfile,
  PlayerGender,
  PlayerRole,
  ReactionType,
  ShareChannel,
  TacticalSquad,
  UserProfile,
  WalletTransactionRecord,
} from '../types/codlink';
import { AccountSettingsPanel } from './AccountSettingsPanel';
import { PostInteractionSnapshot } from './ArmeriaView';
import { FounderPaymentMethodsCard } from './FounderPaymentMethodsCard';
import { FounderVipConfirmModal } from './FounderVipConfirmModal';
import { GiftArtwork } from './GiftArtwork';
import { OperatorAvatar } from './OperatorAvatar';
import {
  PostInteractionsBar,
  PostShareContext,
} from './PostInteractionsBar';
import { RankEmblem } from './RankEmblem';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';

interface RefugioProfileProps {
  profile: UserProfile;
  onlineFriendsCount: number;
  walletTransactions?: WalletTransactionRecord[];
  incomingPendingPlayers?: OtherPlayerProfile[];
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  tacticalSquads?: TacticalSquad[];
  myPosts?: FeedPost[];
  myLoadouts?: ArmeriaLoadout[];
  extraInteractionsById?: Record<string, PostInteractionSnapshot>;
  onOpenCreateSquad?: () => void;
  onOpenTacticalSquad?: (squadId: string) => void;
  onUpdateProfile: (next: UserProfile) => void;
  onAcceptFriendRequest?: (playerId: string) => void;
  onRejectFriendRequest?: (playerId: string) => void;
  onOpenEconomy: (focus?: 'coins' | 'vip' | 'wallet' | 'send' | 'history') => void;
  onOpenPrivacy: () => void;
  onOpenOnlineFriends: () => void;
  onOpenSendGiftFromShowcase: (giftId?: string) => void;
  onOpenFounderTransfer?: () => void;
  onOpenFounderPanel?: () => void;
  pendingPurchaseRequestsCount?: number;
  onActivatePaidVip?: (
    player: OtherPlayerProfile
  ) => Promise<{ ok: boolean; message: string; vipExpiresAt?: string }>;
  onGrantFounderVip?: (
    player: OtherPlayerProfile
  ) => Promise<{ ok: boolean; message: string; vipExpiresAt?: string }>;
  coinTransfersCount?: number;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onOpenPrivateChat: (player: OtherPlayerProfile) => void;
  onToggleReaction?: (
    postId: string,
    reaction: ReactionType,
    targetAuthorId?: string
  ) => void;
  onAddComment?: (
    postId: string,
    text: string,
    targetAuthorId?: string
  ) => void;
  onSharePost?: (channel: ShareChannel, context: PostShareContext) => void;
  onOpenArmeria?: () => void;
  blockedByMeIds?: string[];
  blockedReasonsById?: Record<string, string>;
  onUnblockPlayer?: (playerId: string) => void;
  creatorEvents?: CreatorEventRecord[];
  onSubmitCreatorRequest?: (input: {
    creatorBio: string;
    creatorPaymentRef: string;
    creatorPayoutInfo: string;
    creatorPaymentMethod?: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onSaveCreatorPayout?: (input: {
    paymentMethod: string;
    payoutInfo: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onCreateAutonomousEvent?: (input: {
    eventType: CreatorEventType;
    modality: CreatorEventModality;
    durationDays: CreatorEventDurationDays;
    title: string;
    description: string;
    prizeOrRules: string;
    entryFee: string;
    coverImageFile?: File | null;
    maxParticipants: number | null;
    eventDate: string;
    publishPaymentRef?: string;
  }) => Promise<{ ok: boolean; errorMessage?: string }>;
  onUpdateAutonomousEvent?: (input: {
    event: CreatorEventRecord;
    eventType: CreatorEventType;
    modality: CreatorEventModality;
    durationDays: CreatorEventDurationDays;
    title: string;
    description: string;
    prizeOrRules: string;
    entryFee: string;
    coverImageFile?: File | null;
    removeCoverImage?: boolean;
    maxParticipants: number | null;
    eventDate: string;
  }) => Promise<{ ok: boolean; errorMessage?: string }>;
  onConfirmEventParticipantPayment?: (
    ev: CreatorEventRecord,
    participant: CreatorEventParticipantRecord,
    paymentStatus: 'confirmed' | 'rejected'
  ) => Promise<{ ok: boolean; message: string }>;
  onToggleCloseCreatorEvent?: (
    ev: CreatorEventRecord,
    close: boolean
  ) => Promise<{ ok: boolean; message: string }>;
  onDeleteCreatorEvent?: (
    ev: CreatorEventRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onOpenCreatorZone?: () => void;
  onOpenTutorial?: () => void;
  onOpenCreatorTutorial?: () => void;
  onResetSession: () => void;
  initialSectionTab?: 'social' | 'progresion' | 'monedero' | 'creador' | null;
}

const ROLES: PlayerRole[] = ['Rusher', 'Sniper', 'IGL', 'Soporte', 'Flex'];

type GiftTab = 'recibidos' | 'enviados' | 'catalogo' | 'vip';
type RefugioSectionTab = 'social' | 'progresion' | 'monedero' | 'creador';

const PRIVACY_LABEL = {
  todos: 'Todos',
  amigos: 'Solo amigos',
  solo_yo: 'Solo yo',
};

export const RefugioProfile: React.FC<RefugioProfileProps> = ({
  profile,
  onlineFriendsCount,
  walletTransactions = [],
  incomingPendingPlayers = [],
  extraPlayersById = {},
  tacticalSquads = [],
  myPosts = [],
  myLoadouts = [],
  extraInteractionsById = {},
  onOpenCreateSquad,
  onOpenTacticalSquad,
  onUpdateProfile,
  onAcceptFriendRequest,
  onRejectFriendRequest,
  onOpenEconomy,
  onOpenPrivacy,
  onOpenOnlineFriends,
  onOpenSendGiftFromShowcase,
  onOpenFounderTransfer,
  onOpenFounderPanel,
  pendingPurchaseRequestsCount = 0,
  onActivatePaidVip,
  onGrantFounderVip,
  coinTransfersCount = 0,
  onVisitPlayer,
  onOpenPrivateChat,
  onToggleReaction,
  onAddComment,
  onSharePost,
  onOpenArmeria,
  blockedByMeIds,
  blockedReasonsById = {},
  onUnblockPlayer,
  creatorEvents = [],
  onSubmitCreatorRequest,
  onSaveCreatorPayout,
  onCreateAutonomousEvent,
  onUpdateAutonomousEvent,
  onConfirmEventParticipantPayment,
  onToggleCloseCreatorEvent,
  onDeleteCreatorEvent,
  onOpenCreatorZone,
  onOpenTutorial,
  onOpenCreatorTutorial,
  onResetSession,
  initialSectionTab = null,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const [refugioView, setRefugioView] = useState<'main' | 'settings'>('main');
  const [sectionTab, setSectionTab] = useState<RefugioSectionTab>(
    initialSectionTab ?? 'social'
  );
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const photoPickerRef = useRef<HTMLDivElement | null>(null);
  const eventCoverInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialSectionTab) {
      setRefugioView('main');
      setSectionTab(initialSectionTab);
    }
  }, [initialSectionTab]);

  const [editingStatus, setEditingStatus] = useState(false);
  const [statusDraft, setStatusDraft] = useState(profile.statusText);
  const [editingTag, setEditingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState(profile.gamerTag);
  const [tagError, setTagError] = useState('');
  const [editingUid, setEditingUid] = useState(false);
  const [uidDraft, setUidDraft] = useState(profile.codUid);
  const [uidError, setUidError] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);
  const [giftTab, setGiftTab] = useState<GiftTab>('recibidos');
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);
  const [photoSavedHint, setPhotoSavedHint] = useState(false);
  const [frameSavedHint, setFrameSavedHint] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState('');
  const [vipSearchQuery, setVipSearchQuery] = useState('');
  const [selectedVipTarget, setSelectedVipTarget] =
    useState<OtherPlayerProfile | null>(null);
  const [grantingVip, setGrantingVip] = useState(false);
  const [confirmVipModalOpen, setConfirmVipModalOpen] = useState(false);
  const [activatingPaidVip, setActivatingPaidVip] = useState(false);
  const [founderVipFeedback, setFounderVipFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [vipShowcaseNotice, setVipShowcaseNotice] = useState('');

  // Solicitud de Creador de Contenido ($15 USD pago único - usuarios normales)
  const [creatorReqFormOpen, setCreatorReqFormOpen] = useState(false);
  const [creatorBioDraft, setCreatorBioDraft] = useState(
    profile.creatorBio ?? ''
  );
  const [creatorPaymentRefDraft, setCreatorPaymentRefDraft] = useState(
    profile.creatorPaymentRef ?? ''
  );
  const [creatorPayoutMethodDraft, setCreatorPayoutMethodDraft] = useState(
    profile.creatorPaymentMethod ?? 'PayPal / Binance Pay'
  );
  const [creatorPayoutInfoDraft, setCreatorPayoutInfoDraft] = useState(
    profile.creatorPayoutInfo ?? ''
  );
  const [submittingCreatorReq, setSubmittingCreatorReq] = useState(false);
  const [creatorReqFeedback, setCreatorReqFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Configuración de cobro propio del Creador / Fundador
  const [payoutMethodDraft, setPayoutMethodDraft] = useState(
    profile.creatorPaymentMethod ?? 'PayPal / Binance Pay'
  );
  const [payoutInfoDraft, setPayoutInfoDraft] = useState(
    profile.creatorPayoutInfo ?? ''
  );
  const [savingPayout, setSavingPayout] = useState(false);
  const [payoutFeedback, setPayoutFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Centro de Creador y Competencias (solo Creadores Verificados y Fundador)
  const [eventCenterFormOpen, setEventCenterFormOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTypeDraft, setEventTypeDraft] =
    useState<CreatorEventType>('torneo');
  const [eventModalityDraft, setEventModalityDraft] =
    useState<CreatorEventModality>('squads');
  const [eventDurationDraft, setEventDurationDraft] =
    useState<CreatorEventDurationDays>(2);
  const [eventTitleDraft, setEventTitleDraft] = useState('');
  const [eventDescDraft, setEventDescDraft] = useState('');
  const [eventPrizeDraft, setEventPrizeDraft] = useState('');
  const [eventEntryFeeDraft, setEventEntryFeeDraft] = useState('Gratis');
  const [eventMaxSlotsDraft, setEventMaxSlotsDraft] = useState('16');
  const [eventDateDraft, setEventDateDraft] = useState('');
  const [eventPublishPaymentRefDraft, setEventPublishPaymentRefDraft] =
    useState('');
  const [eventCoverFile, setEventCoverFile] = useState<File | null>(null);
  const [eventCoverPreviewUrl, setEventCoverPreviewUrl] = useState('');
  const [eventCoverRemoved, setEventCoverRemoved] = useState(false);
  const [eventCoverError, setEventCoverError] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventFormFeedback, setEventFormFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [eventActionBusyId, setEventActionBusyId] = useState<string | null>(
    null
  );
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<
    string | null
  >(null);
  const [expandedParticipantsEventId, setExpandedParticipantsEventId] =
    useState<string | null>(null);
  const [participantBusyId, setParticipantBusyId] = useState<string | null>(
    null
  );
  const [participantFeedbackById, setParticipantFeedbackById] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});

  const equippedRank = getRankById(profile.equippedRankId);
  const rankProgress = calculateRankProgress(profile.xp ?? 0);
  const isFounder = isStrictFounderAccount(profile);
  const effectiveVip = isVipActive(
    profile.isVip,
    profile.vipExpiresAt,
    isFounder
  );
  const effectiveUnlockedRankIds = isFounder
    ? RANKS_CATALOG.map((r) => r.id)
    : rankProgress.unlockedRankIds;

  const handleCopyUid = () => {
    if (!profile.codUid) return;
    navigator.clipboard?.writeText(profile.codUid).catch(() => {});
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 1800);
  };

  const handleSaveGamerTag = (e: React.FormEvent) => {
    e.preventDefault();
    setTagError('');
    const trimmedTag = tagDraft.trim();
    if (trimmedTag.length < 3) {
      setTagError('El nombre de gamer debe tener al menos 3 caracteres.');
      return;
    }
    if (
      isFounderEmail(profile.email) &&
      trimmedTag.toLowerCase() !== FOUNDER_GAMER_TAG.toLowerCase()
    ) {
      setTagError(
        `La cuenta del Director Fundador conserva exclusivamente ${FOUNDER_GAMER_TAG}.`
      );
      return;
    }
    const reservationErr = validateFounderReservation({
      email: profile.email,
      gamerTag: trimmedTag,
      codUid: profile.codUid,
    });
    if (reservationErr) {
      setTagError(reservationErr);
      return;
    }
    onUpdateProfile({
      ...profile,
      gamerTag: isFounderEmail(profile.email) ? FOUNDER_GAMER_TAG : trimmedTag,
    });
    setEditingTag(false);
  };

  const handleSaveUid = (e: React.FormEvent) => {
    e.preventDefault();
    setUidError('');
    const trimmedUid = uidDraft.trim();
    if (trimmedUid.length < 4) {
      setUidError('Ingresa un ID de COD: Mobile válido (mínimo 4 dígitos).');
      return;
    }
    if (
      isFounderEmail(profile.email) &&
      normalizeCodUidDigits(trimmedUid) !== FOUNDER_COD_UID
    ) {
      setUidError(
        `La cuenta del Director Fundador conserva exclusivamente el ID ${FOUNDER_COD_UID}.`
      );
      return;
    }
    const reservationErr = validateFounderReservation({
      email: profile.email,
      gamerTag: profile.gamerTag,
      codUid: trimmedUid,
    });
    if (reservationErr) {
      setUidError(reservationErr);
      return;
    }
    onUpdateProfile({
      ...profile,
      codUid: isFounderEmail(profile.email) ? FOUNDER_COD_UID : trimmedUid,
    });
    setEditingUid(false);
  };

  const handleSaveStatus = (e: React.FormEvent) => {
    e.preventDefault();
    const nextText = statusDraft.trim() || 'En línea · Disponible para Ranked';
    onUpdateProfile({ ...profile, statusText: nextText });
    setEditingStatus(false);
  };

  const handleEquipRank = (rankId: string) => {
    if (!effectiveUnlockedRankIds.includes(rankId)) return;
    onUpdateProfile({ ...profile, equippedRankId: rankId });
  };

  const handleRoleChange = (role: PlayerRole) => {
    onUpdateProfile({ ...profile, role });
  };

  const handleGenderChange = (gender: PlayerGender) => {
    onUpdateProfile({ ...profile, gender });
  };

  const handleFounderFrameChange = (style: FounderFrameStyle) => {
    if (!isFounder) return;
    onUpdateProfile({ ...profile, founderFrameStyle: style });
    setFrameSavedHint(true);
    window.setTimeout(() => setFrameSavedHint(false), 2500);
  };

  const handleActivatePaidVipFromRefugio = async () => {
    if (
      !isFounder ||
      !onActivatePaidVip ||
      !selectedVipTarget ||
      selectedVipTarget.isFounder ||
      activatingPaidVip ||
      grantingVip
    ) {
      return;
    }
    setFounderVipFeedback(null);
    setActivatingPaidVip(true);
    try {
      const res = await onActivatePaidVip(selectedVipTarget);
      setFounderVipFeedback({ ok: res.ok, message: res.message });
    } finally {
      setActivatingPaidVip(false);
    }
  };

  const handleGrantVipFromRefugio = async () => {
    if (
      !isFounder ||
      !onGrantFounderVip ||
      !selectedVipTarget ||
      selectedVipTarget.isFounder ||
      grantingVip ||
      activatingPaidVip
    ) {
      return;
    }
    setFounderVipFeedback(null);
    setGrantingVip(true);
    try {
      const res = await onGrantFounderVip(selectedVipTarget);
      setFounderVipFeedback({ ok: res.ok, message: res.message });
      setConfirmVipModalOpen(false);
    } finally {
      setGrantingVip(false);
    }
  };

  const handleOpenPhotoPicker = (toggleIfOpen = false) => {
    setAvatarUploadError('');
    setRefugioView('main');
    setPhotoPickerOpen((prev) => {
      const next = toggleIfOpen ? !prev : true;
      if (next) {
        window.setTimeout(() => {
          photoPickerRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          });
        }, 60);
      }
      return next;
    });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarUploadError('');
    setAvatarUploading(true);
    try {
      const publicUrl = await uploadAvatarMedia(file);
      onUpdateProfile({ ...profile, avatarUrl: publicUrl });
      setPhotoPickerOpen(false);
      setPhotoSavedHint(true);
      setTimeout(() => setPhotoSavedHint(false), 2800);
    } catch (err) {
      setAvatarUploadError(
        err instanceof Error
          ? err.message
          : 'No se pudo subir la imagen a Supabase Storage.'
      );
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSelectPresetAvatar = (url: string) => {
    setAvatarUploadError('');
    onUpdateProfile({ ...profile, avatarUrl: url });
    setPhotoPickerOpen(false);
    setPhotoSavedHint(true);
    setTimeout(() => setPhotoSavedHint(false), 2800);
  };

  const canManageCreatorEvents = Boolean(profile.isVerifiedCreator) || isFounder;
  const isCreatorRequestPending =
    profile.creatorStatus === 'pending' || profile.creatorStatus === 'in_review';

  const myManagedEvents = canManageCreatorEvents
    ? creatorEvents.filter((ev) =>
        isFounder ? true : ev.creatorId === profile.id
      )
    : [];

  const clearEventCoverSelection = (nextPreviewUrl = '') => {
    setEventCoverPreviewUrl((prev) => {
      if (prev && prev.startsWith('blob:')) {
        URL.revokeObjectURL(prev);
      }
      return nextPreviewUrl;
    });
    setEventCoverFile(null);
    setEventCoverRemoved(false);
    setEventCoverError('');
    if (eventCoverInputRef.current) {
      eventCoverInputRef.current.value = '';
    }
  };

  useEffect(() => {
    return () => {
      if (eventCoverPreviewUrl && eventCoverPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(eventCoverPreviewUrl);
      }
    };
  }, [eventCoverPreviewUrl]);

  const handleEventCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEventCoverError('');
    try {
      validateEventCoverFile(file);
      const nextBlobUrl = URL.createObjectURL(file);
      setEventCoverPreviewUrl((prev) => {
        if (prev && prev.startsWith('blob:')) {
          URL.revokeObjectURL(prev);
        }
        return nextBlobUrl;
      });
      setEventCoverFile(file);
      setEventCoverRemoved(false);
    } catch (err) {
      setEventCoverError(
        err instanceof Error
          ? err.message
          : 'Selecciona una imagen válida (JPG, PNG, WEBP o GIF, máx. 5 MB).'
      );
    }
  };

  const handleRemoveEventCover = () => {
    setEventCoverPreviewUrl((prev) => {
      if (prev && prev.startsWith('blob:')) {
        URL.revokeObjectURL(prev);
      }
      return '';
    });
    setEventCoverFile(null);
    setEventCoverRemoved(Boolean(editingEventId));
    setEventCoverError('');
    if (eventCoverInputRef.current) {
      eventCoverInputRef.current.value = '';
    }
  };

  const resetEventForm = () => {
    setEditingEventId(null);
    setEventTypeDraft('torneo');
    setEventModalityDraft('squads');
    setEventDurationDraft(2);
    setEventTitleDraft('');
    setEventDescDraft('');
    setEventPrizeDraft('');
    setEventEntryFeeDraft('Gratis');
    setEventMaxSlotsDraft('16');
    setEventDateDraft('');
    setEventPublishPaymentRefDraft('');
    clearEventCoverSelection('');
  };

  const handleOpenCreateEventForm = () => {
    resetEventForm();
    setEventFormFeedback(null);
    setEventCenterFormOpen(true);
  };

  const handleStartEditEvent = (ev: CreatorEventRecord) => {
    setEditingEventId(ev.id);
    setEventTypeDraft(ev.eventType);
    setEventModalityDraft(ev.modality ?? 'squads');
    setEventDurationDraft(ev.durationDays ?? 2);
    setEventTitleDraft(ev.title);
    setEventDescDraft(ev.description);
    setEventPrizeDraft(ev.rewardDetails || ev.prizeOrRules);
    setEventEntryFeeDraft(ev.entryFee || 'Gratis');
    setEventMaxSlotsDraft(
      ev.maxParticipants && ev.maxParticipants > 0
        ? String(ev.maxParticipants)
        : ''
    );
    const parsed = Date.parse(ev.eventDate);
    if (Number.isFinite(parsed) && ev.eventDate.includes('T')) {
      setEventDateDraft(ev.eventDate.slice(0, 16));
    } else if (Number.isFinite(parsed)) {
      const dt = new Date(parsed);
      const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setEventDateDraft(localIso);
    } else {
      setEventDateDraft(ev.eventDate);
    }
    setEventPublishPaymentRefDraft(ev.publishPaymentRef ?? '');
    clearEventCoverSelection(ev.coverImageUrl ?? '');
    setEventFormFeedback(null);
    setEventCenterFormOpen(true);
  };

  const handleSubmitCreatorRequestForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitCreatorRequest || submittingCreatorReq || canManageCreatorEvents) {
      return;
    }
    setCreatorReqFeedback(null);
    const cleanBio = creatorBioDraft.trim();
    const cleanPaymentRef = creatorPaymentRefDraft.trim();
    const cleanPayoutInfo = creatorPayoutInfoDraft.trim();
    const cleanPayoutMethod =
      creatorPayoutMethodDraft.trim() || 'PayPal / Binance Pay';

    if (cleanPaymentRef.length < 4) {
      setCreatorReqFeedback({
        ok: false,
        message: `Ingresa la referencia o comprobante de tu pago único de $${CREATOR_ACTIVATION_PRICE_USD} USD.`,
      });
      return;
    }
    if (cleanBio.length < 5) {
      setCreatorReqFeedback({
        ok: false,
        message: 'Escribe brevemente tu canal o red social (mínimo 5 caracteres).',
      });
      return;
    }
    if (cleanPayoutInfo.length < 5) {
      setCreatorReqFeedback({
        ok: false,
        message:
          'Indica tu dato de cobro propio (PayPal, Binance Pay o transferencia) para tus futuros eventos.',
      });
      return;
    }
    setSubmittingCreatorReq(true);
    try {
      const res = await onSubmitCreatorRequest({
        creatorBio: cleanBio,
        creatorPaymentRef: cleanPaymentRef,
        creatorPayoutInfo: cleanPayoutInfo,
        creatorPaymentMethod: cleanPayoutMethod,
      });
      setCreatorReqFeedback(res);
      if (res.ok) {
        setCreatorReqFormOpen(false);
      }
    } finally {
      setSubmittingCreatorReq(false);
    }
  };

  const handleSavePayoutSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCreatorEvents || !onSaveCreatorPayout || savingPayout) return;
    setPayoutFeedback(null);
    const cleanInfo = payoutInfoDraft.trim();
    const cleanMethod = payoutMethodDraft.trim() || 'PayPal / Binance Pay';
    if (cleanInfo.length < 5) {
      setPayoutFeedback({
        ok: false,
        message: 'Ingresa tus datos completos donde recibirás los pagos de inscritos.',
      });
      return;
    }
    setSavingPayout(true);
    try {
      const res = await onSaveCreatorPayout({
        paymentMethod: cleanMethod,
        payoutInfo: cleanInfo,
      });
      setPayoutFeedback(res);
    } finally {
      setSavingPayout(false);
    }
  };

  const handleSaveAutonomousEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCreatorEvents || savingEvent) return;
    setEventFormFeedback(null);

    if (eventTitleDraft.trim().length < 3) {
      setEventFormFeedback({
        ok: false,
        message: 'Escribe un título de al menos 3 caracteres.',
      });
      return;
    }
    if (eventDescDraft.trim().length < 5) {
      setEventFormFeedback({
        ok: false,
        message: 'Agrega una descripción clara de tu evento o competencia.',
      });
      return;
    }
    if (eventPrizeDraft.trim().length < 3) {
      setEventFormFeedback({
        ok: false,
        message: 'Indica los premios, reglas o formato de competencia.',
      });
      return;
    }
    if (!eventDateDraft.trim()) {
      setEventFormFeedback({
        ok: false,
        message: 'Selecciona la fecha y hora de inicio.',
      });
      return;
    }

    const parsedSlots = Number(eventMaxSlotsDraft.trim());
    const maxParticipants =
      eventMaxSlotsDraft.trim() && Number.isFinite(parsedSlots) && parsedSlots > 0
        ? Math.floor(parsedSlots)
        : null;
    const cleanEntryFee = eventEntryFeeDraft.trim() || 'Gratis';

    const targetEdit = editingEventId
      ? myManagedEvents.find((ev) => ev.id === editingEventId)
      : undefined;

    if (!targetEdit && !isFounder && eventPublishPaymentRefDraft.trim().length < 4) {
      setEventFormFeedback({
        ok: false,
        message: `Ingresa la referencia de tu pago de $${CREATOR_EVENT_FEE_USD} USD para enviar el evento a activación.`,
      });
      return;
    }

    const resolvedType: CreatorEventType =
      eventModalityDraft === 'squads'
        ? eventTypeDraft === 'torneo'
          ? 'torneo'
          : 'evento_escuadra'
        : eventTypeDraft === 'sorteo'
        ? 'sorteo'
        : 'dinamica';

    setSavingEvent(true);
    try {
      if (targetEdit && onUpdateAutonomousEvent) {
        const res = await onUpdateAutonomousEvent({
          event: targetEdit,
          eventType: resolvedType,
          modality: eventModalityDraft,
          durationDays: eventDurationDraft,
          title: eventTitleDraft.trim(),
          description: eventDescDraft.trim(),
          prizeOrRules: eventPrizeDraft.trim(),
          entryFee: cleanEntryFee,
          coverImageFile: eventCoverFile,
          removeCoverImage: eventCoverRemoved,
          maxParticipants,
          eventDate: eventDateDraft.trim(),
        });
        if (!res.ok) {
          setEventFormFeedback({
            ok: false,
            message: res.errorMessage || 'No se pudo actualizar el evento.',
          });
          return;
        }
        resetEventForm();
        setEventCenterFormOpen(false);
        setEventFormFeedback({
          ok: true,
          message: 'Evento actualizado correctamente.',
        });
      } else if (onCreateAutonomousEvent) {
        const res = await onCreateAutonomousEvent({
          eventType: resolvedType,
          modality: eventModalityDraft,
          durationDays: eventDurationDraft,
          title: eventTitleDraft.trim(),
          description: eventDescDraft.trim(),
          prizeOrRules: eventPrizeDraft.trim(),
          entryFee: cleanEntryFee,
          coverImageFile: eventCoverFile,
          maxParticipants,
          eventDate: eventDateDraft.trim(),
          publishPaymentRef: isFounder
            ? 'EXENTO-FUNDADOR'
            : eventPublishPaymentRefDraft.trim(),
        });
        if (!res.ok) {
          setEventFormFeedback({
            ok: false,
            message: res.errorMessage || 'No se pudo registrar el evento.',
          });
          return;
        }
        resetEventForm();
        setEventCenterFormOpen(false);
        setEventFormFeedback({
          ok: true,
          message: isFounder
            ? '¡Evento publicado directamente en la comunidad!'
            : `Evento enviado con tu referencia de $${CREATOR_EVENT_FEE_USD} USD. Quedará visible al público en cuanto ${FOUNDER_GAMER_TAG} confirme el pago.`,
        });
      }
    } finally {
      setSavingEvent(false);
    }
  };

  const handleConfirmParticipantPayment = async (
    ev: CreatorEventRecord,
    participant: CreatorEventParticipantRecord,
    nextStatus: 'confirmed' | 'rejected'
  ) => {
    if (!onConfirmEventParticipantPayment || participantBusyId) return;
    setParticipantBusyId(`${participant.id}-${nextStatus}`);
    try {
      const res = await onConfirmEventParticipantPayment(
        ev,
        participant,
        nextStatus
      );
      setParticipantFeedbackById((prev) => ({
        ...prev,
        [participant.id]: res,
      }));
    } finally {
      setParticipantBusyId(null);
    }
  };

  const handleToggleCloseEvent = async (ev: CreatorEventRecord) => {
    if (!canManageCreatorEvents || !onToggleCloseCreatorEvent || eventActionBusyId) {
      return;
    }
    setEventActionBusyId(`${ev.id}-close`);
    try {
      const res = await onToggleCloseCreatorEvent(ev, !isCreatorEventClosed(ev));
      setEventFormFeedback(res);
    } finally {
      setEventActionBusyId(null);
    }
  };

  const handleConfirmDeleteEvent = async (ev: CreatorEventRecord) => {
    if (!canManageCreatorEvents || !onDeleteCreatorEvent || eventActionBusyId) {
      return;
    }
    setEventActionBusyId(`${ev.id}-delete`);
    try {
      const res = await onDeleteCreatorEvent(ev);
      setEventFormFeedback(res);
      if (res.ok) {
        setConfirmDeleteEventId(null);
      }
    } finally {
      setEventActionBusyId(null);
    }
  };

  const totalReceivedCount = profile.receivedGifts.reduce(
    (sum, item) => sum + item.count,
    0
  );
  const totalSentCount = profile.sentGifts.reduce(
    (sum, item) => sum + item.count,
    0
  );

  const blockedSet = new Set(profile.blockedIds ?? []);
  const acceptedFriendIds = Array.from(
    new Set(profile.friendIds.filter((id) => !blockedSet.has(id)))
  );
  const acceptedFriendsCount = acceptedFriendIds.length;
  const friendsProfiles = acceptedFriendIds
    .map((id) => extraPlayersById[id])
    .filter((p): p is OtherPlayerProfile => Boolean(p));

  const myBlockedIds = Array.from(
    new Set(blockedByMeIds ?? profile.blockedIds ?? [])
  );

  if (refugioView === 'settings') {
    return (
      <div className="space-y-6 max-w-full overflow-x-hidden">
        <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setRefugioView('main')}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <span>Volver al Refugio</span>
          </button>

          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold text-[#E2A43B]">
              {profile.gamerTag}
            </p>
            <p className="text-[11px] text-[#8B93A1]">
              Ajustes de cuenta, seguridad, tutorial y sesión
            </p>
          </div>
        </div>

        <AccountSettingsPanel
          profile={profile}
          onUpdateProfile={onUpdateProfile}
          onOpenPrivacy={onOpenPrivacy}
          onOpenTutorial={onOpenTutorial}
          onOpenCreatorTutorial={
            canManageCreatorEvents ? onOpenCreatorTutorial : undefined
          }
          onResetSession={onResetSession}
        />

        {/* Escudo Anti-Tóxicos: Lista de operadores bloqueados */}
        <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
                Usuarios bloqueados
              </h2>
              <span className="px-2 py-0.5 rounded-lg bg-[#1E1316] border border-[#4A2227] text-xs font-mono-tabular font-semibold text-[#FCA5A5]">
                {myBlockedIds.length}
              </span>
            </div>
            <span className="text-xs text-[#8B93A1]">
              Escudo Anti-Tóxicos
            </span>
          </div>

          {myBlockedIds.length === 0 ? (
            <p className="text-xs text-[#8B93A1]">
              No tienes usuarios bloqueados. Si bloqueas o reportas a un usuario desde el chat o su perfil, sus mensajes y publicaciones quedarán ocultos aquí.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {myBlockedIds.map((blockedId) => {
                const blockedPlayer = extraPlayersById[blockedId];
                const reasonText = blockedReasonsById[blockedId];
                return (
                  <div
                    key={blockedId}
                    className="p-3 rounded-xl bg-[#0F1216] border border-[#3B2024] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          blockedPlayer?.avatarUrl &&
                          openPhotoViewer({
                            imageUrl: blockedPlayer.avatarUrl,
                            gamerTag:
                              blockedPlayer.gamerTag || 'Operador bloqueado',
                            role: blockedPlayer.role,
                          })
                        }
                        aria-label={`Ver foto de ${
                          blockedPlayer?.gamerTag || 'Operador bloqueado'
                        }`}
                        className="shrink-0 rounded-xl cursor-zoom-in"
                      >
                        <OperatorAvatar
                          src={blockedPlayer?.avatarUrl || ''}
                          alt={blockedPlayer?.gamerTag || 'Operador bloqueado'}
                          isVip={false}
                          size="sm"
                        />
                      </button>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                          {blockedPlayer?.gamerTag || 'Operador bloqueado'}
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
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1A2420] hover:bg-[#23352D] border border-emerald-500/40 text-xs font-semibold text-[#6EE7B7] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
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
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-full overflow-x-hidden">
      {/* Tarjeta principal del Refugio */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() =>
                  openPhotoViewer({
                    imageUrl: profile.avatarUrl,
                    gamerTag: profile.gamerTag,
                    role: profile.role,
                    isVip: effectiveVip,
                    isFounder,
                    isVerifiedCreator: Boolean(profile.isVerifiedCreator),
                    gender: profile.gender,
                    onRequestEdit: () => handleOpenPhotoPicker(false),
                  })
                }
                aria-label="Ver foto de perfil en tamaño completo"
                title="Ver foto de perfil"
                className="block rounded-2xl cursor-zoom-in hover:opacity-95 transition-opacity focus:outline-none focus:ring-2 focus:ring-[#E2A43B]/60"
              >
                <OperatorAvatar
                  src={profile.avatarUrl}
                  alt={profile.gamerTag}
                  isVip={effectiveVip}
                  vipExpiresAt={profile.vipExpiresAt}
                  isFounder={isFounder}
                  founderFrameStyle={profile.founderFrameStyle}
                  gender={profile.gender}
                  size="profile"
                />
              </button>
              {/* Rango equipado sin fondo */}
              <div className="absolute -bottom-2 -right-2 z-20 pointer-events-none">
                <RankEmblem rank={equippedRank} size="md" />
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenPhotoPicker(false);
                }}
                aria-label="Cambiar foto de perfil"
                title="Cambiar foto de perfil"
                className="absolute -top-2 -right-2 z-30 w-8 h-8 rounded-xl bg-[#1C222C] hover:bg-[#262E3B] border border-[#323A48] text-[#E2A43B] flex items-center justify-center shadow-md cursor-pointer transition-colors"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <div className="min-w-0 pt-0.5 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                {!editingTag ? (
                  <>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#F1F3F5] truncate">
                      {profile.gamerTag}
                    </h1>
                    {!isFounder && (
                      <button
                        type="button"
                        onClick={() => {
                          setTagDraft(profile.gamerTag);
                          setTagError('');
                          setEditingTag(true);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-[11px] font-semibold text-[#E2A43B] cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Editar usuario</span>
                      </button>
                    )}
                  </>
                ) : (
                  <form
                    onSubmit={handleSaveGamerTag}
                    className="inline-flex flex-col gap-1"
                  >
                    <div className="inline-flex items-center gap-1.5 flex-wrap">
                      <input
                        type="text"
                        value={tagDraft}
                        onChange={(e) => setTagDraft(e.target.value)}
                        placeholder="Tu Gamer Tag"
                        maxLength={24}
                        className="min-h-[34px] w-44 px-2.5 py-1 rounded-lg bg-[#0B0D10] border border-[#E2A43B] text-xs font-semibold text-[#F1F3F5] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#E2A43B] text-[#0B0D10] text-xs font-semibold cursor-pointer"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTag(false);
                          setTagError('');
                        }}
                        className="min-h-[34px] px-2 py-1 rounded-lg bg-[#1A1F28] text-[#9CA3AF] hover:text-[#F1F3F5] text-xs cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                    {tagError && (
                      <span className="text-[11px] text-[#FCA5A5]">{tagError}</span>
                    )}
                  </form>
                )}
                {profile.gender && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#0F1216] border border-[#252B36] text-[11px] font-semibold text-[#E5E7EB]">
                    <img
                      src={
                        profile.gender === 'female'
                          ? CODLINK_ASSETS.genMujer
                          : CODLINK_ASSETS.genHombre
                      }
                      alt={profile.gender === 'female' ? 'Mujer' : 'Hombre'}
                      referrerPolicy="no-referrer"
                      className="w-5 h-3.5 rounded object-cover"
                    />
                    <span>
                      {profile.gender === 'female' ? 'Mujer' : 'Hombre'}
                    </span>
                  </span>
                )}
                {isFounder && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/50 text-xs font-semibold text-[#FBBF24]">
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    {FOUNDER_BADGE_LABEL}
                  </span>
                )}
                {profile.isVerifiedCreator && (
                  <VerifiedCreatorBadge size="sm" />
                )}
                {effectiveVip && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FBBF24]">
                    <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                    VIP
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center gap-2 text-xs text-[#9CA3AF] flex-wrap">
                <span className="font-medium text-[#E2A43B]">
                  {equippedRank.name}
                </span>
                <span aria-hidden="true">·</span>
                <span>Rol: {profile.role}</span>
                <span aria-hidden="true">·</span>
                {!editingUid ? (
                  <div className="inline-flex items-center gap-1.5 flex-wrap">
                    {profile.codUid ? (
                      <button
                        type="button"
                        onClick={handleCopyUid}
                        className="inline-flex items-center gap-1 font-mono-tabular text-[#D1D5DB] hover:text-[#E2A43B] transition-colors cursor-pointer"
                        title="Copiar UID"
                      >
                        <span>ID {profile.codUid}</span>
                        {copiedUid ? (
                          <Check className="w-3.5 h-3.5 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    ) : (
                      <span className="text-[#8B93A1]">Sin ID de COD: Mobile</span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUidDraft(profile.codUid);
                        setUidError('');
                        setEditingUid(true);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-[11px] font-semibold text-[#E2A43B] cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{profile.codUid ? 'Editar ID' : 'Agregar ID'}</span>
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSaveUid}
                    className="inline-flex flex-col gap-1"
                  >
                    <div className="inline-flex items-center gap-1.5 flex-wrap">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={uidDraft}
                        onChange={(e) => setUidDraft(e.target.value)}
                        placeholder="Ej. 6842-9910-4412"
                        maxLength={24}
                        className="min-h-[34px] w-40 px-2.5 py-1 rounded-lg bg-[#0B0D10] border border-[#E2A43B] text-xs font-mono-tabular text-[#F1F3F5] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#E2A43B] text-[#0B0D10] text-xs font-semibold cursor-pointer"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUid(false);
                          setUidError('');
                        }}
                        className="min-h-[34px] px-2 py-1 rounded-lg bg-[#1A1F28] text-[#9CA3AF] hover:text-[#F1F3F5] text-xs cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                    {uidError && (
                      <span className="text-[11px] text-[#FCA5A5]">{uidError}</span>
                    )}
                  </form>
                )}
              </div>

              {/* Estado táctico editable */}
              <div className="mt-3">
                {!editingStatus ? (
                  <div className="flex items-center gap-2">
                    <p className="text-sm text-[#D1D5DB]">
                      {profile.statusText}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusDraft(profile.statusText);
                        setEditingStatus(true);
                      }}
                      aria-label="Editar estado"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#8B93A1] hover:text-[#F1F3F5] hover:bg-[#1E232B] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSaveStatus}
                    className="flex items-center gap-2 max-w-md"
                  >
                    <input
                      type="text"
                      value={statusDraft}
                      onChange={(e) => setStatusDraft(e.target.value)}
                      maxLength={60}
                      className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#E2A43B] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#E2A43B] text-[#0B0D10] text-xs font-semibold cursor-pointer"
                    >
                      Guardar
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Acciones principales del Refugio */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleOpenPhotoPicker(true)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <span>Cambiar foto de perfil</span>
          </button>

          <button
            type="button"
            onClick={onOpenOnlineFriends}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#16231C] hover:bg-[#1C2D24] border border-emerald-500/45 text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Amigos conectados</span>
            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-[#6EE7B7] font-mono-tabular font-bold text-[11px]">
              {onlineFriendsCount}
            </span>
          </button>

          {onOpenCreateSquad && (
            <button
              type="button"
              onClick={onOpenCreateSquad}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>Crear Escuadra</span>
            </button>
          )}

          {isFounder && onOpenFounderPanel && (
            <button
              type="button"
              onClick={onOpenFounderPanel}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1E242E] hover:bg-[#28303D] border border-[#E2A43B]/50 text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
              <span>Panel Fundador</span>
              {pendingPurchaseRequestsCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none">
                  {pendingPurchaseRequestsCount > 99
                    ? '99+'
                    : pendingPurchaseRequestsCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setRefugioView('settings');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <span>Configuración de cuenta</span>
          </button>

          {photoSavedHint && (
            <span className="text-xs text-[#6EE7B7] font-medium">
              Foto actualizada en todo COD LINK
            </span>
          )}
        </div>

        {/* Panel desplegable de cambio de foto */}
        {photoPickerOpen && (
          <div
            ref={photoPickerRef}
            id="avatar-picker-panel"
            className="mt-3 p-4 rounded-xl bg-[#0F1216] border border-[#E2A43B]/40 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#F1F3F5]">
                Personalizar foto de operador
              </p>
              <button
                type="button"
                onClick={() => setPhotoPickerOpen(false)}
                className="text-xs text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                disabled={avatarUploading}
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={avatarUploading}
                onClick={() => avatarInputRef.current?.click()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-60 text-[#0B0D10] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>
                  {avatarUploading ? 'Subiendo foto...' : 'Subir imagen desde dispositivo'}
                </span>
              </button>

              {OPERATOR_AVATAR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={avatarUploading}
                  onClick={() => handleSelectPresetAvatar(preset.url)}
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-[#161B22] hover:bg-[#1E242E] disabled:opacity-60 border border-[#2A313E] flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer"
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded object-cover"
                  />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>

            {avatarUploadError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-lg px-3 py-2"
              >
                {avatarUploadError}
              </p>
            )}
          </div>
        )}

        {/* Selector rápido de Rol y Género */}
        <div className="mt-5 pt-4 border-t border-[#20252E] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-[#8B93A1] mr-1">Rol activo:</span>
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRoleChange(r)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  profile.role === r
                    ? 'bg-[#252B36] text-[#E2A43B] border border-[#E2A43B]/40'
                    : 'bg-[#0F1216] text-[#9CA3AF] border border-[#222731] hover:text-[#F1F3F5]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-[#8B93A1] mr-1">Género:</span>
            {!profile.gender && (
              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-semibold text-amber-300">
                Sin definir
              </span>
            )}
            {(
              [
                {
                  id: 'male',
                  label: 'Hombre',
                  img: CODLINK_ASSETS.genHombre,
                },
                {
                  id: 'female',
                  label: 'Mujer',
                  img: CODLINK_ASSETS.genMujer,
                },
              ] as { id: PlayerGender; label: string; img: string }[]
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => handleGenderChange(g.id)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  profile.gender === g.id
                    ? 'bg-[#252B36] text-[#E2A43B] border border-[#E2A43B]/40'
                    : 'bg-[#0F1216] text-[#9CA3AF] border border-[#222731] hover:text-[#F1F3F5]'
                }`}
              >
                <img
                  src={g.img}
                  alt={g.label}
                  referrerPolicy="no-referrer"
                  className="w-5 h-3.5 rounded object-cover"
                />
                <span>{g.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Resumen de Economía Virtual: Monedero Link Coins + VIP $5 */}
        <div className="mt-5 pt-4 border-t border-[#20252E] grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#8B93A1]">Monedero Link Coins</p>
              <p className="mt-0.5 text-lg sm:text-xl font-bold font-mono-tabular text-[#F1F3F5] flex items-center gap-2">
                <img
                  src={
                    isFounder
                      ? CODLINK_ASSETS.lcTorvellino
                      : CODLINK_ASSETS.monedaLc
                  }
                  alt="Link Coins"
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-md object-contain shrink-0"
                />
                {isFounder ? (
                  <span className="text-[#FBBF24]">∞ Ilimitado (Fundador)</span>
                ) : (
                  <span>{profile.linkCoins.toLocaleString('es-ES')} LC</span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenEconomy('wallet')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              Monedero
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#8B93A1]">Membresía comunitaria</p>
              <p className="mt-0.5 text-base font-semibold text-[#F1F3F5] flex items-center gap-1.5">
                <Crown
                  className={`w-4 h-4 shrink-0 ${
                    effectiveVip ? 'text-[#FBBF24]' : 'text-[#6B7280]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">
                  {isFounder
                    ? 'VIP incluido (Fundador)'
                    : effectiveVip
                    ? 'Estado VIP activo'
                    : 'Operador estándar'}
                </span>
              </p>
              {!isFounder && effectiveVip && profile.vipExpiresAt && (
                <p className="mt-0.5 text-[11px] text-[#6EE7B7]">
                  Activo hasta el{' '}
                  {new Date(profile.vipExpiresAt).toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onOpenEconomy('vip')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1D222B] hover:bg-[#262C37] border border-[#313846] text-[#F1F3F5] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors shrink-0"
            >
              {effectiveVip ? 'Ver VIP' : 'VIP $5'}
            </button>
          </div>
        </div>
      </section>

      {/* Navegación ordenada por secciones dentro del Refugio */}
      <nav
        aria-label="Secciones del Refugio"
        className="bg-[#14171C] border border-[#232832] rounded-2xl p-1.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5"
      >
        {(
          [
            {
              id: 'social',
              label: 'Social y Muro',
              icon: Users,
              badge: incomingPendingPlayers.length,
            },
            {
              id: 'progresion',
              label: 'Rangos y Regalos',
              icon: Gift,
              badge: 0,
            },
            {
              id: 'monedero',
              label: 'Monedero LC',
              icon: Wallet,
              badge: 0,
            },
            {
              id: 'creador',
              label: isFounder ? 'Fundador y Eventos' : 'Creador y Eventos',
              icon: Trophy,
              badge: isCreatorRequestPending ? 1 : 0,
            },
          ] as {
            id: RefugioSectionTab;
            label: string;
            icon: React.FC<{ className?: string }>;
            badge: number;
          }[]
        ).map((tab) => {
          const TabIcon = tab.icon;
          const active = sectionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionTab(tab.id)}
              className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#211B10] border border-[#E2A43B]/60 text-[#FBBF24]'
                  : 'bg-[#0F1216] border border-transparent text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#191E26]'
              }`}
            >
              <TabIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
              {tab.badge > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#FACC15] text-[#0B0D10] text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none shrink-0">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* SECCIÓN CREADOR / FUNDADOR */}
      {sectionTab === 'creador' && (
        <div className="space-y-6">
          {/* Herramientas exclusivas del Director Fundador (Eddyboom28) */}
          {isFounder && (
            <div className="space-y-3">
            {/* Selector de marco del Fundador */}
            <div className="p-3.5 sm:p-4 rounded-xl bg-[#16130D] border border-[#E2A43B]/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#FBBF24] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Selector de marco (Fundador)</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    Elige cómo quieres mostrar tu avatar en el feed, chats, conectados y tu Refugio conservando todos tus privilegios.
                  </p>
                </div>
                {frameSavedHint && (
                  <span className="text-[11px] font-semibold text-[#6EE7B7]">
                    Marco actualizado en todo COD LINK
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      id: 'founder_png',
                      title: 'Marco Fundador',
                      desc: 'Marco dorado oficial de Director Fundador.',
                    },
                    {
                      id: 'original_glow',
                      title: 'Estilo resplandeciente original',
                      desc: 'Resplandor dorado animado clásico sin marco PNG.',
                    },
                    {
                      id: 'none',
                      title: 'Sin marco',
                      desc: 'Avatar limpio con borde táctico discreto.',
                    },
                  ] as { id: FounderFrameStyle; title: string; desc: string }[]
                ).map((option) => {
                  const currentFrame: FounderFrameStyle =
                    profile.founderFrameStyle ?? 'founder_png';
                  const active = currentFrame === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleFounderFrameChange(option.id)}
                      className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#211B10] border-[#E2A43B] ring-1 ring-[#E2A43B]/35'
                          : 'bg-[#0F1216] border-[#252B36] hover:border-[#394252]'
                      }`}
                    >
                      <OperatorAvatar
                        src={profile.avatarUrl}
                        alt={option.title}
                        isVip={true}
                        isFounder={true}
                        founderFrameStyle={option.id}
                        gender={profile.gender}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#F1F3F5] leading-tight">
                          {option.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#9CA3AF] leading-snug">
                          {option.desc}
                        </p>
                      </div>
                      {active && (
                        <Check
                          className="w-4 h-4 text-[#FBBF24] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Administración Fundador: Regalar Link Coins y Regalar 30 días VIP */}
            <div className="p-3.5 sm:p-4 rounded-xl bg-[#1A160E] border border-[#E2A43B]/45 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#FBBF24] flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Administración Fundador · Eddyboom28</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#D1D5DB]">
                    Envía regalos ilimitados sin costo, transfiere Link Coins gratis ({coinTransfersCount} envíos) o regala 30 días VIP directamente.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onOpenFounderPanel && (
                    <button
                      type="button"
                      onClick={onOpenFounderPanel}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E242E] hover:bg-[#28303D] border border-[#E2A43B]/50 text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <BarChart3 className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                      <span>Panel Fundador</span>
                      {pendingPurchaseRequestsCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none">
                          {pendingPurchaseRequestsCount > 99
                            ? '99+'
                            : pendingPurchaseRequestsCount}
                        </span>
                      )}
                    </button>
                  )}
                  {onOpenFounderTransfer && (
                    <button
                      type="button"
                      onClick={onOpenFounderTransfer}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Regalar Link Coins</span>
                    </button>
                  )}
                </div>
              </div>

              {isFounder && (onActivatePaidVip || onGrantFounderVip) && (
                <div className="pt-3 border-t border-[#E2A43B]/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-xs font-semibold text-[#FDE68A] flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                      <span>Gestión VIP del Director Fundador (30 días)</span>
                    </p>
                    {selectedVipTarget && (
                      <span className="text-[11px] font-semibold text-[#FBBF24]">
                        Destinatario: {selectedVipTarget.gamerTag}
                      </span>
                    )}
                  </div>

                  {(() => {
                    const cleanVipQuery = vipSearchQuery.trim().toLowerCase();
                    const vipCandidates = Object.values(extraPlayersById)
                      .filter((p) => p.id !== profile.id && !p.isFounder)
                      .filter((p) => {
                        if (!cleanVipQuery) return true;
                        return (
                          p.gamerTag.toLowerCase().includes(cleanVipQuery) ||
                          (p.codUid ?? '').toLowerCase().includes(cleanVipQuery)
                        );
                      })
                      .sort((a, b) => a.gamerTag.localeCompare(b.gamerTag, 'es'));

                    return (
                      <div className="space-y-2.5">
                        <div className="relative">
                          <Search
                            className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            type="text"
                            value={vipSearchQuery}
                            onChange={(e) => setVipSearchQuery(e.target.value)}
                            placeholder="Buscar destinatario por Gamer Tag o ID de COD Mobile..."
                            className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-[#0B0D10] border border-[#2B2518] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                          />
                        </div>

                        {vipCandidates.length === 0 ? (
                          <p className="text-xs text-[#8B93A1] p-3 rounded-xl bg-[#0F1216] border border-[#222731]">
                            No se encontraron jugadores registrados con ese criterio.
                          </p>
                        ) : (
                          <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                            {vipCandidates.slice(0, 10).map((player) => {
                              const isSelected = selectedVipTarget?.id === player.id;
                              const playerHasVip = isVipActive(
                                player.isVip,
                                player.vipExpiresAt,
                                player.isFounder
                              );
                              return (
                                <button
                                  key={player.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedVipTarget(player);
                                    setFounderVipFeedback(null);
                                  }}
                                  className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'bg-[#211B10] border-[#E2A43B]'
                                      : 'bg-[#0F1216] border-[#222731] hover:border-[#343C4A]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <OperatorAvatar
                                      src={player.avatarUrl}
                                      alt={player.gamerTag}
                                      isVip={playerHasVip}
                                      vipExpiresAt={player.vipExpiresAt}
                                      isFounder={Boolean(player.isFounder)}
                                      founderFrameStyle={player.founderFrameStyle}
                                      gender={player.gender}
                                      size="xs"
                                    />
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                                        {player.gamerTag}
                                      </p>
                                      <p className="text-[11px] text-[#8B93A1] truncate">
                                        ID {player.codUid || 'Operador'} ·{' '}
                                        {playerHasVip
                                          ? 'VIP Activo'
                                          : 'Estándar'}
                                      </p>
                                    </div>
                                  </div>
                                  {isSelected && (
                                    <Check
                                      className="w-4 h-4 text-[#FBBF24] shrink-0"
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div className="space-y-2">
                          <span className="block text-[11px] text-[#9CA3AF]">
                            El destinatario recibirá su marco VIP por 30 días y la notificación correspondiente.
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {onActivatePaidVip && (
                              <button
                                type="button"
                                disabled={
                                  !selectedVipTarget ||
                                  activatingPaidVip ||
                                  grantingVip
                                }
                                onClick={handleActivatePaidVipFromRefugio}
                                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#13251D] hover:bg-[#193327] disabled:opacity-45 disabled:pointer-events-none border border-emerald-500/45 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                              >
                                <Crown
                                  className="w-3.5 h-3.5 text-emerald-400"
                                  aria-hidden="true"
                                />
                                <span>
                                  {activatingPaidVip
                                    ? 'Activando VIP Pagado...'
                                    : 'Activar VIP Pagado (30 días)'}
                                </span>
                              </button>
                            )}

                            {onGrantFounderVip && (
                              <button
                                type="button"
                                disabled={
                                  !selectedVipTarget ||
                                  grantingVip ||
                                  activatingPaidVip
                                }
                                onClick={() => setConfirmVipModalOpen(true)}
                                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#241E13] hover:bg-[#312818] disabled:opacity-45 disabled:pointer-events-none border border-[#E2A43B]/60 text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                              >
                                <Sparkles
                                  className="w-3.5 h-3.5 text-[#FBBF24]"
                                  aria-hidden="true"
                                />
                                <span>
                                  {grantingVip
                                    ? 'Activando VIP...'
                                    : 'Regalar Suscripción VIP'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        {founderVipFeedback && (
                          <div
                            role="status"
                            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                              founderVipFeedback.ok
                                ? 'bg-[#1A241E] border-[#2B4736] text-[#A7F3D0]'
                                : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{founderVipFeedback.message}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        )}

      {/* SOLICITUD DE INSIGNIA DE CREADOR ($15 USD PAGO ÚNICO VITALICIO — SOLO USUARIOS NORMALES) */}
      {!canManageCreatorEvents && (
        <section className="bg-[#14171C] border border-[#38BDF8]/35 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <Video className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
                  Programa de Creadores de Contenido
                </h2>
                <span className="px-2.5 py-0.5 rounded-md bg-[#241C0F] border border-[#E2A43B]/55 text-[11px] font-mono-tabular font-bold text-[#FDE68A] tabular-nums">
                  ${CREATOR_ACTIVATION_PRICE_USD} USD · Pago único vitalicio
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
                Obtén tu insignia oficial de Creador Verificado por un pago único de{' '}
                <strong className="text-[#FDE68A]">${CREATOR_ACTIVATION_PRICE_USD} USD</strong>{' '}
                al Fundador para subir clips en Zona Creadores, configurar tu propio método de cobro y organizar torneos o eventos de 2 a 4 días.
              </p>
            </div>
          </div>

          {isCreatorRequestPending ? (
            <div className="p-4 rounded-xl bg-[#1A160D] border border-[#E2A43B]/45 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#FDE68A]">
                <Clock className="w-4 h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
                <span>Solicitud enviada - En revisión por el Fundador</span>
              </div>
              <p className="text-xs text-[#D1D5DB]">
                Tu comprobante de <strong className="text-[#FDE68A]">${CREATOR_ACTIVATION_PRICE_USD} USD</strong>{' '}
                y solicitud están siendo revisados por{' '}
                <strong className="text-[#F1F3F5]">{FOUNDER_GAMER_TAG}</strong>.
                Recibirás una notificación en cuanto active tu insignia y tu Guía del Creador.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#E2A43B]/20 text-xs text-[#9CA3AF]">
                {profile.creatorPaymentRef && (
                  <p>
                    <strong className="text-[#E5E7EB]">Referencia ($15 USD):</strong>{' '}
                    <span className="font-mono-tabular text-[#6EE7B7]">
                      {profile.creatorPaymentRef}
                    </span>
                  </p>
                )}
                {profile.creatorPayoutInfo && (
                  <p>
                    <strong className="text-[#E5E7EB]">Tu cobro configurado:</strong>{' '}
                    {profile.creatorPaymentMethod ? `${profile.creatorPaymentMethod} · ` : ''}
                    {profile.creatorPayoutInfo}
                  </p>
                )}
              </div>
              {profile.creatorBio && (
                <p className="text-xs text-[#9CA3AF]">
                  <strong className="text-[#E5E7EB]">Canal / Red social:</strong>{' '}
                  {profile.creatorBio}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {profile.creatorStatus === 'rejected' && (
                <div className="p-3.5 rounded-xl bg-[#241417] border border-[#5B2228] text-xs text-[#FCA5A5]">
                  Tu solicitud anterior no pudo confirmarse. Verifica tu referencia de pago de ${CREATOR_ACTIVATION_PRICE_USD} USD y tus datos de canal para enviarla de nuevo.
                </div>
              )}

              {!creatorReqFormOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setCreatorReqFeedback(null);
                    setCreatorBioDraft(profile.creatorBio ?? '');
                    setCreatorPaymentRefDraft(profile.creatorPaymentRef ?? '');
                    setCreatorPayoutMethodDraft(
                      profile.creatorPaymentMethod ?? 'PayPal / Binance Pay'
                    );
                    setCreatorPayoutInfoDraft(profile.creatorPayoutInfo ?? '');
                    setCreatorReqFormOpen(true);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#2563EB] hover:brightness-110 border border-[#38BDF8]/60 text-xs sm:text-sm font-bold text-white inline-flex items-center gap-2 cursor-pointer transition-all"
                >
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Solicitar Insignia de Creador (${CREATOR_ACTIVATION_PRICE_USD} USD único)
                  </span>
                </button>
              ) : (
                <form
                  onSubmit={handleSubmitCreatorRequestForm}
                  className="p-4 sm:p-5 rounded-xl bg-[#0F1216] border border-[#252E3C] space-y-4"
                >
                  <FounderPaymentMethodsCard
                    amountUsd={CREATOR_ACTIVATION_PRICE_USD}
                    conceptLabel={`Activación Insignia Creador Verificado (${profile.gamerTag}) · Pago único vitalicio`}
                    gamerTag={profile.gamerTag}
                    codUid={profile.codUid}
                    helperText={`Paso 1: Realiza el pago único de $${CREATOR_ACTIVATION_PRICE_USD} USD al Fundador y pega abajo tu referencia o comprobante.`}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="creator-payment-ref-input"
                        className="block text-xs font-semibold text-[#E5E7EB] mb-1.5"
                      >
                        Referencia o comprobante del pago (${CREATOR_ACTIVATION_PRICE_USD} USD) *
                      </label>
                      <input
                        id="creator-payment-ref-input"
                        type="text"
                        maxLength={120}
                        value={creatorPaymentRefDraft}
                        onChange={(e) => setCreatorPaymentRefDraft(e.target.value)}
                        placeholder="Ej. PayPal ID 8XK9210... o Binance Order #..."
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#2A3342] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="creator-payout-method-input"
                        className="block text-xs font-semibold text-[#E5E7EB] mb-1.5"
                      >
                        Tu método de cobro propio *
                      </label>
                      <input
                        id="creator-payout-method-input"
                        type="text"
                        maxLength={60}
                        value={creatorPayoutMethodDraft}
                        onChange={(e) => setCreatorPayoutMethodDraft(e.target.value)}
                        placeholder="PayPal, Binance Pay, Zelle, Nequi, MercadoPago..."
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#2A3342] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="creator-payout-info-input"
                      className="block text-xs font-semibold text-[#E5E7EB] mb-1.5"
                    >
                      Tus datos de cobro para recibir pagos de tus futuros eventos *
                    </label>
                    <input
                      id="creator-payout-info-input"
                      type="text"
                      maxLength={160}
                      value={creatorPayoutInfoDraft}
                      onChange={(e) => setCreatorPayoutInfoDraft(e.target.value)}
                      placeholder="Ej. PayPal: micorreo@gmail.com / Binance Pay ID: 123456789"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#2A3342] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="creator-bio-input"
                      className="block text-xs font-semibold text-[#E5E7EB] mb-1.5"
                    >
                      Tu canal o red social (YouTube, TikTok, Twitch, Kick, etc.) *
                    </label>
                    <textarea
                      id="creator-bio-input"
                      rows={2}
                      maxLength={320}
                      value={creatorBioDraft}
                      onChange={(e) => setCreatorBioDraft(e.target.value)}
                      placeholder="Ej. YouTube @MiCanalCODM (3.2k subs) · Directos de Ranked y BR."
                      className="w-full px-3 py-2.5 rounded-xl bg-[#090B0F] border border-[#2A3342] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>

                  {creatorReqFeedback && (
                    <div
                      role="status"
                      className={`p-3 rounded-xl border text-xs ${
                        creatorReqFeedback.ok
                          ? 'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]'
                          : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
                      }`}
                    >
                      {creatorReqFeedback.message}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={submittingCreatorReq}
                      onClick={() => setCreatorReqFormOpen(false)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={submittingCreatorReq}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-55 text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {submittingCreatorReq
                          ? 'Enviando solicitud...'
                          : `Enviar solicitud ($${CREATOR_ACTIVATION_PRICE_USD} USD)`}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
      )}

      {/* EVENTOS ACTIVOS EN LA COMUNIDAD (VISTA PARA USUARIOS NORMALES QUE LLEGAN DESDE INICIO) */}
      {!canManageCreatorEvents &&
        creatorEvents.some((ev) => isCreatorEventActive(ev)) && (
          <section className="bg-[#14171C] border border-[#E2A43B]/35 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-[#F1F3F5]">
                  Eventos Oficiales Activos
                </h3>
              </div>
              {onOpenCreatorZone && (
                <button
                  type="button"
                  onClick={onOpenCreatorZone}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Inscribirse / Validar Pase en Zona Creadores</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {creatorEvents
                .filter((ev) => isCreatorEventActive(ev))
                .slice(0, 6)
                .map((ev) => (
                  <article
                    key={ev.id}
                    className="rounded-xl bg-[#0F1216] border border-[#252D3A] overflow-hidden flex flex-col"
                  >
                    {ev.coverImageUrl && (
                      <img
                        src={ev.coverImageUrl}
                        alt={ev.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-36 object-cover border-b border-[#252D3A]"
                      />
                    )}
                    <div className="p-3.5 space-y-1.5 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#E2A43B]">
                          {ev.modality === 'internal'
                            ? 'Interno'
                            : 'Por Escuadras'}{' '}
                          · {ev.durationDays} días
                        </span>
                        <span className="font-mono-tabular font-semibold text-[#6EE7B7]">
                          {ev.entryFee}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-[#F1F3F5]">
                        {ev.title}
                      </h4>
                      {ev.prizeOrRules && (
                        <p className="text-xs text-[#FDE68A]">
                          Premios: {ev.prizeOrRules}
                        </p>
                      )}
                      <p className="text-[11px] text-[#9CA3AF]">
                        Inicio: {ev.eventDateLabel} · Organiza {ev.creatorName}
                      </p>
                    </div>
                  </article>
                ))}
            </div>
          </section>
        )}

      {/* CENTRO DE CREADOR Y COMPETENCIAS (SOLO CREADORES VERIFICADOS Y FUNDADOR) */}
      {canManageCreatorEvents && (
        <section
          id="creator-events-center"
          className="bg-gradient-to-br from-[#0F1B2B] via-[#14171C] to-[#1A150E] border border-[#38BDF8]/45 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Trophy className="w-5 h-5 text-[#FACC15] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#F1F3F5]">
                  Centro de Creador y Competencias
                </h2>
                {isFounder ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/50 text-[11px] font-bold text-[#FBBF24]">
                    <Award className="w-3 h-3" aria-hidden="true" />
                    {FOUNDER_BADGE_LABEL}
                  </span>
                ) : (
                  <VerifiedCreatorBadge size="xs" />
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#9CA3AF]">
                {isFounder
                  ? 'Acceso total de Director Fundador: crea eventos por escuadras o internos de 2, 3 o 4 días sin tarifa, confirma inscritos y administra la comunidad.'
                  : `Crea torneos o competencias de 2, 3 o 4 días ($${CREATOR_EVENT_FEE_USD} USD al Fundador por evento), configura tu cobro propio y confirma pagos de tus inscritos.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenCreatorTutorial && (
                <button
                  type="button"
                  onClick={onOpenCreatorTutorial}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#122136] hover:bg-[#192D49] border border-[#38BDF8]/45 text-xs font-semibold text-[#BAE6FD] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>Guía del Creador</span>
                </button>
              )}

              {onOpenCreatorZone && (
                <button
                  type="button"
                  onClick={onOpenCreatorZone}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E2838] border border-[#2D384B] text-xs font-semibold text-[#BAE6FD] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>Ver Zona Creadores</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  eventCenterFormOpen
                    ? setEventCenterFormOpen(false)
                    : handleOpenCreateEventForm()
                }
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {eventCenterFormOpen ? (
                  <>
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Cerrar editor</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isFounder
                        ? 'Crear Evento'
                        : `Crear Evento ($${CREATOR_EVENT_FEE_USD} USD)`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Configuración de Cobro Propio del Creador / Organizador */}
          {onSaveCreatorPayout && (
            <form
              onSubmit={handleSavePayoutSettings}
              className="p-4 rounded-xl bg-[#0C1016] border border-[#252E3C] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                  <h3 className="text-xs sm:text-sm font-bold text-[#F1F3F5]">
                    Tu método de cobro propio para inscripciones
                  </h3>
                </div>
                <span className="text-[11px] text-[#9CA3AF]">
                  Los jugadores verán este destino al inscribirse en tus eventos con cuota
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  maxLength={60}
                  value={payoutMethodDraft}
                  onChange={(e) => setPayoutMethodDraft(e.target.value)}
                  placeholder="Método (ej. PayPal, Binance Pay, Nequi)"
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#4ADE80]"
                />
                <input
                  type="text"
                  maxLength={160}
                  value={payoutInfoDraft}
                  onChange={(e) => setPayoutInfoDraft(e.target.value)}
                  placeholder="Correo, ID o cuenta donde cobras"
                  className="sm:col-span-2 min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#4ADE80]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {payoutFeedback ? (
                  <p
                    role="status"
                    className={`text-xs font-medium ${
                      payoutFeedback.ok ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    {payoutFeedback.message}
                  </p>
                ) : (
                  <span className="text-[11px] text-[#8B93A1]">
                    {profile.creatorPayoutInfo
                      ? `Cobro guardado: ${profile.creatorPaymentMethod || 'Personal'} · ${profile.creatorPayoutInfo}`
                      : 'Aún no guardaste tu cuenta de cobro propio.'}
                  </span>
                )}

                <button
                  type="submit"
                  disabled={savingPayout}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#15291E] hover:bg-[#1B3527] border border-emerald-500/45 text-xs font-bold text-[#6EE7B7] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{savingPayout ? 'Guardando...' : 'Guardar cobro propio'}</span>
                </button>
              </div>
            </form>
          )}

          {eventFormFeedback && !eventCenterFormOpen && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs font-medium ${
                eventFormFeedback.ok
                  ? 'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]'
                  : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
              }`}
            >
              {eventFormFeedback.message}
            </div>
          )}

          {eventCenterFormOpen && (
            <form
              onSubmit={handleSaveAutonomousEvent}
              className="p-4 sm:p-5 rounded-2xl bg-[#0C1016] border border-[#38BDF8]/40 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#F1F3F5]">
                  {editingEventId
                    ? 'Editar competencia / evento'
                    : 'Crear evento o competencia rápida'}
                </h3>
                <span
                  className={`text-[11px] font-semibold font-mono-tabular ${
                    isFounder ? 'text-[#6EE7B7]' : 'text-[#FDE68A]'
                  }`}
                >
                  {isFounder
                    ? 'Fundador · Exento de tarifa ($0 USD)'
                    : editingEventId
                    ? 'Edición sin costo adicional'
                    : `Tarifa única de publicación: $${CREATOR_EVENT_FEE_USD} USD`}
                </span>
              </div>

              {/* Modalidad: Por Escuadras / Interno */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[#D1D5DB]">
                    Modalidad del evento *
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEventModalityDraft('squads')}
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                        eventModalityDraft === 'squads'
                          ? 'bg-[#12263D] border-[#38BDF8] text-[#BAE6FD]'
                          : 'bg-[#11161F] border-[#242C3A] text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      Por Escuadras
                    </button>
                    <button
                      type="button"
                      onClick={() => setEventModalityDraft('internal')}
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                        eventModalityDraft === 'internal'
                          ? 'bg-[#211B10] border-[#E2A43B] text-[#FDE68A]'
                          : 'bg-[#11161F] border-[#242C3A] text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      Interno / Solitario
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[#D1D5DB]">
                    Duración de la competencia *
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {([2, 3, 4] as CreatorEventDurationDays[]).map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setEventDurationDraft(days)}
                        className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-bold font-mono-tabular border cursor-pointer transition-colors ${
                          eventDurationDraft === days
                            ? 'bg-[#211B10] border-[#E2A43B] text-[#FDE68A]'
                            : 'bg-[#11161F] border-[#242C3A] text-[#9CA3AF] hover:text-[#F1F3F5]'
                        }`}
                      >
                        {days} días
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="refugio-event-title"
                    className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                  >
                    Título de la competencia *
                  </label>
                  <input
                    id="refugio-event-title"
                    type="text"
                    maxLength={100}
                    value={eventTitleDraft}
                    onChange={(e) => setEventTitleDraft(e.target.value)}
                    placeholder="Ej. Copa Relámpago BR · 3 días de eliminación"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="refugio-event-cover-input"
                    className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                  >
                    Imagen / Flyer del evento (Opcional)
                  </label>
                  <input
                    ref={eventCoverInputRef}
                    id="refugio-event-cover-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleEventCoverSelect}
                    className="hidden"
                  />

                  {!eventCoverPreviewUrl ? (
                    <button
                      type="button"
                      onClick={() => eventCoverInputRef.current?.click()}
                      className="w-full p-3.5 sm:p-4 rounded-xl bg-[#090B0F] hover:bg-[#10141C] border border-dashed border-[#E2A43B]/45 hover:border-[#E2A43B] transition-colors flex flex-wrap items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#1A160D] border border-[#E2A43B]/45 flex items-center justify-center shrink-0">
                          <ImagePlus
                            className="w-5 h-5 text-[#E2A43B]"
                            aria-hidden="true"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-[#F1F3F5]">
                            Subir flyer o imagen de portada
                          </p>
                          <p className="text-[11px] text-[#9CA3AF]">
                            JPG, PNG, WEBP o GIF (máx. 5 MB) · Se mostrará en el feed de Inicio
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1.5 rounded-lg bg-[#211B10] border border-[#E2A43B]/50 text-xs font-bold text-[#FDE68A] shrink-0">
                        Elegir imagen
                      </span>
                    </button>
                  ) : (
                    <div className="rounded-xl overflow-hidden bg-[#090B0F] border-2 border-[#E2A43B]/65 shadow-[0_0_24px_rgba(226,164,59,0.12)]">
                      <div className="px-3.5 py-2 bg-[#14171D] border-b border-[#E2A43B]/30 flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-bold text-[#FBBF24] inline-flex items-center gap-1.5">
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Vista previa del flyer</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => eventCoverInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] border border-[#323B4B] text-[11px] font-semibold text-[#F1F3F5] cursor-pointer"
                          >
                            Cambiar
                          </button>
                          <button
                            type="button"
                            onClick={handleRemoveEventCover}
                            className="px-2.5 py-1 rounded-lg bg-[#281517] hover:bg-[#381C20] border border-[#EF4444]/40 text-[11px] font-semibold text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3 h-3" aria-hidden="true" />
                            <span>Quitar</span>
                          </button>
                        </div>
                      </div>
                      <img
                        src={eventCoverPreviewUrl}
                        alt="Vista previa del flyer del evento"
                        className="w-full max-h-56 object-cover bg-[#07090C]"
                      />
                    </div>
                  )}

                  {eventCoverError && (
                    <p
                      role="alert"
                      className="mt-1.5 text-xs font-medium text-[#FCA5A5]"
                    >
                      {eventCoverError}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="refugio-event-desc"
                    className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                  >
                    Reglas rápidas, horarios y formato *
                  </label>
                  <textarea
                    id="refugio-event-desc"
                    rows={3}
                    maxLength={500}
                    value={eventDescDraft}
                    onChange={(e) => setEventDescDraft(e.target.value)}
                    placeholder="Explica horarios de salas, mapas, región y cómo reportarán resultados..."
                    className="w-full px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="refugio-event-prize"
                      className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                    >
                      Premios a repartir *
                    </label>
                    <input
                      id="refugio-event-prize"
                      type="text"
                      maxLength={220}
                      value={eventPrizeDraft}
                      onChange={(e) => setEventPrizeDraft(e.target.value)}
                      placeholder="Ej. $40 USD + 1,500 Link Coins al 1er lugar"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="refugio-event-date"
                      className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                    >
                      Fecha y hora de inicio *
                    </label>
                    <input
                      id="refugio-event-date"
                      type="datetime-local"
                      value={eventDateDraft}
                      onChange={(e) => setEventDateDraft(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="refugio-event-entry-fee"
                      className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                    >
                      Cuota de inscripción (tú la cobras) *
                    </label>
                    <input
                      id="refugio-event-entry-fee"
                      type="text"
                      maxLength={60}
                      value={eventEntryFeeDraft}
                      onChange={(e) => setEventEntryFeeDraft(e.target.value)}
                      placeholder="Ej. Gratis o $5 USD por escuadra"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="refugio-event-slots"
                      className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                    >
                      Cupos máximos (opcional)
                    </label>
                    <input
                      id="refugio-event-slots"
                      type="number"
                      min={2}
                      max={200}
                      value={eventMaxSlotsDraft}
                      onChange={(e) => setEventMaxSlotsDraft(e.target.value)}
                      placeholder="Ej. 16"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>
                </div>
              </div>

              {!isFounder && !editingEventId && (
                <div className="space-y-3 pt-2 border-t border-[#222B38]">
                  <FounderPaymentMethodsCard
                    amountUsd={CREATOR_EVENT_FEE_USD}
                    conceptLabel={`Publicación Evento ${eventDurationDraft} días (${profile.gamerTag})`}
                    gamerTag={profile.gamerTag}
                    codUid={profile.codUid}
                    helperText={`Para activar este evento en Zona Creadores, envía $${CREATOR_EVENT_FEE_USD} USD al Fundador y anota tu referencia de pago.`}
                  />

                  <div>
                    <label
                      htmlFor="refugio-event-publish-ref"
                      className="block text-xs font-semibold text-[#FDE68A] mb-1"
                    >
                      Referencia de pago al Fundador (${CREATOR_EVENT_FEE_USD} USD) *
                    </label>
                    <input
                      id="refugio-event-publish-ref"
                      type="text"
                      maxLength={120}
                      value={eventPublishPaymentRefDraft}
                      onChange={(e) =>
                        setEventPublishPaymentRefDraft(e.target.value)
                      }
                      placeholder="Ej. PayPal ID 4TY90... o Binance Pay Order #..."
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#E2A43B]/55 text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>
                </div>
              )}

              {eventFormFeedback && (
                <div
                  role="alert"
                  className={`p-3 rounded-xl border text-xs ${
                    eventFormFeedback.ok
                      ? 'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]'
                      : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
                  }`}
                >
                  {eventFormFeedback.message}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={savingEvent}
                  onClick={() => {
                    resetEventForm();
                    setEventCenterFormOpen(false);
                  }}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#181C24] hover:bg-[#222834] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEvent}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-55 text-xs font-bold text-[#0B0D10] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {savingEvent
                      ? eventCoverFile
                        ? 'Subiendo flyer y publicando...'
                        : 'Guardando...'
                      : editingEventId
                      ? 'Guardar cambios'
                      : isFounder
                      ? 'Publicar evento ahora'
                      : `Enviar evento ($${CREATOR_EVENT_FEE_USD} USD)`}
                  </span>
                </button>
              </div>
            </form>
          )}

          {myManagedEvents.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] text-xs text-[#9CA3AF]">
              Aún no has creado competencias desde tu Centro de Creador. Pulsa{' '}
              <strong className="text-[#FDE68A]">
                {isFounder ? 'Crear Evento' : `Crear Evento ($${CREATOR_EVENT_FEE_USD} USD)`}
              </strong>{' '}
              para organizar un torneo por escuadras o interno de 2, 3 o 4 días.
            </div>
          ) : (
            <div className="space-y-3">
              {myManagedEvents.map((ev) => {
                const isPendingPay = isCreatorEventPendingPayment(ev);
                const isClosedEv = isCreatorEventClosed(ev);
                const isActiveEv = isCreatorEventActive(ev);
                const modalityLabel =
                  ev.modality === 'internal' ? 'Interno' : 'Por Escuadras';
                const participantsExpanded = expandedParticipantsEventId === ev.id;
                const statusBadgeLabel = isPendingPay
                  ? `Esperando confirmación ($${CREATOR_EVENT_FEE_USD} USD)`
                  : isClosedEv
                  ? 'Cerrado'
                  : isActiveEv
                  ? 'Activo'
                  : 'Rechazado';
                const statusColorClass = isPendingPay
                  ? 'text-[#FDE68A]'
                  : isClosedEv
                  ? 'text-[#FCA5A5]'
                  : isActiveEv
                  ? 'text-[#6EE7B7]'
                  : 'text-[#F87171]';

                return (
                  <article
                    key={ev.id}
                    className="p-4 rounded-xl bg-[#0F1216] border border-[#252D3A] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] font-medium text-[#9CA3AF] flex flex-wrap items-center gap-1.5">
                          <span className="text-[#E2A43B] font-semibold">
                            {modalityLabel}
                          </span>
                          <span>·</span>
                          <span className="font-mono-tabular text-[#BAE6FD]">
                            {ev.durationDays} días
                          </span>
                          <span>·</span>
                          <span className="font-mono-tabular text-[#FDE68A]">
                            Inscripción: {ev.entryFee}
                          </span>
                          <span>·</span>
                          <span className={`font-semibold ${statusColorClass}`}>
                            {statusBadgeLabel}
                          </span>
                          {isFounder && ev.creatorId !== profile.id && (
                            <>
                              <span>·</span>
                              <span className="text-[#7DD3FC]">
                                Por {ev.creatorName}
                              </span>
                            </>
                          )}
                        </p>
                        <h3 className="text-sm sm:text-base font-bold text-[#F1F3F5]">
                          {ev.title}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedParticipantsEventId((prev) =>
                            prev === ev.id ? null : ev.id
                          )
                        }
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#161C25] hover:bg-[#1E2633] border border-[#2B3444] text-xs font-mono-tabular font-semibold text-[#BAE6FD] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Users className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                        <span className="tabular-nums">
                          {ev.participantsCount}
                          {ev.maxParticipants ? ` / ${ev.maxParticipants}` : ''}{' '}
                          inscritos
                        </span>
                      </button>
                    </div>

                    {isPendingPay && ev.publishPaymentRef && (
                      <div className="p-2.5 rounded-lg bg-[#1D170B] border border-[#E2A43B]/40 text-xs text-[#FDE68A]">
                        Referencia enviada al Fundador (${CREATOR_EVENT_FEE_USD} USD):{' '}
                        <span className="font-mono-tabular font-bold">
                          {ev.publishPaymentRef}
                        </span>
                      </div>
                    )}

                    {ev.coverImageUrl && (
                      <div className="rounded-xl overflow-hidden border border-[#E2A43B]/35 bg-[#090B0F]">
                        <img
                          src={ev.coverImageUrl}
                          alt={`Flyer de ${ev.title}`}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-52 object-cover"
                        />
                      </div>
                    )}

                    {ev.description && (
                      <p className="text-xs text-[#D1D5DB] whitespace-pre-line">
                        {ev.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#9CA3AF]">
                      {ev.prizeOrRules && (
                        <span className="text-[#FDE68A]">
                          <strong className="text-[#9CA3AF] font-medium">
                            Premios:{' '}
                          </strong>
                          {ev.prizeOrRules}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[#BAE6FD]">
                        <CalendarClock
                          className="w-3.5 h-3.5 text-[#38BDF8]"
                          aria-hidden="true"
                        />
                        {ev.eventDateLabel}
                      </span>
                    </div>

                    {participantsExpanded && (
                      <div className="p-3 rounded-xl bg-[#0B0D11] border border-[#202734] space-y-2.5">
                        <p className="text-xs font-semibold text-[#E5E7EB]">
                          Lista de inscritos y verificación de pagos ({ev.participantsCount})
                        </p>
                        {ev.participants.length === 0 ? (
                          <p className="text-xs text-[#8B93A1]">
                            Aún no hay participantes inscritos en este evento.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {ev.participants.map((part) => {
                              const pFeedback = participantFeedbackById[part.id];
                              const isPaid = isPaidEventEntry(ev.entryFee);
                              const statusLabel =
                                part.paymentStatus === 'confirmed'
                                  ? 'Confirmado'
                                  : part.paymentStatus === 'rejected'
                                  ? 'Rechazado'
                                  : 'Pago por verificar';
                              const statusBadgeCls =
                                part.paymentStatus === 'confirmed'
                                  ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
                                  : part.paymentStatus === 'rejected'
                                  ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                                  : 'bg-[#2B2212] border-amber-500/45 text-[#FDE68A]';

                              return (
                                <div
                                  key={part.id}
                                  className="p-2.5 rounded-xl bg-[#131822] border border-[#252E3D] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                                >
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openPhotoViewer({
                                          imageUrl: part.avatarUrl,
                                          gamerTag: part.gamerTag,
                                          role: part.role,
                                          isVip: part.isVip,
                                          isFounder: part.isFounder,
                                          isVerifiedCreator:
                                            part.isVerifiedCreator,
                                          gender: part.gender,
                                        })
                                      }
                                      aria-label={`Ver foto de ${part.gamerTag}`}
                                      className="shrink-0 rounded-lg cursor-zoom-in"
                                    >
                                      <OperatorAvatar
                                        src={part.avatarUrl}
                                        alt={part.gamerTag}
                                        isVip={part.isVip}
                                        vipExpiresAt={part.vipExpiresAt}
                                        isFounder={part.isFounder}
                                        founderFrameStyle={part.founderFrameStyle}
                                        gender={part.gender}
                                        size="xs"
                                      />
                                    </button>
                                    <div className="min-w-0 space-y-0.5">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-xs font-bold text-[#F1F3F5]">
                                          {part.gamerTag}
                                        </span>
                                        {part.squadName && (
                                          <span className="text-[11px] font-semibold text-[#7DD3FC]">
                                            Escuadra: {part.squadName}
                                          </span>
                                        )}
                                        <span
                                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${statusBadgeCls}`}
                                        >
                                          {statusLabel}
                                        </span>
                                      </div>
                                      {part.paymentRef && (
                                        <p className="text-[11px] text-[#9CA3AF]">
                                          Ref. de pago:{' '}
                                          <span className="font-mono-tabular text-[#FDE68A]">
                                            {part.paymentRef}
                                          </span>
                                        </p>
                                      )}
                                      {pFeedback && (
                                        <p
                                          className={`text-[11px] ${
                                            pFeedback.ok
                                              ? 'text-[#6EE7B7]'
                                              : 'text-[#FCA5A5]'
                                          }`}
                                        >
                                          {pFeedback.message}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  {onConfirmEventParticipantPayment && isPaid && (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        disabled={
                                          Boolean(participantBusyId) ||
                                          part.paymentStatus === 'confirmed'
                                        }
                                        onClick={() =>
                                          handleConfirmParticipantPayment(
                                            ev,
                                            part,
                                            'confirmed'
                                          )
                                        }
                                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#05120A] text-[11px] font-bold cursor-pointer"
                                      >
                                        {participantBusyId === `${part.id}-confirmed`
                                          ? 'Confirmando...'
                                          : 'Confirmar pago'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={
                                          Boolean(participantBusyId) ||
                                          part.paymentStatus === 'rejected'
                                        }
                                        onClick={() =>
                                          handleConfirmParticipantPayment(
                                            ev,
                                            part,
                                            'rejected'
                                          )
                                        }
                                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#2C1618] hover:bg-[#3D1D20] disabled:opacity-45 border border-[#EF4444]/45 text-[#FCA5A5] text-[11px] font-semibold cursor-pointer"
                                      >
                                        Rechazar
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1D222C]">
                      <button
                        type="button"
                        onClick={() => handleStartEditEvent(ev)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#181E28] hover:bg-[#222A38] border border-[#2D3646] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                        <span>Editar</span>
                      </button>

                      {!isPendingPay && (
                        <button
                          type="button"
                          disabled={Boolean(eventActionBusyId)}
                          onClick={() => handleToggleCloseEvent(ev)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                            isClosedEv
                              ? 'bg-[#15291E] hover:bg-[#1B3527] border-emerald-500/45 text-[#6EE7B7]'
                              : 'bg-[#261D12] hover:bg-[#332617] border-[#E2A43B]/45 text-[#FDE68A]'
                          }`}
                        >
                          {isClosedEv ? (
                            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {eventActionBusyId === `${ev.id}-close`
                              ? 'Actualizando...'
                              : isClosedEv
                              ? 'Reabrir evento'
                              : 'Cerrar / Finalizar evento'}
                          </span>
                        </button>
                      )}

                      {confirmDeleteEventId === ev.id ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#231214] border border-[#EF4444]/50">
                          <span className="text-[11px] text-[#FECACA]">
                            ¿Eliminar?
                          </span>
                          <button
                            type="button"
                            disabled={Boolean(eventActionBusyId)}
                            onClick={() => handleConfirmDeleteEvent(ev)}
                            className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEventId(null)}
                            className="min-h-[30px] px-2 py-0.5 rounded-lg bg-[#181C24] text-[#D1D5DB] text-[11px] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(eventActionBusyId)}
                          onClick={() => setConfirmDeleteEventId(ev.id)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1A1113] hover:bg-[#2C1618] border border-[#EF4444]/35 text-[#F87171] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Eliminar</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
        </div>
      )}

      {/* SECCIÓN SOCIAL Y MURO */}
      {sectionTab === 'social' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
      {/* Mis Escuadras Tácticas */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
              Mis Escuadras
            </h2>
            <span className="px-2 py-0.5 rounded-lg bg-[#1A2029] border border-[#2C3442] text-xs font-mono-tabular font-semibold text-[#E2A43B]">
              {tacticalSquads.length}
            </span>
          </div>

          {onOpenCreateSquad && (
            <button
              type="button"
              onClick={onOpenCreateSquad}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Crear Escuadra</span>
            </button>
          )}
        </div>

        {tacticalSquads.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#9CA3AF]">
              Aún no formas parte de ninguna escuadra táctica. Crea tu primera escuadra e invita hasta 4 amigos para coordinar en tiempo real.
            </p>
            {onOpenCreateSquad && (
              <button
                type="button"
                onClick={onOpenCreateSquad}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] whitespace-nowrap cursor-pointer"
              >
                + Crear Escuadra
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {tacticalSquads.map((squad) => {
              const isLeader = squad.leaderId === profile.id;
              const leaderMember = squad.members.find(
                (m) => m.userId === squad.leaderId
              );
              const leaderName = isLeader
                ? profile.gamerTag
                : leaderMember?.profile?.gamerTag ||
                  extraPlayersById[squad.leaderId]?.gamerTag ||
                  'Líder';
              const maxSlots = squad.maxMembers || 5;
              return (
                <div
                  key={squad.id}
                  className="p-4 rounded-xl bg-[#0F1216] border border-[#232832] hover:border-[#E2A43B]/45 transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-sm font-bold text-[#F1F3F5] truncate">
                            {squad.name}
                          </h3>
                          {isLeader && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                              <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                              Líder
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#E2A43B] font-medium truncate">
                          {squad.specialty}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#181D26] border border-[#2A313E] text-[11px] font-mono-tabular font-semibold text-[#D1D5DB] shrink-0">
                        {squad.members.length} / {maxSlots} operadores
                      </span>
                    </div>

                    {!isLeader && (
                      <p className="text-[11px] text-[#8B93A1] flex items-center gap-1">
                        <Crown className="w-3 h-3 text-[#FBBF24]" aria-hidden="true" />
                        <span>Líder: {leaderName}</span>
                      </p>
                    )}

                    <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                      {squad.members.map((member) => {
                        const isSelf = member.userId === profile.id;
                        const memberProf = isSelf
                          ? undefined
                          : member.profile ?? extraPlayersById[member.userId];
                        const memberAvatar = isSelf
                          ? profile.avatarUrl
                          : memberProf?.avatarUrl ||
                            CODLINK_ASSETS.monedaCalavera;
                        const memberName = isSelf
                          ? profile.gamerTag
                          : memberProf?.gamerTag || 'Operador';
                        const memberVip = isSelf
                          ? effectiveVip
                          : isVipActive(
                              memberProf?.isVip,
                              memberProf?.vipExpiresAt,
                              memberProf?.isFounder
                            );
                        return (
                          <button
                            key={member.userId}
                            type="button"
                            onClick={() =>
                              openPhotoViewer({
                                imageUrl: memberAvatar,
                                gamerTag: memberName,
                                role: isSelf ? profile.role : memberProf?.role,
                                isVip: memberVip,
                                isFounder: isSelf
                                  ? isFounder
                                  : Boolean(memberProf?.isFounder),
                                isVerifiedCreator: isSelf
                                  ? Boolean(profile.isVerifiedCreator)
                                  : Boolean(memberProf?.isVerifiedCreator),
                                gender: isSelf
                                  ? profile.gender
                                  : memberProf?.gender,
                              })
                            }
                            aria-label={`Ver foto de ${memberName}`}
                            className="rounded-lg cursor-zoom-in"
                          >
                            <OperatorAvatar
                              src={memberAvatar}
                              alt={memberName}
                              isVip={memberVip}
                              vipExpiresAt={
                                isSelf
                                  ? profile.vipExpiresAt
                                  : memberProf?.vipExpiresAt
                              }
                              isFounder={
                                isSelf
                                  ? isFounder
                                  : Boolean(memberProf?.isFounder)
                              }
                              founderFrameStyle={
                                isSelf
                                  ? profile.founderFrameStyle
                                  : memberProf?.founderFrameStyle
                              }
                              gender={
                                isSelf ? profile.gender : memberProf?.gender
                              }
                              size="xs"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {onOpenTacticalSquad && (
                    <button
                      type="button"
                      onClick={() => onOpenTacticalSquad(squad.id)}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1A2029] hover:bg-[#242C38] border border-[#2D3543] text-xs font-semibold text-[#F1F3F5] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                      <span>Abrir Chat Táctico</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Amistades del Refugio (al lado de Escuadras en escritorio) */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
              Amistades en COD LINK
            </h2>
            <span className="px-2 py-0.5 rounded-lg bg-[#1A2029] border border-[#2C3442] text-xs font-mono-tabular font-semibold text-[#E2A43B]">
              {acceptedFriendsCount}{' '}
              {acceptedFriendsCount === 1 ? 'amigo' : 'amigos'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onOpenOnlineFriends}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#16231C] hover:bg-[#1C2D24] border border-emerald-500/40 text-xs font-semibold text-[#6EE7B7] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Amigos conectados ({onlineFriendsCount})</span>
            </button>
            <span className="text-xs text-[#9CA3AF]">
              Visibilidad: {PRIVACY_LABEL[profile.privacy.friends]}
            </span>
          </div>
        </div>

        {incomingPendingPlayers.length > 0 && (
          <div className="mb-4 p-3.5 rounded-xl bg-[#161922] border border-[#E2A43B]/40 space-y-2.5">
            <p className="text-xs font-semibold text-[#FBBF24] flex items-center gap-2">
              <span>Solicitudes de amistad recibidas</span>
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#FACC15] text-[#0B0D10] text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none">
                {incomingPendingPlayers.length}
              </span>
            </p>
            <div className="space-y-2">
              {incomingPendingPlayers.map((reqPlayer) => (
                <div
                  key={reqPlayer.id}
                  className="p-2.5 rounded-xl bg-[#0F1216] border border-[#222731] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        openPhotoViewer({
                          imageUrl: reqPlayer.avatarUrl,
                          gamerTag: reqPlayer.gamerTag,
                          role: reqPlayer.role,
                          isVip: reqPlayer.isVip,
                          isFounder: Boolean(reqPlayer.isFounder),
                          isVerifiedCreator: Boolean(reqPlayer.isVerifiedCreator),
                          gender: reqPlayer.gender,
                        })
                      }
                      aria-label={`Ver foto de ${reqPlayer.gamerTag}`}
                      className="shrink-0 rounded-xl cursor-zoom-in"
                    >
                      <OperatorAvatar
                        src={reqPlayer.avatarUrl}
                        alt={reqPlayer.gamerTag}
                        isVip={reqPlayer.isVip}
                        vipExpiresAt={reqPlayer.vipExpiresAt}
                        isFounder={Boolean(reqPlayer.isFounder)}
                        founderFrameStyle={reqPlayer.founderFrameStyle}
                        gender={reqPlayer.gender}
                        size="sm"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onVisitPlayer(reqPlayer)}
                      className="min-w-0 text-left cursor-pointer group"
                    >
                      <p className="text-xs font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] truncate">
                        {reqPlayer.gamerTag}
                      </p>
                      <p className="text-[11px] text-[#8B93A1] truncate">
                        {reqPlayer.role}
                      </p>
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAcceptFriendRequest?.(reqPlayer.id)}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Aceptar
                    </button>
                    {onRejectFriendRequest && (
                      <button
                        type="button"
                        onClick={() => onRejectFriendRequest(reqPlayer.id)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-xs font-medium text-[#D1D5DB] cursor-pointer"
                      >
                        Rechazar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {friendsProfiles.length === 0 ? (
          <p className="text-xs text-[#8B93A1]">
            Aún no tienes amigos agregados. Agrega operadores desde Conectados o el feed para verlos aquí.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {friendsProfiles.map((friend) => (
              <div
                key={friend.id}
                className="p-3 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      openPhotoViewer({
                        imageUrl: friend.avatarUrl,
                        gamerTag: friend.gamerTag,
                        role: friend.role,
                        isVip: friend.isVip,
                        isFounder: Boolean(friend.isFounder),
                        isVerifiedCreator: Boolean(friend.isVerifiedCreator),
                        gender: friend.gender,
                      })
                    }
                    aria-label={`Ver foto de ${friend.gamerTag}`}
                    className="shrink-0 rounded-xl cursor-zoom-in"
                  >
                    <OperatorAvatar
                      src={friend.avatarUrl}
                      alt={friend.gamerTag}
                      isVip={friend.isVip}
                      vipExpiresAt={friend.vipExpiresAt}
                      isFounder={Boolean(friend.isFounder)}
                      founderFrameStyle={friend.founderFrameStyle}
                      gender={friend.gender}
                      size="md"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onVisitPlayer(friend)}
                    className="min-w-0 text-left cursor-pointer group"
                  >
                    <p className="text-sm font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] truncate">
                      {friend.gamerTag}
                    </p>
                    <p className="text-xs text-[#8B93A1] truncate">
                      {friend.role}
                    </p>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenPrivateChat(friend)}
                  aria-label={`Mensaje privado a ${friend.gamerTag}`}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-[#E2A43B] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
          </div>

      {/* Mis Armas Favoritas y Muro de Victorias */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
                Mis Armas Favoritas y Muro de Victorias
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Tus clases de Armería, victorias destacadas y publicaciones con reacciones, comentarios y compartir en vivo.
            </p>
          </div>
          {onOpenArmeria && (
            <button
              type="button"
              onClick={onOpenArmeria}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2C3442] text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ir a Armería</span>
            </button>
          )}
        </div>

        {myLoadouts.length === 0 && myPosts.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#9CA3AF]">
              Aún no has publicado armas favoritas o victorias en tu muro. Comparte una clase en Armería o una partida en el Feed.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {myLoadouts.map((loadout) => {
              const linkedPost = myPosts.find(
                (fp) =>
                  fp.id === loadout.id ||
                  (fp.category === 'Armería' &&
                    fp.armeriaMeta?.gunsmithCode?.toUpperCase() ===
                      loadout.gunsmithCode.toUpperCase())
              );
              const targetPostId = linkedPost?.id ?? loadout.id;
              const fallbackState = extraInteractionsById[targetPostId];
              return (
                <div
                  key={`fav-weapon-${loadout.id}`}
                  className="rounded-xl bg-[#0F1216] border border-[#222731] overflow-hidden"
                >
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#E2A43B]/15 text-[#E2A43B] text-[11px] font-bold">
                          Arma Favorita · {loadout.mode}
                        </span>
                        <span className="text-sm font-bold text-[#F1F3F5]">
                          {loadout.weaponName}
                        </span>
                      </div>
                      <span className="text-xs font-mono-tabular text-[#E2A43B]">
                        {loadout.gunsmithCode}
                      </span>
                    </div>
                    {loadout.tacticalNote && (
                      <p className="text-xs text-[#D1D5DB]">
                        {loadout.tacticalNote}
                      </p>
                    )}
                  </div>
                  <PostInteractionsBar
                    postId={targetPostId}
                    profile={profile}
                    reactions={
                      linkedPost?.reactions ??
                      fallbackState?.reactions ?? {
                        like: 0,
                        dislike: 0,
                        fire: 0,
                        heart: 0,
                      }
                    }
                    userReactions={
                      linkedPost?.userReactions ??
                      fallbackState?.userReactions ??
                      []
                    }
                    sharesCount={
                      linkedPost?.sharesCount ?? fallbackState?.sharesCount ?? 0
                    }
                    comments={
                      linkedPost?.comments ?? fallbackState?.comments ?? []
                    }
                    extraPlayersById={extraPlayersById}
                    compact
                    shareContext={{
                      postId: targetPostId,
                      authorId: profile.id,
                      authorName: profile.gamerTag,
                      title: `Armería ${loadout.mode}: ${loadout.weaponName}`,
                      text: loadout.tacticalNote,
                      gunsmithCode: loadout.gunsmithCode,
                      weaponName: loadout.weaponName,
                    }}
                    onToggleReaction={(pid, reaction) =>
                      onToggleReaction?.(pid, reaction, profile.id)
                    }
                    onAddComment={(pid, text) =>
                      onAddComment?.(pid, text, profile.id)
                    }
                    onShare={(channel, ctx) => onSharePost?.(channel, ctx)}
                  />
                </div>
              );
            })}

            {myPosts
              .filter((p) => p.category !== 'Armería')
              .slice(0, 6)
              .map((post) => (
                <div
                  key={`my-post-${post.id}`}
                  className="rounded-xl bg-[#0F1216] border border-[#222731] overflow-hidden"
                >
                  <div className="p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF] flex-wrap">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#E2A43B]">
                        {post.category === 'Victoria' && (
                          <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {post.category === 'Victoria'
                            ? 'Muro de Victorias'
                            : post.category}
                        </span>
                      </span>
                      <span>{post.createdAtLabel}</span>
                    </div>
                    <p className="text-sm text-[#E5E7EB] leading-relaxed whitespace-pre-line">
                      {post.content}
                    </p>
                  </div>
                  <PostInteractionsBar
                    postId={post.id}
                    profile={profile}
                    reactions={post.reactions}
                    userReactions={post.userReactions}
                    sharesCount={post.sharesCount ?? 0}
                    comments={post.comments}
                    extraPlayersById={extraPlayersById}
                    compact
                    shareContext={{
                      postId: post.id,
                      authorId: post.authorId,
                      authorName: profile.gamerTag,
                      title: post.victoryMeta
                        ? `Victoria ${post.victoryMeta.mode}: ${post.victoryMeta.result}`
                        : `${post.category} · ${profile.gamerTag}`,
                      text: post.content,
                    }}
                    onToggleReaction={(pid, reaction) =>
                      onToggleReaction?.(pid, reaction, post.authorId)
                    }
                    onAddComment={(pid, text) =>
                      onAddComment?.(pid, text, post.authorId)
                    }
                    onShare={(channel, ctx) => onSharePost?.(channel, ctx)}
                  />
                </div>
              ))}
          </div>
        )}
      </section>
        </div>
      )}

      {/* SECCIÓN MONEDERO LC */}
      {sectionTab === 'monedero' && (
      <section className="bg-gradient-to-br from-[#191610] via-[#14171C] to-[#11151B] border border-[#E2A43B]/45 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#E2A43B]" aria-hidden="true" />
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#F1F3F5]">
                Mi Monedero de Link Coins
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
              {isFounder
                ? 'Privilegio de Director Fundador activo: saldo ilimitado para enviar LC y regalos sin descuento.'
                : 'Consulta tu saldo en tiempo real, recarga paquetes o envía Link Coins y regalos a tus amigos.'}
            </p>
          </div>

          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
              isFounder
                ? 'bg-[#E2A43B]/20 border-[#E2A43B]/50 text-[#FBBF24]'
                : 'bg-[#16231C] border-emerald-500/40 text-[#6EE7B7]'
            }`}
          >
            {isFounder ? 'Fundador · Sin descuento' : 'Sincronizado en vivo'}
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#0B0D10]/90 border border-[#2B261C] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
              Saldo disponible
            </p>
            <div className="mt-1 flex items-center gap-2.5">
              <img
                src={
                  isFounder
                    ? CODLINK_ASSETS.lcTorvellino
                    : CODLINK_ASSETS.monedaLc
                }
                alt="Link Coins"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-xl object-contain shrink-0"
              />
              {isFounder ? (
                <span className="text-2xl sm:text-4xl font-bold font-mono-tabular text-[#FBBF24]">
                  ∞ Ilimitado
                </span>
              ) : (
                <span className="text-3xl sm:text-4xl font-bold font-mono-tabular text-[#F1F3F5]">
                  {profile.linkCoins.toLocaleString('es-ES')}{' '}
                  <span className="text-lg sm:text-xl text-[#E2A43B]">LC</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenEconomy('coins')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Comprar más LC</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEconomy('send')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#0B0D10] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Regalar Link Coins</span>
            </button>
          </div>
        </div>

        {/* Historial de movimientos en tiempo real */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#E5E7EB] flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
              <span>Historial de movimientos en tiempo real</span>
            </p>
            <button
              type="button"
              onClick={() => onOpenEconomy('history')}
              className="text-xs font-semibold text-[#E2A43B] hover:text-[#FBBF24] cursor-pointer"
            >
              Ver todo ({walletTransactions.length})
            </button>
          </div>

          {walletTransactions.length === 0 ? (
            <p className="text-xs text-[#8B93A1] p-3.5 rounded-xl bg-[#0F1216] border border-[#222731]">
              Aún no hay movimientos registrados. Cuando envíes o recibas Link Coins o regalos aparecerán aquí al instante.
            </p>
          ) : (
            <div className="space-y-2">
              {walletTransactions.slice(0, 6).map((tx) => {
                const isIncoming = tx.isIncoming;
                const isOutgoing =
                  !tx.isIncoming &&
                  (tx.txType === 'sent' || tx.txType === 'gift_sent');
                return (
                  <div
                    key={tx.id}
                    className="p-3 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isIncoming
                            ? 'bg-emerald-500/15 text-[#6EE7B7]'
                            : isOutgoing
                            ? 'bg-[#E2A43B]/15 text-[#FBBF24]'
                            : 'bg-[#1D222B] text-[#9CA3AF]'
                        }`}
                      >
                        {isIncoming ? (
                          <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                          {tx.description}
                        </p>
                        <p className="text-[11px] text-[#8B93A1] truncate">
                          {tx.createdAtLabel}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold font-mono-tabular whitespace-nowrap ${
                        isIncoming
                          ? 'text-[#6EE7B7]'
                          : isOutgoing
                          ? 'text-[#FBBF24]'
                          : 'text-[#D1D5DB]'
                      }`}
                    >
                      {isIncoming ? '+' : isOutgoing ? '-' : ''}
                      {tx.amount.toLocaleString('es-ES')} LC
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
      )}

      {/* SECCIÓN RANGOS Y REGALOS */}
      {sectionTab === 'progresion' && (
        <div className="space-y-6">
      {/* VITRINA 1: PROGRESIÓN GRATUITA DE 12 RANGOS POR TAREAS (XP) */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
                Progresión de Rangos e Insignias (100% Gratis)
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
              Ningún rango se vende: sube del Rango 1 al Rango 12 acumulando XP con actividad real. Privacidad: Rango ({PRIVACY_LABEL[profile.privacy.rank]}) · Insignias ({PRIVACY_LABEL[profile.privacy.badges]}).
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-[#E2A43B] font-semibold whitespace-nowrap">
            {effectiveUnlockedRankIds.length} / {RANKS_CATALOG.length}{' '}
            desbloqueados
          </span>
        </div>

        {/* Barra de progreso hacia el siguiente rango */}
        <div className="p-4 rounded-2xl bg-[#0F1216] border border-[#252B36] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <RankEmblem rank={rankProgress.currentRank} size="lg" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#E2A43B]">
                  Rango actual {rankProgress.rankLevel} de {RANKS_CATALOG.length}
                </p>
                <p className="font-display text-xl font-bold text-[#F1F3F5] truncate">
                  {rankProgress.currentRank.name}{' '}
                  <span className="text-xs font-sans font-normal text-[#9CA3AF]">
                    ({rankProgress.currentRank.tierLabel})
                  </span>
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs text-[#8B93A1]">Experiencia acumulada</p>
              <p className="text-lg font-bold font-mono-tabular text-[#6EE7B7]">
                {rankProgress.xp.toLocaleString('es-ES')} XP
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="w-full h-3 rounded-full bg-[#1B2029] border border-[#28303E] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E2A43B] via-[#FBBF24] to-[#34D399] transition-all duration-500"
                style={{ width: `${rankProgress.progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF] flex-wrap">
              {rankProgress.nextRank ? (
                <>
                  <span>
                    Siguiente rango:{' '}
                    <strong className="text-[#F1F3F5]">
                      Rango {rankProgress.nextRank.order} · {rankProgress.nextRank.name}
                    </strong>{' '}
                    ({rankProgress.nextRank.minPoints.toLocaleString('es-ES')} XP)
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#E2A43B]">
                    Faltan {rankProgress.xpRemainingToNext.toLocaleString('es-ES')} XP ({rankProgress.progressPercent}%)
                  </span>
                </>
              ) : (
                <span className="font-semibold text-[#FBBF24]">
                  ¡Rango máximo alcanzado (Soberano · 5,000+ XP)!
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Lista de tareas gratuitas para ganar XP */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-[#E5E7EB]">
            Tareas disponibles para subir de rango gratis:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {XP_TASKS_CATALOG.map((task) => {
              const completedOneTime =
                !task.repeatable &&
                (profile.completedTaskIds?.includes(task.id) ?? false);
              return (
                <div
                  key={task.id}
                  className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                    completedOneTime
                      ? 'bg-[#121D17] border-[#274636]'
                      : 'bg-[#0F1216] border-[#222731]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F1F3F5] flex items-center gap-1.5">
                      {completedOneTime && (
                        <Check className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                      )}
                      <span>{task.title}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#9CA3AF] leading-relaxed">
                      {task.description}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono-tabular font-bold whitespace-nowrap shrink-0 ${
                      completedOneTime
                        ? 'bg-emerald-500/20 text-[#6EE7B7]'
                        : 'bg-[#E2A43B]/15 text-[#FBBF24]'
                    }`}
                  >
                    {completedOneTime ? 'Completada' : task.xpLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Grid de las 12 insignias PNG transparentes */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-y-5 gap-x-3 pt-2 border-t border-[#20252E]">
          {RANKS_CATALOG.map((rank) => {
            const unlocked = effectiveUnlockedRankIds.includes(rank.id);
            const equipped = profile.equippedRankId === rank.id;
            return (
              <button
                key={rank.id}
                type="button"
                disabled={!unlocked}
                onClick={() => handleEquipRank(rank.id)}
                className={`group flex flex-col items-center text-center p-2 rounded-xl transition-colors ${
                  unlocked
                    ? 'cursor-pointer hover:bg-[#1A1F27]'
                    : 'cursor-not-allowed'
                } ${
                  equipped ? 'ring-1 ring-[#E2A43B] bg-[#E2A43B]/5' : ''
                }`}
              >
                <RankEmblem rank={rank} size="lg" locked={!unlocked} />
                <span
                  className={`mt-2 text-xs font-semibold leading-tight ${
                    equipped
                      ? 'text-[#E2A43B]'
                      : unlocked
                      ? 'text-[#E5E7EB]'
                      : 'text-[#6B7280]'
                  }`}
                >
                  {rank.name}
                </span>
                <span className="mt-0.5 text-[10px] font-mono-tabular text-[#8B93A1]">
                  #{String(rank.order).padStart(2, '0')} ·{' '}
                  {equipped
                    ? 'Equipado'
                    : unlocked
                    ? `${rank.minPoints} XP`
                    : `${rank.minPoints} XP`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* VITRINA 2: 19 REGALOS ESTÁNDAR + 10 REGALOS VIP (CON FONDO ORIGINAL CONSERVADO) */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <Gift className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
                Vitrina de Regalos Virtuales
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
              19 regalos estándar y 10 Regalos VIP con su fondo original completo. Visibilidad: {PRIVACY_LABEL[profile.privacy.gifts]}.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono-tabular text-[#D1D5DB] whitespace-nowrap">
              {totalReceivedCount} recibidos · {totalSentCount} enviados
            </span>
            <button
              type="button"
              onClick={() => onOpenSendGiftFromShowcase()}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Enviar regalo</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEconomy('send')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Regalar Link Coins</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#0E1116] border border-[#20252E] w-full sm:w-fit mb-5 max-w-full">
          {(
            [
              { id: 'recibidos', label: `Recibidos (${totalReceivedCount})` },
              { id: 'enviados', label: `Enviados (${totalSentCount})` },
              { id: 'catalogo', label: 'Regalos Tácticos (19)' },
              { id: 'vip', label: 'Regalos VIP Tácticos (10)' },
            ] as { id: GiftTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setGiftTab(t.id);
                setVipShowcaseNotice('');
              }}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                giftTab === t.id
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#8B93A1] hover:text-[#E5E7EB]'
              }`}
            >
              {t.id === 'vip' && (
                <Crown className="w-3.5 h-3.5 text-[#FACC15]" />
              )}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {giftTab === 'recibidos' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {profile.receivedGifts.map((rec, idx) => {
              const gift = getGiftById(rec.giftId);
              if (!gift) return null;
              return (
                <div
                  key={`${rec.giftId}-${rec.fromOrToTag}-${idx}`}
                  className="p-3 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center gap-3"
                >
                  <GiftArtwork gift={gift} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F1F3F5] truncate">
                      {gift.name}
                    </p>
                    <p className="text-xs text-[#9CA3AF] truncate">
                      De {rec.fromOrToTag} · {rec.lastDateLabel}
                    </p>
                    <p className="mt-0.5 text-xs font-mono-tabular text-[#4ADE80]">
                      x{rec.count}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {giftTab === 'enviados' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {profile.sentGifts.map((rec, idx) => {
              const gift = getGiftById(rec.giftId);
              if (!gift) return null;
              return (
                <div
                  key={`${rec.giftId}-${rec.fromOrToTag}-${idx}`}
                  className="p-3 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center gap-3"
                >
                  <GiftArtwork gift={gift} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F1F3F5] truncate">
                      {gift.name}
                    </p>
                    <p className="text-xs text-[#9CA3AF] truncate">
                      Para {rec.fromOrToTag} · {rec.lastDateLabel}
                    </p>
                    <p className="mt-0.5 text-xs font-mono-tabular text-[#60A5FA]">
                      x{rec.count}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {giftTab === 'catalogo' && (
          <div className="space-y-3">
            <p className="text-xs text-[#9CA3AF]">
              <strong className="text-[#4ADE80]">Puños de Alianza</strong> es GRATIS ilimitado (+5 XP). Los otros 18 regalos funcionan con Link Coins para cualquier jugador (VIP o no).
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {GIFTS_CATALOG.map((gift) => {
                const isFreeGift = gift.coinCost === 0;
                return (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => onOpenSendGiftFromShowcase(gift.id)}
                    className={`relative p-3 rounded-xl border flex flex-col items-center text-center transition-colors cursor-pointer ${
                      isFreeGift
                        ? 'bg-[#0F1E16] hover:bg-[#14291E] border-[#22C55E]/50 hover:border-[#22C55E]'
                        : 'bg-[#0F1216] hover:bg-[#161D29] border-[#222731] hover:border-[#3B82F6]/65'
                    }`}
                  >
                    {isFreeGift && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#22C55E]/20 border border-[#22C55E]/55 text-[9px] font-bold text-[#4ADE80]">
                        GRATIS
                      </span>
                    )}
                    <GiftArtwork gift={gift} size="lg" />
                    <p className="mt-2.5 text-xs font-semibold text-[#F1F3F5] leading-tight">
                      {gift.name}
                    </p>
                    <p
                      className={`mt-1 text-[11px] font-mono-tabular font-bold ${
                        isFreeGift ? 'text-[#4ADE80]' : 'text-[#FACC15]'
                      }`}
                    >
                      {isFreeGift
                        ? 'GRATIS (0 LC)'
                        : `${gift.coinCost.toLocaleString('es-ES')} LC`}
                    </p>
                    {isFounder && !isFreeGift && (
                      <span className="mt-1 px-1.5 py-0.5 rounded bg-[#FACC15]/15 border border-[#FACC15]/45 text-[10px] font-semibold text-[#FACC15]">
                        Libre (Fundador)
                      </span>
                    )}
                    <span className="mt-1.5 text-[11px] font-semibold text-[#60A5FA]">
                      Enviar
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {giftTab === 'vip' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#1A130D] border border-[#F97316]/45 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#FACC15] font-semibold">
                <Crown className="w-4 h-4 shrink-0" />
                <span>
                  Regalos VIP Tácticos · Requiere Suscripción VIP ($5 USD/mes) · Canjeables con Link Coins
                </span>
              </div>
              {!effectiveVip && (
                <button
                  type="button"
                  onClick={() => onOpenEconomy('vip')}
                  className="px-3 py-1 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0B0D10] text-xs font-bold cursor-pointer"
                >
                  Activar VIP ($5/mes)
                </button>
              )}
            </div>

            {vipShowcaseNotice && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#2B1215] border border-[#EF4444]/65 flex flex-wrap items-center justify-between gap-2 text-xs text-[#FECACA]"
              >
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Lock className="w-4 h-4 text-[#EF4444] shrink-0" />
                  <span>{vipShowcaseNotice}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenEconomy('vip')}
                  className="px-3 py-1 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0B0D10] font-bold cursor-pointer"
                >
                  Activar VIP ($5/mes)
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {VIP_GIFTS_CATALOG.map((gift) => {
                const locked = !effectiveVip && !isFounder;
                return (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => {
                      if (locked) {
                        setVipShowcaseNotice(
                          'Activa tu suscripción VIP para desbloquear este regalo'
                        );
                        return;
                      }
                      setVipShowcaseNotice('');
                      onOpenSendGiftFromShowcase(gift.id);
                    }}
                    className={`p-3 rounded-xl border flex flex-col items-center text-center transition-colors cursor-pointer ${
                      locked
                        ? 'bg-[#121316] border-[#2E3036] hover:border-[#EF4444]/60 opacity-90'
                        : 'bg-gradient-to-b from-[#1D150E] to-[#131419] hover:from-[#261B11] border-[#F97316]/45 hover:border-[#FACC15]'
                    }`}
                  >
                    {locked && (
                      <span className="mb-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2B1215] border border-[#EF4444]/60 text-[9px] font-bold text-[#FCA5A5]">
                        <Lock className="w-2.5 h-2.5 text-[#EF4444]" />
                        <span>Solo VIP Táctico</span>
                      </span>
                    )}
                    <GiftArtwork
                      gift={gift}
                      size="lg"
                      locked={locked}
                      hideVipBadge={locked}
                    />
                    <p
                      className={`mt-2.5 text-xs font-semibold leading-tight ${
                        locked ? 'text-[#9CA3AF]' : 'text-[#F1F3F5]'
                      }`}
                    >
                      {gift.name}
                    </p>
                    <p
                      className={`mt-1 text-[11px] font-mono-tabular font-semibold ${
                        locked ? 'text-[#9CA3AF]' : 'text-[#FACC15]'
                      }`}
                    >
                      {gift.coinCost.toLocaleString('es-ES')} LC
                    </p>
                    {locked ? (
                      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#EF4444]">
                        <Lock className="w-3 h-3" />
                        <span>Bloqueado</span>
                      </span>
                    ) : (
                      <>
                        {isFounder && (
                          <span className="mt-1 px-1.5 py-0.5 rounded bg-[#FACC15]/15 border border-[#FACC15]/45 text-[10px] font-semibold text-[#FACC15]">
                            Libre (Fundador)
                          </span>
                        )}
                        <span className="mt-1.5 text-[11px] font-bold text-[#FB923C]">
                          Enviar VIP
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
        </div>
      )}

      {confirmVipModalOpen && isFounder && selectedVipTarget && (
        <FounderVipConfirmModal
          player={selectedVipTarget}
          submitting={grantingVip}
          onConfirm={handleGrantVipFromRefugio}
          onCancel={() => {
            if (!grantingVip) setConfirmVipModalOpen(false);
          }}
        />
      )}
    </div>
  );
};
