import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCheck,
  Clock,
  Coins,
  Crown,
  Gift,
  Lock,
  MessageCircle,
  Share2,
  ShieldAlert,
  Trash2,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { getRankById } from '../data/ranks';
import { extractPurchaseRequestFromMessageText } from '../services/purchaseRequestsService';
import {
  FOUNDER_BADGE_LABEL,
  isFounderEmail,
  isFounderGamerTag,
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import {
  ChatMessage,
  ChatMessageReactionSummary,
  ChatReactionType,
  FriendshipStatus,
  OtherPlayerProfile,
  PurchaseRequestRecord,
  UserProfile,
  VoiceNoteMeta,
} from '../types/codlink';
import {
  ChatReactionCounters,
  ChatReactionPicker,
  ChatReactionTriggerButton,
} from './ChatMessageReactions';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';
import {
  ChatImageBubble,
  ChatImageLightbox,
  VoiceChatBar,
  VoiceNotePlayer,
} from './VoiceChatControls';

interface PrivateChatModalProps {
  targetPlayer: OtherPlayerProfile;
  currentUser: UserProfile;
  friendshipStatus: FriendshipStatus;
  messages: ChatMessage[];
  messageReactions?: Record<string, ChatMessageReactionSummary>;
  purchaseRequests?: PurchaseRequestRecord[];
  initialDraft?: string;
  onSendMessage: (
    text: string,
    voiceNote?: VoiceNoteMeta,
    imageUrl?: string
  ) => void;
  onApprovePurchaseRequest?: (
    req: PurchaseRequestRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onMarkPurchasePending?: (
    req: PurchaseRequestRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onCancelPurchaseRequest?: (
    req: PurchaseRequestRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onToggleMessageReaction?: (
    msg: ChatMessage,
    reaction: ChatReactionType
  ) => void;
  onDeleteMessage?: (msg: ChatMessage) => Promise<boolean> | void;
  onBlockAndReport?: (
    player: OtherPlayerProfile,
    reason: string
  ) => Promise<void> | void;
  onVisitProfile: () => void;
  onOpenSendGift: () => void;
  onMarkMessagesAsRead?: (peerId: string) => void;
  onClose: () => void;
}

const QUICK_REPLIES = [
  '¿Armamos Ranked ahora?',
  '¿Te falta uno en escuadra?',
  '¡Buena partida!',
];

const BLOCK_REASONS = [
  'Acoso o lenguaje tóxico',
  'Spam o enlaces sospechosos',
  'Comportamiento antideportivo',
];

export const PrivateChatModal: React.FC<PrivateChatModalProps> = ({
  targetPlayer,
  currentUser,
  friendshipStatus,
  messages,
  messageReactions = {},
  purchaseRequests = [],
  initialDraft = '',
  onSendMessage,
  onApprovePurchaseRequest,
  onMarkPurchasePending,
  onCancelPurchaseRequest,
  onToggleMessageReaction,
  onDeleteMessage,
  onBlockAndReport,
  onVisitProfile,
  onOpenSendGift,
  onMarkMessagesAsRead,
  onClose,
}) => {
  const [draft, setDraft] = useState(initialDraft);
  const [expandedImageUrl, setExpandedImageUrl] = useState<string | null>(null);
  const [openReactionMsgId, setOpenReactionMsgId] = useState<string | null>(
    null
  );
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(
    null
  );
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [copiedShareMsgId, setCopiedShareMsgId] = useState<string | null>(null);
  const [blockPanelOpen, setBlockPanelOpen] = useState(false);
  const [blockReason, setBlockReason] = useState(BLOCK_REASONS[0]);
  const [blockingUser, setBlockingUser] = useState(false);
  const [purchaseActionBusyId, setPurchaseActionBusyId] = useState<string | null>(
    null
  );
  const [purchaseFeedbackById, setPurchaseFeedbackById] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const targetRank = getRankById(targetPlayer.equippedRankId);
  const strictCurrentIsFounder = isStrictFounderAccount(currentUser);
  const currentIsFounder =
    strictCurrentIsFounder ||
    isFounderEmail(currentUser.email) ||
    Boolean(
      currentUser.isFounder &&
        isFounderGamerTag(currentUser.gamerTag, currentUser.email)
    );
  const targetIsFounder = Boolean(
    targetPlayer.isFounder || isFounderGamerTag(targetPlayer.gamerTag)
  );
  const currentIsVip = isVipActive(
    currentUser.isVip,
    currentUser.vipExpiresAt,
    currentIsFounder
  );
  const targetIsVip = isVipActive(
    targetPlayer.isVip,
    targetPlayer.vipExpiresAt,
    targetIsFounder
  );

  useEffect(() => {
    setDraft(initialDraft);
  }, [initialDraft, targetPlayer.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, targetPlayer.id]);

  const hasUnreadIncoming = messages.some(
    (m) => m.senderId === targetPlayer.id && !m.readAt
  );

  useEffect(() => {
    if (!onMarkMessagesAsRead) return;
    if (document.visibilityState === 'visible') {
      onMarkMessagesAsRead(targetPlayer.id);
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        onMarkMessagesAsRead(targetPlayer.id);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [targetPlayer.id, hasUnreadIncoming, messages.length, onMarkMessagesAsRead]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSendMessage(clean);
    setDraft('');
  };

  const handleShareMessage = async (msg: ChatMessage) => {
    const { cleanText } = extractPurchaseRequestFromMessageText(msg.text);
    const mediaUrl = msg.imageUrl || msg.voiceNote?.audioUrl;
    const shareText = cleanText
      ? cleanText
      : msg.voiceNote
      ? `Nota de voz de ${msg.senderName} en COD LINK (${msg.voiceNote.durationSec}s)`
      : msg.imageUrl
      ? `Imagen compartida por ${msg.senderName} en COD LINK`
      : 'Mensaje de COD LINK';

    const copyFallback = [cleanText, mediaUrl].filter(Boolean).join('\n') || shareText;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `COD LINK · Mensaje de ${msg.senderName}`,
          text: shareText,
          ...(mediaUrl ? { url: mediaUrl } : {}),
        });
        setCopiedShareMsgId(msg.id);
        window.setTimeout(() => {
          setCopiedShareMsgId((prev) => (prev === msg.id ? null : prev));
        }, 1800);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard?.writeText(copyFallback);
      setCopiedShareMsgId(msg.id);
      window.setTimeout(() => {
        setCopiedShareMsgId((prev) => (prev === msg.id ? null : prev));
      }, 1800);
    } catch {
      // ignore clipboard errors in restricted environments
    }
  };

  const handleConfirmDelete = async (msg: ChatMessage) => {
    if (!onDeleteMessage || deletingMsgId) return;
    setDeletingMsgId(msg.id);
    try {
      await onDeleteMessage(msg);
      setConfirmDeleteMsgId(null);
    } finally {
      setDeletingMsgId(null);
    }
  };

  const handleConfirmBlock = async () => {
    if (!onBlockAndReport || targetIsFounder || blockingUser) return;
    setBlockingUser(true);
    try {
      await onBlockAndReport(targetPlayer, blockReason.trim() || BLOCK_REASONS[0]);
      setBlockPanelOpen(false);
    } finally {
      setBlockingUser(false);
    }
  };

  const handlePurchaseDecision = async (
    req: PurchaseRequestRecord,
    decision: 'approve' | 'pending' | 'cancel'
  ) => {
    if (!strictCurrentIsFounder || purchaseActionBusyId) return;
    const handler =
      decision === 'approve'
        ? onApprovePurchaseRequest
        : decision === 'pending'
        ? onMarkPurchasePending
        : onCancelPurchaseRequest;
    if (!handler) return;

    setPurchaseActionBusyId(`${req.id}-${decision}`);
    try {
      const res = await handler(req);
      setPurchaseFeedbackById((prev) => ({
        ...prev,
        [req.id]: res,
      }));
    } finally {
      setPurchaseActionBusyId(null);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="private-chat-title"
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 max-w-full overflow-x-hidden"
      >
        <div className="w-full max-w-full sm:max-w-lg bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl h-[85dvh] sm:h-[560px] flex flex-col overflow-hidden">
          {/* Cabecera del chat privado 1 a 1 */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#222731] flex items-center justify-between gap-2 bg-[#101318]">
            <button
              type="button"
              onClick={onVisitProfile}
              className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
            >
              <OperatorAvatar
                src={targetPlayer.avatarUrl}
                alt={targetPlayer.gamerTag}
                isVip={targetIsVip}
                vipExpiresAt={targetPlayer.vipExpiresAt}
                gender={targetPlayer.gender}
                isFounder={Boolean(targetPlayer.isFounder)}
                founderFrameStyle={targetPlayer.founderFrameStyle}
                size="md"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2
                    id="private-chat-title"
                    className="text-sm font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] transition-colors truncate"
                  >
                    {targetPlayer.gamerTag}
                  </h2>
                  <RankEmblem rank={targetRank} size="xs" />
                  {targetPlayer.isFounder && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                      <Award className="w-2.5 h-2.5" aria-hidden="true" />
                      {FOUNDER_BADGE_LABEL}
                    </span>
                  )}
                  {targetPlayer.isVerifiedCreator && (
                    <VerifiedCreatorBadge size="xs" />
                  )}
                </div>
                <p className="text-[11px] text-[#9CA3AF] truncate flex items-center gap-1">
                  <Lock className="w-3 h-3 text-[#E2A43B] shrink-0" />
                  <span>
                    Privado 1 a 1 ·{' '}
                    {friendshipStatus === 'friends' ? 'Amigos' : targetPlayer.role}
                  </span>
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {!targetIsFounder && onBlockAndReport && (
                <button
                  type="button"
                  onClick={() => setBlockPanelOpen((v) => !v)}
                  aria-label={`Bloquear y reportar a ${targetPlayer.gamerTag}`}
                  title="Bloquear / Reportar"
                  className={`min-h-[36px] px-2 py-1.5 flex items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors ${
                    blockPanelOpen
                      ? 'bg-[#3A161B] border-[#7F2932] text-[#FCA5A5]'
                      : 'bg-[#1A1316] border-[#3B2024] text-[#FCA5A5] hover:bg-[#2A181C]'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Bloquear / Reportar</span>
                </button>
              )}
              <button
                type="button"
                onClick={onVisitProfile}
                aria-label={`Visitar perfil de ${targetPlayer.gamerTag}`}
                title="Visitar perfil"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
              >
                <User className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenSendGift}
                aria-label={`Enviar regalo a ${targetPlayer.gamerTag}`}
                title="Enviar regalo"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#E2A43B] hover:bg-[#1E232C] cursor-pointer"
              >
                <Gift className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar chat privado"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {blockPanelOpen && !targetIsFounder && onBlockAndReport && (
            <div className="px-4 py-3 border-b border-[#4A2227] bg-[#1A1113] space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-[#FCA5A5] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Escudo Anti-Tóxicos · Bloquear y reportar a {targetPlayer.gamerTag}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setBlockPanelOpen(false)}
                  className="text-[11px] text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {BLOCK_REASONS.map((reasonOpt) => (
                  <button
                    key={reasonOpt}
                    type="button"
                    onClick={() => setBlockReason(reasonOpt)}
                    className={`min-h-[28px] px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                      blockReason === reasonOpt
                        ? 'bg-[#3D191E] border-[#B91C1C] text-[#FECACA]'
                        : 'bg-[#120D0E] border-[#2E1E21] text-[#D1D5DB] hover:border-[#5B2A30]'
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
                className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#3B2024] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#EF4444]"
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBlockPanelOpen(false)}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1A1F28] border border-[#2C3442] text-xs text-[#D1D5DB] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={blockingUser}
                  onClick={handleConfirmBlock}
                  className="min-h-[34px] px-3.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                >
                  {blockingUser ? 'Bloqueando...' : 'Confirmar bloqueo y reporte'}
                </button>
              </div>
            </div>
          )}

          {/* Lista de mensajes 1 a 1 */}
          <div
            onClick={() => setOpenReactionMsgId(null)}
            className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 space-y-3 bg-[#0B0D10]"
          >
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6">
                <MessageCircle
                  className="w-8 h-8 text-[#374151] mb-2"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-[#D1D5DB]">
                  Conversación directa con {targetPlayer.gamerTag}
                </p>
                <p className="mt-1 text-xs text-[#6B7280] max-w-xs">
                  Este chat es privado 1 a 1 y se guarda en tu sesión por separado del chat grupal de escuadra.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === currentUser.id;
                const msgReactions = messageReactions[msg.id];
                const isPickerOpen = openReactionMsgId === msg.id;
                const { purchaseRequestId, cleanText } =
                  extractPurchaseRequestFromMessageText(msg.text);
                const matchedPurchase =
                  strictCurrentIsFounder && !isMine
                    ? (purchaseRequestId
                        ? purchaseRequests.find((r) => r.id === purchaseRequestId)
                        : undefined) ||
                      (msg.imageUrl
                        ? purchaseRequests.find(
                            (r) =>
                              r.receiptUrl === msg.imageUrl &&
                              r.userId === msg.senderId
                          )
                        : undefined)
                    : undefined;
                const purchaseFeedback = matchedPurchase
                  ? purchaseFeedbackById[matchedPurchase.id]
                  : undefined;

                return (
                  <div
                    key={msg.id}
                    className={`flex items-end gap-1.5 sm:gap-2 min-w-0 ${
                      isMine ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {!isMine && (
                      <OperatorAvatar
                        src={targetPlayer.avatarUrl}
                        alt={targetPlayer.gamerTag}
                        isVip={targetIsVip}
                        vipExpiresAt={targetPlayer.vipExpiresAt}
                        gender={targetPlayer.gender}
                        isFounder={Boolean(targetPlayer.isFounder)}
                        founderFrameStyle={targetPlayer.founderFrameStyle}
                        size="xs"
                      />
                    )}
                    {isMine && onToggleMessageReaction && (
                      <div className="self-center">
                        <ChatReactionTriggerButton
                          isOpen={isPickerOpen}
                          onToggleOpen={() =>
                            setOpenReactionMsgId((prev) =>
                              prev === msg.id ? null : msg.id
                            )
                          }
                        />
                      </div>
                    )}
                    <div
                      className={`flex flex-col min-w-0 max-w-[74%] sm:max-w-[78%] ${
                        isMine ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        onClick={(e) => {
                          if (!onToggleMessageReaction) return;
                          if (
                            (e.target as HTMLElement).closest(
                              'button, a, audio'
                            )
                          ) {
                            return;
                          }
                          e.stopPropagation();
                          setOpenReactionMsgId((prev) =>
                            prev === msg.id ? null : msg.id
                          );
                        }}
                        className={`max-w-full rounded-2xl px-3.5 py-2.5 text-sm ${
                          onToggleMessageReaction ? 'cursor-pointer' : ''
                        } ${
                          isMine
                            ? 'bg-[#E2A43B] text-[#0B0D10] rounded-br-sm'
                            : 'bg-[#161A21] border border-[#242A35] text-[#F1F3F5] rounded-bl-sm'
                        }`}
                      >
                        {cleanText && (
                          <p className="leading-relaxed break-words whitespace-pre-line">
                            {cleanText}
                          </p>
                        )}
                        {msg.imageUrl && (
                          <ChatImageBubble
                            imageUrl={msg.imageUrl}
                            onExpand={setExpandedImageUrl}
                            variant={isMine ? 'gold' : 'dark'}
                          />
                        )}
                        {!msg.imageUrl && matchedPurchase?.receiptUrl && (
                          <ChatImageBubble
                            imageUrl={matchedPurchase.receiptUrl}
                            onExpand={setExpandedImageUrl}
                            variant="dark"
                          />
                        )}
                        {matchedPurchase && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2.5 p-2.5 rounded-xl bg-[#0D1015] border border-[#E2A43B]/45 space-y-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="inline-flex items-center gap-1 font-bold text-[#FBBF24]">
                                {matchedPurchase.requestType === 'vip' ? (
                                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                <span>{matchedPurchase.packageName}</span>
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                  matchedPurchase.status === 'aprobado'
                                    ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
                                    : matchedPurchase.status === 'cancelado'
                                    ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                                    : 'bg-[#2B2212] border-amber-500/45 text-[#FDE68A]'
                                }`}
                              >
                                {matchedPurchase.status === 'aprobado'
                                  ? 'Aprobado'
                                  : matchedPurchase.status === 'cancelado'
                                  ? 'Cancelado'
                                  : 'Pendiente'}
                              </span>
                            </div>

                            <p className="text-[11px] text-[#9CA3AF]">
                              Jugador:{' '}
                              <strong className="text-[#E5E7EB]">
                                {matchedPurchase.gamerTag}
                              </strong>{' '}
                              · ID: {matchedPurchase.gameId || 'Sin ID'} ·{' '}
                              {matchedPurchase.requestType === 'vip'
                                ? 'VIP 30 días'
                                : `+${matchedPurchase.coinsAmount.toLocaleString(
                                    'es-ES'
                                  )} LC`}{' '}
                              (${matchedPurchase.usdAmount.toFixed(2)} USD)
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={
                                  Boolean(purchaseActionBusyId) ||
                                  matchedPurchase.status === 'aprobado'
                                }
                                onClick={() =>
                                  handlePurchaseDecision(
                                    matchedPurchase,
                                    'approve'
                                  )
                                }
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#05120A] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Check className="w-3 h-3" aria-hidden="true" />
                                <span>
                                  {purchaseActionBusyId ===
                                  `${matchedPurchase.id}-approve`
                                    ? 'Aprobando...'
                                    : 'Aprobar'}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={
                                  Boolean(purchaseActionBusyId) ||
                                  matchedPurchase.status === 'aprobado'
                                }
                                onClick={() =>
                                  handlePurchaseDecision(
                                    matchedPurchase,
                                    'pending'
                                  )
                                }
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#2B2212] hover:bg-[#3A2D16] disabled:opacity-45 border border-[#FACC15]/45 text-[#FDE68A] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                <span>Pendiente</span>
                              </button>

                              <button
                                type="button"
                                disabled={
                                  Boolean(purchaseActionBusyId) ||
                                  matchedPurchase.status === 'aprobado'
                                }
                                onClick={() =>
                                  handlePurchaseDecision(
                                    matchedPurchase,
                                    'cancel'
                                  )
                                }
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#2C1618] hover:bg-[#3D1D20] disabled:opacity-45 border border-[#EF4444]/45 text-[#FCA5A5] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <XCircle className="w-3 h-3" aria-hidden="true" />
                                <span>Cancelar</span>
                              </button>
                            </div>

                            {purchaseFeedback && (
                              <p
                                role="status"
                                className={`text-[11px] px-2 py-1 rounded-lg ${
                                  purchaseFeedback.ok
                                    ? 'bg-[#15291E] text-[#6EE7B7]'
                                    : 'bg-[#2B1618] text-[#FCA5A5]'
                                }`}
                              >
                                {purchaseFeedback.message}
                              </p>
                            )}
                          </div>
                        )}
                        {msg.voiceNote && (
                          <div
                            className={
                              cleanText || msg.imageUrl ? 'mt-2' : ''
                            }
                          >
                            <VoiceNotePlayer
                              voiceNote={msg.voiceNote}
                              variant={isMine ? 'gold' : 'dark'}
                            />
                          </div>
                        )}
                        <div
                          className={`mt-1.5 flex items-center justify-between gap-2 text-[10px] font-mono-tabular ${
                            isMine ? 'text-[#0B0D10]/75' : 'text-[#6B7280]'
                          }`}
                        >
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleShareMessage(msg);
                              }}
                              aria-label="Compartir mensaje"
                              title="Compartir mensaje"
                              className={`min-h-[24px] px-1.5 rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                isMine
                                  ? 'hover:bg-[#0B0D10]/15 text-[#0B0D10]/85'
                                  : 'hover:bg-[#232A36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                              }`}
                            >
                              {copiedShareMsgId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                  <span className="font-sans text-[10px] font-semibold">
                                    Copiado
                                  </span>
                                </>
                              ) : (
                                <Share2 className="w-3 h-3" aria-hidden="true" />
                              )}
                            </button>

                            {(isMine || currentIsFounder) &&
                              onDeleteMessage &&
                              !msg.isOptimistic &&
                              !msg.id.startsWith('pm-opt-') && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteMsgId((prev) =>
                                      prev === msg.id ? null : msg.id
                                    );
                                  }}
                                  aria-label="Eliminar mensaje"
                                  title="Eliminar mensaje"
                                  className={`min-h-[24px] px-1.5 rounded-md inline-flex items-center transition-colors cursor-pointer ${
                                    isMine
                                      ? 'hover:bg-[#0B0D10]/15 text-[#0B0D10]/85 hover:text-[#7F1D1D]'
                                      : 'hover:bg-[#2A181C] text-[#9CA3AF] hover:text-[#FCA5A5]'
                                  }`}
                                >
                                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                                </button>
                              )}
                          </div>

                          <div className="flex items-center gap-1">
                            <span>{msg.timestampLabel}</span>
                            {isMine &&
                              (msg.isOptimistic ||
                              msg.id.startsWith('pm-opt-') ? (
                                <Clock
                                  className="w-3 h-3 opacity-70"
                                  aria-label="Enviando mensaje"
                                />
                              ) : msg.readAt ? (
                                <span
                                  className="inline-flex items-center text-[#0369A1]"
                                  title="Visto"
                                  aria-label="Visto"
                                >
                                  <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center text-[#0B0D10]/75"
                                  title="Enviado"
                                  aria-label="Enviado"
                                >
                                  <Check className="w-3 h-3 stroke-[2.25]" />
                                </span>
                              ))}
                          </div>
                        </div>
                      </div>
                      {confirmDeleteMsgId === msg.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`mt-1 flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#1E1316] border border-[#5B2228] text-[11px] text-[#FECACA] ${
                            isMine ? 'self-end' : 'self-start'
                          }`}
                        >
                          <span>¿Eliminar este mensaje?</span>
                          <button
                            type="button"
                            disabled={deletingMsgId === msg.id}
                            onClick={() => handleConfirmDelete(msg)}
                            className="px-2 py-0.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white font-semibold cursor-pointer"
                          >
                            {deletingMsgId === msg.id ? 'Eliminando...' : 'Eliminar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMsgId(null)}
                            className="px-2 py-0.5 rounded bg-[#232934] text-[#D1D5DB] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}
                      {isPickerOpen && onToggleMessageReaction && (
                        <ChatReactionPicker
                          summary={msgReactions}
                          alignRight={isMine}
                          onSelect={(reaction) => {
                            onToggleMessageReaction(msg, reaction);
                            setOpenReactionMsgId(null);
                          }}
                        />
                      )}
                      {onToggleMessageReaction && (
                        <ChatReactionCounters
                          summary={msgReactions}
                          alignRight={isMine}
                          onToggle={(reaction) =>
                            onToggleMessageReaction(msg, reaction)
                          }
                        />
                      )}
                    </div>
                    {!isMine && onToggleMessageReaction && (
                      <div className="self-center">
                        <ChatReactionTriggerButton
                          isOpen={isPickerOpen}
                          onToggleOpen={() =>
                            setOpenReactionMsgId((prev) =>
                              prev === msg.id ? null : msg.id
                            )
                          }
                        />
                      </div>
                    )}
                    {isMine && (
                      <OperatorAvatar
                        src={currentUser.avatarUrl}
                        alt={currentUser.gamerTag}
                        isVip={currentIsVip}
                        vipExpiresAt={currentUser.vipExpiresAt}
                        gender={currentUser.gender}
                        isFounder={currentIsFounder}
                        founderFrameStyle={currentUser.founderFrameStyle}
                        size="xs"
                      />
                    )}
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Respuestas rápidas tácticas */}
          <div className="px-3 sm:px-4 pt-2.5 pb-1 bg-[#14171C] border-t border-[#222731] flex flex-wrap items-center gap-1.5">
            {QUICK_REPLIES.map((reply) => (
              <button
                key={reply}
                type="button"
                onClick={() => onSendMessage(reply)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#0E1116] hover:bg-[#1C212A] border border-[#262C37] text-[11px] font-medium text-[#D1D5DB] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {reply}
              </button>
            ))}
          </div>

          {/* Input de envío, adjuntar foto y chat de voz */}
          <div className="p-3 sm:p-4 pt-2 bg-[#14171C]">
            <VoiceChatBar
              draft={draft}
              onDraftChange={setDraft}
              onSubmitText={handleSubmit}
              onSendVoiceNote={(voiceNote) => onSendMessage('', voiceNote)}
              onSendImageMessage={(imageUrl, caption) =>
                onSendMessage(caption, undefined, imageUrl)
              }
              placeholder={`Mensaje privado a ${targetPlayer.gamerTag}...`}
              submitAriaLabel="Enviar mensaje privado"
              compact
            />
          </div>
        </div>
      </div>

      <ChatImageLightbox
        imageUrl={expandedImageUrl}
        onClose={() => setExpandedImageUrl(null)}
      />
    </>
  );
};
