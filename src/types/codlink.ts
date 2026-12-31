export type PlayerRole = 'Rusher' | 'Sniper' | 'IGL' | 'Soporte' | 'Flex';
export type PlayerGender = 'male' | 'female';
export type FounderFrameStyle = 'founder_png' | 'original_glow' | 'none';

export type NavDestination =
  | 'feed'
  | 'armeria'
  | 'escuadra'
  | 'privados'
  | 'creadores'
  | 'anuncios'
  | 'refugio'
  | 'founder';

export type FeedCategory =
  | 'Todo'
  | 'Comunidad'
  | 'Victoria'
  | 'Armería'
  | 'Anuncio';

export type PostCategory = Exclude<FeedCategory, 'Todo'>;

export type PrivacyLevel = 'todos' | 'amigos' | 'solo_yo';
export type ContactPrivacyMode = 'publico' | 'privado';

export interface PrivacySettings {
  badges: PrivacyLevel;
  rank: PrivacyLevel;
  friends: PrivacyLevel;
  wall: PrivacyLevel;
  gifts: PrivacyLevel;
  contactMode?: ContactPrivacyMode;
  showCodUidPublic?: boolean;
}

export type FriendshipStatus =
  | 'none'
  | 'pending'
  | 'incoming_pending'
  | 'friends';

export interface RankItem {
  id: string;
  order: number;
  name: string;
  tierLabel: string;
  minPoints: number;
  primaryColor: string;
  secondaryColor: string;
  /** Ruta preparada para archivo PNG recortado sin fondo */
  pngAssetSlot: string;
  shape:
    | 'chevron-1'
    | 'chevron-2'
    | 'wing-bronze'
    | 'wing-silver'
    | 'shield-cobalt'
    | 'shield-steel'
    | 'crest-amber'
    | 'crest-crimson'
    | 'star-emerald'
    | 'star-platinum'
    | 'crown-legend'
    | 'apex-mythic';
}

export type GiftAcquisitionType = 'Gratis' | 'Link Coins' | 'PayPal';

export interface GiftItem {
  id: string;
  order: number;
  name: string;
  tier?: 'normal' | 'vip';
  isVipExclusive?: boolean;
  acquisition: GiftAcquisitionType;
  coinCost: number;
  usdPrice?: number;
  /** Conserva el fondo original completo de cada ícono de regalo */
  originalBgStyle: string;
  accentColor: string;
  iconKey: string;
  bucketName?: string;
  storagePath?: string;
  originalAssetSlot: string;
  fallbackAssetSlot?: string;
}

export interface UserGiftRecord {
  giftId: string;
  count: number;
  direction: 'received' | 'sent';
  fromOrToTag: string;
  lastDateLabel: string;
}

export interface UserGiftUnitRecord {
  id: string;
  giftId: string;
  senderId: string;
  senderTag: string;
  senderAvatar?: string;
  isSelfPurchase: boolean;
  coinsSpent: number;
  createdAtIso: string;
  createdAtLabel: string;
}

export type RecoveryChannel = 'email' | 'phone';

export interface UserProfile {
  id: string;
  email?: string;
  recoveryEmail?: string;
  phone?: string;
  authProvider?: 'password' | 'google' | 'facebook';
  gamerTag: string;
  codUid: string;
  role: PlayerRole;
  gender?: PlayerGender | null;
  statusText: string;
  avatarUrl: string;
  equippedRankId: string;
  unlockedRankIds: string[];
  xp: number;
  rankLevel: number;
  completedTaskIds?: string[];
  likedPostXpIds?: string[];
  awardedFriendXpIds?: string[];
  syncedGiftLogIds?: string[];
  isVip: boolean;
  vipExpiresAt?: string | null;
  isFounder?: boolean;
  isCreator?: boolean;
  isVerifiedCreator?: boolean;
  creatorStatus?: CreatorApplicationStatus;
  creatorPlatform?: CreatorMainPlatform | string;
  creatorDisplayName?: string;
  creatorChannelUrl?: string;
  creatorBio?: string;
  creatorRequestedAt?: string | null;
  creatorActivatedAt?: string | null;
  creatorPaymentRef?: string;
  creatorFeePaid?: boolean;
  creatorPayoutInfo?: string;
  creatorPaymentMethod?: string;
  whatsappUrl?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
  founderFrameStyle?: FounderFrameStyle | null;
  linkCoins: number;
  receivedGifts: UserGiftRecord[];
  receivedGiftUnits?: UserGiftUnitRecord[];
  sentGifts: UserGiftRecord[];
  privacy: PrivacySettings;
  friendIds: string[];
  pendingFriendIds: string[];
  blockedIds?: string[];
  onboardingCompleted: boolean;
  profileCompleted?: boolean;
  hasSeenOnboarding?: boolean;
  hasSeenCreatorOnboarding?: boolean;
  isBanned?: boolean;
  banReason?: string | null;
  bannedAt?: string | null;
  createdAt: string;
}

export interface OtherPlayerProfile {
  id: string;
  gamerTag: string;
  codUid: string;
  role: PlayerRole;
  gender?: PlayerGender | null;
  statusText: string;
  avatarUrl: string;
  equippedRankId: string;
  unlockedRankIds: string[];
  xp?: number;
  rankLevel?: number;
  isVip: boolean;
  vipExpiresAt?: string | null;
  isFounder?: boolean;
  isCreator?: boolean;
  isVerifiedCreator?: boolean;
  creatorStatus?: CreatorApplicationStatus;
  creatorPlatform?: CreatorMainPlatform | string;
  creatorDisplayName?: string;
  creatorChannelUrl?: string;
  creatorBio?: string;
  creatorPayoutInfo?: string;
  creatorPaymentMethod?: string;
  whatsappUrl?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
  founderFrameStyle?: FounderFrameStyle | null;
  isOnline?: boolean;
  lastSeen?: string;
  friendsList: { id: string; gamerTag: string; role: PlayerRole }[];
  receivedGifts: UserGiftRecord[];
  privacy: PrivacySettings;
  isBanned?: boolean;
  banReason?: string | null;
  bannedAt?: string | null;
}

export interface NormalizedFriendship {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: 'pending' | 'accepted' | 'blocked';
  updatedAt?: string;
}

export interface FeedComment {
  id: string;
  authorId?: string;
  authorName: string;
  authorAvatar: string;
  authorRankId: string;
  authorIsVip: boolean;
  authorVipExpiresAt?: string | null;
  authorGender?: PlayerGender | null;
  authorIsFounder?: boolean;
  authorIsVerifiedCreator?: boolean;
  authorFounderFrameStyle?: FounderFrameStyle | null;
  text: string;
  createdAtLabel: string;
}

export type ReactionType = string;

export type ChatReactionType = string;

export interface ChatMessageReactionSummary {
  counts: Record<string, number>;
  userReactions: ChatReactionType[];
}

export type ShareChannel = 'internal_feed' | 'link_copy' | 'external_share';

export interface VictoryHighlight {
  title?: string;
  mode: string;
  result: string;
  kdaOrKills: string;
  mapName: string;
  squadName?: string;
  isMvp: boolean;
}

export interface FeedEventMeta {
  eventId?: string;
  title: string;
  modalityLabel: string;
  durationLabel: string;
  startDateLabel: string;
  rewardDetails: string;
  rulesSummary: string;
  entryFee?: string;
}

export interface FeedPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  authorRankId: string;
  authorIsVip: boolean;
  authorVipExpiresAt?: string | null;
  authorGender?: PlayerGender | null;
  authorIsFounder?: boolean;
  authorIsVerifiedCreator?: boolean;
  authorFounderFrameStyle?: FounderFrameStyle | null;
  isPinned?: boolean;
  category: PostCategory;
  content: string;
  imageUrl?: string;
  imageAlt?: string;
  matchSummary?: string;
  victoryMeta?: VictoryHighlight;
  armeriaMeta?: {
    classTitle?: string;
    weaponName: string;
    weaponClass?: string;
    playstyleRole?: string;
    mode: 'MJ' | 'BR';
    gunsmithCode?: string;
    attachments: string[];
  };
  eventMeta?: FeedEventMeta;
  createdAtLabel: string;
  reactions: Record<string, number>;
  userReactions: ReactionType[];
  sharesCount?: number;
  comments: FeedComment[];
}

export type AnnouncementCategory = 'Novedad' | 'Evento' | 'Torneo' | 'Regalos';

export interface AnnouncementItem {
  id: string;
  title: string;
  category: AnnouncementCategory;
  body: string;
  authorId?: string;
  authorName: string;
  authorIsFounder: boolean;
  pinnedToFeed: boolean;
  createdAtLabel: string;
}

export interface LinkCoinBundleItem {
  kind: 'lc' | 'tactical_gift' | 'vip_gift' | 'wheel_ticket' | 'medal';
  label: string;
  quantity: number;
}

export interface LinkCoinPackage {
  id: string;
  coins: number;
  bonusCoins: number;
  usdPrice: number;
  label: string;
  imageUrl?: string;
  isCombo?: boolean;
  badgeLabel?: string;
  bundleBreakdown?: LinkCoinBundleItem[];
}

export interface SquadInviteMeta {
  mode: 'MJ Ranked' | 'Battle Royale' | 'Buscar y Destruir' | 'Torneo / Scrim';
  neededRole: PlayerRole | 'Cualquier rol';
  slotsOpen: number;
  joinedTags: string[];
}

export interface VoiceNoteMeta {
  audioUrl: string;
  audioBlob?: Blob;
  durationSec: number;
  transcript?: string;
  waveform?: number[];
}

export type PurchaseRequestStatus = 'pendiente' | 'aprobado' | 'cancelado';

export interface PurchaseRequestRecord {
  id: string;
  userId: string;
  username: string;
  gamerTag: string;
  gameId: string;
  requestType: 'link_coins' | 'vip' | 'creator_event_lot';
  packageId?: string;
  packageName: string;
  coinsAmount: number;
  usdAmount: number;
  paymentMethod: 'paypal' | 'binance_pay';
  receiptUrl: string;
  status: PurchaseRequestStatus;
  createdAt?: string | null;
  createdAtLabel: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderRankId: string;
  senderIsVip: boolean;
  senderVipExpiresAt?: string | null;
  senderGender?: PlayerGender | null;
  senderIsFounder?: boolean;
  senderIsVerifiedCreator?: boolean;
  senderFounderFrameStyle?: FounderFrameStyle | null;
  text: string;
  imageUrl?: string;
  timestampLabel: string;
  createdAtIso?: string;
  readAt?: string | null;
  isOptimistic?: boolean;
  squadInvite?: SquadInviteMeta;
  voiceNote?: VoiceNoteMeta;
  systemType?: 'join' | 'leave';
}

export interface SquadChannel {
  id: string;
  name: string;
  modeLabel: string;
  activeMembers: number;
  description: string;
}

export type TacticalSquadMemberRole = 'leader' | 'member';

export interface TacticalSquadMember {
  id: string;
  squadId: string;
  userId: string;
  role: TacticalSquadMemberRole;
  micOn?: boolean;
  audioOn?: boolean;
  camOn?: boolean;
  joinedAt?: string | null;
  profile?: OtherPlayerProfile;
}

export type PrivateCallMode = 'voice' | 'video';

export interface IncomingPrivateCall {
  callId: string;
  callerId: string;
  callerName: string;
  callerAvatar: string;
  mode: PrivateCallMode;
  createdAt: string;
}

export type SquadJoinMode = 'abierta' | 'solicitud';

export type SquadRequestType = 'solicitud' | 'invitacion';

export type SquadRequestStatus = 'pendiente' | 'aceptada' | 'rechazada';

export interface SquadRequestRecord {
  id: string;
  squadId: string;
  userId: string;
  leaderUserId?: string;
  requestType: SquadRequestType;
  status: SquadRequestStatus;
  createdAt?: string | null;
  createdAtLabel: string;
  userProfile?: OtherPlayerProfile;
}

export interface TacticalSquad {
  id: string;
  name: string;
  mode?: string;
  specialty: string;
  description?: string;
  coverImageUrl?: string;
  leaderId: string;
  leaderName?: string;
  joinMode: SquadJoinMode;
  maxMembers: number;
  createdAt?: string | null;
  members: TacticalSquadMember[];
}

export interface ArmeriaLoadout {
  id: string;
  classTitle?: string;
  weaponName: string;
  weaponClass: string;
  playstyleRole?: string;
  mode: 'MJ' | 'BR';
  gunsmithCode: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  authorRankId: string;
  authorIsVip: boolean;
  authorVipExpiresAt?: string | null;
  authorGender?: PlayerGender | null;
  authorIsFounder?: boolean;
  authorFounderFrameStyle?: FounderFrameStyle | null;
  imageUrl: string;
  attachments: string[];
  tacticalNote: string;
}

export interface CoinTransferRecord {
  id: string;
  recipientId: string;
  recipientTag: string;
  amount: number;
  note: string;
  grantedBy: string;
  createdAtLabel: string;
}

export interface WalletTransactionRecord {
  id: string;
  txType: 'sent' | 'received' | 'gift_sent' | 'gift_received' | 'recharge';
  amount: number;
  isIncoming: boolean;
  counterpartyId?: string;
  counterpartyTag?: string;
  giftName?: string;
  giftIcon?: string;
  description: string;
  createdAtLabel: string;
}

export type NotificationCategory =
  | 'todas'
  | 'mensajes'
  | 'solicitudes'
  | 'actividad';

export interface NotificationItem {
  id: string;
  category: Exclude<NotificationCategory, 'todas'>;
  subtype:
    | 'private_message'
    | 'squad_message'
    | 'friend_request'
    | 'squad_invite'
    | 'reaction'
    | 'comment'
    | 'share'
    | 'gift'
    | 'coins'
    | 'vip_paid'
    | 'vip_gift'
    | 'vip_payment_report'
    | 'purchase_request'
    | 'purchase_status'
    | 'creator_request'
    | 'creator_status';
  actorId: string;
  actorName: string;
  actorAvatar: string;
  actorIsVip?: boolean;
  actorVipExpiresAt?: string | null;
  actorGender?: PlayerGender | null;
  actorIsFounder?: boolean;
  actorFounderFrameStyle?: FounderFrameStyle | null;
  title: string;
  preview: string;
  createdAtLabel: string;
  read: boolean;
  targetPostId?: string;
  targetChannelId?: string;
  targetSquadId?: string;
  requestStatus?: 'pending' | 'accepted' | 'rejected';
}

export interface FounderTopGiftStat {
  giftName: string;
  totalSent: number;
  founderFreeCount: number;
  totalCoinsMoved: number;
}

export interface FounderVipSubscriptionRecord {
  id: string;
  userId: string;
  gamerTag?: string;
  avatarUrl?: string;
  isVip: boolean;
  giftedByFounder: boolean;
  grantedByEmail?: string | null;
  expiresAt?: string | null;
  createdAt?: string | null;
}

export interface FounderWheelActivityRecord {
  id: string;
  userId: string;
  gamerTag?: string;
  avatarUrl?: string;
  prizeLabel: string;
  prizeType: 'lc' | 'xp' | 'vip_gift' | 'tactical_gift';
  prizeValue: number;
  giftId?: string | null;
  source: 'free' | 'ticket' | 'founder_test';
  createdAt: string;
}

export interface FounderWheelSummary {
  totalSpins: number;
  freeSpins: number;
  ticketSpins: number;
  founderTestSpins: number;
  totalPaidTicketsHeld: number;
  recentActivity: FounderWheelActivityRecord[];
  usedFallback?: boolean;
}

export interface FounderPanelMetrics {
  topGifts: FounderTopGiftStat[];
  tacticalGiftsSentCount?: number;
  vipGiftsSentCount?: number;
  founderFreeGiftsCount?: number;
  giftCoinsMovedTotal?: number;
  activeVipCount: number;
  giftedByFounderCount: number;
  totalVipRecordsCount: number;
  totalRegisteredUsers: number;
  vipSubscriptions: FounderVipSubscriptionRecord[];
  wheelSummary?: FounderWheelSummary;
  loadedAt: string;
}

export type CreatorMainPlatform =
  | 'TikTok'
  | 'Facebook'
  | 'Instagram'
  | 'YouTube'
  | 'Kick';

export type CreatorApplicationStatus =
  | 'none'
  | 'pending'
  | 'in_review'
  | 'approved'
  | 'rejected';

export interface FounderCreatorAccountRecord {
  id: string;
  gamerTag: string;
  email?: string | null;
  codUid: string;
  role: PlayerRole;
  avatarUrl: string;
  isVip: boolean;
  vipExpiresAt?: string | null;
  isFounder: boolean;
  isCreator?: boolean;
  isVerifiedCreator: boolean;
  creatorStatus: CreatorApplicationStatus;
  creatorPlatform?: CreatorMainPlatform | string;
  creatorDisplayName?: string;
  creatorChannelUrl?: string;
  creatorBio?: string;
  creatorRequestedAt?: string | null;
  creatorActivatedAt?: string | null;
  creatorPaymentRef?: string;
  creatorFeePaid?: boolean;
  creatorPayoutInfo?: string;
  creatorPaymentMethod?: string;
  whatsappUrl?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
  founderFrameStyle?: FounderFrameStyle | null;
  gender?: PlayerGender | null;
  isOnline?: boolean;
  isBanned?: boolean;
  banReason?: string | null;
  bannedAt?: string | null;
  createdAt?: string | null;
}

export type CreatorVideoSourceType = 'upload' | 'link';

export interface CreatorVideoRecord {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorAvatar: string;
  creatorRankId: string;
  creatorIsVip: boolean;
  creatorVipExpiresAt?: string | null;
  creatorGender?: PlayerGender | null;
  creatorIsFounder: boolean;
  creatorIsVerifiedCreator: boolean;
  creatorFounderFrameStyle?: FounderFrameStyle | null;
  title: string;
  description: string;
  videoUrl: string;
  sourceType: CreatorVideoSourceType;
  thumbnailUrl?: string;
  supportsCount: number;
  supportedByCurrentUser: boolean;
  createdAt?: string | null;
  createdAtLabel: string;
}

export type CreatorEventType =
  | 'sorteo'
  | 'torneo'
  | 'evento_escuadra'
  | 'dinamica';

export type CreatorEventDurationDays = 2 | 3 | 4;

export type CreatorEventModality = 'squads' | 'internal';

export type CreatorEventStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'pending_payment'
  | 'active'
  | 'closed'
  | 'pendiente'
  | 'aprobado'
  | 'cerrado'
  | 'rechazado';

export type CreatorEventParticipantPaymentStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected';

export interface CreatorEventParticipantRecord {
  id: string;
  eventId: string;
  userId: string;
  gamerTag: string;
  avatarUrl: string;
  role: PlayerRole;
  isVip: boolean;
  vipExpiresAt?: string | null;
  isFounder: boolean;
  isVerifiedCreator: boolean;
  founderFrameStyle?: FounderFrameStyle | null;
  gender?: PlayerGender | null;
  squadName?: string;
  paymentRef?: string;
  paymentStatus: CreatorEventParticipantPaymentStatus;
  joinedAt?: string | null;
  joinedAtLabel: string;
}

export interface CreatorEventRecord {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorAvatar: string;
  creatorRankId: string;
  creatorIsVip: boolean;
  creatorVipExpiresAt?: string | null;
  creatorGender?: PlayerGender | null;
  creatorIsFounder: boolean;
  creatorIsVerifiedCreator: boolean;
  creatorFounderFrameStyle?: FounderFrameStyle | null;
  eventType: CreatorEventType;
  modality: CreatorEventModality;
  durationDays: CreatorEventDurationDays;
  title: string;
  description: string;
  prizeOrRules: string;
  rewardDetails: string;
  entryFee: string;
  coverImageUrl?: string;
  eventDate: string;
  eventDateLabel: string;
  status: CreatorEventStatus;
  isClosed: boolean;
  publishedToFeed?: boolean;
  maxParticipants?: number | null;
  publishPaymentRef?: string;
  publishFeePaid: boolean;
  creatorPaymentMethod?: string;
  creatorPayoutInfo?: string;
  participantsCount: number;
  isParticipating: boolean;
  myParticipation?: CreatorEventParticipantRecord | null;
  participants: CreatorEventParticipantRecord[];
  createdAt?: string | null;
  createdAtLabel: string;
}

export interface ArmoryVictoryRecord {
  id: string;
  authorId: string;
  tacticalNote: string;
  imageUrl?: string;
  victoryMeta?: VictoryHighlight;
  createdAtLabel: string;
}

