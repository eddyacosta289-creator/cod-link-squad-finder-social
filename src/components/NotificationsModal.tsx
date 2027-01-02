import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Coins,
  Crown,
  Flame,
  Gift,
  Loader2,
  MessageCircle,
  MessageSquare,
  Receipt,
  RefreshCw,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ALL_GIFTS_CATALOG, getGiftById } from '../data/gifts';
import { useRewardCelebration } from '../context/RewardCelebrationContext';
import {
  formatGiftDisplayName,
  getCompleteStorageGiftsCatalog,
} from '../services/giftStorageService';
import {
  SystemNotificationPermission,
  TacticalAudioState,
  activateSoundAndAlerts,
  getTacticalAudioState,
  isSoundAlertsEnabled,
  setSoundAlertsEnabled,
  subscribeToAudioState,
} from '../services/systemNotificationsService';
import {
  NotificationItem,
  UserGiftRecord,
  UserGiftUnitRecord,
} from '../types/codlink';
import { ActionConfirmModal } from './ActionConfirmModal';
import { GiftArtwork } from './GiftArtwork';
import { OperatorAvatar } from './OperatorAvatar';
import {
  ReceivedGiftDetailModal,
  resolveCatalogGift,
} from './ReceivedGiftDetailModal';
import { useModalScrollReset } from '../utils/scroll';
import { NotificationsListSkeleton } from './TacticalSkeletons';

interface NotificationsModalProps {
  notifications: NotificationItem[];
  loading?: boolean;
  initialTab?: NotificationPanelTab;
  unreadMessagesCount?: number;
  pendingRequestsCount?: number;
  receivedGifts?: UserGiftRecord[];
  receivedGiftUnits?: UserGiftUnitRecord[];
  systemNotificationPermission?: SystemNotificationPermission;
  onRequestSystemNotifications?: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (notifId: string) => void;
  onDeleteNotification?: (
    notif: NotificationItem
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onClearAllNotifications?: () => Promise<{
    ok: boolean;
    errorMessage?: string;
  }>;
  onAcceptRequest: (notif: NotificationItem) => void;
  onRejectRequest: (notif: NotificationItem) => void;
  onOpenPrivateChatFromNotif: (notif: NotificationItem) => void;
  onOpenSquadFromNotif: (notif: NotificationItem) => void;
  onOpenFeedFromNotif: (notif: NotificationItem) => void;
  onOpenRefugioFromNotif: (notif: NotificationItem) => void;
  onOpenFounderPanelFromNotif?: (notif: NotificationItem) => void;
  onOpenEconomyFromNotif?: (notif: NotificationItem) => void;
  onOpenCreatorZoneFromNotif?: (notif: NotificationItem) => void;
  onOpenFriendRequests?: () => void;
  onClose: () => void;
}

export type NotificationPanelTab = 'todas' | 'no_leidas' | 'solicitudes';

const PANEL_TABS: {
  id: NotificationPanelTab;
  label: string;
}[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'no_leidas', label: 'No leídas' },
  { id: 'solicitudes', label: 'Solicitudes' },
];

function resolveDisplaySubtype(
  notif: NotificationItem
): NotificationItem['subtype'] {
  const hasSquadContext = Boolean(
    notif.targetSquadId || notif.targetChannelId
  );
  const titleLower = String(notif.title || '').toLowerCase();
  const previewLower = String(notif.preview || '').toLowerCase();
  const combined = `${titleLower} ${previewLower}`;

  if (
    notif.subtype === 'friend_request' ||
    (!hasSquadContext &&
      !combined.includes('creador') &&
      (combined.includes('solicitud de amistad') ||
        combined.includes('quiere agregarte en cod link') ||
        combined.includes('te envió una solicitud de amistad') ||
        combined.includes('solicitud aceptada') ||
        combined.includes('solicitud rechazada')))
  ) {
    return 'friend_request';
  }

  if (
    notif.subtype === 'private_message' ||
    (!hasSquadContext &&
      (titleLower.startsWith('nuevo mensaje de ') ||
        titleLower.includes('mensaje privado') ||
        previewLower.includes('mensaje privado') ||
        previewLower.includes('nota de voz recibida') ||
        previewLower.includes('foto o captura recibida')))
  ) {
    return 'private_message';
  }

  if (notif.subtype === 'squad_message') {
    if (
      hasSquadContext ||
      titleLower.includes('escribió en ') ||
      combined.includes('chat de escuadra')
    ) {
      return 'squad_message';
    }
    return 'reaction';
  }

  return notif.subtype;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  notifications,
  loading = false,
  initialTab = 'todas',
  unreadMessagesCount = 0,
  pendingRequestsCount = 0,
  receivedGifts = [],
  receivedGiftUnits = [],
  systemNotificationPermission,
  onRequestSystemNotifications,
  onMarkAllRead,
  onMarkRead,
  onDeleteNotification,
  onClearAllNotifications,
  onAcceptRequest,
  onRejectRequest,
  onOpenPrivateChatFromNotif,
  onOpenSquadFromNotif,
  onOpenFeedFromNotif,
  onOpenRefugioFromNotif,
  onOpenFounderPanelFromNotif,
  onOpenEconomyFromNotif,
  onOpenCreatorZoneFromNotif,
  onOpenFriendRequests,
  onClose,
}) => {
  const { enqueueCelebration } = useRewardCelebration();
  const [activeTab, setActiveTab] = useState<NotificationPanelTab>(initialTab);
  const scrollRef = useModalScrollReset<HTMLDivElement>(true, activeTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [audioState, setAudioState] = useState<TacticalAudioState>(() =>
    getTacticalAudioState()
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    isSoundAlertsEnabled()
  );
  const [audioHint, setAudioHint] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);
  const [selectedGiftDetail, setSelectedGiftDetail] = useState<{
    gift: import('../types/codlink').GiftItem;
    count: number;
    senderName?: string;
    dateLabel?: string;
  } | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [lastFailedNotif, setLastFailedNotif] =
    useState<NotificationItem | null>(null);

  const handleDeleteClick = async (notif: NotificationItem) => {
    if (!onDeleteNotification || deletingId || clearingAll) return;
    setDeleteError('');
    setLastFailedNotif(null);
    setDeletingId(notif.id);
    try {
      const res = await onDeleteNotification(notif);
      if (!res.ok) {
        setLastFailedNotif(notif);
        setDeleteError(
          res.errorMessage ||
            'No se pudo eliminar la notificación. Se restauró en tu bandeja.'
        );
      }
    } catch {
      setLastFailedNotif(notif);
      setDeleteError(
        'Error de red al eliminar la notificación. Se restauró en tu bandeja.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmClearAll = async () => {
    if (!onClearAllNotifications || clearingAll) return;
    setDeleteError('');
    setClearingAll(true);
    try {
      const res = await onClearAllNotifications();
      if (!res.ok) {
        setDeleteError(
          res.errorMessage ||
            'No se pudieron limpiar las notificaciones. Se restauraron en tu bandeja.'
        );
      } else {
        setClearConfirmOpen(false);
      }
    } catch {
      setDeleteError(
        'Error de red al limpiar las notificaciones. Se restauraron en tu bandeja.'
      );
    } finally {
      setClearingAll(false);
    }
  };

  useEffect(() => {
    const syncAudio = () => {
      setAudioState(getTacticalAudioState());
      setSoundEnabled(isSoundAlertsEnabled());
    };
    syncAudio();
    return subscribeToAudioState(syncAudio);
  }, []);

  const handleActivateSoundAndAlerts = async () => {
    const res = await activateSoundAndAlerts();
    setAudioState(getTacticalAudioState());
    setSoundEnabled(isSoundAlertsEnabled());
    if (res.notifPermission === 'granted' && onRequestSystemNotifications) {
      onRequestSystemNotifications();
    }
    setAudioHint(
      res.soundReady
        ? 'Sonido táctico activado en este dispositivo.'
        : 'Toca de nuevo si tu navegador bloqueó el audio.'
    );
    window.setTimeout(() => setAudioHint(''), 3000);
  };

  const handleToggleMuteSound = () => {
    const next = !soundEnabled;
    setSoundAlertsEnabled(next);
    setSoundEnabled(next);
    if (next) {
      handleActivateSoundAndAlerts().catch(() => {});
    }
  };

  const normalizedNotifications = notifications.map((notif) => {
    const displaySubtype = resolveDisplaySubtype(notif);
    const isHandledFriendReq =
      displaySubtype === 'friend_request' &&
      (notif.requestStatus === 'accepted' || notif.requestStatus === 'rejected');
    const effectiveRead = Boolean(notif.read) || isHandledFriendReq;
    return {
      ...notif,
      subtype: displaySubtype,
      read: effectiveRead,
    };
  });

  const unreadNotifRows = normalizedNotifications.filter((n) => !n.read).length;
  const pendingFriendRequestItems = normalizedNotifications.filter(
    (n) =>
      n.subtype === 'friend_request' &&
      n.requestStatus !== 'accepted' &&
      n.requestStatus !== 'rejected'
  );

  const solicitudesBadgeCount = Math.max(
    pendingRequestsCount,
    pendingFriendRequestItems.length
  );
  const totalUnreadBadgeCount = unreadNotifRows;
  const canMarkAllRead = unreadNotifRows > 0 || unreadMessagesCount > 0;

  const tabCounts: Record<NotificationPanelTab, number> = {
    todas: 0,
    no_leidas: totalUnreadBadgeCount,
    solicitudes: solicitudesBadgeCount,
  };

  const totalReceivedGifts = receivedGifts.reduce(
    (sum, g) => sum + Math.max(1, g.count),
    0
  );

  const filtered =
    activeTab === 'no_leidas'
      ? normalizedNotifications.filter((n) => !n.read)
      : activeTab === 'solicitudes'
      ? pendingFriendRequestItems
      : normalizedNotifications;

  const renderSubtypeBadge = (notif: NotificationItem) => {
    switch (notif.subtype) {
      case 'private_message':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/35 text-[10px] font-semibold text-sky-300">
            <MessageCircle className="w-3 h-3" aria-hidden="true" />
            Mensaje privado
          </span>
        );
      case 'squad_message':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/35 text-[10px] font-semibold text-indigo-300">
            <Users className="w-3 h-3" aria-hidden="true" />
            Chat de escuadra
          </span>
        );
      case 'friend_request':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-[10px] font-semibold text-amber-300">
            <UserPlus className="w-3 h-3" aria-hidden="true" />
            Solicitud de amistad
          </span>
        );
      case 'squad_invite':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
            <Shield className="w-3 h-3" aria-hidden="true" />
            Invitación a escuadra
          </span>
        );
      case 'vip_paid':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
            <Crown className="w-3 h-3" aria-hidden="true" />
            VIP Pagado (1 mes)
          </span>
        );
      case 'vip_gift':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-semibold text-[#FBBF24]">
            <Crown className="w-3 h-3" aria-hidden="true" />
            Regalo VIP Fundador
          </span>
        );
      case 'vip_payment_report':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-[10px] font-semibold text-[#FDE68A]">
            <Crown className="w-3 h-3" aria-hidden="true" />
            Comprobante VIP
          </span>
        );
      case 'purchase_request':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-[10px] font-semibold text-[#FDE68A]">
            <Receipt className="w-3 h-3" aria-hidden="true" />
            Solicitud de compra
          </span>
        );
      case 'purchase_status':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/40 text-[10px] font-semibold text-rose-300">
            <Receipt className="w-3 h-3" aria-hidden="true" />
            Estado de compra
          </span>
        );
      case 'creator_request':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0F233A] border border-[#38BDF8]/50 text-[10px] font-semibold text-[#7DD3FC]">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            Solicitud de Creador
          </span>
        );
      case 'creator_status':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0F233A] border border-[#38BDF8]/50 text-[10px] font-semibold text-[#7DD3FC]">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            Estado de Creador
          </span>
        );
      case 'gift':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-semibold text-[#FBBF24]">
            <Gift className="w-3 h-3" aria-hidden="true" />
            Regalo recibido
          </span>
        );
      case 'coins':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-semibold text-[#FBBF24]">
            <Coins className="w-3 h-3" aria-hidden="true" />
            Link Coins
          </span>
        );
      case 'comment':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#222834] border border-[#323B4B] text-[10px] font-semibold text-[#D1D5DB]">
            <MessageSquare className="w-3 h-3" aria-hidden="true" />
            Comentario
          </span>
        );
      case 'share':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
            <Share2 className="w-3 h-3" aria-hidden="true" />
            Compartido
          </span>
        );
      case 'reaction':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-500/15 border border-orange-500/35 text-[10px] font-semibold text-orange-300">
            <Flame className="w-3 h-3" aria-hidden="true" />
            Actividad
          </span>
        );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-modal-title"
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 max-w-full overflow-x-hidden"
    >
      <div className="w-full max-w-full sm:max-w-2xl bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="p-4 sm:p-6 pb-3.5 border-b border-[#222731] max-w-full overflow-x-hidden">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-2 sm:gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#E2A43B]">
                <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Centro de Notificaciones</span>
                {totalUnreadBadgeCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-bold font-mono-tabular shadow-[0_0_8px_rgba(239,68,68,0.55)]">
                    {totalUnreadBadgeCount > 99 ? '99+' : totalUnreadBadgeCount} sin leer
                  </span>
                )}
              </div>
              <h2
                id="notifications-modal-title"
                className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#F1F3F5] break-words"
              >
                Alertas, mensajes y solicitudes
              </h2>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
              {canMarkAllRead ? (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#211B10] hover:bg-[#2C2314] border border-[#E2A43B]/60 text-xs font-semibold text-[#FDE68A] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Marcar todas como leídas</span>
                  <span className="sm:hidden">Marcar leídas</span>
                </button>
              ) : (
                <span className="min-h-[32px] px-2.5 py-1 rounded-xl bg-[#121D17] border border-emerald-500/30 text-[11px] font-semibold text-emerald-300/90 inline-flex items-center gap-1">
                  <CheckCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Al día</span>
                </span>
              )}
              {onClearAllNotifications && notifications.length > 0 && (
                <button
                  type="button"
                  disabled={clearingAll || Boolean(deletingId)}
                  onClick={() => {
                    setDeleteError('');
                    setClearConfirmOpen(true);
                  }}
                  aria-label="Limpiar todas las notificaciones"
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#24161A] hover:bg-[#321D23] border border-[#EF4444]/45 text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Limpiar todas</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar notificaciones"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Barra compacta de sonido táctico en una sola fila horizontal */}
          <div className="mt-3 px-3 py-2 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF] min-w-0 flex-1">
              {soundEnabled && audioState === 'running' ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
              )}
              <span className="truncate whitespace-nowrap">
                {audioHint
                  ? audioHint
                  : !soundEnabled
                  ? 'Alertas silenciadas'
                  : audioState === 'running'
                  ? 'Sonido táctico activo'
                  : 'Sonido en pausa'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  handleActivateSoundAndAlerts().catch(() => {});
                }}
                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#1A2029] hover:bg-[#232B37] border border-[#E2A43B]/45 text-[11px] font-semibold text-[#FDE68A] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Volume2 className="w-3 h-3 text-[#E2A43B] shrink-0" aria-hidden="true" />
                <span className="sm:hidden">Activar audio</span>
                <span className="hidden sm:inline">Activar sonido / alertas</span>
              </button>

              {soundEnabled && audioState === 'running' && (
                <button
                  type="button"
                  onClick={handleToggleMuteSound}
                  className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#14171C] hover:bg-[#1C212A] border border-[#2B313C] text-[11px] font-medium text-[#9CA3AF] hover:text-[#F1F3F5] whitespace-nowrap cursor-pointer transition-colors"
                >
                  Silenciar
                </button>
              )}
            </div>
          </div>

          {systemNotificationPermission === 'default' &&
            onRequestSystemNotifications && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-[#1A160E] border border-[#E2A43B]/45 flex flex-wrap items-center justify-between gap-2 max-w-full">
                <span className="text-xs text-[#FDE68A] min-w-0">
                  Recibe alertas en la barra superior de tu teléfono aunque no estés mirando el chat.
                </span>
                <button
                  type="button"
                  onClick={onRequestSystemNotifications}
                  className="min-h-[32px] px-3 py-1 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold cursor-pointer transition-colors"
                >
                  Activar notificaciones en este teléfono
                </button>
              </div>
            )}

          {/* Pestañas compactas: Todas, No leídas, Solicitudes de amistad */}
          <div className="mt-2.5 grid grid-cols-3 items-stretch gap-1 w-full max-w-full p-1 rounded-xl bg-[#0D1014] border border-[#222731]">
            {PANEL_TABS.map((tab) => {
              const count = tabCounts[tab.id];
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-w-0 min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 text-center leading-tight transition-colors ${
                    active
                      ? 'bg-[#1F242D] text-[#E2A43B] ring-1 ring-[#E2A43B]/55'
                      : 'text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#151921]'
                  }`}
                >
                  <span className="truncate">{tab.label}</span>
                  {count > 0 && (
                    <span
                      aria-label={`${count} pendientes en ${tab.label}`}
                      className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#EF4444] text-white text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center leading-none shrink-0 shadow-[0_0_8px_rgba(239,68,68,0.65)]"
                    >
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div
          ref={scrollRef}
          className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden space-y-3 flex-1 max-w-full pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          {activeTab === 'solicitudes' &&
            solicitudesBadgeCount > 0 &&
            onOpenFriendRequests && (
              <div className="p-3 rounded-xl bg-[#1A160E] border border-[#E2A43B]/45 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#FDE68A] inline-flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                  <span>
                    {solicitudesBadgeCount}{' '}
                    {solicitudesBadgeCount === 1
                      ? 'solicitud de amistad pendiente'
                      : 'solicitudes de amistad pendientes'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFriendRequests();
                  }}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>Vista rápida ({solicitudesBadgeCount})</span>
                </button>
              </div>
            )}

          {deleteError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] flex flex-wrap items-center justify-between gap-2 text-xs text-[#FCA5A5]"
            >
              <span className="min-w-0 flex-1">{deleteError}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                {lastFailedNotif && (
                  <button
                    type="button"
                    disabled={Boolean(deletingId) || clearingAll}
                    onClick={() => handleDeleteClick(lastFailedNotif).catch(() => {})}
                    className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#3D1D20] hover:bg-[#4F2428] border border-[#EF4444]/45 text-[11px] font-bold text-[#FECACA] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>Reintentar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError('');
                    setLastFailedNotif(null);
                  }}
                  aria-label="Cerrar aviso de error"
                  className="text-[#FCA5A5]/80 hover:text-white shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {activeTab === 'todas' && totalReceivedGifts > 0 && (
            <div className="p-3 rounded-2xl bg-[#161B23] border border-[#E2A43B]/35 max-w-full overflow-hidden space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#FBBF24]">
                  <Gift className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Regalos recibidos en tu perfil</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[#FDE68A] text-[10px] font-bold font-mono-tabular">
                  {totalReceivedGifts} {totalReceivedGifts === 1 ? 'regalo' : 'regalos'}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {receivedGifts.map((rec, idx) => {
                  const giftInfo = resolveCatalogGift(rec.giftId);
                  if (!giftInfo) return null;
                  const giftLabel = formatGiftDisplayName(giftInfo.name);
                  const isVipGift =
                    Boolean(giftInfo.isVipExclusive) || giftInfo.tier === 'vip';
                  const matchingUnit = receivedGiftUnits.find(
                    (u) => u.giftId.toLowerCase() === giftInfo.id.toLowerCase()
                  );
                  const senderCandidate = String(
                    matchingUnit?.senderTag || rec.fromOrToTag || ''
                  ).trim();
                  const dateCandidate = String(
                    matchingUnit?.createdAtLabel || rec.lastDateLabel || ''
                  ).trim();
                  return (
                    <button
                      key={`${giftInfo.id}-${idx}`}
                      type="button"
                      onClick={() =>
                        setSelectedGiftDetail({
                          gift: giftInfo,
                          count: Math.max(1, rec.count || 1),
                          senderName: senderCandidate || undefined,
                          dateLabel: dateCandidate || undefined,
                        })
                      }
                      className={`relative p-2 rounded-xl border flex flex-col items-center text-center cursor-pointer transition-colors min-w-0 ${
                        isVipGift
                          ? 'bg-[#19140D] border-[#E2A43B]/45 hover:border-[#FACC15]'
                          : 'bg-[#0F1319] border-[#2A313E] hover:border-[#E2A43B]/55'
                      }`}
                    >
                      {rec.count > 1 && (
                        <span className="absolute top-1 right-1 z-10 px-1.5 py-0.5 rounded-full bg-[#12261C] border border-[#22C55E]/55 text-[#4ADE80] text-[9px] font-bold font-mono-tabular leading-none">
                          x{rec.count}
                        </span>
                      )}
                      <GiftArtwork gift={giftInfo} size="sm" hideVipBadge />
                      <span className="mt-1.5 w-full text-[10px] font-semibold text-[#F1F3F5] leading-tight line-clamp-2 break-words">
                        {giftLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {loading && notifications.length === 0 ? (
            <NotificationsListSkeleton count={4} />
          ) : filtered.length === 0 ? (
            <div className="py-12 px-4 text-center rounded-2xl bg-[#101318] border border-[#222731]">
              <Bell className="w-8 h-8 text-[#6B7280] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#E5E7EB]">
                {activeTab === 'no_leidas'
                  ? 'No tienes notificaciones sin leer'
                  : activeTab === 'solicitudes'
                  ? 'Sin solicitudes de amistad pendientes'
                  : 'Sin notificaciones en esta sección'}
              </p>
              <p className="mt-1 text-xs text-[#9CA3AF]">
                {activeTab === 'no_leidas'
                  ? 'Todas tus alertas y mensajes están marcados como leídos.'
                  : activeTab === 'solicitudes'
                  ? 'Las solicitudes nuevas aparecerán aquí al instante.'
                  : 'Cuando recibas mensajes, solicitudes de amistad o activaciones aparecerán aquí al instante.'}
              </p>
            </div>
          ) : (
            filtered.map((notif) => {
              const isRequest =
                notif.subtype === 'friend_request' ||
                notif.subtype === 'squad_invite';
              const isPendingRequest =
                isRequest &&
                notif.requestStatus !== 'accepted' &&
                notif.requestStatus !== 'rejected';
              const isUnread = !notif.read;

              return (
                <div
                  key={notif.id}
                  onClick={() => {
                    if (notif.subtype === 'private_message') {
                      onOpenPrivateChatFromNotif(notif);
                      return;
                    }
                    if (!notif.read) {
                      onMarkRead(notif.id);
                    }
                  }}
                  className={`p-3.5 sm:p-4 rounded-2xl border transition-all max-w-full overflow-hidden ${
                    isUnread
                      ? 'bg-[#171C24] border-[#E2A43B]/75 shadow-[0_0_18px_rgba(226,164,59,0.16)] ring-1 ring-[#E2A43B]/25 cursor-pointer hover:border-[#E2A43B]'
                      : notif.subtype === 'private_message'
                      ? 'bg-[#0D1015]/75 border-[#1E232C] opacity-85 hover:opacity-100 cursor-pointer hover:border-sky-500/45'
                      : 'bg-[#0D1015]/75 border-[#1E232C] opacity-75 hover:opacity-95'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <OperatorAvatar
                      src={notif.actorAvatar}
                      alt={notif.actorName}
                      isVip={Boolean(notif.actorIsVip)}
                      vipExpiresAt={notif.actorVipExpiresAt}
                      gender={notif.actorGender}
                      isFounder={Boolean(notif.actorIsFounder)}
                      founderFrameStyle={notif.actorFounderFrameStyle}
                      size="md"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isUnread && (
                            <span
                              title="Notificación no leída"
                              className="w-2.5 h-2.5 rounded-full bg-[#E2A43B] shadow-[0_0_8px_rgba(226,164,59,0.95)] shrink-0"
                            />
                          )}
                          {renderSubtypeBadge(notif)}
                          {isUnread ? (
                            <span className="px-2 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-bold inline-flex items-center leading-none shadow-[0_0_6px_rgba(239,68,68,0.65)]">
                              {isPendingRequest ? 'Pendiente' : 'No leída'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#6B7280]">
                              <Check className="w-3 h-3" aria-hidden="true" />
                              Leída
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] text-[#8B93A1]">
                            {notif.createdAtLabel}
                          </span>
                          {onDeleteNotification && (
                            <button
                              type="button"
                              disabled={deletingId === notif.id || clearingAll}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteClick(notif).catch(() => {});
                              }}
                              aria-label="Eliminar notificación"
                              title="Eliminar solo esta notificación"
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8B93A1] hover:text-[#FCA5A5] hover:bg-[#2C1618] disabled:opacity-45 cursor-pointer transition-colors"
                            >
                              {deletingId === notif.id ? (
                                <Loader2
                                  className="w-3.5 h-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Trash2
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      <p
                        className={`mt-1.5 text-sm break-words ${
                          isUnread
                            ? 'font-bold text-[#F9FAFB]'
                            : 'font-medium text-[#D1D5DB]'
                        }`}
                      >
                        {notif.title}
                      </p>
                      {(notif.subtype === 'friend_request' ||
                        notif.subtype === 'squad_invite' ||
                        notif.subtype === 'gift' ||
                        notif.subtype === 'vip_gift') && (
                        <p className="mt-0.5 text-[11px] font-medium text-[#E2A43B] break-words">
                          Enviado por: <span className="font-bold text-[#FDE68A]">{notif.actorName}</span>
                        </p>
                      )}
                      {notif.preview && (
                        <p className="mt-0.5 text-xs text-[#B4BCC8] leading-relaxed break-words whitespace-pre-line">
                          {notif.preview}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {notif.subtype === 'private_message' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenPrivateChatFromNotif(notif);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Abrir chat privado</span>
                          </button>
                        )}

                        {notif.subtype === 'squad_message' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenSquadFromNotif(notif);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Ir al chat de escuadra</span>
                          </button>
                        )}

                        {isRequest && (
                          <>
                            {notif.requestStatus === 'accepted' ? (
                              <>
                                <span className="min-h-[34px] px-3 py-1 rounded-xl bg-[#16271F] border border-emerald-500/40 text-xs font-semibold text-[#6EE7B7] inline-flex items-center gap-1.5">
                                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>
                                    {notif.subtype === 'friend_request'
                                      ? 'Solicitud aceptada'
                                      : 'Invitación aceptada'}
                                  </span>
                                </span>
                                {notif.subtype === 'squad_invite' &&
                                  (notif.targetSquadId ||
                                    notif.targetChannelId) && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onOpenSquadFromNotif(notif);
                                      }}
                                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <Users
                                        className="w-3.5 h-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>Ir al chat de escuadra</span>
                                    </button>
                                  )}
                              </>
                            ) : notif.requestStatus === 'rejected' ? (
                              <span className="min-h-[34px] px-3 py-1 rounded-xl bg-[#1D1F25] border border-[#2F3542] text-xs font-medium text-[#9CA3AF] inline-flex items-center gap-1.5">
                                <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>
                                  {notif.subtype === 'squad_invite'
                                    ? 'Invitación rechazada'
                                    : 'Solicitud rechazada'}
                                </span>
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onAcceptRequest(notif);
                                  }}
                                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <span>
                                    {notif.subtype === 'squad_invite'
                                      ? 'Unirse'
                                      : '✅ Aceptar'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onRejectRequest(notif);
                                  }}
                                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/35 text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <span>
                                    {notif.subtype === 'squad_invite'
                                      ? 'Rechazar'
                                      : '❌ Rechazar'}
                                  </span>
                                </button>
                              </>
                            )}
                          </>
                        )}

                        {(notif.subtype === 'reaction' ||
                          notif.subtype === 'comment' ||
                          notif.subtype === 'share') && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenFeedFromNotif(notif);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2C3442] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Flame className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
                            <span>Ver en el feed</span>
                          </button>
                        )}

                        {notif.subtype === 'purchase_request' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenFounderPanelFromNotif) {
                                onOpenFounderPanelFromNotif(notif);
                              } else {
                                onOpenRefugioFromNotif(notif);
                              }
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Receipt className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Revisar comprobante en Panel Fundador</span>
                          </button>
                        )}

                        {notif.subtype === 'purchase_status' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenEconomyFromNotif) {
                                onOpenEconomyFromNotif(notif);
                              } else {
                                onOpenRefugioFromNotif(notif);
                              }
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2C3442] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Coins className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
                            <span>Ver estado en mi Monedero</span>
                          </button>
                        )}

                        {notif.subtype === 'creator_request' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenFounderPanelFromNotif) {
                                onOpenFounderPanelFromNotif(notif);
                              } else {
                                onOpenRefugioFromNotif(notif);
                              }
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0F233A] hover:bg-[#173353] border border-[#38BDF8]/55 text-[#BAE6FD] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Revisar en Panel Fundador</span>
                          </button>
                        )}

                        {notif.subtype === 'creator_status' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenCreatorZoneFromNotif) {
                                onOpenCreatorZoneFromNotif(notif);
                              } else {
                                onOpenRefugioFromNotif(notif);
                              }
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0F233A] hover:bg-[#173353] border border-[#38BDF8]/55 text-[#BAE6FD] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {onOpenCreatorZoneFromNotif
                                ? 'Ir a Zona Creadores'
                                : 'Abrir mi Refugio'}
                            </span>
                          </button>
                        )}

                        {notif.subtype === 'gift' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!notif.read) onMarkRead(notif.id);
                              const combinedText = `${notif.title} ${notif.preview}`.toLowerCase();
                              const catalog = getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG);
                              const matchedGift = catalog.find((g) => {
                                const display = (formatGiftDisplayName(g.name) || g.name).toLowerCase();
                                return (
                                  (display.length > 2 && combinedText.includes(display)) ||
                                  (g.name.length > 2 && combinedText.includes(g.name.toLowerCase()))
                                );
                              });
                              const isVip = Boolean(
                                matchedGift?.isVipExclusive ||
                                  matchedGift?.tier === 'vip' ||
                                  combinedText.includes('vip')
                              );
                              const fallbackName = notif.title
                                .replace(/^.*te envi[oó]\s*/i, '')
                                .trim();
                              enqueueCelebration({
                                id: `gift-notif-${notif.id}`,
                                mode: 'gift',
                                senderName: notif.actorName || 'Un operador',
                                senderAvatar: notif.actorAvatar,
                                gift: matchedGift,
                                itemName:
                                  (matchedGift
                                    ? formatGiftDisplayName(matchedGift.name) || matchedGift.name
                                    : fallbackName) || 'un regalo',
                                isVip,
                                rarityLabel: isVip ? 'Regalo VIP Premium' : 'Regalo Táctico',
                                requireTapToOpen: true,
                                ctaLabel: 'Ver en mi Refugio',
                                onAction: () => onOpenRefugioFromNotif(notif),
                              });
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Abrir regalo</span>
                          </button>
                        )}

                        {(notif.subtype === 'gift' ||
                          notif.subtype === 'coins' ||
                          notif.subtype === 'vip_paid' ||
                          notif.subtype === 'vip_gift' ||
                          notif.subtype === 'vip_payment_report') && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (
                                notif.subtype === 'vip_payment_report' &&
                                onOpenFounderPanelFromNotif
                              ) {
                                onOpenFounderPanelFromNotif(notif);
                              } else if (
                                notif.subtype === 'coins' &&
                                onOpenEconomyFromNotif
                              ) {
                                onOpenEconomyFromNotif(notif);
                              } else {
                                onOpenRefugioFromNotif(notif);
                              }
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1A2029] hover:bg-[#232B37] border border-[#2C3442] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            {notif.subtype === 'vip_paid' ||
                            notif.subtype === 'vip_gift' ||
                            notif.subtype === 'vip_payment_report' ? (
                              <Crown className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
                            ) : (
                              <Gift className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              {notif.subtype === 'vip_payment_report'
                                ? 'Revisar en Panel Fundador'
                                : notif.subtype === 'coins'
                                ? 'Ver en mi Monedero'
                                : 'Ver en mi Refugio'}
                            </span>
                          </button>
                        )}

                        {!notif.read && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onMarkRead(notif.id);
                            }}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1B2028] cursor-pointer transition-colors ml-auto"
                          >
                            Marcar leída
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {clearConfirmOpen && onClearAllNotifications && (
        <ActionConfirmModal
          open
          accent="amber"
          badgeLabel="Centro de Notificaciones"
          title="Limpiar todas las notificaciones"
          itemName={`Eliminar ${notifications.length} notificaciones`}
          description="Solo se eliminarán los avisos de esta bandeja. Tus chats, escuadras, regalos, vitrinas y medallas permanecerán intactos."
          costLabel="Sin costo"
          warningText="Esta acción no altera ni elimina tu historial real de mensajes privados, chats de escuadra, regalos enviados/recibidos, vitrinas ni user_medals."
          confirmLabel="Limpiar notificaciones"
          cancelLabel="Cancelar"
          busy={clearingAll}
          errorMessage={deleteError || null}
          onConfirm={() => {
            handleConfirmClearAll().catch(() => {});
          }}
          onCancel={() => {
            if (!clearingAll) {
              setClearConfirmOpen(false);
            }
          }}
        />
      )}
      {selectedGiftDetail && (
        <ReceivedGiftDetailModal
          gift={selectedGiftDetail.gift}
          count={selectedGiftDetail.count}
          senderName={selectedGiftDetail.senderName}
          dateLabel={selectedGiftDetail.dateLabel}
          units={receivedGiftUnits}
          onClose={() => setSelectedGiftDetail(null)}
        />
      )}
    </div>
  );
};
