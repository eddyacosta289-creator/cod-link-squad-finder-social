import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Gift,
  History,
  ImagePlus,
  Lock,
  Maximize2,
  MessageCircle,
  QrCode,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { CODLINK_ASSETS, MEDIA_ASSETS } from '../data/assetRegistry';
import { ALL_GIFTS_CATALOG } from '../data/gifts';
import {
  ASSISTED_RECHARGE_PRESETS,
  LINK_COIN_PACKAGES,
  OFFICIAL_BINANCE_PAY_ID,
  OFFICIAL_BINANCE_PAY_URL,
  OFFICIAL_PAYPAL_EMAIL,
  OFFICIAL_PAYPAL_URL,
  PROMOTIONAL_COMBO_BUNDLES,
  TACTICAL_GIFT_MIN_LC_RULE,
  VIP_GIFT_BONUS_MIN_LC,
  VIP_SUBSCRIPTION_PRICE_USD,
  VIP_SUBSCRIPTION_PRICE_USDT,
  formatPackageSummaryLabel,
} from '../data/seedFeed';
import {
  formatGiftDisplayName,
  getCompleteStorageGiftsCatalog,
} from '../services/giftStorageService';
import {
  uploadPaymentReceiptMedia,
  validatePaymentReceiptFile,
} from '../services/mediaStorageService';
import { searchPlayersInSupabase } from '../services/presenceService';
import { PrivateReceiptImage } from './PrivateReceiptImage';
import { getGiftFinalPrice } from '../services/progressionService';
import {
  FOUNDER_ACTIVATION_SCHEDULE_NOTICE,
  FOUNDER_BADGE_LABEL,
  FOUNDER_EMAIL,
  FOUNDER_GAMER_TAG,
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import { ActionConfirmModal } from './ActionConfirmModal';
import {
  SendLcOrGiftResult,
  sendLcOrGiftViaRpc,
} from '../services/walletService';
import {
  BUNDLE_VOUCHERS_UPDATED_EVENT,
  getUserBundleVouchers,
  hasPendingUserBundleVouchers,
  reconcileApprovedBundleVouchersForUser,
  resolveBundleSpecFromPurchaseRequest,
  UserBundleVouchers,
} from '../services/bundleFulfillmentService';
import {
  HISTORY_VISIBILITY_UPDATED_EVENT,
  HiddenHistoryState,
  getHiddenHistoryState,
  hideHistoryItems,
  hydrateHiddenHistoryFromSupabase,
} from '../services/historyVisibilityService';
import {
  GiftItem,
  LinkCoinBundleItem,
  LinkCoinPackage,
  OtherPlayerProfile,
  PurchaseRequestRecord,
  PurchaseRequestStatus,
  UserGiftUnitRecord,
  UserProfile,
  WalletTransactionRecord,
} from '../types/codlink';
import { BundleVoucherBanner } from './BundleVoucherBanner';
import { FounderScheduleNotice } from './FounderScheduleNotice';
import { GiftArtwork } from './GiftArtwork';
import { OperatorAvatar } from './OperatorAvatar';

const binancePayQr = MEDIA_ASSETS.binancePayQr;

export type EconomyModalFocus = 'coins' | 'vip' | 'wallet' | 'send' | 'history';

interface EconomyModalProps {
  profile: UserProfile;
  initialFocus?: EconomyModalFocus;
  initialSendMode?: 'coins' | 'gift';
  initialRecipient?: OtherPlayerProfile | null;
  purchaseRequests?: PurchaseRequestRecord[];
  walletTransactions?: WalletTransactionRecord[];
  extraPlayers?: OtherPlayerProfile[];
  blockedIds?: string[];
  onClose: () => void;
  onSubmitPurchaseRequest: (input: {
    requestType: 'link_coins' | 'vip';
    packageId: string;
    packageName: string;
    coinsAmount: number;
    usdAmount: number;
    paymentMethod: 'paypal' | 'binance_pay';
    receiptUrl: string;
  }) => Promise<PurchaseRequestRecord>;
  onWalletTransferCompleted?: (payload: {
    recipient: OtherPlayerProfile;
    amount: number;
    gift?: GiftItem;
    result: SendLcOrGiftResult;
  }) => void;
  onBundleGiftRedeemed?: (payload: {
    gift: GiftItem;
    unit: UserGiftUnitRecord;
    vouchers: UserBundleVouchers;
  }) => void;
  onOpenVitrina?: () => void;
  onOpenWheel?: () => void;
  onOpenMedals?: () => void;
  wheelExtraTickets?: number;
  onOpenFounderChat?: () => void;
  onOpenFounderPanel?: () => void;
}

type WalletTab = 'comprar' | 'enviar' | 'historial';

type PendingCheckout =
  | { kind: 'coins'; pkg: LinkCoinPackage }
  | { kind: 'vip' };

type PaymentMethod = 'paypal' | 'binance';

const PURCHASE_STATUS_BADGE: Record<
  PurchaseRequestStatus,
  { label: string; className: string }
> = {
  pendiente: {
    label: 'Pendiente',
    className: 'bg-[#F59E0B]/20 border-[#F59E0B]/50 text-[#FCD34D]',
  },
  aprobado: {
    label: 'Aprobado',
    className: 'bg-[#10B981]/20 border-[#10B981]/50 text-[#6EE7B7]',
  },
  cancelado: {
    label: 'Cancelado',
    className: 'bg-[#EF4444]/20 border-[#EF4444]/50 text-[#FCA5A5]',
  },
};

const QUICK_LC_AMOUNTS = [50, 80, 100, 500, 1000];

export const EconomyModal: React.FC<EconomyModalProps> = ({
  profile,
  initialFocus,
  initialSendMode,
  initialRecipient = null,
  purchaseRequests = [],
  walletTransactions = [],
  extraPlayers = [],
  blockedIds = [],
  onClose,
  onSubmitPurchaseRequest,
  onWalletTransferCompleted,
  onBundleGiftRedeemed,
  onOpenVitrina,
  onOpenWheel,
  onOpenMedals,
  wheelExtraTickets = 0,
  onOpenFounderChat,
  onOpenFounderPanel,
}) => {
  const [activeTab, setActiveTab] = useState<WalletTab>(() => {
    if (initialFocus === 'send') return 'enviar';
    if (initialFocus === 'history') return 'historial';
    return 'comprar';
  });
  const [checkout, setCheckout] = useState<PendingCheckout | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('paypal');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedBinanceId, setCopiedBinanceId] = useState(false);
  const [qrZoomOpen, setQrZoomOpen] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState('');
  const [receiptPreviewZoom, setReceiptPreviewZoom] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [assistedPresetId, setAssistedPresetId] = useState<string>(
    ASSISTED_RECHARGE_PRESETS[0].id
  );
  const [voucherOpenToken, setVoucherOpenToken] = useState(0);
  const [voucherOpenKind, setVoucherOpenKind] = useState<
    'tactical' | 'vip' | undefined
  >(undefined);
  const [bundleVouchers, setBundleVouchers] = useState<UserBundleVouchers>(() =>
    getUserBundleVouchers(profile.id)
  );
  const [hiddenHistory, setHiddenHistory] = useState<HiddenHistoryState>(() =>
    getHiddenHistoryState(profile.id)
  );
  const [historyConfirmTarget, setHistoryConfirmTarget] = useState<{
    category: 'walletTxIds' | 'purchaseRequestIds';
    ids: string[];
    title: string;
    itemName: string;
  } | null>(null);
  const [hidingHistoryBusy, setHidingHistoryBusy] = useState(false);

  const hasPendingBundleVouchers = hasPendingUserBundleVouchers(bundleVouchers);
  const areAllBundleVouchersRedeemed =
    !hasPendingBundleVouchers && bundleVouchers.vouchers_redeemed === true;

  useEffect(() => {
    setBundleVouchers(getUserBundleVouchers(profile.id));
    setHiddenHistory(getHiddenHistoryState(profile.id));
    let cancelled = false;
    reconcileApprovedBundleVouchersForUser(profile.id, purchaseRequests)
      .then((fresh) => {
        if (!cancelled) setBundleVouchers(fresh);
      })
      .catch(() => {});
    hydrateHiddenHistoryFromSupabase(profile.id)
      .then((fresh) => {
        if (!cancelled) setHiddenHistory(fresh);
      })
      .catch(() => {});

    const handleUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<UserBundleVouchers>).detail;
      if (detail && detail.userId === profile.id) {
        setBundleVouchers(detail);
      } else {
        setBundleVouchers(getUserBundleVouchers(profile.id));
      }
    };
    const handleHistoryUpdated = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ userId?: string; state?: HiddenHistoryState }>
      ).detail;
      if (detail?.userId === profile.id && detail.state) {
        setHiddenHistory(detail.state);
      } else {
        setHiddenHistory(getHiddenHistoryState(profile.id));
      }
    };
    window.addEventListener(BUNDLE_VOUCHERS_UPDATED_EVENT, handleUpdated);
    window.addEventListener(
      HISTORY_VISIBILITY_UPDATED_EVENT,
      handleHistoryUpdated
    );
    return () => {
      cancelled = true;
      window.removeEventListener(BUNDLE_VOUCHERS_UPDATED_EVENT, handleUpdated);
      window.removeEventListener(
        HISTORY_VISIBILITY_UPDATED_EVENT,
        handleHistoryUpdated
      );
    };
  }, [profile.id, purchaseRequests]);

  const visibleWalletTransactions = useMemo(() => {
    const hiddenSet = new Set(hiddenHistory.walletTxIds);
    return walletTransactions.filter((tx) => !hiddenSet.has(tx.id));
  }, [walletTransactions, hiddenHistory.walletTxIds]);

  const visiblePurchaseRequests = useMemo(() => {
    const hiddenSet = new Set(hiddenHistory.purchaseRequestIds);
    return purchaseRequests.filter((req) => !hiddenSet.has(req.id));
  }, [purchaseRequests, hiddenHistory.purchaseRequestIds]);

  const uploadedReceiptCacheRef = useRef<{ file: File; url: string } | null>(
    null
  );
  const previewUrlRef = useRef('');
  previewUrlRef.current = receiptPreviewUrl;

  useEffect(() => {
    return () => {
      if (previewUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  // Enviar / Regalar state
  const [playerQuery, setPlayerQuery] = useState('');
  const [remoteSearchResults, setRemoteSearchResults] = useState<
    OtherPlayerProfile[]
  >([]);
  const isFounderAccount = isStrictFounderAccount(profile);
  const [sendMode, setSendMode] = useState<'coins' | 'gift'>(
    () => initialSendMode ?? (initialFocus === 'send' || isFounderAccount ? 'coins' : 'gift')
  );
  const [selectedRecipient, setSelectedRecipient] =
    useState<OtherPlayerProfile | null>(initialRecipient);
  const [amountInput, setAmountInput] = useState<string>('100');
  const [selectedGift, setSelectedGift] = useState<GiftItem>(() => {
    const completeCatalog = getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG);
    return (
      completeCatalog.find((g) => g.id === 'gift-05') ??
      completeCatalog.find((g) => g.coinCost > 0) ??
      completeCatalog[0]
    );
  });
  const [sendingTransfer, setSendingTransfer] = useState(false);
  const [confirmGiftOpen, setConfirmGiftOpen] = useState(false);
  const [confirmCheckoutOpen, setConfirmCheckoutOpen] = useState(false);
  const [transferError, setTransferError] = useState('');
  const [transferSuccess, setTransferSuccess] = useState('');

  const vipSectionRef = useRef<HTMLDivElement | null>(null);
  const coinsSectionRef = useRef<HTMLDivElement | null>(null);

  const effectiveVip = isVipActive(
    profile.isVip,
    profile.vipExpiresAt,
    isFounderAccount
  );

  const eligibleRecipients = useMemo(() => {
    const blockedSet = new Set(blockedIds);
    const byId = new Map<string, OtherPlayerProfile>();
    for (const p of [...remoteSearchResults, ...extraPlayers]) {
      if (!p?.id || p.id === profile.id) continue;
      if (p.gamerTag.toLowerCase() === profile.gamerTag.toLowerCase()) continue;
      if (blockedSet.has(p.id)) continue;
      if (!byId.has(p.id)) byId.set(p.id, p);
    }
    const list = Array.from(byId.values());
    const cleanQ = playerQuery.trim().toLowerCase();
    if (!cleanQ) return list;
    return list.filter(
      (p) =>
        p.gamerTag.toLowerCase().includes(cleanQ) ||
        p.codUid.toLowerCase().includes(cleanQ)
    );
  }, [
    remoteSearchResults,
    extraPlayers,
    blockedIds,
    profile.id,
    profile.gamerTag,
    playerQuery,
  ]);

  useEffect(() => {
    if (initialRecipient) {
      setSelectedRecipient(initialRecipient);
      return;
    }
    if (!selectedRecipient && eligibleRecipients.length > 0) {
      setSelectedRecipient(eligibleRecipients[0]);
    }
  }, [eligibleRecipients, selectedRecipient, initialRecipient]);

  useEffect(() => {
    const q = playerQuery.trim();
    if (q.length < 2) {
      setRemoteSearchResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const results = await searchPlayersInSupabase(q, profile.id);
      if (!cancelled) {
        setRemoteSearchResults(results);
      }
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [playerQuery, profile.id]);

  useEffect(() => {
    if (initialSendMode) {
      setSendMode(initialSendMode);
    } else if (initialFocus === 'send') {
      setSendMode('coins');
    }
    if (initialFocus === 'vip') {
      setActiveTab('comprar');
      window.setTimeout(() => {
        vipSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 60);
    } else if (initialFocus === 'coins') {
      setActiveTab('comprar');
      window.setTimeout(() => {
        coinsSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 60);
    } else if (initialFocus === 'send') {
      setActiveTab('enviar');
    } else if (initialFocus === 'history') {
      setActiveTab('historial');
    }
  }, [initialFocus, initialSendMode]);

  const paidGiftsList = useMemo(
    () =>
      getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG).filter(
        (g) => g.coinCost > 0
      ),
    []
  );

  const isSelectedGiftVip =
    Boolean(selectedGift.isVipExclusive) || selectedGift.tier === 'vip';
  const selectedGiftFinalPrice = getGiftFinalPrice(
    selectedGift.coinCost,
    isSelectedGiftVip ? 'vip' : 'tacticos',
    effectiveVip,
    isFounderAccount
  );
  const selectedGiftHasVipDiscount =
    !isFounderAccount &&
    effectiveVip &&
    isSelectedGiftVip &&
    selectedGiftFinalPrice < selectedGift.coinCost;

  const checkoutTitle = !checkout
    ? ''
    : checkout.kind === 'coins'
    ? formatPackageSummaryLabel(checkout.pkg)
    : 'Suscripción VIP COD LINK (1 mes)';

  const checkoutUsd = !checkout
    ? 0
    : checkout.kind === 'coins'
    ? checkout.pkg.usdPrice
    : VIP_SUBSCRIPTION_PRICE_USD;

  const handleCopyPaypalEmail = () => {
    navigator.clipboard?.writeText(OFFICIAL_PAYPAL_EMAIL).catch(() => {});
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2200);
  };

  const handleCopyBinanceId = () => {
    if (!OFFICIAL_BINANCE_PAY_ID) return;
    navigator.clipboard?.writeText(OFFICIAL_BINANCE_PAY_ID).catch(() => {});
    setCopiedBinanceId(true);
    setTimeout(() => setCopiedBinanceId(false), 2200);
  };

  const clearSelectedReceipt = () => {
    if (receiptPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(receiptPreviewUrl);
    }
    setReceiptFile(null);
    setReceiptPreviewUrl('');
    uploadedReceiptCacheRef.current = null;
  };

  const openCheckoutForPackage = (pkg: LinkCoinPackage) => {
    setFeedback('');
    setSubmitError('');
    clearSelectedReceipt();
    setCheckout({ kind: 'coins', pkg });
  };

  const handleReceiptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || submitting) return;
    setSubmitError('');
    try {
      validatePaymentReceiptFile(file);
      if (receiptPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(receiptPreviewUrl);
      }
      const nextPreviewUrl = URL.createObjectURL(file);
      setReceiptFile(file);
      setReceiptPreviewUrl(nextPreviewUrl);
      uploadedReceiptCacheRef.current = null;
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Archivo de comprobante inválido. Usa JPG, PNG, WEBP o GIF (máx. 5 MB).'
      );
    }
  };

  const handleConfirmPaymentSubmitted = async () => {
    if (!checkout || submitting) return;
    if (!receiptFile) {
      setSubmitError(
        'Debes adjuntar la captura de pantalla de tu comprobante de pago antes de enviar la solicitud.'
      );
      return;
    }

    setSubmitError('');
    setSubmitting(true);
    const methodLabel =
      paymentMethod === 'paypal' ? 'PayPal' : 'Binance Pay';
    const purchaseMethod: 'paypal' | 'binance_pay' =
      paymentMethod === 'paypal' ? 'paypal' : 'binance_pay';

    try {
      const uploadedReceiptUrl =
        uploadedReceiptCacheRef.current?.file === receiptFile
          ? uploadedReceiptCacheRef.current.url
          : await uploadPaymentReceiptMedia(receiptFile);
      uploadedReceiptCacheRef.current = {
        file: receiptFile,
        url: uploadedReceiptUrl,
      };

      const totalCoins =
        checkout.kind === 'coins'
          ? checkout.pkg.coins + checkout.pkg.bonusCoins
          : 0;
      const packageId =
        checkout.kind === 'coins' ? checkout.pkg.id : 'vip-monthly';
      const packageName =
        checkout.kind === 'coins'
          ? formatPackageSummaryLabel(checkout.pkg)
          : 'Suscripción VIP COD LINK (1 mes)';
      const usdAmount =
        checkout.kind === 'coins'
          ? checkout.pkg.usdPrice
          : VIP_SUBSCRIPTION_PRICE_USD;

      await onSubmitPurchaseRequest({
        requestType: checkout.kind === 'coins' ? 'link_coins' : 'vip',
        packageId,
        packageName,
        coinsAmount: totalCoins,
        usdAmount,
        paymentMethod: purchaseMethod,
        receiptUrl: uploadedReceiptUrl,
      });

      setFeedback(
        checkout.kind === 'coins'
          ? `Solicitud enviada vía ${methodLabel} ($${usdAmount.toFixed(
              2
            )} USD) por ${packageName} con tu comprobante adjunto. Eddyboom28 recibió la captura. Estado: Pendiente.\n\n${FOUNDER_ACTIVATION_SCHEDULE_NOTICE}`
          : `Solicitud VIP enviada vía ${methodLabel} ($${usdAmount.toFixed(
              2
            )} USD) con tu comprobante adjunto. Eddyboom28 recibió la captura. Estado: Pendiente.\n\n${FOUNDER_ACTIVATION_SCHEDULE_NOTICE}`
      );
      clearSelectedReceipt();
      setCheckout(null);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'No se pudo subir el comprobante o registrar la solicitud en Supabase.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const executeSendTransferOrGift = async () => {
    if (sendingTransfer || !selectedRecipient) return;

    const amountToSend =
      sendMode === 'gift'
        ? selectedGiftFinalPrice
        : Math.floor(Number(amountInput));

    setSendingTransfer(true);
    try {
      const result = await sendLcOrGiftViaRpc({
        recipientId: selectedRecipient.id,
        amount: amountToSend,
        giftName: sendMode === 'gift' ? selectedGift.name : null,
        giftIcon:
          sendMode === 'gift' ? selectedGift.iconKey || selectedGift.name : null,
        isFounder: isFounderAccount,
        selectedGift: sendMode === 'gift' ? selectedGift : undefined,
      });

      if (!result.ok) {
        setTransferError(
          result.errorMessage || 'No se pudo completar el envío.'
        );
        setConfirmGiftOpen(false);
        return;
      }

      onWalletTransferCompleted?.({
        recipient: selectedRecipient,
        amount: amountToSend,
        gift: sendMode === 'gift' ? selectedGift : undefined,
        result,
      });

      if (sendMode === 'gift') {
        setTransferSuccess(
          isFounderAccount
            ? `Enviaste "${selectedGift.name}" a ${selectedRecipient.gamerTag} sin descuento de saldo (Fundador).`
            : `Enviaste "${selectedGift.name}" (${amountToSend.toLocaleString(
                'es-ES'
              )} LC) a ${selectedRecipient.gamerTag}.`
        );
      } else {
        setTransferSuccess(
          isFounderAccount
            ? `Enviaste +${amountToSend.toLocaleString(
                'es-ES'
              )} LC a ${selectedRecipient.gamerTag} (Privilegio Fundador sin descuento).`
            : `Enviaste ${amountToSend.toLocaleString(
                'es-ES'
              )} LC a ${selectedRecipient.gamerTag}.`
        );
      }
      setConfirmGiftOpen(false);
    } finally {
      setSendingTransfer(false);
    }
  };

  const handleSendTransferOrGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingTransfer) return;
    setTransferError('');
    setTransferSuccess('');

    if (!selectedRecipient) {
      setTransferError('Selecciona un jugador destinatario válido.');
      return;
    }

    const amountToSend =
      sendMode === 'gift'
        ? selectedGiftFinalPrice
        : Math.floor(Number(amountInput));

    if (
      (!isFounderAccount || sendMode === 'coins') &&
      (!Number.isFinite(amountToSend) || amountToSend <= 0)
    ) {
      setTransferError('Ingresa una cantidad válida mayor a 0 Link Coins.');
      return;
    }

    if (!isFounderAccount && profile.linkCoins < amountToSend) {
      setTransferError(
        `Saldo insuficiente. Te faltan ${(
          amountToSend - profile.linkCoins
        ).toLocaleString('es-ES')} LC. Puedes recargar en "Comprar LC".`
      );
      return;
    }

    setConfirmGiftOpen(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="economy-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl max-h-[92dvh] overflow-y-auto p-5 sm:p-6">
        <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="economy-modal-title"
              className="font-display text-2xl font-bold text-[#F1F3F5] flex items-center gap-2"
            >
              <Wallet className="w-5 h-5 text-[#E2A43B]" aria-hidden="true" />
              <span>
                {checkout
                  ? 'Completar pago · PayPal o Binance Pay'
                  : 'Monedero Link Coins'}
              </span>
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
              {checkout
                ? 'Elige PayPal o escanea el QR oficial de Binance Pay.'
                : 'Recarga Link Coins, envía saldo o regalos a jugadores y revisa tu historial.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Balance actual */}
        <div className="mt-4 p-3.5 rounded-xl bg-[#0D1014] border border-[#222731] flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <img
              src={
                isFounderAccount
                  ? CODLINK_ASSETS.lcTorvellino
                  : CODLINK_ASSETS.monedaLc
              }
              alt="Link Coins"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-contain shrink-0 bg-[#14171C] p-0.5 border border-[#E2A43B]/30"
            />
            <div>
              <p className="text-xs text-[#8B93A1]">Tu saldo actual</p>
              <p className="text-lg font-bold font-mono-tabular text-[#F1F3F5]">
                {isFounderAccount ? (
                  <span className="text-[#FBBF24]">∞ Ilimitado (Fundador)</span>
                ) : (
                  `${profile.linkCoins.toLocaleString('es-ES')} Link Coins`
                )}
              </p>
            </div>
          </div>
          <div className="text-right">
            {isFounderAccount ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[11px] font-semibold text-[#FBBF24]">
                <Award className="w-3.5 h-3.5" />
                {FOUNDER_BADGE_LABEL}
              </span>
            ) : (
              <span className="text-xs font-semibold text-[#E2A43B]">
                {effectiveVip ? 'Miembro VIP' : 'Usuario estándar'}
              </span>
            )}
          </div>
        </div>

        {/* Banner prioritario de vales pendientes / aprobación de lote (se oculta automáticamente cuando 0 tácticos y 0 VIP) */}
        <div className="mt-3 space-y-2.5">
          {(() => {
            const latestApproved = purchaseRequests.find(
              (r) => r.status === 'aprobado' && r.userId === profile.id
            );
            const approvedBundle = latestApproved
              ? resolveBundleSpecFromPurchaseRequest(latestApproved)
              : null;
            return (
              <BundleVoucherBanner
                profile={profile}
                compact
                approvedRequests={purchaseRequests}
                wheelExtraTickets={wheelExtraTickets}
                onOpenWheel={
                  onOpenWheel
                    ? () => {
                        onClose();
                        onOpenWheel();
                      }
                    : undefined
                }
                onOpenMedals={
                  onOpenMedals
                    ? () => {
                        onClose();
                        onOpenMedals();
                      }
                    : undefined
                }
                highlightLabel={
                  approvedBundle
                    ? `¡${approvedBundle.label} aprobado! Tienes vales y tickets listos`
                    : '¡Lote aprobado! Tienes vales y tickets listos'
                }
                externalOpenToken={voucherOpenToken}
                externalOpenKind={voucherOpenKind}
                onVouchersChanged={setBundleVouchers}
                onGiftRedeemed={(payload) => {
                  setBundleVouchers(payload.vouchers);
                  onBundleGiftRedeemed?.(payload);
                }}
              />
            );
          })()}
        </div>

        {feedback && (
          <div className="mt-3 p-3 rounded-xl bg-[#1A241E] border border-[#2B4736] text-xs text-[#A7F3D0] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#34D399]" />
            <span className="whitespace-pre-line leading-relaxed">{feedback}</span>
          </div>
        )}

        {/* Aviso de compra y consulta de métodos de pago directo con el Fundador */}
        <div className="mt-3 p-3 rounded-xl bg-[#19150E] border border-[#E2A43B]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0">
            <MessageCircle
              className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-[11px] sm:text-xs text-[#E5E7EB] leading-relaxed">
              ¿Quieres comprar un regalo o paquete de Link Coins? Escríbeme al privado para consultar los métodos de pago disponibles.
            </p>
          </div>
          {isFounderAccount && onOpenFounderPanel ? (
            <button
              type="button"
              onClick={onOpenFounderPanel}
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#E2A43B]/20 hover:bg-[#E2A43B]/30 border border-[#E2A43B]/55 text-[#FDE68A] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Control Financiero</span>
            </button>
          ) : (
            onOpenFounderChat && (
              <button
                type="button"
                onClick={onOpenFounderChat}
                title={`Abrir chat privado con ${FOUNDER_GAMER_TAG} (${FOUNDER_EMAIL})`}
                className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Escribir al privado</span>
              </button>
            )
          )}
        </div>

        {!checkout && (
          <div className="mt-4 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731]">
            <button
              type="button"
              onClick={() => setActiveTab('comprar')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'comprar'
                  ? 'bg-[#E2A43B] text-[#0B0D10]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Comprar LC</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('enviar')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'enviar'
                  ? 'bg-[#E2A43B] text-[#0B0D10]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Enviar / Regalar</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('historial')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'historial'
                  ? 'bg-[#E2A43B] text-[#0B0D10]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Historial</span>
            </button>
          </div>
        )}

        {checkout ? (
          <div className="mt-5 space-y-4">
            {/* Resumen del monto exacto */}
            <div className="p-4 rounded-xl bg-[#0F1216] border border-[#2A3342] space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span>Concepto seleccionado</span>
                <span>Monto exacto</span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-[#F1F3F5] leading-snug">
                  {checkout.kind === 'coins'
                    ? checkout.pkg.isCombo
                      ? `${checkout.pkg.label} · Combo Promocional`
                      : checkoutTitle
                    : checkoutTitle}
                </p>
                <span className="text-lg font-bold font-mono-tabular text-[#E2A43B] whitespace-nowrap shrink-0">
                  ${checkoutUsd.toFixed(2)} USD / USDT
                </span>
              </div>
              {checkout.kind === 'coins' &&
                checkout.pkg.bundleBreakdown &&
                checkout.pkg.bundleBreakdown.length > 0 && (
                  <div className="pt-2 border-t border-[#1F2530] grid grid-cols-2 gap-1.5">
                    {checkout.pkg.bundleBreakdown.map((item) => {
                      const accentClass =
                        item.kind === 'lc'
                          ? 'text-[#F5C451] border-[#F5C451]/30 bg-[#F5C451]/10'
                          : item.kind === 'vip_gift'
                          ? 'text-[#FDE68A] border-[#E2A43B]/35 bg-[#E2A43B]/10'
                          : item.kind === 'wheel_ticket'
                          ? 'text-[#67E8F9] border-[#00E5FF]/30 bg-[#00E5FF]/10'
                          : item.kind === 'medal'
                          ? 'text-[#C4B5FD] border-[#A78BFA]/30 bg-[#A78BFA]/10'
                          : 'text-[#6EE7B7] border-emerald-500/30 bg-emerald-500/10';
                      const IconComp =
                        item.kind === 'lc'
                          ? Coins
                          : item.kind === 'vip_gift'
                          ? Crown
                          : item.kind === 'wheel_ticket'
                          ? Ticket
                          : item.kind === 'medal'
                          ? Award
                          : Gift;
                      return (
                        <div
                          key={`${checkout.pkg.id}-${item.kind}`}
                          className={`px-2 py-1.5 rounded-lg border flex items-center gap-1.5 text-[11px] font-semibold ${accentClass}`}
                        >
                          <IconComp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="font-mono-tabular">
                            {item.quantity.toLocaleString('es-ES')}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
            </div>

            {/* Selector de método de pago: PayPal o Binance Pay (QR) */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0D1014] border border-[#222731]">
              <button
                type="button"
                onClick={() => setPaymentMethod('paypal')}
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  paymentMethod === 'paypal'
                    ? 'bg-[#0070BA] text-white'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <span>PayPal</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('binance')}
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  paymentMethod === 'binance'
                    ? 'bg-[#F0B90B] text-[#0B0D10]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Binance Pay (QR)</span>
              </button>
            </div>

            {paymentMethod === 'paypal' ? (
              <div className="p-4 rounded-xl bg-[#0F141D] border border-[#0070BA]/45 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#003087]/40 border border-[#0070BA]/50 text-xs font-bold text-[#93C5FD]">
                    PayPal Oficial
                  </span>
                  <span className="text-xs font-mono-tabular font-semibold text-[#E2A43B]">
                    Enviar ${checkoutUsd.toFixed(2)} USD
                  </span>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Correo oficial de PayPal
                  </p>
                  <div className="p-2.5 rounded-xl bg-[#0B0D10] border border-[#252B35] flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-mono-tabular text-[#F1F3F5] truncate select-all">
                      {OFFICIAL_PAYPAL_EMAIL}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPaypalEmail}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1D2430] hover:bg-[#263040] border border-[#333D4E] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#34D399]" />
                          <span className="text-[#6EE7B7]">¡Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#E2A43B]" />
                          <span>Copiar correo</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <a
                  href={OFFICIAL_PAYPAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#0070BA] hover:bg-[#005EA6] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Abrir PayPal para enviar ${checkoutUsd.toFixed(2)} USD</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>

                <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                  Envía exactamente{' '}
                  <strong className="text-[#F1F3F5]">
                    ${checkoutUsd.toFixed(2)} USD
                  </strong>{' '}
                  al correo oficial indicando tu Gamer Tag (
                  <strong className="text-[#E2A43B]">{profile.gamerTag}</strong>
                  ) y envía el comprobante a{' '}
                  <strong className="text-[#F1F3F5]">Eddyboom28</strong>.
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#15130D] border border-[#F0B90B]/40 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#F0B90B]/20 border border-[#F0B90B]/45 text-xs font-bold text-[#FCD34D]">
                    Binance Pay · QR Oficial
                  </span>
                  <span className="text-xs font-mono-tabular font-semibold text-[#FCD34D]">
                    {checkoutUsd.toFixed(2)} USDT
                  </span>
                </div>

                {OFFICIAL_BINANCE_PAY_ID && (
                  <div>
                    <p className="text-xs font-medium text-[#D1D5DB] mb-1.5">
                      Binance Pay ID oficial
                    </p>
                    <div className="p-2.5 rounded-xl bg-[#0B0D10] border border-[#252B35] flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-mono-tabular text-[#F1F3F5] truncate select-all">
                        {OFFICIAL_BINANCE_PAY_ID}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyBinanceId}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1D2430] hover:bg-[#263040] border border-[#333D4E] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        {copiedBinanceId ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#34D399]" />
                            <span className="text-[#6EE7B7]">¡Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#F0B90B]" />
                            <span>Copiar ID</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQrZoomOpen(true)}
                    className="group relative p-3 rounded-2xl bg-white border-2 border-[#F0B90B]/70 shadow-lg cursor-pointer hover:scale-[1.01] transition-transform"
                    title="Toca para ampliar el código QR de Binance Pay"
                  >
                    <img
                      src={binancePayQr}
                      alt="Código QR oficial de Binance Pay COD LINK"
                      className="w-48 h-48 sm:w-52 sm:h-52 object-contain"
                    />
                  </button>

                  <div className="flex items-center gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => setQrZoomOpen(true)}
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#1D222B] hover:bg-[#262D38] border border-[#323A49] text-xs font-semibold text-[#F1F3F5] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-[#F0B90B]" />
                      <span>Ampliar QR</span>
                    </button>

                    <a
                      href={binancePayQr}
                      download="binance-pay-qr-codlink.png"
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#1D222B] hover:bg-[#262D38] border border-[#323A49] text-xs font-semibold text-[#F1F3F5] inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#F0B90B]" />
                      <span>Descargar QR</span>
                    </a>
                  </div>

                  <a
                    href={OFFICIAL_BINANCE_PAY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#F0B90B] hover:bg-[#E0AC08] text-[#0B0D10] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Abrir Binance Pay ({checkoutUsd.toFixed(2)} USDT)</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>

                <p className="text-[11px] text-[#D1D5DB] leading-relaxed">
                  1. Escanea este QR en tu app de Binance y envía{' '}
                  <strong className="text-[#FCD34D]">
                    {checkoutUsd.toFixed(2)} USDT
                  </strong>
                  .<br />
                  2. Reporta tu comprobante con tu Gamer Tag (
                  <strong className="text-[#FBBF24]">{profile.gamerTag}</strong>
                  ) e ID (<strong className="text-[#FBBF24]">{profile.codUid}</strong>) al Director Fundador (
                  <strong className="text-[#FBBF24]">Eddyboom28</strong>) para activar tu VIP o acreditar tus Link Coins.
                </p>
              </div>
            )}

            {/* Comprobante de pago OBLIGATORIO (Captura de pantalla) */}
            <div className="p-4 rounded-xl bg-[#10141B] border border-[#E2A43B]/45 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs font-bold text-[#FDE68A] flex items-center gap-1.5">
                  <ImagePlus className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
                  <span>Comprobante de pago (Obligatorio)</span>
                </p>
                {receiptPreviewUrl ? (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/45 text-[10px] font-bold text-[#6EE7B7]">
                    Captura adjunta
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-md bg-[#EF4444]/20 border border-[#EF4444]/45 text-[10px] font-bold text-[#FCA5A5]">
                    Requerido
                  </span>
                )}
              </div>

              <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                Adjunta la captura de pantalla de tu transferencia por{' '}
                <strong className="text-[#F1F3F5]">
                  ${checkoutUsd.toFixed(2)} USD
                </strong>
                . Se subirá y enviará automáticamente al Director Fundador (
                <strong className="text-[#FBBF24]">Eddyboom28</strong>) junto a tu solicitud.
              </p>

              {receiptPreviewUrl ? (
                <div className="p-2.5 rounded-xl bg-[#0B0D10] border border-emerald-500/40 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setReceiptPreviewZoom(receiptPreviewUrl)}
                    className="w-16 h-16 rounded-lg overflow-hidden border border-[#2D3542] shrink-0 cursor-pointer hover:opacity-90"
                    title="Tocar para ampliar captura"
                  >
                    <img
                      src={receiptPreviewUrl}
                      alt="Captura de comprobante de pago"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-xs font-semibold text-[#6EE7B7] truncate">
                      Captura lista para revisión
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#1A2029] hover:bg-[#232B37] border border-[#2C3442] text-[11px] font-semibold text-[#E5E7EB] cursor-pointer inline-flex items-center gap-1">
                        <ImagePlus className="w-3 h-3 text-[#E2A43B]" />
                        <span>Cambiar captura</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={submitting}
                          onChange={handleReceiptFileChange}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={clearSelectedReceipt}
                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#251518] hover:bg-[#331B20] border border-[#5B2228] text-[11px] font-semibold text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Quitar</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <label className="w-full min-h-[48px] px-4 py-3 rounded-xl border-2 border-dashed flex items-center justify-center gap-2 text-xs font-semibold transition-colors bg-[#0B0D10] hover:bg-[#141820] border-[#E2A43B]/55 text-[#FDE68A] cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
                  <span>
                    Adjuntar captura del comprobante (JPG / PNG / WEBP · galería Android)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={submitting}
                    onChange={handleReceiptFileChange}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            {submitError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-lg px-3 py-2"
              >
                {submitError}
              </p>
            )}

            <FounderScheduleNotice compact />

            {!isFounderAccount && onOpenFounderChat && (
              <div className="p-3 rounded-xl bg-[#19150E] border border-[#E2A43B]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-[11px] text-[#E5E7EB] leading-relaxed">
                  ¿Dudas con los métodos de pago disponibles? Escribe al privado al fundador para coordinar tu compra.
                </p>
                <button
                  type="button"
                  onClick={onOpenFounderChat}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Escribir al privado</span>
                </button>
              </div>
            )}

            {/* Acciones finales del comprobante */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setSubmitError('');
                    clearSelectedReceipt();
                    setCheckout(null);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Volver</span>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setSubmitError('');
                    setConfirmCheckoutOpen(true);
                  }}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 disabled:cursor-not-allowed text-[#0B0D10] text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                >
                  {submitting
                    ? 'Subiendo captura y enviando...'
                    : 'Enviar solicitud con comprobante'}
                </button>
              </div>
            </div>
          </div>
        ) : activeTab === 'comprar' ? (
          <>
            {/* 1. Paquetes escalonados de Link Coins con bonus */}
            <div ref={coinsSectionRef} className="mt-5">
              <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
                <h3 className="text-sm font-semibold text-[#F1F3F5]">
                  Paquetes de Link Coins
                </h3>
                <span className="text-xs font-mono-tabular text-[#9CA3AF]">
                  500 LC = $7.50 USD/USDT · PayPal / Binance
                </span>
              </div>

              <div className="space-y-2.5">
                {LINK_COIN_PACKAGES.map((pkg) => {
                  const hasBonus = pkg.bonusCoins > 0;
                  const totalLc = pkg.coins + pkg.bonusCoins;
                  return (
                    <div
                      key={pkg.id}
                      className={`p-3.5 hud-bevel-sm bg-[#0F1216] border flex items-center justify-between gap-3 ${
                        hasBonus
                          ? 'border-[#F5C451]/60 bg-gradient-to-r from-[#17130B] to-[#0F1216]'
                          : 'border-[#242A34]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={pkg.imageUrl || CODLINK_ASSETS.monedaLc}
                          alt={pkg.label}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-contain shrink-0 bg-[#151922] border border-[#E2A43B]/25 p-1"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-bold text-[#F1F3F5] font-mono-tabular">
                              {pkg.coins.toLocaleString('es-ES')} LC
                            </p>
                            {hasBonus && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/45 text-[10px] font-bold text-[#6EE7B7] font-mono-tabular">
                                + Bono {pkg.bonusCoins.toLocaleString('es-ES')} LC
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#8B93A1] truncate">
                            {pkg.label}
                            {hasBonus
                              ? ` · Total ${totalLc.toLocaleString('es-ES')} LC`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openCheckoutForPackage(pkg)}
                        className="min-h-[44px] px-3.5 py-2 hud-bevel-btn bg-[#1D2430] hover:bg-[#252E3D] border border-[#F5C451]/35 text-[11px] sm:text-xs font-bold font-mono-tabular text-[#F5C451] whitespace-nowrap cursor-pointer transition-colors shrink-0"
                      >
                        ${pkg.usdPrice.toFixed(2)} USD
                      </button>
                    </div>
                  );
                })}
              </div>

              <FounderScheduleNotice compact className="mt-3" />
            </div>

            {/* 1B. Lotes Promocionales (Combos con desglose visual) */}
            <div className="mt-6 pt-5 border-t border-[#222731] space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-[#F5C451] flex items-center gap-1.5 uppercase tracking-wider">
                  <Sparkles className="w-4 h-4 text-[#F5C451]" aria-hidden="true" />
                  <span>Lotes Promocionales</span>
                </h3>
                <span className="text-[11px] font-semibold text-[#9CA3AF]">
                  Combos con desglose completo
                </span>
              </div>

              <div className="space-y-3">
                {PROMOTIONAL_COMBO_BUNDLES.map((combo, idx) => {
                  const isTopCombo = idx === PROMOTIONAL_COMBO_BUNDLES.length - 1;
                  const breakdown: LinkCoinBundleItem[] =
                    combo.bundleBreakdown ?? [];
                  return (
                    <div
                      key={combo.id}
                      className={`p-3.5 sm:p-4 hud-bevel-sm border space-y-3 ${
                        isTopCombo
                          ? 'hud-panel-gold border-[#F5C451]/70'
                          : 'bg-[#10141C] border-[#F5C451]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={combo.imageUrl || CODLINK_ASSETS.lcTorvellino}
                            alt={combo.label}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-xl object-contain shrink-0 bg-[#0A0D12] border border-[#F5C451]/40 p-1"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-base font-extrabold text-[#F1F3F5] font-display tracking-wide">
                                {combo.label}
                              </p>
                              {combo.badgeLabel && (
                                <span className="px-1.5 py-0.5 rounded bg-[#F5C451]/15 border border-[#F5C451]/45 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                                  {combo.badgeLabel}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#9CA3AF]">
                              Incluye {breakdown.length} recompensas tácticas
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-lg font-extrabold font-mono-tabular text-[#F5C451]">
                            ${combo.usdPrice.toFixed(2)}
                          </p>
                          <p className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                            USD / USDT
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        {breakdown.map((item) => {
                          const styleClass =
                            item.kind === 'lc'
                              ? 'bg-[#1A160B] border-[#F5C451]/40 text-[#FDE68A]'
                              : item.kind === 'vip_gift'
                              ? 'bg-[#1B140C] border-[#E2A43B]/45 text-[#FBBF24]'
                              : item.kind === 'wheel_ticket'
                              ? 'bg-[#091820] border-[#00E5FF]/35 text-[#67E8F9]'
                              : item.kind === 'medal'
                              ? 'bg-[#151122] border-[#A78BFA]/40 text-[#DDD6FE]'
                              : 'bg-[#0D1A15] border-emerald-500/35 text-[#6EE7B7]';
                          const IconComp =
                            item.kind === 'lc'
                              ? Coins
                              : item.kind === 'vip_gift'
                              ? Crown
                              : item.kind === 'wheel_ticket'
                              ? Ticket
                              : item.kind === 'medal'
                              ? Award
                              : Gift;
                          return (
                            <div
                              key={`${combo.id}-${item.kind}`}
                              className={`px-2.5 py-2 rounded-lg border flex items-center gap-2 min-w-0 ${styleClass}`}
                            >
                              <IconComp className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <div className="min-w-0 leading-tight">
                                <p className="text-xs font-extrabold font-mono-tabular text-[#F1F3F5]">
                                  {item.quantity.toLocaleString('es-ES')}
                                </p>
                                <p className="text-[10px] font-semibold truncate opacity-95">
                                  {item.label}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => openCheckoutForPackage(combo)}
                        className="w-full min-h-[44px] px-4 py-2 hud-bevel-btn bg-[#F5C451] hover:bg-[#FFD166] text-[#0A0D12] text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
                      >
                        Elegir {combo.label} · ${combo.usdPrice.toFixed(2)} USD
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Opción: Recarga asistida / Comprobante */}
            <div className="mt-5 p-4 rounded-xl bg-[#101620] border border-[#38BDF8]/40 space-y-3">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <ImagePlus
                    className="w-4 h-4 text-[#38BDF8] shrink-0"
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-bold text-[#F1F3F5]">
                    Recarga asistida / Comprobante
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[10px] font-bold text-[#7DD3FC]">
                  Revisión manual del Fundador
                </span>
              </div>

              <p className="text-xs text-[#B4BCC8] leading-relaxed">
                Ideal para pagos manuales o regionales (PayPal, Binance Pay o transferencia coordinada). Elige un monto de Link Coins o un Lote Promocional, adjunta tu comprobante y tu solicitud quedará <strong className="text-[#FDE68A]">pendiente</strong> para revisión de <strong className="text-[#F1F3F5]">Eddyboom28</strong>.
              </p>

              <div className="space-y-2.5">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#7DD3FC]">
                    Link Coins
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ASSISTED_RECHARGE_PRESETS.map((preset) => {
                      const selected = assistedPresetId === preset.id;
                      const total = preset.coins + preset.bonusCoins;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setAssistedPresetId(preset.id)}
                          className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-mono-tabular font-semibold cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#E0F2FE]'
                              : 'bg-[#0B0E14] border-[#252D3B] text-[#9CA3AF] hover:text-[#F1F3F5]'
                          }`}
                        >
                          {total.toLocaleString('es-ES')} LC · ${preset.usdPrice.toFixed(2)} USD/USDT
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#F5C451]">
                    Lotes Promocionales
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {PROMOTIONAL_COMBO_BUNDLES.map((combo) => {
                      const selected = assistedPresetId === combo.id;
                      return (
                        <button
                          key={combo.id}
                          type="button"
                          onClick={() => setAssistedPresetId(combo.id)}
                          className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-mono-tabular font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                            selected
                              ? 'bg-[#F5C451]/20 border-[#F5C451] text-[#FDE68A]'
                              : 'bg-[#0B0E14] border-[#3A3018] text-[#D4B46A] hover:text-[#FDE68A]'
                          }`}
                        >
                          <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>
                            {combo.label} · ${combo.usdPrice.toFixed(2)} USD/USDT
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(() => {
                  const assistedOptions = [
                    ...ASSISTED_RECHARGE_PRESETS,
                    ...PROMOTIONAL_COMBO_BUNDLES,
                  ];
                  const selectedAssisted =
                    assistedOptions.find((p) => p.id === assistedPresetId) ??
                    ASSISTED_RECHARGE_PRESETS[0];
                  if (!selectedAssisted.isCombo) return null;
                  return (
                    <div className="p-2.5 rounded-lg bg-[#161209] border border-[#F5C451]/40 text-[11px] text-[#FDE68A] leading-snug">
                      <span className="font-bold">Seleccionado: </span>
                      {formatPackageSummaryLabel(selectedAssisted)} (${selectedAssisted.usdPrice.toFixed(2)} USD/USDT)
                    </div>
                  );
                })()}
              </div>

              <button
                type="button"
                onClick={() => {
                  const assistedOptions = [
                    ...ASSISTED_RECHARGE_PRESETS,
                    ...PROMOTIONAL_COMBO_BUNDLES,
                  ];
                  const chosen =
                    assistedOptions.find((p) => p.id === assistedPresetId) ??
                    ASSISTED_RECHARGE_PRESETS[0];
                  openCheckoutForPackage(chosen);
                }}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#0EA5E9]/20 hover:bg-[#0EA5E9]/30 border border-[#38BDF8]/55 text-[#E0F2FE] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Registrar solicitud con comprobante</span>
              </button>
            </div>

            {/* 3B. Reglas de Regalos y Bonos */}
            <div className="mt-5 p-3.5 rounded-xl bg-[#0E131B] border border-[#243044] space-y-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#00E5FF] shrink-0" aria-hidden="true" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1F3F5]">
                  Reglas de Regalos y Bonos
                </h3>
              </div>
              <ul className="space-y-1.5 text-[11px] text-[#C5CDD8] leading-relaxed">
                <li className="flex items-start gap-2">
                  <Gift className="w-3.5 h-3.5 text-[#6EE7B7] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-[#F1F3F5]">Regalos Tácticos:</strong> regla de referencia desde{' '}
                    <span className="font-mono-tabular font-bold text-[#6EE7B7]">
                      {TACTICAL_GIFT_MIN_LC_RULE.toLocaleString('es-ES')} LC
                    </span>{' '}
                    en adelante.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Crown className="w-3.5 h-3.5 text-[#F5C451] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-[#F1F3F5]">Regalos VIP:</strong> mantienen bono a partir de{' '}
                    <span className="font-mono-tabular font-bold text-[#F5C451]">
                      {VIP_GIFT_BONUS_MIN_LC.toLocaleString('es-ES')} LC
                    </span>{' '}
                    y son exclusivos de compra en tienda (no en la Ruleta Táctica).
                  </span>
                </li>
              </ul>
            </div>

            {/* Suscripción VIP ($10) */}
            <div
              ref={vipSectionRef}
              className="mt-6 pt-5 border-t border-[#222731]"
            >
              <div
                className={`p-4 rounded-xl bg-[#191712] border space-y-3 ${
                  initialFocus === 'vip'
                    ? 'border-[#E2A43B] ring-1 ring-[#E2A43B]/40'
                    : 'border-[#E2A43B]/40'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Crown
                        className="w-4 h-4 text-[#FBBF24]"
                        aria-hidden="true"
                      />
                      <h3 className="text-base font-bold text-[#F1F3F5]">
                        Suscripción VIP (${VIP_SUBSCRIPTION_PRICE_USD}/mes)
                      </h3>
                    </div>
                    {effectiveVip && (
                      <span className="text-xs font-semibold text-[#6EE7B7]">
                        {!isFounderAccount && profile.vipExpiresAt
                          ? `Activa hasta ${new Date(
                              profile.vipExpiresAt
                            ).toLocaleDateString('es-ES', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}`
                          : 'Activa'}
                      </span>
                    )}
                  </div>

                  <ul className="mt-2.5 space-y-1.5 text-xs text-[#D1D5DB]">
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" />
                      <span>
                        Marco VIP resplandeciente animado según tu género (Azul Neón o Rosado/Fucsia con destellos) en avatar, feed, Refugio y chats
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" />
                      <span>
                        20% de descuento automático en los 25 Regalos VIP Premium (disponibles para todos con Link Coins)
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" />
                      <span>
                        Distintivo VIP dorado y prioridad visual en escuadra y eventos
                      </span>
                    </li>
                  </ul>
                </div>

                <FounderScheduleNotice compact />

                <div className="pt-3 border-t border-[#E2A43B]/20 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs text-[#9CA3AF] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#E2A43B]" />
                      <span>Elige método de pago (${VIP_SUBSCRIPTION_PRICE_USD} USD / {VIP_SUBSCRIPTION_PRICE_USDT} USDT)</span>
                    </span>
                    {effectiveVip && (
                      <span className="min-h-[34px] px-3 py-1 rounded-xl bg-[#172C22] border border-[#2D6249] text-[#6EE7B7] text-xs font-semibold inline-flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5" />
                        {isFounderAccount
                          ? 'Incluido con Fundador'
                          : 'VIP Activo'}
                      </span>
                    )}
                  </div>

                  {!effectiveVip && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setFeedback('');
                            setSubmitError('');
                            clearSelectedReceipt();
                            setPaymentMethod('paypal');
                            setCheckout({ kind: 'vip' });
                          }}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0070BA] hover:bg-[#005EA6] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Pagar con PayPal (${VIP_SUBSCRIPTION_PRICE_USD} USD)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setFeedback('');
                            setSubmitError('');
                            clearSelectedReceipt();
                            setPaymentMethod('binance');
                            setCheckout({ kind: 'vip' });
                          }}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F0B90B] hover:bg-[#E0AC08] text-[#0B0D10] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Pagar con Binance Pay ({VIP_SUBSCRIPTION_PRICE_USDT} USDT)</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setFeedback('');
                          setSubmitError('');
                          clearSelectedReceipt();
                          setCheckout({ kind: 'vip' });
                        }}
                        className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1E1A11] hover:bg-[#2A2315] border border-[#E2A43B]/50 text-[#FDE68A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                        <span>Ya realicé mi pago / Subir comprobante VIP</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Estado en vivo de solicitudes de compra del jugador */}
            {purchaseRequests.length > 0 && (
              <div className="mt-6 pt-5 border-t border-[#222731] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#F1F3F5]">
                    Estado de tus solicitudes de compra
                  </h3>
                  <span className="text-[11px] font-mono-tabular text-[#8B93A1]">
                    En tiempo real
                  </span>
                </div>
                <div className="space-y-2">
                  {purchaseRequests.slice(0, 5).map((req) => {
                    const badge = PURCHASE_STATUS_BADGE[req.status];
                    const bundleSpec =
                      resolveBundleSpecFromPurchaseRequest(req);
                    const isApproved = req.status === 'aprobado';
                    return (
                      <div
                        key={req.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 transition-colors ${
                          isApproved && bundleSpec
                            ? 'bg-[#0E1E16] border-emerald-500/45'
                            : 'bg-[#0F1216] border-[#242A34]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {req.receiptUrl && (
                            <button
                              type="button"
                              onClick={() => setReceiptPreviewZoom(req.receiptUrl)}
                              className="w-10 h-10 rounded-lg overflow-hidden border border-[#2D3542] shrink-0 cursor-pointer"
                              title="Ver captura del comprobante"
                            >
                              <PrivateReceiptImage
                                src={req.receiptUrl}
                                alt={`Comprobante ${req.packageName}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                              {req.packageName}
                            </p>
                            <p className="text-[11px] text-[#8B93A1] truncate">
                              {req.paymentMethod === 'binance_pay'
                                ? 'Binance Pay'
                                : 'PayPal'}{' '}
                              · ${req.usdAmount.toFixed(2)} USD · {req.createdAtLabel}
                            </p>
                            {isApproved && bundleSpec && (
                              <p
                                className={`mt-0.5 text-[10px] font-semibold ${
                                  hasPendingBundleVouchers
                                    ? 'text-[#6EE7B7]'
                                    : 'text-[#8B93A1]'
                                }`}
                              >
                                {hasPendingBundleVouchers
                                  ? 'Toca "Aprobado · Canjear" para reclamar tus vales'
                                  : areAllBundleVouchersRedeemed
                                  ? 'Vales de este lote ya canjeados'
                                  : 'Aprobado · Revisa tus vales o tickets'}
                              </p>
                            )}
                          </div>
                        </div>
                        {isApproved && bundleSpec && areAllBundleVouchersRedeemed ? (
                          <span
                            className={`px-2.5 py-1.5 rounded-md border text-[11px] font-bold shrink-0 inline-flex items-center gap-1 opacity-85 ${badge.className}`}
                          >
                            <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Aprobado · Canjeado</span>
                          </span>
                        ) : isApproved ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                bundleSpec &&
                                hasPendingBundleVouchers &&
                                (bundleVouchers.tactical_picks_remaining > 0 ||
                                  bundleVouchers.vip_picks_remaining > 0)
                              ) {
                                setVoucherOpenKind(
                                  bundleVouchers.tactical_picks_remaining > 0
                                    ? 'tactical'
                                    : 'vip'
                                );
                                setVoucherOpenToken((n) => n + 1);
                              } else if (onOpenVitrina) {
                                onClose();
                                onOpenVitrina();
                              } else {
                                setFeedback(
                                  `Tu solicitud "${req.packageName}" ya fue aprobada y acreditada.`
                                );
                              }
                            }}
                            title={
                              bundleSpec && hasPendingBundleVouchers
                                ? `Abrir canje de vales de ${bundleSpec.label}`
                                : 'Solicitud aprobada'
                            }
                            className={`px-2.5 py-1.5 rounded-md border text-[11px] font-bold shrink-0 cursor-pointer inline-flex items-center gap-1 hover:brightness-110 transition-all ${badge.className}`}
                          >
                            <Ticket className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>
                              {bundleSpec &&
                              hasPendingBundleVouchers &&
                              (bundleVouchers.tactical_picks_remaining > 0 ||
                                bundleVouchers.vip_picks_remaining > 0)
                                ? 'Aprobado · Canjear'
                                : bundleSpec && hasPendingBundleVouchers
                                ? 'Aprobado · Pendiente'
                                : badge.label}
                            </span>
                          </button>
                        ) : (
                          <span
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-bold shrink-0 ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : activeTab === 'enviar' ? (
          <form onSubmit={handleSendTransferOrGift} className="mt-5 space-y-4">
            {isFounderAccount && (
              <div className="p-3 rounded-xl bg-[#1A160E] border border-[#E2A43B]/45 text-xs text-[#FDE68A] flex items-start gap-2">
                <Award className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                <span>
                  Privilegio de Fundador activo: puedes enviar Link Coins y regalos a cualquier operador sin descuento de saldo.
                </span>
              </div>
            )}

            {transferSuccess && (
              <div className="p-3 rounded-xl bg-[#1A241E] border border-[#2B4736] text-xs text-[#A7F3D0] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
                <span>{transferSuccess}</span>
              </div>
            )}

            {transferError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#FCA5A5] bg-[#2C1618] border border-[#5B2228] rounded-xl px-3 py-2"
              >
                {transferError}
              </p>
            )}

            {/* Buscar jugador destinatario */}
            <div className="space-y-2">
              <label
                htmlFor="wallet-player-search"
                className="block text-xs font-medium text-[#D1D5DB]"
              >
                Buscar operador destinatario (Gamer Tag o ID)
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="wallet-player-search"
                  type="text"
                  value={playerQuery}
                  onChange={(e) => setPlayerQuery(e.target.value)}
                  placeholder="Ej. ShadowValk o ID de COD Mobile..."
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                />
              </div>

              {eligibleRecipients.length === 0 ? (
                <p className="text-xs text-[#8B93A1] p-3 rounded-xl bg-[#0B0D10] border border-[#222731]">
                  No se encontraron operadores disponibles. Escribe al menos 2 caracteres para buscar en COD LINK.
                </p>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  {eligibleRecipients.slice(0, 8).map((player) => {
                    const active = selectedRecipient?.id === player.id;
                    return (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() => {
                          setSelectedRecipient(player);
                          setTransferError('');
                        }}
                        className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1D222C] border-[#E2A43B]'
                            : 'bg-[#0F1216] border-[#222731] hover:border-[#343C4A]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <OperatorAvatar
                            src={player.avatarUrl}
                            alt={player.gamerTag}
                            isVip={player.isVip}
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
                              {player.role} · ID {player.codUid || 'Operador'}
                            </p>
                          </div>
                        </div>
                        {active && (
                          <Check className="w-4 h-4 text-[#E2A43B] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selector Regalar Link Coins vs Regalar con LC (disponible para todos los usuarios) */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731]">
              <button
                type="button"
                onClick={() => {
                  setSendMode('coins');
                  setTransferError('');
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  sendMode === 'coins'
                    ? 'bg-[#1F242D] text-[#E2A43B]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Coins className="w-3.5 h-3.5" />
                <span>Regalar Link Coins</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSendMode('gift');
                  setTransferError('');
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  sendMode === 'gift'
                    ? 'bg-[#1F242D] text-[#E2A43B]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Gift className="w-3.5 h-3.5" />
                <span>Regalar con LC</span>
              </button>
            </div>

            {sendMode === 'coins' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_LC_AMOUNTS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setAmountInput(String(preset));
                        setTransferError('');
                      }}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-mono-tabular font-semibold border cursor-pointer ${
                        Number(amountInput) === preset
                          ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
                          : 'bg-[#0F1216] border-[#242A34] text-[#E5E7EB]'
                      }`}
                    >
                      {preset.toLocaleString('es-ES')} LC
                    </button>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="wallet-custom-amount"
                    className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
                  >
                    Monto de Link Coins a regalar (LC)
                  </label>
                  <div className="relative">
                    <Coins className="w-4 h-4 text-[#E2A43B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="wallet-custom-amount"
                      type="number"
                      min={1}
                      max={100000}
                      value={amountInput}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        setTransferError('');
                      }}
                      className="w-full min-h-[42px] pl-10 pr-12 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm font-mono-tabular text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono-tabular text-[#8B93A1]">
                      LC
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#0B0D10] border border-[#222731] text-[11px] leading-relaxed">
                  {isFounderAccount ? (
                    <span className="text-[#FACC15] font-semibold">
                      Privilegio Fundador: se acreditarán +
                      {Math.max(0, Math.floor(Number(amountInput) || 0)).toLocaleString(
                        'es-ES'
                      )}{' '}
                      LC a {selectedRecipient?.gamerTag || 'el destinatario'} sin descontar tu saldo.
                    </span>
                  ) : (
                    <span className="text-[#D1D5DB]">
                      Se descontarán{' '}
                      <strong className="text-[#FACC15] font-mono-tabular">
                        {Math.max(0, Math.floor(Number(amountInput) || 0)).toLocaleString(
                          'es-ES'
                        )}{' '}
                        LC
                      </strong>{' '}
                      de tu saldo ({profile.linkCoins.toLocaleString('es-ES')} LC) y se sumarán al instante a{' '}
                      <strong className="text-[#F1F3F5]">
                        {selectedRecipient?.gamerTag || 'el destinatario'}
                      </strong>
                      .
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#D1D5DB]">
                  Elige un regalo de Link Coins para enviar:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                  {paidGiftsList.map((gift) => {
                    const active = selectedGift.id === gift.id;
                    const isVipGift =
                      Boolean(gift.isVipExclusive) || gift.tier === 'vip';
                    const finalPrice = getGiftFinalPrice(
                      gift.coinCost,
                      isVipGift ? 'vip' : 'tacticos',
                      effectiveVip,
                      isFounderAccount
                    );
                    const hasVipDiscount =
                      !isFounderAccount &&
                      effectiveVip &&
                      isVipGift &&
                      finalPrice < gift.coinCost;
                    return (
                      <button
                        key={gift.id}
                        type="button"
                        onClick={() => {
                          setSelectedGift(gift);
                          setTransferError('');
                        }}
                        className={`relative p-2 rounded-xl border flex flex-col items-center text-center cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1D222B] border-[#3B82F6]'
                            : gift.isVipExclusive
                            ? 'bg-[#1B140E] border-[#F97316]/40 hover:border-[#FACC15]'
                            : 'bg-[#0F1216] border-[#222731] hover:border-[#3B82F6]/50'
                        }`}
                      >
                        {hasVipDiscount && (
                          <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-[#FACC15]/20 border border-[#FACC15]/60 text-[8px] font-bold text-[#FACC15] leading-none">
                            -20% VIP
                          </span>
                        )}
                        <GiftArtwork gift={gift} size="sm" />
                        <span className="mt-1.5 text-[11px] font-semibold line-clamp-1 text-[#F1F3F5]">
                          {formatGiftDisplayName(gift.name)}
                        </span>
                        {hasVipDiscount ? (
                          <span className="flex items-center justify-center gap-1 flex-wrap text-[10px] font-mono-tabular">
                            <span className="text-[#9CA3AF] line-through">
                              {gift.coinCost.toLocaleString('es-ES')}
                            </span>
                            <span className="font-bold text-[#FACC15]">
                              {finalPrice.toLocaleString('es-ES')} LC
                            </span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono-tabular font-bold text-[#FACC15]">
                            {isFounderAccount
                              ? 'Libre'
                              : `${finalPrice.toLocaleString('es-ES')} LC`}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedRecipient || sendingTransfer}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>
                {sendingTransfer
                  ? 'Procesando envío...'
                  : !selectedRecipient
                  ? 'Selecciona un destinatario'
                  : sendMode === 'gift'
                  ? isFounderAccount
                    ? `Enviar "${formatGiftDisplayName(selectedGift.name)}" a ${selectedRecipient.gamerTag} (Fundador)`
                    : `Enviar "${formatGiftDisplayName(selectedGift.name)}" (${selectedGiftFinalPrice.toLocaleString('es-ES')} LC)`
                  : isFounderAccount
                  ? `Enviar ${Number(amountInput || 0).toLocaleString(
                      'es-ES'
                    )} LC a ${selectedRecipient.gamerTag} (Sin descuento)`
                  : `Enviar ${Number(amountInput || 0).toLocaleString(
                      'es-ES'
                    )} LC a ${selectedRecipient.gamerTag}`}
              </span>
            </button>
          </form>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-sm font-semibold text-[#F1F3F5]">
                    Movimientos del Monedero
                  </h3>
                  <span className="text-[11px] font-mono-tabular text-[#8B93A1]">
                    {visibleWalletTransactions.length} registros
                  </span>
                </div>
                {visibleWalletTransactions.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setHistoryConfirmTarget({
                        category: 'walletTxIds',
                        ids: visibleWalletTransactions.map((tx) => tx.id),
                        title: 'Limpiar historial visible',
                        itemName: `${visibleWalletTransactions.length} movimiento${
                          visibleWalletTransactions.length === 1 ? '' : 's'
                        } del Monedero`,
                      })
                    }
                    className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#161A22] hover:bg-[#23181A] border border-[#2A313E] hover:border-[#EF4444]/45 text-[11px] font-semibold text-[#9CA3AF] hover:text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Limpiar historial visible</span>
                  </button>
                )}
              </div>

              {visibleWalletTransactions.length === 0 ? (
                <p className="text-xs text-[#8B93A1] p-3.5 rounded-xl bg-[#0F1216] border border-[#222731]">
                  {walletTransactions.length > 0
                    ? 'No tienes movimientos visibles en tu historial. Tus saldos, medallas, regalos y auditoría siguen intactos.'
                    : 'Aún no hay movimientos registrados en tu monedero. Cuando envíes o recibas Link Coins o regalos aparecerán aquí en tiempo real.'}
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {visibleWalletTransactions.map((tx) => {
                    const isFounderFreeGrant =
                      isFounderAccount &&
                      !tx.isIncoming &&
                      /sin descuento/i.test(tx.description);
                    const isIncoming = tx.isIncoming;
                    const isOutgoing =
                      !isFounderFreeGrant &&
                      !tx.isIncoming &&
                      (tx.txType === 'sent' || tx.txType === 'gift_sent');
                    return (
                      <div
                        key={tx.id}
                        className="p-3 rounded-xl bg-[#0F1216] border border-[#242A34] flex items-center justify-between gap-2.5"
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
                              <ArrowDownLeft className="w-4 h-4" />
                            ) : (
                              <ArrowUpRight className="w-4 h-4" />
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

                        <div className="flex items-center gap-2 shrink-0">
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
                          <button
                            type="button"
                            onClick={() =>
                              setHistoryConfirmTarget({
                                category: 'walletTxIds',
                                ids: [tx.id],
                                title: 'Eliminar del historial',
                                itemName: tx.description,
                              })
                            }
                            aria-label="Eliminar del historial"
                            title="Eliminar del historial"
                            className="w-7 h-7 rounded-lg bg-[#161A22] hover:bg-[#2A181B] border border-[#242A34] hover:border-[#EF4444]/45 text-[#6B7280] hover:text-[#FCA5A5] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {visiblePurchaseRequests.length > 0 && (
              <div className="pt-4 border-t border-[#222731] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <h3 className="text-sm font-semibold text-[#F1F3F5]">
                      Tus solicitudes de compra
                    </h3>
                    <span className="text-[11px] text-[#8B93A1]">
                      PayPal / Binance
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setHistoryConfirmTarget({
                        category: 'purchaseRequestIds',
                        ids: visiblePurchaseRequests.map((r) => r.id),
                        title: 'Limpiar historial visible',
                        itemName: `${visiblePurchaseRequests.length} solicitud${
                          visiblePurchaseRequests.length === 1 ? '' : 'es'
                        } de compra`,
                      })
                    }
                    className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#161A22] hover:bg-[#23181A] border border-[#2A313E] hover:border-[#EF4444]/45 text-[11px] font-semibold text-[#9CA3AF] hover:text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Limpiar historial visible</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {visiblePurchaseRequests.slice(0, 12).map((req) => {
                    const badge = PURCHASE_STATUS_BADGE[req.status];
                    return (
                      <div
                        key={req.id}
                        className="p-3 rounded-xl bg-[#0F1216] border border-[#242A34] flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {req.receiptUrl && (
                            <button
                              type="button"
                              onClick={() => setReceiptPreviewZoom(req.receiptUrl)}
                              className="w-10 h-10 rounded-lg overflow-hidden border border-[#2D3542] shrink-0 cursor-pointer"
                              title="Ampliar captura"
                            >
                              <PrivateReceiptImage
                                src={req.receiptUrl}
                                alt={`Comprobante ${req.packageName}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                              {req.packageName}
                            </p>
                            <p className="text-[11px] text-[#8B93A1]">
                              {req.paymentMethod === 'binance_pay'
                                ? 'Binance Pay'
                                : 'PayPal'}{' '}
                              · ${req.usdAmount.toFixed(2)} USD ·{' '}
                              {req.createdAtLabel}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold shrink-0 ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setHistoryConfirmTarget({
                                category: 'purchaseRequestIds',
                                ids: [req.id],
                                title: 'Eliminar del historial',
                                itemName: `${req.packageName} (${badge.label})`,
                              })
                            }
                            aria-label="Eliminar del historial"
                            title="Eliminar del historial"
                            className="w-7 h-7 rounded-lg bg-[#161A22] hover:bg-[#2A181B] border border-[#242A34] hover:border-[#EF4444]/45 text-[#6B7280] hover:text-[#FCA5A5] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal de ampliación de captura de comprobante */}
      {receiptPreviewZoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Comprobante ampliado"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setReceiptPreviewZoom(null)}
        >
          <div
            className="max-w-lg w-full bg-[#14171C] border border-[#2D3543] rounded-2xl p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#FDE68A]">
                Comprobante de pago
              </span>
              <button
                type="button"
                onClick={() => setReceiptPreviewZoom(null)}
                aria-label="Cerrar captura"
                className="w-8 h-8 rounded-lg bg-[#1E232C] text-[#F1F3F5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <PrivateReceiptImage
              src={receiptPreviewZoom}
              alt="Comprobante de pago ampliado"
              referrerPolicy="no-referrer"
              className="w-full max-h-[75dvh] object-contain rounded-xl bg-[#0B0D10]"
            />
          </div>
        </div>
      )}

      {/* Modal de ampliación de QR Binance Pay */}
      {qrZoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Código QR ampliado de Binance Pay"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setQrZoomOpen(false)}
        >
          <div
            className="max-w-sm w-full bg-[#14171C] border border-[#F0B90B]/60 rounded-2xl p-5 flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between">
              <span className="text-sm font-bold text-[#FCD34D]">
                Binance Pay QR · ${checkoutUsd.toFixed(2)} USD
              </span>
              <button
                type="button"
                onClick={() => setQrZoomOpen(false)}
                aria-label="Cerrar vista ampliada"
                className="w-9 h-9 rounded-xl bg-[#1E232C] text-[#F1F3F5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-white">
              <img
                src={binancePayQr}
                alt="Código QR ampliado de Binance Pay COD LINK"
                className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
              />
            </div>
            <a
              href={binancePayQr}
              download="binance-pay-qr-codlink.png"
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#F0B90B] text-[#0B0D10] text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Descargar imagen QR</span>
            </a>
          </div>
        </div>
      )}

      {/* Modal de confirmación para envío de regalo o transferencia de Link Coins */}
      {confirmGiftOpen && selectedRecipient && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="economy-confirm-gift-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => {
            if (!sendingTransfer) setConfirmGiftOpen(false);
          }}
        >
          <div
            className="w-full max-w-sm bg-[#14171C] border border-[#F97316]/60 rounded-2xl p-5 space-y-4 shadow-[0_0_28px_rgba(249,115,22,0.22)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FB923C]">
                {sendMode === 'gift' ? (
                  <Gift className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                ) : (
                  <Coins className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
                )}
                <span>
                  {sendMode === 'gift'
                    ? 'Confirmar envío de regalo'
                    : 'Confirmar envío de Link Coins'}
                </span>
              </span>
              <button
                type="button"
                disabled={sendingTransfer}
                onClick={() => setConfirmGiftOpen(false)}
                aria-label="Cancelar confirmación"
                className="w-8 h-8 rounded-lg bg-[#1C212A] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {sendMode === 'gift' ? (
              <div className="p-3.5 rounded-xl bg-[#0E1116] border border-[#242934] flex items-center gap-3">
                <GiftArtwork gift={selectedGift} size="md" />
                <div className="min-w-0 flex-1">
                  <h3
                    id="economy-confirm-gift-title"
                    className="text-sm font-bold text-[#F1F3F5] truncate"
                  >
                    {formatGiftDisplayName(selectedGift.name)}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9CA3AF] truncate">
                    Destinatario:{' '}
                    <span className="text-[#F1F3F5] font-semibold">
                      {selectedRecipient.gamerTag}
                    </span>
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 flex-wrap text-xs font-mono-tabular font-bold text-[#FACC15]">
                    {isFounderAccount ? (
                      <span>0 LC · Gratis (Fundador)</span>
                    ) : selectedGiftHasVipDiscount ? (
                      <>
                        <span className="text-[#9CA3AF] line-through">
                          {selectedGift.coinCost.toLocaleString('es-ES')} LC
                        </span>
                        <span>
                          {selectedGiftFinalPrice.toLocaleString('es-ES')} LC
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#FACC15]/20 border border-[#FACC15]/55 text-[9px] font-bold text-[#FACC15] leading-none">
                          -20% VIP
                        </span>
                      </>
                    ) : (
                      <span>
                        {selectedGiftFinalPrice.toLocaleString('es-ES')} LC
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#0E1116] border border-[#242934] flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#F97316]/20 border border-[#F97316]/60 flex items-center justify-center shrink-0">
                  <Coins className="w-5 h-5 text-[#FACC15]" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3
                    id="economy-confirm-gift-title"
                    className="text-sm font-bold text-[#F1F3F5] font-mono-tabular"
                  >
                    +{Math.max(0, Math.floor(Number(amountInput))).toLocaleString(
                      'es-ES'
                    )}{' '}
                    Link Coins
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9CA3AF] truncate">
                    Destinatario:{' '}
                    <span className="text-[#F1F3F5] font-semibold">
                      {selectedRecipient.gamerTag}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-[#4ADE80]">
                    {isFounderAccount
                      ? 'Sin descuento de saldo (Fundador)'
                      : `Se descontarán ${Math.max(
                          0,
                          Math.floor(Number(amountInput))
                        ).toLocaleString('es-ES')} LC de tu monedero`}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={sendingTransfer}
                onClick={() => setConfirmGiftOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2B1215] hover:bg-[#3A161A] border border-[#EF4444]/60 text-xs font-semibold text-[#FECACA] cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={sendingTransfer}
                onClick={executeSendTransferOrGift}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {sendingTransfer ? 'Enviando...' : 'Confirmar envío'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ActionConfirmModal
        open={confirmCheckoutOpen && Boolean(checkout)}
        title={
          checkout?.kind === 'vip'
            ? 'Confirmar solicitud VIP'
            : 'Confirmar solicitud de Link Coins'
        }
        itemName={
          checkout?.kind === 'vip'
            ? 'Suscripción VIP COD LINK (1 mes)'
            : checkout
            ? formatPackageSummaryLabel(checkout.pkg)
            : ''
        }
        description="Se enviará tu solicitud con el comprobante adjunto para verificación y activación."
        costLabel={
          checkout?.kind === 'vip'
            ? `$${VIP_SUBSCRIPTION_PRICE_USD.toFixed(2)} USD`
            : checkout
            ? `$${checkout.pkg.usdPrice.toFixed(2)} USD`
            : '$0.00 USD'
        }
        confirmLabel="Confirmar envío"
        cancelLabel="Cancelar"
        busy={submitting}
        busyLabel="Enviando solicitud..."
        accent="amber"
        onCancel={() => {
          if (!submitting) setConfirmCheckoutOpen(false);
        }}
        onConfirm={async () => {
          setConfirmCheckoutOpen(false);
          await handleConfirmPaymentSubmitted();
        }}
      />

      <ActionConfirmModal
        open={Boolean(historyConfirmTarget)}
        title={historyConfirmTarget?.title || 'Eliminar del historial'}
        itemName={historyConfirmTarget?.itemName || ''}
        description="Solo se ocultará de tu historial visual en todos tus dispositivos."
        costLabel="0 LC (sin cambios)"
        isFreeFounder
        warningText="No afecta tu saldo de Link Coins, medallas, regalos en vitrina, tickets de ruleta ni el historial real de auditoría del Fundador."
        confirmLabel="Ocultar del historial"
        cancelLabel="Cancelar"
        busy={hidingHistoryBusy}
        busyLabel="Ocultando..."
        accent="amber"
        onCancel={() => {
          if (!hidingHistoryBusy) setHistoryConfirmTarget(null);
        }}
        onConfirm={async () => {
          if (!historyConfirmTarget) return;
          setHidingHistoryBusy(true);
          try {
            const next = await hideHistoryItems(
              profile.id,
              historyConfirmTarget.category,
              historyConfirmTarget.ids
            );
            setHiddenHistory(next);
            setHistoryConfirmTarget(null);
          } finally {
            setHidingHistoryBusy(false);
          }
        }}
      />
    </div>
  );
};
