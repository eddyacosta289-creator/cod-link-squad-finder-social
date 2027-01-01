import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Crosshair,
  Crown,
  ExternalLink,
  Eye,
  Gift,
  ImagePlus,
  Lock,
  Megaphone,
  MessageCircle,
  Pin,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import { MEDIA_ASSETS } from '../data/assetRegistry';
import {
  FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT,
  FOUNDER_OFFICIAL_NEWS_BULLETS,
  FOUNDER_OFFICIAL_NEWS_INTRO,
  FOUNDER_OFFICIAL_NEWS_TITLE,
  FOUNDER_OFFICIAL_ROLE_GUIDES,
} from '../data/seedFeed';
import { getRankById } from '../data/ranks';
import { uploadPostImageMedia } from '../services/mediaStorageService';
import {
  FOUNDER_BADGE_LABEL,
  FOUNDER_GAMER_TAG,
  isFounderGamerTag,
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import {
  FeedCategory,
  FeedPost,
  FriendshipStatus,
  GiftItem,
  NavDestination,
  OtherPlayerProfile,
  PostCategory,
  PrivacyLevel,
  ReactionType,
  ShareChannel,
  UserProfile,
  VictoryHighlight,
} from '../types/codlink';
import { PostInteractionSnapshot } from './ArmeriaView';
import { OperatorAvatar } from './OperatorAvatar';
import {
  PostInteractionsBar,
  PostShareContext,
} from './PostInteractionsBar';
import { RankEmblem } from './RankEmblem';
import { TacticalEmojiInputPicker } from './TacticalEmojiInputPicker';
import { TacticalGiftsCollapsible } from './TacticalGiftsCollapsible';
import { TacticalMedalArtwork } from './TacticalMedalArtwork';
import { TACTICAL_MEDALS_CATALOG, TacticalMedal } from '../data/tacticalMedals';
import {
  UserMedalRecord,
  fetchUserMedalsPublic,
} from '../services/tacticalMedalsService';
import { SafetyPrivacyPolicyModal } from './SafetyPrivacyPolicyModal';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';
import { ModerationFeedRecord } from '../services/moderationReportsService';

interface FeedViewProps {
  profile: UserProfile;
  posts: FeedPost[];
  moderationNotices?: ModerationFeedRecord[];
  onlinePlayersCount: number;
  onlinePlayers?: OtherPlayerProfile[];
  squadsCount?: number;
  blockedIds?: string[];
  incomingPendingIds?: string[];
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  extraInteractionsById?: Record<string, PostInteractionSnapshot>;
  onOpenConnectedPlayers: () => void;
  onOpenPlayerSearch: () => void;
  onCreatePost: (input: {
    category: PostCategory;
    content: string;
    matchSummary?: string;
    victoryMeta?: VictoryHighlight;
    imageUrl?: string;
    shareToFeed?: boolean;
  }) => void;
  onToggleReaction: (
    postId: string,
    reaction: ReactionType,
    targetAuthorId?: string
  ) => void;
  onAddComment: (
    postId: string,
    text: string,
    targetAuthorId?: string
  ) => void;
  onSharePost: (channel: ShareChannel, context: PostShareContext) => void;
  onNavigate: (dest: NavDestination) => void;
  onOpenEconomy: (focus?: 'coins' | 'vip' | 'wallet' | 'send' | 'history') => void;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onSendFriendRequest: (playerId: string) => void;
  onAcceptFriendRequest?: (playerId: string) => void;
  onOpenPrivateChat: (player: OtherPlayerProfile) => void;
  onOpenSendGift: (player: OtherPlayerProfile | null) => void;
  onSendGiftDirect?: (
    recipient: OtherPlayerProfile,
    gift: GiftItem
  ) => Promise<{ ok: boolean; message: string }>;
  onTransferLinkCoins?: (
    recipient: OtherPlayerProfile,
    amount: number
  ) => Promise<{ ok: boolean; message: string }>;
  onOpenTutorial?: () => void;
  onOpenPrivacyPolicy?: () => void;
  onOpenCreatorEvent?: (eventId?: string) => void;
  wheelFreeRemaining?: number;
  wheelExtraTickets?: number;
  onOpenWheel?: () => void;
  onOpenMedalsCatalog?: () => void;
}

const FILTER_TABS: FeedCategory[] = [
  'Todo',
  'Comunidad',
  'Victoria',
  'Armería',
  'Anuncio',
];

const POST_CATEGORIES: PostCategory[] = [
  'Comunidad',
  'Victoria',
  'Armería',
  'Anuncio',
];

const VICTORY_MODES = [
  'Ranked MJ',
  'Battle Royale Escuadra',
  'Torneo',
  'Scrim',
  'Buscar y Destruir',
  'Dominio',
  'Punto Caliente',
  'Duelo por Equipos',
];

const VICTORY_GUIDE_EXAMPLE = {
  title: 'Victoria Ranked MJ — Punto Caliente',
  mode: 'Ranked MJ',
  result: 'Victoria 150-112 · MVP de partida · Racha clave en punto final',
  squadName: 'Escuadra COD LINK',
  mapName: 'Standoff',
  kdaOrKills: '29/7 · MVP',
  note: 'Rotación rápida al último punto con escuadra completa y control total de spawns.',
};

const PRESET_CAPTURES = [
  {
    label: 'Victoria Dominio',
    url: MEDIA_ASSETS.feedVictoryNuketown,
  },
  {
    label: 'Banco Armería',
    url: MEDIA_ASSETS.feedLoadoutSniper,
  },
];

const PRIVACY_LABEL: Record<PrivacyLevel, string> = {
  todos: 'Todos',
  amigos: 'Solo amigos',
  solo_yo: 'Solo yo',
};

function canSeeAuthorWall(
  level: PrivacyLevel,
  friendshipStatus: FriendshipStatus
): boolean {
  if (level === 'todos') return true;
  if (level === 'amigos') return friendshipStatus === 'friends';
  return false;
}

export const FeedView: React.FC<FeedViewProps> = ({
  profile,
  posts,
  moderationNotices = [],
  onlinePlayersCount,
  onlinePlayers = [],
  squadsCount = 0,
  blockedIds = [],
  incomingPendingIds = [],
  extraPlayersById = {},
  extraInteractionsById = {},
  onOpenConnectedPlayers,
  onOpenPlayerSearch,
  onCreatePost,
  onToggleReaction,
  onAddComment,
  onSharePost,
  onNavigate,
  onOpenEconomy,
  onVisitPlayer,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onOpenPrivateChat,
  onOpenSendGift,
  onSendGiftDirect,
  onTransferLinkCoins,
  onOpenTutorial,
  onOpenPrivacyPolicy,
  onOpenCreatorEvent,
  wheelFreeRemaining = 3,
  wheelExtraTickets = 0,
  onOpenWheel,
  onOpenMedalsCatalog,
}) => {
  const { t } = useLanguage();
  const { openPhotoViewer } = useProfilePhotoViewer();
  const [activeFilter, setActiveFilter] = useState<FeedCategory>('Todo');
  const [composerOpen, setComposerOpen] = useState(false);
  const [newCategory, setNewCategory] = useState<PostCategory>('Comunidad');
  const [newContent, setNewContent] = useState('');
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const composerSelectionRef = useRef<{ start: number; end: number } | null>(
    null
  );
  const [newImageUrl, setNewImageUrl] = useState<string | undefined>(undefined);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageUploadError, setImageUploadError] = useState('');

  // Campos dedicados de Muro de Victorias
  const [victoryTitle, setVictoryTitle] = useState('');
  const [victoryMode, setVictoryMode] = useState(VICTORY_MODES[0]);
  const [victorySquad, setVictorySquad] = useState('');
  const [victoryKills, setVictoryKills] = useState('');
  const [victoryResult, setVictoryResult] = useState('');
  const [victoryMap, setVictoryMap] = useState('');
  const [victoryIsMvp, setVictoryIsMvp] = useState(true);
  const [victoryShareToFeed, setVictoryShareToFeed] = useState(true);
  const [victoryBanner, setVictoryBanner] = useState('');

  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [officialGuideCollapsed, setOfficialGuideCollapsed] = useState(false);
  const [safetyPolicyOpen, setSafetyPolicyOpen] = useState(false);
  const policyStorageKey = `codlink-safety-policy-accepted-${profile.id || 'guest'}`;
  const [policyAccepted, setPolicyAccepted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(policyStorageKey) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      setPolicyAccepted(
        window.localStorage.getItem(policyStorageKey) === 'true'
      );
    } catch {
      setPolicyAccepted(false);
    }
  }, [policyStorageKey]);

  const handleAcceptSafetyPolicy = () => {
    try {
      window.localStorage.setItem(policyStorageKey, 'true');
    } catch {
      // Ignorar si localStorage no está disponible
    }
    setPolicyAccepted(true);
    setSafetyPolicyOpen(false);
  };

  const isCurrentUserFounder = isStrictFounderAccount(profile);
  const [earnedMedals, setEarnedMedals] = useState<UserMedalRecord[]>([]);

  useEffect(() => {
    if (!onOpenMedalsCatalog || !profile.id) return;
    let cancelled = false;
    fetchUserMedalsPublic(profile.id, TACTICAL_MEDALS_CATALOG).then((records) => {
      if (!cancelled) setEarnedMedals(records);
    });
    return () => {
      cancelled = true;
    };
  }, [onOpenMedalsCatalog, profile.id]);

  const earnedSlugs = new Set(earnedMedals.map((r) => r.medalSlug.toLowerCase()));
  const displayHonorMedals: TacticalMedal[] = isCurrentUserFounder
    ? TACTICAL_MEDALS_CATALOG.slice(0, 5)
    : earnedSlugs.size > 0
    ? TACTICAL_MEDALS_CATALOG.filter((m) =>
        earnedSlugs.has(m.slug.toLowerCase())
      ).slice(0, 5)
    : [
        TACTICAL_MEDALS_CATALOG[0], // Armero
        TACTICAL_MEDALS_CATALOG[7], // VIP
        TACTICAL_MEDALS_CATALOG[9], // MVP
        TACTICAL_MEDALS_CATALOG[3], // Creadores
      ];
  const displayHonorCount = isCurrentUserFounder
    ? TACTICAL_MEDALS_CATALOG.length
    : TACTICAL_MEDALS_CATALOG.filter((m) =>
        earnedSlugs.has(m.slug.toLowerCase())
      ).length;

  const founderPlayerProfile = Object.values(extraPlayersById).find(
    (p) => Boolean(p.isFounder) || isFounderGamerTag(p.gamerTag)
  );

  const visiblePosts =
    blockedIds.length > 0
      ? posts.filter((post) => !blockedIds.includes(post.authorId))
      : posts;

  const baseFilteredPosts =
    activeFilter === 'Todo'
      ? visiblePosts
      : visiblePosts.filter((post) => post.category === activeFilter);

  const filteredPosts =
    activeFilter === 'Todo' || activeFilter === 'Anuncio'
      ? [...baseFilteredPosts].sort(
          (a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned))
        )
      : baseFilteredPosts;

  const getFriendshipStatus = (playerId: string): FriendshipStatus => {
    if (profile.friendIds.includes(playerId)) return 'friends';
    if (incomingPendingIds.includes(playerId)) return 'incoming_pending';
    if (profile.pendingFriendIds.includes(playerId)) return 'pending';
    return 'none';
  };

  const openVictoryForm = () => {
    setNewCategory('Victoria');
    setComposerOpen(true);
  };

  const handleFillVictoryExample = () => {
    setVictoryTitle(VICTORY_GUIDE_EXAMPLE.title);
    setVictoryMode(VICTORY_GUIDE_EXAMPLE.mode);
    setVictoryResult(VICTORY_GUIDE_EXAMPLE.result);
    setVictorySquad(VICTORY_GUIDE_EXAMPLE.squadName);
    setVictoryMap(VICTORY_GUIDE_EXAMPLE.mapName);
    setVictoryKills(VICTORY_GUIDE_EXAMPLE.kdaOrKills);
    setVictoryIsMvp(true);
    setNewContent(VICTORY_GUIDE_EXAMPLE.note);
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const isVictory = newCategory === 'Victoria';
    const cleanTitle = victoryTitle.trim();
    const cleanResult = victoryResult.trim();
    const cleanSquad = victorySquad.trim();
    const cleanKills = victoryKills.trim();
    const cleanMap = victoryMap.trim();
    const resolvedContent =
      newContent.trim() ||
      (isVictory
        ? [cleanTitle, cleanResult, cleanSquad ? `Escuadra: ${cleanSquad}` : '']
            .filter(Boolean)
            .join(' · ')
        : '');

    if (!resolvedContent) return;

    const victoryMeta: VictoryHighlight | undefined = isVictory
      ? {
          title: cleanTitle || undefined,
          mode: victoryMode,
          result: cleanResult || 'Victoria',
          kdaOrKills: cleanKills || (victoryIsMvp ? 'MVP' : 'Victoria'),
          mapName: cleanMap || 'Partida oficial',
          squadName: cleanSquad || undefined,
          isMvp: victoryIsMvp,
        }
      : undefined;

    const matchSummary = isVictory
      ? [victoryMode, cleanKills, victoryIsMvp ? 'MVP' : '']
          .filter(Boolean)
          .join(' · ')
      : undefined;

    onCreatePost({
      category: newCategory,
      content: resolvedContent,
      matchSummary,
      victoryMeta,
      imageUrl: newImageUrl,
      shareToFeed: isVictory ? victoryShareToFeed : true,
    });

    if (isVictory) {
      setVictoryBanner(
        victoryShareToFeed
          ? 'Victoria publicada en el Feed Táctico y en tu Muro de Victorias.'
          : 'Victoria guardada en tu Muro de Victorias del Refugio.'
      );
      setTimeout(() => setVictoryBanner(''), 3500);
    }

    setNewContent('');
    setVictoryTitle('');
    setVictorySquad('');
    setVictoryKills('');
    setVictoryResult('');
    setVictoryMap('');
    setVictoryIsMvp(true);
    setVictoryShareToFeed(true);
    setNewImageUrl(undefined);
    setComposerOpen(false);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageUploadError('');
    setImageUploading(true);
    try {
      const publicUrl = await uploadPostImageMedia(file);
      setNewImageUrl(publicUrl);
    } catch (err) {
      setImageUploadError(
        err instanceof Error
          ? err.message
          : 'No se pudo subir la imagen a Supabase Storage.'
      );
    } finally {
      setImageUploading(false);
    }
  };

  const handleCopyArmeriaCode = (postId: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCodeId(postId);
    setTimeout(() => {
      setCopiedCodeId((prev) => (prev === postId ? null : prev));
    }, 2000);
  };

  const equippedRank = getRankById(profile.equippedRankId);

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Cabecera de Inicio con botón en vivo "Conectados" */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F1F3F5] leading-tight">
            Inicio · Feed Táctico
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            Actividad de escuadras, victorias y clases meta en tiempo real.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenConnectedPlayers}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#16231C] hover:bg-[#1C2D24] border border-emerald-500/45 text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
            <span>Conectados</span>
            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-[#6EE7B7] font-mono-tabular font-bold text-[11px]">
              {onlinePlayersCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenPlayerSearch}
            aria-label="Buscar jugadores"
            title="Buscar jugador por Gamer Tag o ID de COD Mobile"
            className="w-[42px] h-[42px] rounded-full bg-[#181C23] hover:bg-[#212733] border border-[#2B313C] hover:border-[#E2A43B]/60 flex items-center justify-center text-[#E5E7EB] hover:text-[#E2A43B] transition-colors shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Operadores en línea — Comunidad conectada en tiempo real (deduplicada por user_id, sin datos privados) */}
      {(() => {
        const dedupedOnline = Array.from(
          new Map(
            onlinePlayers
              .filter((p) => Boolean(p && p.id))
              .map((p) => [p.id, p] as const)
          ).values()
        );
        const liveCount = Math.max(dedupedOnline.length, onlinePlayersCount);

        return (
          <section
            aria-label="Operadores en línea"
            className="bg-[#14171C] border border-[#232832] rounded-2xl px-4 py-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className="relative flex h-2.5 w-2.5 shrink-0"
                >
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
                </span>
                <h2 className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
                  Operadores en línea
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-bold font-mono-tabular text-[#6EE7B7] whitespace-nowrap shrink-0">
                  {liveCount} {liveCount === 1 ? 'conectado' : 'conectados'}
                </span>
              </div>

              <button
                type="button"
                onClick={onOpenConnectedPlayers}
                className="text-[11px] font-semibold text-[#6EE7B7] hover:text-[#A7F3D0] whitespace-nowrap cursor-pointer transition-colors shrink-0"
              >
                Ver todos
              </button>
            </div>

            {dedupedOnline.length === 0 ? (
              <p className="text-xs text-[#8B93A1] py-1">
                Esperando operadores activos en tiempo real…
              </p>
            ) : (
              <div className="flex items-start gap-3 overflow-x-auto pb-1 -mx-1 px-1 snap-x snap-mandatory [scrollbar-width:thin] [scrollbar-color:#263042_transparent]">
                {dedupedOnline.map((op) => {
                  const isSelf = op.id === profile.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => {
                        if (isSelf) {
                          onNavigate('refugio');
                          return;
                        }
                        onVisitPlayer(op);
                      }}
                      title={
                        isSelf
                          ? `${op.gamerTag} (Tú)`
                          : `Ver perfil de ${op.gamerTag}`
                      }
                      className="shrink-0 w-[68px] flex flex-col items-center gap-1.5 snap-start group cursor-pointer focus:outline-none"
                    >
                      <div className="relative">
                        <OperatorAvatar
                          src={op.avatarUrl}
                          alt={op.gamerTag}
                          isVip={op.isVip}
                          vipExpiresAt={op.vipExpiresAt}
                          isFounder={Boolean(op.isFounder)}
                          founderFrameStyle={op.founderFrameStyle}
                          gender={op.gender}
                          size="lg"
                          shape="hex"
                          className="transition-transform duration-150 group-hover:scale-105"
                        />
                        <span
                          aria-label="En línea"
                          className="absolute bottom-0 right-0 z-30 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-[#14171C] shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                        />
                      </div>
                      <span
                        className={`text-[11px] font-semibold leading-tight truncate max-w-full transition-colors ${
                          isSelf
                            ? 'text-[#6EE7B7]'
                            : 'text-[#E5E7EB] group-hover:text-[#E2A43B]'
                        }`}
                      >
                        {isSelf ? 'Tú' : op.gamerTag}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );
      })()}

      {/* Banner de primera vez: Política de Seguridad y Privacidad + Normas y Tutoriales */}
      {!policyAccepted && (
        <section
          aria-label="Política de Seguridad y Privacidad + Normas y Tutoriales"
          className="bg-[#12161E] border border-[#E2A43B]/45 rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#241B0D] border border-[#E2A43B]/45 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#F1F3F5]">
                Política de Seguridad y Privacidad + Normas y Tutoriales
              </p>
              <p className="text-[11px] text-[#9CA3AF] leading-snug">
                Aplica por igual a usuarios normales, VIP y creadores: acoso, suplantación, spam o contenido prohibido/pornografía conllevan baneo inmediato. Luego podrás consultarla en Refugio → Ajustes.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSafetyPolicyOpen(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2F3746] text-xs font-semibold text-[#D1D5DB] whitespace-nowrap cursor-pointer transition-colors"
            >
              Leer política
            </button>
            <button
              type="button"
              onClick={handleAcceptSafetyPolicy}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-xs font-bold text-[#0B0D10] whitespace-nowrap cursor-pointer transition-colors"
            >
              Entendido / Aceptar
            </button>
          </div>
        </section>
      )}

      {/* Avisos públicos automáticos de moderación / baneos */}
      {moderationNotices.length > 0 && (
        <section
          aria-label="Avisos públicos de moderación"
          className="space-y-2.5"
        >
          {moderationNotices.slice(0, 4).map((notice) => (
            <div
              key={notice.id}
              className="rounded-2xl bg-[#1D1113] border border-[#EF4444]/40 px-4 py-3.5 flex items-start gap-3"
            >
              <div className="w-8 h-8 rounded-xl bg-[#341619] border border-[#EF4444]/45 flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4 text-[#F87171]" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-[#3D191E] border border-[#EF4444]/50 text-[9px] font-bold uppercase tracking-wider text-[#FCA5A5]">
                    Baneo · Moderación
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#241B0D] border border-[#E2A43B]/45 text-[9px] font-bold uppercase tracking-wider text-[#FDE68A]">
                    Fundador
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#FEE2E2] leading-snug">
                  El usuario{' '}
                  <strong className="text-[#FCA5A5]">
                    @{notice.targetHandle}
                  </strong>{' '}
                  fue baneado por incumplimiento de normas:{' '}
                  <span className="text-[#FDE68A]">{notice.reason}</span>
                </p>
                <p className="text-[10px] text-[#9CA3AF]">
                  Aviso oficial de moderación ·{' '}
                  {new Date(notice.createdAt).toLocaleString('es-ES', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Accesos rápidos a módulos en cuadrícula compacta */}
      <section aria-label="Accesos rápidos" className="max-w-full">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('refugio')}
            className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#111824] hover:bg-[#172133] border border-[#3B82F6]/45 flex items-center gap-2 text-left transition-colors cursor-pointer"
          >
            <Shield className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#F1F3F5] leading-tight">
              Mi Refugio
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('armeria')}
            className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#111824] hover:bg-[#172133] border border-[#3B82F6]/45 flex items-center gap-2 text-left transition-colors cursor-pointer"
          >
            <Crosshair className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#F1F3F5] leading-tight">
              Armería Meta
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('escuadra')}
            className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#111824] hover:bg-[#172133] border border-[#2563EB]/55 flex items-center gap-2 text-left transition-colors cursor-pointer"
          >
            <Users className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#F1F3F5] leading-tight">
              Escuadras ({squadsCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('privados')}
            className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#101C28] hover:bg-[#152536] border border-[#38BDF8]/50 flex items-center gap-2 text-left transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#F1F3F5] leading-tight">
              Privados 1 a 1
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenEconomy('vip')}
            className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#1F180B] hover:bg-[#2C220F] border border-[#E2A43B]/60 flex items-center gap-2 text-left transition-colors cursor-pointer"
          >
            <Crown className="w-4 h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold text-[#FDE68A] leading-tight">
              {profile.isVip || profile.isFounder
                ? 'VIP y LC'
                : 'VIP ($10/mes)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('creadores')}
            className="min-h-[48px] px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#0F2136] via-[#13283C] to-[#231D0F] hover:brightness-110 border border-[#38BDF8]/55 flex items-center gap-2 text-left transition-all cursor-pointer"
          >
            <Video className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold text-[#E0F2FE] leading-tight">
              Creadores
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('anuncios')}
            className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#1A1612] hover:bg-[#241E17] border border-[#F97316]/45 flex items-center gap-2 text-left transition-colors cursor-pointer"
          >
            <Megaphone className="w-4 h-4 text-[#FB923C] shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#FDBA74] leading-tight">
              Anuncios
            </span>
          </button>
        </div>
      </section>

      {/* Tarjeta principal compacta de Ruleta Táctica */}
      {onOpenWheel && (
        <section
          aria-label="Ruleta Táctica"
          className="rounded-2xl bg-gradient-to-r from-[#1D170B] via-[#151A24] to-[#111F1B] border border-[#E2A43B]/55 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[0_8px_28px_rgba(0,0,0,0.35)]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#E2A43B]/25 to-[#FACC15]/10 border border-[#FACC15]/55 flex items-center justify-center shrink-0">
              <Sparkles
                className="w-5 h-5 text-[#FACC15]"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#F9FAFB] leading-tight">
                  Ruleta Gratis
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold font-mono-tabular ${
                    wheelFreeRemaining > 0
                      ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                      : 'bg-[#1D222C] border-[#313949] text-[#9CA3AF]'
                  }`}
                >
                  {wheelFreeRemaining}/3 gratis hoy
                </span>
                {wheelExtraTickets > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#3B82F6]/15 border border-[#3B82F6]/45 text-[10px] font-bold text-[#93C5FD]">
                    <Ticket className="w-2.5 h-2.5" aria-hidden="true" />+
                    {wheelExtraTickets} ticket
                    {wheelExtraTickets === 1 ? '' : 's'}
                  </span>
                )}
                {isCurrentUserFounder && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FDE68A]">
                    <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                    Fundador
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#B4BCC8] mt-0.5">
                3 tickets gratis diarios · Reinicio 19:00 (7:00 PM) · Gana LC, XP y Regalos VIP.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenWheel}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#E2A43B] to-[#FACC15] hover:brightness-105 text-[#0B0D10] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all shadow-[0_4px_16px_rgba(226,164,59,0.28)]"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ruleta Gratis</span>
          </button>
        </section>
      )}

      {/* Franja compacta pública de Medallas Tácticas y Medallas de Honor */}
      {onOpenMedalsCatalog && (
        <section
          aria-label="Medallas Tácticas"
          className="rounded-2xl bg-gradient-to-r from-[#131720] via-[#151822] to-[#1A1424] border border-[#E2A43B]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center -space-x-2 shrink-0">
              {displayHonorMedals.map((m) => (
                <TacticalMedalArtwork key={m.slug} medal={m} size="xs" />
              ))}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="font-display text-sm sm:text-base font-bold text-[#F9FAFB] leading-tight flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
                  <span>Medallas de honor</span>
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[#E2A43B]/15 border border-[#E2A43B]/40 text-[10px] font-bold font-mono-tabular text-[#FDE68A]">
                  {displayHonorCount} / {TACTICAL_MEDALS_CATALOG.length}
                </span>
              </div>
              <p className="text-[11px] text-[#9CA3AF] truncate">
                {displayHonorCount > 0
                  ? 'Exhibición pública en tu perfil y Feed · Toca para ver las 16 medallas.'
                  : 'Mérito, compra propia (desde 2.500 LC) o regalo a un amigo.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenMedalsCatalog}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1D2432] hover:bg-[#263044] border border-[#E2A43B]/50 text-[#FDE68A] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <Award className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
            <span>Ver catálogo</span>
          </button>
        </section>
      )}

      {/* Apartado desplegable visible para todos: Regalos / Comprar Regalos */}
      {onSendGiftDirect && onTransferLinkCoins && (
        <TacticalGiftsCollapsible
          profile={profile}
          extraPlayers={Object.values(extraPlayersById)}
          blockedIds={blockedIds}
          onSendGift={onSendGiftDirect}
          onTransferLinkCoins={onTransferLinkCoins}
          onOpenEconomy={onOpenEconomy}
        />
      )}

      {/* Compositor de publicación + Botón rápido + Subir Victoria */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4">
        {!composerOpen ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  openPhotoViewer({
                    imageUrl: profile.avatarUrl,
                    gamerTag: profile.gamerTag,
                    role: profile.role,
                    isVip: Boolean(profile.isVip),
                    isFounder: isCurrentUserFounder,
                    isVerifiedCreator: Boolean(profile.isVerifiedCreator),
                    gender: profile.gender,
                  })
                }
                aria-label="Ver tu foto de perfil"
                className="shrink-0 rounded-xl cursor-zoom-in"
              >
                <OperatorAvatar
                  src={profile.avatarUrl}
                  alt={profile.gamerTag}
                  isVip={Boolean(profile.isVip)}
                  vipExpiresAt={profile.vipExpiresAt}
                  isFounder={isCurrentUserFounder}
                  founderFrameStyle={profile.founderFrameStyle}
                  gender={profile.gender}
                  size="md"
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewCategory('Comunidad');
                  setComposerOpen(true);
                }}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D1014] hover:bg-[#11151B] border border-[#252B35] text-left text-sm text-[#8B93A1] transition-colors cursor-pointer"
              >
                ¿Qué partida o clase compartes hoy, {profile.gamerTag}?
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#1E232C] flex-wrap">
              <button
                type="button"
                onClick={openVictoryForm}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Subir Victoria</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('armeria')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Publicar clase en Armería</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handlePublish} className="space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    openPhotoViewer({
                      imageUrl: profile.avatarUrl,
                      gamerTag: profile.gamerTag,
                      role: profile.role,
                      isVip: Boolean(profile.isVip),
                      isFounder: isCurrentUserFounder,
                      isVerifiedCreator: Boolean(profile.isVerifiedCreator),
                      gender: profile.gender,
                    })
                  }
                  aria-label="Ver tu foto de perfil"
                  className="shrink-0 rounded-xl cursor-zoom-in"
                >
                  <OperatorAvatar
                    src={profile.avatarUrl}
                    alt={profile.gamerTag}
                    isVip={Boolean(profile.isVip)}
                    vipExpiresAt={profile.vipExpiresAt}
                    isFounder={isCurrentUserFounder}
                    founderFrameStyle={profile.founderFrameStyle}
                    gender={profile.gender}
                    size="sm"
                  />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-semibold text-[#F1F3F5] truncate">
                      {profile.gamerTag}
                    </span>
                    <RankEmblem rank={equippedRank} size="xs" />
                    {isCurrentUserFounder && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                        <Award className="w-3 h-3" aria-hidden="true" />
                        {FOUNDER_BADGE_LABEL}
                      </span>
                    )}
                    {profile.isVerifiedCreator && (
                      <VerifiedCreatorBadge size="xs" />
                    )}
                  </div>
                  <p className="text-xs text-[#8B93A1]">
                    {profile.role} · Muro visible para:{' '}
                    {PRIVACY_LABEL[profile.privacy.wall]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Cerrar editor de publicación"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {POST_CATEGORIES.filter(
                (cat) => cat !== 'Anuncio' || isCurrentUserFounder
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNewCategory(cat)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    newCategory === cat
                      ? 'bg-[#E2A43B] text-[#0B0D10]'
                      : 'bg-[#0D1014] text-[#9CA3AF] border border-[#242A34] hover:text-[#F1F3F5]'
                  }`}
                >
                  {cat === 'Victoria' ? 'Muro de Victorias' : cat}
                </button>
              ))}
            </div>

            {newCategory === 'Victoria' && (
              <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#E2A43B]/30 space-y-3">
                {/* Tarjeta guía con ejemplo real de Muro de Victoria */}
                <div className="p-3 rounded-xl bg-[#14171E] border border-[#E2A43B]/35 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#FBBF24]">
                      <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Ejemplo de cómo rellenar tu Victoria</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleFillVictoryExample}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#E2A43B]/15 hover:bg-[#E2A43B]/25 border border-[#E2A43B]/45 text-[11px] font-bold text-[#FBBF24] transition-colors cursor-pointer"
                    >
                      Rellenar con ejemplo
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-[#D1D5DB]">
                    <p>
                      <span className="text-[#9CA3AF]">Título:</span>{' '}
                      <span className="text-[#F1F3F5] font-medium">
                        {VICTORY_GUIDE_EXAMPLE.title}
                      </span>
                    </p>
                    <p>
                      <span className="text-[#9CA3AF]">Modo / Tipo:</span>{' '}
                      <span className="text-[#FBBF24] font-semibold">
                        {VICTORY_GUIDE_EXAMPLE.mode}
                      </span>
                    </p>
                    <p className="sm:col-span-2">
                      <span className="text-[#9CA3AF]">Resultado / Destacado:</span>{' '}
                      <span className="text-[#F1F3F5]">
                        {VICTORY_GUIDE_EXAMPLE.result}
                      </span>
                    </p>
                    <p>
                      <span className="text-[#9CA3AF]">Escuadra:</span>{' '}
                      <span className="text-[#F1F3F5]">
                        {VICTORY_GUIDE_EXAMPLE.squadName}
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
                      htmlFor="victory-title"
                      className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                    >
                      Título de la victoria
                    </label>
                    <input
                      id="victory-title"
                      type="text"
                      value={victoryTitle}
                      onChange={(e) => setVictoryTitle(e.target.value)}
                      placeholder="Ej. Victoria Ranked MJ — Punto Caliente"
                      maxLength={80}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="victory-mode"
                      className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                    >
                      Modo / Tipo de partida
                    </label>
                    <select
                      id="victory-mode"
                      value={victoryMode}
                      onChange={(e) => setVictoryMode(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                    >
                      {VICTORY_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="victory-result"
                    className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                  >
                    Resultado o jugada destacada
                  </label>
                  <input
                    id="victory-result"
                    type="text"
                    value={victoryResult}
                    onChange={(e) => setVictoryResult(e.target.value)}
                    placeholder="Ej. Victoria 150-112 · MVP de partida · Racha clave en punto final"
                    maxLength={120}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="victory-squad"
                      className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                    >
                      Compañeros de escuadra / Escuadra (opcional)
                    </label>
                    <input
                      id="victory-squad"
                      type="text"
                      value={victorySquad}
                      onChange={(e) => setVictorySquad(e.target.value)}
                      placeholder="Ej. Escuadra COD LINK"
                      maxLength={60}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="victory-map"
                      className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                    >
                      Mapa (opcional)
                    </label>
                    <input
                      id="victory-map"
                      type="text"
                      value={victoryMap}
                      onChange={(e) => setVictoryMap(e.target.value)}
                      placeholder="Ej. Standoff, Firing Range, Isolated"
                      maxLength={32}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                  <div>
                    <label
                      htmlFor="victory-kills"
                      className="block text-[11px] font-medium text-[#D1D5DB] mb-1"
                    >
                      Bajas / Kills (opcional)
                    </label>
                    <input
                      id="victory-kills"
                      type="text"
                      value={victoryKills}
                      onChange={(e) => setVictoryKills(e.target.value)}
                      placeholder="Ej. 29/7 · MVP"
                      maxLength={24}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setVictoryIsMvp((v) => !v)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      victoryIsMvp
                        ? 'bg-[#E2A43B]/20 border-[#E2A43B] text-[#FBBF24]'
                        : 'bg-[#0B0D10] border-[#252B35] text-[#9CA3AF]'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{victoryIsMvp ? 'Insignia MVP activa' : 'Marcar MVP'}</span>
                  </button>
                </div>

                <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#0B0D10] border border-[#252B35] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={victoryShareToFeed}
                    onChange={(e) => setVictoryShareToFeed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#E2A43B] cursor-pointer"
                  />
                  <span className="text-xs text-[#D1D5DB] leading-relaxed">
                    <strong className="text-[#F1F3F5]">
                      Compartir en el Feed Táctico
                    </strong>{' '}
                    · Publica esta victoria en Inicio para recibir reacciones y comentarios de la comunidad.
                  </span>
                </label>
              </div>
            )}

            <textarea
              ref={composerTextareaRef}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              onSelect={(e) => {
                const el = e.currentTarget;
                composerSelectionRef.current = {
                  start: el.selectionStart ?? el.value.length,
                  end: el.selectionEnd ?? el.value.length,
                };
              }}
              onKeyUp={(e) => {
                const el = e.currentTarget;
                composerSelectionRef.current = {
                  start: el.selectionStart ?? el.value.length,
                  end: el.selectionEnd ?? el.value.length,
                };
              }}
              rows={3}
              placeholder={
                newCategory === 'Victoria'
                  ? 'Comentario adicional de la partida (opcional si ya llenaste título o resultado; recuerda subir captura de victoria abajo)...'
                  : 'Escribe tu reporte de partida, búsqueda de escuadra o novedad...'
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] resize-none"
            />

            {newImageUrl && (
              <div className="relative rounded-xl overflow-hidden border border-[#252B35] bg-[#0B0D10]">
                <img
                  src={newImageUrl}
                  alt="Vista previa adjunta"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-56 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setNewImageUrl(undefined)}
                  aria-label="Quitar imagen adjunta"
                  className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-[#0B0D10]/85 text-[#F1F3F5] flex items-center justify-center hover:bg-black cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {imageUploadError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-lg px-3 py-2"
              >
                {imageUploadError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2 flex-wrap">
                <TacticalEmojiInputPicker
                  inputRef={composerTextareaRef}
                  selectionRef={composerSelectionRef}
                  value={newContent}
                  onChange={setNewContent}
                  preferDirection="down"
                  ariaLabel="Insertar ícono táctico en publicación"
                />

                <label
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0D1014] hover:bg-[#171B22] border border-[#252B35] text-xs font-medium text-[#D1D5DB] flex items-center gap-1.5 transition-colors ${
                    imageUploading ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                  }`}
                >
                  <ImagePlus className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
                  <span>{imageUploading ? 'Subiendo...' : 'Subir captura'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={imageUploading}
                    onChange={handleImageFileChange}
                    className="sr-only"
                  />
                </label>

                {PRESET_CAPTURES.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setNewImageUrl(preset.url)}
                    className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[#0D1014] hover:bg-[#171B22] border border-[#252B35] text-xs text-[#9CA3AF] hover:text-[#F1F3F5] transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={
                  imageUploading ||
                  (newCategory === 'Victoria'
                    ? !victoryTitle.trim() &&
                      !victoryResult.trim() &&
                      !newContent.trim()
                    : !newContent.trim())
                }
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-40 disabled:pointer-events-none text-[#0B0D10] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {imageUploading
                  ? 'Subiendo imagen...'
                  : newCategory === 'Victoria'
                  ? 'Publicar Victoria'
                  : 'Publicar'}
              </button>
            </div>
          </form>
        )}
      </section>

      {victoryBanner && (
        <div className="p-3.5 rounded-xl bg-[#1A241E] border border-[#2B4736] text-xs text-[#A7F3D0] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0 text-[#34D399]" />
          <span>{victoryBanner}</span>
        </div>
      )}

      {/* Filtros de feed */}
      <div
        role="tablist"
        aria-label="Filtrar publicaciones"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#12151A] border border-[#212630] max-w-full"
      >
        {FILTER_TABS.map((tab) => {
          const active = activeFilter === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveFilter(tab)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#1F242D] text-[#F1F3F5]'
                  : 'text-[#8B93A1] hover:text-[#E5E7EB]'
              }`}
            >
              {tab === 'Victoria' ? 'Muro de Victorias' : tab}
            </button>
          );
        })}
      </div>

      {/* Lista de publicaciones */}
      <div className="space-y-5">
        {/* Publicación oficial fijada del Director Fundador */}
        {(activeFilter === 'Todo' || activeFilter === 'Anuncio') && (
          <article
            aria-label="Novedades oficiales fijadas de COD LINK"
            className="bg-[#14171C] border border-[#E2A43B]/45 rounded-2xl overflow-hidden shadow-[0_0_24px_rgba(226,164,59,0.08)]"
          >
            <div className="px-4 sm:px-5 py-2.5 bg-[#1A1610] border-b border-[#E2A43B]/30 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FBBF24]">
                  <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Anuncio oficial fijado</span>
                </span>
                <span className="px-2 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FDE68A]">
                  {FOUNDER_BADGE_LABEL}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setOfficialGuideCollapsed((v) => !v)}
                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#14171C]/80 hover:bg-[#1E232D] border border-[#E2A43B]/30 text-[11px] font-semibold text-[#FDE68A] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>{officialGuideCollapsed ? 'Expandir' : 'Contraer'}</span>
                {officialGuideCollapsed ? (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      openPhotoViewer({
                        imageUrl: isCurrentUserFounder
                          ? profile.avatarUrl
                          : founderPlayerProfile?.avatarUrl ||
                            MEDIA_ASSETS.avatarValkyrie,
                        gamerTag: FOUNDER_GAMER_TAG,
                        role: founderPlayerProfile?.role || 'Director Fundador',
                        isVip: true,
                        isFounder: true,
                        gender: isCurrentUserFounder
                          ? profile.gender
                          : founderPlayerProfile?.gender ?? 'male',
                      })
                    }
                    aria-label={`Ver foto de ${FOUNDER_GAMER_TAG}`}
                    className="shrink-0 rounded-xl cursor-zoom-in"
                  >
                    <OperatorAvatar
                      src={
                        isCurrentUserFounder
                          ? profile.avatarUrl
                          : founderPlayerProfile?.avatarUrl ||
                            MEDIA_ASSETS.avatarValkyrie
                      }
                      alt={FOUNDER_GAMER_TAG}
                      isVip={true}
                      isFounder={true}
                      founderFrameStyle={
                        isCurrentUserFounder
                          ? profile.founderFrameStyle
                          : founderPlayerProfile?.founderFrameStyle ??
                            'founder_png'
                      }
                      gender={
                        isCurrentUserFounder
                          ? profile.gender
                          : founderPlayerProfile?.gender ?? 'male'
                      }
                      size="md"
                    />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {founderPlayerProfile &&
                      founderPlayerProfile.id !== profile.id ? (
                        <button
                          type="button"
                          onClick={() => onVisitPlayer(founderPlayerProfile)}
                          className="text-sm font-bold text-[#F1F3F5] hover:text-[#E2A43B] cursor-pointer transition-colors"
                        >
                          {FOUNDER_GAMER_TAG}
                        </button>
                      ) : (
                        <span className="text-sm font-bold text-[#F1F3F5]">
                          {FOUNDER_GAMER_TAG}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E2A43B]/15 border border-[#E2A43B]/40 text-[10px] font-semibold text-[#FBBF24]">
                        <Award className="w-3 h-3" aria-hidden="true" />
                        {FOUNDER_BADGE_LABEL}
                      </span>
                    </div>
                    <p className="text-xs text-[#9CA3AF]">
                      Guía oficial de la plataforma · Secciones y roles en COD LINK
                    </p>
                  </div>
                </div>
              </div>

              <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] leading-snug">
                {FOUNDER_OFFICIAL_NEWS_TITLE}
              </h2>

              <p className="text-xs sm:text-sm text-[#D1D5DB] leading-relaxed">
                {FOUNDER_OFFICIAL_NEWS_INTRO}
              </p>

              {!officialGuideCollapsed && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {FOUNDER_OFFICIAL_NEWS_BULLETS.map((item, idx) => {
                      const BulletIcon =
                        idx === 0
                          ? Crosshair
                          : idx === 1
                          ? Users
                          : idx === 2
                          ? Shield
                          : Crown;
                      return (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-[#0F1216] border border-[#232934] space-y-1"
                        >
                          <p className="text-xs font-bold text-[#FDE68A] flex items-start gap-1.5 leading-snug">
                            <BulletIcon
                              className="w-3.5 h-3.5 text-[#E2A43B] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{item.title}</span>
                          </p>
                          <p className="text-[11px] text-[#C5CCD6] leading-relaxed">
                            {item.detail}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Qué puede hacer cada rol */}
                  <div className="pt-2 space-y-2">
                    <p className="text-xs font-bold text-[#F1F3F5]">
                      Qué puede hacer cada rol dentro de COD LINK:
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {FOUNDER_OFFICIAL_ROLE_GUIDES.map((roleGuide) => (
                        <div
                          key={roleGuide.id}
                          className={`p-3 rounded-xl border space-y-1 ${
                            roleGuide.id === 'founder'
                              ? 'bg-[#17130B] border-[#E2A43B]/45'
                              : roleGuide.id === 'creator'
                              ? 'bg-[#0E1824] border-[#38BDF8]/40'
                              : 'bg-[#0F1216] border-[#252C38]'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#F1F3F5]">
                            {roleGuide.roleTitle}
                          </p>
                          <p className="text-[11px] text-[#9CA3AF]">
                            {roleGuide.subtitle}
                          </p>
                          <p className="text-[11px] text-[#D1D5DB] leading-relaxed pt-0.5">
                            {roleGuide.capabilities}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#202631] flex flex-wrap items-center gap-2">
                    {onOpenTutorial && (
                      <button
                        type="button"
                        onClick={onOpenTutorial}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ver tutorial de la app</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate('anuncios')}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2E3646] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Megaphone className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                      <span>Ver en Anuncios</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('escuadra')}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2E3646] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Users className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                      <span>Ir a Escuadras</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('creadores')}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#112031] hover:bg-[#162B42] border border-[#38BDF8]/45 text-xs font-semibold text-[#BAE6FD] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Video className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                      <span>Zona Creadores</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEconomy('vip')}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1E1A11] hover:bg-[#2A2315] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ver Suscripción VIP ($10/mes)</span>
                    </button>
                  </div>

                  {/* Tarjeta corta hacia la Política de Privacidad y Seguridad */}
                  <div className="mt-2.5 p-3 sm:p-3.5 rounded-xl bg-gradient-to-r from-[#0D1A15] via-[#11171D] to-[#1A160D] border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <ShieldCheck
                        className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#A7F3D0]">
                          {t('faqPolicyCardTitle')}
                        </p>
                        <p className="text-[11px] text-[#CBD5E1] leading-snug">
                          {t('faqPolicyCardBody')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenPrivacyPolicy) {
                          onOpenPrivacyPolicy();
                        } else {
                          setSafetyPolicyOpen(true);
                        }
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/55 text-xs font-bold text-[#6EE7B7] inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('faqPolicyCardBtn')}</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {(() => {
              const pinnedId = FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT.id;
              const pinnedInteraction = extraInteractionsById[pinnedId];
              const founderId =
                founderPlayerProfile?.id ??
                (isCurrentUserFounder ? profile.id : 'founder');
              return (
                <PostInteractionsBar
                  postId={pinnedId}
                  profile={profile}
                  reactions={
                    pinnedInteraction?.reactions ?? {
                      like: 0,
                      dislike: 0,
                      fire: 0,
                      heart: 0,
                    }
                  }
                  userReactions={pinnedInteraction?.userReactions ?? []}
                  sharesCount={pinnedInteraction?.sharesCount ?? 0}
                  comments={pinnedInteraction?.comments ?? []}
                  blockedIds={blockedIds}
                  extraPlayersById={extraPlayersById}
                  shareContext={{
                    postId: pinnedId,
                    authorId: founderId,
                    authorName: FOUNDER_GAMER_TAG,
                    title: FOUNDER_OFFICIAL_NEWS_TITLE,
                    text: FOUNDER_OFFICIAL_NEWS_ANNOUNCEMENT.body,
                  }}
                  onToggleReaction={(pid, reaction) =>
                    onToggleReaction(pid, reaction, founderId)
                  }
                  onAddComment={(pid, text) =>
                    onAddComment(pid, text, founderId)
                  }
                  onShare={onSharePost}
                />
              );
            })()}
          </article>
        )}

        {filteredPosts.length === 0 && (
          <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-8 text-center">
            <p className="text-sm font-semibold text-[#F1F3F5]">
              Aún no hay publicaciones en esta categoría
            </p>
            <p className="mt-1 text-xs text-[#8B93A1]">
              Sé el primero en compartir una partida, victoria o clase en tiempo real.
            </p>
          </div>
        )}
        {filteredPosts.map((post) => {
          const isOwnPost = post.authorId === profile.id;
          const otherPlayer = !isOwnPost
            ? extraPlayersById[post.authorId]
            : undefined;
          const authorRank = getRankById(
            isOwnPost
              ? profile.equippedRankId
              : otherPlayer?.equippedRankId || post.authorRankId
          );
          const displayAvatar = isOwnPost
            ? profile.avatarUrl
            : otherPlayer?.avatarUrl || post.authorAvatar;
          const displayName = isOwnPost
            ? profile.gamerTag
            : otherPlayer?.gamerTag || post.authorName;
          const displayFounder = isOwnPost
            ? isCurrentUserFounder
            : Boolean(post.authorIsFounder || otherPlayer?.isFounder);
          const displayGender = isOwnPost
            ? profile.gender ?? null
            : otherPlayer?.gender ?? post.authorGender ?? null;
          const displayVipExpiresAt = isOwnPost
            ? profile.vipExpiresAt ?? null
            : otherPlayer?.vipExpiresAt ?? post.authorVipExpiresAt ?? null;
          const displayVip = isOwnPost
            ? isVipActive(profile.isVip, profile.vipExpiresAt, displayFounder)
            : isVipActive(
                post.authorIsVip || otherPlayer?.isVip,
                displayVipExpiresAt,
                displayFounder
              );
          const displayFounderFrame = isOwnPost
            ? profile.founderFrameStyle
            : otherPlayer?.founderFrameStyle ?? post.authorFounderFrameStyle;
          const displayVerifiedCreator = isOwnPost
            ? Boolean(profile.isVerifiedCreator)
            : Boolean(
                otherPlayer?.isVerifiedCreator ?? post.authorIsVerifiedCreator
              );
          const friendshipStatus: FriendshipStatus = otherPlayer
            ? getFriendshipStatus(otherPlayer.id)
            : 'none';

          const wallAllowed = isOwnPost
            ? true
            : otherPlayer
            ? canSeeAuthorWall(otherPlayer.privacy.wall, friendshipStatus)
            : true;

          const imageFailed = Boolean(failedImages[post.id]);
          const isVictory = post.category === 'Victoria';
          const officialEventMeta = post.eventMeta;
          const isOfficialEvent = Boolean(officialEventMeta);
          const isArmeriaCopied = copiedCodeId === post.id;

          return (
            <article
              key={post.id}
              className={`bg-[#14171C] border rounded-2xl overflow-hidden ${
                post.isPinned || isVictory || isOfficialEvent
                  ? 'border-[#E2A43B]/45'
                  : 'border-[#232832]'
              }`}
            >
              {/* Banner de anuncio oficial fijado */}
              {post.isPinned && wallAllowed && (
                <div className="px-4 sm:px-5 py-2 bg-[#1A1610] border-b border-[#E2A43B]/25 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FBBF24]">
                    <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                    Anuncio oficial fijado
                  </span>
                  <span className="text-[11px] text-[#D1D5DB]">
                    {FOUNDER_BADGE_LABEL}
                  </span>
                </div>
              )}

              {/* Banner táctico para eventos oficiales publicados desde Zona Creadores */}
              {isOfficialEvent && officialEventMeta && wallAllowed && (
                <>
                  <div className="px-4 sm:px-5 py-2.5 bg-gradient-to-r from-[#221A0D] via-[#1B1710] to-[#14171C] border-b border-[#E2A43B]/35 flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#E2A43B]/20 border border-[#E2A43B]/55 text-xs font-bold tracking-wide text-[#FDE68A]">
                      🏆 EVENTO OFICIAL DE COMUNIDAD
                    </span>
                    <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#D1D5DB]">
                      <span className="text-[#BAE6FD] font-semibold">
                        {officialEventMeta.modalityLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#FBBF24] font-semibold">
                        {officialEventMeta.durationLabel}
                      </span>
                    </div>
                  </div>
                  {post.imageUrl && !imageFailed && (
                    <div className="border-b border-[#20252E] bg-[#0B0D10]">
                      <img
                        src={post.imageUrl}
                        alt={
                          post.imageAlt ||
                          `Flyer oficial: ${officialEventMeta.title}`
                        }
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [post.id]: true,
                          }))
                        }
                        className="w-full max-h-[380px] object-cover"
                      />
                    </div>
                  )}
                </>
              )}

              {/* Banner superior visual para tarjetas del Muro de Victorias */}
              {isVictory && wallAllowed && (
                <div className="px-4 sm:px-5 py-2.5 bg-[#1B1812] border-b border-[#E2A43B]/25 space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#FBBF24] flex-wrap">
                      <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {post.victoryMeta?.mode ?? 'Muro de Victorias'}
                      </span>
                      {post.victoryMeta?.mapName && (
                        <span className="text-[#D1D5DB] font-normal">
                          · {post.victoryMeta.mapName}
                        </span>
                      )}
                      {post.victoryMeta?.squadName && (
                        <span className="px-2 py-0.5 rounded bg-[#141820] border border-[#2B3342] text-[11px] text-[#BAE6FD] font-medium">
                          {post.victoryMeta.squadName}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono-tabular flex-wrap">
                      {post.victoryMeta?.kdaOrKills && (
                        <span className="text-[#E2A43B]">
                          {post.victoryMeta.kdaOrKills}
                        </span>
                      )}
                      {post.victoryMeta?.isMvp && (
                        <span className="px-2 py-0.5 rounded bg-[#E2A43B] text-[#0B0D10] text-[10px] font-bold">
                          MVP
                        </span>
                      )}
                    </div>
                  </div>
                  {(post.victoryMeta?.title || post.victoryMeta?.result) && (
                    <div className="flex flex-col gap-0.5">
                      {post.victoryMeta?.title && (
                        <p className="text-sm font-bold text-[#F1F3F5]">
                          {post.victoryMeta.title}
                        </p>
                      )}
                      <p className="text-xs font-medium text-[#FDE68A]">
                        {post.victoryMeta?.result ?? post.matchSummary ?? 'VICTORIA'}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="p-4 sm:p-5">
                {/* Cabecera del autor */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        openPhotoViewer({
                          imageUrl: displayAvatar,
                          gamerTag: displayName,
                          role: isOwnPost
                            ? profile.role
                            : otherPlayer?.role,
                          isVip: displayVip,
                          isFounder: displayFounder,
                          isVerifiedCreator: displayVerifiedCreator,
                          gender: displayGender,
                        })
                      }
                      aria-label={`Ver foto de ${displayName}`}
                      className="shrink-0 rounded-xl cursor-zoom-in"
                    >
                      <OperatorAvatar
                        src={displayAvatar}
                        alt={displayName}
                        isVip={displayVip}
                        vipExpiresAt={displayVipExpiresAt}
                        isFounder={displayFounder}
                        founderFrameStyle={displayFounderFrame}
                        gender={displayGender}
                        size="md"
                      />
                    </button>
                    <button
                      type="button"
                      disabled={!otherPlayer}
                      onClick={() => otherPlayer && onVisitPlayer(otherPlayer)}
                      className={`min-w-0 text-left ${
                        otherPlayer ? 'cursor-pointer group' : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] transition-colors truncate">
                          {displayName}
                        </span>
                        <RankEmblem rank={authorRank} size="xs" />
                        {displayFounder && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                            <Award className="w-3 h-3" aria-hidden="true" />
                            {FOUNDER_BADGE_LABEL}
                          </span>
                        )}
                        {displayVerifiedCreator && (
                          <VerifiedCreatorBadge size="xs" />
                        )}
                        {displayVip && (
                          <span className="text-xs font-semibold text-[#E2A43B]">
                            · VIP
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#8B93A1] flex-wrap">
                        <span className="font-medium text-[#D1D5DB]">
                          {post.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{post.createdAtLabel}</span>
                        {isOwnPost && profile.privacy.wall !== 'todos' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#E2A43B]">
                              <Lock className="w-3 h-3" />
                              {PRIVACY_LABEL[profile.privacy.wall]}
                            </span>
                          </>
                        )}
                        {!isVictory && post.matchSummary && wallAllowed && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#E2A43B]">
                              {post.matchSummary}
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Contenido respetando privacidad de Muro */}
                {!wallAllowed && otherPlayer ? (
                  <div className="mt-3.5 p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-start gap-2.5">
                    <Lock
                      className="w-4 h-4 text-[#E2A43B] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-xs font-semibold text-[#E5E7EB]">
                        Publicación privada de {displayName}
                      </p>
                      <p className="mt-0.5 text-xs text-[#9CA3AF]">
                        {otherPlayer.privacy.wall === 'solo_yo'
                          ? 'Este operador configuró su muro como privado (Solo yo).'
                          : 'Este muro es solo para amigos. Envíale solicitud de amistad para ver sus publicaciones.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {isOfficialEvent && officialEventMeta ? (
                      <div className="mt-3.5 p-4 rounded-xl bg-[#0F1216] border border-[#E2A43B]/35 space-y-3">
                        <div className="space-y-1">
                          <h3 className="font-display text-base sm:text-lg font-bold text-[#F1F3F5] leading-snug">
                            {officialEventMeta.title}
                          </h3>
                          {officialEventMeta.rulesSummary && (
                            <p className="text-xs sm:text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line">
                              {officialEventMeta.rulesSummary}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="p-2.5 rounded-lg bg-[#141820] border border-[#232A38] flex items-center gap-2">
                            <Crosshair
                              className="w-3.5 h-3.5 text-[#38BDF8] shrink-0"
                              aria-hidden="true"
                            />
                            <span className="text-[#9CA3AF]">Modalidad:</span>
                            <span className="font-semibold text-[#BAE6FD] truncate">
                              {officialEventMeta.modalityLabel} ·{' '}
                              {officialEventMeta.durationLabel}
                            </span>
                          </div>

                          <div className="p-2.5 rounded-lg bg-[#141820] border border-[#232A38] flex items-center gap-2">
                            <CalendarClock
                              className="w-3.5 h-3.5 text-[#E2A43B] shrink-0"
                              aria-hidden="true"
                            />
                            <span className="text-[#9CA3AF]">Inicio:</span>
                            <span className="font-semibold text-[#F1F3F5] truncate">
                              {officialEventMeta.startDateLabel}
                            </span>
                          </div>
                        </div>

                        {(officialEventMeta.rewardDetails ||
                          officialEventMeta.entryFee) && (
                          <div className="p-3 rounded-lg bg-[#16130D] border border-[#E2A43B]/30 space-y-1 text-xs">
                            {officialEventMeta.rewardDetails && (
                              <p className="text-[#FDE68A]">
                                <strong className="text-[#9CA3AF] font-medium">
                                  Premios:{' '}
                                </strong>
                                {officialEventMeta.rewardDetails}
                              </p>
                            )}
                            {officialEventMeta.entryFee && (
                              <p className="text-[#6EE7B7] font-mono-tabular">
                                <strong className="text-[#9CA3AF] font-sans font-medium">
                                  Inscripción:{' '}
                                </strong>
                                {officialEventMeta.entryFee}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenCreatorEvent
                                ? onOpenCreatorEvent(officialEventMeta.eventId)
                                : onNavigate('creadores')
                            }
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>🎟️ Inscribirme / Validar Pase</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {post.category === 'Armería' && post.armeriaMeta && (
                          <div className="mt-3.5 px-3 py-2 rounded-xl bg-[#101826] border border-[#2563EB]/35 flex items-center gap-2 text-xs font-semibold text-[#BAE6FD]">
                            <Crosshair
                              className="w-3.5 h-3.5 text-[#60A5FA] shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {displayName} compartió una clase de Armería Meta 🎯
                            </span>
                          </div>
                        )}
                        {isVictory && (
                          <div className="mt-3.5 px-3 py-2 rounded-xl bg-[#1B170E] border border-[#E2A43B]/35 flex items-center gap-2 text-xs font-semibold text-[#FDE68A]">
                            <Trophy
                              className="w-3.5 h-3.5 text-[#E2A43B] shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {displayName} publicó una nueva victoria en su Muro 🏆
                            </span>
                          </div>
                        )}
                        <p className="mt-3 text-sm sm:text-[15px] text-[#E5E7EB] leading-relaxed whitespace-pre-line">
                          {post.content}
                        </p>
                      </>
                    )}

                    {/* Tarjeta embebida si la publicación proviene de Armería */}
                    {post.armeriaMeta && (
                      <div className="mt-3.5 p-3.5 rounded-xl bg-[#0F1216] border border-[#252B36] space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-sm font-semibold text-[#F1F3F5] block">
                              {post.armeriaMeta.classTitle ||
                                post.armeriaMeta.weaponName}
                            </span>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#9CA3AF]">
                              <span>
                                {post.armeriaMeta.weaponName}
                                {post.armeriaMeta.weaponClass
                                  ? ` · ${post.armeriaMeta.weaponClass}`
                                  : ''}
                              </span>
                              {post.armeriaMeta.playstyleRole && (
                                <span className="px-2 py-0.5 rounded bg-[#141A24] border border-[#273142] text-[#BAE6FD] font-semibold">
                                  {post.armeriaMeta.playstyleRole}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[#E2A43B]/15 text-[#E2A43B] text-xs font-bold shrink-0">
                            {post.armeriaMeta.mode}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {post.armeriaMeta.attachments.map((att, idx) => (
                            <span
                              key={`${att}-${idx}`}
                              className="px-2 py-1 rounded-lg bg-[#151921] border border-[#232934] text-[11px] text-[#D1D5DB]"
                            >
                              {att}
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          {post.armeriaMeta.gunsmithCode ? (
                            <>
                              <span className="text-xs font-mono-tabular text-[#E2A43B] truncate">
                                {post.armeriaMeta.gunsmithCode}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyArmeriaCode(
                                    post.id,
                                    post.armeriaMeta!.gunsmithCode!
                                  )
                                }
                                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                                  isArmeriaCopied
                                    ? 'bg-[#172C22] text-[#6EE7B7]'
                                    : 'bg-[#E2A43B] text-[#0B0D10]'
                                }`}
                              >
                                {isArmeriaCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>¡Código copiado!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copiar código</span>
                                  </>
                                )}
                              </button>
                            </>
                          ) : (
                            <span className="text-[11px] text-[#6B7280]">
                              Clase compartida sin código de armería adjunto
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Acciones sociales en publicaciones de otros jugadores */}
                {otherPlayer && (
                  <div className="mt-3.5 pt-3 border-t border-[#1E232C] grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                    {friendshipStatus === 'none' && (
                      <button
                        type="button"
                        onClick={() => onSendFriendRequest(otherPlayer.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2C3442] text-xs font-medium text-[#F1F3F5] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <UserPlus
                          className="w-3.5 h-3.5 text-[#E2A43B]"
                          aria-hidden="true"
                        />
                        <span className="truncate">Agregar amigo</span>
                      </button>
                    )}
                    {friendshipStatus === 'incoming_pending' && (
                      <button
                        type="button"
                        onClick={() => onAcceptFriendRequest?.(otherPlayer.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="truncate">Aceptar solicitud</span>
                      </button>
                    )}
                    {friendshipStatus === 'pending' && (
                      <span className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#191D24] border border-[#2C3340] text-xs font-medium text-[#E2A43B] inline-flex items-center justify-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="truncate">Solicitud enviada</span>
                      </span>
                    )}
                    {friendshipStatus === 'friends' && (
                      <span className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#16241D] border border-[#274636] text-xs font-medium text-[#6EE7B7] inline-flex items-center justify-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="truncate">Amigos</span>
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => onVisitPlayer(otherPlayer)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#161A21] hover:bg-[#1E242E] border border-[#252B36] text-xs font-medium text-[#D1D5DB] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#9CA3AF]" aria-hidden="true" />
                      <span className="truncate">Visitar perfil</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenPrivateChat(otherPlayer)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#161A21] hover:bg-[#1E242E] border border-[#252B36] text-xs font-medium text-[#D1D5DB] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <MessageCircle
                        className="w-3.5 h-3.5 text-[#E2A43B]"
                        aria-hidden="true"
                      />
                      <span className="truncate">Mensaje</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenSendGift(otherPlayer)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#161A21] hover:bg-[#1E242E] border border-[#252B36] text-xs font-medium text-[#D1D5DB] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Gift className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                      <span className="truncate">Regalar</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Imagen del post (si está permitido ver el muro; en eventos oficiales ya se mostró arriba a ancho completo) */}
              {wallAllowed && post.imageUrl && !isOfficialEvent && (
                <div className="relative border-y border-[#20252E] bg-[#0B0D10]">
                  {!imageFailed ? (
                    <>
                      <img
                        src={post.imageUrl}
                        alt={post.imageAlt || `Captura de ${displayName}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [post.id]: true,
                          }))
                        }
                        className="w-full max-h-[380px] object-cover"
                      />
                      {isVictory && post.victoryMeta && (
                        <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex items-end justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-[#FBBF24]">
                              {post.victoryMeta.mode}
                              {post.victoryMeta.squadName
                                ? ` · ${post.victoryMeta.squadName}`
                                : ''}
                            </p>
                            <p className="text-sm font-bold text-[#F1F3F5]">
                              {post.victoryMeta.title || post.victoryMeta.result}
                            </p>
                            {post.victoryMeta.title && (
                              <p className="text-xs text-[#FDE68A]">
                                {post.victoryMeta.result}
                              </p>
                            )}
                          </div>
                          <span className="font-mono-tabular text-xs font-semibold text-[#F1F3F5] bg-[#0B0D10]/75 px-2.5 py-1 rounded-lg shrink-0">
                            {post.victoryMeta.kdaOrKills}
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="h-44 flex flex-col items-center justify-center gap-2 bg-[#101318] text-[#6B7280]">
                      <Trophy className="w-6 h-6 text-[#E2A43B]/60" />
                      <span className="text-xs">{post.category}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Barra completa de interacciones, comentarios y compartir */}
              {wallAllowed && (
                <PostInteractionsBar
                  postId={post.id}
                  profile={profile}
                  reactions={post.reactions}
                  userReactions={post.userReactions}
                  sharesCount={post.sharesCount ?? 0}
                  comments={post.comments}
                  blockedIds={blockedIds}
                  extraPlayersById={extraPlayersById}
                  shareContext={{
                    postId: post.id,
                    authorId: post.authorId,
                    authorName: displayName,
                    title: post.eventMeta
                      ? `Evento Oficial: ${post.eventMeta.title}`
                      : post.armeriaMeta
                      ? `Armería ${post.armeriaMeta.mode}: ${post.armeriaMeta.weaponName}`
                      : post.victoryMeta
                      ? `Victoria ${post.victoryMeta.mode}: ${post.victoryMeta.result}`
                      : `${post.category} · ${displayName}`,
                    text: post.content,
                    gunsmithCode: post.armeriaMeta?.gunsmithCode,
                    weaponName: post.armeriaMeta?.weaponName,
                  }}
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => onOpenSendGift(otherPlayer ?? null)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1D1912] hover:bg-[#292216] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Enviar Regalo</span>
                    </button>
                  }
                  onToggleReaction={(pid, reaction) =>
                    onToggleReaction(pid, reaction, post.authorId)
                  }
                  onAddComment={(pid, text) =>
                    onAddComment(pid, text, post.authorId)
                  }
                  onShare={onSharePost}
                />
              )}
            </article>
          );
        })}
      </div>

      <SafetyPrivacyPolicyModal
        open={safetyPolicyOpen}
        accepted={policyAccepted}
        onAccept={handleAcceptSafetyPolicy}
        onOpenTutorial={onOpenTutorial}
        onClose={() => setSafetyPolicyOpen(false)}
      />
    </div>
  );
};
