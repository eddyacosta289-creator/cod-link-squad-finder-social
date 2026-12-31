import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Eye,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  ShoppingCart,
  Sparkles,
  X,
} from 'lucide-react';
import {
  TACTICAL_MEDALS_CATALOG,
  TacticalMedal,
  getEffectiveMedalPriceLc,
} from '../data/tacticalMedals';
import { searchPlayersInSupabase } from '../services/presenceService';
import {
  isFounderGamerTag,
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import {
  MERIT_UPDATED_EVENT,
  MedalMeritProgressMap,
  TrackMeritActionResult,
  UserMedalRecord,
  evaluateAndAutoUnlockMerits,
  fetchTacticalMedalsCatalog,
  fetchUserMedalsPublic,
  fetchUserMeritProgress,
  grantMedalAsFounder,
  purchaseAndSendMedalToFriend,
  purchaseMedalForSelf,
  unlockMedalByMerit,
} from '../services/tacticalMedalsService';
import {
  BUNDLE_VOUCHERS_UPDATED_EVENT,
  UserBundleVouchers,
  getUserBundleVouchers,
  redeemBundleMedalVoucher,
} from '../services/bundleFulfillmentService';
import { useRewardCelebration } from '../context/RewardCelebrationContext';
import { OtherPlayerProfile, UserProfile } from '../types/codlink';
import { ActionConfirmModal } from './ActionConfirmModal';
import { OperatorAvatar } from './OperatorAvatar';
import { TacticalMedalArtwork } from './TacticalMedalArtwork';
import { TacticalMedalViewerModal } from './TacticalMedalViewerModal';
import { MedalsGridSkeleton } from './TacticalSkeletons';
import {
  formatSafeModerationError,
  getMedalOriginBadgeMeta,
} from '../utils/moderationGuard';

interface TacticalMedalsShowcaseProps {
  currentUser: UserProfile;
  targetUserId: string;
  targetUserName: string;
  isOwnProfile: boolean;
  isTargetFounder?: boolean;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  /** Datos de mérito opcionales (usados para evaluar constancia y desbloqueo automático) */
  meritContext?: {
    hasLoadout?: boolean;
    hasVictory?: boolean;
    hasFavoriteWeapons?: boolean;
    leadsSquad?: boolean;
    friendsCount?: number;
    loadoutsCount?: number;
    victoriesCount?: number;
    mvpCount?: number;
    leadsSquadCount?: number;
    favoriteWeaponsCount?: number;
    isCreator?: boolean;
    isVip?: boolean;
    role?: string;
    hasMvpVictory?: boolean;
  };
  onOwnLinkCoinsChanged?: (newBalance: number) => void;
  onOpenFounderChat?: () => void;
  bundleMedalMode?: boolean;
  onBundleMedalRedeemed?: (remaining: number) => void;
}

type MedalFilter = 'all' | 'unlocked' | 'roles' | 'special';

export const TacticalMedalsShowcase: React.FC<TacticalMedalsShowcaseProps> = ({
  currentUser,
  targetUserId,
  targetUserName,
  isOwnProfile,
  isTargetFounder = false,
  extraPlayersById = {},
  meritContext,
  onOwnLinkCoinsChanged,
  onOpenFounderChat,
  bundleMedalMode = false,
  onBundleMedalRedeemed,
}) => {
  const { enqueueCelebration } = useRewardCelebration();
  const [catalog, setCatalog] = useState<TacticalMedal[]>(TACTICAL_MEDALS_CATALOG);
  const [userMedals, setUserMedals] = useState<UserMedalRecord[]>([]);
  const [meritProgress, setMeritProgress] = useState<MedalMeritProgressMap>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<MedalFilter>('all');
  const [selectedMedal, setSelectedMedal] = useState<TacticalMedal | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyCardSlug, setBusyCardSlug] = useState<string | null>(null);
  const [bannerFeedback, setBannerFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [modalFeedback, setModalFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Modal de "Enviar a un amigo" (compra nueva desde el catálogo)
  const [sendTargetMedal, setSendTargetMedal] = useState<TacticalMedal | null>(
    null
  );
  const [recipientQuery, setRecipientQuery] = useState('');
  const [remotePlayers, setRemotePlayers] = useState<OtherPlayerProfile[]>([]);
  const [selectedRecipient, setSelectedRecipient] =
    useState<OtherPlayerProfile | null>(null);
  const [sendingToFriend, setSendingToFriend] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Confirmación flotante reutilizable para compras/envíos/otorgamientos/canjes de medallas
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'buy_self_card'; medal: TacticalMedal }
    | { kind: 'buy_self_modal'; medal: TacticalMedal }
    | { kind: 'redeem_voucher_card'; medal: TacticalMedal }
    | { kind: 'redeem_voucher_modal'; medal: TacticalMedal }
    | { kind: 'founder_grant'; medal: TacticalMedal }
    | { kind: 'send_friend'; medal: TacticalMedal; recipient: OtherPlayerProfile }
    | null
  >(null);

  const [pendingMedalVouchers, setPendingMedalVouchers] = useState<number>(() =>
    isOwnProfile && currentUser.id
      ? getUserBundleVouchers(currentUser.id).medals_picks_remaining
      : 0
  );
  const [redeemedInSession, setRedeemedInSession] = useState(0);

  useEffect(() => {
    if (!isOwnProfile || !currentUser.id) {
      setPendingMedalVouchers(0);
      return;
    }
    setPendingMedalVouchers(
      getUserBundleVouchers(currentUser.id).medals_picks_remaining
    );
    const handleVouchersUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<UserBundleVouchers>).detail;
      if (!detail || detail.userId !== currentUser.id) return;
      setPendingMedalVouchers(
        Math.max(0, Math.floor(Number(detail.medals_picks_remaining) || 0))
      );
    };
    window.addEventListener(BUNDLE_VOUCHERS_UPDATED_EVENT, handleVouchersUpdated);
    return () => {
      window.removeEventListener(
        BUNDLE_VOUCHERS_UPDATED_EVENT,
        handleVouchersUpdated
      );
    };
  }, [isOwnProfile, currentUser.id]);

  const isBundleRedemptionActive = Boolean(
    isOwnProfile && bundleMedalMode && pendingMedalVouchers > 0
  );

  const isFounderViewer = isStrictFounderAccount(currentUser);
  const targetIsFounder = Boolean(
    isTargetFounder ||
      isFounderGamerTag(targetUserName) ||
      (isOwnProfile && isFounderViewer)
  );

  const loadMedals = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const loadedCatalog = await fetchTacticalMedalsCatalog();
      setCatalog(loadedCatalog);
      const records = await fetchUserMedalsPublic(targetUserId, loadedCatalog);
      setUserMedals(records);

      const effectiveVip = isVipActive(
        Boolean(meritContext?.isVip),
        isOwnProfile ? currentUser.vipExpiresAt : undefined,
        targetIsFounder
      );
      const ownedMeritSlugs = new Set(
        records
          .filter((r) => r.unlockMethod === 'merit')
          .map((r) => r.medalSlug.toLowerCase())
      );
      const progress = await fetchUserMeritProgress(targetUserId, loadedCatalog, {
        isOwnProfile,
        role: meritContext?.role ?? (isOwnProfile ? currentUser.role : undefined),
        isVip: effectiveVip,
        isCreator: Boolean(meritContext?.isCreator || targetIsFounder),
        isFounder: targetIsFounder,
        loadoutsCount: meritContext?.loadoutsCount,
        victoriesCount: meritContext?.victoriesCount,
        mvpCount: meritContext?.mvpCount,
        leadsSquadCount: meritContext?.leadsSquadCount,
        friendsCount: meritContext?.friendsCount,
        favoriteWeaponsCount: meritContext?.favoriteWeaponsCount,
        ownedMeritSlugs,
      });
      setMeritProgress(progress);

      if (isOwnProfile && !currentUser.isBanned) {
        const autoUnlocked = await evaluateAndAutoUnlockMerits({
          userId: currentUser.id,
          catalog: loadedCatalog,
          existingMedals: records,
          progressMap: progress,
        });
        if (autoUnlocked.length > 0) {
          setUserMedals((prev) => {
            const seen = new Set(prev.map((r) => r.id));
            const additions = autoUnlocked.filter((r) => !seen.has(r.id));
            return additions.length > 0 ? [...additions, ...prev] : prev;
          });
          setBannerFeedback({
            ok: true,
            message:
              autoUnlocked.length === 1
                ? `¡Mérito alcanzado! Desbloqueaste automáticamente "${loadedCatalog.find((m) => m.slug === autoUnlocked[0].medalSlug)?.name ?? 'Medalla'}".`
                : `¡Méritos alcanzados! Desbloqueaste automáticamente ${autoUnlocked.length} medallas.`,
          });
        }
      }
    } catch (err) {
      setLoadError(
        formatSafeModerationError(
          err,
          'No se pudo cargar la vitrina de medallas.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, [
    targetUserId,
    isOwnProfile,
    currentUser.id,
    currentUser.role,
    currentUser.vipExpiresAt,
    targetIsFounder,
    meritContext?.isVip,
    meritContext?.isCreator,
    meritContext?.role,
    meritContext?.loadoutsCount,
    meritContext?.victoriesCount,
    meritContext?.mvpCount,
    meritContext?.leadsSquadCount,
    meritContext?.friendsCount,
    meritContext?.favoriteWeaponsCount,
  ]);

  useEffect(() => {
    loadMedals();
  }, [loadMedals]);

  useEffect(() => {
    if (!isOwnProfile) return;
    const handleMeritUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<TrackMeritActionResult>).detail;
      if (!detail?.ok) return;

      const slugKey = detail.medalSlug?.toLowerCase();
      if (slugKey) {
        const matchedCatalogMedal = catalog.find(
          (m) => m.slug.toLowerCase() === slugKey
        );
        setMeritProgress((prev) => ({
          ...prev,
          [slugKey]: {
            current: detail.progress,
            target: detail.target,
            unitLabel:
              prev[slugKey]?.unitLabel ??
              matchedCatalogMedal?.meritUnitLabel ??
              (slugKey === 'suerte' ? 'giros' : 'acciones'),
            eligible: detail.progress >= detail.target,
            fromDbProgress: true,
          },
        }));
      }

      if (detail.unlocked) {
        const displayName = detail.medalName || 'Medalla';
        setBannerFeedback({
          ok: true,
          message: `¡Medalla obtenida: "${displayName}"! Ahora tienes x${detail.totalOwned}. Contador reiniciado (${detail.progress} / ${detail.target}).`,
        });
        fetchUserMedalsPublic(targetUserId, catalog).then((records) => {
          setUserMedals(records);
        });
      }
    };

    window.addEventListener(MERIT_UPDATED_EVENT, handleMeritUpdated);
    return () => {
      window.removeEventListener(MERIT_UPDATED_EVENT, handleMeritUpdated);
    };
  }, [isOwnProfile, targetUserId, catalog]);

  useEffect(() => {
    if (!sendTargetMedal) return;
    const q = recipientQuery.trim();
    if (q.length < 2) {
      setRemotePlayers([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const results = await searchPlayersInSupabase(q, currentUser.id);
      if (!cancelled) setRemotePlayers(results);
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [recipientQuery, sendTargetMedal, currentUser.id]);

  const candidateRecipients = useMemo(() => {
    const byId = new Map<string, OtherPlayerProfile>();
    for (const p of [...remotePlayers, ...Object.values(extraPlayersById)]) {
      if (!p?.id || p.id === currentUser.id) continue;
      if (!byId.has(p.id)) byId.set(p.id, p);
    }
    const list = Array.from(byId.values());
    const q = recipientQuery.trim().toLowerCase();
    if (!q) return list.slice(0, 8);
    return list
      .filter(
        (p) =>
          p.gamerTag.toLowerCase().includes(q) ||
          p.codUid.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [remotePlayers, extraPlayersById, currentUser.id, recipientQuery]);

  const recordsBySlug = useMemo(() => {
    const map = new Map<string, UserMedalRecord[]>();
    for (const r of userMedals) {
      const key = r.medalSlug.toLowerCase();
      const existing = map.get(key) ?? [];
      existing.push(r);
      map.set(key, existing);
    }
    if (targetIsFounder) {
      for (const medal of catalog) {
        const key = medal.slug.toLowerCase();
        if (!map.has(key)) {
          map.set(key, [
            {
              id: `founder-public-${medal.slug}`,
              userId: targetUserId,
              medalId: medal.id ?? medal.slug,
              medalSlug: medal.slug,
              unlockMethod: 'founder_grant',
              // Sin fecha fija falsa; solo se muestran fechas reales persistidas en Supabase
              unlockedAt: '',
              grantedByName: 'Eddyboom28',
              eventLabel: 'Director Fundador de COD LINK',
              coinsPaid: 0,
            },
          ]);
        }
      }
    }
    return map;
  }, [userMedals, targetIsFounder, catalog, targetUserId]);

  const earnedMedalsList = useMemo(
    () =>
      catalog
        .filter((m) => (recordsBySlug.get(m.slug.toLowerCase())?.length ?? 0) > 0)
        .map((medal) => ({
          medal,
          copies: recordsBySlug.get(medal.slug.toLowerCase()) ?? [],
        })),
    [catalog, recordsBySlug]
  );

  const totalCopiesCount = useMemo(
    () => earnedMedalsList.reduce((sum, entry) => sum + entry.copies.length, 0),
    [earnedMedalsList]
  );

  const isEligibleForMerit = useCallback(
    (medal: TacticalMedal): boolean => {
      if (!isOwnProfile) return false;
      const prog = meritProgress[medal.slug.toLowerCase()];
      const alreadyMerit = (recordsBySlug.get(medal.slug.toLowerCase()) ?? []).some(
        (r) => r.unlockMethod === 'merit'
      );
      if (alreadyMerit) return false;
      return Boolean(prog && prog.eligible);
    },
    [isOwnProfile, meritProgress, recordsBySlug]
  );

  const visibleCatalog = useMemo(() => {
    switch (filter) {
      case 'unlocked':
        return catalog.filter(
          (m) => (recordsBySlug.get(m.slug.toLowerCase())?.length ?? 0) > 0
        );
      case 'roles':
        return catalog.filter((m) => m.category === 'rol');
      case 'special':
        return catalog.filter(
          (m) => m.category === 'especial' || m.category === 'evento'
        );
      default:
        return catalog;
    }
  }, [catalog, filter, recordsBySlug]);

  const unlockedCount = earnedMedalsList.length;

  const handleUnlockMerit = async () => {
    if (!selectedMedal || busy || !isOwnProfile) return;
    if (currentUser.isBanned && !isFounderViewer) {
      setModalFeedback({
        ok: false,
        message: 'Tu cuenta se encuentra suspendida y no puede realizar esta acción.',
      });
      return;
    }
    setBusy(true);
    setModalFeedback(null);
    try {
      const res = await unlockMedalByMerit({
        userId: currentUser.id,
        medal: selectedMedal,
        existingMedals: userMedals,
      });
      setModalFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.record) {
        setUserMedals((prev) =>
          prev.some((r) => r.id === res.record!.id) ? prev : [res.record!, ...prev]
        );
        const nextCopies =
          userMedals.filter(
            (r) => r.medalSlug.toLowerCase() === selectedMedal.slug.toLowerCase()
          ).length + 1;
        enqueueCelebration({
          id: `medal-unlock-${res.record.id}`,
          mode: 'medal',
          medal: selectedMedal,
          acquisitionType: 'unlocked',
          multiplier: nextCopies,
        });
      }
    } catch (err) {
      setModalFeedback({
        ok: false,
        message: formatSafeModerationError(
          err,
          'No se pudo desbloquear la medalla. Intenta nuevamente.'
        ),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBuyForSelfCard = async (medal: TacticalMedal) => {
    if (busyCardSlug) return;
    if (currentUser.isBanned && !isFounderViewer) {
      setBannerFeedback({
        ok: false,
        message: 'Tu cuenta se encuentra suspendida y no puede realizar compras.',
      });
      return;
    }
    setBusyCardSlug(medal.slug);
    setBannerFeedback(null);
    try {
      const res = await purchaseMedalForSelf({
        profile: currentUser,
        medal,
        existingMedals: isOwnProfile ? userMedals : [],
      });
      setBannerFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.record && isOwnProfile) {
        setUserMedals((prev) =>
          prev.some((r) => r.id === res.record!.id) ? prev : [res.record!, ...prev]
        );
        const nextCopies =
          userMedals.filter(
            (r) => r.medalSlug.toLowerCase() === medal.slug.toLowerCase()
          ).length + 1;
        enqueueCelebration({
          id: `medal-buy-${res.record.id}`,
          mode: 'medal',
          medal,
          acquisitionType: 'purchased',
          multiplier: nextCopies,
        });
      }
      if (res.ok && typeof res.newLinkCoins === 'number') {
        onOwnLinkCoinsChanged?.(res.newLinkCoins);
      }
    } catch (err) {
      setBannerFeedback({
        ok: false,
        message: formatSafeModerationError(
          err,
          'No se pudo completar la compra de la medalla.'
        ),
      });
    } finally {
      setBusyCardSlug(null);
    }
  };

  const handlePurchaseSelfModal = async () => {
    if (!selectedMedal || busy || !isOwnProfile) return;
    if (currentUser.isBanned && !isFounderViewer) {
      setModalFeedback({
        ok: false,
        message: 'Tu cuenta se encuentra suspendida y no puede realizar compras.',
      });
      return;
    }
    setBusy(true);
    setModalFeedback(null);
    try {
      const res = await purchaseMedalForSelf({
        profile: currentUser,
        medal: selectedMedal,
        existingMedals: userMedals,
      });
      setModalFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.record) {
        setUserMedals((prev) =>
          prev.some((r) => r.id === res.record!.id) ? prev : [res.record!, ...prev]
        );
        const nextCopies =
          userMedals.filter(
            (r) => r.medalSlug.toLowerCase() === selectedMedal.slug.toLowerCase()
          ).length + 1;
        enqueueCelebration({
          id: `medal-buy-${res.record.id}`,
          mode: 'medal',
          medal: selectedMedal,
          acquisitionType: 'purchased',
          multiplier: nextCopies,
        });
        if (typeof res.newLinkCoins === 'number') {
          onOwnLinkCoinsChanged?.(res.newLinkCoins);
        }
      }
    } catch (err) {
      setModalFeedback({
        ok: false,
        message: formatSafeModerationError(
          err,
          'No se pudo completar la compra de la medalla.'
        ),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRedeemBundleMedal = async (
    medal: TacticalMedal,
    fromModal = false
  ) => {
    if (!isOwnProfile || pendingMedalVouchers <= 0) return;
    if (fromModal) {
      if (busy) return;
      setBusy(true);
      setModalFeedback(null);
    } else {
      if (busyCardSlug) return;
      setBusyCardSlug(medal.slug);
      setBannerFeedback(null);
    }
    try {
      const res = await redeemBundleMedalVoucher({
        profile: currentUser,
        medal,
      });
      if (fromModal) {
        setModalFeedback({ ok: res.ok, message: res.message });
      }
      setBannerFeedback({ ok: res.ok, message: res.message });
      setPendingMedalVouchers(res.vouchers.medals_picks_remaining);
      if (res.ok && res.record) {
        setRedeemedInSession((prev) => prev + 1);
        setUserMedals((prev) =>
          prev.some((r) => r.id === res.record!.id) ? prev : [res.record!, ...prev]
        );
        const nextCopies =
          userMedals.filter(
            (r) => r.medalSlug.toLowerCase() === medal.slug.toLowerCase()
          ).length + 1;
        enqueueCelebration({
          id: `medal-bundle-${res.record.id}`,
          mode: 'medal',
          medal,
          acquisitionType: 'unlocked',
          multiplier: nextCopies,
        });
        onBundleMedalRedeemed?.(res.vouchers.medals_picks_remaining);
      }
    } catch (err) {
      const msg = formatSafeModerationError(
        err,
        'No se pudo canjear la medalla de lote. Intenta nuevamente.'
      );
      if (fromModal) setModalFeedback({ ok: false, message: msg });
      setBannerFeedback({ ok: false, message: msg });
    } finally {
      if (fromModal) {
        setBusy(false);
      } else {
        setBusyCardSlug(null);
      }
    }
  };

  const handleFounderGrant = async () => {
    if (!selectedMedal || busy || isOwnProfile || !isFounderViewer) return;
    setBusy(true);
    setModalFeedback(null);
    try {
      const res = await grantMedalAsFounder({
        founderProfile: currentUser,
        recipientId: targetUserId,
        recipientName: targetUserName,
        medal: selectedMedal,
      });
      setModalFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.record) {
        setUserMedals((prev) =>
          prev.some((r) => r.id === res.record!.id) ? prev : [res.record!, ...prev]
        );
      }
    } catch (err) {
      setModalFeedback({
        ok: false,
        message: formatSafeModerationError(
          err,
          'No se pudo otorgar la medalla en Supabase.'
        ),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSendToFriend = async () => {
    if (!sendTargetMedal || !selectedRecipient || sendingToFriend) return;
    if (currentUser.isBanned && !isFounderViewer) {
      setSendFeedback({
        ok: false,
        message: 'Tu cuenta se encuentra suspendida y no puede enviar regalos.',
      });
      return;
    }
    setSendingToFriend(true);
    setSendFeedback(null);
    try {
      const res = await purchaseAndSendMedalToFriend({
        profile: currentUser,
        recipientId: selectedRecipient.id,
        recipientName: selectedRecipient.gamerTag,
        medal: sendTargetMedal,
      });
      setSendFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        if (typeof res.newLinkCoins === 'number') {
          onOwnLinkCoinsChanged?.(res.newLinkCoins);
        }
        if (selectedRecipient.id === targetUserId && res.record) {
          setUserMedals((prev) =>
            prev.some((r) => r.id === res.record!.id)
              ? prev
              : [res.record!, ...prev]
          );
        }
        window.setTimeout(() => {
          setSendTargetMedal(null);
          setSelectedRecipient(null);
          setRecipientQuery('');
          setSendFeedback(null);
        }, 1200);
      }
    } catch (err) {
      setSendFeedback({
        ok: false,
        message: formatSafeModerationError(
          err,
          'No se pudo enviar la medalla. Verifica tu conexión e inténtalo de nuevo.'
        ),
      });
    } finally {
      setSendingToFriend(false);
    }
  };

  const openSendToFriendModal = (medal: TacticalMedal) => {
    setSendFeedback(null);
    setRecipientQuery('');
    setSelectedRecipient(
      !isOwnProfile
        ? {
            id: targetUserId,
            gamerTag: targetUserName,
            codUid: '',
            role: 'Rusher',
            statusText: '',
            avatarUrl: '',
            equippedRankId: 'rank-1',
            unlockedRankIds: ['rank-1'],
            xp: 0,
            isOnline: false,
            isVip: false,
            friendsList: [],
            receivedGifts: [],
            privacy: {
              badges: 'todos',
              rank: 'todos',
              friends: 'todos',
              wall: 'todos',
              gifts: 'todos',
            },
          }
        : null
    );
    setSendTargetMedal(medal);
  };

  return (
    <section className="bg-[#14171C] border border-[#E2A43B]/35 rounded-2xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Award className="w-5 h-5 text-[#FBBF24]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
              Medallas Tácticas (16)
            </h2>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold text-[#6EE7B7]">
              Públicas
            </span>
            {isFounderViewer && (
              <span className="px-2 py-0.5 rounded-md bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                Fundador · 0 LC
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Colección pública de las 16 medallas reales. Las medallas ya en vitrina no se pueden reenviar; solo se regalan comprándolas nuevas desde el catálogo.
          </p>
        </div>

        <span className="px-2.5 py-1 rounded-lg bg-[#0E1116] border border-[#E2A43B]/35 text-xs font-mono-tabular font-bold text-[#FBBF24] shrink-0">
          {unlockedCount} / {catalog.length}
        </span>
      </div>

      {isBundleRedemptionActive && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-gradient-to-r from-[#261E0D] via-[#1C160B] to-[#122118] border border-[#E2A43B]/65 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <Sparkles
              className="w-5 h-5 text-[#FBBF24] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs sm:text-sm font-bold text-[#FDE68A]">
                Canje de lote: elige {pendingMedalVouchers}{' '}
                {pendingMedalVouchers === 1 ? 'medalla gratis' : 'medallas gratis'}{' '}
                (0 LC)
              </p>
              <p className="text-[11px] text-[#E5E7EB]/90 leading-snug">
                Cada canje añade la medalla a tu vitrina sin descontar Link Coins y actualiza automáticamente el contador de tu Monedero.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#22C55E]/20 border border-[#22C55E]/55 text-[11px] font-mono-tabular font-bold text-[#6EE7B7] shrink-0 whitespace-nowrap self-start sm:self-center">
            {pendingMedalVouchers} {pendingMedalVouchers === 1 ? 'vale' : 'vales'} · 0 LC
          </span>
        </div>
      )}

      {!isBundleRedemptionActive &&
        isOwnProfile &&
        bundleMedalMode &&
        redeemedInSession > 0 && (
          <div
            role="status"
            className="p-3 rounded-xl bg-[#12261C] border border-[#22C55E]/55 flex items-center gap-2 text-xs text-[#A7F3D0]"
          >
            <CheckCircle2
              className="w-4 h-4 text-[#4ADE80] shrink-0"
              aria-hidden="true"
            />
            <span>
              ¡Canjeaste todas tus medallas de lote gratis (0 LC)! Ya aparecen en tu vitrina pública.
            </span>
          </div>
        )}

      {!isFounderViewer && onOpenFounderChat && !isBundleRedemptionActive && (
        <div className="p-3 rounded-xl bg-[#19150E] border border-[#E2A43B]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0">
            <MessageCircle
              className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-[11px] sm:text-xs text-[#E5E7EB] leading-relaxed">
              ¿Quieres comprar una medalla, regalo o paquete de Link Coins? Escríbeme al privado para consultar los métodos de pago disponibles.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenFounderChat}
            className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Escribir al privado</span>
          </button>
        </div>
      )}

      {/* Vitrina pública agrupada: Mis medallas de honor / Medallas de honor */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-[#0D1016] border border-[#E2A43B]/35 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Award className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
            <h3 className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
              {isOwnProfile ? 'Mis medallas de honor' : 'Medallas de honor'}
            </h3>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-bold text-[#6EE7B7] shrink-0">
              100% público
            </span>
            {targetIsFounder && (
              <span className="px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[9px] font-bold text-[#FDE68A] shrink-0">
                16/16 Fundador
              </span>
            )}
          </div>
          <span className="text-[11px] font-mono-tabular font-bold text-[#FBBF24] shrink-0">
            {unlockedCount} / {catalog.length}
            {totalCopiesCount > unlockedCount ? ` · x${totalCopiesCount}` : ''}
          </span>
        </div>

        {loading && userMedals.length === 0 ? (
          <MedalsGridSkeleton count={4} />
        ) : earnedMedalsList.length === 0 ? (
          <p className="text-[11px] text-[#9CA3AF]">
            {isOwnProfile
              ? 'Aún no exhibes medallas de honor. Avanza en tus metas de constancia o adquiere una medalla en el catálogo.'
              : `${targetUserName} aún no exhibe medallas de honor.`}
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3">
            {earnedMedalsList.map(({ medal, copies }) => {
              const count = copies.length;
              const originMeta = getMedalOriginBadgeMeta(copies[0]?.unlockMethod);
              return (
                <div
                  key={`honor-${medal.slug}`}
                  className="relative p-3 rounded-xl bg-[#11151C] border border-[#E2A43B]/40 flex flex-col items-center text-center gap-2"
                >
                  <span
                    className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-[#12261C] border border-[#22C55E]/50 text-[11px] font-mono-tabular font-bold text-[#4ADE80]"
                    title={`Cantidad: x${count}`}
                  >
                    x{count}
                  </span>

                  <TacticalMedalArtwork medal={medal} size="md" />

                  <div className="min-w-0 w-full space-y-1">
                    <p className="text-xs font-bold text-[#F1F3F5] leading-tight line-clamp-2">
                      {medal.shortName}
                    </p>
                    {originMeta && (
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase tracking-wide ${originMeta.className}`}
                      >
                        {originMeta.label}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setModalFeedback(null);
                      setSelectedMedal(medal);
                    }}
                    className="w-full min-h-[30px] px-2 py-1 rounded-lg bg-[#18212F] hover:bg-[#223045] border border-[#38BDF8]/40 text-[10px] font-semibold text-[#BAE6FD] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors mt-auto"
                  >
                    <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Ver detalles</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {bannerFeedback && (
        <div
          role="status"
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            bannerFeedback.ok
              ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
              : 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
          }`}
        >
          {bannerFeedback.ok && (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{bannerFeedback.message}</span>
        </div>
      )}

      {/* Filtros compactos */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: `Todas (${catalog.length})` },
            { id: 'unlocked', label: `Desbloqueadas (${unlockedCount})` },
            { id: 'roles', label: 'Roles (5)' },
            { id: 'special', label: 'Eventos y Especial' },
          ] as { id: MedalFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[32px] px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
              filter === tab.id
                ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
                : 'bg-[#0E1116] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loadError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-[#2B1618] border border-[#7F2932] flex flex-wrap items-center justify-between gap-2 text-xs text-[#FCA5A5]"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => loadMedals()}
            className="min-h-[30px] px-3 py-1 rounded-lg bg-[#3D1D20] hover:bg-[#4F2428] border border-[#EF4444]/45 text-[11px] font-bold text-[#FECACA] inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {loading && userMedals.length === 0 ? (
        <MedalsGridSkeleton count={8} />
      ) : visibleCatalog.length === 0 ? (
        <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
          {filter === 'unlocked'
            ? isOwnProfile
              ? 'Aún no tienes medallas desbloqueadas. Toca cualquier medalla en "Todas" para conseguirla por mérito o comprarla con LC.'
              : `${targetUserName} todavía no ha desbloqueado medallas.`
            : 'No hay medallas en esta categoría.'}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3">
          {visibleCatalog.map((medal) => {
            const copies = recordsBySlug.get(medal.slug.toLowerCase()) ?? [];
            const copyCount = copies.length;
            const unlocked = copyCount > 0;
            const meritReady = isEligibleForMerit(medal);
            const prog = meritProgress[medal.slug.toLowerCase()] ?? {
              current: 0,
              target: medal.meritTarget || 10,
              unitLabel: medal.meritUnitLabel || 'acciones',
              eligible: false,
            };
            const progressPct = Math.min(
              100,
              Math.round((prog.current / Math.max(1, prog.target)) * 100)
            );
            const isBuyingThis = busyCardSlug === medal.slug;
            const effectivePriceLc = getEffectiveMedalPriceLc(
              medal.priceLc,
              isFounderViewer
            );
            const unitCostLabel = isBundleRedemptionActive
              ? '0 LC · Vale de lote'
              : isFounderViewer
              ? '0 LC'
              : `${effectivePriceLc.toLocaleString('es-ES')} LC`;

            return (
              <div
                key={medal.slug}
                className={`relative p-2.5 sm:p-3 rounded-2xl border flex flex-col items-center text-center gap-2 transition-colors ${
                  unlocked
                    ? 'bg-[#12161E] border-[#E2A43B]/50'
                    : meritReady
                    ? 'bg-[#101C16] border-emerald-500/50'
                    : 'bg-[#0D1014] border-[#222731]'
                }`}
              >
                {meritReady && !unlocked && (
                  <span
                    className="absolute top-2 right-2 w-5 h-5 rounded-full bg-emerald-500 text-[#05120A] flex items-center justify-center"
                    title="Lista para desbloquear gratis por mérito"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                  </span>
                )}
                {unlocked && (
                  <span
                    className="absolute top-2 right-2 px-1.5 py-0.5 rounded-lg bg-[#12261C] border border-[#22C55E]/55 text-[10px] font-mono-tabular font-bold text-[#4ADE80]"
                    title={`Cantidad: x${copyCount}`}
                  >
                    x{copyCount}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setModalFeedback(null);
                    setSelectedMedal(medal);
                  }}
                  className="flex flex-col items-center cursor-pointer group focus:outline-none w-full"
                  title={`Ver detalles e historial de ${medal.name}`}
                >
                  <TacticalMedalArtwork
                    medal={medal}
                    size="md"
                    locked={!unlocked && !targetIsFounder && !isFounderViewer}
                    className="group-hover:scale-105 transition-transform"
                  />
                  <span className="mt-2 text-xs font-bold leading-tight text-[#F1F3F5] line-clamp-2">
                    {medal.shortName}
                  </span>
                  <span
                    className={`mt-0.5 text-[10px] font-mono-tabular font-semibold ${
                      isBundleRedemptionActive
                        ? 'text-[#4ADE80]'
                        : 'text-[#FBBF24]'
                    }`}
                  >
                    {unitCostLabel}
                  </span>
                </button>

                {/* Progreso real desde user_merit_progress (ej. 4 / 15) */}
                <div className="w-full space-y-1 px-0.5">
                  <div className="flex items-center justify-between text-[9px] font-mono-tabular">
                    <span className="text-[#9CA3AF] truncate pr-1">Mérito</span>
                    <span
                      className={
                        prog.current >= prog.target
                          ? 'font-bold text-[#4ADE80]'
                          : 'font-semibold text-[#D1D5DB]'
                      }
                    >
                      {Math.min(prog.current, prog.target)} / {prog.target}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#1C212A] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        prog.current >= prog.target
                          ? 'bg-emerald-400'
                          : 'bg-[#E2A43B]'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <p className="text-[9px] text-[#8B93A1] leading-tight">
                    Al llegar: se otorga y reinicia a 0.
                  </p>
                </div>

                {/* Dos botones cortos y legibles sin truncado en móvil */}
                <div className="w-full space-y-1.5 mt-auto pt-1">
                  {isBundleRedemptionActive ? (
                    <>
                      <button
                        type="button"
                        disabled={isBuyingThis}
                        onClick={() =>
                          setConfirmAction({
                            kind: 'redeem_voucher_card',
                            medal,
                          })
                        }
                        className="w-full min-h-[34px] px-2 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 disabled:cursor-default text-[#05120A] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>
                          {isBuyingThis ? 'Canjeando...' : 'Canjear vale (0 LC)'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={true}
                        title="Los vales de lote aplican únicamente para canje propio"
                        className="w-full min-h-[34px] px-2 py-1.5 rounded-lg bg-[#141820] border border-[#2A313E] text-[#6B7280] text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-not-allowed opacity-70"
                      >
                        <Send className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Solo canje propio</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isBuyingThis}
                        onClick={() =>
                          setConfirmAction({ kind: 'buy_self_card', medal })
                        }
                        className="w-full min-h-[34px] px-2 py-1.5 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-45 disabled:cursor-default text-[#0B0D10] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <ShoppingCart className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>
                          {isBuyingThis
                            ? 'Comprando...'
                            : isFounderViewer
                            ? isOwnProfile && unlocked
                              ? 'Añadir +1'
                              : 'Añadir'
                            : isOwnProfile && unlocked
                            ? 'Comprar +1'
                            : 'Comprar'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openSendToFriendModal(medal)}
                        className="w-full min-h-[34px] px-2 py-1.5 rounded-lg bg-[#1A2230] hover:bg-[#243044] border border-[#38BDF8]/45 text-[#BAE6FD] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <Send className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{isFounderViewer ? 'Regalar (0 LC)' : 'Regalar'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Visor público ampliado con historial unitario */}
      {selectedMedal && (
        <TacticalMedalViewerModal
          medal={selectedMedal}
          records={recordsBySlug.get(selectedMedal.slug.toLowerCase()) ?? []}
          meritProgress={meritProgress[selectedMedal.slug.toLowerCase()] ?? null}
          ownerName={targetUserName}
          isOwnProfile={isOwnProfile}
          isFounderViewer={isFounderViewer}
          canUnlockByMerit={isEligibleForMerit(selectedMedal)}
          currentUserLinkCoins={currentUser.linkCoins}
          bundleVoucherRemaining={
            isBundleRedemptionActive ? pendingMedalVouchers : 0
          }
          busy={busy}
          feedback={modalFeedback}
          onUnlockMerit={handleUnlockMerit}
          onPurchaseForSelf={() =>
            setConfirmAction({ kind: 'buy_self_modal', medal: selectedMedal })
          }
          onRedeemBundleVoucher={() =>
            setConfirmAction({
              kind: 'redeem_voucher_modal',
              medal: selectedMedal,
            })
          }
          onFounderGrant={() =>
            setConfirmAction({ kind: 'founder_grant', medal: selectedMedal })
          }
          onClose={() => {
            setSelectedMedal(null);
            setModalFeedback(null);
          }}
        />
      )}

      {/* Modal para "Enviar a un amigo" (compra nueva desde el catálogo) */}
      {sendTargetMedal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="send-medal-modal-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5"
          onClick={() => {
            if (!sendingToFriend) setSendTargetMedal(null);
          }}
        >
          <div
            className="w-full max-w-md bg-[#111419] border border-[#38BDF8]/45 rounded-2xl p-5 space-y-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <TacticalMedalArtwork medal={sendTargetMedal} size="sm" />
                <div className="min-w-0">
                  <h3
                    id="send-medal-modal-title"
                    className="font-display text-lg font-bold text-[#F1F3F5] truncate"
                  >
                    Enviar "{sendTargetMedal.name}"
                  </h3>
                  <p className="text-[11px] text-[#9CA3AF]">
                    Compra nueva desde catálogo ·{' '}
                    <strong className="text-[#FBBF24]">
                      {isFounderViewer
                        ? '0 LC (Fundador)'
                        : `${getEffectiveMedalPriceLc(
                            sendTargetMedal.priceLc,
                            false
                          ).toLocaleString('es-ES')} LC`}
                    </strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={sendingToFriend}
                onClick={() => setSendTargetMedal(null)}
                aria-label="Cerrar selector"
                className="min-w-[34px] min-h-[34px] rounded-xl bg-[#1A1F27] text-[#CBD5E1] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={recipientQuery}
                onChange={(e) => setRecipientQuery(e.target.value)}
                placeholder="Buscar amigo por Gamer Tag o ID..."
                className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-[#0B0D10] border border-[#2C3442] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {candidateRecipients.length === 0 ? (
                <p className="text-xs text-[#8B93A1] p-3 rounded-xl bg-[#0B0D10] border border-[#222731]">
                  Escribe al menos 2 caracteres para buscar operadores en COD LINK.
                </p>
              ) : (
                candidateRecipients.map((p) => {
                  const active = selectedRecipient?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedRecipient(p)}
                      className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer ${
                        active
                          ? 'bg-[#132030] border-[#38BDF8]'
                          : 'bg-[#0D1015] border-[#222731] hover:border-[#3A4354]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <OperatorAvatar
                          src={p.avatarUrl}
                          alt={p.gamerTag}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                            {p.gamerTag}
                          </p>
                          <p className="text-[10px] text-[#8B93A1] truncate">
                            {p.role || 'Operador'}
                          </p>
                        </div>
                      </div>
                      {active && (
                        <CheckCircle2
                          className="w-4 h-4 text-[#38BDF8] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {sendFeedback && (
              <p
                role="status"
                className={`text-xs px-3 py-2 rounded-xl border ${
                  sendFeedback.ok
                    ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
                    : 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                }`}
              >
                {sendFeedback.message}
              </p>
            )}

            <button
              type="button"
              disabled={!selectedRecipient || sendingToFriend}
              onClick={() => {
                if (!selectedRecipient || !sendTargetMedal) return;
                setConfirmAction({
                  kind: 'send_friend',
                  medal: sendTargetMedal,
                  recipient: selectedRecipient,
                });
              }}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#05120A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Coins className="w-4 h-4" aria-hidden="true" />
              <span>
                {sendingToFriend
                  ? 'Enviando...'
                  : !selectedRecipient
                  ? 'Selecciona un destinatario'
                  : isFounderViewer
                  ? `Regalar a ${selectedRecipient.gamerTag} (0 LC · Fundador)`
                  : `Enviar a ${selectedRecipient.gamerTag} (${getEffectiveMedalPriceLc(
                      sendTargetMedal.priceLc,
                      false
                    ).toLocaleString('es-ES')} LC)`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Modal flotante de confirmación antes de ejecutar compra, canje o regalo de medalla */}
      <ActionConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.kind === 'redeem_voucher_card' ||
          confirmAction?.kind === 'redeem_voucher_modal'
            ? 'Canjear medalla de lote (0 LC)'
            : confirmAction?.kind === 'send_friend'
            ? 'Confirmar regalo de medalla'
            : confirmAction?.kind === 'founder_grant'
            ? 'Confirmar otorgamiento (Fundador)'
            : 'Confirmar compra de medalla'
        }
        itemName={confirmAction?.medal.name ?? ''}
        recipientName={
          confirmAction?.kind === 'send_friend'
            ? confirmAction.recipient.gamerTag
            : confirmAction?.kind === 'founder_grant'
            ? targetUserName
            : currentUser.gamerTag
        }
        description={
          confirmAction?.kind === 'redeem_voucher_card' ||
          confirmAction?.kind === 'redeem_voucher_modal'
            ? `Se descontará 1 vale de medalla de tu lote (te quedarán ${Math.max(
                0,
                pendingMedalVouchers - 1
              )}) y la medalla aparecerá en tu vitrina pública SIN descontar Link Coins.`
            : confirmAction?.kind === 'send_friend'
            ? 'Se comprará una medalla nueva desde el catálogo y se enviará al perfil público del destinatario.'
            : confirmAction?.kind === 'founder_grant'
            ? 'Se otorgará esta medalla directamente desde tu cuenta de Director Fundador.'
            : 'La medalla quedará exhibida públicamente en tu sección "Mis medallas de honor" con fecha y origen.'
        }
        costLabel={
          confirmAction?.kind === 'redeem_voucher_card' ||
          confirmAction?.kind === 'redeem_voucher_modal'
            ? '0 LC (Vale de lote)'
            : isFounderViewer || confirmAction?.kind === 'founder_grant'
            ? '0 LC (Fundador)'
            : confirmAction
            ? `${getEffectiveMedalPriceLc(
                confirmAction.medal.priceLc,
                false
              ).toLocaleString('es-ES')} LC`
            : '0 LC'
        }
        badgeLabel={
          confirmAction?.kind === 'redeem_voucher_card' ||
          confirmAction?.kind === 'redeem_voucher_modal'
            ? 'Canje de lote'
            : undefined
        }
        isFreeFounder={
          confirmAction?.kind === 'redeem_voucher_card' ||
          confirmAction?.kind === 'redeem_voucher_modal' ||
          isFounderViewer ||
          confirmAction?.kind === 'founder_grant'
        }
        warningText="Las medallas en vitrina no se pueden reenviar ni revender."
        confirmLabel={
          confirmAction?.kind === 'redeem_voucher_card' ||
          confirmAction?.kind === 'redeem_voucher_modal'
            ? 'Canjear vale (0 LC)'
            : confirmAction?.kind === 'send_friend'
            ? 'Confirmar regalo'
            : 'Confirmar'
        }
        cancelLabel="Cancelar"
        busy={Boolean(busyCardSlug) || busy || sendingToFriend}
        busyLabel="Procesando..."
        accent={
          confirmAction?.kind === 'redeem_voucher_card' ||
          confirmAction?.kind === 'redeem_voucher_modal'
            ? 'emerald'
            : confirmAction?.kind === 'send_friend'
            ? 'sky'
            : 'amber'
        }
        onCancel={() => {
          if (!busyCardSlug && !busy && !sendingToFriend) {
            setConfirmAction(null);
          }
        }}
        onConfirm={async () => {
          if (!confirmAction) return;
          const pending = confirmAction;
          if (pending.kind === 'redeem_voucher_card') {
            await handleRedeemBundleMedal(pending.medal, false);
          } else if (pending.kind === 'redeem_voucher_modal') {
            await handleRedeemBundleMedal(pending.medal, true);
          } else if (pending.kind === 'buy_self_card') {
            await handleBuyForSelfCard(pending.medal);
          } else if (pending.kind === 'buy_self_modal') {
            await handlePurchaseSelfModal();
          } else if (pending.kind === 'founder_grant') {
            await handleFounderGrant();
          } else if (pending.kind === 'send_friend') {
            await handleConfirmSendToFriend();
          }
          setConfirmAction(null);
        }}
      />
    </section>
  );
};
