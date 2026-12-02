import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  LINK_COIN_PACKAGES,
  VIP_SUBSCRIPTION_PRICE_USD,
} from '../data/seedFeed';
import { isFounderGamerTag } from '../services/sessionService';
import { LinkCoinPackage, UserProfile } from '../types/codlink';

interface EconomyModalProps {
  profile: UserProfile;
  initialFocus?: 'coins' | 'vip';
  onClose: () => void;
  onCompleteCoinPurchase: (pkg: LinkCoinPackage) => void;
  onActivateVip: () => void;
}

type PendingCheckout =
  | { kind: 'coins'; pkg: LinkCoinPackage }
  | { kind: 'vip' };

export const EconomyModal: React.FC<EconomyModalProps> = ({
  profile,
  initialFocus,
  onClose,
  onCompleteCoinPurchase,
  onActivateVip,
}) => {
  const [checkout, setCheckout] = useState<PendingCheckout | null>(null);
  const [paypalEmail, setPaypalEmail] = useState('operador@paypal.com');
  const [feedback, setFeedback] = useState('');
  const vipSectionRef = useRef<HTMLDivElement | null>(null);
  const coinsSectionRef = useRef<HTMLDivElement | null>(null);

  const isFounderAccount = Boolean(
    profile.isFounder && isFounderGamerTag(profile.gamerTag)
  );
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

  const handleConfirmPaypal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkout) return;

    if (checkout.kind === 'coins') {
      onCompleteCoinPurchase(checkout.pkg);
      const total = checkout.pkg.coins + checkout.pkg.bonusCoins;
      setFeedback(
        `Pago PayPal aprobado ($${checkout.pkg.usdPrice.toFixed(
          2
        )} USD). Se acreditaron +${total.toLocaleString(
          'es-ES'
        )} Link Coins a tu cuenta.`
      );
    } else {
      onActivateVip();
      setFeedback(
        `Pago PayPal aprobado ($${VIP_SUBSCRIPTION_PRICE_USD}.00 USD). Tu suscripción VIP quedó activa al instante.`
      );
    }

    setCheckout(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="economy-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl max-h-[90dvh] overflow-y-auto p-5 sm:p-6">
        <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="economy-modal-title"
              className="font-display text-2xl font-bold text-[#F1F3F5]"
            >
              {checkout
                ? 'Confirmar pago con PayPal'
                : 'Tienda Link Coins y VIP ($5)'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
              {checkout
                ? 'Pasarela oficial exclusiva PayPal.'
                : 'Cualquier jugador (VIP o estándar) puede comprar Link Coins libremente.'}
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
                Creador / Fundador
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
          <form onSubmit={handleConfirmPaypal} className="mt-5 space-y-4">
            <div className="p-4 rounded-xl bg-[#0F1216] border border-[#2A3342] space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span>Concepto</span>
                <span>Método de pago</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[#F1F3F5]">
                  {checkout.kind === 'coins'
                    ? `${checkout.pkg.label} (${(
                        checkout.pkg.coins + checkout.pkg.bonusCoins
                      ).toLocaleString('es-ES')} LC)`
                    : 'Suscripción VIP COD LINK (1 mes)'}
                </p>
                <span className="px-2.5 py-1 rounded-lg bg-[#003087]/35 border border-[#0070BA]/50 text-xs font-bold text-[#93C5FD]">
                  PayPal
                </span>
              </div>
              <div className="pt-2 border-t border-[#1E232C] flex items-center justify-between">
                <span className="text-xs text-[#9CA3AF]">Total a pagar</span>
                <span className="text-lg font-bold font-mono-tabular text-[#E2A43B]">
                  $
                  {checkout.kind === 'coins'
                    ? checkout.pkg.usdPrice.toFixed(2)
                    : VIP_SUBSCRIPTION_PRICE_USD.toFixed(2)}{' '}
                  USD
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="paypal-email"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Cuenta PayPal
              </label>
              <input
                id="paypal-email"
                type="email"
                required
                value={paypalEmail}
                onChange={(e) => setPaypalEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#0070BA]"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setCheckout(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1A1F28] hover:bg-[#232A36] border border-[#2C3442] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver</span>
              </button>

              <button
                type="submit"
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0070BA] hover:bg-[#005EA6] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                Confirmar pago con PayPal
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Paquetes de Link Coins abiertos a cualquier usuario */}
            <div ref={coinsSectionRef} className="mt-5">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-sm font-semibold text-[#F1F3F5]">
                  Paquetes de Link Coins
                </h3>
                <span className="text-xs text-[#9CA3AF]">
                  Acceso libre · PayPal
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
                      PayPal · ${pkg.usdPrice.toFixed(2)}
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
                        Desbloquea los 10 Regalos VIP exclusivos (canjeables con Link Coins)
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" />
                      <span>
                        Distintivo VIP dorado en Refugio, publicaciones y chats
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" />
                      <span>
                        Prioridad visual en salas de escuadra, eventos y vitrinas
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="pt-2 border-t border-[#E2A43B]/20 flex items-center justify-between gap-3">
                  <span className="text-xs text-[#9CA3AF] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#E2A43B]" />
                    Solo PayPal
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
                      Suscribirse VIP · ${VIP_SUBSCRIPTION_PRICE_USD} PayPal
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
