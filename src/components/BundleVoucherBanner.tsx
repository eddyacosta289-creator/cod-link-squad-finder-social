import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Gift,
  Medal,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import { TACTICAL_GIFT_MIN_LC_RULE } from '../data/seedFeed';
import {
  BUNDLE_VOUCHERS_UPDATED_EVENT,
  UserBundleVouchers,
  computeWalletPendingBadgeBreakdown,
  getEligibleVoucherGifts,
  getUserBundleVouchers,
  hasPendingUserBundleVouchers,
  reconcileApprovedBundleVouchersForUser,
  redeemBundleVoucherGift,
  refreshUserBundleVouchersFromSupabase,
} from '../services/bundleFulfillmentService';
import { formatGiftDisplayName } from '../services/giftStorageService';
import {
  GiftItem,
  PurchaseRequestRecord,
  UserGiftUnitRecord,
  UserProfile,
} from '../types/codlink';
import { BundleMedalRedeemModal } from './BundleMedalRedeemModal';
import { GiftArtwork } from './GiftArtwork';
import { getGiftDescription } from './ReceivedGiftDetailModal';

interface BundleVoucherBannerProps {
  profile: UserProfile;
  externalOpenToken?: number;
  externalOpenKind?: 'tactical' | 'vip';
  highlightLabel?: string;
  compact?: boolean;
  onGiftRedeemed?: (payload: {
    gift: GiftItem;
    unit: UserGiftUnitRecord;
    vouchers: UserBundleVouchers;
  }) => void;
  onVouchersChanged?: (vouchers: UserBundleVouchers) => void;
  wheelExtraTickets?: number;
  onOpenWheel?: () => void;
  onOpenMedals?: () => void;
  approvedRequests?: PurchaseRequestRecord[];
}

export const BundleVoucherBanner: React.FC<BundleVoucherBannerProps> = ({
  profile,
  externalOpenToken = 0,
  externalOpenKind,
  highlightLabel,
  compact = false,
  onGiftRedeemed,
  onVouchersChanged,
  wheelExtraTickets = 0,
  onOpenWheel,
  onOpenMedals,
  approvedRequests,
}) => {
  const [vouchers, setVouchers] = useState<UserBundleVouchers>(() =>
    getUserBundleVouchers(profile.id)
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [medalPickerOpen, setMedalPickerOpen] = useState(false);
  const [pickerKind, setPickerKind] = useState<'tactical' | 'vip'>('tactical');
  const [redeemingGiftId, setRedeemingGiftId] = useState<string | null>(null);
  const [inspectedGift, setInspectedGift] = useState<GiftItem | null>(null);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const onVouchersChangedRef = useRef(onVouchersChanged);
  onVouchersChangedRef.current = onVouchersChanged;

  useEffect(() => {
    const initial = getUserBundleVouchers(profile.id);
    setVouchers(initial);
    onVouchersChangedRef.current?.(initial);
    let cancelled = false;
    const syncPromise =
      approvedRequests && approvedRequests.length > 0
        ? reconcileApprovedBundleVouchersForUser(profile.id, approvedRequests)
        : refreshUserBundleVouchersFromSupabase(profile.id);
    syncPromise
      .then((next) => {
        if (!cancelled) {
          setVouchers(next);
          onVouchersChangedRef.current?.(next);
        }
      })
      .catch(() => {});

    const handleUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<UserBundleVouchers>).detail;
      const next =
        detail && detail.userId === profile.id
          ? detail
          : getUserBundleVouchers(profile.id);
      setVouchers(next);
      onVouchersChangedRef.current?.(next);
    };
    window.addEventListener(BUNDLE_VOUCHERS_UPDATED_EVENT, handleUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(BUNDLE_VOUCHERS_UPDATED_EVENT, handleUpdated);
    };
  }, [profile.id, approvedRequests]);

  useEffect(() => {
    if (!externalOpenToken) return;
    setFeedback(null);
    const current = getUserBundleVouchers(profile.id);
    setVouchers(current);
    const preferredKind =
      externalOpenKind &&
      ((externalOpenKind === 'vip' && current.vip_picks_remaining > 0) ||
        (externalOpenKind === 'tactical' &&
          current.tactical_picks_remaining > 0))
        ? externalOpenKind
        : current.tactical_picks_remaining > 0
        ? 'tactical'
        : current.vip_picks_remaining > 0
        ? 'vip'
        : externalOpenKind ?? 'tactical';
    setPickerKind(preferredKind);
    setPickerOpen(true);
    refreshUserBundleVouchersFromSupabase(profile.id)
      .then((fresh) => {
        setVouchers(fresh);
        if (
          preferredKind === 'tactical' &&
          fresh.tactical_picks_remaining <= 0 &&
          fresh.vip_picks_remaining > 0
        ) {
          setPickerKind('vip');
        } else if (
          preferredKind === 'vip' &&
          fresh.vip_picks_remaining <= 0 &&
          fresh.tactical_picks_remaining > 0
        ) {
          setPickerKind('tactical');
        }
      })
      .catch(() => {});
  }, [externalOpenToken, externalOpenKind, profile.id]);

  const tacticalEligible = useMemo(
    () => getEligibleVoucherGifts('tactical'),
    []
  );
  const vipEligible = useMemo(() => getEligibleVoucherGifts('vip'), []);

  const pendingCounts = computeWalletPendingBadgeBreakdown(
    vouchers,
    wheelExtraTickets
  );
  const hasPending = hasPendingUserBundleVouchers(vouchers);
  const pendingMedals = pendingCounts.medals;
  const hasExtraTickets = pendingCounts.wheelTickets > 0;

  if (!hasPending && !hasExtraTickets && !pickerOpen && !medalPickerOpen) {
    return null;
  }

  const closePicker = () => {
    if (redeemingGiftId) return;
    setPickerOpen(false);
    setInspectedGift(null);
    const current = getUserBundleVouchers(profile.id);
    setVouchers(current);
    onVouchersChanged?.(current);
    refreshUserBundleVouchersFromSupabase(profile.id)
      .then((fresh) => {
        setVouchers(fresh);
        onVouchersChanged?.(fresh);
      })
      .catch(() => {});
  };

  const openPicker = (kind: 'tactical' | 'vip') => {
    setFeedback(null);
    setPickerKind(kind);
    setPickerOpen(true);
  };

  const activeRemaining =
    pickerKind === 'vip'
      ? vouchers.vip_picks_remaining
      : vouchers.tactical_picks_remaining;

  const activeCatalog =
    pickerKind === 'vip' ? vipEligible : tacticalEligible;

  const handleConfirmRedeem = async (gift: GiftItem) => {
    if (redeemingGiftId || activeRemaining <= 0) return;
    setFeedback(null);
    setRedeemingGiftId(gift.id);
    try {
      const res = await redeemBundleVoucherGift({
        profile,
        kind: pickerKind,
        gift,
      });
      setVouchers(res.vouchers);
      onVouchersChanged?.(res.vouchers);
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.unit && onGiftRedeemed) {
        onGiftRedeemed({
          gift,
          unit: res.unit,
          vouchers: res.vouchers,
        });
      }
    } finally {
      setRedeemingGiftId(null);
    }
  };

  return (
    <>
      {(hasPending || hasExtraTickets) && (
        <div
          className={`hud-panel-gold hud-bevel-sm border border-[#F5C451]/75 shadow-[0_0_24px_rgba(245,196,81,0.16)] ${
            compact ? 'p-3 space-y-2' : 'p-4 space-y-3'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#F5C451]/20 border border-[#F5C451]/55 flex items-center justify-center shrink-0">
                <Ticket className="w-4 h-4 text-[#F5C451]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F5C451] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{highlightLabel || 'Vales y tickets pendientes'}</span>
                </p>
                <p className="mt-0.5 text-xs sm:text-sm font-semibold text-[#F1F3F5] leading-snug">
                  Tienes{' '}
                  {(() => {
                    const parts: React.ReactNode[] = [];
                    if (vouchers.tactical_picks_remaining > 0) {
                      parts.push(
                        <span key="tac">
                          <span className="font-mono-tabular text-[#6EE7B7]">
                            {vouchers.tactical_picks_remaining}
                          </span>{' '}
                          táctico{vouchers.tactical_picks_remaining === 1 ? '' : 's'}
                        </span>
                      );
                    }
                    if (vouchers.vip_picks_remaining > 0) {
                      parts.push(
                        <span key="vip">
                          <span className="font-mono-tabular text-[#F5C451]">
                            {vouchers.vip_picks_remaining}
                          </span>{' '}
                          VIP
                        </span>
                      );
                    }
                    if (pendingMedals > 0) {
                      parts.push(
                        <span key="med">
                          <span className="font-mono-tabular text-[#FDBA74]">
                            {pendingMedals}
                          </span>{' '}
                          medalla{pendingMedals === 1 ? '' : 's'}
                        </span>
                      );
                    }
                    if (pendingCounts.wheelTickets > 0) {
                      parts.push(
                        <span key="wheel">
                          <span className="font-mono-tabular text-[#67E8F9]">
                            {pendingCounts.wheelTickets}
                          </span>{' '}
                          ticket{pendingCounts.wheelTickets === 1 ? '' : 's'} de ruleta
                        </span>
                      );
                    }
                    return parts.map((node, idx) => (
                      <React.Fragment key={idx}>
                        {idx > 0 && idx === parts.length - 1
                          ? ' y '
                          : idx > 0
                          ? ', '
                          : ''}
                        {node}
                      </React.Fragment>
                    ));
                  })()}{' '}
                  pendientes.
                </p>
                {pendingMedals > 0 && (
                  <p className="mt-1 text-[11px] font-medium text-[#FDBA74] inline-flex items-center gap-1">
                    <Medal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {pendingMedals} medalla{pendingMedals === 1 ? '' : 's'} de tu lote pendiente{pendingMedals === 1 ? '' : 's'} de asignación.
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {vouchers.tactical_picks_remaining > 0 && (
                <button
                  type="button"
                  onClick={() => openPicker('tactical')}
                  className="min-h-[38px] px-3 py-1.5 hud-bevel-btn bg-[#13291E] hover:bg-[#1A3829] border border-emerald-500/60 text-[#6EE7B7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Elegir Tácticos ({vouchers.tactical_picks_remaining})
                  </span>
                </button>
              )}
              {vouchers.vip_picks_remaining > 0 && (
                <button
                  type="button"
                  onClick={() => openPicker('vip')}
                  className="min-h-[38px] px-3 py-1.5 hud-bevel-btn bg-[#F5C451] hover:bg-[#FFD166] text-[#0A0D12] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Elegir VIP ({vouchers.vip_picks_remaining})</span>
                </button>
              )}
              {pendingMedals > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenMedals) {
                      onOpenMedals();
                    } else {
                      setMedalPickerOpen(true);
                    }
                  }}
                  className="min-h-[38px] px-3 py-1.5 hud-bevel-btn bg-[#2B1D0E] hover:bg-[#3A2713] border border-[#FDBA74]/55 text-[#FDBA74] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Medal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Medallas ({pendingMedals})</span>
                </button>
              )}
              {hasExtraTickets && onOpenWheel && (
                <button
                  type="button"
                  onClick={onOpenWheel}
                  className="min-h-[38px] px-3 py-1.5 hud-bevel-btn bg-[#0B2230] hover:bg-[#103044] border border-[#00E5FF]/55 text-[#67E8F9] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ruleta ({pendingCounts.wheelTickets})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Canjear regalos de tu lote"
          className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => {
            if (!redeemingGiftId && !inspectedGift) closePicker();
          }}
        >
          <div
            className="w-full sm:max-w-2xl bg-[#0F131A] border-t sm:border border-[#F5C451]/55 rounded-t-3xl sm:rounded-2xl max-h-[90dvh] flex flex-col overflow-hidden shadow-[0_0_40px_rgba(245,196,81,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-[#222A38] space-y-3 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
                    <Ticket className="w-5 h-5 text-[#F5C451]" aria-hidden="true" />
                    <span>Canjear vales de tu lote</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-[#FDE68A] font-semibold">
                    Tienes {vouchers.tactical_picks_remaining} vale
                    {vouchers.tactical_picks_remaining === 1 ? '' : 's'} táctico
                    {vouchers.tactical_picks_remaining === 1 ? '' : 's'} y{' '}
                    {vouchers.vip_picks_remaining} vale
                    {vouchers.vip_picks_remaining === 1 ? '' : 's'} VIP pendientes por canjear.
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                    Toca cualquier regalo para ver sus especificaciones o pulsa Canjear para enviarlo directo a tu Vitrina (0 LC).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closePicker();
                  }}
                  aria-label="Cerrar selector de canjes"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1A202B] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0A0D12] border border-[#222A38]">
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setPickerKind('tactical');
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    pickerKind === 'tactical'
                      ? 'bg-[#173526] border border-emerald-500/55 text-[#6EE7B7]'
                      : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Tácticos ({vouchers.tactical_picks_remaining})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setPickerKind('vip');
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    pickerKind === 'vip'
                      ? 'bg-[#F5C451] text-[#0A0D12]'
                      : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>VIP ({vouchers.vip_picks_remaining})</span>
                </button>
              </div>

              {pickerKind === 'tactical' && (
                <p className="text-[11px] text-[#9CA3AF]">
                  Regalos Tácticos elegibles desde{' '}
                  <strong className="font-mono-tabular text-[#6EE7B7]">
                    {TACTICAL_GIFT_MIN_LC_RULE.toLocaleString('es-ES')} LC
                  </strong>{' '}
                  en adelante.
                </p>
              )}

              {feedback && (
                <div
                  role={feedback.ok ? 'status' : 'alert'}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                    feedback.ok
                      ? 'bg-[#12261C] border-emerald-500/45 text-[#A7F3D0]'
                      : 'bg-[#2C1618] border-[#7F2932] text-[#FCA5A5]'
                  }`}
                >
                  {feedback.ok && (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#34D399]" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1">
              {activeRemaining <= 0 ? (
                <div className="p-6 rounded-xl bg-[#0A0D12] border border-[#222A38] text-center space-y-2">
                  <p className="text-sm font-bold text-[#F1F3F5]">
                    {pickerKind === 'vip'
                      ? 'Ya utilizaste todos tus vales VIP.'
                      : 'Ya utilizaste todos tus vales tácticos.'}
                  </p>
                  <p className="text-xs text-[#9CA3AF]">
                    Los regalos reclamados ya están disponibles en tu Vitrina.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {activeCatalog.map((gift) => {
                    const displayName =
                      formatGiftDisplayName(gift.name) || gift.name;
                    const busy = redeemingGiftId === gift.id;
                    return (
                      <div
                        key={gift.id}
                        className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                          pickerKind === 'vip'
                            ? 'bg-[#17130B] border-[#F5C451]/35'
                            : 'bg-[#0E131B] border-[#253247]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setInspectedGift(gift)}
                          className="flex flex-col items-center text-center gap-2 cursor-pointer group"
                        >
                          <div className="w-16 h-16 rounded-xl bg-[#0A0D12] border border-[#242E40] group-hover:border-[#F5C451]/60 flex items-center justify-center p-1.5 transition-colors">
                            <GiftArtwork
                              gift={gift}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 w-full">
                            <p className="text-xs font-bold text-[#F1F3F5] group-hover:text-[#F5C451] leading-snug line-clamp-2 transition-colors">
                              {displayName}
                            </p>
                            <p className="mt-0.5 text-[10px] font-mono-tabular text-[#9CA3AF]">
                              {gift.coinCost.toLocaleString('es-ES')} LC · Ver detalle
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          disabled={Boolean(redeemingGiftId) || activeRemaining <= 0}
                          onClick={() => handleConfirmRedeem(gift)}
                          className={`w-full min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                            pickerKind === 'vip'
                              ? 'bg-[#F5C451] hover:bg-[#FFD166] text-[#0A0D12]'
                              : 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-[#6EE7B7]'
                          }`}
                        >
                          {busy ? 'Canjeando...' : 'Canjear (1 vale)'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {inspectedGift && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Especificaciones del regalo"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
          onClick={() => {
            if (!redeemingGiftId) setInspectedGift(null);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#F5C451]/55 bg-[#0F131A] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#222A38] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5C451]">
                {pickerKind === 'vip' ? (
                  <>
                    <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Regalo VIP Premium</span>
                  </>
                ) : (
                  <>
                    <Gift className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
                    <span className="text-[#6EE7B7]">Regalo Táctico</span>
                  </>
                )}
              </span>
              <button
                type="button"
                disabled={Boolean(redeemingGiftId)}
                onClick={() => setInspectedGift(null)}
                aria-label="Cerrar especificaciones"
                className="w-8 h-8 rounded-lg bg-[#1A202B] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-center">
              <div className="mx-auto w-32 h-32 rounded-2xl bg-[#0A0D12] border border-[#F5C451]/35 flex items-center justify-center p-3">
                <GiftArtwork
                  gift={inspectedGift}
                  size="xl"
                  hideVipBadge
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="space-y-1.5">
                <h4 className="font-display text-xl font-bold text-[#F1F3F5]">
                  {formatGiftDisplayName(inspectedGift.name) || inspectedGift.name}
                </h4>
                <p className="text-xs font-mono-tabular font-bold text-[#F5C451]">
                  Precio referencia: {inspectedGift.coinCost.toLocaleString('es-ES')} LC
                </p>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {getGiftDescription(inspectedGift)}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={Boolean(redeemingGiftId) || activeRemaining <= 0}
                  onClick={async () => {
                    const targetGift = inspectedGift;
                    await handleConfirmRedeem(targetGift);
                    setInspectedGift(null);
                  }}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#F5C451] hover:bg-[#FFD166] disabled:opacity-50 text-[#0A0D12] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Ticket className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {redeemingGiftId === inspectedGift.id
                      ? 'Canjeando...'
                      : 'Canjear con vale de lote (0 LC)'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(redeemingGiftId)}
                  onClick={() => setInspectedGift(null)}
                  className="w-full min-h-[38px] px-4 py-2 rounded-xl bg-[#1A202B] text-[#CBD5E1] text-xs font-semibold cursor-pointer"
                >
                  Volver
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {medalPickerOpen && (
        <BundleMedalRedeemModal
          profile={profile}
          onVouchersChanged={(next) => {
            setVouchers((prev) =>
              prev.userId === next.userId &&
              prev.tactical_picks_remaining === next.tactical_picks_remaining &&
              prev.vip_picks_remaining === next.vip_picks_remaining &&
              prev.medals_picks_remaining === next.medals_picks_remaining &&
              prev.vouchers_redeemed === next.vouchers_redeemed
                ? prev
                : next
            );
            onVouchersChangedRef.current?.(next);
          }}
          onClose={() => {
            setMedalPickerOpen(false);
            const current = getUserBundleVouchers(profile.id);
            setVouchers(current);
            onVouchersChangedRef.current?.(current);
          }}
        />
      )}
    </>
  );
};
