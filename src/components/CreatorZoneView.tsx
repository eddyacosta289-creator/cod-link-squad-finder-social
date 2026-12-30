import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crosshair,
  Dice5,
  Edit3,
  ExternalLink,
  Film,
  Flame,
  Gift,
  ImagePlus,
  Link2,
  Lock,
  Megaphone,
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Unlock,
  Upload,
  Users,
  Video,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import { getRankById } from '../data/ranks';
import { scrollToTopInstant } from '../utils/scroll';
import {
  CreatorActivationOrigin,
  getCreatorEventStatusLabel,
  isCreatorEventActive,
  isCreatorEventApproved,
  isCreatorEventClosed,
  isCreatorEventDraft,
  isCreatorEventPendingPayment,
  isCreatorEventPendingReview,
  isCreatorEventRejected,
  isPaidEventEntry,
  resolveCreatorVideoPlayer,
} from '../services/creatorService';
import { validateEventCoverFile } from '../services/mediaStorageService';
import {
  CREATOR_EVENT_FEE_USD,
  CREATOR_PLATFORM_OPTIONS,
  FOUNDER_ACTIVATION_SCHEDULE_NOTICE,
  FOUNDER_BADGE_LABEL,
  FOUNDER_GAMER_TAG,
  isStrictFounderAccount,
  isVipActive,
  normalizeCreatorPlatform,
} from '../services/sessionService';
import { FounderScheduleNotice } from './FounderScheduleNotice';
import { CreatorActivationConfirmModal } from './CreatorActivationConfirmModal';
import { CreatorMedalBatchesPanel } from './CreatorMedalBatchesPanel';
import { CreatorEventLotsPanel } from './CreatorEventLotsPanel';
import { SupportTicketPrefill } from '../services/creatorEventLotsService';
import { ActionConfirmModal } from './ActionConfirmModal';
import { EventPackageTierPicker } from './EventPackageTierPicker';
import { TacticalMedalArtwork } from './TacticalMedalArtwork';
import {
  TACTICAL_MEDALS_CATALOG,
  TacticalMedal,
  getMedalBatchPricing,
} from '../data/tacticalMedals';
import {
  DEFAULT_EVENT_PACKAGE_TIERS,
  EVENT_PACKAGE_NO_SELF_CREDIT_NOTICE,
  EventPackageTier,
  fetchEventPackageTiers,
  formatUsdPrice,
  getTierPlayersSummary,
} from '../services/eventPackageTiersService';
import {
  fetchTacticalMedalsCatalog,
  purchaseMixedEventMedalLot,
} from '../services/tacticalMedalsService';
import {
  CreatorEventDurationDays,
  CreatorEventModality,
  CreatorEventParticipantRecord,
  CreatorEventRecord,
  CreatorEventType,
  CreatorMainPlatform,
  CreatorVideoRecord,
  CreatorVideoSourceType,
  FounderCreatorAccountRecord,
  OtherPlayerProfile,
  UserProfile,
} from '../types/codlink';
import { FounderPaymentMethodsCard } from './FounderPaymentMethodsCard';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';
import {
  InviteCodLinkButton,
  SocialShortcutChips,
} from './SocialShortcutChips';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';

interface CreatorZoneViewProps {
  profile: UserProfile;
  videos: CreatorVideoRecord[];
  events?: CreatorEventRecord[];
  loading?: boolean;
  eventsLoading?: boolean;
  errorMessage?: string;
  eventsErrorMessage?: string;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  blockedIds?: string[];
  onRefreshVideos?: () => Promise<void> | void;
  onCreateVideo: (input: {
    title: string;
    description: string;
    sourceType: CreatorVideoSourceType;
    videoFile?: File | null;
    videoLink?: string;
  }) => Promise<{ ok: boolean; errorMessage?: string }>;
  onToggleJoinEvent?: (
    ev: CreatorEventRecord,
    details?: { squadName?: string; paymentRef?: string }
  ) => Promise<{ ok: boolean; message: string }>;
  focusedEventId?: string | null;
  onClearFocusedEvent?: () => void;
  onSubmitCreatorRequest?: (input: {
    creatorPlatform: CreatorMainPlatform;
    channelUrl: string;
    contactBackupInput?: string;
    whatsappInput?: string;
    creatorDisplayName?: string;
    creatorBio: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onUpdateSocialLinks?: (input: {
    whatsappInput: string;
    tiktokInput: string;
    facebookInput: string;
  }) => Promise<{ ok: boolean; message: string }>;
  pendingCreatorRequests?: FounderCreatorAccountRecord[];
  pendingCreatorRequestsLoading?: boolean;
  onRefreshPendingCreatorRequests?: () => Promise<void> | void;
  onReviewPendingCreatorRequest?: (
    account: FounderCreatorAccountRecord,
    decision: 'approved' | 'rejected',
    activationOrigin?: CreatorActivationOrigin
  ) => Promise<{ ok: boolean; message: string }>;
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
    publishToFeed?: boolean;
    saveAsDraft?: boolean;
  }) => Promise<{
    ok: boolean;
    event?: CreatorEventRecord;
    errorMessage?: string;
    coverUploadError?: string;
  }>;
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
    publishPaymentRef?: string;
    saveAsDraft?: boolean;
    publishNow?: boolean;
    publishToFeed?: boolean;
  }) => Promise<{
    ok: boolean;
    event?: CreatorEventRecord;
    errorMessage?: string;
    coverUploadError?: string;
  }>;
  onPublishEventToFeed?: (
    ev: CreatorEventRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onConfirmEventParticipantPayment?: (
    ev: CreatorEventRecord,
    participant: CreatorEventParticipantRecord,
    paymentStatus: 'confirmed' | 'rejected'
  ) => Promise<{ ok: boolean; message: string }>;
  onToggleCloseCreatorEvent?: (
    ev: CreatorEventRecord,
    close: boolean
  ) => Promise<{ ok: boolean; message: string }>;
  onModerateCreatorEvent?: (
    ev: CreatorEventRecord,
    nextStatus: 'approved' | 'pending_review' | 'rejected'
  ) => Promise<{ ok: boolean; message: string }>;
  onDeleteCreatorEvent?: (
    ev: CreatorEventRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onOpenCreatorTutorial?: () => void;
  onToggleSupportVideo: (video: CreatorVideoRecord) => Promise<void> | void;
  onDeleteVideo: (
    video: CreatorVideoRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onOpenPrivateChat: (player: OtherPlayerProfile) => void;
  onOpenSendGift: (player: OtherPlayerProfile | null) => void;
  onLinkCoinsChanged?: (newBalance: number) => void;
  onReportDeliveryIssue?: (prefill: SupportTicketPrefill) => void;
}

export const CreatorZoneView: React.FC<CreatorZoneViewProps> = ({
  profile,
  videos,
  events = [],
  loading = false,
  eventsLoading = false,
  errorMessage = '',
  eventsErrorMessage = '',
  extraPlayersById = {},
  blockedIds = [],
  onRefreshVideos,
  onCreateVideo,
  onToggleJoinEvent,
  focusedEventId = null,
  onClearFocusedEvent,
  onSubmitCreatorRequest,
  onUpdateSocialLinks,
  pendingCreatorRequests = [],
  pendingCreatorRequestsLoading = false,
  onRefreshPendingCreatorRequests,
  onReviewPendingCreatorRequest,
  onSaveCreatorPayout,
  onCreateAutonomousEvent,
  onUpdateAutonomousEvent,
  onPublishEventToFeed,
  onConfirmEventParticipantPayment,
  onToggleCloseCreatorEvent,
  onModerateCreatorEvent,
  onDeleteCreatorEvent,
  onOpenCreatorTutorial,
  onToggleSupportVideo,
  onDeleteVideo,
  onVisitPlayer,
  onOpenPrivateChat,
  onOpenSendGift,
  onLinkCoinsChanged,
  onReportDeliveryIssue,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const isFounder = isStrictFounderAccount(profile);
  const canUploadVideo =
    Boolean(profile.isCreator || profile.isVerifiedCreator) || isFounder;
  const isCreatorRequestPending =
    profile.creatorStatus === 'pending' || profile.creatorStatus === 'in_review';
  const isCreatorRequestRejected = profile.creatorStatus === 'rejected';

  const eventsManagerSectionRef = useRef<HTMLElement | null>(null);
  const eventCoverInputRef = useRef<HTMLInputElement | null>(null);
  type CreatorZoneTab = 'guia' | 'eventos' | 'lotes' | 'sortear' | 'premiar';
  const [zoneTab, setZoneTab] = useState<CreatorZoneTab>(
    canUploadVideo ? 'eventos' : 'guia'
  );
  const switchZoneTab = (next: CreatorZoneTab) => {
    setZoneTab(next);
    scrollToTopInstant();
  };

  const [uploadOpen, setUploadOpen] = useState(false);
  const [sourceType, setSourceType] =
    useState<CreatorVideoSourceType>('link');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoLink, setVideoLink] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [joiningEventId, setJoiningEventId] = useState<string | null>(null);
  const [eventActionFeedback, setEventActionFeedback] = useState<{
    eventId: string;
    ok: boolean;
    message: string;
  } | null>(null);
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(
    null
  );

  // Solicitud rápida de Creador de Contenido (4 campos) para usuarios con is_creator = false
  const [creatorPlatformDraft, setCreatorPlatformDraft] =
    useState<CreatorMainPlatform>(
      normalizeCreatorPlatform(profile.creatorPlatform) ?? 'TikTok'
    );
  const [creatorChannelUrlDraft, setCreatorChannelUrlDraft] = useState(
    profile.creatorChannelUrl ??
      profile.tiktokUrl ??
      profile.facebookUrl ??
      ''
  );
  const [creatorBackupContactDraft, setCreatorBackupContactDraft] = useState(
    profile.whatsappUrl ??
      (normalizeCreatorPlatform(profile.creatorPlatform) !== 'Facebook'
        ? profile.facebookUrl
        : undefined) ??
      ''
  );
  const [creatorBioDraft, setCreatorBioDraft] = useState(
    (profile.creatorBio ?? '').slice(0, 140)
  );
  const [submittingCreatorReq, setSubmittingCreatorReq] = useState(false);
  const [creatorReqFeedback, setCreatorReqFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Editor compacto de enlaces sociales mientras espera aprobación
  const [pendingSocialEditorOpen, setPendingSocialEditorOpen] = useState(false);
  const [pendingTiktokDraft, setPendingTiktokDraft] = useState(
    profile.tiktokUrl ?? ''
  );
  const [pendingFacebookDraft, setPendingFacebookDraft] = useState(
    profile.facebookUrl ?? ''
  );
  const [pendingWhatsappDraft, setPendingWhatsappDraft] = useState(
    profile.whatsappUrl ?? ''
  );
  const [savingPendingSocials, setSavingPendingSocials] = useState(false);
  const [pendingSocialsFeedback, setPendingSocialsFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Revisión rápida de solicitudes pendientes por el Fundador dentro de Zona Creadores
  const [pendingReviewBusyId, setPendingReviewBusyId] = useState<string | null>(
    null
  );
  const [pendingReviewFeedbackById, setPendingReviewFeedbackById] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});
  const [pendingActivationTarget, setPendingActivationTarget] =
    useState<FounderCreatorAccountRecord | null>(null);
  const [pendingActivationError, setPendingActivationError] = useState('');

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

  // Gestión de eventos directamente en Zona Creadores
  const [eventManagerOpen, setEventManagerOpen] = useState(true);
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
  const [eventPublishToFeed, setEventPublishToFeed] = useState(true);
  const [eventCoverFile, setEventCoverFile] = useState<File | null>(null);
  const [eventCoverPreviewUrl, setEventCoverPreviewUrl] = useState('');
  const [eventCoverRemoved, setEventCoverRemoved] = useState(false);
  const [eventCoverError, setEventCoverError] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventFormFeedback, setEventFormFeedback] = useState<{
    ok: boolean;
    message: string;
    savedDraftEvent?: CreatorEventRecord;
  } | null>(null);
  const [packageTiers, setPackageTiers] = useState<EventPackageTier[]>(
    DEFAULT_EVENT_PACKAGE_TIERS
  );
  const [selectedTierKey, setSelectedTierKey] = useState<string>('basic');
  const [medalsCatalog, setMedalsCatalog] = useState<TacticalMedal[]>(
    TACTICAL_MEDALS_CATALOG
  );
  const [includedMedalAllocations, setIncludedMedalAllocations] = useState<
    Record<string, number>
  >({});
  const [extraLcAllocations, setExtraLcAllocations] = useState<
    Record<string, number>
  >({});
  const [confirmEventPublishOpen, setConfirmEventPublishOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadTiersAndCatalog = async () => {
      const [loadedTiers, loadedCatalog] = await Promise.all([
        fetchEventPackageTiers(false),
        fetchTacticalMedalsCatalog(),
      ]);
      if (!active) return;
      if (loadedTiers.length > 0) {
        setPackageTiers(loadedTiers);
        setSelectedTierKey((prev) =>
          loadedTiers.some((t) => t.tierKey === prev)
            ? prev
            : loadedTiers[0].tierKey
        );
      }
      if (loadedCatalog.length > 0) {
        setMedalsCatalog(loadedCatalog);
      }
    };
    loadTiersAndCatalog();
    const handleTiersUpdated = () => {
      loadTiersAndCatalog();
    };
    window.addEventListener('codlink:event-tiers-updated', handleTiersUpdated);
    return () => {
      active = false;
      window.removeEventListener(
        'codlink:event-tiers-updated',
        handleTiersUpdated
      );
    };
  }, []);

  const selectedPackageTier = useMemo(
    () =>
      packageTiers.find((t) => t.tierKey === selectedTierKey) ??
      packageTiers[0] ??
      DEFAULT_EVENT_PACKAGE_TIERS[0],
    [packageTiers, selectedTierKey]
  );

  const includedAllocationEntries = useMemo(() => {
    return medalsCatalog
      .map((medal) => {
        const qty = Math.max(
          0,
          Math.floor(includedMedalAllocations[medal.slug] ?? 0)
        );
        return qty > 0 ? { medal, qty } : null;
      })
      .filter((x): x is { medal: TacticalMedal; qty: number } => Boolean(x));
  }, [medalsCatalog, includedMedalAllocations]);

  const assignedIncludedQty = useMemo(
    () => includedAllocationEntries.reduce((s, e) => s + e.qty, 0),
    [includedAllocationEntries]
  );

  const extraLcEntries = useMemo(() => {
    return medalsCatalog
      .map((medal) => {
        const qty = Math.max(0, Math.floor(extraLcAllocations[medal.slug] ?? 0));
        if (qty <= 0) return null;
        const qp = getMedalBatchPricing(medal.priceLc, qty, isFounder);
        return {
          medal,
          qty,
          totalLc: qp.totalLc,
        };
      })
      .filter(
        (x): x is { medal: TacticalMedal; qty: number; totalLc: number } =>
          Boolean(x)
      );
  }, [medalsCatalog, extraLcAllocations, isFounder]);

  const extraLcTotalQty = useMemo(
    () => extraLcEntries.reduce((s, e) => s + e.qty, 0),
    [extraLcEntries]
  );

  const extraLcTotalCost = useMemo(
    () => (isFounder ? 0 : extraLcEntries.reduce((s, e) => s + e.totalLc, 0)),
    [extraLcEntries, isFounder]
  );

  const handleSelectPackageTier = (tier: EventPackageTier) => {
    setSelectedTierKey(tier.tierKey);
    setEventMaxSlotsDraft(String(tier.maxPlayers));
    setEventFormFeedback(null);
    // Si cambia a un paquete más pequeño, recortar suavemente para no exceder el nuevo tope
    setIncludedMedalAllocations((prev) => {
      let remaining = tier.includedMedals;
      const next: Record<string, number> = {};
      for (const [slug, rawQty] of Object.entries(prev)) {
        if (remaining <= 0) break;
        const q = Math.min(remaining, Math.max(0, Math.floor(rawQty || 0)));
        if (q > 0) {
          next[slug] = q;
          remaining -= q;
        }
      }
      return next;
    });
  };
  const [eventManagerFilter, setEventManagerFilter] = useState<
    'all' | 'draft' | 'pending_review' | 'approved' | 'rejected'
  >('all');
  const [eventActionBusyId, setEventActionBusyId] = useState<string | null>(
    null
  );
  const [publishingFeedEventId, setPublishingFeedEventId] = useState<
    string | null
  >(null);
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

  const [registerModalEvent, setRegisterModalEvent] =
    useState<CreatorEventRecord | null>(null);
  const [regSquadName, setRegSquadName] = useState('');
  const [regPaymentRef, setRegPaymentRef] = useState('');
  const [regModalError, setRegModalError] = useState('');
  const [copiedOrganizerPayout, setCopiedOrganizerPayout] = useState(false);

  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(
    null
  );
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<
    string | null
  >(null);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const visibleVideos = useMemo(
    () =>
      videos.filter((v) => !blockedIds.includes(v.creatorId)),
    [videos, blockedIds]
  );

  const communityEvents = useMemo(
    () =>
      events.filter(
        (ev) =>
          isCreatorEventActive(ev) && !blockedIds.includes(ev.creatorId)
      ),
    [events, blockedIds]
  );

  const myManagedEvents = useMemo(
    () =>
      canUploadVideo
        ? events.filter((ev) =>
            isFounder ? true : ev.creatorId === profile.id
          )
        : events.filter((ev) => ev.creatorId === profile.id),
    [canUploadVideo, events, isFounder, profile.id]
  );

  const eventManagerCounts = useMemo(() => {
    let draft = 0;
    let pending_review = 0;
    let approved = 0;
    let rejected = 0;
    for (const ev of myManagedEvents) {
      if (isCreatorEventDraft(ev)) draft += 1;
      else if (isCreatorEventPendingReview(ev)) pending_review += 1;
      else if (isCreatorEventApproved(ev)) approved += 1;
      else if (isCreatorEventRejected(ev)) rejected += 1;
    }
    return {
      all: myManagedEvents.length,
      draft,
      pending_review,
      approved,
      rejected,
    };
  }, [myManagedEvents]);

  const filteredManagedEvents = useMemo(() => {
    if (eventManagerFilter === 'draft') {
      return myManagedEvents.filter((ev) => isCreatorEventDraft(ev));
    }
    if (eventManagerFilter === 'pending_review') {
      return myManagedEvents.filter((ev) => isCreatorEventPendingReview(ev));
    }
    if (eventManagerFilter === 'approved') {
      return myManagedEvents.filter((ev) => isCreatorEventApproved(ev));
    }
    if (eventManagerFilter === 'rejected') {
      return myManagedEvents.filter((ev) => isCreatorEventRejected(ev));
    }
    return myManagedEvents;
  }, [myManagedEvents, eventManagerFilter]);

  useEffect(() => {
    if (!focusedEventId) return;
    setHighlightedEventId(focusedEventId);

    const communityEl = document.getElementById(
      `creator-event-${focusedEventId}`
    );
    if (communityEl) {
      communityEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (canUploadVideo) {
      setEventManagerOpen(true);
      window.setTimeout(() => {
        const managedEl = document.getElementById(
          `creator-managed-event-${focusedEventId}`
        );
        if (managedEl) {
          managedEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          eventsManagerSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }
      }, 90);
    }

    onClearFocusedEvent?.();
    const timer = window.setTimeout(() => {
      setHighlightedEventId((prev) => (prev === focusedEventId ? null : prev));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [focusedEventId, canUploadVideo, onClearFocusedEvent]);

  const videoCountByCreatorId = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of visibleVideos) {
      map.set(v.creatorId, (map.get(v.creatorId) ?? 0) + 1);
    }
    return map;
  }, [visibleVideos]);

  const featuredCreators = useMemo(() => {
    const map = new Map<string, OtherPlayerProfile>();

    if (profile.isCreator || profile.isVerifiedCreator) {
      map.set(profile.id, {
        id: profile.id,
        gamerTag: profile.gamerTag,
        codUid: profile.codUid,
        role: profile.role,
        gender: profile.gender ?? null,
        statusText: profile.statusText,
        avatarUrl: profile.avatarUrl,
        equippedRankId: profile.equippedRankId,
        unlockedRankIds: profile.unlockedRankIds,
        xp: profile.xp,
        rankLevel: profile.rankLevel,
        isVip: isVipActive(
          profile.isVip,
          profile.vipExpiresAt,
          profile.isFounder
        ),
        vipExpiresAt: profile.vipExpiresAt ?? null,
        isFounder: Boolean(profile.isFounder),
        isCreator: true,
        isVerifiedCreator: true,
        whatsappUrl: profile.whatsappUrl,
        tiktokUrl: profile.tiktokUrl,
        facebookUrl: profile.facebookUrl,
        founderFrameStyle: profile.founderFrameStyle ?? null,
        isOnline: true,
        friendsList: [],
        receivedGifts: profile.receivedGifts,
        privacy: profile.privacy,
      });
    }

    for (const player of Object.values(extraPlayersById)) {
      if (
        (player.isCreator || player.isVerifiedCreator) &&
        !blockedIds.includes(player.id)
      ) {
        map.set(player.id, player);
      }
    }

    for (const v of visibleVideos) {
      if (!map.has(v.creatorId) && v.creatorIsVerifiedCreator) {
        map.set(v.creatorId, {
          id: v.creatorId,
          gamerTag: v.creatorName,
          codUid: '',
          role: 'Flex',
          gender: v.creatorGender ?? null,
          statusText: 'Creador de Contenido Verificado en COD LINK',
          avatarUrl: v.creatorAvatar,
          equippedRankId: v.creatorRankId,
          unlockedRankIds: [],
          isVip: v.creatorIsVip,
          vipExpiresAt: v.creatorVipExpiresAt ?? null,
          isFounder: v.creatorIsFounder,
          isVerifiedCreator: true,
          founderFrameStyle: v.creatorFounderFrameStyle ?? null,
          friendsList: [],
          receivedGifts: [],
          privacy: {
            badges: 'todos',
            rank: 'todos',
            friends: 'todos',
            wall: 'todos',
            gifts: 'todos',
            contactMode: 'publico',
          },
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      const countDiff =
        (videoCountByCreatorId.get(b.id) ?? 0) -
        (videoCountByCreatorId.get(a.id) ?? 0);
      if (countDiff !== 0) return countDiff;
      if (Boolean(a.isOnline) !== Boolean(b.isOnline)) {
        return a.isOnline ? -1 : 1;
      }
      return a.gamerTag.localeCompare(b.gamerTag, 'es');
    });
  }, [profile, extraPlayersById, blockedIds, visibleVideos, videoCountByCreatorId]);

  const filteredVideos = useMemo(() => {
    if (!selectedCreatorId) return visibleVideos;
    return visibleVideos.filter((v) => v.creatorId === selectedCreatorId);
  }, [visibleVideos, selectedCreatorId]);

  const handleRefresh = async () => {
    if (!onRefreshVideos || refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshVideos();
    } finally {
      setRefreshing(false);
    }
  };

  const handleVideoFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    setFormError('');
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setFormError('El archivo de video debe pesar máximo 50 MB.');
      return;
    }
    setVideoFile(file);
  };

  const handleSubmitVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUploadVideo || submitting) return;
    setFormError('');
    setFormSuccess('');

    if (title.trim().length < 3) {
      setFormError('Escribe un título de al menos 3 caracteres para tu video.');
      return;
    }
    if (sourceType === 'upload' && !videoFile) {
      setFormError('Selecciona un archivo de video (MP4, WEBM o MOV).');
      return;
    }
    if (sourceType === 'link' && !videoLink.trim()) {
      setFormError('Pega el enlace de tu clip o video.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onCreateVideo({
        title: title.trim(),
        description: description.trim(),
        sourceType,
        videoFile,
        videoLink,
      });

      if (!res.ok) {
        setFormError(
          res.errorMessage || 'No se pudo publicar el video en Zona Creadores.'
        );
        return;
      }

      setTitle('');
      setDescription('');
      setVideoLink('');
      setVideoFile(null);
      setUploadOpen(false);
      setFormSuccess('¡Video publicado en Zona Creadores!');
      window.setTimeout(() => setFormSuccess(''), 3500);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async (video: CreatorVideoRecord) => {
    if (deletingVideoId) return;
    setDeletingVideoId(video.id);
    try {
      await onDeleteVideo(video);
      setConfirmDeleteVideoId(null);
    } finally {
      setDeletingVideoId(null);
    }
  };

  const handleToggleJoin = async (ev: CreatorEventRecord) => {
    if (!onToggleJoinEvent || joiningEventId) return;
    if (ev.isParticipating) {
      setJoiningEventId(ev.id);
      setEventActionFeedback(null);
      try {
        const res = await onToggleJoinEvent(ev);
        setEventActionFeedback({
          eventId: ev.id,
          ok: res.ok,
          message: res.message,
        });
      } finally {
        setJoiningEventId(null);
      }
      return;
    }

    const needsForm =
      ev.modality === 'squads' || isPaidEventEntry(ev.entryFee);
    if (needsForm) {
      setRegSquadName('');
      setRegPaymentRef('');
      setRegModalError('');
      setCopiedOrganizerPayout(false);
      setRegisterModalEvent(ev);
      return;
    }

    setJoiningEventId(ev.id);
    setEventActionFeedback(null);
    try {
      const res = await onToggleJoinEvent(ev);
      setEventActionFeedback({
        eventId: ev.id,
        ok: res.ok,
        message: res.message,
      });
    } finally {
      setJoiningEventId(null);
    }
  };

  const handleSubmitRegistrationModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registerModalEvent || !onToggleJoinEvent || joiningEventId) return;
    setRegModalError('');

    const needsSquad = registerModalEvent.modality === 'squads';
    const isPaid = isPaidEventEntry(registerModalEvent.entryFee);

    if (needsSquad && regSquadName.trim().length < 2) {
      setRegModalError('Ingresa el nombre de tu escuadra (mínimo 2 caracteres).');
      return;
    }
    if (isPaid && regPaymentRef.trim().length < 4) {
      setRegModalError(
        'Ingresa tu referencia o comprobante de pago enviado al organizador.'
      );
      return;
    }

    setJoiningEventId(registerModalEvent.id);
    try {
      const res = await onToggleJoinEvent(registerModalEvent, {
        squadName: regSquadName.trim() || undefined,
        paymentRef: regPaymentRef.trim() || undefined,
      });
      if (!res.ok) {
        setRegModalError(res.message);
        return;
      }
      setEventActionFeedback({
        eventId: registerModalEvent.id,
        ok: true,
        message: res.message,
      });
      setRegisterModalEvent(null);
    } finally {
      setJoiningEventId(null);
    }
  };

  const clearEventCoverSelection = (nextPreviewUrl = '') => {
    setEventCoverPreviewUrl(nextPreviewUrl);
    setEventCoverFile(null);
    setEventCoverRemoved(false);
    setEventCoverError('');
    if (eventCoverInputRef.current) {
      eventCoverInputRef.current.value = '';
    }
  };

  const handleEventCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEventCoverError('');
    try {
      validateEventCoverFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setEventCoverPreviewUrl(reader.result);
          setEventCoverFile(file);
          setEventCoverRemoved(false);
        } else {
          setEventCoverError(
            'No se pudo leer la vista previa local de la imagen.'
          );
        }
      };
      reader.onerror = () => {
        setEventCoverError(
          'No se pudo cargar la vista previa de esta imagen en tu dispositivo (image_decode_failed). Puedes guardar el borrador igual o elegir otra imagen JPG/PNG.'
        );
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setEventCoverError(
        err instanceof Error
          ? err.message
          : 'Selecciona una imagen válida para el flyer.'
      );
    }
  };

  const handleRemoveEventCover = () => {
    setEventCoverPreviewUrl('');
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
    setEventMaxSlotsDraft(String(selectedPackageTier.maxPlayers));
    setEventDateDraft('');
    setEventPublishPaymentRefDraft('');
    setEventPublishToFeed(true);
    setIncludedMedalAllocations({});
    setExtraLcAllocations({});
    setConfirmEventPublishOpen(false);
    clearEventCoverSelection('');
  };

  const scrollToEventsManager = () => {
    window.setTimeout(() => {
      eventsManagerSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 60);
  };

  const scrollToEventEditor = () => {
    window.setTimeout(() => {
      const formEl = document.getElementById('cz-event-editor-form');
      if (formEl) {
        formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        eventsManagerSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }
    }, 80);
  };

  const handleOpenCreateEventHere = () => {
    setZoneTab('eventos');
    resetEventForm();
    setEventFormFeedback(null);
    setEventManagerOpen(true);
    setEventCenterFormOpen(true);
    scrollToEventEditor();
  };

  const handleOpenManageEventsHere = () => {
    setZoneTab('eventos');
    setEventManagerOpen(true);
    scrollToEventsManager();
  };

  const handleStartEditEvent = (ev: CreatorEventRecord) => {
    setEditingEventId(ev.id);
    setEventTypeDraft(ev.eventType);
    setEventModalityDraft(ev.modality ?? 'squads');
    setEventDurationDraft(ev.durationDays ?? 2);
    setEventTitleDraft(ev.title);
    setEventDescDraft(
      ev.description === 'Borrador en preparación' ? '' : ev.description
    );
    const rawPrize = ev.rewardDetails || ev.prizeOrRules;
    setEventPrizeDraft(rawPrize === 'Por definir' ? '' : rawPrize);
    setEventEntryFeeDraft(ev.entryFee || 'Gratis');
    setEventMaxSlotsDraft(
      ev.maxParticipants && ev.maxParticipants > 0
        ? String(ev.maxParticipants)
        : ''
    );
    const parsed = Date.parse(ev.eventDate);
    if (ev.eventDate === 'Por confirmar') {
      setEventDateDraft('');
    } else if (Number.isFinite(parsed) && ev.eventDate.includes('T')) {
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
    setEventPublishToFeed(ev.publishedToFeed ?? true);
    clearEventCoverSelection(ev.coverImageUrl ?? '');
    setEventFormFeedback(null);
    setEventManagerOpen(true);
    setEventCenterFormOpen(true);
    scrollToEventEditor();
  };

  const handleSubmitCreatorRequestForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitCreatorRequest || submittingCreatorReq || canUploadVideo) {
      return;
    }
    setCreatorReqFeedback(null);
    const cleanChannel = creatorChannelUrlDraft.trim();
    const cleanBackup = creatorBackupContactDraft.trim();
    const cleanNoteOrId = creatorBioDraft.trim().slice(0, 140);

    if (!cleanChannel) {
      setCreatorReqFeedback({
        ok: false,
        message: `Ingresa el enlace o usuario de tu canal en ${creatorPlatformDraft}.`,
      });
      return;
    }
    if (cleanNoteOrId.length < 2) {
      setCreatorReqFeedback({
        ok: false,
        message:
          'Ingresa tu nombre/ID en el juego o una nota breve (mínimo 2 caracteres).',
      });
      return;
    }

    setSubmittingCreatorReq(true);
    try {
      const res = await onSubmitCreatorRequest({
        creatorPlatform: creatorPlatformDraft,
        channelUrl: cleanChannel,
        contactBackupInput: cleanBackup || undefined,
        creatorDisplayName: profile.gamerTag,
        creatorBio: cleanNoteOrId,
      });
      setCreatorReqFeedback(
        res.ok && !res.message.includes('9:00 p. m.')
          ? {
              ...res,
              message: `${res.message}\n\n${FOUNDER_ACTIVATION_SCHEDULE_NOTICE}`,
            }
          : res
      );
    } finally {
      setSubmittingCreatorReq(false);
    }
  };

  const handleSavePendingSocialLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSocialLinks || savingPendingSocials) return;
    setPendingSocialsFeedback(null);
    setSavingPendingSocials(true);
    try {
      const res = await onUpdateSocialLinks({
        whatsappInput: pendingWhatsappDraft,
        tiktokInput: pendingTiktokDraft,
        facebookInput: pendingFacebookDraft,
      });
      setPendingSocialsFeedback(res);
      if (res.ok) {
        setPendingSocialEditorOpen(false);
      }
    } finally {
      setSavingPendingSocials(false);
    }
  };

  const handleFounderPendingDecision = async (
    account: FounderCreatorAccountRecord,
    decision: 'approved' | 'rejected',
    activationOrigin?: CreatorActivationOrigin
  ): Promise<boolean> => {
    if (!isFounder || !onReviewPendingCreatorRequest || pendingReviewBusyId) {
      return false;
    }
    setPendingReviewBusyId(`${account.id}-${decision}`);
    if (decision === 'approved') {
      setPendingActivationError('');
    }
    try {
      const res = await onReviewPendingCreatorRequest(
        account,
        decision,
        activationOrigin
      );
      setPendingReviewFeedbackById((prev) => ({
        ...prev,
        [account.id]: res,
      }));
      if (!res.ok && decision === 'approved') {
        setPendingActivationError(res.message);
      }
      return res.ok;
    } finally {
      setPendingReviewBusyId(null);
    }
  };

  const handleSavePayoutSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUploadVideo || !onSaveCreatorPayout || savingPayout) return;
    setPayoutFeedback(null);
    const cleanInfo = payoutInfoDraft.trim();
    const cleanMethod = payoutMethodDraft.trim() || 'PayPal / Binance Pay';
    if (cleanInfo.length < 5) {
      setPayoutFeedback({
        ok: false,
        message:
          'Ingresa tus datos completos donde recibirás los pagos de inscritos.',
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

  const submitAutonomousEvent = async (mode: 'draft' | 'publish') => {
    if (!canUploadVideo || savingEvent) return;
    setEventFormFeedback(null);
    const isDraftMode = mode === 'draft';

    if (eventTitleDraft.trim().length < 3) {
      setEventFormFeedback({
        ok: false,
        message: 'Escribe un título de al menos 3 caracteres.',
      });
      return;
    }

    if (!isDraftMode) {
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
    }

    const parsedSlots = Number(eventMaxSlotsDraft.trim());
    const maxParticipants =
      eventMaxSlotsDraft.trim() &&
      Number.isFinite(parsedSlots) &&
      parsedSlots > 0
        ? Math.floor(parsedSlots)
        : null;
    const cleanEntryFee = eventEntryFeeDraft.trim() || 'Gratis';

    const targetEdit = editingEventId
      ? myManagedEvents.find((ev) => ev.id === editingEventId)
      : undefined;

    const effectiveFeeUsd = selectedPackageTier.priceUsd;
    if (
      !isDraftMode &&
      !isFounder &&
      (!targetEdit || !targetEdit.publishFeePaid) &&
      eventPublishPaymentRefDraft.trim().length < 4
    ) {
      setEventFormFeedback({
        ok: false,
        message: `Ingresa la referencia de tu pago de ${formatUsdPrice(
          effectiveFeeUsd
        )} (${selectedPackageTier.name}) para enviar el evento a revisión.`,
      });
      return;
    }

    if (!isDraftMode && !targetEdit) {
      if (assignedIncludedQty !== selectedPackageTier.includedMedals) {
        const missing = Math.max(
          0,
          selectedPackageTier.includedMedals - assignedIncludedQty
        );
        setEventFormFeedback({
          ok: false,
          message: `Completa tus medallas incluidas del ${selectedPackageTier.name}: Asignadas: ${assignedIncludedQty} / ${selectedPackageTier.includedMedals} • Faltan ${missing}.`,
        });
        return;
      }
      if (!isFounder && extraLcTotalCost > profile.linkCoins) {
        setEventFormFeedback({
          ok: false,
          message: `Saldo insuficiente para las medallas extra en LC. Necesitas ${extraLcTotalCost.toLocaleString(
            'es-ES'
          )} LC.`,
        });
        return;
      }
    }

    const resolvedType: CreatorEventType =
      eventModalityDraft === 'squads'
        ? eventTypeDraft === 'torneo'
          ? 'torneo'
          : 'evento_escuadra'
        : eventTypeDraft === 'sorteo'
        ? 'sorteo'
        : 'dinamica';

    setEventFormFeedback(null);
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
          publishPaymentRef: isFounder
            ? 'EXENTO-FUNDADOR'
            : eventPublishPaymentRefDraft.trim() || undefined,
          saveAsDraft: isDraftMode,
          publishNow: !isDraftMode,
          publishToFeed: eventPublishToFeed,
        });
        if (!res.ok) {
          setEventFormFeedback({
            ok: false,
            message: res.errorMessage || 'No se pudo actualizar el evento.',
          });
          return;
        }
        const autoPosted = eventPublishToFeed;
        const savedEv = res.event ?? targetEdit;
        resetEventForm();
        setEventCenterFormOpen(false);
        setEventManagerOpen(true);
        if (isDraftMode) {
          setEventManagerFilter('draft');
        } else {
          setEventManagerFilter(isFounder ? 'approved' : 'pending_review');
        }
        setHighlightedEventId(savedEv.id);
        window.setTimeout(() => {
          document
            .getElementById(`creator-managed-event-${savedEv.id}`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
        setEventFormFeedback(
          res.coverUploadError
            ? {
                ok: isDraftMode,
                savedDraftEvent: isDraftMode ? savedEv : undefined,
                message: isDraftMode
                  ? `✅ Borrador guardado en Zona Creadores → Borradores (sin flyer: ${res.coverUploadError}). Puedes pulsar "✏️ Editar" para intentar con otra imagen.`
                  : `Evento guardado, pero falló la subida del flyer al bucket "events": ${res.coverUploadError}`,
              }
            : {
                ok: true,
                savedDraftEvent: isDraftMode ? savedEv : undefined,
                message: isDraftMode
                  ? '✅ Borrador guardado en Zona Creadores → Eventos Creados y Administración → Borradores (oculto del Feed de Inicio). Pulsa "✏️ Editar" cuando quieras retomarlo o publicarlo.'
                  : isFounder
                  ? autoPosted
                    ? '¡Evento aprobado y publicado en Zona Creadores e Inicio!'
                    : '¡Evento aprobado y guardado en Zona Creadores!'
                  : 'Evento enviado a revisión. Se mostrará en Inicio cuando Eddyboom28 lo apruebe.',
              }
        );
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
            : eventPublishPaymentRefDraft.trim() || undefined,
          publishToFeed: eventPublishToFeed,
          saveAsDraft: isDraftMode,
        });
        if (!res.ok) {
          setEventFormFeedback({
            ok: false,
            message: res.errorMessage || 'No se pudo registrar el evento.',
          });
          return;
        }
        const autoPosted = eventPublishToFeed;
        const savedEv = res.event;
        const eventTitleSaved = eventTitleDraft.trim();
        const eventScopeSaved =
          eventModalityDraft === 'squads' ? 'escuadras' : 'general';
        let lotSaveNote = '';

        // Al confirmar publicación de un evento nuevo, guardar sus lotes separados en public.event_medal_lots
        // sin acreditar jamás al creador (credited_to_creator = false).
        if (!isDraftMode && includedAllocationEntries.length > 0) {
          const pkgLotRes = await purchaseMixedEventMedalLot({
            profile,
            allocations: includedAllocationEntries,
            eventScope: eventScopeSaved,
            eventLabel: eventTitleSaved,
            packageSource: 'event_package_usd',
            packageTier: selectedPackageTier.tierKey,
            maxPlayers: selectedPackageTier.maxPlayers,
            packagePriceUsd: selectedPackageTier.priceUsd,
            skipLcCharge: true,
          });
          if (!pkgLotRes.ok) {
            lotSaveNote = ` (Aviso lote incluido: ${pkgLotRes.message})`;
          }

          // Si compró extras con LC, guardarlas como registro SEPARADO con package_source = 'lc_extra'
          if (extraLcEntries.length > 0) {
            const extraLotRes = await purchaseMixedEventMedalLot({
              profile,
              allocations: extraLcEntries.map((e) => ({
                medal: e.medal,
                qty: e.qty,
              })),
              eventScope: eventScopeSaved,
              eventLabel: `${eventTitleSaved} (Extras LC)`,
              packageSource: 'lc_extra',
              packageTier: selectedPackageTier.tierKey,
              maxPlayers: selectedPackageTier.maxPlayers,
              packagePriceUsd: 0,
              skipLcCharge: false,
            });
            if (extraLotRes.ok) {
              if (typeof extraLotRes.newLinkCoins === 'number') {
                onLinkCoinsChanged?.(extraLotRes.newLinkCoins);
              }
            } else {
              lotSaveNote += ` (Aviso extras LC: ${extraLotRes.message})`;
            }
          }
        }

        resetEventForm();
        setEventCenterFormOpen(false);
        setEventManagerOpen(true);
        if (isDraftMode) {
          setEventManagerFilter('draft');
        } else {
          setEventManagerFilter(isFounder ? 'approved' : 'pending_review');
        }
        if (savedEv) {
          setHighlightedEventId(savedEv.id);
          window.setTimeout(() => {
            document
              .getElementById(`creator-managed-event-${savedEv.id}`)
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 120);
        }
        setEventFormFeedback(
          res.coverUploadError
            ? {
                ok: isDraftMode,
                savedDraftEvent: isDraftMode ? savedEv : undefined,
                message: isDraftMode
                  ? `✅ Borrador guardado en Zona Creadores → Borradores (sin flyer: ${res.coverUploadError}). Puedes pulsar "✏️ Editar" para intentar con otra imagen.`
                  : `Evento guardado en Zona Creadores, pero falló la subida del flyer al bucket "events": ${res.coverUploadError}${lotSaveNote}`,
              }
            : {
                ok: true,
                savedDraftEvent: isDraftMode ? savedEv : undefined,
                message: isDraftMode
                  ? '✅ Borrador guardado en Zona Creadores → Eventos Creados y Administración → Borradores (oculto del Feed de Inicio). Pulsa "✏️ Editar" cuando quieras retomarlo o publicarlo.'
                  : isFounder
                  ? autoPosted
                    ? `¡Evento aprobado y publicado en Zona Creadores e Inicio! Medallas guardadas en tu Bolsa de Eventos.${lotSaveNote}`
                    : `¡Evento aprobado directamente en Zona Creadores! Medallas guardadas en tu Bolsa de Eventos.${lotSaveNote}`
                  : `Evento enviado en estado "En revisión" (${selectedPackageTier.name} · ${formatUsdPrice(
                      selectedPackageTier.priceUsd
                    )}). Medallas guardadas en tu Bolsa de Eventos sin acreditarse a tu perfil.${lotSaveNote}`,
              }
        );
      }
    } catch (err) {
      setEventFormFeedback({
        ok: false,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSavingEvent(false);
      setConfirmEventPublishOpen(false);
    }
  };

  const handleSaveAutonomousEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUploadVideo || savingEvent) return;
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

    const targetEdit = editingEventId
      ? myManagedEvents.find((ev) => ev.id === editingEventId)
      : undefined;

    if (
      !isFounder &&
      (!targetEdit || !targetEdit.publishFeePaid) &&
      eventPublishPaymentRefDraft.trim().length < 4
    ) {
      setEventFormFeedback({
        ok: false,
        message: `Ingresa la referencia de tu pago de ${formatUsdPrice(
          selectedPackageTier.priceUsd
        )} (${selectedPackageTier.name}) para enviar el evento a revisión.`,
      });
      return;
    }

    if (!targetEdit) {
      if (assignedIncludedQty !== selectedPackageTier.includedMedals) {
        const missing = Math.max(
          0,
          selectedPackageTier.includedMedals - assignedIncludedQty
        );
        setEventFormFeedback({
          ok: false,
          message: `Completa tus medallas incluidas del ${selectedPackageTier.name}: Asignadas: ${assignedIncludedQty} / ${selectedPackageTier.includedMedals} • Faltan ${missing}.`,
        });
        return;
      }
      if (!isFounder && extraLcTotalCost > profile.linkCoins) {
        setEventFormFeedback({
          ok: false,
          message: `Saldo insuficiente para las medallas extra en LC. Necesitas ${extraLcTotalCost.toLocaleString(
            'es-ES'
          )} LC.`,
        });
        return;
      }
    }

    // Abrir modal obligatorio de confirmación con desglose antes de publicar
    setConfirmEventPublishOpen(true);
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

  const handlePublishToFeedFromManager = async (ev: CreatorEventRecord) => {
    if (!onPublishEventToFeed || publishingFeedEventId) return;
    setPublishingFeedEventId(ev.id);
    setEventFormFeedback(null);
    try {
      const res = await onPublishEventToFeed(ev);
      setEventFormFeedback(res);
    } finally {
      setPublishingFeedEventId(null);
    }
  };

  const handleModerateEvent = async (
    ev: CreatorEventRecord,
    nextStatus: 'approved' | 'pending_review' | 'rejected'
  ) => {
    if (!isFounder || !onModerateCreatorEvent || eventActionBusyId) return;
    setEventActionBusyId(`${ev.id}-${nextStatus}`);
    setEventFormFeedback(null);
    try {
      const res = await onModerateCreatorEvent(ev, nextStatus);
      setEventFormFeedback(res);
    } finally {
      setEventActionBusyId(null);
    }
  };

  const handleToggleCloseEvent = async (ev: CreatorEventRecord) => {
    if (!canUploadVideo || !onToggleCloseCreatorEvent || eventActionBusyId) {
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
    if (!canUploadVideo || !onDeleteCreatorEvent || eventActionBusyId) {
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

  return (
    <div className="space-y-4 sm:space-y-5 w-full max-w-full overflow-x-hidden">
      {/* Encabezado Hero Zona Creadores */}
      <section className="bg-gradient-to-br from-[#0F1E32] via-[#14171C] to-[#1D180E] border border-[#38BDF8]/45 rounded-2xl p-3.5 sm:p-6 space-y-4 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4 min-w-0">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0F233A] border border-[#38BDF8]/50 text-[11px] font-bold text-[#7DD3FC]">
              <Star className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15] shrink-0" aria-hidden="true" />
              <span className="truncate">Espacio Oficial de la Comunidad</span>
            </div>
            <h1 className="font-display text-xl sm:text-3xl font-bold tracking-wide text-[#F1F3F5] flex items-center gap-2 sm:gap-2.5">
              <Video className="w-5 h-5 sm:w-6 sm:h-6 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span className="truncate">Zona Creadores</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#B4BCC8] max-w-2xl">
              Descubre los mejores clips, configuraciones, sorteos y torneos de los Creadores Verificados de COD LINK. Crea, gestiona y participa en eventos directamente aquí.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
            {onRefreshVideos && (
              <button
                type="button"
                disabled={refreshing}
                onClick={handleRefresh}
                className="min-h-[38px] sm:min-h-[42px] px-3 py-1.5 sm:py-2 rounded-xl bg-[#161C25] hover:bg-[#1F2733] border border-[#2C3545] text-[11px] sm:text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#38BDF8] ${
                    refreshing ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>Actualizar</span>
              </button>
            )}

            <InviteCodLinkButton inviterTag={profile.gamerTag} />

            {canUploadVideo && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setFormError('');
                    setUploadOpen((v) => !v);
                  }}
                  className="min-h-[38px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#2563EB] to-[#D97706] hover:brightness-110 border border-[#38BDF8]/65 text-[11px] sm:text-xs font-bold text-white shadow-[0_0_16px_rgba(56,189,248,0.28)] inline-flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  {uploadOpen ? (
                    <>
                      <X className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                      <span>Cerrar video</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                      <span>Subir Video</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenCreateEventHere}
                  className="min-h-[38px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[11px] sm:text-xs font-bold text-[#0B0D10] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                  <span>Crear Evento Aquí</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenManageEventsHere}
                  className="min-h-[38px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#241C0F] hover:bg-[#312512] border border-[#E2A43B]/60 text-[11px] sm:text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
                  <span>Gestionar Mis Eventos</span>
                  {myManagedEvents.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-[#E2A43B]/25 text-[#FDE68A] text-[10px] font-mono-tabular tabular-nums">
                      {myManagedEvents.length}
                    </span>
                  )}
                </button>

                {onOpenCreatorTutorial && (
                  <button
                    type="button"
                    onClick={onOpenCreatorTutorial}
                    className="min-h-[38px] sm:min-h-[42px] px-3 py-1.5 sm:py-2 rounded-xl bg-[#122136] hover:bg-[#192D49] border border-[#38BDF8]/45 text-[11px] sm:text-xs font-semibold text-[#BAE6FD] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                    <span>Guía del Creador</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {formSuccess && (
          <div
            role="status"
            className="p-3 rounded-xl bg-[#14271D] border border-emerald-500/45 text-xs font-semibold text-[#6EE7B7]"
          >
            {formSuccess}
          </div>
        )}

        {/* Formulario de subida exclusivo para Creadores Verificados o Fundador */}
        {canUploadVideo && uploadOpen && (
          <form
            onSubmit={handleSubmitVideo}
            className="p-4 sm:p-5 rounded-2xl bg-[#0C1016]/95 border border-[#38BDF8]/45 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#F1F3F5]">
                  Publicar nuevo video en Zona Creadores
                </h2>
              </div>
              <VerifiedCreatorBadge size="xs" />
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#11161F] border border-[#232B38]">
              <button
                type="button"
                onClick={() => {
                  setSourceType('link');
                  setFormError('');
                }}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  sourceType === 'link'
                    ? 'bg-[#1B2A3E] border border-[#38BDF8]/60 text-[#E0F2FE]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Pegar enlace de clip</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceType('upload');
                  setFormError('');
                }}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  sourceType === 'upload'
                    ? 'bg-[#1B2A3E] border border-[#38BDF8]/60 text-[#E0F2FE]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Subir archivo de video</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="creator-video-title"
                  className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                >
                  Título del video *
                </label>
                <input
                  id="creator-video-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={100}
                  placeholder="Ej. Clutch 1v4 en Buscar y Destruir · Clase meta AK117"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              {sourceType === 'link' ? (
                <div>
                  <label
                    htmlFor="creator-video-link"
                    className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                  >
                    Enlace del video o clip (YouTube, TikTok, Twitch, Kick o MP4) *
                  </label>
                  <input
                    id="creator-video-link"
                    type="url"
                    value={videoLink}
                    onChange={(e) => setVideoLink(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... o https://..."
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">
                    Archivo de video (MP4, WEBM, MOV · máx. 50 MB) *
                  </label>
                  <label className="min-h-[54px] px-4 py-3 rounded-xl bg-[#090B0F] hover:bg-[#10151D] border border-dashed border-[#38BDF8]/55 flex items-center justify-between gap-3 cursor-pointer transition-colors">
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Upload
                        className="w-4 h-4 text-[#38BDF8] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-xs text-[#E5E7EB] truncate">
                        {videoFile
                          ? `${videoFile.name} (${(
                              videoFile.size /
                              (1024 * 1024)
                            ).toFixed(1)} MB)`
                          : 'Seleccionar video desde tu dispositivo'}
                      </span>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#162336] text-[11px] font-semibold text-[#7DD3FC] shrink-0">
                      Explorar
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/ogg"
                      onChange={handleVideoFileSelect}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}

              <div>
                <label
                  htmlFor="creator-video-desc"
                  className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                >
                  Descripción (opcional)
                </label>
                <textarea
                  id="creator-video-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={500}
                  placeholder="Comparte detalles de tu jugada, código de clase o consejos para tu comunidad..."
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
              >
                {formError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setUploadOpen(false)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#181C24] hover:bg-[#222834] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#2563EB] hover:brightness-110 disabled:opacity-55 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Subiendo y publicando...'
                    : 'Publicar en Zona Creadores'}
                </span>
              </button>
            </div>
          </form>
        )}

      </section>

      {/* Sub-pestañas superiores fijas de Zona Creadores */}
      <nav
        aria-label="Secciones de Zona Creadores"
        className="sticky top-[54px] z-20 -mx-1 px-1 py-1.5 bg-[#0B0D10]/95 backdrop-blur-md"
      >
        <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'guia', label: 'Guía / Tutorial', icon: BookOpen },
              { id: 'eventos', label: 'Eventos (USD)', icon: Trophy },
              { id: 'lotes', label: 'Lotes y Pagos', icon: Wallet },
              ...(canUploadVideo
                ? [
                    {
                      id: 'sortear' as const,
                      label: 'Sortear / Entregar Lotes',
                      icon: Dice5,
                    },
                  ]
                : []),
              { id: 'premiar', label: 'Premiar Ganadores', icon: Award },
            ] as {
              id: CreatorZoneTab;
              label: string;
              icon: React.FC<{ className?: string }>;
            }[]
          ).map((tab) => {
            const TabIcon = tab.icon;
            const active = zoneTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchZoneTab(tab.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 flex-1 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#12263D] border border-[#38BDF8]/65 text-[#BAE6FD]'
                    : 'bg-transparent border border-transparent text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#191E26]'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* SUB-PESTAÑA: GUÍA / TUTORIAL */}
      {zoneTab === 'guia' && (
        <section className="bg-[#14171C] border border-[#38BDF8]/40 rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
                <span>Cómo organizar eventos y premiar en COD LINK</span>
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Todo separado de forma clara: publicación de evento, compra de lotes de medallas y entrega al ganador.
              </p>
            </div>
            {onOpenCreatorTutorial && (
              <button
                type="button"
                onClick={onOpenCreatorTutorial}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Abrir tutorial completo</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#0E131A] border border-[#E2A43B]/35 space-y-1">
              <p className="font-bold text-[#FDE68A]">1. Paquetes de Evento (USD)</p>
              <p className="text-[#CBD5E1] leading-relaxed">
                Básico ($12.50 · 5 med.), Intermedio ($15.00 · 10 med.) o Élite ($20.00 · 15 med.) desde <code>event_package_tiers</code>.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#0E131A] border border-[#22C55E]/35 space-y-1">
              <p className="font-bold text-[#6EE7B7]">2. Lotes Mixtos (-20% OFF)</p>
              <p className="text-[#CBD5E1] leading-relaxed">
                Reparte lotes de <strong>5, 10, 15 o personalizado</strong> entre las 16 medallas con <strong>20% OFF</strong> en LC. No se acreditan a tu perfil.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#0E131A] border border-[#A855F7]/35 space-y-1">
              <p className="font-bold text-[#DDD6FE]">3. Bolsa de Eventos (Solo Reparto)</p>
              <p className="text-[#CBD5E1] leading-relaxed">
                Reparte tus medallas únicamente a otros participantes mediante <code>distribute_event_medal</code> o guárdalas si el evento se pospone.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* SOLICITUD COMPACTA DE ACTIVACIÓN COMO CREADOR DE CONTENIDO DENTRO DE ZONA CREADORES (is_creator = false) */}
      {zoneTab === 'guia' && !canUploadVideo && onSubmitCreatorRequest && (
        <section
          id="cz-creator-application-card"
          className="bg-gradient-to-br from-[#101A29] via-[#14171C] to-[#1A160E] border border-[#38BDF8]/40 rounded-2xl p-4 sm:p-5 space-y-3.5 min-w-0"
        >
          {isCreatorRequestPending ? (
            <div className="space-y-3">
              {creatorReqFeedback?.ok && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-[#15291E] border border-emerald-500/45 text-xs font-semibold text-[#6EE7B7] whitespace-pre-line leading-relaxed flex items-start gap-2"
                >
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{creatorReqFeedback.message}</span>
                </div>
              )}

              <div className="p-3.5 sm:p-4 rounded-xl bg-[#241C0B] border border-[#E2A43B]/60 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Clock
                      className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#FDE68A] leading-snug">
                        ⏳ Tu solicitud de Creador está en revisión por el equipo fundador. Te notificaremos al activarse.
                      </p>
                      {(profile.creatorPlatform || profile.creatorBio) && (
                        <p className="text-[11px] text-[#E5E7EB] break-words">
                          {profile.creatorPlatform ? (
                            <span className="font-semibold text-[#7DD3FC]">
                              {profile.creatorPlatform}
                            </span>
                          ) : null}
                          {profile.creatorPlatform && profile.creatorBio ? ' · ' : null}
                          {profile.creatorBio ? (
                            <span className="text-[#D1D5DB]">
                              {profile.creatorBio}
                            </span>
                          ) : null}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {(profile.tiktokUrl ||
                  profile.facebookUrl ||
                  profile.whatsappUrl ||
                  profile.creatorChannelUrl) && (
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <SocialShortcutChips
                      whatsappUrl={profile.whatsappUrl}
                      tiktokUrl={profile.tiktokUrl}
                      facebookUrl={profile.facebookUrl}
                      compact
                    />
                    {profile.creatorChannelUrl &&
                      profile.creatorChannelUrl !== profile.tiktokUrl &&
                      profile.creatorChannelUrl !== profile.facebookUrl && (
                        <a
                          href={profile.creatorChannelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#161D2A] hover:bg-[#1E283A] border border-[#38BDF8]/40 text-[11px] font-semibold text-[#BAE6FD] inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{profile.creatorPlatform || 'Canal principal'}</span>
                        </a>
                      )}
                  </div>
                )}

                <FounderScheduleNotice compact />

                {onUpdateSocialLinks && (
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingSocialsFeedback(null);
                        setPendingTiktokDraft(profile.tiktokUrl ?? '');
                        setPendingFacebookDraft(profile.facebookUrl ?? '');
                        setPendingWhatsappDraft(profile.whatsappUrl ?? '');
                        setPendingSocialEditorOpen((v) => !v);
                      }}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#181E28] hover:bg-[#222A38] border border-[#E2A43B]/45 text-[11px] sm:text-xs font-semibold text-[#FDE68A] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {pendingSocialEditorOpen
                          ? 'Cerrar edición de enlaces'
                          : 'Editar enlaces sociales mientras esperas'}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {pendingSocialEditorOpen && onUpdateSocialLinks && (
                <form
                  onSubmit={handleSavePendingSocialLinks}
                  className="p-3.5 rounded-xl bg-[#0D1016] border border-[#273040] space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label
                        htmlFor="cz-pending-tiktok"
                        className="block text-[11px] font-semibold text-[#D1D5DB] mb-1"
                      >
                        TikTok
                      </label>
                      <input
                        id="cz-pending-tiktok"
                        type="text"
                        value={pendingTiktokDraft}
                        onChange={(e) => setPendingTiktokDraft(e.target.value)}
                        placeholder="https://www.tiktok.com/@tuusuario"
                        className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#090B0F] border border-[#2A3342] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cz-pending-facebook"
                        className="block text-[11px] font-semibold text-[#D1D5DB] mb-1"
                      >
                        Facebook
                      </label>
                      <input
                        id="cz-pending-facebook"
                        type="text"
                        value={pendingFacebookDraft}
                        onChange={(e) => setPendingFacebookDraft(e.target.value)}
                        placeholder="https://www.facebook.com/tupagina"
                        className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#090B0F] border border-[#2A3342] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cz-pending-whatsapp"
                        className="block text-[11px] font-semibold text-[#D1D5DB] mb-1"
                      >
                        WhatsApp (opcional)
                      </label>
                      <input
                        id="cz-pending-whatsapp"
                        type="text"
                        value={pendingWhatsappDraft}
                        onChange={(e) => setPendingWhatsappDraft(e.target.value)}
                        placeholder="https://wa.me/..."
                        className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#090B0F] border border-[#2A3342] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#22C55E]"
                      />
                    </div>
                  </div>

                  {pendingSocialsFeedback && (
                    <p
                      role="status"
                      className={`text-xs font-medium ${
                        pendingSocialsFeedback.ok
                          ? 'text-[#6EE7B7]'
                          : 'text-[#FCA5A5]'
                      }`}
                    >
                      {pendingSocialsFeedback.message}
                    </p>
                  )}

                  <div className="flex justify-end gap-2">
                    <button
                      type="submit"
                      disabled={savingPendingSocials}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-55 text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {savingPendingSocials
                          ? 'Guardando...'
                          : 'Guardar enlaces'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleSubmitCreatorRequestForm}
              className="space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="w-4 h-4 text-[#38BDF8] shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-base sm:text-lg font-bold tracking-wide text-[#F1F3F5]">
                    Solicitar activación como Creador de Contenido
                  </h2>
                </div>
                {isCreatorRequestRejected && (
                  <span className="px-2 py-0.5 rounded-md bg-[#2C1618] border border-[#EF4444]/45 text-[11px] font-semibold text-[#FCA5A5]">
                    Solicitud anterior rechazada · Puedes reenviar
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cz-creator-platform"
                    className="block text-xs font-semibold text-[#E5E7EB] mb-1"
                  >
                    1. Plataforma principal *
                  </label>
                  <select
                    id="cz-creator-platform"
                    value={creatorPlatformDraft}
                    onChange={(e) =>
                      setCreatorPlatformDraft(
                        e.target.value as CreatorMainPlatform
                      )
                    }
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#2A3342] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#38BDF8]"
                  >
                    {CREATOR_PLATFORM_OPTIONS.map((plat) => (
                      <option key={plat} value={plat}>
                        {plat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="cz-creator-channel-url"
                    className="block text-xs font-semibold text-[#E5E7EB] mb-1"
                  >
                    2. Enlace a tu canal / perfil principal ({creatorPlatformDraft}) *
                  </label>
                  <input
                    id="cz-creator-channel-url"
                    type="text"
                    value={creatorChannelUrlDraft}
                    onChange={(e) => setCreatorChannelUrlDraft(e.target.value)}
                    placeholder={
                      creatorPlatformDraft === 'TikTok'
                        ? 'https://www.tiktok.com/@tuusuario o @usuario'
                        : creatorPlatformDraft === 'Facebook'
                        ? 'https://www.facebook.com/tupagina'
                        : creatorPlatformDraft === 'Instagram'
                        ? 'https://www.instagram.com/tuusuario'
                        : creatorPlatformDraft === 'YouTube'
                        ? 'https://www.youtube.com/@tucanal'
                        : 'https://kick.com/tucanal'
                    }
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#2A3342] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cz-creator-backup-contact"
                    className="block text-xs font-semibold text-[#E5E7EB] mb-1"
                  >
                    3. Enlace de contacto / respaldo (WhatsApp o Facebook)
                  </label>
                  <input
                    id="cz-creator-backup-contact"
                    type="text"
                    value={creatorBackupContactDraft}
                    onChange={(e) =>
                      setCreatorBackupContactDraft(e.target.value)
                    }
                    placeholder="https://wa.me/521... o https://facebook.com/tupagina"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#2A3342] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#22C55E]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label
                      htmlFor="cz-creator-bio"
                      className="block text-xs font-semibold text-[#E5E7EB]"
                    >
                      4. Nombre / ID en el juego o nota breve *
                    </label>
                    <span className="text-[11px] font-mono-tabular text-[#8B93A1]">
                      {creatorBioDraft.length}/140
                    </span>
                  </div>
                  <input
                    id="cz-creator-bio"
                    type="text"
                    maxLength={140}
                    value={creatorBioDraft}
                    onChange={(e) =>
                      setCreatorBioDraft(e.target.value.slice(0, 140))
                    }
                    placeholder={
                      profile.codUid
                        ? `Ej. ${profile.gamerTag} · UID ${profile.codUid} | Torneos BR`
                        : 'Ej. GhostMX · UID 6742... | Clips diarios y torneos'
                    }
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#2A3342] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
              </div>

              {creatorReqFeedback && (
                <div
                  role="status"
                  className={`p-3 rounded-xl border text-xs whitespace-pre-line leading-relaxed ${
                    creatorReqFeedback.ok
                      ? 'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]'
                      : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
                  }`}
                >
                  {creatorReqFeedback.message}
                </div>
              )}

              <FounderScheduleNotice compact />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingCreatorReq}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-55 text-[#0B0D10] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {submittingCreatorReq
                      ? 'Enviando solicitud...'
                      : 'Enviar solicitud de creador'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* PANEL DE ADMINISTRACIÓN EXCLUSIVO PARA EL FUNDADOR: Solicitudes de Creadores Pendientes */}
      {zoneTab === 'guia' && isFounder && (
        <section
          id="cz-founder-pending-creators"
          className="bg-gradient-to-br from-[#1B160D] via-[#14171C] to-[#0E1824] border border-[#E2A43B]/55 rounded-2xl p-3.5 sm:p-5 space-y-3.5 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <Sparkles className="w-4 h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wide text-[#F1F3F5]">
                Solicitudes de Creadores Pendientes
              </h2>
              <span
                aria-label={`${pendingCreatorRequests.length} solicitudes pendientes`}
                className="px-2 py-0.5 rounded-md bg-[#2D220F] border border-[#E2A43B]/65 text-xs font-mono-tabular tabular-nums font-bold text-[#FDE68A]"
              >
                {pendingCreatorRequests.length}
              </span>
            </div>

            {onRefreshPendingCreatorRequests && (
              <button
                type="button"
                disabled={pendingCreatorRequestsLoading}
                onClick={() => onRefreshPendingCreatorRequests()}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1A2029] hover:bg-[#232B38] border border-[#2F394A] text-[11px] font-semibold text-[#BAE6FD] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#38BDF8] ${
                    pendingCreatorRequestsLoading ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>Actualizar</span>
              </button>
            )}
          </div>

          {pendingCreatorRequestsLoading && pendingCreatorRequests.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-[#0D1015] border border-[#232934] text-xs text-[#9CA3AF]">
              Cargando solicitudes de creadores pendientes...
            </div>
          ) : pendingCreatorRequests.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-[#0D1015] border border-[#232934] text-xs text-[#9CA3AF]">
              No hay solicitudes de Creadores pendientes en este momento.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingCreatorRequests.map((reqUser) => {
                const displayPlatform =
                  reqUser.creatorPlatform ||
                  (reqUser.tiktokUrl
                    ? 'TikTok'
                    : reqUser.facebookUrl
                    ? 'Facebook'
                    : 'Creador');
                const otherChannelUrl =
                  reqUser.creatorChannelUrl &&
                  reqUser.creatorChannelUrl !== reqUser.tiktokUrl &&
                  reqUser.creatorChannelUrl !== reqUser.facebookUrl
                    ? reqUser.creatorChannelUrl
                    : undefined;
                const reqFeedback = pendingReviewFeedbackById[reqUser.id];
                const isBusyThis =
                  pendingReviewBusyId?.startsWith(`${reqUser.id}-`) ?? false;

                return (
                  <article
                    key={reqUser.id}
                    className="p-3.5 rounded-xl bg-[#0C1016] border border-[#E2A43B]/40 space-y-2.5 min-w-0"
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <OperatorAvatar
                          src={reqUser.avatarUrl}
                          alt={reqUser.gamerTag}
                          isVip={reqUser.isVip}
                          vipExpiresAt={reqUser.vipExpiresAt}
                          isFounder={reqUser.isFounder}
                          founderFrameStyle={reqUser.founderFrameStyle}
                          gender={reqUser.gender}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
                            {reqUser.creatorDisplayName &&
                            reqUser.creatorDisplayName !== reqUser.gamerTag
                              ? `${reqUser.creatorDisplayName} · @${reqUser.gamerTag}`
                              : reqUser.gamerTag}
                          </p>
                          <p className="text-[11px] text-[#9CA3AF] truncate">
                            @{reqUser.gamerTag}
                            {reqUser.codUid ? ` · UID ${reqUser.codUid}` : ''} · {reqUser.role}
                          </p>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded-md bg-[#0F233A] border border-[#38BDF8]/50 text-[10px] font-bold text-[#7DD3FC] shrink-0">
                        {displayPlatform}
                      </span>
                    </div>

                    {reqUser.creatorBio && (
                      <p className="p-2.5 rounded-lg bg-[#121720] border border-[#222A38] text-xs text-[#E5E7EB] break-words">
                        {reqUser.creatorBio}
                      </p>
                    )}

                    {/* Enlaces de canal principal y contacto/respaldo */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {reqUser.tiktokUrl && (
                        <a
                          href={reqUser.tiktokUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#161B24] hover:bg-[#1E2532] border border-[#38BDF8]/45 text-[11px] font-semibold text-[#BAE6FD] inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>TikTok</span>
                        </a>
                      )}
                      {reqUser.facebookUrl && (
                        <a
                          href={reqUser.facebookUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#111D30] hover:bg-[#182942] border border-[#3B82F6]/45 text-[11px] font-semibold text-[#93C5FD] inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Facebook</span>
                        </a>
                      )}
                      {reqUser.whatsappUrl && (
                        <a
                          href={reqUser.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#12261C] hover:bg-[#183326] border border-[#22C55E]/45 text-[11px] font-semibold text-[#86EFAC] inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                      {otherChannelUrl && (
                        <a
                          href={otherChannelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#1C1826] hover:bg-[#262034] border border-[#A855F7]/45 text-[11px] font-semibold text-[#E9D5FF] inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{displayPlatform}</span>
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#1D232E]">
                      <button
                        type="button"
                        disabled={Boolean(pendingReviewBusyId)}
                        onClick={() => {
                          setPendingActivationError('');
                          setPendingActivationTarget(reqUser);
                        }}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#15291E] hover:bg-[#1D3829] disabled:opacity-50 border border-emerald-500/55 text-[#6EE7B7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {pendingReviewBusyId === `${reqUser.id}-approved`
                            ? 'Activando...'
                            : 'Revisar y activar Creador'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(pendingReviewBusyId)}
                        onClick={() =>
                          handleFounderPendingDecision(reqUser, 'rejected')
                        }
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#2C1618] hover:bg-[#3D1D20] disabled:opacity-50 border border-[#EF4444]/45 text-[#FCA5A5] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {pendingReviewBusyId === `${reqUser.id}-rejected`
                            ? 'Rechazando...'
                            : 'Rechazar'}
                        </span>
                      </button>
                    </div>

                    {reqFeedback && !isBusyThis && (
                      <p
                        role="status"
                        className={`text-[11px] font-medium ${
                          reqFeedback.ok ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                        }`}
                      >
                        {reqFeedback.message}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Perfiles destacados de Creadores Verificados */}
      {zoneTab === 'guia' && (
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <Star className="w-4 h-4 text-[#FACC15] fill-[#FACC15]" aria-hidden="true" />
              <span>Creadores Verificados Destacados</span>
              <span className="px-2 py-0.5 rounded-full bg-[#0F233A] border border-[#38BDF8]/50 text-xs font-mono-tabular font-bold text-[#7DD3FC]">
                {featuredCreators.length}
              </span>
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Creadores oficiales verificados por el Director Fundador de COD LINK.
            </p>
          </div>

          {selectedCreatorId && (
            <button
              type="button"
              onClick={() => setSelectedCreatorId(null)}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1A2029] hover:bg-[#232B37] border border-[#2D3645] text-xs font-semibold text-[#7DD3FC] cursor-pointer"
            >
              Ver todos los videos
            </button>
          )}
        </div>

        {featuredCreators.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
            Todavía no hay Creadores Verificados activos. El Director Fundador puede verificar creadores desde el Panel Fundador.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {featuredCreators.map((creator) => {
              const isSelf = creator.id === profile.id;
              const rank = getRankById(creator.equippedRankId);
              const count = videoCountByCreatorId.get(creator.id) ?? 0;
              const isSelected = selectedCreatorId === creator.id;
              const creatorIsVip = isVipActive(
                creator.isVip,
                creator.vipExpiresAt,
                creator.isFounder
              );

              return (
                <article
                  key={creator.id}
                  className={`p-3.5 rounded-xl bg-[#0E1116] border transition-colors space-y-3 ${
                    isSelected
                      ? 'border-[#38BDF8] ring-1 ring-[#38BDF8]/40'
                      : 'border-[#252C38] hover:border-[#38BDF8]/55'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        openPhotoViewer({
                          imageUrl: creator.avatarUrl,
                          gamerTag: creator.gamerTag,
                          role: creator.role,
                          isVip: creatorIsVip,
                          isFounder: Boolean(creator.isFounder),
                          isVerifiedCreator: Boolean(creator.isVerifiedCreator),
                          gender: creator.gender,
                        })
                      }
                      aria-label={`Ver foto de ${creator.gamerTag}`}
                      className="shrink-0 rounded-xl cursor-zoom-in"
                    >
                      <OperatorAvatar
                        src={creator.avatarUrl}
                        alt={creator.gamerTag}
                        isVip={creatorIsVip}
                        vipExpiresAt={creator.vipExpiresAt}
                        isFounder={Boolean(creator.isFounder)}
                        founderFrameStyle={creator.founderFrameStyle}
                        gender={creator.gender}
                        size="md"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => !isSelf && onVisitPlayer(creator)}
                          className={`text-sm font-bold text-[#F1F3F5] truncate ${
                            isSelf
                              ? 'cursor-default'
                              : 'hover:text-[#38BDF8] cursor-pointer'
                          }`}
                        >
                          {creator.gamerTag}
                        </button>
                        <RankEmblem rank={rank} size="xs" />
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <VerifiedCreatorBadge size="xs" />
                        {creator.isFounder && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                            <Award className="w-2.5 h-2.5" aria-hidden="true" />
                            Fundador
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[#8B93A1] font-mono-tabular">
                        {creator.role} · {count}{' '}
                        {count === 1 ? 'video' : 'videos'}
                      </p>
                      {(creator.whatsappUrl ||
                        creator.tiktokUrl ||
                        creator.facebookUrl) && (
                        <div className="mt-2">
                          <SocialShortcutChips
                            whatsappUrl={creator.whatsappUrl}
                            tiktokUrl={creator.tiktokUrl}
                            facebookUrl={creator.facebookUrl}
                            compact
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#1D222B]">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedCreatorId((prev) =>
                          prev === creator.id ? null : creator.id
                        )
                      }
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#0F233A] border-[#38BDF8]/70 text-[#BAE6FD]'
                          : 'bg-[#151A22] hover:bg-[#1C232E] border-[#293140] text-[#D1D5DB]'
                      }`}
                    >
                      {isSelected ? 'Mostrando sus clips' : 'Ver clips'}
                    </button>

                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => onVisitPlayer(creator)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#151A22] hover:bg-[#1C232E] border border-[#293140] text-[11px] font-semibold text-[#D1D5DB] cursor-pointer"
                        >
                          Perfil
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPrivateChat(creator)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#151A22] hover:bg-[#1C232E] border border-[#293140] text-[11px] font-semibold text-[#D1D5DB] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                          <span>Chat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenSendGift(creator)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1D1912] hover:bg-[#292216] border border-[#E2A43B]/45 text-[11px] font-semibold text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer ml-auto"
                        >
                          <Gift className="w-3 h-3" aria-hidden="true" />
                          <span>Regalar</span>
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      )}



      {/* PANEL COMPLETO DE CREACIÓN Y GESTIÓN DE EVENTOS DENTRO DE ZONA CREADORES */}
      {zoneTab === 'eventos' && canUploadVideo && (
        <section
          ref={eventsManagerSectionRef}
          id="creator-events-manager"
          className="bg-gradient-to-br from-[#0F1B2B] via-[#14171C] to-[#1A150E] border border-[#E2A43B]/45 rounded-2xl p-3.5 sm:p-6 space-y-4 sm:space-y-5 min-w-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 min-w-0">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Trophy className="w-5 h-5 text-[#FACC15] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-[#F1F3F5]">
                  Gestionar Mis Eventos y Competencias
                </h2>
                {isFounder ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/50 text-[10px] sm:text-[11px] font-bold text-[#FBBF24]">
                    <Award className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{FOUNDER_BADGE_LABEL}</span>
                  </span>
                ) : (
                  <VerifiedCreatorBadge size="xs" />
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#9CA3AF]">
                {isFounder
                  ? 'Crea eventos por escuadras o internos de 2, 3 o 4 días sin tarifa, valida inscritos y publícalos en el Feed Principal.'
                  : `Crea torneos o competencias de 2, 3 o 4 días eligiendo tu paquete USD (Básico $12.50 · Intermedio $15.00 · Élite $20.00), con medallas incluidas en tu Bolsa de Eventos.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
              <button
                type="button"
                onClick={() => setEventManagerOpen((v) => !v)}
                className="min-h-[38px] sm:min-h-[40px] px-3 py-1.5 sm:py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E2838] border border-[#2D384B] text-[11px] sm:text-xs font-semibold text-[#BAE6FD] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Users className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                <span>
                  {eventManagerOpen
                    ? `Ocultar lista (${myManagedEvents.length})`
                    : `Ver Mis Eventos (${myManagedEvents.length})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (eventCenterFormOpen) {
                    setEventCenterFormOpen(false);
                  } else {
                    handleOpenCreateEventHere();
                  }
                }}
                className="min-h-[38px] sm:min-h-[40px] px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {eventCenterFormOpen ? (
                  <>
                    <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Cerrar editor</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {isFounder
                        ? 'Crear Evento Aquí'
                        : 'Crear Evento Aquí'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Método de cobro propio del Creador / Organizador */}
          {onSaveCreatorPayout && (
            <form
              onSubmit={handleSavePayoutSettings}
              className="p-3.5 sm:p-4 rounded-xl bg-[#0C1016] border border-[#252E3C] space-y-3 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Wallet className="w-4 h-4 text-[#4ADE80] shrink-0" aria-hidden="true" />
                  <h3 className="text-xs sm:text-sm font-bold text-[#F1F3F5]">
                    Método de cobro propio para inscripciones
                  </h3>
                </div>
                <span className="text-[11px] text-[#9CA3AF]">
                  Los jugadores verán este destino al inscribirse en tus eventos con cuota
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
                <input
                  type="text"
                  maxLength={60}
                  value={payoutMethodDraft}
                  onChange={(e) => setPayoutMethodDraft(e.target.value)}
                  placeholder="Método (ej. PayPal, Binance Pay, Nequi)"
                  className="w-full min-w-0 min-h-[40px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#4ADE80]"
                />
                <input
                  type="text"
                  maxLength={160}
                  value={payoutInfoDraft}
                  onChange={(e) => setPayoutInfoDraft(e.target.value)}
                  placeholder="Correo, ID o cuenta donde cobras"
                  className="w-full min-w-0 sm:col-span-2 min-h-[40px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#4ADE80]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                {payoutFeedback ? (
                  <p
                    role="status"
                    className={`text-xs font-medium break-words min-w-0 ${
                      payoutFeedback.ok ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    {payoutFeedback.message}
                  </p>
                ) : (
                  <span className="text-[11px] text-[#8B93A1] break-words min-w-0">
                    {profile.creatorPayoutInfo
                      ? `Cobro guardado: ${profile.creatorPaymentMethod || 'Personal'} · ${profile.creatorPayoutInfo}`
                      : 'Aún no guardaste tu cuenta de cobro propio.'}
                  </span>
                )}

                <button
                  type="submit"
                  disabled={savingPayout}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#15291E] hover:bg-[#1B3527] border border-emerald-500/45 text-xs font-bold text-[#6EE7B7] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 shrink-0"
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
              className={`p-3 rounded-xl border text-xs font-medium flex flex-wrap items-center justify-between gap-2 min-w-0 ${
                eventFormFeedback.ok
                  ? 'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]'
                  : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
              }`}
            >
              <span className="min-w-0 break-words flex-1">{eventFormFeedback.message}</span>
              {eventFormFeedback.savedDraftEvent && (
                <button
                  type="button"
                  onClick={() =>
                    handleStartEditEvent(eventFormFeedback.savedDraftEvent!)
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>✏️ Editar borrador</span>
                </button>
              )}
            </div>
          )}

          {/* Formulario Crear / Editar Evento directamente en Zona Creadores */}
          {eventCenterFormOpen && (
            <form
              id="cz-event-editor-form"
              onSubmit={handleSaveAutonomousEvent}
              className="p-3.5 sm:p-5 rounded-2xl bg-[#0C1016] border border-[#E2A43B]/45 space-y-4 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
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
                    : `${selectedPackageTier.name}: ${formatUsdPrice(
                        selectedPackageTier.priceUsd
                      )} (${selectedPackageTier.includedMedals} med. incl.)`}
                </span>
              </div>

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
                    htmlFor="cz-event-title"
                    className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                  >
                    Título de la competencia *
                  </label>
                  <input
                    id="cz-event-title"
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
                    htmlFor="cz-event-cover-input"
                    className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                  >
                    Imagen / Flyer del evento (Opcional)
                  </label>
                  <input
                    ref={eventCoverInputRef}
                    id="cz-event-cover-input"
                    type="file"
                    accept="image/*"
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
                            Se optimiza automáticamente para móvil (&lt; 400 KB) · Se mostrará en Inicio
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
                        onError={() => {
                          setEventCoverPreviewUrl('');
                          setEventCoverFile(null);
                          setEventCoverError(
                            'No se pudo decodificar esta imagen en tu dispositivo (image_decode_failed). Puedes guardar el borrador sin flyer o intentar con otra imagen JPG/PNG.'
                          );
                        }}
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
                    htmlFor="cz-event-desc"
                    className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                  >
                    Reglas rápidas, horarios y formato *
                  </label>
                  <textarea
                    id="cz-event-desc"
                    rows={3}
                    maxLength={500}
                    value={eventDescDraft}
                    onChange={(e) => setEventDescDraft(e.target.value)}
                    placeholder="Explica horarios de salas, mapas, región y cómo reportarán resultados..."
                    className="w-full px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                  <div className="min-w-0">
                    <label
                      htmlFor="cz-event-prize"
                      className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                    >
                      Premios a repartir *
                    </label>
                    <input
                      id="cz-event-prize"
                      type="text"
                      maxLength={220}
                      value={eventPrizeDraft}
                      onChange={(e) => setEventPrizeDraft(e.target.value)}
                      placeholder="Ej. $40 USD + 1,500 Link Coins al 1er lugar"
                      className="w-full min-w-0 max-w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="cz-event-date"
                      className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                    >
                      Fecha y hora de inicio *
                    </label>
                    <input
                      id="cz-event-date"
                      type="datetime-local"
                      value={eventDateDraft}
                      onChange={(e) => setEventDateDraft(e.target.value)}
                      className="w-full min-w-0 max-w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                  <div className="min-w-0">
                    <label
                      htmlFor="cz-event-entry-fee"
                      className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                    >
                      Cuota de inscripción (tú la cobras) *
                    </label>
                    <input
                      id="cz-event-entry-fee"
                      type="text"
                      maxLength={60}
                      value={eventEntryFeeDraft}
                      onChange={(e) => setEventEntryFeeDraft(e.target.value)}
                      placeholder="Ej. Gratis o $5 USD por escuadra"
                      className="w-full min-w-0 max-w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="cz-event-slots"
                      className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                    >
                      Cupos máximos (opcional)
                    </label>
                    <input
                      id="cz-event-slots"
                      type="number"
                      min={2}
                      max={200}
                      value={eventMaxSlotsDraft}
                      onChange={(e) => setEventMaxSlotsDraft(e.target.value)}
                      placeholder="Ej. 16"
                      className="w-full min-w-0 max-w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#12161E] border border-[#E2A43B]/35 cursor-pointer">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#FDE68A]">
                      Publicar automáticamente en el Feed Principal (Inicio)
                    </p>
                    <p className="text-[11px] text-[#9CA3AF]">
                      {isFounder
                        ? 'Al pulsar "Publicar evento ahora", se mostrará de inmediato en Inicio.'
                        : 'Solo aparecerá en Inicio cuando el evento quede Aprobado por Eddyboom28. Los borradores nunca salen en Inicio.'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={eventPublishToFeed}
                    onChange={(e) => setEventPublishToFeed(e.target.checked)}
                    className="w-4 h-4 accent-[#E2A43B] rounded cursor-pointer shrink-0"
                  />
                </label>
                {!editingEventId && (
                  <EventPackageTierPicker
                    tiers={packageTiers}
                    selectedTierKey={selectedPackageTier.tierKey}
                    onSelectTier={handleSelectPackageTier}
                    catalog={medalsCatalog}
                    includedAllocations={includedMedalAllocations}
                    onChangeIncludedAllocations={setIncludedMedalAllocations}
                    extraLcAllocations={extraLcAllocations}
                    onChangeExtraLcAllocations={setExtraLcAllocations}
                    isFounder={isFounder}
                    userLinkCoins={profile.linkCoins}
                  />
                )}
              </div>

              {!isFounder &&
                (!editingEventId ||
                  !myManagedEvents.find((ev) => ev.id === editingEventId)
                    ?.publishFeePaid) && (
                  <div className="space-y-3 pt-2 border-t border-[#222B38]">
                    <FounderPaymentMethodsCard
                      amountUsd={selectedPackageTier.priceUsd}
                      conceptLabel={`${selectedPackageTier.name} · Evento ${eventDurationDraft} días (${profile.gamerTag})`}
                      gamerTag={profile.gamerTag}
                      codUid={profile.codUid}
                      helperText={`Para publicar con ${selectedPackageTier.name} (${getTierPlayersSummary(
                        selectedPackageTier
                      )}, ${selectedPackageTier.includedMedals} medallas incluidas), envía ${formatUsdPrice(
                        selectedPackageTier.priceUsd
                      )} al Fundador y anota tu referencia.`}
                    />

                    <div>
                      <label
                        htmlFor="cz-event-publish-ref"
                        className="block text-xs font-semibold text-[#FDE68A] mb-1"
                      >
                        Referencia de pago al Fundador ({formatUsdPrice(selectedPackageTier.priceUsd)}) *
                      </label>
                      <input
                        id="cz-event-publish-ref"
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
                  type="button"
                  disabled={savingEvent}
                  onClick={() => submitAutonomousEvent('draft')}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1B212D] hover:bg-[#252D3D] disabled:opacity-55 border border-[#64748B]/55 text-xs font-bold text-[#E2E8F0] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Save className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                  <span>
                    {savingEvent ? 'Guardando...' : '💾 Guardar borrador'}
                  </span>
                </button>
                <button
                  type="submit"
                  disabled={savingEvent}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-55 text-xs font-bold text-[#0B0D10] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {savingEvent
                      ? eventCoverFile
                        ? 'Subiendo flyer y publicando...'
                        : 'Publicando...'
                      : '🏆 Publicar evento ahora'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* Lista de Eventos Creados y Administración Directa */}
          {(eventManagerOpen || myManagedEvents.length > 0) && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#FDE68A]">
                  Eventos Creados y Administración ({myManagedEvents.length})
                </h3>
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label="Filtrar eventos por estado"
              >
                {(
                  [
                    {
                      id: 'all',
                      label: 'Todos',
                      count: eventManagerCounts.all,
                    },
                    {
                      id: 'draft',
                      label: 'Borradores',
                      count: eventManagerCounts.draft,
                    },
                    {
                      id: 'pending_review',
                      label: 'En revisión',
                      count: eventManagerCounts.pending_review,
                    },
                    {
                      id: 'approved',
                      label: 'Aprobados',
                      count: eventManagerCounts.approved,
                    },
                    {
                      id: 'rejected',
                      label: 'Rechazados',
                      count: eventManagerCounts.rejected,
                    },
                  ] as const
                ).map((tab) => {
                  const activeTab = eventManagerFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab}
                      onClick={() => {
                        setEventManagerOpen(true);
                        setEventManagerFilter(tab.id);
                      }}
                      className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-xl border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        activeTab
                          ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
                          : 'bg-[#12161F] hover:bg-[#191F2B] border-[#252E3D] text-[#D1D5DB]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-tabular tabular-nums ${
                          activeTab
                            ? 'bg-[#0B0D10]/20 text-[#0B0D10]'
                            : 'bg-[#1D2430] text-[#9CA3AF]'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredManagedEvents.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] text-xs text-[#9CA3AF]">
                  {myManagedEvents.length === 0 ? (
                    <>
                      Aún no has creado competencias. Pulsa{' '}
                      <strong className="text-[#FDE68A]">Crear Evento Aquí</strong>{' '}
                      para organizar un torneo por escuadras o interno de 2, 3 o 4 días directamente en Zona Creadores.
                    </>
                  ) : (
                    <>
                      No hay eventos en esta categoría (
                      <strong className="text-[#FDE68A]">
                        {eventManagerFilter === 'draft'
                          ? 'Borradores'
                          : eventManagerFilter === 'pending_review'
                          ? 'En revisión'
                          : eventManagerFilter === 'approved'
                          ? 'Aprobados'
                          : 'Rechazados'}
                      </strong>
                      ).
                    </>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {filteredManagedEvents.map((ev) => {
                    const isDraftEv = isCreatorEventDraft(ev);
                    const isPendingPay = isCreatorEventPendingPayment(ev);
                    const isPendingReviewEv = isCreatorEventPendingReview(ev);
                    const isApprovedEv = isCreatorEventApproved(ev);
                    const isRejectedEv = isCreatorEventRejected(ev);
                    const isClosedEv = isCreatorEventClosed(ev);
                    const modalityLabel =
                      ev.modality === 'internal'
                        ? 'Solitario / Interno'
                        : 'Por Escuadras';
                    const participantsExpanded =
                      expandedParticipantsEventId === ev.id;
                    const isHighlighted = highlightedEventId === ev.id;
                    const statusBadgeLabel = getCreatorEventStatusLabel(ev);
                    const statusColorClass = isDraftEv
                      ? 'bg-[#1B212D] border-[#64748B]/55 text-[#CBD5E1]'
                      : isPendingReviewEv
                      ? 'bg-[#2B2212] border-[#E2A43B]/55 text-[#FDE68A]'
                      : isApprovedEv
                      ? 'bg-[#15291E] border-emerald-500/50 text-[#6EE7B7]'
                      : isRejectedEv
                      ? 'bg-[#2B1618] border-[#EF4444]/50 text-[#FCA5A5]'
                      : 'bg-[#281517] border-[#EF4444]/40 text-[#FCA5A5]';

                    return (
                      <article
                        key={ev.id}
                        id={`creator-managed-event-${ev.id}`}
                        className={`rounded-xl bg-[#0F1216] border overflow-hidden flex flex-col transition-all ${
                          isHighlighted
                            ? 'border-[#E2A43B] ring-2 ring-[#E2A43B]/40'
                            : isPendingReviewEv
                            ? 'border-[#E2A43B]/45'
                            : 'border-[#252D3A]'
                        }`}
                      >
                        {ev.coverImageUrl && (
                          <div className="bg-[#090B0F] border-b border-[#E2A43B]/30">
                            <img
                              src={ev.coverImageUrl}
                              alt={`Flyer de ${ev.title}`}
                              referrerPolicy="no-referrer"
                              className="w-full max-h-48 object-cover"
                            />
                          </div>
                        )}

                        <div className="p-3 sm:p-4 space-y-3 flex-1 flex flex-col min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                              <span className="px-2 py-0.5 rounded-md bg-[#12263D] border border-[#38BDF8]/45 text-[10px] sm:text-[11px] font-bold text-[#BAE6FD]">
                                {modalityLabel}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-[#1A2029] border border-[#2C3545] text-[10px] sm:text-[11px] font-mono-tabular font-semibold text-[#FDE68A]">
                                {ev.durationDays} días
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${statusColorClass}`}
                              >
                                {statusBadgeLabel}
                              </span>
                              {isClosedEv && isApprovedEv && (
                                <span className="px-2 py-0.5 rounded-md bg-[#281517] border border-[#EF4444]/40 text-[10px] font-bold text-[#FCA5A5]">
                                  Cupos cerrados
                                </span>
                              )}
                            </div>

                            <span className="px-2 py-0.5 rounded-lg bg-[#161C25] border border-[#2B3444] text-[11px] font-mono-tabular font-bold text-[#BAE6FD] inline-flex items-center gap-1 shrink-0">
                              <Users className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                              <span>
                                {ev.participantsCount}
                                {ev.maxParticipants ? ` / ${ev.maxParticipants}` : ''}{' '}
                                inscritos
                              </span>
                            </span>
                          </div>

                          <div className="space-y-1 min-w-0">
                            {isFounder && ev.creatorId !== profile.id && (
                              <p className="text-[11px] font-semibold text-[#7DD3FC] truncate">
                                Organizador: {ev.creatorName}
                              </p>
                            )}
                            <h4 className="text-sm sm:text-base font-bold text-[#F1F3F5] break-words">
                              {ev.title}
                            </h4>
                            {ev.description && (
                              <p className="text-xs text-[#D1D5DB] line-clamp-2 whitespace-pre-line break-words">
                                {ev.description}
                              </p>
                            )}
                          </div>

                          <div className="p-2.5 rounded-lg bg-[#131822] border border-[#232A38] space-y-1 text-xs min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                              <span className="text-[#BAE6FD] inline-flex items-center gap-1 min-w-0">
                                <CalendarClock
                                  className="w-3.5 h-3.5 text-[#38BDF8] shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="truncate">{ev.eventDateLabel}</span>
                              </span>
                              <span className="font-mono-tabular font-bold text-[#6EE7B7] shrink-0">
                                {ev.entryFee}
                              </span>
                            </div>
                            {ev.prizeOrRules && (
                              <p className="text-[#FDE68A] break-words">
                                <strong className="text-[#9CA3AF] font-medium">
                                  Premios:{' '}
                                </strong>
                                {ev.prizeOrRules}
                              </p>
                            )}
                          </div>

                          {isPendingPay && ev.publishPaymentRef && (
                            <div className="p-2.5 rounded-lg bg-[#1D170B] border border-[#E2A43B]/40 text-xs text-[#FDE68A] break-words">
                              Referencia enviada al Fundador (${CREATOR_EVENT_FEE_USD} USD):{' '}
                              <span className="font-mono-tabular font-bold break-all">
                                {ev.publishPaymentRef}
                              </span>
                            </div>
                          )}

                          {/* Controles de moderación del Fundador (Eddyboom28) */}
                          {isFounder && onModerateCreatorEvent && (
                            <div className="p-2.5 rounded-xl bg-[#11151E] border border-[#E2A43B]/35 space-y-2 min-w-0">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE68A]">
                                Moderación Fundador
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={
                                    Boolean(eventActionBusyId) || isApprovedEv
                                  }
                                  onClick={() =>
                                    handleModerateEvent(ev, 'approved')
                                  }
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#15291E] hover:bg-[#1C3829] disabled:opacity-45 border border-emerald-500/50 text-[#6EE7B7] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>
                                    {eventActionBusyId === `${ev.id}-approved`
                                      ? 'Aprobando...'
                                      : '✅ Aprobar'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  disabled={
                                    Boolean(eventActionBusyId) || isPendingReviewEv
                                  }
                                  onClick={() =>
                                    handleModerateEvent(ev, 'pending_review')
                                  }
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#2B2212] hover:bg-[#3A2E17] disabled:opacity-45 border border-[#E2A43B]/50 text-[#FDE68A] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>
                                    {eventActionBusyId ===
                                    `${ev.id}-pending_review`
                                      ? 'Actualizando...'
                                      : '🔍 En revisión'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  disabled={
                                    Boolean(eventActionBusyId) || isRejectedEv
                                  }
                                  onClick={() =>
                                    handleModerateEvent(ev, 'rejected')
                                  }
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#2C1618] hover:bg-[#3D1D20] disabled:opacity-45 border border-[#EF4444]/45 text-[#FCA5A5] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>
                                    {eventActionBusyId === `${ev.id}-rejected`
                                      ? 'Rechazando...'
                                      : '❌ Rechazar'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Botones de gestión directa */}
                          <div className="pt-2 border-t border-[#1D222C] flex flex-wrap items-center gap-1.5 sm:gap-2 mt-auto min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedParticipantsEventId((prev) =>
                                  prev === ev.id ? null : ev.id
                                )
                              }
                              className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                participantsExpanded
                                  ? 'bg-[#12263D] border-[#38BDF8] text-[#BAE6FD]'
                                  : 'bg-[#161C25] hover:bg-[#1E2633] border-[#2B3444] text-[#E5E7EB]'
                              }`}
                            >
                              <span>👥 Ver y Validar Inscritos</span>
                            </button>

                            {onPublishEventToFeed && (
                              <button
                                type="button"
                                disabled={
                                  publishingFeedEventId === ev.id ||
                                  !isApprovedEv
                                }
                                title={
                                  !isApprovedEv
                                    ? 'Solo los eventos Aprobados pueden publicarse en el Feed Principal'
                                    : 'Publicar tarjeta en el Feed Principal (Inicio)'
                                }
                                onClick={() => handlePublishToFeedFromManager(ev)}
                                className="min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#211B10] hover:bg-[#2E2515] disabled:opacity-45 border border-[#E2A43B]/55 text-[11px] sm:text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Megaphone className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
                                <span>
                                  {publishingFeedEventId === ev.id
                                    ? 'Publicando...'
                                    : '📢 Publicar en Inicio'}
                                </span>
                              </button>
                            )}

                            {(isFounder || ev.creatorId === profile.id) && (
                              <button
                                type="button"
                                onClick={() => handleStartEditEvent(ev)}
                                className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  isDraftEv
                                    ? 'bg-[#251E10] hover:bg-[#332915] border-[#E2A43B]/65 text-[#FDE68A]'
                                    : 'bg-[#181E28] hover:bg-[#222A38] border-[#2D3646] text-[#F1F3F5]'
                                }`}
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
                                <span>✏️ Editar</span>
                              </button>
                            )}

                            {isApprovedEv && onToggleCloseCreatorEvent && (
                              <button
                                type="button"
                                disabled={Boolean(eventActionBusyId)}
                                onClick={() => handleToggleCloseEvent(ev)}
                                className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                                  isClosedEv
                                    ? 'bg-[#15291E] hover:bg-[#1B3527] border-emerald-500/45 text-[#6EE7B7]'
                                    : 'bg-[#261D12] hover:bg-[#332617] border-[#E2A43B]/45 text-[#FDE68A]'
                                }`}
                              >
                                {isClosedEv ? (
                                  <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                )}
                                <span>
                                  {eventActionBusyId === `${ev.id}-close`
                                    ? 'Actualizando...'
                                    : isClosedEv
                                    ? 'Reabrir cupos'
                                    : 'Cerrar cupos'}
                                </span>
                              </button>
                            )}

                            {onDeleteCreatorEvent && (
                              confirmDeleteEventId === ev.id ? (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#231214] border border-[#EF4444]/50 sm:ml-auto">
                                  <span className="text-[11px] font-medium text-[#FECACA]">
                                    ¿Eliminar?
                                  </span>
                                  <button
                                    type="button"
                                    disabled={Boolean(eventActionBusyId)}
                                    onClick={() => handleConfirmDeleteEvent(ev)}
                                    className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
                                  >
                                    {eventActionBusyId === `${ev.id}-delete`
                                      ? 'Borrando...'
                                      : 'Sí'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={Boolean(eventActionBusyId)}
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
                                  className="min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#1A1113] hover:bg-[#2C1618] border border-[#EF4444]/40 text-[#F87171] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer sm:ml-auto transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>🗑️ Eliminar</span>
                                </button>
                              )
                            )}
                          </div>

                          {participantsExpanded && (
                            <div className="p-3 rounded-xl bg-[#0B0D11] border border-[#202734] space-y-2.5">
                              <p className="text-xs font-semibold text-[#E5E7EB]">
                                Inscritos y validación de pases ({ev.participantsCount})
                              </p>
                              {ev.participants.length === 0 ? (
                                <p className="text-xs text-[#8B93A1]">
                                  Aún no hay participantes inscritos en este evento.
                                </p>
                              ) : (
                                <div className="space-y-2">
                                  {ev.participants.map((part) => {
                                    const pFeedback =
                                      participantFeedbackById[part.id];
                                    const isPaid = isPaidEventEntry(ev.entryFee);
                                    const statusLabel =
                                      part.paymentStatus === 'confirmed'
                                        ? 'Confirmado'
                                        : part.paymentStatus === 'rejected'
                                        ? 'Rechazado'
                                        : isPaid
                                        ? 'Pago por verificar'
                                        : 'Pendiente';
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
                                              founderFrameStyle={
                                                part.founderFrameStyle
                                              }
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
                                                Código / Ref. de pago:{' '}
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

                                        {onConfirmEventParticipantPayment && (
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
                                              {participantBusyId ===
                                              `${part.id}-confirmed`
                                                ? 'Confirmando...'
                                                : 'Validar pase'}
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
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}



      {/* SUB-PESTAÑA: LOTES Y PAGOS (5, 10 o 15 medallas con 20% OFF + canales claros) */}
      {zoneTab === 'lotes' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#111923] border border-[#38BDF8]/40 space-y-2.5 text-xs">
            <p className="font-bold text-[#7DD3FC] flex items-center gap-2">
              <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Canales de pago y separación de tarifas</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[#D1D5DB]">
              <div className="p-2.5 rounded-xl bg-[#0C1219] border border-[#243242]">
                <p className="font-bold text-[#FDE68A]">Paquetes de Evento (USD)</p>
                <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  Básico ($12.50 · 5 med.), Intermedio ($15.00 · 10 med.) o Élite ($20.00 · 15 med.) se eligen al crear el evento y se guardan aparte de las extras en LC.
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0C1219] border border-[#22C55E]/35">
                <p className="font-bold text-[#6EE7B7]">Lotes Mixtos: Link Coins (-20% OFF)</p>
                <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  Combina cualquiera de las 16 medallas en lotes de 5, 10, 15 o personalizado. Quedan en tu Bolsa de Eventos (solo reparto, NO se acreditan a tu perfil). {isFounder ? 'Privilegio Fundador: 0 LC.' : ''}
                </p>
              </div>
            </div>
          </div>

          {canUploadVideo ? (
            <>
              <CreatorEventLotsPanel
                viewMode="buy"
                profile={profile}
                events={events}
                extraPlayersById={extraPlayersById}
                onReportDeliveryIssue={onReportDeliveryIssue}
              />
              <CreatorMedalBatchesPanel
                profile={profile}
                extraPlayersById={extraPlayersById}
                onLinkCoinsChanged={onLinkCoinsChanged}
                viewMode="batches"
              />
            </>
          ) : (
            <div className="p-4 rounded-2xl bg-[#14171C] border border-[#232832] text-xs text-[#9CA3AF]">
              Esta sección es para Creadores Verificados. Solicita tu verificación en la pestaña <strong className="text-[#F1F3F5]">Guía / Tutorial</strong>.
            </div>
          )}
        </div>
      )}

      {/* SUB-PESTAÑA: SORTEAR / ENTREGAR LOTES (Exclusivo Creadores Verificados y Fundador) */}
      {zoneTab === 'sortear' && canUploadVideo && (
        <CreatorEventLotsPanel
          viewMode="draw"
          profile={profile}
          events={events}
          extraPlayersById={extraPlayersById}
          onGoToBuy={() => switchZoneTab('lotes')}
          onReportDeliveryIssue={onReportDeliveryIssue}
        />
      )}

      {/* SUB-PESTAÑA: PREMIAR GANADORES (Descuento de remaining_qty + registro real de evento y fecha) */}
      {zoneTab === 'premiar' && (
        <div className="space-y-4">
          {canUploadVideo ? (
            <CreatorMedalBatchesPanel
              profile={profile}
              extraPlayersById={extraPlayersById}
              onLinkCoinsChanged={onLinkCoinsChanged}
              viewMode="award"
            />
          ) : (
            <div className="p-4 rounded-2xl bg-[#14171C] border border-[#232832] text-xs text-[#9CA3AF]">
              Solo los Creadores Verificados y el Fundador pueden entregar medallas desde sus lotes activos.
            </div>
          )}
        </div>
      )}

      {/* Sorteos, Torneos y Eventos de la Comunidad */}
      {zoneTab === 'eventos' && (
      <section className="bg-[#14171C] border border-[#E2A43B]/35 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#FACC15]" aria-hidden="true" />
              <span>Eventos, Torneos y Sorteos Activos</span>
              <span className="px-2 py-0.5 rounded-full bg-[#2B2212] border border-[#E2A43B]/45 text-xs font-mono-tabular tabular-nums font-bold text-[#FDE68A]">
                {communityEvents.length}
              </span>
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Dinámicas publicadas por Creadores Verificados y el Fundador. Inscríbete o valida tu pase con tu escuadra o en solitario.
            </p>
          </div>
          {canUploadVideo && (
            <button
              type="button"
              onClick={handleOpenCreateEventHere}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#E2A43B]/45 text-xs font-semibold text-[#FDE68A] cursor-pointer"
            >
              Crear Evento Aquí
            </button>
          )}
        </div>

        {eventsErrorMessage && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
          >
            {eventsErrorMessage}
          </div>
        )}

        {eventsLoading && communityEvents.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
            Cargando eventos y sorteos...
          </div>
        ) : communityEvents.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
            {canUploadVideo
              ? 'Todavía no hay eventos publicados. Pulsa "Crear Evento Aquí" arriba para lanzar tu primer torneo, sorteo o dinámica en Zona Creadores.'
              : 'No hay sorteos, torneos ni dinámicas publicadas en este momento.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {communityEvents.map((ev) => {
              const isOwnEvent = ev.creatorId === profile.id;
              const isPaid = isPaidEventEntry(ev.entryFee);
              const isFull =
                typeof ev.maxParticipants === 'number' &&
                ev.maxParticipants > 0 &&
                ev.participantsCount >= ev.maxParticipants;
              const isJoined = Boolean(ev.isParticipating);
              const myPart = ev.myParticipation;
              const isJoiningThis = joiningEventId === ev.id;
              const cachedPlayer = !isOwnEvent
                ? extraPlayersById[ev.creatorId]
                : undefined;
              const creatorName = isOwnEvent
                ? profile.gamerTag
                : cachedPlayer?.gamerTag || ev.creatorName;
              const creatorAvatar = isOwnEvent
                ? profile.avatarUrl
                : cachedPlayer?.avatarUrl || ev.creatorAvatar;
              const creatorIsFounder = isOwnEvent
                ? isFounder
                : Boolean(cachedPlayer?.isFounder ?? ev.creatorIsFounder);
              const creatorVipExpiresAt = isOwnEvent
                ? profile.vipExpiresAt ?? null
                : cachedPlayer?.vipExpiresAt ?? ev.creatorVipExpiresAt ?? null;
              const creatorIsVip = isOwnEvent
                ? isVipActive(
                    profile.isVip,
                    profile.vipExpiresAt,
                    creatorIsFounder
                  )
                : isVipActive(
                    cachedPlayer?.isVip ?? ev.creatorIsVip,
                    creatorVipExpiresAt,
                    creatorIsFounder
                  );
              const creatorGender = isOwnEvent
                ? profile.gender ?? null
                : cachedPlayer?.gender ?? ev.creatorGender ?? null;
              const creatorFounderFrame = isOwnEvent
                ? profile.founderFrameStyle
                : cachedPlayer?.founderFrameStyle ??
                  ev.creatorFounderFrameStyle;
              const actionPlayer: OtherPlayerProfile | null = isOwnEvent
                ? null
                : cachedPlayer ?? {
                    id: ev.creatorId,
                    gamerTag: creatorName,
                    codUid: '',
                    role: 'Flex',
                    gender: creatorGender,
                    statusText: 'Creador Verificado en COD LINK',
                    avatarUrl: creatorAvatar,
                    equippedRankId: ev.creatorRankId,
                    unlockedRankIds: [],
                    isVip: creatorIsVip,
                    vipExpiresAt: creatorVipExpiresAt,
                    isFounder: creatorIsFounder,
                    isVerifiedCreator: ev.creatorIsVerifiedCreator,
                    founderFrameStyle: creatorFounderFrame,
                    friendsList: [],
                    receivedGifts: [],
                    privacy: {
                      badges: 'todos',
                      rank: 'todos',
                      friends: 'todos',
                      wall: 'todos',
                      gifts: 'todos',
                      contactMode: 'publico',
                    },
                  };

              const modalityMeta =
                ev.modality === 'internal'
                  ? {
                      label: 'Interno',
                      pillClass:
                        'bg-[#1C1630] border-[#A78BFA]/50 text-[#DDD6FE]',
                      icon: <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />,
                    }
                  : {
                      label: 'Por Escuadras',
                      pillClass:
                        'bg-[#0F233A] border-[#38BDF8]/50 text-[#BAE6FD]',
                      icon: <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />,
                    };

              return (
                <article
                  key={ev.id}
                  id={`creator-event-${ev.id}`}
                  className={`p-4 rounded-xl bg-[#0E1116] border space-y-3 transition-all ${
                    highlightedEventId === ev.id
                      ? 'border-[#E2A43B] ring-2 ring-[#E2A43B]/45 shadow-[0_0_24px_rgba(226,164,59,0.2)]'
                      : 'border-[#2A303D]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${modalityMeta.pillClass}`}
                      >
                        {modalityMeta.icon}
                        <span>{modalityMeta.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#1A2029] border border-[#2C3545] text-[11px] font-mono-tabular font-semibold text-[#FDE68A]">
                        {ev.durationDays} días
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#161B23] border border-[#283140] text-[10px] font-semibold text-[#CBD5E1] font-mono-tabular tabular-nums">
                        <Users className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                        {ev.participantsCount}
                        {ev.maxParticipants ? ` / ${ev.maxParticipants}` : ''}
                      </span>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#15291E] border border-emerald-500/45 text-[10px] font-bold text-[#6EE7B7]">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        Activo
                      </span>
                    </div>
                  </div>

                  {ev.coverImageUrl && (
                    <div className="rounded-xl overflow-hidden border border-[#E2A43B]/35 bg-[#090B0F]">
                      <img
                        src={ev.coverImageUrl}
                        alt={`Flyer de ${ev.title}`}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-48 object-cover"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <h3 className="text-sm sm:text-base font-bold text-[#F1F3F5]">
                      {ev.title}
                    </h3>
                    {ev.description && (
                      <p className="text-xs text-[#D1D5DB] leading-relaxed whitespace-pre-line">
                        {ev.description}
                      </p>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-[#131822] border border-[#232A38] space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#CBD5E1]">
                        <strong className="text-[#9CA3AF] font-medium">
                          Inscripción:{' '}
                        </strong>
                        <span className="font-mono-tabular font-bold text-[#6EE7B7]">
                          {ev.entryFee}
                        </span>
                      </span>
                      {isPaid && ev.creatorPayoutInfo && (
                        <span className="text-[11px] text-[#7DD3FC]">
                          Cobro directo del organizador
                        </span>
                      )}
                    </div>
                    {ev.prizeOrRules && (
                      <p className="text-[#FDE68A]">
                        <span className="font-semibold text-[#9CA3AF]">
                          Premios:{' '}
                        </span>
                        {ev.prizeOrRules}
                      </p>
                    )}
                    <p className="text-[#BAE6FD] flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                      <span>{ev.eventDateLabel}</span>
                    </p>
                  </div>

                  {isJoined && myPart && (
                    <div
                      className={`p-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        myPart.paymentStatus === 'confirmed'
                          ? 'bg-[#13251B] border-emerald-500/45 text-[#6EE7B7]'
                          : myPart.paymentStatus === 'rejected'
                          ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                          : 'bg-[#241C0F] border-[#E2A43B]/45 text-[#FDE68A]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        {myPart.paymentStatus === 'confirmed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="font-semibold">
                          {myPart.paymentStatus === 'confirmed'
                            ? 'Inscripción confirmada'
                            : myPart.paymentStatus === 'rejected'
                            ? 'Pago rechazado por el organizador'
                            : 'Pago enviado · Esperando confirmación del organizador'}
                        </span>
                      </div>
                      {myPart.squadName && (
                        <span className="text-[11px] font-mono-tabular">
                          Escuadra: {myPart.squadName}
                        </span>
                      )}
                    </div>
                  )}

                  {onToggleJoinEvent && (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        disabled={isJoiningThis || (isFull && !isJoined)}
                        onClick={() => handleToggleJoin(ev)}
                        className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                          isJoined
                            ? 'bg-[#18202A] hover:bg-[#232B38] border-[#334155] text-[#E5E7EB] cursor-pointer'
                            : isFull
                            ? 'bg-[#171A21] border-[#292F3B] text-[#6B7280] cursor-not-allowed'
                            : 'bg-gradient-to-r from-[#0284C7] to-[#2563EB] hover:brightness-110 border-[#38BDF8]/60 text-white cursor-pointer'
                        } disabled:opacity-70`}
                      >
                        {isJoiningThis ? (
                          <span>Procesando inscripción...</span>
                        ) : isJoined ? (
                          <span>Cancelar inscripción</span>
                        ) : isFull ? (
                          <span>Cupos completos</span>
                        ) : (
                          <>
                            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Inscribirse en el evento</span>
                          </>
                        )}
                      </button>

                      {eventActionFeedback?.eventId === ev.id && (
                        <p
                          role="status"
                          className={`text-[11px] font-medium ${
                            eventActionFeedback.ok
                              ? 'text-emerald-300'
                              : 'text-rose-300'
                          }`}
                        >
                          {eventActionFeedback.message}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#1D222C] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          openPhotoViewer({
                            imageUrl: creatorAvatar,
                            gamerTag: creatorName,
                            role: actionPlayer?.role,
                            isVip: creatorIsVip,
                            isFounder: creatorIsFounder,
                            isVerifiedCreator: Boolean(
                              ev.creatorIsVerifiedCreator
                            ),
                            gender: creatorGender,
                          })
                        }
                        aria-label={`Ver foto de ${creatorName}`}
                        className="shrink-0 rounded-xl cursor-zoom-in"
                      >
                        <OperatorAvatar
                          src={creatorAvatar}
                          alt={creatorName}
                          isVip={creatorIsVip}
                          vipExpiresAt={creatorVipExpiresAt}
                          isFounder={creatorIsFounder}
                          founderFrameStyle={creatorFounderFrame}
                          gender={creatorGender}
                          size="sm"
                        />
                      </button>
                      <button
                        type="button"
                        disabled={!actionPlayer}
                        onClick={() =>
                          actionPlayer && onVisitPlayer(actionPlayer)
                        }
                        className={`min-w-0 text-left ${
                          actionPlayer ? 'cursor-pointer group' : 'cursor-default'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[#F1F3F5] group-hover:text-[#38BDF8] truncate">
                            {creatorName}
                          </span>
                          {ev.creatorIsVerifiedCreator && (
                            <VerifiedCreatorBadge size="xs" compact />
                          )}
                        </div>
                      </button>
                    </div>

                    {actionPlayer && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenPrivateChat(actionPlayer)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#161B23] hover:bg-[#1E2530] border border-[#2A3240] text-[11px] font-semibold text-[#D1D5DB] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                          <span>Chat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenSendGift(actionPlayer)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1D1912] hover:bg-[#292216] border border-[#E2A43B]/45 text-[11px] font-semibold text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Gift className="w-3 h-3" aria-hidden="true" />
                          <span>Regalar</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Feed de Videos y Clips (Dentro de Guía / Tutorial) */}
      {zoneTab === 'guia' && (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
            <Film className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
            <span>
              {selectedCreatorId
                ? `Videos de ${
                    featuredCreators.find((c) => c.id === selectedCreatorId)
                      ?.gamerTag || 'Creador'
                  }`
                : 'Videos y Clips Recientes'}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#181D26] border border-[#28303E] text-xs font-mono-tabular text-[#D1D5DB]">
              {filteredVideos.length}
            </span>
          </h2>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
          >
            {errorMessage}
          </div>
        )}

        {loading && filteredVideos.length === 0 ? (
          <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-8 text-center text-xs text-[#9CA3AF]">
            Cargando videos de Zona Creadores...
          </div>
        ) : filteredVideos.length === 0 ? (
          <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-8 text-center space-y-2">
            <Video className="w-8 h-8 text-[#38BDF8]/70 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#F1F3F5]">
              Aún no hay videos publicados aquí
            </p>
            <p className="text-xs text-[#9CA3AF]">
              {canUploadVideo
                ? 'Usa el botón "Subir Video" arriba para publicar tu primer clip o enlace.'
                : 'Cuando los Creadores Verificados publiquen sus clips o enlaces, aparecerán aquí para toda la comunidad.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredVideos.map((video) => {
              const isOwnVideo = video.creatorId === profile.id;
              const cachedPlayer = !isOwnVideo
                ? extraPlayersById[video.creatorId]
                : undefined;
              const creatorRank = getRankById(
                isOwnVideo
                  ? profile.equippedRankId
                  : cachedPlayer?.equippedRankId || video.creatorRankId
              );
              const creatorName = isOwnVideo
                ? profile.gamerTag
                : cachedPlayer?.gamerTag || video.creatorName;
              const creatorAvatar = isOwnVideo
                ? profile.avatarUrl
                : cachedPlayer?.avatarUrl || video.creatorAvatar;
              const creatorIsFounder = isOwnVideo
                ? isFounder
                : Boolean(cachedPlayer?.isFounder ?? video.creatorIsFounder);
              const creatorVipExpiresAt = isOwnVideo
                ? profile.vipExpiresAt ?? null
                : cachedPlayer?.vipExpiresAt ?? video.creatorVipExpiresAt ?? null;
              const creatorIsVip = isOwnVideo
                ? isVipActive(
                    profile.isVip,
                    profile.vipExpiresAt,
                    creatorIsFounder
                  )
                : isVipActive(
                    cachedPlayer?.isVip ?? video.creatorIsVip,
                    creatorVipExpiresAt,
                    creatorIsFounder
                  );
              const creatorGender = isOwnVideo
                ? profile.gender ?? null
                : cachedPlayer?.gender ?? video.creatorGender ?? null;
              const creatorFounderFrame = isOwnVideo
                ? profile.founderFrameStyle
                : cachedPlayer?.founderFrameStyle ??
                  video.creatorFounderFrameStyle;
              const creatorPlayerForActions: OtherPlayerProfile | null =
                isOwnVideo
                  ? null
                  : cachedPlayer ?? {
                      id: video.creatorId,
                      gamerTag: creatorName,
                      codUid: '',
                      role: 'Flex',
                      gender: creatorGender,
                      statusText: 'Creador Verificado en COD LINK',
                      avatarUrl: creatorAvatar,
                      equippedRankId: creatorRank.id,
                      unlockedRankIds: [],
                      isVip: creatorIsVip,
                      vipExpiresAt: creatorVipExpiresAt,
                      isFounder: creatorIsFounder,
                      isVerifiedCreator: video.creatorIsVerifiedCreator,
                      founderFrameStyle: creatorFounderFrame,
                      friendsList: [],
                      receivedGifts: [],
                      privacy: {
                        badges: 'todos',
                        rank: 'todos',
                        friends: 'todos',
                        wall: 'todos',
                        gifts: 'todos',
                        contactMode: 'publico',
                      },
                    };

              const playerInfo = resolveCreatorVideoPlayer(
                video.videoUrl,
                video.sourceType
              );
              const canDelete = isOwnVideo || isFounder;

              return (
                <article
                  key={video.id}
                  className="bg-[#14171C] border border-[#232A36] rounded-2xl overflow-hidden"
                >
                  {/* Cabecera del creador */}
                  <div className="p-4 sm:p-5 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          openPhotoViewer({
                            imageUrl: creatorAvatar,
                            gamerTag: creatorName,
                            role: creatorPlayerForActions?.role,
                            isVip: creatorIsVip,
                            isFounder: creatorIsFounder,
                            isVerifiedCreator: Boolean(
                              video.creatorIsVerifiedCreator
                            ),
                            gender: creatorGender,
                          })
                        }
                        aria-label={`Ver foto de ${creatorName}`}
                        className="shrink-0 rounded-xl cursor-zoom-in"
                      >
                        <OperatorAvatar
                          src={creatorAvatar}
                          alt={creatorName}
                          isVip={creatorIsVip}
                          vipExpiresAt={creatorVipExpiresAt}
                          isFounder={creatorIsFounder}
                          founderFrameStyle={creatorFounderFrame}
                          gender={creatorGender}
                          size="md"
                        />
                      </button>
                      <button
                        type="button"
                        disabled={!creatorPlayerForActions}
                        onClick={() =>
                          creatorPlayerForActions &&
                          onVisitPlayer(creatorPlayerForActions)
                        }
                        className={`min-w-0 text-left ${
                          creatorPlayerForActions
                            ? 'cursor-pointer group'
                            : 'cursor-default'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-[#F1F3F5] group-hover:text-[#38BDF8] transition-colors truncate">
                            {creatorName}
                          </span>
                          <RankEmblem rank={creatorRank} size="xs" />
                          {creatorIsFounder && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                              <Award className="w-3 h-3" aria-hidden="true" />
                              {FOUNDER_BADGE_LABEL}
                            </span>
                          )}
                          {video.creatorIsVerifiedCreator && (
                            <VerifiedCreatorBadge size="xs" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#8B93A1]">
                          {video.createdAtLabel} ·{' '}
                          <span className="text-[#7DD3FC]">
                            {playerInfo.providerLabel}
                          </span>
                        </p>
                      </button>
                    </div>

                    {canDelete && (
                      <div className="shrink-0">
                        {confirmDeleteVideoId === video.id ? (
                          <div className="inline-flex items-center gap-1.5 p-1 rounded-lg bg-[#231214] border border-[#EF4444]/50">
                            <button
                              type="button"
                              disabled={deletingVideoId === video.id}
                              onClick={() => handleConfirmDelete(video)}
                              className="min-h-[28px] px-2.5 py-0.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold cursor-pointer"
                            >
                              {deletingVideoId === video.id
                                ? 'Borrando...'
                                : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteVideoId(null)}
                              className="min-h-[28px] px-2 py-0.5 rounded bg-[#181C24] text-[#D1D5DB] text-[11px] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteVideoId(video.id)}
                            aria-label="Eliminar video"
                            title="Eliminar video"
                            className="min-w-[36px] min-h-[36px] rounded-lg bg-[#1A1316] hover:bg-[#2C1618] border border-[#3B2024] text-[#FCA5A5] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Título y descripción */}
                  <div className="px-4 sm:px-5 pb-3 space-y-1">
                    <h3 className="text-base sm:text-lg font-bold text-[#F1F3F5]">
                      {video.title}
                    </h3>
                    {video.description && (
                      <p className="text-xs sm:text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line">
                        {video.description}
                      </p>
                    )}
                  </div>

                  {/* Reproductor embebido o nativo */}
                  <div className="border-y border-[#202631] bg-[#080A0D]">
                    {playerInfo.kind === 'video' ? (
                      <video
                        controls
                        playsInline
                        preload="metadata"
                        src={playerInfo.streamUrl}
                        className="w-full max-h-[440px] bg-black"
                      />
                    ) : playerInfo.kind === 'iframe' ? (
                      <div className="relative w-full aspect-video bg-black">
                        <iframe
                          src={playerInfo.embedUrl}
                          title={video.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="absolute inset-0 w-full h-full border-0"
                        />
                      </div>
                    ) : (
                      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#0E1520] to-[#12161E]">
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-bold text-[#7DD3FC]">
                            {playerInfo.providerLabel}
                          </p>
                          <p className="text-xs text-[#9CA3AF] truncate">
                            {playerInfo.externalUrl}
                          </p>
                        </div>
                        <a
                          href={playerInfo.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ver video completo</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Barra de apoyo y regalos */}
                  <div className="px-4 sm:px-5 py-3 bg-[#101318] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleSupportVideo(video)}
                        aria-pressed={video.supportedByCurrentUser}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                          video.supportedByCurrentUser
                            ? 'bg-gradient-to-r from-orange-500/25 to-amber-500/20 border-orange-400/65 text-orange-300 shadow-[0_0_12px_rgba(249,115,22,0.25)]'
                            : 'bg-[#161A21] border-[#262C37] text-[#CBD5E1] hover:bg-[#1E242E] hover:text-orange-300'
                        }`}
                      >
                        <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Apoyar</span>
                        <span className="font-mono-tabular tabular-nums">
                          {video.supportsCount}
                        </span>
                      </button>

                      {creatorPlayerForActions && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPrivateChat(creatorPlayerForActions)
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#161A21] hover:bg-[#1E242E] border border-[#262C37] text-xs font-semibold text-[#D1D5DB] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <MessageCircle
                            className="w-3.5 h-3.5 text-[#38BDF8]"
                            aria-hidden="true"
                          />
                          <span>Mensaje</span>
                        </button>
                      )}
                    </div>

                    {creatorPlayerForActions && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenSendGift(creatorPlayerForActions)
                        }
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1D1912] hover:bg-[#292216] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Enviar Regalo</span>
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

      {registerModalEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Inscripción al evento"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitRegistrationModal}
            className="w-full max-w-md bg-[#14171C] border border-[#38BDF8]/45 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#7DD3FC]">
                  {registerModalEvent.modality === 'squads'
                    ? 'Inscripción por Escuadras'
                    : 'Inscripción Individual'}{' '}
                  · {registerModalEvent.durationDays} días
                </p>
                <h3 className="text-base font-bold text-[#F1F3F5] truncate">
                  {registerModalEvent.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRegisterModalEvent(null)}
                aria-label="Cerrar"
                className="w-9 h-9 rounded-lg bg-[#1A2029] hover:bg-[#232B37] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isPaidEventEntry(registerModalEvent.entryFee) && (
              <div className="p-3.5 rounded-xl bg-[#0D131C] border border-[#E2A43B]/45 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                    Pago directo al organizador
                  </span>
                  <span className="text-xs font-mono-tabular font-bold text-[#6EE7B7]">
                    {registerModalEvent.entryFee}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-[#121924] border border-[#232E40] space-y-1 text-xs">
                  <p className="text-[#9CA3AF]">
                    Método:{' '}
                    <strong className="text-[#F1F3F5]">
                      {registerModalEvent.creatorPaymentMethod ||
                        'Acordar con el organizador'}
                    </strong>
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[#BAE6FD] break-all font-medium">
                      {registerModalEvent.creatorPayoutInfo ||
                        'Contacta al organizador por chat privado para recibir su cuenta.'}
                    </p>
                    {registerModalEvent.creatorPayoutInfo && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard
                            ?.writeText(registerModalEvent.creatorPayoutInfo || '')
                            .catch(() => {});
                          setCopiedOrganizerPayout(true);
                          window.setTimeout(
                            () => setCopiedOrganizerPayout(false),
                            1800
                          );
                        }}
                        className="min-h-[30px] px-2.5 py-1 rounded-md bg-[#1A2332] hover:bg-[#222E42] border border-[#32425A] text-[11px] font-semibold text-[#E5E7EB] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedOrganizerPayout ? (
                          <Check className="w-3 h-3 text-[#6EE7B7]" />
                        ) : (
                          <Copy className="w-3 h-3 text-[#38BDF8]" />
                        )}
                        <span>{copiedOrganizerPayout ? 'Copiado' : 'Copiar'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {registerModalEvent.modality === 'squads' && (
              <div>
                <label
                  htmlFor="event-reg-squad"
                  className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                >
                  Nombre de tu escuadra *
                </label>
                <input
                  id="event-reg-squad"
                  type="text"
                  maxLength={60}
                  value={regSquadName}
                  onChange={(e) => setRegSquadName(e.target.value)}
                  placeholder="Ej. Shadow Squad LATAM"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            )}

            {isPaidEventEntry(registerModalEvent.entryFee) && (
              <div>
                <label
                  htmlFor="event-reg-payment-ref"
                  className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                >
                  Referencia o comprobante de pago al organizador *
                </label>
                <input
                  id="event-reg-payment-ref"
                  type="text"
                  maxLength={120}
                  value={regPaymentRef}
                  onChange={(e) => setRegPaymentRef(e.target.value)}
                  placeholder="Ej. PayPal ID / Binance # / Captura ref..."
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                />
              </div>
            )}

            {regModalError && (
              <p
                role="alert"
                className="p-2.5 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
              >
                {regModalError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRegisterModalEvent(null)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1A2029] hover:bg-[#232B37] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={joiningEventId === registerModalEvent.id}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-55 text-[#0B0D10] text-xs font-bold cursor-pointer"
              >
                {joiningEventId === registerModalEvent.id
                  ? 'Enviando...'
                  : 'Enviar inscripción'}
              </button>
            </div>
          </form>
        </div>
      )}

      {pendingActivationTarget && isFounder && (
        <CreatorActivationConfirmModal
          open
          target={{
            id: pendingActivationTarget.id,
            gamerTag: pendingActivationTarget.gamerTag,
            avatarUrl: pendingActivationTarget.avatarUrl,
            role: pendingActivationTarget.role,
            codUid: pendingActivationTarget.codUid,
            isVip: pendingActivationTarget.isVip,
            vipExpiresAt: pendingActivationTarget.vipExpiresAt,
            gender: pendingActivationTarget.gender,
            creatorStatus: pendingActivationTarget.creatorStatus,
            creatorPlatform: pendingActivationTarget.creatorPlatform,
            creatorDisplayName: pendingActivationTarget.creatorDisplayName,
            creatorPaymentRef: pendingActivationTarget.creatorPaymentRef,
            creatorFeePaid: pendingActivationTarget.creatorFeePaid,
          }}
          busy={Boolean(pendingReviewBusyId)}
          errorMessage={pendingActivationError || null}
          onConfirm={async (origin) => {
            const ok = await handleFounderPendingDecision(
              pendingActivationTarget,
              'approved',
              origin
            );
            if (ok) {
              setPendingActivationTarget(null);
              setPendingActivationError('');
            }
          }}
          onCancel={() => {
            if (!pendingReviewBusyId) {
              setPendingActivationTarget(null);
              setPendingActivationError('');
            }
          }}
        />
      )}
      <ActionConfirmModal
        open={confirmEventPublishOpen}
        title="Confirmar publicación de evento"
        itemName={`${eventTitleDraft.trim() || 'Evento'} (${
          eventModalityDraft === 'squads' ? 'Por Escuadras' : 'Interno / Solitario'
        })`}
        recipientName={`${selectedPackageTier.name} · Máx. ${selectedPackageTier.maxPlayers} jugadores`}
        description={`Duración: ${eventDurationDraft} días · Tipo: ${
          eventModalityDraft === 'squads'
            ? eventTypeDraft === 'torneo'
              ? 'Torneo de escuadras'
              : 'Evento de escuadras'
            : eventTypeDraft === 'sorteo'
            ? 'Sorteo comunitario'
            : 'Dinámica interna'
        }.`}
        costLabel={
          isFounder
            ? `$0.00 USD (Fundador)${
                extraLcTotalQty > 0 ? ' + 0 LC extras' : ''
              }`
            : `${formatUsdPrice(selectedPackageTier.priceUsd)}${
                extraLcTotalQty > 0
                  ? ` + ${extraLcTotalCost.toLocaleString('es-ES')} LC extras`
                  : ''
              }`
        }
        isFreeFounder={isFounder}
        detailsSlot={
          !editingEventId ? (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-[#0B0E14] border border-[#E2A43B]/40 p-3 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE68A]">
                  Medallas incluidas en {selectedPackageTier.name} ({assignedIncludedQty})
                </p>
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  {includedAllocationEntries.map((entry) => (
                    <div
                      key={`cfm-inc-${entry.medal.slug}`}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <TacticalMedalArtwork medal={entry.medal} size="xs" />
                        <span className="font-semibold text-[#F1F3F5] truncate">
                          {entry.qty}× {entry.medal.name}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-[#6EE7B7] shrink-0">
                        Incluida
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {extraLcEntries.length > 0 && (
                <div className="rounded-xl bg-[#110D19] border border-[#A855F7]/45 p-3 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#E9D5FF]">
                    Medallas extra con LC ({extraLcTotalQty} · registro separado lc_extra)
                  </p>
                  <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                    {extraLcEntries.map((entry) => (
                      <div
                        key={`cfm-ext-${entry.medal.slug}`}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <TacticalMedalArtwork medal={entry.medal} size="xs" />
                          <span className="font-semibold text-[#F1F3F5] truncate">
                            {entry.qty}× {entry.medal.name}
                          </span>
                        </div>
                        <span className="font-mono-tabular font-bold text-[#C084FC] shrink-0">
                          {isFounder
                            ? '0 LC'
                            : `${entry.totalLc.toLocaleString('es-ES')} LC`}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-1.5 border-t border-[#2D2140] flex items-center justify-between text-xs">
                    <span className="text-[#CBD5E1]">Total extras en LC</span>
                    <span className="font-mono-tabular font-extrabold text-[#E9D5FF]">
                      {isFounder
                        ? '0 LC (Fundador)'
                        : `${extraLcTotalCost.toLocaleString('es-ES')} LC`}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : undefined
        }
        warningText={EVENT_PACKAGE_NO_SELF_CREDIT_NOTICE}
        confirmLabel="Confirmar"
        cancelLabel="Cancelar"
        busy={savingEvent}
        busyLabel="Publicando evento..."
        accent="amber"
        onCancel={() => {
          if (!savingEvent) setConfirmEventPublishOpen(false);
        }}
        onConfirm={async () => {
          await submitAutonomousEvent('publish');
        }}
      />
    </div>
  );
};
