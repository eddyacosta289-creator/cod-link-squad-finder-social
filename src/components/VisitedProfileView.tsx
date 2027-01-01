import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Crosshair,
  Crown,
  Flag,
  Gift,
  Lock,
  MessageCircle,
  Shield,
  ShieldAlert,
  Sparkles,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import { scrollToTopInstant } from '../utils/scroll';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { ALL_GIFTS_CATALOG, getGiftById } from '../data/gifts';
import { RANKS_CATALOG, getRankById } from '../data/ranks';
import {
  formatGiftDisplayName,
  getCompleteStorageGiftsCatalog,
} from '../services/giftStorageService';
import { CreatorActivationOrigin } from '../services/creatorService';
import { FounderVipSource } from '../services/founderModerationService';
import {
  FOUNDER_BADGE_LABEL,
  isFounderGamerTag,
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import { fetchUserMedalsPublic } from '../services/tacticalMedalsService';
import {
  ArmeriaLoadout,
  FeedPost,
  FriendshipStatus,
  OtherPlayerProfile,
  PrivacyLevel,
  ReactionType,
  ShareChannel,
  TacticalSquad,
  UserGiftRecord,
  UserProfile,
} from '../types/codlink';
import { ActionConfirmModal } from './ActionConfirmModal';
import { PostInteractionSnapshot } from './ArmeriaView';
import { CreatorActivationConfirmModal } from './CreatorActivationConfirmModal';
import { FounderBanConfirmModal } from './FounderBanConfirmModal';
import { FounderVipConfirmModal } from './FounderVipConfirmModal';
import { FounderVipControlModal } from './FounderVipControlModal';
import { GiftArtwork } from './GiftArtwork';
import { OperatorAvatar } from './OperatorAvatar';
import {
  ReceivedGiftDetailModal,
  resolveCatalogGift,
} from './ReceivedGiftDetailModal';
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
import { TacticalMedalsShowcase } from './TacticalMedalsShowcase';
import { ReportUserModal } from './ReportUserModal';

interface VisitedProfileViewProps {
  currentUser: UserProfile;
  player: OtherPlayerProfile;
  posts: FeedPost[];
  loadouts?: ArmeriaLoadout[];
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  extraInteractionsById?: Record<string, PostInteractionSnapshot>;
  extraReceivedGifts?: UserGiftRecord[];
  canGrantCoins?: boolean;
  canGrantVip?: boolean;
  friendshipStatus: FriendshipStatus;
  onBack: () => void;
  onSendFriendRequest: (playerId: string) => void;
  onAcceptFriendRequest: (playerId: string) => void;
  onRejectFriendRequest?: (playerId: string) => void;
  onOpenPrivateChat: (player: OtherPlayerProfile) => void;
  onOpenSendGift: (player: OtherPlayerProfile) => void;
  tacticalSquads?: TacticalSquad[];
  onInviteToSquad?: (
    squad: TacticalSquad,
    player: OtherPlayerProfile
  ) => Promise<{ ok: boolean; message: string }>;
  onOpenCreateSquad?: () => void;
  onOpenSendLinkCoins?: (player: OtherPlayerProfile) => void;
  onOpenFounderCoinTransfer?: (player: OtherPlayerProfile) => void;
  onOpenFounderGiftBundle?: (player: OtherPlayerProfile) => void;
  onActivatePaidVip?: (
    player: OtherPlayerProfile
  ) => Promise<{ ok: boolean; message: string; vipExpiresAt?: string }>;
  onGrantFounderVip?: (
    player: OtherPlayerProfile
  ) => Promise<{ ok: boolean; message: string; vipExpiresAt?: string }>;
  onToggleCreatorStatus?: (
    player: OtherPlayerProfile,
    nextActive: boolean,
    activationOrigin?: CreatorActivationOrigin
  ) => Promise<{ ok: boolean; message: string }>;
  onFounderSetVip?: (
    player: OtherPlayerProfile,
    payload: {
      enabled: boolean;
      durationDays: number;
      source: FounderVipSource;
      note?: string;
    }
  ) => Promise<{ ok: boolean; message: string; vipExpiresAt?: string | null }>;
  onFounderSetBan?: (
    player: OtherPlayerProfile,
    payload: { banned: boolean; reason?: string }
  ) => Promise<{ ok: boolean; message: string }>;
  onBlockAndReport?: (
    player: OtherPlayerProfile,
    reason: string
  ) => Promise<void> | void;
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
}

function canViewSection(
  level: PrivacyLevel,
  friendshipStatus: FriendshipStatus
): boolean {
  if (level === 'todos') return true;
  if (level === 'amigos') return friendshipStatus === 'friends';
  return false;
}

const LockedNotice: React.FC<{
  title: string;
  level: PrivacyLevel;
}> = ({ title, level }) => (
  <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] flex items-start gap-3">
    <Lock className="w-4 h-4 text-[#E2A43B] shrink-0 mt-0.5" aria-hidden="true" />
    <div>
      <p className="text-sm font-semibold text-[#E5E7EB]">
        {title} restringido
      </p>
      <p className="mt-0.5 text-xs text-[#9CA3AF]">
        {level === 'solo_yo'
          ? 'Este operador configuró este apartado como privado (Solo yo).'
          : 'Este apartado es solo para amigos. Envía o completa la amistad para desbloquearlo.'}
      </p>
    </div>
  </div>
);

export const VisitedProfileView: React.FC<VisitedProfileViewProps> = ({
  currentUser,
  player,
  posts,
  loadouts = [],
  extraPlayersById = {},
  extraInteractionsById = {},
  extraReceivedGifts = [],
  canGrantCoins = false,
  canGrantVip = false,
  friendshipStatus,
  onBack,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onRejectFriendRequest,
  onOpenPrivateChat,
  onOpenSendGift,
  tacticalSquads = [],
  onInviteToSquad,
  onOpenCreateSquad,
  onOpenSendLinkCoins,
  onOpenFounderCoinTransfer,
  onOpenFounderGiftBundle,
  onActivatePaidVip,
  onGrantFounderVip,
  onToggleCreatorStatus,
  onFounderSetVip,
  onFounderSetBan,
  onBlockAndReport,
  onToggleReaction,
  onAddComment,
  onSharePost,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const [grantingVip, setGrantingVip] = useState(false);
  const [confirmVipModalOpen, setConfirmVipModalOpen] = useState(false);
  const [activatingPaidVip, setActivatingPaidVip] = useState(false);
  const [togglingCreator, setTogglingCreator] = useState(false);
  const [creatorActivateModalOpen, setCreatorActivateModalOpen] =
    useState(false);
  const [creatorDeactivateModalOpen, setCreatorDeactivateModalOpen] =
    useState(false);
  const [creatorModalError, setCreatorModalError] = useState('');
  const [vipControlOpen, setVipControlOpen] = useState(false);
  const [vipControlBusy, setVipControlBusy] = useState(false);
  const [vipControlError, setVipControlError] = useState('');
  const [banModalOpen, setBanModalOpen] = useState(false);
  const [banModalBusy, setBanModalBusy] = useState(false);
  const [banModalError, setBanModalError] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [blockPanelOpen, setBlockPanelOpen] = useState(false);
  const [blockReason, setBlockReason] = useState('Acoso o lenguaje tóxico');
  const [blockingPlayer, setBlockingPlayer] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [squadPickerOpen, setSquadPickerOpen] = useState(false);
  const [invitingSquadId, setInvitingSquadId] = useState<string | null>(null);
  const [squadInviteFeedback, setSquadInviteFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [visitedTab, setVisitedTab] = useState<
    'resumen' | 'medallas' | 'regalos' | 'armas'
  >('resumen');
  const rankSectionRef = useRef<HTMLElement | null>(null);
  const [visitedMedalsCount, setVisitedMedalsCount] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    if (!player.id) {
      setVisitedMedalsCount(0);
      return;
    }
    fetchUserMedalsPublic(player.id)
      .then((records) => {
        if (cancelled) return;
        setVisitedMedalsCount(Array.isArray(records) ? records.length : 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [player.id]);

  const switchVisitedTab = (
    next: 'resumen' | 'medallas' | 'regalos' | 'armas'
  ) => {
    setVisitedTab(next);
    scrollToTopInstant();
  };

  const scrollToVisitedRank = () => {
    setVisitedTab('resumen');
    window.setTimeout(() => {
      rankSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 60);
  };
  const [founderVipFeedback, setFounderVipFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [selectedGiftDetail, setSelectedGiftDetail] = useState<{
    gift: import('../types/codlink').GiftItem;
    count: number;
  } | null>(null);
  const { t } = useLanguage();
  const strictCurrentUserIsFounder = isStrictFounderAccount(currentUser);

  const playerIsFounder = Boolean(
    player.isFounder || isFounderGamerTag(player.gamerTag)
  );
  const rank = getRankById(player.equippedRankId);
  const effectiveVip = isVipActive(
    player.isVip,
    player.vipExpiresAt,
    playerIsFounder
  );
  const canSeeRank = canViewSection(player.privacy.rank, friendshipStatus);
  const canSeeBadges = canViewSection(player.privacy.badges, friendshipStatus);
  const canSeeFriends = canViewSection(player.privacy.friends, friendshipStatus);
  const canSeeWall = canViewSection(player.privacy.wall, friendshipStatus);
  const canSeeGifts = canViewSection(player.privacy.gifts, friendshipStatus);
  const isContactPrivate =
    player.privacy.contactMode === 'privado' && friendshipStatus !== 'friends';
  const canSeeCodUid =
    !isContactPrivate && player.privacy.showCodUidPublic === true;

  const playerPosts = posts.filter((p) => p.authorId === player.id);
  const playerLoadouts = loadouts.filter((l) => l.authorId === player.id);

  const handleCopyWeaponCode = (id: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCodeId(id);
    window.setTimeout(() => {
      setCopiedCodeId((prev) => (prev === id ? null : prev));
    }, 1800);
  };

  // Agrupar regalos exhibidos por giftId únicamente (nunca revelar remitentes ni saldos a visitantes)
  const groupedShowcaseMap = new Map<
    string,
    { giftId: string; count: number }
  >();
  for (const item of [...player.receivedGifts, ...extraReceivedGifts]) {
    if (!item?.giftId) continue;
    const safeCount = Math.max(1, Math.floor(item.count || 1));
    const existing = groupedShowcaseMap.get(item.giftId);
    if (existing) {
      existing.count += safeCount;
    } else {
      groupedShowcaseMap.set(item.giftId, {
        giftId: item.giftId,
        count: safeCount,
      });
    }
  }
  const mergedReceivedGifts = Array.from(groupedShowcaseMap.values());

  const handleActivatePaidVipClick = async () => {
    if (
      !canGrantVip ||
      player.isFounder ||
      !onActivatePaidVip ||
      activatingPaidVip ||
      grantingVip
    ) {
      return;
    }
    setFounderVipFeedback(null);
    setActivatingPaidVip(true);
    try {
      const res = await onActivatePaidVip(player);
      setFounderVipFeedback({ ok: res.ok, message: res.message });
    } finally {
      setActivatingPaidVip(false);
    }
  };

  const handleGrantVipClick = async () => {
    if (
      !strictCurrentUserIsFounder ||
      !canGrantVip ||
      player.isFounder ||
      !onGrantFounderVip ||
      grantingVip ||
      activatingPaidVip
    ) {
      return;
    }
    setFounderVipFeedback(null);
    setGrantingVip(true);
    try {
      const res = await onGrantFounderVip(player);
      setFounderVipFeedback({ ok: res.ok, message: res.message });
      setConfirmVipModalOpen(false);
    } finally {
      setGrantingVip(false);
    }
  };

  const playerIsCreator = Boolean(player.isCreator || player.isVerifiedCreator);

  const handleConfirmCreatorChange = async (
    nextActive: boolean,
    activationOrigin?: CreatorActivationOrigin
  ) => {
    if (
      !strictCurrentUserIsFounder ||
      playerIsFounder ||
      !onToggleCreatorStatus ||
      togglingCreator
    ) {
      return;
    }
    setFounderVipFeedback(null);
    setCreatorModalError('');
    setTogglingCreator(true);
    try {
      const res = await onToggleCreatorStatus(
        player,
        nextActive,
        nextActive ? activationOrigin : undefined
      );
      setFounderVipFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setCreatorActivateModalOpen(false);
        setCreatorDeactivateModalOpen(false);
      } else {
        setCreatorModalError(res.message);
      }
    } finally {
      setTogglingCreator(false);
    }
  };

  const showFounderCoinBtn =
    strictCurrentUserIsFounder &&
    canGrantCoins &&
    !playerIsFounder &&
    Boolean(onOpenFounderCoinTransfer);
  const showFounderGiftBundleBtn =
    strictCurrentUserIsFounder &&
    !playerIsFounder &&
    Boolean(onOpenFounderGiftBundle);
  const showFounderPaidVipBtn =
    strictCurrentUserIsFounder &&
    canGrantVip &&
    !playerIsFounder &&
    Boolean(onActivatePaidVip);
  const showFounderGiftVipBtn =
    strictCurrentUserIsFounder &&
    canGrantVip &&
    !playerIsFounder &&
    Boolean(onGrantFounderVip);
  const showFounderCreatorToggleBtn =
    strictCurrentUserIsFounder &&
    !playerIsFounder &&
    Boolean(onToggleCreatorStatus);
  const showFounderVipControlBtn =
    strictCurrentUserIsFounder &&
    !playerIsFounder &&
    Boolean(onFounderSetVip);
  const showFounderBanBtn =
    strictCurrentUserIsFounder &&
    !playerIsFounder &&
    Boolean(onFounderSetBan);
  const showBlockShieldBtn = !playerIsFounder && Boolean(onBlockAndReport);

  const handleConfirmBlockPlayer = async () => {
    if (!onBlockAndReport || playerIsFounder || blockingPlayer) return;
    setBlockingPlayer(true);
    try {
      await onBlockAndReport(
        player,
        blockReason.trim() || 'Acoso o lenguaje tóxico'
      );
      setBlockPanelOpen(false);
    } finally {
      setBlockingPlayer(false);
    }
  };

  return (
    <div className="space-y-5 max-w-full overflow-x-hidden">
      {/* Barra de retorno */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#14171C] hover:bg-[#1B2028] border border-[#242A34] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver</span>
        </button>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#152236] border border-[#3B82F6]/50 text-[11px] font-bold text-[#93C5FD]">
          <Shield className="w-3.5 h-3.5 text-[#60A5FA]" aria-hidden="true" />
          <span>Dónde estoy: Refugio</span>
        </span>
      </div>

      {/* Cabecera del perfil visitado */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() =>
                openPhotoViewer({
                  imageUrl: player.avatarUrl,
                  gamerTag: player.gamerTag,
                  role: player.role,
                  isVip: effectiveVip,
                  isFounder: playerIsFounder,
                  isVerifiedCreator: Boolean(player.isVerifiedCreator),
                  gender: player.gender,
                })
              }
              aria-label={`Ver foto de perfil de ${player.gamerTag}`}
              title="Ver foto de perfil"
              className="block rounded-2xl cursor-zoom-in hover:opacity-95 transition-opacity focus:outline-none focus:ring-2 focus:ring-[#E2A43B]/60"
            >
              <OperatorAvatar
                src={player.avatarUrl}
                alt={player.gamerTag}
                isVip={effectiveVip}
                vipExpiresAt={player.vipExpiresAt}
                isFounder={Boolean(player.isFounder)}
                founderFrameStyle={player.founderFrameStyle}
                gender={player.gender}
                size="xl"
              />
            </button>
            {canSeeRank && (
              <div className="absolute -bottom-2 -right-2 z-20 pointer-events-none">
                <RankEmblem rank={rank} size="md" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5] truncate">
                {player.gamerTag}
              </h1>
              {player.gender && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#0F1216] border border-[#252B36] text-[11px] font-semibold text-[#E5E7EB]">
                  <img
                    src={
                      player.gender === 'female'
                        ? CODLINK_ASSETS.genMujer
                        : CODLINK_ASSETS.genHombre
                    }
                    alt={player.gender === 'female' ? 'Mujer' : 'Hombre'}
                    referrerPolicy="no-referrer"
                    className="w-5 h-3.5 rounded object-cover"
                  />
                  <span>{player.gender === 'female' ? 'Mujer' : 'Hombre'}</span>
                </span>
              )}
              {player.isFounder && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E2A43B]/20 border border-[#E2A43B]/50 text-[11px] font-bold text-[#FBBF24]">
                  <Award className="w-3 h-3" aria-hidden="true" />
                  {FOUNDER_BADGE_LABEL}
                </span>
              )}
              {(player.isCreator || player.isVerifiedCreator) && (
                <VerifiedCreatorBadge size="sm" />
              )}
              {effectiveVip && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E2A43B]/15 border border-[#E2A43B]/40 text-xs font-semibold text-[#FBBF24]">
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>VIP Activo</span>
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-2 text-xs text-[#9CA3AF] flex-wrap">
              <span>{canSeeRank ? rank.name : 'Rango privado'}</span>
              <span aria-hidden="true">·</span>
              <span>Rol: {player.role}</span>
              <span aria-hidden="true">·</span>
              <span className={canSeeCodUid && player.codUid ? 'font-mono-tabular' : ''}>
                {!canSeeCodUid ? (
                  <span className="inline-flex items-center gap-1 text-[#9CA3AF]">
                    <Lock className="w-3 h-3 text-[#E2A43B] shrink-0" aria-hidden="true" />
                    <span>{t('idProtectedFull')}</span>
                  </span>
                ) : player.codUid ? (
                  `ID ${player.codUid}`
                ) : (
                  t('idOptionalNotAdded')
                )}
              </span>
            </div>

            <p className="mt-2 text-xs sm:text-sm text-[#D1D5DB]">
              {player.statusText}
            </p>

            {(player.whatsappUrl || player.tiktokUrl || player.facebookUrl) && (
              <div className="mt-2.5">
                <SocialShortcutChips
                  whatsappUrl={player.whatsappUrl}
                  tiktokUrl={player.tiktokUrl}
                  facebookUrl={player.facebookUrl}
                  compact
                />
              </div>
            )}
          </div>
        </div>

        {/* Cuadros de progreso interactivos del perfil visitado (sin exponer LC ajenos) */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={scrollToVisitedRank}
            className="p-2.5 rounded-xl bg-[#0F1216] hover:bg-[#151A22] border border-[#222731] hover:border-[#E2A43B]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E2A43B]/65 active:scale-[0.98] flex flex-col justify-between gap-1 text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[10px] text-[#8B93A1] font-semibold uppercase tracking-wider">
                Rango
              </span>
              <span className="text-[10px] font-semibold text-[#E2A43B]/80 group-hover:text-[#FDE68A]">
                Ver →
              </span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <RankEmblem rank={rank} size="xs" />
              <p className="text-xs font-bold text-[#F1F3F5] truncate">
                {canSeeRank ? rank.name : 'Privado'}
              </p>
            </div>
            <span className="text-[10px] font-mono-tabular text-[#9CA3AF]">
              {canSeeRank ? `Nivel ${rank.order}` : 'Restringido'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchVisitedTab('medallas')}
            className="p-2.5 rounded-xl bg-[#0F1216] hover:bg-[#151A22] border border-[#222731] hover:border-[#00E5FF]/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/65 active:scale-[0.98] flex flex-col justify-between gap-1 text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[10px] text-[#8B93A1] font-semibold uppercase tracking-wider">
                Medallas / Insig.
              </span>
              <span className="text-[10px] font-semibold text-[#67E8F9]/80 group-hover:text-[#A5F3FC]">
                Ver →
              </span>
            </div>
            <p className="text-sm font-bold font-mono-tabular text-[#F1F3F5] truncate">
              {canSeeBadges
                ? `${visitedMedalsCount} med.`
                : 'Privado'}
            </p>
            <span className="text-[10px] font-mono-tabular text-[#9CA3AF]">
              {canSeeBadges
                ? `${player.unlockedRankIds.length}/${RANKS_CATALOG.length} insig.`
                : 'Restringido'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchVisitedTab('regalos')}
            className="p-2.5 rounded-xl bg-[#0F1216] hover:bg-[#151A22] border border-[#222731] hover:border-[#E2A43B]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E2A43B]/65 active:scale-[0.98] flex flex-col justify-between gap-1 text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[10px] text-[#8B93A1] font-semibold uppercase tracking-wider">
                Regalos
              </span>
              <span className="text-[10px] font-semibold text-[#E2A43B]/80 group-hover:text-[#FDE68A]">
                Ver →
              </span>
            </div>
            <p className="text-sm font-bold font-mono-tabular text-[#F1F3F5] truncate">
              {canSeeGifts
                ? `${mergedReceivedGifts.reduce((s, g) => s + g.count, 0)}`
                : 'Privado'}
            </p>
            <span className="text-[10px] text-[#9CA3AF]">
              {canSeeGifts ? 'Recibidos en vitrina' : 'Restringido'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchVisitedTab('armas')}
            className="p-2.5 rounded-xl bg-[#0F1216] hover:bg-[#151A22] border border-[#222731] hover:border-[#00E5FF]/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/65 active:scale-[0.98] flex flex-col justify-between gap-1 text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span className="text-[10px] text-[#8B93A1] font-semibold uppercase tracking-wider">
                Armamento
              </span>
              <span className="text-[10px] font-semibold text-[#67E8F9]/80 group-hover:text-[#A5F3FC]">
                Ver →
              </span>
            </div>
            <p className="text-sm font-bold font-mono-tabular text-[#F1F3F5] truncate">
              {canSeeWall ? `${playerLoadouts.length}` : 'Privado'}
            </p>
            <span className="text-[10px] text-[#9CA3AF]">
              {canSeeWall
                ? playerLoadouts.length === 1
                  ? 'Clase activa'
                  : 'Clases activas'
                : 'Restringido'}
            </span>
          </button>
        </div>

        {/* Acciones tácticas compactas */}
        <div className="mt-4 pt-3.5 border-t border-[#20252E] flex flex-wrap items-center gap-1.5">
          {isContactPrivate ? (
            <div className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-[#161A22] border border-[#282F3D] text-xs text-[#9CA3AF] flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
              <span>
                Contacto privado: este jugador restringe solicitudes y mensajes directos a sus amigos.
              </span>
            </div>
          ) : (
            <>
              {friendshipStatus === 'none' && (
                <button
                  type="button"
                  onClick={() => onSendFriendRequest(player.id)}
                  className="h-9 px-2.5 py-1 rounded-lg bg-[#12261B] hover:bg-[#183525] border border-[#22C55E]/50 text-[#4ADE80] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Agregar amigo</span>
                </button>
              )}

              {friendshipStatus === 'pending' && (
                <button
                  type="button"
                  disabled
                  className="h-9 px-2.5 py-1 rounded-lg bg-[#1A2029] border border-[#313846] text-[#E2A43B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Solicitud enviada</span>
                </button>
              )}

              {friendshipStatus === 'incoming_pending' && (
                <>
                  <button
                    type="button"
                    onClick={() => onAcceptFriendRequest(player.id)}
                    className="h-9 px-2.5 py-1 rounded-lg bg-[#12261B] hover:bg-[#183525] border border-[#22C55E]/55 text-[#4ADE80] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Aceptar solicitud</span>
                  </button>
                  {onRejectFriendRequest && (
                    <button
                      type="button"
                      onClick={() => onRejectFriendRequest(player.id)}
                      className="h-9 px-2.5 py-1 rounded-lg bg-[#1C212A] hover:bg-[#272E3B] border border-[#323947] text-[#D1D5DB] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Rechazar
                    </button>
                  )}
                </>
              )}

              {friendshipStatus === 'friends' && (
                <div className="h-9 px-2.5 py-1 rounded-lg bg-[#11241A] border border-[#22C55E]/50 text-[#4ADE80] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                  <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Amigos</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => onOpenPrivateChat(player)}
                className="h-9 px-2.5 py-1 rounded-lg bg-[#13223A] hover:bg-[#1A2F50] border border-[#3B82F6]/55 text-[#93C5FD] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Mensaje privado</span>
              </button>

              {(onInviteToSquad || onOpenCreateSquad) && (
                <button
                  type="button"
                  onClick={() => {
                    setSquadInviteFeedback(null);
                    setSquadPickerOpen((prev) => !prev);
                  }}
                  className="h-9 px-2.5 py-1 rounded-lg bg-[#0E1E24] hover:bg-[#132B33] border border-[#00E5FF]/50 text-[#67E8F9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Invitar a escuadra</span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => onOpenSendGift(player)}
            className="h-9 px-2.5 py-1 rounded-lg bg-[#2B190D] hover:bg-[#3A2211] border border-[#F97316]/60 text-[#FDBA74] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Enviar regalo</span>
          </button>

          {squadPickerOpen && !isContactPrivate && (
            <div className="w-full mt-2 p-3 rounded-xl bg-[#0F131A] border border-[#00E5FF]/35 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#67E8F9] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Invitar a {player.gamerTag} a una escuadra</span>
                </p>
                <button
                  type="button"
                  onClick={() => setSquadPickerOpen(false)}
                  className="text-[11px] text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
              {tacticalSquads.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CA3AF]">
                  <span>Aún no tienes una escuadra activa.</span>
                  {onOpenCreateSquad && (
                    <button
                      type="button"
                      onClick={() => {
                        setSquadPickerOpen(false);
                        onOpenCreateSquad();
                      }}
                      className="min-h-[32px] px-3 py-1 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] font-bold text-xs cursor-pointer"
                    >
                      Crear escuadra
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {tacticalSquads.map((squad) => {
                    const alreadyIn = squad.members.some(
                      (m) => m.id === player.id
                    );
                    const isFull = squad.members.length >= (squad.maxMembers || 5);
                    const isSending = invitingSquadId === squad.id;
                    return (
                      <button
                        key={squad.id}
                        type="button"
                        disabled={alreadyIn || isFull || isSending || !onInviteToSquad}
                        onClick={async () => {
                          if (!onInviteToSquad) return;
                          setInvitingSquadId(squad.id);
                          setSquadInviteFeedback(null);
                          try {
                            const res = await onInviteToSquad(squad, player);
                            setSquadInviteFeedback(res);
                          } finally {
                            setInvitingSquadId(null);
                          }
                        }}
                        className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                          alreadyIn
                            ? 'bg-[#12261B] border-[#22C55E]/45 text-[#6EE7B7] cursor-default'
                            : isFull
                            ? 'bg-[#181C24] border-[#2B3341] text-[#6B7280] cursor-not-allowed'
                            : 'bg-[#12222C] hover:bg-[#19303E] border-[#00E5FF]/45 text-[#E0F9FF] cursor-pointer'
                        }`}
                      >
                        <Users className="w-3 h-3" aria-hidden="true" />
                        <span>{squad.name}</span>
                        <span className="text-[10px] opacity-80">
                          {alreadyIn
                            ? '· Ya unido'
                            : isFull
                            ? '· Llena'
                            : isSending
                            ? '· Enviando…'
                            : `· ${squad.members.length}/${squad.maxMembers || 5}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {squadInviteFeedback && (
                <p
                  className={`text-xs font-medium ${
                    squadInviteFeedback.ok
                      ? 'text-[#4ADE80]'
                      : 'text-[#FCA5A5]'
                  }`}
                >
                  {squadInviteFeedback.message}
                </p>
              )}
            </div>
          )}

          {(showFounderCoinBtn || Boolean(onOpenSendLinkCoins)) && (
            <button
              type="button"
              onClick={() => {
                if (showFounderCoinBtn && onOpenFounderCoinTransfer) {
                  onOpenFounderCoinTransfer(player);
                } else {
                  onOpenSendLinkCoins?.(player);
                }
              }}
              className="h-9 px-2.5 py-1 rounded-lg bg-[#241D0E] hover:bg-[#322813] border border-[#FACC15]/55 text-[#FDE047] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Regalar Link Coins</span>
            </button>
          )}

          {showFounderGiftBundleBtn && onOpenFounderGiftBundle && (
            <button
              type="button"
              onClick={() => onOpenFounderGiftBundle(player)}
              className="h-9 px-2.5 py-1 rounded-lg bg-[#2B200B] hover:bg-[#3A2B0E] border border-[#F5C451]/70 text-[#FDE68A] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_12px_rgba(245,196,81,0.15)]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5C451] shrink-0" aria-hidden="true" />
              <span>Regalar Lote</span>
            </button>
          )}

          <InviteCodLinkButton inviterTag={currentUser.gamerTag} />

          {showFounderPaidVipBtn && (
            <button
              type="button"
              disabled={activatingPaidVip || grantingVip}
              onClick={handleActivatePaidVipClick}
              className="h-9 px-2.5 py-1 rounded-lg bg-[#102419] hover:bg-[#163223] border border-[#22C55E]/55 text-[#4ADE80] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Crown className="w-3.5 h-3.5 text-[#22C55E] shrink-0" aria-hidden="true" />
              <span>
                {activatingPaidVip
                  ? 'Activando VIP...'
                  : 'Activar VIP Pagado (30 días)'}
              </span>
            </button>
          )}

          {showFounderGiftVipBtn && (
            <button
              type="button"
              disabled={grantingVip || activatingPaidVip}
              onClick={() => setConfirmVipModalOpen(true)}
              className="h-9 px-2.5 py-1 rounded-lg bg-[#221B0D] hover:bg-[#302612] border border-[#E2A43B]/60 text-[#FBBF24] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FACC15] shrink-0" aria-hidden="true" />
              <span>
                {grantingVip
                  ? 'Activando VIP...'
                  : 'Regalar Suscripción VIP'}
              </span>
            </button>
          )}

          {showFounderCreatorToggleBtn && (
            <button
              type="button"
              disabled={togglingCreator}
              onClick={() => {
                setCreatorModalError('');
                if (playerIsCreator) {
                  setCreatorDeactivateModalOpen(true);
                } else {
                  setCreatorActivateModalOpen(true);
                }
              }}
              className={`h-9 px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                playerIsCreator
                  ? 'bg-[#24161A] hover:bg-[#321D23] border-[#F87171]/45 text-[#FCA5A5]'
                  : 'bg-[#0F2133] hover:bg-[#152E47] border-[#38BDF8]/55 text-[#7DD3FC]'
              }`}
            >
              <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {togglingCreator
                  ? 'Actualizando...'
                  : playerIsCreator
                  ? 'Desactivar Creador'
                  : 'Activar Creador'}
              </span>
            </button>
          )}

          {showFounderVipControlBtn && (
            <button
              type="button"
              onClick={() => {
                setVipControlError('');
                setVipControlOpen(true);
              }}
              className="h-9 px-2.5 py-1 rounded-lg bg-[#221B0D] hover:bg-[#302612] border border-[#E2A43B]/60 text-[#FDE68A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Crown className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
              <span>{effectiveVip ? 'Gestionar / Revocar VIP' : 'Control VIP'}</span>
            </button>
          )}

          {showFounderBanBtn && (
            <button
              type="button"
              onClick={() => {
                setBanModalError('');
                setBanModalOpen(true);
              }}
              className={`h-9 px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                player.isBanned
                  ? 'bg-[#102419] hover:bg-[#163223] border-emerald-500/55 text-[#6EE7B7]'
                  : 'bg-[#2C1618] hover:bg-[#3D1D20] border-[#EF4444]/55 text-[#FCA5A5]'
              }`}
            >
              <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{player.isBanned ? 'Quitar baneo' : 'Banear cuenta'}</span>
            </button>
          )}

          {showBlockShieldBtn && (
            <button
              type="button"
              onClick={() => setBlockPanelOpen((v) => !v)}
              className={`h-9 px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                blockPanelOpen
                  ? 'bg-[#3A161B] border-[#EF4444] text-[#FECACA]'
                  : 'bg-[#1B1215] hover:bg-[#27181D] border-[#EF4444]/40 text-[#FCA5A5]'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#EF4444]" aria-hidden="true" />
              <span>Bloquear / Reportar</span>
            </button>
          )}

          {!playerIsFounder && currentUser.id !== player.id && (
            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="h-9 px-2.5 py-1 rounded-lg bg-[#241315] hover:bg-[#341A1D] border border-[#EF4444]/55 text-[#FCA5A5] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5 shrink-0 text-[#F87171]" aria-hidden="true" />
              <span>Reportar usuario</span>
            </button>
          )}
        </div>

        {showBlockShieldBtn && blockPanelOpen && (
          <div className="mt-3 p-4 rounded-xl bg-[#191113] border border-[#5B2228] space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#FCA5A5] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Escudo Anti-Tóxicos · Bloquear y reportar a {player.gamerTag}</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  Se ocultarán de inmediato sus mensajes, publicaciones y solicitudes en tu cuenta. Podrás desbloquearlo en Mi Refugio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBlockPanelOpen(false)}
                className="text-xs text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                'Acoso o lenguaje tóxico',
                'Spam o enlaces sospechosos',
                'Comportamiento antideportivo',
              ].map((reasonOpt) => (
                <button
                  key={reasonOpt}
                  type="button"
                  onClick={() => setBlockReason(reasonOpt)}
                  className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                    blockReason === reasonOpt
                      ? 'bg-[#3D191E] border-[#B91C1C] text-[#FECACA]'
                      : 'bg-[#110C0D] border-[#2E1E21] text-[#D1D5DB] hover:border-[#5B2A30]'
                  }`}
                >
                  {reasonOpt}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              maxLength={140}
              placeholder="Motivo del bloqueo o reporte..."
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#3B2024] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#EF4444]"
            />

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBlockPanelOpen(false)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#1A1F28] border border-[#2C3442] text-xs text-[#D1D5DB] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={blockingPlayer}
                onClick={handleConfirmBlockPlayer}
                className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
              >
                {blockingPlayer ? 'Bloqueando...' : 'Confirmar bloqueo y reporte'}
              </button>
            </div>
          </div>
        )}

        {canGrantVip && founderVipFeedback && (
          <div
            role="status"
            className={`mt-3 p-3 rounded-xl border text-xs flex items-center gap-2 ${
              founderVipFeedback.ok
                ? 'bg-[#1A241E] border-[#2B4736] text-[#A7F3D0]'
                : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{founderVipFeedback.message}</span>
          </div>
        )}
      </section>

      {/* Sub-pestañas horizontales fijas del Refugio visitado (sin LC ajenos ni Ajustes) */}
      <nav
        aria-label="Secciones del Refugio visitado"
        className="sticky top-[54px] z-20 -mx-1 px-1 py-1.5 bg-[#0B0D10]/95 backdrop-blur-md"
      >
        <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-1 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(
            [
              { id: 'resumen', label: 'Resumen', count: null, icon: Shield },
              {
                id: 'medallas',
                label: 'Medallas',
                count: canSeeBadges ? visitedMedalsCount : null,
                icon: Award,
              },
              {
                id: 'regalos',
                label: 'Regalos',
                count: canSeeGifts
                  ? mergedReceivedGifts.reduce((s, g) => s + g.count, 0)
                  : null,
                icon: Gift,
              },
              {
                id: 'armas',
                label: 'Armas / Clases',
                count: canSeeWall ? playerLoadouts.length : null,
                icon: Crosshair,
              },
            ] as {
              id: 'resumen' | 'medallas' | 'regalos' | 'armas';
              label: string;
              count: number | null;
              icon: React.FC<{ className?: string }>;
            }[]
          ).map((tab) => {
            const TabIcon = tab.icon;
            const active = visitedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchVisitedTab(tab.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 sm:flex-1 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E2A43B]/65 ${
                  active
                    ? 'bg-[#211B10] border border-[#E2A43B]/65 text-[#FBBF24]'
                    : 'bg-transparent border border-transparent text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#191E26]'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {tab.label}
                  {tab.count !== null ? ` (${tab.count})` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Apartado Rango e Insignias (Resumen) */}
      {visitedTab === 'resumen' && (
      <section
        ref={rankSectionRef}
        className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 space-y-4 scroll-mt-28"
      >
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
            Rango e Insignias
          </h2>
        </div>

        {!canSeeRank ? (
          <LockedNotice title="Rango actual" level={player.privacy.rank} />
        ) : (
          <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center gap-3.5">
            <RankEmblem rank={rank} size="md" />
            <div>
              <p className="text-sm font-semibold text-[#F1F3F5]">
                {rank.name}
              </p>
              <p className="text-xs text-[#9CA3AF]">
                Categoría {rank.tierLabel} · {rank.minPoints} XP
              </p>
            </div>
          </div>
        )}

        {!canSeeBadges ? (
          <LockedNotice
            title="Vitrina de insignias"
            level={player.privacy.badges}
          />
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-3 pt-1">
            {RANKS_CATALOG.filter((r) =>
              player.unlockedRankIds.includes(r.id)
            ).map((r) => (
              <div
                key={r.id}
                className="flex flex-col items-center text-center p-1.5"
              >
                <RankEmblem rank={r} size="md" />
                <span className="mt-1.5 text-[11px] font-medium text-[#D1D5DB] leading-tight">
                  {r.name}
                </span>
                <span className="text-[10px] font-mono-tabular text-[#6B7280]">
                  #{String(r.order).padStart(2, '0')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {/* Medallas Tácticas (Estrictamente públicas, no transferibles, sin exponer LC) */}
      {visitedTab === 'medallas' && (
        <TacticalMedalsShowcase
          currentUser={currentUser}
          targetUserId={player.id}
          targetUserName={player.gamerTag}
          isOwnProfile={false}
          isTargetFounder={playerIsFounder}
          extraPlayersById={extraPlayersById}
        />
      )}

      {/* Apartado Amistades (Resumen) */}
      {visitedTab === 'resumen' && (
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
              Amistades
            </h2>
          </div>
          {canSeeFriends && (
            <span className="text-xs font-mono-tabular text-[#9CA3AF]">
              {player.friendsList.length} amigos
            </span>
          )}
        </div>

        {!canSeeFriends ? (
          <LockedNotice
            title="Lista de amistades"
            level={player.privacy.friends}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {player.friendsList.map((f) => (
              <div
                key={f.id}
                className="p-3 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between"
              >
                <span className="text-sm font-medium text-[#F1F3F5]">
                  {f.gamerTag}
                </span>
                <span className="text-xs text-[#8B93A1]">{f.role}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {/* Apartado Vitrina de Regalos */}
      {visitedTab === 'regalos' && (
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Gift className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
            Vitrina de Regalos
          </h2>
        </div>

        {!canSeeGifts ? (
          <LockedNotice
            title="Vitrina de regalos"
            level={player.privacy.gifts}
          />
        ) : mergedReceivedGifts.length === 0 ? (
          <p className="text-xs text-[#8B93A1]">
            Aún no tiene regalos exhibidos. ¡Puedes enviarle el primero!
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {mergedReceivedGifts.map((rec) => {
              const gift = resolveCatalogGift(rec.giftId) ?? getGiftById(rec.giftId);
              if (!gift) return null;
              return (
                <button
                  key={rec.giftId}
                  type="button"
                  onClick={() =>
                    setSelectedGiftDetail({ gift, count: rec.count })
                  }
                  className={`relative p-3.5 rounded-xl flex flex-col items-center text-center border cursor-pointer transition-colors ${
                    gift.isVipExclusive
                      ? 'bg-[#14130F] border-[#E2A43B]/35 hover:border-[#FACC15]'
                      : 'bg-[#0F1216] border-[#222731] hover:border-[#E2A43B]/55'
                  }`}
                >
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-[#12261C] border border-[#22C55E]/50 text-xs font-mono-tabular font-bold text-[#4ADE80]">
                    x{rec.count}
                  </span>
                  <GiftArtwork gift={gift} size="lg" />
                  <p className="mt-2.5 w-full text-xs sm:text-sm font-semibold text-[#F1F3F5] leading-snug break-words">
                    {formatGiftDisplayName(gift.name)}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Apartado Armas Favoritas y Clases de Armería */}
      {visitedTab === 'armas' && (
      <div className="space-y-4">
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
              Armas Favoritas y Armería
            </h2>
          </div>
          {canSeeWall && (
            <span className="text-xs font-mono-tabular text-[#9CA3AF]">
              {playerLoadouts.length} clases
            </span>
          )}
        </div>

        {!canSeeWall ? (
          <LockedNotice
            title="Armas favoritas y clases"
            level={player.privacy.wall}
          />
        ) : playerLoadouts.length === 0 ? (
          <p className="text-xs text-[#8B93A1]">
            Aún no ha guardado armas favoritas ni clases de armería.
          </p>
        ) : (
          <div className="space-y-3">
            {playerLoadouts.map((loadout) => {
              const linkedPost = posts.find(
                (fp) =>
                  fp.id === loadout.id ||
                  (fp.category === 'Armería' &&
                    fp.authorId === loadout.authorId &&
                    fp.armeriaMeta?.gunsmithCode?.toUpperCase() ===
                      loadout.gunsmithCode.toUpperCase())
              );
              const targetPostId = linkedPost?.id ?? loadout.id;
              const fallbackState = extraInteractionsById[targetPostId];
              const isCodeCopied = copiedCodeId === loadout.id;
              return (
                <div
                  key={loadout.id}
                  className="rounded-xl bg-[#0F1216] border border-[#222731] overflow-hidden"
                >
                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <p className="text-sm font-bold text-[#F1F3F5]">
                          {loadout.weaponName}
                        </p>
                        <p className="text-xs text-[#9CA3AF]">
                          {loadout.weaponClass} · {loadout.mode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyWeaponCode(loadout.id, loadout.gunsmithCode)
                        }
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          isCodeCopied
                            ? 'bg-[#172C22] text-[#6EE7B7]'
                            : 'bg-[#E2A43B] text-[#0B0D10]'
                        }`}
                      >
                        {isCodeCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span className="font-mono-tabular">
                              {loadout.gunsmithCode}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                    {loadout.tacticalNote && (
                      <p className="text-xs text-[#D1D5DB]">
                        {loadout.tacticalNote}
                      </p>
                    )}
                    {loadout.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {loadout.attachments.map((att, idx) => (
                          <span
                            key={`${att}-${idx}`}
                            className="px-2 py-0.5 rounded bg-[#161B23] border border-[#252C38] text-[11px] text-[#D1D5DB]"
                          >
                            {att}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <PostInteractionsBar
                    postId={targetPostId}
                    profile={currentUser}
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
                      authorId: player.id,
                      authorName: player.gamerTag,
                      title: `Armería ${loadout.mode}: ${loadout.weaponName}`,
                      text: loadout.tacticalNote,
                      gunsmithCode: loadout.gunsmithCode,
                      weaponName: loadout.weaponName,
                    }}
                    onToggleReaction={(pid, reaction) =>
                      onToggleReaction?.(pid, reaction, player.id)
                    }
                    onAddComment={(pid, text) =>
                      onAddComment?.(pid, text, player.id)
                    }
                    onShare={(channel, ctx) => onSharePost?.(channel, ctx)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Apartado Muro / Publicaciones y Victorias */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
            Muro de Victorias y Publicaciones
          </h2>
        </div>

        {!canSeeWall ? (
          <LockedNotice
            title="Muro de publicaciones"
            level={player.privacy.wall}
          />
        ) : playerPosts.length === 0 ? (
          <p className="text-xs text-[#8B93A1]">
            Sin publicaciones recientes en su muro.
          </p>
        ) : (
          <div className="space-y-3">
            {playerPosts.map((post) => (
              <div
                key={post.id}
                className="rounded-xl bg-[#0F1216] border border-[#222731] overflow-hidden"
              >
                <div className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF] flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-[#E2A43B]">
                        {post.category === 'Victoria'
                          ? 'Muro de Victorias'
                          : post.category}
                      </span>
                      <span>·</span>
                      <span>{post.createdAtLabel}</span>
                      {post.victoryMeta?.squadName && (
                        <span className="px-2 py-0.5 rounded bg-[#141820] border border-[#2B3342] text-[10px] text-[#BAE6FD]">
                          {post.victoryMeta.squadName}
                        </span>
                      )}
                    </div>
                    {post.victoryMeta && (
                      <span className="px-2 py-0.5 rounded bg-[#E2A43B]/15 text-[#FBBF24] font-semibold">
                        {post.victoryMeta.mode} · {post.victoryMeta.result}
                      </span>
                    )}
                    {post.armeriaMeta && (
                      <span className="px-2 py-0.5 rounded bg-[#E2A43B]/15 text-[#FBBF24] font-semibold">
                        {post.armeriaMeta.mode} ·{' '}
                        {post.armeriaMeta.classTitle || post.armeriaMeta.weaponName}
                      </span>
                    )}
                  </div>
                  {post.victoryMeta?.title && (
                    <p className="text-sm font-bold text-[#F1F3F5]">
                      {post.victoryMeta.title}
                    </p>
                  )}
                  {post.armeriaMeta?.playstyleRole && (
                    <p className="text-[11px] font-semibold text-[#BAE6FD]">
                      Rol: {post.armeriaMeta.playstyleRole}
                    </p>
                  )}
                  <p className="text-sm text-[#E5E7EB] leading-relaxed whitespace-pre-line">
                    {post.content}
                  </p>
                </div>

                <PostInteractionsBar
                  postId={post.id}
                  profile={currentUser}
                  reactions={post.reactions}
                  userReactions={post.userReactions}
                  sharesCount={post.sharesCount ?? 0}
                  comments={post.comments}
                  extraPlayersById={extraPlayersById}
                  compact
                  shareContext={{
                    postId: post.id,
                    authorId: post.authorId,
                    authorName: player.gamerTag,
                    title: post.armeriaMeta
                      ? `Armería ${post.armeriaMeta.mode}: ${post.armeriaMeta.weaponName}`
                      : post.victoryMeta
                      ? `Victoria ${post.victoryMeta.mode}: ${post.victoryMeta.result}`
                      : `${post.category} · ${player.gamerTag}`,
                    text: post.content,
                    gunsmithCode: post.armeriaMeta?.gunsmithCode,
                    weaponName: post.armeriaMeta?.weaponName,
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

      {confirmVipModalOpen && strictCurrentUserIsFounder && (
        <FounderVipConfirmModal
          player={player}
          submitting={grantingVip}
          onConfirm={handleGrantVipClick}
          onCancel={() => {
            if (!grantingVip) setConfirmVipModalOpen(false);
          }}
        />
      )}

      {creatorActivateModalOpen && strictCurrentUserIsFounder && !playerIsFounder && (
        <CreatorActivationConfirmModal
          open
          target={{
            id: player.id,
            gamerTag: player.gamerTag,
            avatarUrl: player.avatarUrl,
            role: player.role,
            codUid: player.codUid,
            isVip: player.isVip,
            vipExpiresAt: player.vipExpiresAt,
            gender: player.gender,
            creatorStatus: player.creatorStatus,
          }}
          busy={togglingCreator}
          errorMessage={creatorModalError || null}
          onConfirm={(origin) => handleConfirmCreatorChange(true, origin)}
          onCancel={() => {
            if (!togglingCreator) {
              setCreatorActivateModalOpen(false);
              setCreatorModalError('');
            }
          }}
        />
      )}

      {creatorDeactivateModalOpen && strictCurrentUserIsFounder && !playerIsFounder && (
        <ActionConfirmModal
          open
          accent="amber"
          badgeLabel="Rol de Creador"
          title="Desactivar Creador"
          itemName={`Retirar rol a ${player.gamerTag}`}
          description="Se retirará la insignia de Creador Verificado de su perfil y el acceso a publicar en Zona Creadores."
          recipientName={player.gamerTag}
          costLabel="Sin costo"
          warningText="Sus publicaciones y eventos anteriores permanecerán intactos."
          confirmLabel="Confirmar desactivación"
          cancelLabel="Cancelar"
          busy={togglingCreator}
          errorMessage={creatorModalError || null}
          onConfirm={() => handleConfirmCreatorChange(false)}
          onCancel={() => {
            if (!togglingCreator) {
              setCreatorDeactivateModalOpen(false);
              setCreatorModalError('');
            }
          }}
        />
      )}

      {vipControlOpen && strictCurrentUserIsFounder && !playerIsFounder && onFounderSetVip && (
        <FounderVipControlModal
          open
          target={{
            id: player.id,
            gamerTag: player.gamerTag,
            avatarUrl: player.avatarUrl,
            isVip: effectiveVip,
            vipExpiresAt: player.vipExpiresAt,
            gender: player.gender,
          }}
          initialMode={effectiveVip ? 'revoke' : 'promo_1m'}
          busy={vipControlBusy}
          errorMessage={vipControlError || null}
          onConfirm={async (payload) => {
            setVipControlError('');
            setVipControlBusy(true);
            try {
              const res = await onFounderSetVip(player, payload);
              setFounderVipFeedback({ ok: res.ok, message: res.message });
              if (res.ok) {
                setVipControlOpen(false);
              } else {
                setVipControlError(res.message);
              }
            } finally {
              setVipControlBusy(false);
            }
          }}
          onCancel={() => {
            if (!vipControlBusy) {
              setVipControlOpen(false);
              setVipControlError('');
            }
          }}
        />
      )}

      {banModalOpen && strictCurrentUserIsFounder && !playerIsFounder && onFounderSetBan && (
        <FounderBanConfirmModal
          open
          target={{
            id: player.id,
            gamerTag: player.gamerTag,
            avatarUrl: player.avatarUrl,
            role: player.role,
            isVip: effectiveVip,
            vipExpiresAt: player.vipExpiresAt,
            isCreator: playerIsCreator,
            isBanned: Boolean(player.isBanned),
            banReason: player.banReason,
            gender: player.gender,
          }}
          busy={banModalBusy}
          errorMessage={banModalError || null}
          onConfirm={async (payload) => {
            setBanModalError('');
            setBanModalBusy(true);
            try {
              const res = await onFounderSetBan(player, payload);
              setFounderVipFeedback({ ok: res.ok, message: res.message });
              if (res.ok) {
                setBanModalOpen(false);
              } else {
                setBanModalError(res.message);
              }
            } finally {
              setBanModalBusy(false);
            }
          }}
          onCancel={() => {
            if (!banModalBusy) {
              setBanModalOpen(false);
              setBanModalError('');
            }
          }}
        />
      )}
      {reportModalOpen && !playerIsFounder && (
        <ReportUserModal
          open
          reporterId={currentUser.id}
          context="profile"
          targetPlayer={{
            id: player.id,
            gamerTag: player.gamerTag,
            avatarUrl: player.avatarUrl,
            isVip: effectiveVip,
            vipExpiresAt: player.vipExpiresAt,
            gender: player.gender,
          }}
          onClose={() => setReportModalOpen(false)}
        />
      )}
      {selectedGiftDetail && (
        <ReceivedGiftDetailModal
          gift={selectedGiftDetail.gift}
          count={selectedGiftDetail.count}
          hideSenderInfo
          onClose={() => setSelectedGiftDetail(null)}
        />
      )}
    </div>
  );
};
