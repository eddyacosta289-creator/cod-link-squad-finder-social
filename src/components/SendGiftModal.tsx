import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Coins,
  Gift,
  X,
} from 'lucide-react';
import { GIFTS_CATALOG } from '../data/gifts';
import { COMMUNITY_PLAYERS } from '../data/players';
import {
  GiftAcquisitionType,
  GiftItem,
  OtherPlayerProfile,
  UserProfile,
} from '../types/codlink';
import { GiftArtwork } from './GiftArtwork';

interface SendGiftModalProps {
  initialRecipient?: OtherPlayerProfile | null;
  initialGiftId?: string;
  profile: UserProfile;
  onSendGift: (
    recipient: OtherPlayerProfile,
    gift: GiftItem,
    paidViaPaypal?: boolean
  ) => { ok: boolean; message: string };
  onOpenEconomy: () => void;
  onClose: () => void;
}

type GiftFilter = 'Todos' | GiftAcquisitionType;

export const SendGiftModal: React.FC<SendGiftModalProps> = ({
  initialRecipient,
  initialGiftId,
  profile,
  onSendGift,
  onOpenEconomy,
  onClose,
}) => {
  const [recipient, setRecipient] = useState<OtherPlayerProfile>(
    initialRecipient ?? COMMUNITY_PLAYERS[0]
  );
  const [filter, setFilter] = useState<GiftFilter>('Todos');
  const [selectedGift, setSelectedGift] = useState<GiftItem>(
    () =>
      GIFTS_CATALOG.find((g) => g.id === initialGiftId) ?? GIFTS_CATALOG[0]
  );
  const [paypalGiftCheckout, setPaypalGiftCheckout] =
    useState<GiftItem | null>(null);
  const [paypalEmail, setPaypalEmail] = useState('operador@paypal.com');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const visibleGifts =
    filter === 'Todos'
      ? GIFTS_CATALOG
      : GIFTS_CATALOG.filter((g) => g.acquisition === filter);

  const handlePrimaryAction = () => {
    // Si es regalo premium de PayPal y no tiene acceso Fundador, abrir paso PayPal
    if (selectedGift.acquisition === 'PayPal' && !profile.isFounder) {
      setFeedback(null);
      setPaypalGiftCheckout(selectedGift);
      return;
    }

    const res = onSendGift(recipient, selectedGift, false);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleConfirmPaypalGift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paypalGiftCheckout) return;
    const res = onSendGift(recipient, paypalGiftCheckout, true);
    setFeedback({ ok: res.ok, text: res.message });
    setPaypalGiftCheckout(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-gift-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-xl bg-[#14171C] border-t sm:border border-[#282E3A] rounded-t-3xl sm:rounded-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 pb-3 border-b border-[#222731]">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E2A43B]">
                <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Bandeja de Regalos · Catálogo de 19</span>
              </div>
              <h2
                id="send-gift-title"
                className="mt-1 font-display text-2xl font-bold text-[#F1F3F5]"
              >
                {paypalGiftCheckout
                  ? 'Confirmar regalo vía PayPal'
                  : `Enviar regalo a ${recipient.gamerTag}`}
              </h2>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-[#9CA3AF] flex-wrap">
                <span>
                  Saldo:{' '}
                  <span className="font-mono-tabular text-[#E2A43B] font-semibold">
                    {profile.linkCoins.toLocaleString('es-ES')} LC
                  </span>
                </span>
                {profile.isFounder && (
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
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                feedback.ok
                  ? 'bg-[#1A241E] border-[#2B4736] text-[#A7F3D0]'
                  : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
              }`}
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {feedback.text}
              </span>
              {!feedback.ok && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenEconomy();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#E2A43B] text-[#0B0D10] font-semibold whitespace-nowrap cursor-pointer"
                >
                  Recargar LC
                </button>
              )}
            </div>
          )}

          {paypalGiftCheckout ? (
            <form onSubmit={handleConfirmPaypalGift} className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0F1216] border border-[#2A3342] flex items-center gap-3.5">
                <GiftArtwork gift={paypalGiftCheckout} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#F1F3F5]">
                    {paypalGiftCheckout.name}
                  </p>
                  <p className="text-xs text-[#9CA3AF]">
                    Destinatario: {recipient.gamerTag}
                  </p>
                  <p className="mt-1 text-sm font-bold font-mono-tabular text-[#E2A43B]">
                    ${paypalGiftCheckout.usdPrice?.toFixed(2)} USD · PayPal
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="gift-paypal-email"
                  className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
                >
                  Cuenta PayPal
                </label>
                <input
                  id="gift-paypal-email"
                  type="email"
                  required
                  value={paypalEmail}
                  onChange={(e) => setPaypalEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#0070BA]"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaypalGiftCheckout(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1A1F28] border border-[#2C3442] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Volver</span>
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0070BA] hover:bg-[#005EA6] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  Pagar ${paypalGiftCheckout.usdPrice?.toFixed(2)} con PayPal y
                  enviar
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Selector de destinatario cuando se abre desde la vitrina */}
              {!initialRecipient && (
                <div>
                  <label
                    htmlFor="gift-recipient"
                    className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
                  >
                    Destinatario
                  </label>
                  <select
                    id="gift-recipient"
                    value={recipient.id}
                    onChange={(e) => {
                      const found = COMMUNITY_PLAYERS.find(
                        (p) => p.id === e.target.value
                      );
                      if (found) setRecipient(found);
                    }}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                  >
                    {COMMUNITY_PLAYERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.gamerTag} ({p.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Filtros por tipo de regalo */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731] overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'Todos', label: 'Todos (19)' },
                    { id: 'Gratis', label: 'Gratis (3)' },
                    { id: 'Link Coins', label: 'Link Coins (13)' },
                    { id: 'PayPal', label: 'PayPal (3)' },
                  ] as { id: GiftFilter; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFilter(t.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === t.id
                        ? 'bg-[#1F242D] text-[#E2A43B]'
                        : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Catálogo de los 19 regalos conservando siempre su fondo original */}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {visibleGifts.map((gift) => {
                  const selected = selectedGift.id === gift.id;
                  return (
                    <button
                      key={gift.id}
                      type="button"
                      onClick={() => setSelectedGift(gift)}
                      className={`p-2.5 rounded-xl border flex flex-col items-center text-center transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#1D222B] border-[#E2A43B]'
                          : 'bg-[#0F1216] border-[#222731] hover:border-[#343C4A]'
                      }`}
                    >
                      <GiftArtwork gift={gift} size="md" />
                      <span className="mt-2 text-[11px] font-semibold text-[#F1F3F5] leading-tight line-clamp-2">
                        {gift.name}
                      </span>
                      <span className="mt-1 text-[11px] font-mono-tabular text-[#E2A43B]">
                        {profile.isFounder && gift.acquisition !== 'Gratis'
                          ? 'Libre (Fundador)'
                          : gift.acquisition === 'Gratis'
                          ? 'Gratis'
                          : gift.acquisition === 'Link Coins'
                          ? `${gift.coinCost} LC`
                          : `$${gift.usdPrice?.toFixed(2)} PayPal`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {!paypalGiftCheckout && (
          <div className="p-4 sm:p-5 border-t border-[#222731] bg-[#101318] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                {selectedGift.name}
              </p>
              <p className="text-[11px] text-[#9CA3AF] font-mono-tabular flex items-center gap-1">
                <Coins className="w-3 h-3 text-[#E2A43B]" />
                {profile.isFounder && selectedGift.acquisition !== 'Gratis'
                  ? 'Envío desbloqueado (Fundador)'
                  : selectedGift.acquisition === 'Gratis'
                  ? 'Envío gratuito'
                  : selectedGift.acquisition === 'Link Coins'
                  ? `${selectedGift.coinCost} Link Coins`
                  : `$${selectedGift.usdPrice?.toFixed(2)} vía PayPal`}
              </p>
            </div>
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              {selectedGift.acquisition === 'PayPal' && !profile.isFounder
                ? `PayPal · $${selectedGift.usdPrice?.toFixed(2)}`
                : 'Enviar regalo'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
