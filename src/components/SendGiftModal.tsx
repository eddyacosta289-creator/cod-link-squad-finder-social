import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  MessageCircle,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_GIFTS_CATALOG,
} from '../data/gifts';
import {
  fetchSyncedGiftsCatalogFromSupabase,
  formatGiftDisplayName,
  getCompleteStorageGiftsCatalog,
} from '../services/giftStorageService';
import {
  getGiftFinalPrice,
  resolveGiftXpSummary,
} from '../services/progressionService';
import {
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import {
  UserBundleVouchers,
} from '../services/bundleFulfillmentService';
import {
  GiftItem,
  OtherPlayerProfile,
  UserGiftUnitRecord,
  UserProfile,
} from '../types/codlink';
import { BundleVoucherBanner } from './BundleVoucherBanner';
import { GiftArtwork } from './GiftArtwork';
import { GiftPreviewModal } from './GiftPreviewModal';
import { GiftsGridSkeleton } from './TacticalSkeletons';
import { formatSafeModerationError } from '../utils/moderationGuard';

interface SendGiftModalProps {
  initialRecipient?: OtherPlayerProfile | null;
  initialGiftId?: string;
  initialMode?: 'self' | 'other';
  extraPlayers?: OtherPlayerProfile[];
  blockedIds?: string[];
  profile: UserProfile;
  onSendGift: (
    recipient: OtherPlayerProfile,
    gift: GiftItem
  ) =>
    | Promise<{ ok: boolean; message: string }>
    | { ok: boolean; message: string };
  onBundleGiftRedeemed?: (payload: {
    gift: GiftItem;
    unit: UserGiftUnitRecord;
    vouchers: UserBundleVouchers;
  }) => void;
  onOpenVitrina?: () => void;
  onOpenEconomy: (focus?: 'coins' | 'vip') => void;
  onOpenFounderChat?: () => void;
  onClose: () => void;
}

type GiftFilter = 'Todos' | 'Regalos Tácticos' | 'Regalos VIP Premium' | 'Gratis';
type GiftTargetMode = 'self' | 'other';

export const SendGiftModal: React.FC<SendGiftModalProps> = ({
  initialRecipient,
  initialGiftId,
  initialMode,
  extraPlayers = [],
  blockedIds = [],
  profile,
  onSendGift,
  onBundleGiftRedeemed,
  onOpenVitrina,
  onOpenEconomy,
  onOpenFounderChat,
  onClose,
}) => {
  const selectableRecipients = useMemo(() => {
    const byId = new Map<string, OtherPlayerProfile>();
    for (const p of extraPlayers) {
      if (p.id === profile.id) continue;
      if (p.gamerTag.toLowerCase() === profile.gamerTag.toLowerCase()) continue;
      if (blockedIds.includes(p.id)) continue;
      if (!byId.has(p.id)) {
        byId.set(p.id, p);
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      a.gamerTag.localeCompare(b.gamerTag, 'es')
    );
  }, [extraPlayers, blockedIds, profile.id, profile.gamerTag]);

  const selfAsTarget = useMemo<OtherPlayerProfile>(
    () => ({
      id: profile.id,
      gamerTag: profile.gamerTag,
      codUid: profile.codUid,
      role: profile.role,
      gender: profile.gender ?? null,
      statusText: profile.statusText,
      avatarUrl: profile.avatarUrl,
      equippedRankId: profile.equippedRankId,
      unlockedRankIds: profile.unlockedRankIds,
      xp: profile.xp,
      rankLevel: profile.rankLevel,
      isVip: profile.isVip,
      vipExpiresAt: profile.vipExpiresAt,
      isFounder: profile.isFounder,
      isCreator: profile.isCreator,
      isVerifiedCreator: profile.isVerifiedCreator,
      founderFrameStyle: profile.founderFrameStyle,
      friendsList: [],
      receivedGifts: profile.receivedGifts,
      privacy: profile.privacy,
    }),
    [profile]
  );

  const [targetMode, setTargetMode] = useState<GiftTargetMode>(
    initialMode === 'self'
      ? 'self'
      : initialRecipient
      ? 'other'
      : initialMode ?? 'other'
  );
  const [recipientQuery, setRecipientQuery] = useState('');
  const [recipient, setRecipient] = useState<OtherPlayerProfile | null>(
    initialRecipient && initialRecipient.id !== profile.id
      ? initialRecipient
      : selectableRecipients[0] ?? null
  );
  const completeStorageCatalog = useMemo(
    () => getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG),
    []
  );
  const [filter, setFilter] = useState<GiftFilter>('Todos');
  const [selectedGift, setSelectedGift] = useState<GiftItem>(
    () =>
      completeStorageCatalog.find((g) => g.id === initialGiftId) ??
      completeStorageCatalog.find((g) => g.coinCost === 0 && !g.isVipExclusive) ??
      completeStorageCatalog[0]
  );
  const [sending, setSending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [previewGift, setPreviewGift] = useState<GiftItem | null>(() =>
    initialGiftId
      ? completeStorageCatalog.find((g) => g.id === initialGiftId) ?? null
      : null
  );
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    gift: GiftItem;
  } | null>(null);

  const filteredRecipients = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase();
    if (!q) return selectableRecipients;
    return selectableRecipients.filter(
      (p) =>
        p.gamerTag.toLowerCase().includes(q) ||
        (p.codUid ?? '').toLowerCase().includes(q)
    );
  }, [selectableRecipients, recipientQuery]);

  const isFounderAccount = isStrictFounderAccount(profile);
  const hasVipAccess = isVipActive(
    profile.isVip,
    profile.vipExpiresAt,
    isFounderAccount
  );

  const [syncedAllGifts, setSyncedAllGifts] = useState<GiftItem[]>(
    completeStorageCatalog
  );
  const [catalogLoading, setCatalogLoading] = useState<boolean>(
    completeStorageCatalog.length === 0
  );

  useEffect(() => {
    let active = true;
    setCatalogLoading(completeStorageCatalog.length === 0);
    fetchSyncedGiftsCatalogFromSupabase(ALL_GIFTS_CATALOG)
      .then((items) => {
        if (active && items.length > 0) {
          setSyncedAllGifts(items);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const normalCatalog = useMemo(
    () =>
      syncedAllGifts.filter(
        (g) => !g.isVipExclusive && g.tier !== 'vip'
      ),
    [syncedAllGifts]
  );
  const vipCatalog = useMemo(
    () =>
      syncedAllGifts.filter(
        (g) => Boolean(g.isVipExclusive) || g.tier === 'vip'
      ),
    [syncedAllGifts]
  );

  const isSelfMode = targetMode === 'self';
  const effectiveTarget = isSelfMode ? selfAsTarget : recipient;

  const standardFiltered =
    filter === 'Todos' || filter === 'Regalos Tácticos'
      ? normalCatalog
      : filter === 'Regalos VIP Premium'
      ? []
      : normalCatalog.filter((g) => g.acquisition === filter);

  const vipFiltered =
    filter === 'Todos' || filter === 'Regalos VIP Premium' ? vipCatalog : [];

  // Acceso universal: todos los usuarios pueden comprar/enviar los 25 Regalos VIP pagando LC.
  // Los suscriptores VIP activos reciben -20% automático en Regalos VIP Premium.
  const isSelectedVipGift =
    Boolean(selectedGift.isVipExclusive) || selectedGift.tier === 'vip';
  const selectedFinalPrice = getGiftFinalPrice(
    selectedGift.coinCost,
    isSelectedVipGift ? 'vip' : 'tacticos',
    hasVipAccess,
    isFounderAccount
  );
  const selectedHasVipDiscount =
    !isFounderAccount &&
    hasVipAccess &&
    isSelectedVipGift &&
    selectedFinalPrice < selectedGift.coinCost;
  const insufficientCoins =
    !isFounderAccount &&
    selectedFinalPrice > 0 &&
    profile.linkCoins < selectedFinalPrice;

  const selectedXpInfo = resolveGiftXpSummary(
    selectedGift,
    isFounderAccount,
    isSelfMode
  );

  const handlePrimaryAction = () => {
    if (sending) return;

    if (insufficientCoins) {
      onClose();
      onOpenEconomy('coins');
      return;
    }

    if (!isSelfMode && (!recipient || recipient.id === profile.id)) {
      setFeedback({
        ok: false,
        text: 'Selecciona otro operador registrado para enviarle un regalo.',
        gift: selectedGift,
      });
      return;
    }

    setConfirmOpen(true);
  };

  const handleConfirmSendGift = async () => {
    if (sending || !effectiveTarget) return;
    if (!isSelfMode && effectiveTarget.id === profile.id) return;
    if (profile.isBanned && !isFounderAccount) {
      setFeedback({
        ok: false,
        text: 'Tu cuenta se encuentra suspendida y no puede enviar regalos.',
        gift: selectedGift,
      });
      setConfirmOpen(false);
      return;
    }
    setSending(true);
    try {
      const normalizedGift: GiftItem = {
        ...selectedGift,
        name: formatGiftDisplayName(selectedGift.name) || selectedGift.name,
      };
      const res = await onSendGift(effectiveTarget, normalizedGift);
      setFeedback({
        ok: res.ok,
        text: res.ok
          ? res.message
          : formatSafeModerationError(res.message, 'No se pudo enviar el regalo.'),
        gift: normalizedGift,
      });
      setConfirmOpen(false);
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatSafeModerationError(
          err,
          'Error de red al enviar el regalo. Pulsa Reintentar.'
        ),
        gift: selectedGift,
      });
      setConfirmOpen(false);
    } finally {
      setSending(false);
    }
  };

  const handleSendFromPreview = async (
    target: OtherPlayerProfile,
    giftToSend: GiftItem
  ) => {
    if (sending) return;
    if (profile.isBanned && !isFounderAccount) {
      setFeedback({
        ok: false,
        text: 'Tu cuenta se encuentra suspendida y no puede enviar regalos.',
        gift: giftToSend,
      });
      setPreviewGift(null);
      return;
    }
    setSending(true);
    try {
      const normalizedGift: GiftItem = {
        ...giftToSend,
        name: formatGiftDisplayName(giftToSend.name) || giftToSend.name,
      };
      const res = await onSendGift(target, normalizedGift);
      setFeedback({
        ok: res.ok,
        text: res.ok
          ? res.message
          : formatSafeModerationError(res.message, 'No se pudo enviar el regalo.'),
        gift: normalizedGift,
      });
      setSelectedGift(giftToSend);
      setPreviewGift(null);
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatSafeModerationError(
          err,
          'Error de red al enviar el regalo. Pulsa Reintentar.'
        ),
        gift: giftToSend,
      });
      setPreviewGift(null);
    } finally {
      setSending(false);
    }
  };

  const renderGiftCard = (gift: GiftItem) => {
    const selected = selectedGift.id === gift.id;
    const isFreeGift = gift.coinCost === 0 && !gift.isVipExclusive;
    const isVipGift = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
    const finalPrice = getGiftFinalPrice(
      gift.coinCost,
      isVipGift ? 'vip' : 'tacticos',
      hasVipAccess,
      isFounderAccount
    );
    const hasVipDiscount =
      !isFounderAccount && hasVipAccess && isVipGift && finalPrice < gift.coinCost;
    const xpMeta = resolveGiftXpSummary(gift, isFounderAccount, isSelfMode);
    const priceLabel = isFreeGift
      ? 'GRATIS'
      : `${finalPrice.toLocaleString('es-ES')} LC`;

    return (
      <button
        key={gift.id}
        type="button"
        onClick={() => {
          setSelectedGift(gift);
          setFeedback(null);
          setPreviewGift(gift);
        }}
        className={`relative p-2.5 sm:p-3 rounded-xl border flex flex-col items-center text-center transition-colors cursor-pointer ${
          selected
            ? 'bg-[#1D222B] border-[#3B82F6] ring-1 ring-[#3B82F6]/40'
            : isFreeGift
            ? 'bg-[#101E17] border-[#22C55E]/45 hover:border-[#22C55E]'
            : gift.isVipExclusive
            ? 'bg-[#1B140E] border-[#F97316]/45 hover:border-[#FACC15]'
            : 'bg-[#0F1216] border-[#222731] hover:border-[#3B82F6]/50'
        }`}
      >
        {isFreeGift && (
          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#22C55E]/20 border border-[#22C55E]/60 text-[9px] font-bold tracking-wide text-[#4ADE80]">
            GRATIS
          </span>
        )}
        {hasVipDiscount && (
          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#FACC15]/20 border border-[#FACC15]/60 text-[9px] font-bold tracking-wide text-[#FACC15] leading-none">
            -20% VIP
          </span>
        )}
        <GiftArtwork gift={gift} size="md" />
        <span className="mt-2 w-full text-xs font-semibold leading-snug break-words text-[#F1F3F5]">
          {formatGiftDisplayName(gift.name)}
        </span>
        {hasVipDiscount ? (
          <div className="mt-1 flex items-center justify-center gap-1 flex-wrap font-mono-tabular">
            <span className="text-[10px] text-[#9CA3AF] line-through">
              {gift.coinCost.toLocaleString('es-ES')}
            </span>
            <span className="text-[11px] font-bold text-[#FACC15]">
              {priceLabel}
            </span>
          </div>
        ) : (
          <span
            className={`mt-1 text-[11px] font-mono-tabular font-bold ${
              isFreeGift ? 'text-[#4ADE80]' : 'text-[#FACC15]'
            }`}
          >
            {priceLabel}
          </span>
        )}
        <span className="mt-0.5 text-[10px] text-[#9CA3AF] leading-snug">
          {isFreeGift
            ? `+${xpMeta.senderXp} XP`
            : isSelfMode
            ? `+${xpMeta.senderXp} XP`
            : `+${xpMeta.senderXp} XP / +${xpMeta.receiverXp} XP`}
        </span>
        {isFounderAccount && !isFreeGift && (
          <span className="mt-1 px-1.5 py-0.5 rounded bg-[#FACC15]/15 border border-[#FACC15]/45 text-[10px] font-semibold text-[#FACC15] leading-none">
            Libre (Fundador)
          </span>
        )}
        {gift.isVipExclusive && (
          <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#FB923C]">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>Enviar VIP</span>
          </span>
        )}
      </button>
    );
  };

  const primaryButtonLabel = sending
    ? isSelfMode
      ? 'Procesando compra...'
      : 'Enviando...'
    : insufficientCoins
    ? 'Recargar Link Coins'
    : isSelfMode
    ? isFounderAccount && selectedGift.coinCost > 0
      ? 'Exhibir gratis (Fundador)'
      : selectedGift.coinCost === 0 && !selectedGift.isVipExclusive
      ? 'Exhibir GRATIS (+5 XP)'
      : `Comprar y exhibir · ${selectedFinalPrice.toLocaleString('es-ES')} LC`
    : selectedGift.isVipExclusive
    ? isFounderAccount
      ? `Enviar VIP a ${recipient?.gamerTag || 'Operador'} (Fundador)`
      : recipient
      ? `Enviar VIP a ${recipient.gamerTag} · ${selectedFinalPrice.toLocaleString('es-ES')} LC`
      : `Enviar VIP · ${selectedFinalPrice.toLocaleString('es-ES')} LC`
    : isFounderAccount && selectedGift.coinCost > 0
    ? `Regalar a ${recipient?.gamerTag || 'Operador'} (Fundador)`
    : selectedGift.coinCost === 0 && !selectedGift.isVipExclusive
    ? 'Enviar GRATIS (+5 XP)'
    : recipient
    ? `Enviar a ${recipient.gamerTag} · ${selectedFinalPrice.toLocaleString('es-ES')} LC`
    : `Enviar · ${selectedFinalPrice.toLocaleString('es-ES')} LC`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-gift-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-2xl bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="p-4 sm:p-6 pb-3 border-b border-[#222731]">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E2A43B]">
                <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Catálogo de Regalos · {normalCatalog.length} Regalos Tácticos (incl. Puños GRATIS) +{' '}
                  {vipCatalog.length} Regalos VIP Premium
                </span>
              </div>
              <h2
                id="send-gift-title"
                className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#F1F3F5] leading-tight"
              >
                {isSelfMode
                  ? 'Comprar insignia o regalo para tu Vitrina'
                  : recipient
                  ? `Regalar a ${recipient.gamerTag}`
                  : 'Regalar a otro operador'}
              </h2>
              <div className="mt-1 flex items-center gap-2 text-xs text-[#9CA3AF] flex-wrap">
                <span>
                  Saldo:{' '}
                  <span className="font-mono-tabular text-[#E2A43B] font-semibold">
                    {isFounderAccount
                      ? '∞ Ilimitado (Fundador)'
                      : `${profile.linkCoins.toLocaleString('es-ES')} LC`}
                  </span>
                </span>
                {isVipActive(profile.isVip, profile.vipExpiresAt) &&
                  !isFounderAccount && (
                    <span className="inline-flex items-center gap-1 text-[#FBBF24] font-semibold">
                      · <Crown className="w-3 h-3" /> VIP activo ($10/mes)
                    </span>
                  )}
                {!hasVipAccess && !isFounderAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenEconomy('vip');
                    }}
                    className="inline-flex items-center gap-1 text-[#FBBF24] hover:underline font-semibold cursor-pointer"
                  >
                    · Activar VIP ($10/mes)
                  </button>
                )}
                {isFounderAccount && (
                  <span className="inline-flex items-center gap-1 text-[#FBBF24] font-semibold">
                    · <Award className="w-3 h-3" /> Acceso Fundador libre
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar envío de regalos"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {!isFounderAccount && onOpenFounderChat && (
            <div className="p-3 rounded-xl bg-[#19150E] border border-[#E2A43B]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <MessageCircle
                  className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-[11px] sm:text-xs text-[#E5E7EB] leading-relaxed">
                  ¿Quieres comprar un regalo o paquete de Link Coins? Escríbeme al privado para consultar los métodos de pago disponibles.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFounderChat();
                }}
                className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Escribir al privado</span>
              </button>
            </div>
          )}

          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                feedback.ok
                  ? 'bg-[#1A241E] border-[#2B4736] text-[#A7F3D0]'
                  : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <GiftArtwork
                  gift={feedback.gift}
                  size="sm"
                  hideVipBadge
                />
                <div className="min-w-0">
                  <p className="font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-words">
                      {formatGiftDisplayName(feedback.gift.name)}
                    </span>
                  </p>
                  <p className="text-[11px] opacity-90 leading-snug">
                    {feedback.text}
                  </p>
                </div>
              </div>
              {!feedback.ok && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenEconomy('coins');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#E2A43B] text-[#0B0D10] font-semibold whitespace-nowrap cursor-pointer shrink-0"
                >
                  Recargar LC
                </button>
              )}
            </div>
          )}

          {/* Selector explícito de modalidad: Para mí vs Regalar a otro operador */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-xl bg-[#0D1014] border border-[#222731]">
            <button
              type="button"
              onClick={() => {
                setTargetMode('self');
                setFeedback(null);
              }}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                isSelfMode
                  ? 'bg-[#E2A43B] text-[#0B0D10]'
                  : 'text-[#D1D5DB] hover:bg-[#171C24]'
              }`}
            >
              <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Para mí (Comprar y exhibir)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTargetMode('other');
                setFeedback(null);
              }}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                !isSelfMode
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#D1D5DB] hover:bg-[#171C24]'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Regalar a otro operador</span>
            </button>
          </div>

          {isSelfMode ? (
            <div className="p-3 rounded-xl bg-[#111916] border border-[#22C55E]/35 text-xs text-[#D1FAE5] flex items-center gap-2.5">
              <Sparkles
                className="w-4 h-4 text-[#4ADE80] shrink-0"
                aria-hidden="true"
              />
              <p className="leading-snug">
                El regalo se agregará directo a{' '}
                <strong>tu propia Vitrina del Refugio</strong> para exhibirlo en tu perfil (se registrará como{' '}
                <em>Compra propia</em> en tu historial privado).
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="gift-recipient"
                  className="text-xs font-medium text-[#D1D5DB]"
                >
                  Operador destinatario
                </label>
                <span className="text-[11px] text-[#8B93A1]">
                  {selectableRecipients.length} operadores disponibles
                </span>
              </div>
              {selectableRecipients.length === 0 ? (
                <p className="text-xs text-[#8B93A1] p-3 rounded-xl bg-[#0B0D10] border border-[#252B35]">
                  No hay otros operadores disponibles en este momento. Puedes usar &quot;Para mí (Comprar y exhibir)&quot; mientras se conectan más jugadores.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectableRecipients.length > 5 && (
                    <div className="relative">
                      <Search
                        className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={recipientQuery}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setRecipientQuery(nextVal);
                          const q = nextVal.trim().toLowerCase();
                          const firstMatch = selectableRecipients.find(
                            (p) =>
                              !q ||
                              p.gamerTag.toLowerCase().includes(q) ||
                              (p.codUid ?? '').toLowerCase().includes(q)
                          );
                          if (firstMatch) setRecipient(firstMatch);
                        }}
                        placeholder="Buscar operador por Gamer Tag..."
                        className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                      />
                    </div>
                  )}
                  <select
                    id="gift-recipient"
                    value={recipient?.id ?? ''}
                    onChange={(e) => {
                      const found = selectableRecipients.find(
                        (p) => p.id === e.target.value
                      );
                      if (found) setRecipient(found);
                    }}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                  >
                    {filteredRecipients.length === 0 ? (
                      <option value="">Sin coincidencias</option>
                    ) : (
                      filteredRecipients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.gamerTag} ({p.role})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Banner prioritario de vales pendientes (arriba, justo debajo del selector de destinatario) */}
          <BundleVoucherBanner
            profile={profile}
            compact
            onGiftRedeemed={(payload) => {
              onBundleGiftRedeemed?.(payload);
              setFeedback({
                ok: true,
                text: `¡${formatGiftDisplayName(payload.gift.name)} canjeado con vale de lote y agregado a tu Vitrina!`,
                gift: payload.gift,
              });
            }}
          />

          {/* Filtros por tipo de regalo */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731] overflow-x-auto no-scrollbar">
            {(
              [
                {
                  id: 'Todos',
                  label: `Todos (${normalCatalog.length + vipCatalog.length})`,
                },
                {
                  id: 'Regalos Tácticos',
                  label: `Regalos Tácticos (${normalCatalog.length})`,
                },
                {
                  id: 'Regalos VIP Premium',
                  label: `Regalos VIP Premium (${vipCatalog.length})`,
                },
                {
                  id: 'Gratis',
                  label: `Puños GRATIS (${
                    normalCatalog.filter((g) => g.coinCost === 0).length
                  })`,
                },
              ] as { id: GiftFilter; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                  filter === t.id
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                {t.id === 'Regalos VIP Premium' && (
                  <Crown className="w-3 h-3 text-[#FACC15]" />
                )}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Catálogo Estándar: Regalos Tácticos */}
          {standardFiltered.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#60A5FA]">
                  Regalos Tácticos ({normalCatalog.length})
                </span>
                <span className="text-[11px] text-[#8B93A1]">
                  Puños GRATIS (+5 XP) ·{' '}
                  {normalCatalog.filter((g) => g.coinCost > 0).length} con Link
                  Coins
                </span>
              </div>
              {catalogLoading ? (
                <GiftsGridSkeleton count={8} />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {standardFiltered.map(renderGiftCard)}
                </div>
              )}
            </div>
          )}

          {/* Sección Exclusiva: Regalos VIP Premium */}
          {vipFiltered.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-[#20252E]">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#FB923C]">
                  <Crown className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                  <span>Regalos VIP Premium ({vipCatalog.length})</span>
                </div>
                <span className="text-[11px] text-[#9CA3AF]">
                  {hasVipAccess && !isFounderAccount
                    ? 'Tus Regalos VIP tienen -20% automático'
                    : 'Compra y envío directo con Link Coins para todos'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {vipFiltered.map(renderGiftCard)}
              </div>
            </div>
          )}
        </div>

        {/* Barra inferior con validación de Link Coins */}
        <div className="p-4 sm:p-5 border-t border-[#222731] bg-[#101318] space-y-2.5">
          {feedback && !feedback.ok && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-[#271819] border border-[#5B2228] flex flex-wrap items-center justify-between gap-2 text-xs text-[#FCA5A5]"
            >
              <span className="min-w-0 flex-1">{feedback.text}</span>
              <button
                type="button"
                disabled={sending || !effectiveTarget}
                onClick={handlePrimaryAction}
                className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#3D1D20] hover:bg-[#4F2428] border border-[#EF4444]/45 text-[11px] font-bold text-[#FECACA] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Reintentar</span>
              </button>
            </div>
          )}

          {insufficientCoins && (
            <div className="p-2.5 rounded-xl bg-[#271819] border border-[#5B2228] flex items-center justify-between gap-2 text-xs text-[#FCA5A5]">
              <span>
                Te faltan{' '}
                <strong className="font-mono-tabular">
                  {(selectedFinalPrice - profile.linkCoins).toLocaleString(
                    'es-ES'
                  )}{' '}
                  LC
                </strong>{' '}
                para {isSelfMode ? 'comprar' : 'enviar'} este regalo.
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEconomy('coins');
                }}
                className="px-2.5 py-1 rounded-lg bg-[#E2A43B] text-[#0B0D10] font-semibold whitespace-nowrap cursor-pointer shrink-0"
              >
                Recargar LC
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <GiftArtwork gift={selectedGift} size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F1F3F5] break-words">
                  {formatGiftDisplayName(selectedGift.name)}
                </p>
                <p className="text-[11px] text-[#9CA3AF] font-mono-tabular flex items-center gap-1.5 flex-wrap">
                  <Coins className="w-3 h-3 text-[#E2A43B] shrink-0" />
                  {selectedHasVipDiscount ? (
                    <>
                      <span className="line-through text-[#6B7280]">
                        {selectedGift.coinCost.toLocaleString('es-ES')}
                      </span>
                      <span className="text-[#FACC15] font-bold">
                        {selectedFinalPrice.toLocaleString('es-ES')} LC
                      </span>
                      <span className="px-1 py-0.5 rounded bg-[#FACC15]/20 border border-[#FACC15]/55 text-[9px] font-bold text-[#FACC15] leading-none">
                        -20% VIP
                      </span>
                    </>
                  ) : (
                    <span
                      className={
                        selectedGift.coinCost === 0
                          ? 'text-[#6EE7B7] font-bold'
                          : ''
                      }
                    >
                      {selectedGift.coinCost === 0 && !selectedGift.isVipExclusive
                        ? 'GRATIS (0 LC)'
                        : `${selectedFinalPrice.toLocaleString('es-ES')} LC`}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-0.5 text-[#6EE7B7]">
                    · <Sparkles className="w-3 h-3" />+
                    {selectedXpInfo.senderXp} XP
                    {selectedXpInfo.receiverXp > 0
                      ? ` / +${selectedXpInfo.receiverXp} XP receptor`
                      : ''}
                  </span>
                  {selectedGift.isVipExclusive && (
                    <span className="text-[#FBBF24]">· VIP</span>
                  )}
                  {isFounderAccount && selectedGift.coinCost > 0 && (
                    <span className="text-[#6EE7B7]">· Libre (Fundador)</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 sm:ml-auto">
              <button
                type="button"
                disabled={
                  sending ||
                  (!isSelfMode && !recipient && !insufficientCoins)
                }
                onClick={handlePrimaryAction}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-bold cursor-pointer transition-colors"
              >
                {primaryButtonLabel}
              </button>
            </div>
          </div>
        </div>
      </div>

      {confirmOpen && effectiveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-gift-send-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => {
            if (!sending) setConfirmOpen(false);
          }}
        >
          <div
            className="w-full max-w-sm bg-[#14171C] border border-[#E2A43B]/55 rounded-2xl p-5 space-y-4 shadow-[0_0_28px_rgba(226,164,59,0.2)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FBBF24]">
                <Gift className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isSelfMode
                    ? 'Confirmar compra para tu Vitrina'
                    : 'Confirmar envío de regalo'}
                </span>
              </span>
              <button
                type="button"
                disabled={sending}
                onClick={() => setConfirmOpen(false)}
                aria-label="Cancelar confirmación"
                className="w-8 h-8 rounded-lg bg-[#1C212A] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0E1116] border border-[#242934] flex items-center gap-3">
              <GiftArtwork gift={selectedGift} size="md" />
              <div className="min-w-0 flex-1">
                <h3
                  id="confirm-gift-send-title"
                  className="text-sm font-bold text-[#F1F3F5] break-words"
                >
                  {formatGiftDisplayName(selectedGift.name)}
                </h3>
                <p className="mt-0.5 text-xs text-[#9CA3AF] break-words">
                  {isSelfMode ? (
                    <>
                      Destino:{' '}
                      <span className="text-[#4ADE80] font-semibold">
                        Tu Vitrina del Refugio (Para mí)
                      </span>
                    </>
                  ) : (
                    <>
                      Destinatario:{' '}
                      <span className="text-[#F1F3F5] font-semibold">
                        {effectiveTarget.gamerTag}
                      </span>
                    </>
                  )}
                </p>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap text-xs font-mono-tabular font-semibold text-[#E2A43B]">
                  {isFounderAccount ? (
                    <span>0 LC · Gratis (Fundador)</span>
                  ) : selectedGift.coinCost === 0 && !selectedGift.isVipExclusive ? (
                    <span>GRATIS (0 LC)</span>
                  ) : selectedHasVipDiscount ? (
                    <>
                      <span className="text-[#9CA3AF] line-through">
                        {selectedGift.coinCost.toLocaleString('es-ES')} LC
                      </span>
                      <span className="text-[#FACC15] font-bold">
                        {selectedFinalPrice.toLocaleString('es-ES')} LC
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#FACC15]/20 border border-[#FACC15]/55 text-[9px] font-bold text-[#FACC15] leading-none">
                        -20% VIP
                      </span>
                    </>
                  ) : (
                    <span>{selectedFinalPrice.toLocaleString('es-ES')} LC</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={sending}
                onClick={() => setConfirmOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2B1215] hover:bg-[#3A161A] border border-[#EF4444]/60 text-xs font-semibold text-[#FECACA] cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={handleConfirmSendGift}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {sending
                    ? 'Procesando...'
                    : isSelfMode
                    ? 'Confirmar compra'
                    : 'Confirmar envío'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      {previewGift && (
        <GiftPreviewModal
          gift={previewGift}
          profile={profile}
          selectedRecipient={recipient}
          availableRecipients={selectableRecipients}
          initialMode={targetMode}
          sending={sending}
          onSelectRecipient={(nextRecipient) => setRecipient(nextRecipient)}
          onSendToRecipient={(target, giftToSend) => {
            setTargetMode('other');
            setRecipient(target);
            return handleSendFromPreview(target, giftToSend);
          }}
          onSaveToMyVitrina={(giftToSend) => {
            setTargetMode('self');
            return handleSendFromPreview(selfAsTarget, giftToSend);
          }}
          onVoucherRedeemed={(payload) => {
            onBundleGiftRedeemed?.(payload);
            setFeedback({
              ok: true,
              text: `¡${formatGiftDisplayName(payload.gift.name)} canjeado con vale de lote y agregado a tu Vitrina!`,
              gift: payload.gift,
            });
          }}
          onOpenVitrina={
            onOpenVitrina
              ? () => {
                  setPreviewGift(null);
                  onClose();
                  onOpenVitrina();
                }
              : undefined
          }
          onOpenEconomy={(focus) => {
            setPreviewGift(null);
            onClose();
            onOpenEconomy(focus);
          }}
          onOpenFounderChat={
            onOpenFounderChat
              ? () => {
                  setPreviewGift(null);
                  onClose();
                  onOpenFounderChat();
                }
              : undefined
          }
          onClose={() => {
            if (!sending) setPreviewGift(null);
          }}
        />
      )}
    </div>
  );
};
