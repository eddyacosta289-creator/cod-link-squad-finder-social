import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  History,
  Loader2,
  Search,
  Sparkles,
  Ticket,
  Trash2,
} from 'lucide-react';
import {
  BUNDLE_AUDIT_UPDATED_EVENT,
  BUNDLE_GIFT_REASON_PRESETS,
  BUNDLE_SPECS,
  BundleAuditEntry,
  BundleSpec,
  deleteBundleAuditEntry,
  getBundleAuditLog,
  giftBundleAsFounder,
} from '../services/bundleFulfillmentService';
import { searchFounderGiftRecipients } from '../services/presenceService';
import { creditLinkCoinsDirectAsFounder } from '../services/purchaseRequestsService';
import {
  FOUNDER_EMAIL,
  FOUNDER_GAMER_TAG,
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import { OtherPlayerProfile, UserProfile } from '../types/codlink';
import { ActionConfirmModal } from './ActionConfirmModal';
import { OperatorAvatar } from './OperatorAvatar';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';

interface FounderGiftBundleCardProps {
  profile: UserProfile;
  initialRecipient?: OtherPlayerProfile | null;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  onBundleDelivered?: () => Promise<void> | void;
}

export const FounderGiftBundleCard: React.FC<FounderGiftBundleCardProps> = ({
  profile,
  initialRecipient = null,
  extraPlayersById = {},
  onBundleDelivered,
}) => {
  const isStrictFounder = isStrictFounderAccount(profile);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const latestSearchSeqRef = useRef(0);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<OtherPlayerProfile[]>([]);
  const [selectedRecipient, setSelectedRecipient] =
    useState<OtherPlayerProfile | null>(initialRecipient ?? null);
  const [selectedBundleId, setSelectedBundleId] =
    useState<BundleSpec['id']>('combo-lote-1');
  const [reasonLabel, setReasonLabel] = useState<string>(
    BUNDLE_GIFT_REASON_PRESETS[0]
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [auditEntries, setAuditEntries] = useState<BundleAuditEntry[]>(() =>
    getBundleAuditLog()
  );
  const [confirmDeleteAuditId, setConfirmDeleteAuditId] = useState<
    string | null
  >(null);

  useEffect(() => {
    setSelectedRecipient(initialRecipient ?? null);
  }, [initialRecipient?.id]);

  useEffect(() => {
    const handleAuditUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<BundleAuditEntry[]>).detail;
      if (Array.isArray(detail)) {
        setAuditEntries(detail);
      } else {
        setAuditEntries(getBundleAuditLog());
      }
    };
    window.addEventListener(BUNDLE_AUDIT_UPDATED_EVENT, handleAuditUpdate);
    return () => {
      window.removeEventListener(BUNDLE_AUDIT_UPDATED_EVENT, handleAuditUpdate);
    };
  }, []);

  const mergeWithLocalPlayers = useCallback(
    (remote: OtherPlayerProfile[], rawQuery: string): OtherPlayerProfile[] => {
      const lower = rawQuery.trim().toLowerCase();
      const byId = new Map<string, OtherPlayerProfile>();
      for (const p of remote) {
        if (!p?.id || p.id === profile.id) continue;
        byId.set(p.id, p);
      }
      for (const p of Object.values(extraPlayersById)) {
        if (!p?.id || p.id === profile.id || byId.has(p.id)) continue;
        if (!lower) {
          byId.set(p.id, p);
          continue;
        }
        const hay = [p.gamerTag, p.codUid, p.creatorDisplayName, p.id]
          .filter(Boolean)
          .map((v) => String(v).toLowerCase())
          .join(' ');
        if (hay.includes(lower)) {
          byId.set(p.id, p);
        }
      }
      return Array.from(byId.values()).slice(0, 25);
    },
    [extraPlayersById, profile.id]
  );

  const runSearch = useCallback(
    async (rawQuery: string) => {
      const seq = ++latestSearchSeqRef.current;
      const clean = rawQuery.trim();
      setSearching(true);
      setHasSearched(true);
      try {
        const found = await searchFounderGiftRecipients(clean, profile.id);
        if (latestSearchSeqRef.current !== seq) return;
        setResults(mergeWithLocalPlayers(found, clean));
      } catch {
        if (latestSearchSeqRef.current !== seq) return;
        setResults(mergeWithLocalPlayers([], clean));
      } finally {
        if (latestSearchSeqRef.current === seq) {
          setSearching(false);
        }
      }
    },
    [profile.id, mergeWithLocalPlayers]
  );

  // Filtrado en vivo al escribir (debounce corto) mientras no haya un destinatario fijado
  useEffect(() => {
    if (!isStrictFounder || selectedRecipient) return;
    const clean = query.trim();
    if (!clean) {
      // Si ya se abrió sin preselección y borran el texto, mostrar coincidencias locales/recientes
      setResults(mergeWithLocalPlayers([], '').slice(0, 10));
      setSearching(false);
      return;
    }
    const timer = window.setTimeout(() => {
      runSearch(clean);
    }, 220);
    return () => {
      window.clearTimeout(timer);
    };
  }, [query, isStrictFounder, selectedRecipient, runSearch, mergeWithLocalPlayers]);

  // Ocultar por completo a cualquier usuario que no sea la cuenta fundadora
  if (!isStrictFounder) {
    return null;
  }

  const selectedSpec =
    BUNDLE_SPECS.find((s) => s.id === selectedBundleId) ?? BUNDLE_SPECS[0];

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(query);
  };

  const handleClearSelection = () => {
    setSelectedRecipient(null);
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
  };

  const handleConfirmSend = async () => {
    if (!selectedRecipient || submitting) return;
    setConfirmOpen(false);
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await giftBundleAsFounder({
        founderProfile: profile,
        recipient: selectedRecipient,
        bundleId: selectedSpec.id,
        reasonLabel,
        creditCoinsFn: creditLinkCoinsDirectAsFounder,
      });
      setFeedback({ ok: res.ok, message: res.message });
      setAuditEntries(getBundleAuditLog());
      if (res.ok && onBundleDelivered) {
        await onBundleDelivered();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="hud-panel-gold hud-bevel-sm border border-[#F5C451]/55 rounded-2xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F5C451] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#F5C451]" aria-hidden="true" />
            <span>Regalar Lote</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#C5CDD8]">
            Entrega Lote 1, Lote 2 o Lote 3 completo (LC, tickets, medallas y vales de canje){' '}
            <strong className="text-[#6EE7B7]">
              sin descontar Link Coins, regalos ni saldo
            </strong>{' '}
            a {FOUNDER_GAMER_TAG} ({FOUNDER_EMAIL}).
          </p>
        </div>
        <span className="px-2 py-0.5 rounded bg-[#F5C451]/15 border border-[#F5C451]/45 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
          Exclusivo Fundador
        </span>
      </div>

      {/* 1. Destinatario seleccionado o buscador en vivo en public.profiles */}
      {selectedRecipient ? (
        <div className="p-3 rounded-xl bg-[#0D1A15] border border-emerald-500/50 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <OperatorAvatar
              src={selectedRecipient.avatarUrl}
              alt={selectedRecipient.gamerTag}
              isVip={selectedRecipient.isVip}
              vipExpiresAt={selectedRecipient.vipExpiresAt}
              isFounder={selectedRecipient.isFounder}
              founderFrameStyle={selectedRecipient.founderFrameStyle}
              gender={selectedRecipient.gender}
              shape="hex"
              size="sm"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-[10px] uppercase tracking-wider font-bold text-[#6EE7B7]">
                Destinatario seleccionado
              </p>
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-xs sm:text-sm font-bold text-[#F1F3F5] truncate">
                  {selectedRecipient.gamerTag}
                </p>
                {isVipActive(
                  selectedRecipient.isVip,
                  selectedRecipient.vipExpiresAt,
                  selectedRecipient.isFounder
                ) && (
                  <span className="px-1.5 py-0.5 rounded bg-[#F5C451]/20 border border-[#F5C451]/55 text-[9px] font-bold uppercase text-[#FDE68A] inline-flex items-center gap-0.5">
                    <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                    VIP
                  </span>
                )}
                {(selectedRecipient.isCreator ||
                  selectedRecipient.isVerifiedCreator) && (
                  <VerifiedCreatorBadge size="xs" compact />
                )}
              </div>
              <p className="text-[10px] font-mono-tabular text-[#9CA3AF] truncate">
                {selectedRecipient.creatorDisplayName &&
                selectedRecipient.creatorDisplayName !== selectedRecipient.gamerTag
                  ? `${selectedRecipient.creatorDisplayName} · `
                  : ''}
                {selectedRecipient.codUid || `ID: ${selectedRecipient.id.slice(0, 8)}…`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClearSelection}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1A2420] hover:bg-[#23322B] border border-emerald-500/40 text-[11px] font-bold text-[#D1FAE5] cursor-pointer shrink-0 transition-colors"
          >
            Cambiar
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <form
            onSubmit={handleSearch}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar destinatario por Gamer Tag o ID..."
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#0A0D12] border border-[#2A3342] focus:border-[#F5C451] text-xs sm:text-sm text-[#F1F3F5] outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D2430] hover:bg-[#263040] border border-[#333D4E] text-xs font-bold text-[#F1F3F5] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {searching ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Buscando...</span>
                </>
              ) : (
                <span>Buscar</span>
              )}
            </button>
          </form>

          {searching && results.length === 0 ? (
            <div className="p-3 rounded-xl bg-[#0A0D12] border border-[#222A38] text-xs text-[#9CA3AF] flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#F5C451]" aria-hidden="true" />
              <span>Buscando operadores en public.profiles...</span>
            </div>
          ) : results.length > 0 ? (
            <div
              role="listbox"
              aria-label="Resultados de destinatarios"
              className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1"
            >
              {results.map((player) => {
                const activeVip = isVipActive(
                  player.isVip,
                  player.vipExpiresAt,
                  player.isFounder
                );
                const isCreator = Boolean(
                  player.isCreator || player.isVerifiedCreator
                );
                const displayName =
                  player.creatorDisplayName &&
                  player.creatorDisplayName !== player.gamerTag
                    ? player.creatorDisplayName
                    : '';
                return (
                  <button
                    key={player.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    onClick={() => {
                      setSelectedRecipient(player);
                      setFeedback(null);
                    }}
                    className="p-2.5 rounded-xl border bg-[#0A0D12] border-[#222A38] hover:border-[#F5C451]/70 hover:bg-[#16130B] flex items-center gap-2.5 text-left cursor-pointer transition-colors"
                  >
                    <OperatorAvatar
                      src={player.avatarUrl}
                      alt={player.gamerTag}
                      isVip={activeVip}
                      vipExpiresAt={player.vipExpiresAt}
                      isFounder={player.isFounder}
                      founderFrameStyle={player.founderFrameStyle}
                      gender={player.gender}
                      shape="hex"
                      size="sm"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-bold text-[#F1F3F5] truncate">
                          {player.gamerTag}
                        </p>
                        {activeVip && (
                          <span className="px-1.5 py-0.5 rounded bg-[#F5C451]/20 border border-[#F5C451]/55 text-[9px] font-bold uppercase text-[#FDE68A] inline-flex items-center gap-0.5 shrink-0">
                            <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                            VIP
                          </span>
                        )}
                        {isCreator && <VerifiedCreatorBadge size="xs" compact />}
                      </div>
                      <p className="text-[10px] font-mono-tabular text-[#9CA3AF] truncate">
                        {displayName ? `${displayName} · ` : ''}
                        {player.codUid || `ID: ${player.id.slice(0, 8)}…`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : hasSearched && query.trim().length > 0 ? (
            <p className="p-3 rounded-xl bg-[#0A0D12] border border-[#222A38] text-xs text-[#9CA3AF]">
              No se encontraron operadores para "{query.trim()}". Intenta con otro Gamer Tag, nombre o ID.
            </p>
          ) : null}
        </div>
      )}

      {/* 2. Selector de lote */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {BUNDLE_SPECS.map((spec) => {
          const active = spec.id === selectedBundleId;
          return (
            <button
              key={spec.id}
              type="button"
              onClick={() => setSelectedBundleId(spec.id)}
              className={`p-3 rounded-xl border text-left space-y-2 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#1D160B] border-[#F5C451] ring-1 ring-[#F5C451]/40'
                  : 'bg-[#0A0D12] border-[#252D3B] hover:border-[#4A3F23]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-sm font-extrabold font-display text-[#F1F3F5]">
                  {spec.label}
                </span>
                <span className="text-[11px] font-mono-tabular font-bold text-[#F5C451]">
                  ${spec.usdPrice.toFixed(2)}
                </span>
              </div>
              <div className="space-y-1 text-[10px] text-[#C5CDD8] font-mono-tabular">
                <p className="flex items-center gap-1.5">
                  <Coins className="w-3 h-3 text-[#F5C451]" />
                  <span>{spec.coins.toLocaleString('es-ES')} LC</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Gift className="w-3 h-3 text-[#6EE7B7]" />
                  <span>{spec.tacticalPicks} vales tácticos</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Crown className="w-3 h-3 text-[#FBBF24]" />
                  <span>{spec.vipPicks} vales VIP</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Ticket className="w-3 h-3 text-[#67E8F9]" />
                  <span>{spec.wheelTickets} tickets ruleta</span>
                </p>
                {spec.medals > 0 && (
                  <p className="flex items-center gap-1.5">
                    <Award className="w-3 h-3 text-[#C4B5FD]" />
                    <span>{spec.medals} vales de medalla (0 LC)</span>
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. Motivo / etiqueta */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#D1D5DB]">
          Motivo / etiqueta para auditoría
        </p>
        <div className="flex flex-wrap gap-1.5">
          {BUNDLE_GIFT_REASON_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setReasonLabel(preset)}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                reasonLabel === preset
                  ? 'bg-[#F5C451]/20 border-[#F5C451] text-[#FDE68A]'
                  : 'bg-[#0A0D12] border-[#252D3B] text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
        <input
          type="text"
          maxLength={80}
          value={reasonLabel}
          onChange={(e) => setReasonLabel(e.target.value)}
          placeholder="Motivo personalizado (máx. 80 caracteres)..."
          className="w-full min-h-[40px] px-3 rounded-xl bg-[#0A0D12] border border-[#2A3342] focus:border-[#F5C451] text-xs text-[#F1F3F5] outline-none"
        />
      </div>

      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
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

      <button
        type="button"
        disabled={!selectedRecipient || submitting}
        onClick={() => setConfirmOpen(true)}
        className="w-full min-h-[44px] px-4 py-2 hud-bevel-btn bg-[#F5C451] hover:bg-[#FFD166] disabled:opacity-50 disabled:cursor-not-allowed text-[#0A0D12] text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
      >
        {submitting
          ? 'Entregando lote...'
          : selectedRecipient
          ? `Regalar ${selectedSpec.label} a ${selectedRecipient.gamerTag} (0 LC fundador)`
          : 'Selecciona un destinatario para regalar lote'}
      </button>

      {/* Historial de auditoría de lotes entregados (retención automática 7 días) */}
      <div className="pt-3 border-t border-[#2A3342] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#F1F3F5] flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
            <span>Auditoría de Lotes Entregados ({auditEntries.length})</span>
          </p>
          <span className="px-2 py-0.5 rounded bg-[#161B23] border border-[#2A3342] text-[10px] font-semibold text-[#9CA3AF]">
            Retención automática: 7 días
          </span>
        </div>

        {auditEntries.length === 0 ? (
          <p className="text-[11px] text-[#8B93A1]">
            Aún no hay entregas de lotes en los últimos 7 días.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {auditEntries.slice(0, 20).map((entry) => (
              <div
                key={entry.id}
                className="p-2.5 rounded-xl bg-[#0A0D12] border border-[#222A38] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0 space-y-0.5 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-[#F1F3F5]">
                      {entry.bundleLabel}
                    </span>
                    <span className="text-[#9CA3AF]">→</span>
                    <span className="font-bold text-[#F5C451]">
                      {entry.gamerTag}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        entry.source === 'founder_gift'
                          ? 'bg-[#F5C451]/15 border border-[#F5C451]/40 text-[#FDE68A]'
                          : 'bg-emerald-500/15 border border-emerald-500/40 text-[#6EE7B7]'
                      }`}
                    >
                      {entry.source === 'founder_gift'
                        ? 'Regalo Fundador'
                        : 'Compra Aprobada'}
                    </span>
                  </div>
                  <p className="text-[#9CA3AF] truncate">
                    Motivo: <strong className="text-[#D1D5DB]">{entry.reasonLabel}</strong> · +{entry.coinsCredited.toLocaleString('es-ES')} LC, +{entry.wheelTicketsCredited} tickets{entry.medalVouchersGranted && entry.medalVouchersGranted > 0 ? `, +${entry.medalVouchersGranted} vales medalla (0 LC)` : entry.medalsCredited > 0 ? `, +${entry.medalsCredited} vales medalla` : ''}, {entry.tacticalPicksGranted} Tác. / {entry.vipPicksGranted} VIP
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <span className="text-[10px] font-mono-tabular text-[#6B7280]">
                    {entry.createdAtLabel}
                  </span>
                  {confirmDeleteAuditId === entry.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAuditEntries(deleteBundleAuditEntry(entry.id));
                          setConfirmDeleteAuditId(null);
                        }}
                        className="px-2 py-0.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[10px] font-bold cursor-pointer"
                      >
                        Borrar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAuditId(null)}
                        className="px-1.5 py-0.5 rounded bg-[#1A2029] text-[#CBD5E1] text-[10px] cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAuditId(entry.id)}
                      aria-label={`Borrar registro de ${entry.gamerTag}`}
                      title="Borrar registro de auditoría"
                      className="min-w-[28px] min-h-[28px] rounded-lg bg-[#1A1113] hover:bg-[#2C1618] border border-[#EF4444]/35 text-[#F87171] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ActionConfirmModal
        open={confirmOpen && Boolean(selectedRecipient)}
        title={`Confirmar regalo de ${selectedSpec.label}`}
        itemName={
          selectedRecipient
            ? `${selectedSpec.label} → ${selectedRecipient.gamerTag}`
            : selectedSpec.label
        }
        description={`Motivo: ${
          reasonLabel.trim() || 'Regalo especial del fundador'
        }. Se acreditarán ${selectedSpec.coins.toLocaleString(
          'es-ES'
        )} LC, ${selectedSpec.wheelTickets} tickets${
          selectedSpec.medals > 0
            ? `, ${selectedSpec.medals} vales de medallas (0 LC)`
            : ''
        }, ${selectedSpec.tacticalPicks} vales tácticos y ${
          selectedSpec.vipPicks
        } vales VIP. No se descontará nada de la cuenta fundadora.`}
        costLabel="0 LC (Fundador)"
        confirmLabel="Entregar lote ahora"
        cancelLabel="Cancelar"
        busy={submitting}
        busyLabel="Entregando..."
        accent="amber"
        onCancel={() => {
          if (!submitting) setConfirmOpen(false);
        }}
        onConfirm={handleConfirmSend}
      />
    </section>
  );
};
