import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_GIFTS_CATALOG,
  GIFTS_CATALOG,
  VIP_GIFTS_CATALOG,
} from '../data/gifts';
import { resolveGiftXpSummary } from '../services/progressionService';
import {
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import {
  GiftItem,
  OtherPlayerProfile,
  UserProfile,
} from '../types/codlink';
import { GiftArtwork } from './GiftArtwork';

interface SendGiftModalProps {
  initialRecipient?: OtherPlayerProfile | null;
  initialGiftId?: string;
  extraPlayers?: OtherPlayerProfile[];
  blockedIds?: string[];
  profile: UserProfile;
  onSendGift: (
    recipient: OtherPlayerProfile,
    gift: GiftItem
  ) =>
    | Promise<{ ok: boolean; message: string }>
    | { ok: boolean; message: string };
  onOpenEconomy: (focus?: 'coins' | 'vip') => void;
  onClose: () => void;
}

type GiftFilter = 'Todos' | 'VIP' | 'Gratis' | 'Link Coins';

export const SendGiftModal: React.FC<SendGiftModalProps> = ({
  initialRecipient,
  initialGiftId,
  extraPlayers = [],
  blockedIds = [],
  profile,
  onSendGift,
  onOpenEconomy,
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
    return Array.from(byId.values());
  }, [extraPlayers, blockedIds, profile.id, profile.gamerTag]);

  const [recipient, setRecipient] = useState<OtherPlayerProfile | null>(
    initialRecipient ?? selectableRecipients[0] ?? null
  );
  const [filter, setFilter] = useState<GiftFilter>('Todos');
  const [selectedGift, setSelectedGift] = useState<GiftItem>(
    () =>
      ALL_GIFTS_CATALOG.find((g) => g.id === initialGiftId) ??
      GIFTS_CATALOG.find((g) => g.coinCost === 0) ??
      ALL_GIFTS_CATALOG[0]
  );
  const [sending, setSending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [vipLockedNotice, setVipLockedNotice] = useState('');
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    gift: GiftItem;
  } | null>(null);

  const isFounderAccount = isStrictFounderAccount(profile);
  const hasVipAccess = isVipActive(
    profile.isVip,
    profile.vipExpiresAt,
    isFounderAccount
  );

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

  const selectedXpInfo = resolveGiftXpSummary(selectedGift, isFounderAccount);

  const handlePrimaryAction = () => {
    if (sending) return;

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

    if (!recipient) {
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
    if (sending || !recipient) return;
    setSending(true);
    try {
      const res = await onSendGift(recipient, selectedGift);
      setFeedback({ ok: res.ok, text: res.message, gift: selectedGift });
      setConfirmOpen(false);
    } finally {
      setSending(false);
    }
  };

  const renderGiftCard = (gift: GiftItem) => {
    const selected = selectedGift.id === gift.id;
    const isFreeGift = gift.coinCost === 0 && !gift.isVipExclusive;
    const isGiftVipLocked =
      Boolean(gift.isVipExclusive) && !hasVipAccess && !isFounderAccount;
    const xpMeta = resolveGiftXpSummary(gift, isFounderAccount);
    const priceLabel = isFreeGift
      ? 'GRATIS'
      : `${gift.coinCost.toLocaleString('es-ES')} LC`;

    return (
      <button
        key={gift.id}
        type="button"
        onClick={() => {
          setSelectedGift(gift);
          setFeedback(null);
          if (isGiftVipLocked) {
            setVipLockedNotice(
              'Activa tu suscripción VIP para desbloquear este regalo'
            );
          } else {
            setVipLockedNotice('');
          }
        }}
        className={`relative p-2.5 rounded-xl border flex flex-col items-center text-center transition-colors cursor-pointer ${
          isGiftVipLocked
            ? selected
              ? 'bg-[#171618] border-[#EF4444]'
              : 'bg-[#121316] border-[#2E3036] hover:border-[#EF4444]/65 opacity-90'
            : selected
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
        {isGiftVipLocked && (
          <span className="mb-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2B1215] border border-[#EF4444]/60 text-[9px] font-bold text-[#FCA5A5]">
            <Lock className="w-2.5 h-2.5 text-[#EF4444]" aria-hidden="true" />
            <span>Solo VIP Táctico</span>
          </span>
        )}
        <GiftArtwork
          gift={gift}
          size="md"
          locked={isGiftVipLocked}
          hideVipBadge={isGiftVipLocked}
        />
        <span
          className={`mt-2 text-[11px] font-semibold leading-tight line-clamp-2 ${
            isGiftVipLocked ? 'text-[#9CA3AF]' : 'text-[#F1F3F5]'
          }`}
        >
          {gift.name}
        </span>
        <span
          className={`mt-1 text-[11px] font-mono-tabular font-bold ${
            isGiftVipLocked
              ? 'text-[#9CA3AF]'
              : isFreeGift
              ? 'text-[#4ADE80]'
              : 'text-[#FACC15]'
          }`}
        >
          {priceLabel}
        </span>
        <span className="mt-0.5 text-[10px] text-[#9CA3AF]">
          {isGiftVipLocked
            ? 'Bloqueado'
            : isFreeGift
            ? `+${xpMeta.senderXp} XP · Ilimitado`
            : `+${xpMeta.senderXp} XP / +${xpMeta.receiverXp} XP`}
        </span>
        {isFounderAccount && !isFreeGift && (
          <span className="mt-1 px-1.5 py-0.5 rounded bg-[#FACC15]/15 border border-[#FACC15]/45 text-[10px] font-semibold text-[#FACC15] leading-none">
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
                <span>
                  Bandeja de Regalos · Puños GRATIS + 18 Link Coins + 10 VIP
                </span>
              </div>
              <h2
                id="send-gift-title"
                className="mt-1 font-display text-2xl font-bold text-[#F1F3F5]"
              >
                {recipient
                  ? `Enviar regalo a ${recipient.gamerTag}`
                  : 'Enviar regalo a un operador'}
              </h2>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-[#9CA3AF] flex-wrap">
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
              {selectableRecipients.length === 0 ? (
                <p className="text-xs text-[#8B93A1] p-3 rounded-xl bg-[#0B0D10] border border-[#252B35]">
                  Cuando otros operadores se registren en COD LINK aparecerán aquí para recibir regalos.
                </p>
              ) : (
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
                  {selectableRecipients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.gamerTag} ({p.role})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Filtros por tipo de regalo */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1014] border border-[#222731] overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'Todos', label: 'Todos (29)' },
                { id: 'Gratis', label: 'Puños GRATIS (1)' },
                { id: 'Link Coins', label: 'Link Coins (18)' },
                { id: 'VIP', label: 'VIP Tácticos (10)' },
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
                {t.id === 'VIP' && (
                  <Crown className="w-3 h-3 text-[#FACC15]" />
                )}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Catálogo Estándar: Regalos Tácticos (19) */}
          {standardFiltered.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#60A5FA]">
                  Regalos Tácticos (19)
                </span>
                <span className="text-[11px] text-[#8B93A1]">
                  Puños GRATIS ilimitado (+5 XP) · 18 con Link Coins (VIP o no)
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {standardFiltered.map(renderGiftCard)}
              </div>
            </div>
          )}

          {/* Sección Exclusiva: Regalos VIP Tácticos (10) */}
          {vipFiltered.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-[#20252E]">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#FB923C]">
                  <Crown className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                  <span>Regalos VIP Tácticos (10)</span>
                </div>
                <span className="text-[11px] text-[#9CA3AF]">
                  {hasVipAccess
                    ? 'Canje exclusivo VIP con Link Coins'
                    : 'Solo VIP Táctico ($5/mes)'}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {vipFiltered.map(renderGiftCard)}
              </div>
            </div>
          )}
        </div>

        {/* Barra inferior con validación de VIP ($5/mes) o Link Coins insuficientes */}
        <div className="p-4 sm:p-5 border-t border-[#222731] bg-[#101318] space-y-2.5">
          {(vipLocked || vipLockedNotice) && (
            <div className="p-2.5 rounded-xl bg-[#2B1215] border border-[#EF4444]/60 flex items-center justify-between gap-2 text-xs text-[#FECACA]">
              <span className="flex items-center gap-1.5 min-w-0 font-semibold">
                <Lock className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
                <span>
                  {vipLockedNotice ||
                    'Activa tu suscripción VIP para desbloquear este regalo'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEconomy('vip');
                }}
                className="px-2.5 py-1 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0B0D10] font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                Activar VIP ($5/mes)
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
                <p className="text-[11px] text-[#9CA3AF] font-mono-tabular flex items-center gap-1.5 flex-wrap">
                  <Coins className="w-3 h-3 text-[#E2A43B] shrink-0" />
                  <span
                    className={
                      selectedGift.coinCost === 0
                        ? 'text-[#6EE7B7] font-bold'
                        : ''
                    }
                  >
                    {selectedGift.coinCost === 0 && !selectedGift.isVipExclusive
                      ? 'GRATIS (0 LC)'
                      : `${selectedGift.coinCost.toLocaleString('es-ES')} LC`}
                  </span>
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

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <button
                type="button"
                disabled={sending || (!recipient && !vipLocked && !insufficientCoins)}
                onClick={handlePrimaryAction}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                {sending
                  ? 'Enviando...'
                  : vipLocked
                  ? 'Suscribirse VIP ($5/mes)'
                  : insufficientCoins
                  ? 'Recargar Link Coins'
                  : isFounderAccount
                  ? selectedGift.coinCost === 0 && !selectedGift.isVipExclusive
                    ? 'Enviar GRATIS (+5 XP)'
                    : 'Enviar gratis (Fundador)'
                  : selectedGift.coinCost === 0 && !selectedGift.isVipExclusive
                  ? 'Enviar GRATIS (+5 XP)'
                  : `Enviar · ${selectedGift.coinCost.toLocaleString('es-ES')} LC`}
              </button>
            </div>
          </div>
        </div>
      </div>

      {confirmOpen && recipient && (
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
                <span>Confirmar envío de regalo</span>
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
                  className="text-sm font-bold text-[#F1F3F5] truncate"
                >
                  {selectedGift.name}
                </h3>
                <p className="mt-0.5 text-xs text-[#9CA3AF] truncate">
                  Destinatario:{' '}
                  <span className="text-[#F1F3F5] font-semibold">
                    {recipient.gamerTag}
                  </span>
                </p>
                <p className="mt-1 text-xs font-mono-tabular font-semibold text-[#E2A43B]">
                  {isFounderAccount
                    ? '0 LC · Gratis (Fundador)'
                    : selectedGift.coinCost === 0
                    ? 'GRATIS (0 LC)'
                    : `${selectedGift.coinCost.toLocaleString('es-ES')} LC`}
                </p>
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
                <span>{sending ? 'Enviando...' : 'Confirmar envío'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
