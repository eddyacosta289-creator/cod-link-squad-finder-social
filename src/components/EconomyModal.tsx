import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Award,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Gift,
  History,
  Lock,
  Maximize2,
  MessageCircle,
  QrCode,
  Search,
  Send,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { CODLINK_ASSETS, MEDIA_ASSETS } from '../data/assetRegistry';
import { ALL_GIFTS_CATALOG } from '../data/gifts';
import {
  LINK_COIN_PACKAGES,
  OFFICIAL_BINANCE_PAY_ID,
  OFFICIAL_BINANCE_PAY_URL,
  OFFICIAL_PAYPAL_EMAIL,
  OFFICIAL_PAYPAL_URL,
  VIP_SUBSCRIPTION_PRICE_USD,
  VIP_SUBSCRIPTION_PRICE_USDT,
} from '../data/seedFeed';
import { searchPlayersInSupabase } from '../services/presenceService';
import {
  FOUNDER_BADGE_LABEL,
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import {
  SendLcOrGiftResult,
  sendLcOrGiftViaRpc,
} from '../services/walletService';
import {
  GiftItem,
  LinkCoinPackage,
  OtherPlayerProfile,
  PaymentRequestRecord,
  UserProfile,
  WalletTransactionRecord,
} from '../types/codlink';
import { GiftArtwork } from './GiftArtwork';
import { OperatorAvatar } from './OperatorAvatar';

const binancePayQr = MEDIA_ASSETS.binancePayQr;

export type EconomyModalFocus = 'coins' | 'vip' | 'wallet' | 'send' | 'history';

interface EconomyModalProps {
  profile: UserProfile;
  initialFocus?: EconomyModalFocus;
  initialRecipient?: OtherPlayerProfile | null;
  paymentRequests?: PaymentRequestRecord[];
  walletTransactions?: WalletTransactionRecord[];
  extraPlayers?: OtherPlayerProfile[];
  blockedIds?: string[];
  onClose: () => void;
  onSubmitPaymentRequest: (input: {
    requestType: 'coins' | 'vip';
    packageId?: string;
    packageLabel: string;
    coinsAmount?: number;
    amountUsd: number;
    paymentMethod: 'paypal' | 'binance_qr';
  }) => Promise<void>;
  onWalletTransferCompleted?: (payload: {
    recipient: OtherPlayerProfile;
    amount: number;
    gift?: GiftItem;
    result: SendLcOrGiftResult;
  }) => void;
  onReportVipPayment?: (
    paymentMethod: 'paypal' | 'binance_qr'
  ) => Promise<{ ok: boolean; message: string }>;
  onContactFounderReceipt?: (prefillText: string) => void;
}

type WalletTab = 'comprar' | 'enviar' | 'historial';

type PendingCheckout =
  | { kind: 'coins'; pkg: LinkCoinPackage }
  | { kind: 'vip' };

type PaymentMethod = 'paypal' | 'binance';

const STATUS_BADGE: Record<
  PaymentRequestRecord['status'],
  { label: string; className: string }
> = {
  pending: {
    label: 'Pendiente',
    className: 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#FCD34D]',
  },
  approved: {
    label: 'Aprobado',
    className: 'bg-[#10B981]/15 border-[#10B981]/40 text-[#6EE7B7]',
  },
  rejected: {
    label: 'Rechazado',
    className: 'bg-[#EF4444]/15 border-[#EF4444]/40 text-[#FCA5A5]',
  },
};

const QUICK_LC_AMOUNTS = [50, 80, 100, 500, 1000];

export const EconomyModal: React.FC<EconomyModalProps> = ({
  profile,
  initialFocus,
  initialRecipient = null,
  paymentRequests = [],
  walletTransactions = [],
  extraPlayers = [],
  blockedIds = [],
  onClose,
  onSubmitPaymentRequest,
  onWalletTransferCompleted,
  onReportVipPayment,
  onContactFounderReceipt,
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
  const [feedback, setFeedback] = useState('');
  const [vipReportFeedback, setVipReportFeedback] = useState('');
  const [reportingVipPayment, setReportingVipPayment] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Enviar / Regalar state
  const [playerQuery, setPlayerQuery] = useState('');
  const [remoteSearchResults, setRemoteSearchResults] = useState<
    OtherPlayerProfile[]
  >([]);
  const [sendMode, setSendMode] = useState<'coins' | 'gift'>('coins');
  const [selectedRecipient, setSelectedRecipient] =
    useState<OtherPlayerProfile | null>(initialRecipient);
  const [amountInput, setAmountInput] = useState<string>('80');
  const [selectedGift, setSelectedGift] = useState<GiftItem>(
    () =>
      ALL_GIFTS_CATALOG.find((g) => g.coinCost === 80) ??
      ALL_GIFTS_CATALOG.find((g) => g.coinCost > 0) ??
      ALL_GIFTS_CATALOG[0]
  );
  const [sendingTransfer, setSendingTransfer] = useState(false);
  const [confirmGiftOpen, setConfirmGiftOpen] = useState(false);
  const [transferError, setTransferError] = useState('');
  const [transferSuccess, setTransferSuccess] = useState('');

  const vipSectionRef = useRef<HTMLDivElement | null>(null);
  const coinsSectionRef = useRef<HTMLDivElement | null>(null);

  const isFounderAccount = isStrictFounderAccount(profile);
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
  }, [initialFocus]);

  const paidGiftsList = useMemo(
    () => ALL_GIFTS_CATALOG.filter((g) => g.coinCost > 0),
    []
  );

  const checkoutTitle = !checkout
    ? ''
    : checkout.kind === 'coins'
    ? `${checkout.pkg.label} (${(
        checkout.pkg.coins + checkout.pkg.bonusCoins
      ).toLocaleString('es-ES')} LC)`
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

  const handleReportVipPaymentDirect = async (
    methodOverride?: PaymentMethod
  ) => {
    if (reportingVipPayment || submitting) return;
    const chosen = methodOverride ?? paymentMethod;
    const dbMethod: 'paypal' | 'binance_qr' =
      chosen === 'paypal' ? 'paypal' : 'binance_qr';
    const methodLabel =
      chosen === 'paypal' ? 'PayPal ($5 USD)' : 'Binance Pay (5 USDT)';

    setSubmitError('');
    setVipReportFeedback('');
    setReportingVipPayment(true);
    try {
      if (onReportVipPayment) {
        const res = await onReportVipPayment(dbMethod);
        setVipReportFeedback(res.message);
        setFeedback(res.message);
      } else {
        await onSubmitPaymentRequest({
          requestType: 'vip',
          packageId: 'vip-monthly',
          packageLabel: 'Suscripción VIP COD LINK (1 mes)',
          amountUsd: VIP_SUBSCRIPTION_PRICE_USD,
          paymentMethod: dbMethod,
        });
        const msg = `Comprobante VIP (${methodLabel}) reportado con Gamer Tag ${profile.gamerTag} e ID ${profile.codUid}.`;
        setVipReportFeedback(msg);
        setFeedback(msg);
      }
      if (checkout?.kind === 'vip') {
        setCheckout(null);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'No se pudo reportar tu comprobante VIP.'
      );
    } finally {
      setReportingVipPayment(false);
    }
  };

  const handleConfirmPaymentSubmitted = async () => {
    if (!checkout || submitting) return;
    setSubmitError('');
    setSubmitting(true);
    const methodLabel =
      paymentMethod === 'paypal' ? 'PayPal' : 'Binance Pay (QR)';
    const dbMethod: 'paypal' | 'binance_qr' =
      paymentMethod === 'paypal' ? 'paypal' : 'binance_qr';

    try {
      if (checkout.kind === 'coins') {
        const total = checkout.pkg.coins + checkout.pkg.bonusCoins;
        await onSubmitPaymentRequest({
          requestType: 'coins',
          packageId: checkout.pkg.id,
          packageLabel: `${checkout.pkg.label} (${total.toLocaleString('es-ES')} LC)`,
          coinsAmount: total,
          amountUsd: checkout.pkg.usdPrice,
          paymentMethod: dbMethod,
        });
        setFeedback(
          `Solicitud enviada vía ${methodLabel} ($${checkout.pkg.usdPrice.toFixed(
            2
          )} USD) para +${total.toLocaleString(
            'es-ES'
          )} Link Coins. Estado: Pendiente de verificación.`
        );
      } else if (onReportVipPayment) {
        const res = await onReportVipPayment(dbMethod);
        setVipReportFeedback(res.message);
        setFeedback(res.message);
      } else {
        await onSubmitPaymentRequest({
          requestType: 'vip',
          packageId: 'vip-monthly',
          packageLabel: 'Suscripción VIP COD LINK (1 mes)',
          amountUsd: VIP_SUBSCRIPTION_PRICE_USD,
          paymentMethod: dbMethod,
        });
        setFeedback(
          `Solicitud de Suscripción VIP enviada vía ${methodLabel} ($${VIP_SUBSCRIPTION_PRICE_USD.toFixed(
            2
          )} USD). Estado: Pendiente de verificación.`
        );
      }
      setCheckout(null);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'No se pudo registrar tu solicitud de pago en Supabase.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReceiptToFounder = () => {
    if (!checkout || !onContactFounderReceipt) return;
    const methodLabel =
      paymentMethod === 'paypal' ? 'PayPal' : 'Binance Pay (QR)';
    const text = `Hola Eddyboom28, envié mi pago de $${checkoutUsd.toFixed(
      2
    )} USD por ${methodLabel} para "${checkoutTitle}" (Gamer Tag: ${
      profile.gamerTag
    } · ID: ${profile.codUid}). Aquí va mi comprobante para activación:`;
    onClose();
    onContactFounderReceipt(text);
  };

  const executeSendTransferOrGift = async () => {
    if (sendingTransfer || !selectedRecipient) return;

    const amountToSend =
      sendMode === 'gift'
        ? isFounderAccount
          ? 0
          : selectedGift.coinCost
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
        ? isFounderAccount
          ? 0
          : selectedGift.coinCost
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

    if (
      sendMode === 'gift' &&
      selectedGift.isVipExclusive &&
      !effectiveVip &&
      !isFounderAccount
    ) {
      setTransferError(
        'Activa tu suscripción VIP para desbloquear este regalo'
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

        {feedback && (
          <div className="mt-3 p-3 rounded-xl bg-[#1A241E] border border-[#2B4736] text-xs text-[#A7F3D0] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#34D399]" />
            <span>{feedback}</span>
          </div>
        )}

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
            <div className="p-4 rounded-xl bg-[#0F1216] border border-[#2A3342] space-y-2">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span>Concepto seleccionado</span>
                <span>Monto exacto</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[#F1F3F5]">
                  {checkoutTitle}
                </p>
                <span className="text-lg font-bold font-mono-tabular text-[#E2A43B] whitespace-nowrap">
                  ${checkoutUsd.toFixed(2)} USD
                </span>
              </div>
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

            {submitError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#FCA5A5] bg-[#7F1D1D]/30 border border-[#991B1B]/50 rounded-lg px-3 py-2"
              >
                {submitError}
              </p>
            )}

            {/* Acciones finales del comprobante */}
            <div className="space-y-2 pt-1">
              {!isFounderAccount && onContactFounderReceipt && (
                <button
                  type="button"
                  onClick={handleSendReceiptToFounder}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#E2A43B]/45 text-[#FBBF24] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Enviar comprobante por chat a Eddyboom28</span>
                </button>
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={submitting || reportingVipPayment}
                  onClick={() => {
                    setSubmitError('');
                    setCheckout(null);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Volver</span>
                </button>

                <button
                  type="button"
                  disabled={submitting || reportingVipPayment}
                  onClick={handleConfirmPaymentSubmitted}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-60 text-[#0B0D10] text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                >
                  {submitting || reportingVipPayment
                    ? 'Enviando reporte...'
                    : checkout.kind === 'vip'
                    ? 'Ya realicé mi pago / Reportar comprobante'
                    : 'Ya envié el pago · Registrar solicitud'}
                </button>
              </div>
            </div>
          </div>
        ) : activeTab === 'comprar' ? (
          <>
            {/* Paquetes de Link Coins abiertos a cualquier usuario */}
            <div ref={coinsSectionRef} className="mt-5">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-sm font-semibold text-[#F1F3F5]">
                  Paquetes de Link Coins
                </h3>
                <span className="text-xs text-[#9CA3AF]">
                  PayPal · Binance Pay QR
                </span>
              </div>

              <div className="space-y-2.5">
                {LINK_COIN_PACKAGES.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="p-3.5 rounded-xl bg-[#0F1216] border border-[#242A34] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={pkg.imageUrl || CODLINK_ASSETS.monedaLc}
                        alt={pkg.label}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-xl object-contain shrink-0 bg-[#151922] border border-[#E2A43B]/25 p-1"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F1F3F5] font-mono-tabular">
                          {pkg.coins.toLocaleString('es-ES')} LC
                          {pkg.bonusCoins > 0 && (
                            <span className="ml-1.5 text-xs text-[#E2A43B]">
                              +{pkg.bonusCoins} bonus
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#8B93A1] truncate">
                          {pkg.label}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFeedback('');
                        setCheckout({ kind: 'coins', pkg });
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D2430] hover:bg-[#252E3D] border border-[#333D4E] text-xs font-semibold text-[#F1F3F5] whitespace-nowrap cursor-pointer transition-colors shrink-0"
                    >
                      Pagar · ${pkg.usdPrice.toFixed(2)}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Suscripción VIP ($5) */}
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
                        Desbloquea los 10 Regalos VIP exclusivos (canjeables con Link Coins)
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
                            setVipReportFeedback('');
                            setSubmitError('');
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
                            setVipReportFeedback('');
                            setSubmitError('');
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
                        disabled={reportingVipPayment}
                        onClick={() => handleReportVipPaymentDirect()}
                        className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1E1A11] hover:bg-[#2A2315] border border-[#E2A43B]/50 text-[#FDE68A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                        <span>
                          {reportingVipPayment
                            ? 'Enviando notificación al Director Fundador...'
                            : 'Ya realicé mi pago / Reportar comprobante'}
                        </span>
                      </button>

                      {vipReportFeedback && (
                        <div
                          role="status"
                          className="p-2.5 rounded-xl bg-[#1A241E] border border-[#2B4736] text-[11px] text-[#A7F3D0] flex items-start gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#34D399]" />
                          <span>{vipReportFeedback}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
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

            {/* Selector Enviar LC vs Regalar catálogo */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731]">
              <button
                type="button"
                onClick={() => {
                  setSendMode('coins');
                  setTransferError('');
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  sendMode === 'coins'
                    ? 'bg-[#1F242D] text-[#E2A43B]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Coins className="w-3.5 h-3.5" />
                <span>Enviar Link Coins</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSendMode('gift');
                  setTransferError('');
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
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
                      onClick={() => setAmountInput(String(preset))}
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
                    Monto personalizado (LC)
                  </label>
                  <div className="relative">
                    <Coins className="w-4 h-4 text-[#E2A43B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="wallet-custom-amount"
                      type="number"
                      min={1}
                      max={100000}
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      className="w-full min-h-[42px] pl-10 pr-12 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm font-mono-tabular text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono-tabular text-[#8B93A1]">
                      LC
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#D1D5DB]">
                  Elige un regalo de Link Coins para enviar:
                </p>
                <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                  {paidGiftsList.map((gift) => {
                    const active = selectedGift.id === gift.id;
                    const giftVipLocked =
                      Boolean(gift.isVipExclusive) &&
                      !effectiveVip &&
                      !isFounderAccount;
                    return (
                      <button
                        key={gift.id}
                        type="button"
                        onClick={() => {
                          setSelectedGift(gift);
                          if (giftVipLocked) {
                            setTransferError(
                              'Activa tu suscripción VIP para desbloquear este regalo'
                            );
                          } else {
                            setTransferError('');
                          }
                        }}
                        className={`p-2 rounded-xl border flex flex-col items-center text-center cursor-pointer transition-colors ${
                          giftVipLocked
                            ? active
                              ? 'bg-[#171618] border-[#EF4444]'
                              : 'bg-[#121316] border-[#2E3036] opacity-90 hover:border-[#EF4444]/60'
                            : active
                            ? 'bg-[#1D222B] border-[#3B82F6]'
                            : 'bg-[#0F1216] border-[#222731] hover:border-[#3B82F6]/50'
                        }`}
                      >
                        {giftVipLocked && (
                          <span className="mb-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#2B1215] border border-[#EF4444]/60 text-[8px] font-bold text-[#FCA5A5]">
                            <Lock className="w-2.5 h-2.5 text-[#EF4444]" />
                            <span>Solo VIP Táctico</span>
                          </span>
                        )}
                        <GiftArtwork
                          gift={gift}
                          size="sm"
                          locked={giftVipLocked}
                          hideVipBadge={giftVipLocked}
                        />
                        <span
                          className={`mt-1.5 text-[11px] font-semibold line-clamp-1 ${
                            giftVipLocked ? 'text-[#9CA3AF]' : 'text-[#F1F3F5]'
                          }`}
                        >
                          {gift.name}
                        </span>
                        <span
                          className={`text-[10px] font-mono-tabular font-bold ${
                            giftVipLocked ? 'text-[#9CA3AF]' : 'text-[#FACC15]'
                          }`}
                        >
                          {isFounderAccount
                            ? 'Libre'
                            : `${gift.coinCost.toLocaleString('es-ES')} LC`}
                        </span>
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
                    ? `Enviar "${selectedGift.name}" a ${selectedRecipient.gamerTag} (Fundador)`
                    : `Enviar "${selectedGift.name}" (${selectedGift.coinCost} LC)`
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
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#F1F3F5]">
                  Movimientos del Monedero
                </h3>
                <span className="text-[11px] font-mono-tabular text-[#8B93A1]">
                  {walletTransactions.length} registros
                </span>
              </div>

              {walletTransactions.length === 0 ? (
                <p className="text-xs text-[#8B93A1] p-3.5 rounded-xl bg-[#0F1216] border border-[#222731]">
                  Aún no hay movimientos registrados en tu monedero. Cuando envíes o recibas Link Coins o regalos aparecerán aquí en tiempo real.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {walletTransactions.map((tx) => {
                    const isIncoming = tx.isIncoming;
                    const isOutgoing =
                      !tx.isIncoming &&
                      (tx.txType === 'sent' || tx.txType === 'gift_sent');
                    return (
                      <div
                        key={tx.id}
                        className="p-3 rounded-xl bg-[#0F1216] border border-[#242A34] flex items-center justify-between gap-3"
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
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {paymentRequests.length > 0 && (
              <div className="pt-4 border-t border-[#222731] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#F1F3F5]">
                    Tus solicitudes de pago
                  </h3>
                  <span className="text-[11px] text-[#8B93A1]">
                    PayPal / Binance
                  </span>
                </div>
                <div className="space-y-2">
                  {paymentRequests.slice(0, 6).map((req) => {
                    const badge = STATUS_BADGE[req.status];
                    return (
                      <div
                        key={req.id}
                        className="p-3 rounded-xl bg-[#0F1216] border border-[#242A34] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                            {req.packageLabel}
                          </p>
                          <p className="text-[11px] text-[#8B93A1]">
                            {req.paymentMethod === 'binance_qr'
                              ? 'Binance Pay QR'
                              : 'PayPal'}{' '}
                            · ${req.amountUsd.toFixed(2)} USD ·{' '}
                            {req.createdAtLabel}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold shrink-0 ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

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
                    {selectedGift.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9CA3AF] truncate">
                    Destinatario:{' '}
                    <span className="text-[#F1F3F5] font-semibold">
                      {selectedRecipient.gamerTag}
                    </span>
                  </p>
                  <p className="mt-1 text-xs font-mono-tabular font-bold text-[#FACC15]">
                    {isFounderAccount
                      ? '0 LC · Gratis (Fundador)'
                      : `${selectedGift.coinCost.toLocaleString('es-ES')} LC`}
                  </p>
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
    </div>
  );
};
