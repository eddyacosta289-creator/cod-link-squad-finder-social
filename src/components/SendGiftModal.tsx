import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  Lock,
  X,
} from 'lucide-react';
import {
  ALL_GIFTS_CATALOG,
  GIFTS_CATALOG,
  VIP_GIFTS_CATALOG,
} from '../data/gifts';
import { COMMUNITY_PLAYERS } from '../data/players';
import { isFounderGamerTag } from '../services/sessionService';
import {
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
    gift: GiftItem
  ) => { ok: boolean; message: string };
  onOpenEconomy: (focus?: 'coins' | 'vip') => void;
  onClose: () => void;
}

type GiftFilter = 'Todos' | 'VIP' | 'Gratis' | 'Link Coins';

export const SendGiftModal: React.FC<SendGiftModalProps> = ({
  initialRecipient,
  initialGiftId,
  profile,
  onSendGift,
  onOpenEconomy,
  onClose,
}) => {
  const selectableRecipients = COMMUNITY_PLAYERS.filter(
    (p) => p.gamerTag.toLowerCase() !== profile.gamerTag.toLowerCase()
  );
  const [recipient, setRecipient] = useState<OtherPlayerProfile>(
    initialRecipient ?? selectableRecipients[0] ?? COMMUNITY_PLAYERS[0]
  );
  const [filter, setFilter] = useState<GiftFilter>('Todos');
  const [selectedGift, setSelectedGift] = useState<GiftItem>(
    () =>
      ALL_GIFTS_CATALOG.find((g) => g.id === initialGiftId) ??
      ALL_GIFTS_CATALOG[0]
  );
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    gift: GiftItem;
  } | null>(null);

  const isFounderAccount = Boolean(
    profile.isFounder && isFounderGamerTag(profile.gamerTag)
  );
  const hasVipAccess = Boolean(profile.isVip || isFounderAccount);

  const standardFiltered =
    filter === 'Todos'
      ? GIFTS_CATALOG
      : filter === 'VIP'
      ? []
      : GIFTS_CATALOG.filter((g) => g.acquisition === filter);

  const vipFiltered =
    filter === 'Todos' || filter === 'VIP' ? VIP_GIFTS_CATALOG : [];

  const vipLocked =
    Boolean(selectedGift.isVipExclusive) && !hasVipAccess && !isFounderAccount;
  const insufficientCoins =
    !isFounderAccount &&
    !vipLocked &&
    selectedGift.coinCost > 0 &&
    profile.linkCoins < selectedGift.coinCost;

  const handlePrimaryAction = () => {
    if (vipLocked) {
      onClose();
      onOpenEconomy('vip');
      return;
    }

    if (insufficientCoins) {
      onClose();
      onOpenEconomy('coins');
      return;
    }

    const res = onSendGift(recipient, selectedGift);
    setFeedback({ ok: res.ok, text: res.message, gift: selectedGift });
  };

  const renderGiftCard = (gift: GiftItem) => {
    const selected = selectedGift.id === gift.id;
    const isFreeHook = gift.coinCost === 0 && !gift.isVipExclusive;
    const priceLabel = isFreeHook
      ? 'Gratis (0 LC)'
      : `${gift.coinCost.toLocaleString('es-ES')} LC`;

    return (
      <button
        key={gift.id}
        type="button"
        onClick={() => {
          setSelectedGift(gift);
          setFeedback(null);
        }}
        className={`p-2.5 rounded-xl border flex flex-col items-center text-center transition-colors cursor-pointer ${
          selected
            ? 'bg-[#1D222B] border-[#E2A43B]'
            : gift.isVipExclusive
            ? 'bg-[#131418] border-[#E2A43B]/25 hover:border-[#E2A43B]/60'
            : 'bg-[#0F1216] border-[#222731] hover:border-[#343C4A]'
        }`}
      >
        <GiftArtwork gift={gift} size="md" />
        <span className="mt-2 text-[11px] font-semibold text-[#F1F3F5] leading-tight line-clamp-2">
          {gift.name}
        </span>
        <span
          className={`mt-1 text-[11px] font-mono-tabular font-semibold ${
            isFreeHook ? 'text-[#6EE7B7]' : 'text-[#E2A43B]'
          }`}
        >
          {priceLabel}
        </span>
        {isFounderAccount && !isFreeHook && (
          <span className="mt-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/15 border border-[#E2A43B]/40 text-[10px] font-semibold text-[#FBBF24] leading-none">
            Libre (Fundador)
          </span>
        )}
      </button>
    );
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
                <span>Bandeja de Regalos · 19 Estándar + 10 VIP</span>
              </div>
              <h2
                id="send-gift-title"
                className="mt-1 font-display text-2xl font-bold text-[#F1F3F5]"
              >
                Enviar regalo a {recipient.gamerTag}
              </h2>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-[#9CA3AF] flex-wrap">
                <span>
                  Saldo:{' '}
                  <span className="font-mono-tabular text-[#E2A43B] font-semibold">
                    {profile.linkCoins.toLocaleString('es-ES')} LC
                  </span>
                </span>
                {profile.isVip && !isFounderAccount && (
                  <span className="inline-flex items-center gap-1 text-[#FBBF24] font-semibold">
                    · <Crown className="w-3 h-3" /> VIP activo ($5/mes)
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
                    · Activar VIP ($5/mes)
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
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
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
                    <span className="truncate">{feedback.gift.name}</span>
                  </p>
                  <p className="text-[11px] opacity-90">{feedback.text}</p>
                </div>
              </div>
              {!feedback.ok && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenEconomy(
                      feedback.gift.isVipExclusive && !hasVipAccess
                        ? 'vip'
                        : 'coins'
                    );
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#E2A43B] text-[#0B0D10] font-semibold whitespace-nowrap cursor-pointer shrink-0"
                >
                  {feedback.gift.isVipExclusive && !hasVipAccess
                    ? 'VIP $5/mes'
                    : 'Recargar LC'}
                </button>
              )}
            </div>
          )}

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
                {selectableRecipients.map((p) => (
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
                { id: 'Todos', label: 'Todos (29)' },
                { id: 'VIP', label: 'Regalos VIP (10)' },
                { id: 'Gratis', label: 'Gratis (1)' },
                { id: 'Link Coins', label: 'Link Coins (18)' },
              ] as { id: GiftFilter; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                  filter === t.id
                    ? 'bg-[#1F242D] text-[#E2A43B]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                {t.id === 'VIP' && (
                  <Crown className="w-3 h-3 text-[#FBBF24]" />
                )}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Sección Exclusiva: 10 Regalos VIP */}
          {vipFiltered.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FBBF24]">
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Regalos VIP Exclusivos (10)</span>
                </div>
                <span className="text-[11px] text-[#9CA3AF]">
                  {hasVipAccess
                    ? 'Canje exclusivo VIP con Link Coins'
                    : 'Requiere Suscripción VIP ($5/mes)'}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {vipFiltered.map(renderGiftCard)}
              </div>
            </div>
          )}

          {/* Catálogo Estándar: 19 Regalos */}
          {standardFiltered.length > 0 && (
            <div className="space-y-2.5">
              {filter === 'Todos' && (
                <div className="pt-2 border-t border-[#20252E] flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#E5E7EB]">
                    Regalos Estándar (19)
                  </span>
                  <span className="text-[11px] text-[#8B93A1]">
                    #01 Gratis · #02 al #19 en Link Coins
                  </span>
                </div>
              )}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {standardFiltered.map(renderGiftCard)}
              </div>
            </div>
          )}
        </div>

        {/* Barra inferior con validación de VIP ($5/mes) o Link Coins insuficientes */}
        <div className="p-4 sm:p-5 border-t border-[#222731] bg-[#101318] space-y-2.5">
          {vipLocked && (
            <div className="p-2.5 rounded-xl bg-[#1F1A11] border border-[#E2A43B]/40 flex items-center justify-between gap-2 text-xs text-[#FDE68A]">
              <span className="flex items-center gap-1.5 min-w-0">
                <Lock className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
                <span>
                  Regalo exclusivo de Suscripción VIP ($5 USD/mes) +{' '}
                  {selectedGift.coinCost.toLocaleString('es-ES')} LC.
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEconomy('vip');
                }}
                className="px-2.5 py-1 rounded-lg bg-[#E2A43B] text-[#0B0D10] font-semibold whitespace-nowrap cursor-pointer shrink-0"
              >
                Suscribirse PayPal
              </button>
            </div>
          )}

          {insufficientCoins && (
            <div className="p-2.5 rounded-xl bg-[#271819] border border-[#5B2228] flex items-center justify-between gap-2 text-xs text-[#FCA5A5]">
              <span>
                Te faltan{' '}
                <strong className="font-mono-tabular">
                  {(selectedGift.coinCost - profile.linkCoins).toLocaleString(
                    'es-ES'
                  )}{' '}
                  LC
                </strong>{' '}
                para enviar este regalo.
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

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <GiftArtwork gift={selectedGift} size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                  {selectedGift.name}
                </p>
                <p className="text-[11px] text-[#9CA3AF] font-mono-tabular flex items-center gap-1 flex-wrap">
                  <Coins className="w-3 h-3 text-[#E2A43B] shrink-0" />
                  <span>
                    {selectedGift.coinCost === 0 && !selectedGift.isVipExclusive
                      ? 'Gratis (0 LC)'
                      : `${selectedGift.coinCost.toLocaleString('es-ES')} LC`}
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

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                {vipLocked
                  ? 'Suscribirse VIP ($5/mes)'
                  : insufficientCoins
                  ? 'Recargar Link Coins'
                  : isFounderAccount
                  ? selectedGift.coinCost === 0 && !selectedGift.isVipExclusive
                    ? 'Enviar gratis'
                    : 'Enviar gratis (Fundador)'
                  : selectedGift.coinCost === 0 && !selectedGift.isVipExclusive
                  ? 'Enviar gratis'
                  : `Enviar · ${selectedGift.coinCost.toLocaleString('es-ES')} LC`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
