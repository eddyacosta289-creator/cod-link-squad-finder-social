import { type ComponentType, useEffect, useState } from 'react';
import {
  Award,
  Coins,
  Crosshair,
  Crown,
  Gift,
  Home,
  Megaphone,
  Shield,
  Users,
} from 'lucide-react';
import { AnnouncementsView } from './components/AnnouncementsView';
import { ArmeriaView } from './components/ArmeriaView';
import { BottomNav } from './components/BottomNav';
import { CodLinkLogo } from './components/CodLinkLogo';
import { EconomyModal } from './components/EconomyModal';
import { EscuadraView } from './components/EscuadraView';
import { FeedView } from './components/FeedView';
import { FounderCoinTransferModal } from './components/FounderCoinTransferModal';
import { NotificationsModal } from './components/NotificationsModal';
import { OnboardingScreen } from './components/OnboardingScreen';
import { OperatorAvatar } from './components/OperatorAvatar';
import { PasswordRecoveryModal } from './components/PasswordRecoveryModal';
import { PrivacySettingsModal } from './components/PrivacySettingsModal';
import { PrivateChatModal } from './components/PrivateChatModal';
import { RankEmblem } from './components/RankEmblem';
import { RefugioProfile } from './components/RefugioProfile';
import { SendGiftModal } from './components/SendGiftModal';
import { TopBar } from './components/TopBar';
import { VisitedProfileView } from './components/VisitedProfileView';
import { getOtherPlayerById } from './data/players';
import { RANKS_CATALOG, getRankById } from './data/ranks';
import { supabase } from './lib/supabase';
import {
  fetchPublicProfilesVisibilityMap,
  logoutSession,
  restoreSupabaseSession,
  syncProfileToServer,
} from './services/authApi';
import {
  clearSessionForSwitch,
  getStoredAnnouncements,
  getStoredCoinTransfers,
  getStoredLoadouts,
  getStoredNotifications,
  getStoredPlayerCoinExtras,
  getStoredPosts,
  getStoredPrivateChats,
  getStoredProfile,
  getStoredRecipientGiftExtras,
  getStoredSquadChats,
  isFounderGamerTag,
  saveAnnouncements,
  saveCoinTransfers,
  saveLoadouts,
  saveNotifications,
  savePlayerCoinExtras,
  savePosts,
  savePrivateChats,
  saveProfile,
  saveRecipientGiftExtras,
  saveSquadChats,
  toggleReactionOnPost,
  upsertRegisteredProfile,
} from './services/sessionService';
import {
  AnnouncementCategory,
  AnnouncementItem,
  ArmeriaLoadout,
  ChatMessage,
  CoinTransferRecord,
  FeedPost,
  FriendshipStatus,
  GiftItem,
  LinkCoinPackage,
  NavDestination,
  NotificationItem,
  OtherPlayerProfile,
  PostCategory,
  PrivacySettings,
  ReactionType,
  SquadInviteMeta,
  UserGiftRecord,
  UserProfile,
  VictoryHighlight,
  VoiceNoteMeta,
} from './types/codlink';

const DESKTOP_NAV: {
  id: NavDestination;
  label: string;
  icon: ComponentType<{ className?: string }>;
}[] = [
  { id: 'feed', label: 'Feed Social', icon: Home },
  { id: 'armeria', label: 'Armería Meta', icon: Crosshair },
  { id: 'escuadra', label: 'Escuadra', icon: Users },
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

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(() =>
    getStoredProfile()
  );
  const [posts, setPosts] = useState<FeedPost[]>(() => getStoredPosts());
  const [loadouts, setLoadouts] = useState<ArmeriaLoadout[]>(() =>
    getStoredLoadouts()
  );
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(() =>
    getStoredAnnouncements()
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    getStoredNotifications()
  );
  const [recipientGiftExtras, setRecipientGiftExtras] = useState<
    Record<string, UserGiftRecord[]>
  >(() => getStoredRecipientGiftExtras());
  const [privateChats, setPrivateChats] = useState<Record<string, ChatMessage[]>>(
    () => getStoredPrivateChats()
  );
  const [squadChats, setSquadChats] = useState<Record<string, ChatMessage[]>>(
    () => getStoredSquadChats()
  );

  const [coinTransfers, setCoinTransfers] = useState<CoinTransferRecord[]>(
    () => getStoredCoinTransfers()
  );
  const [playerCoinExtras, setPlayerCoinExtras] = useState<
    Record<string, number>
  >(() => getStoredPlayerCoinExtras());

  const [activeNav, setActiveNav] = useState<NavDestination>('feed');
  const [visitedPlayer, setVisitedPlayer] = useState<OtherPlayerProfile | null>(
    null
  );
  const [privateChatTarget, setPrivateChatTarget] =
    useState<OtherPlayerProfile | null>(null);
  const [privateChatInitialDraft, setPrivateChatInitialDraft] =
    useState<string>('');
  const [sendGiftModalState, setSendGiftModalState] = useState<{
    recipient: OtherPlayerProfile | null;
    giftId?: string;
  } | null>(null);

  const [economyModalState, setEconomyModalState] = useState<{
    open: boolean;
    focus?: 'coins' | 'vip';
  }>({ open: false });
  const [founderTransferModal, setFounderTransferModal] = useState<{
    open: boolean;
    recipientId?: string;
  }>({ open: false });
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [passwordRecoveryModalOpen, setPasswordRecoveryModalOpen] =
    useState(false);
  const [publicVisibilityMap, setPublicVisibilityMap] = useState<
    Record<string, 'publico' | 'privado'>
  >({});

  useEffect(() => {
    let active = true;

    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    if (hash.includes('type=recovery')) {
      setPasswordRecoveryModalOpen(true);
    }

    restoreSupabaseSession()
      .then((supaProfile) => {
        if (!active) return;
        if (supaProfile) {
          setProfile(supaProfile);
        } else {
          const stored = getStoredProfile();
          if (stored) {
            syncProfileToServer(stored).catch(() => {});
          }
        }
      })
      .catch(() => {});

    fetchPublicProfilesVisibilityMap()
      .then((map) => {
        if (active && Object.keys(map).length > 0) {
          setPublicVisibilityMap(map);
        }
      })
      .catch(() => {});

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryModalOpen(true);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        restoreSupabaseSession()
          .then((supaProfile) => {
            if (active && supaProfile) {
              setProfile(supaProfile);
            }
          })
          .catch(() => {});
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const isFounderAccount = Boolean(
    profile?.isFounder && isFounderGamerTag(profile.gamerTag)
  );

  const openEconomy = (focus?: 'coins' | 'vip') => {
    setEconomyModalState({ open: true, focus });
  };

  const handleNavigate = (dest: NavDestination) => {
    setVisitedPlayer(null);
    setActiveNav(dest);
  };

  const handleAuthenticated = (authenticatedProfile: UserProfile) => {
    const saved = saveProfile(authenticatedProfile);
    upsertRegisteredProfile(saved);
    setProfile(saved);
    setVisitedPlayer(null);
    setActiveNav('feed');
  };

  const handleUpdateProfile = (next: UserProfile) => {
    const isFounder = Boolean(
      profile?.isFounder && isFounderGamerTag(profile.gamerTag)
    );
    const optimistic = saveProfile({
      ...next,
      isFounder,
      isVip: isFounder ? true : Boolean(next.isVip),
      gamerTag: profile?.gamerTag ?? next.gamerTag,
    });
    upsertRegisteredProfile(optimistic);
    setProfile(optimistic);
    syncProfileToServer(optimistic)
      .then((saved) => {
        setProfile(saved);
      })
      .catch(() => {});
  };

  const handleSavePrivacy = (nextPrivacy: PrivacySettings) => {
    if (!profile) return;
    handleUpdateProfile({ ...profile, privacy: nextPrivacy });
  };

  const handleCreatePost = (input: {
    category: PostCategory;
    content: string;
    matchSummary?: string;
    victoryMeta?: VictoryHighlight;
    imageUrl?: string;
  }) => {
    if (!profile) return;
    const newPost: FeedPost = {
      id: `post-${Date.now()}`,
      authorId: profile.id,
      authorName: profile.gamerTag,
      authorAvatar: profile.avatarUrl,
      authorRankId: profile.equippedRankId,
      authorIsVip: Boolean(profile.isVip || profile.isFounder),
      authorIsFounder: Boolean(profile.isFounder),
      category: input.category,
      content: input.content,
      matchSummary: input.matchSummary,
      victoryMeta:
        input.victoryMeta ??
        (input.category === 'Victoria'
          ? {
              mode: 'Partida Destacada',
              result: input.matchSummary || 'Victoria Registrada',
              kdaOrKills: 'MVP',
              mapName: 'Multijugador / BR',
              isMvp: true,
            }
          : undefined),
      imageUrl: input.imageUrl,
      createdAtLabel: 'Ahora mismo',
      reactions: { like: 0, fire: 0, respect: 0 },
      userReactions: [],
      comments: [],
    };
    const nextPosts = savePosts([newPost, ...posts]);
    setPosts(nextPosts);
  };

  const handlePublishAnnouncement = (input: {
    title: string;
    category: AnnouncementCategory;
    body: string;
    pinnedToFeed: boolean;
  }) => {
    if (!profile || !isFounderAccount) return;

    const newItem: AnnouncementItem = {
      id: `ann-${Date.now()}`,
      title: input.title,
      category: input.category,
      body: input.body,
      authorName: profile.gamerTag,
      authorIsFounder: true,
      pinnedToFeed: input.pinnedToFeed,
      createdAtLabel: 'Ahora mismo',
    };
    setAnnouncements(saveAnnouncements([newItem, ...announcements]));

    if (input.pinnedToFeed) {
      const pinnedPost: FeedPost = {
        id: `post-ann-${Date.now()}`,
        authorId: profile.id,
        authorName: profile.gamerTag,
        authorAvatar: profile.avatarUrl,
        authorRankId: profile.equippedRankId,
        authorIsVip: true,
        authorIsFounder: true,
        isPinned: true,
        category: 'Anuncio',
        matchSummary: input.category,
        content: `${input.title}\n\n${input.body}`,
        createdAtLabel: 'Ahora mismo',
        reactions: { like: 0, fire: 0, respect: 0 },
        userReactions: [],
        comments: [],
      };
      setPosts(savePosts([pinnedPost, ...posts]));
    }
  };

  const handlePublishLoadout = (input: {
    weaponName: string;
    weaponClass: string;
    mode: 'MJ' | 'BR';
    gunsmithCode: string;
    attachments: string[];
    tacticalNote: string;
    imageUrl: string;
  }) => {
    if (!profile) return;
    const newLoadout: ArmeriaLoadout = {
      id: `loadout-${Date.now()}`,
      weaponName: input.weaponName,
      weaponClass: input.weaponClass,
      mode: input.mode,
      gunsmithCode: input.gunsmithCode,
      authorId: profile.id,
      authorName: profile.gamerTag,
      authorAvatar: profile.avatarUrl,
      authorRankId: profile.equippedRankId,
      authorIsVip: Boolean(profile.isVip || profile.isFounder),
      authorIsFounder: Boolean(profile.isFounder),
      imageUrl: input.imageUrl,
      attachments: input.attachments,
      tacticalNote: input.tacticalNote,
    };
    setLoadouts(saveLoadouts([newLoadout, ...loadouts]));

    // Reflejar automáticamente la nueva clase en el feed principal bajo "Armería"
    const feedPost: FeedPost = {
      id: `post-arm-${Date.now()}`,
      authorId: profile.id,
      authorName: profile.gamerTag,
      authorAvatar: profile.avatarUrl,
      authorRankId: profile.equippedRankId,
      authorIsVip: Boolean(profile.isVip || profile.isFounder),
      authorIsFounder: Boolean(profile.isFounder),
      category: 'Armería',
      matchSummary: `${input.weaponName} · ${input.mode}`,
      content: input.tacticalNote,
      imageUrl: input.imageUrl,
      imageAlt: `Clase de Armería ${input.weaponName}`,
      armeriaMeta: {
        weaponName: input.weaponName,
        mode: input.mode,
        gunsmithCode: input.gunsmithCode,
        attachments: input.attachments,
      },
      createdAtLabel: 'Ahora mismo',
      reactions: { like: 0, fire: 0, respect: 0 },
      userReactions: [],
      comments: [],
    };
    setPosts(savePosts([feedPost, ...posts]));
  };

  const handleToggleReaction = (postId: string, reaction: ReactionType) => {
    const nextPosts = toggleReactionOnPost(posts, postId, reaction);
    setPosts(nextPosts);
  };

  const handleAddComment = (postId: string, text: string) => {
    if (!profile) return;
    const nextPosts = posts.map((post) => {
      if (post.id !== postId) return post;
      return {
        ...post,
        comments: [
          ...post.comments,
          {
            id: `c-${Date.now()}`,
            authorId: profile.id,
            authorName: profile.gamerTag,
            authorAvatar: profile.avatarUrl,
            authorRankId: profile.equippedRankId,
            authorIsVip: Boolean(profile.isVip || profile.isFounder),
            authorIsFounder: Boolean(profile.isFounder),
            text,
            createdAtLabel: 'Ahora mismo',
          },
        ],
      };
    });
    setPosts(savePosts(nextPosts));
  };

  const getFriendshipStatus = (playerId: string): FriendshipStatus => {
    if (!profile) return 'none';
    if (profile.friendIds.includes(playerId)) return 'friends';
    if (profile.pendingFriendIds.includes(playerId)) return 'pending';
    return 'none';
  };

  const handleSendFriendRequest = (playerId: string) => {
    if (!profile) return;
    if (
      profile.friendIds.includes(playerId) ||
      profile.pendingFriendIds.includes(playerId)
    ) {
      return;
    }
    handleUpdateProfile({
      ...profile,
      pendingFriendIds: [...profile.pendingFriendIds, playerId],
    });
  };

  const handleAcceptDemoFriend = (playerId: string) => {
    if (!profile) return;
    const nextPending = profile.pendingFriendIds.filter((id) => id !== playerId);
    const nextFriends = profile.friendIds.includes(playerId)
      ? profile.friendIds
      : [...profile.friendIds, playerId];
    handleUpdateProfile({
      ...profile,
      pendingFriendIds: nextPending,
      friendIds: nextFriends,
    });
  };

  const handleSendPrivateMessage = (
    targetPlayerId: string,
    text: string,
    voiceNote?: VoiceNoteMeta
  ) => {
    if (!profile) return;
    const newMsg: ChatMessage = {
      id: `pm-${Date.now()}`,
      senderId: profile.id,
      senderName: profile.gamerTag,
      senderAvatar: profile.avatarUrl,
      senderRankId: profile.equippedRankId,
      senderIsVip: Boolean(profile.isVip || profile.isFounder),
      senderIsFounder: Boolean(profile.isFounder),
      text,
      timestampLabel: nowTimeLabel(),
      voiceNote,
    };
    const existing = privateChats[targetPlayerId] ?? [];
    const next = savePrivateChats({
      ...privateChats,
      [targetPlayerId]: [...existing, newMsg],
    });
    setPrivateChats(next);
  };

  const handleSendSquadMessage = (
    channelId: string,
    text: string,
    squadInvite?: SquadInviteMeta,
    voiceNote?: VoiceNoteMeta
  ) => {
    if (!profile) return;
    const newMsg: ChatMessage = {
      id: `sqm-${Date.now()}`,
      senderId: profile.id,
      senderName: profile.gamerTag,
      senderAvatar: profile.avatarUrl,
      senderRankId: profile.equippedRankId,
      senderIsVip: Boolean(profile.isVip || profile.isFounder),
      senderIsFounder: Boolean(profile.isFounder),
      text,
      timestampLabel: nowTimeLabel(),
      squadInvite,
      voiceNote,
    };
    const existing = squadChats[channelId] ?? [];
    const next = saveSquadChats({
      ...squadChats,
      [channelId]: [...existing, newMsg],
    });
    setSquadChats(next);
  };

  const handleToggleJoinSquadInvite = (
    channelId: string,
    messageId: string
  ) => {
    if (!profile) return;
    const existing = squadChats[channelId] ?? [];
    const updatedChannel = existing.map((msg) => {
      if (msg.id !== messageId || !msg.squadInvite) return msg;
      const already = msg.squadInvite.joinedTags.includes(profile.gamerTag);
      const nextTags = already
        ? msg.squadInvite.joinedTags.filter((t) => t !== profile.gamerTag)
        : [...msg.squadInvite.joinedTags, profile.gamerTag];
      return {
        ...msg,
        squadInvite: {
          ...msg.squadInvite,
          joinedTags: nextTags,
        },
      };
    });
    setSquadChats(
      saveSquadChats({
        ...squadChats,
        [channelId]: updatedChannel,
      })
    );
  };

  const handleSendGiftToPlayer = (
    target: OtherPlayerProfile,
    gift: GiftItem
  ): { ok: boolean; message: string } => {
    if (!profile) return { ok: false, message: 'Sesión no disponible.' };

    // Los 10 Regalos VIP exigen Suscripción VIP ($5/mes) activa (o cuenta Fundador Eddyboom28)
    if (gift.isVipExclusive && !isFounderAccount && !profile.isVip) {
      return {
        ok: false,
        message: `Para enviar ${gift.name} necesitas Suscripción VIP mensual ($5 USD/mes) activa.`,
      };
    }

    const usesLinkCoins = !isFounderAccount && gift.coinCost > 0;

    if (usesLinkCoins && profile.linkCoins < gift.coinCost) {
      return {
        ok: false,
        message: `Te faltan ${(
          gift.coinCost - profile.linkCoins
        ).toLocaleString('es-ES')} Link Coins para enviar ${gift.name}.`,
      };
    }

    const nextCoins = usesLinkCoins
      ? profile.linkCoins - gift.coinCost
      : profile.linkCoins;

    const existingIdx = profile.sentGifts.findIndex(
      (item) => item.giftId === gift.id && item.fromOrToTag === target.gamerTag
    );

    const nextSent = [...profile.sentGifts];
    if (existingIdx >= 0) {
      nextSent[existingIdx] = {
        ...nextSent[existingIdx],
        count: nextSent[existingIdx].count + 1,
        lastDateLabel: 'Ahora',
      };
    } else {
      nextSent.unshift({
        giftId: gift.id,
        count: 1,
        direction: 'sent',
        fromOrToTag: target.gamerTag,
        lastDateLabel: 'Ahora',
      });
    }

    handleUpdateProfile({
      ...profile,
      linkCoins: nextCoins,
      sentGifts: nextSent,
    });

    // Registrar también en la vitrina de regalos del jugador destinatario
    const currentRecipientExtras = recipientGiftExtras[target.id] ?? [];
    const recIdx = currentRecipientExtras.findIndex(
      (item) =>
        item.giftId === gift.id && item.fromOrToTag === profile.gamerTag
    );
    const updatedRecipientExtras = [...currentRecipientExtras];
    if (recIdx >= 0) {
      updatedRecipientExtras[recIdx] = {
        ...updatedRecipientExtras[recIdx],
        count: updatedRecipientExtras[recIdx].count + 1,
        lastDateLabel: 'Ahora',
      };
    } else {
      updatedRecipientExtras.unshift({
        giftId: gift.id,
        count: 1,
        direction: 'received',
        fromOrToTag: profile.gamerTag,
        lastDateLabel: 'Ahora',
      });
    }
    setRecipientGiftExtras(
      saveRecipientGiftExtras({
        ...recipientGiftExtras,
        [target.id]: updatedRecipientExtras,
      })
    );

    const payNote =
      isFounderAccount && gift.coinCost > 0
        ? ' (acceso libre Fundador)'
        : gift.coinCost > 0
        ? ` (-${gift.coinCost.toLocaleString('es-ES')} LC)`
        : '';

    return {
      ok: true,
      message: `Enviaste ${gift.name} a ${target.gamerTag}${payNote}.`,
    };
  };

  const handleGrantLinkCoins = (
    recipient: OtherPlayerProfile,
    amount: number,
    note: string
  ) => {
    if (!profile || !isFounderAccount || amount <= 0) return;
    const cleanAmount = Math.floor(amount);
    const nextExtras = savePlayerCoinExtras({
      ...playerCoinExtras,
      [recipient.id]: (playerCoinExtras[recipient.id] ?? 0) + cleanAmount,
    });
    setPlayerCoinExtras(nextExtras);

    const record: CoinTransferRecord = {
      id: `tx-${Date.now()}`,
      recipientId: recipient.id,
      recipientTag: recipient.gamerTag,
      amount: cleanAmount,
      note: note || 'Transferencia directa de Fundador',
      grantedBy: profile.gamerTag,
      createdAtLabel: nowTimeLabel(),
    };
    setCoinTransfers(saveCoinTransfers([record, ...coinTransfers]));
  };

  const handleCompleteCoinPurchase = (pkg: LinkCoinPackage) => {
    if (!profile) return;
    const gained = pkg.coins + pkg.bonusCoins;
    handleUpdateProfile({
      ...profile,
      linkCoins: profile.linkCoins + gained,
    });
  };

  const handleActivateVip = () => {
    if (!profile) return;
    handleUpdateProfile({
      ...profile,
      isVip: true,
    });
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications(
      saveNotifications(notifications.map((n) => ({ ...n, read: true })))
    );
  };

  const handleMarkNotificationRead = (notifId: string) => {
    setNotifications(
      saveNotifications(
        notifications.map((n) => (n.id === notifId ? { ...n, read: true } : n))
      )
    );
  };

  const handleAcceptNotificationRequest = (notif: NotificationItem) => {
    if (!profile) return;
    if (notif.subtype === 'friend_request') {
      const nextPending = profile.pendingFriendIds.filter(
        (id) => id !== notif.actorId
      );
      const nextFriends = profile.friendIds.includes(notif.actorId)
        ? profile.friendIds
        : [...profile.friendIds, notif.actorId];
      handleUpdateProfile({
        ...profile,
        pendingFriendIds: nextPending,
        friendIds: nextFriends,
      });
    } else if (notif.subtype === 'squad_invite') {
      const channelId = notif.targetChannelId ?? 'sq-byd';
      const channelMsgs = squadChats[channelId] ?? [];
      const confirmMsg: ChatMessage = {
        id: `sqm-accept-${Date.now()}`,
        senderId: profile.id,
        senderName: profile.gamerTag,
        senderAvatar: profile.avatarUrl,
        senderRankId: profile.equippedRankId,
        senderIsVip: Boolean(profile.isVip || profile.isFounder),
        senderIsFounder: Boolean(profile.isFounder),
        text: `¡Acepté la invitación de ${notif.actorName}! Listo para desplegar con la escuadra.`,
        timestampLabel: nowTimeLabel(),
      };
      setSquadChats(
        saveSquadChats({
          ...squadChats,
          [channelId]: [...channelMsgs, confirmMsg],
        })
      );
    }

    setNotifications(
      saveNotifications(
        notifications.map((n) =>
          n.id === notif.id
            ? { ...n, read: true, requestStatus: 'accepted' }
            : n
        )
      )
    );
  };

  const handleRejectNotificationRequest = (notif: NotificationItem) => {
    setNotifications(
      saveNotifications(
        notifications.map((n) =>
          n.id === notif.id
            ? { ...n, read: true, requestStatus: 'rejected' }
            : n
        )
      )
    );
  };

  const handleOpenPrivateChatFromNotif = (notif: NotificationItem) => {
    handleMarkNotificationRead(notif.id);
    setNotificationsOpen(false);
    const target = getOtherPlayerById(notif.actorId);
    if (target) {
      setPrivateChatTarget(target);
    } else {
      handleNavigate('escuadra');
    }
  };

  const handleOpenSquadFromNotif = (notif: NotificationItem) => {
    handleMarkNotificationRead(notif.id);
    setNotificationsOpen(false);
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
    handleNavigate('refugio');
  };

  const handleResetSession = async () => {
    await logoutSession();
    clearSessionForSwitch();
    setProfile(null);
    setVisitedPlayer(null);
    setPrivateChatTarget(null);
    setSendGiftModalState(null);
    setEconomyModalState({ open: false });
    setFounderTransferModal({ open: false });
    setPrivacyOpen(false);
    setNotificationsOpen(false);
    setActiveNav('feed');
  };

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

  const equippedRank = getRankById(profile.equippedRankId);
  const totalReceivedGifts = profile.receivedGifts.reduce(
    (sum, g) => sum + g.count,
    0
  );
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-dvh bg-[#0B0D10] text-[#F1F3F5] flex flex-col">
      <TopBar
        profile={profile}
        activeNav={activeNav}
        unreadNotificationsCount={unreadNotificationsCount}
        onNavigate={handleNavigate}
        onOpenEconomy={(focus) => openEconomy(focus)}
        onOpenNotifications={() => setNotificationsOpen(true)}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)_300px] gap-6 items-start">
          {/* Columna izquierda escritorio */}
          <aside className="hidden lg:block sticky top-[72px] space-y-4">
            <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <OperatorAvatar
                  src={profile.avatarUrl}
                  alt={profile.gamerTag}
                  isVip={Boolean(profile.isVip)}
                  isFounder={isFounderAccount}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-semibold text-[#F1F3F5] truncate">
                      {profile.gamerTag}
                    </p>
                    <RankEmblem rank={equippedRank} size="xs" />
                  </div>
                  {profile.isFounder && (
                    <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                      <Award className="w-2.5 h-2.5" aria-hidden="true" />
                      Creador / Fundador
                    </span>
                  )}
                  <p className="mt-0.5 text-xs text-[#9CA3AF] truncate">
                    {profile.role} · {equippedRank.name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleNavigate('refugio')}
                className="mt-3.5 w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#1B2028] hover:bg-[#232934] border border-[#2B3240] text-xs font-semibold text-[#F1F3F5] transition-colors cursor-pointer"
              >
                Abrir mi Refugio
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
              {DESKTOP_NAV.map((item) => {
                const Icon = item.icon;
                const active = !visitedPlayer && activeNav === item.id;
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
                      <span className="truncate">{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Columna central */}
          <div className="min-w-0">
            {visitedPlayer ? (
              <VisitedProfileView
                player={
                  publicVisibilityMap[visitedPlayer.gamerTag.toLowerCase()] ===
                  'privado'
                    ? {
                        ...visitedPlayer,
                        privacy: {
                          ...visitedPlayer.privacy,
                          contactMode: 'privado',
                        },
                      }
                    : visitedPlayer
                }
                posts={posts}
                extraReceivedGifts={recipientGiftExtras[visitedPlayer.id] ?? []}
                giftedLinkCoins={playerCoinExtras[visitedPlayer.id] ?? 0}
                canGrantCoins={isFounderAccount}
                friendshipStatus={getFriendshipStatus(visitedPlayer.id)}
                onBack={() => setVisitedPlayer(null)}
                onSendFriendRequest={handleSendFriendRequest}
                onAcceptDemoFriend={handleAcceptDemoFriend}
                onOpenPrivateChat={(player) => setPrivateChatTarget(player)}
                onOpenSendGift={(player) =>
                  setSendGiftModalState({ recipient: player })
                }
                onOpenFounderCoinTransfer={(player) =>
                  setFounderTransferModal({
                    open: true,
                    recipientId: player.id,
                  })
                }
              />
            ) : (
              <>
                {activeNav === 'feed' && (
                  <FeedView
                    profile={profile}
                    posts={posts}
                    onCreatePost={handleCreatePost}
                    onToggleReaction={handleToggleReaction}
                    onAddComment={handleAddComment}
                    onNavigate={handleNavigate}
                    onOpenEconomy={(focus) => openEconomy(focus)}
                    onVisitPlayer={(player) => setVisitedPlayer(player)}
                    onSendFriendRequest={handleSendFriendRequest}
                    onOpenPrivateChat={(player) => setPrivateChatTarget(player)}
                    onOpenSendGift={(player) =>
                      setSendGiftModalState({ recipient: player })
                    }
                  />
                )}

                {activeNav === 'armeria' && (
                  <ArmeriaView
                    profile={profile}
                    loadouts={loadouts}
                    onPublishLoadout={handlePublishLoadout}
                    onVisitPlayer={(player) => setVisitedPlayer(player)}
                  />
                )}

                {activeNav === 'escuadra' && (
                  <EscuadraView
                    profile={profile}
                    squadMessages={squadChats}
                    privateChats={privateChats}
                    onSendSquadMessage={handleSendSquadMessage}
                    onToggleJoinSquadInvite={handleToggleJoinSquadInvite}
                    onOpenPrivateChat={(player) => setPrivateChatTarget(player)}
                    onVisitPlayer={(player) => setVisitedPlayer(player)}
                  />
                )}

                {activeNav === 'refugio' && (
                  <RefugioProfile
                    profile={profile}
                    onUpdateProfile={handleUpdateProfile}
                    onOpenEconomy={(focus) => openEconomy(focus)}
                    onOpenPrivacy={() => setPrivacyOpen(true)}
                    onOpenSendGiftFromShowcase={(giftId) =>
                      setSendGiftModalState({ recipient: null, giftId })
                    }
                    onOpenFounderTransfer={
                      isFounderAccount
                        ? () => setFounderTransferModal({ open: true })
                        : undefined
                    }
                    coinTransfersCount={coinTransfers.length}
                    onVisitPlayer={(player) => setVisitedPlayer(player)}
                    onOpenPrivateChat={(player) => setPrivateChatTarget(player)}
                    onResetSession={handleResetSession}
                  />
                )}

                {activeNav === 'anuncios' && (
                  <AnnouncementsView
                    profile={profile}
                    announcements={announcements}
                    onPublishAnnouncement={handlePublishAnnouncement}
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
                  Economía COD LINK
                </h2>
                <Coins className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
              </div>

              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#20252E]">
                <p className="text-xs text-[#8B93A1]">Link Coins disponibles</p>
                <p className="mt-0.5 text-xl font-bold font-mono-tabular text-[#F1F3F5]">
                  {profile.linkCoins.toLocaleString('es-ES')} LC
                </p>
                <p className="mt-1 text-[11px] text-[#9CA3AF]">
                  Disponible para usuarios estándar y VIP vía PayPal.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#0E1116] border border-[#20252E] flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#F1F3F5] flex items-center gap-1.5">
                    <Crown
                      className={`w-3.5 h-3.5 ${
                        profile.isVip || profile.isFounder
                          ? 'text-[#FBBF24]'
                          : 'text-[#8B93A1]'
                      }`}
                    />
                    {profile.isFounder
                      ? 'Fundador · VIP incluido'
                      : profile.isVip
                      ? 'Suscripción VIP activa'
                      : 'VIP Comunitario'}
                  </p>
                  <p className="text-[11px] text-[#8B93A1]">$5 / mes · PayPal</p>
                </div>
                <button
                  type="button"
                  onClick={() => openEconomy('vip')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                >
                  Tienda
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
                    Rangos sin fondo
                  </span>
                  <span className="font-mono-tabular">
                    {profile.isFounder
                      ? RANKS_CATALOG.length
                      : profile.unlockedRankIds.length}{' '}
                    / {RANKS_CATALOG.length}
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

      <BottomNav activeNav={activeNav} onNavigate={handleNavigate} />

      {economyModalState.open && (
        <EconomyModal
          profile={profile}
          initialFocus={economyModalState.focus}
          onClose={() => setEconomyModalState({ open: false })}
          onCompleteCoinPurchase={handleCompleteCoinPurchase}
          onActivateVip={handleActivateVip}
          onContactFounderReceipt={(prefillText) => {
            const admin = getOtherPlayerById('op-admin');
            if (admin) {
              setPrivateChatInitialDraft(prefillText);
              setPrivateChatTarget(admin);
            }
          }}
        />
      )}

      {founderTransferModal.open && isFounderAccount && (
        <FounderCoinTransferModal
          profile={profile}
          initialRecipientId={founderTransferModal.recipientId}
          playerCoinExtras={playerCoinExtras}
          transfers={coinTransfers}
          onTransferCoins={handleGrantLinkCoins}
          onClose={() => setFounderTransferModal({ open: false })}
        />
      )}

      {privacyOpen && (
        <PrivacySettingsModal
          privacy={profile.privacy}
          onSavePrivacy={handleSavePrivacy}
          onClose={() => setPrivacyOpen(false)}
        />
      )}

      {privateChatTarget && (
        <PrivateChatModal
          targetPlayer={privateChatTarget}
          currentUser={profile}
          friendshipStatus={getFriendshipStatus(privateChatTarget.id)}
          messages={privateChats[privateChatTarget.id] ?? []}
          initialDraft={privateChatInitialDraft}
          onSendMessage={(text, voiceNote) =>
            handleSendPrivateMessage(privateChatTarget.id, text, voiceNote)
          }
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
          onClose={() => {
            setPrivateChatInitialDraft('');
            setPrivateChatTarget(null);
          }}
        />
      )}

      {sendGiftModalState && (
        <SendGiftModal
          initialRecipient={sendGiftModalState.recipient}
          initialGiftId={sendGiftModalState.giftId}
          profile={profile}
          onSendGift={handleSendGiftToPlayer}
          onOpenEconomy={(focus) => openEconomy(focus)}
          onClose={() => setSendGiftModalState(null)}
        />
      )}

      {notificationsOpen && (
        <NotificationsModal
          notifications={notifications}
          onMarkAllRead={handleMarkAllNotificationsRead}
          onMarkRead={handleMarkNotificationRead}
          onAcceptRequest={handleAcceptNotificationRequest}
          onRejectRequest={handleRejectNotificationRequest}
          onOpenPrivateChatFromNotif={handleOpenPrivateChatFromNotif}
          onOpenSquadFromNotif={handleOpenSquadFromNotif}
          onOpenFeedFromNotif={handleOpenFeedFromNotif}
          onOpenRefugioFromNotif={handleOpenRefugioFromNotif}
          onClose={() => setNotificationsOpen(false)}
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
    </div>
  );
}
