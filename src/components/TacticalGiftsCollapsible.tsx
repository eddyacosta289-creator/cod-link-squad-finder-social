import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Gift,
  Lock,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_GIFTS_CATALOG,
  GIFTS_CATALOG,
  VIP_GIFTS_CATALOG,
} from '../data/gifts';
import { fetchSyncedGiftsCatalogFromSupabase } from '../services/giftStorageService';
import { searchPlayersInSupabase } from '../services/presenceService';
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
import { OperatorAvatar } from './OperatorAvatar';

interface TacticalGiftsCollapsibleProps {
  profile: UserProfile;
  extraPlayers: OtherPlayerProfile[];
  blockedIds?: string[];
  defaultExpanded?: boolean;
  onSendGift: (
    recipient: OtherPlayerProfile,
    gift: GiftItem
  ) => Promise<{ ok: boolean; message: string }>;
  onTransferLinkCoins: (
    recipient: OtherPlayerProfile,
    amount: number
  ) => Promise<{ ok: boolean; message: string }>;
  onOpenEconomy: (focus?: 'coins' | 'vip' | 'wallet' | 'send' | 'history') => void;
}

const QUICK_COIN_AMOUNTS = [50, 100, 250, 500, 1000];

export const TacticalGiftsCollapsible: React.FC<TacticalGiftsCollapsibleProps> = ({
  profile,
  extraPlayers,
  blockedIds = [],
  defaultExpanded = false,
  onSendGift,
  onTransferLinkCoins,
  onOpenEconomy,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [playerQuery, setPlayerQuery] = useState('');
  const [remotePlayers, setRemotePlayers] = useState<OtherPlayerProfile[]>([]);
  const [selectedRecipient, setSelectedRecipient] =
    useState<OtherPlayerProfile | null>(null);

  // Enviar Link Coins inline state
  const [coinsPanelOpen, setCoinsPanelOpen] = useState(false);
  const [coinsAmountInput, setCoinsAmountInput] = useState('100');

  // Lock notice & action feedback
  const [vipNoticeText, setVipNoticeText] = useState('');
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Confirm modals (Gift OR Link Coins)
  const [pendingGiftConfirm, setPendingGiftConfirm] =
    useState<GiftItem | null>(null);
  const [pendingCoinsConfirm, setPendingCoinsConfirm] = useState<number | null>(
    null
  );
  const [sending, setSending] = useState(false);
  const [tierTab, setTierTab] = useState<'all' | 'normal' | 'vip'>('all');
  const [syncedAllGifts, setSyncedAllGifts] =
    useState<GiftItem[]>(ALL_GIFTS_CATALOG);

  useEffect(() => {
    let active = true;
    fetchSyncedGiftsCatalogFromSupabase(ALL_GIFTS_CATALOG).then((items) => {
      if (active && items.length > 0) {
        setSyncedAllGifts(items);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const normalGifts = useMemo(
    () =>
      syncedAllGifts.filter(
        (g) => !g.isVipExclusive && g.tier !== 'vip'
      ),
    [syncedAllGifts]
  );
  const vipGifts = useMemo(
    () =>
      syncedAllGifts.filter(
        (g) => Boolean(g.isVipExclusive) || g.tier === 'vip'
      ),
    [syncedAllGifts]
  );

  const isFounderAccount = isStrictFounderAccount(profile);
  const hasVipAccess = isVipActive(
    profile.isVip,
    profile.vipExpiresAt,
    isFounderAccount
  );

  const eligibleRecipients = useMemo(() => {
    const blockedSet = new Set(blockedIds);
    const byId = new Map<string, OtherPlayerProfile>();
    for (const p of [...remotePlayers, ...extraPlayers]) {
      if (!p?.id || p.id === profile.id) continue;
      if (p.gamerTag.toLowerCase() === profile.gamerTag.toLowerCase()) continue;
      if (blockedSet.has(p.id)) continue;
      if (!byId.has(p.id)) {
        byId.set(p.id, p);
      }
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
    remotePlayers,
    extraPlayers,
    blockedIds,
    profile.id,
    profile.gamerTag,
    playerQuery,
  ]);

  useEffect(() => {
    if (!selectedRecipient && eligibleRecipients.length > 0) {
      setSelectedRecipient(eligibleRecipients[0]);
    }
  }, [eligibleRecipients, selectedRecipient]);

  useEffect(() => {
    const q = playerQuery.trim();
    if (q.length < 2) {
      setRemotePlayers([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const results = await searchPlayersInSupabase(q, profile.id);
      if (!cancelled) {
        setRemotePlayers(results);
      }
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [playerQuery, profile.id]);

  const handleGiftCardClick = (gift: GiftItem) => {
    setFeedback(null);

    if (gift.isVipExclusive && !hasVipAccess && !isFounderAccount) {
      setVipNoticeText('Activa tu suscripción VIP para desbloquear este regalo');
      return;
    }

    setVipNoticeText('');

    if (!selectedRecipient) {
      setFeedback({
        ok: false,
        text: 'Selecciona primero a un operador destinatario arriba para enviar el regalo.',
      });
      return;
    }

    if (
      !isFounderAccount &&
      gift.coinCost > 0 &&
      profile.linkCoins < gift.coinCost
    ) {
      setFeedback({
        ok: false,
        text: `Saldo insuficiente: necesitas ${gift.coinCost.toLocaleString(
          'es-ES'
        )} LC y tienes ${profile.linkCoins.toLocaleString('es-ES')} LC.`,
      });
      return;
    }

    setPendingGiftConfirm(gift);
  };

  const handleConfirmSendGift = async () => {
    if (!pendingGiftConfirm || !selectedRecipient || sending) return;
    setSending(true);
    try {
      const res = await onSendGift(selectedRecipient, pendingGiftConfirm);
      setFeedback({ ok: res.ok, text: res.message });
      setPendingGiftConfirm(null);
    } finally {
      setSending(false);
    }
  };

  const handleRequestCoinsTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setVipNoticeText('');

    if (!selectedRecipient) {
      setFeedback({
        ok: false,
        text: 'Selecciona un jugador destinatario para regalarle Link Coins.',
      });
      return;
    }

    const parsed = Math.floor(Number(coinsAmountInput));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFeedback({
        ok: false,
        text: 'Ingresa una cantidad válida mayor a 0 Link Coins.',
      });
      return;
    }

    if (!isFounderAccount && profile.linkCoins < parsed) {
      setFeedback({
        ok: false,
        text: `Saldo insuficiente. Te faltan ${(
          parsed - profile.linkCoins
        ).toLocaleString('es-ES')} Link Coins.`,
      });
      return;
    }

    setPendingCoinsConfirm(parsed);
  };

  const handleConfirmCoinsTransfer = async () => {
    if (!pendingCoinsConfirm || !selectedRecipient || sending) return;
    setSending(true);
    try {
      const res = await onTransferLinkCoins(
        selectedRecipient,
        pendingCoinsConfirm
      );
      setFeedback({ ok: res.ok, text: res.message });
      setPendingCoinsConfirm(null);
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label="Catálogo desplegable de Regalos y Link Coins"
      className="bg-[#14171C] border border-[#F97316]/45 rounded-2xl overflow-hidden shadow-[0_0_24px_rgba(249,115,22,0.08)]"
    >
      {/* Botón desplegable principal visible para todos los jugadores */}
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full min-h-[54px] px-4 py-3 bg-gradient-to-r from-[#1D150E] via-[#171A22] to-[#111827] hover:from-[#261B11] hover:to-[#162033] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-[#F97316]/20 border border-[#F97316]/60 flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5 text-[#F97316]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-base sm:text-lg font-bold tracking-wide text-[#F1F3F5]">
                Regalos / Comprar Regalos
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#FACC15]/15 border border-[#FACC15]/45 text-[10px] font-bold text-[#FACC15] whitespace-nowrap">
                {normalGifts.length + vipGifts.length} artículos
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-[#9CA3AF] truncate">
              {isFounderAccount
                ? 'Regalos Normales, Regalos VIP y envío directo de Link Coins'
                : 'Regalos Normales y Regalos VIP para otros operadores'}
            </p>
          </div>
        </div>

        <span className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#2563EB]/20 border border-[#3B82F6]/45 text-[#93C5FD] text-xs font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
          <span>{expanded ? 'Ocultar' : 'Abrir catálogo'}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="p-4 sm:p-5 border-t border-[#232832] space-y-5 bg-[#0E1116]/70">
          {/* Barra superior de saldo, compra de LC, VIP y botón Regalar Link Coins */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-[#14171C] border border-[#252B36]">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/45 text-[#4ADE80] font-bold font-mono-tabular">
                <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isFounderAccount
                    ? '∞ Link Coins (Fundador)'
                    : `${profile.linkCoins.toLocaleString('es-ES')} LC`}
                </span>
              </div>

              {hasVipAccess ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FACC15]/15 border border-[#FACC15]/50 text-[#FACC15] text-[11px] font-bold">
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isFounderAccount ? 'Acceso Fundador' : 'VIP Táctico Activo'}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/45 text-[#FCA5A5] text-[11px] font-semibold">
                  <Lock className="w-3 h-3 text-[#EF4444]" aria-hidden="true" />
                  <span>Sin VIP activo</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCoinsPanelOpen((prev) => !prev)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  coinsPanelOpen
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-[#F97316] hover:bg-[#EA580C] text-[#0B0D10]'
                }`}
              >
                <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Regalar Link Coins</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenEconomy('coins')}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Comprar LC</span>
              </button>

              {!hasVipAccess && (
                <button
                  type="button"
                  onClick={() => onOpenEconomy('vip')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Activar VIP ($5/mes)</span>
                </button>
              )}
            </div>
          </div>

          {/* Selector de destinatario registrado */}
          <div className="p-3.5 rounded-xl bg-[#14171C] border border-[#232832] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="collapsible-gift-recipient-search"
                className="text-xs font-semibold text-[#F1F3F5] flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5 text-[#3B82F6]" aria-hidden="true" />
                <span>
                  {isFounderAccount
                    ? 'Elige destinatario para regalos o Link Coins'
                    : 'Elige destinatario para enviar regalo'}
                </span>
              </label>
              {selectedRecipient && (
                <span className="text-[11px] text-[#4ADE80] font-semibold">
                  Destino: {selectedRecipient.gamerTag}
                </span>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="collapsible-gift-recipient-search"
                type="text"
                value={playerQuery}
                onChange={(e) => setPlayerQuery(e.target.value)}
                placeholder="Buscar jugador por Gamer Tag o ID..."
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            {eligibleRecipients.length === 0 ? (
              <p className="text-xs text-[#8B93A1]">
                No se encontraron otros operadores. Escribe al menos 2 letras para buscar en COD LINK.
              </p>
            ) : (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {eligibleRecipients.slice(0, 12).map((player) => {
                  const active = selectedRecipient?.id === player.id;
                  return (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => {
                        setSelectedRecipient(player);
                        setFeedback(null);
                      }}
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#172554]/60 border-[#3B82F6] text-[#F1F3F5]'
                          : 'bg-[#0B0D10] border-[#242A34] text-[#D1D5DB] hover:border-[#3B82F6]/50'
                      }`}
                    >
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
                      <span className="text-xs font-semibold whitespace-nowrap">
                        {player.gamerTag}
                      </span>
                      {active && (
                        <Check className="w-3.5 h-3.5 text-[#3B82F6]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Panel inline de Regalar Link Coins */}
          {coinsPanelOpen && (
            <form
              onSubmit={handleRequestCoinsTransfer}
              className="p-4 rounded-xl bg-[#1A130D] border border-[#F97316]/55 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#FB923C]">
                  <Coins className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                  <span>
                    Regalar Link Coins a{' '}
                    {selectedRecipient ? selectedRecipient.gamerTag : 'un jugador'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCoinsPanelOpen(false)}
                  aria-label="Cerrar envío de Link Coins"
                  className="text-xs text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
                >
                  Cerrar
                </button>
              </div>

              {isFounderAccount ? (
                <p className="text-[11px] text-[#FACC15] flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Modo Fundador activo: tus envíos de Link Coins no descuentan saldo de tu cuenta.
                  </span>
                </p>
              ) : (
                <p className="text-[11px] text-[#D1D5DB]">
                  Saldo disponible:{' '}
                  <strong className="text-[#4ADE80] font-mono-tabular">
                    {profile.linkCoins.toLocaleString('es-ES')} LC
                  </strong>
                  . El monto enviado se descontará de tu saldo y se acreditará al instante al destinatario.
                </p>
              )}

              <div className="flex flex-wrap gap-1.5">
                {QUICK_COIN_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCoinsAmountInput(String(preset))}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-mono-tabular font-bold border cursor-pointer transition-colors ${
                      Number(coinsAmountInput) === preset
                        ? 'bg-[#F97316] border-[#F97316] text-[#0B0D10]'
                        : 'bg-[#0B0D10] border-[#2C3340] text-[#E5E7EB] hover:border-[#F97316]/60'
                    }`}
                  >
                    {preset.toLocaleString('es-ES')} LC
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[160px]">
                  <Coins className="w-4 h-4 text-[#F97316] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={coinsAmountInput}
                    onChange={(e) => setCoinsAmountInput(e.target.value)}
                    placeholder="Cantidad de LC"
                    className="w-full min-h-[42px] pl-9 pr-10 py-1.5 rounded-xl bg-[#0B0D10] border border-[#F97316]/40 text-sm font-mono-tabular text-[#F1F3F5] focus:outline-none focus:border-[#F97316]"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono-tabular text-[#9CA3AF]">
                    LC
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={!selectedRecipient || sending}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#052E16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Enviar Link Coins</span>
                </button>
              </div>
            </form>
          )}

          {/* Aviso claro de bloqueo VIP si se toca un Regalo VIP Táctico sin VIP activo */}
          {vipNoticeText && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#2B1215] border border-[#EF4444]/65 flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#FECACA]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-4 h-4 text-[#EF4444] shrink-0" aria-hidden="true" />
                <span className="font-semibold">{vipNoticeText}</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenEconomy('vip')}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#0B0D10] text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                Activar VIP ($5/mes)
              </button>
            </div>
          )}

          {/* Feedback de envío o validación */}
          {feedback && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                feedback.ok
                  ? 'bg-[#102619] border-[#22C55E]/55 text-[#86EFAC]'
                  : 'bg-[#2B1215] border-[#EF4444]/60 text-[#FECACA]'
              }`}
            >
              <span className="font-medium">{feedback.text}</span>
              {!feedback.ok && feedback.text.toLowerCase().includes('saldo') && (
                <button
                  type="button"
                  onClick={() => onOpenEconomy('coins')}
                  className="px-3 py-1 rounded-lg bg-[#2563EB] text-white font-semibold cursor-pointer"
                >
                  Comprar Link Coins
                </button>
              )}
            </div>
          )}

          {/* Pestañas separadas por nivel: Normales vs VIP */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#14171C] border border-[#232832] w-fit max-w-full overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setTierTab('all')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                tierTab === 'all'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              Todos ({normalGifts.length + vipGifts.length})
            </button>
            <button
              type="button"
              onClick={() => setTierTab('normal')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                tierTab === 'normal'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              Regalos Normales ({normalGifts.length})
            </button>
            <button
              type="button"
              onClick={() => setTierTab('vip')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                tierTab === 'vip'
                  ? 'bg-[#F97316] text-[#0B0D10]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <Crown className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
              <span>Regalos VIP ({vipGifts.length})</span>
            </button>
          </div>

          {/* CATEGORÍA 1: REGALOS NORMALES */}
          {(tierTab === 'all' || tierTab === 'normal') && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" />
                <h3 className="font-display text-base sm:text-lg font-bold tracking-wide text-[#F1F3F5]">
                  Regalos Normales
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-[#2563EB]/20 border border-[#3B82F6]/45 text-[10px] font-bold text-[#93C5FD]">
                  {normalGifts.length} disponibles
                </span>
              </div>
              <span className="text-[11px] text-[#9CA3AF]">
                Puños GRATIS (0 LC) ·{' '}
                {normalGifts.filter((g) => g.coinCost > 0).length} con Link Coins
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
              {normalGifts.map((gift) => {
                const isFree = gift.coinCost === 0;
                const xpMeta = resolveGiftXpSummary(gift, isFounderAccount);
                return (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => handleGiftCardClick(gift)}
                    className={`relative p-3 rounded-xl border flex flex-col items-center text-center transition-colors cursor-pointer ${
                      isFree
                        ? 'bg-[#0F1E16] hover:bg-[#14291E] border-[#22C55E]/50 hover:border-[#22C55E]'
                        : 'bg-[#141820] hover:bg-[#19202D] border-[#263042] hover:border-[#3B82F6]'
                    }`}
                  >
                    {isFree && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#22C55E]/20 border border-[#22C55E]/60 text-[9px] font-bold text-[#4ADE80]">
                        GRATIS
                      </span>
                    )}
                    <GiftArtwork gift={gift} size="md" />
                    <p className="mt-2 text-xs font-semibold text-[#F1F3F5] leading-tight line-clamp-2">
                      {gift.name}
                    </p>
                    <p
                      className={`mt-1 text-[11px] font-mono-tabular font-bold ${
                        isFree ? 'text-[#4ADE80]' : 'text-[#FACC15]'
                      }`}
                    >
                      {isFree
                        ? 'GRATIS (0 LC)'
                        : `${gift.coinCost.toLocaleString('es-ES')} LC`}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#9CA3AF]">
                      +{xpMeta.senderXp} XP
                    </p>
                    {isFounderAccount && !isFree && (
                      <span className="mt-1 px-1.5 py-0.5 rounded bg-[#FACC15]/15 border border-[#FACC15]/45 text-[9px] font-bold text-[#FACC15]">
                        Libre (Fundador)
                      </span>
                    )}
                    <span className="mt-1.5 text-[11px] font-semibold text-[#60A5FA]">
                      Enviar regalo
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          )}

          {/* CATEGORÍA 2: REGALOS VIP */}
          {(tierTab === 'all' || tierTab === 'vip') && (
          <div className="pt-4 border-t border-[#232832] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown
                  className={`w-4 h-4 ${
                    hasVipAccess ? 'text-[#FACC15]' : 'text-[#9CA3AF]'
                  }`}
                  aria-hidden="true"
                />
                <h3 className="font-display text-base sm:text-lg font-bold tracking-wide text-[#F1F3F5]">
                  Regalos VIP
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                    hasVipAccess
                      ? 'bg-[#F97316]/20 border-[#F97316]/55 text-[#FB923C]'
                      : 'bg-[#EF4444]/15 border-[#EF4444]/50 text-[#FCA5A5]'
                  }`}
                >
                  {hasVipAccess
                    ? `${vipGifts.length} desbloqueados`
                    : 'Solo VIP Táctico'}
                </span>
              </div>

              {!hasVipAccess && (
                <button
                  type="button"
                  onClick={() => onOpenEconomy('vip')}
                  className="text-xs font-bold text-[#FACC15] hover:underline cursor-pointer"
                >
                  Activar VIP ($5/mes) para desbloquear
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
              {vipGifts.map((gift) => {
                const locked = !hasVipAccess && !isFounderAccount;
                return (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => handleGiftCardClick(gift)}
                    className={`relative p-3 rounded-xl border flex flex-col items-center text-center transition-all cursor-pointer ${
                      locked
                        ? 'bg-[#121316] border-[#303238] hover:border-[#EF4444]/60 opacity-90'
                        : 'bg-gradient-to-b from-[#1D150E] to-[#14171C] hover:from-[#261B11] border-[#F97316]/50 hover:border-[#FACC15]'
                    }`}
                  >
                    {locked && (
                      <span className="mb-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2B1215] border border-[#EF4444]/55 text-[9px] font-bold text-[#FCA5A5]">
                        <Lock className="w-2.5 h-2.5 text-[#EF4444]" />
                        <span>Solo VIP Táctico</span>
                      </span>
                    )}

                    <GiftArtwork
                      gift={gift}
                      size="md"
                      locked={locked}
                      hideVipBadge={locked}
                    />

                    <p
                      className={`mt-2 text-xs font-semibold leading-tight line-clamp-2 ${
                        locked ? 'text-[#9CA3AF]' : 'text-[#F1F3F5]'
                      }`}
                    >
                      {gift.name}
                    </p>
                    <p
                      className={`mt-1 text-[11px] font-mono-tabular font-bold ${
                        locked ? 'text-[#9CA3AF]' : 'text-[#FACC15]'
                      }`}
                    >
                      {gift.coinCost.toLocaleString('es-ES')} LC
                    </p>

                    {locked ? (
                      <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#EF4444]">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>Bloqueado</span>
                      </span>
                    ) : (
                      <>
                        {isFounderAccount && (
                          <span className="mt-1 px-1.5 py-0.5 rounded bg-[#FACC15]/15 border border-[#FACC15]/45 text-[9px] font-bold text-[#FACC15]">
                            Libre (Fundador)
                          </span>
                        )}
                        <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#FB923C]">
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          <span>Enviar VIP</span>
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          )}
        </div>
      )}

      {/* Modal de confirmación para envío de regalo */}
      {pendingGiftConfirm && selectedRecipient && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="collapsible-confirm-gift-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => {
            if (!sending) setPendingGiftConfirm(null);
          }}
        >
          <div
            className="w-full max-w-sm bg-[#14171C] border border-[#F97316]/60 rounded-2xl p-5 space-y-4 shadow-[0_0_28px_rgba(249,115,22,0.22)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FB923C]">
                <Gift className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                <span>Confirmar envío de regalo</span>
              </span>
              <button
                type="button"
                disabled={sending}
                onClick={() => setPendingGiftConfirm(null)}
                aria-label="Cerrar confirmación"
                className="w-8 h-8 rounded-lg bg-[#1C212A] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0E1116] border border-[#242934] flex items-center gap-3">
              <GiftArtwork gift={pendingGiftConfirm} size="md" />
              <div className="min-w-0 flex-1">
                <h3
                  id="collapsible-confirm-gift-title"
                  className="text-sm font-bold text-[#F1F3F5] truncate"
                >
                  {pendingGiftConfirm.name}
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
                    : pendingGiftConfirm.coinCost === 0
                    ? 'GRATIS (0 LC)'
                    : `${pendingGiftConfirm.coinCost.toLocaleString('es-ES')} LC`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={sending}
                onClick={() => setPendingGiftConfirm(null)}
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

      {/* Modal de confirmación para Regalar Link Coins */}
      {pendingCoinsConfirm !== null && selectedRecipient && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="collapsible-confirm-coins-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => {
            if (!sending) setPendingCoinsConfirm(null);
          }}
        >
          <div
            className="w-full max-w-sm bg-[#14171C] border border-[#F97316]/60 rounded-2xl p-5 space-y-4 shadow-[0_0_28px_rgba(249,115,22,0.22)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FB923C]">
                <Coins className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                <span>Confirmar envío de Link Coins</span>
              </span>
              <button
                type="button"
                disabled={sending}
                onClick={() => setPendingCoinsConfirm(null)}
                aria-label="Cerrar confirmación"
                className="w-8 h-8 rounded-lg bg-[#1C212A] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0E1116] border border-[#242934] flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#F97316]/20 border border-[#F97316]/60 flex items-center justify-center shrink-0">
                <Coins className="w-5 h-5 text-[#FACC15]" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="collapsible-confirm-coins-title"
                  className="text-sm font-bold text-[#F1F3F5] font-mono-tabular"
                >
                  +{pendingCoinsConfirm.toLocaleString('es-ES')} Link Coins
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
                    : `Se descontarán ${pendingCoinsConfirm.toLocaleString(
                        'es-ES'
                      )} LC de tu monedero`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={sending}
                onClick={() => setPendingCoinsConfirm(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2B1215] hover:bg-[#3A161A] border border-[#EF4444]/60 text-xs font-semibold text-[#FECACA] cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={handleConfirmCoinsTransfer}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{sending ? 'Enviando...' : 'Confirmar envío'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
