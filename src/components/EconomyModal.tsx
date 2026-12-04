import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Maximize2,
  MessageCircle,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { MEDIA_ASSETS } from '../data/assetRegistry';
import {
  LINK_COIN_PACKAGES,
  OFFICIAL_PAYPAL_EMAIL,
  OFFICIAL_PAYPAL_URL,
  VIP_SUBSCRIPTION_PRICE_USD,
} from '../data/seedFeed';
import {
  FOUNDER_BADGE_LABEL,
  isFounderEmail,
  isFounderGamerTag,
} from '../services/sessionService';
import {
  LinkCoinPackage,
  PaymentRequestRecord,
  UserProfile,
} from '../types/codlink';

const binancePayQr = MEDIA_ASSETS.binancePayQr;

interface EconomyModalProps {
  profile: UserProfile;
  initialFocus?: 'coins' | 'vip';
  paymentRequests?: PaymentRequestRecord[];
  onClose: () => void;
  onSubmitPaymentRequest: (input: {
    requestType: 'coins' | 'vip';
    packageId?: string;
    packageLabel: string;
    coinsAmount?: number;
    amountUsd: number;
    paymentMethod: 'paypal' | 'binance_qr';
  }) => Promise<void>;
  onContactFounderReceipt?: (prefillText: string) => void;
}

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

export const EconomyModal: React.FC<EconomyModalProps> = ({
  profile,
  initialFocus,
  paymentRequests = [],
  onClose,
  onSubmitPaymentRequest,
  onContactFounderReceipt,
}) => {
  const [checkout, setCheckout] = useState<PendingCheckout | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('paypal');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [qrZoomOpen, setQrZoomOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const vipSectionRef = useRef<HTMLDivElement | null>(null);
  const coinsSectionRef = useRef<HTMLDivElement | null>(null);

  const isFounderAccount =
    isFounderEmail(profile.email) ||
    Boolean(profile.isFounder && isFounderGamerTag(profile.gamerTag, profile.email));
  const effectiveVip = Boolean(profile.isVip || isFounderAccount);

  useEffect(() => {
    if (initialFocus === 'vip') {
      vipSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    } else if (initialFocus === 'coins') {
      coinsSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, [initialFocus]);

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
    )} USD por ${methodLabel} para "${checkoutTitle}". Aquí va mi comprobante para activación:`;
    onClose();
    onContactFounderReceipt(text);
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
              className="font-display text-2xl font-bold text-[#F1F3F5]"
            >
              {checkout
                ? 'Completar pago · PayPal o Binance Pay'
                : 'Tienda Link Coins y VIP ($5/mes)'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
              {checkout
                ? 'Elige PayPal o escanea el QR oficial de Binance Pay.'
                : 'Cualquier jugador puede recargar Link Coins o activar VIP ($5/mes) vía PayPal o Binance Pay.'}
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
        <div className="mt-4 p-3.5 rounded-xl bg-[#0D1014] border border-[#222731] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Coins className="w-5 h-5 text-[#E2A43B]" aria-hidden="true" />
            <div>
              <p className="text-xs text-[#8B93A1]">Tu saldo actual</p>
              <p className="text-lg font-bold font-mono-tabular text-[#F1F3F5]">
                {profile.linkCoins.toLocaleString('es-ES')} Link Coins
              </p>
            </div>
          </div>
          <div className="text-right">
            {isFounderAccount ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FBBF24]">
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
                    ${checkoutUsd.toFixed(2)} USD / USDT
                  </span>
                </div>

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
                </div>

                <p className="text-[11px] text-[#D1D5DB] leading-relaxed">
                  1. Escanea este QR en tu app de Binance y envía{' '}
                  <strong className="text-[#FCD34D]">
                    ${checkoutUsd.toFixed(2)} USD/USDT
                  </strong>
                  .<br />
                  2. Envía la captura del comprobante al administrador (
                  <strong className="text-[#FBBF24]">Eddyboom28</strong>) para
                  activar tu VIP o acreditar tus Link Coins.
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
                  disabled={submitting}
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
                  disabled={submitting}
                  onClick={handleConfirmPaymentSubmitted}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-60 text-[#0B0D10] text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                >
                  {submitting
                    ? 'Registrando solicitud...'
                    : 'Ya envié el pago · Registrar solicitud'}
                </button>
              </div>
            </div>
          </div>
        ) : (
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
                    <div>
                      <p className="text-sm font-semibold text-[#F1F3F5] font-mono-tabular">
                        {pkg.coins.toLocaleString('es-ES')} LC
                        {pkg.bonusCoins > 0 && (
                          <span className="ml-1.5 text-xs text-[#E2A43B]">
                            +{pkg.bonusCoins} bonus
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#8B93A1]">{pkg.label}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFeedback('');
                        setCheckout({ kind: 'coins', pkg });
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D2430] hover:bg-[#252E3D] border border-[#333D4E] text-xs font-semibold text-[#F1F3F5] whitespace-nowrap cursor-pointer transition-colors"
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
                        Activa
                      </span>
                    )}
                  </div>

                  <ul className="mt-2.5 space-y-1.5 text-xs text-[#D1D5DB]">
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" />
                      <span>
                        Marco dorado resplandeciente animado en avatar, feed, Refugio y chats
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

                <div className="pt-2 border-t border-[#E2A43B]/20 flex items-center justify-between gap-3">
                  <span className="text-xs text-[#9CA3AF] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#E2A43B]" />
                    PayPal / Binance QR
                  </span>
                  {effectiveVip ? (
                    <span className="min-h-[40px] px-4 py-2 rounded-xl bg-[#172C22] border border-[#2D6249] text-[#6EE7B7] text-xs font-semibold inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      {isFounderAccount
                        ? 'Incluido con Fundador'
                        : 'VIP Activo'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setFeedback('');
                        setCheckout({ kind: 'vip' });
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      Suscribirse VIP · ${VIP_SUBSCRIPTION_PRICE_USD}/mes
                    </button>
                  )}
                </div>
              </div>
            </div>

            {paymentRequests.length > 0 && (
              <div className="mt-6 pt-5 border-t border-[#222731] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#F1F3F5]">
                    Tus solicitudes de pago
                  </h3>
                  <span className="text-[11px] text-[#8B93A1]">
                    Verificación en Supabase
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
          </>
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
    </div>
  );
};
