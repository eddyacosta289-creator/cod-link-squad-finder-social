import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Ban,
  BarChart3,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Crown,
  Flag,
  Gift,
  History,
  LifeBuoy,
  Lock,
  MessageCircle,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  TrendingUp,
  Trophy,
  Users,
  Video,
  Wallet,
  XCircle,
} from 'lucide-react';
import { ALL_GIFTS_CATALOG } from '../data/gifts';
import {
  CREATOR_ACTIVATION_ORIGIN_LABELS,
  CreatorActivationOrigin,
  clearCreatorRequestAsFounder,
  deleteCreatorEventAsFounder,
  fetchAllCreatorRequestsForFounder,
  fetchCreatorEventsFromSupabase,
  getCreatorEventStatusLabel,
  isCreatorEventActive,
  isCreatorEventApproved,
  isCreatorEventClosed,
  isCreatorEventDraft,
  isCreatorEventPendingPayment,
  isCreatorEventPendingReview,
  isCreatorEventRejected,
  reviewCreatorRequestAsFounder,
  searchProfilesForCreatorBadgeAsFounder,
  setUserVerifiedCreatorStatusAsFounder,
  subscribeToCreatorEvents,
  updateCreatorEventStatusAsFounder,
} from '../services/creatorService';
import { fetchFounderPanelMetrics } from '../services/founderPanelService';
import { PrivateReceiptImage } from './PrivateReceiptImage';
import {
  formatGiftDisplayName,
  getCompleteStorageGiftsCatalog,
} from '../services/giftStorageService';
import { sendNotificationToRecipientsInSupabase } from '../services/tacticalSquadService';
import {
  cleanupExpiredFounderOperationalRecords,
  fetchFounderPurchaseRequestsSnapshot,
  subscribeToPurchaseRequests,
} from '../services/purchaseRequestsService';
import {
  FOUNDER_RETENTION_DAYS,
  isPurchaseRequestActiveInFounderPanel,
  isWithinFounderRetention,
} from '../utils/founderRetention';
import {
  FounderVipSource,
  founderSetBan,
  founderSetVip,
} from '../services/founderModerationService';
import { FounderEventPackageTiersCard } from './FounderEventPackageTiersCard';
import {
  ModerationAuditLogRecord,
  UserReportRecord,
  fetchModerationAuditLogForFounder,
  fetchUserReportsForFounder,
  formatReportContextLabel,
  updateUserReportStatusAsFounder,
} from '../services/moderationReportsService';
import { ReportsListSkeleton } from './TacticalSkeletons';
import { formatSafeModerationError } from '../utils/moderationGuard';
import {
  CREATOR_ACTIVATION_PRICE_USD,
  CREATOR_EVENT_FEE_USD,
  FOUNDER_EMAIL,
  FOUNDER_GAMER_TAG,
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import {
  CreatorEventRecord,
  FounderCreatorAccountRecord,
  FounderFrameStyle,
  FounderPanelMetrics,
  OtherPlayerProfile,
  PurchaseRequestRecord,
  UserProfile,
} from '../types/codlink';
import { ActionConfirmModal } from './ActionConfirmModal';
import { CreatorActivationConfirmModal } from './CreatorActivationConfirmModal';
import {
  FounderBanConfirmModal,
  FounderBanTarget,
} from './FounderBanConfirmModal';
import {
  FounderDirectoryModal,
  FounderDirectoryMode,
} from './FounderDirectoryModal';
import { FounderMedalsTabPanel } from './FounderMedalsTabPanel';
import {
  FounderVipControlModal,
  FounderVipControlMode,
  FounderVipControlTarget,
} from './FounderVipControlModal';
import { GiftArtwork } from './GiftArtwork';
import { OperatorAvatar } from './OperatorAvatar';
import { SocialShortcutChips } from './SocialShortcutChips';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';
import { FounderGiftBundleCard } from './FounderGiftBundleCard';
import { FounderCommunityPanel } from './FounderCommunityPanel';
import { FounderSupportTabPanel } from './FounderSupportTabPanel';
import { hasLimitedSupportRole } from '../services/supportTicketsService';
import { ChatImageLightbox } from './VoiceChatControls';

interface FounderPanelViewProps {
  profile: UserProfile;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  purchaseRequests?: PurchaseRequestRecord[];
  creatorEvents?: CreatorEventRecord[];
  onApprovePurchaseRequest?: (
    req: PurchaseRequestRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onMarkPurchasePending?: (
    req: PurchaseRequestRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onCancelPurchaseRequest?: (
    req: PurchaseRequestRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onDeletePurchaseRequest?: (
    req: PurchaseRequestRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onRefreshPurchaseRequests?: () => Promise<void>;
  onApproveCreatorEvent?: (
    ev: CreatorEventRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onRejectCreatorEvent?: (
    ev: CreatorEventRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onDeleteCreatorEvent?: (
    ev: CreatorEventRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onRefreshCreatorEvents?: () => Promise<void>;
  onCreatorVerificationChanged?: () => Promise<void> | void;
  onFounderVipUpdated?: (
    userId: string,
    isVip: boolean,
    vipExpiresAt: string | null
  ) => void;
  onFounderBanUpdated?: (
    userId: string,
    isBanned: boolean,
    banReason: string | null,
    bannedAt: string | null
  ) => void;
  onModerationFeedChanged?: () => Promise<void> | void;
  onOpenPrivateChat?: (player: OtherPlayerProfile) => void;
  onOpenSendGift?: (player: OtherPlayerProfile) => void;
  onVisitPlayer?: (player: OtherPlayerProfile) => void;
  onUpdateProfile?: (next: UserProfile) => void;
  onOwnLinkCoinsChanged?: (newBalance: number) => void;
  onBackToFeed?: () => void;
}

export const FounderPanelView: React.FC<FounderPanelViewProps> = ({
  profile,
  extraPlayersById = {},
  purchaseRequests = [],
  creatorEvents = [],
  onApprovePurchaseRequest,
  onMarkPurchasePending,
  onCancelPurchaseRequest,
  onDeletePurchaseRequest,
  onRefreshPurchaseRequests,
  onApproveCreatorEvent,
  onRejectCreatorEvent,
  onDeleteCreatorEvent,
  onRefreshCreatorEvents,
  onCreatorVerificationChanged,
  onFounderVipUpdated,
  onFounderBanUpdated,
  onModerationFeedChanged,
  onOpenPrivateChat,
  onOpenSendGift,
  onVisitPlayer,
  onUpdateProfile,
  onOwnLinkCoinsChanged,
  onBackToFeed,
}) => {
  const isStrictFounder = isStrictFounderAccount(profile);
  const canAccessSupport = hasLimitedSupportRole(profile);
  const [founderSectionTab, setFounderSectionTab] = useState<
    'finanzas' | 'vip' | 'medallas' | 'comunidad' | 'soporte'
  >(isStrictFounder ? 'finanzas' : 'soporte');
  const [directoryModalMode, setDirectoryModalMode] =
    useState<FounderDirectoryMode | null>(null);
  const [vipListFilter, setVipListFilter] = useState<
    'todos' | 'activos' | 'regalados' | 'expirados'
  >('todos');
  const [frameSavedHint, setFrameSavedHint] = useState(false);
  const topGiftsSectionRef = useRef<HTMLElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [metrics, setMetrics] = useState<FounderPanelMetrics | null>(null);
  const [requestCategoryTab, setRequestCategoryTab] = useState<
    'link_coins' | 'vip' | 'creator_lots' | 'creator'
  >('link_coins');
  const [purchaseFilter, setPurchaseFilter] = useState<
    'pendientes' | 'aprobadas' | 'canceladas' | 'todas'
  >('pendientes');
  const [expandedRequestIds, setExpandedRequestIds] = useState<
    Record<string, boolean>
  >({});
  const [expandedReceiptUrl, setExpandedReceiptUrl] = useState<string | null>(
    null
  );
  const [purchaseBusyId, setPurchaseBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteCreatorId, setConfirmDeleteCreatorId] = useState<
    string | null
  >(null);
  const [purchaseActionMsgById, setPurchaseActionMsgById] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});
  const requestsCenterRef = useRef<HTMLDivElement | null>(null);
  const [directRequests, setDirectRequests] = useState<PurchaseRequestRecord[]>(
    purchaseRequests
  );
  const [hasDirectSnapshot, setHasDirectSnapshot] = useState(false);
  const [directPendingCount, setDirectPendingCount] = useState<number>(() =>
    purchaseRequests.filter((r) => r.status === 'pendiente').length
  );
  const [refreshingPurchases, setRefreshingPurchases] = useState(false);
  const [purchasesErrorMsg, setPurchasesErrorMsg] = useState('');
  const [creatorRequests, setCreatorRequests] = useState<
    FounderCreatorAccountRecord[]
  >([]);
  const [loadingCreatorRequests, setLoadingCreatorRequests] = useState(false);
  const [creatorRequestsErrorMsg, setCreatorRequestsErrorMsg] = useState('');
  const [creatorRequestBusyId, setCreatorRequestBusyId] = useState<string | null>(
    null
  );
  const [creatorRequestFeedbackById, setCreatorRequestFeedbackById] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});
  const [archivedTestIds, setArchivedTestIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('codlink_archived_test_records_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : [];
    } catch {
      return [];
    }
  });
  const [testResetStep, setTestResetStep] = useState<0 | 1 | 2>(0);
  const [testResetFeedback, setTestResetFeedback] = useState('');
  const [retentionBusy, setRetentionBusy] = useState(false);

  const [manualSearchQuery, setManualSearchQuery] = useState('');
  const [manualSearchResults, setManualSearchResults] = useState<
    FounderCreatorAccountRecord[]
  >([]);
  const [searchingManualCreators, setSearchingManualCreators] = useState(false);
  const [manualSearchError, setManualSearchError] = useState('');
  const [manualSearchExecuted, setManualSearchExecuted] = useState(false);
  const [creatorBusyUserId, setCreatorBusyUserId] = useState<string | null>(
    null
  );
  const [creatorActionMsgById, setCreatorActionMsgById] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});
  const [pendingCreatorActivation, setPendingCreatorActivation] = useState<{
    kind: 'request' | 'manual';
    account: FounderCreatorAccountRecord;
  } | null>(null);
  const [creatorActivationError, setCreatorActivationError] = useState('');
  const [pendingDeactivateCreator, setPendingDeactivateCreator] =
    useState<FounderCreatorAccountRecord | null>(null);
  const [creatorDeactivateError, setCreatorDeactivateError] = useState('');
  const [vipControlState, setVipControlState] = useState<{
    target: FounderVipControlTarget;
    initialMode: FounderVipControlMode;
  } | null>(null);
  const [vipControlBusy, setVipControlBusy] = useState(false);
  const [vipControlError, setVipControlError] = useState('');
  const [banModalTarget, setBanModalTarget] = useState<FounderBanTarget | null>(
    null
  );
  const [banModalBusy, setBanModalBusy] = useState(false);
  const [banModalError, setBanModalError] = useState('');
  const [pendingBanReportId, setPendingBanReportId] = useState<string | null>(
    null
  );

  // Bandeja de reportes de usuarios (public.user_reports)
  const [userReports, setUserReports] = useState<UserReportRecord[]>([]);
  const [userReportsLoading, setUserReportsLoading] = useState(false);
  const [userReportsError, setUserReportsError] = useState('');
  const [reportFilter, setReportFilter] = useState<'pending' | 'all'>('pending');
  const [reportActionMsgById, setReportActionMsgById] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});
  const [pendingDismissReport, setPendingDismissReport] =
    useState<UserReportRecord | null>(null);
  const [dismissReportBusy, setDismissReportBusy] = useState(false);
  const [dismissReportError, setDismissReportError] = useState('');

  // Registro compacto de auditoría (public.moderation_audit_log)
  const [auditEntries, setAuditEntries] = useState<ModerationAuditLogRecord[]>(
    []
  );
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState('');

  const [directEvents, setDirectEvents] =
    useState<CreatorEventRecord[]>(creatorEvents);
  const [hasDirectEventsSnapshot, setHasDirectEventsSnapshot] = useState(false);
  const [refreshingEvents, setRefreshingEvents] = useState(false);
  const [eventsErrorMsg, setEventsErrorMsg] = useState('');
  const [eventFilter, setEventFilter] = useState<
    'todas' | 'pendientes' | 'activos' | 'cerrados'
  >('todas');
  const [eventBusyId, setEventBusyId] = useState<string | null>(null);
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<
    string | null
  >(null);
  const [eventActionMsgById, setEventActionMsgById] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});

  // Flags para stale-while-revalidate (skeleton solo en la primera carga, spinner solo al pulsar "Actualizar")
  const [hasLoadedReportsOnce, setHasLoadedReportsOnce] = useState(false);
  const [hasLoadedAuditOnce, setHasLoadedAuditOnce] = useState(false);
  const [manualRefreshingMetrics, setManualRefreshingMetrics] = useState(false);

  // Refs estables para evitar bucles de re-render/re-suscripción por referencias nuevas desde App.tsx
  const profileRef = useRef(profile);
  const extraPlayersByIdRef = useRef(extraPlayersById);
  const onRefreshPurchaseRequestsRef = useRef(onRefreshPurchaseRequests);
  const onRefreshCreatorEventsRef = useRef(onRefreshCreatorEvents);
  const isMountedRef = useRef(true);
  const hasInitialLoadedForRef = useRef<string | null>(null);

  const isFetchingPurchasesRef = useRef(false);
  const isFetchingCreatorRequestsRef = useRef(false);
  const isFetchingEventsRef = useRef(false);
  const isFetchingReportsRef = useRef(false);
  const isFetchingAuditRef = useRef(false);
  const isFetchingMetricsRef = useRef(false);

  profileRef.current = profile;
  extraPlayersByIdRef.current = extraPlayersById;
  onRefreshPurchaseRequestsRef.current = onRefreshPurchaseRequests;
  onRefreshCreatorEventsRef.current = onRefreshCreatorEvents;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setDirectEvents((prev) =>
      hasDirectEventsSnapshot || creatorEvents.length > 0 || prev.length === 0
        ? creatorEvents
        : prev
    );
  }, [creatorEvents, hasDirectEventsSnapshot]);

  useEffect(() => {
    setDirectRequests((prev) =>
      hasDirectSnapshot || purchaseRequests.length > 0 || prev.length === 0
        ? purchaseRequests
        : prev
    );
    setDirectPendingCount(
      purchaseRequests.filter((r) => r.status === 'pendiente').length
    );
  }, [purchaseRequests, hasDirectSnapshot]);

  const refreshPurchaseRequestsDirect = useCallback(
    async (notifyParent = false, manual = false) => {
      if (!isStrictFounder || isFetchingPurchasesRef.current) return;
      isFetchingPurchasesRef.current = true;
      if (manual) {
        setRefreshingPurchases(true);
      }
      setPurchasesErrorMsg('');
      try {
        const [snapshot] = await Promise.all([
          fetchFounderPurchaseRequestsSnapshot(profileRef.current),
          notifyParent && onRefreshPurchaseRequestsRef.current
            ? onRefreshPurchaseRequestsRef.current()
            : Promise.resolve(),
        ]);
        if (!isMountedRef.current) return;
        setDirectRequests(snapshot.requests);
        setDirectPendingCount(snapshot.pendingCount);
        setHasDirectSnapshot(true);
        if (snapshot.errorMessage) {
          setPurchasesErrorMsg(snapshot.errorMessage);
        }
      } catch (err) {
        if (!isMountedRef.current) return;
        setPurchasesErrorMsg(
          err instanceof Error
            ? err.message
            : 'Error al consultar purchase_requests en Supabase.'
        );
      } finally {
        isFetchingPurchasesRef.current = false;
        if (isMountedRef.current && manual) {
          setRefreshingPurchases(false);
        }
      }
    },
    [isStrictFounder]
  );

  const refreshCreatorRequests = useCallback(
    async (manual = false) => {
      if (!isStrictFounder || isFetchingCreatorRequestsRef.current) return;
      isFetchingCreatorRequestsRef.current = true;
      if (manual) {
        setLoadingCreatorRequests(true);
      }
      setCreatorRequestsErrorMsg('');
      try {
        const res = await fetchAllCreatorRequestsForFounder(
          profileRef.current
        );
        if (!isMountedRef.current) return;
        if (!res.ok) {
          setCreatorRequestsErrorMsg(
            res.errorMessage ||
              'No se pudieron cargar las solicitudes de creador.'
          );
        } else {
          setCreatorRequests(res.requests);
        }
      } finally {
        isFetchingCreatorRequestsRef.current = false;
        if (isMountedRef.current && manual) {
          setLoadingCreatorRequests(false);
        }
      }
    },
    [isStrictFounder]
  );

  const refreshCreatorEventsDirect = useCallback(
    async (notifyParent = false, manual = false) => {
      if (!isStrictFounder || isFetchingEventsRef.current) return;
      isFetchingEventsRef.current = true;
      if (manual) {
        setRefreshingEvents(true);
      }
      setEventsErrorMsg('');
      try {
        const [res] = await Promise.all([
          fetchCreatorEventsFromSupabase(
            extraPlayersByIdRef.current,
            profileRef.current
          ),
          notifyParent && onRefreshCreatorEventsRef.current
            ? onRefreshCreatorEventsRef.current()
            : Promise.resolve(),
        ]);
        if (!isMountedRef.current) return;
        if (!res.ok) {
          setEventsErrorMsg(
            res.errorMessage ||
              'No se pudieron consultar los sorteos y eventos en Supabase.'
          );
        } else {
          setDirectEvents(res.events);
          setHasDirectEventsSnapshot(true);
        }
      } finally {
        isFetchingEventsRef.current = false;
        if (isMountedRef.current && manual) {
          setRefreshingEvents(false);
        }
      }
    },
    [isStrictFounder]
  );

  const refreshUserReportsDirect = useCallback(
    async (manual = false) => {
      if (!isStrictFounder || isFetchingReportsRef.current) return;
      isFetchingReportsRef.current = true;
      if (manual) {
        setUserReportsLoading(true);
      }
      setUserReportsError('');
      try {
        const res = await fetchUserReportsForFounder(profileRef.current);
        if (!isMountedRef.current) return;
        if (!res.ok) {
          setUserReportsError(
            res.errorMessage || 'No se pudieron cargar los reportes de usuarios.'
          );
        } else {
          setUserReports(res.reports);
        }
      } finally {
        isFetchingReportsRef.current = false;
        if (isMountedRef.current) {
          setHasLoadedReportsOnce(true);
          if (manual) {
            setUserReportsLoading(false);
          }
        }
      }
    },
    [isStrictFounder]
  );

  const refreshAuditLogDirect = useCallback(
    async (manual = false) => {
      if (!isStrictFounder || isFetchingAuditRef.current) return;
      isFetchingAuditRef.current = true;
      if (manual) {
        setAuditLoading(true);
      }
      setAuditError('');
      try {
        const res = await fetchModerationAuditLogForFounder(40);
        if (!isMountedRef.current) return;
        if (!res.ok) {
          setAuditError(
            res.errorMessage || 'No se pudo cargar moderation_audit_log.'
          );
        } else {
          setAuditEntries(res.entries);
        }
      } catch (err) {
        if (!isMountedRef.current) return;
        setAuditError(
          formatSafeModerationError(
            err,
            'Error de red al cargar el historial de auditoría.'
          )
        );
      } finally {
        isFetchingAuditRef.current = false;
        if (isMountedRef.current) {
          setHasLoadedAuditOnce(true);
          if (manual) {
            setAuditLoading(false);
          }
        }
      }
    },
    [isStrictFounder]
  );

  const loadMetrics = useCallback(
    async (opts?: { manual?: boolean }) => {
      const isManual = Boolean(opts?.manual);
      if (!isStrictFounder) {
        setLoading(false);
        return;
      }
      if (isFetchingMetricsRef.current) return;
      isFetchingMetricsRef.current = true;
      if (isManual) {
        setManualRefreshingMetrics(true);
      }
      setErrorMsg('');
      try {
        const [res] = await Promise.all([
          fetchFounderPanelMetrics(profileRef.current),
          refreshPurchaseRequestsDirect(isManual, false),
          refreshCreatorRequests(false),
          refreshCreatorEventsDirect(isManual, false),
          refreshUserReportsDirect(false),
          refreshAuditLogDirect(false),
        ]);
        if (!isMountedRef.current) return;
        if (!res.ok || !res.metrics) {
          setErrorMsg(
            res.errorMessage || 'No pudimos cargar las estadísticas del panel.'
          );
        } else {
          setMetrics(res.metrics);
        }
      } finally {
        isFetchingMetricsRef.current = false;
        if (isMountedRef.current) {
          setLoading(false);
          if (isManual) {
            setManualRefreshingMetrics(false);
          }
        }
      }
    },
    [
      isStrictFounder,
      refreshPurchaseRequestsDirect,
      refreshCreatorRequests,
      refreshCreatorEventsDirect,
      refreshUserReportsDirect,
      refreshAuditLogDirect,
    ]
  );

  // Carga inicial ÚNICA por cuenta fundadora (nunca se relanza por cambios de referencia de props)
  useEffect(() => {
    if (!isStrictFounder || !profile.id) {
      setLoading(false);
      return;
    }
    if (hasInitialLoadedForRef.current === profile.id) return;
    hasInitialLoadedForRef.current = profile.id;
    loadMetrics({ manual: false }).catch(() => {});
  }, [isStrictFounder, profile.id, loadMetrics]);

  // Suscripción Realtime estable con debounce de 2s y refresco silencioso (sin spinners)
  useEffect(() => {
    if (!isStrictFounder || !profile.id) return;
    let purchasesDebounceTimer: number | null = null;
    let eventsDebounceTimer: number | null = null;

    const unsubscribePurchases = subscribeToPurchaseRequests(
      profile.id,
      true,
      () => {
        if (purchasesDebounceTimer !== null) {
          window.clearTimeout(purchasesDebounceTimer);
        }
        purchasesDebounceTimer = window.setTimeout(() => {
          purchasesDebounceTimer = null;
          refreshPurchaseRequestsDirect(false, false).catch(() => {});
        }, 2000);
      },
      'founder-panel'
    );
    const unsubscribeEvents = subscribeToCreatorEvents(
      profile.id,
      () => {
        if (eventsDebounceTimer !== null) {
          window.clearTimeout(eventsDebounceTimer);
        }
        eventsDebounceTimer = window.setTimeout(() => {
          eventsDebounceTimer = null;
          refreshCreatorEventsDirect(false, false).catch(() => {});
        }, 2000);
      },
      'founder-panel'
    );
    return () => {
      if (purchasesDebounceTimer !== null) {
        window.clearTimeout(purchasesDebounceTimer);
      }
      if (eventsDebounceTimer !== null) {
        window.clearTimeout(eventsDebounceTimer);
      }
      unsubscribePurchases();
      unsubscribeEvents();
    };
  }, [
    isStrictFounder,
    profile.id,
    refreshPurchaseRequestsDirect,
    refreshCreatorEventsDirect,
  ]);

  const handlePurchaseAction = async (
    req: PurchaseRequestRecord,
    action: 'approve' | 'pending' | 'cancel'
  ) => {
    if (!isStrictFounder || purchaseBusyId) return;
    if (action === 'approve' && req.status === 'aprobado') return;
    const handler =
      action === 'approve'
        ? onApprovePurchaseRequest
        : action === 'pending'
        ? onMarkPurchasePending
        : onCancelPurchaseRequest;
    if (!handler) return;
    setPurchaseBusyId(`${req.id}-${action}`);
    try {
      const res = await handler(req);
      setPurchaseActionMsgById((prev) => ({
        ...prev,
        [req.id]: res,
      }));
      if (res.ok) {
        const nextStatus =
          action === 'approve'
            ? ('aprobado' as const)
            : action === 'pending'
            ? ('pendiente' as const)
            : ('cancelado' as const);
        setDirectRequests((prev) => {
          const next = prev.map((item) =>
            item.id === req.id ? { ...item, status: nextStatus } : item
          );
          setDirectPendingCount(
            next.filter((item) => item.status === 'pendiente').length
          );
          return next;
        });
      }
      await refreshPurchaseRequestsDirect(true);
    } finally {
      setPurchaseBusyId(null);
    }
  };

  const handleDeleteRequest = async (req: PurchaseRequestRecord) => {
    if (!isStrictFounder || !onDeletePurchaseRequest || purchaseBusyId) return;
    setPurchaseBusyId(`${req.id}-delete`);
    try {
      const res = await onDeletePurchaseRequest(req);
      if (res.ok) {
        setConfirmDeleteId(null);
        setExpandedRequestIds((prev) => {
          const next = { ...prev };
          delete next[req.id];
          return next;
        });
        setHasDirectSnapshot(true);
        setDirectRequests((prev) => {
          const next = prev.filter((item) => item.id !== req.id);
          setDirectPendingCount(
            next.filter((item) => item.status === 'pendiente').length
          );
          return next;
        });
        await refreshPurchaseRequestsDirect(true);
      } else {
        setPurchaseActionMsgById((prev) => ({
          ...prev,
          [req.id]: res,
        }));
      }
    } finally {
      setPurchaseBusyId(null);
    }
  };

  const handleReviewCreatorRequest = async (
    account: FounderCreatorAccountRecord,
    decision: 'approved' | 'pending' | 'in_review' | 'rejected',
    activationOrigin?: CreatorActivationOrigin
  ) => {
    if (!isStrictFounder || creatorRequestBusyId) return false;
    setCreatorRequestBusyId(`${account.id}-${decision}`);
    setCreatorActivationError('');
    try {
      const origin: CreatorActivationOrigin =
        activationOrigin ?? 'verified_payment';
      const originLabel = CREATOR_ACTIVATION_ORIGIN_LABELS[origin];
      const res = await reviewCreatorRequestAsFounder({
        targetUserId: account.id,
        decision,
        currentUser: profile,
        activationOrigin: decision === 'approved' ? origin : undefined,
      });
      setCreatorRequestFeedbackById((prev) => ({
        ...prev,
        [account.id]: res,
      }));
      if (res.ok) {
        setCreatorRequests((prev) =>
          prev.map((item) =>
            item.id === account.id
              ? {
                  ...item,
                  creatorStatus: decision,
                  isCreator: decision === 'approved',
                  isVerifiedCreator: decision === 'approved',
                }
              : item
          )
        );
        if (
          account.id !== profile.id &&
          (decision === 'approved' || decision === 'rejected')
        ) {
          sendNotificationToRecipientsInSupabase({
            recipientIds: [account.id],
            senderId: profile.id,
            type: 'creator_status',
            title:
              decision === 'approved'
                ? '¡Cuenta de Creador activada!'
                : 'Solicitud de Creador revisada',
            message:
              decision === 'approved'
                ? `Eddyboom28 activó tu cuenta como Creador de Contenido en COD LINK (Origen: ${originLabel}). Ya puedes publicar videos y eventos en Zona Creadores.`
                : 'Tu solicitud de Creador de Contenido fue rechazada en esta revisión. Puedes actualizar tus enlaces y volver a enviarla en Zona Creadores.',
          }).catch(() => {});
        }
        if (onCreatorVerificationChanged) {
          await onCreatorVerificationChanged();
        }
        return true;
      }
      if (decision === 'approved') {
        setCreatorActivationError(res.message);
      }
      return false;
    } finally {
      setCreatorRequestBusyId(null);
    }
  };

  const handleDeleteCreatorRequest = async (
    account: FounderCreatorAccountRecord
  ) => {
    if (!isStrictFounder || creatorRequestBusyId) return;
    setCreatorRequestBusyId(`${account.id}-delete`);
    try {
      const res = await clearCreatorRequestAsFounder({
        targetUserId: account.id,
        currentUser: profile,
      });
      if (res.ok) {
        setConfirmDeleteCreatorId(null);
        setExpandedRequestIds((prev) => {
          const next = { ...prev };
          delete next[`creator-${account.id}`];
          return next;
        });
        setCreatorRequests((prev) =>
          prev.filter((item) => item.id !== account.id)
        );
        if (onCreatorVerificationChanged) {
          await onCreatorVerificationChanged();
        }
      } else {
        setCreatorRequestFeedbackById((prev) => ({
          ...prev,
          [account.id]: res,
        }));
      }
    } finally {
      setCreatorRequestBusyId(null);
    }
  };

  const handleManualCreatorSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isStrictFounder || searchingManualCreators) return;
    const clean = manualSearchQuery.trim();
    if (!clean) {
      setManualSearchResults([]);
      setManualSearchExecuted(false);
      setManualSearchError('');
      return;
    }
    setSearchingManualCreators(true);
    setManualSearchError('');
    try {
      const res = await searchProfilesForCreatorBadgeAsFounder({
        query: clean,
        currentUser: profile,
      });
      setManualSearchExecuted(true);
      if (!res.ok) {
        setManualSearchError(
          res.errorMessage || 'No se pudo buscar ese nombre de usuario.'
        );
        setManualSearchResults([]);
      } else {
        setManualSearchResults(res.users);
      }
    } finally {
      setSearchingManualCreators(false);
    }
  };

  const handleToggleVerifiedCreator = async (
    account: FounderCreatorAccountRecord,
    nextVerifiedOverride?: boolean,
    activationOrigin?: CreatorActivationOrigin
  ): Promise<boolean> => {
    if (!isStrictFounder || creatorBusyUserId) return false;
    const currentlyActive = Boolean(
      account.isCreator || account.isVerifiedCreator
    );
    const nextVerified =
      typeof nextVerifiedOverride === 'boolean'
        ? nextVerifiedOverride
        : !currentlyActive;
    const origin: CreatorActivationOrigin =
      activationOrigin ?? 'verified_payment';
    const originLabel = CREATOR_ACTIVATION_ORIGIN_LABELS[origin];
    setCreatorBusyUserId(account.id);
    if (nextVerified) {
      setCreatorActivationError('');
    } else {
      setCreatorDeactivateError('');
    }
    try {
      const res = await setUserVerifiedCreatorStatusAsFounder({
        targetUserId: account.id,
        isVerified: nextVerified,
        currentUser: profile,
        activationOrigin: nextVerified ? origin : undefined,
      });
      setCreatorActionMsgById((prev) => ({
        ...prev,
        [account.id]: res,
      }));
      if (res.ok) {
        setManualSearchResults((prev) =>
          prev.map((item) =>
            item.id === account.id
              ? {
                  ...item,
                  isCreator: nextVerified,
                  isVerifiedCreator: nextVerified,
                  creatorStatus: nextVerified ? 'approved' : 'none',
                }
              : item
          )
        );
        setCreatorRequests((prev) =>
          prev.filter((item) => item.id !== account.id)
        );
        if (account.id !== profile.id) {
          sendNotificationToRecipientsInSupabase({
            recipientIds: [account.id],
            senderId: profile.id,
            type: 'creator_status',
            title: nextVerified
              ? '¡Cuenta de Creador activada!'
              : 'Rol de Creador actualizado',
            message: nextVerified
              ? `Eddyboom28 activó tu cuenta como Creador de Contenido en COD LINK (Origen: ${originLabel}). Ya tienes acceso completo en Zona Creadores.`
              : 'Eddyboom28 desactivó tu estado de Creador de Contenido en COD LINK.',
          }).catch(() => {});
        }
        if (onCreatorVerificationChanged) {
          await onCreatorVerificationChanged();
        }
        return true;
      }
      if (nextVerified) {
        setCreatorActivationError(res.message);
      } else {
        setCreatorDeactivateError(res.message);
      }
      return false;
    } finally {
      setCreatorBusyUserId(null);
    }
  };

  const handleCreatorEventAction = async (
    ev: CreatorEventRecord,
    action: 'approve' | 'review' | 'close' | 'reject'
  ) => {
    if (!isStrictFounder || eventBusyId) return;
    setEventBusyId(`${ev.id}-${action}`);
    try {
      const nextStatus =
        action === 'approve'
          ? 'approved'
          : action === 'review'
          ? 'pending_review'
          : action === 'close'
          ? 'closed'
          : 'rejected';
      const handler =
        action === 'approve'
          ? onApproveCreatorEvent
          : action === 'reject'
          ? onRejectCreatorEvent
          : undefined;
      const res = handler
        ? await handler(ev)
        : await updateCreatorEventStatusAsFounder({
            event: ev,
            nextStatus,
            currentUser: profile,
          });
      setEventActionMsgById((prev) => ({
        ...prev,
        [ev.id]: res,
      }));
      if (res.ok) {
        setDirectEvents((prev) =>
          prev.map((item) =>
            item.id === ev.id
              ? {
                  ...item,
                  status: nextStatus,
                  isClosed: nextStatus === 'closed',
                  publishFeePaid:
                    nextStatus === 'approved' ? true : item.publishFeePaid,
                }
              : item
          )
        );
        if (
          !handler &&
          Boolean(ev.creatorId) &&
          ev.creatorId !== profile.id &&
          (action === 'approve' || action === 'review' || action === 'reject')
        ) {
          sendNotificationToRecipientsInSupabase({
            recipientIds: [ev.creatorId],
            senderId: profile.id,
            type: 'creator_status',
            title:
              action === 'approve'
                ? `Evento aprobado · ${ev.title}`
                : action === 'review'
                ? `Evento en revisión · ${ev.title}`
                : `Evento rechazado · ${ev.title}`,
            message:
              action === 'approve'
                ? 'Eddyboom28 aprobó tu evento y ya es visible para toda la comunidad.'
                : action === 'review'
                ? 'Tu evento fue marcado En revisión por Eddyboom28.'
                : 'Tu evento no pudo confirmarse. Revisa la referencia de pago con el Fundador.',
          }).catch(() => {});
        }
        await refreshCreatorEventsDirect(true);
      }
    } finally {
      setEventBusyId(null);
    }
  };

  const handleDeleteCreatorEventRow = async (ev: CreatorEventRecord) => {
    if (!isStrictFounder || eventBusyId) return;
    setEventBusyId(`${ev.id}-delete`);
    try {
      const res = onDeleteCreatorEvent
        ? await onDeleteCreatorEvent(ev)
        : await deleteCreatorEventAsFounder({
            event: ev,
            currentUser: profile,
          });
      if (res.ok) {
        setConfirmDeleteEventId(null);
        setHasDirectEventsSnapshot(true);
        setDirectEvents((prev) => prev.filter((item) => item.id !== ev.id));
        await refreshCreatorEventsDirect(true);
      } else {
        setEventActionMsgById((prev) => ({
          ...prev,
          [ev.id]: res,
        }));
      }
    } finally {
      setEventBusyId(null);
    }
  };

  if (!isStrictFounder && canAccessSupport) {
    return (
      <div className="space-y-4 max-w-full overflow-x-hidden">
        <div className="bg-[#14171C] border border-[#E2A43B]/35 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#E2A43B]/15 border border-[#E2A43B]/40 text-[10px] font-bold text-[#FBBF24]">
              <LifeBuoy className="w-3 h-3" aria-hidden="true" />
              <span>Acceso limitado · Rol Soporte</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5]">
              Centro de Soporte COD LINK
            </h1>
            <p className="text-xs text-[#9CA3AF]">
              Puedes leer y responder tickets con verificación real. Sin acceso a Comunidad, Regalar Lote ni aprobaciones financieras.
            </p>
          </div>
          {onBackToFeed && (
            <button
              type="button"
              onClick={onBackToFeed}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#1D232D] border border-[#323B4A] text-xs font-semibold text-[#F1F3F5] cursor-pointer"
            >
              Volver al inicio
            </button>
          )}
        </div>
        <FounderSupportTabPanel
          currentUser={profile}
          extraPlayersById={extraPlayersById}
        />
      </div>
    );
  }

  if (!isStrictFounder) {
    return (
      <div className="bg-[#14171C] border border-[#2B2225] rounded-2xl p-6 text-center space-y-3 max-w-full overflow-x-hidden">
        <Lock className="w-8 h-8 text-[#FCA5A5] mx-auto" aria-hidden="true" />
        <h1 className="font-display text-xl font-bold text-[#F1F3F5]">
          Acceso exclusivo del Director Fundador
        </h1>
        <p className="text-xs text-[#9CA3AF]">
          Este panel está restringido únicamente a {FOUNDER_GAMER_TAG} (
          {FOUNDER_EMAIL}).
        </p>
        {onBackToFeed && (
          <button
            type="button"
            onClick={onBackToFeed}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E2A43B] text-[#0B0D10] text-xs font-bold cursor-pointer"
          >
            Volver al inicio
          </button>
        )}
      </div>
    );
  }

  const totalGiftsInRanking = (metrics?.topGifts ?? []).reduce(
    (sum, item) => sum + item.totalSent,
    0
  );
  const totalCoinsInRanking = (metrics?.topGifts ?? []).reduce(
    (sum, item) => sum + item.totalCoinsMoved,
    0
  );

  return (
    <div className="space-y-5 max-w-full overflow-x-hidden">
      {/* Encabezado táctico del Panel Fundador */}
      <section className="bg-gradient-to-br from-[#19150D] via-[#14171C] to-[#11151B] border border-[#E2A43B]/45 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E2A43B]/15 border border-[#E2A43B]/40 text-[11px] font-bold text-[#FBBF24]">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Director Fundador · {FOUNDER_GAMER_TAG}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#F1F3F5] flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-[#E2A43B] shrink-0" aria-hidden="true" />
              <span>Panel Fundador</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#9CA3AF]">
              Métricas en vivo de regalos, suscripciones VIP y operadores registrados ({FOUNDER_EMAIL}).
            </p>
          </div>

          <button
            type="button"
            disabled={manualRefreshingMetrics}
            onClick={() => loadMetrics({ manual: true })}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D232D] hover:bg-[#262E3B] border border-[#323B4A] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-2 cursor-pointer disabled:opacity-55 transition-colors shrink-0"
          >
            <RefreshCw
              className={`w-4 h-4 text-[#E2A43B] ${manualRefreshingMetrics ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{manualRefreshingMetrics ? 'Actualizando...' : 'Actualizar métricas'}</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
          >
            {errorMsg}
          </div>
        )}

        {/* KPI Cards Interactivas (sin tarjetas estáticas) */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setDirectoryModalMode('all_users')}
            className="text-left p-3.5 sm:p-4 rounded-xl bg-[#0E1116]/90 hover:bg-[#141A24] border border-[#232832] hover:border-[#60A5FA]/60 space-y-1 cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#9CA3AF]">
              <span className="truncate">Usuarios registrados</span>
              <Users className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold font-mono-tabular text-[#F1F3F5]">
              {loading && !metrics
                ? '—'
                : (metrics?.totalRegisteredUsers ?? 0).toLocaleString('es-ES')}
            </p>
            <p className="text-[10px] sm:text-[11px] text-[#60A5FA] font-semibold flex items-center justify-between gap-1">
              <span className="truncate text-[#8B93A1] font-normal">Cuentas activas</span>
              <span className="shrink-0">Ver →</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setDirectoryModalMode('vip_active')}
            className="text-left p-3.5 sm:p-4 rounded-xl bg-[#0E1116]/90 hover:bg-[#121D18] border border-[#2B372E] hover:border-emerald-400/60 space-y-1 cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#9CA3AF]">
              <span className="truncate">VIP activos</span>
              <Crown className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold font-mono-tabular text-[#6EE7B7]">
              {loading && !metrics
                ? '—'
                : (metrics?.activeVipCount ?? 0).toLocaleString('es-ES')}
            </p>
            <p className="text-[10px] sm:text-[11px] text-[#6EE7B7] font-semibold flex items-center justify-between gap-1">
              <span className="truncate text-[#8B93A1] font-normal">Vigentes</span>
              <span className="shrink-0">Ver →</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setDirectoryModalMode('vip_gifted')}
            className="text-left p-3.5 sm:p-4 rounded-xl bg-[#0E1116]/90 hover:bg-[#1C170F] border border-[#3B2E17] hover:border-[#E2A43B]/70 space-y-1 cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#9CA3AF]">
              <span className="truncate">VIP regalados</span>
              <Sparkles className="w-4 h-4 text-[#E2A43B] shrink-0" aria-hidden="true" />
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold font-mono-tabular text-[#FBBF24]">
              {loading && !metrics
                ? '—'
                : (metrics?.giftedByFounderCount ?? 0).toLocaleString('es-ES')}
            </p>
            <p className="text-[10px] sm:text-[11px] text-[#FBBF24] font-semibold flex items-center justify-between gap-1">
              <span className="truncate text-[#8B93A1] font-normal">Por fundador</span>
              <span className="shrink-0">Ver →</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setFounderSectionTab('medallas');
              window.requestAnimationFrame(() => {
                topGiftsSectionRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                });
              });
            }}
            className="text-left p-3.5 sm:p-4 rounded-xl bg-[#0E1116]/90 hover:bg-[#171B22] border border-[#232832] hover:border-[#E2A43B]/60 space-y-1 cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#9CA3AF]">
              <span className="truncate">Regalos enviados</span>
              <Gift className="w-4 h-4 text-[#E2A43B] shrink-0" aria-hidden="true" />
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold font-mono-tabular text-[#F1F3F5]">
              {loading && !metrics
                ? '—'
                : totalGiftsInRanking.toLocaleString('es-ES')}
            </p>
            <p className="text-[10px] sm:text-[11px] text-[#E2A43B] font-semibold flex items-center justify-between gap-1">
              <span className="truncate text-[#8B93A1] font-mono-tabular font-normal">
                {totalCoinsInRanking.toLocaleString('es-ES')} LC
              </span>
              <span className="shrink-0">Ranking →</span>
            </p>
          </button>
        </div>
      </section>

      {/* Pestañas principales del Panel Fundador (incluye Comunidad exclusivo y Soporte) */}
      <div
        role="tablist"
        aria-label="Secciones del Panel Fundador"
        className="grid grid-cols-3 sm:grid-cols-5 gap-1 p-1 rounded-2xl bg-[#101318] border border-[#252B36]"
      >
        {(
          [
            {
              id: 'finanzas' as const,
              label: 'Finanzas',
              shortLabel: 'Finanzas',
              icon: Wallet,
              badge: (hasDirectSnapshot ? directPendingCount : purchaseRequests.filter((r) => r.status === 'pendiente').length),
            },
            {
              id: 'vip' as const,
              label: 'VIP & Usuarios',
              shortLabel: 'VIP & Usr.',
              icon: Crown,
              badge: (hasDirectSnapshot ? directRequests : purchaseRequests).filter(
                (r) => r.requestType === 'vip' && r.status === 'pendiente'
              ).length,
            },
            {
              id: 'medallas' as const,
              label: 'Medallas & Regalos',
              shortLabel: 'Med. & Reg.',
              icon: Award,
              badge: (hasDirectSnapshot ? directRequests : purchaseRequests).filter(
                (r) =>
                  (r.packageId ?? '').toLowerCase().startsWith('medal:') &&
                  r.status === 'pendiente'
              ).length,
            },
            ...(isStrictFounder
              ? [
                  {
                    id: 'comunidad' as const,
                    label: 'Comunidad',
                    shortLabel: 'Comunidad',
                    icon: Users,
                    badge: 0,
                  },
                ]
              : []),
            {
              id: 'soporte' as const,
              label: 'Soporte',
              shortLabel: 'Soporte',
              icon: LifeBuoy,
              badge: 0,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = founderSectionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFounderSectionTab(tab.id)}
              className={`min-h-[42px] px-1 sm:px-3 py-1.5 rounded-xl text-[10.5px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap min-w-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#E2A43B] text-[#0B0D10] shadow-[0_0_16px_rgba(226,164,59,0.22)]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#171B22]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate sm:hidden">{tab.shortLabel}</span>
              <span className="truncate hidden sm:inline">{tab.label}</span>
              {tab.badge > 0 && (
                <span
                  className={`min-w-[16px] h-4 px-1 rounded-full text-[9px] font-mono-tabular font-bold inline-flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#0B0D10] text-[#FBBF24]'
                      : 'bg-[#EF4444] text-white'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Comunidad Exclusiva del Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com) */}
      {isStrictFounder && founderSectionTab === 'comunidad' && (
        <FounderCommunityPanel
          profile={profile}
          extraPlayersById={extraPlayersById}
          onVisitPlayer={onVisitPlayer}
          onOpenPrivateChat={onOpenPrivateChat}
        />
      )}

      {/* Bandeja de Soporte con verificación real */}
      {(isStrictFounder || canAccessSupport) && founderSectionTab === 'soporte' && (
        <FounderSupportTabPanel
          currentUser={profile}
          extraPlayersById={extraPlayersById}
        />
      )}

      {/* Regalo de Lotes Exclusivo del Director Fundador */}
      {isStrictFounder && founderSectionTab === 'finanzas' && (
        <FounderGiftBundleCard
          profile={profile}
          extraPlayersById={extraPlayersById}
          onBundleDelivered={async () => {
            await loadMetrics({ manual: true });
          }}
        />
      )}

      {/* Panel de Control Financiero (Exclusivo Director Fundador) */}
      {isStrictFounder && founderSectionTab === 'finanzas' && (() => {
        const rawFinanceRequests = hasDirectSnapshot
          ? directRequests
          : directRequests.length > 0
          ? directRequests
          : purchaseRequests;
        const archivedSet = new Set(archivedTestIds);
        const nonArchivedRequests = rawFinanceRequests.filter(
          (r) => !archivedSet.has(r.id)
        );
        const expiredResolvedCount = nonArchivedRequests.filter(
          (r) => !isPurchaseRequestActiveInFounderPanel(r)
        ).length;
        const allFinanceRequests = nonArchivedRequests.filter((r) =>
          isPurchaseRequestActiveInFounderPanel(r)
        );
        const testMatchRegex = /\b(test|prueba|sandbox|demo)\b|\[test\]/i;
        const candidateTestRequests = allFinanceRequests.filter(
          (r) =>
            testMatchRegex.test(r.packageName || '') ||
            testMatchRegex.test(r.packageId || '') ||
            testMatchRegex.test(r.gamerTag || '') ||
            testMatchRegex.test(r.username || '') ||
            testMatchRegex.test(r.id || '')
        );
        const persistArchivedTestIds = (nextIds: string[]) => {
          const unique = Array.from(new Set(nextIds));
          setArchivedTestIds(unique);
          try {
            window.localStorage.setItem(
              'codlink_archived_test_records_v1',
              JSON.stringify(unique)
            );
          } catch {
            // ignore storage quota errors
          }
        };

        const pendingReqs = allFinanceRequests.filter(
          (r) => r.status === 'pendiente'
        );
        const approvedReqs = allFinanceRequests.filter(
          (r) => r.status === 'aprobado'
        );
        const cancelledReqs = allFinanceRequests.filter(
          (r) => r.status === 'cancelado'
        );
        const pendingUsd = pendingReqs.reduce((s, r) => s + r.usdAmount, 0);
        const approvedUsd = approvedReqs.reduce((s, r) => s + r.usdAmount, 0);

        const lcPkgMap = new Map<
          string,
          {
            packageName: string;
            totalRequests: number;
            approvedCount: number;
            approvedUsd: number;
            totalCoinsDelivered: number;
          }
        >();
        for (const req of allFinanceRequests) {
          if (req.requestType !== 'link_coins') continue;
          const key = (req.packageName || req.packageId || 'Paquete LC').trim();
          const current = lcPkgMap.get(key) ?? {
            packageName: key,
            totalRequests: 0,
            approvedCount: 0,
            approvedUsd: 0,
            totalCoinsDelivered: 0,
          };
          current.totalRequests += 1;
          if (req.status === 'aprobado') {
            current.approvedCount += 1;
            current.approvedUsd += req.usdAmount;
            current.totalCoinsDelivered += req.coinsAmount;
          }
          lcPkgMap.set(key, current);
        }
        const topLcPackages = Array.from(lcPkgMap.values())
          .sort(
            (a, b) =>
              b.approvedCount - a.approvedCount ||
              b.approvedUsd - a.approvedUsd ||
              b.totalRequests - a.totalRequests
          )
          .slice(0, 6);

        const creatorLotsAll = allFinanceRequests.filter(
          (r) => r.requestType === 'creator_event_lot'
        );
        const creatorLotsApproved = creatorLotsAll.filter(
          (r) => r.status === 'aprobado'
        );
        const creatorLotsApprovedUsd = creatorLotsApproved.reduce(
          (s, r) => s + r.usdAmount,
          0
        );
        const creatorApprovedTotal = creatorRequests.filter(
          (u) => u.creatorStatus === 'approved'
        ).length;
        const creatorPendingTotal = creatorRequests.filter(
          (u) => u.creatorStatus === 'pending' || u.creatorStatus === 'in_review'
        ).length;

        const wheelSummary = metrics?.wheelSummary;
        const wheelRecent = wheelSummary?.recentActivity ?? [];

        return (
          <section className="bg-[#14171C] border border-[#10B981]/35 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2 flex-wrap">
                  <Wallet className="w-5 h-5 text-[#34D399]" aria-hidden="true" />
                  <span>Panel de Control Financiero</span>
                  <span className="px-2 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                    Solo Fundador
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  Resumen exclusivo para {FOUNDER_GAMER_TAG} ({FOUNDER_EMAIL}) con recargas, paquetes LC, regalos, VIP, lotes creador (20%) y ruleta.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {archivedTestIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      persistArchivedTestIds([]);
                      setTestResetFeedback(
                        'Vista completa restaurada con todos los registros.'
                      );
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1A202B] hover:bg-[#232B39] border border-[#38BDF8]/40 text-xs font-semibold text-[#7DD3FC] cursor-pointer transition-colors"
                  >
                    Restaurar ({archivedTestIds.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setTestResetFeedback('');
                    setTestResetStep(1);
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#241913] hover:bg-[#312119] border border-[#F59E0B]/45 text-xs font-semibold text-[#FDE68A] cursor-pointer transition-colors"
                >
                  Limpiar pruebas ({candidateTestRequests.length})
                </button>
                <button
                  type="button"
                  disabled={retentionBusy}
                  onClick={async () => {
                    if (retentionBusy) return;
                    setRetentionBusy(true);
                    setTestResetFeedback('');
                    try {
                      const res = await cleanupExpiredFounderOperationalRecords(
                        profile
                      );
                      setTestResetFeedback(res.message);
                      if (res.ok && res.deletedCount > 0) {
                        await refreshPurchaseRequestsDirect(true);
                        await loadMetrics({ manual: true });
                      }
                    } finally {
                      setRetentionBusy(false);
                    }
                  }}
                  title="Elimina solo registros operativos resueltos con más de 7 días y sus capturas huérfanas (no toca LC, vitrinas ni historial de jugadores)"
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1F1418] hover:bg-[#2C1A20] border border-[#EF4444]/40 text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {retentionBusy
                      ? 'Limpiando +7d...'
                      : expiredResolvedCount > 0
                      ? `Limpiar +${FOUNDER_RETENTION_DAYS}d (${expiredResolvedCount})`
                      : `Retención ${FOUNDER_RETENTION_DAYS}d`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={manualRefreshingMetrics || refreshingPurchases}
                  onClick={() => loadMetrics({ manual: true })}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#15241E] hover:bg-[#1B3128] border border-emerald-500/40 text-xs font-semibold text-[#6EE7B7] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 transition-colors"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      manualRefreshingMetrics || refreshingPurchases ? 'animate-spin' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>{manualRefreshingMetrics ? 'Sincronizando...' : 'Sincronizar'}</span>
                </button>
              </div>
            </div>

            <div className="px-3 py-2 rounded-xl bg-[#0E1218] border border-[#252D3B] text-[11px] text-[#9CA3AF] flex flex-wrap items-center justify-between gap-2">
              <span>
                Retención automática activa: <strong className="text-[#E5E7EB]">últimos {FOUNDER_RETENTION_DAYS} días</strong> solo en Panel Fundador (las solicitudes pendientes siempre quedan visibles).
              </span>
              <span className="text-[10px] text-[#6EE7B7]">
                No altera saldos LC, vitrinas ni historial de jugadores
              </span>
            </div>

            {testResetFeedback && (
              <div
                role="status"
                className="p-2.5 rounded-xl bg-[#11241B] border border-emerald-500/40 text-xs font-semibold text-[#A7F3D0]"
              >
                {testResetFeedback}
              </div>
            )}

            {/* Confirmación doble para archivar solo registros de prueba (no toca payment-receipts ni historial real) */}
            {testResetStep > 0 && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Confirmar limpieza de registros de prueba"
                className="p-4 rounded-xl bg-[#1C1610] border border-[#F59E0B]/60 space-y-3"
              >
                <p className="text-xs sm:text-sm font-bold text-[#FDE68A]">
                  {testResetStep === 1
                    ? 'Paso 1 de 2 · Archivar solo registros de prueba'
                    : 'Paso 2 de 2 · Confirmación final'}
                </p>
                <p className="text-xs text-[#E5E7EB] leading-relaxed">
                  Se detectaron{' '}
                  <strong className="font-mono-tabular text-[#FACC15]">
                    {candidateTestRequests.length}
                  </strong>{' '}
                  solicitudes marcadas como prueba (<span className="text-[#9CA3AF]">test / prueba / demo / sandbox</span>). Esta acción solo las archiva en la vista del panel y recalcula los contadores.{' '}
                  <strong className="text-[#6EE7B7]">
                    No elimina comprobantes de payment-receipts ni altera el historial real de Supabase.
                  </strong>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {testResetStep === 1 ? (
                    <button
                      type="button"
                      disabled={candidateTestRequests.length === 0}
                      onClick={() => setTestResetStep(2)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-45 text-[#0A0D12] text-xs font-extrabold cursor-pointer"
                    >
                      Continuar al paso 2
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const idsToArchive = candidateTestRequests.map((r) => r.id);
                        persistArchivedTestIds([
                          ...archivedTestIds,
                          ...idsToArchive,
                        ]);
                        setTestResetStep(0);
                        setTestResetFeedback(
                          `Se archivaron ${idsToArchive.length} registros de prueba y se recalcularon los contadores sin tocar payment-receipts ni historial real.`
                        );
                      }}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#EF4444] hover:bg-[#F87171] text-white text-xs font-extrabold cursor-pointer"
                    >
                      Confirmar archivado de pruebas
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTestResetStep(0)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1A202B] text-[#CBD5E1] text-xs font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {/* Resumen integral de la economía (Solo Fundador · sin contraseñas ni saldos privados) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#232D3F]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6EE7B7]">
                  Regalos Tácticos
                </p>
                <p className="mt-1 font-display text-xl font-bold font-mono-tabular text-[#F1F3F5]">
                  {(metrics?.tacticalGiftsSentCount ?? 0).toLocaleString('es-ES')}
                </p>
                <p className="text-[10px] text-[#8B93A1]">enviados</p>
              </div>
              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#F5C451]/35">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                  Regalos VIP
                </p>
                <p className="mt-1 font-display text-xl font-bold font-mono-tabular text-[#FACC15]">
                  {(metrics?.vipGiftsSentCount ?? 0).toLocaleString('es-ES')}
                </p>
                <p className="text-[10px] text-[#8B93A1]">enviados</p>
              </div>
              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#E2A43B]/40">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#FBBF24]">
                  Emisiones Fundador
                </p>
                <p className="mt-1 font-display text-xl font-bold font-mono-tabular text-[#FDE68A]">
                  {(metrics?.founderFreeGiftsCount ?? 0).toLocaleString('es-ES')}
                </p>
                <p className="text-[10px] text-[#8B93A1]">0 descuento a Eddyboom28</p>
              </div>
              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#38BDF8]/35">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#7DD3FC]">
                  Suscripciones VIP
                </p>
                <p className="mt-1 font-display text-xl font-bold font-mono-tabular text-[#E0F2FE]">
                  {(metrics?.activeVipCount ?? 0).toLocaleString('es-ES')}
                </p>
                <p className="text-[10px] text-[#8B93A1]">
                  {metrics?.giftedByFounderCount ?? 0} regaladas
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#A78BFA]/35">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#DDD6FE]">
                  Lotes Creador (20%)
                </p>
                <p className="mt-1 font-display text-xl font-bold font-mono-tabular text-[#F1F3F5]">
                  {creatorLotsApproved.length.toLocaleString('es-ES')}
                </p>
                <p className="text-[10px] text-[#8B93A1] font-mono-tabular">
                  ${creatorLotsApprovedUsd.toFixed(2)} USD · {creatorLotsAll.filter((r) => r.status === 'pendiente').length} pend.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#2B3548]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#93C5FD]">
                  Solicitudes Creadores
                </p>
                <p className="mt-1 font-display text-xl font-bold font-mono-tabular text-[#F1F3F5]">
                  {creatorPendingTotal.toLocaleString('es-ES')}
                </p>
                <p className="text-[10px] text-[#8B93A1]">
                  pend. · {creatorApprovedTotal} aprobados
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#2B3548]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1]">
                  Usuarios Registrados
                </p>
                <p className="mt-1 font-display text-xl font-bold font-mono-tabular text-[#F1F3F5]">
                  {(metrics?.totalRegisteredUsers ?? 0).toLocaleString('es-ES')}
                </p>
                <p className="text-[10px] text-[#8B93A1]">sin claves ni saldos privados</p>
              </div>
              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#00E5FF]/35">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#67E8F9]">
                  Ruleta & Tickets
                </p>
                <p className="mt-1 font-display text-xl font-bold font-mono-tabular text-[#F1F3F5]">
                  {(wheelSummary?.totalSpins ?? 0).toLocaleString('es-ES')}
                </p>
                <p className="text-[10px] text-[#8B93A1]">
                  {wheelSummary?.totalPaidTicketsHeld ?? 0} tickets activos
                  {wheelSummary?.usedFallback ? ' · respaldo local' : ''}
                </p>
              </div>
            </div>

            {/* Tarjetas de resumen interactivas (filtran y enfocan la bandeja unificada) */}
            {(() => {
              const lcRequests = allFinanceRequests.filter(
                (r) => r.requestType === 'link_coins'
              );
              const vipRequests = allFinanceRequests.filter(
                (r) => r.requestType === 'vip'
              );
              const creatorLotRequests = allFinanceRequests.filter(
                (r) => r.requestType === 'creator_event_lot'
              );
              const lcPendingCount = lcRequests.filter(
                (r) => r.status === 'pendiente'
              ).length;
              const vipPendingCount = vipRequests.filter(
                (r) => r.status === 'pendiente'
              ).length;
              const creatorLotPendingCount = creatorLotRequests.filter(
                (r) => r.status === 'pendiente'
              ).length;
              const creatorPendingCount = creatorRequests.filter(
                (u) =>
                  u.creatorStatus === 'pending' ||
                  u.creatorStatus === 'in_review'
              ).length;

              const matchesPurchaseStatus = (r: PurchaseRequestRecord) => {
                if (purchaseFilter === 'pendientes')
                  return r.status === 'pendiente';
                if (purchaseFilter === 'aprobadas')
                  return r.status === 'aprobado';
                if (purchaseFilter === 'canceladas')
                  return r.status === 'cancelado';
                return true;
              };

              const matchesCreatorStatus = (u: FounderCreatorAccountRecord) => {
                if (purchaseFilter === 'pendientes') {
                  return (
                    u.creatorStatus === 'pending' ||
                    u.creatorStatus === 'in_review'
                  );
                }
                if (purchaseFilter === 'aprobadas')
                  return u.creatorStatus === 'approved';
                if (purchaseFilter === 'canceladas')
                  return u.creatorStatus === 'rejected';
                return true;
              };

              const jumpToFilter = (
                nextFilter: 'pendientes' | 'aprobadas' | 'canceladas' | 'todas'
              ) => {
                setPurchaseFilter(nextFilter);
                if (requestCategoryTab === 'creator') {
                  const statusMatch = (r: PurchaseRequestRecord) => {
                    if (nextFilter === 'pendientes') return r.status === 'pendiente';
                    if (nextFilter === 'aprobadas') return r.status === 'aprobado';
                    if (nextFilter === 'canceladas') return r.status === 'cancelado';
                    return true;
                  };
                  const hasLc = lcRequests.some(statusMatch);
                  const hasVip = vipRequests.some(statusMatch);
                  if (!hasLc && hasVip) {
                    setRequestCategoryTab('vip');
                  } else {
                    setRequestCategoryTab('link_coins');
                  }
                }
                window.requestAnimationFrame(() => {
                  requestsCenterRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'nearest',
                  });
                });
              };

              const activePurchaseItems = (
                requestCategoryTab === 'vip'
                  ? vipRequests
                  : requestCategoryTab === 'creator_lots'
                  ? creatorLotRequests
                  : lcRequests
              ).filter(matchesPurchaseStatus);
              const activeCreatorItems = creatorRequests.filter(
                matchesCreatorStatus
              );

              return (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      aria-pressed={purchaseFilter === 'pendientes'}
                      onClick={() => jumpToFilter('pendientes')}
                      className={`text-left p-3.5 rounded-xl bg-[#0E1116] border space-y-1 cursor-pointer transition-all hover:bg-[#15181F] ${
                        purchaseFilter === 'pendientes'
                          ? 'border-[#F59E0B] ring-1 ring-[#F59E0B]/45'
                          : 'border-[#F59E0B]/35'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-[#FCD34D]">
                        <span className="font-semibold">
                          Solicitudes pendientes
                        </span>
                        <Clock className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <p className="font-display text-2xl font-bold font-mono-tabular text-[#FDE68A]">
                        {pendingReqs.length.toLocaleString('es-ES')}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-[#9CA3AF] flex items-center justify-between gap-2">
                        <span>${pendingUsd.toFixed(2)} USD en espera</span>
                        <span className="text-[#FCD34D] font-sans font-semibold">
                          Ver →
                        </span>
                      </p>
                    </button>

                    <button
                      type="button"
                      aria-pressed={purchaseFilter === 'aprobadas'}
                      onClick={() => jumpToFilter('aprobadas')}
                      className={`text-left p-3.5 rounded-xl bg-[#0E1116] border space-y-1 cursor-pointer transition-all hover:bg-[#131B18] ${
                        purchaseFilter === 'aprobadas'
                          ? 'border-emerald-400 ring-1 ring-emerald-400/45'
                          : 'border-emerald-500/35'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-[#6EE7B7]">
                        <span className="font-semibold">Recargas aprobadas</span>
                        <Check className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <p className="font-display text-2xl font-bold font-mono-tabular text-[#6EE7B7]">
                        {approvedReqs.length.toLocaleString('es-ES')}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-[#9CA3AF] flex items-center justify-between gap-2">
                        <span>${approvedUsd.toFixed(2)} USD confirmados</span>
                        <span className="text-[#6EE7B7] font-sans font-semibold">
                          Ver →
                        </span>
                      </p>
                    </button>

                    <button
                      type="button"
                      aria-pressed={purchaseFilter === 'canceladas'}
                      onClick={() => jumpToFilter('canceladas')}
                      className={`text-left p-3.5 rounded-xl bg-[#0E1116] border space-y-1 cursor-pointer transition-all hover:bg-[#1D1315] ${
                        purchaseFilter === 'canceladas'
                          ? 'border-[#F87171] ring-1 ring-[#F87171]/45'
                          : 'border-[#7F2932]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-[#FCA5A5]">
                        <span className="font-semibold">Canceladas</span>
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <p className="font-display text-2xl font-bold font-mono-tabular text-[#FCA5A5]">
                        {cancelledReqs.length.toLocaleString('es-ES')}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-[#9CA3AF] flex items-center justify-between gap-2">
                        <span>
                          {allFinanceRequests.length.toLocaleString('es-ES')}{' '}
                          en total
                        </span>
                        <span className="text-[#FCA5A5] font-sans font-semibold">
                          Ver →
                        </span>
                      </p>
                    </button>
                  </div>

                  {/* Centro Unificado de Solicitudes y Notificaciones */}
                  <div
                    ref={requestsCenterRef}
                    className="p-4 rounded-2xl bg-[#0D1015] border border-[#26303E] space-y-4 scroll-mt-20"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-[#F1F3F5]">
                          Gestión unificada de solicitudes
                        </h3>
                        <p className="text-[11px] text-[#9CA3AF]">
                          Toca cualquier tarjeta para ver el detalle completo, comprobar pagos y actuar sin abrir el chat privado.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={refreshingPurchases || loadingCreatorRequests}
                        onClick={() => {
                          refreshPurchaseRequestsDirect(true, true);
                          refreshCreatorRequests(true);
                        }}
                        className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border border-[#E2A43B]/45 bg-[#1D232D] hover:bg-[#262E3B] text-[#FDE68A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 transition-colors shrink-0"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 text-[#FACC15] ${
                            refreshingPurchases || loadingCreatorRequests
                              ? 'animate-spin'
                              : ''
                          }`}
                          aria-hidden="true"
                        />
                        <span>Actualizar</span>
                      </button>
                    </div>

                    {/* Pestañas de categoría */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => setRequestCategoryTab('link_coins')}
                        className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          requestCategoryTab === 'link_coins'
                            ? 'bg-[#2B2212] border-[#FACC15]/70 text-[#FDE68A]'
                            : 'bg-[#12161E] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Coins
                            className="w-3.5 h-3.5 shrink-0 text-[#FACC15]"
                            aria-hidden="true"
                          />
                          <span className="truncate">Link Coins</span>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-tabular font-bold shrink-0 ${
                            lcPendingCount > 0
                              ? 'bg-[#EF4444] text-white'
                              : 'bg-[#1B222E] text-[#9CA3AF]'
                          }`}
                        >
                          {lcPendingCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRequestCategoryTab('vip')}
                        className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          requestCategoryTab === 'vip'
                            ? 'bg-[#2A1F11] border-[#E2A43B]/75 text-[#FBBF24]'
                            : 'bg-[#12161E] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Crown
                            className="w-3.5 h-3.5 shrink-0 text-[#FBBF24]"
                            aria-hidden="true"
                          />
                          <span className="truncate">Suscripciones VIP</span>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-tabular font-bold shrink-0 ${
                            vipPendingCount > 0
                              ? 'bg-[#EF4444] text-white'
                              : 'bg-[#1B222E] text-[#9CA3AF]'
                          }`}
                        >
                          {vipPendingCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRequestCategoryTab('creator_lots')}
                        className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          requestCategoryTab === 'creator_lots'
                            ? 'bg-[#1F2918] border-emerald-400/70 text-emerald-200'
                            : 'bg-[#12161E] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Gift
                            className="w-3.5 h-3.5 shrink-0 text-emerald-400"
                            aria-hidden="true"
                          />
                          <span className="truncate">Lotes Creador (20%)</span>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-tabular font-bold shrink-0 ${
                            creatorLotPendingCount > 0
                              ? 'bg-[#EF4444] text-white'
                              : 'bg-[#1B222E] text-[#9CA3AF]'
                          }`}
                        >
                          {creatorLotPendingCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRequestCategoryTab('creator')}
                        className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          requestCategoryTab === 'creator'
                            ? 'bg-[#0F233A] border-[#38BDF8]/70 text-[#BAE6FD]'
                            : 'bg-[#12161E] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Video
                            className="w-3.5 h-3.5 shrink-0 text-[#38BDF8]"
                            aria-hidden="true"
                          />
                          <span className="truncate">Solicitudes Creadores</span>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-tabular font-bold shrink-0 ${
                            creatorPendingCount > 0
                              ? 'bg-[#EF4444] text-white'
                              : 'bg-[#1B222E] text-[#9CA3AF]'
                          }`}
                        >
                          {creatorPendingCount}
                        </span>
                      </button>
                    </div>

                    {/* Filtros rápidos de estado */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'pendientes', label: 'Pendientes' },
                          { id: 'aprobadas', label: 'Aprobadas' },
                          { id: 'canceladas', label: 'Canceladas' },
                          { id: 'todas', label: 'Todas' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPurchaseFilter(opt.id)}
                          className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                            purchaseFilter === opt.id
                              ? 'bg-[#1F252F] border-[#E2A43B]/65 text-[#FDE68A]'
                              : 'bg-[#12161E] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {(purchasesErrorMsg && requestCategoryTab !== 'creator') && (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
                      >
                        {purchasesErrorMsg}
                      </div>
                    )}
                    {(creatorRequestsErrorMsg &&
                      requestCategoryTab === 'creator') && (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
                      >
                        {creatorRequestsErrorMsg}
                      </div>
                    )}

                    {/* Listado de Link Coins o Suscripciones VIP */}
                    {requestCategoryTab !== 'creator' ? (
                      activePurchaseItems.length === 0 ? (
                        <div className="p-4 rounded-xl bg-[#12161E] border border-[#222731] text-xs text-[#9CA3AF]">
                          {refreshingPurchases
                            ? 'Consultando solicitudes en purchase_requests...'
                            : `No hay solicitudes de ${
                                requestCategoryTab === 'vip'
                                  ? 'Suscripciones VIP'
                                  : 'Compra de Link Coins'
                              } en este filtro.`}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {activePurchaseItems.map((req) => {
                            const buyerProfile = extraPlayersById[req.userId];
                            const feedback = purchaseActionMsgById[req.id];
                            const isExpanded = Boolean(
                              expandedRequestIds[req.id]
                            );
                            return (
                              <article
                                key={req.id}
                                className={`rounded-xl bg-[#12161E] border transition-colors overflow-hidden ${
                                  isExpanded
                                    ? 'border-[#E2A43B]/55'
                                    : 'border-[#252B36] hover:border-[#343E4E]'
                                }`}
                              >
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  onClick={() =>
                                    setExpandedRequestIds((prev) => ({
                                      ...prev,
                                      [req.id]: !prev[req.id],
                                    }))
                                  }
                                  className="w-full p-3 flex items-center justify-between gap-2.5 text-left cursor-pointer"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    {req.receiptUrl ? (
                                      <PrivateReceiptImage
                                        src={req.receiptUrl}
                                        alt={`Comprobante de ${req.gamerTag}`}
                                        className="w-10 h-10 rounded-lg object-cover border border-[#2D3543] shrink-0"
                                      />
                                    ) : (
                                      <span className="w-10 h-10 rounded-lg bg-[#1A2029] border border-[#2D3543] flex items-center justify-center shrink-0">
                                        {req.requestType === 'vip' ? (
                                          <Crown
                                            className="w-4 h-4 text-[#FBBF24]"
                                            aria-hidden="true"
                                          />
                                        ) : (
                                          <Coins
                                            className="w-4 h-4 text-[#FACC15]"
                                            aria-hidden="true"
                                          />
                                        )}
                                      </span>
                                    )}
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="text-sm font-bold text-[#F1F3F5] truncate">
                                          {req.gamerTag}
                                        </span>
                                        <span className="text-[11px] font-semibold text-[#FBBF24]">
                                          · {req.packageName}
                                        </span>
                                      </div>
                                      <p className="text-[11px] font-mono-tabular text-[#9CA3AF] truncate">
                                        {req.requestType === 'vip'
                                          ? 'VIP 30 días'
                                          : req.requestType === 'creator_event_lot'
                                          ? 'Bolsa Eventos · 20% OFF'
                                          : `+${req.coinsAmount.toLocaleString(
                                              'es-ES'
                                            )} LC`}{' '}
                                        · ${req.usdAmount.toFixed(2)} USD ·{' '}
                                        {req.createdAtLabel}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                        req.status === 'aprobado'
                                          ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
                                          : req.status === 'cancelado'
                                          ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                                          : 'bg-[#2B2212] border-amber-500/45 text-[#FDE68A]'
                                      }`}
                                    >
                                      {req.status === 'aprobado'
                                        ? 'Aprobado'
                                        : req.status === 'cancelado'
                                        ? 'Cancelado'
                                        : 'Pendiente'}
                                    </span>
                                    {isExpanded ? (
                                      <ChevronUp
                                        className="w-4 h-4 text-[#9CA3AF]"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <ChevronDown
                                        className="w-4 h-4 text-[#9CA3AF]"
                                        aria-hidden="true"
                                      />
                                    )}
                                  </div>
                                </button>

                                {isExpanded && (
                                  <div className="px-3.5 pb-3.5 pt-2 border-t border-[#202632] space-y-3 bg-[#0E1116]">
                                    <div className="flex flex-col sm:flex-row gap-3">
                                      {req.receiptUrl && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedReceiptUrl(req.receiptUrl)
                                          }
                                          title="Ampliar captura del comprobante"
                                          className="w-full sm:w-36 h-36 sm:h-28 rounded-xl overflow-hidden border border-[#2D3543] hover:border-[#E2A43B] bg-[#0B0D10] shrink-0 cursor-pointer transition-colors"
                                        >
                                          <PrivateReceiptImage
                                            src={req.receiptUrl}
                                            alt={`Comprobante de ${req.gamerTag}`}
                                            className="w-full h-full object-cover"
                                          />
                                        </button>
                                      )}

                                      <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                                        <p className="text-[#9CA3AF]">
                                          Jugador:{' '}
                                          {buyerProfile && onVisitPlayer ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onVisitPlayer(buyerProfile)
                                              }
                                              className="font-bold text-[#F1F3F5] hover:text-[#E2A43B] cursor-pointer"
                                            >
                                              {req.gamerTag}
                                            </button>
                                          ) : (
                                            <strong className="text-[#F1F3F5]">
                                              {req.gamerTag}
                                            </strong>
                                          )}
                                        </p>
                                        <p className="text-[#9CA3AF] font-mono-tabular">
                                          ID:{' '}
                                          <strong className="text-[#E5E7EB]">
                                            {req.gameId || 'Sin ID'}
                                          </strong>
                                        </p>
                                        <p className="text-[#9CA3AF]">
                                          Paquete:{' '}
                                          <strong className="text-[#FBBF24]">
                                            {req.packageName}
                                          </strong>
                                        </p>
                                        <p className="text-[#9CA3AF] font-mono-tabular">
                                          Beneficio:{' '}
                                          <strong className="text-[#4ADE80]">
                                            {req.requestType === 'vip'
                                              ? 'VIP 30 días'
                                              : `+${req.coinsAmount.toLocaleString(
                                                  'es-ES'
                                                )} LC`}
                                          </strong>
                                        </p>
                                        <p className="text-[#9CA3AF] font-mono-tabular">
                                          Monto:{' '}
                                          <strong className="text-[#F1F3F5]">
                                            ${req.usdAmount.toFixed(2)} USD
                                          </strong>{' '}
                                          ·{' '}
                                          {req.paymentMethod === 'binance_pay'
                                            ? 'Binance Pay'
                                            : 'PayPal'}
                                        </p>
                                        <p className="text-[#9CA3AF]">
                                          Fecha:{' '}
                                          <strong className="text-[#E5E7EB]">
                                            {req.createdAtLabel}
                                          </strong>
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={
                                          Boolean(purchaseBusyId) ||
                                          req.status === 'aprobado'
                                        }
                                        onClick={() =>
                                          handlePurchaseAction(req, 'approve')
                                        }
                                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#05120A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                      >
                                        <Check
                                          className="w-3.5 h-3.5"
                                          aria-hidden="true"
                                        />
                                        <span>
                                          {purchaseBusyId ===
                                          `${req.id}-approve`
                                            ? 'Aprobando...'
                                            : 'Aprobar'}
                                        </span>
                                      </button>

                                      <button
                                        type="button"
                                        disabled={
                                          Boolean(purchaseBusyId) ||
                                          req.status === 'aprobado'
                                        }
                                        onClick={() =>
                                          handlePurchaseAction(req, 'pending')
                                        }
                                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#2B2212] hover:bg-[#3A2D16] disabled:opacity-45 border border-[#FACC15]/45 text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                      >
                                        <Clock
                                          className="w-3.5 h-3.5"
                                          aria-hidden="true"
                                        />
                                        <span>Pendiente</span>
                                      </button>

                                      <button
                                        type="button"
                                        disabled={
                                          Boolean(purchaseBusyId) ||
                                          req.status === 'aprobado'
                                        }
                                        onClick={() =>
                                          handlePurchaseAction(req, 'cancel')
                                        }
                                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#2C1618] hover:bg-[#3D1D20] disabled:opacity-45 border border-[#EF4444]/45 text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                      >
                                        <XCircle
                                          className="w-3.5 h-3.5"
                                          aria-hidden="true"
                                        />
                                        <span>Cancelar</span>
                                      </button>

                                      {buyerProfile && onOpenPrivateChat && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onOpenPrivateChat(buyerProfile)
                                          }
                                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#161D28] hover:bg-[#202A3A] border border-[#2C3748] text-[#CBD5E1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                        >
                                          <MessageCircle
                                            className="w-3.5 h-3.5 text-[#E2A43B]"
                                            aria-hidden="true"
                                          />
                                          <span>Chat</span>
                                        </button>
                                      )}

                                      {onDeletePurchaseRequest &&
                                        (confirmDeleteId === req.id ? (
                                          <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#231214] border border-[#EF4444]/50">
                                            <span className="text-[11px] font-medium text-[#FECACA]">
                                              ¿Borrar solicitud?
                                            </span>
                                            <button
                                              type="button"
                                              disabled={Boolean(purchaseBusyId)}
                                              onClick={() =>
                                                handleDeleteRequest(req)
                                              }
                                              className="min-h-[26px] px-2.5 py-0.5 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
                                            >
                                              {purchaseBusyId ===
                                              `${req.id}-delete`
                                                ? 'Borrando...'
                                                : 'Confirmar'}
                                            </button>
                                            <button
                                              type="button"
                                              disabled={Boolean(purchaseBusyId)}
                                              onClick={() =>
                                                setConfirmDeleteId(null)
                                              }
                                              className="min-h-[26px] px-2 py-0.5 rounded-md bg-[#181C23] border border-[#2E3542] text-[#D1D5DB] text-[11px] cursor-pointer"
                                            >
                                              No
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            disabled={Boolean(purchaseBusyId)}
                                            onClick={() =>
                                              setConfirmDeleteId(req.id)
                                            }
                                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1A1113] hover:bg-[#2C1618] disabled:opacity-45 border border-[#EF4444]/35 text-[#F87171] hover:text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                          >
                                            <Trash2
                                              className="w-3.5 h-3.5"
                                              aria-hidden="true"
                                            />
                                            <span>Borrar</span>
                                          </button>
                                        ))}
                                    </div>

                                    {feedback && (
                                      <p
                                        role="status"
                                        className={`text-xs px-2.5 py-1.5 rounded-lg border ${
                                          feedback.ok
                                            ? 'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]'
                                            : 'bg-[#2B1618] border-[#5B2228] text-[#FCA5A5]'
                                        }`}
                                      >
                                        {feedback.message}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </article>
                            );
                          })}
                        </div>
                      )
                    ) : loadingCreatorRequests &&
                      creatorRequests.length === 0 ? (
                      <div className="py-5 text-center text-xs text-[#9CA3AF]">
                        Consultando solicitudes de creadores en Supabase...
                      </div>
                    ) : activeCreatorItems.length === 0 ? (
                      <div className="p-4 rounded-xl bg-[#12161E] border border-[#222731] text-xs text-[#9CA3AF]">
                        No hay solicitudes de creadores en este filtro.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {activeCreatorItems.map((reqUser) => {
                          const cachedPlayer = extraPlayersById[reqUser.id];
                          const feedback =
                            creatorRequestFeedbackById[reqUser.id];
                          const expandKey = `creator-${reqUser.id}`;
                          const isExpanded = Boolean(
                            expandedRequestIds[expandKey]
                          );
                          const requestedAtLabel = reqUser.creatorRequestedAt
                            ? new Date(
                                reqUser.creatorRequestedAt
                              ).toLocaleString('es-ES', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Reciente';
                          return (
                            <article
                              key={reqUser.id}
                              className={`rounded-xl bg-[#12161E] border transition-colors overflow-hidden ${
                                isExpanded
                                  ? 'border-[#38BDF8]/65'
                                  : 'border-[#252B36] hover:border-[#344055]'
                              }`}
                            >
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={() =>
                                  setExpandedRequestIds((prev) => ({
                                    ...prev,
                                    [expandKey]: !prev[expandKey],
                                  }))
                                }
                                className="w-full p-3 flex items-center justify-between gap-2.5 text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <OperatorAvatar
                                    src={
                                      cachedPlayer?.avatarUrl ||
                                      reqUser.avatarUrl
                                    }
                                    alt={reqUser.gamerTag}
                                    isVip={reqUser.isVip}
                                    vipExpiresAt={reqUser.vipExpiresAt}
                                    isFounder={reqUser.isFounder}
                                    founderFrameStyle={
                                      reqUser.founderFrameStyle
                                    }
                                    gender={reqUser.gender}
                                    size="xs"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-sm font-bold text-[#F1F3F5] truncate">
                                        {reqUser.gamerTag}
                                      </span>
                                      <span className="text-[11px] font-semibold text-[#7DD3FC]">
                                        ·{' '}
                                        {reqUser.creatorPlatform ||
                                          'Creador de Contenido'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[#9CA3AF] truncate">
                                      {reqUser.codUid
                                        ? `ID: ${reqUser.codUid} · `
                                        : ''}
                                      {requestedAtLabel}
                                      {reqUser.creatorPaymentRef
                                        ? ` · Ref: ${reqUser.creatorPaymentRef}`
                                        : ''}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                      reqUser.creatorStatus === 'approved'
                                        ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
                                        : reqUser.creatorStatus === 'rejected'
                                        ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                                        : reqUser.creatorStatus === 'in_review'
                                        ? 'bg-[#0F233A] border-[#38BDF8]/55 text-[#BAE6FD]'
                                        : 'bg-[#2B2212] border-amber-500/45 text-[#FDE68A]'
                                    }`}
                                  >
                                    {reqUser.creatorStatus === 'approved'
                                      ? 'Aprobado'
                                      : reqUser.creatorStatus === 'rejected'
                                      ? 'Cancelado'
                                      : reqUser.creatorStatus === 'in_review'
                                      ? 'En revisión'
                                      : 'Pendiente'}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronUp
                                      className="w-4 h-4 text-[#9CA3AF]"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <ChevronDown
                                      className="w-4 h-4 text-[#9CA3AF]"
                                      aria-hidden="true"
                                    />
                                  )}
                                </div>
                              </button>

                              {isExpanded && (
                                <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#202632] space-y-3 bg-[#0E1116]">
                                  <div className="p-3 rounded-lg bg-[#12161E] border border-[#222A38] space-y-2 text-xs text-[#E5E7EB]">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-semibold text-[#7DD3FC]">
                                        Plataforma:{' '}
                                        <strong className="text-[#F1F3F5]">
                                          {reqUser.creatorPlatform ||
                                            'Por definir'}
                                        </strong>
                                        {reqUser.creatorDisplayName
                                          ? ` · ${reqUser.creatorDisplayName}`
                                          : ''}
                                      </span>
                                      {reqUser.creatorPaymentRef && (
                                        <span className="px-2 py-0.5 rounded bg-[#15291E] border border-emerald-500/40 text-[11px] font-mono-tabular font-semibold text-[#6EE7B7]">
                                          Ref: {reqUser.creatorPaymentRef}
                                        </span>
                                      )}
                                    </div>
                                    <p>
                                      <span className="font-semibold text-[#9CA3AF]">
                                        Jugador / ID:{' '}
                                      </span>
                                      {reqUser.gamerTag} ·{' '}
                                      {reqUser.codUid || 'Sin ID'}
                                    </p>
                                    <p>
                                      <span className="font-semibold text-[#9CA3AF]">
                                        Propuesta / Nota:{' '}
                                      </span>
                                      {reqUser.creatorBio ||
                                        'Sin descripción adicional.'}
                                    </p>
                                    {(reqUser.whatsappUrl ||
                                      reqUser.tiktokUrl ||
                                      reqUser.facebookUrl) && (
                                      <SocialShortcutChips
                                        whatsappUrl={reqUser.whatsappUrl}
                                        tiktokUrl={reqUser.tiktokUrl}
                                        facebookUrl={reqUser.facebookUrl}
                                        compact
                                      />
                                    )}
                                    {reqUser.creatorPayoutInfo && (
                                      <p>
                                        <span className="font-semibold text-[#9CA3AF]">
                                          Cobro propio declarado:{' '}
                                        </span>
                                        <span className="text-[#BAE6FD]">
                                          {reqUser.creatorPaymentMethod
                                            ? `${reqUser.creatorPaymentMethod} · `
                                            : ''}
                                          {reqUser.creatorPayoutInfo}
                                        </span>
                                      </p>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={
                                        Boolean(creatorRequestBusyId) ||
                                        reqUser.creatorStatus === 'approved'
                                      }
                                      onClick={() => {
                                        setCreatorActivationError('');
                                        setPendingCreatorActivation({
                                          kind: 'request',
                                          account: reqUser,
                                        });
                                      }}
                                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#05120A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <Check
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        {creatorRequestBusyId ===
                                        `${reqUser.id}-approved`
                                          ? 'Activando...'
                                          : 'Aprobar'}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={Boolean(creatorRequestBusyId)}
                                      onClick={() =>
                                        handleReviewCreatorRequest(
                                          reqUser,
                                          'pending'
                                        )
                                      }
                                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#2B2212] hover:bg-[#3A2D16] disabled:opacity-45 border border-[#FACC15]/45 text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <Clock
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Pendiente</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={Boolean(creatorRequestBusyId)}
                                      onClick={() =>
                                        handleReviewCreatorRequest(
                                          reqUser,
                                          'rejected'
                                        )
                                      }
                                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#2C1618] hover:bg-[#3D1D20] disabled:opacity-45 border border-[#EF4444]/45 text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <XCircle
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Cancelar</span>
                                    </button>

                                    {cachedPlayer && onOpenPrivateChat && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onOpenPrivateChat(cachedPlayer)
                                        }
                                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#161D28] hover:bg-[#202A3A] border border-[#2C3748] text-[#CBD5E1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                      >
                                        <MessageCircle
                                          className="w-3.5 h-3.5 text-[#E2A43B]"
                                          aria-hidden="true"
                                        />
                                        <span>Chat</span>
                                      </button>
                                    )}

                                    {confirmDeleteCreatorId === reqUser.id ? (
                                      <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#231214] border border-[#EF4444]/50">
                                        <span className="text-[11px] font-medium text-[#FECACA]">
                                          ¿Borrar solicitud?
                                        </span>
                                        <button
                                          type="button"
                                          disabled={Boolean(
                                            creatorRequestBusyId
                                          )}
                                          onClick={() =>
                                            handleDeleteCreatorRequest(reqUser)
                                          }
                                          className="min-h-[26px] px-2.5 py-0.5 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
                                        >
                                          {creatorRequestBusyId ===
                                          `${reqUser.id}-delete`
                                            ? 'Borrando...'
                                            : 'Confirmar'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={Boolean(
                                            creatorRequestBusyId
                                          )}
                                          onClick={() =>
                                            setConfirmDeleteCreatorId(null)
                                          }
                                          className="min-h-[26px] px-2 py-0.5 rounded-md bg-[#181C23] border border-[#2E3542] text-[#D1D5DB] text-[11px] cursor-pointer"
                                        >
                                          No
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={Boolean(creatorRequestBusyId)}
                                        onClick={() =>
                                          setConfirmDeleteCreatorId(reqUser.id)
                                        }
                                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1A1113] hover:bg-[#2C1618] disabled:opacity-45 border border-[#EF4444]/35 text-[#F87171] hover:text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                      >
                                        <Trash2
                                          className="w-3.5 h-3.5"
                                          aria-hidden="true"
                                        />
                                        <span>Borrar</span>
                                      </button>
                                    )}
                                  </div>

                                  {feedback && (
                                    <p
                                      role="status"
                                      className={`text-xs px-2.5 py-1.5 rounded-lg border ${
                                        feedback.ok
                                          ? 'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]'
                                          : 'bg-[#2B1618] border-[#5B2228] text-[#FCA5A5]'
                                      }`}
                                    >
                                      {feedback.message}
                                    </p>
                                  )}
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              );
            })()}

            {/* Paquetes LC más vendidos */}
            <div className="p-4 rounded-xl bg-[#0E1116] border border-[#232832] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
                  <span>Paquetes LC más vendidos</span>
                </h3>
                <span className="text-[11px] font-mono-tabular text-[#8B93A1]">
                  {topLcPackages.length} paquetes
                </span>
              </div>

              {topLcPackages.length === 0 ? (
                <p className="text-xs text-[#8B93A1]">
                  Aún no hay solicitudes de paquetes Link Coins registradas.
                </p>
              ) : (
                <div className="space-y-2">
                  {topLcPackages.map((pkg, idx) => (
                    <div
                      key={pkg.packageName}
                      className="p-2.5 rounded-lg bg-[#14171C] border border-[#222731] flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-md bg-[#E2A43B]/20 text-[#FBBF24] text-[11px] font-mono-tabular font-bold flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                            {pkg.packageName}
                          </p>
                          <p className="text-[10px] text-[#8B93A1] font-mono-tabular">
                            {pkg.approvedCount} aprobadas / {pkg.totalRequests} solic.
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold font-mono-tabular text-[#6EE7B7]">
                          ${pkg.approvedUsd.toFixed(2)}
                        </p>
                        <p className="text-[10px] font-mono-tabular text-[#FBBF24]">
                          {pkg.totalCoinsDelivered.toLocaleString('es-ES')} LC
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Registro de actividad de Ruleta Táctica y Tickets */}
            <div className="p-4 rounded-xl bg-[#0E1116] border border-[#232832] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#F1F3F5] flex items-center gap-1.5">
                  <Ticket className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                  <span>Actividad de Ruleta Táctica y Tickets</span>
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-tabular">
                  <span className="px-2 py-0.5 rounded bg-[#16202C] border border-[#38BDF8]/35 text-[#BAE6FD]">
                    {wheelSummary?.totalSpins ?? 0} giros
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#15241E] border border-emerald-500/35 text-[#6EE7B7]">
                    {wheelSummary?.freeSpins ?? 0} gratis
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#2B2212] border border-[#FACC15]/40 text-[#FDE68A]">
                    {wheelSummary?.ticketSpins ?? 0} con ticket
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#1D1B2B] border border-[#A78BFA]/40 text-[#DDD6FE]">
                    {wheelSummary?.totalPaidTicketsHeld ?? 0} tickets activos
                  </span>
                </div>
              </div>

              {wheelRecent.length === 0 ? (
                <p className="text-xs text-[#8B93A1]">
                  Todavía no hay registros de giros en <span className="text-[#E5E7EB]">wheel_history</span>. Cuando los jugadores giren la Ruleta Táctica aparecerán aquí.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {wheelRecent.map((entry) => {
                    const cachedUser = extraPlayersById[entry.userId];
                    const name =
                      entry.gamerTag ||
                      cachedUser?.gamerTag ||
                      entry.userId.slice(0, 8) ||
                      'Operador';
                    const sourceBadge =
                      entry.source === 'ticket'
                        ? {
                            label: 'Ticket LC',
                            className:
                              'bg-[#2B2212] border-[#FACC15]/45 text-[#FDE68A]',
                          }
                        : entry.source === 'founder_test'
                        ? {
                            label: 'Prueba',
                            className:
                              'bg-[#1E1B2E] border-[#A78BFA]/45 text-[#DDD6FE]',
                          }
                        : {
                            label: 'Gratis',
                            className:
                              'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]',
                          };
                    const timeLabel = new Date(entry.createdAt).toLocaleString(
                      'es-ES',
                      {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      }
                    );
                    return (
                      <div
                        key={entry.id}
                        className="p-2.5 rounded-lg bg-[#14171C] border border-[#222731] flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <OperatorAvatar
                            src={entry.avatarUrl || cachedUser?.avatarUrl || ''}
                            alt={name}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                              {name}{' '}
                              <span className="text-[#9CA3AF] font-normal">
                                ganó
                              </span>{' '}
                              <span className="text-[#FDE68A]">
                                {formatGiftDisplayName(entry.prizeLabel)}
                              </span>
                            </p>
                            <p className="text-[10px] text-[#8B93A1]">
                              {timeLabel}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${sourceBadge.className}`}
                        >
                          {sourceBadge.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        );
      })()}

      <ChatImageLightbox
        imageUrl={expandedReceiptUrl}
        onClose={() => setExpandedReceiptUrl(null)}
      />

      {/* Buscador por Nombre de Usuario: Asignación Manual de Creador Verificado */}
      {isStrictFounder && founderSectionTab === 'vip' && (
        <section className="bg-[#14171C] border border-[#2B3444] rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <Search className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
              <span>Gestión de usuarios · Creador, VIP y Baneo</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Busca por Gamer Tag o ID de COD Mobile para activar/desactivar Creador, controlar suscripciones VIP (1 mes promo, manual o revocar) y banear o desbanear cuentas.
            </p>
          </div>

          <form
            onSubmit={handleManualCreatorSearch}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={manualSearchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setManualSearchQuery(val);
                  if (!val.trim()) {
                    setManualSearchResults([]);
                    setManualSearchExecuted(false);
                    setManualSearchError('');
                  }
                }}
                placeholder="Buscar por nombre de usuario o ID..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#0B0D10] border border-[#252B36] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>

            <button
              type="submit"
              disabled={searchingManualCreators || !manualSearchQuery.trim()}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-45 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              {searchingManualCreators ? 'Buscando...' : 'Buscar usuario'}
            </button>
          </form>

          {manualSearchError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
            >
              {manualSearchError}
            </div>
          )}

          {!manualSearchExecuted ? (
            <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#8B93A1]">
              Ingresa un nombre de usuario arriba para buscar cuentas específicas sin listar a toda la comunidad.
            </div>
          ) : manualSearchResults.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
              No se encontraron jugadores con "{manualSearchQuery.trim()}".
            </div>
          ) : (
            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {manualSearchResults.map((account) => {
                const cachedPlayer = extraPlayersById[account.id];
                const isBusy = creatorBusyUserId === account.id;
                const actionMsg = creatorActionMsgById[account.id];
                const accountIsCreator = Boolean(
                  account.isCreator || account.isVerifiedCreator
                );
                const accountVipActive = isVipActive(
                  account.isVip,
                  account.vipExpiresAt,
                  false
                );
                const accountExpiryLabel = account.vipExpiresAt
                  ? new Date(account.vipExpiresAt).toLocaleDateString('es-ES', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : null;
                return (
                  <div
                    key={account.id}
                    className={`p-3 rounded-xl bg-[#0E1116] border flex flex-col gap-3 ${
                      account.isBanned
                        ? 'border-[#EF4444]/65'
                        : accountIsCreator
                        ? 'border-[#38BDF8]/45'
                        : 'border-[#222731]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <OperatorAvatar
                        src={account.avatarUrl}
                        alt={account.gamerTag}
                        isVip={accountVipActive}
                        vipExpiresAt={account.vipExpiresAt}
                        isFounder={account.isFounder}
                        founderFrameStyle={account.founderFrameStyle}
                        gender={account.gender}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {cachedPlayer && onVisitPlayer ? (
                            <button
                              type="button"
                              onClick={() => onVisitPlayer(cachedPlayer)}
                              className="text-xs sm:text-sm font-bold text-[#F1F3F5] hover:text-[#E2A43B] truncate cursor-pointer text-left"
                            >
                              {account.gamerTag}
                            </button>
                          ) : (
                            <span className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
                              {account.gamerTag}
                            </span>
                          )}
                          {accountIsCreator && (
                            <VerifiedCreatorBadge size="xs" />
                          )}
                          {accountVipActive ? (
                            <span className="px-2 py-0.5 rounded-md bg-[#E2A43B]/15 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                              VIP{accountExpiryLabel ? ` · hasta ${accountExpiryLabel}` : ''}
                            </span>
                          ) : accountExpiryLabel ? (
                            <span className="px-2 py-0.5 rounded-md bg-[#251A1C] border border-[#4B272B] text-[10px] font-semibold text-[#FCA5A5]">
                              VIP Expirado
                            </span>
                          ) : null}
                          {account.isBanned && (
                            <span className="px-2 py-0.5 rounded-md bg-[#2C1618] border border-[#EF4444]/60 text-[10px] font-bold text-[#FCA5A5] inline-flex items-center gap-1">
                              <Ban className="w-3 h-3" aria-hidden="true" />
                              Baneada
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#8B93A1] truncate">
                          {account.role}
                          {account.codUid ? ` · ID: ${account.codUid}` : ''}
                        </p>
                        {account.isBanned && account.banReason && (
                          <p className="mt-1 text-[11px] text-[#FCA5A5]">
                            Motivo: {account.banReason}
                          </p>
                        )}
                        {(account.whatsappUrl ||
                          account.tiktokUrl ||
                          account.facebookUrl) && (
                          <div className="mt-1.5">
                            <SocialShortcutChips
                              whatsappUrl={account.whatsappUrl}
                              tiktokUrl={account.tiktokUrl}
                              facebookUrl={account.facebookUrl}
                              compact
                            />
                          </div>
                        )}
                        {actionMsg && (
                          <p
                            role="status"
                            className={`mt-1 text-[11px] font-medium ${
                              actionMsg.ok ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                            }`}
                          >
                            {actionMsg.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={Boolean(creatorBusyUserId)}
                        onClick={() => {
                          if (accountIsCreator) {
                            setCreatorDeactivateError('');
                            setPendingDeactivateCreator(account);
                          } else {
                            setCreatorActivationError('');
                            setPendingCreatorActivation({
                              kind: 'manual',
                              account,
                            });
                          }
                        }}
                        className={`h-9 px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 transition-colors ${
                          accountIsCreator
                            ? 'bg-[#2C1618] hover:bg-[#3D1D20] border border-[#EF4444]/50 text-[#FCA5A5]'
                            : 'bg-gradient-to-r from-[#0284C7] to-[#2563EB] hover:brightness-110 border border-[#38BDF8]/60 text-white'
                        }`}
                      >
                        {isBusy ? (
                          <span>Guardando...</span>
                        ) : accountIsCreator ? (
                          <>
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Desactivar Creador</span>
                          </>
                        ) : (
                          <>
                            <Video className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Activar Creador</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setVipControlError('');
                          setVipControlState({
                            target: {
                              id: account.id,
                              gamerTag: account.gamerTag,
                              avatarUrl: account.avatarUrl,
                              isVip: accountVipActive,
                              vipExpiresAt: account.vipExpiresAt,
                              gender: account.gender,
                            },
                            initialMode: accountVipActive ? 'revoke' : 'promo_1m',
                          });
                        }}
                        className="h-9 px-3 py-1.5 rounded-lg bg-[#221B0D] hover:bg-[#302612] border border-[#E2A43B]/55 text-[#FDE68A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Crown className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                        <span>{accountVipActive ? 'Gestionar / Revocar VIP' : 'Activar VIP'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setBanModalError('');
                          setBanModalTarget({
                            id: account.id,
                            gamerTag: account.gamerTag,
                            avatarUrl: account.avatarUrl,
                            role: account.role,
                            isVip: accountVipActive,
                            vipExpiresAt: account.vipExpiresAt,
                            isCreator: accountIsCreator,
                            isBanned: Boolean(account.isBanned),
                            banReason: account.banReason,
                            gender: account.gender,
                          });
                        }}
                        className={`h-9 px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          account.isBanned
                            ? 'bg-[#102419] hover:bg-[#163223] border-emerald-500/55 text-[#6EE7B7]'
                            : 'bg-[#2C1618] hover:bg-[#3D1D20] border-[#EF4444]/55 text-[#FCA5A5]'
                        }`}
                      >
                        {account.isBanned ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Quitar baneo</span>
                          </>
                        ) : (
                          <>
                            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Banear cuenta</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Lista rápida de Creadores Activos en la comunidad */}
          {(() => {
            const activeCreators = Object.values(extraPlayersById)
              .filter(
                (p) =>
                  !p.isFounder &&
                  Boolean(p.isCreator || p.isVerifiedCreator)
              )
              .sort((a, b) => a.gamerTag.localeCompare(b.gamerTag, 'es'));

            if (activeCreators.length === 0) return null;
            return (
              <div className="pt-3 border-t border-[#232A36] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#7DD3FC]">
                    Creadores Verificados Activos ({activeCreators.length})
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeCreators.map((creator) => {
                    const isBusy = creatorBusyUserId === creator.id;
                    const actionMsg = creatorActionMsgById[creator.id];
                    const asAccount: FounderCreatorAccountRecord = {
                      id: creator.id,
                      gamerTag: creator.gamerTag,
                      codUid: creator.codUid,
                      role: creator.role,
                      avatarUrl: creator.avatarUrl,
                      isVip: creator.isVip,
                      vipExpiresAt: creator.vipExpiresAt,
                      isFounder: false,
                      isCreator: true,
                      isVerifiedCreator: true,
                      creatorStatus: creator.creatorStatus ?? 'approved',
                      whatsappUrl: creator.whatsappUrl,
                      tiktokUrl: creator.tiktokUrl,
                      facebookUrl: creator.facebookUrl,
                      gender: creator.gender,
                      isOnline: creator.isOnline,
                    };
                    return (
                      <div
                        key={creator.id}
                        className="p-2.5 rounded-xl bg-[#0E1116] border border-[#38BDF8]/35 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <OperatorAvatar
                            src={creator.avatarUrl}
                            alt={creator.gamerTag}
                            isVip={creator.isVip}
                            vipExpiresAt={creator.vipExpiresAt}
                            gender={creator.gender}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 flex-wrap">
                              {onVisitPlayer ? (
                                <button
                                  type="button"
                                  onClick={() => onVisitPlayer(creator)}
                                  className="text-xs font-bold text-[#F1F3F5] hover:text-[#38BDF8] truncate cursor-pointer"
                                >
                                  {creator.gamerTag}
                                </button>
                              ) : (
                                <span className="text-xs font-bold text-[#F1F3F5] truncate">
                                  {creator.gamerTag}
                                </span>
                              )}
                              <VerifiedCreatorBadge size="xs" />
                            </div>
                            {actionMsg && (
                              <p
                                className={`text-[10px] ${
                                  actionMsg.ok ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                                }`}
                              >
                                {actionMsg.message}
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={Boolean(creatorBusyUserId)}
                          onClick={() => {
                            setCreatorDeactivateError('');
                            setPendingDeactivateCreator(asAccount);
                          }}
                          className="h-8 px-2.5 rounded-lg bg-[#24161A] hover:bg-[#321D23] border border-[#EF4444]/45 text-[#FCA5A5] text-[11px] font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {isBusy ? 'Guardando...' : 'Desactivar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* Moderación de Eventos y Sorteos de la Comunidad (Solo Director Fundador Eddyboom28) */}
      {isStrictFounder && founderSectionTab === 'finanzas' && (
        <section className="bg-[#14171C] border border-[#E2A43B]/40 rounded-2xl p-5 sm:p-6 space-y-4">
          {(() => {
            const activeEvents = hasDirectEventsSnapshot
              ? directEvents
              : directEvents.length > 0
              ? directEvents
              : creatorEvents;
            const pendingPayEvents = activeEvents.filter(
              isCreatorEventPendingPayment
            );
            const openEvents = activeEvents.filter(isCreatorEventActive);
            const closedEvents = activeEvents.filter(isCreatorEventClosed);
            const visibleEvents =
              eventFilter === 'pendientes'
                ? pendingPayEvents
                : eventFilter === 'activos'
                ? openEvents
                : eventFilter === 'cerrados'
                ? closedEvents
                : activeEvents;

            return (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2 flex-wrap">
                      <Trophy className="w-5 h-5 text-[#FACC15]" aria-hidden="true" />
                      <span>Eventos y Paquetes (USD)</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-mono-tabular font-bold ${
                          pendingPayEvents.length > 0
                            ? 'bg-[#EF4444] text-white'
                            : 'bg-[#1D232D] border border-[#2C3442] text-[#FDE68A]'
                        }`}
                      >
                        {pendingPayEvents.length > 0
                          ? `${pendingPayEvents.length} por confirmar`
                          : activeEvents.length}
                      </span>
                    </h2>
                    <p className="mt-0.5 text-xs text-[#9CA3AF]">
                      Administra los 3 paquetes escalonados en <strong className="text-[#FDE68A]">event_package_tiers</strong> y confirma las referencias USD de eventos en Zona Creadores.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={refreshingEvents}
                      onClick={() => refreshCreatorEventsDirect(true, true)}
                      className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border border-[#E2A43B]/45 bg-[#1D232D] hover:bg-[#262E3B] text-[#FDE68A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 transition-colors"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-[#FACC15] ${
                          refreshingEvents ? 'animate-spin' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {refreshingEvents ? 'Actualizando...' : 'Actualizar'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEventFilter('todas')}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        eventFilter === 'todas'
                          ? 'bg-[#1F252F] border-[#38BDF8]/60 text-[#F1F3F5]'
                          : 'bg-[#0E1116] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      Todos ({activeEvents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setEventFilter('pendientes')}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        eventFilter === 'pendientes'
                          ? 'bg-[#2B2212] border-[#FACC15]/60 text-[#FDE68A]'
                          : 'bg-[#0E1116] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      Pago ${CREATOR_EVENT_FEE_USD} ({pendingPayEvents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setEventFilter('activos')}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        eventFilter === 'activos'
                          ? 'bg-[#15291E] border-emerald-500/50 text-[#6EE7B7]'
                          : 'bg-[#0E1116] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      Activos ({openEvents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setEventFilter('cerrados')}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        eventFilter === 'cerrados'
                          ? 'bg-[#251A1C] border-[#EF4444]/45 text-[#FCA5A5]'
                          : 'bg-[#0E1116] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      Cerrados ({closedEvents.length})
                    </button>
                  </div>
                </div>

                <FounderEventPackageTiersCard founderProfile={profile} />

                {eventsErrorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
                  >
                    {eventsErrorMsg}
                  </div>
                )}

                {visibleEvents.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
                    {refreshingEvents
                      ? 'Consultando eventos en creator_events...'
                      : 'No hay eventos en esta categoría todavía.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {visibleEvents.map((ev) => {
                      const cachedCreator = extraPlayersById[ev.creatorId];
                      const feedback = eventActionMsgById[ev.id];
                      const isDraftEv = isCreatorEventDraft(ev);
                      const isPendingPay = isCreatorEventPendingPayment(ev);
                      const isPendingReviewEv = isCreatorEventPendingReview(ev);
                      const isApprovedEv = isCreatorEventApproved(ev);
                      const isRejectedEv = isCreatorEventRejected(ev);
                      const isActiveEv = isCreatorEventActive(ev);
                      const isClosedEv = isCreatorEventClosed(ev);
                      const statusLabel = getCreatorEventStatusLabel(ev);
                      const modalityLabel =
                        ev.modality === 'internal' ? 'Interno' : 'Por Escuadras';
                      return (
                        <div
                          key={ev.id}
                          className={`p-4 rounded-xl bg-[#0E1116] border space-y-3 ${
                            isPendingReviewEv
                              ? 'border-[#FACC15]/45'
                              : 'border-[#252B36]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <OperatorAvatar
                                src={cachedCreator?.avatarUrl || ev.creatorAvatar}
                                alt={cachedCreator?.gamerTag || ev.creatorName}
                                isVip={ev.creatorIsVip}
                                vipExpiresAt={ev.creatorVipExpiresAt}
                                isFounder={ev.creatorIsFounder}
                                founderFrameStyle={ev.creatorFounderFrameStyle}
                                gender={ev.creatorGender}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {cachedCreator && onVisitPlayer ? (
                                    <button
                                      type="button"
                                      onClick={() => onVisitPlayer(cachedCreator)}
                                      className="text-sm font-bold text-[#F1F3F5] hover:text-[#E2A43B] cursor-pointer"
                                    >
                                      {cachedCreator.gamerTag}
                                    </button>
                                  ) : (
                                    <span className="text-sm font-bold text-[#F1F3F5]">
                                      {ev.creatorName}
                                    </span>
                                  )}
                                  {ev.creatorIsVerifiedCreator && (
                                    <VerifiedCreatorBadge size="xs" />
                                  )}
                                </div>
                                <p className="text-[11px] text-[#8B93A1]">
                                  {modalityLabel} · {ev.durationDays} días · Inscripción:{' '}
                                  <span className="text-[#FDE68A]">{ev.entryFee}</span> ·{' '}
                                  <span className="font-mono-tabular text-[#BAE6FD]">
                                    {ev.participantsCount}
                                    {ev.maxParticipants
                                      ? ` / ${ev.maxParticipants}`
                                      : ''}{' '}
                                    inscritos
                                  </span>
                                </p>
                              </div>
                            </div>

                            <span
                              className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                                isDraftEv
                                  ? 'bg-[#1B212D] border-[#64748B]/55 text-[#CBD5E1]'
                                  : isApprovedEv
                                  ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
                                  : isPendingReviewEv
                                  ? 'bg-[#2B2212] border-amber-500/45 text-[#FDE68A]'
                                  : isClosedEv
                                  ? 'bg-[#1E242E] border-[#333C4A] text-[#CBD5E1]'
                                  : 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                              }`}
                            >
                              {statusLabel}
                            </span>
                          </div>

                          {ev.publishPaymentRef && (
                            <div className="p-2.5 rounded-lg bg-[#141821] border border-[#252D3D] flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="text-[#9CA3AF]">
                                Referencia pago de publicación ($
                                {CREATOR_EVENT_FEE_USD} USD):
                              </span>
                              <span className="font-mono-tabular font-bold text-[#6EE7B7]">
                                {ev.publishPaymentRef}
                              </span>
                            </div>
                          )}

                          <div className="space-y-1">
                            <h3 className="text-sm font-bold text-[#F1F3F5]">
                              {ev.title}
                            </h3>
                            {ev.description && (
                              <p className="text-xs text-[#D1D5DB] whitespace-pre-line">
                                {ev.description}
                              </p>
                            )}
                            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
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
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {!isActiveEv && (
                              <button
                                type="button"
                                disabled={Boolean(eventBusyId)}
                                onClick={() =>
                                  handleCreatorEventAction(ev, 'approve')
                                }
                                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#05120A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {eventBusyId === `${ev.id}-approve`
                                    ? 'Aprobando...'
                                    : '✅ Aprobar'}
                                </span>
                              </button>
                            )}

                            {!isPendingReviewEv && (
                              <button
                                type="button"
                                disabled={Boolean(eventBusyId)}
                                onClick={() =>
                                  handleCreatorEventAction(ev, 'review')
                                }
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2B2212] hover:bg-[#3A2E17] disabled:opacity-45 border border-[#E2A43B]/45 text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {eventBusyId === `${ev.id}-review`
                                    ? 'Actualizando...'
                                    : '🔍 En revisión'}
                                </span>
                              </button>
                            )}

                            {!isRejectedEv && (
                              <button
                                type="button"
                                disabled={Boolean(eventBusyId)}
                                onClick={() =>
                                  handleCreatorEventAction(ev, 'reject')
                                }
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2C1618] hover:bg-[#3D1D20] disabled:opacity-45 border border-[#EF4444]/45 text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>❌ Rechazar</span>
                              </button>
                            )}

                            {isActiveEv && (
                              <button
                                type="button"
                                disabled={Boolean(eventBusyId)}
                                onClick={() =>
                                  handleCreatorEventAction(ev, 'close')
                                }
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2B2212] hover:bg-[#3A2D16] disabled:opacity-45 border border-[#FACC15]/45 text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {eventBusyId === `${ev.id}-close`
                                    ? 'Cerrando...'
                                    : 'Cerrar inscripciones'}
                                </span>
                              </button>
                            )}

                            {confirmDeleteEventId === ev.id ? (
                              <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#231214] border border-[#EF4444]/50">
                                <span className="text-[11px] font-medium text-[#FECACA]">
                                  ¿Eliminar este evento?
                                </span>
                                <button
                                  type="button"
                                  disabled={Boolean(eventBusyId)}
                                  onClick={() =>
                                    handleDeleteCreatorEventRow(ev)
                                  }
                                  className="min-h-[28px] px-2.5 py-0.5 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer transition-colors"
                                >
                                  {eventBusyId === `${ev.id}-delete`
                                    ? 'Eliminando...'
                                    : 'Confirmar'}
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(eventBusyId)}
                                  onClick={() => setConfirmDeleteEventId(null)}
                                  className="min-h-[28px] px-2 py-0.5 rounded-md bg-[#181C23] hover:bg-[#232934] border border-[#2E3542] text-[#D1D5DB] text-[11px] font-medium cursor-pointer transition-colors"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={Boolean(eventBusyId)}
                                onClick={() => setConfirmDeleteEventId(ev.id)}
                                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#1A1113] hover:bg-[#2C1618] disabled:opacity-45 border border-[#EF4444]/35 text-[#F87171] hover:text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Eliminar</span>
                              </button>
                            )}
                          </div>

                          {feedback && (
                            <p
                              role="status"
                              className={`text-xs px-2.5 py-1.5 rounded-lg border ${
                                feedback.ok
                                  ? 'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]'
                                  : 'bg-[#2B1618] border-[#5B2228] text-[#FCA5A5]'
                              }`}
                            >
                              {feedback.message}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}
        </section>
      )}

      {/* Bandeja de Reportes de Usuarios (public.user_reports) */}
      {isStrictFounder && founderSectionTab === 'finanzas' && (() => {
        const pendingCount = userReports.filter((r) => r.status === 'pending').length;
        const visibleReports =
          reportFilter === 'pending'
            ? userReports.filter((r) => r.status === 'pending')
            : userReports;

        const buildPlayerFromReportSide = (
          id: string,
          gamerTag: string,
          avatarUrl?: string,
          isVip?: boolean,
          vipExpiresAt?: string | null,
          gender?: OtherPlayerProfile['gender'],
          isCreator?: boolean,
          isBanned?: boolean,
          banReason?: string | null
        ): OtherPlayerProfile => {
          const existing = extraPlayersById[id];
          if (existing) return existing;
          return {
            id,
            gamerTag,
            codUid: '',
            role: 'Flex',
            gender: gender ?? null,
            statusText: '',
            avatarUrl: avatarUrl || '',
            equippedRankId: 'novato',
            unlockedRankIds: ['novato'],
            xp: 0,
            isOnline: false,
            isVip: Boolean(isVip),
            vipExpiresAt: vipExpiresAt ?? null,
            isVerifiedCreator: Boolean(isCreator),
            isBanned: Boolean(isBanned),
            banReason: banReason ?? null,
            friendsList: [],
            privacy: {
              rank: 'todos',
              badges: 'todos',
              friends: 'todos',
              wall: 'todos',
              gifts: 'todos',
              contactMode: 'publico',
            },
            receivedGifts: [],
          };
        };

        return (
          <section className="bg-[#14171C] border border-[#3B2226] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
                  <Flag className="w-5 h-5 text-[#F87171]" aria-hidden="true" />
                  <span>Reportes de usuarios</span>
                </h2>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  Bandeja de moderación desde{' '}
                  <span className="text-[#E5E7EB]">public.user_reports</span> ·{' '}
                  {pendingCount} pendiente{pendingCount === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl bg-[#0E1116] border border-[#232832] p-0.5">
                  <button
                    type="button"
                    onClick={() => setReportFilter('pending')}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      reportFilter === 'pending'
                        ? 'bg-[#3D191E] text-[#FECACA]'
                        : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                    }`}
                  >
                    Pendientes ({pendingCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportFilter('all')}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      reportFilter === 'all'
                        ? 'bg-[#252B36] text-[#F1F3F5]'
                        : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                    }`}
                  >
                    Todos ({userReports.length})
                  </button>
                </div>
                <button
                  type="button"
                  disabled={userReportsLoading}
                  onClick={() => refreshUserReportsDirect(true)}
                  className="min-h-[34px] px-3 py-1 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2F3746] text-xs font-semibold text-[#D1D5DB] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${userReportsLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Actualizar</span>
                </button>
              </div>
            </div>

            {userReportsError && (
              <div
                role="alert"
                className="text-xs px-3 py-2 rounded-xl bg-[#2B1618] border border-[#5B2228] flex flex-wrap items-center justify-between gap-2 text-[#FCA5A5]"
              >
                <span className="min-w-0 flex-1">{userReportsError}</span>
                <button
                  type="button"
                  disabled={userReportsLoading}
                  onClick={() => refreshUserReportsDirect(true)}
                  className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#3D1D20] hover:bg-[#4F2428] border border-[#EF4444]/45 text-[11px] font-bold text-[#FECACA] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>Reintentar</span>
                </button>
              </div>
            )}

            {!hasLoadedReportsOnce && userReports.length === 0 ? (
              <ReportsListSkeleton count={3} />
            ) : visibleReports.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
                {reportFilter === 'pending'
                  ? 'No hay reportes pendientes por revisar.'
                  : 'No hay reportes registrados en public.user_reports.'}
              </div>
            ) : (
              <div className="space-y-3">
                {visibleReports.map((report) => {
                  const statusMeta =
                    report.status === 'banned'
                      ? {
                          label: 'Baneado',
                          cls: 'bg-[#3D191E] border-[#EF4444]/55 text-[#FCA5A5]',
                        }
                      : report.status === 'dismissed'
                      ? {
                          label: 'Descartado',
                          cls: 'bg-[#1D222B] border-[#333B48] text-[#9CA3AF]',
                        }
                      : {
                          label: 'Pendiente',
                          cls: 'bg-[#2C210F] border-[#E2A43B]/55 text-[#FDE68A]',
                        };
                  const feedback = reportActionMsgById[report.id];
                  const reportedPlayerObj = buildPlayerFromReportSide(
                    report.reportedUserId,
                    report.reportedHandle,
                    report.reportedAvatar,
                    report.reportedIsVip,
                    report.reportedVipExpiresAt,
                    report.reportedGender,
                    report.reportedIsCreator,
                    report.reportedIsBanned,
                    report.reportedBanReason
                  );

                  return (
                    <div
                      key={report.id}
                      className="p-4 rounded-xl bg-[#0E1116] border border-[#262C37] space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${statusMeta.cls}`}
                            >
                              {statusMeta.label}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#18202B] border border-[#2B3749] text-[10px] font-semibold text-[#BAE6FD]">
                              {formatReportContextLabel(report.context)}
                            </span>
                            <span className="text-[11px] text-[#8B93A1]">
                              {new Date(report.createdAt).toLocaleString('es-ES', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-[#E5E7EB]">
                            <span className="text-[#9CA3AF]">Reportó:</span>{' '}
                            <strong className="text-[#F1F3F5]">
                              @{report.reporterHandle}
                            </strong>{' '}
                            <span className="text-[#6B7280]">→</span>{' '}
                            <span className="text-[#9CA3AF]">Reportado:</span>{' '}
                            <strong className="text-[#FCA5A5]">
                              @{report.reportedHandle}
                            </strong>
                          </p>
                          <p className="text-xs text-[#FDE68A] font-semibold">
                            Motivo: {report.reason}
                          </p>
                          {report.details && (
                            <p className="text-xs text-[#CBD5E1] bg-[#141820] border border-[#222834] rounded-lg px-3 py-2 leading-relaxed">
                              {report.details}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {onOpenPrivateChat && (
                          <button
                            type="button"
                            onClick={() => onOpenPrivateChat(reportedPlayerObj)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#142230] hover:bg-[#1B2F42] border border-[#38BDF8]/45 text-[#BAE6FD] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Enviar mensaje</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setBanModalError('');
                            setPendingBanReportId(report.id);
                            setBanModalTarget({
                              id: report.reportedUserId,
                              gamerTag: report.reportedHandle,
                              avatarUrl: report.reportedAvatar,
                              isVip: report.reportedIsVip,
                              vipExpiresAt: report.reportedVipExpiresAt,
                              isCreator: report.reportedIsCreator,
                              isBanned: Boolean(report.reportedIsBanned),
                              banReason: report.reportedBanReason ?? report.reason,
                              gender: report.reportedGender,
                            });
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2C1618] hover:bg-[#3D1D20] border border-[#EF4444]/55 text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Banear cuenta</span>
                        </button>

                        {report.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => {
                              setDismissReportError('');
                              setPendingDismissReport(report);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1A1F28] hover:bg-[#252C38] border border-[#323A49] text-[#D1D5DB] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Descartar</span>
                          </button>
                        )}
                      </div>

                      {feedback && (
                        <p
                          role="status"
                          className={`text-xs px-2.5 py-1.5 rounded-lg border ${
                            feedback.ok
                              ? 'bg-[#15291E] border-emerald-500/40 text-[#6EE7B7]'
                              : 'bg-[#2B1618] border-[#5B2228] text-[#FCA5A5]'
                          }`}
                        >
                          {feedback.message}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })()}

      {/* Sección compacta: Auditoría de Moderación (moderation_audit_log) */}
      {isStrictFounder && founderSectionTab === 'finanzas' && (
        <section className="bg-[#14171C] border border-[#E2A43B]/35 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
                <History className="w-5 h-5 text-[#FBBF24]" aria-hidden="true" />
                <span>Auditoría</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Últimos cambios de VIP y baneos desde{' '}
                <span className="text-[#E5E7EB]">moderation_audit_log</span>
              </p>
            </div>
            <button
              type="button"
              disabled={auditLoading}
              onClick={() => refreshAuditLogDirect(true)}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2F3746] text-xs font-semibold text-[#D1D5DB] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Actualizar</span>
            </button>
          </div>

          {auditError && (
            <div
              role="alert"
              className="text-xs px-3 py-2 rounded-xl bg-[#2B1618] border border-[#5B2228] flex flex-wrap items-center justify-between gap-2 text-[#FCA5A5]"
            >
              <span className="min-w-0 flex-1">{auditError}</span>
              <button
                type="button"
                disabled={auditLoading}
                onClick={() => refreshAuditLogDirect(true)}
                className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#3D1D20] hover:bg-[#4F2428] border border-[#EF4444]/45 text-[11px] font-bold text-[#FECACA] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Reintentar</span>
              </button>
            </div>
          )}

          {!hasLoadedAuditOnce && auditEntries.length === 0 ? (
            <ReportsListSkeleton count={3} />
          ) : auditEntries.filter((e) => isWithinFounderRetention(e.createdAt)).length === 0 ? (
            <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
              Sin registros en{' '}
              <span className="text-[#E5E7EB]">moderation_audit_log</span> en los últimos {FOUNDER_RETENTION_DAYS} días.
            </div>
          ) : (
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {auditEntries
                .filter((entry) => isWithinFounderRetention(entry.createdAt))
                .map((entry) => {
                const lowerAction = entry.actionType.toLowerCase();
                const isBan =
                  lowerAction.includes('ban') && !lowerAction.includes('unban');
                const isUnban = lowerAction.includes('unban');
                const isVip = lowerAction.includes('vip');
                const badgeCls = isBan
                  ? 'bg-[#3D191E] border-[#EF4444]/50 text-[#FCA5A5]'
                  : isUnban
                  ? 'bg-emerald-500/15 border-emerald-500/45 text-[#6EE7B7]'
                  : isVip
                  ? 'bg-[#241B0D] border-[#E2A43B]/55 text-[#FDE68A]'
                  : 'bg-[#1D2430] border-[#333F52] text-[#CBD5E1]';
                const actionLabel = isBan
                  ? 'Baneo'
                  : isUnban
                  ? 'Desbaneo'
                  : isVip
                  ? 'VIP'
                  : entry.actionType;

                return (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl bg-[#0E1116] border border-[#222731] flex flex-wrap items-start justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${badgeCls}`}
                        >
                          {actionLabel}
                        </span>
                        <span className="text-xs font-bold text-[#F1F3F5]">
                          @{entry.targetHandle}
                        </span>
                        <span className="text-[10px] text-[#8B93A1]">
                          por {entry.actorLabel}
                        </span>
                      </div>
                      {entry.reason && (
                        <p className="text-xs text-[#CBD5E1] break-words">
                          {entry.reason}
                        </p>
                      )}
                    </div>
                    <span className="text-[10px] font-mono-tabular text-[#8B93A1] shrink-0">
                      {new Date(entry.createdAt).toLocaleString('es-ES', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Ranking de regalos más enviados (ubicado en Medallas & Regalos) */}
      {founderSectionTab === 'medallas' && (
      <section
        ref={topGiftsSectionRef}
        className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6 space-y-4 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#E2A43B]" aria-hidden="true" />
              <span>Ranking de Regalos Más Enviados</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Consulta directa a la vista <span className="text-[#E5E7EB]">founder_top_gifts</span> ordenada por envíos totales.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#0E1116] border border-[#232832] text-[11px] font-mono-tabular text-[#D1D5DB]">
            {metrics?.topGifts.length ?? 0} regalos
          </span>
        </div>

        {loading && !metrics ? (
          <div className="py-8 text-center text-xs text-[#9CA3AF]">
            Cargando ranking de regalos...
          </div>
        ) : !metrics || metrics.topGifts.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
            Todavía no hay registros en <span className="text-[#E5E7EB]">gift_transactions</span> para mostrar en el ranking.
          </div>
        ) : (
          <div className="space-y-2.5">
            {metrics.topGifts.map((item, idx) => {
              const completeCatalog =
                getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG);
              const matchedGift = completeCatalog.find(
                (g) =>
                  g.name.toLowerCase() === item.giftName.toLowerCase() ||
                  formatGiftDisplayName(g.name).toLowerCase() ===
                    item.giftName.toLowerCase()
              );
              return (
                <div
                  key={item.giftName.trim().toLowerCase()}
                  className="p-3 sm:p-3.5 rounded-xl bg-[#0E1116] border border-[#222731] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-[#E2A43B] text-[#0B0D10]'
                          : idx === 1
                          ? 'bg-[#D1D5DB] text-[#0B0D10]'
                          : idx === 2
                          ? 'bg-[#B45309] text-[#FEF3C7]'
                          : 'bg-[#1B2029] text-[#9CA3AF]'
                      }`}
                    >
                      #{idx + 1}
                    </span>

                    {matchedGift ? (
                      <GiftArtwork gift={matchedGift} size="sm" hideVipBadge />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-[#1A1F27] border border-[#2A313E] flex items-center justify-center shrink-0">
                        <Gift className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F1F3F5] truncate">
                        {formatGiftDisplayName(item.giftName)}
                      </p>
                      <p className="text-[11px] text-[#9CA3AF] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-[#6EE7B7]">
                          {item.founderFreeCount.toLocaleString('es-ES')} gratis Fundador
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-[#FBBF24] font-mono-tabular">
                          <Coins className="w-3 h-3" aria-hidden="true" />
                          {item.totalCoinsMoved.toLocaleString('es-ES')} LC movidos
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right ml-auto">
                    <p className="font-mono-tabular text-base font-bold text-[#F1F3F5]">
                      {item.totalSent.toLocaleString('es-ES')}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-[#8B93A1]">
                      envíos
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* PESTAÑA VIP: Resumen interactivo, solicitudes VIP, suscriptores filtrables y marcos */}
      {founderSectionTab === 'vip' && (() => {
        const allReqsForVip = hasDirectSnapshot
          ? directRequests
          : directRequests.length > 0
          ? directRequests
          : purchaseRequests;
        const vipPurchaseReqs = allReqsForVip.filter(
          (r) =>
            r.requestType === 'vip' && isPurchaseRequestActiveInFounderPanel(r)
        );
        const vipPendingReqs = vipPurchaseReqs.filter(
          (r) => r.status === 'pendiente'
        );
        const filteredSubs = (metrics?.vipSubscriptions ?? []).filter((sub) => {
          if (vipListFilter === 'activos') return sub.isVip;
          if (vipListFilter === 'regalados') return sub.giftedByFounder;
          if (vipListFilter === 'expirados') return !sub.isVip;
          return true;
        });
        const currentFrame: FounderFrameStyle =
          profile.founderFrameStyle ?? 'founder_png';

        return (
          <div className="space-y-5">
            {/* Selector de Marco VIP y de Fundador */}
            {onUpdateProfile && (
              <section className="bg-[#14171C] border border-[#E2A43B]/40 rounded-2xl p-4 sm:p-6 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-[#FBBF24]" aria-hidden="true" />
                      <span>Marcos VIP y de Fundador</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-[#9CA3AF]">
                      Elige el marco visible en tu avatar en todo COD LINK.
                    </p>
                  </div>
                  {frameSavedHint && (
                    <span className="text-[11px] font-bold text-[#6EE7B7]">
                      Marco guardado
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
                        title: 'Resplandor VIP',
                        desc: 'Halo dorado animado clásico sin marco PNG.',
                      },
                      {
                        id: 'none',
                        title: 'Sin marco',
                        desc: 'Avatar limpio con borde táctico discreto.',
                      },
                    ] as { id: FounderFrameStyle; title: string; desc: string }[]
                  ).map((option) => {
                    const active = currentFrame === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          onUpdateProfile({
                            ...profile,
                            founderFrameStyle: option.id,
                          });
                          setFrameSavedHint(true);
                          window.setTimeout(() => setFrameSavedHint(false), 2000);
                        }}
                        className={`p-3 rounded-xl border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#211B10] border-[#E2A43B] ring-1 ring-[#E2A43B]/35'
                            : 'bg-[#0F1216] border-[#252B36] hover:border-[#394252]'
                        }`}
                      >
                        <OperatorAvatar
                          src={profile.avatarUrl}
                          alt={option.title}
                          isVip
                          isFounder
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
                          <Check className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Solicitudes de suscripción VIP */}
            <section className="bg-[#14171C] border border-[#E2A43B]/35 rounded-2xl p-4 sm:p-6 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-[#FBBF24]" aria-hidden="true" />
                    <span>Solicitudes de suscripción VIP</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    Comprobantes privados protegidos en <strong className="text-[#FDE68A]">payment-receipts</strong>.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#2B2212] border border-[#E2A43B]/45 text-[11px] font-mono-tabular font-bold text-[#FDE68A]">
                  {vipPendingReqs.length} pendientes
                </span>
              </div>

              {vipPurchaseReqs.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
                  No hay solicitudes de suscripción VIP registradas aún.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {vipPurchaseReqs.slice(0, 20).map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded-xl bg-[#0E1116] border border-[#222731] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {req.receiptUrl ? (
                          <button
                            type="button"
                            onClick={() => setExpandedReceiptUrl(req.receiptUrl)}
                            className="w-11 h-11 rounded-lg overflow-hidden border border-[#2D3543] hover:border-[#E2A43B] shrink-0 cursor-pointer"
                            title="Ampliar comprobante privado"
                          >
                            <PrivateReceiptImage
                              src={req.receiptUrl}
                              alt={`Comprobante VIP de ${req.gamerTag}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-[#1A2029] border border-[#2D3543] flex items-center justify-center shrink-0">
                            <Crown className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
                            {req.gamerTag}
                          </p>
                          <p className="text-[11px] font-mono-tabular text-[#9CA3AF] truncate">
                            ${req.usdAmount.toFixed(2)} USD · {req.createdAtLabel}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            req.status === 'aprobado'
                              ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
                              : req.status === 'cancelado'
                              ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                              : 'bg-[#2B2212] border-amber-500/45 text-[#FDE68A]'
                          }`}
                        >
                          {req.status === 'aprobado'
                            ? 'Aprobado'
                            : req.status === 'cancelado'
                            ? 'Cancelado'
                            : 'Pendiente'}
                        </span>
                        {req.status === 'pendiente' && onApprovePurchaseRequest && (
                          <button
                            type="button"
                            disabled={Boolean(purchaseBusyId)}
                            onClick={() => handlePurchaseAction(req, 'approve')}
                            className="h-7 px-2.5 rounded-lg bg-[#15291E] hover:bg-[#1D3A2A] border border-emerald-500/50 text-[10px] font-bold text-[#6EE7B7] cursor-pointer disabled:opacity-50"
                          >
                            {purchaseBusyId === `${req.id}-approve`
                              ? 'Aprobando...'
                              : 'Aprobar'}
                          </button>
                        )}
                        {req.status === 'pendiente' && onCancelPurchaseRequest && (
                          <button
                            type="button"
                            disabled={Boolean(purchaseBusyId)}
                            onClick={() => handlePurchaseAction(req, 'cancel')}
                            className="h-7 px-2.5 rounded-lg bg-[#2B1618] hover:bg-[#3A1D20] border border-[#7F2932] text-[10px] font-bold text-[#FCA5A5] cursor-pointer disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Detalle de Suscripciones VIP (vip_subscriptions) */}
            <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
                    <Crown className="w-5 h-5 text-[#FBBF24]" aria-hidden="true" />
                    <span>Suscripciones VIP Registradas</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    Activos:{' '}
                    <strong className="text-[#6EE7B7]">
                      {metrics?.activeVipCount ?? 0}
                    </strong>{' '}
                    · Regalados por Fundador:{' '}
                    <strong className="text-[#FBBF24]">
                      {metrics?.giftedByFounderCount ?? 0}
                    </strong>
                  </p>
                </div>
                <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-[#0D1015] border border-[#222731]">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      { id: 'activos', label: 'Activos' },
                      { id: 'regalados', label: 'Regalados' },
                      { id: 'expirados', label: 'Expirados' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setVipListFilter(f.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                        vipListFilter === f.id
                          ? 'bg-[#E2A43B] text-[#0B0D10]'
                          : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSubs.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
                  No hay suscripciones en este filtro.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredSubs.slice(0, 40).map((sub) => {
                    const cachedPlayer = extraPlayersById[sub.userId];
                    const displayName =
                      sub.gamerTag || cachedPlayer?.gamerTag || sub.userId.slice(0, 8);
                    const displayAvatar =
                      sub.avatarUrl || cachedPlayer?.avatarUrl || '';
                    const expiryLabel = sub.expiresAt
                      ? new Date(sub.expiresAt).toLocaleDateString('es-ES', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Sin vencimiento';

                    return (
                      <div
                        key={sub.id}
                        className="p-3 rounded-xl bg-[#0E1116] border border-[#222731] flex flex-wrap items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <OperatorAvatar
                            src={displayAvatar}
                            alt={displayName}
                            isVip={sub.isVip}
                            vipExpiresAt={sub.expiresAt}
                            gender={cachedPlayer?.gender}
                            size="xs"
                          />
                          <div className="min-w-0">
                            {cachedPlayer && onVisitPlayer ? (
                              <button
                                type="button"
                                onClick={() => onVisitPlayer(cachedPlayer)}
                                className="text-xs font-semibold text-[#F1F3F5] hover:text-[#E2A43B] truncate cursor-pointer text-left"
                              >
                                {displayName}
                              </button>
                            ) : (
                              <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                                {displayName}
                              </p>
                            )}
                            <p className="text-[11px] text-[#8B93A1] truncate">
                              Expira: {expiryLabel}
                              {sub.grantedByEmail ? ` · Por ${sub.grantedByEmail}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                          {sub.giftedByFounder ? (
                            <span className="px-2 py-0.5 rounded-md bg-[#E2A43B]/15 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                              Regalado
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-[#1B222D] border border-[#2E3848] text-[10px] font-semibold text-[#CBD5E1]">
                              Pagado
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              sub.isVip
                                ? 'bg-[#172820] border border-emerald-500/40 text-[#6EE7B7]'
                                : 'bg-[#251A1C] border border-[#4B272B] text-[#FCA5A5]'
                            }`}
                          >
                            {sub.isVip ? 'Activo' : 'Expirado'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setVipControlError('');
                              setVipControlState({
                                target: {
                                  id: sub.userId,
                                  gamerTag: displayName,
                                  avatarUrl: displayAvatar,
                                  isVip: sub.isVip,
                                  vipExpiresAt: sub.expiresAt,
                                  gender: cachedPlayer?.gender,
                                },
                                initialMode: sub.isVip ? 'revoke' : 'promo_1m',
                              });
                            }}
                            className="h-7 px-2.5 rounded-lg bg-[#1A2029] hover:bg-[#242C38] border border-[#E2A43B]/45 text-[10px] font-bold text-[#FDE68A] cursor-pointer transition-colors"
                          >
                            {sub.isVip ? 'Gestionar / Revocar' : 'Reactivar VIP'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        );
      })()}

      {/* PESTAÑA MEDALLAS: Vitrina, progreso real y Comprar/Solicitar medalla con comprobante privado */}
      {founderSectionTab === 'medallas' && (
        <FounderMedalsTabPanel
          profile={profile}
          extraPlayersById={extraPlayersById}
          purchaseRequests={
            hasDirectSnapshot
              ? directRequests
              : directRequests.length > 0
              ? directRequests
              : purchaseRequests
          }
          onRefreshPurchaseRequests={async () => {
            await refreshPurchaseRequestsDirect(true, true);
            await onRefreshPurchaseRequests?.();
          }}
          onOwnLinkCoinsChanged={onOwnLinkCoinsChanged}
          onExpandReceipt={(url) => setExpandedReceiptUrl(url)}
        />
      )}

      <FounderDirectoryModal
        open={directoryModalMode !== null}
        mode={directoryModalMode ?? 'all_users'}
        profile={profile}
        vipSubscriptions={metrics?.vipSubscriptions ?? []}
        extraPlayersById={extraPlayersById}
        onVisitPlayer={onVisitPlayer}
        onOpenPrivateChat={onOpenPrivateChat}
        onOpenSendGift={onOpenSendGift}
        onManageVip={(target) => {
          setVipControlError('');
          setVipControlState({
            target,
            initialMode: target.isVip ? 'revoke' : 'promo_1m',
          });
        }}
        onSwitchMode={(nextMode) => setDirectoryModalMode(nextMode)}
        onClose={() => setDirectoryModalMode(null)}
      />

      {pendingCreatorActivation && (
        <CreatorActivationConfirmModal
          open
          target={{
            id: pendingCreatorActivation.account.id,
            gamerTag: pendingCreatorActivation.account.gamerTag,
            avatarUrl: pendingCreatorActivation.account.avatarUrl,
            role: pendingCreatorActivation.account.role,
            codUid: pendingCreatorActivation.account.codUid,
            isVip: pendingCreatorActivation.account.isVip,
            vipExpiresAt: pendingCreatorActivation.account.vipExpiresAt,
            gender: pendingCreatorActivation.account.gender,
            creatorStatus: pendingCreatorActivation.account.creatorStatus,
            creatorPlatform: pendingCreatorActivation.account.creatorPlatform,
            creatorDisplayName:
              pendingCreatorActivation.account.creatorDisplayName,
            creatorPaymentRef:
              pendingCreatorActivation.account.creatorPaymentRef,
            creatorFeePaid: pendingCreatorActivation.account.creatorFeePaid,
          }}
          busy={Boolean(creatorRequestBusyId || creatorBusyUserId)}
          errorMessage={creatorActivationError || null}
          onConfirm={async (origin) => {
            const target = pendingCreatorActivation;
            const ok =
              target.kind === 'request'
                ? await handleReviewCreatorRequest(
                    target.account,
                    'approved',
                    origin
                  )
                : await handleToggleVerifiedCreator(
                    target.account,
                    true,
                    origin
                  );
            if (ok) {
              setPendingCreatorActivation(null);
              setCreatorActivationError('');
            }
          }}
          onCancel={() => {
            if (!creatorRequestBusyId && !creatorBusyUserId) {
              setPendingCreatorActivation(null);
              setCreatorActivationError('');
            }
          }}
        />
      )}

      {pendingDeactivateCreator && (
        <ActionConfirmModal
          open
          accent="amber"
          badgeLabel="Rol de Creador"
          title="Desactivar Creador"
          itemName={`Retirar rol a ${pendingDeactivateCreator.gamerTag}`}
          description="Se retirará la insignia de Creador Verificado en su perfil y el acceso a publicar en Zona Creadores."
          recipientName={pendingDeactivateCreator.gamerTag}
          costLabel="Sin costo"
          warningText="Sus videos y eventos ya publicados permanecerán guardados, pero no podrá crear nuevos hasta reactivar el rol."
          confirmLabel="Confirmar desactivación"
          cancelLabel="Cancelar"
          busy={creatorBusyUserId === pendingDeactivateCreator.id}
          errorMessage={creatorDeactivateError || null}
          onConfirm={async () => {
            const ok = await handleToggleVerifiedCreator(
              pendingDeactivateCreator,
              false
            );
            if (ok) {
              setPendingDeactivateCreator(null);
              setCreatorDeactivateError('');
            }
          }}
          onCancel={() => {
            if (!creatorBusyUserId) {
              setPendingDeactivateCreator(null);
              setCreatorDeactivateError('');
            }
          }}
        />
      )}

      {vipControlState && (
        <FounderVipControlModal
          open
          target={vipControlState.target}
          initialMode={vipControlState.initialMode}
          busy={vipControlBusy}
          errorMessage={vipControlError || null}
          onConfirm={async ({ enabled, durationDays, source, note }) => {
            setVipControlError('');
            setVipControlBusy(true);
            try {
              const targetId = vipControlState.target.id;
              const res = await founderSetVip({
                targetUserId: targetId,
                enabled,
                durationDays,
                source,
                note,
              });
              setCreatorActionMsgById((prev) => ({
                ...prev,
                [targetId]: { ok: res.ok, message: res.message },
              }));
              if (!res.ok) {
                setVipControlError(res.message);
                return;
              }
              const nextExpiry = enabled ? res.vipExpiresAt ?? null : null;
              setManualSearchResults((prev) =>
                prev.map((item) =>
                  item.id === targetId
                    ? { ...item, isVip: enabled, vipExpiresAt: nextExpiry }
                    : item
                )
              );
              setMetrics((prev) => {
                if (!prev) return prev;
                const nextSubs = prev.vipSubscriptions.map((s) =>
                  s.userId === targetId
                    ? {
                        ...s,
                        isVip: enabled,
                        expiresAt: nextExpiry,
                        giftedByFounder: enabled && source === 'promo_1m',
                      }
                    : s
                );
                return {
                  ...prev,
                  activeVipCount: nextSubs.filter((s) => s.isVip).length,
                  vipSubscriptions: nextSubs,
                };
              });
              onFounderVipUpdated?.(targetId, enabled, nextExpiry);
              refreshAuditLogDirect().catch(() => {});
              setVipControlState(null);
            } catch (err) {
              setVipControlError(
                formatSafeModerationError(
                  err,
                  'No se pudo actualizar la suscripción VIP.'
                )
              );
            } finally {
              setVipControlBusy(false);
            }
          }}
          onCancel={() => {
            if (!vipControlBusy) {
              setVipControlState(null);
              setVipControlError('');
            }
          }}
        />
      )}

      {banModalTarget && (
        <FounderBanConfirmModal
          open
          target={banModalTarget}
          busy={banModalBusy}
          errorMessage={banModalError || null}
          onConfirm={async ({ banned, reason }) => {
            setBanModalError('');
            setBanModalBusy(true);
            try {
              const targetId = banModalTarget.id;
              const targetHandle = banModalTarget.gamerTag;
              const res = await founderSetBan({
                targetUserId: targetId,
                targetHandle,
                banned,
                reason,
              });
              setCreatorActionMsgById((prev) => ({
                ...prev,
                [targetId]: { ok: res.ok, message: res.message },
              }));
              if (!res.ok) {
                setBanModalError(res.message);
                return;
              }
              setManualSearchResults((prev) =>
                prev.map((item) =>
                  item.id === targetId
                    ? {
                        ...item,
                        isBanned: banned,
                        banReason: banned ? res.banReason ?? reason ?? null : null,
                        bannedAt: banned ? res.bannedAt ?? new Date().toISOString() : null,
                      }
                    : item
                )
              );
              setUserReports((prev) =>
                prev.map((rep) => {
                  if (rep.id === pendingBanReportId && banned) {
                    return { ...rep, status: 'banned', reportedIsBanned: true, reportedBanReason: res.banReason ?? reason ?? null };
                  }
                  if (rep.reportedUserId === targetId) {
                    return {
                      ...rep,
                      reportedIsBanned: banned,
                      reportedBanReason: banned ? res.banReason ?? reason ?? null : null,
                    };
                  }
                  return rep;
                })
              );
              if (pendingBanReportId && banned) {
                await updateUserReportStatusAsFounder({
                  reportId: pendingBanReportId,
                  status: 'banned',
                  currentUser: profile,
                });
                setReportActionMsgById((prev) => ({
                  ...prev,
                  [pendingBanReportId]: {
                    ok: true,
                    message: 'Cuenta baneada, aviso publicado en el feed y reporte actualizado.',
                  },
                }));
              }
              onFounderBanUpdated?.(
                targetId,
                banned,
                banned ? res.banReason ?? reason ?? null : null,
                banned ? res.bannedAt ?? new Date().toISOString() : null
              );
              if (banned) {
                await onModerationFeedChanged?.();
              }
              refreshAuditLogDirect().catch(() => {});
              setPendingBanReportId(null);
              setBanModalTarget(null);
            } catch (err) {
              setBanModalError(
                formatSafeModerationError(
                  err,
                  'No se pudo actualizar el estado de baneo.'
                )
              );
            } finally {
              setBanModalBusy(false);
            }
          }}
          onCancel={() => {
            if (!banModalBusy) {
              setPendingBanReportId(null);
              setBanModalTarget(null);
              setBanModalError('');
            }
          }}
        />
      )}

      {pendingDismissReport && (
        <ActionConfirmModal
          open
          title="Descartar reporte"
          itemName={`Reporte contra @${pendingDismissReport.reportedHandle}`}
          description={`Motivo indicado por @${pendingDismissReport.reporterHandle}: "${pendingDismissReport.reason}".`}
          costLabel="Sin sanción"
          isFreeFounder
          badgeLabel="Moderación"
          confirmLabel="Descartar reporte"
          cancelLabel="Cancelar"
          busy={dismissReportBusy}
          busyLabel="Descartando..."
          errorMessage={dismissReportError || null}
          accent="amber"
          onConfirm={async () => {
            setDismissReportError('');
            setDismissReportBusy(true);
            try {
              const targetReport = pendingDismissReport;
              const res = await updateUserReportStatusAsFounder({
                reportId: targetReport.id,
                status: 'dismissed',
                currentUser: profile,
              });
              if (!res.ok) {
                setDismissReportError(res.message);
                return;
              }
              setUserReports((prev) =>
                prev.map((r) =>
                  r.id === targetReport.id
                    ? { ...r, status: 'dismissed', reviewedAt: new Date().toISOString() }
                    : r
                )
              );
              setReportActionMsgById((prev) => ({
                ...prev,
                [targetReport.id]: { ok: true, message: res.message },
              }));
              setPendingDismissReport(null);
            } finally {
              setDismissReportBusy(false);
            }
          }}
          onCancel={() => {
            if (!dismissReportBusy) {
              setPendingDismissReport(null);
              setDismissReportError('');
            }
          }}
        />
      )}
    </div>
  );
};
