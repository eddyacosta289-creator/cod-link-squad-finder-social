import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crosshair,
  Crown,
  Edit3,
  Eye,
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
  Trophy,
  Unlock,
  UserCheck,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { scrollToTopInstant } from '../utils/scroll';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { ALL_GIFTS_CATALOG, getGiftById } from '../data/gifts';
import {
  RANKS_CATALOG,
  XP_TASKS_CATALOG,
  calculateRankProgress,
  getRankById,
} from '../data/ranks';
import { OPERATOR_AVATAR_PRESETS } from '../data/seedFeed';
import { useLanguage } from '../context/LanguageContext';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import {
  formatGiftDisplayName,
  getCompleteStorageGiftsCatalog,
} from '../services/giftStorageService';
import { getGiftFinalPrice } from '../services/progressionService';
import {
  uploadAvatarMedia,
  uploadPostImageMedia,
} from '../services/mediaStorageService';
import {
  updateSocialLinksInSupabase,
} from '../services/creatorService';
import {
  FOUNDER_BADGE_LABEL,
  FOUNDER_COD_UID,
  FOUNDER_GAMER_TAG,
  isFounderEmail,
  isStrictFounderAccount,
  isVipActive,
  normalizeCodUidDigits,
  validateFounderReservation,
} from '../services/sessionService';
import { fetchUserMedalsPublic } from '../services/tacticalMedalsService';
import { FounderScheduleNotice } from './FounderScheduleNotice';
import {
  ArmeriaLoadout,
  ArmoryVictoryRecord,
  FeedPost,
  FounderFrameStyle,
  GiftItem,
  NavDestination,
  OtherPlayerProfile,
  PlayerGender,
  PlayerRole,
  PrivacyLevel,
  ReactionType,
  ShareChannel,
  TacticalSquad,
  UserProfile,
  WalletTransactionRecord,
} from '../types/codlink';
import { AccountSettingsPanel } from './AccountSettingsPanel';
import { PostInteractionSnapshot } from './ArmeriaView';
import { AvatarCropModal } from './AvatarCropModal';
import { FounderVipConfirmModal } from './FounderVipConfirmModal';
import { GiftArtwork } from './GiftArtwork';
import { OperatorAvatar } from './OperatorAvatar';
import {
  PostInteractionsBar,
  PostShareContext,
} from './PostInteractionsBar';
import { RankEmblem } from './RankEmblem';
import {
  InviteCodLinkButton,
  SocialShortcutChips,
} from './SocialShortcutChips';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';
import { MedalPurchaseRequestSection } from './FounderMedalsTabPanel';
import { TacticalMedalsShowcase } from './TacticalMedalsShowcase';
import { BundleVoucherBanner } from './BundleVoucherBanner';
import { GiftPreviewModal } from './GiftPreviewModal';
import {
  GiftUnitsDetailModal,
  VitrinaCompletaModal,
  VitrinaTab,
  groupReceivedGiftsByGiftId,
} from './VitrinaCompletaModal';

interface RefugioProfileProps {
  profile: UserProfile;
  onlineFriendsCount: number;
  onlinePlayerIds?: Set<string>;
  walletTransactions?: WalletTransactionRecord[];
  incomingPendingPlayers?: OtherPlayerProfile[];
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  tacticalSquads?: TacticalSquad[];
  myPosts?: FeedPost[];
  myLoadouts?: ArmeriaLoadout[];
  myVictories?: ArmoryVictoryRecord[];
  extraInteractionsById?: Record<string, PostInteractionSnapshot>;
  onOpenCreateSquad?: () => void;
  onOpenTacticalSquad?: (squadId: string) => void;
  onUpdateProfile: (next: UserProfile) => void;
  onAcceptFriendRequest?: (playerId: string) => void;
  onRejectFriendRequest?: (playerId: string) => void;
  onOpenEconomy: (focus?: 'coins' | 'vip' | 'wallet' | 'send' | 'history') => void;
  onOpenPrivacy: () => void;
  onOpenOnlineFriends: () => void;
  onOpenFriendRequests?: () => void;
  onOpenSendGiftFromShowcase: (
    giftId?: string,
    initialMode?: 'self' | 'other'
  ) => void;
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
  onRecordVictory?: (input: {
    title?: string;
    mode: string;
    mapName: string;
    kdaOrKills: string;
    result: string;
    squadName?: string;
    isMvp: boolean;
    tacticalNote: string;
    imageUrl?: string;
    shareToFeed: boolean;
  }) => Promise<void> | void;
  blockedByMeIds?: string[];
  blockedReasonsById?: Record<string, string>;
  onUnblockPlayer?: (playerId: string) => void;
  onOpenTutorial?: () => void;
  onOpenWheel?: () => void;
  wheelFreeRemaining?: number;
  wheelExtraTickets?: number;
  onOpenPlayerSearch?: () => void;
  onNavigate?: (dest: NavDestination) => void;
  hasAppUpdate?: boolean;
  isUpdatingApp?: boolean;
  onUpdateApp?: () => void;
  onResetSession: () => void;
  onRequestSignOut?: () => void;
  onRequestDeleteAccount?: () => void;
  initialSectionTab?:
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
    | null;
}

const ROLES: PlayerRole[] = ['Rusher', 'Sniper', 'IGL', 'Soporte', 'Flex'];

type GiftTab = 'recibidos' | 'enviados' | 'catalogo' | 'vip';
type RefugioSectionTab =
  | 'resumen'
  | 'amigos'
  | 'medallas'
  | 'regalos'
  | 'ajustes';

function normalizeRefugioTab(
  tab?: RefugioProfileProps['initialSectionTab']
): RefugioSectionTab {
  switch (tab) {
    case 'amigos':
    case 'social':
      return 'amigos';
    case 'medallas':
      return 'medallas';
    case 'regalos':
    case 'progresion':
      return 'regalos';
    case 'ajustes':
      return 'ajustes';
    case 'armas':
    case 'monedero':
    case 'creador':
    case 'resumen':
    default:
      return 'resumen';
  }
}

const VICTORY_MODES_REFUGIO = [
  'Ranked MJ',
  'Battle Royale Escuadra',
  'Torneo',
  'Scrim',
  'Buscar y Destruir',
  'Punto Caliente',
  'Dominio',
];

const REFUGIO_VICTORY_EXAMPLE = {
  title: 'Victoria Ranked MJ — Punto Caliente',
  mode: 'Ranked MJ',
  result: 'Victoria 150-112 · MVP de partida · Racha clave en punto final',
  squadName: 'Escuadra COD LINK',
  mapName: 'Standoff',
  kdaOrKills: '29/7 · MVP',
  note: 'Rotación rápida al último punto con escuadra completa y control total de spawns.',
};

const PRIVACY_LABEL = {
  todos: 'Todos',
  amigos: 'Solo amigos',
  solo_yo: 'Solo yo',
};

export const RefugioProfile: React.FC<RefugioProfileProps> = ({
  profile,
  onlineFriendsCount,
  onlinePlayerIds,
  walletTransactions = [],
  incomingPendingPlayers = [],
  extraPlayersById = {},
  tacticalSquads = [],
  myPosts = [],
  myLoadouts = [],
  myVictories = [],
  extraInteractionsById = {},
  onOpenCreateSquad,
  onOpenTacticalSquad,
  onUpdateProfile,
  onAcceptFriendRequest,
  onRejectFriendRequest,
  onOpenEconomy,
  onOpenPrivacy,
  onOpenOnlineFriends,
  onOpenFriendRequests,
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
  onRecordVictory,
  blockedByMeIds,
  blockedReasonsById = {},
  onUnblockPlayer,
  onOpenTutorial,
  onOpenWheel,
  wheelFreeRemaining = 0,
  wheelExtraTickets = 0,
  onOpenPlayerSearch,
  onNavigate,
  hasAppUpdate = false,
  isUpdatingApp = false,
  onUpdateApp,
  onResetSession,
  onRequestSignOut,
  onRequestDeleteAccount,
  initialSectionTab = null,
}) => {
  const { lang, t } = useLanguage();
  const { openPhotoViewer } = useProfilePhotoViewer();
  const isFounder = isStrictFounderAccount(profile);
  const totalWheelTickets =
    Math.max(0, wheelFreeRemaining) + Math.max(0, wheelExtraTickets);
  const [sectionTab, setSectionTab] = useState<RefugioSectionTab>(() =>
    normalizeRefugioTab(initialSectionTab)
  );
  const [founderToolsOpen, setFounderToolsOpen] = useState(
    initialSectionTab === 'creador'
  );
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const photoPickerRef = useRef<HTMLDivElement | null>(null);
  const weaponsSectionRef = useRef<HTMLDivElement | null>(null);
  const rankProgressSectionRef = useRef<HTMLElement | null>(null);
  const [medalsCount, setMedalsCount] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    if (!profile.id) {
      setMedalsCount(0);
      return;
    }
    fetchUserMedalsPublic(profile.id)
      .then((records) => {
        if (cancelled) return;
        setMedalsCount(Array.isArray(records) ? records.length : 0);
      })
      .catch(() => {
        // Keep current count on transient failure
      });
    return () => {
      cancelled = true;
    };
  }, [profile.id]);

  const switchSectionTab = (next: RefugioSectionTab) => {
    setSectionTab(next);
    scrollToTopInstant();
  };

  const scrollToRefugioTarget = (getEl: () => HTMLElement | null) => {
    setSectionTab('resumen');
    window.setTimeout(() => {
      const target = getEl();
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  useEffect(() => {
    if (initialSectionTab) {
      setSectionTab(normalizeRefugioTab(initialSectionTab));
      if (initialSectionTab === 'creador' && isFounder) {
        setFounderToolsOpen(true);
      }
    }
  }, [initialSectionTab, isFounder]);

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
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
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
  const completeGiftsCatalog = useMemo(
    () => getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG),
    []
  );
  const tacticalGiftsCatalog = useMemo(
    () =>
      completeGiftsCatalog.filter(
        (g) => !g.isVipExclusive && g.tier !== 'vip'
      ),
    [completeGiftsCatalog]
  );
  const vipGiftsCatalog = useMemo(
    () =>
      completeGiftsCatalog.filter(
        (g) => Boolean(g.isVipExclusive) || g.tier === 'vip'
      ),
    [completeGiftsCatalog]
  );
  const resolveDisplayGift = (giftId: string): GiftItem | undefined =>
    completeGiftsCatalog.find((g) => g.id === giftId) ?? getGiftById(giftId);
  const [socialEditorOpen, setSocialEditorOpen] = useState(false);
  const [whatsappDraft, setWhatsappDraft] = useState(profile.whatsappUrl ?? '');
  const [tiktokDraft, setTiktokDraft] = useState(profile.tiktokUrl ?? '');
  const [facebookDraft, setFacebookDraft] = useState(profile.facebookUrl ?? '');
  const [savingSocialLinks, setSavingSocialLinks] = useState(false);
  const [socialLinksFeedback, setSocialLinksFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Registro rápido en Muro de Victorias desde Refugio
  const [victoryFormOpen, setVictoryFormOpen] = useState(false);
  const [victoryTitleDraft, setVictoryTitleDraft] = useState('');
  const [victoryModeDraft, setVictoryModeDraft] = useState(
    VICTORY_MODES_REFUGIO[0]
  );
  const [victorySquadDraft, setVictorySquadDraft] = useState('');
  const [victoryMapDraft, setVictoryMapDraft] = useState('');
  const [victoryKillsDraft, setVictoryKillsDraft] = useState('');
  const [victoryResultDraft, setVictoryResultDraft] = useState('');
  const [victoryIsMvpDraft, setVictoryIsMvpDraft] = useState(true);
  const [victoryNoteDraft, setVictoryNoteDraft] = useState('');
  const [victoryImageUrl, setVictoryImageUrl] = useState<string | undefined>(
    undefined
  );
  const [victoryImageUploading, setVictoryImageUploading] = useState(false);
  const [victoryImageError, setVictoryImageError] = useState('');
  const [victoryShareToFeed, setVictoryShareToFeed] = useState(true);
  const [savingVictory, setSavingVictory] = useState(false);
  const [victoryBanner, setVictoryBanner] = useState('');
  const [vitrinaCompletaOpen, setVitrinaCompletaOpen] = useState(false);
  const [vitrinaCompletaTab, setVitrinaCompletaTab] =
    useState<VitrinaTab>('vitrina');
  const [selectedGiftDetail, setSelectedGiftDetail] = useState<{
    gift: GiftItem;
    count: number;
  } | null>(null);
  const [inspectedCatalogGift, setInspectedCatalogGift] =
    useState<GiftItem | null>(null);

  const equippedRank = getRankById(profile.equippedRankId);
  const rankProgress = calculateRankProgress(profile.xp ?? 0);
  const effectiveVip = isVipActive(
    profile.isVip,
    profile.vipExpiresAt,
    isFounder
  );
  const effectiveUnlockedRankIds = isFounder
    ? RANKS_CATALOG.map((r) => r.id)
    : (() => {
        const savedIds = Array.isArray(profile.unlockedRankIds)
          ? profile.unlockedRankIds.filter((id) =>
              RANKS_CATALOG.some((r) => r.id === id)
            )
          : [];
        const savedMaxOrder = savedIds.reduce((maxOrder, id) => {
          const match = RANKS_CATALOG.find((r) => r.id === id);
          return match ? Math.max(maxOrder, match.order) : maxOrder;
        }, 1);
        const profileRankLevel =
          typeof profile.rankLevel === 'number' &&
          Number.isFinite(profile.rankLevel)
            ? Math.max(1, Math.min(RANKS_CATALOG.length, Math.floor(profile.rankLevel)))
            : 1;
        const maxOrder = Math.max(
          rankProgress.rankLevel,
          profileRankLevel,
          savedMaxOrder,
          equippedRank.order
        );
        const unlockedSet = new Set<string>([
          ...rankProgress.unlockedRankIds,
          ...savedIds,
          ...RANKS_CATALOG.filter((r) => r.order <= maxOrder).map((r) => r.id),
        ]);
        return RANKS_CATALOG.filter((r) => unlockedSet.has(r.id)).map(
          (r) => r.id
        );
      })();

  const handleCopyUid = () => {
    if (!profile.codUid) return;
    navigator.clipboard?.writeText(profile.codUid).catch(() => {});
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 1800);
  };

  const handleSaveSocialLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSocialLinks) return;
    setSocialLinksFeedback(null);
    setSavingSocialLinks(true);
    try {
      const res = await updateSocialLinksInSupabase({
        profile,
        whatsappInput: whatsappDraft,
        tiktokInput: tiktokDraft,
        facebookInput: facebookDraft,
      });
      setSocialLinksFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        onUpdateProfile({
          ...profile,
          whatsappUrl: res.whatsappUrl,
          tiktokUrl: res.tiktokUrl,
          facebookUrl: res.facebookUrl,
        });
        setWhatsappDraft(res.whatsappUrl ?? '');
        setTiktokDraft(res.tiktokUrl ?? '');
        setFacebookDraft(res.facebookUrl ?? '');
      }
    } finally {
      setSavingSocialLinks(false);
    }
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
    if (isFounderEmail(profile.email)) {
      if (trimmedUid && normalizeCodUidDigits(trimmedUid) !== FOUNDER_COD_UID) {
        setUidError(
          `La cuenta del Director Fundador conserva exclusivamente el ID ${FOUNDER_COD_UID}.`
        );
        return;
      }
      onUpdateProfile({
        ...profile,
        codUid: FOUNDER_COD_UID,
      });
      setEditingUid(false);
      return;
    }
    if (trimmedUid.length > 0 && trimmedUid.length < 4) {
      setUidError(
        'Si ingresas tu ID de COD: Mobile, debe tener al menos 4 dígitos (o déjalo vacío).'
      );
      return;
    }
    if (trimmedUid) {
      const reservationErr = validateFounderReservation({
        email: profile.email,
        gamerTag: profile.gamerTag,
        codUid: trimmedUid,
      });
      if (reservationErr) {
        setUidError(reservationErr);
        return;
      }
    }
    onUpdateProfile({
      ...profile,
      codUid: trimmedUid,
    });
    setEditingUid(false);
  };

  const handleToggleShowCodUidPublic = () => {
    onUpdateProfile({
      ...profile,
      privacy: {
        ...profile.privacy,
        showCodUidPublic: !(profile.privacy.showCodUidPublic === true),
      },
    });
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
    const hasCompletedFields =
      Boolean(profile.profileCompleted) || Boolean(profile.gender);
    onUpdateProfile({
      ...profile,
      role,
      ...(hasCompletedFields
        ? { profileCompleted: true, onboardingCompleted: true }
        : {}),
    });
  };

  const handleGenderChange = (gender: PlayerGender) => {
    const hasCompletedFields = Boolean(profile.profileCompleted) || true;
    onUpdateProfile({
      ...profile,
      gender,
      ...(hasCompletedFields
        ? { profileCompleted: true, onboardingCompleted: true }
        : {}),
    });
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

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarUploadError('');
    setPendingAvatarFile(file);
  };

  const handleConfirmCroppedAvatar = async (croppedFile: File) => {
    setAvatarUploadError('');
    setAvatarUploading(true);
    try {
      const publicUrl = await uploadAvatarMedia(croppedFile);
      onUpdateProfile({ ...profile, avatarUrl: publicUrl });
      setPendingAvatarFile(null);
      setPhotoPickerOpen(false);
      setPhotoSavedHint(true);
      setTimeout(() => setPhotoSavedHint(false), 2800);
    } catch (err) {
      setAvatarUploadError(
        err instanceof Error
          ? err.message
          : 'No se pudo subir la imagen a Supabase Storage.'
      );
      setPendingAvatarFile(null);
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

  const handleVictoryImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVictoryImageError('');
    setVictoryImageUploading(true);
    try {
      const publicUrl = await uploadPostImageMedia(file);
      setVictoryImageUrl(publicUrl);
    } catch (err) {
      setVictoryImageError(
        err instanceof Error
          ? err.message
          : 'No se pudo subir la captura de victoria.'
      );
    } finally {
      setVictoryImageUploading(false);
    }
  };

  const handleFillRefugioVictoryExample = () => {
    setVictoryTitleDraft(REFUGIO_VICTORY_EXAMPLE.title);
    setVictoryModeDraft(REFUGIO_VICTORY_EXAMPLE.mode);
    setVictoryResultDraft(REFUGIO_VICTORY_EXAMPLE.result);
    setVictorySquadDraft(REFUGIO_VICTORY_EXAMPLE.squadName);
    setVictoryMapDraft(REFUGIO_VICTORY_EXAMPLE.mapName);
    setVictoryKillsDraft(REFUGIO_VICTORY_EXAMPLE.kdaOrKills);
    setVictoryIsMvpDraft(true);
    setVictoryNoteDraft(REFUGIO_VICTORY_EXAMPLE.note);
  };

  const handleSubmitRefugioVictory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRecordVictory || savingVictory) return;
    const cleanTitle = victoryTitleDraft.trim();
    const cleanSquad = victorySquadDraft.trim();
    const cleanNote = victoryNoteDraft.trim();
    const cleanResult = victoryResultDraft.trim() || '#1 / Victoria';
    const cleanKills = victoryKillsDraft.trim() || (victoryIsMvpDraft ? 'MVP' : 'Victoria');
    const cleanMap = victoryMapDraft.trim() || 'COD: Mobile';

    setSavingVictory(true);
    try {
      await onRecordVictory({
        title: cleanTitle || undefined,
        mode: victoryModeDraft,
        mapName: cleanMap,
        kdaOrKills: cleanKills,
        result: cleanResult,
        squadName: cleanSquad || undefined,
        isMvp: victoryIsMvpDraft,
        tacticalNote:
          cleanNote ||
          [
            cleanTitle || `Partida ganada en ${victoryModeDraft}`,
            cleanResult,
            cleanSquad ? `Escuadra: ${cleanSquad}` : '',
          ]
            .filter(Boolean)
            .join(' · '),
        imageUrl: victoryImageUrl,
        shareToFeed: victoryShareToFeed,
      });
      setVictoryTitleDraft('');
      setVictorySquadDraft('');
      setVictoryNoteDraft('');
      setVictoryKillsDraft('');
      setVictoryResultDraft('');
      setVictoryMapDraft('');
      setVictoryImageUrl(undefined);
      setVictoryFormOpen(false);
      setVictoryBanner(
        victoryShareToFeed
          ? 'Victoria guardada en tu Muro y compartida en el Feed Táctico.'
          : 'Victoria guardada en tu Muro personal del Refugio.'
      );
      window.setTimeout(() => setVictoryBanner(''), 3500);
    } finally {
      setSavingVictory(false);
    }
  };

  const groupedReceivedGifts = groupReceivedGiftsByGiftId(
    profile.receivedGifts,
    profile.receivedGiftUnits
  );
  const totalReceivedCount = groupedReceivedGifts.reduce(
    (sum, item) => sum + item.count,
    0
  );
  const totalSentCount = profile.sentGifts.reduce(
    (sum, item) => sum + item.count,
    0
  );

  const handleUpdateGiftsPrivacy = (nextLevel: PrivacyLevel) => {
    onUpdateProfile({
      ...profile,
      privacy: {
        ...profile.privacy,
        gifts: nextLevel,
      },
    });
  };

  const blockedSet = new Set(profile.blockedIds ?? []);
  const acceptedFriendIds = Array.from(
    new Set(profile.friendIds.filter((id) => !blockedSet.has(id)))
  );
  const acceptedFriendsCount = acceptedFriendIds.length;
  const isFriendOnline = (friend: OtherPlayerProfile): boolean => {
    if (onlinePlayerIds) return onlinePlayerIds.has(friend.id);
    return Boolean(friend.isOnline);
  };
  const friendsProfiles = acceptedFriendIds
    .map((id) => extraPlayersById[id])
    .filter((p): p is OtherPlayerProfile => Boolean(p))
    .sort((a, b) => {
      const aOnline = isFriendOnline(a) ? 1 : 0;
      const bOnline = isFriendOnline(b) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return a.gamerTag.localeCompare(b.gamerTag, 'es');
    });

  const myBlockedIds = Array.from(
    new Set(blockedByMeIds ?? profile.blockedIds ?? [])
  );

  return (
    <div className="space-y-4 sm:space-y-5 max-w-full overflow-x-hidden">
      {/* Cabecera de identidad del Refugio — Tactical HUD & Obsidian Gold */}
      <section className="hud-panel hud-grid-bg hud-brackets rounded-xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 pb-2.5 border-b border-[#253247]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 hud-bevel-sm bg-[#0E1E2B] border border-[#00E5FF]/45 text-[11px] font-bold uppercase tracking-wider text-[#67E8F9]">
            <Shield className="w-3.5 h-3.5 text-[#00E5FF]" aria-hidden="true" />
            <span>{t('whereAmI')}</span>
          </span>

          <button
            type="button"
            onClick={() => onOpenEconomy('wallet')}
            title={t('walletTitle')}
            className="inline-flex items-center gap-1.5 px-3 py-1 hud-bevel-sm bg-[#1A160B] hover:bg-[#262010] border border-[#F5C451]/55 text-[11px] font-bold font-mono-tabular text-[#F5C451] cursor-pointer transition-colors"
          >
            <Coins className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
            <span>
              {isFounder
                ? t('unlimitedFounder')
                : `${profile.linkCoins.toLocaleString(
                    lang === 'en' ? 'en-US' : 'es-ES'
                  )} LC`}
            </span>
          </button>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="relative shrink-0 hud-hex-shield">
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
                className="relative z-10 block cursor-zoom-in hover:opacity-95 transition-opacity focus:outline-none focus-visible:drop-shadow-[0_0_8px_rgba(245,196,81,0.85)]"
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
                  shape="hex"
                />
              </button>
              {/* Rango equipado sin fondo */}
              <div className="absolute -bottom-2 -right-2 z-20 pointer-events-none">
                <RankEmblem rank={equippedRank} size="md" />
              </div>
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
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 hud-bevel-sm bg-[#F5C451]/18 border border-[#F5C451]/65 text-[11px] font-bold uppercase tracking-wider text-[#F5C451]">
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    {FOUNDER_BADGE_LABEL}
                  </span>
                )}
                {(profile.isCreator || profile.isVerifiedCreator) && (
                  <VerifiedCreatorBadge size="sm" />
                )}
                {effectiveVip && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 hud-bevel-sm bg-[#F5C451]/12 border border-[#F5C451]/45 text-[11px] font-bold tracking-wider text-[#F5C451]">
                    <Crown className="w-3 h-3" aria-hidden="true" />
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
                      <span className="text-[#8B93A1]">
                        {t('idOptionalUnset')}
                      </span>
                    )}
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-[#9CA3AF]"
                      title={
                        profile.privacy.showCodUidPublic === true
                          ? t('showIdPublicOnShort')
                          : t('showIdPublicOffShort')
                      }
                    >
                      {profile.privacy.showCodUidPublic === true ? (
                        <>
                          <Eye className="w-3 h-3 text-[#E2A43B]" aria-hidden="true" />
                          <span>{t('idPublicBadge')}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 text-[#E2A43B]" aria-hidden="true" />
                          <span>{t('idProtectedBadge')}</span>
                        </>
                      )}
                    </span>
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
                      <span>{profile.codUid ? t('editId') : t('addId')}</span>
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSaveUid}
                    className="w-full mt-1 p-3 rounded-xl bg-[#0F1216] border border-[#262C36] space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <input
                        type="text"
                        inputMode="numeric"
                        required={false}
                        value={uidDraft}
                        onChange={(e) => setUidDraft(e.target.value)}
                        placeholder={t('idPlaceholderOptional')}
                        maxLength={24}
                        className="min-h-[34px] w-48 sm:w-56 px-2.5 py-1 rounded-lg bg-[#0B0D10] border border-[#E2A43B] text-xs font-mono-tabular text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#E2A43B] text-[#0B0D10] text-xs font-semibold cursor-pointer"
                      >
                        {t('save')}
                      </button>
                      {!isFounderEmail(profile.email) && uidDraft.trim() && (
                        <button
                          type="button"
                          onClick={() => setUidDraft('')}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1A1F28] border border-[#2C3442] text-[#9CA3AF] hover:text-[#F1F3F5] text-xs cursor-pointer"
                        >
                          {t('leaveEmpty')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUid(false);
                          setUidError('');
                        }}
                        className="min-h-[34px] px-2 py-1 rounded-lg bg-[#1A1F28] text-[#9CA3AF] hover:text-[#F1F3F5] text-xs cursor-pointer"
                      >
                        {t('cancel')}
                      </button>
                    </div>
                    <p className="flex items-start gap-1.5 text-[11px] text-[#34D399] font-medium leading-snug">
                      <Lock
                        className="w-3.5 h-3.5 shrink-0 text-[#34D399] mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        Opcional y privado — puedes registrarte solo con tu apodo/alias.
                      </span>
                    </p>
                    <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#1E232D]">
                      <div className="min-w-0">
                        <p
                          id="refugio-edit-uid-public-label"
                          className="text-[11px] font-semibold text-[#F1F3F5]"
                        >
                          {t('showIdPublic')}
                        </p>
                        <p className="text-[10px] text-[#8B93A1]">
                          {profile.privacy.showCodUidPublic === true
                            ? t('showIdPublicOnShort')
                            : t('showIdPublicOffShort')}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={profile.privacy.showCodUidPublic === true}
                        aria-labelledby="refugio-edit-uid-public-label"
                        onClick={handleToggleShowCodUidPublic}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                          profile.privacy.showCodUidPublic === true
                            ? 'bg-[#E2A43B] border-[#E2A43B]'
                            : 'bg-[#1D222B] border-[#323A49]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                            profile.privacy.showCodUidPublic === true
                              ? 'translate-x-4 bg-[#0B0D10]'
                              : 'translate-x-0.5 bg-[#9CA3AF]'
                          }`}
                        />
                      </button>
                    </div>
                    <p className="flex items-start gap-1.5 text-[11px] text-[#9CA3AF] leading-snug">
                      <Shield
                        className="w-3.5 h-3.5 shrink-0 text-[#E2A43B] mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{t('antiPhishingNote')}</span>
                    </p>
                    {uidError && (
                      <span className="block text-[11px] text-[#FCA5A5]">
                        {uidError}
                      </span>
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
              {/* Accesos directos a redes sociales */}
              {(profile.whatsappUrl ||
                profile.tiktokUrl ||
                profile.facebookUrl) && (
                <div className="mt-2.5">
                  <SocialShortcutChips
                    whatsappUrl={profile.whatsappUrl}
                    tiktokUrl={profile.tiktokUrl}
                    facebookUrl={profile.facebookUrl}
                    compact
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Acciones principales del Refugio — Botones biselados HUD */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleOpenPhotoPicker(true)}
            className="h-9 px-3 py-1.5 hud-bevel-btn bg-[#131822] hover:bg-[#1D2636] border border-[#2C384E] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
            <span>Cambiar foto</span>
          </button>

          <button
            type="button"
            onClick={() => switchSectionTab('amigos')}
            className="h-9 px-3 py-1.5 hud-bevel-btn bg-[#0E1E24] hover:bg-[#132931] border border-[#00E5FF]/45 text-xs font-semibold text-[#E0F9FF] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 text-[#00E5FF]" aria-hidden="true" />
            <span>Amigos</span>
            <span className="px-1.5 py-0.5 rounded-sm bg-[#00E5FF]/20 text-[#67E8F9] font-mono-tabular font-bold text-[10px]">
              {acceptedFriendsCount}
            </span>
            {onlineFriendsCount > 0 && (
              <span
                title={`${onlineFriendsCount} en línea`}
                className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]"
              />
            )}
          </button>

          {incomingPendingPlayers.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (onOpenFriendRequests) {
                  onOpenFriendRequests();
                  return;
                }
                switchSectionTab('amigos');
              }}
              className="h-9 px-3 py-1.5 hud-bevel-btn bg-[#241D0F] hover:bg-[#312714] border border-[#FACC15]/60 text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_14px_rgba(250,204,21,0.16)]"
            >
              <span>Solicitudes ({incomingPendingPlayers.length})</span>
            </button>
          )}

          {onOpenCreateSquad && (
            <button
              type="button"
              onClick={onOpenCreateSquad}
              className="h-9 px-3.5 py-1.5 hud-bevel-btn bg-[#F5C451] hover:bg-[#E5B83B] text-[#0A0D12] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_16px_rgba(245,196,81,0.22)]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Crear Escuadra</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSocialLinksFeedback(null);
              setWhatsappDraft(profile.whatsappUrl ?? '');
              setTiktokDraft(profile.tiktokUrl ?? '');
              setFacebookDraft(profile.facebookUrl ?? '');
              setSocialEditorOpen((v) => !v);
            }}
            className={`h-9 px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              socialEditorOpen
                ? 'bg-[#0F233A] border-[#38BDF8]/65 text-[#BAE6FD]'
                : 'bg-[#151A22] hover:bg-[#1D2430] border-[#2C3442] text-[#7DD3FC]'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mis redes (WA / TT / FB)</span>
          </button>

          <InviteCodLinkButton inviterTag={profile.gamerTag} />

          {isFounder && onOpenFounderPanel && (
            <button
              type="button"
              onClick={onOpenFounderPanel}
              className="h-9 px-3 py-1.5 rounded-lg bg-[#1E242E] hover:bg-[#28303D] border border-[#E2A43B]/50 text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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

          <button
            type="button"
            onClick={() => switchSectionTab('ajustes')}
            className="h-9 px-3 py-1.5 rounded-lg bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
            <span>Ajustes</span>
          </button>

          {photoSavedHint && (
            <span className="text-xs text-[#6EE7B7] font-medium">
              Foto actualizada en todo COD LINK
            </span>
          )}
        </div>

        {/* Editor compacto de accesos directos (WhatsApp, TikTok, Facebook) */}
        {socialEditorOpen && (
          <form
            onSubmit={handleSaveSocialLinks}
            className="mt-3 p-3.5 rounded-xl bg-[#0F1216] border border-[#38BDF8]/40 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#BAE6FD]">
                Accesos directos de perfil (WhatsApp, TikTok y Facebook)
              </p>
              <button
                type="button"
                onClick={() => setSocialEditorOpen(false)}
                className="text-xs text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
              >
                Cerrar
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="refugio-wa-url"
                  className="block text-[11px] font-semibold text-[#4ADE80] mb-1"
                >
                  WhatsApp (wa.me o número)
                </label>
                <input
                  id="refugio-wa-url"
                  type="text"
                  maxLength={180}
                  value={whatsappDraft}
                  onChange={(e) => setWhatsappDraft(e.target.value)}
                  placeholder="https://wa.me/521..."
                  className="w-full h-9 px-2.5 rounded-lg bg-[#090B0F] border border-[#26303D] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#22C55E]"
                />
              </div>
              <div>
                <label
                  htmlFor="refugio-tt-url"
                  className="block text-[11px] font-semibold text-[#7DD3FC] mb-1"
                >
                  TikTok (@usuario o URL)
                </label>
                <input
                  id="refugio-tt-url"
                  type="text"
                  maxLength={180}
                  value={tiktokDraft}
                  onChange={(e) => setTiktokDraft(e.target.value)}
                  placeholder="@tucanal o https://tiktok.com/@..."
                  className="w-full h-9 px-2.5 rounded-lg bg-[#090B0F] border border-[#26303D] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
              <div>
                <label
                  htmlFor="refugio-fb-url"
                  className="block text-[11px] font-semibold text-[#93C5FD] mb-1"
                >
                  Facebook (página o URL)
                </label>
                <input
                  id="refugio-fb-url"
                  type="text"
                  maxLength={180}
                  value={facebookDraft}
                  onChange={(e) => setFacebookDraft(e.target.value)}
                  placeholder="https://facebook.com/..."
                  className="w-full h-9 px-2.5 rounded-lg bg-[#090B0F] border border-[#26303D] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {socialLinksFeedback ? (
                <p
                  role="status"
                  className={`text-xs ${
                    socialLinksFeedback.ok ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                  }`}
                >
                  {socialLinksFeedback.message}
                </p>
              ) : (
                <span className="text-[11px] text-[#8B93A1]">
                  Se mostrarán como chips directos en tu perfil y Zona Creadores.
                </span>
              )}
              <button
                type="submit"
                disabled={savingSocialLinks}
                className="h-9 px-3.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{savingSocialLinks ? 'Guardando...' : 'Guardar redes'}</span>
              </button>
            </div>
          </form>
        )}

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
                    className="w-6 h-6 rounded object-cover object-center"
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

        {/* Resumen de Economía Virtual: Monedero Link Coins + VIP $10 */}
        <div className="mt-5 pt-4 border-t border-[#20252E] grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#8B93A1]">{t('walletTitle')}</p>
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
                  <span className="text-[#FBBF24]">{t('unlimitedFounder')}</span>
                ) : (
                  <span>
                    {profile.linkCoins.toLocaleString(
                      lang === 'en' ? 'en-US' : 'es-ES'
                    )}{' '}
                    LC
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenEconomy('wallet')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              {t('walletBtn')}
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#8B93A1]">{t('membershipTitle')}</p>
              <p className="mt-0.5 text-base font-semibold text-[#F1F3F5] flex items-center gap-1.5">
                <Crown
                  className={`w-4 h-4 shrink-0 ${
                    effectiveVip ? 'text-[#FBBF24]' : 'text-[#6B7280]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">
                  {isFounder
                    ? t('vipIncludedFounder')
                    : effectiveVip
                    ? t('vipActiveStatus')
                    : t('standardOperator')}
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
              {effectiveVip ? 'Ver VIP' : 'VIP $10'}
            </button>
          </div>
        </div>

        {!isFounder && <FounderScheduleNotice compact className="mt-3" />}

        {/* Bloque de Telemetría Táctica interactivo (atajos con contador y micro-indicador Ver →) */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => scrollToRefugioTarget(() => rankProgressSectionRef.current)}
            aria-label={`Ver progresión de rango nivel ${profile.rankLevel}`}
            className="hud-grid-cyan hud-bevel-sm p-3 flex flex-col justify-between gap-1 text-left border border-[#00E5FF]/25 hover:border-[#00E5FF]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/70 active:scale-[0.98] transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#67E8F9]">
                Rango
              </span>
              <span className="text-[10px] font-semibold text-[#67E8F9]/75 group-hover:text-[#A5F3FC] transition-colors">
                Ver →
              </span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <RankEmblem rank={equippedRank} size="xs" />
              <p className="font-display text-base sm:text-lg font-bold text-[#F1F3F5] truncate leading-tight">
                {equippedRank.name}
              </p>
            </div>
            <span className="text-[10px] font-mono-tabular text-[#9CA3AF]">
              Nivel {profile.rankLevel} · {effectiveUnlockedRankIds.length}/{RANKS_CATALOG.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => scrollToRefugioTarget(() => weaponsSectionRef.current)}
            aria-label={`Ver ${myVictories.length} victorias y MVP`}
            className="hud-grid-cyan hud-bevel-sm p-3 flex flex-col justify-between gap-1 text-left border border-[#F5C451]/25 hover:border-[#F5C451]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]/70 active:scale-[0.98] transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#67E8F9]">
                Victorias
              </span>
              <span className="text-[10px] font-semibold text-[#F5C451]/80 group-hover:text-[#FDE68A] transition-colors">
                Ver →
              </span>
            </div>
            <p className="font-mono-tabular text-xl sm:text-2xl font-extrabold text-[#F5C451] leading-none">
              {myVictories.length}
            </p>
            <span className="text-[10px] font-mono-tabular text-[#9CA3AF]">
              {myVictories.filter((v) => Boolean(v.victoryMeta?.isMvp)).length} MVP
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onOpenArmeria) {
                onOpenArmeria();
                return;
              }
              scrollToRefugioTarget(() => weaponsSectionRef.current);
            }}
            aria-label={`Ver ${myLoadouts.length} clases activas en Armería`}
            className="hud-grid-cyan hud-bevel-sm p-3 flex flex-col justify-between gap-1 text-left border border-[#253247] hover:border-[#00E5FF]/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/70 active:scale-[0.98] transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#67E8F9]">
                Armamento
              </span>
              <span className="text-[10px] font-semibold text-[#67E8F9]/75 group-hover:text-[#A5F3FC] transition-colors">
                Ver →
              </span>
            </div>
            <p className="font-mono-tabular text-xl sm:text-2xl font-extrabold text-[#F1F3F5] leading-none">
              {myLoadouts.length}
            </p>
            <span className="text-[10px] text-[#9CA3AF]">
              {myLoadouts.length === 1 ? 'Clase activa' : 'Clases activas'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => scrollToRefugioTarget(() => rankProgressSectionRef.current)}
            aria-label={`Ver desglose de ${profile.xp} XP y siguiente rango`}
            className="hud-grid-cyan hud-bevel-sm p-3 flex flex-col justify-between gap-1 text-left border border-[#00E5FF]/25 hover:border-[#00E5FF]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/70 active:scale-[0.98] transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#67E8F9]">
                Experiencia
              </span>
              <span className="text-[10px] font-semibold text-[#67E8F9]/75 group-hover:text-[#A5F3FC] transition-colors">
                Ver →
              </span>
            </div>
            <p className="font-mono-tabular text-lg sm:text-xl font-extrabold text-[#00E5FF] leading-none truncate">
              {profile.xp.toLocaleString(lang === 'en' ? 'en-US' : 'es-ES')} XP
            </p>
            <span className="text-[10px] font-mono-tabular text-[#9CA3AF] truncate">
              {rankProgress.nextRank
                ? `Faltan ${rankProgress.xpRemainingToNext.toLocaleString(lang === 'en' ? 'en-US' : 'es-ES')} XP`
                : 'Rango máximo'}
            </span>
          </button>
        </div>

        {/* Accesos rápidos interactivos con contador (Ruleta / Tickets, Regalos y Medallas) */}
        <div className="mt-3 pt-3 border-t border-[#253247] grid grid-cols-2 sm:grid-cols-3 gap-2">
          {onOpenWheel && (
            <button
              type="button"
              onClick={onOpenWheel}
              className="min-h-[48px] px-3 py-2 hud-bevel-sm bg-gradient-to-r from-[#2A1E0A] to-[#131822] hover:brightness-110 border border-[#F5C451]/55 hover:border-[#F5C451] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]/70 active:scale-[0.98] text-left flex items-center justify-between gap-2 cursor-pointer transition-all group"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-[#F5C451] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#F5C451] truncate">
                    Ruleta / Tickets
                  </p>
                  <p className="text-[9.5px] text-[#E5C67A] font-mono-tabular truncate">
                    {totalWheelTickets} {totalWheelTickets === 1 ? 'ticket' : 'tickets'} · 19:00
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-semibold text-[#F5C451]/80 group-hover:text-[#FDE68A] shrink-0">
                Ver →
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => switchSectionTab('regalos')}
            className="min-h-[48px] px-3 py-2 hud-bevel-sm bg-[#0D111A] hover:bg-[#161F2E] border border-[#253247] hover:border-[#F5C451]/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]/60 active:scale-[0.98] text-left flex items-center justify-between gap-2 cursor-pointer transition-all group"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Gift className="w-4 h-4 text-[#F5C451] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#F1F3F5] truncate">
                  Regalos
                </p>
                <p className="text-[9.5px] text-[#9CA3AF] font-mono-tabular truncate">
                  {totalReceivedCount} {totalReceivedCount === 1 ? 'recibido' : 'recibidos'}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-semibold text-[#9CA3AF] group-hover:text-[#F5C451] shrink-0">
              Ver →
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchSectionTab('medallas')}
            className="min-h-[48px] px-3 py-2 hud-bevel-sm bg-[#0D111A] hover:bg-[#161F2E] border border-[#253247] hover:border-[#00E5FF]/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/60 active:scale-[0.98] text-left flex items-center justify-between gap-2 cursor-pointer transition-all group col-span-2 sm:col-span-1"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Award className="w-4 h-4 text-[#00E5FF] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#F1F3F5] truncate">
                  Medallas
                </p>
                <p className="text-[9.5px] text-[#9CA3AF] font-mono-tabular truncate">
                  {medalsCount} {medalsCount === 1 ? 'medalla' : 'medallas'}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-semibold text-[#9CA3AF] group-hover:text-[#67E8F9] shrink-0">
              Ver →
            </span>
          </button>
        </div>
      </section>

      {/* 4 pestañas con etiquetas completas y contadores visibles (scroll horizontal suave en móvil, sin recortes) */}
      <nav
        aria-label="Secciones del Refugio"
        className="sticky top-[54px] z-20 -mx-1 px-1 py-1.5 bg-[#0A0D12]/95 backdrop-blur-md"
      >
        <div className="hud-panel hud-bevel-sm p-1 flex items-center gap-1.5 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(
            [
              {
                id: 'resumen',
                label: t('tabSummary'),
                count: null,
                icon: Shield,
                badge: 0,
              },
              {
                id: 'amigos',
                label: t('tabFriends'),
                count: acceptedFriendsCount,
                icon: Users,
                badge: incomingPendingPlayers.length,
              },
              {
                id: 'medallas',
                label: t('tabMedals'),
                count: medalsCount,
                icon: Award,
                badge: 0,
              },
              {
                id: 'regalos',
                label: t('tabGifts'),
                count: totalReceivedCount,
                icon: Gift,
                badge: 0,
              },
            ] as {
              id: 'resumen' | 'amigos' | 'medallas' | 'regalos';
              label: string;
              count: number | null;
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
                onClick={() => switchSectionTab(tab.id)}
                className={`min-h-[42px] px-3 py-1.5 hud-bevel-sm text-xs font-bold uppercase tracking-wide inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 sm:flex-1 snap-start transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]/70 ${
                  active
                    ? 'bg-[#211A0E] border border-[#F5C451] text-[#F5C451] hud-brackets-gold shadow-[0_0_14px_rgba(245,196,81,0.18)]'
                    : 'bg-transparent border border-transparent text-[#8B96A9] hover:text-[#F1F3F5] hover:bg-[#18202E]'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {tab.label}
                  {tab.count !== null ? ` (${tab.count})` : ''}
                </span>
                {tab.badge > 0 && (
                  <span className="min-w-[17px] h-[17px] px-1 rounded-full bg-[#F5C451] text-[#0A0D12] text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none shrink-0">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* SUB-PESTAÑA: MEDALLAS (Vitrina pública x1/x2/x3, progreso real y solicitud con comprobante privado) */}
      {sectionTab === 'medallas' && (
        <div className="space-y-5">
          <TacticalMedalsShowcase
            currentUser={profile}
            targetUserId={profile.id}
            targetUserName={profile.gamerTag}
            isOwnProfile={true}
            isTargetFounder={isFounder}
            extraPlayersById={extraPlayersById}
            meritContext={{
              hasLoadout: myLoadouts.length > 0,
              hasVictory: myVictories.length > 0,
              hasFavoriteWeapons: myLoadouts.length > 0,
              leadsSquad: tacticalSquads.some((s) => s.leaderId === profile.id),
              loadoutsCount: myLoadouts.length,
              victoriesCount: myVictories.length,
              mvpCount: myVictories.filter((v) => Boolean(v.victoryMeta?.isMvp)).length,
              leadsSquadCount: tacticalSquads.filter((s) => s.leaderId === profile.id)
                .length,
              favoriteWeaponsCount: myLoadouts.length,
              friendsCount: profile.friendIds?.length ?? 0,
              isCreator: Boolean(profile.isCreator || profile.isVerifiedCreator),
              isVip: effectiveVip,
              role: profile.role,
              hasMvpVictory: myVictories.some((v) =>
                Boolean(v.victoryMeta?.isMvp)
              ),
            }}
            onOwnLinkCoinsChanged={(newBalance) =>
              onUpdateProfile({
                ...profile,
                linkCoins: newBalance,
              })
            }
          />

          <MedalPurchaseRequestSection
            profile={profile}
            extraPlayersById={extraPlayersById}
            inputId="refugio-medal-receipt-input"
            defaultExpanded={false}
          />
        </div>
      )}

      {/* VISTA: AJUSTES (Accesible únicamente desde el menú ≡ → Configuración) */}
      {sectionTab === 'ajustes' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => switchSectionTab('resumen')}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#14171C] hover:bg-[#1C212A] border border-[#252B36] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
              <span>Volver a Resumen</span>
            </button>
          </div>
          <AccountSettingsPanel
            profile={profile}
            onUpdateProfile={onUpdateProfile}
            onOpenPrivacy={onOpenPrivacy}
            onOpenTutorial={onOpenTutorial}
            hasAppUpdate={hasAppUpdate}
            isUpdatingApp={isUpdatingApp}
            onUpdateApp={onUpdateApp}
            onResetSession={onResetSession}
            onRequestSignOut={onRequestSignOut}
            onRequestDeleteAccount={onRequestDeleteAccount}
          />

          {/* Escudo Anti-Tóxicos: Lista de operadores bloqueados */}
          <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
                  {t('blockedUsersTitle')}
                </h2>
                <span className="px-2 py-0.5 rounded-lg bg-[#1E1316] border border-[#4A2227] text-xs font-mono-tabular font-semibold text-[#FCA5A5]">
                  {myBlockedIds.length}
                </span>
              </div>
              <span className="text-xs text-[#8B93A1]">
                {t('antiToxicShield')}
              </span>
            </div>

            {myBlockedIds.length === 0 ? (
              <p className="text-xs text-[#8B93A1]">
                {t('noBlockedUsers')}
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
      )}

      {/* BOTÓN DE HERRAMIENTAS DE FUNDADOR DENTRO DE RESUMEN */}
      {sectionTab === 'resumen' && isFounder && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setFounderToolsOpen((v) => !v)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1F190E] hover:bg-[#2B2212] border border-[#E2A43B]/45 text-xs font-bold text-[#FBBF24] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {founderToolsOpen
                ? 'Ocultar marcos y herramientas de Fundador'
                : 'Marcos y herramientas de Fundador'}
            </span>
          </button>
        </div>
      )}

      {/* SECCIÓN MARCOS Y HERRAMIENTAS DEL FUNDADOR (EXCLUSIVO FUNDADOR) */}
      {sectionTab === 'resumen' && isFounder && founderToolsOpen && (
        <div className="space-y-6">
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
                                        {player.privacy.showCodUidPublic === true &&
                                        player.codUid
                                          ? `ID ${player.codUid}`
                                          : 'ID protegido'}{' '}
                                        ·{' '}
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
        </div>
      )}

      {/* SUB-PESTAÑA: RESUMEN (Actividad reciente, escuadras) */}
      {sectionTab === 'resumen' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 items-start">
      {/* Mis Escuadras Tácticas — Tactical HUD */}
      <section className="hud-panel hud-brackets-gold rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#F5C451]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
              Mi Escuadra Táctica
            </h2>
            <span className="px-2 py-0.5 hud-bevel-sm bg-[#0D111A] border border-[#00E5FF]/40 text-xs font-mono-tabular font-semibold text-[#67E8F9]">
              {tacticalSquads.length}
            </span>
          </div>

          {onOpenCreateSquad && (
            <button
              type="button"
              onClick={onOpenCreateSquad}
              className="min-h-[38px] px-3.5 py-1.5 hud-bevel-btn bg-[#F5C451] hover:bg-[#E5B83B] text-[#0A0D12] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Crear Escuadra</span>
            </button>
          )}
        </div>

        {tacticalSquads.length === 0 ? (
          <div className="p-4 hud-bevel-sm bg-[#0D111A] border border-[#253247] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#9CA3AF]">
              Aún no formas parte de ninguna escuadra táctica. Crea tu primera escuadra e invita hasta 4 amigos para coordinar en tiempo real.
            </p>
            {onOpenCreateSquad && (
              <button
                type="button"
                onClick={onOpenCreateSquad}
                className="min-h-[38px] px-3.5 py-1.5 hud-bevel-btn bg-[#18202E] hover:bg-[#222D40] border border-[#F5C451]/55 text-xs font-bold text-[#F5C451] whitespace-nowrap cursor-pointer"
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
                    className="p-4 hud-bevel-sm bg-[#0D111A] border border-[#2B374C] hover:border-[#F5C451]/60 transition-colors flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-display text-lg font-bold text-[#F1F3F5] truncate tracking-wide">
                              {squad.name}
                            </h3>
                            {isLeader && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 hud-bevel-sm bg-[#F5C451]/18 border border-[#F5C451]/55 text-[10px] font-bold text-[#F5C451]">
                                <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                                Líder
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[#00E5FF] font-semibold truncate">
                            {squad.specialty}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 hud-bevel-sm bg-[#131822] border border-[#2C3A52] text-[11px] font-mono-tabular font-semibold text-[#F1F3F5] shrink-0">
                          {squad.members.length}/{maxSlots}
                        </span>
                      </div>

                      {!isLeader && (
                        <p className="text-[11px] text-[#8B96A9] flex items-center gap-1">
                          <Crown className="w-3 h-3 text-[#F5C451]" aria-hidden="true" />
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
                        {Array.from({
                          length: Math.max(0, maxSlots - squad.members.length),
                        }).map((_, emptyIdx) => (
                          <span
                            key={`vacant-${squad.id}-${emptyIdx}`}
                            title="Buscando operador"
                            aria-label="Cupo disponible"
                            className="w-7 h-7 rounded-md border border-dashed border-[#00E5FF]/40 bg-[#0A0D12] text-[#00E5FF]/70 inline-flex items-center justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        ))}
                      </div>
                      {squad.members.length < maxSlots && (
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-[#67E8F9]/80">
                          Buscando operador ({maxSlots - squad.members.length}{' '}
                          {maxSlots - squad.members.length === 1 ? 'cupo' : 'cupos'})
                        </p>
                      )}
                    </div>

                    {onOpenTacticalSquad && (
                      <button
                        type="button"
                        onClick={() => onOpenTacticalSquad(squad.id)}
                        className="w-full min-h-[38px] px-3 py-1.5 hud-bevel-btn bg-[#131822] hover:bg-[#1E2738] border border-[#F5C451]/40 text-xs font-bold text-[#F5C451] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Abrir Chat Táctico</span>
                      </button>
                    )}
                  </div>
              );
            })}
          </div>
        )}
      </section>

          </div>
        </div>
      )}

      {/* SUB-PESTAÑA: AMIGOS (Exclusivamente amistades aceptadas/confirmadas en COD LINK) */}
      {sectionTab === 'amigos' && (
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
              Mis Amigos en COD LINK
            </h2>
            <span className="px-2 py-0.5 rounded-lg bg-[#1A2029] border border-[#2C3442] text-xs font-mono-tabular font-semibold text-[#E2A43B]">
              {acceptedFriendsCount}{' '}
              {acceptedFriendsCount === 1 ? 'amigo' : 'amigos'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            {incomingPendingPlayers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (onOpenFriendRequests) {
                    onOpenFriendRequests();
                  }
                }}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#241D0F] hover:bg-[#312714] border border-[#FACC15]/60 text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Solicitudes ({incomingPendingPlayers.length})</span>
              </button>
            )}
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

        <p className="text-xs text-[#9CA3AF]">
          Aquí aparecen únicamente los operadores con amistad aceptada y confirmada contigo. Para ver a toda la comunidad en tiempo real, visita Inicio.
        </p>

        {incomingPendingPlayers.length > 0 && (
          <div className="p-3.5 rounded-xl bg-[#161922] border border-[#E2A43B]/40 space-y-2.5">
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
                        shape="hex"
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
          <div className="py-8 px-4 rounded-2xl bg-[#0F1216] border border-[#222731] text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#161B24] border border-[#283141] mx-auto flex items-center justify-center text-[#E2A43B]">
              <Users className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <p className="text-sm font-bold text-[#F1F3F5]">
                Aún no tienes amigos confirmados
              </p>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Explora la comunidad en línea en Inicio o busca operadores por Gamer Tag para enviarles solicitud de amistad.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('feed')}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ir a Inicio</span>
                </button>
              )}
              {onOpenPlayerSearch && (
                <button
                  type="button"
                  onClick={onOpenPlayerSearch}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#181D26] hover:bg-[#222936] border border-[#2F3746] text-[#F1F3F5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Search className="w-3.5 h-3.5 text-[#00E5FF]" aria-hidden="true" />
                  <span>Buscar operadores</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {friendsProfiles.map((friend) => {
              const online = isFriendOnline(friend);
              return (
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
                      className="relative shrink-0 rounded-xl cursor-zoom-in"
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
                        shape="hex"
                      />
                      <span
                        title={online ? 'En línea' : 'Desconectado'}
                        className={`absolute -bottom-0.5 -right-0.5 z-30 w-3 h-3 rounded-full ring-2 ring-[#0F1216] ${
                          online
                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
                            : 'bg-[#4B5563]'
                        }`}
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
                      <p className="text-xs truncate">
                        <span
                          className={
                            online
                              ? 'text-[#34D399] font-medium'
                              : 'text-[#6B7280]'
                          }
                        >
                          {online ? 'En línea' : 'Desconectado'}
                        </span>
                        <span className="text-[#8B93A1]"> · {friend.role}</span>
                      </p>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onVisitPlayer(friend)}
                      aria-label={`Ver perfil de ${friend.gamerTag}`}
                      title="Ver perfil"
                      className="min-h-[38px] px-2.5 rounded-xl bg-[#161B23] hover:bg-[#202733] border border-[#2C3442] text-xs font-semibold text-[#D1D5DB] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      Perfil
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPrivateChat(friend)}
                      aria-label={`Mensaje privado a ${friend.gamerTag}`}
                      title="Chatear"
                      className="min-w-[38px] min-h-[38px] rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-[#E2A43B] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Armas favoritas, clases y Muro de Victorias (integrado dentro de Resumen) */}
      {sectionTab === 'resumen' && (
        <div ref={weaponsSectionRef} className="space-y-6 scroll-mt-28">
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
          <div className="flex flex-wrap items-center gap-2">
            {onRecordVictory && (
              <button
                type="button"
                onClick={() => setVictoryFormOpen((v) => !v)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{victoryFormOpen ? 'Cerrar' : '+ Registrar Victoria'}</span>
              </button>
            )}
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
        </div>

        {victoryBanner && (
          <div className="p-3 rounded-xl bg-[#1A241E] border border-[#2B4736] text-xs text-[#A7F3D0] flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0 text-[#34D399]" />
            <span>{victoryBanner}</span>
          </div>
        )}

        {onRecordVictory && victoryFormOpen && (
          <form
            onSubmit={handleSubmitRefugioVictory}
            className="p-4 rounded-xl bg-[#0F1216] border border-[#E2A43B]/40 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#FBBF24] flex items-center gap-1.5">
                <Trophy className="w-4 h-4" aria-hidden="true" />
                <span>Subir partida ganada al Muro de Victorias</span>
              </p>
            </div>

            {/* Guía visual con ejemplo real de cómo rellenar */}
            <div className="p-3 rounded-xl bg-[#14171E] border border-[#E2A43B]/35 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#FBBF24]">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Ejemplo de cómo rellenar tu Victoria</span>
                </div>
                <button
                  type="button"
                  onClick={handleFillRefugioVictoryExample}
                  className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#E2A43B]/15 hover:bg-[#E2A43B]/25 border border-[#E2A43B]/45 text-[11px] font-bold text-[#FBBF24] transition-colors cursor-pointer"
                >
                  Rellenar con ejemplo
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-[#D1D5DB]">
                <p>
                  <span className="text-[#9CA3AF]">Título:</span>{' '}
                  <span className="text-[#F1F3F5] font-medium">
                    {REFUGIO_VICTORY_EXAMPLE.title}
                  </span>
                </p>
                <p>
                  <span className="text-[#9CA3AF]">Modo / Tipo:</span>{' '}
                  <span className="text-[#FBBF24] font-semibold">
                    {REFUGIO_VICTORY_EXAMPLE.mode}
                  </span>
                </p>
                <p className="sm:col-span-2">
                  <span className="text-[#9CA3AF]">Resultado / Destacado:</span>{' '}
                  <span className="text-[#F1F3F5]">
                    {REFUGIO_VICTORY_EXAMPLE.result}
                  </span>
                </p>
                <p>
                  <span className="text-[#9CA3AF]">Escuadra:</span>{' '}
                  <span className="text-[#F1F3F5]">
                    {REFUGIO_VICTORY_EXAMPLE.squadName}
                  </span>
                </p>
                <p>
                  <span className="text-[#9CA3AF]">Imagen:</span>{' '}
                  <span className="text-[#9CA3AF]">
                    Captura final de victoria o marcador
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="refugio-victory-title"
                  className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                >
                  Título de la victoria
                </label>
                <input
                  id="refugio-victory-title"
                  type="text"
                  maxLength={80}
                  value={victoryTitleDraft}
                  onChange={(e) => setVictoryTitleDraft(e.target.value)}
                  placeholder="Ej. Victoria Ranked MJ — Punto Caliente"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                />
              </div>
              <div>
                <label
                  htmlFor="refugio-victory-mode"
                  className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                >
                  Modo / Tipo de partida
                </label>
                <select
                  id="refugio-victory-mode"
                  value={victoryModeDraft}
                  onChange={(e) => setVictoryModeDraft(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                >
                  {VICTORY_MODES_REFUGIO.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="refugio-victory-result"
                className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
              >
                Resultado o jugada destacada
              </label>
              <input
                id="refugio-victory-result"
                type="text"
                maxLength={120}
                value={victoryResultDraft}
                onChange={(e) => setVictoryResultDraft(e.target.value)}
                placeholder="Ej. Victoria 150-112 · MVP de partida · Racha clave en punto final"
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="refugio-victory-squad"
                  className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                >
                  Compañeros de escuadra / Escuadra (opcional)
                </label>
                <input
                  id="refugio-victory-squad"
                  type="text"
                  maxLength={60}
                  value={victorySquadDraft}
                  onChange={(e) => setVictorySquadDraft(e.target.value)}
                  placeholder="Ej. Escuadra COD LINK"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                />
              </div>
              <div>
                <label
                  htmlFor="refugio-victory-map"
                  className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                >
                  Mapa (opcional)
                </label>
                <input
                  id="refugio-victory-map"
                  type="text"
                  maxLength={32}
                  value={victoryMapDraft}
                  onChange={(e) => setVictoryMapDraft(e.target.value)}
                  placeholder="Ej. Standoff, Isolated, Blackout"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
              <div>
                <label
                  htmlFor="refugio-victory-kills"
                  className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                >
                  Bajas / Kills (opcional)
                </label>
                <input
                  id="refugio-victory-kills"
                  type="text"
                  maxLength={24}
                  value={victoryKillsDraft}
                  onChange={(e) => setVictoryKillsDraft(e.target.value)}
                  placeholder="Ej. 29/7 · MVP"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                />
              </div>
              <button
                type="button"
                onClick={() => setVictoryIsMvpDraft((v) => !v)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  victoryIsMvpDraft
                    ? 'bg-[#E2A43B]/20 border-[#E2A43B] text-[#FBBF24]'
                    : 'bg-[#0B0D10] border-[#252B35] text-[#9CA3AF]'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{victoryIsMvpDraft ? 'Insignia MVP activa' : 'Marcar MVP'}</span>
              </button>
            </div>

            <textarea
              rows={2}
              maxLength={280}
              value={victoryNoteDraft}
              onChange={(e) => setVictoryNoteDraft(e.target.value)}
              placeholder="Nota o comentario adicional de la partida (opcional)..."
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                className={`min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B0D10] hover:bg-[#171B22] border border-[#252B35] text-xs font-medium text-[#D1D5DB] inline-flex items-center gap-1.5 ${
                  victoryImageUploading ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <ImagePlus className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
                <span>
                  {victoryImageUploading
                    ? 'Subiendo captura...'
                    : victoryImageUrl
                    ? 'Cambiar captura de marcador'
                    : 'Subir captura de marcador'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={victoryImageUploading}
                  onChange={handleVictoryImageUpload}
                  className="sr-only"
                />
              </label>

              {victoryImageUrl && (
                <button
                  type="button"
                  onClick={() => setVictoryImageUrl(undefined)}
                  className="text-xs text-[#FCA5A5] hover:underline cursor-pointer"
                >
                  Quitar captura
                </button>
              )}
            </div>

            {victoryImageUrl && (
              <img
                src={victoryImageUrl}
                alt="Captura de victoria"
                referrerPolicy="no-referrer"
                className="w-full max-h-48 object-cover rounded-xl border border-[#252B35]"
              />
            )}

            {victoryImageError && (
              <p className="text-xs text-[#FCA5A5]">{victoryImageError}</p>
            )}

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#12161E] border border-[#E2A43B]/35 cursor-pointer">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#FDE68A]">
                  Compartir en el Feed Táctico
                </p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Publica automáticamente esta victoria en el feed de Inicio para que la comunidad reaccione.
                </p>
              </div>
              <input
                type="checkbox"
                checked={victoryShareToFeed}
                onChange={(e) => setVictoryShareToFeed(e.target.checked)}
                className="w-4 h-4 accent-[#E2A43B] rounded cursor-pointer shrink-0"
              />
            </label>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setVictoryFormOpen(false)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1A1F27] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingVictory || victoryImageUploading}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-bold cursor-pointer"
              >
                {savingVictory ? 'Guardando...' : 'Guardar victoria'}
              </button>
            </div>
          </form>
        )}

        {myLoadouts.length === 0 && myPosts.length === 0 && myVictories.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#9CA3AF]">
              Aún no has publicado armas favoritas o victorias en tu muro. Comparte una clase en Armería o registra una partida ganada aquí.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {myLoadouts.map((loadout) => {
              const linkedPost = myPosts.find(
                (fp) =>
                  fp.id === loadout.id ||
                  (fp.category === 'Armería' &&
                    Boolean(loadout.gunsmithCode) &&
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
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-[#E2A43B]/15 text-[#E2A43B] text-[11px] font-bold">
                          Arma Favorita · {loadout.mode}
                        </span>
                        <span className="text-sm font-bold text-[#F1F3F5]">
                          {loadout.classTitle || loadout.weaponName}
                        </span>
                        {loadout.playstyleRole && (
                          <span className="px-2 py-0.5 rounded bg-[#141A24] border border-[#273142] text-[10px] font-semibold text-[#BAE6FD]">
                            {loadout.playstyleRole}
                          </span>
                        )}
                      </div>
                      {loadout.gunsmithCode && (
                        <span className="text-xs font-mono-tabular text-[#E2A43B]">
                          {loadout.gunsmithCode}
                        </span>
                      )}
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
                      title: `Armería ${loadout.mode}: ${loadout.classTitle || loadout.weaponName}`,
                      text: loadout.tacticalNote,
                      gunsmithCode: loadout.gunsmithCode || undefined,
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

            {myVictories
              .filter(
                (v) =>
                  !myPosts.some(
                    (p) =>
                      p.category === 'Victoria' &&
                      p.content.trim() === v.tacticalNote.trim() &&
                      (p.victoryMeta?.result ?? '') ===
                        (v.victoryMeta?.result ?? '')
                  )
              )
              .slice(0, 6)
              .map((v) => {
                const fallbackState = extraInteractionsById[v.id];
                return (
                  <div
                    key={`armory-victory-${v.id}`}
                    className="rounded-xl bg-[#0F1216] border border-[#222731] overflow-hidden"
                  >
                    <div className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF] flex-wrap">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#E2A43B] flex-wrap">
                          <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            Muro de Victorias · {v.victoryMeta?.mode ?? 'Partida'}
                          </span>
                          {v.victoryMeta?.squadName && (
                            <span className="px-2 py-0.5 rounded bg-[#141820] border border-[#2B3342] text-[10px] text-[#BAE6FD]">
                              {v.victoryMeta.squadName}
                            </span>
                          )}
                          {v.victoryMeta?.isMvp && (
                            <span className="px-1.5 py-0.5 rounded bg-[#E2A43B] text-[#0B0D10] text-[10px] font-bold">
                              MVP
                            </span>
                          )}
                        </span>
                        <span>{v.createdAtLabel}</span>
                      </div>
                      {v.victoryMeta?.title && (
                        <p className="text-sm font-bold text-[#F1F3F5]">
                          {v.victoryMeta.title}
                        </p>
                      )}
                      {v.victoryMeta?.result && (
                        <p className="text-xs font-medium text-[#FDE68A]">
                          {v.victoryMeta.result}
                        </p>
                      )}
                      <p className="text-sm text-[#E5E7EB] leading-relaxed whitespace-pre-line">
                        {v.tacticalNote}
                      </p>
                      {v.imageUrl && (
                        <img
                          src={v.imageUrl}
                          alt="Captura de victoria"
                          referrerPolicy="no-referrer"
                          className="w-full max-h-48 object-cover rounded-lg border border-[#222731]"
                        />
                      )}
                    </div>
                    <PostInteractionsBar
                      postId={v.id}
                      profile={profile}
                      reactions={
                        fallbackState?.reactions ?? {
                          like: 0,
                          dislike: 0,
                          fire: 0,
                          heart: 0,
                        }
                      }
                      userReactions={fallbackState?.userReactions ?? []}
                      sharesCount={fallbackState?.sharesCount ?? 0}
                      comments={fallbackState?.comments ?? []}
                      extraPlayersById={extraPlayersById}
                      compact
                      shareContext={{
                        postId: v.id,
                        authorId: profile.id,
                        authorName: profile.gamerTag,
                        title: v.victoryMeta?.title
                          ? v.victoryMeta.title
                          : `Victoria ${v.victoryMeta?.mode ?? ''}: ${
                              v.victoryMeta?.result ?? ''
                            }`,
                        text: v.tacticalNote,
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
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#E2A43B] flex-wrap">
                        {post.category === 'Victoria' && (
                          <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {post.category === 'Victoria'
                            ? `Muro de Victorias${
                                post.victoryMeta?.mode
                                  ? ` · ${post.victoryMeta.mode}`
                                  : ''
                              }`
                            : post.category}
                        </span>
                        {post.victoryMeta?.squadName && (
                          <span className="px-2 py-0.5 rounded bg-[#141820] border border-[#2B3342] text-[10px] text-[#BAE6FD]">
                            {post.victoryMeta.squadName}
                          </span>
                        )}
                      </span>
                      <span>{post.createdAtLabel}</span>
                    </div>
                    {post.victoryMeta?.title && (
                      <p className="text-sm font-bold text-[#F1F3F5]">
                        {post.victoryMeta.title}
                      </p>
                    )}
                    {post.victoryMeta?.result && (
                      <p className="text-xs font-medium text-[#FDE68A]">
                        {post.victoryMeta.result}
                      </p>
                    )}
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

      {/* SECCIÓN MONEDERO LC (Dentro de Resumen) */}
      {sectionTab === 'resumen' && (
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

      {/* PROGRESIÓN DE RANGOS (Dentro de Resumen) */}
      {sectionTab === 'resumen' && (
        <div className="space-y-6">
      {/* VITRINA 1: PROGRESIÓN GRATUITA DE 12 RANGOS POR TAREAS (XP) */}
      <section
        ref={rankProgressSectionRef}
        className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6 space-y-5 scroll-mt-28"
      >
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
        </div>
      )}

      {/* SUB-PESTAÑA: REGALOS (Vitrina de regalos tácticos y VIP, sin reenvío desde vitrina) */}
      {sectionTab === 'regalos' && (
        <div className="space-y-6">
      <BundleVoucherBanner
        profile={profile}
        onGiftRedeemed={({ gift, unit }) => {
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
          onUpdateProfile({
            ...profile,
            receivedGifts: nextReceived,
            receivedGiftUnits: nextUnits,
          });
        }}
      />
      {/* VITRINA VIP DE REGALOS (CON FONDO ORIGINAL CONSERVADO) */}
      <section className="hud-panel hud-brackets-gold rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Gift className="w-4 h-4 text-[#F5C451]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
                Vitrina VIP de Regalos
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
              Los regalos en tu vitrina son <strong className="text-[#F1F3F5]">solo de exhibición</strong> (no se pueden reenviar ni regalar). Toca cualquier insignia (<strong className="text-[#4ADE80]">x1, x2, x3...</strong>) para ver su historial privado. Visibilidad: <strong className="text-[#F1F3F5]">{PRIVACY_LABEL[profile.privacy.gifts]}</strong>.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setVitrinaCompletaTab(
                  giftTab === 'enviados'
                    ? 'enviados'
                    : giftTab === 'catalogo'
                    ? 'tacticos'
                    : giftTab === 'vip'
                    ? 'vip'
                    : 'vitrina'
                );
                setVitrinaCompletaOpen(true);
              }}
              className="min-h-[38px] px-3.5 py-1.5 hud-bevel-btn bg-[#F5C451] hover:bg-[#E5B83B] text-[#0A0D12] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Abrir Vitrina Completa</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenSendGiftFromShowcase(undefined, 'self')}
              className="min-h-[38px] px-3 py-1.5 hud-bevel-btn bg-[#13221A] hover:bg-[#1A3024] border border-emerald-500/45 text-[#6EE7B7] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Comprar para mí</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenSendGiftFromShowcase(undefined, 'other')}
              className="min-h-[38px] px-3.5 py-1.5 hud-bevel-btn bg-[#1D160B] hover:bg-[#281F10] border border-[#F5C451]/60 text-[#F5C451] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Enviar regalo</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEconomy('send')}
              className="min-h-[38px] px-3.5 py-1.5 hud-bevel-btn bg-[#0E1E2B] hover:bg-[#142A3B] border border-[#00E5FF]/50 text-[#67E8F9] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Regalar Link Coins</span>
            </button>
          </div>
        </div>

        {/* Control directo de privacidad de la Vitrina */}
        <div className="p-3 hud-bevel-sm bg-[#0D111A] border border-[#253247] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs text-[#D1D5DB]">
            <Eye className="w-4 h-4 text-[#F5C451] shrink-0" aria-hidden="true" />
            <span>
              Privacidad de tu Vitrina (los visitantes nunca ven quién te regaló ni tu saldo LC):
            </span>
          </div>
          <div className="inline-flex items-center gap-1 p-1 hud-bevel-sm bg-[#131822] border border-[#253247]">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'amigos', label: 'Solo amigos' },
                { id: 'solo_yo', label: 'Solo yo' },
              ] as { id: PrivacyLevel; label: string }[]
            ).map((opt) => {
              const active = profile.privacy.gifts === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleUpdateGiftsPrivacy(opt.id)}
                  className={`px-2.5 py-1 hud-bevel-sm text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F5C451] text-[#0A0D12] font-bold'
                      : 'text-[#8B96A9] hover:text-[#F1F3F5]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5 p-1.5 hud-bevel-sm bg-[#0D111A] border border-[#253247] w-full sm:w-fit max-w-full overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'recibidos', label: `Mi Vitrina (${totalReceivedCount})` },
              { id: 'enviados', label: `Enviados (${totalSentCount})` },
              { id: 'catalogo', label: `Regalos Tácticos (${tacticalGiftsCatalog.length})` },
              { id: 'vip', label: `Regalos VIP Premium (${vipGiftsCatalog.length})` },
            ] as { id: GiftTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setGiftTab(t.id)}
              className={`min-h-[38px] px-3.5 py-1.5 hud-bevel-sm text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                giftTab === t.id
                  ? 'bg-[#211A0E] border border-[#F5C451]/75 text-[#F5C451]'
                  : 'border border-transparent text-[#8B96A9] hover:text-[#E5E7EB]'
              }`}
            >
              {t.id === 'vip' && (
                <Crown className="w-3.5 h-3.5 text-[#F5C451]" />
              )}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {giftTab === 'recibidos' && (
          <>
            {groupedReceivedGifts.length === 0 ? (
              <div className="p-5 hud-bevel-sm bg-[#0D111A] border border-[#253247] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#9CA3AF]">
                  Aún no tienes regalos exhibidos en tu Vitrina. Compra una insignia para ti o intercambia regalos con otros operadores.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenSendGiftFromShowcase(undefined, 'self')}
                  className="min-h-[36px] px-3.5 py-1.5 hud-bevel-btn bg-[#F5C451] text-[#0A0D12] text-xs font-extrabold uppercase tracking-wider whitespace-nowrap cursor-pointer"
                >
                  Comprar para mí
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {groupedReceivedGifts.map(({ gift, count, lastDateLabel }) => (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => setSelectedGiftDetail({ gift, count })}
                    className={`relative p-3.5 hud-bevel-sm flex flex-col items-center text-center transition-all cursor-pointer ${
                      gift.isVipExclusive
                        ? 'hud-panel-gold hover:border-[#F5C451]'
                        : 'bg-[#0D111A] border border-[#F5C451]/28 hover:border-[#F5C451]/70'
                    }`}
                  >
                    <span className="absolute top-2 right-2 px-2 py-0.5 hud-bevel-sm bg-[#1A160B] border border-[#F5C451]/60 text-[11px] font-mono-tabular font-bold text-[#F5C451]">
                      x{count}
                    </span>
                    <GiftArtwork gift={gift} size="lg" />
                    <p className="mt-2.5 w-full text-xs sm:text-sm font-bold text-[#F1F3F5] leading-snug break-words">
                      {formatGiftDisplayName(gift.name)}
                    </p>
                    <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F5C451]/80">
                      {gift.isVipExclusive ? 'Vitrina VIP' : 'Solo exhibición'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#8B96A9]">
                      {lastDateLabel} · Ver detalle
                    </p>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {giftTab === 'enviados' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {profile.sentGifts.map((rec, idx) => {
              const gift = resolveDisplayGift(rec.giftId);
              if (!gift) return null;
              return (
                <button
                  key={`${rec.giftId}-${rec.fromOrToTag}-${idx}`}
                  type="button"
                  onClick={() => setInspectedCatalogGift(gift)}
                  className="relative p-3.5 rounded-xl bg-[#0F1216] hover:bg-[#161D29] border border-[#222731] hover:border-[#3B82F6]/60 flex flex-col items-center text-center cursor-pointer transition-colors"
                >
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-[#162133] border border-[#3B82F6]/50 text-xs font-mono-tabular font-bold text-[#60A5FA]">
                    x{rec.count}
                  </span>
                  <GiftArtwork gift={gift} size="lg" />
                  <p className="mt-2.5 w-full text-xs sm:text-sm font-semibold text-[#F1F3F5] leading-snug break-words">
                    {formatGiftDisplayName(gift.name)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#9CA3AF] break-words">
                    Para {rec.fromOrToTag} · {rec.lastDateLabel}
                  </p>
                  <span className="mt-1 text-[10px] font-semibold text-[#60A5FA]">
                    Ver especificaciones
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {giftTab === 'catalogo' && (
          <div className="space-y-3">
            <p className="text-xs text-[#9CA3AF]">
              <strong className="text-[#4ADE80]">Puños de Alianza</strong> es GRATIS ilimitado (+5 XP). Los otros {tacticalGiftsCatalog.filter((g) => g.coinCost > 0).length} regalos tácticos se compran o envían en el momento con Link Coins para cualquier jugador.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {tacticalGiftsCatalog.map((gift) => {
                const isFreeGift = gift.coinCost === 0;
                return (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => setInspectedCatalogGift(gift)}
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
                    <p className="mt-2.5 w-full text-xs font-semibold text-[#F1F3F5] leading-snug break-words">
                      {formatGiftDisplayName(gift.name)}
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
                      Comprar / Regalar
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
                  {effectiveVip && !isFounder
                    ? 'Regalos VIP Premium · -20% VIP automático aplicado en todos los regalos VIP'
                    : 'Regalos VIP Premium · Disponibles para todos los usuarios con Link Coins (envío directo)'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {vipGiftsCatalog.map((gift) => {
                const finalPrice = getGiftFinalPrice(
                  gift.coinCost,
                  'vip',
                  effectiveVip,
                  isFounder
                );
                const hasVipDiscount =
                  !isFounder && effectiveVip && finalPrice < gift.coinCost;
                return (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => setInspectedCatalogGift(gift)}
                    className="relative p-3 rounded-xl border flex flex-col items-center text-center transition-colors cursor-pointer bg-gradient-to-b from-[#1D150E] to-[#131419] hover:from-[#261B11] border-[#F97316]/45 hover:border-[#FACC15]"
                  >
                    {hasVipDiscount && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#FACC15]/20 border border-[#FACC15]/60 text-[9px] font-bold text-[#FACC15] leading-none">
                        -20% VIP
                      </span>
                    )}
                    <GiftArtwork gift={gift} size="lg" />
                    <p className="mt-2.5 w-full text-xs font-semibold leading-snug break-words text-[#F1F3F5]">
                      {formatGiftDisplayName(gift.name)}
                    </p>
                    {hasVipDiscount ? (
                      <div className="mt-1 flex items-center justify-center gap-1.5 flex-wrap font-mono-tabular">
                        <span className="text-[10px] text-[#9CA3AF] line-through">
                          {gift.coinCost.toLocaleString('es-ES')}
                        </span>
                        <span className="text-[11px] font-bold text-[#FACC15]">
                          {finalPrice.toLocaleString('es-ES')} LC
                        </span>
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px] font-mono-tabular font-semibold text-[#FACC15]">
                        {finalPrice.toLocaleString('es-ES')} LC
                      </p>
                    )}
                    {isFounder && (
                      <span className="mt-1 px-1.5 py-0.5 rounded bg-[#FACC15]/15 border border-[#FACC15]/45 text-[10px] font-semibold text-[#FACC15]">
                        Libre (Fundador)
                      </span>
                    )}
                    <span className="mt-1.5 text-[11px] font-bold text-[#FB923C]">
                      Comprar / Regalar VIP
                    </span>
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

      {vitrinaCompletaOpen && (
        <VitrinaCompletaModal
          profile={profile}
          initialTab={vitrinaCompletaTab}
          onUpdateGiftsPrivacy={handleUpdateGiftsPrivacy}
          onOpenSendGift={(giftId, mode) =>
            onOpenSendGiftFromShowcase(giftId, mode)
          }
          onOpenEconomy={(focus) => onOpenEconomy(focus)}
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
            onUpdateProfile({
              ...profile,
              receivedGifts: nextReceived,
              receivedGiftUnits: nextUnits,
            });
          }}
          onClose={() => setVitrinaCompletaOpen(false)}
        />
      )}

      {selectedGiftDetail && (
        <GiftUnitsDetailModal
          gift={selectedGiftDetail.gift}
          totalCount={selectedGiftDetail.count}
          units={profile.receivedGiftUnits ?? []}
          ownerAvatarUrl={profile.avatarUrl}
          ownerUserId={profile.id}
          onClose={() => setSelectedGiftDetail(null)}
        />
      )}

      {inspectedCatalogGift && (
        <GiftPreviewModal
          gift={inspectedCatalogGift}
          profile={profile}
          availableRecipients={Object.values(extraPlayersById ?? {}).filter(
            (p) => p.id !== profile.id
          )}
          initialMode="other"
          onSendToRecipient={(_recipient, gift) => {
            setInspectedCatalogGift(null);
            onOpenSendGiftFromShowcase(gift.id, 'other');
          }}
          onSaveToMyVitrina={(gift) => {
            setInspectedCatalogGift(null);
            onOpenSendGiftFromShowcase(gift.id, 'self');
          }}
          onVoucherRedeemed={({ gift, unit }) => {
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
            onUpdateProfile({
              ...profile,
              receivedGifts: nextReceived,
              receivedGiftUnits: nextUnits,
            });
          }}
          onOpenVitrina={() => {
            setInspectedCatalogGift(null);
            setSectionTab('regalos');
            setGiftTab('recibidos');
          }}
          onOpenEconomy={(focus) => {
            setInspectedCatalogGift(null);
            onOpenEconomy(focus);
          }}
          onClose={() => setInspectedCatalogGift(null)}
        />
      )}

      {pendingAvatarFile && (
        <AvatarCropModal
          file={pendingAvatarFile}
          gamerTag={profile.gamerTag}
          isVip={effectiveVip}
          vipExpiresAt={profile.vipExpiresAt}
          isFounder={isFounder}
          founderFrameStyle={profile.founderFrameStyle}
          gender={profile.gender}
          busy={avatarUploading}
          onCancel={() => {
            if (!avatarUploading) {
              setPendingAvatarFile(null);
            }
          }}
          onConfirm={handleConfirmCroppedAvatar}
        />
      )}
    </div>
  );
};
