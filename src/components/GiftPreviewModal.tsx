import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  Info,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { TACTICAL_GIFT_MIN_LC_RULE } from '../data/seedFeed';
import {
  BUNDLE_VOUCHERS_UPDATED_EVENT,
  UserBundleVouchers,
  getUserBundleVouchers,
  redeemBundleVoucherGift,
  refreshUserBundleVouchersFromSupabase,
} from '../services/bundleFulfillmentService';
import {
  formatGiftDisplayName,
  getAuthoritativeGiftPrice,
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
  GiftItem,
  OtherPlayerProfile,
  UserGiftUnitRecord,
  UserProfile,
} from '../types/codlink';
import { GiftArtwork } from './GiftArtwork';
import { getGiftDescription } from './ReceivedGiftDetailModal';

interface GiftPreviewModalProps {
  gift: GiftItem;
  profile: UserProfile;
  selectedRecipient?: OtherPlayerProfile | null;
  availableRecipients?: OtherPlayerProfile[];
  initialMode?: 'other' | 'self';
  sending?: boolean;
  isOwnedInVitrina?: boolean;
  onSelectRecipient?: (recipient: OtherPlayerProfile) => void;
  onSendToRecipient: (
    recipient: OtherPlayerProfile,
    gift: GiftItem
  ) => Promise<void> | void;
  onSaveToMyVitrina: (gift: GiftItem) => Promise<void> | void;
  onVoucherRedeemed?: (payload: {
    gift: GiftItem;
    unit: UserGiftUnitRecord;
    vouchers: UserBundleVouchers;
  }) => void;
  onOpenVitrina?: () => void;
  onOpenEconomy: (focus?: 'coins' | 'vip') => void;
  onOpenFounderChat?: () => void;
  onClose: () => void;
}

export const GiftPreviewModal: React.FC<GiftPreviewModalProps> = ({
  gift,
  profile,
  selectedRecipient = null,
  availableRecipients = [],
  initialMode,
  sending = false,
  isOwnedInVitrina,
  onSelectRecipient,
  onSendToRecipient,
  onSaveToMyVitrina,
  onVoucherRedeemed,
  onOpenVitrina,
  onOpenEconomy,
  onOpenFounderChat,
  onClose,
}) => {
  const [targetMode, setTargetMode] = useState<'other' | 'self'>(
    initialMode ?? (selectedRecipient ? 'other' : availableRecipients.length > 0 ? 'other' : 'self')
  );
  const [localRecipientId, setLocalRecipientId] = useState<string>(
    selectedRecipient?.id ?? availableRecipients[0]?.id ?? ''
  );
  const [vouchers, setVouchers] = useState<UserBundleVouchers>(() =>
    getUserBundleVouchers(profile.id)
  );
  const [redeemingVoucher, setRedeemingVoucher] = useState(false);
  const [voucherFeedback, setVoucherFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setVouchers(getUserBundleVouchers(profile.id));
    let cancelled = false;
    refreshUserBundleVouchersFromSupabase(profile.id)
      .then((next) => {
        if (!cancelled) setVouchers(next);
      })
      .catch(() => {});
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<UserBundleVouchers>).detail;
      if (detail && detail.userId === profile.id) {
        setVouchers(detail);
      } else {
        setVouchers(getUserBundleVouchers(profile.id));
      }
    };
    window.addEventListener(BUNDLE_VOUCHERS_UPDATED_EVENT, onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(BUNDLE_VOUCHERS_UPDATED_EVENT, onUpdated);
    };
  }, [profile.id]);

  const isFounderAccount = isStrictFounderAccount(profile);
  const hasVipAccess = isVipActive(
    profile.isVip,
    profile.vipExpiresAt,
    isFounderAccount
  );

  const isVipGift = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
  const baseCoinCost = getAuthoritativeGiftPrice(gift.id, gift.coinCost);
  const isFreeGift = baseCoinCost === 0 && !isVipGift;
  const displayName = formatGiftDisplayName(gift.name) || gift.name;
  const ownedInVitrina =
    typeof isOwnedInVitrina === 'boolean'
      ? isOwnedInVitrina
      : profile.receivedGifts.some((g) => g.giftId === gift.id && g.count > 0);
  const eligibleVoucherKind: 'tactical' | 'vip' | null = isVipGift
    ? 'vip'
    : !isFreeGift && baseCoinCost >= TACTICAL_GIFT_MIN_LC_RULE
    ? 'tactical'
    : null;
  const availableVoucherCount =
    eligibleVoucherKind === 'vip'
      ? vouchers.vip_picks_remaining
      : eligibleVoucherKind === 'tactical'
      ? vouchers.tactical_picks_remaining
      : 0;
  const canRedeemWithVoucher =
    Boolean(eligibleVoucherKind) &&
    availableVoucherCount > 0 &&
    !redeemingVoucher &&
    !sending;

  const handleRedeemVoucher = async () => {
    if (!eligibleVoucherKind || !canRedeemWithVoucher) return;
    setVoucherFeedback(null);
    setRedeemingVoucher(true);
    try {
      const res = await redeemBundleVoucherGift({
        profile,
        kind: eligibleVoucherKind,
        gift,
      });
      setVouchers(res.vouchers);
      setVoucherFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.unit && onVoucherRedeemed) {
        onVoucherRedeemed({
          gift,
          unit: res.unit,
          vouchers: res.vouchers,
        });
      }
    } finally {
      setRedeemingVoucher(false);
    }
  };

  const finalPrice = getGiftFinalPrice(
    baseCoinCost,
    isVipGift ? 'vip' : 'tacticos',
    hasVipAccess,
    isFounderAccount
  );
  const hasVipDiscount =
    !isFounderAccount && hasVipAccess && isVipGift && finalPrice < baseCoinCost;
  const insufficientCoins =
    !isFounderAccount && finalPrice > 0 && profile.linkCoins < finalPrice;

  const resolvedRecipients = useMemo(() => {
    const byId = new Map<string, OtherPlayerProfile>();
    if (selectedRecipient && selectedRecipient.id !== profile.id) {
      byId.set(selectedRecipient.id, selectedRecipient);
    }
    for (const p of availableRecipients) {
      if (p.id === profile.id) continue;
      if (p.gamerTag.toLowerCase() === profile.gamerTag.toLowerCase()) continue;
      if (!byId.has(p.id)) {
        byId.set(p.id, p);
      }
    }
    return Array.from(byId.values());
  }, [availableRecipients, profile.gamerTag, profile.id, selectedRecipient]);

  const activeRecipient =
    resolvedRecipients.find((p) => p.id === localRecipientId) ??
    selectedRecipient ??
    resolvedRecipients[0] ??
    null;

  const xpForSend = resolveGiftXpSummary(gift, isFounderAccount, false);
  const xpForSelf = resolveGiftXpSummary(gift, isFounderAccount, true);
  const activeXp = targetMode === 'self' ? xpForSelf : xpForSend;

  const canSendToOther =
    Boolean(activeRecipient) &&
    activeRecipient?.id !== profile.id &&
    !insufficientCoins &&
    !sending;
  const canSaveSelf = !insufficientCoins && !sending;

  const handleRecipientChange = (nextId: string) => {
    setLocalRecipientId(nextId);
    const found = resolvedRecipients.find((p) => p.id === nextId);
    if (found && onSelectRecipient) {
      onSelectRecipient(found);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gift-preview-modal-title"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      onClick={() => {
        if (!sending) onClose();
      }}
    >
      <div
        className={`w-full max-w-lg rounded-3xl border overflow-hidden shadow-2xl my-auto ${
          isVipGift
            ? 'bg-gradient-to-b from-[#1B140E] via-[#13151B] to-[#0E1015] border-[#F97316]/65 shadow-[0_0_48px_rgba(249,115,22,0.25)]'
            : isFreeGift
            ? 'bg-gradient-to-b from-[#0E1B14] via-[#13161C] to-[#0E1015] border-[#22C55E]/55 shadow-[0_0_40px_rgba(34,197,94,0.18)]'
            : 'bg-gradient-to-b from-[#111927] via-[#13161C] to-[#0E1015] border-[#3B82F6]/55 shadow-[0_0_40px_rgba(59,130,246,0.2)]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-5 pt-4 pb-3 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            {isVipGift ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F97316]/20 border border-[#F97316]/55 text-[11px] font-bold text-[#FACC15]">
                <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Regalo VIP Premium</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#2563EB]/20 border border-[#3B82F6]/50 text-[11px] font-bold text-[#93C5FD]">
                <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Regalo Táctico</span>
              </span>
            )}
            {isFreeGift && (
              <span className="px-2 py-0.5 rounded-md bg-[#22C55E]/20 border border-[#22C55E]/60 text-[10px] font-bold text-[#4ADE80]">
                GRATIS
              </span>
            )}
            {hasVipDiscount && (
              <span className="px-2 py-0.5 rounded-md bg-[#FACC15]/20 border border-[#FACC15]/60 text-[10px] font-bold text-[#FACC15]">
                -20% VIP
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            aria-label="Cerrar vista ampliada del regalo"
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 text-[#D1D5DB] hover:text-white flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido principal */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[82dvh] overflow-y-auto">
          {/* Imagen destacada en tamaño grande */}
          <div
            className={`relative mx-auto w-full max-w-[260px] h-[220px] sm:h-[248px] rounded-2xl border flex items-center justify-center overflow-hidden ${
              isVipGift
                ? 'bg-[radial-gradient(circle_at_center,rgba(250,204,21,0.18),rgba(20,14,10,0.92)_72%)] border-[#FACC15]/35'
                : isFreeGift
                ? 'bg-[radial-gradient(circle_at_center,rgba(34,197,94,0.18),rgba(11,17,14,0.92)_72%)] border-[#22C55E]/35'
                : 'bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.18),rgba(11,15,24,0.92)_72%)] border-[#3B82F6]/30'
            }`}
          >
            {isFounderAccount && !isFreeGift && (
              <span className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FACC15]/20 border border-[#FACC15]/55 text-[10px] font-bold text-[#FACC15]">
                <Award className="w-3 h-3" aria-hidden="true" />
                <span>Libre (Fundador)</span>
              </span>
            )}
            <div className="transform scale-[1.55] sm:scale-[1.75] flex items-center justify-center pointer-events-none select-none">
              <GiftArtwork gift={gift} size="xl" hideVipBadge />
            </div>
          </div>

          {/* Nombre, precio y XP */}
          <div className="text-center space-y-2">
            <h2
              id="gift-preview-modal-title"
              className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5] leading-tight break-words"
            >
              {displayName}
            </h2>

            <p className="text-xs sm:text-sm text-[#D1D5DB] max-w-md mx-auto leading-relaxed">
              {getGiftDescription(gift)}
            </p>

            <div className="pt-1 flex items-center justify-center gap-2.5 flex-wrap font-mono-tabular">
              {isFounderAccount ? (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#FACC15]/15 border border-[#FACC15]/50 text-[#FACC15]">
                  <Coins className="w-4 h-4" aria-hidden="true" />
                  <span className="text-base font-bold">Libre (Fundador)</span>
                  <span className="text-xs opacity-80">· 0 LC</span>
                </div>
              ) : isFreeGift ? (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/50 text-[#4ADE80] text-base font-bold">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>GRATIS (0 LC)</span>
                </div>
              ) : hasVipDiscount ? (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#1F1A10] border border-[#FACC15]/55">
                  <Coins className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
                  <span className="text-sm text-[#9CA3AF] line-through">
                    {baseCoinCost.toLocaleString('es-ES')} LC
                  </span>
                  <span className="text-lg font-bold text-[#FACC15]">
                    {finalPrice.toLocaleString('es-ES')} LC
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#FACC15]/25 border border-[#FACC15]/60 text-[10px] font-bold text-[#FACC15]">
                    -20% VIP
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#181B22] border border-[#FACC15]/40 text-[#FACC15] text-lg font-bold">
                  <Coins className="w-4 h-4" aria-hidden="true" />
                  <span>{finalPrice.toLocaleString('es-ES')} LC</span>
                </div>
              )}
            </div>

            <p className="text-xs text-[#6EE7B7] inline-flex items-center gap-1 justify-center">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                +{activeXp.senderXp} XP al enviar
                {activeXp.receiverXp > 0
                  ? ` · +${activeXp.receiverXp} XP para el destinatario`
                  : ''}
              </span>
            </p>
          </div>

          {/* Selector rápido de destino */}
          <div className="p-3.5 rounded-2xl bg-[#0B0D12] border border-[#232834] space-y-3">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#14171D] border border-[#222731]">
              <button
                type="button"
                onClick={() => setTargetMode('other')}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  targetMode === 'other'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Destinatario</span>
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('self')}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  targetMode === 'self'
                    ? 'bg-[#E2A43B] text-[#0B0D10]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Para mí / Mi vitrina</span>
              </button>
            </div>

            {targetMode === 'other' ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
                  <span>Operador destinatario</span>
                  {activeRecipient && (
                    <span className="text-[#4ADE80] font-semibold">
                      Seleccionado: {activeRecipient.gamerTag}
                    </span>
                  )}
                </div>
                {resolvedRecipients.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF] py-1">
                    No hay destinatarios disponibles ahora. Puedes guardarlo en{' '}
                    <strong className="text-[#F1F3F5]">Para mí / Mi vitrina</strong>.
                  </p>
                ) : resolvedRecipients.length === 1 ? (
                  <div className="px-3 py-2 rounded-xl bg-[#14171D] border border-[#2B3342] text-xs font-semibold text-[#F1F3F5] flex items-center justify-between">
                    <span>{resolvedRecipients[0].gamerTag}</span>
                    <span className="text-[11px] text-[#9CA3AF]">
                      {resolvedRecipients[0].role}
                    </span>
                  </div>
                ) : (
                  <select
                    value={activeRecipient?.id ?? ''}
                    onChange={(e) => handleRecipientChange(e.target.value)}
                    aria-label="Seleccionar operador destinatario"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#14171D] border border-[#2B3342] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#3B82F6]"
                  >
                    {resolvedRecipients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.gamerTag} ({p.role})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#D1FAE5] leading-snug">
                Se agregará directamente a <strong className="text-[#4ADE80]">tu Vitrina del Refugio</strong> para exhibirlo en tu perfil.
              </p>
            )}
          </div>

          {/* Aviso de solo exhibición en vitrina */}
          <div className="p-3 rounded-xl bg-[#161820] border border-[#2D3546] flex items-start gap-2.5 text-[11px] text-[#CBD5E1]">
            <Info className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-snug">
              Los regalos guardados en vitrina son <strong>solo de exhibición</strong>: no se pueden reenviar ni regalar a otros operadores.
            </p>
          </div>

          {/* Advertencia de saldo insuficiente */}
          {insufficientCoins && (
            <div className="p-3 rounded-xl bg-[#2B1215] border border-[#EF4444]/60 flex flex-wrap items-center justify-between gap-2 text-xs text-[#FECACA]">
              <span>
                Saldo insuficiente: te faltan{' '}
                <strong className="font-mono-tabular">
                  {(finalPrice - profile.linkCoins).toLocaleString('es-ES')} LC
                </strong>
                .
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEconomy('coins');
                }}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] font-bold cursor-pointer"
              >
                Recargar Link Coins
              </button>
            </div>
          )}

          {/* Consulta de compra directa con el Fundador */}
          {!isFounderAccount && onOpenFounderChat && (
            <div className="p-3 rounded-xl bg-[#19150E] border border-[#E2A43B]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <MessageCircle
                  className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-[11px] text-[#E5E7EB] leading-relaxed">
                  ¿Quieres comprar un regalo o paquete de Link Coins? Escríbeme al privado para consultar los métodos de pago disponibles.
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

          {/* Feedback de canje con vale */}
          {voucherFeedback && (
            <div
              role={voucherFeedback.ok ? 'status' : 'alert'}
              className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                voucherFeedback.ok
                  ? 'bg-[#12261C] border-emerald-500/50 text-[#A7F3D0]'
                  : 'bg-[#2C1618] border-[#7F2932] text-[#FCA5A5]'
              }`}
            >
              {voucherFeedback.ok && (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#34D399]" />
              )}
              <span>{voucherFeedback.message}</span>
            </div>
          )}

          {/* Canje directo con vale de lote (si tiene vales disponibles) */}
          {eligibleVoucherKind && availableVoucherCount > 0 && (
            <button
              type="button"
              disabled={!canRedeemWithVoucher}
              onClick={handleRedeemVoucher}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#E2A43B] hover:brightness-105 disabled:opacity-50 text-[#0A0D12] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-all shadow-[0_0_20px_rgba(245,196,81,0.22)]"
            >
              <Ticket className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {redeemingVoucher
                  ? 'Canjeando vale...'
                  : `Canjear con vale de lote (${availableVoucherCount} disponible${
                      availableVoucherCount === 1 ? '' : 's'
                    })`}
              </span>
            </button>
          )}

          {/* Botones de acción principales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={!canSendToOther}
              onClick={() => {
                if (activeRecipient) {
                  void onSendToRecipient(activeRecipient, gift);
                }
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {sending && targetMode === 'other'
                  ? 'Enviando...'
                  : activeRecipient
                  ? isFreeGift
                    ? 'Enviar GRATIS'
                    : `Enviar con LC`
                  : 'Elige destinatario'}
              </span>
            </button>

            <button
              type="button"
              disabled={!canSaveSelf}
              onClick={() => {
                void onSaveToMyVitrina(gift);
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1A2433] hover:bg-[#233146] border border-[#F5C451]/55 disabled:opacity-45 text-[#FDE68A] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <ShieldCheck className="w-4 h-4 shrink-0 text-[#F5C451]" aria-hidden="true" />
              <span>
                {sending && targetMode === 'self'
                  ? 'Guardando...'
                  : ownedInVitrina
                  ? 'Agregar otro a mi Vitrina'
                  : 'Agregar a mi Vitrina'}
              </span>
            </button>
          </div>

          {ownedInVitrina && onOpenVitrina && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenVitrina();
              }}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#12261C] hover:bg-[#193527] border border-emerald-500/45 text-[#6EE7B7] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Gift className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ver en mi Vitrina</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
