import { type ComponentType, useEffect, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BellRing,
  BookOpen,
  Coins,
  Crosshair,
  Crown,
  Gift,
  Home,
  Megaphone,
  MessageCircle,
  Phone,
  PhoneOff,
  Shield,
  ShieldCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { AccountSuspendedScreen } from './components/AccountSuspendedScreen';
import { AnnouncementsView } from './components/AnnouncementsView';
import { ArmeriaView, PostInteractionSnapshot } from './components/ArmeriaView';
import { BottomNav } from './components/BottomNav';
import { BundleMedalRedeemModal } from './components/BundleMedalRedeemModal';
import { CodLinkLogo } from './components/CodLinkLogo';
import { ConnectedPlayersModal } from './components/ConnectedPlayersModal';
import { CreateSquadModal } from './components/CreateSquadModal';
import { CreatorTutorialModal } from './components/CreatorTutorialModal';
import { CreatorZoneView } from './components/CreatorZoneView';
import { EconomyModal, EconomyModalFocus } from './components/EconomyModal';
import { EscuadraView } from './components/EscuadraView';
import { FeedView } from './components/FeedView';
import { FounderCoinTransferModal } from './components/FounderCoinTransferModal';
import { FounderGiftBundleModal } from './components/FounderGiftBundleModal';
import { FounderPanelView } from './components/FounderPanelView';
import { FriendRequestsModal } from './components/FriendRequestsModal';
import {
  NotificationPanelTab,
  NotificationsModal,
} from './components/NotificationsModal';
import { OnboardingScreen } from './components/OnboardingScreen';
import { OnlineFriendsModal } from './components/OnlineFriendsModal';
import { OperatorAvatar } from './components/OperatorAvatar';
import { PasswordRecoveryModal } from './components/PasswordRecoveryModal';
import { PlayerSearchModal } from './components/PlayerSearchModal';
import { PostShareContext } from './components/PostInteractionsBar';
import {
  DeleteAccountConfirmModal,
  SignOutConfirmModal,
} from './components/AccountActionModals';
import { PrivacySettingsModal } from './components/PrivacySettingsModal';
import { PrivateChatModal } from './components/PrivateChatModal';
import { PrivateMessagesView } from './components/PrivateMessagesView';
import { RankEmblem } from './components/RankEmblem';
import { RefugioProfile } from './components/RefugioProfile';
import { SafetyPrivacyPolicyModal } from './components/SafetyPrivacyPolicyModal';
import { SendGiftModal } from './components/SendGiftModal';
import {
  TacticalWheelModal,
  WheelSpinActionResult,
} from './components/TacticalWheelModal';
import { TacticalMedalsCatalogModal } from './components/TacticalMedalsCatalogModal';
import { TopBar } from './components/TopBar';
import { VerifiedCreatorBadge } from './components/VerifiedCreatorBadge';
import { VisitedProfileView } from './components/VisitedProfileView';
import { WelcomeTutorialModal } from './components/WelcomeTutorialModal';
import { SupportTicketModal } from './components/SupportTicketModal';
import {
  SUPPORT_TICKETS_UPDATED_EVENT,
  fetchSupportTicketsForStaff,
  hasLimitedSupportRole,
  initSupportErrorCapture,
} from './services/supportTicketsService';
import { SupportTicketPrefill } from './services/creatorEventLotsService';
import { useProfilePhotoViewer } from './context/ProfilePhotoViewerContext';
import { useRewardCelebration } from './context/RewardCelebrationContext';
import { findTacticalMedalBySlugOrId } from './data/tacticalMedals';
import { MEDIA_ASSETS } from './data/assetRegistry';
import { getGiftById } from './data/gifts';
import {
  RANKS_CATALOG,
  XP_REWARDS,
  calculateRankProgress,
  getRankById,
} from './data/ranks';
import { FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT } from './data/seedFeed';
import { getTacticalReactionMeta } from './data/tacticalIcons';
import { scrollToTopInstant } from './utils/scroll';
import {
  SupabaseGiftLogRow,
  SupabaseProfileRow,
  SupabaseWalletTransactionRow,
  ensureActiveSupabaseSession,
  formatSupabaseError,
  supabase,
} from './lib/supabase';
import {
  applyAppUpdateAndClearCaches,
  subscribeAppUpdate,
} from './services/appUpdateService';
import {
  fetchArmoryLoadoutsFromSupabase,
  fetchArmoryVictoriesFromSupabase,
  createArmoryLoadoutInSupabase,
  createArmoryVictoryInSupabase,
  subscribeToArmoryChanges,
} from './services/armoryService';
import {
  isOtpRecoveryInProgress,
  logoutSession,
  markCreatorTutorialSeenInSupabase,
  markOnboardingTutorialSeenInSupabase,
  restoreSupabaseSession,
  syncProfileToServer,
} from './services/authApi';
import {
  createEmptyChatReactionSummary,
  fetchChatMessageReactionsFromSupabase,
  subscribeToChatMessageReactions,
  toggleChatMessageReactionInSupabase,
} from './services/chatReactionsService';
import {
  createAutonomousCreatorEventInSupabase,
  createCreatorVideoInSupabase,
  deleteCreatorEventInSupabase,
  CREATOR_ACTIVATION_ORIGIN_LABELS,
  CreatorActivationOrigin,
  deleteCreatorVideoInSupabase,
  fetchCreatorEventsFromSupabase,
  fetchCreatorVideosFromSupabase,
  fetchPendingCreatorRequestsForFounder,
  isCreatorEventApproved,
  reviewCreatorRequestAsFounder,
  setCreatorEventClosedInSupabase,
  setUserVerifiedCreatorStatusAsFounder,
  submitCreatorVerificationRequestInSupabase,
  subscribeToCreatorEvents,
  subscribeToCreatorVideos,
  toggleCreatorVideoSupportInSupabase,
  toggleJoinCreatorEventInSupabase,
  updateAutonomousCreatorEventInSupabase,
  updateCreatorEventStatusAsFounder,
  updateCreatorPayoutSettingsInSupabase,
  updateEventParticipantPaymentStatusInSupabase,
  updateSocialLinksInSupabase,
} from './services/creatorService';
import {
  deleteDirectMessageInSupabase,
  fetchDirectMessagesForUser,
  mapDirectMessageRow,
  markDirectMessagesAsReadInSupabase,
  mergeDirectMessageMaps,
  readCachedDirectMessages,
  sendDirectMessageInSupabase,
  subscribeToDirectMessages,
  writeCachedDirectMessages,
} from './services/directMessagesService';
import {
  FounderVipSource,
  founderSetBan,
  founderSetVip,
} from './services/founderModerationService';
import { getAuthoritativeGiftPrice } from './services/giftStorageService';
import {
  ModerationFeedRecord,
  fetchModerationFeed,
} from './services/moderationReportsService';
import {
  createCommentInSupabase,
  createPostInSupabase,
  fetchExtraInteractionsFromSupabase,
  fetchFeedPostsFromSupabase,
  sharePostInSupabase,
  subscribeToFeedChanges,
  togglePostReactionInSupabase,
} from './services/feedService';
import {
  OnlinePresenceUser,
  SocialRealtimeSnapshot,
  acceptFriendRequestInSupabase,
  blockUserInSupabase,
  fetchAcceptedFriendsForPlayer,
  fetchPublicProfileById,
  fetchPublicProfilesByIds,
  fetchSocialRealtimeSnapshot,
  isPlaceholderOperatorName,
  mapSupabaseRowToOtherPlayer,
  removeFriendshipInSupabase,
  sendFriendRequestInSupabase,
  subscribeToOnlineUsersPresence,
  subscribeToSocialPresence,
  unblockUserInSupabase,
  untrackOnlineUsersPresence,
  updateOnlinePresence,
} from './services/presenceService';
import {
  applyXpGainToProfile,
  describeIncomingGiftLog,
  fetchUserGiftLogsSummary,
  formatGiftDateTimeLabel,
  getGiftFinalPrice,
  grantProfileCompletionTaskIfEligible,
  insertGiftLogRow,
  insertGiftTransactionRow,
  isSupabaseUuid,
  resolveGiftXpSummary,
  subscribeToIncomingGiftLogs,
  syncProgressionFieldsToSupabase,
  verifyAndSyncGiftTransactionInSupabase,
} from './services/progressionService';
import {
  PURCHASE_REQUEST_APPROVED_EVENT,
  approvePurchaseRequest,
  cancelPurchaseRequestAsFounder,
  createPurchaseRequestInSupabase,
  deletePurchaseRequestAsFounder,
  fetchFounderPurchaseRequestsSnapshot,
  fetchOwnPurchaseRequests,
  markPurchaseRequestPendingAsFounder,
  resolveFounderUserId,
  subscribeToPurchaseRequests,
} from './services/purchaseRequestsService';
import {
  CREATOR_EVENT_FEE_USD,
  FOUNDER_ACTIVATION_SCHEDULE_NOTICE,
  FOUNDER_BADGE_LABEL,
  FOUNDER_COD_UID,
  FOUNDER_GAMER_TAG,
  isFounderEmail,
  isFounderGamerTag,
  isStrictFounderAccount,
  isVipActive,
  loadAwardedFriendXpIds,
  loadHasSeenCreatorOnboardingFlag,
  normalizeCreatorApplicationStatus,
  normalizeCreatorPlatform,
  normalizeFounderFrameStyle,
  normalizePlayerGender,
  normalizeUserProfile,
  sanitizeCreatorPlatformUrl,
  sanitizeSocialProfileUrl,
  saveAwardedFriendXpIds,
  toggleReactionOnPost,
  validateFounderReservation,
} from './services/sessionService';
import {
  createLocalSystemChatMessage,
  fetchSquadMessagesFromSupabase,
  mapSquadMessageRow,
  sendSquadMessageInSupabase,
  sendSquadSystemMessageInSupabase,
  subscribeToSquadMessages,
  updateSquadInviteInSupabase,
} from './services/squadChatService';
import {
  SystemNotificationData,
  SystemNotificationPermission,
  dispatchSystemNotification,
  getNotificationPermissionState,
  initAudioUnlockOnFirstInteraction,
  initNotificationPermissionOnFirstAction,
  playTacticalMessageChime,
  requestSystemNotificationPermission,
  syncAppBadge,
  unlockTacticalAudio,
} from './services/systemNotificationsService';
import {
  checkUsersBlockedForCall,
  createSquadJoinRequestInSupabase,
  createTacticalSquadInSupabase,
  deleteAllNotificationsInSupabase,
  deleteNotificationInSupabase,
  dissolveTacticalSquadInSupabase,
  fetchAllTacticalSquads,
  fetchMyTacticalSquads,
  fetchNotificationsFromSupabase,
  fetchSquadRequestsForUser,
  inviteFriendToSquadInSupabase,
  joinTacticalSquadInSupabase,
  mapSupabaseNotificationRow,
  markAllNotificationsReadInSupabase,
  markFriendRequestNotificationsReadInSupabase,
  markNotificationReadInSupabase,
  removeSquadMemberInSupabase,
  resolveSquadInviteFromNotificationInSupabase,
  respondToSquadRequestInSupabase,
  sendNotificationToRecipientsInSupabase,
  sendSquadInvitationInSupabase,
  subscribeToNotificationsTable,
  subscribeToSquadRequests,
  subscribeToTacticalSquads,
  updateTacticalSquadInSupabase,
} from './services/tacticalSquadService';
import { trackMeritAction } from './services/tacticalMedalsService';
import {
  BUNDLE_VOUCHERS_UPDATED_EVENT,
  UserBundleVouchers,
  computeWalletPendingBadgeBreakdown,
  getUserBundleVouchers,
  reconcileApprovedBundleVouchersForUser,
  refreshUserBundleVouchersFromSupabase,
} from './services/bundleFulfillmentService';
import {
  DEFAULT_WHEEL_PRIZES,
  FREE_DAILY_WHEEL_SPINS,
  WHEEL_TICKETS_UPDATED_EVENT,
  WheelPrize,
  WheelState,
  WheelTicketPack,
  buyWheelTickets,
  createEmptyWheelState,
  fetchWheelStateAndPrizes,
  spinTacticalWheel,
} from './services/tacticalWheelService';
import {
  activatePaidVipViaRpc,
  fetchActiveVipSubscriptionForUser,
  fetchWalletTransactions,
  grantFounderVipViaRpc,
  mapWalletTransactionRow,
  sendLcOrGiftViaRpc,
  subscribeToOwnVipSubscription,
  subscribeToWalletChanges,
} from './services/walletService';
import {
  sendPrivateCallInboxSignal,
  subscribeToPrivateCallInbox,
} from './services/webrtcService';
import {
  AnnouncementCategory,
  AnnouncementItem,
  ArmeriaLoadout,
  ArmoryVictoryRecord,
  ChatMessage,
  ChatMessageReactionSummary,
  ChatReactionType,
  CoinTransferRecord,
  CreatorEventDurationDays,
  CreatorEventModality,
  CreatorEventParticipantRecord,
  CreatorEventRecord,
  CreatorEventType,
  CreatorMainPlatform,
  CreatorVideoRecord,
  CreatorVideoSourceType,
  FeedPost,
  FounderCreatorAccountRecord,
  FriendshipStatus,
  GiftItem,
  IncomingPrivateCall,
  NavDestination,
  NotificationItem,
  OtherPlayerProfile,
  PlayerRole,
  PostCategory,
  PrivacySettings,
  PurchaseRequestRecord,
  ReactionType,
  ShareChannel,
  SquadInviteMeta,
  SquadJoinMode,
  SquadRequestRecord,
  TacticalSquad,
  UserGiftRecord,
  UserGiftUnitRecord,
  UserProfile,
  VictoryHighlight,
  VoiceNoteMeta,
  WalletTransactionRecord,
} from './types/codlink';

const DESKTOP_NAV: {
  id: NavDestination;
  label: string;
  icon: ComponentType<{ className?: string }>;
}[] = [
  { id: 'feed', label: 'Feed Social', icon: Home },
  { id: 'armeria', label: 'Armería Meta', icon: Crosshair },
  { id: 'escuadra', label: 'Escuadras', icon: Users },
  { id: 'privados', label: 'Privados (1 a 1)', icon: MessageCircle },
  { id: 'creadores', label: 'Zona Creadores', icon: Video },
  { id: 'anuncios', label: 'Anuncios', icon: Megaphone },
  { id: 'refugio', label: 'Mi Refugio', icon: Shield },
];

function nowTimeLabel(): string {
  const now = new Date();
  return now.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function mapAnnouncementFromPost(post: FeedPost): AnnouncementItem {
  const lines = post.content.split('\n');
  const rawTitle = (lines[0] ?? '').trim();
  const body = lines.slice(1).join('\n').trim();
  const validCategories: AnnouncementCategory[] = [
    'Novedad',
    'Evento',
    'Torneo',
    'Regalos',
  ];
  const category: AnnouncementCategory = validCategories.includes(
    post.matchSummary as AnnouncementCategory
  )
    ? (post.matchSummary as AnnouncementCategory)
    : 'Novedad';

  return {
    id: post.id,
    title: rawTitle || 'Comunicado Oficial',
    category,
    body: body || rawTitle,
    authorId: post.authorId,
    authorName: post.authorName,
    authorIsFounder: Boolean(post.authorIsFounder),
    pinnedToFeed: Boolean(post.isPinned),
    createdAtLabel: post.createdAtLabel,
  };
}

function loadReadNotificationIds(userId: string): Set<string> {
  if (!userId || typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(`codlink-read-notifs-${userId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.map((item) => String(item)))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveReadNotificationIds(userId: string, ids: Set<string>): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `codlink-read-notifs-${userId}`,
      JSON.stringify(Array.from(ids).slice(-250))
    );
  } catch {
    // ignore storage quota errors
  }
}

function loadDismissedNotificationIds(userId: string): Set<string> {
  if (!userId || typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(
      `codlink-dismissed-notifs-${userId}`
    );
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.map((item) => String(item)))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissedNotificationIds(
  userId: string,
  ids: Set<string>
): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `codlink-dismissed-notifs-${userId}`,
      JSON.stringify(Array.from(ids).slice(-400))
    );
  } catch {
    // ignore storage quota errors
  }
}

function loadUserConfirmNotifications(userId: string): NotificationItem[] {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(
      `codlink-user-confirm-notifs-${userId}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed.filter(
          (item): item is NotificationItem =>
            Boolean(item) && typeof item.id === 'string'
        ) as NotificationItem[])
      : [];
  } catch {
    return [];
  }
}

function saveUserConfirmNotifications(
  userId: string,
  items: NotificationItem[]
): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `codlink-user-confirm-notifs-${userId}`,
      JSON.stringify(items.slice(0, 25))
    );
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const { enqueueCelebration } = useRewardCelebration();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authRestoring, setAuthRestoring] = useState<boolean>(true);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [extraInteractionsById, setExtraInteractionsById] = useState<
    Record<string, PostInteractionSnapshot>
  >({});
  const [loadouts, setLoadouts] = useState<ArmeriaLoadout[]>([]);
  const [armoryVictories, setArmoryVictories] = useState<ArmoryVictoryRecord[]>(
    []
  );
  const [focusedCreatorEventId, setFocusedCreatorEventId] = useState<
    string | null
  >(null);
  const [creatorVideos, setCreatorVideos] = useState<CreatorVideoRecord[]>([]);
  const [creatorVideosLoading, setCreatorVideosLoading] =
    useState<boolean>(false);
  const [creatorVideosError, setCreatorVideosError] = useState<string>('');
  const [creatorEvents, setCreatorEvents] = useState<CreatorEventRecord[]>([]);
  const [creatorEventsLoadedOnce, setCreatorEventsLoadedOnce] =
    useState<boolean>(false);
  const [creatorEventsLoading, setCreatorEventsLoading] =
    useState<boolean>(false);
  const [creatorEventsError, setCreatorEventsError] = useState<string>('');
  const [moderationFeed, setModerationFeed] = useState<ModerationFeedRecord[]>(
    []
  );
  const [pendingCreatorRequests, setPendingCreatorRequests] = useState<
    FounderCreatorAccountRecord[]
  >([]);
  const [pendingCreatorRequestsLoading, setPendingCreatorRequestsLoading] =
    useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [visitedReceivedGifts, setVisitedReceivedGifts] = useState<
    UserGiftRecord[]
  >([]);
  const [privateChats, setPrivateChats] = useState<Record<string, ChatMessage[]>>(
    {}
  );
  const [squadChats, setSquadChats] = useState<Record<string, ChatMessage[]>>(
    {}
  );
  const [chatMessageReactions, setChatMessageReactions] = useState<
    Record<string, ChatMessageReactionSummary>
  >({});
  const [tacticalSquads, setTacticalSquads] = useState<TacticalSquad[]>([]);
  const [allTacticalSquads, setAllTacticalSquads] = useState<TacticalSquad[]>([]);
  const [squadRequests, setSquadRequests] = useState<SquadRequestRecord[]>([]);
  const [selectedSquadChannelId, setSelectedSquadChannelId] = useState<
    string | null
  >(null);
  const [createSquadOpen, setCreateSquadOpen] = useState(false);
  const [tutorialModalOpen, setTutorialModalOpen] = useState(false);
  const [creatorTutorialOpen, setCreatorTutorialOpen] = useState(false);
  const [hasAppUpdate, setHasAppUpdate] = useState(false);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [creatingSquad, setCreatingSquad] = useState(false);
  const [createSquadError, setCreateSquadError] = useState('');
  const [purchaseRequests, setPurchaseRequests] = useState<
    PurchaseRequestRecord[]
  >([]);
  const [founderPendingPurchaseCount, setFounderPendingPurchaseCount] =
    useState<number>(0);
  const [founderOpenSupportTicketsCount, setFounderOpenSupportTicketsCount] =
    useState<number>(0);
  const [walletTransactions, setWalletTransactions] = useState<
    WalletTransactionRecord[]
  >([]);

  const [coinTransfers, setCoinTransfers] = useState<CoinTransferRecord[]>([]);
  const [playerCoinExtras, setPlayerCoinExtras] = useState<
    Record<string, number>
  >({});

  const [activeNav, setActiveNav] = useState<NavDestination>('feed');
  const [refugioInitialTab, setRefugioInitialTab] = useState<
    | 'social'
    | 'amigos'
    | 'progresion'
    | 'monedero'
    | 'creador'
    | 'resumen'
    | 'medallas'
    | 'regalos'
    | 'armas'
    | 'ajustes'
    | null
  >(null);
  const [visitedPlayer, setVisitedPlayer] = useState<OtherPlayerProfile | null>(
    null
  );
  const [privateChatTarget, setPrivateChatTarget] =
    useState<OtherPlayerProfile | null>(null);
  const [privateChatInitialDraft, setPrivateChatInitialDraft] =
    useState<string>('');
  const [incomingPrivateCall, setIncomingPrivateCall] =
    useState<IncomingPrivateCall | null>(null);
  const [autoAcceptPrivateCall, setAutoAcceptPrivateCall] =
    useState<IncomingPrivateCall | null>(null);
  const [sendGiftModalState, setSendGiftModalState] = useState<{
    recipient: OtherPlayerProfile | null;
    giftId?: string;
    initialMode?: 'self' | 'other';
  } | null>(null);

  const [economyModalState, setEconomyModalState] = useState<{
    open: boolean;
    focus?: EconomyModalFocus;
    sendMode?: 'coins' | 'gift';
    recipient?: OtherPlayerProfile | null;
  }>({ open: false });
  const [founderTransferModal, setFounderTransferModal] = useState<{
    open: boolean;
    recipientId?: string;
  }>({ open: false });
  const [founderGiftBundleModal, setFounderGiftBundleModal] = useState<{
    open: boolean;
    recipient: OtherPlayerProfile | null;
  }>({ open: false, recipient: null });
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [deleteAccountConfirmOpen, setDeleteAccountConfirmOpen] =
    useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsInitialTab, setNotificationsInitialTab] =
    useState<NotificationPanelTab>('todas');
  const [connectedPlayersOpen, setConnectedPlayersOpen] = useState(false);
  const [playerSearchOpen, setPlayerSearchOpen] = useState(false);
  const [onlineFriendsOpen, setOnlineFriendsOpen] = useState(false);
  const [friendRequestsModalOpen, setFriendRequestsModalOpen] = useState(false);
  const [realtimeOnlineUsers, setRealtimeOnlineUsers] = useState<
    Record<string, OnlinePresenceUser>
  >({});
  const [socialBusyPlayerId, setSocialBusyPlayerId] = useState<string | null>(
    null
  );
  const [passwordRecoveryModalOpen, setPasswordRecoveryModalOpen] =
    useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [privacyPolicyModalOpen, setPrivacyPolicyModalOpen] = useState(false);
  const [supportPrefill, setSupportPrefill] =
    useState<SupportTicketPrefill | null>(null);
  const [wheelModalOpen, setWheelModalOpen] = useState(false);
  const [bundleMedalModalOpen, setBundleMedalModalOpen] = useState(false);
  const [medalsCatalogOpen, setMedalsCatalogOpen] = useState(false);
  const [medalsCatalogBundleMode, setMedalsCatalogBundleMode] = useState(false);
  const [wheelPrizes, setWheelPrizes] = useState<WheelPrize[]>(
    DEFAULT_WHEEL_PRIZES
  );
  const [wheelState, setWheelState] = useState<WheelState>(() =>
    createEmptyWheelState()
  );
  const [wheelLoading, setWheelLoading] = useState(false);
  const [walletBundleVouchers, setWalletBundleVouchers] =
    useState<UserBundleVouchers | null>(null);
  const [socialSnapshot, setSocialSnapshot] = useState<SocialRealtimeSnapshot>({
    onlinePublicPlayers: [],
    onlineFriends: [],
    recentRegisteredPlayers: [],
    acceptedFriendIds: [],
    outgoingPendingIds: [],
    incomingPendingIds: [],
    blockedByMeIds: [],
    mutuallyBlockedIds: [],
    blockedReasonsById: {},
    playersById: {},
    friendships: [],
  });
  const [xpToast, setXpToast] = useState<{
    id: number;
    text: string;
    rankedUp?: boolean;
  } | null>(null);

  const [socialLoaded, setSocialLoaded] = useState(false);
  const [visitedFriendsList, setVisitedFriendsList] = useState<
    { id: string; gamerTag: string; role: PlayerRole }[]
  >([]);
  const [notifPermission, setNotifPermission] =
    useState<SystemNotificationPermission>(() =>
      getNotificationPermissionState()
    );
  const [notifBannerDismissed, setNotifBannerDismissed] = useState(false);

  const profileRef = useRef<UserProfile | null>(profile);
  const mainRef = useRef<HTMLElement | null>(null);
  profileRef.current = profile;

  const playersByIdRef = useRef<Record<string, OtherPlayerProfile>>(
    socialSnapshot.playersById
  );
  playersByIdRef.current = socialSnapshot.playersById;

  const privateChatTargetRef = useRef<OtherPlayerProfile | null>(
    privateChatTarget
  );
  privateChatTargetRef.current = privateChatTarget;

  const postsRef = useRef<FeedPost[]>(posts);
  postsRef.current = posts;

  const squadChatsRef = useRef<Record<string, ChatMessage[]>>(squadChats);
  squadChatsRef.current = squadChats;

  const tacticalSquadsRef = useRef<TacticalSquad[]>(tacticalSquads);
  tacticalSquadsRef.current = tacticalSquads;

  const allTacticalSquadsRef = useRef<TacticalSquad[]>(allTacticalSquads);
  allTacticalSquadsRef.current = allTacticalSquads;

  const mutuallyBlockedIdsRef = useRef<string[]>([]);
  mutuallyBlockedIdsRef.current = Array.from(
    new Set([
      ...(profile?.blockedIds ?? []),
      ...socialSnapshot.mutuallyBlockedIds,
    ])
  );

  const activeNavRef = useRef<NavDestination>(activeNav);
  activeNavRef.current = activeNav;

  // Captura pasiva de errores de cliente para adjuntar evidencia real en tickets de soporte
  useEffect(() => {
    initSupportErrorCapture();
  }, []);

  // Carga de estado, premios e historial de la Ruleta Táctica
  useEffect(() => {
    const uid = profile?.id;
    if (!uid) return;
    let active = true;
    setWheelLoading(true);
    fetchWheelStateAndPrizes(uid)
      .then((res) => {
        if (!active) return;
        setWheelPrizes(res.prizes);
        setWheelState(res.state);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setWheelLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile?.id]);

  // Sincronización en vivo de vales de lote y tickets extra de ruleta (badge rojo del Monedero + EXTRA)
  useEffect(() => {
    const uid = profile?.id;
    if (!uid) {
      setWalletBundleVouchers(null);
      return;
    }
    let cancelled = false;
    setWalletBundleVouchers(getUserBundleVouchers(uid));
    const initialSync =
      purchaseRequests.length > 0
        ? reconcileApprovedBundleVouchersForUser(uid, purchaseRequests)
        : refreshUserBundleVouchersFromSupabase(uid);
    initialSync
      .then((fresh) => {
        if (!cancelled) setWalletBundleVouchers(fresh);
      })
      .catch(() => {});

    const onVouchersUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<UserBundleVouchers>).detail;
      if (detail && detail.userId === uid) {
        setWalletBundleVouchers(detail);
      } else {
        setWalletBundleVouchers(getUserBundleVouchers(uid));
      }
    };

    const onWheelTicketsUpdated = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          userId?: string;
          ticketsAdded?: number;
          totalPaidTickets?: number;
        }>
      ).detail;
      if (detail?.userId === uid && typeof detail.totalPaidTickets === 'number') {
        const nextTotal = Math.max(0, Math.floor(detail.totalPaidTickets));
        setWheelState((prev) => ({
          ...prev,
          extraTickets: nextTotal,
        }));
      }
      if (detail?.userId === uid) {
        fetchWheelStateAndPrizes(uid)
          .then((res) => {
            if (!cancelled) {
              setWheelPrizes(res.prizes);
              setWheelState(res.state);
            }
          })
          .catch(() => {});
      }
    };

    const onPurchaseApproved = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          requestId?: string;
          userId?: string;
        }>
      ).detail;
      if (detail?.userId === uid) {
        setWalletBundleVouchers(getUserBundleVouchers(uid));
        refreshPurchaseRequestsNow().catch(() => {});
        fetchWheelStateAndPrizes(uid)
          .then((res) => {
            if (!cancelled) {
              setWheelPrizes(res.prizes);
              setWheelState(res.state);
            }
          })
          .catch(() => {});
      }
    };

    window.addEventListener(BUNDLE_VOUCHERS_UPDATED_EVENT, onVouchersUpdated);
    window.addEventListener(WHEEL_TICKETS_UPDATED_EVENT, onWheelTicketsUpdated);
    window.addEventListener(PURCHASE_REQUEST_APPROVED_EVENT, onPurchaseApproved);
    return () => {
      cancelled = true;
      window.removeEventListener(
        BUNDLE_VOUCHERS_UPDATED_EVENT,
        onVouchersUpdated
      );
      window.removeEventListener(
        WHEEL_TICKETS_UPDATED_EVENT,
        onWheelTicketsUpdated
      );
      window.removeEventListener(
        PURCHASE_REQUEST_APPROVED_EVENT,
        onPurchaseApproved
      );
    };
  }, [profile?.id, purchaseRequests]);

  // Escucha global de llamadas entrantes 1 a 1 (WebRTC + Supabase Realtime)
  useEffect(() => {
    const uid = profile?.id;
    if (!uid) return;

    const unsubscribe = subscribeToPrivateCallInbox(uid, (payload) => {
      if (payload.calleeId !== uid || payload.callerId === uid) return;

      if (payload.type === 'call-invite') {
        if (mutuallyBlockedIdsRef.current.includes(payload.callerId)) {
          sendPrivateCallInboxSignal(payload.callerId, {
            ...payload,
            type: 'call-reject',
            callerId: uid,
            calleeId: payload.callerId,
          }).catch(() => {});
          return;
        }
        checkUsersBlockedForCall(uid, payload.callerId)
          .then((isBlocked) => {
            if (isBlocked) {
              sendPrivateCallInboxSignal(payload.callerId, {
                ...payload,
                type: 'call-reject',
                callerId: uid,
                calleeId: payload.callerId,
              }).catch(() => {});
              return;
            }
            playTacticalMessageChime().catch(() => {});
            setIncomingPrivateCall({
              callId: payload.callId,
              callerId: payload.callerId,
              callerName: payload.callerName,
              callerAvatar: payload.callerAvatar,
              mode: payload.mode,
              createdAt: payload.createdAt,
            });
          })
          .catch(() => {});
      } else if (
        payload.type === 'call-cancel' ||
        payload.type === 'call-end' ||
        payload.type === 'call-reject'
      ) {
        setIncomingPrivateCall((prev) =>
          prev && prev.callId === payload.callId ? null : prev
        );
      }
    });

    return () => {
      unsubscribe();
    };
  }, [profile?.id]);

  useEffect(() => {
    return subscribeAppUpdate(setHasAppUpdate);
  }, []);

  const handleUpdateApp = () => {
    if (isUpdatingApp) return;
    setIsUpdatingApp(true);
    applyAppUpdateAndClearCaches().catch(() => {
      setIsUpdatingApp(false);
      window.location.reload();
    });
  };

  const notificationsRef = useRef<NotificationItem[]>(notifications);
  notificationsRef.current = notifications;

  const selectedSquadChannelIdRef = useRef<string | null>(
    selectedSquadChannelId
  );
  selectedSquadChannelIdRef.current = selectedSquadChannelId;

  const seenGiftLogIdsRef = useRef<Set<string>>(new Set());
  const seenWalletTxIdsRef = useRef<Set<string>>(new Set());
  const celebratedPurchaseIdsRef = useRef<Set<string>>(new Set());
  const prevIncomingPendingIdsRef = useRef<Set<string> | null>(null);
  const readNotifIdsRef = useRef<Set<string>>(new Set());
  const dismissedNotifIdsRef = useRef<Set<string>>(new Set());
  const [dismissedNotifVersion, setDismissedNotifVersion] = useState(0);
  const purchaseStatusMapRef = useRef<Map<string, string>>(new Map());
  const awardedFriendXpLockRef = useRef<{
    userId: string | null;
    ids: Set<string>;
  }>({ userId: null, ids: new Set() });

  useEffect(() => {
    const uid = profile?.id ?? null;
    if (!uid) {
      awardedFriendXpLockRef.current = { userId: null, ids: new Set() };
      return;
    }
    const mergedIds = new Set<string>([
      ...(awardedFriendXpLockRef.current.userId === uid
        ? Array.from(awardedFriendXpLockRef.current.ids)
        : []),
      ...(profile?.awardedFriendXpIds ?? []),
      ...loadAwardedFriendXpIds(uid),
    ]);
    awardedFriendXpLockRef.current = { userId: uid, ids: mergedIds };
  }, [profile?.id, profile?.awardedFriendXpIds]);

  const persistNotifAsRead = (userId: string, notifIds: string[]) => {
    if (!userId || notifIds.length === 0) return;
    let changed = false;
    for (const nid of notifIds) {
      if (!readNotifIdsRef.current.has(nid)) {
        readNotifIdsRef.current.add(nid);
        changed = true;
      }
    }
    if (changed) {
      saveReadNotificationIds(userId, readNotifIdsRef.current);
    }
    const existingLocalConfirms = loadUserConfirmNotifications(userId);
    if (existingLocalConfirms.length > 0) {
      const idSet = new Set(notifIds);
      let localChanged = false;
      const updatedLocals = existingLocalConfirms.map((item) => {
        if (idSet.has(item.id) && !item.read) {
          localChanged = true;
          return { ...item, read: true };
        }
        return item;
      });
      if (localChanged) {
        saveUserConfirmNotifications(userId, updatedLocals);
      }
    }
  };

  const enqueueUserConfirmNotification = (
    targetUserId: string,
    input: {
      id: string;
      subtype: 'purchase_status' | 'creator_status';
      title: string;
      preview: string;
    }
  ) => {
    if (!targetUserId) return;
    const founderPlayer = Object.values(playersByIdRef.current).find(
      (p) => Boolean(p.isFounder) || isFounderGamerTag(p.gamerTag)
    );
    const notif: NotificationItem = {
      id: input.id,
      category: 'actividad',
      subtype: input.subtype,
      actorId: founderPlayer?.id || 'founder-schedule',
      actorName: FOUNDER_GAMER_TAG,
      actorAvatar: founderPlayer?.avatarUrl || MEDIA_ASSETS.avatarValkyrie,
      actorIsVip: true,
      actorIsFounder: true,
      actorFounderFrameStyle:
        founderPlayer?.founderFrameStyle ?? 'founder_png',
      title: input.title,
      preview: input.preview,
      createdAtLabel: nowTimeLabel(),
      read: readNotifIdsRef.current.has(input.id),
    };
    const existing = loadUserConfirmNotifications(targetUserId);
    const merged = [notif, ...existing.filter((n) => n.id !== notif.id)];
    saveUserConfirmNotifications(targetUserId, merged);
    if (profileRef.current?.id === targetUserId) {
      setNotifications((prev) => [
        notif,
        ...prev.filter((n) => n.id !== notif.id),
      ]);
    }
  };

  const isDuplicateNotificationItem = (
    list: NotificationItem[],
    candidate: NotificationItem
  ): boolean => {
    return list.some((n) => {
      if (n.id === candidate.id) return true;
      if (
        candidate.subtype === 'friend_request' &&
        n.subtype === 'friend_request' &&
        n.actorId === candidate.actorId &&
        (n.requestStatus === 'pending' || !n.requestStatus)
      ) {
        return true;
      }
      if (
        candidate.subtype === 'private_message' &&
        n.subtype === 'private_message' &&
        n.actorId === candidate.actorId &&
        n.preview === candidate.preview &&
        !n.read
      ) {
        return true;
      }
      if (
        candidate.subtype === 'squad_message' &&
        n.subtype === 'squad_message' &&
        n.actorId === candidate.actorId &&
        n.targetSquadId === candidate.targetSquadId &&
        n.preview === candidate.preview &&
        !n.read
      ) {
        return true;
      }
      if (
        candidate.subtype === 'gift' &&
        n.subtype === 'gift' &&
        n.actorId === candidate.actorId &&
        !n.read
      ) {
        return true;
      }
      if (
        candidate.subtype === 'coins' &&
        n.subtype === 'coins' &&
        n.actorId === candidate.actorId &&
        n.title === candidate.title &&
        n.preview === candidate.preview &&
        !n.read
      ) {
        return true;
      }
      return false;
    });
  };

  const mergeIncomingFriendNotifications = (
    snap: SocialRealtimeSnapshot,
    prev: NotificationItem[]
  ): NotificationItem[] => {
    const acceptedSet = new Set(snap.acceptedFriendIds);
    const incomingSet = new Set(snap.incomingPendingIds);

    const updated = prev
      .map((n) => {
        if (n.subtype === 'friend_request') {
          const actor = n.actorId;
          const sender = snap.playersById[actor];
          const resolvedName = sender?.gamerTag || n.actorName || 'Operador';
          if (acceptedSet.has(actor)) {
            return {
              ...n,
              actorName: resolvedName,
              actorAvatar: sender?.avatarUrl || n.actorAvatar,
              read: true,
              requestStatus: 'accepted' as const,
              title: 'Solicitud aceptada',
              preview: `Ahora tú y ${resolvedName} son amigos en COD LINK.`,
            };
          }
          if (n.requestStatus === 'rejected') {
            return {
              ...n,
              actorName: resolvedName,
              actorAvatar: sender?.avatarUrl || n.actorAvatar,
              read: true,
              requestStatus: 'rejected' as const,
              title: 'Solicitud rechazada',
            };
          }
          if (
            !incomingSet.has(actor) &&
            (n.requestStatus === 'pending' || !n.requestStatus)
          ) {
            if (n.id.startsWith('notif-db-')) {
              return {
                ...n,
                actorName: resolvedName,
                actorAvatar: sender?.avatarUrl || n.actorAvatar,
                read: true,
                requestStatus: 'rejected' as const,
                title: 'Solicitud rechazada',
                preview: `Solicitud de amistad de ${resolvedName} cerrada.`,
              };
            }
            return null;
          }
          if (sender) {
            return {
              ...n,
              actorName: sender.gamerTag,
              actorAvatar: sender.avatarUrl,
              actorIsVip: isVipActive(
                sender.isVip,
                sender.vipExpiresAt,
                sender.isFounder
              ),
              actorVipExpiresAt: sender.vipExpiresAt,
              actorGender: sender.gender,
              actorIsFounder: Boolean(sender.isFounder),
              actorFounderFrameStyle: sender.founderFrameStyle,
              title: `${sender.gamerTag} te envió una solicitud de amistad`,
              requestStatus: n.requestStatus ?? ('pending' as const),
            };
          }
        }
        return n;
      })
      .filter((n): n is NotificationItem => Boolean(n));

    for (const requesterId of snap.incomingPendingIds) {
      const notifId = `notif-fr-${requesterId}`;
      const alreadyHasActorFr = updated.some(
        (n) =>
          n.id === notifId ||
          (n.subtype === 'friend_request' &&
            n.actorId === requesterId &&
            (n.requestStatus === 'pending' || !n.requestStatus))
      );
      if (alreadyHasActorFr) continue;
      const sender = snap.playersById[requesterId];
      const actorName = sender?.gamerTag || 'Operador';
      updated.unshift({
        id: notifId,
        category: 'solicitudes',
        subtype: 'friend_request',
        actorId: requesterId,
        actorName,
        actorAvatar: sender?.avatarUrl || MEDIA_ASSETS.avatarGhost,
        actorIsVip: sender
          ? isVipActive(sender.isVip, sender.vipExpiresAt, sender.isFounder)
          : false,
        actorVipExpiresAt: sender?.vipExpiresAt,
        actorGender: sender?.gender,
        actorIsFounder: Boolean(sender?.isFounder),
        actorFounderFrameStyle: sender?.founderFrameStyle ?? null,
        title: `${actorName} te envió una solicitud de amistad`,
        preview: 'Acepta para conectarte y aparecer en Amigos conectados.',
        createdAtLabel: 'Pendiente',
        read: readNotifIdsRef.current.has(notifId),
        requestStatus: 'pending',
      });
    }

    return updated;
  };

  const buildWalletNotificationItem = (
    tx: WalletTransactionRecord,
    playersMap: Record<string, OtherPlayerProfile>,
    currentUserId?: string
  ): NotificationItem | null => {
    if (
      !tx.isIncoming ||
      (tx.txType !== 'received' && tx.txType !== 'gift_received') ||
      (currentUserId && tx.counterpartyId === currentUserId)
    ) {
      return null;
    }
    const notifId = `notif-wallet-${tx.id}`;
    const actor = tx.counterpartyId ? playersMap[tx.counterpartyId] : undefined;
    const actorName = actor?.gamerTag || tx.counterpartyTag || 'Operador';
    const isGift = Boolean(tx.giftName || tx.txType === 'gift_received');
    const title = isGift
      ? `${actorName} te envió ${tx.giftName || 'un regalo'}`
      : `${actorName} te envió ${tx.amount.toLocaleString('es-ES')} LC`;

    return {
      id: notifId,
      category: 'actividad',
      subtype: isGift ? 'gift' : 'coins',
      actorId: tx.counterpartyId || 'system',
      actorName,
      actorAvatar: actor?.avatarUrl || MEDIA_ASSETS.avatarGhost,
      actorIsVip: actor
        ? isVipActive(actor.isVip, actor.vipExpiresAt, actor.isFounder)
        : false,
      actorVipExpiresAt: actor?.vipExpiresAt,
      actorGender: actor?.gender,
      actorIsFounder: Boolean(actor?.isFounder),
      actorFounderFrameStyle: actor?.founderFrameStyle ?? null,
      title,
      preview: tx.description,
      createdAtLabel: tx.createdAtLabel,
      read: readNotifIdsRef.current.has(notifId),
    };
  };

  const mergeWalletNotifications = (
    txs: WalletTransactionRecord[],
    playersMap: Record<string, OtherPlayerProfile>,
    prev: NotificationItem[],
    currentUserId?: string
  ): NotificationItem[] => {
    const next = [...prev];
    for (const tx of txs) {
      const item = buildWalletNotificationItem(tx, playersMap, currentUserId);
      if (!item) continue;
      const idx = next.findIndex((n) => n.id === item.id);
      if (idx >= 0) {
        next[idx] = {
          ...next[idx],
          actorName: item.actorName,
          actorAvatar: item.actorAvatar,
          title: item.title,
          preview: item.preview,
          read: next[idx].read || item.read,
        };
      } else {
        const amountToken = tx.amount.toLocaleString('es-ES');
        const hasPersistedDbEquivalent = next.some(
          (n) =>
            !n.id.startsWith('notif-wallet-') &&
            n.actorId === item.actorId &&
            n.subtype === item.subtype &&
            (item.subtype !== 'coins' ||
              n.title.includes(amountToken) ||
              n.preview.includes(amountToken))
        );
        if (!hasPersistedDbEquivalent) {
          next.unshift(item);
        }
      }
    }
    return next;
  };

  const mergeRecentDmNotifications = (
    dmMap: Record<string, ChatMessage[]>,
    currentUserId: string,
    playersMap: Record<string, OtherPlayerProfile>,
    prev: NotificationItem[]
  ): NotificationItem[] => {
    const next = [...prev];
    const cutoffMs = Date.now() - 72 * 60 * 60 * 1000;
    const openPeerId = privateChatTargetRef.current?.id;

    for (const [peerId, msgs] of Object.entries(dmMap)) {
      if (mutuallyBlockedIdsRef.current.includes(peerId)) continue;
      const incoming = msgs.filter((m) => m.senderId !== currentUserId);
      if (incoming.length === 0) continue;
      const recentIncoming = incoming.filter((m) => {
        if (!m.createdAtIso) return false;
        const ts = Date.parse(m.createdAtIso);
        return Number.isFinite(ts) && ts >= cutoffMs;
      });
      const candidates =
        recentIncoming.length > 0
          ? recentIncoming.slice(-3)
          : incoming.slice(-1);

      for (const msg of candidates) {
        const notifId = `notif-dm-${msg.id}`;
        if (next.some((n) => n.id === notifId)) continue;
        const sender = playersMap[peerId];
        const actorName = sender?.gamerTag || msg.senderName || 'Operador';
        const preview = msg.voiceNote
          ? 'Nota de voz recibida'
          : msg.imageUrl
          ? '📷 Foto o captura recibida'
          : msg.text.slice(0, 90) || 'Mensaje privado recibido.';
        const alreadyRead =
          readNotifIdsRef.current.has(notifId) || peerId === openPeerId;
        if (peerId === openPeerId) {
          readNotifIdsRef.current.add(notifId);
        }
        next.unshift({
          id: notifId,
          category: 'mensajes',
          subtype: 'private_message',
          actorId: peerId,
          actorName,
          actorAvatar: sender?.avatarUrl || msg.senderAvatar || MEDIA_ASSETS.avatarGhost,
          actorIsVip: sender
            ? isVipActive(sender.isVip, sender.vipExpiresAt, sender.isFounder)
            : Boolean(msg.senderIsVip),
          actorVipExpiresAt: sender?.vipExpiresAt,
          actorGender: sender?.gender,
          actorIsFounder: Boolean(sender?.isFounder ?? msg.senderIsFounder),
          actorFounderFrameStyle:
            sender?.founderFrameStyle ?? msg.senderFounderFrameStyle ?? null,
          title: `Nuevo mensaje de ${actorName}`,
          preview,
          createdAtLabel: msg.timestampLabel,
          read: alreadyRead,
        });
      }
    }

    return next;
  };

  const showXpFeedback = (text: string, rankedUp = false) => {
    setXpToast({ id: Date.now() + Math.random(), text, rankedUp });
  };

  const triggerMeritTrack = (medalId: string, increment = 1) => {
    trackMeritAction(medalId, increment)
      .then((res) => {
        if (res.ok && res.unlocked) {
          const label = res.medalName || 'Medalla Táctica';
          showXpFeedback(
            `¡Medalla obtenida: "${label}"! Ahora tienes x${res.totalOwned}.`,
            true
          );
          const matchedMedal = findTacticalMedalBySlugOrId(res.medalSlug || medalId);
          if (matchedMedal) {
            enqueueCelebration({
              id: `medal-merit-${matchedMedal.slug}-${res.totalOwned}`,
              mode: 'medal',
              medal: matchedMedal,
              acquisitionType: 'unlocked',
              multiplier: Math.max(1, res.totalOwned),
            });
          }
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!xpToast) return;
    const timer = window.setTimeout(() => {
      setXpToast(null);
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [xpToast?.id]);

  // Desbloquea Web Audio API en el primer toque/clic y solicita permiso de notificaciones tras la primera acción
  useEffect(() => {
    const unsubAudio = initAudioUnlockOnFirstInteraction();
    const unsubNotifPerm = initNotificationPermissionOnFirstAction((perm) => {
      setNotifPermission(perm);
      if (perm === 'granted') {
        setNotifBannerDismissed(true);
      }
    });
    return () => {
      unsubAudio();
      unsubNotifPerm();
    };
  }, []);

  useEffect(() => {
    let active = true;

    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    if (hash.includes('type=recovery')) {
      setPasswordRecoveryModalOpen(true);
    }

    restoreSupabaseSession()
      .then((supaProfile) => {
        if (!active) return;
        setProfile(supaProfile);
        if (
          supaProfile &&
          supaProfile.profileCompleted !== false &&
          !isStrictFounderAccount(supaProfile)
        ) {
          if (supaProfile.hasSeenOnboarding === false) {
            setTutorialModalOpen(true);
          } else if (
            supaProfile.isVerifiedCreator &&
            supaProfile.creatorStatus === 'approved' &&
            supaProfile.hasSeenCreatorOnboarding !== true
          ) {
            setCreatorTutorialOpen(true);
          }
        }
      })
      .catch(() => {
        if (active) setProfile(null);
      })
      .finally(() => {
        if (active) setAuthRestoring(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (isOtpRecoveryInProgress()) {
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryModalOpen(true);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        const isTokenRefresh = event === 'TOKEN_REFRESHED';
        restoreSupabaseSession()
          .then((supaProfile) => {
            if (!active || !supaProfile) return;
            const prevUser = profileRef.current;
            const isSameActiveUser = Boolean(
              prevUser && prevUser.id === supaProfile.id
            );

            setProfile((current) => {
              if (current && current.id === supaProfile.id) {
                const preservedGender =
                  current.gender ?? supaProfile.gender ?? null;
                const preservedRole = current.role || supaProfile.role;
                const preservedUid = current.codUid || supaProfile.codUid;
                const preservedCompleted = Boolean(
                  current.profileCompleted ||
                    supaProfile.profileCompleted ||
                    preservedGender !== null
                );
                return normalizeUserProfile({
                  ...current,
                  ...supaProfile,
                  gamerTag: current.gamerTag || supaProfile.gamerTag,
                  codUid: preservedUid,
                  role: preservedRole,
                  gender: preservedGender,
                  profileCompleted: preservedCompleted,
                  onboardingCompleted: preservedCompleted,
                  hasSeenOnboarding:
                    typeof current.hasSeenOnboarding === 'boolean'
                      ? current.hasSeenOnboarding
                      : supaProfile.hasSeenOnboarding,
                  hasSeenCreatorOnboarding:
                    typeof current.hasSeenCreatorOnboarding === 'boolean'
                      ? current.hasSeenCreatorOnboarding
                      : supaProfile.hasSeenCreatorOnboarding,
                  xp: Math.max(current.xp ?? 0, supaProfile.xp ?? 0),
                  receivedGifts:
                    current.receivedGifts.length > 0
                      ? current.receivedGifts
                      : supaProfile.receivedGifts,
                  sentGifts:
                    current.sentGifts.length > 0
                      ? current.sentGifts
                      : supaProfile.sentGifts,
                  friendIds:
                    current.friendIds.length > 0
                      ? current.friendIds
                      : supaProfile.friendIds,
                  completedTaskIds: Array.from(
                    new Set([
                      ...(current.completedTaskIds ?? []),
                      ...(supaProfile.completedTaskIds ?? []),
                    ])
                  ),
                  likedPostXpIds: Array.from(
                    new Set([
                      ...(current.likedPostXpIds ?? []),
                      ...(supaProfile.likedPostXpIds ?? []),
                    ])
                  ),
                  awardedFriendXpIds: Array.from(
                    new Set([
                      ...(current.awardedFriendXpIds ?? []),
                      ...(supaProfile.awardedFriendXpIds ?? []),
                      ...loadAwardedFriendXpIds(supaProfile.id),
                    ])
                  ),
                  syncedGiftLogIds: Array.from(
                    new Set([
                      ...(current.syncedGiftLogIds ?? []),
                      ...(supaProfile.syncedGiftLogIds ?? []),
                    ])
                  ),
                });
              }
              return supaProfile;
            });
            setAuthRestoring(false);
            if (
              !isTokenRefresh &&
              !isSameActiveUser &&
              supaProfile.profileCompleted !== false &&
              !isStrictFounderAccount(supaProfile)
            ) {
              if (supaProfile.hasSeenOnboarding === false) {
                setTutorialModalOpen(true);
              } else if (
                supaProfile.isVerifiedCreator &&
                supaProfile.creatorStatus === 'approved' &&
                supaProfile.hasSeenCreatorOnboarding !== true
              ) {
                setCreatorTutorialOpen(true);
              }
            }
          })
          .catch(() => {});
      } else if (event === 'SIGNED_OUT') {
        setProfile(null);
        setAuthRestoring(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!profile) return;

    let active = true;
    let supabaseUserId = '';
    let supabaseAccessToken = '';
    let unsubscribeRealtime = () => {};
    let unsubscribeOnlinePresence = () => {};
    let unsubscribeGiftLogs = () => {};
    let unsubscribeFeed = () => {};
    let unsubscribeArmory = () => {};
    let unsubscribeCreatorVideos = () => {};
    let unsubscribeCreatorEvents = () => {};
    let unsubscribeDirectMessages = () => {};
    let unsubscribeSquadMessages = () => {};
    let unsubscribeTacticalSquads = () => {};
    let unsubscribeSquadRequests = () => {};
    let unsubscribeDbNotifications = () => {};
    let unsubscribePurchaseRequests = () => {};
    let unsubscribeWallet = () => {};
    let unsubscribeOwnVip = () => {};
    let unsubscribeChatReactions = () => {};
    const pendingTimers: number[] = [];

    const buildNameById = (
      playersMap: Record<string, OtherPlayerProfile>,
      currentUser: UserProfile | null
    ): Record<string, string> => {
      const names: Record<string, string> = {};
      for (const [id, p] of Object.entries(playersMap)) {
        names[id] = p.gamerTag;
      }
      if (currentUser) {
        names[currentUser.id] = currentUser.gamerTag;
      }
      return names;
    };

    const processIncomingGiftLog = async (
      row: SupabaseGiftLogRow,
      fromRealtime: boolean
    ) => {
      if (!active || !supabaseUserId) return;
      if (!row.sender_id || row.sender_id === supabaseUserId) return;
      if (mutuallyBlockedIdsRef.current.includes(row.sender_id)) return;
      if (row.receiver_id && row.receiver_id !== supabaseUserId) return;
      const logId = row.id?.trim();
      if (!logId) return;

      const latest = profileRef.current;
      if (!latest || latest.id !== supabaseUserId) return;

      if (
        seenGiftLogIdsRef.current.has(logId) ||
        (latest.syncedGiftLogIds ?? []).includes(logId)
      ) {
        return;
      }

      seenGiftLogIdsRef.current.add(logId);
      const nextSeenList = Array.from(seenGiftLogIdsRef.current).slice(-120);

      let senderName = 'Un jugador';
      let senderAvatar = latest.avatarUrl;
      let senderIsVip = false;
      let senderVipExpiresAt: string | null | undefined;
      let senderGender: UserProfile['gender'] = null;
      let senderIsFounder = false;
      let senderFounderFrameStyle: UserProfile['founderFrameStyle'] = null;
      if (row.sender_id) {
        const knownSender = playersByIdRef.current[row.sender_id];
        if (knownSender) {
          senderName = knownSender.gamerTag;
          senderAvatar = knownSender.avatarUrl;
          senderIsVip = isVipActive(
            knownSender.isVip,
            knownSender.vipExpiresAt,
            knownSender.isFounder
          );
          senderVipExpiresAt = knownSender.vipExpiresAt;
          senderGender = knownSender.gender ?? null;
          senderIsFounder = Boolean(knownSender.isFounder);
          senderFounderFrameStyle = knownSender.founderFrameStyle ?? null;
        } else {
          try {
            const { data: senderRow } = await supabase
              .from('profiles')
              .select(
                'username, gamer_tag, avatar_url, gender, is_vip, vip_expires_at, is_founder'
              )
              .eq('id', row.sender_id)
              .maybeSingle();
            const typedSender = senderRow as SupabaseProfileRow | null;
            senderName =
              typedSender?.username?.trim() ||
              typedSender?.gamer_tag?.trim() ||
              senderName;
            if (typedSender?.avatar_url) {
              senderAvatar = typedSender.avatar_url;
            }
            senderIsFounder = Boolean(
              typedSender?.is_founder || isFounderGamerTag(senderName)
            );
            senderVipExpiresAt = typedSender?.vip_expires_at ?? null;
            senderIsVip = isVipActive(
              typedSender?.is_vip,
              senderVipExpiresAt,
              senderIsFounder
            );
            senderGender = normalizePlayerGender(typedSender?.gender);
            senderFounderFrameStyle = senderIsFounder ? 'founder_png' : null;
          } catch {
            // keep default sender name
          }
        }
      }

      let serverXp = latest.xp ?? 0;
      try {
        const { data: myRow } = await supabase
          .from('profiles')
          .select('xp, rank_level, equipped_rank_id')
          .eq('id', supabaseUserId)
          .maybeSingle();
        const typedMyRow = myRow as SupabaseProfileRow | null;
        if (
          typeof typedMyRow?.xp === 'number' &&
          Number.isFinite(typedMyRow.xp)
        ) {
          serverXp = Math.max(0, Math.floor(typedMyRow.xp));
        }
      } catch {
        // keep current xp
      }

      const recXpDelta = Number(
        row.receiver_xp ??
          (row.is_free ? 0 : XP_REWARDS.SEND_PAID_GIFT_RECIPIENT)
      );

      let workingProfile: UserProfile = {
        ...latest,
        syncedGiftLogIds: nextSeenList,
      };

      const giftItem = getGiftById(row.gift_id);
      if (giftItem) {
        const existingIdx = workingProfile.receivedGifts.findIndex(
          (g) => g.giftId === giftItem.id
        );
        const nextReceived = [...workingProfile.receivedGifts];
        if (existingIdx >= 0) {
          nextReceived[existingIdx] = {
            ...nextReceived[existingIdx],
            count: nextReceived[existingIdx].count + 1,
            fromOrToTag: '',
            lastDateLabel: 'Ahora',
          };
        } else {
          nextReceived.unshift({
            giftId: giftItem.id,
            count: 1,
            direction: 'received',
            fromOrToTag: '',
            lastDateLabel: 'Ahora',
          });
        }
        const createdAtIso = row.created_at || new Date().toISOString();
        const incomingUnit: UserGiftUnitRecord = {
          id: logId,
          giftId: giftItem.id,
          senderId: row.sender_id,
          senderTag: senderName,
          senderAvatar,
          isSelfPurchase: false,
          coinsSpent: Math.max(
            0,
            Math.floor(
              Number(row.coins_spent ?? row.cost ?? row.coin_cost ?? 0) || 0
            )
          ),
          createdAtIso,
          createdAtLabel: formatGiftDateTimeLabel(createdAtIso),
        };
        const prevUnits = workingProfile.receivedGiftUnits ?? [];
        const nextUnits = prevUnits.some((u) => u.id === logId)
          ? prevUnits
          : [incomingUnit, ...prevUnits];
        workingProfile = {
          ...workingProfile,
          receivedGifts: nextReceived,
          receivedGiftUnits: nextUnits,
        };
      }

      let rankedUp = false;
      if (serverXp > (workingProfile.xp ?? 0)) {
        const diff = serverXp - (workingProfile.xp ?? 0);
        const applied = applyXpGainToProfile(workingProfile, diff);
        workingProfile = applied.profile;
        rankedUp = applied.rankedUp;
      } else if (!row.is_free && recXpDelta > 0) {
        const applied = applyXpGainToProfile(workingProfile, recXpDelta);
        workingProfile = applied.profile;
        rankedUp = applied.rankedUp;
        syncProgressionFieldsToSupabase(supabaseUserId, {
          xp: workingProfile.xp,
          rankLevel: workingProfile.rankLevel,
          equippedRankId: workingProfile.equippedRankId,
        }).catch(() => {});
      }

      if (active) {
        setProfile((current) => {
          if (!current || current.id !== supabaseUserId) return workingProfile;
          return {
            ...current,
            xp: workingProfile.xp,
            rankLevel: workingProfile.rankLevel,
            unlockedRankIds: workingProfile.unlockedRankIds,
            equippedRankId: workingProfile.equippedRankId,
            receivedGifts: workingProfile.receivedGifts,
            receivedGiftUnits: workingProfile.receivedGiftUnits,
            syncedGiftLogIds: nextSeenList,
          };
        });
      }

      if (fromRealtime && row.sender_id !== supabaseUserId) {
        const msg = describeIncomingGiftLog(row, senderName);
        const giftLabel = giftItem?.name || row.gift_name || 'un regalo';
        showXpFeedback(msg, rankedUp);
        const notifId = `notif-gift-${logId}`;
        setNotifications((prev) => {
          const notif: NotificationItem = {
            id: notifId,
            category: 'actividad',
            subtype: 'gift',
            actorId: row.sender_id || 'system',
            actorName: senderName,
            actorAvatar: senderAvatar,
            actorIsVip: senderIsVip,
            actorVipExpiresAt: senderVipExpiresAt,
            actorGender: senderGender,
            actorIsFounder: senderIsFounder,
            actorFounderFrameStyle: senderFounderFrameStyle,
            title: `${senderName} te envió ${giftLabel}`,
            preview: msg,
            createdAtLabel: 'Ahora mismo',
            read: readNotifIdsRef.current.has(notifId),
          };
          if (prev.some((n) => n.id === notif.id)) return prev;
          return [notif, ...prev];
        });
        if (row.is_free) {
          playTacticalMessageChime().catch(() => {});
          dispatchSystemNotification({
            title: `${senderName} te envió un regalo`,
            body: msg,
            tag: `codlink-gift-${logId}`,
          }).catch(() => {});
        }
        const isVipGiftItem = Boolean(
          giftItem?.isVipExclusive || giftItem?.tier === 'vip'
        );
        enqueueCelebration({
          id: `gift-in-${logId}`,
          mode: 'gift',
          senderName,
          senderAvatar,
          gift: giftItem ?? undefined,
          itemName: giftLabel,
          isVip: isVipGiftItem,
          rarityLabel: isVipGiftItem ? 'Regalo VIP Premium' : 'Regalo Táctico',
          requireTapToOpen: true,
        });
      }
    };

    const refreshFeedFromDb = async (
      playersMap: Record<string, OtherPlayerProfile>,
      uid: string
    ) => {
      const feedList = await fetchFeedPostsFromSupabase(
        playersMap,
        postsRef.current,
        uid
      );
      if (!active) return;
      setPosts(feedList);

      const postIdSet = new Set(feedList.map((p) => p.id));
      const extraMap = await fetchExtraInteractionsFromSupabase(
        playersMap,
        uid,
        postIdSet
      );
      if (!active) return;
      if (Object.keys(extraMap).length > 0) {
        setExtraInteractionsById((prev) => ({
          ...prev,
          ...extraMap,
        }));
      }
    };

    const refreshArmoryFromDb = async (
      playersMap: Record<string, OtherPlayerProfile>,
      uid?: string
    ) => {
      const [list, victoriesList] = await Promise.all([
        fetchArmoryLoadoutsFromSupabase(playersMap),
        fetchArmoryVictoriesFromSupabase(uid),
      ]);
      if (active) {
        setLoadouts(list);
        setArmoryVictories(victoriesList);
      }
    };

    const refreshCreatorVideosFromDb = async (
      playersMap: Record<string, OtherPlayerProfile>,
      uid: string,
      showSpinner = false
    ) => {
      if (showSpinner && active) setCreatorVideosLoading(true);
      const res = await fetchCreatorVideosFromSupabase(playersMap, uid);
      if (!active) return;
      if (res.ok) {
        setCreatorVideos(res.videos);
        setCreatorVideosError('');
      } else if (res.errorMessage) {
        setCreatorVideosError(res.errorMessage);
      }
      if (showSpinner) setCreatorVideosLoading(false);
    };

    const refreshCreatorEventsFromDb = async (
      playersMap: Record<string, OtherPlayerProfile>,
      currentUser: UserProfile | null,
      showSpinner = false
    ) => {
      if (showSpinner && active) setCreatorEventsLoading(true);
      const res = await fetchCreatorEventsFromSupabase(playersMap, currentUser);
      if (!active) return;
      if (res.ok) {
        setCreatorEvents(res.events);
        setCreatorEventsLoadedOnce(true);
        setCreatorEventsError('');
      } else if (res.errorMessage) {
        setCreatorEventsError(res.errorMessage);
      }
      if (showSpinner) setCreatorEventsLoading(false);
    };

    const refreshSquadFromDb = async (
      currentUser: UserProfile,
      playersMap: Record<string, OtherPlayerProfile>
    ) => {
      const res = await fetchSquadMessagesFromSupabase(currentUser, playersMap);
      if (!active) return;
      if (res.supported || Object.keys(squadChatsRef.current).length === 0) {
        setSquadChats(res.chats);
      }
    };

    const refreshSquadRequestsFromDb = async (
      uid: string,
      playersMap: Record<string, OtherPlayerProfile>,
      squadsList: TacticalSquad[]
    ) => {
      const leaderSquadIds = squadsList
        .filter((s) => s.leaderId === uid)
        .map((s) => s.id);
      const reqList = await fetchSquadRequestsForUser(
        uid,
        playersMap,
        leaderSquadIds
      );
      if (active) {
        setSquadRequests(reqList);
      }
    };

    const refreshTacticalSquadsFromDb = async (
      uid: string,
      playersMap: Record<string, OtherPlayerProfile>
    ) => {
      const [myList, allList] = await Promise.all([
        fetchMyTacticalSquads(uid, playersMap),
        fetchAllTacticalSquads(uid, playersMap),
      ]);
      const resolvedAll = allList.length > 0 ? allList : myList;
      if (active) {
        setTacticalSquads(myList);
        setAllTacticalSquads(resolvedAll);
      }
      await refreshSquadRequestsFromDb(uid, playersMap, resolvedAll);
    };

    const refreshChatReactionsFromDb = async (uid: string) => {
      const reactionsMap = await fetchChatMessageReactionsFromSupabase(uid);
      if (active) {
        setChatMessageReactions(reactionsMap);
      }
    };

    const refreshDbNotifications = async (
      uid: string,
      playersMap: Record<string, OtherPlayerProfile>
    ) => {
      const dbNotifs = await fetchNotificationsFromSupabase(uid, playersMap);
      if (!active || dbNotifs.length === 0) return;
      const acceptedFriendSet = new Set(profileRef.current?.friendIds ?? []);
      const dbUpdatesToPersist: { id: string; title?: string }[] = [];

      setNotifications((prev) => {
        let next = [...prev];
        for (const item of dbNotifs) {
          if (item.read) {
            persistNotifAsRead(uid, [item.id]);
          }
          const isRead = item.read || readNotifIdsRef.current.has(item.id);
          const idx = next.findIndex((n) => n.id === item.id);
          if (idx >= 0) {
            const existing = next[idx];
            const isHandled =
              existing.requestStatus === 'accepted' ||
              existing.requestStatus === 'rejected';
            next[idx] = {
              ...existing,
              actorName: item.actorName || existing.actorName,
              actorAvatar: item.actorAvatar || existing.actorAvatar,
              read: existing.read || isRead || isHandled,
            };
            continue;
          }

          if (item.subtype === 'friend_request') {
            const syntheticId = `notif-fr-${item.actorId}`;
            const synthRead =
              readNotifIdsRef.current.has(syntheticId) ||
              next.some((n) => n.id === syntheticId && n.read);
            next = next.filter((n) => n.id !== syntheticId);

            const isAlreadyAccepted =
              item.requestStatus === 'accepted' ||
              acceptedFriendSet.has(item.actorId);
            const stillIncoming =
              !isAlreadyAccepted &&
              item.requestStatus !== 'rejected' &&
              (prevIncomingPendingIdsRef.current === null ||
                prevIncomingPendingIdsRef.current.has(item.actorId));

            if (isAlreadyAccepted) {
              persistNotifAsRead(uid, [item.id, syntheticId]);
              if (!item.read) {
                dbUpdatesToPersist.push({
                  id: item.id,
                  title: 'Solicitud aceptada',
                });
              }
              if (isDuplicateNotificationItem(next, item)) continue;
              next.push({
                ...item,
                read: true,
                requestStatus: 'accepted',
                title: 'Solicitud aceptada',
                preview: `Ahora tú y ${item.actorName} son amigos en COD LINK.`,
              });
              continue;
            }

            if (!stillIncoming) {
              persistNotifAsRead(uid, [item.id, syntheticId]);
              if (!item.read) {
                dbUpdatesToPersist.push({
                  id: item.id,
                  title: 'Solicitud rechazada',
                });
              }
              if (isDuplicateNotificationItem(next, item)) continue;
              next.push({
                ...item,
                read: true,
                requestStatus: 'rejected',
                title: 'Solicitud rechazada',
                preview: `Solicitud de amistad de ${item.actorName} cerrada.`,
              });
              continue;
            }

            if (isDuplicateNotificationItem(next, item)) continue;
            next.push({
              ...item,
              read: isRead || synthRead,
              requestStatus: 'pending',
            });
            continue;
          }

          if (isDuplicateNotificationItem(next, item)) continue;
          next.push({ ...item, read: isRead });
        }
        return next;
      });

      for (const upd of dbUpdatesToPersist) {
        markNotificationReadInSupabase(
          upd.id,
          upd.title ? { title: upd.title } : undefined
        ).catch(() => {});
      }
    };

    const mergeRestoredOntoCurrent = (
      current: UserProfile | null,
      updated: UserProfile
    ): UserProfile => {
      if (!current || current.id !== updated.id) return updated;
      const preservedGender = current.gender ?? updated.gender ?? null;
      const preservedRole = current.role || updated.role;
      const preservedUid = current.codUid || updated.codUid;
      const preservedCompleted = Boolean(
        current.profileCompleted ||
          updated.profileCompleted ||
          preservedGender !== null
      );
      return normalizeUserProfile({
        ...current,
        ...updated,
        gamerTag: current.gamerTag || updated.gamerTag,
        codUid: preservedUid,
        role: preservedRole,
        gender: preservedGender,
        profileCompleted: preservedCompleted,
        onboardingCompleted: preservedCompleted,
        xp: Math.max(current.xp ?? 0, updated.xp ?? 0),
        receivedGifts:
          current.receivedGifts.length > 0
            ? current.receivedGifts
            : updated.receivedGifts,
        sentGifts:
          current.sentGifts.length > 0
            ? current.sentGifts
            : updated.sentGifts,
        friendIds:
          current.friendIds.length > 0 ? current.friendIds : updated.friendIds,
        completedTaskIds: Array.from(
          new Set([
            ...(current.completedTaskIds ?? []),
            ...(updated.completedTaskIds ?? []),
          ])
        ),
        likedPostXpIds: Array.from(
          new Set([
            ...(current.likedPostXpIds ?? []),
            ...(updated.likedPostXpIds ?? []),
          ])
        ),
        awardedFriendXpIds: Array.from(
          new Set([
            ...(current.awardedFriendXpIds ?? []),
            ...(updated.awardedFriendXpIds ?? []),
            ...loadAwardedFriendXpIds(updated.id),
          ])
        ),
        syncedGiftLogIds: Array.from(
          new Set([
            ...(current.syncedGiftLogIds ?? []),
            ...(updated.syncedGiftLogIds ?? []),
          ])
        ),
      });
    };

    const refreshOwnWalletAndProfileFromDb = async (uid: string) => {
      if (!uid || !active) return;
      try {
        const fetchOwnRowResilient = async () => {
          const primary = await supabase
            .from('profiles')
            .select(
              'link_coins, is_vip, vip_expires_at, xp, rank_level, equipped_rank_id, is_creator, is_verified_creator, creator_status, creator_platform, creator_display_name, creator_channel_url, creator_bio, creator_requested_at, creator_activated_at, creator_fee_paid, creator_payout_info, creator_payment_method, whatsapp_url, tiktok_url, facebook_url, has_seen_creator_onboarding, is_banned, ban_reason, banned_at'
            )
            .eq('id', uid)
            .maybeSingle();
          if (!primary.error) return primary.data;
          const fallback = await supabase
            .from('profiles')
            .select('*')
            .eq('id', uid)
            .maybeSingle();
          return fallback.data ?? null;
        };

        const [freshRow, vipSub, txs] = await Promise.all([
          fetchOwnRowResilient(),
          fetchActiveVipSubscriptionForUser(uid),
          fetchWalletTransactions(uid, playersByIdRef.current),
        ]);
        if (!active) return;

        if (Array.isArray(txs)) {
          setWalletTransactions(txs);
        }

        if (freshRow) {
          const typedRow = freshRow as {
            link_coins?: number | null;
            is_vip?: boolean | null;
            vip_expires_at?: string | null;
            xp?: number | null;
            rank_level?: number | null;
            equipped_rank_id?: string | null;
            rank_badges?: string[] | null;
            unlocked_badges?: string[] | null;
            is_creator?: boolean | null;
            is_verified_creator?: boolean | null;
            creator_status?: string | null;
            creator_platform?: string | null;
            creator_display_name?: string | null;
            creator_channel_url?: string | null;
            creator_bio?: string | null;
            creator_requested_at?: string | null;
            creator_activated_at?: string | null;
            creator_fee_paid?: boolean | null;
            creator_payout_info?: string | null;
            creator_payment_method?: string | null;
            whatsapp_url?: string | null;
            tiktok_url?: string | null;
            facebook_url?: string | null;
            has_seen_creator_onboarding?: boolean | null;
            is_banned?: boolean | null;
            ban_reason?: string | null;
            banned_at?: string | null;
          };
          const rowCreatorActive = Boolean(
            typedRow.is_creator || typedRow.is_verified_creator
          );
          const normalizedRowCreatorStatus = normalizeCreatorApplicationStatus(
            typedRow.creator_status,
            rowCreatorActive
          );
          const localSeenCreator = loadHasSeenCreatorOnboardingFlag(uid);
          if (
            rowCreatorActive &&
            normalizedRowCreatorStatus === 'approved' &&
            typedRow.has_seen_creator_onboarding !== true &&
            localSeenCreator !== true &&
            profileRef.current?.hasSeenCreatorOnboarding !== true &&
            !isStrictFounderAccount(profileRef.current)
          ) {
            setCreatorTutorialOpen(true);
          }
          setProfile((current) => {
            if (!current || current.id !== uid) return current;
            const nextCoins =
              typeof typedRow.link_coins === 'number' &&
              Number.isFinite(typedRow.link_coins)
                ? Math.max(0, Math.floor(typedRow.link_coins))
                : current.linkCoins;
            const nextVipExpiresAt =
              typedRow.vip_expires_at !== undefined
                ? typedRow.vip_expires_at
                : vipSub?.expiresAt ?? current.vipExpiresAt;
            const authoritativeVipFlag =
              typeof typedRow.is_vip === 'boolean'
                ? typedRow.is_vip || Boolean(vipSub?.isVip)
                : Boolean(vipSub?.isVip ?? current.isVip);
            const nextIsVip = isVipActive(
              authoritativeVipFlag,
              nextVipExpiresAt,
              current.isFounder
            );
            const nextXp =
              typeof typedRow.xp === 'number' && Number.isFinite(typedRow.xp)
                ? Math.max(current.xp ?? 0, Math.floor(typedRow.xp))
                : current.xp;
            const hasCreatorBoolInRow =
              typeof typedRow.is_creator === 'boolean' ||
              typeof typedRow.is_verified_creator === 'boolean';
            const nextIsVerifiedCreator = hasCreatorBoolInRow
              ? rowCreatorActive
              : Boolean(current.isCreator || current.isVerifiedCreator);
            return normalizeUserProfile({
              ...current,
              linkCoins: current.isFounder
                ? Math.max(nextCoins, 50000)
                : nextCoins,
              isVip: nextIsVip,
              vipExpiresAt: nextVipExpiresAt,
              isBanned: current.isFounder
                ? false
                : typeof typedRow.is_banned === 'boolean'
                ? typedRow.is_banned
                : current.isBanned,
              banReason: current.isFounder
                ? null
                : typedRow.ban_reason !== undefined
                ? typedRow.ban_reason
                : current.banReason,
              bannedAt: current.isFounder
                ? null
                : typedRow.banned_at !== undefined
                ? typedRow.banned_at
                : current.bannedAt,
              isCreator: nextIsVerifiedCreator,
              isVerifiedCreator: nextIsVerifiedCreator,
              creatorStatus: typedRow.creator_status
                ? normalizeCreatorApplicationStatus(
                    typedRow.creator_status,
                    nextIsVerifiedCreator
                  )
                : current.creatorStatus,
              creatorPlatform:
                typedRow.creator_platform !== undefined
                  ? normalizeCreatorPlatform(typedRow.creator_platform) ??
                    (typedRow.creator_platform || undefined)
                  : current.creatorPlatform,
              creatorDisplayName:
                typedRow.creator_display_name !== undefined
                  ? typedRow.creator_display_name ?? undefined
                  : current.creatorDisplayName,
              creatorChannelUrl:
                typedRow.creator_channel_url !== undefined
                  ? typedRow.creator_channel_url ?? undefined
                  : current.creatorChannelUrl,
              creatorBio:
                typedRow.creator_bio !== undefined
                  ? typedRow.creator_bio ?? undefined
                  : current.creatorBio,
              creatorRequestedAt:
                typedRow.creator_requested_at !== undefined
                  ? typedRow.creator_requested_at ?? null
                  : current.creatorRequestedAt,
              creatorActivatedAt:
                typedRow.creator_activated_at !== undefined
                  ? typedRow.creator_activated_at ?? null
                  : current.creatorActivatedAt,
              creatorFeePaid:
                typeof typedRow.creator_fee_paid === 'boolean'
                  ? typedRow.creator_fee_paid
                  : current.creatorFeePaid,
              creatorPayoutInfo:
                typeof typedRow.creator_payout_info === 'string'
                  ? typedRow.creator_payout_info
                  : current.creatorPayoutInfo,
              creatorPaymentMethod:
                typeof typedRow.creator_payment_method === 'string'
                  ? typedRow.creator_payment_method
                  : current.creatorPaymentMethod,
              whatsappUrl:
                typedRow.whatsapp_url !== undefined
                  ? typedRow.whatsapp_url ?? undefined
                  : current.whatsappUrl,
              tiktokUrl:
                typedRow.tiktok_url !== undefined
                  ? typedRow.tiktok_url ?? undefined
                  : current.tiktokUrl,
              facebookUrl:
                typedRow.facebook_url !== undefined
                  ? typedRow.facebook_url ?? undefined
                  : current.facebookUrl,
              hasSeenCreatorOnboarding:
                typeof current.hasSeenCreatorOnboarding === 'boolean'
                  ? current.hasSeenCreatorOnboarding
                  : typeof typedRow.has_seen_creator_onboarding === 'boolean'
                  ? typedRow.has_seen_creator_onboarding
                  : current.hasSeenCreatorOnboarding,
              xp: nextXp,
              rankLevel: (() => {
                const dbRankLevel =
                  typeof typedRow.rank_level === 'number' &&
                  Number.isFinite(typedRow.rank_level)
                    ? Math.max(
                        1,
                        Math.min(
                          RANKS_CATALOG.length,
                          Math.floor(typedRow.rank_level)
                        )
                      )
                    : 1;
                const currentRankLevel =
                  typeof current.rankLevel === 'number' &&
                  Number.isFinite(current.rankLevel)
                    ? Math.max(
                        1,
                        Math.min(
                          RANKS_CATALOG.length,
                          Math.floor(current.rankLevel)
                        )
                      )
                    : 1;
                const xpRankLevel = calculateRankProgress(nextXp).rankLevel;
                return Math.max(currentRankLevel, dbRankLevel, xpRankLevel);
              })(),
              unlockedRankIds: (() => {
                const validCatalogIds = new Set(
                  RANKS_CATALOG.map((r) => r.id)
                );
                const dbRankLevel =
                  typeof typedRow.rank_level === 'number' &&
                  Number.isFinite(typedRow.rank_level)
                    ? Math.max(
                        1,
                        Math.min(
                          RANKS_CATALOG.length,
                          Math.floor(typedRow.rank_level)
                        )
                      )
                    : 1;
                const currentRankLevel =
                  typeof current.rankLevel === 'number' &&
                  Number.isFinite(current.rankLevel)
                    ? Math.max(
                        1,
                        Math.min(
                          RANKS_CATALOG.length,
                          Math.floor(current.rankLevel)
                        )
                      )
                    : 1;
                const xpProgress = calculateRankProgress(nextXp);
                const optionalDbBadges = [
                  ...(Array.isArray(typedRow.rank_badges)
                    ? typedRow.rank_badges
                    : []),
                  ...(Array.isArray(typedRow.unlocked_badges)
                    ? typedRow.unlocked_badges
                    : []),
                ].filter(
                  (id): id is string =>
                    typeof id === 'string' && validCatalogIds.has(id)
                );
                const currentBadges = Array.isArray(current.unlockedRankIds)
                  ? current.unlockedRankIds.filter((id) =>
                      validCatalogIds.has(id)
                    )
                  : [];
                const maxOrder = Math.max(
                  currentRankLevel,
                  dbRankLevel,
                  xpProgress.rankLevel
                );
                const merged = new Set<string>([
                  ...xpProgress.unlockedRankIds,
                  ...currentBadges,
                  ...optionalDbBadges,
                  ...RANKS_CATALOG.filter((r) => r.order <= maxOrder).map(
                    (r) => r.id
                  ),
                ]);
                return RANKS_CATALOG.filter((r) => merged.has(r.id)).map(
                  (r) => r.id
                );
              })(),
              equippedRankId:
                typedRow.equipped_rank_id &&
                RANKS_CATALOG.some((r) => r.id === typedRow.equipped_rank_id)
                  ? typedRow.equipped_rank_id
                  : current.equippedRankId,
            });
          });
          return;
        }

        const updated = await restoreSupabaseSession();
        if (active && updated) {
          setProfile((current) => mergeRestoredOntoCurrent(current, updated));
        }
      } catch {
        const updated = await restoreSupabaseSession().catch(() => null);
        if (active && updated) {
          setProfile((current) => mergeRestoredOntoCurrent(current, updated));
        }
      }
    };

    const refreshPurchaseRequestsFromDb = async (
      uid: string,
      currentUser: UserProfile | null,
      initialSeed = false
    ) => {
      const founderUser = isStrictFounderAccount(currentUser);
      const snapshot = founderUser
        ? await fetchFounderPurchaseRequestsSnapshot(currentUser)
        : {
            requests: await fetchOwnPurchaseRequests(uid),
            pendingCount: 0,
          };
      if (!active) return;

      const list = snapshot.requests;
      let shouldRefreshProfile = false;
      let hasCancelledTransition = false;
      for (const req of list) {
        if (req.userId === uid) {
          const prevStatus = purchaseStatusMapRef.current.get(req.id);
          if (!initialSeed && prevStatus !== req.status) {
            if (req.status === 'aprobado') shouldRefreshProfile = true;
            if (prevStatus === 'pendiente' && req.status === 'cancelado') {
              hasCancelledTransition = true;
            }
          }
          purchaseStatusMapRef.current.set(req.id, req.status);
        }
      }
      setPurchaseRequests(list);
      if (founderUser) {
        setFounderPendingPurchaseCount(snapshot.pendingCount);
      }

      if (shouldRefreshProfile) {
        await refreshOwnWalletAndProfileFromDb(uid);
        if (active) {
          showXpFeedback(
            '¡Tu compra fue aprobada! Saldo o membresía VIP actualizado.',
            true
          );
        }
      } else if (hasCancelledTransition) {
        showXpFeedback(
          'Tu solicitud de compra fue cancelada tras la revisión del comprobante.'
        );
      }
    };

    const refreshWalletFromDb = async (
      uid: string,
      playersMap: Record<string, OtherPlayerProfile>,
      initialSeed = false
    ) => {
      const txs = await fetchWalletTransactions(uid, playersMap);
      if (!active) return;

      for (const tx of txs) {
        const isNewIncoming =
          !initialSeed &&
          !seenWalletTxIdsRef.current.has(tx.id) &&
          tx.isIncoming &&
          tx.counterpartyId !== uid &&
          (tx.txType === 'received' || tx.txType === 'gift_received');

        seenWalletTxIdsRef.current.add(tx.id);

        if (isNewIncoming) {
          const item = buildWalletNotificationItem(tx, playersMap, uid);
          if (item) {
            dispatchSystemNotification({
              title: item.title,
              body: item.preview,
              tag: `codlink-wallet-${tx.id}`,
            }).catch(() => {});
          }
        }
      }

      setWalletTransactions(txs);
      setNotifications((prev) =>
        mergeWalletNotifications(txs, playersMap, prev, uid)
      );
    };

    const refreshSocial = async (uid: string, initialSeed = false) => {
      if (!uid || !active) return;
      const snap = await fetchSocialRealtimeSnapshot(uid);
      if (!active) return;
      setSocialLoaded(true);

      if (initialSeed || prevIncomingPendingIdsRef.current === null) {
        prevIncomingPendingIdsRef.current = new Set(snap.incomingPendingIds);
      } else {
        let hasNewIncomingRequest = false;
        for (const requesterId of snap.incomingPendingIds) {
          if (!prevIncomingPendingIdsRef.current.has(requesterId)) {
            hasNewIncomingRequest = true;
            const sender = snap.playersById[requesterId];
            const actorName = sender?.gamerTag || 'Un operador';
            dispatchSystemNotification({
              title: 'Nueva solicitud de amistad',
              body: `${actorName} quiere agregarte en COD LINK.`,
              tag: `codlink-fr-${requesterId}`,
            }).catch(() => {});
          }
        }
        if (hasNewIncomingRequest) {
          playTacticalMessageChime().catch(() => {});
        }
        prevIncomingPendingIdsRef.current = new Set(snap.incomingPendingIds);
      }

      setSocialSnapshot((prev) => mergeSocialSnapshotPreservingNames(prev, snap));
      setNotifications((prev) => mergeIncomingFriendNotifications(snap, prev));

      if (snap.acceptedFriendIds.length > 0) {
        const currentLockSet =
          awardedFriendXpLockRef.current.userId === uid
            ? awardedFriendXpLockRef.current.ids
            : new Set<string>(loadAwardedFriendXpIds(uid));
        let addedAny = false;
        for (const fid of snap.acceptedFriendIds) {
          if (fid && !currentLockSet.has(fid)) {
            currentLockSet.add(fid);
            addedAny = true;
          }
        }
        awardedFriendXpLockRef.current = { userId: uid, ids: currentLockSet };
        if (addedAny) {
          const syncedFriendIds = Array.from(currentLockSet);
          saveAwardedFriendXpIds(uid, syncedFriendIds);
          setProfile((current) =>
            current && current.id === uid
              ? {
                  ...current,
                  awardedFriendXpIds: Array.from(
                    new Set([
                      ...(current.awardedFriendXpIds ?? []),
                      ...syncedFriendIds,
                    ])
                  ),
                }
              : current
          );
        }
      }

      const latestUser = profileRef.current;
      const nameById = buildNameById(snap.playersById, latestUser);

      await Promise.all([
        refreshFeedFromDb(snap.playersById, uid),
        refreshArmoryFromDb(snap.playersById, uid),
        refreshCreatorVideosFromDb(snap.playersById, uid, initialSeed),
        refreshCreatorEventsFromDb(
          snap.playersById,
          latestUser ?? null,
          initialSeed
        ),
        latestUser
          ? fetchDirectMessagesForUser(latestUser, snap.playersById).then(
              (dmMap) => {
                if (!active) return;
                setPrivateChats((prev) => {
                  const cached = readCachedDirectMessages(uid);
                  const merged = mergeDirectMessageMaps(
                    mergeDirectMessageMaps(cached, prev),
                    dmMap
                  );
                  if (Object.keys(merged).length > 0) {
                    writeCachedDirectMessages(uid, merged);
                  }
                  return merged;
                });
                if (initialSeed) {
                  setNotifications((prev) =>
                    mergeRecentDmNotifications(
                      dmMap,
                      uid,
                      snap.playersById,
                      prev
                    )
                  );
                }
              }
            )
          : Promise.resolve(),
        latestUser
          ? refreshSquadFromDb(latestUser, snap.playersById)
          : Promise.resolve(),
        refreshTacticalSquadsFromDb(uid, snap.playersById),
        refreshChatReactionsFromDb(uid),
        initialSeed
          ? refreshDbNotifications(uid, snap.playersById)
          : Promise.resolve(),
        initialSeed
          ? (() => {
              const avatarById: Record<string, string> = {};
              for (const [id, p] of Object.entries(snap.playersById)) {
                if (p.avatarUrl) avatarById[id] = p.avatarUrl;
              }
              if (latestUser?.avatarUrl) {
                avatarById[uid] = latestUser.avatarUrl;
              }
              return fetchUserGiftLogsSummary(uid, nameById, {
                includeUnitDetails: true,
                avatarById,
              });
            })().then((summary) => {
              if (!active) return;
              for (const row of summary.receivedRawLogs) {
                if (row.id) seenGiftLogIdsRef.current.add(String(row.id));
              }
              setProfile((current) =>
                current && current.id === uid
                  ? {
                      ...current,
                      receivedGifts: summary.receivedGifts,
                      receivedGiftUnits: summary.receivedGiftUnits,
                      sentGifts: summary.sentGifts,
                      syncedGiftLogIds: Array.from(
                        seenGiftLogIdsRef.current
                      ).slice(-120),
                    }
                  : current
              );
              const cutoffMs = Date.now() - 72 * 60 * 60 * 1000;
              const recentRows = summary.receivedRawLogs
                .filter((row) => {
                  if (!row.id || !row.sender_id || row.sender_id === uid) {
                    return false;
                  }
                  if (!row.created_at) return false;
                  const ts = Date.parse(row.created_at);
                  return Number.isFinite(ts) && ts >= cutoffMs;
                })
                .slice(0, 12);
              if (recentRows.length > 0) {
                setNotifications((prev) => {
                  const next = [...prev];
                  for (const row of recentRows) {
                    const logId = String(row.id);
                    const notifId = `notif-gift-${logId}`;
                    if (next.some((n) => n.id === notifId)) continue;
                    const senderId = String(row.sender_id || '');
                    const sender = snap.playersById[senderId];
                    const senderName =
                      sender?.gamerTag || nameById[senderId] || 'Operador';
                    const giftObj = getGiftById(row.gift_id);
                    const giftLabel =
                      giftObj?.name || row.gift_name || 'un regalo';
                    const alreadyRepresented = next.some(
                      (n) =>
                        n.subtype === 'gift' &&
                        n.actorId === senderId &&
                        (n.title.includes(giftLabel) ||
                          n.preview.includes(giftLabel))
                    );
                    if (alreadyRepresented) continue;
                    const msg = describeIncomingGiftLog(row, senderName);
                    next.push({
                      id: notifId,
                      category: 'actividad',
                      subtype: 'gift',
                      actorId: senderId,
                      actorName: senderName,
                      actorAvatar:
                        sender?.avatarUrl || MEDIA_ASSETS.avatarGhost,
                      actorIsVip: sender
                        ? isVipActive(
                            sender.isVip,
                            sender.vipExpiresAt,
                            sender.isFounder
                          )
                        : false,
                      actorVipExpiresAt: sender?.vipExpiresAt ?? null,
                      actorGender: sender?.gender ?? null,
                      actorIsFounder: Boolean(sender?.isFounder),
                      actorFounderFrameStyle:
                        sender?.founderFrameStyle ?? null,
                      title: `${senderName} te envió ${giftLabel}`,
                      preview: msg,
                      createdAtLabel: 'Reciente',
                      read: readNotifIdsRef.current.has(notifId),
                    });
                  }
                  return next;
                });
              }
            })
          : Promise.resolve(),
      ]);
    };

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!active || !session?.user?.id) return;
        supabaseUserId = session.user.id;
        supabaseAccessToken = session.access_token ?? '';
        readNotifIdsRef.current = loadReadNotificationIds(supabaseUserId);
        dismissedNotifIdsRef.current =
          loadDismissedNotificationIds(supabaseUserId);
        setDismissedNotifVersion((v) => v + 1);
        const savedUserConfirmNotifs = loadUserConfirmNotifications(
          supabaseUserId
        ).map((item) => ({
          ...item,
          read: item.read || readNotifIdsRef.current.has(item.id),
        }));
        if (savedUserConfirmNotifs.length > 0) {
          setNotifications((prev) => {
            const existingIds = new Set(prev.map((n) => n.id));
            const additions = savedUserConfirmNotifs.filter(
              (n) => !existingIds.has(n.id)
            );
            return additions.length > 0 ? [...prev, ...additions] : prev;
          });
        }
        const currentPerm = getNotificationPermissionState();
        setNotifPermission(currentPerm);
        const currentProf = profileRef.current;
        updateOnlinePresence(supabaseUserId, true).catch(() => {});
        refreshSocial(supabaseUserId, true).catch(() => {});
        refreshPurchaseRequestsFromDb(
          supabaseUserId,
          currentProf,
          true
        ).catch(() => {});
        refreshWalletFromDb(supabaseUserId, playersByIdRef.current, true).catch(
          () => {}
        );
        unsubscribeOnlinePresence = subscribeToOnlineUsersPresence(
          {
            user_id: supabaseUserId,
            username:
              currentProf?.gamerTag ||
              session.user.email?.split('@')[0] ||
              'Operador',
            avatar_url: currentProf?.avatarUrl || MEDIA_ASSETS.avatarGhost,
          },
          (usersById) => {
            if (active) {
              setRealtimeOnlineUsers(usersById);
            }
          }
        );

        unsubscribeRealtime = subscribeToSocialPresence(supabaseUserId, () => {
          refreshSocial(supabaseUserId, false).catch(() => {});
        });

        unsubscribeFeed = subscribeToFeedChanges(supabaseUserId, () => {
          refreshFeedFromDb(playersByIdRef.current, supabaseUserId).catch(
            () => {}
          );
        });

        unsubscribeArmory = subscribeToArmoryChanges(supabaseUserId, () => {
          refreshArmoryFromDb(playersByIdRef.current, supabaseUserId).catch(
            () => {}
          );
        });

        unsubscribeCreatorVideos = subscribeToCreatorVideos(
          supabaseUserId,
          () => {
            refreshCreatorVideosFromDb(
              playersByIdRef.current,
              supabaseUserId
            ).catch(() => {});
          },
          'app'
        );

        unsubscribeCreatorEvents = subscribeToCreatorEvents(
          supabaseUserId,
          () => {
            refreshCreatorEventsFromDb(
              playersByIdRef.current,
              profileRef.current
            ).catch(() => {});
          },
          'app'
        );

        unsubscribeSquadMessages = subscribeToSquadMessages(
          supabaseUserId,
          (event) => {
            if (!active) return;
            const latestUser = profileRef.current;

            if (event.eventType === 'DELETE' && event.oldRow?.id) {
              const deletedId = String(event.oldRow.id);
              setSquadChats((prev) => {
                let changed = false;
                const next: Record<string, ChatMessage[]> = {};
                for (const [cid, list] of Object.entries(prev)) {
                  const filtered = list.filter((m) => m.id !== deletedId);
                  if (filtered.length !== list.length) changed = true;
                  next[cid] = filtered;
                }
                return changed ? next : prev;
              });
              return;
            }

            if (
              (event.eventType === 'INSERT' || event.eventType === 'UPDATE') &&
              event.row &&
              latestUser
            ) {
              const mappedSquadMsg = mapSquadMessageRow(
                event.row,
                latestUser,
                playersByIdRef.current
              );
              if (mappedSquadMsg) {
                setSquadChats((prev) => {
                  const existing = prev[mappedSquadMsg.channelId] ?? [];
                  if (event.eventType === 'UPDATE') {
                    const idx = existing.findIndex(
                      (m) => m.id === mappedSquadMsg.message.id
                    );
                    if (idx >= 0) {
                      const nextList = [...existing];
                      nextList[idx] = mappedSquadMsg.message;
                      return { ...prev, [mappedSquadMsg.channelId]: nextList };
                    }
                  }
                  if (existing.some((m) => m.id === mappedSquadMsg.message.id)) {
                    return prev;
                  }
                  const optIdx =
                    mappedSquadMsg.message.senderId === latestUser.id
                      ? existing.findIndex(
                          (m) =>
                            m.id.startsWith('sqm-opt-') &&
                            m.text === mappedSquadMsg.message.text &&
                            Boolean(m.imageUrl) ===
                              Boolean(mappedSquadMsg.message.imageUrl) &&
                            Boolean(m.voiceNote) ===
                              Boolean(mappedSquadMsg.message.voiceNote)
                        )
                      : -1;
                  if (optIdx >= 0) {
                    const nextList = [...existing];
                    nextList[optIdx] = mappedSquadMsg.message;
                    return { ...prev, [mappedSquadMsg.channelId]: nextList };
                  }
                  return {
                    ...prev,
                    [mappedSquadMsg.channelId]: [
                      ...existing,
                      mappedSquadMsg.message,
                    ],
                  };
                });
              }
            }

            if (latestUser) {
              refreshSquadFromDb(latestUser, playersByIdRef.current).catch(
                () => {}
              );
            }

            // Notificación y sonido en tiempo real SOLO en INSERT para otros miembros (nunca al remitente)
            const insertedRow =
              event.eventType === 'INSERT' ? event.row : undefined;
            if (
              insertedRow &&
              insertedRow.sender_id &&
              insertedRow.sender_id !== supabaseUserId &&
              !mutuallyBlockedIdsRef.current.includes(insertedRow.sender_id)
            ) {
              const squadId = String(
                insertedRow.squad_id || insertedRow.channel_id || ''
              ).trim();
              const squad = tacticalSquadsRef.current.find(
                (s) => s.id === squadId
              );
              if (!squad) return;

              const isMember =
                squad.leaderId === supabaseUserId ||
                squad.members.some((m) => m.userId === supabaseUserId);
              if (!isMember) return;

              const sender = playersByIdRef.current[insertedRow.sender_id];
              const actorName = sender?.gamerTag || 'Operador';
              const previewText = insertedRow.audio_url
                ? 'Nota de voz en la escuadra'
                : insertedRow.image_url
                ? '📷 Imagen en el chat de escuadra'
                : String(insertedRow.content ?? '').slice(0, 90) ||
                  'Nuevo mensaje en el chat de escuadra';

              const isViewingSquadChat =
                activeNavRef.current === 'escuadra' &&
                selectedSquadChannelIdRef.current === squadId &&
                document.visibilityState === 'visible';

              const notifId = `notif-sqmsg-${insertedRow.id}`;
              if (isViewingSquadChat) {
                persistNotifAsRead(supabaseUserId, [notifId]);
              } else {
                playTacticalMessageChime().catch(() => {});
                dispatchSystemNotification({
                  title: `${squad.name} · ${actorName}`,
                  body: previewText,
                  tag: `codlink-sq-${squadId}`,
                  data: {
                    action: 'open_squad',
                    squadId,
                    notifId,
                  },
                }).catch(() => {});
              }

              setNotifications((prev) => {
                if (prev.some((n) => n.id === notifId)) return prev;
                const item: NotificationItem = {
                  id: notifId,
                  category: 'mensajes',
                  subtype: 'squad_message',
                  actorId: insertedRow.sender_id,
                  actorName,
                  actorAvatar: sender?.avatarUrl || MEDIA_ASSETS.avatarGhost,
                  actorIsVip: sender
                    ? isVipActive(
                        sender.isVip,
                        sender.vipExpiresAt,
                        sender.isFounder
                      )
                    : false,
                  actorVipExpiresAt: sender?.vipExpiresAt ?? null,
                  actorGender: sender?.gender ?? null,
                  actorIsFounder: Boolean(sender?.isFounder),
                  actorFounderFrameStyle: sender?.founderFrameStyle ?? null,
                  title: `${actorName} escribió en ${squad.name}`,
                  preview: previewText,
                  createdAtLabel: 'Ahora mismo',
                  read:
                    isViewingSquadChat ||
                    readNotifIdsRef.current.has(notifId),
                  targetChannelId: squadId,
                  targetSquadId: squadId,
                };
                return [item, ...prev];
              });
            }
          }
        );

        unsubscribeTacticalSquads = subscribeToTacticalSquads(
          supabaseUserId,
          () => {
            refreshTacticalSquadsFromDb(
              supabaseUserId,
              playersByIdRef.current
            ).catch(() => {});
          }
        );

        unsubscribeSquadRequests = subscribeToSquadRequests(
          supabaseUserId,
          () => {
            refreshSquadRequestsFromDb(
              supabaseUserId,
              playersByIdRef.current,
              allTacticalSquadsRef.current
            ).catch(() => {});
          }
        );

        unsubscribeDbNotifications = subscribeToNotificationsTable(
          supabaseUserId,
          (notifRow) => {
            const mapped = mapSupabaseNotificationRow(
              notifRow,
              supabaseUserId,
              playersByIdRef.current
            );
            if (!mapped) return;
            if (mapped.actorId === supabaseUserId) return;
            if (mutuallyBlockedIdsRef.current.includes(mapped.actorId)) return;

            if (
              isSupabaseUuid(mapped.actorId) &&
              !playersByIdRef.current[mapped.actorId]
            ) {
              fetchPublicProfilesByIds([mapped.actorId])
                .then((rows) => {
                  const data = rows[0];
                  if (!active || !data) return;
                  const resolvedActor = mapSupabaseRowToOtherPlayer(data);
                  if (!resolvedActor) return;
                  playersByIdRef.current = {
                    ...playersByIdRef.current,
                    [resolvedActor.id]: resolvedActor,
                  };
                  setSocialSnapshot((prevSnap) => ({
                    ...prevSnap,
                    playersById: {
                      ...prevSnap.playersById,
                      [resolvedActor.id]: resolvedActor,
                    },
                  }));
                  setNotifications((prevNotifs) =>
                    prevNotifs.map((n) =>
                      n.actorId === resolvedActor.id
                        ? {
                            ...n,
                            actorName: resolvedActor.gamerTag,
                            actorAvatar: resolvedActor.avatarUrl,
                            actorIsVip: isVipActive(
                              resolvedActor.isVip,
                              resolvedActor.vipExpiresAt,
                              resolvedActor.isFounder
                            ),
                            actorVipExpiresAt: resolvedActor.vipExpiresAt ?? null,
                            actorGender: resolvedActor.gender ?? null,
                            actorIsFounder: Boolean(resolvedActor.isFounder),
                            actorFounderFrameStyle:
                              resolvedActor.founderFrameStyle ?? null,
                          }
                        : n
                    )
                  );
                }, () => {});
            }

            if (mapped.subtype === 'friend_request') {
              refreshSocial(supabaseUserId, false).catch(() => {});
            }

            const targetSq = mapped.targetSquadId || mapped.targetChannelId;
            const isViewingSquadChat =
              mapped.subtype === 'squad_message' &&
              Boolean(targetSq) &&
              activeNavRef.current === 'escuadra' &&
              selectedSquadChannelIdRef.current === targetSq &&
              document.visibilityState === 'visible';
            const isViewingPrivateChat =
              mapped.subtype === 'private_message' &&
              privateChatTargetRef.current?.id === mapped.actorId &&
              document.visibilityState === 'visible';

            const dedupTag =
              mapped.subtype === 'private_message'
                ? `codlink-dm-${mapped.actorId}`
                : mapped.subtype === 'squad_message' && targetSq
                ? `codlink-sq-${targetSq}`
                : mapped.subtype === 'friend_request'
                ? `codlink-fr-${mapped.actorId}`
                : `codlink-notif-${notifRow.id}`;

            if (!isViewingSquadChat && !isViewingPrivateChat) {
              playTacticalMessageChime().catch(() => {});
              const notifData: SystemNotificationData | undefined =
                mapped.subtype === 'private_message'
                  ? {
                      action: 'open_private_chat',
                      peerId: mapped.actorId,
                      peerName: mapped.actorName,
                      peerAvatar: mapped.actorAvatar,
                      notifId: mapped.id,
                      url: `/?openPrivateChat=${encodeURIComponent(mapped.actorId)}`,
                    }
                  : mapped.subtype === 'squad_message' && targetSq
                  ? {
                      action: 'open_squad',
                      squadId: targetSq,
                      notifId: mapped.id,
                    }
                  : undefined;
              dispatchSystemNotification({
                title: mapped.title,
                body: mapped.preview || 'Nueva alerta táctica en COD LINK.',
                tag: dedupTag,
                url: notifData?.url,
                data: notifData,
              }).catch(() => {});
            } else {
              persistNotifAsRead(supabaseUserId, [mapped.id]);
            }

            if (mapped.subtype === 'squad_invite') {
              refreshTacticalSquadsFromDb(
                supabaseUserId,
                playersByIdRef.current
              ).catch(() => {});
            }

            if (
              mapped.subtype === 'coins' ||
              mapped.subtype === 'vip_paid' ||
              mapped.subtype === 'vip_gift' ||
              mapped.subtype === 'gift'
            ) {
              refreshOwnWalletAndProfileFromDb(supabaseUserId).catch(() => {});
            }

            setNotifications((prev) => {
              if (prev.some((n) => n.id === mapped.id)) return prev;

              if (mapped.subtype === 'friend_request') {
                const syntheticId = `notif-fr-${mapped.actorId}`;
                const synthExisting = prev.find((n) => n.id === syntheticId);
                const withoutSynth = prev.filter((n) => n.id !== syntheticId);
                if (isDuplicateNotificationItem(withoutSynth, mapped)) {
                  return prev;
                }
                const alreadyFriend =
                  profileRef.current?.friendIds.includes(mapped.actorId) ??
                  false;
                const resolvedStatus = alreadyFriend
                  ? 'accepted'
                  : mapped.requestStatus || 'pending';
                const mergedRead =
                  mapped.read ||
                  alreadyFriend ||
                  Boolean(synthExisting?.read) ||
                  readNotifIdsRef.current.has(syntheticId) ||
                  readNotifIdsRef.current.has(mapped.id);
                return [
                  {
                    ...mapped,
                    read: mergedRead,
                    requestStatus: resolvedStatus,
                    ...(alreadyFriend
                      ? {
                          title: 'Solicitud aceptada',
                          preview: `Ahora tú y ${mapped.actorName} son amigos en COD LINK.`,
                        }
                      : {}),
                  },
                  ...withoutSynth,
                ];
              }

              if (isDuplicateNotificationItem(prev, mapped)) return prev;

              const filteredPrev =
                mapped.subtype === 'vip_paid' || mapped.subtype === 'vip_gift'
                  ? prev.filter((n) => !n.id.startsWith('notif-vip-active-'))
                  : prev;
              return [
                {
                  ...mapped,
                  read:
                    mapped.read ||
                    isViewingSquadChat ||
                    isViewingPrivateChat ||
                    readNotifIdsRef.current.has(mapped.id),
                },
                ...filteredPrev,
              ];
            });
          },
          (updatedRow) => {
            if (!active) return;
            const updatedIsRead =
              Boolean(updatedRow.is_read) || Boolean(updatedRow.read);
            const targetNotifId = `notif-db-${updatedRow.id}`;
            if (updatedIsRead) {
              persistNotifAsRead(supabaseUserId, [targetNotifId]);
            }
            const mapped = mapSupabaseNotificationRow(
              updatedRow,
              supabaseUserId,
              playersByIdRef.current
            );
            setNotifications((prev) =>
              prev.map((n) => {
                if (n.id !== targetNotifId) return n;
                if (mapped) {
                  const keepHandledStatus =
                    n.requestStatus === 'accepted' ||
                    n.requestStatus === 'rejected';
                  return {
                    ...n,
                    ...mapped,
                    requestStatus: keepHandledStatus
                      ? n.requestStatus
                      : mapped.requestStatus,
                    title: keepHandledStatus ? n.title : mapped.title,
                    preview: keepHandledStatus ? n.preview : mapped.preview,
                    read:
                      n.read ||
                      mapped.read ||
                      updatedIsRead ||
                      keepHandledStatus,
                  };
                }
                return {
                  ...n,
                  read: n.read || updatedIsRead,
                };
              })
            );
          },
          (deletedId) => {
            if (!active) return;
            const targetNotifId = `notif-db-${deletedId}`;
            setNotifications((prev) =>
              prev.filter(
                (n) => n.id !== targetNotifId && n.id !== deletedId
              )
            );
          }
        );

        unsubscribePurchaseRequests = subscribeToPurchaseRequests(
          supabaseUserId,
          isStrictFounderAccount(currentProf),
          (change) => {
            const newStatus = String(change?.newRow?.status ?? '')
              .trim()
              .toLowerCase();
            if (
              (newStatus === 'aprobado' || newStatus === 'approved') &&
              String(change?.newRow?.user_id ?? '') === supabaseUserId
            ) {
              const reqId = String(change?.newRow?.id ?? '').trim();
              const reqType = String(change?.newRow?.request_type ?? '').toLowerCase();
              const coinsAmt = Math.max(
                0,
                Math.floor(Number(change?.newRow?.coins_amount ?? 0) || 0)
              );
              if (
                reqType !== 'vip' &&
                reqType !== 'creator_event_lot' &&
                coinsAmt > 0 &&
                (!reqId || !celebratedPurchaseIdsRef.current.has(reqId))
              ) {
                if (reqId) celebratedPurchaseIdsRef.current.add(reqId);
                enqueueCelebration({
                  id: reqId ? `lc-purchase-${reqId}` : `lc-purchase-${coinsAmt}-${Date.now()}`,
                  mode: 'spin',
                  prizeType: 'lc',
                  amount: coinsAmt,
                  prizeLabel: `+${coinsAmt.toLocaleString('es-ES')} Link Coins`,
                  ctaLabel: '¡Reclamar!',
                });
              }
              refreshOwnWalletAndProfileFromDb(supabaseUserId).catch(() => {});
              fetchWheelStateAndPrizes(supabaseUserId)
                .then((w) => {
                  setWheelPrizes(w.prizes);
                  setWheelState(w.state);
                })
                .catch(() => {});
            }
            refreshPurchaseRequestsFromDb(
              supabaseUserId,
              profileRef.current,
              false
            ).catch(() => {});
          },
          'app'
        );

        unsubscribeWallet = subscribeToWalletChanges(
          supabaseUserId,
          (insertedRow?: SupabaseWalletTransactionRow) => {
            if (
              insertedRow &&
              insertedRow.id &&
              insertedRow.sender_id !== supabaseUserId
            ) {
              const mapped = mapWalletTransactionRow(
                insertedRow,
                supabaseUserId,
                playersByIdRef.current
              );
              if (
                mapped &&
                mapped.isIncoming &&
                mapped.counterpartyId !== supabaseUserId &&
                (mapped.txType === 'received' ||
                  mapped.txType === 'gift_received') &&
                !seenWalletTxIdsRef.current.has(mapped.id)
              ) {
                seenWalletTxIdsRef.current.add(mapped.id);
                const notifItem = buildWalletNotificationItem(
                  mapped,
                  playersByIdRef.current,
                  supabaseUserId
                );
                if (notifItem) {
                  playTacticalMessageChime().catch(() => {});
                  setNotifications((prev) => {
                    if (prev.some((n) => n.id === notifItem.id)) return prev;
                    const amountToken = mapped.amount.toLocaleString('es-ES');
                    const hasDbDuplicate = prev.some(
                      (n) =>
                        !n.id.startsWith('notif-wallet-') &&
                        n.actorId === notifItem.actorId &&
                        n.subtype === notifItem.subtype &&
                        (notifItem.subtype !== 'coins' ||
                          n.title.includes(amountToken) ||
                          n.preview.includes(amountToken))
                    );
                    if (hasDbDuplicate) return prev;
                    return [notifItem, ...prev];
                  });
                  dispatchSystemNotification({
                    title: notifItem.title,
                    body: notifItem.preview,
                    tag: `codlink-wallet-${mapped.id}`,
                  }).catch(() => {});
                  if (mapped.txType === 'received' && mapped.amount > 0) {
                    enqueueCelebration({
                      id: `lc-gift-in-${mapped.id}`,
                      mode: 'spin',
                      prizeType: 'lc',
                      amount: mapped.amount,
                      prizeLabel: `+${mapped.amount.toLocaleString('es-ES')} LC de ${notifItem.actorName || 'un operador'}`,
                      ctaLabel: '¡Genial!',
                    });
                  }
                }
              }
            }
            refreshWalletFromDb(
              supabaseUserId,
              playersByIdRef.current,
              false
            ).catch(() => {});
            refreshOwnWalletAndProfileFromDb(supabaseUserId).catch(() => {});
          },
          (ownRow) => {
            if (!active) return;
            const prevProfile = profileRef.current;
            if (
              prevProfile &&
              prevProfile.id === supabaseUserId &&
              !prevProfile.isFounder
            ) {
              const wasVip = isVipActive(
                prevProfile.isVip,
                prevProfile.vipExpiresAt,
                false
              );
              const candidateExpiry =
                ownRow.vip_expires_at !== undefined
                  ? ownRow.vip_expires_at
                  : prevProfile.vipExpiresAt;
              const nextVip = isVipActive(
                typeof ownRow.is_vip === 'boolean'
                  ? ownRow.is_vip
                  : prevProfile.isVip,
                candidateExpiry,
                false
              );
              const prevExpiryMs = prevProfile.vipExpiresAt
                ? Date.parse(prevProfile.vipExpiresAt)
                : 0;
              const nextExpiryMs = candidateExpiry
                ? Date.parse(candidateExpiry)
                : 0;
              if (nextVip && (!wasVip || nextExpiryMs > prevExpiryMs + 60_000)) {
                const expiryText = candidateExpiry
                  ? new Date(candidateExpiry).toLocaleDateString('es-ES', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '30 días';
                const founderPlayer = Object.values(
                  playersByIdRef.current
                ).find((p) => p.isFounder);
                const vipNotifId = `notif-vip-active-${
                  candidateExpiry || Date.now()
                }`;
                showXpFeedback(
                  `¡Tu membresía VIP está activa! (hasta ${expiryText})`,
                  true
                );
                setNotifications((prev) => {
                  const hasSpecificVipDbNotif = prev.some(
                    (n) =>
                      !n.read &&
                      (n.subtype === 'vip_paid' || n.subtype === 'vip_gift')
                  );
                  if (
                    hasSpecificVipDbNotif ||
                    prev.some((n) => n.id === vipNotifId)
                  ) {
                    return prev;
                  }
                  return [
                    {
                      id: vipNotifId,
                      category: 'actividad',
                      subtype: 'gift',
                      actorId: founderPlayer?.id || 'founder',
                      actorName: FOUNDER_GAMER_TAG,
                      actorAvatar:
                        founderPlayer?.avatarUrl || MEDIA_ASSETS.avatarValkyrie,
                      actorIsVip: true,
                      actorVipExpiresAt: founderPlayer?.vipExpiresAt ?? null,
                      actorGender: founderPlayer?.gender ?? null,
                      actorIsFounder: true,
                      actorFounderFrameStyle:
                        founderPlayer?.founderFrameStyle ?? 'founder_png',
                      title: 'Membresía VIP activa por 30 días',
                      preview: `Tu membresía VIP y marco exclusivo están activos hasta el ${expiryText}.`,
                      createdAtLabel: 'Ahora mismo',
                      read: false,
                    },
                    ...prev,
                  ];
                });
                dispatchSystemNotification({
                  title: 'Membresía VIP activa (30 días)',
                  body: `Tu acceso VIP está activo hasta el ${expiryText}.`,
                  tag: 'codlink-vip-active',
                }).catch(() => {});
              }
            }

            setProfile((current) => {
              if (!current || current.id !== supabaseUserId) return current;
              const nextCoins =
                typeof ownRow.link_coins === 'number' &&
                Number.isFinite(ownRow.link_coins)
                  ? Math.max(0, Math.floor(ownRow.link_coins))
                  : current.linkCoins;
              const nextXp =
                typeof ownRow.xp === 'number' && Number.isFinite(ownRow.xp)
                  ? Math.max(current.xp ?? 0, Math.floor(ownRow.xp))
                  : current.xp;
              const nextVipExpiresAt =
                ownRow.vip_expires_at !== undefined
                  ? ownRow.vip_expires_at
                  : current.vipExpiresAt;
              const nextGender =
                normalizePlayerGender(ownRow.gender) ?? current.gender;
              const nextProfileCompleted = Boolean(
                current.profileCompleted ||
                  ownRow.profile_completed === true ||
                  nextGender !== null
              );
              const nextFounderFrameStyle =
                ownRow.founder_frame_style !== undefined
                  ? normalizeFounderFrameStyle(ownRow.founder_frame_style)
                  : current.founderFrameStyle;
              const nextCreatorFlag =
                typeof ownRow.is_creator === 'boolean' ||
                typeof ownRow.is_verified_creator === 'boolean'
                  ? Boolean(ownRow.is_creator || ownRow.is_verified_creator)
                  : Boolean(current.isCreator || current.isVerifiedCreator);
              return normalizeUserProfile({
                ...current,
                linkCoins: current.isFounder
                  ? Math.max(nextCoins, 50000)
                  : nextCoins,
                isVip: isVipActive(
                  typeof ownRow.is_vip === 'boolean'
                    ? ownRow.is_vip
                    : current.isVip,
                  nextVipExpiresAt,
                  current.isFounder
                ),
                vipExpiresAt: nextVipExpiresAt,
                isBanned: current.isFounder
                  ? false
                  : typeof ownRow.is_banned === 'boolean'
                  ? ownRow.is_banned
                  : current.isBanned,
                banReason: current.isFounder
                  ? null
                  : ownRow.ban_reason !== undefined
                  ? ownRow.ban_reason
                  : current.banReason,
                bannedAt: current.isFounder
                  ? null
                  : ownRow.banned_at !== undefined
                  ? ownRow.banned_at
                  : current.bannedAt,
                isCreator: nextCreatorFlag,
                isVerifiedCreator: nextCreatorFlag,
                creatorStatus: ownRow.creator_status
                  ? normalizeCreatorApplicationStatus(
                      ownRow.creator_status,
                      nextCreatorFlag
                    )
                  : current.creatorStatus,
                creatorPlatform:
                  ownRow.creator_platform !== undefined
                    ? normalizeCreatorPlatform(ownRow.creator_platform) ??
                      (ownRow.creator_platform || undefined)
                    : current.creatorPlatform,
                creatorDisplayName:
                  ownRow.creator_display_name !== undefined
                    ? ownRow.creator_display_name ?? undefined
                    : current.creatorDisplayName,
                creatorChannelUrl:
                  ownRow.creator_channel_url !== undefined
                    ? ownRow.creator_channel_url ?? undefined
                    : current.creatorChannelUrl,
                creatorBio:
                  ownRow.creator_bio !== undefined
                    ? ownRow.creator_bio ?? undefined
                    : current.creatorBio,
                creatorRequestedAt:
                  ownRow.creator_requested_at !== undefined
                    ? ownRow.creator_requested_at ?? null
                    : current.creatorRequestedAt,
                creatorActivatedAt:
                  ownRow.creator_activated_at !== undefined
                    ? ownRow.creator_activated_at ?? null
                    : current.creatorActivatedAt,
                whatsappUrl:
                  ownRow.whatsapp_url !== undefined
                    ? ownRow.whatsapp_url ?? undefined
                    : current.whatsappUrl,
                tiktokUrl:
                  ownRow.tiktok_url !== undefined
                    ? ownRow.tiktok_url ?? undefined
                    : current.tiktokUrl,
                facebookUrl:
                  ownRow.facebook_url !== undefined
                    ? ownRow.facebook_url ?? undefined
                    : current.facebookUrl,
                gender: nextGender,
                profileCompleted: nextProfileCompleted,
                onboardingCompleted: nextProfileCompleted,
                founderFrameStyle: nextFounderFrameStyle,
                xp: nextXp,
                rankLevel:
                  typeof ownRow.rank_level === 'number'
                    ? ownRow.rank_level
                    : current.rankLevel,
                equippedRankId:
                  ownRow.equipped_rank_id || current.equippedRankId,
              });
            });
          }
        );

        unsubscribeOwnVip = subscribeToOwnVipSubscription(
          supabaseUserId,
          ({ isVip: subVip, expiresAt }) => {
            if (!active) return;
            setProfile((current) => {
              if (!current || current.id !== supabaseUserId || current.isFounder) {
                return current;
              }
              return normalizeUserProfile({
                ...current,
                isVip: isVipActive(subVip, expiresAt, false),
                vipExpiresAt: expiresAt ?? current.vipExpiresAt,
              });
            });
          }
        );

        unsubscribeDirectMessages = subscribeToDirectMessages(
          supabaseUserId,
          (dmEvent) => {
            if (!active) return;
            const currentUser = profileRef.current;
            if (!currentUser) return;

            if (dmEvent.eventType === 'DELETE' && dmEvent.oldRow?.id) {
              const deletedId = String(dmEvent.oldRow.id);
              setPrivateChats((prev) => {
                let changed = false;
                const next: Record<string, ChatMessage[]> = {};
                for (const [peerId, list] of Object.entries(prev)) {
                  const filtered = list.filter((m) => m.id !== deletedId);
                  if (filtered.length !== list.length) changed = true;
                  next[peerId] = filtered;
                }
                return changed ? next : prev;
              });
              return;
            }

            const incomingRow = dmEvent.row;
            if (!incomingRow) return;

            const mapped = mapDirectMessageRow(
              incomingRow,
              currentUser,
              playersByIdRef.current
            );
            if (!mapped) return;
            if (
              mutuallyBlockedIdsRef.current.includes(mapped.peerId) ||
              (incomingRow.sender_id &&
                mutuallyBlockedIdsRef.current.includes(incomingRow.sender_id))
            ) {
              return;
            }

            if (dmEvent.eventType === 'UPDATE') {
              setPrivateChats((prev) => {
                const existing = prev[mapped.peerId] ?? [];
                const idx = existing.findIndex(
                  (m) => m.id === mapped.message.id
                );
                if (idx >= 0) {
                  const updated = [...existing];
                  updated[idx] = {
                    ...existing[idx],
                    ...mapped.message,
                    readAt: mapped.message.readAt ?? existing[idx].readAt ?? null,
                    isOptimistic: false,
                  };
                  return { ...prev, [mapped.peerId]: updated };
                }
                return {
                  ...prev,
                  [mapped.peerId]: [...existing, mapped.message],
                };
              });
              return;
            }

            const isIncomingToMe =
              Boolean(incomingRow.sender_id) &&
              incomingRow.sender_id !== supabaseUserId &&
              (!incomingRow.receiver_id ||
                incomingRow.receiver_id === supabaseUserId);
            const isChatCurrentlyOpen =
              isIncomingToMe &&
              privateChatTargetRef.current?.id === incomingRow.sender_id &&
              document.visibilityState === 'visible';
            const resolvedMessage: ChatMessage = isChatCurrentlyOpen
              ? {
                  ...mapped.message,
                  readAt: mapped.message.readAt || new Date().toISOString(),
                }
              : mapped.message;

            setPrivateChats((prev) => {
              const existing = prev[mapped.peerId] ?? [];
              const existingIdx = existing.findIndex(
                (m) => m.id === resolvedMessage.id
              );
              if (existingIdx >= 0) {
                const prevMsg = existing[existingIdx];
                if (resolvedMessage.readAt && !prevMsg.readAt) {
                  const updated = [...existing];
                  updated[existingIdx] = {
                    ...prevMsg,
                    readAt: resolvedMessage.readAt,
                  };
                  return { ...prev, [mapped.peerId]: updated };
                }
                return prev;
              }
              const optIdx =
                resolvedMessage.senderId === currentUser.id
                  ? existing.findIndex(
                      (m) =>
                        m.id.startsWith('pm-opt-') &&
                        m.text === resolvedMessage.text &&
                        Boolean(m.imageUrl) === Boolean(resolvedMessage.imageUrl) &&
                        Boolean(m.voiceNote) === Boolean(resolvedMessage.voiceNote) &&
                        (m.voiceNote?.durationSec ?? 0) ===
                          (resolvedMessage.voiceNote?.durationSec ?? 0)
                    )
                  : -1;
              if (optIdx >= 0) {
                const optAudioUrl = existing[optIdx]?.voiceNote?.audioUrl;
                if (optAudioUrl && optAudioUrl.startsWith('blob:')) {
                  URL.revokeObjectURL(optAudioUrl);
                }
                const replaced = [...existing];
                replaced[optIdx] = resolvedMessage;
                return { ...prev, [mapped.peerId]: replaced };
              }
              return {
                ...prev,
                [mapped.peerId]: [...existing, resolvedMessage],
              };
            });

            if (isIncomingToMe) {
              const sender = playersByIdRef.current[incomingRow.sender_id];
              const actorName = sender?.gamerTag || mapped.message.senderName;
              const previewText = mapped.message.voiceNote
                ? 'Nota de voz recibida'
                : mapped.message.imageUrl
                ? '📷 Foto o captura recibida'
                : mapped.message.text.slice(0, 90);
              const notifId = `notif-dm-${incomingRow.id}`;

              if (isChatCurrentlyOpen) {
                persistNotifAsRead(supabaseUserId, [notifId]);
                markDirectMessagesAsReadInSupabase(
                  incomingRow.sender_id,
                  supabaseUserId
                ).catch(() => {});
              } else {
                playTacticalMessageChime().catch(() => {});
                dispatchSystemNotification({
                  title: `Nuevo mensaje de ${actorName}`,
                  body: previewText || 'Mensaje privado recibido.',
                  tag: `codlink-dm-${incomingRow.sender_id}`,
                  url: `/?openPrivateChat=${encodeURIComponent(incomingRow.sender_id)}`,
                  data: {
                    action: 'open_private_chat',
                    peerId: incomingRow.sender_id,
                    peerName: actorName,
                    peerAvatar: sender?.avatarUrl || MEDIA_ASSETS.avatarGhost,
                    notifId,
                  },
                }).catch(() => {});
              }

              setNotifications((prev) => {
                const resolvedPreview = previewText || 'Mensaje privado recibido.';
                if (
                  prev.some(
                    (n) =>
                      n.id === notifId ||
                      (n.subtype === 'private_message' &&
                        n.actorId === incomingRow.sender_id &&
                        n.preview === resolvedPreview &&
                        !n.read)
                  )
                ) {
                  return prev;
                }
                const notif: NotificationItem = {
                  id: notifId,
                  category: 'mensajes',
                  subtype: 'private_message',
                  actorId: incomingRow.sender_id,
                  actorName,
                  actorAvatar: sender?.avatarUrl || MEDIA_ASSETS.avatarGhost,
                  actorIsVip: sender
                    ? isVipActive(
                        sender.isVip,
                        sender.vipExpiresAt,
                        sender.isFounder
                      )
                    : false,
                  actorVipExpiresAt: sender?.vipExpiresAt,
                  actorGender: sender?.gender,
                  actorIsFounder: Boolean(sender?.isFounder),
                  actorFounderFrameStyle:
                    sender?.founderFrameStyle ??
                    mapped.message.senderFounderFrameStyle ??
                    null,
                  title: `Nuevo mensaje de ${actorName}`,
                  preview: resolvedPreview,
                  createdAtLabel: 'Ahora mismo',
                  read: isChatCurrentlyOpen || readNotifIdsRef.current.has(notifId),
                };
                return [notif, ...prev];
              });
            }
          }
        );

        unsubscribeGiftLogs = subscribeToIncomingGiftLogs(
          supabaseUserId,
          (incomingRow) => {
            const timerId = window.setTimeout(() => {
              processIncomingGiftLog(incomingRow, true).catch(() => {});
            }, 450);
            pendingTimers.push(timerId);
          }
        );

        unsubscribeChatReactions = subscribeToChatMessageReactions(
          supabaseUserId,
          () => {
            refreshChatReactionsFromDb(supabaseUserId).catch(() => {});
          }
        );
      })
      .catch(() => {});

    const refreshActiveViewSilently = () => {
      if (!active || !supabaseUserId) return;
      const currentView = activeNavRef.current;

      if (currentView === 'creadores') {
        refreshOwnWalletAndProfileFromDb(supabaseUserId).catch(() => {});
        refreshCreatorEventsFromDb(
          playersByIdRef.current,
          profileRef.current
        ).catch(() => {});
        refreshCreatorVideosFromDb(playersByIdRef.current, supabaseUserId).catch(
          () => {}
        );
        if (isStrictFounderAccount(profileRef.current)) {
          fetchPendingCreatorRequestsForFounder(profileRef.current)
            .then((res) => {
              if (active && res.ok) {
                setPendingCreatorRequests(
                  res.requests.filter(
                    (r) =>
                      r.creatorStatus === 'pending' ||
                      r.creatorStatus === 'in_review'
                  )
                );
              }
            })
            .catch(() => {});
        }
      } else if (currentView === 'feed') {
        refreshFeedFromDb(playersByIdRef.current, supabaseUserId).catch(
          () => {}
        );
        refreshCreatorEventsFromDb(
          playersByIdRef.current,
          profileRef.current
        ).catch(() => {});
      } else if (currentView === 'armeria') {
        refreshArmoryFromDb(playersByIdRef.current, supabaseUserId).catch(
          () => {}
        );
        refreshFeedFromDb(playersByIdRef.current, supabaseUserId).catch(
          () => {}
        );
      } else if (currentView === 'escuadra') {
        refreshTacticalSquadsFromDb(
          supabaseUserId,
          playersByIdRef.current
        ).catch(() => {});
        refreshSocial(supabaseUserId, false).catch(() => {});
      } else if (currentView === 'privados') {
        if (profileRef.current) {
          const uidForDm = profileRef.current.id;
          const cachedDm = readCachedDirectMessages(uidForDm);
          if (Object.keys(cachedDm).length > 0) {
            setPrivateChats((prev) => mergeDirectMessageMaps(cachedDm, prev));
          }
          fetchDirectMessagesForUser(
            profileRef.current,
            playersByIdRef.current
          )
            .then((dmMap) => {
              if (!active) return;
              setPrivateChats((prev) => {
                const merged = mergeDirectMessageMaps(prev, dmMap);
                if (Object.keys(merged).length > 0) {
                  writeCachedDirectMessages(uidForDm, merged);
                }
                return merged;
              });
            })
            .catch(() => {});
        }
        refreshSocial(supabaseUserId, false).catch(() => {});
      } else if (currentView === 'anuncios') {
        refreshFeedFromDb(playersByIdRef.current, supabaseUserId).catch(
          () => {}
        );
      } else if (currentView === 'refugio') {
        refreshOwnWalletAndProfileFromDb(supabaseUserId).catch(() => {});
        refreshSocial(supabaseUserId, false).catch(() => {});
        refreshArmoryFromDb(playersByIdRef.current, supabaseUserId).catch(
          () => {}
        );
      } else if (currentView === 'founder') {
        refreshPurchaseRequestsFromDb(
          supabaseUserId,
          profileRef.current,
          false
        ).catch(() => {});
        refreshCreatorEventsFromDb(
          playersByIdRef.current,
          profileRef.current
        ).catch(() => {});
      }
      refreshDbNotifications(supabaseUserId, playersByIdRef.current).catch(
        () => {}
      );
    };

    const keepAliveIntervalId = window.setInterval(() => {
      if (!active || !supabaseUserId) return;
      if (document.visibilityState !== 'visible') return;

      ensureActiveSupabaseSession()
        .then((res) => {
          if (active && res.session?.access_token) {
            supabaseAccessToken = res.session.access_token;
          }
        })
        .catch(() => {});

      updateOnlinePresence(supabaseUserId, true).catch(() => {});
      refreshActiveViewSilently();
    }, 25000);

    const handleVisibilityChange = () => {
      if (!supabaseUserId) return;
      if (document.visibilityState === 'visible') {
        ensureActiveSupabaseSession()
          .then((res) => {
            if (active && res.session?.access_token) {
              supabaseAccessToken = res.session.access_token;
            }
          })
          .catch(() => {});
        updateOnlinePresence(supabaseUserId, true).catch(() => {});
        refreshSocial(supabaseUserId, false).catch(() => {});
        refreshFeedFromDb(playersByIdRef.current, supabaseUserId).catch(
          () => {}
        );
        refreshPurchaseRequestsFromDb(
          supabaseUserId,
          profileRef.current,
          false
        ).catch(() => {});
        refreshWalletFromDb(supabaseUserId, playersByIdRef.current, false).catch(
          () => {}
        );
        refreshOwnWalletAndProfileFromDb(supabaseUserId).catch(() => {});
        refreshDbNotifications(supabaseUserId, playersByIdRef.current).catch(
          () => {}
        );
        refreshCreatorVideosFromDb(
          playersByIdRef.current,
          supabaseUserId
        ).catch(() => {});
        refreshCreatorEventsFromDb(
          playersByIdRef.current,
          profileRef.current
        ).catch(() => {});
        refreshChatReactionsFromDb(supabaseUserId).catch(() => {});
        refreshTacticalSquadsFromDb(
          supabaseUserId,
          playersByIdRef.current
        ).catch(() => {});
      }
    };

    const handlePageHide = () => {
      if (!supabaseUserId) return;
      updateOnlinePresence(supabaseUserId, false, {
        keepalive: true,
        accessToken: supabaseAccessToken,
      }).catch(() => {});
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      active = false;
      window.clearInterval(keepAliveIntervalId);
      for (const timerId of pendingTimers) {
        window.clearTimeout(timerId);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      unsubscribeOnlinePresence();
      unsubscribeRealtime();
      unsubscribeGiftLogs();
      unsubscribeFeed();
      unsubscribeArmory();
      unsubscribeCreatorVideos();
      unsubscribeCreatorEvents();
      unsubscribeDirectMessages();
      unsubscribeSquadMessages();
      unsubscribeTacticalSquads();
      unsubscribeSquadRequests();
      unsubscribeDbNotifications();
      unsubscribePurchaseRequests();
      unsubscribeWallet();
      unsubscribeOwnVip();
      unsubscribeChatReactions();
    };
  }, [profile?.id]);

  // Cargar historial real de regalos y amistades aceptadas cuando se visita el perfil de otro operador
  useEffect(() => {
    if (!visitedPlayer) {
      setVisitedReceivedGifts([]);
      setVisitedFriendsList([]);
      return;
    }
    let active = true;
    const names: Record<string, string> = {};
    for (const [id, p] of Object.entries(socialSnapshot.playersById)) {
      names[id] = p.gamerTag;
    }
    if (profile) {
      names[profile.id] = profile.gamerTag;
    }

    fetchUserGiftLogsSummary(visitedPlayer.id, {}, { includeUnitDetails: false })
      .then((summary) => {
        if (active) {
          setVisitedReceivedGifts(summary.receivedGifts);
        }
      })
      .catch(() => {
        if (active) setVisitedReceivedGifts([]);
      });

    fetchAcceptedFriendsForPlayer(visitedPlayer.id, socialSnapshot.playersById)
      .then((friends) => {
        if (active) {
          setVisitedFriendsList(friends);
        }
      })
      .catch(() => {
        if (active) setVisitedFriendsList([]);
      });

    return () => {
      active = false;
    };
  }, [visitedPlayer?.id]);

  const isFounderAccount = isStrictFounderAccount(profile);

  const openEconomy = (
    focus?: EconomyModalFocus,
    recipient?: OtherPlayerProfile | null,
    sendMode?: 'coins' | 'gift'
  ) => {
    setEconomyModalState({
      open: true,
      focus,
      sendMode,
      recipient: recipient ?? null,
    });
  };

  const handleNavigate = (dest: NavDestination) => {
    if (dest === 'founder' && !isFounderAccount) {
      setVisitedPlayer(null);
      setRefugioInitialTab(null);
      setActiveNav('feed');
      scrollToTopInstant(mainRef.current);
      return;
    }
    if (dest !== 'refugio') {
      setRefugioInitialTab(null);
    }
    setVisitedPlayer(null);
    setActiveNav(dest);
    scrollToTopInstant(mainRef.current);
  };

  const handleOpenSettings = () => {
    setVisitedPlayer(null);
    setRefugioInitialTab('ajustes');
    setActiveNav('refugio');
    scrollToTopInstant(mainRef.current);
  };

  const handleOpenFriendRequests = () => {
    setNotificationsOpen(false);
    setOnlineFriendsOpen(false);
    setConnectedPlayersOpen(false);
    setVisitedPlayer(null);
    setRefugioInitialTab('amigos');
    setActiveNav('refugio');
    scrollToTopInstant(mainRef.current);
    setFriendRequestsModalOpen(true);
  };

  const handleRequestSystemNotifications = async () => {
    const result = await requestSystemNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      setNotifBannerDismissed(true);
      showXpFeedback('Notificaciones activadas en este teléfono.');
    }
  };

  const handleAuthenticated = (
    authenticatedProfile: UserProfile,
    options?: { isNewRegistration?: boolean }
  ) => {
    setProfile(authenticatedProfile);
    setAuthRestoring(false);
    setVisitedPlayer(null);
    setActiveNav('feed');
    const shouldShowWelcomeTutorial =
      authenticatedProfile.profileCompleted !== false &&
      !isStrictFounderAccount(authenticatedProfile) &&
      (authenticatedProfile.hasSeenOnboarding === false ||
        (Boolean(options?.isNewRegistration) &&
          authenticatedProfile.hasSeenOnboarding !== true));
    if (shouldShowWelcomeTutorial) {
      setTutorialModalOpen(true);
    }
    if (getNotificationPermissionState() === 'default') {
      requestSystemNotificationPermission()
        .then(setNotifPermission)
        .catch(() => {});
    }
  };

  const handleFinishOrSkipTutorial = () => {
    setTutorialModalOpen(false);
    if (!profile) return;
    setProfile((prev) => (prev ? { ...prev, hasSeenOnboarding: true } : prev));
    markOnboardingTutorialSeenInSupabase(profile.id).catch(() => {});
  };

  const handleFinishOrSkipCreatorTutorial = () => {
    setCreatorTutorialOpen(false);
    if (!profile) return;
    setProfile((prev) =>
      prev ? { ...prev, hasSeenCreatorOnboarding: true } : prev
    );
    markCreatorTutorialSeenInSupabase(profile.id).catch(() => {});
  };

  const handleUpdateProfile = (next: UserProfile) => {
    const targetEmail = next.email ?? profile?.email;
    const reservationErr = validateFounderReservation({
      email: targetEmail,
      gamerTag: next.gamerTag,
      codUid: next.codUid,
    });
    if (reservationErr) {
      showXpFeedback(reservationErr);
      return;
    }
    const isFounder = isStrictFounderAccount({
      email: targetEmail,
      gamerTag: next.gamerTag,
    });
    const completionCheck = grantProfileCompletionTaskIfEligible({
      ...next,
      isFounder,
      isVip: isFounder ? true : Boolean(next.isVip),
      gamerTag: isFounder
        ? FOUNDER_GAMER_TAG
        : next.gamerTag.trim() || profile?.gamerTag || 'Operador',
      codUid: isFounder ? FOUNDER_COD_UID : next.codUid,
    });
    if (completionCheck.awarded) {
      showXpFeedback(
        `+${XP_REWARDS.PROFILE_COMPLETE} XP · Registro y datos de perfil completados`
      );
    }
    const optimistic = completionCheck.profile;
    setProfile(optimistic);
    syncProfileToServer(optimistic)
      .then((saved) => {
        setProfile((current) => {
          if (!current || current.id !== saved.id) return saved;
          const keepCurrentXp = (current.xp ?? 0) > (saved.xp ?? 0);
          const mergedCompleted = Boolean(
            current.profileCompleted || saved.profileCompleted
          );
          return {
            ...saved,
            gender: saved.gender ?? current.gender ?? null,
            role: saved.role || current.role,
            profileCompleted: mergedCompleted,
            onboardingCompleted: mergedCompleted,
            xp: keepCurrentXp ? current.xp : saved.xp,
            rankLevel: keepCurrentXp ? current.rankLevel : saved.rankLevel,
            unlockedRankIds: keepCurrentXp
              ? current.unlockedRankIds
              : saved.unlockedRankIds,
            equippedRankId: keepCurrentXp
              ? current.equippedRankId
              : saved.equippedRankId,
            completedTaskIds: Array.from(
              new Set([
                ...(current.completedTaskIds ?? []),
                ...(saved.completedTaskIds ?? []),
              ])
            ),
            likedPostXpIds: Array.from(
              new Set([
                ...(current.likedPostXpIds ?? []),
                ...(saved.likedPostXpIds ?? []),
              ])
            ),
            awardedFriendXpIds: Array.from(
              new Set([
                ...(current.awardedFriendXpIds ?? []),
                ...(saved.awardedFriendXpIds ?? []),
              ])
            ),
            syncedGiftLogIds: Array.from(
              new Set([
                ...(current.syncedGiftLogIds ?? []),
                ...(saved.syncedGiftLogIds ?? []),
              ])
            ),
          };
        });
      })
      .catch(() => {});
  };

  const awardXpToCurrentProfile = (
    baseProfile: UserProfile,
    deltaXp: number,
    reasonLabel: string
  ): UserProfile => {
    const applied = applyXpGainToProfile(baseProfile, deltaXp);
    handleUpdateProfile(applied.profile);
    if (applied.rankedUp) {
      showXpFeedback(
        `¡Subiste a Rango ${applied.newRank.order}: ${applied.newRank.name}! (+${deltaXp} XP · ${reasonLabel})`,
        true
      );
    } else if (deltaXp > 0) {
      showXpFeedback(`+${deltaXp} XP · ${reasonLabel}`);
    }
    if (deltaXp > 0) {
      enqueueCelebration({
        id: `xp-reward-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mode: 'spin',
        prizeType: 'xp',
        amount: deltaXp,
        prizeLabel: `+${deltaXp.toLocaleString('es-ES')} XP · ${reasonLabel}`,
        rankedUp: applied.rankedUp,
        newRankName: applied.rankedUp ? applied.newRank.name : undefined,
        ctaLabel: 'Continuar',
      });
    }
    return applied.profile;
  };

  const awardFriendXpOnce = (
    baseProfile: UserProfile,
    friendId: string
  ): UserProfile => {
    const uid = baseProfile.id;
    const lockedIds =
      awardedFriendXpLockRef.current.userId === uid
        ? awardedFriendXpLockRef.current.ids
        : new Set<string>(loadAwardedFriendXpIds(uid));
    const persistedIds = loadAwardedFriendXpIds(uid);
    const awardedSet = new Set([
      ...(baseProfile.awardedFriendXpIds ?? []),
      ...persistedIds,
      ...Array.from(lockedIds),
    ]);
    if (awardedSet.has(friendId)) {
      const mergedIds = Array.from(awardedSet);
      const nextBase = { ...baseProfile, awardedFriendXpIds: mergedIds };
      handleUpdateProfile(nextBase);
      return nextBase;
    }
    awardedSet.add(friendId);
    const mergedIds = Array.from(awardedSet);
    awardedFriendXpLockRef.current = { userId: uid, ids: awardedSet };
    saveAwardedFriendXpIds(uid, mergedIds);
    return awardXpToCurrentProfile(
      {
        ...baseProfile,
        awardedFriendXpIds: mergedIds,
      },
      XP_REWARDS.FRIEND_ACCEPTED,
      'Nuevo amigo aceptado'
    );
  };

  const handleSavePrivacy = (nextPrivacy: PrivacySettings) => {
    if (!profile) return;
    handleUpdateProfile({ ...profile, privacy: nextPrivacy });
  };

  const handleCreatePost = async (input: {
    category: PostCategory;
    content: string;
    matchSummary?: string;
    victoryMeta?: VictoryHighlight;
    imageUrl?: string;
    shareToFeed?: boolean;
  }) => {
    if (!profile) return;
    const resolvedVictoryMeta =
      input.victoryMeta ??
      (input.category === 'Victoria'
        ? {
            mode: 'Partida Destacada',
            result: input.matchSummary || 'Victoria Registrada',
            kdaOrKills: 'MVP',
            mapName: 'Multijugador / BR',
            isMvp: true,
          }
        : undefined);

    if (input.category === 'Victoria' && input.shareToFeed === false) {
      try {
        const createdVictory = await createArmoryVictoryInSupabase({
          tacticalNote: input.content,
          imageUrl: input.imageUrl,
          victoryMeta: resolvedVictoryMeta,
        });
        if (createdVictory) {
          setArmoryVictories((prev) =>
            prev.some((v) => v.id === createdVictory.id)
              ? prev
              : [createdVictory, ...prev]
          );
        }
        awardXpToCurrentProfile(
          profile,
          XP_REWARDS.CREATE_POST,
          'Registrar en vitrina de victorias'
        );
        triggerMeritTrack('victory_wall');
      } catch {
        showXpFeedback('No se pudo guardar la victoria. Intenta de nuevo.');
      }
      return;
    }

    const optimisticId = `post-opt-${Date.now()}`;
    const optimisticPost: FeedPost = {
      id: optimisticId,
      authorId: profile.id,
      authorName: profile.gamerTag,
      authorAvatar: profile.avatarUrl,
      authorRankId: profile.equippedRankId,
      authorIsVip: Boolean(profile.isVip || profile.isFounder),
      authorIsFounder: Boolean(profile.isFounder || isFounderAccount),
      authorFounderFrameStyle: Boolean(profile.isFounder || isFounderAccount)
        ? normalizeFounderFrameStyle(profile.founderFrameStyle)
        : null,
      category: input.category,
      content: input.content,
      matchSummary: input.matchSummary,
      victoryMeta: resolvedVictoryMeta,
      imageUrl: input.imageUrl,
      createdAtLabel: 'Ahora mismo',
      reactions: { like: 0, dislike: 0, fire: 0, heart: 0 },
      userReactions: [],
      sharesCount: 0,
      comments: [],
    };
    setPosts((prev) => [optimisticPost, ...prev]);

    try {
      const savedPost = await createPostInSupabase({
        profile,
        category: input.category,
        content: input.content,
        matchSummary: input.matchSummary,
        victoryMeta: resolvedVictoryMeta,
        imageUrl: input.imageUrl,
      });
      if (input.category === 'Victoria') {
        createArmoryVictoryInSupabase({
          tacticalNote: input.content,
          imageUrl: input.imageUrl,
          victoryMeta: resolvedVictoryMeta,
        })
          .then((createdVictory) => {
            if (createdVictory) {
              setArmoryVictories((prev) =>
                prev.some((v) => v.id === createdVictory.id)
                  ? prev
                  : [createdVictory, ...prev]
              );
            }
          })
          .catch(() => {});
      }
      setPosts((prev) => {
        const withoutOpt = prev.filter((p) => p.id !== optimisticId);
        if (withoutOpt.some((p) => p.id === savedPost.id)) return withoutOpt;
        return [savedPost, ...withoutOpt];
      });
      awardXpToCurrentProfile(
        profile,
        XP_REWARDS.CREATE_POST,
        input.category === 'Victoria'
          ? 'Publicar en vitrina de victorias'
          : 'Publicar en el muro'
      );
      if (input.category === 'Victoria') {
        triggerMeritTrack('victory_wall');
      }
    } catch {
      setPosts((prev) => prev.filter((p) => p.id !== optimisticId));
      showXpFeedback('No se pudo publicar en la base de datos. Intenta de nuevo.');
    }
  };

  const handlePublishAnnouncement = async (input: {
    title: string;
    category: AnnouncementCategory;
    body: string;
    pinnedToFeed: boolean;
  }) => {
    if (!profile || !isFounderAccount) return;

    try {
      const savedPost = await createPostInSupabase({
        profile,
        category: 'Anuncio',
        matchSummary: input.category,
        content: `${input.title}\n\n${input.body}`,
        isPinned: input.pinnedToFeed,
      });
      setPosts((prev) =>
        prev.some((p) => p.id === savedPost.id) ? prev : [savedPost, ...prev]
      );
    } catch {
      showXpFeedback('No se pudo publicar el anuncio en Supabase.');
    }
  };

  const handlePublishLoadout = async (input: {
    classTitle?: string;
    weaponName: string;
    weaponClass: string;
    mode: 'MJ' | 'BR';
    playstyleRole?: string;
    gunsmithCode?: string;
    attachments: string[];
    tacticalNote: string;
    imageUrl: string;
    shareToFeed?: boolean;
  }) => {
    if (!profile) return;
    const shouldShareToFeed = input.shareToFeed !== false;
    const cleanCode = (input.gunsmithCode ?? '').trim().toUpperCase();
    const cleanTitle = (input.classTitle ?? '').trim() || undefined;
    const cleanRole = (input.playstyleRole ?? '').trim() || undefined;

    try {
      if (shouldShareToFeed) {
        const savedPost = await createPostInSupabase({
          profile,
          category: 'Armería',
          matchSummary: `${cleanTitle || input.weaponName} · ${input.mode}`,
          content: input.tacticalNote,
          imageUrl: input.imageUrl,
          imageAlt: `Clase de Armería ${cleanTitle || input.weaponName}`,
          armeriaMeta: {
            classTitle: cleanTitle,
            weaponName: input.weaponName,
            weaponClass: input.weaponClass,
            mode: input.mode,
            playstyleRole: cleanRole,
            gunsmithCode: cleanCode || undefined,
            attachments: input.attachments,
          },
        });
        setPosts((prev) =>
          prev.some((p) => p.id === savedPost.id) ? prev : [savedPost, ...prev]
        );
      }

      // Sync loadout in armory_items
      const syncArmoryPromise = createArmoryLoadoutInSupabase({
        profile,
        classTitle: cleanTitle,
        weaponName: input.weaponName,
        weaponClass: input.weaponClass,
        mode: input.mode,
        playstyleRole: cleanRole,
        gunsmithCode: cleanCode,
        imageUrl: input.imageUrl,
        attachments: input.attachments,
        tacticalNote: input.tacticalNote,
      }).then((createdLoadout) => {
        setLoadouts((prev) =>
          prev.some((item) => item.id === createdLoadout.id)
            ? prev
            : [createdLoadout, ...prev]
        );
      });

      if (!shouldShareToFeed) {
        await syncArmoryPromise;
      } else {
        syncArmoryPromise.catch(() => {});
      }

      awardXpToCurrentProfile(
        profile,
        XP_REWARDS.CREATE_POST,
        'Publicar clase en Armería'
      );
      if (shouldShareToFeed) {
        triggerMeritTrack('armorer');
      }
      triggerMeritTrack('favorite_weapons');
    } catch (err) {
      showXpFeedback(
        err instanceof Error
          ? err.message
          : 'No se pudo publicar la clase en la Armería.'
      );
    }
  };

  const handleToggleReaction = (
    postId: string,
    reaction: ReactionType,
    targetAuthorId?: string
  ) => {
    const targetPost = posts.find((p) => p.id === postId);
    let wasReacted = false;
    let recipientAuthorId = targetAuthorId;
    let itemLabel = 'tu publicación';

    if (targetPost) {
      wasReacted = targetPost.userReactions.includes(reaction);
      recipientAuthorId = targetPost.authorId;
      itemLabel = targetPost.armeriaMeta
        ? `tu clase ${targetPost.armeriaMeta.weaponName}`
        : targetPost.victoryMeta
        ? `tu victoria (${targetPost.victoryMeta.result})`
        : `"${targetPost.content.slice(0, 65)}"`;

      const nextPosts = toggleReactionOnPost(posts, postId, reaction);
      setPosts(nextPosts);

      const updatedPost = nextPosts.find((p) => p.id === postId);
      if (updatedPost) {
        togglePostReactionInSupabase(
          postId,
          reaction,
          wasReacted,
          updatedPost.reactions
        ).catch(() => {});
      }
    } else {
      const currentSnapshot: PostInteractionSnapshot = extraInteractionsById[
        postId
      ] ?? {
        reactions: { like: 0, dislike: 0, fire: 0, heart: 0 },
        userReactions: [],
        sharesCount: 0,
        comments: [],
      };
      wasReacted = currentSnapshot.userReactions.includes(reaction);
      const opposite: ReactionType | null =
        reaction === 'like'
          ? 'dislike'
          : reaction === 'dislike'
          ? 'like'
          : null;
      const hadOpposite =
        !wasReacted &&
        opposite !== null &&
        currentSnapshot.userReactions.includes(opposite);

      const nextReactions: Record<string, number> = {
        ...currentSnapshot.reactions,
      };
      let nextUserReactions: ReactionType[];
      if (wasReacted) {
        nextUserReactions = currentSnapshot.userReactions.filter(
          (r) => r !== reaction
        );
        nextReactions[reaction] = Math.max(
          0,
          (nextReactions[reaction] ?? 0) - 1
        );
      } else {
        nextUserReactions = currentSnapshot.userReactions.filter(
          (r) => r !== opposite
        );
        nextUserReactions.push(reaction);
        nextReactions[reaction] = (nextReactions[reaction] ?? 0) + 1;
        if (hadOpposite && opposite) {
          nextReactions[opposite] = Math.max(
            0,
            (nextReactions[opposite] ?? 0) - 1
          );
        }
      }

      setExtraInteractionsById((prev) => ({
        ...prev,
        [postId]: {
          ...currentSnapshot,
          reactions: nextReactions,
          userReactions: nextUserReactions,
        },
      }));

      if (isSupabaseUuid(postId)) {
        togglePostReactionInSupabase(
          postId,
          reaction,
          wasReacted,
          nextReactions
        ).catch(() => {});
      }
    }

    if (profile && !wasReacted) {
      if (
        recipientAuthorId &&
        recipientAuthorId !== profile.id &&
        isSupabaseUuid(recipientAuthorId)
      ) {
        const meta = getTacticalReactionMeta(reaction);
        const reactionPhrase =
          reaction === 'like'
            ? 'le dio Me gusta (👍)'
            : reaction === 'fire'
            ? 'reaccionó con Fuego (🔥)'
            : reaction === 'heart'
            ? 'reaccionó con Corazón (❤️)'
            : `reaccionó (${meta.emoji})`;
        sendNotificationToRecipientsInSupabase({
          recipientIds: [recipientAuthorId],
          senderId: profile.id,
          type: 'reaction',
          title: `${profile.gamerTag} ${reactionPhrase}`,
          message: `${profile.gamerTag} ${reactionPhrase} en ${itemLabel}.`,
          postId: isSupabaseUuid(postId) ? postId : undefined,
        }).catch(() => {});
      }

      const likedIds = profile.likedPostXpIds ?? [];
      if (!likedIds.includes(postId)) {
        awardXpToCurrentProfile(
          {
            ...profile,
            likedPostXpIds: [...likedIds, postId],
          },
          XP_REWARDS.COMMENT_OR_LIKE,
          'Reaccionar en publicación'
        );
      }
    }
  };

  const handleAddComment = async (
    postId: string,
    text: string,
    targetAuthorId?: string
  ) => {
    if (!profile) return;
    const cleanText = text.trim();
    if (!cleanText) return;

    const targetPost = posts.find((p) => p.id === postId);
    const recipientAuthorId = targetPost?.authorId ?? targetAuthorId;

    const optimisticCommentId = `c-opt-${Date.now()}`;
    const optimisticComment = {
      id: optimisticCommentId,
      authorId: profile.id,
      authorName: profile.gamerTag,
      authorAvatar: profile.avatarUrl,
      authorRankId: profile.equippedRankId,
      authorIsVip: Boolean(profile.isVip || profile.isFounder),
      authorIsFounder: Boolean(profile.isFounder || isFounderAccount),
      authorFounderFrameStyle: Boolean(profile.isFounder || isFounderAccount)
        ? normalizeFounderFrameStyle(profile.founderFrameStyle)
        : null,
      text: cleanText,
      createdAtLabel: 'Ahora mismo',
    };

    if (targetPost) {
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? { ...post, comments: [...post.comments, optimisticComment] }
            : post
        )
      );

      try {
        const savedComment = await createCommentInSupabase({
          postId,
          text: cleanText,
          profile,
        });
        setPosts((prev) =>
          prev.map((post) => {
            if (post.id !== postId) return post;
            const withoutOpt = post.comments.filter(
              (c) => c.id !== optimisticCommentId
            );
            if (withoutOpt.some((c) => c.id === savedComment.id)) {
              return { ...post, comments: withoutOpt };
            }
            return { ...post, comments: [...withoutOpt, savedComment] };
          })
        );
        if (
          recipientAuthorId &&
          recipientAuthorId !== profile.id &&
          isSupabaseUuid(recipientAuthorId)
        ) {
          sendNotificationToRecipientsInSupabase({
            recipientIds: [recipientAuthorId],
            senderId: profile.id,
            type: 'comment',
            title: `${profile.gamerTag} comentó tu publicación`,
            message: `${profile.gamerTag}: "${cleanText.slice(0, 90)}"`,
            postId,
          }).catch(() => {});
        }
        awardXpToCurrentProfile(
          profile,
          XP_REWARDS.COMMENT_OR_LIKE,
          'Comentar publicación'
        );
      } catch {
        setPosts((prev) =>
          prev.map((post) =>
            post.id === postId
              ? {
                  ...post,
                  comments: post.comments.filter(
                    (c) => c.id !== optimisticCommentId
                  ),
                }
              : post
          )
        );
        showXpFeedback('No se pudo guardar el comentario. Intenta nuevamente.');
      }
      return;
    }

    // Comentario sobre tarjeta estática o elemento de armería sin fila de posts
    setExtraInteractionsById((prev) => {
      const currentSnapshot: PostInteractionSnapshot = prev[postId] ?? {
        reactions: { like: 0, dislike: 0, fire: 0, heart: 0 },
        userReactions: [],
        sharesCount: 0,
        comments: [],
      };
      return {
        ...prev,
        [postId]: {
          ...currentSnapshot,
          comments: [...currentSnapshot.comments, optimisticComment],
        },
      };
    });

    if (isSupabaseUuid(postId)) {
      createCommentInSupabase({ postId, text: cleanText, profile }).catch(
        () => {}
      );
    }

    if (
      recipientAuthorId &&
      recipientAuthorId !== profile.id &&
      isSupabaseUuid(recipientAuthorId)
    ) {
      sendNotificationToRecipientsInSupabase({
        recipientIds: [recipientAuthorId],
        senderId: profile.id,
        type: 'comment',
        title: `${profile.gamerTag} comentó tu clase o anuncio`,
        message: `${profile.gamerTag}: "${cleanText.slice(0, 90)}"`,
        postId: isSupabaseUuid(postId) ? postId : undefined,
      }).catch(() => {});
    }
  };

  const handleSharePost = async (
    channel: ShareChannel,
    context: PostShareContext
  ) => {
    if (!profile) return;
    const origPost = posts.find((p) => p.id === context.postId);

    if (origPost) {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === context.postId
            ? { ...p, sharesCount: (p.sharesCount ?? 0) + 1 }
            : p
        )
      );
    } else {
      setExtraInteractionsById((prev) => {
        const currentSnapshot: PostInteractionSnapshot = prev[
          context.postId
        ] ?? {
          reactions: { like: 0, dislike: 0, fire: 0, heart: 0 },
          userReactions: [],
          sharesCount: 0,
          comments: [],
        };
        return {
          ...prev,
          [context.postId]: {
            ...currentSnapshot,
            sharesCount: (currentSnapshot.sharesCount ?? 0) + 1,
          },
        };
      });
    }

    let createdRepostId: string | undefined;
    if (channel === 'internal_feed') {
      const repostText = context.gunsmithCode
        ? `Compartido de @${context.authorName} · ${context.weaponName || 'Clase de Armería'} (${context.gunsmithCode})\n\n${context.text}`
        : `Compartido de @${context.authorName} · ${context.title}\n\n${context.text}`;
      try {
        const savedRepost = await createPostInSupabase({
          profile,
          category:
            origPost?.category === 'Armería' || context.gunsmithCode
              ? 'Armería'
              : origPost?.category === 'Victoria'
              ? 'Victoria'
              : 'Comunidad',
          content: repostText,
          matchSummary:
            origPost?.matchSummary ??
            (context.gunsmithCode
              ? `${context.weaponName || 'Clase'} · Compartido`
              : `Compartido de ${context.authorName}`),
          victoryMeta: origPost?.victoryMeta,
          armeriaMeta: origPost?.armeriaMeta,
          imageUrl: origPost?.imageUrl,
        });
        createdRepostId = savedRepost.id;
        setPosts((prev) =>
          prev.some((p) => p.id === savedRepost.id) ? prev : [savedRepost, ...prev]
        );
      } catch {
        // ignore internal repost error if offline/schema
      }
    }

    if (isSupabaseUuid(context.postId)) {
      sharePostInSupabase({
        postId: context.postId,
        shareChannel: channel,
        targetPostId: createdRepostId,
      }).catch(() => {});
    }

    if (
      context.authorId &&
      context.authorId !== profile.id &&
      isSupabaseUuid(context.authorId)
    ) {
      sendNotificationToRecipientsInSupabase({
        recipientIds: [context.authorId],
        senderId: profile.id,
        type: 'share',
        title: `${profile.gamerTag} compartió tu contenido`,
        message:
          channel === 'internal_feed'
            ? `${profile.gamerTag} compartió "${context.title.slice(0, 65)}" en el muro de COD LINK.`
            : `${profile.gamerTag} compartió "${context.title.slice(0, 65)}".`,
        postId: isSupabaseUuid(context.postId) ? context.postId : undefined,
      }).catch(() => {});
    }
  };

  const handleToggleChatMessageReaction = (
    msg: ChatMessage,
    reaction: ChatReactionType,
    context?: { squadName?: string }
  ) => {
    if (!profile) return;
    const currentSummary =
      chatMessageReactions[msg.id] ?? createEmptyChatReactionSummary();
    const wasReacted = currentSummary.userReactions.includes(reaction);
    const opposite: ChatReactionType | null =
      reaction === 'like' ? 'dislike' : reaction === 'dislike' ? 'like' : null;
    const hadOpposite = Boolean(
      opposite && currentSummary.userReactions.includes(opposite)
    );

    const nextCounts: Record<string, number> = { ...currentSummary.counts };
    let nextUserReactions = [...currentSummary.userReactions];

    if (wasReacted) {
      nextUserReactions = nextUserReactions.filter((r) => r !== reaction);
      nextCounts[reaction] = Math.max(0, (nextCounts[reaction] ?? 0) - 1);
    } else {
      if (opposite && hadOpposite) {
        nextUserReactions = nextUserReactions.filter((r) => r !== opposite);
        nextCounts[opposite] = Math.max(0, (nextCounts[opposite] ?? 0) - 1);
      }
      nextUserReactions.push(reaction);
      nextCounts[reaction] = (nextCounts[reaction] ?? 0) + 1;
    }

    setChatMessageReactions((prev) => ({
      ...prev,
      [msg.id]: {
        counts: nextCounts,
        userReactions: nextUserReactions,
      },
    }));

    if (isSupabaseUuid(msg.id)) {
      toggleChatMessageReactionInSupabase({
        messageId: msg.id,
        reaction,
        isRemoving: wasReacted,
      }).catch(() => {});
    }

    if (
      !wasReacted &&
      msg.senderId &&
      msg.senderId !== profile.id &&
      isSupabaseUuid(msg.senderId)
    ) {
      const reactionEmoji = getTacticalReactionMeta(reaction).emoji;
      const snippet = msg.text.trim()
        ? `"${msg.text.trim().slice(0, 60)}"`
        : msg.imageUrl
        ? 'tu imagen'
        : msg.voiceNote
        ? 'tu nota de voz'
        : 'tu mensaje';
      const whereLabel = context?.squadName
        ? `en ${context.squadName}`
        : 'en el chat privado';

      sendNotificationToRecipientsInSupabase({
        recipientIds: [msg.senderId],
        senderId: profile.id,
        type: 'reaction',
        title: `${profile.gamerTag} reaccionó ${reactionEmoji} a tu mensaje`,
        message: `${profile.gamerTag} reaccionó con ${reactionEmoji} a ${snippet} ${whereLabel}.`,
      }).catch(() => {});
    }
  };

  const mutuallyBlockedIds = Array.from(
    new Set([
      ...(profile?.blockedIds ?? []),
      ...socialSnapshot.mutuallyBlockedIds,
    ])
  );

  const effectiveFriendIds = Array.from(
    new Set(
      socialLoaded ? socialSnapshot.acceptedFriendIds : profile?.friendIds ?? []
    )
  ).filter((id) => !mutuallyBlockedIds.includes(id));

  const effectivePendingIds = Array.from(
    new Set([
      ...(profile?.pendingFriendIds ?? []),
      ...socialSnapshot.outgoingPendingIds,
    ])
  ).filter(
    (id) => !mutuallyBlockedIds.includes(id) && !effectiveFriendIds.includes(id)
  );

  const onlinePublicMap = new Map<string, OtherPlayerProfile>();
  for (const p of socialSnapshot.onlinePublicPlayers) {
    if (!mutuallyBlockedIds.includes(p.id)) {
      onlinePublicMap.set(p.id, {
        ...p,
        codUid: p.privacy.showCodUidPublic ? p.codUid : '',
      });
    }
  }
  for (const pres of Object.values(realtimeOnlineUsers)) {
    const uid = pres.user_id;
    if (!uid || mutuallyBlockedIds.includes(uid)) continue;
    if (profile && uid === profile.id) {
      onlinePublicMap.set(uid, {
        id: profile.id,
        gamerTag: profile.gamerTag,
        codUid: '',
        role: profile.role,
        statusText: profile.statusText,
        avatarUrl: profile.avatarUrl,
        xp: profile.xp,
        rankLevel: profile.rankLevel,
        equippedRankId: profile.equippedRankId,
        unlockedRankIds: profile.unlockedRankIds,
        isVip: isVipActive(
          profile.isVip,
          profile.vipExpiresAt,
          profile.isFounder
        ),
        vipExpiresAt: profile.vipExpiresAt,
        gender: profile.gender,
        isFounder: profile.isFounder,
        founderFrameStyle:
          isFounderAccount || profile.isFounder
            ? normalizeFounderFrameStyle(profile.founderFrameStyle)
            : null,
        isOnline: true,
        lastSeen: pres.online_at,
        friendsList: [],
        receivedGifts: [],
        privacy: profile.privacy,
      });
      continue;
    }
    const known = socialSnapshot.playersById[uid];
    if (known) {
      if (known.privacy.contactMode === 'privado') continue;
      onlinePublicMap.set(uid, {
        ...known,
        codUid: known.privacy.showCodUidPublic ? known.codUid : '',
        isOnline: true,
        lastSeen: pres.online_at ?? known.lastSeen,
      });
    } else {
      onlinePublicMap.set(uid, {
        id: uid,
        gamerTag: pres.username || 'Operador',
        codUid: '',
        role: 'Rusher',
        statusText: 'Conectado en COD LINK',
        avatarUrl: pres.avatar_url || MEDIA_ASSETS.avatarGhost,
        xp: 0,
        rankLevel: 1,
        equippedRankId: 'rank-01',
        unlockedRankIds: ['rank-01'],
        isVip: false,
        isFounder: isFounderGamerTag(pres.username),
        isOnline: true,
        lastSeen: pres.online_at,
        friendsList: [],
        receivedGifts: [],
        privacy: {
          badges: 'todos',
          rank: 'todos',
          friends: 'todos',
          wall: 'todos',
          gifts: 'todos',
          contactMode: 'publico',
          showCodUidPublic: false,
        },
      });
    }
  }

  const visibleOnlinePublicPlayers = Array.from(onlinePublicMap.values()).sort(
    (a, b) => {
      if (profile && a.id === profile.id) return -1;
      if (profile && b.id === profile.id) return 1;
      return a.gamerTag.localeCompare(b.gamerTag, 'es');
    }
  );

  const onlinePublicIdsSet = new Set(
    visibleOnlinePublicPlayers.map((p) => p.id)
  );

  const visibleRecentRegisteredPlayers = Array.from(
    new Map(
      [
        ...Object.values(socialSnapshot.playersById),
        ...socialSnapshot.recentRegisteredPlayers,
      ]
        .filter(
          (p) =>
            Boolean(p && p.id) &&
            p.id !== profile?.id &&
            !mutuallyBlockedIds.includes(p.id) &&
            !onlinePublicIdsSet.has(p.id) &&
            p.privacy.contactMode !== 'privado'
        )
        .map((p) => [
          p.id,
          {
            ...p,
            codUid: p.privacy.showCodUidPublic ? p.codUid : '',
          },
        ] as const)
    ).values()
  ).sort((a, b) => a.gamerTag.localeCompare(b.gamerTag, 'es'));

  const onlineFriendMap = new Map<string, OtherPlayerProfile>();
  for (const f of socialSnapshot.onlineFriends) {
    if (
      f.id &&
      f.id !== profile?.id &&
      !mutuallyBlockedIds.includes(f.id)
    ) {
      onlineFriendMap.set(f.id, f);
    }
  }
  for (const friendId of effectiveFriendIds) {
    if (
      !friendId ||
      friendId === profile?.id ||
      mutuallyBlockedIds.includes(friendId)
    ) {
      continue;
    }
    const pres = realtimeOnlineUsers[friendId];
    if (!pres) continue;
    const known = socialSnapshot.playersById[friendId];
    if (known) {
      onlineFriendMap.set(friendId, {
        ...known,
        isOnline: true,
        lastSeen: pres.online_at ?? known.lastSeen,
      });
    } else {
      onlineFriendMap.set(friendId, {
        id: friendId,
        gamerTag: pres.username || 'Operador',
        codUid: pres.cod_uid || '',
        role: 'Rusher',
        statusText: 'Conectado en COD LINK',
        avatarUrl: pres.avatar_url || MEDIA_ASSETS.avatarGhost,
        xp: 0,
        rankLevel: 1,
        equippedRankId: 'rank-01',
        unlockedRankIds: ['rank-01'],
        isVip: false,
        isFounder: isFounderGamerTag(pres.username),
        isOnline: true,
        lastSeen: pres.online_at,
        friendsList: [],
        receivedGifts: [],
        privacy: {
          badges: 'todos',
          rank: 'todos',
          friends: 'todos',
          wall: 'todos',
          gifts: 'todos',
          contactMode: 'publico',
          showCodUidPublic: false,
        },
      });
    }
  }
  const visibleOnlineFriends = Array.from(onlineFriendMap.values());

  const blockedByMePlayers: OtherPlayerProfile[] = Array.from(
    new Set([...(profile?.blockedIds ?? []), ...socialSnapshot.blockedByMeIds])
  )
    .map((id) => socialSnapshot.playersById[id])
    .filter((p): p is OtherPlayerProfile => Boolean(p));

  const incomingPendingPlayers: OtherPlayerProfile[] =
    socialSnapshot.incomingPendingIds
      .map((id) => socialSnapshot.playersById[id])
      .filter(
        (p): p is OtherPlayerProfile =>
          Boolean(p) && !mutuallyBlockedIds.includes(p.id)
      );

  const safeVisitPlayer = (player: OtherPlayerProfile) => {
    if (mutuallyBlockedIds.includes(player.id)) return;
    setVisitedPlayer(player);
    scrollToTopInstant(mainRef.current);
  };

  useEffect(() => {
    scrollToTopInstant(mainRef.current);
  }, [activeNav, visitedPlayer?.id]);

  const handleMarkDirectMessagesAsRead = async (peerId: string) => {
    const currentUser = profileRef.current;
    if (!currentUser || !peerId) return;

    const dmNotifIds = notificationsRef.current
      .filter(
        (n) =>
          n.subtype === 'private_message' && n.actorId === peerId && !n.read
      )
      .map((n) => n.id);
    if (dmNotifIds.length > 0) {
      const dmNotifIdSet = new Set(dmNotifIds);
      setNotifications((prev) =>
        prev.map((n) => (dmNotifIdSet.has(n.id) ? { ...n, read: true } : n))
      );
      persistNotifAsRead(currentUser.id, dmNotifIds);
      for (const nid of dmNotifIds) {
        if (nid.startsWith('notif-db-')) {
          markNotificationReadInSupabase(nid).catch(() => {});
        }
      }
    }

    const readIso = await markDirectMessagesAsReadInSupabase(
      peerId,
      currentUser.id
    );
    const resolvedIso = readIso || new Date().toISOString();
    setPrivateChats((prev) => {
      const existing = prev[peerId];
      if (!existing || existing.length === 0) return prev;
      let changed = false;
      const updated = existing.map((m) => {
        if (m.senderId === peerId && !m.readAt) {
          changed = true;
          return { ...m, readAt: resolvedIso };
        }
        return m;
      });
      return changed ? { ...prev, [peerId]: updated } : prev;
    });
  };

  const mergeSocialSnapshotPreservingNames = (
    prev: SocialRealtimeSnapshot,
    next: SocialRealtimeSnapshot
  ): SocialRealtimeSnapshot => {
    const mergedPlayersById: Record<string, OtherPlayerProfile> = {
      ...next.playersById,
    };
    for (const [id, prevPlayer] of Object.entries(prev.playersById)) {
      if (!prevPlayer || isPlaceholderOperatorName(prevPlayer.gamerTag)) continue;
      const incoming = mergedPlayersById[id];
      if (!incoming) {
        mergedPlayersById[id] = prevPlayer;
      } else if (isPlaceholderOperatorName(incoming.gamerTag)) {
        mergedPlayersById[id] = {
          ...incoming,
          gamerTag: prevPlayer.gamerTag,
          avatarUrl: incoming.avatarUrl || prevPlayer.avatarUrl,
        };
      }
    }
    return {
      ...next,
      playersById: mergedPlayersById,
    };
  };

  const handleResolvedPeerProfile = (resolved: OtherPlayerProfile) => {
    if (!resolved?.id || isPlaceholderOperatorName(resolved.gamerTag)) return;
    playersByIdRef.current = {
      ...playersByIdRef.current,
      [resolved.id]: {
        ...(playersByIdRef.current[resolved.id] ?? {}),
        ...resolved,
      },
    };
    setSocialSnapshot((prev) => ({
      ...prev,
      playersById: {
        ...prev.playersById,
        [resolved.id]: {
          ...(prev.playersById[resolved.id] ?? {}),
          ...resolved,
        },
      },
    }));
    setPrivateChatTarget((prev) => {
      if (!prev || prev.id !== resolved.id) return prev;
      if (
        prev.gamerTag === resolved.gamerTag &&
        !isPlaceholderOperatorName(prev.gamerTag)
      ) {
        return prev;
      }
      return {
        ...prev,
        ...resolved,
        gamerTag: resolved.gamerTag,
      };
    });
  };

  const safeOpenPrivateChat = (player: OtherPlayerProfile) => {
    if (mutuallyBlockedIds.includes(player.id)) return;
    const cached =
      socialSnapshot.playersById[player.id] ??
      playersByIdRef.current[player.id];
    const initialTarget =
      isPlaceholderOperatorName(player.gamerTag) &&
      cached &&
      !isPlaceholderOperatorName(cached.gamerTag)
        ? { ...player, ...cached, gamerTag: cached.gamerTag }
        : player;
    setPrivateChatTarget(initialTarget);
    handleMarkDirectMessagesAsRead(initialTarget.id).catch(() => {});

    if (
      isPlaceholderOperatorName(initialTarget.gamerTag) &&
      isSupabaseUuid(initialTarget.id)
    ) {
      fetchPublicProfileById(initialTarget.id)
        .then((fetched) => {
          if (fetched && !isPlaceholderOperatorName(fetched.gamerTag)) {
            handleResolvedPeerProfile(fetched);
          }
        })
        .catch(() => {});
    }
  };

  const handleOpenFounderDirectChat = async () => {
    setEconomyModalState({ open: false });
    setSendGiftModalState(null);
    setMedalsCatalogOpen(false);
    setMedalsCatalogBundleMode(false);
    const cachedFounder =
      Object.values(socialSnapshot.playersById).find(
        (p) => Boolean(p.isFounder) || isFounderGamerTag(p.gamerTag)
      ) ??
      Object.values(playersByIdRef.current).find(
        (p) => Boolean(p.isFounder) || isFounderGamerTag(p.gamerTag)
      );
    if (cachedFounder) {
      safeOpenPrivateChat(cachedFounder);
      return;
    }

    const founderId = await resolveFounderUserId(socialSnapshot.playersById);
    if (founderId) {
      try {
        const { data: founderRow } = await supabase
          .from('profiles')
          .select('id, username, avatar_url, cod_uid, email')
          .eq('id', founderId)
          .maybeSingle();

        const row = founderRow as
          | {
              id?: string;
              username?: string;
              avatar_url?: string;
              cod_uid?: string;
              email?: string;
            }
          | null;

        const founderPlayer: OtherPlayerProfile = {
          id: founderId,
          gamerTag: row?.username || FOUNDER_GAMER_TAG,
          codUid: row?.cod_uid || '',
          role: 'Rusher',
          statusText: 'Director Fundador de COD LINK',
          avatarUrl: row?.avatar_url || MEDIA_ASSETS.avatarGhost,
          equippedRankId: 'rank-1',
          unlockedRankIds: ['rank-1'],
          xp: 5000,
          isOnline: false,
          isVip: true,
          vipExpiresAt: null,
          isFounder: true,
          founderFrameStyle: null,
          friendsList: [],
          receivedGifts: [],
          privacy: {
            badges: 'todos',
            rank: 'todos',
            friends: 'todos',
            wall: 'todos',
            gifts: 'todos',
            showCodUidPublic: false,
          },
        };
        safeOpenPrivateChat(founderPlayer);
        return;
      } catch {
        // fallback below
      }
    }

    handleNavigate('privados');
  };

  const getFriendshipStatus = (playerId: string): FriendshipStatus => {
    if (!profile || mutuallyBlockedIds.includes(playerId)) return 'none';
    if (effectiveFriendIds.includes(playerId)) return 'friends';
    if (socialSnapshot.incomingPendingIds.includes(playerId)) {
      return 'incoming_pending';
    }
    if (effectivePendingIds.includes(playerId)) return 'pending';
    return 'none';
  };

  const refreshSupabaseSocialNow = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.user?.id) {
      const snap = await fetchSocialRealtimeSnapshot(session.user.id);
      setSocialSnapshot((prev) => mergeSocialSnapshotPreservingNames(prev, snap));
      setNotifications((prev) => mergeIncomingFriendNotifications(snap, prev));
    }
  };

  const handleSendFriendRequest = async (playerId: string) => {
    if (!profile || mutuallyBlockedIds.includes(playerId)) return;
    if (
      effectiveFriendIds.includes(playerId) ||
      effectivePendingIds.includes(playerId)
    ) {
      return;
    }

    setSocialBusyPlayerId(playerId);
    handleUpdateProfile({
      ...profile,
      pendingFriendIds: [...profile.pendingFriendIds, playerId],
    });

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user?.id) {
        const res = await sendFriendRequestInSupabase(
          session.user.id,
          playerId
        );
        if (res.status === 'pending' && playerId !== session.user.id) {
          sendNotificationToRecipientsInSupabase({
            recipientIds: [playerId],
            senderId: session.user.id,
            type: 'friend_request',
            title: 'Nueva solicitud de amistad',
            message: `${profile.gamerTag} quiere agregarte en COD LINK.`,
          }).catch(() => {});
        } else if (res.status === 'accepted') {
          awardFriendXpOnce(
            {
              ...profile,
              pendingFriendIds: profile.pendingFriendIds.filter(
                (id) => id !== playerId
              ),
              friendIds: profile.friendIds.includes(playerId)
                ? profile.friendIds
                : [...profile.friendIds, playerId],
            },
            playerId
          );
        }
        await refreshSupabaseSocialNow();
      }
    } catch {
      // keep local state if offline
    } finally {
      setSocialBusyPlayerId(null);
    }
  };

  const handleAcceptFriendRequest = async (playerId: string) => {
    if (!profile || mutuallyBlockedIds.includes(playerId)) return;
    setSocialBusyPlayerId(playerId);
    const nextPending = profile.pendingFriendIds.filter((id) => id !== playerId);
    const nextFriends = profile.friendIds.includes(playerId)
      ? profile.friendIds
      : [...profile.friendIds, playerId];
    awardFriendXpOnce(
      {
        ...profile,
        pendingFriendIds: nextPending,
        friendIds: nextFriends,
      },
      playerId
    );
    setSocialSnapshot((prev) => ({
      ...prev,
      acceptedFriendIds: prev.acceptedFriendIds.includes(playerId)
        ? prev.acceptedFriendIds
        : [...prev.acceptedFriendIds, playerId],
      incomingPendingIds: prev.incomingPendingIds.filter(
        (id) => id !== playerId
      ),
    }));
    const matchedFrIds: string[] = [];
    setNotifications((prev) =>
      prev.map((n) => {
        if (n.subtype === 'friend_request' && n.actorId === playerId) {
          matchedFrIds.push(n.id);
          return {
            ...n,
            read: true,
            requestStatus: 'accepted',
            title: 'Solicitud aceptada',
            preview: `Ahora tú y ${n.actorName} son amigos en COD LINK.`,
          };
        }
        return n;
      })
    );
    persistNotifAsRead(profile.id, [
      `notif-fr-${playerId}`,
      ...matchedFrIds,
    ]);
    for (const nid of matchedFrIds) {
      markNotificationReadInSupabase(nid, {
        title: 'Solicitud aceptada',
      }).catch(() => {});
    }
    markFriendRequestNotificationsReadInSupabase(
      profile.id,
      playerId,
      'Solicitud aceptada'
    ).catch(() => {});

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user?.id) {
        await acceptFriendRequestInSupabase(session.user.id, playerId);
        await refreshSupabaseSocialNow();
      }
    } catch {
      // ignore
    } finally {
      setSocialBusyPlayerId(null);
    }
  };

  const handleRemoveFriend = async (playerId: string) => {
    if (!profile) return;
    setSocialBusyPlayerId(playerId);
    const matchedFrIds: string[] = [];
    setNotifications((prev) =>
      prev.map((n) => {
        if (n.subtype === 'friend_request' && n.actorId === playerId) {
          matchedFrIds.push(n.id);
          return {
            ...n,
            read: true,
            requestStatus: 'rejected',
            title: 'Solicitud rechazada',
            preview: `Rechazaste la solicitud de amistad de ${n.actorName}.`,
          };
        }
        return n;
      })
    );
    persistNotifAsRead(profile.id, [
      `notif-fr-${playerId}`,
      ...matchedFrIds,
    ]);
    for (const nid of matchedFrIds) {
      markNotificationReadInSupabase(nid, {
        title: 'Solicitud rechazada',
      }).catch(() => {});
    }
    markFriendRequestNotificationsReadInSupabase(
      profile.id,
      playerId,
      'Solicitud rechazada'
    ).catch(() => {});
    setSocialSnapshot((prev) => ({
      ...prev,
      acceptedFriendIds: prev.acceptedFriendIds.filter((id) => id !== playerId),
      incomingPendingIds: prev.incomingPendingIds.filter(
        (id) => id !== playerId
      ),
      outgoingPendingIds: prev.outgoingPendingIds.filter(
        (id) => id !== playerId
      ),
    }));
    handleUpdateProfile({
      ...profile,
      friendIds: profile.friendIds.filter((id) => id !== playerId),
      pendingFriendIds: profile.pendingFriendIds.filter((id) => id !== playerId),
    });

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user?.id) {
        await removeFriendshipInSupabase(session.user.id, playerId);
        await refreshSupabaseSocialNow();
      }
    } catch {
      // ignore
    } finally {
      setSocialBusyPlayerId(null);
    }
  };

  const handleBlockPlayer = async (playerId: string, reason?: string) => {
    if (!profile || playerId === profile.id) return;
    const targetObj =
      socialSnapshot.playersById[playerId] ??
      (visitedPlayer?.id === playerId ? visitedPlayer : undefined) ??
      (privateChatTarget?.id === playerId ? privateChatTarget : undefined);
    if (
      targetObj?.isFounder ||
      (targetObj && isFounderGamerTag(targetObj.gamerTag))
    ) {
      showXpFeedback('No se puede bloquear ni reportar al Director Fundador.');
      return;
    }

    setSocialBusyPlayerId(playerId);

    const prevBlocked = profile.blockedIds ?? [];
    const cleanReason =
      (reason ?? '').trim() || 'Comportamiento tóxico o reporte';
    handleUpdateProfile({
      ...profile,
      friendIds: profile.friendIds.filter((id) => id !== playerId),
      pendingFriendIds: profile.pendingFriendIds.filter((id) => id !== playerId),
      blockedIds: prevBlocked.includes(playerId)
        ? prevBlocked
        : [...prevBlocked, playerId],
    });

    setSocialSnapshot((prev) => ({
      ...prev,
      blockedByMeIds: prev.blockedByMeIds.includes(playerId)
        ? prev.blockedByMeIds
        : [...prev.blockedByMeIds, playerId],
      mutuallyBlockedIds: prev.mutuallyBlockedIds.includes(playerId)
        ? prev.mutuallyBlockedIds
        : [...prev.mutuallyBlockedIds, playerId],
      blockedReasonsById: {
        ...prev.blockedReasonsById,
        [playerId]: cleanReason,
      },
      acceptedFriendIds: prev.acceptedFriendIds.filter((id) => id !== playerId),
      incomingPendingIds: prev.incomingPendingIds.filter((id) => id !== playerId),
      outgoingPendingIds: prev.outgoingPendingIds.filter((id) => id !== playerId),
    }));

    setNotifications((prev) => prev.filter((n) => n.actorId !== playerId));

    if (visitedPlayer?.id === playerId) {
      setVisitedPlayer(null);
    }
    if (privateChatTarget?.id === playerId) {
      setPrivateChatTarget(null);
    }

    showXpFeedback(
      `${targetObj?.gamerTag || 'Operador'} bloqueado y reportado. Sus mensajes y publicaciones se ocultaron.`
    );

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user?.id) {
        await blockUserInSupabase(session.user.id, playerId, cleanReason);
        await refreshSupabaseSocialNow();
      }
    } catch {
      // ignore
    } finally {
      setSocialBusyPlayerId(null);
    }
  };

  const handleUnblockPlayer = async (playerId: string) => {
    if (!profile) return;
    setSocialBusyPlayerId(playerId);
    const targetName =
      socialSnapshot.playersById[playerId]?.gamerTag || 'Operador';
    handleUpdateProfile({
      ...profile,
      blockedIds: (profile.blockedIds ?? []).filter((id) => id !== playerId),
    });

    setSocialSnapshot((prev) => {
      const nextReasons = { ...prev.blockedReasonsById };
      delete nextReasons[playerId];
      return {
        ...prev,
        blockedByMeIds: prev.blockedByMeIds.filter((id) => id !== playerId),
        mutuallyBlockedIds: prev.mutuallyBlockedIds.filter(
          (id) => id !== playerId
        ),
        blockedReasonsById: nextReasons,
      };
    });

    showXpFeedback(`${targetName} ha sido desbloqueado.`);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user?.id) {
        await unblockUserInSupabase(session.user.id, playerId);
        await refreshSupabaseSocialNow();
      }
    } catch {
      // ignore
    } finally {
      setSocialBusyPlayerId(null);
    }
  };

  const handleSendPrivateMessage = async (
    targetPlayerId: string,
    text: string,
    voiceNote?: VoiceNoteMeta,
    imageUrl?: string
  ) => {
    if (!profile || mutuallyBlockedIds.includes(targetPlayerId)) return;
    const optimisticId = `pm-opt-${Date.now()}`;
    const optimisticMsg: ChatMessage = {
      id: optimisticId,
      senderId: profile.id,
      senderName: profile.gamerTag,
      senderAvatar: profile.avatarUrl,
      senderRankId: profile.equippedRankId,
      senderIsVip: Boolean(profile.isVip || profile.isFounder),
      senderIsFounder: Boolean(profile.isFounder || isFounderAccount),
      senderFounderFrameStyle: Boolean(profile.isFounder || isFounderAccount)
        ? normalizeFounderFrameStyle(profile.founderFrameStyle)
        : null,
      text,
      imageUrl,
      timestampLabel: nowTimeLabel(),
      readAt: null,
      isOptimistic: true,
      voiceNote,
    };
    setPrivateChats((prev) => ({
      ...prev,
      [targetPlayerId]: [...(prev[targetPlayerId] ?? []), optimisticMsg],
    }));

    try {
      const savedMsg = await sendDirectMessageInSupabase({
        receiverId: targetPlayerId,
        content: text,
        voiceNote,
        imageUrl,
        currentUser: profile,
        playersById: socialSnapshot.playersById,
      });

      if (savedMsg) {
        setPrivateChats((prev) => {
          const existing = prev[targetPlayerId] ?? [];
          const optMsg = existing.find((m) => m.id === optimisticId);
          if (optMsg?.voiceNote?.audioUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(optMsg.voiceNote.audioUrl);
          }
          const withoutOpt = existing.filter((m) => m.id !== optimisticId);
          if (withoutOpt.some((m) => m.id === savedMsg.id)) {
            return { ...prev, [targetPlayerId]: withoutOpt };
          }
          return { ...prev, [targetPlayerId]: [...withoutOpt, savedMsg] };
        });

        if (targetPlayerId !== profile.id) {
          const previewMsg = voiceNote
            ? 'Nota de voz recibida'
            : imageUrl
            ? '📷 Foto o captura recibida'
            : text.trim().slice(0, 90);
          sendNotificationToRecipientsInSupabase({
            recipientIds: [targetPlayerId],
            senderId: profile.id,
            type: 'private_message',
            title: `Nuevo mensaje de ${profile.gamerTag}`,
            message: previewMsg || 'Mensaje privado recibido.',
          }).catch(() => {});
        }
      }
    } catch (err) {
      setPrivateChats((prev) => ({
        ...prev,
        [targetPlayerId]: (prev[targetPlayerId] ?? []).filter(
          (m) => m.id !== optimisticId
        ),
      }));
      showXpFeedback(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar el mensaje privado.'
      );
    }
  };

  const handleDeleteDirectMessage = async (
    peerId: string,
    msg: ChatMessage
  ): Promise<boolean> => {
    if (!profile) return false;
    const canDelete = msg.senderId === profile.id || isFounderAccount;
    if (!canDelete) return false;

    const previousList = privateChats[peerId] ?? [];
    setPrivateChats((prev) => ({
      ...prev,
      [peerId]: (prev[peerId] ?? []).filter((m) => m.id !== msg.id),
    }));

    const deleted = await deleteDirectMessageInSupabase({
      messageId: msg.id,
      senderId: msg.senderId,
      isFounder: isFounderAccount,
      imageUrl: msg.imageUrl,
      audioUrl: msg.voiceNote?.audioUrl,
    });

    if (!deleted && isSupabaseUuid(msg.id)) {
      setPrivateChats((prev) => ({
        ...prev,
        [peerId]: previousList,
      }));
      showXpFeedback('No se pudo eliminar el mensaje en Supabase.');
      return false;
    }

    showXpFeedback('Mensaje eliminado.');
    return true;
  };

  const handleSendSquadMessage = async (
    channelId: string,
    text: string,
    squadInvite?: SquadInviteMeta,
    voiceNote?: VoiceNoteMeta,
    imageUrl?: string
  ) => {
    if (!profile) return;
    const optimisticId = `sqm-opt-${Date.now()}`;
    const optimisticMsg: ChatMessage = {
      id: optimisticId,
      senderId: profile.id,
      senderName: profile.gamerTag,
      senderAvatar: profile.avatarUrl,
      senderRankId: profile.equippedRankId,
      senderIsVip: Boolean(profile.isVip || profile.isFounder),
      senderIsFounder: Boolean(profile.isFounder || isFounderAccount),
      senderFounderFrameStyle: Boolean(profile.isFounder || isFounderAccount)
        ? normalizeFounderFrameStyle(profile.founderFrameStyle)
        : null,
      text,
      imageUrl,
      timestampLabel: nowTimeLabel(),
      isOptimistic: true,
      squadInvite,
      voiceNote,
    };

    setSquadChats((prev) => ({
      ...prev,
      [channelId]: [...(prev[channelId] ?? []), optimisticMsg],
    }));

    try {
      const savedMsg = await sendSquadMessageInSupabase({
        channelId,
        content: text,
        squadInvite,
        voiceNote,
        imageUrl,
        currentUser: profile,
        playersById: socialSnapshot.playersById,
      });

      if (savedMsg) {
        setSquadChats((prev) => {
          const existing = prev[channelId] ?? [];
          const optMsg = existing.find((m) => m.id === optimisticId);
          if (optMsg?.voiceNote?.audioUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(optMsg.voiceNote.audioUrl);
          }
          const withoutOpt = existing.filter((m) => m.id !== optimisticId);
          if (withoutOpt.some((m) => m.id === savedMsg.id)) {
            return { ...prev, [channelId]: withoutOpt };
          }
          return { ...prev, [channelId]: [...withoutOpt, savedMsg] };
        });

        // Enviar notificación en public.notifications únicamente a los demás miembros de la escuadra (recipient_id != sender_id)
        const targetSquad = tacticalSquadsRef.current.find(
          (s) => s.id === channelId
        );
        if (targetSquad) {
          const recipientIds = targetSquad.members
            .map((m) => m.userId)
            .filter((uid) => uid !== profile.id);
          if (recipientIds.length > 0) {
            const previewMsg = voiceNote
              ? 'Nota de voz enviada'
              : imageUrl
              ? '📷 Captura compartida'
              : text.trim().slice(0, 90);
            sendNotificationToRecipientsInSupabase({
              recipientIds,
              senderId: profile.id,
              type: 'squad_message',
              title: `${profile.gamerTag} escribió en ${targetSquad.name}`,
              message: previewMsg || 'Nuevo mensaje en el chat de escuadra.',
              squadId: targetSquad.id,
            }).catch(() => {});
          }
        }
      }
    } catch (err) {
      setSquadChats((prev) => ({
        ...prev,
        [channelId]: (prev[channelId] ?? []).filter(
          (m) => m.id !== optimisticId
        ),
      }));
      showXpFeedback(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar el mensaje de escuadra.'
      );
    }
  };

  const handleToggleJoinSquadInvite = (
    channelId: string,
    messageId: string
  ) => {
    if (!profile) return;
    const existing = squadChats[channelId] ?? [];
    let updatedInvite: SquadInviteMeta | undefined;
    const updatedChannel = existing.map((msg) => {
      if (msg.id !== messageId || !msg.squadInvite) return msg;
      const already = msg.squadInvite.joinedTags.includes(profile.gamerTag);
      const nextTags = already
        ? msg.squadInvite.joinedTags.filter((t) => t !== profile.gamerTag)
        : [...msg.squadInvite.joinedTags, profile.gamerTag];
      updatedInvite = {
        ...msg.squadInvite,
        joinedTags: nextTags,
      };
      return {
        ...msg,
        squadInvite: updatedInvite,
      };
    });
    setSquadChats((prev) => ({
      ...prev,
      [channelId]: updatedChannel,
    }));

    if (updatedInvite) {
      updateSquadInviteInSupabase(messageId, updatedInvite).catch(() => {});
    }
  };

  const handleSendGiftToPlayer = async (
    target: OtherPlayerProfile,
    gift: GiftItem
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) return { ok: false, message: 'Sesión no disponible.' };
    const isSelfPurchase = target.id === profile.id;

    if (!isSelfPurchase && mutuallyBlockedIds.includes(target.id)) {
      return {
        ok: false,
        message: 'No puedes enviar regalos a un jugador bloqueado.',
      };
    }

    // Acceso universal: cualquier usuario puede comprar y enviar Regalos Tácticos y VIP.
    // Los suscriptores VIP activos reciben -20% automático en Regalos VIP Premium;
    // la cuenta Fundador Eddyboom28 conserva exención total (0 LC).
    const hasActiveVip = isVipActive(
      profile.isVip,
      profile.vipExpiresAt,
      isFounderAccount
    );
    const isVipGift = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
    const authoritativeBasePrice = getAuthoritativeGiftPrice(
      gift.id,
      gift.coinCost
    );
    const finalCoinCost = getGiftFinalPrice(
      authoritativeBasePrice,
      isVipGift ? 'vip' : 'tacticos',
      hasActiveVip,
      isFounderAccount
    );
    const hasVipDiscount =
      !isFounderAccount &&
      hasActiveVip &&
      isVipGift &&
      finalCoinCost < authoritativeBasePrice;
    const usesLinkCoins = !isFounderAccount && finalCoinCost > 0;

    if (usesLinkCoins && profile.linkCoins < finalCoinCost) {
      return {
        ok: false,
        message: `Te faltan ${(
          finalCoinCost - profile.linkCoins
        ).toLocaleString('es-ES')} Link Coins para ${
          isSelfPurchase ? 'comprar' : 'enviar'
        } ${gift.name}.`,
      };
    }

    const { senderXp, receiverXp, isFreeGift } = resolveGiftXpSummary(
      gift,
      isFounderAccount,
      isSelfPurchase
    );
    const xpApplied = applyXpGainToProfile(profile, senderXp);

    const txResult = await verifyAndSyncGiftTransactionInSupabase({
      senderId: profile.id,
      receiverId: target.id,
      receiverTag: target.gamerTag,
      gift,
      usesLinkCoins,
      isFounder: isFounderAccount,
      hasActiveVip,
      localSenderCoinsBefore: profile.linkCoins,
      senderNextXp: xpApplied.profile.xp,
      senderNextRankLevel: xpApplied.profile.rankLevel,
      senderEquippedRankId: xpApplied.profile.equippedRankId,
      senderXpAwarded: senderXp,
      receiverXpAwarded: receiverXp,
    });

    if (!txResult.ok) {
      return {
        ok: false,
        message:
          txResult.errorMessage ||
          `No se pudo completar la operación para ${gift.name}. Tu saldo no fue descontado.`,
      };
    }

    let nextReceived = profile.receivedGifts;
    let nextReceivedUnits = profile.receivedGiftUnits ?? [];
    let nextSent = profile.sentGifts;

    if (isSelfPurchase) {
      const existingRecIdx = profile.receivedGifts.findIndex(
        (item) => item.giftId === gift.id
      );
      const updatedRec = [...profile.receivedGifts];
      if (existingRecIdx >= 0) {
        updatedRec[existingRecIdx] = {
          ...updatedRec[existingRecIdx],
          count: updatedRec[existingRecIdx].count + 1,
          fromOrToTag: '',
          lastDateLabel: 'Ahora',
        };
      } else {
        updatedRec.unshift({
          giftId: gift.id,
          count: 1,
          direction: 'received',
          fromOrToTag: '',
          lastDateLabel: 'Ahora',
        });
      }
      nextReceived = updatedRec;
      const nowIso = new Date().toISOString();
      const unitId = txResult.giftLogId || `self-${gift.id}-${Date.now()}`;
      const newUnit: UserGiftUnitRecord = {
        id: unitId,
        giftId: gift.id,
        senderId: profile.id,
        senderTag: 'Compra propia',
        senderAvatar: profile.avatarUrl,
        isSelfPurchase: true,
        coinsSpent: isFounderAccount ? 0 : usesLinkCoins ? finalCoinCost : 0,
        createdAtIso: nowIso,
        createdAtLabel: formatGiftDateTimeLabel(nowIso),
      };
      nextReceivedUnits = [newUnit, ...nextReceivedUnits];
    } else {
      const existingIdx = profile.sentGifts.findIndex(
        (item) => item.giftId === gift.id && item.fromOrToTag === target.gamerTag
      );

      const updatedSent = [...profile.sentGifts];
      if (existingIdx >= 0) {
        updatedSent[existingIdx] = {
          ...updatedSent[existingIdx],
          count: updatedSent[existingIdx].count + 1,
          lastDateLabel: 'Ahora',
        };
      } else {
        updatedSent.unshift({
          giftId: gift.id,
          count: 1,
          direction: 'sent',
          fromOrToTag: target.gamerTag,
          lastDateLabel: 'Ahora',
        });
      }
      nextSent = updatedSent;
    }

    handleUpdateProfile({
      ...xpApplied.profile,
      linkCoins: txResult.confirmedSenderCoins,
      receivedGifts: nextReceived,
      receivedGiftUnits: nextReceivedUnits,
      sentGifts: nextSent,
    });

    fetchWalletTransactions(profile.id, socialSnapshot.playersById)
      .then(setWalletTransactions)
      .catch(() => {});

    if (!isSelfPurchase && !txResult.handledByAtomicRpc) {
      sendNotificationToRecipientsInSupabase({
        recipientIds: [target.id],
        senderId: profile.id,
        type: 'gift',
        title: `${profile.gamerTag} te envió ${gift.name}`,
        message: `Recibiste "${gift.name}" de ${profile.gamerTag} en tu Vitrina del Refugio.`,
      }).catch(() => {});
    }

    if (xpApplied.rankedUp) {
      showXpFeedback(
        `¡Subiste a Rango ${xpApplied.newRank.order}: ${xpApplied.newRank.name}! (+${senderXp} XP)`,
        true
      );
    } else {
      showXpFeedback(
        isSelfPurchase
          ? `+${senderXp} XP · Exhibido en tu Vitrina (${gift.name})`
          : `+${senderXp} XP · Regalo enviado (${gift.name})`
      );
    }

    if (isSelfPurchase) {
      enqueueCelebration({
        id: `gift-self-${txResult.giftLogId || gift.id}-${Date.now()}`,
        mode: 'gift',
        senderName: profile.gamerTag,
        gift,
        itemName: gift.name,
        isVip: isVipGift,
        rarityLabel: isVipGift ? 'Regalo VIP Premium' : 'Regalo Táctico',
        requireTapToOpen: false,
        customHeadline: `¡${gift.name} agregado a tu Vitrina!`,
        subtitle:
          isFounderAccount && gift.coinCost > 0
            ? 'Exhibido en tu Refugio · Acceso libre Fundador.'
            : 'Exhibido en tu Vitrina del Refugio.',
        ctaLabel: '¡Genial!',
      });
    } else {
      triggerMeritTrack('best_friend');
    }

    if (!isSelfPurchase && visitedPlayer && visitedPlayer.id === target.id) {
      fetchUserGiftLogsSummary(target.id, {}, { includeUnitDetails: false })
        .then((summary) => setVisitedReceivedGifts(summary.receivedGifts))
        .catch(() => {});
    }

    const payNote =
      isFounderAccount && gift.coinCost > 0
        ? ' (acceso libre Fundador)'
        : usesLinkCoins && finalCoinCost > 0
        ? hasVipDiscount
          ? ` (-${finalCoinCost.toLocaleString('es-ES')} LC · -20% VIP)`
          : ` (-${finalCoinCost.toLocaleString('es-ES')} LC)`
        : ' (GRATIS)';

    const xpSummaryNote =
      !isSelfPurchase && !isFreeGift && receiverXp > 0 && isSupabaseUuid(target.id)
        ? ` · +${senderXp} XP para ti y +${receiverXp} XP para ${target.gamerTag}`
        : ` · +${senderXp} XP`;

    return {
      ok: true,
      message: isSelfPurchase
        ? `Compraste y exhibiste ${gift.name} en tu Vitrina del Refugio${payNote}${xpSummaryNote}.`
        : `Enviaste ${gift.name} a ${target.gamerTag}${payNote}${xpSummaryNote}.`,
    };
  };

  const handleTransferLinkCoinsToPlayer = async (
    recipient: OtherPlayerProfile,
    amount: number
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) return { ok: false, message: 'Sesión no disponible.' };
    if (recipient.id === profile.id) {
      return {
        ok: false,
        message: 'No puedes enviarte Link Coins a ti mismo.',
      };
    }
    if (mutuallyBlockedIds.includes(recipient.id)) {
      return {
        ok: false,
        message: 'No puedes enviar Link Coins a un jugador bloqueado.',
      };
    }

    const cleanAmount = Math.max(0, Math.floor(Number(amount) || 0));
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      return {
        ok: false,
        message: 'Ingresa una cantidad válida mayor a 0 Link Coins.',
      };
    }

    if (!isFounderAccount && profile.linkCoins < cleanAmount) {
      return {
        ok: false,
        message: `Saldo insuficiente. Te faltan ${(
          cleanAmount - profile.linkCoins
        ).toLocaleString('es-ES')} Link Coins.`,
      };
    }

    const res = await sendLcOrGiftViaRpc({
      recipientId: recipient.id,
      amount: cleanAmount,
      isFounder: isFounderAccount,
    });

    if (!res.ok) {
      return {
        ok: false,
        message: res.errorMessage || 'No se pudo completar la transferencia.',
      };
    }

    if (!isFounderAccount) {
      const nextCoins =
        typeof res.updatedBalance === 'number'
          ? res.updatedBalance
          : Math.max(0, profile.linkCoins - cleanAmount);
      handleUpdateProfile({
        ...profile,
        linkCoins: nextCoins,
      });
    }

    fetchWalletTransactions(profile.id, socialSnapshot.playersById)
      .then(setWalletTransactions)
      .catch(() => {});

    if (recipient.id !== profile.id && !res.handledByAtomicRpc) {
      sendNotificationToRecipientsInSupabase({
        recipientIds: [recipient.id],
        senderId: profile.id,
        type: 'coins',
        title: `${profile.gamerTag} te envió Link Coins`,
        message: `Recibiste +${cleanAmount.toLocaleString(
          'es-ES'
        )} Link Coins de ${profile.gamerTag}.`,
      }).catch(() => {});
    }

    return {
      ok: true,
      message: isFounderAccount
        ? `Enviaste +${cleanAmount.toLocaleString('es-ES')} Link Coins a ${
            recipient.gamerTag
          } sin descuento de saldo (Fundador).`
        : `Enviaste ${cleanAmount.toLocaleString('es-ES')} Link Coins a ${
            recipient.gamerTag
          }.`,
    };
  };

  const handleGrantLinkCoins = async (
    recipient: OtherPlayerProfile,
    amount: number,
    note: string
  ) => {
    if (!profile || !isFounderAccount || amount <= 0) return;
    const cleanAmount = Math.floor(amount);

    setPlayerCoinExtras((prev) => ({
      ...prev,
      [recipient.id]: (prev[recipient.id] ?? 0) + cleanAmount,
    }));

    const record: CoinTransferRecord = {
      id: `tx-${Date.now()}`,
      recipientId: recipient.id,
      recipientTag: recipient.gamerTag,
      amount: cleanAmount,
      note: note || 'Transferencia directa de Fundador',
      grantedBy: profile.gamerTag,
      createdAtLabel: nowTimeLabel(),
    };
    setCoinTransfers((prev) => [record, ...prev]);

    if (isSupabaseUuid(recipient.id)) {
      const res = await sendLcOrGiftViaRpc({
        recipientId: recipient.id,
        amount: cleanAmount,
        isFounder: true,
        note: note || 'Transferencia directa de Fundador',
      });

      fetchWalletTransactions(profile.id, socialSnapshot.playersById)
        .then(setWalletTransactions)
        .catch(() => {});

      if (recipient.id !== profile.id && !res.handledByAtomicRpc) {
        sendNotificationToRecipientsInSupabase({
          recipientIds: [recipient.id],
          senderId: profile.id,
          type: 'coins',
          title: `+${cleanAmount.toLocaleString('es-ES')} Link Coins acreditados`,
          message: `${FOUNDER_GAMER_TAG} acreditó +${cleanAmount.toLocaleString(
            'es-ES'
          )} Link Coins en tu monedero${note ? ` (${note})` : ''}.`,
        }).catch(() => {});
      }

      if (res.ok) {
        enqueueCelebration({
          id: `lc-grant-${record.id}`,
          mode: 'linkcoin_gift',
          direction: 'sent',
          amount: cleanAmount,
          counterpartyName: recipient.gamerTag,
          note: note || undefined,
          isFounderExempt: true,
        });
      }
    }
  };

  const applyFounderVipTargetState = (
    targetId: string,
    nextExpiry: string
  ) => {
    setSocialSnapshot((prev) => {
      const existing = prev.playersById[targetId];
      if (!existing) return prev;
      return {
        ...prev,
        playersById: {
          ...prev.playersById,
          [targetId]: {
            ...existing,
            isVip: true,
            vipExpiresAt: nextExpiry,
          },
        },
      };
    });
    setVisitedPlayer((prev) =>
      prev && prev.id === targetId
        ? { ...prev, isVip: true, vipExpiresAt: nextExpiry }
        : prev
    );
  };

  const handleActivatePaidVip = async (
    target: OtherPlayerProfile
  ): Promise<{ ok: boolean; message: string; vipExpiresAt?: string }> => {
    if (
      !profile ||
      !isFounderAccount ||
      target.isFounder ||
      target.id === profile.id
    ) {
      return {
        ok: false,
        message: 'Acción disponible exclusivamente para el Director Fundador.',
      };
    }

    const res = await activatePaidVipViaRpc(target.id);
    if (res.ok) {
      const nextExpiry =
        res.vipExpiresAt ??
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      applyFounderVipTargetState(target.id, nextExpiry);
      const expiryLabel = new Date(nextExpiry).toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      sendNotificationToRecipientsInSupabase({
        recipientIds: [target.id],
        senderId: profile.id,
        type: 'vip_paid',
        title: 'Suscripción VIP activada por 1 mes',
        message: `Tu Suscripción VIP pagada ($10/mes) fue activada hasta el ${expiryLabel}. Ya tienes activo tu marco VIP animado y distintivo dorado.`,
      }).catch(() => {});
      showXpFeedback(res.message);
    }
    return res;
  };

  const handleGrantFounderVip = async (
    target: OtherPlayerProfile
  ): Promise<{ ok: boolean; message: string; vipExpiresAt?: string }> => {
    if (
      !profile ||
      !isFounderAccount ||
      target.isFounder ||
      target.id === profile.id
    ) {
      return {
        ok: false,
        message: 'Acción disponible exclusivamente para el Director Fundador.',
      };
    }

    const res = await grantFounderVipViaRpc(target.id);
    if (res.ok) {
      const nextExpiry =
        res.vipExpiresAt ??
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      applyFounderVipTargetState(target.id, nextExpiry);
      const expiryLabel = new Date(nextExpiry).toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      sendNotificationToRecipientsInSupabase({
        recipientIds: [target.id],
        senderId: profile.id,
        type: 'vip_gift',
        title: `¡${FOUNDER_GAMER_TAG} te regaló 30 días VIP!`,
        message: `El Director Fundador te obsequió 30 días de membresía VIP (activo hasta el ${expiryLabel}).`,
      }).catch(() => {});
      showXpFeedback(res.message);
    }
    return res;
  };

  const applyFounderVipUpdatedState = (
    targetId: string,
    isVip: boolean,
    vipExpiresAt: string | null
  ) => {
    const active = isVipActive(isVip, vipExpiresAt, false);
    setSocialSnapshot((prev) => {
      const existing = prev.playersById[targetId];
      if (!existing) return prev;
      return {
        ...prev,
        playersById: {
          ...prev.playersById,
          [targetId]: {
            ...existing,
            isVip: active,
            vipExpiresAt,
          },
        },
      };
    });
    setVisitedPlayer((prev) =>
      prev && prev.id === targetId
        ? { ...prev, isVip: active, vipExpiresAt }
        : prev
    );
  };

  const applyFounderBanUpdatedState = (
    targetId: string,
    isBanned: boolean,
    banReason: string | null,
    bannedAt: string | null
  ) => {
    setSocialSnapshot((prev) => {
      const existing = prev.playersById[targetId];
      if (!existing) return prev;
      return {
        ...prev,
        playersById: {
          ...prev.playersById,
          [targetId]: {
            ...existing,
            isBanned,
            banReason,
            bannedAt,
          },
        },
      };
    });
    setVisitedPlayer((prev) =>
      prev && prev.id === targetId
        ? { ...prev, isBanned, banReason, bannedAt }
        : prev
    );
  };

  const handleVisitedFounderSetVip = async (
    target: OtherPlayerProfile,
    payload: {
      enabled: boolean;
      durationDays: number;
      source: FounderVipSource;
      note?: string;
    }
  ): Promise<{ ok: boolean; message: string; vipExpiresAt?: string | null }> => {
    if (!profile || !isFounderAccount || target.isFounder) {
      return {
        ok: false,
        message: 'Acción disponible exclusivamente para el Director Fundador.',
      };
    }

    const res = await founderSetVip({
      targetUserId: target.id,
      enabled: payload.enabled,
      durationDays: payload.durationDays,
      source: payload.source,
      note: payload.note,
    });

    if (res.ok) {
      const nextExpiry = payload.enabled ? res.vipExpiresAt ?? null : null;
      applyFounderVipUpdatedState(target.id, payload.enabled, nextExpiry);
      sendNotificationToRecipientsInSupabase({
        recipientIds: [target.id],
        senderId: profile.id,
        type: payload.enabled
          ? payload.source === 'paid_manual'
            ? 'vip_paid'
            : 'vip_gift'
          : 'vip_paid',
        title: payload.enabled
          ? payload.source === 'paid_manual'
            ? 'Suscripción VIP activada'
            : `¡${FOUNDER_GAMER_TAG} activó tu VIP (1 mes)!`
          : 'Suscripción VIP desactivada',
        message: payload.enabled
          ? `Tu membresía VIP está activa${
              nextExpiry
                ? ` hasta el ${new Date(nextExpiry).toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}`
                : ''
            }${payload.note ? ` (${payload.note})` : ''}.`
          : 'El Director Fundador desactivó tu estado de suscripción VIP.',
      }).catch(() => {});
      showXpFeedback(res.message);
    }
    return res;
  };

  const refreshModerationFeedNow = async () => {
    const rows = await fetchModerationFeed(8);
    setModerationFeed(rows);
  };

  useEffect(() => {
    if (!profile?.id) return;
    refreshModerationFeedNow().catch(() => {});
  }, [profile?.id]);

  const handleVisitedFounderSetBan = async (
    target: OtherPlayerProfile,
    payload: { banned: boolean; reason?: string }
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile || !isFounderAccount || target.isFounder) {
      return {
        ok: false,
        message: 'Acción disponible exclusivamente para el Director Fundador.',
      };
    }

    const res = await founderSetBan({
      targetUserId: target.id,
      targetHandle: target.gamerTag,
      banned: payload.banned,
      reason: payload.reason,
    });

    if (res.ok) {
      applyFounderBanUpdatedState(
        target.id,
        payload.banned,
        payload.banned ? res.banReason ?? payload.reason ?? null : null,
        payload.banned ? res.bannedAt ?? new Date().toISOString() : null
      );
      if (payload.banned) {
        refreshModerationFeedNow().catch(() => {});
      }
      showXpFeedback(res.message);
    }
    return res;
  };

  const refreshPurchaseRequestsNow = async () => {
    const currentUser = profileRef.current;
    if (!currentUser) return;
    const founderUser = isStrictFounderAccount(currentUser);
    const snapshot = founderUser
      ? await fetchFounderPurchaseRequestsSnapshot(currentUser)
      : {
          requests: await fetchOwnPurchaseRequests(currentUser.id),
          pendingCount: 0,
        };
    const list = snapshot.requests;
    for (const req of list) {
      if (req.userId === currentUser.id) {
        purchaseStatusMapRef.current.set(req.id, req.status);
      }
    }
    setPurchaseRequests(list);
    if (founderUser) {
      setFounderPendingPurchaseCount(snapshot.pendingCount);
    }
  };

  const handleSubmitPurchaseRequest = async (input: {
    requestType: 'link_coins' | 'vip';
    packageId: string;
    packageName: string;
    coinsAmount: number;
    usdAmount: number;
    paymentMethod: 'paypal' | 'binance_pay';
    paymentMethodLabel?: string;
    receiptUrl: string;
  }): Promise<PurchaseRequestRecord> => {
    if (!profile) {
      throw new Error('Inicia sesión para enviar tu comprobante.');
    }
    const created = await createPurchaseRequestInSupabase({
      ...input,
      currentUser: profile,
      playersById: socialSnapshot.playersById,
    });
    purchaseStatusMapRef.current.set(created.id, created.status);
    setPurchaseRequests((prev) => [
      created,
      ...prev.filter((r) => r.id !== created.id),
    ]);
    fetchDirectMessagesForUser(profile, socialSnapshot.playersById)
      .then((dmMap) => {
        setPrivateChats((prev) => {
          const merged = mergeDirectMessageMaps(prev, dmMap);
          if (Object.keys(merged).length > 0) {
            writeCachedDirectMessages(profile.id, merged);
          }
          return merged;
        });
      })
      .catch(() => {});
    const methodLabel =
      input.paymentMethodLabel?.trim() ||
      (input.paymentMethod === 'binance_pay' ? 'Binance Pay' : 'PayPal');
    const requestTitle =
      input.requestType === 'vip'
        ? 'Solicitud de Suscripción VIP recibida'
        : `Solicitud de +${input.coinsAmount.toLocaleString('es-ES')} Link Coins recibida`;
    enqueueUserConfirmNotification(profile.id, {
      id: `confirm-purchase-${created.id}`,
      subtype: 'purchase_status',
      title: requestTitle,
      preview: `Recibimos tu comprobante (${input.packageName} · $${input.usdAmount.toFixed(
        2
      )} USD vía ${methodLabel}).\n${FOUNDER_ACTIVATION_SCHEDULE_NOTICE}`,
    });
    showXpFeedback(
      'Comprobante enviado al Director Fundador (Eddyboom28). Estado: Pendiente.',
      true
    );
    return created;
  };

  const handleApprovePurchaseRequest = async (
    req: PurchaseRequestRecord
  ): Promise<{ ok: boolean; message: string }> => {
    const res = await approvePurchaseRequest(req, profile);
    if (res.ok) {
      let nextListSnapshot: PurchaseRequestRecord[] = [];
      setPurchaseRequests((prev) => {
        const next = prev.map((item) =>
          item.id === req.id ? { ...item, status: 'aprobado' as const } : item
        );
        nextListSnapshot = next;
        setFounderPendingPurchaseCount(
          next.filter((r) => r.status === 'pendiente').length
        );
        return next;
      });
      await refreshPurchaseRequestsNow();
      refreshSupabaseSocialNow().catch(() => {});
      if (profile) {
        fetchWalletTransactions(profile.id, socialSnapshot.playersById)
          .then(setWalletTransactions)
          .catch(() => {});
        if (req.userId === profile.id) {
          reconcileApprovedBundleVouchersForUser(
            profile.id,
            nextListSnapshot.length > 0 ? nextListSnapshot : [req]
          )
            .then(setWalletBundleVouchers)
            .catch(() => {
              setWalletBundleVouchers(getUserBundleVouchers(profile.id));
            });
          fetchWheelStateAndPrizes(profile.id)
            .then((w) => {
              setWheelPrizes(w.prizes);
              setWheelState(w.state);
            })
            .catch(() => {});
        }
      }
      showXpFeedback(res.message, true);
      if (
        profile &&
        req.requestType === 'link_coins' &&
        req.userId === profile.id &&
        req.coinsAmount > 0 &&
        !celebratedPurchaseIdsRef.current.has(req.id)
      ) {
        celebratedPurchaseIdsRef.current.add(req.id);
        enqueueCelebration({
          id: `lc-purchase-${req.id}`,
          mode: 'spin',
          prizeType: 'lc',
          amount: req.coinsAmount,
          prizeLabel: `+${req.coinsAmount.toLocaleString('es-ES')} Link Coins`,
          ctaLabel: '¡Genial!',
        });
      }
    } else {
      showXpFeedback(res.message);
    }
    return res;
  };

  const handleMarkPurchasePending = async (
    req: PurchaseRequestRecord
  ): Promise<{ ok: boolean; message: string }> => {
    const res = await markPurchaseRequestPendingAsFounder(req, profile);
    if (res.ok) {
      setPurchaseRequests((prev) => {
        const next = prev.map((item) =>
          item.id === req.id ? { ...item, status: 'pendiente' as const } : item
        );
        setFounderPendingPurchaseCount(
          next.filter((r) => r.status === 'pendiente').length
        );
        return next;
      });
      await refreshPurchaseRequestsNow();
      showXpFeedback(res.message);
    } else {
      showXpFeedback(res.message);
    }
    return res;
  };

  const handleCancelPurchaseRequest = async (
    req: PurchaseRequestRecord
  ): Promise<{ ok: boolean; message: string }> => {
    const res = await cancelPurchaseRequestAsFounder(req, profile);
    if (res.ok) {
      setPurchaseRequests((prev) => {
        const next = prev.map((item) =>
          item.id === req.id ? { ...item, status: 'cancelado' as const } : item
        );
        setFounderPendingPurchaseCount(
          next.filter((r) => r.status === 'pendiente').length
        );
        return next;
      });
      await refreshPurchaseRequestsNow();
      showXpFeedback(res.message);
    } else {
      showXpFeedback(res.message);
    }
    return res;
  };

  const handleDeletePurchaseRequest = async (
    req: PurchaseRequestRecord
  ): Promise<{ ok: boolean; message: string }> => {
    if (!isFounderAccount) {
      return {
        ok: false,
        message: 'Acción disponible exclusivamente para el Director Fundador.',
      };
    }
    const res = await deletePurchaseRequestAsFounder(req, profile);
    if (res.ok) {
      setPurchaseRequests((prev) => {
        const next = prev.filter((r) => r.id !== req.id);
        setFounderPendingPurchaseCount(
          next.filter((r) => r.status === 'pendiente').length
        );
        return next;
      });
      await refreshPurchaseRequestsNow();
      showXpFeedback(res.message);
    } else {
      showXpFeedback(res.message);
    }
    return res;
  };

  const refreshCreatorVideosNow = async () => {
    setCreatorVideosLoading(true);
    const res = await fetchCreatorVideosFromSupabase(
      socialSnapshot.playersById,
      profile?.id
    );
    if (res.ok) {
      setCreatorVideos(res.videos);
      setCreatorVideosError('');
    } else if (res.errorMessage) {
      setCreatorVideosError(res.errorMessage);
    }
    setCreatorVideosLoading(false);
  };

  const handleCreateCreatorVideo = async (input: {
    title: string;
    description: string;
    sourceType: CreatorVideoSourceType;
    videoFile?: File | null;
    videoLink?: string;
  }): Promise<{ ok: boolean; errorMessage?: string }> => {
    if (!profile) {
      return { ok: false, errorMessage: 'Debes iniciar sesión primero.' };
    }
    const res = await createCreatorVideoInSupabase({
      profile,
      title: input.title,
      description: input.description,
      sourceType: input.sourceType,
      videoFile: input.videoFile,
      videoLink: input.videoLink,
    });
    if (res.ok && res.video) {
      setCreatorVideos((prev) =>
        prev.some((v) => v.id === res.video!.id) ? prev : [res.video!, ...prev]
      );
      showXpFeedback('¡Video publicado en Zona Creadores!');
      refreshCreatorVideosNow().catch(() => {});
      triggerMeritTrack('creators');
    }
    return { ok: res.ok, errorMessage: res.errorMessage };
  };

  const handleToggleCreatorVideoSupport = async (
    video: CreatorVideoRecord
  ) => {
    if (!profile) return;
    const optimisticNext = !video.supportedByCurrentUser;
    const optimisticCount = Math.max(
      0,
      video.supportsCount + (optimisticNext ? 1 : -1)
    );
    setCreatorVideos((prev) =>
      prev.map((item) =>
        item.id === video.id
          ? {
              ...item,
              supportedByCurrentUser: optimisticNext,
              supportsCount: optimisticCount,
            }
          : item
      )
    );
    const res = await toggleCreatorVideoSupportInSupabase({
      video,
      currentUserId: profile.id,
    });
    setCreatorVideos((prev) =>
      prev.map((item) =>
        item.id === video.id
          ? {
              ...item,
              supportedByCurrentUser: res.nextSupported,
              supportsCount: res.nextCount,
            }
          : item
      )
    );
  };

  const handleDeleteCreatorVideo = async (
    video: CreatorVideoRecord
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Sesión no disponible.' };
    }
    const res = await deleteCreatorVideoInSupabase({
      video,
      currentUser: profile,
    });
    if (res.ok) {
      setCreatorVideos((prev) => prev.filter((item) => item.id !== video.id));
      showXpFeedback(res.message);
    } else {
      showXpFeedback(res.message);
    }
    return res;
  };

  const refreshCreatorEventsNow = async (
    preservedEvent?: CreatorEventRecord
  ) => {
    setCreatorEventsLoading(true);
    const res = await fetchCreatorEventsFromSupabase(
      socialSnapshot.playersById,
      profile
    );
    if (res.ok) {
      setCreatorEvents(() => {
        if (!preservedEvent) return res.events;
        const idx = res.events.findIndex((e) => e.id === preservedEvent.id);
        if (idx === -1) {
          return [preservedEvent, ...res.events];
        }
        const existing = res.events[idx];
        const merged = {
          ...existing,
          status:
            preservedEvent.status === 'draft' &&
            existing.status === 'pending_review'
              ? 'draft'
              : existing.status,
        };
        return res.events.map((e, i) => (i === idx ? merged : e));
      });
      setCreatorEventsLoadedOnce(true);
      setCreatorEventsError('');
    } else if (res.errorMessage) {
      setCreatorEventsError(res.errorMessage);
    }
    setCreatorEventsLoading(false);
  };

  const refreshPendingCreatorRequestsNow = async (
    targetFounder: UserProfile | null = profileRef.current
  ) => {
    if (!isStrictFounderAccount(targetFounder)) return;
    setPendingCreatorRequestsLoading(true);
    try {
      const res = await fetchPendingCreatorRequestsForFounder(targetFounder);
      if (res.ok) {
        setPendingCreatorRequests(
          res.requests.filter(
            (r) =>
              r.creatorStatus === 'pending' || r.creatorStatus === 'in_review'
          )
        );
      }
    } finally {
      setPendingCreatorRequestsLoading(false);
    }
  };

  useEffect(() => {
    if (activeNav === 'creadores' && isFounderAccount && profile) {
      refreshPendingCreatorRequestsNow(profile).catch(() => {});
    }
  }, [activeNav, isFounderAccount, profile?.id]);

  const handleSubmitCreatorRequest = async (input: {
    creatorPlatform: CreatorMainPlatform;
    channelUrl: string;
    contactBackupInput?: string;
    whatsappInput?: string;
    creatorDisplayName?: string;
    creatorBio: string;
  }): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Debes iniciar sesión primero.' };
    }
    const resolvedDisplayName = (
      input.creatorDisplayName?.trim() ||
      profile.creatorDisplayName?.trim() ||
      profile.gamerTag
    ).slice(0, 60);
    const res = await submitCreatorVerificationRequestInSupabase(profile, {
      ...input,
      creatorDisplayName: resolvedDisplayName,
    });
    if (res.ok) {
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              creatorStatus: res.creatorStatus ?? 'pending',
              creatorPlatform: res.creatorPlatform ?? input.creatorPlatform,
              creatorDisplayName:
                res.creatorDisplayName ?? resolvedDisplayName,
              creatorChannelUrl:
                res.creatorChannelUrl ??
                sanitizeCreatorPlatformUrl(
                  input.creatorPlatform,
                  input.channelUrl
                ),
              creatorBio: res.creatorBio ?? input.creatorBio.trim().slice(0, 140),
              creatorRequestedAt:
                res.creatorRequestedAt ?? new Date().toISOString(),
              tiktokUrl: res.tiktokUrl ?? prev.tiktokUrl,
              facebookUrl: res.facebookUrl ?? prev.facebookUrl,
              whatsappUrl: res.whatsappUrl ?? prev.whatsappUrl,
            }
          : prev
      );
      const founderId = await resolveFounderUserId(socialSnapshot.playersById);
      if (founderId && founderId !== profile.id) {
        sendNotificationToRecipientsInSupabase({
          recipientIds: [founderId],
          senderId: profile.id,
          type: 'creator_request',
          title: `Solicitud de Creador (${input.creatorPlatform})`,
          message: `${profile.gamerTag} (${resolvedDisplayName}) solicitó activación como Creador de Contenido.`,
        }).catch(() => {});
      }
      enqueueUserConfirmNotification(profile.id, {
        id: `confirm-creator-req-${Date.now()}`,
        subtype: 'creator_status',
        title: 'Solicitud de Creador de Contenido recibida',
        preview: `Tu solicitud (${resolvedDisplayName} · ${
          input.creatorPlatform
        }) quedó en revisión por ${FOUNDER_GAMER_TAG}.\n${FOUNDER_ACTIVATION_SCHEDULE_NOTICE}`,
      });
      showXpFeedback(
        '¡Solicitud enviada! Quedó en revisión por el equipo fundador.'
      );
    }
    return { ok: res.ok, message: res.message };
  };

  const handleUpdateSocialLinksInCreatorZone = async (input: {
    whatsappInput: string;
    tiktokInput: string;
    facebookInput: string;
  }): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Debes iniciar sesión primero.' };
    }
    const res = await updateSocialLinksInSupabase({
      profile,
      whatsappInput: input.whatsappInput,
      tiktokInput: input.tiktokInput,
      facebookInput: input.facebookInput,
    });
    if (res.ok) {
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              whatsappUrl: res.whatsappUrl,
              tiktokUrl: res.tiktokUrl,
              facebookUrl: res.facebookUrl,
            }
          : prev
      );
      showXpFeedback(res.message);
    }
    return { ok: res.ok, message: res.message };
  };

  const handleReviewPendingCreatorRequestInZone = async (
    account: FounderCreatorAccountRecord,
    decision: 'approved' | 'rejected',
    activationOrigin?: CreatorActivationOrigin
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile || !isStrictFounderAccount(profile)) {
      return {
        ok: false,
        message:
          'Solo el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com) puede revisar solicitudes.',
      };
    }

    const origin: CreatorActivationOrigin =
      activationOrigin ?? 'verified_payment';
    const originLabel = CREATOR_ACTIVATION_ORIGIN_LABELS[origin];

    const res = await reviewCreatorRequestAsFounder({
      targetUserId: account.id,
      decision,
      currentUser: profile,
      activationOrigin: decision === 'approved' ? origin : undefined,
    });

    if (res.ok) {
      const nextApproved = decision === 'approved';
      setPendingCreatorRequests((prev) =>
        prev.filter((item) => item.id !== account.id)
      );
      setSocialSnapshot((prev) => {
        const existing = prev.playersById[account.id];
        if (!existing) return prev;
        return {
          ...prev,
          playersById: {
            ...prev.playersById,
            [account.id]: {
              ...existing,
              isCreator: nextApproved,
              isVerifiedCreator: nextApproved,
              creatorStatus: decision,
            },
          },
        };
      });

      if (account.id !== profile.id) {
        sendNotificationToRecipientsInSupabase({
          recipientIds: [account.id],
          senderId: profile.id,
          type: 'creator_status',
          title: nextApproved
            ? '¡Solicitud de Creador aprobada!'
            : 'Solicitud de Creador rechazada',
          message: nextApproved
            ? `Eddyboom28 activó tu cuenta como Creador de Contenido en COD LINK (Origen: ${originLabel}). Ya tienes acceso completo para crear y gestionar eventos en Zona Creadores.`
            : 'Tu solicitud de Creador de Contenido fue rechazada en esta revisión. Puedes actualizar tus enlaces y volver a enviarla en Zona Creadores.',
        }).catch(() => {});
      }

      handleCreatorVerificationChanged().catch(() => {});
    }

    showXpFeedback(res.message);
    return res;
  };

  const handleSaveCreatorPayout = async (input: {
    paymentMethod: string;
    payoutInfo: string;
  }): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Debes iniciar sesión primero.' };
    }
    const res = await updateCreatorPayoutSettingsInSupabase({
      profile,
      paymentMethod: input.paymentMethod,
      payoutInfo: input.payoutInfo,
    });
    if (res.ok) {
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              creatorPaymentMethod:
                res.paymentMethod ?? input.paymentMethod.trim(),
              creatorPayoutInfo: res.payoutInfo ?? input.payoutInfo.trim(),
            }
          : prev
      );
      showXpFeedback(res.message);
      refreshCreatorEventsNow().catch(() => {});
    }
    return { ok: res.ok, message: res.message };
  };

  const buildOfficialEventFeedPayload = (
    ev: CreatorEventRecord,
    author: UserProfile
  ) => {
    const modalityLabel =
      ev.modality === 'internal' ? 'Interno / Solitario' : 'Por Escuadras';
    const durationLabel = `${ev.durationDays} días`;
    const rewardDetails = ev.rewardDetails || ev.prizeOrRules;
    const officialContent = [
      '🏆 EVENTO OFICIAL DE COMUNIDAD',
      `Título: ${ev.title}`,
      `Modalidad: ${modalityLabel}`,
      `Duración: ${durationLabel}`,
      `Inicio: ${ev.eventDateLabel}`,
      `Inscripción: ${ev.entryFee}`,
      `Premios: ${rewardDetails}`,
      `Reglas: ${ev.description}`,
    ].join('\n');

    return {
      profile: author,
      category: 'Anuncio' as PostCategory,
      matchSummary: '🏆 EVENTO OFICIAL DE COMUNIDAD',
      content: officialContent,
      imageUrl: ev.coverImageUrl,
      imageAlt: ev.coverImageUrl ? `Flyer oficial: ${ev.title}` : undefined,
      isPinned: false,
      eventMeta: {
        eventId: ev.id,
        title: ev.title,
        modalityLabel,
        durationLabel,
        startDateLabel: ev.eventDateLabel,
        rewardDetails,
        rulesSummary: ev.description,
        entryFee: ev.entryFee,
      },
    };
  };

  const hasFeedPostForEvent = (ev: CreatorEventRecord): boolean => {
    const cleanTitle = ev.title.trim().toLowerCase();
    return posts.some((p) => {
      if (!p.eventMeta) return false;
      if (p.eventMeta.eventId && p.eventMeta.eventId === ev.id) return true;
      return (
        p.authorId === ev.creatorId &&
        p.eventMeta.title.trim().toLowerCase() === cleanTitle
      );
    });
  };

  const handlePublishEventToFeed = async (
    ev: CreatorEventRecord
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Debes iniciar sesión primero.' };
    }
    if (!isCreatorEventApproved(ev)) {
      return {
        ok: false,
        message:
          'Solo los eventos aprobados pueden publicarse en el Feed Principal (Inicio).',
      };
    }
    if (hasFeedPostForEvent(ev)) {
      return {
        ok: true,
        message: 'Este evento ya está publicado en el Feed Principal (Inicio).',
      };
    }
    try {
      const savedFeedPost = await createPostInSupabase(
        buildOfficialEventFeedPayload(ev, profile)
      );
      setPosts((prev) =>
        prev.some((p) => p.id === savedFeedPost.id)
          ? prev
          : [savedFeedPost, ...prev]
      );
      showXpFeedback('¡Evento publicado en el Feed Principal (Inicio)!');
      return {
        ok: true,
        message: 'Evento publicado como tarjeta oficial en Inicio.',
      };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo publicar el evento en el feed.',
      };
    }
  };

  const handleCreateAutonomousEvent = async (input: {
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
  }): Promise<{
    ok: boolean;
    event?: CreatorEventRecord;
    errorMessage?: string;
    coverUploadError?: string;
  }> => {
    if (!profile) {
      return { ok: false, errorMessage: 'Debes iniciar sesión primero.' };
    }
    try {
      const res = await createAutonomousCreatorEventInSupabase({
        profile,
        eventType: input.eventType,
        modality: input.modality,
        durationDays: input.durationDays,
        title: input.title,
        description: input.description,
        prizeOrRules: input.prizeOrRules,
        entryFee: input.entryFee,
        coverImageFile: input.coverImageFile,
        maxParticipants: input.maxParticipants,
        eventDate: input.eventDate,
        publishPaymentRef: input.publishPaymentRef,
        creatorPaymentMethod: profile.creatorPaymentMethod,
        creatorPayoutInfo: profile.creatorPayoutInfo,
        saveAsDraft: input.saveAsDraft,
        publishToFeed: input.publishToFeed,
      });
      if (res.ok && res.event) {
        const createdEvent = res.event;
        setCreatorEvents((prev) =>
          prev.some((e) => e.id === createdEvent.id)
            ? prev
            : [createdEvent, ...prev]
        );
        setCreatorEventsLoadedOnce(true);

        const isDraft = Boolean(input.saveAsDraft);
        const isApproved = isCreatorEventApproved(createdEvent);
        const shouldPublishToFeed =
          !isDraft && isApproved && input.publishToFeed !== false;

        if (shouldPublishToFeed) {
          try {
            const savedFeedPost = await createPostInSupabase(
              buildOfficialEventFeedPayload(createdEvent, profile)
            );
            setPosts((prev) =>
              prev.some((p) => p.id === savedFeedPost.id)
                ? prev
                : [savedFeedPost, ...prev]
            );
          } catch {
            // Event creation succeeds even if automatic feed post fails gracefully
          }
        }

        const isFounder = isStrictFounderAccount(profile);
        if (isDraft) {
          showXpFeedback(
            res.coverUploadError
              ? 'Borrador guardado en Zona Creadores → Borradores (sin flyer). Puedes editarlo para subir otra imagen.'
              : 'Borrador guardado en Zona Creadores → Borradores.'
          );
        } else if (!isFounder) {
          const founderId = await resolveFounderUserId(
            socialSnapshot.playersById
          );
          if (founderId && founderId !== profile.id) {
            sendNotificationToRecipientsInSupabase({
              recipientIds: [founderId],
              senderId: profile.id,
              type: 'creator_request',
              title: `Nuevo evento en revisión ($${CREATOR_EVENT_FEE_USD} USD)`,
              message: `${profile.gamerTag} envió "${input.title}" (${input.durationDays} días) con ref. "${input.publishPaymentRef || 'sin ref'}".`,
            }).catch(() => {});
          }
          showXpFeedback(
            res.coverUploadError
              ? `Evento enviado a revisión, pero falló el flyer: ${res.coverUploadError}`
              : 'Evento enviado a revisión. Se mostrará en Inicio cuando Eddyboom28 lo apruebe.'
          );
        } else {
          showXpFeedback(
            res.coverUploadError
              ? `Evento aprobado, pero falló el flyer: ${res.coverUploadError}`
              : shouldPublishToFeed
              ? '¡Evento aprobado y publicado en Zona Creadores e Inicio!'
              : '¡Evento aprobado en Zona Creadores!'
          );
        }
        await refreshCreatorEventsNow(createdEvent);
        if (!isDraft) {
          triggerMeritTrack('creators');
        }
      }
      return {
        ok: res.ok,
        event: res.event,
        errorMessage: res.errorMessage,
        coverUploadError: res.coverUploadError,
      };
    } catch (err) {
      return {
        ok: false,
        errorMessage: formatSupabaseError(err),
      };
    }
  };

  const handleUpdateAutonomousEvent = async (input: {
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
  }): Promise<{
    ok: boolean;
    event?: CreatorEventRecord;
    errorMessage?: string;
    coverUploadError?: string;
  }> => {
    if (!profile) {
      return { ok: false, errorMessage: 'Debes iniciar sesión primero.' };
    }
    try {
      const res = await updateAutonomousCreatorEventInSupabase({
        profile,
        event: input.event,
        eventType: input.eventType,
        modality: input.modality,
        durationDays: input.durationDays,
        title: input.title,
        description: input.description,
        prizeOrRules: input.prizeOrRules,
        entryFee: input.entryFee,
        coverImageFile: input.coverImageFile,
        removeCoverImage: input.removeCoverImage,
        maxParticipants: input.maxParticipants,
        eventDate: input.eventDate,
        publishPaymentRef: input.publishPaymentRef,
        saveAsDraft: input.saveAsDraft,
        publishNow: input.publishNow,
        publishToFeed: input.publishToFeed,
      });
      if (res.ok) {
        const updatedEvent = res.event;
        if (updatedEvent) {
          setCreatorEvents((prev) =>
            prev.map((item) =>
              item.id === updatedEvent.id ? updatedEvent : item
            )
          );
          if (
            !input.saveAsDraft &&
            isCreatorEventApproved(updatedEvent) &&
            updatedEvent.publishedToFeed !== false &&
            !hasFeedPostForEvent(updatedEvent)
          ) {
            try {
              const savedFeedPost = await createPostInSupabase(
                buildOfficialEventFeedPayload(updatedEvent, profile)
              );
              setPosts((prev) =>
                prev.some((p) => p.id === savedFeedPost.id)
                  ? prev
                  : [savedFeedPost, ...prev]
              );
            } catch {
              // Event update succeeds even if feed post fails gracefully
            }
          }
        }
        await refreshCreatorEventsNow(updatedEvent);
        if (input.saveAsDraft) {
          showXpFeedback(
            res.coverUploadError
              ? 'Borrador guardado en Zona Creadores → Borradores (sin flyer). Puedes editarlo para subir otra imagen.'
              : 'Borrador actualizado en Zona Creadores → Borradores.'
          );
        } else if (updatedEvent && isCreatorEventApproved(updatedEvent)) {
          showXpFeedback(
            res.coverUploadError
              ? `Evento aprobado, pero falló el flyer: ${res.coverUploadError}`
              : '¡Evento aprobado y actualizado correctamente!'
          );
        } else {
          showXpFeedback(
            res.coverUploadError
              ? `Evento en revisión, pero falló el flyer: ${res.coverUploadError}`
              : 'Evento actualizado y enviado a revisión.'
          );
        }
      }
      return {
        ok: res.ok,
        event: res.event,
        errorMessage: res.errorMessage,
        coverUploadError: res.coverUploadError,
      };
    } catch (err) {
      return {
        ok: false,
        errorMessage: formatSupabaseError(err),
      };
    }
  };

  const handleConfirmEventParticipantPayment = async (
    ev: CreatorEventRecord,
    participant: CreatorEventParticipantRecord,
    paymentStatus: 'confirmed' | 'rejected'
  ): Promise<{ ok: boolean; message: string }> => {
    const res = await updateEventParticipantPaymentStatusInSupabase({
      event: ev,
      participant,
      paymentStatus,
      currentUser: profile,
    });
    if (res.ok) {
      setCreatorEvents((prev) =>
        prev.map((item) =>
          item.id === ev.id
            ? {
                ...item,
                participants: item.participants.map((p) =>
                  p.id === participant.id ? { ...p, paymentStatus } : p
                ),
              }
            : item
        )
      );
      if (profile && participant.userId !== profile.id) {
        sendNotificationToRecipientsInSupabase({
          recipientIds: [participant.userId],
          senderId: profile.id,
          type: 'creator_status',
          title:
            paymentStatus === 'confirmed'
              ? `Inscripción confirmada · ${ev.title}`
              : `Pago rechazado · ${ev.title}`,
          message:
            paymentStatus === 'confirmed'
              ? `${profile.gamerTag} confirmó tu pago e inscripción al evento "${ev.title}".`
              : `${profile.gamerTag} rechazó la referencia de pago enviada en "${ev.title}".`,
        }).catch(() => {});
      }
      refreshCreatorEventsNow().catch(() => {});
    }
    showXpFeedback(res.message);
    return res;
  };

  const handleToggleCloseCreatorEvent = async (
    ev: CreatorEventRecord,
    close: boolean
  ): Promise<{ ok: boolean; message: string }> => {
    const res = await setCreatorEventClosedInSupabase({
      event: ev,
      close,
      currentUser: profile,
    });
    if (res.ok) {
      setCreatorEvents((prev) =>
        prev.map((item) =>
          item.id === ev.id
            ? {
                ...item,
                status: close ? 'closed' : 'approved',
                isClosed: close,
              }
            : item
        )
      );
      await refreshCreatorEventsNow();
    }
    showXpFeedback(res.message);
    return res;
  };

  const handleModerateCreatorEvent = async (
    ev: CreatorEventRecord,
    nextStatus: 'approved' | 'pending_review' | 'rejected'
  ): Promise<{ ok: boolean; message: string }> => {
    const res = await updateCreatorEventStatusAsFounder({
      event: ev,
      nextStatus,
      currentUser: profile,
    });
    if (res.ok) {
      const approvedSnapshot: CreatorEventRecord = {
        ...ev,
        status: nextStatus,
        isClosed: false,
        publishFeePaid:
          nextStatus === 'approved' ? true : ev.publishFeePaid,
      };
      setCreatorEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? approvedSnapshot : item))
      );

      if (
        nextStatus === 'approved' &&
        ev.publishedToFeed !== false &&
        profile &&
        !hasFeedPostForEvent(ev)
      ) {
        try {
          const savedFeedPost = await createPostInSupabase(
            buildOfficialEventFeedPayload(approvedSnapshot, profile)
          );
          setPosts((prev) =>
            prev.some((p) => p.id === savedFeedPost.id)
              ? prev
              : [savedFeedPost, ...prev]
          );
        } catch {
          // Approval succeeds even if feed post auto-creation fails gracefully
        }
      }

      await refreshCreatorEventsNow(approvedSnapshot);

      if (profile && ev.creatorId && ev.creatorId !== profile.id) {
        sendNotificationToRecipientsInSupabase({
          recipientIds: [ev.creatorId],
          senderId: profile.id,
          type: 'creator_status',
          title:
            nextStatus === 'approved'
              ? `Evento aprobado · ${ev.title}`
              : nextStatus === 'pending_review'
              ? `Evento en revisión · ${ev.title}`
              : `Evento rechazado · ${ev.title}`,
          message:
            nextStatus === 'approved'
              ? `Tu evento "${ev.title}" fue aprobado por Eddyboom28 y ya es visible para la comunidad.`
              : nextStatus === 'pending_review'
              ? `Tu evento "${ev.title}" fue puesto en revisión por Eddyboom28.`
              : `Tu evento "${ev.title}" fue rechazado en moderación. Revisa los detalles con Eddyboom28.`,
        }).catch(() => {});
      }
    }
    showXpFeedback(res.message);
    return res;
  };

  const handleApproveCreatorEvent = (ev: CreatorEventRecord) =>
    handleModerateCreatorEvent(ev, 'approved');

  const handleRejectCreatorEvent = (ev: CreatorEventRecord) =>
    handleModerateCreatorEvent(ev, 'rejected');

  const handleDeleteCreatorEvent = async (
    ev: CreatorEventRecord
  ): Promise<{ ok: boolean; message: string }> => {
    const res = await deleteCreatorEventInSupabase({
      event: ev,
      currentUser: profile,
    });
    if (res.ok) {
      const cleanTitle = ev.title.trim().toLowerCase();
      setCreatorEvents((prev) => prev.filter((item) => item.id !== ev.id));
      setPosts((prev) =>
        prev.filter((p) => {
          if (!p.eventMeta) return true;
          if (p.eventMeta.eventId && p.eventMeta.eventId === ev.id) return false;
          if (
            p.authorId === ev.creatorId &&
            p.eventMeta.title.trim().toLowerCase() === cleanTitle
          ) {
            return false;
          }
          return true;
        })
      );
      await refreshCreatorEventsNow();
    }
    showXpFeedback(res.message);
    return res;
  };

  const handleToggleJoinCreatorEvent = async (
    ev: CreatorEventRecord,
    details?: { squadName?: string; paymentRef?: string }
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Inicia sesión para inscribirte.' };
    }
    const res = await toggleJoinCreatorEventInSupabase({
      event: ev,
      currentUser: profile,
      squadName: details?.squadName,
      paymentRef: details?.paymentRef,
    });
    if (res.ok) {
      setCreatorEvents((prev) =>
        prev.map((item) => {
          if (item.id !== ev.id) return item;
          const nextCount = Math.max(
            0,
            item.participantsCount + (res.isParticipating ? 1 : -1)
          );
          return {
            ...item,
            isParticipating: res.isParticipating,
            participantsCount: nextCount,
          };
        })
      );
      refreshCreatorEventsNow().catch(() => {});
    }
    showXpFeedback(res.message);
    return { ok: res.ok, message: res.message };
  };

  const handleCreatorVerificationChanged = async () => {
    await Promise.all([
      refreshSupabaseSocialNow().catch(() => {}),
      refreshCreatorVideosNow().catch(() => {}),
      refreshCreatorEventsNow().catch(() => {}),
      isStrictFounderAccount(profileRef.current)
        ? refreshPendingCreatorRequestsNow(profileRef.current).catch(() => {})
        : Promise.resolve(),
      restoreSupabaseSession()
        .then((freshProfile) => {
          if (freshProfile) {
            setProfile(freshProfile);
            if (
              !isStrictFounderAccount(freshProfile) &&
              (freshProfile.isCreator || freshProfile.isVerifiedCreator) &&
              freshProfile.creatorStatus === 'approved' &&
              freshProfile.hasSeenCreatorOnboarding !== true
            ) {
              setCreatorTutorialOpen(true);
            }
          }
        })
        .catch(() => {}),
    ]);
  };

  const handleToggleVisitedPlayerCreatorStatus = async (
    targetPlayer: OtherPlayerProfile,
    nextActive: boolean,
    activationOrigin?: CreatorActivationOrigin
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile || !isStrictFounderAccount(profile)) {
      return {
        ok: false,
        message: 'Solo el Director Fundador puede activar o desactivar creadores.',
      };
    }

    const origin: CreatorActivationOrigin =
      activationOrigin ?? 'verified_payment';
    const originLabel = CREATOR_ACTIVATION_ORIGIN_LABELS[origin];

    const res = await setUserVerifiedCreatorStatusAsFounder({
      targetUserId: targetPlayer.id,
      isVerified: nextActive,
      currentUser: profile,
      activationOrigin: nextActive ? origin : undefined,
    });

    if (res.ok) {
      const nextStatus = nextActive ? 'approved' : 'none';
      setSocialSnapshot((prev) => {
        const existing = prev.playersById[targetPlayer.id] ?? targetPlayer;
        return {
          ...prev,
          playersById: {
            ...prev.playersById,
            [targetPlayer.id]: {
              ...existing,
              isCreator: nextActive,
              isVerifiedCreator: nextActive,
              creatorStatus: nextStatus,
            },
          },
        };
      });
      setVisitedPlayer((prev) =>
        prev && prev.id === targetPlayer.id
          ? {
              ...prev,
              isCreator: nextActive,
              isVerifiedCreator: nextActive,
              creatorStatus: nextStatus,
            }
          : prev
      );

      if (targetPlayer.id !== profile.id) {
        sendNotificationToRecipientsInSupabase({
          recipientIds: [targetPlayer.id],
          senderId: profile.id,
          type: 'creator_status',
          title: nextActive
            ? 'Rol de Creador Verificado activado'
            : 'Rol de Creador desactivado',
          message: nextActive
            ? `Eddyboom28 activó tu rol de Creador de Contenido en COD LINK (Origen: ${originLabel}). Ya puedes publicar eventos y clips en Zona Creadores.`
            : 'Eddyboom28 desactivó tu rol de Creador de Contenido en COD LINK.',
        }).catch(() => {});
      }

      handleCreatorVerificationChanged().catch(() => {});
    }

    showXpFeedback(res.message);
    return res;
  };

  const handleOpenNotifications = (initialTab: NotificationPanelTab = 'todas') => {
    unlockTacticalAudio().catch(() => {});
    setNotificationsInitialTab(initialTab);
    setNotificationsOpen(true);
  };

  const handleMarkAllNotificationsRead = () => {
    const allIds = new Set<string>();
    setNotifications((prev) =>
      prev.map((n) => {
        allIds.add(n.id);
        return { ...n, read: true };
      })
    );
    for (const p of incomingPendingPlayers) {
      allIds.add(`notif-fr-${p.id}`);
    }
    const idList = Array.from(allIds);
    if (profile) {
      persistNotifAsRead(profile.id, idList);
      markAllNotificationsReadInSupabase(profile.id).catch(() => {});
      for (const nid of idList) {
        if (nid.startsWith('notif-db-')) {
          markNotificationReadInSupabase(nid).catch(() => {});
        }
      }
      const peersWithUnreadDms = Object.entries(privateChats)
        .filter(([, thread]) =>
          thread.some(
            (m) => !m.isOptimistic && m.senderId !== profile.id && !m.readAt
          )
        )
        .map(([peerId]) => peerId);
      for (const peerId of peersWithUnreadDms) {
        handleMarkDirectMessagesAsRead(peerId).catch(() => {});
      }
    }
  };

  const refreshSquadListsForCurrentUser = async () => {
    if (!profile) return;
    const [myList, allList] = await Promise.all([
      fetchMyTacticalSquads(profile.id, socialSnapshot.playersById),
      fetchAllTacticalSquads(profile.id, socialSnapshot.playersById),
    ]);
    const resolvedAll = allList.length > 0 ? allList : myList;
    setTacticalSquads(myList);
    setAllTacticalSquads(resolvedAll);
    const leaderSquadIds = resolvedAll
      .filter((s) => s.leaderId === profile.id)
      .map((s) => s.id);
    const reqList = await fetchSquadRequestsForUser(
      profile.id,
      socialSnapshot.playersById,
      leaderSquadIds
    );
    setSquadRequests(reqList);
  };

  const handleCreateTacticalSquad = async (input: {
    name: string;
    mode: string;
    maxMembers: number;
    joinMode?: SquadJoinMode;
    specialty: string;
    description?: string;
    coverImageUrl?: string;
    leaderName?: string;
  }): Promise<boolean> => {
    if (!profile) return false;
    setCreatingSquad(true);
    setCreateSquadError('');
    const res = await createTacticalSquadInSupabase({
      name: input.name,
      mode: input.mode,
      maxMembers: input.maxMembers,
      joinMode: input.joinMode,
      specialty: input.specialty,
      description: input.description,
      coverImageUrl: input.coverImageUrl,
      leaderName: input.leaderName,
      currentUser: profile,
    });
    setCreatingSquad(false);

    if (!res.ok || !res.squad) {
      const msg = res.errorMessage || 'No se pudo crear la escuadra.';
      setCreateSquadError(msg);
      showXpFeedback(msg);
      return false;
    }

    const created = res.squad;
    setTacticalSquads((prev) => [
      created,
      ...prev.filter((s) => s.id !== created.id),
    ]);
    setAllTacticalSquads((prev) => [
      created,
      ...prev.filter((s) => s.id !== created.id),
    ]);
    setSelectedSquadChannelId(created.id);
    setVisitedPlayer(null);
    setActiveNav('escuadra');
    showXpFeedback(
      `Escuadra "${created.name}" creada (1/${created.maxMembers} · ${created.mode || 'BR'}).`,
      true
    );
    triggerMeritTrack('squad_leader');
    refreshSquadListsForCurrentUser().catch(() => {});
    return true;
  };

  const handleUpdateTacticalSquad = async (input: {
    squad: TacticalSquad;
    name: string;
    mode: string;
    specialty: string;
    maxMembers: number;
    joinMode?: SquadJoinMode;
    description?: string;
    coverImageUrl?: string | null;
    newLeaderId?: string;
  }): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Sesión no disponible.' };
    }
    const res = await updateTacticalSquadInSupabase({
      ...input,
      currentUser: profile,
    });
    if (res.ok && res.squad) {
      const updated = res.squad;
      setTacticalSquads((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      setAllTacticalSquads((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      showXpFeedback(res.message, true);
    }
    return { ok: res.ok, message: res.message };
  };

  const emitSquadSystemNotice = async (
    squadId: string,
    event: 'join' | 'leave',
    memberName: string
  ) => {
    if (!profile || !squadId) return;
    const savedMsg = await sendSquadSystemMessageInSupabase({
      squadId,
      event,
      memberName,
      currentUser: profile,
      playersById: socialSnapshot.playersById,
    });
    const finalMsg =
      savedMsg ??
      createLocalSystemChatMessage({
        event,
        memberName,
        currentUser: profile,
      });
    setSquadChats((prev) => {
      const existing = prev[squadId] ?? [];
      if (existing.some((m) => m.id === finalMsg.id)) return prev;
      return {
        ...prev,
        [squadId]: [...existing, finalMsg],
      };
    });
  };

  const handleJoinTacticalSquad = async (
    squad: TacticalSquad
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Sesión no disponible.' };
    }
    const res = await joinTacticalSquadInSupabase({
      squad,
      currentUser: profile,
    });
    if (res.ok) {
      await emitSquadSystemNotice(squad.id, 'join', profile.gamerTag);
      await refreshSquadListsForCurrentUser();
      setSelectedSquadChannelId(squad.id);
      showXpFeedback(res.message, true);
    }
    return res;
  };

  const handleRequestJoinSquad = async (
    squad: TacticalSquad
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Sesión no disponible.' };
    }
    const res = await createSquadJoinRequestInSupabase({
      squad,
      currentUser: profile,
    });
    if (res.ok) {
      await refreshSquadListsForCurrentUser();
      showXpFeedback(res.message);
    }
    return { ok: res.ok, message: res.message };
  };

  const handleInviteFriendToSquad = async (
    squad: TacticalSquad,
    friend: OtherPlayerProfile
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Sesión no disponible.' };
    }
    const res = await inviteFriendToSquadInSupabase({
      squad,
      friend,
      currentUser: profile,
    });
    if (res.ok) {
      await emitSquadSystemNotice(squad.id, 'join', friend.gamerTag);
      await refreshSquadListsForCurrentUser();
      showXpFeedback(res.message);
    }
    return res;
  };

  const handleInvitePlayerToSquad = async (
    squad: TacticalSquad,
    targetPlayer: OtherPlayerProfile
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Sesión no disponible.' };
    }
    const res = await sendSquadInvitationInSupabase({
      squad,
      targetPlayer,
      currentUser: profile,
    });
    if (res.ok) {
      await refreshSquadListsForCurrentUser();
      showXpFeedback(res.message);
    }
    return { ok: res.ok, message: res.message };
  };

  const handleRespondSquadRequest = async (
    request: SquadRequestRecord,
    squad: TacticalSquad,
    decision: 'aceptada' | 'rechazada'
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Sesión no disponible.' };
    }
    const res = await respondToSquadRequestInSupabase({
      request,
      squad,
      decision,
      currentUser: profile,
    });
    if (res.ok) {
      if (decision === 'aceptada') {
        const joinerName =
          request.userId === profile.id
            ? profile.gamerTag
            : request.userProfile?.gamerTag ||
              socialSnapshot.playersById[request.userId]?.gamerTag ||
              'Operador';
        await emitSquadSystemNotice(squad.id, 'join', joinerName);
      }
      await refreshSquadListsForCurrentUser();
      if (decision === 'aceptada' && request.userId === profile.id) {
        setSelectedSquadChannelId(squad.id);
      }
      showXpFeedback(res.message, decision === 'aceptada');
    }
    return res;
  };

  const handleRemoveSquadMember = async (
    squad: TacticalSquad,
    targetUserId: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Sesión no disponible.' };
    }
    const targetMember = squad.members.find((m) => m.userId === targetUserId);
    const leaverName =
      targetUserId === profile.id
        ? profile.gamerTag
        : targetMember?.profile?.gamerTag ||
          socialSnapshot.playersById[targetUserId]?.gamerTag ||
          'Operador';
    const res = await removeSquadMemberInSupabase({
      squad,
      targetUserId,
      currentUserId: profile.id,
      isFounder: isFounderAccount,
    });
    if (res.ok) {
      await emitSquadSystemNotice(squad.id, 'leave', leaverName);
      await refreshSquadListsForCurrentUser();
      showXpFeedback(res.message);
    }
    return res;
  };

  const handleDissolveSquad = async (
    squad: TacticalSquad
  ): Promise<{ ok: boolean; message: string }> => {
    if (!profile) {
      return { ok: false, message: 'Sesión no disponible.' };
    }
    const res = await dissolveTacticalSquadInSupabase({
      squad,
      currentUserId: profile.id,
      isFounder: isFounderAccount,
    });
    if (res.ok) {
      setTacticalSquads((prev) => prev.filter((s) => s.id !== squad.id));
      setAllTacticalSquads((prev) => prev.filter((s) => s.id !== squad.id));
      if (selectedSquadChannelId === squad.id) {
        setSelectedSquadChannelId(null);
      }
      showXpFeedback(res.message);
    }
    return res;
  };

  const handleOpenTacticalSquadFromRefugio = (squadId: string) => {
    setSelectedSquadChannelId(squadId);
    setVisitedPlayer(null);
    setActiveNav('escuadra');
  };

  const handleMarkNotificationRead = (notifId: string) => {
    const targetNotif = notifications.find((n) => n.id === notifId);
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
    if (profile) {
      const idsToPersist = [notifId];
      if (targetNotif?.subtype === 'friend_request' && targetNotif.actorId) {
        idsToPersist.push(`notif-fr-${targetNotif.actorId}`);
      }
      persistNotifAsRead(profile.id, idsToPersist);
      if (targetNotif?.subtype === 'private_message' && targetNotif.actorId) {
        if (notifId.startsWith('notif-dm-')) {
          const dmMsgId = notifId.slice('notif-dm-'.length);
          const resolvedIso = new Date().toISOString();
          const peerThread = privateChats[targetNotif.actorId] ?? [];
          const hasRemainingUnread = peerThread.some(
            (m) =>
              !m.isOptimistic &&
              m.senderId !== profile.id &&
              !m.readAt &&
              m.id !== dmMsgId
          );
          setPrivateChats((prev) => {
            const list = prev[targetNotif.actorId];
            if (!list) return prev;
            let changed = false;
            const nextList = list.map((m) => {
              if (m.id === dmMsgId && !m.readAt) {
                changed = true;
                return { ...m, readAt: resolvedIso };
              }
              return m;
            });
            return changed ? { ...prev, [targetNotif.actorId]: nextList } : prev;
          });
          if (!hasRemainingUnread) {
            markDirectMessagesAsReadInSupabase(
              targetNotif.actorId,
              profile.id
            ).catch(() => {});
          }
        } else {
          handleMarkDirectMessagesAsRead(targetNotif.actorId).catch(() => {});
        }
      }
    }
    markNotificationReadInSupabase(notifId).catch(() => {});
  };

  const handleDeleteNotification = async (
    notif: NotificationItem
  ): Promise<{ ok: boolean; errorMessage?: string }> => {
    if (!profile) {
      return { ok: false, errorMessage: 'Sesión no disponible.' };
    }

    const prevIndex = notifications.findIndex((n) => n.id === notif.id);
    // Eliminación optimista solo en la bandeja de notificaciones
    setNotifications((prev) => prev.filter((n) => n.id !== notif.id));

    const res = await deleteNotificationInSupabase(notif.id, profile.id);
    if (!res.ok) {
      // Rollback si Supabase rechaza el DELETE
      setNotifications((prev) => {
        if (prev.some((n) => n.id === notif.id)) return prev;
        const copy = [...prev];
        if (prevIndex >= 0 && prevIndex <= copy.length) {
          copy.splice(prevIndex, 0, notif);
        } else {
          copy.unshift(notif);
        }
        return copy;
      });
      return {
        ok: false,
        errorMessage:
          res.errorMessage ||
          'No se pudo eliminar la notificación en Supabase. Se restauró en tu bandeja.',
      };
    }

    if (!notif.id.startsWith('notif-db-')) {
      dismissedNotifIdsRef.current.add(notif.id);
      saveDismissedNotificationIds(profile.id, dismissedNotifIdsRef.current);
      setDismissedNotifVersion((v) => v + 1);
    }

    const localConfirms = loadUserConfirmNotifications(profile.id);
    if (localConfirms.some((c) => c.id === notif.id)) {
      saveUserConfirmNotifications(
        profile.id,
        localConfirms.filter((c) => c.id !== notif.id)
      );
    }
    return { ok: true };
  };

  const handleClearAllNotifications = async (): Promise<{
    ok: boolean;
    errorMessage?: string;
  }> => {
    if (!profile) {
      return { ok: false, errorMessage: 'Sesión no disponible.' };
    }

    const prevSnapshot = notifications;
    const prevDismissed = new Set(dismissedNotifIdsRef.current);

    setNotifications([]);

    const res = await deleteAllNotificationsInSupabase(profile.id);
    if (!res.ok) {
      // Rollback completo si falla el DELETE masivo en Supabase
      setNotifications(prevSnapshot);
      dismissedNotifIdsRef.current = prevDismissed;
      return {
        ok: false,
        errorMessage:
          res.errorMessage ||
          'No se pudieron limpiar las notificaciones en Supabase. Se restauraron en tu bandeja.',
      };
    }

    let addedSynthetic = false;
    for (const item of prevSnapshot) {
      if (!item.id.startsWith('notif-db-')) {
        dismissedNotifIdsRef.current.add(item.id);
        addedSynthetic = true;
      }
    }
    for (const p of incomingPendingPlayers) {
      const frId = `notif-fr-${p.id}`;
      dismissedNotifIdsRef.current.add(frId);
      addedSynthetic = true;
    }
    if (addedSynthetic) {
      saveDismissedNotificationIds(profile.id, dismissedNotifIdsRef.current);
      setDismissedNotifVersion((v) => v + 1);
    }
    saveUserConfirmNotifications(profile.id, []);
    return { ok: true };
  };

  const handleAcceptNotificationRequest = (notif: NotificationItem) => {
    if (!profile) return;
    if (notif.subtype === 'squad_invite') {
      const targetSquadId = notif.targetSquadId || notif.targetChannelId;
      if (targetSquadId && isSupabaseUuid(targetSquadId)) {
        const knownSquad =
          allTacticalSquads.find((s) => s.id === targetSquadId) ??
          tacticalSquads.find((s) => s.id === targetSquadId);
        void (async () => {
          const res = await resolveSquadInviteFromNotificationInSupabase({
            squadId: targetSquadId,
            actorId: notif.actorId,
            actorName: notif.actorName,
            notifTitle: notif.title,
            decision: 'aceptada',
            currentUser: profile,
            knownSquad,
            playersById: socialSnapshot.playersById,
          });
          if (!res.ok) {
            showXpFeedback(res.message);
            return;
          }
          if (!res.alreadyMember && res.joinedUserName) {
            await emitSquadSystemNotice(res.squadId, 'join', res.joinedUserName);
          }
          await refreshSquadListsForCurrentUser();
          persistNotifAsRead(profile.id, [notif.id]);
          markNotificationReadInSupabase(notif.id, {
            title: res.isJoinRequestFromUser
              ? 'Solicitud aceptada'
              : 'Invitación aceptada',
          }).catch(() => {});
          setNotifications((prev) =>
            prev.map((n) =>
              n.id === notif.id
                ? {
                    ...n,
                    read: true,
                    requestStatus: 'accepted',
                    title: res.isJoinRequestFromUser
                      ? 'Solicitud aceptada'
                      : 'Invitación aceptada',
                    preview: res.message,
                  }
                : n
            )
          );
          if (!res.isJoinRequestFromUser) {
            setSelectedSquadChannelId(res.squadId);
          }
          showXpFeedback(res.message, true);
        })();
        return;
      }

      const channelId = targetSquadId ?? 'sq-byd';
      handleSendSquadMessage(
        channelId,
        `¡Acepté la invitación de ${notif.actorName}! Listo para desplegar con la escuadra.`
      ).catch(() => {});
      persistNotifAsRead(profile.id, [notif.id]);
      markNotificationReadInSupabase(notif.id, {
        title: 'Invitación aceptada',
      }).catch(() => {});
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === notif.id
            ? {
                ...n,
                read: true,
                requestStatus: 'accepted',
                title: 'Invitación aceptada',
              }
            : n
        )
      );
      return;
    }

    if (notif.subtype === 'friend_request') {
      handleAcceptFriendRequest(notif.actorId).catch(() => {});
    }

    const idsToMark = [notif.id];
    if (notif.subtype === 'friend_request') {
      idsToMark.push(`notif-fr-${notif.actorId}`);
    }
    persistNotifAsRead(profile.id, idsToMark);
    if (notif.subtype === 'friend_request') {
      markNotificationReadInSupabase(notif.id, {
        title: 'Solicitud aceptada',
      }).catch(() => {});
      markFriendRequestNotificationsReadInSupabase(
        profile.id,
        notif.actorId,
        'Solicitud aceptada'
      ).catch(() => {});
    } else {
      markNotificationReadInSupabase(notif.id).catch(() => {});
    }
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notif.id ||
        (notif.subtype === 'friend_request' &&
          n.subtype === 'friend_request' &&
          n.actorId === notif.actorId)
          ? {
              ...n,
              read: true,
              requestStatus: 'accepted',
              ...(notif.subtype === 'friend_request'
                ? {
                    title: 'Solicitud aceptada',
                    preview: `Ahora tú y ${n.actorName} son amigos en COD LINK.`,
                  }
                : {}),
            }
          : n
      )
    );
  };

  const handleRejectNotificationRequest = (notif: NotificationItem) => {
    if (notif.subtype === 'friend_request') {
      handleRemoveFriend(notif.actorId).catch(() => {});
    } else if (notif.subtype === 'squad_invite' && profile) {
      const targetSquadId = notif.targetSquadId || notif.targetChannelId;
      if (targetSquadId && isSupabaseUuid(targetSquadId)) {
        const knownSquad =
          allTacticalSquads.find((s) => s.id === targetSquadId) ??
          tacticalSquads.find((s) => s.id === targetSquadId);
        resolveSquadInviteFromNotificationInSupabase({
          squadId: targetSquadId,
          actorId: notif.actorId,
          actorName: notif.actorName,
          notifTitle: notif.title,
          decision: 'rechazada',
          currentUser: profile,
          knownSquad,
          playersById: socialSnapshot.playersById,
        })
          .then((res) => {
            if (res.ok) {
              showXpFeedback(res.message);
            }
            refreshSquadListsForCurrentUser().catch(() => {});
          })
          .catch(() => {});
      }
    }
    if (profile) {
      const idsToMark = [notif.id];
      if (notif.subtype === 'friend_request') {
        idsToMark.push(`notif-fr-${notif.actorId}`);
      }
      persistNotifAsRead(profile.id, idsToMark);
      if (notif.subtype === 'friend_request') {
        markNotificationReadInSupabase(notif.id, {
          title: 'Solicitud rechazada',
        }).catch(() => {});
        markFriendRequestNotificationsReadInSupabase(
          profile.id,
          notif.actorId,
          'Solicitud rechazada'
        ).catch(() => {});
      } else if (notif.subtype === 'squad_invite') {
        markNotificationReadInSupabase(notif.id, {
          title: 'Invitación rechazada',
        }).catch(() => {});
      } else {
        markNotificationReadInSupabase(notif.id).catch(() => {});
      }
    } else {
      markNotificationReadInSupabase(notif.id).catch(() => {});
    }
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notif.id ||
        (notif.subtype === 'friend_request' &&
          n.subtype === 'friend_request' &&
          n.actorId === notif.actorId)
          ? {
              ...n,
              read: true,
              requestStatus: 'rejected',
              ...(notif.subtype === 'friend_request'
                ? {
                    title: 'Solicitud rechazada',
                    preview: `Rechazaste la solicitud de amistad de ${n.actorName}.`,
                  }
                : notif.subtype === 'squad_invite'
                ? {
                    title: 'Invitación rechazada',
                  }
                : {}),
            }
          : n
      )
    );
  };

  const handleOpenPrivateChatFromNotif = (notif: NotificationItem) => {
    handleMarkNotificationRead(notif.id);
    setNotificationsOpen(false);
    if (mutuallyBlockedIds.includes(notif.actorId)) return;
    const target =
      socialSnapshot.playersById[notif.actorId] ??
      playersByIdRef.current[notif.actorId];
    if (target) {
      safeOpenPrivateChat(target);
      return;
    }
    if (notif.actorId && isSupabaseUuid(notif.actorId)) {
      const fallbackPlayer: OtherPlayerProfile = {
        id: notif.actorId,
        gamerTag: notif.actorName || 'Operador',
        codUid: '',
        role: 'Rusher',
        statusText: 'Operador en COD LINK',
        avatarUrl: notif.actorAvatar || MEDIA_ASSETS.avatarGhost,
        equippedRankId: 'rank-1',
        unlockedRankIds: ['rank-1'],
        xp: 0,
        isOnline: false,
        isVip: Boolean(notif.actorIsVip),
        vipExpiresAt: notif.actorVipExpiresAt ?? null,
        gender: notif.actorGender ?? null,
        isFounder: Boolean(notif.actorIsFounder),
        founderFrameStyle: notif.actorFounderFrameStyle ?? null,
        friendsList: [],
        receivedGifts: [],
        privacy: {
          badges: 'todos',
          rank: 'todos',
          friends: 'todos',
          wall: 'todos',
          gifts: 'todos',
        },
      };
      safeOpenPrivateChat(fallbackPlayer);
      return;
    }
    handleNavigate('privados');
  };

  const handleSystemNotificationClickRef = useRef<
    (data?: SystemNotificationData | null) => void
  >(() => {});
  handleSystemNotificationClickRef.current = (
    data?: SystemNotificationData | null
  ) => {
    if (!data || !profileRef.current) return;
    if (data.notifId) {
      handleMarkNotificationRead(data.notifId);
    }
    if (data.action === 'open_private_chat' && data.peerId) {
      const peerId = data.peerId;
      if (mutuallyBlockedIdsRef.current.includes(peerId)) return;
      const target =
        socialSnapshot.playersById[peerId] ??
        playersByIdRef.current[peerId];
      if (target) {
        setVisitedPlayer(null);
        setNotificationsOpen(false);
        handleNavigate('privados');
        safeOpenPrivateChat(target);
        return;
      }
      if (isSupabaseUuid(peerId)) {
        const fallbackPlayer: OtherPlayerProfile = {
          id: peerId,
          gamerTag: data.peerName || 'Operador',
          codUid: '',
          role: 'Rusher',
          statusText: 'Operador en COD LINK',
          avatarUrl: data.peerAvatar || MEDIA_ASSETS.avatarGhost,
          equippedRankId: 'rank-1',
          unlockedRankIds: ['rank-1'],
          xp: 0,
          isOnline: false,
          isVip: false,
          vipExpiresAt: null,
          gender: null,
          isFounder: false,
          founderFrameStyle: null,
          friendsList: [],
          receivedGifts: [],
          privacy: {
            badges: 'todos',
            rank: 'todos',
            friends: 'todos',
            wall: 'todos',
            gifts: 'todos',
          },
        };
        setVisitedPlayer(null);
        setNotificationsOpen(false);
        handleNavigate('privados');
        safeOpenPrivateChat(fallbackPlayer);
        return;
      }
      setVisitedPlayer(null);
      setNotificationsOpen(false);
      handleNavigate('privados');
      return;
    }
    if (data.action === 'open_squad') {
      setVisitedPlayer(null);
      setNotificationsOpen(false);
      if (data.squadId) {
        setSelectedSquadChannelId(data.squadId);
      }
      handleNavigate('escuadra');
      return;
    }
    if (data.action === 'open_notifications') {
      setNotificationsOpen(true);
    }
  };

  useEffect(() => {
    const onCustomClick = (ev: Event) => {
      const customEv = ev as CustomEvent<SystemNotificationData>;
      handleSystemNotificationClickRef.current(customEv.detail);
    };
    const onSwMessage = (ev: MessageEvent) => {
      const payload = ev.data as
        | { type?: string; data?: SystemNotificationData }
        | undefined;
      if (payload?.type === 'CODLINK_NOTIFICATION_CLICK') {
        handleSystemNotificationClickRef.current(payload.data);
      }
    };
    window.addEventListener('codlink-system-notification-click', onCustomClick);
    const sw =
      typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
    sw?.addEventListener?.('message', onSwMessage);
    return () => {
      window.removeEventListener(
        'codlink-system-notification-click',
        onCustomClick
      );
      sw?.removeEventListener?.('message', onSwMessage);
    };
  }, []);

  const handledDeepLinkChatRef = useRef<boolean>(false);
  useEffect(() => {
    if (!profile?.id || !socialLoaded || handledDeepLinkChatRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const targetPeerId = params.get('openPrivateChat');
    if (targetPeerId) {
      handledDeepLinkChatRef.current = true;
      params.delete('openPrivateChat');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${
        nextSearch ? `?${nextSearch}` : ''
      }${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
      handleSystemNotificationClickRef.current({
        action: 'open_private_chat',
        peerId: targetPeerId,
      });
    }
  }, [profile?.id, socialLoaded]);

  const handleOpenSquadFromNotif = (notif: NotificationItem) => {
    handleMarkNotificationRead(notif.id);
    setNotificationsOpen(false);
    const targetSq = notif.targetSquadId || notif.targetChannelId;
    if (targetSq) {
      setSelectedSquadChannelId(targetSq);
    }
    handleNavigate('escuadra');
  };

  const handleOpenFeedFromNotif = (notif: NotificationItem) => {
    handleMarkNotificationRead(notif.id);
    setNotificationsOpen(false);
    handleNavigate('feed');
  };

  const handleOpenRefugioFromNotif = (notif: NotificationItem) => {
    handleMarkNotificationRead(notif.id);
    setNotificationsOpen(false);
    if (notif.subtype === 'friend_request') {
      handleOpenFriendRequests();
      return;
    }
    if (
      notif.subtype === 'vip_payment_report' &&
      isFounderAccount &&
      notif.actorId
    ) {
      const senderProfile = socialSnapshot.playersById[notif.actorId];
      if (senderProfile) {
        safeVisitPlayer(senderProfile);
        return;
      }
    }
    handleNavigate('refugio');
  };

  const handleOpenFounderPanelFromNotif = (notif: NotificationItem) => {
    handleMarkNotificationRead(notif.id);
    setNotificationsOpen(false);
    if (isFounderAccount) {
      handleNavigate('founder');
      return;
    }
    handleNavigate('refugio');
  };

  const handleOpenEconomyFromNotif = (notif: NotificationItem) => {
    handleMarkNotificationRead(notif.id);
    setNotificationsOpen(false);
    openEconomy(notif.subtype === 'purchase_status' ? 'history' : 'wallet');
  };

  const handleOpenCreatorZoneFromNotif = (notif: NotificationItem) => {
    handleMarkNotificationRead(notif.id);
    setNotificationsOpen(false);
    setVisitedPlayer(null);
    handleNavigate('creadores');
  };

  const handleResetSession = async () => {
    setRealtimeOnlineUsers({});
    await untrackOnlineUsersPresence().catch(() => {});
    await logoutSession();
    seenGiftLogIdsRef.current.clear();
    seenWalletTxIdsRef.current.clear();
    celebratedPurchaseIdsRef.current.clear();
    prevIncomingPendingIdsRef.current = null;
    readNotifIdsRef.current.clear();
    dismissedNotifIdsRef.current.clear();
    setDismissedNotifVersion((v) => v + 1);
    purchaseStatusMapRef.current.clear();
    setSocialLoaded(false);
    setVisitedFriendsList([]);
    setTacticalSquads([]);
    setAllTacticalSquads([]);
    setSelectedSquadChannelId(null);
    setProfile(null);
    setPosts([]);
    setCreatorEvents([]);
    setCreatorEventsLoadedOnce(false);
    setExtraInteractionsById({});
    setLoadouts([]);
    setArmoryVictories([]);
    setFocusedCreatorEventId(null);
    setPrivateChats({});
    setSquadChats({});
    setChatMessageReactions({});
    setPurchaseRequests([]);
    setFounderPendingPurchaseCount(0);
    setFounderOpenSupportTicketsCount(0);
    syncAppBadge(0).catch(() => {});
    setWalletTransactions([]);
    setVisitedReceivedGifts([]);
    setCoinTransfers([]);
    setPlayerCoinExtras({});
    setNotifications([]);
    setSocialSnapshot({
      onlinePublicPlayers: [],
      onlineFriends: [],
      recentRegisteredPlayers: [],
      acceptedFriendIds: [],
      outgoingPendingIds: [],
      incomingPendingIds: [],
      blockedByMeIds: [],
      mutuallyBlockedIds: [],
      blockedReasonsById: {},
      playersById: {},
      friendships: [],
    });
    setRealtimeOnlineUsers({});
    setVisitedPlayer(null);
    setPrivateChatTarget(null);
    setSendGiftModalState(null);
    setEconomyModalState({ open: false });
    setFounderTransferModal({ open: false });
    setPrivacyOpen(false);
    setSignOutConfirmOpen(false);
    setDeleteAccountConfirmOpen(false);
    setNotificationsOpen(false);
    setConnectedPlayersOpen(false);
    setPlayerSearchOpen(false);
    setOnlineFriendsOpen(false);
    setTutorialModalOpen(false);
    setActiveNav('feed');
  };

  // Cargar contador de tickets de soporte abiertos para Fundador / rol de soporte
  const canReviewSupportTickets = Boolean(
    profile && (isFounderAccount || hasLimitedSupportRole(profile))
  );
  useEffect(() => {
    if (!profile || !canReviewSupportTickets) {
      setFounderOpenSupportTicketsCount(0);
      return;
    }

    let cancelled = false;
    const refreshSupportBadge = () => {
      fetchSupportTicketsForStaff(profile)
        .then((tickets) => {
          if (cancelled) return;
          const openCount = tickets.filter(
            (t) => t.status === 'abierto' || t.status === 'en_revision'
          ).length;
          setFounderOpenSupportTicketsCount(openCount);
        })
        .catch(() => {});
    };

    refreshSupportBadge();
    const intervalId = window.setInterval(refreshSupportBadge, 60_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshSupportBadge();
      }
    };
    window.addEventListener(SUPPORT_TICKETS_UPDATED_EVENT, refreshSupportBadge);
    window.addEventListener('focus', refreshSupportBadge);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener(
        SUPPORT_TICKETS_UPDATED_EVENT,
        refreshSupportBadge
      );
      window.removeEventListener('focus', refreshSupportBadge);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [profile?.id, profile?.email, canReviewSupportTickets]);

  // Calcular total de pendientes y sincronizar App Badge de la PWA (Badging API)
  const totalUnreadAppBadgeCount = (() => {
    if (!profile) return 0;
    const visibleNotifsForBadge =
      dismissedNotifVersion >= 0
        ? notifications.filter(
            (n) =>
              !mutuallyBlockedIds.includes(n.actorId) &&
              !dismissedNotifIdsRef.current.has(n.id)
          )
        : [];
    const pendingReqExtra = incomingPendingPlayers.filter(
      (p) =>
        !visibleNotifsForBadge.some(
          (n) => n.subtype === 'friend_request' && n.actorId === p.id
        ) &&
        !readNotifIdsRef.current.has(`notif-fr-${p.id}`) &&
        !dismissedNotifIdsRef.current.has(`notif-fr-${p.id}`)
    ).length;
    const unreadBellTotal =
      visibleNotifsForBadge.filter(
        (n) =>
          !n.read &&
          !(
            n.subtype === 'friend_request' &&
            (n.requestStatus === 'accepted' || n.requestStatus === 'rejected')
          )
      ).length + pendingReqExtra;
    const unreadDmTotal = Object.entries(privateChats).reduce(
      (sum, [peerId, thread]) => {
        if (mutuallyBlockedIds.includes(peerId)) return sum;
        return (
          sum +
          thread.filter(
            (m) => !m.isOptimistic && m.senderId !== profile.id && !m.readAt
          ).length
        );
      },
      0
    );
    const supportPendingTotal = canReviewSupportTickets
      ? founderOpenSupportTicketsCount
      : 0;
    return unreadBellTotal + unreadDmTotal + supportPendingTotal;
  })();

  useEffect(() => {
    syncAppBadge(totalUnreadAppBadgeCount).catch(() => {});
  }, [totalUnreadAppBadgeCount]);

  if (authRestoring) {
    return (
      <div className="min-h-dvh bg-[#0A0D12] text-[#F1F3F5] flex flex-col items-center justify-center px-4">
        <div className="flex flex-col items-center gap-4">
          <CodLinkLogo size="lg" shape="rounded" />
          <div className="w-7 h-7 rounded-full border-2 border-[#E2A43B] border-t-transparent animate-spin" />
          <p className="text-xs font-semibold tracking-wide text-[#9CA3AF]">
            Sincronizando sesión con COD LINK...
          </p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <>
        <OnboardingScreen onAuthenticated={handleAuthenticated} />
        {passwordRecoveryModalOpen && (
          <PasswordRecoveryModal
            onComplete={(recovered) => {
              setPasswordRecoveryModalOpen(false);
              if (recovered) {
                handleAuthenticated(recovered);
              }
            }}
            onClose={() => setPasswordRecoveryModalOpen(false)}
          />
        )}
      </>
    );
  }

  if (profile.isBanned && !isFounderAccount) {
    return (
      <AccountSuspendedScreen
        profile={profile}
        onSignOut={handleResetSession}
      />
    );
  }

  if (profile.profileCompleted === false && !isFounderAccount) {
    return (
      <OnboardingScreen
        completionProfile={profile}
        onAuthenticated={handleAuthenticated}
        onSignOut={handleResetSession}
      />
    );
  }

  const dbAnnouncements: AnnouncementItem[] = posts
    .filter((p) => p.category === 'Anuncio')
    .map(mapAnnouncementFromPost);
  const derivedAnnouncements: AnnouncementItem[] = [
    FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT,
    ...dbAnnouncements.filter(
      (item) => item.id !== FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT.id
    ),
  ];

  const derivedArmoryLoadouts: ArmeriaLoadout[] = (() => {
    const seenKeys = new Set<string>();
    const combined: ArmeriaLoadout[] = [];
    const armeriaPosts = posts.filter(
      (p) => p.category === 'Armería' && Boolean(p.armeriaMeta)
    );
    for (const item of loadouts) {
      const codeUpper = (item.gunsmithCode ?? '').trim().toUpperCase();
      const matchingPost = armeriaPosts.find(
        (p) =>
          p.authorId === item.authorId &&
          ((codeUpper &&
            (p.armeriaMeta?.gunsmithCode ?? '').trim().toUpperCase() ===
              codeUpper) ||
            (p.armeriaMeta?.weaponName.toUpperCase() ===
              item.weaponName.toUpperCase() &&
              p.armeriaMeta?.mode === item.mode &&
              p.content.trim() === item.tacticalNote.trim()))
      );
      const dedupeKey = codeUpper
        ? `${item.authorId}:code:${codeUpper}`
        : `${item.authorId}:note:${item.weaponName.toUpperCase()}:${item.mode}:${item.tacticalNote.trim().slice(0, 40)}`;
      seenKeys.add(dedupeKey);
      combined.push({
        ...item,
        classTitle: item.classTitle || matchingPost?.armeriaMeta?.classTitle,
        playstyleRole:
          item.playstyleRole || matchingPost?.armeriaMeta?.playstyleRole,
        weaponClass:
          item.weaponClass && item.weaponClass !== 'Personalizada'
            ? item.weaponClass
            : matchingPost?.armeriaMeta?.weaponClass || item.weaponClass,
      });
    }
    for (const post of armeriaPosts) {
      const meta = post.armeriaMeta!;
      const codeUpper = (meta.gunsmithCode ?? '').trim().toUpperCase();
      const dedupeKey = codeUpper
        ? `${post.authorId}:code:${codeUpper}`
        : `${post.authorId}:note:${meta.weaponName.toUpperCase()}:${meta.mode}:${post.content.trim().slice(0, 40)}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      combined.push({
        id: post.id,
        classTitle: meta.classTitle,
        weaponName: meta.weaponName,
        weaponClass: meta.weaponClass || 'Personalizada',
        mode: meta.mode,
        playstyleRole: meta.playstyleRole,
        gunsmithCode: codeUpper,
        authorId: post.authorId,
        authorName: post.authorName,
        authorAvatar: post.authorAvatar,
        authorRankId: post.authorRankId,
        authorIsVip: Boolean(post.authorIsVip),
        authorIsFounder: Boolean(post.authorIsFounder),
        authorFounderFrameStyle: post.authorFounderFrameStyle ?? null,
        imageUrl: post.imageUrl || MEDIA_ASSETS.feedLoadoutSniper,
        attachments: meta.attachments,
        tacticalNote: post.content,
      });
    }
    return combined;
  })();

  const baseVisitedPlayer = visitedPlayer
    ? socialSnapshot.playersById[visitedPlayer.id] ?? visitedPlayer
    : null;
  const resolvedVisitedPlayer = baseVisitedPlayer
    ? {
        ...baseVisitedPlayer,
        friendsList:
          visitedFriendsList.length > 0
            ? visitedFriendsList
            : baseVisitedPlayer.friendsList,
      }
    : null;

  const rankProgress = calculateRankProgress(
    isFounderAccount ? Math.max(profile.xp ?? 0, 5000) : profile.xp ?? 0
  );
  const equippedRank = getRankById(profile.equippedRankId);
  const totalReceivedGifts = profile.receivedGifts.reduce(
    (sum, g) => sum + g.count,
    0
  );
  const visibleNotifications =
    dismissedNotifVersion >= 0
      ? notifications.filter(
          (n) =>
            !mutuallyBlockedIds.includes(n.actorId) &&
            !dismissedNotifIdsRef.current.has(n.id)
        )
      : [];
  const pendingRequestsNotInNotifsCount = incomingPendingPlayers.filter(
    (p) =>
      !visibleNotifications.some(
        (n) => n.subtype === 'friend_request' && n.actorId === p.id
      ) &&
      !readNotifIdsRef.current.has(`notif-fr-${p.id}`) &&
      !dismissedNotifIdsRef.current.has(`notif-fr-${p.id}`)
  ).length;
  const unreadNotificationsCount =
    visibleNotifications.filter(
      (n) =>
        !n.read &&
        !(
          n.subtype === 'friend_request' &&
          (n.requestStatus === 'accepted' || n.requestStatus === 'rejected')
        )
    ).length + pendingRequestsNotInNotifsCount;
  const unreadPrivateMessagesCount = Object.entries(privateChats).reduce(
    (sum, [peerId, thread]) => {
      if (mutuallyBlockedIds.includes(peerId)) return sum;
      return (
        sum +
        thread.filter(
          (m) => !m.isOptimistic && m.senderId !== profile.id && !m.readAt
        ).length
      );
    },
    0
  );
  const pendingFriendRequestsCount = incomingPendingPlayers.length;
  const pendingPurchaseRequestsCount = isFounderAccount
    ? purchaseRequests.filter((r) => r.status === 'pendiente').length ||
      founderPendingPurchaseCount
    : 0;
  const walletPendingBadgeCount = computeWalletPendingBadgeBreakdown(
    walletBundleVouchers,
    wheelState.extraTickets
  ).total;

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-hidden bg-transparent text-[#F1F3F5] flex flex-col">
      <TopBar
        profile={profile}
        activeNav={activeNav}
        unreadNotificationsCount={unreadNotificationsCount}
        unreadPrivateMessagesCount={unreadPrivateMessagesCount}
        pendingFriendRequestsCount={pendingFriendRequestsCount}
        pendingPurchaseRequestsCount={pendingPurchaseRequestsCount}
        onlinePlayersCount={visibleOnlinePublicPlayers.length}
        wheelFreeRemaining={Math.max(
          0,
          FREE_DAILY_WHEEL_SPINS - wheelState.freeSpinsUsed
        )}
        wheelExtraTickets={wheelState.extraTickets}
        walletPendingBadgeCount={walletPendingBadgeCount}
        hasAppUpdate={hasAppUpdate}
        isUpdatingApp={isUpdatingApp}
        onUpdateApp={handleUpdateApp}
        onNavigate={handleNavigate}
        onOpenFriendRequests={handleOpenFriendRequests}
        onOpenEconomy={(focus) => openEconomy(focus)}
        onOpenNotifications={handleOpenNotifications}
        onOpenConnectedPlayers={() => {
          refreshSupabaseSocialNow().catch(() => {});
          setConnectedPlayersOpen(true);
        }}
        onOpenPlayerSearch={() => setPlayerSearchOpen(true)}
        onOpenWheel={() => setWheelModalOpen(true)}
        onOpenTutorial={() => setTutorialModalOpen(true)}
        onOpenSupport={() => {
          setSupportPrefill(null);
          setSupportModalOpen(true);
        }}
        onOpenPrivacyPolicy={() => setPrivacyPolicyModalOpen(true)}
        onOpenSettings={handleOpenSettings}
        onRequestSignOut={() => setSignOutConfirmOpen(true)}
        onRequestDeleteAccount={() => setDeleteAccountConfirmOpen(true)}
      />

      <main
        ref={mainRef}
        className="flex-1 w-full max-w-7xl mx-auto px-2.5 sm:px-6 pt-3.5 sm:pt-5 pb-24 lg:pb-10 overflow-x-hidden"
      >
        {incomingPrivateCall &&
          privateChatTarget?.id !== incomingPrivateCall.callerId && (
            <div className="mb-4 px-3.5 py-2.5 rounded-2xl bg-[#101C16] border border-emerald-400/55 shadow-[0_0_20px_rgba(16,185,129,0.2)] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <OperatorAvatar
                  src={
                    incomingPrivateCall.callerAvatar ||
                    MEDIA_ASSETS.avatarGhost
                  }
                  alt={incomingPrivateCall.callerName}
                  isVip={false}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
                    {incomingPrivateCall.callerName}
                  </p>
                  <p className="text-[11px] text-emerald-300 flex items-center gap-1">
                    {incomingPrivateCall.mode === 'video' ? (
                      <Video className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {incomingPrivateCall.mode === 'video'
                        ? 'Videollamada entrante en chat privado...'
                        : 'Llamada de voz entrante en chat privado...'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    const caller =
                      socialSnapshot.playersById[incomingPrivateCall.callerId] ?? {
                        id: incomingPrivateCall.callerId,
                        gamerTag: incomingPrivateCall.callerName,
                        codUid: '',
                        role: 'Flex',
                        statusText: '',
                        avatarUrl:
                          incomingPrivateCall.callerAvatar ||
                          MEDIA_ASSETS.avatarGhost,
                        equippedRankId: RANKS_CATALOG[0].id,
                        unlockedRankIds: [RANKS_CATALOG[0].id],
                        isVip: false,
                        friendsList: [],
                        receivedGifts: [],
                        privacy: {
                          showOnlineStatus: true,
                          allowFriendRequests: true,
                          allowPrivateMessages: true,
                        },
                      };
                    setAutoAcceptPrivateCall(incomingPrivateCall);
                    safeOpenPrivateChat(caller);
                    setIncomingPrivateCall(null);
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#051B0E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {incomingPrivateCall.mode === 'video' ? (
                    <Video className="w-3.5 h-3.5" />
                  ) : (
                    <Phone className="w-3.5 h-3.5" />
                  )}
                  <span>Responder</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sendPrivateCallInboxSignal(incomingPrivateCall.callerId, {
                      type: 'call-reject',
                      callId: incomingPrivateCall.callId,
                      callerId: profile.id,
                      callerName: profile.gamerTag,
                      callerAvatar: profile.avatarUrl,
                      calleeId: incomingPrivateCall.callerId,
                      mode: incomingPrivateCall.mode,
                      createdAt: new Date().toISOString(),
                    }).catch(() => {});
                    setIncomingPrivateCall(null);
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-xl bg-[#2A171B] hover:bg-[#3A1E24] border border-[#6E2730] text-[#FCA5A5] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>Rechazar</span>
                </button>
              </div>
            </div>
          )}

        {notifPermission === 'default' && !notifBannerDismissed && (
          <div className="mb-4 px-3.5 py-2.5 rounded-2xl bg-[#15181F] border border-[#E2A43B]/45 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#E2A43B]/15 border border-[#E2A43B]/40 flex items-center justify-center text-[#FBBF24] shrink-0">
                <BellRing className="w-4 h-4" aria-hidden="true" />
              </span>
              <p className="text-xs sm:text-sm text-[#E5E7EB]">
                Recibe alertas de mensajes, solicitudes y Link Coins en la barra de estado de tu teléfono.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <button
                type="button"
                onClick={() => {
                  handleRequestSystemNotifications().catch(() => {});
                }}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold cursor-pointer transition-colors"
              >
                Activar notificaciones en este teléfono
              </button>
              <button
                type="button"
                onClick={() => setNotifBannerDismissed(true)}
                aria-label="Ocultar aviso de notificaciones"
                className="min-w-[32px] min-h-[32px] rounded-lg text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E242E] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)_300px] gap-4 lg:gap-6 items-start min-w-0">
          {/* Columna izquierda escritorio */}
          <aside className="hidden lg:block sticky top-[72px] space-y-4">
            <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    openPhotoViewer({
                      imageUrl: profile.avatarUrl,
                      gamerTag: profile.gamerTag,
                      role: profile.role,
                      isVip: isVipActive(
                        profile.isVip,
                        profile.vipExpiresAt,
                        isFounderAccount
                      ),
                      isFounder: isFounderAccount,
                      isVerifiedCreator: Boolean(profile.isVerifiedCreator),
                      gender: profile.gender,
                    })
                  }
                  aria-label="Ver foto de perfil"
                  className="shrink-0 rounded-xl cursor-zoom-in hover:opacity-95 transition-opacity"
                >
                  <OperatorAvatar
                    src={profile.avatarUrl}
                    alt={profile.gamerTag}
                    isVip={isVipActive(
                      profile.isVip,
                      profile.vipExpiresAt,
                      isFounderAccount
                    )}
                    vipExpiresAt={profile.vipExpiresAt}
                    gender={profile.gender}
                    isFounder={isFounderAccount}
                    founderFrameStyle={profile.founderFrameStyle}
                    size="lg"
                  />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-semibold text-[#F1F3F5] truncate">
                      {profile.gamerTag}
                    </p>
                    <RankEmblem rank={equippedRank} size="xs" />
                  </div>
                  {isFounderAccount && (
                    <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                      <Award className="w-2.5 h-2.5" aria-hidden="true" />
                      {FOUNDER_BADGE_LABEL}
                    </span>
                  )}
                  {profile.isVerifiedCreator && (
                    <div className="mt-1">
                      <VerifiedCreatorBadge size="xs" />
                    </div>
                  )}
                  <p className="mt-0.5 text-xs text-[#9CA3AF] truncate">
                    Rango {rankProgress.rankLevel} · {equippedRank.name}
                  </p>
                  <p className="text-[11px] font-mono-tabular text-[#E2A43B]">
                    {rankProgress.xp.toLocaleString('es-ES')} XP
                    {rankProgress.nextRank
                      ? ` / ${rankProgress.nextRank.minPoints.toLocaleString('es-ES')}`
                      : ' · Máx'}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 w-full h-1.5 rounded-full bg-[#1C212A] overflow-hidden">
                <div
                  className="h-full bg-[#E2A43B] transition-all duration-300"
                  style={{ width: `${rankProgress.progressPercent}%` }}
                />
              </div>

              <button
                type="button"
                onClick={() => handleNavigate('refugio')}
                className="mt-3.5 w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1B2028] hover:bg-[#232934] border border-[#2B3240] text-xs font-semibold text-[#F1F3F5] transition-colors cursor-pointer"
              >
                Abrir mi Refugio
              </button>
              <button
                type="button"
                onClick={() => setTutorialModalOpen(true)}
                className="mt-2 w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#111D2C] hover:bg-[#17283D] border border-[#38BDF8]/40 text-xs font-semibold text-[#BAE6FD] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>Ver tutorial de la app</span>
              </button>
              <button
                type="button"
                onClick={() => setPrivacyPolicyModalOpen(true)}
                className="mt-2 w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0D1A15] hover:bg-[#13261F] border border-emerald-500/40 text-xs font-semibold text-[#A7F3D0] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                <span>Privacidad y Seguridad</span>
              </button>
            </div>

            <nav
              aria-label="Secciones de COD LINK"
              className="bg-[#14171C] border border-[#232832] rounded-2xl p-2 space-y-1"
            >
              <div className="px-2.5 py-2 mb-1 border-b border-[#20252E] flex items-center gap-2.5">
                <CodLinkLogo size="sm" shape="rounded" />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold tracking-wider text-[#F1F3F5] leading-none">
                    COD LINK
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#8B93A1]">
                    Navegación táctica
                  </p>
                </div>
              </div>
              {(isFounderAccount
                ? [
                    ...DESKTOP_NAV,
                    {
                      id: 'founder' as NavDestination,
                      label: 'Panel Fundador',
                      icon: BarChart3,
                    },
                  ]
                : DESKTOP_NAV
              ).map((item) => {
                const Icon = item.icon;
                const active = !visitedPlayer && activeNav === item.id;
                const sidebarBadge =
                  item.id === 'privados'
                    ? unreadPrivateMessagesCount
                    : item.id === 'refugio'
                    ? pendingFriendRequestsCount
                    : item.id === 'founder' && isFounderAccount
                    ? pendingPurchaseRequestsCount
                    : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1F252F] text-[#E2A43B]'
                        : 'text-[#B4BCC8] hover:bg-[#191D24] hover:text-[#F1F3F5]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {item.id === 'escuadra'
                          ? `Escuadras (${allTacticalSquads.length})`
                          : item.label}
                      </span>
                    </span>
                    {sidebarBadge > 0 && (
                      <span
                        className={`min-w-[20px] h-[20px] px-1.5 rounded-full text-[11px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none shrink-0 ${
                          item.id === 'refugio'
                            ? 'bg-[#FACC15] text-[#0B0D10]'
                            : 'bg-[#EF4444] text-white'
                        }`}
                      >
                        {sidebarBadge > 99 ? '99+' : sidebarBadge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Columna central */}
          <div className="min-w-0 max-w-full">
            {resolvedVisitedPlayer ? (
              <VisitedProfileView
                currentUser={profile}
                player={resolvedVisitedPlayer}
                posts={posts}
                loadouts={derivedArmoryLoadouts}
                extraPlayersById={socialSnapshot.playersById}
                extraInteractionsById={extraInteractionsById}
                extraReceivedGifts={visitedReceivedGifts}
                canGrantCoins={isFounderAccount}
                canGrantVip={isFounderAccount}
                friendshipStatus={getFriendshipStatus(resolvedVisitedPlayer.id)}
                onBack={() => setVisitedPlayer(null)}
                onSendFriendRequest={handleSendFriendRequest}
                onAcceptFriendRequest={handleAcceptFriendRequest}
                onRejectFriendRequest={handleRemoveFriend}
                onOpenPrivateChat={safeOpenPrivateChat}
                onOpenSendGift={(player) =>
                  setSendGiftModalState({ recipient: player })
                }
                tacticalSquads={tacticalSquads}
                onInviteToSquad={handleInvitePlayerToSquad}
                onOpenCreateSquad={() => {
                  setCreateSquadError('');
                  setCreateSquadOpen(true);
                }}
                onOpenSendLinkCoins={(player) =>
                  openEconomy('send', player, 'coins')
                }
                onOpenFounderCoinTransfer={(player) =>
                  setFounderTransferModal({
                    open: true,
                    recipientId: player.id,
                  })
                }
                onOpenFounderGiftBundle={
                  isFounderAccount
                    ? (player) =>
                        setFounderGiftBundleModal({
                          open: true,
                          recipient: player,
                        })
                    : undefined
                }
                onActivatePaidVip={
                  isFounderAccount ? handleActivatePaidVip : undefined
                }
                onGrantFounderVip={
                  isFounderAccount ? handleGrantFounderVip : undefined
                }
                onToggleCreatorStatus={
                  isFounderAccount
                    ? handleToggleVisitedPlayerCreatorStatus
                    : undefined
                }
                onFounderSetVip={
                  isFounderAccount ? handleVisitedFounderSetVip : undefined
                }
                onFounderSetBan={
                  isFounderAccount ? handleVisitedFounderSetBan : undefined
                }
                onBlockAndReport={(player, reason) =>
                  handleBlockPlayer(player.id, reason)
                }
                onToggleReaction={handleToggleReaction}
                onAddComment={handleAddComment}
                onSharePost={handleSharePost}
              />
            ) : (
              <>
                {activeNav === 'feed' && (
                  <FeedView
                    profile={{
                      ...profile,
                      friendIds: effectiveFriendIds,
                      pendingFriendIds: effectivePendingIds,
                      blockedIds: mutuallyBlockedIds,
                    }}
                    posts={posts.filter((post) => {
                      if (!post.eventMeta) return true;
                      if (!creatorEventsLoadedOnce) return false;
                      const linkedEvent = creatorEvents.find((ev) => {
                        if (
                          post.eventMeta?.eventId &&
                          post.eventMeta.eventId === ev.id
                        ) {
                          return true;
                        }
                        return (
                          ev.title.trim().toLowerCase() ===
                            post.eventMeta!.title.trim().toLowerCase() &&
                          (ev.creatorId === post.authorId ||
                            isFounderGamerTag(post.authorName))
                        );
                      });
                      return Boolean(
                        linkedEvent &&
                          isCreatorEventApproved(linkedEvent) &&
                          linkedEvent.publishedToFeed !== false
                      );
                    })}
                    onlinePlayersCount={visibleOnlinePublicPlayers.length}
                    onlinePlayers={visibleOnlinePublicPlayers}
                    moderationNotices={moderationFeed}
                    squadsCount={allTacticalSquads.length}
                    blockedIds={mutuallyBlockedIds}
                    incomingPendingIds={socialSnapshot.incomingPendingIds}
                    extraPlayersById={socialSnapshot.playersById}
                    extraInteractionsById={extraInteractionsById}
                    onOpenConnectedPlayers={() => {
                      refreshSupabaseSocialNow().catch(() => {});
                      setConnectedPlayersOpen(true);
                    }}
                    onOpenPlayerSearch={() => setPlayerSearchOpen(true)}
                    onCreatePost={handleCreatePost}
                    onToggleReaction={handleToggleReaction}
                    onAddComment={handleAddComment}
                    onSharePost={handleSharePost}
                    onNavigate={handleNavigate}
                    onOpenEconomy={(focus) => openEconomy(focus)}
                    onVisitPlayer={safeVisitPlayer}
                    onSendFriendRequest={handleSendFriendRequest}
                    onAcceptFriendRequest={handleAcceptFriendRequest}
                    onOpenPrivateChat={safeOpenPrivateChat}
                    onOpenSendGift={(player) =>
                      setSendGiftModalState({ recipient: player })
                    }
                    onSendGiftDirect={handleSendGiftToPlayer}
                    onTransferLinkCoins={handleTransferLinkCoinsToPlayer}
                    onOpenTutorial={() => setTutorialModalOpen(true)}
                    onOpenPrivacyPolicy={() => setPrivacyPolicyModalOpen(true)}
                    onOpenCreatorEvent={(eventId) => {
                      setFocusedCreatorEventId(eventId ?? null);
                      handleNavigate('creadores');
                    }}
                    wheelFreeRemaining={Math.max(
                      0,
                      FREE_DAILY_WHEEL_SPINS - wheelState.freeSpinsUsed
                    )}
                    wheelExtraTickets={wheelState.extraTickets}
                    onOpenWheel={() => setWheelModalOpen(true)}
                    onOpenMedalsCatalog={() => {
                      setMedalsCatalogBundleMode(false);
                      setMedalsCatalogOpen(true);
                    }}
                  />
                )}

                {activeNav === 'armeria' && (
                  <ArmeriaView
                    profile={profile}
                    loadouts={derivedArmoryLoadouts}
                    feedPosts={posts}
                    extraPlayersById={socialSnapshot.playersById}
                    extraInteractionsById={extraInteractionsById}
                    onPublishLoadout={handlePublishLoadout}
                    onToggleReaction={handleToggleReaction}
                    onAddComment={handleAddComment}
                    onSharePost={handleSharePost}
                    onVisitPlayer={safeVisitPlayer}
                  />
                )}

                {activeNav === 'escuadra' && (
                  <EscuadraView
                    profile={{
                      ...profile,
                      friendIds: effectiveFriendIds,
                      pendingFriendIds: effectivePendingIds,
                      blockedIds: mutuallyBlockedIds,
                    }}
                    squadMessages={squadChats}
                    tacticalSquads={tacticalSquads}
                    allTacticalSquads={allTacticalSquads}
                    squadRequests={squadRequests}
                    selectedChannelId={selectedSquadChannelId}
                    onSelectChannelId={setSelectedSquadChannelId}
                    onOpenCreateSquad={() => {
                      setCreateSquadError('');
                      setCreateSquadOpen(true);
                    }}
                    onJoinSquad={handleJoinTacticalSquad}
                    onRequestJoinSquad={handleRequestJoinSquad}
                    onInviteFriendToSquad={handleInviteFriendToSquad}
                    onInvitePlayerToSquad={handleInvitePlayerToSquad}
                    onRespondSquadRequest={handleRespondSquadRequest}
                    onRemoveSquadMember={handleRemoveSquadMember}
                    onDissolveSquad={handleDissolveSquad}
                    blockedIds={mutuallyBlockedIds}
                    blockedByMeIds={Array.from(
                      new Set([
                        ...(profile.blockedIds ?? []),
                        ...socialSnapshot.blockedByMeIds,
                      ])
                    )}
                    blockedReasonsById={socialSnapshot.blockedReasonsById}
                    onCreateSquad={handleCreateTacticalSquad}
                    onUpdateSquad={handleUpdateTacticalSquad}
                    createSquadError={createSquadError}
                    onBlockPlayer={handleBlockPlayer}
                    onUnblockPlayer={handleUnblockPlayer}
                    extraPlayersById={socialSnapshot.playersById}
                    onSendSquadMessage={handleSendSquadMessage}
                    onToggleJoinSquadInvite={handleToggleJoinSquadInvite}
                    messageReactions={chatMessageReactions}
                    onToggleSquadMessageReaction={(channelId, msg, reaction) => {
                      const squadName = tacticalSquads.find(
                        (s) => s.id === channelId
                      )?.name;
                      handleToggleChatMessageReaction(msg, reaction, {
                        squadName: squadName || 'Escuadras',
                      });
                    }}
                    onOpenPrivateChat={safeOpenPrivateChat}
                    onVisitPlayer={safeVisitPlayer}
                  />
                )}

                {activeNav === 'privados' && (
                  <PrivateMessagesView
                    profile={{
                      ...profile,
                      friendIds: effectiveFriendIds,
                      pendingFriendIds: effectivePendingIds,
                      blockedIds: mutuallyBlockedIds,
                    }}
                    privateChats={privateChats}
                    blockedIds={mutuallyBlockedIds}
                    extraPlayersById={socialSnapshot.playersById}
                    onOpenPrivateChat={safeOpenPrivateChat}
                    onVisitPlayer={safeVisitPlayer}
                    onGoToSquads={() => handleNavigate('escuadra')}
                    squadsCount={allTacticalSquads.length}
                    onSyncDirectMessages={(dmMap) => {
                      setPrivateChats((prev) => {
                        const merged = mergeDirectMessageMaps(prev, dmMap);
                        if (Object.keys(merged).length > 0) {
                          writeCachedDirectMessages(profile.id, merged);
                        }
                        return merged;
                      });
                    }}
                  />
                )}

                {activeNav === 'creadores' && (
                  <CreatorZoneView
                    profile={profile}
                    videos={creatorVideos}
                    events={creatorEvents}
                    loading={creatorVideosLoading}
                    eventsLoading={creatorEventsLoading}
                    errorMessage={creatorVideosError}
                    eventsErrorMessage={creatorEventsError}
                    extraPlayersById={socialSnapshot.playersById}
                    blockedIds={mutuallyBlockedIds}
                    onRefreshVideos={() => {
                      refreshCreatorVideosNow().catch(() => {});
                      refreshCreatorEventsNow().catch(() => {});
                      if (isFounderAccount) {
                        refreshPendingCreatorRequestsNow().catch(() => {});
                      }
                    }}
                    onCreateVideo={handleCreateCreatorVideo}
                    onToggleJoinEvent={handleToggleJoinCreatorEvent}
                    focusedEventId={focusedCreatorEventId}
                    onClearFocusedEvent={() => setFocusedCreatorEventId(null)}
                    onSubmitCreatorRequest={handleSubmitCreatorRequest}
                    onUpdateSocialLinks={handleUpdateSocialLinksInCreatorZone}
                    pendingCreatorRequests={
                      isFounderAccount ? pendingCreatorRequests : []
                    }
                    pendingCreatorRequestsLoading={
                      isFounderAccount ? pendingCreatorRequestsLoading : false
                    }
                    onRefreshPendingCreatorRequests={
                      isFounderAccount
                        ? () => refreshPendingCreatorRequestsNow()
                        : undefined
                    }
                    onReviewPendingCreatorRequest={
                      isFounderAccount
                        ? handleReviewPendingCreatorRequestInZone
                        : undefined
                    }
                    onSaveCreatorPayout={handleSaveCreatorPayout}
                    onCreateAutonomousEvent={handleCreateAutonomousEvent}
                    onUpdateAutonomousEvent={handleUpdateAutonomousEvent}
                    onPublishEventToFeed={handlePublishEventToFeed}
                    onConfirmEventParticipantPayment={
                      handleConfirmEventParticipantPayment
                    }
                    onToggleCloseCreatorEvent={handleToggleCloseCreatorEvent}
                    onModerateCreatorEvent={
                      isFounderAccount ? handleModerateCreatorEvent : undefined
                    }
                    onDeleteCreatorEvent={handleDeleteCreatorEvent}
                    onOpenCreatorTutorial={() => setCreatorTutorialOpen(true)}
                    onToggleSupportVideo={handleToggleCreatorVideoSupport}
                    onDeleteVideo={handleDeleteCreatorVideo}
                    onVisitPlayer={safeVisitPlayer}
                    onOpenPrivateChat={safeOpenPrivateChat}
                    onOpenSendGift={(player) =>
                      setSendGiftModalState({ recipient: player })
                    }
                    onLinkCoinsChanged={(newBalance) => {
                      if (!isFounderAccount) {
                        handleUpdateProfile({
                          ...profile,
                          linkCoins: newBalance,
                        });
                      }
                    }}
                    onReportDeliveryIssue={(prefill) => {
                      setSupportPrefill(prefill);
                      setSupportModalOpen(true);
                    }}
                  />
                )}

                {activeNav === 'refugio' && (
                  <RefugioProfile
                    profile={{
                      ...profile,
                      friendIds: effectiveFriendIds,
                      pendingFriendIds: effectivePendingIds,
                      blockedIds: mutuallyBlockedIds,
                    }}
                    initialSectionTab={refugioInitialTab}
                    onlineFriendsCount={visibleOnlineFriends.length}
                    onlinePlayerIds={
                      new Set(visibleOnlineFriends.map((f) => f.id))
                    }
                    walletTransactions={walletTransactions}
                    incomingPendingPlayers={incomingPendingPlayers}
                    extraPlayersById={socialSnapshot.playersById}
                    tacticalSquads={tacticalSquads}
                    myPosts={posts.filter((p) => p.authorId === profile.id)}
                    myLoadouts={derivedArmoryLoadouts.filter(
                      (l) => l.authorId === profile.id
                    )}
                    myVictories={armoryVictories.filter(
                      (v) => v.authorId === profile.id
                    )}
                    extraInteractionsById={extraInteractionsById}
                    onOpenCreateSquad={() => {
                      setCreateSquadError('');
                      setCreateSquadOpen(true);
                    }}
                    onOpenTacticalSquad={handleOpenTacticalSquadFromRefugio}
                    onUpdateProfile={handleUpdateProfile}
                    onAcceptFriendRequest={handleAcceptFriendRequest}
                    onRejectFriendRequest={handleRemoveFriend}
                    onOpenEconomy={(focus) => openEconomy(focus)}
                    onOpenPrivacy={() => setPrivacyOpen(true)}
                    onOpenOnlineFriends={() => {
                      refreshSupabaseSocialNow().catch(() => {});
                      setOnlineFriendsOpen(true);
                    }}
                    onOpenFriendRequests={handleOpenFriendRequests}
                    onOpenSendGiftFromShowcase={(giftId, initialMode) =>
                      setSendGiftModalState({
                        recipient: null,
                        giftId,
                        initialMode,
                      })
                    }
                    onOpenFounderTransfer={
                      isFounderAccount
                        ? () => setFounderTransferModal({ open: true })
                        : undefined
                    }
                    onOpenFounderPanel={
                      isFounderAccount
                        ? () => handleNavigate('founder')
                        : undefined
                    }
                    pendingPurchaseRequestsCount={pendingPurchaseRequestsCount}
                    onActivatePaidVip={
                      isFounderAccount ? handleActivatePaidVip : undefined
                    }
                    onGrantFounderVip={
                      isFounderAccount ? handleGrantFounderVip : undefined
                    }
                    coinTransfersCount={coinTransfers.length}
                    onVisitPlayer={safeVisitPlayer}
                    onOpenPrivateChat={safeOpenPrivateChat}
                    onToggleReaction={handleToggleReaction}
                    onAddComment={handleAddComment}
                    onSharePost={handleSharePost}
                    onOpenArmeria={() => handleNavigate('armeria')}
                    onRecordVictory={async (input) => {
                      await handleCreatePost({
                        category: 'Victoria',
                        content: input.tacticalNote,
                        matchSummary: [
                          input.mode,
                          input.kdaOrKills,
                          input.isMvp ? 'MVP' : '',
                        ]
                          .filter(Boolean)
                          .join(' · '),
                        victoryMeta: {
                          title: input.title,
                          mode: input.mode,
                          mapName: input.mapName,
                          kdaOrKills: input.kdaOrKills,
                          result: input.result,
                          squadName: input.squadName,
                          isMvp: input.isMvp,
                        },
                        imageUrl: input.imageUrl,
                        shareToFeed: input.shareToFeed,
                      });
                    }}
                    blockedByMeIds={Array.from(
                      new Set([
                        ...(profile.blockedIds ?? []),
                        ...socialSnapshot.blockedByMeIds,
                      ])
                    )}
                    blockedReasonsById={socialSnapshot.blockedReasonsById}
                    onUnblockPlayer={handleUnblockPlayer}
                    onOpenTutorial={() => setTutorialModalOpen(true)}
                    onOpenWheel={() => setWheelModalOpen(true)}
                    wheelFreeRemaining={Math.max(
                      0,
                      FREE_DAILY_WHEEL_SPINS - wheelState.freeSpinsUsed
                    )}
                    wheelExtraTickets={wheelState.extraTickets}
                    onOpenPlayerSearch={() => setPlayerSearchOpen(true)}
                    onNavigate={handleNavigate}
                    hasAppUpdate={hasAppUpdate}
                    isUpdatingApp={isUpdatingApp}
                    onUpdateApp={handleUpdateApp}
                    onResetSession={handleResetSession}
                    onRequestSignOut={() => setSignOutConfirmOpen(true)}
                    onRequestDeleteAccount={() =>
                      setDeleteAccountConfirmOpen(true)
                    }
                  />
                )}

                {activeNav === 'anuncios' && (
                  <AnnouncementsView
                    profile={profile}
                    announcements={derivedAnnouncements}
                    feedPosts={posts}
                    extraPlayersById={socialSnapshot.playersById}
                    extraInteractionsById={extraInteractionsById}
                    onPublishAnnouncement={handlePublishAnnouncement}
                    onToggleReaction={handleToggleReaction}
                    onAddComment={handleAddComment}
                    onSharePost={handleSharePost}
                    onBackToFeed={() => handleNavigate('feed')}
                  />
                )}

                {activeNav === 'founder' &&
                  (isFounderAccount || hasLimitedSupportRole(profile)) && (
                  <FounderPanelView
                    profile={profile}
                    extraPlayersById={socialSnapshot.playersById}
                    purchaseRequests={purchaseRequests}
                    creatorEvents={creatorEvents}
                    onApprovePurchaseRequest={handleApprovePurchaseRequest}
                    onMarkPurchasePending={handleMarkPurchasePending}
                    onCancelPurchaseRequest={handleCancelPurchaseRequest}
                    onDeletePurchaseRequest={
                      isFounderAccount ? handleDeletePurchaseRequest : undefined
                    }
                    onRefreshPurchaseRequests={refreshPurchaseRequestsNow}
                    onApproveCreatorEvent={handleApproveCreatorEvent}
                    onRejectCreatorEvent={handleRejectCreatorEvent}
                    onDeleteCreatorEvent={handleDeleteCreatorEvent}
                    onRefreshCreatorEvents={refreshCreatorEventsNow}
                    onCreatorVerificationChanged={
                      handleCreatorVerificationChanged
                    }
                    onFounderVipUpdated={applyFounderVipUpdatedState}
                    onFounderBanUpdated={applyFounderBanUpdatedState}
                    onModerationFeedChanged={refreshModerationFeedNow}
                    onOpenPrivateChat={safeOpenPrivateChat}
                    onOpenSendGift={(player) =>
                      setSendGiftModalState({ recipient: player })
                    }
                    onVisitPlayer={safeVisitPlayer}
                    onUpdateProfile={handleUpdateProfile}
                    onOwnLinkCoinsChanged={(newBalance) => {
                      setProfile((prev) =>
                        prev ? { ...prev, linkCoins: newBalance } : prev
                      );
                    }}
                    onBackToFeed={() => handleNavigate('feed')}
                  />
                )}
              </>
            )}
          </div>

          {/* Columna derecha escritorio */}
          <aside className="hidden lg:block sticky top-[72px] space-y-4">
            <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#F1F3F5]">
                  Monedero COD LINK
                </h2>
                <Coins className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
              </div>

              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#20252E]">
                <p className="text-xs text-[#8B93A1]">Link Coins disponibles</p>
                <p className="mt-0.5 text-xl font-bold font-mono-tabular text-[#F1F3F5]">
                  {isFounderAccount ? (
                    <span className="text-[#FBBF24]">∞ Ilimitado (Fundador)</span>
                  ) : (
                    `${profile.linkCoins.toLocaleString('es-ES')} LC`
                  )}
                </p>
                <p className="mt-1 text-[11px] text-[#9CA3AF]">
                  {isFounderAccount
                    ? 'Envía Link Coins y regalos sin descuento de saldo.'
                    : 'Recarga Link Coins o envía regalos desde tu monedero.'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#20252E] flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#F1F3F5] flex items-center gap-1.5">
                    <Crown
                      className={`w-3.5 h-3.5 ${
                        isVipActive(
                          profile.isVip,
                          profile.vipExpiresAt,
                          isFounderAccount
                        )
                          ? 'text-[#FBBF24]'
                          : 'text-[#8B93A1]'
                      }`}
                    />
                    {profile.isFounder
                      ? 'Fundador · VIP incluido'
                      : isVipActive(profile.isVip, profile.vipExpiresAt)
                      ? 'Suscripción VIP activa'
                      : 'VIP Comunitario'}
                  </p>
                  <p className="text-[11px] text-[#8B93A1]">$10 / mes · PayPal / QR</p>
                </div>
                <button
                  type="button"
                  onClick={() => openEconomy('wallet')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                >
                  Monedero
                </button>
              </div>

              {isFounderAccount && (
                <button
                  type="button"
                  onClick={() => setFounderTransferModal({ open: true })}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1E1A11] hover:bg-[#2A2315] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Regalar Link Coins (Admin)</span>
                </button>
              )}
            </div>

            <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#F1F3F5]">
                Estado de Vitrinas
              </h2>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#D1D5DB]">
                  <span className="flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-[#E2A43B]" />
                    Progresión gratis ({rankProgress.xp.toLocaleString('es-ES')} XP)
                  </span>
                  <span className="font-mono-tabular">
                    Rango {rankProgress.rankLevel} / {RANKS_CATALOG.length}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#D1D5DB]">
                  <span className="flex items-center gap-2">
                    <Gift className="w-3.5 h-3.5 text-[#E2A43B]" />
                    Regalos recibidos
                  </span>
                  <span className="font-mono-tabular">
                    {totalReceivedGifts} · 29 catálogo
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleNavigate('refugio')}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1A1F27] hover:bg-[#232934] border border-[#2A313E] text-xs font-semibold text-[#F1F3F5] cursor-pointer transition-colors"
              >
                Ver vitrinas y privacidad
              </button>
            </div>
          </aside>
        </div>
      </main>

      <BottomNav
        activeNav={activeNav}
        isFounder={isFounderAccount}
        unreadPrivateMessagesCount={unreadPrivateMessagesCount}
        pendingFriendRequestsCount={pendingFriendRequestsCount}
        pendingPurchaseRequestsCount={pendingPurchaseRequestsCount}
        onNavigate={handleNavigate}
        onOpenFriendRequests={handleOpenFriendRequests}
      />

      {economyModalState.open && (
        <EconomyModal
          profile={profile}
          initialFocus={economyModalState.focus}
          initialSendMode={economyModalState.sendMode}
          initialRecipient={economyModalState.recipient ?? null}
          purchaseRequests={purchaseRequests}
          walletTransactions={walletTransactions}
          extraPlayers={Object.values(socialSnapshot.playersById)}
          blockedIds={mutuallyBlockedIds}
          onClose={() => setEconomyModalState({ open: false })}
          onOpenFounderChat={handleOpenFounderDirectChat}
          onOpenFounderPanel={
            isFounderAccount
              ? () => {
                  setEconomyModalState({ open: false });
                  handleNavigate('founder');
                }
              : undefined
          }
          onSubmitPurchaseRequest={handleSubmitPurchaseRequest}
          onBundleGiftRedeemed={({ gift, unit }) => {
            const existingIdx = profile.receivedGifts.findIndex(
              (item) => item.giftId === gift.id
            );
            const nextReceived = [...profile.receivedGifts];
            if (existingIdx >= 0) {
              nextReceived[existingIdx] = {
                ...nextReceived[existingIdx],
                count: nextReceived[existingIdx].count + 1,
                lastDateLabel: 'Ahora',
              };
            } else {
              nextReceived.unshift({
                giftId: gift.id,
                count: 1,
                direction: 'received',
                fromOrToTag: '',
                lastDateLabel: 'Ahora',
              });
            }
            const nextUnits = [unit, ...(profile.receivedGiftUnits ?? [])];
            handleUpdateProfile({
              ...profile,
              receivedGifts: nextReceived,
              receivedGiftUnits: nextUnits,
            });
          }}
          onOpenVitrina={() => {
            setEconomyModalState({ open: false });
            setRefugioInitialTab('regalos');
            handleNavigate('refugio');
          }}
          wheelExtraTickets={wheelState.extraTickets}
          onOpenWheel={() => {
            setEconomyModalState({ open: false });
            setWheelModalOpen(true);
          }}
          onOpenMedals={() => {
            setEconomyModalState({ open: false });
            setBundleMedalModalOpen(true);
          }}
          onWalletTransferCompleted={({ recipient, amount, gift, result }) => {
            if (
              !isFounderAccount &&
              typeof result.updatedBalance === 'number'
            ) {
              handleUpdateProfile({
                ...profile,
                linkCoins: result.updatedBalance,
              });
            } else if (!isFounderAccount) {
              handleUpdateProfile({
                ...profile,
                linkCoins: Math.max(0, profile.linkCoins - amount),
              });
            }

            if (gift) {
              const { senderXp } = resolveGiftXpSummary(gift, isFounderAccount);
              awardXpToCurrentProfile(
                profile,
                senderXp,
                `Regalo enviado (${gift.name})`
              );
            } else if (amount > 0) {
              enqueueCelebration({
                id: `lc-send-${recipient.id}-${amount}-${Date.now()}`,
                mode: 'linkcoin_gift',
                direction: 'sent',
                amount,
                counterpartyName: recipient.gamerTag,
                isFounderExempt: isFounderAccount,
              });
            }

            fetchWalletTransactions(profile.id, socialSnapshot.playersById)
              .then(setWalletTransactions)
              .catch(() => {});

            if (recipient.id !== profile.id && !result.handledByAtomicRpc) {
              sendNotificationToRecipientsInSupabase({
                recipientIds: [recipient.id],
                senderId: profile.id,
                type: gift ? 'gift' : 'coins',
                title: gift
                  ? `${profile.gamerTag} te envió un regalo`
                  : `${profile.gamerTag} te envió Link Coins`,
                message: gift
                  ? `Recibiste "${gift.name}" de ${profile.gamerTag}.`
                  : `Recibiste +${amount.toLocaleString('es-ES')} Link Coins de ${profile.gamerTag}.`,
              }).catch(() => {});
            }

            if (visitedPlayer && visitedPlayer.id === recipient.id) {
              fetchUserGiftLogsSummary(recipient.id, {}, { includeUnitDetails: false })
                .then((summary) =>
                  setVisitedReceivedGifts(summary.receivedGifts)
                )
                .catch(() => {});
            }
          }}
        />
      )}

      {founderTransferModal.open && isFounderAccount && (
        <FounderCoinTransferModal
          profile={profile}
          players={Object.values(socialSnapshot.playersById)}
          initialRecipientId={founderTransferModal.recipientId}
          playerCoinExtras={playerCoinExtras}
          transfers={coinTransfers}
          onTransferCoins={handleGrantLinkCoins}
          onClose={() => setFounderTransferModal({ open: false })}
        />
      )}

      {founderGiftBundleModal.open && isFounderAccount && (
        <FounderGiftBundleModal
          profile={profile}
          initialRecipient={founderGiftBundleModal.recipient}
          extraPlayersById={socialSnapshot.playersById}
          onBundleDelivered={async () => {
            await refreshPurchaseRequestsNow();
          }}
          onClose={() =>
            setFounderGiftBundleModal({ open: false, recipient: null })
          }
        />
      )}

      {bundleMedalModalOpen && (
        <BundleMedalRedeemModal
          profile={profile}
          onVouchersChanged={(next) =>
            setWalletBundleVouchers((prev) =>
              prev &&
              prev.userId === next.userId &&
              prev.tactical_picks_remaining === next.tactical_picks_remaining &&
              prev.vip_picks_remaining === next.vip_picks_remaining &&
              prev.medals_picks_remaining === next.medals_picks_remaining &&
              prev.vouchers_redeemed === next.vouchers_redeemed
                ? prev
                : next
            )
          }
          onClose={() => {
            setBundleMedalModalOpen(false);
            setWalletBundleVouchers(getUserBundleVouchers(profile.id));
          }}
        />
      )}

      {privacyOpen && (
        <PrivacySettingsModal
          privacy={profile.privacy}
          onSavePrivacy={handleSavePrivacy}
          onClose={() => setPrivacyOpen(false)}
        />
      )}

      <SignOutConfirmModal
        open={signOutConfirmOpen}
        onConfirm={handleResetSession}
        onCancel={() => setSignOutConfirmOpen(false)}
      />

      <DeleteAccountConfirmModal
        open={deleteAccountConfirmOpen}
        gamerTag={profile.gamerTag}
        onDeleted={handleResetSession}
        onCancel={() => setDeleteAccountConfirmOpen(false)}
      />

      {privateChatTarget && (
        <PrivateChatModal
          targetPlayer={privateChatTarget}
          currentUser={profile}
          friendshipStatus={getFriendshipStatus(privateChatTarget.id)}
          messages={privateChats[privateChatTarget.id] ?? []}
          messageReactions={chatMessageReactions}
          purchaseRequests={purchaseRequests}
          initialDraft={privateChatInitialDraft}
          onSendMessage={(text, voiceNote, imageUrl) =>
            handleSendPrivateMessage(
              privateChatTarget.id,
              text,
              voiceNote,
              imageUrl
            )
          }
          onApprovePurchaseRequest={
            isFounderAccount ? handleApprovePurchaseRequest : undefined
          }
          onMarkPurchasePending={
            isFounderAccount ? handleMarkPurchasePending : undefined
          }
          onCancelPurchaseRequest={
            isFounderAccount ? handleCancelPurchaseRequest : undefined
          }
          onToggleMessageReaction={(msg, reaction) =>
            handleToggleChatMessageReaction(msg, reaction)
          }
          onDeleteMessage={(msg) =>
            handleDeleteDirectMessage(privateChatTarget.id, msg)
          }
          onBlockAndReport={(player, reason) =>
            handleBlockPlayer(player.id, reason)
          }
          blockedIds={mutuallyBlockedIds}
          incomingCall={
            incomingPrivateCall?.callerId === privateChatTarget.id
              ? incomingPrivateCall
              : null
          }
          autoAcceptCall={
            autoAcceptPrivateCall?.callerId === privateChatTarget.id
              ? autoAcceptPrivateCall
              : null
          }
          onClearIncomingCall={(callId) => {
            setIncomingPrivateCall((prev) =>
              prev && (!callId || prev.callId === callId) ? null : prev
            );
            setAutoAcceptPrivateCall((prev) =>
              prev && (!callId || prev.callId === callId) ? null : prev
            );
          }}
          onVisitProfile={() => {
            const target = privateChatTarget;
            setPrivateChatInitialDraft('');
            setPrivateChatTarget(null);
            setVisitedPlayer(target);
          }}
          onOpenSendGift={() => {
            const target = privateChatTarget;
            setPrivateChatInitialDraft('');
            setPrivateChatTarget(null);
            setSendGiftModalState({ recipient: target });
          }}
          onMarkMessagesAsRead={(peerId) => {
            handleMarkDirectMessagesAsRead(peerId).catch(() => {});
          }}
          onResolvedPeerProfile={handleResolvedPeerProfile}
          onClose={() => {
            setPrivateChatInitialDraft('');
            setAutoAcceptPrivateCall(null);
            setPrivateChatTarget(null);
          }}
        />
      )}

      {sendGiftModalState && (
        <SendGiftModal
          initialRecipient={sendGiftModalState.recipient}
          initialGiftId={sendGiftModalState.giftId}
          initialMode={sendGiftModalState.initialMode}
          extraPlayers={Object.values(socialSnapshot.playersById)}
          blockedIds={mutuallyBlockedIds}
          profile={profile}
          onSendGift={handleSendGiftToPlayer}
          onBundleGiftRedeemed={({ gift, unit }) => {
            const existingIdx = profile.receivedGifts.findIndex(
              (item) => item.giftId === gift.id
            );
            const nextReceived = [...profile.receivedGifts];
            if (existingIdx >= 0) {
              nextReceived[existingIdx] = {
                ...nextReceived[existingIdx],
                count: nextReceived[existingIdx].count + 1,
                lastDateLabel: 'Ahora',
              };
            } else {
              nextReceived.unshift({
                giftId: gift.id,
                count: 1,
                direction: 'received',
                fromOrToTag: '',
                lastDateLabel: 'Ahora',
              });
            }
            const nextUnits = [unit, ...(profile.receivedGiftUnits ?? [])];
            handleUpdateProfile({
              ...profile,
              receivedGifts: nextReceived,
              receivedGiftUnits: nextUnits,
            });
          }}
          onOpenVitrina={() => {
            setSendGiftModalState(null);
            setRefugioInitialTab('regalos');
            handleNavigate('refugio');
          }}
          onOpenEconomy={(focus) => openEconomy(focus)}
          onOpenFounderChat={handleOpenFounderDirectChat}
          onClose={() => setSendGiftModalState(null)}
        />
      )}

      {notificationsOpen && (
        <NotificationsModal
          notifications={visibleNotifications}
          initialTab={notificationsInitialTab}
          unreadMessagesCount={unreadPrivateMessagesCount}
          pendingRequestsCount={pendingFriendRequestsCount}
          receivedGifts={profile.receivedGifts}
          receivedGiftUnits={profile.receivedGiftUnits}
          systemNotificationPermission={notifPermission}
          onRequestSystemNotifications={() => {
            handleRequestSystemNotifications().catch(() => {});
          }}
          onMarkAllRead={handleMarkAllNotificationsRead}
          onMarkRead={handleMarkNotificationRead}
          onDeleteNotification={handleDeleteNotification}
          onClearAllNotifications={handleClearAllNotifications}
          onAcceptRequest={handleAcceptNotificationRequest}
          onRejectRequest={handleRejectNotificationRequest}
          onOpenPrivateChatFromNotif={handleOpenPrivateChatFromNotif}
          onOpenSquadFromNotif={handleOpenSquadFromNotif}
          onOpenFeedFromNotif={handleOpenFeedFromNotif}
          onOpenRefugioFromNotif={handleOpenRefugioFromNotif}
          onOpenFounderPanelFromNotif={handleOpenFounderPanelFromNotif}
          onOpenEconomyFromNotif={handleOpenEconomyFromNotif}
          onOpenCreatorZoneFromNotif={handleOpenCreatorZoneFromNotif}
          onOpenFriendRequests={handleOpenFriendRequests}
          onClose={() => {
            setNotificationsOpen(false);
            setNotificationsInitialTab('todas');
          }}
        />
      )}

      {connectedPlayersOpen && (
        <ConnectedPlayersModal
          currentUserId={profile.id}
          players={visibleOnlinePublicPlayers}
          recentPlayers={visibleRecentRegisteredPlayers}
          acceptedFriendIds={effectiveFriendIds}
          outgoingPendingIds={effectivePendingIds}
          incomingPendingIds={socialSnapshot.incomingPendingIds}
          blockedPlayers={blockedByMePlayers}
          busyPlayerId={socialBusyPlayerId}
          onSendFriendRequest={handleSendFriendRequest}
          onAcceptFriendRequest={handleAcceptFriendRequest}
          onOpenPrivateChat={safeOpenPrivateChat}
          onOpenSendGift={(player) => setSendGiftModalState({ recipient: player })}
          onBlockPlayer={handleBlockPlayer}
          onUnblockPlayer={handleUnblockPlayer}
          onVisitPlayer={safeVisitPlayer}
          onClose={() => setConnectedPlayersOpen(false)}
        />
      )}

      {playerSearchOpen && (
        <PlayerSearchModal
          currentUserId={profile.id}
          acceptedFriendIds={effectiveFriendIds}
          outgoingPendingIds={effectivePendingIds}
          incomingPendingIds={socialSnapshot.incomingPendingIds}
          blockedIds={mutuallyBlockedIds}
          onlinePlayerIds={onlinePublicIdsSet}
          busyPlayerId={socialBusyPlayerId}
          onSendFriendRequest={handleSendFriendRequest}
          onAcceptFriendRequest={handleAcceptFriendRequest}
          onOpenPrivateChat={safeOpenPrivateChat}
          onVisitPlayer={safeVisitPlayer}
          onClose={() => setPlayerSearchOpen(false)}
        />
      )}

      {onlineFriendsOpen && (
        <OnlineFriendsModal
          friends={visibleOnlineFriends}
          incomingPendingPlayers={incomingPendingPlayers}
          blockedPlayers={blockedByMePlayers}
          busyPlayerId={socialBusyPlayerId}
          onAcceptFriendRequest={handleAcceptFriendRequest}
          onRejectFriendRequest={handleRemoveFriend}
          onOpenChat={safeOpenPrivateChat}
          onOpenSendGift={(player) => setSendGiftModalState({ recipient: player })}
          onRemoveFriend={handleRemoveFriend}
          onBlockPlayer={handleBlockPlayer}
          onUnblockPlayer={handleUnblockPlayer}
          onVisitPlayer={safeVisitPlayer}
          onClose={() => setOnlineFriendsOpen(false)}
        />
      )}

      {friendRequestsModalOpen && (
        <FriendRequestsModal
          requests={incomingPendingPlayers}
          busyPlayerId={socialBusyPlayerId}
          onAcceptRequest={handleAcceptFriendRequest}
          onRejectRequest={handleRemoveFriend}
          onVisitPlayer={safeVisitPlayer}
          onGoToFriends={() => {
            setVisitedPlayer(null);
            setRefugioInitialTab('amigos');
            setActiveNav('refugio');
            scrollToTopInstant(mainRef.current);
          }}
          onOpenPlayerSearch={() => setPlayerSearchOpen(true)}
          onClose={() => setFriendRequestsModalOpen(false)}
        />
      )}

      {passwordRecoveryModalOpen && (
        <PasswordRecoveryModal
          onComplete={(recovered) => {
            setPasswordRecoveryModalOpen(false);
            if (recovered) {
              setProfile(recovered);
            }
          }}
          onClose={() => setPasswordRecoveryModalOpen(false)}
        />
      )}

      <CreateSquadModal
        open={createSquadOpen}
        creating={creatingSquad}
        errorMessage={createSquadError}
        leaderName={profile.gamerTag}
        onCreate={handleCreateTacticalSquad}
        onClose={() => setCreateSquadOpen(false)}
      />

      {tutorialModalOpen && (
        <WelcomeTutorialModal
          profile={profile}
          onComplete={handleFinishOrSkipTutorial}
          onSkip={handleFinishOrSkipTutorial}
          onNavigate={handleNavigate}
        />
      )}

      <SafetyPrivacyPolicyModal
        open={privacyPolicyModalOpen}
        onOpenTutorial={() => setTutorialModalOpen(true)}
        onOpenSupport={() => {
          setSupportPrefill(null);
          setSupportModalOpen(true);
        }}
        onRequestDeleteAccount={() => setDeleteAccountConfirmOpen(true)}
        onClose={() => setPrivacyPolicyModalOpen(false)}
      />

      {creatorTutorialOpen && (
        <CreatorTutorialModal
          profile={profile}
          onComplete={handleFinishOrSkipCreatorTutorial}
          onSkip={handleFinishOrSkipCreatorTutorial}
          onNavigate={handleNavigate}
        />
      )}

      {medalsCatalogOpen && (
        <TacticalMedalsCatalogModal
          profile={profile}
          extraPlayersById={socialSnapshot.playersById}
          bundleMedalMode={medalsCatalogBundleMode}
          onOwnLinkCoinsChanged={(newBalance) => {
            if (!isFounderAccount) {
              handleUpdateProfile({
                ...profile,
                linkCoins: newBalance,
              });
            }
          }}
          onOpenFounderChat={handleOpenFounderDirectChat}
          onClose={() => {
            setMedalsCatalogOpen(false);
            setMedalsCatalogBundleMode(false);
          }}
        />
      )}

      {wheelModalOpen && (
        <TacticalWheelModal
          open={wheelModalOpen}
          profile={profile}
          isFounder={isFounderAccount}
          prizes={wheelPrizes}
          wheelState={wheelState}
          loading={wheelLoading}
          onClose={() => setWheelModalOpen(false)}
          onBuyTickets={async (pack: WheelTicketPack) => {
            const res = await buyWheelTickets({
              userId: profile.id,
              isFounder: isFounderAccount,
              pack,
              currentLinkCoins: profile.linkCoins,
              currentState: wheelState,
            });
            setWheelState(res.nextState);
            if (res.ok && !isFounderAccount && res.lcSpent > 0) {
              const nextCoins =
                typeof res.newLinkCoins === 'number'
                  ? res.newLinkCoins
                  : Math.max(0, profile.linkCoins - res.lcSpent);
              handleUpdateProfile({
                ...profile,
                linkCoins: nextCoins,
              });
            }
            if (res.ok) {
              showXpFeedback(res.message);
            }
            return { ok: res.ok, message: res.message };
          }}
          onResetReached={() => {
            fetchWheelStateAndPrizes(profile.id).then(({ prizes, state }) => {
              setWheelPrizes(prizes);
              setWheelState(state);
            });
          }}
          onSpin={async (): Promise<WheelSpinActionResult> => {
            const res = await spinTacticalWheel({
              userId: profile.id,
              isFounder: isFounderAccount,
              prizes: wheelPrizes,
              currentState: wheelState,
            });
            setWheelState(res.nextState);
            if (!res.ok || !res.winningPrize) {
              return {
                ok: false,
                message: res.message,
                winningIndex: 0,
              };
            }

            const prize = res.winningPrize;
            let rankedUp = false;
            let newRankName: string | undefined;

            // Mantener LC/XP sin alterar economía para Fundador; pero si sale regalo/ítem de vitrina,
            // SIEMPRE persistirlo en gift_logs y actualizar la vitrina (costo 0 LC, sin descontar saldo).
            if (!isFounderAccount) {
              if (prize.type === 'lc') {
                if (typeof res.newLinkCoins === 'number') {
                  handleUpdateProfile({
                    ...profile,
                    linkCoins: res.newLinkCoins,
                  });
                } else if (!res.handledByRpc) {
                  handleUpdateProfile({
                    ...profile,
                    linkCoins: (profile.linkCoins ?? 0) + prize.value,
                  });
                }
              } else if (prize.type === 'xp') {
                const applied = applyXpGainToProfile(profile, prize.value);
                rankedUp = applied.rankedUp;
                newRankName = applied.newRank.name;
                handleUpdateProfile(applied.profile);
              }
            }

            if (prize.type === 'tactical_gift' && prize.gift) {
              const gift = prize.gift;
              const nowIso = new Date().toISOString();

              // Persistir de forma real en gift_logs (fuente real de la vitrina propia y ajena)
              const [giftLogRes, giftTxId] = await Promise.all([
                insertGiftLogRow({
                  senderId: profile.id,
                  receiverId: profile.id,
                  gift,
                  isFree: true,
                  coinsSpentOverride: 0,
                  senderXp: 0,
                  receiverXp: 0,
                }),
                insertGiftTransactionRow({
                  senderId: profile.id,
                  receiverId: profile.id,
                  gift,
                  isFounder: isFounderAccount,
                  coinsCostOverride: 0,
                }),
              ]);

              const insertedId =
                giftLogRes.id || giftTxId || `wheel-${gift.id}-${Date.now()}`;
              if (giftLogRes.id) {
                seenGiftLogIdsRef.current.add(String(giftLogRes.id));
              }

              // Actualización optimista inmediata en la vitrina local
              const existingIdx = profile.receivedGifts.findIndex(
                (item) => item.giftId === gift.id
              );
              const nextReceived = [...profile.receivedGifts];
              if (existingIdx >= 0) {
                nextReceived[existingIdx] = {
                  ...nextReceived[existingIdx],
                  count: nextReceived[existingIdx].count + 1,
                  fromOrToTag: 'Ruleta Táctica',
                  lastDateLabel: 'Ahora',
                };
              } else {
                nextReceived.unshift({
                  giftId: gift.id,
                  count: 1,
                  direction: 'received',
                  fromOrToTag: 'Ruleta Táctica',
                  lastDateLabel: 'Ahora',
                });
              }
              const newUnit: UserGiftUnitRecord = {
                id: insertedId,
                giftId: gift.id,
                senderId: profile.id,
                senderTag: 'Premio · Ruleta Táctica',
                senderAvatar: profile.avatarUrl,
                isSelfPurchase: true,
                coinsSpent: 0,
                createdAtIso: nowIso,
                createdAtLabel: formatGiftDateTimeLabel(nowIso),
              };
              handleUpdateProfile({
                ...profile,
                receivedGifts: nextReceived,
                receivedGiftUnits: [
                  newUnit,
                  ...(profile.receivedGiftUnits ?? []),
                ],
              });

              // Forzar recarga real de la vitrina desde Supabase (propia y perfil visitado si coincide)
              fetchUserGiftLogsSummary(
                profile.id,
                { [profile.id]: profile.gamerTag },
                {
                  includeUnitDetails: true,
                  avatarById: profile.avatarUrl
                    ? { [profile.id]: profile.avatarUrl }
                    : {},
                }
              )
                .then((summary) => {
                  if (summary.receivedGifts.length > 0) {
                    for (const row of summary.receivedRawLogs) {
                      if (row.id) seenGiftLogIdsRef.current.add(String(row.id));
                    }
                    setProfile((current) =>
                      current && current.id === profile.id
                        ? {
                            ...current,
                            receivedGifts: summary.receivedGifts,
                            receivedGiftUnits: summary.receivedGiftUnits,
                          }
                        : current
                    );
                    if (visitedPlayer?.id === profile.id) {
                      setVisitedReceivedGifts(summary.receivedGifts);
                    }
                  }
                })
                .catch(() => {});
            }

            // Registrar giro real en la Ruleta Táctica para mérito repetible "Suerte"
            // Se envía meritResult al modal para celebrar el desbloqueo DESPUÉS del giro
            let meritResult: Awaited<ReturnType<typeof trackMeritAction>> | undefined;
            try {
              meritResult = await trackMeritAction('luck', 1);
              if (meritResult.ok && meritResult.unlocked) {
                const label = meritResult.medalName || 'Suerte';
                showXpFeedback(
                  `¡Medalla obtenida: "${label}"! Ahora tienes x${meritResult.totalOwned}.`,
                  true
                );
              }
            } catch (err) {
              console.warn(
                '[COD LINK][TacticalWheel] No se pudo actualizar el progreso de Suerte:',
                err
              );
            }

            return {
              ok: true,
              message: res.message,
              winningPrize: prize,
              winningIndex: res.winningIndex,
              spinSource: res.spinSource,
              rankedUp,
              newRankName,
              meritResult,
            };
          }}
        />
      )}

      {supportModalOpen && (
        <SupportTicketModal
          open={supportModalOpen}
          profile={profile}
          routeHint={`/${activeNav}`}
          prefill={supportPrefill}
          onClose={() => {
            setSupportModalOpen(false);
            setSupportPrefill(null);
          }}
        />
      )}

      {xpToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed z-50 bottom-20 lg:bottom-6 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-sm px-3.5 py-2.5 rounded-xl border shadow-xl text-xs font-semibold flex items-center gap-2 ${
            xpToast.rankedUp
              ? 'bg-[#211A0E] border-[#E2A43B]/60 text-[#FBBF24]'
              : 'bg-[#14171C] border-[#2C3340] text-[#E5E7EB]'
          }`}
        >
          <Shield className="w-4 h-4 text-[#E2A43B] shrink-0" aria-hidden="true" />
          <span>{xpToast.text}</span>
        </div>
      )}
    </div>
  );
}
