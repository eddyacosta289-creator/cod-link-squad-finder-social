import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  History,
  Search,
  Sparkles,
  Ticket,
} from 'lucide-react';
import {
  BUNDLE_AUDIT_UPDATED_EVENT,
  BUNDLE_GIFT_REASON_PRESETS,
  BUNDLE_SPECS,
  BundleAuditEntry,
  BundleSpec,
  getBundleAuditLog,
  giftBundleAsFounder,
} from '../services/bundleFulfillmentService';
import { searchPlayersInSupabase } from '../services/presenceService';
import { creditLinkCoinsDirectAsFounder } from '../services/purchaseRequestsService';
import {
  FOUNDER_EMAIL,
  FOUNDER_GAMER_TAG,
  isStrictFounderAccount,
} from '../services/sessionService';
import { OtherPlayerProfile, UserProfile } from '../types/codlink';
import { ActionConfirmModal } from './ActionConfirmModal';
import { OperatorAvatar } from './OperatorAvatar';

interface FounderGiftBundleCardProps {
  profile: UserProfile;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  onBundleDelivered?: () => Promise<void> | void;
}

export const FounderGiftBundleCard: React.FC<FounderGiftBundleCardProps> = ({
  profile,
  extraPlayersById = {},
  onBundleDelivered,
}) => {
  const isStrictFounder = isStrictFounderAccount(profile);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<OtherPlayerProfile[]>([]);
  const [selectedRecipient, setSelectedRecipient] =
    useState<OtherPlayerProfile | null>(null);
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

  // Ocultar por completo a cualquier usuario que no sea la cuenta fundadora
  if (!isStrictFounder) {
    return null;
  }

  const selectedSpec =
    BUNDLE_SPECS.find((s) => s.id === selectedBundleId) ?? BUNDLE_SPECS[0];

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) {
      setResults(Object.values(extraPlayersById).slice(0, 8));
      return;
    }
    setSearching(true);
    try {
      const found = await searchPlayersInSupabase(clean, profile.id);
      setResults(found);
      if (found.length === 1) {
        setSelectedRecipient(found[0]);
      }
    } catch {
      const lower = clean.toLowerCase();
      setResults(
        Object.values(extraPlayersById).filter(
          (p) =>
            p.gamerTag.toLowerCase().includes(lower) ||
            p.codUid.toLowerCase().includes(lower)
        )
      );
    } finally {
      setSearching(false);
    }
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

      {/* 1. Buscador de destinatario */}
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
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D2430] hover:bg-[#263040] border border-[#333D4E] text-xs font-bold text-[#F1F3F5] cursor-pointer disabled:opacity-50"
        >
          {searching ? 'Buscando...' : 'Buscar'}
        </button>
      </form>

      {results.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
          {results.map((player) => {
            const selected = selectedRecipient?.id === player.id;
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => setSelectedRecipient(player)}
                className={`p-2 rounded-xl border flex items-center gap-2.5 text-left cursor-pointer transition-colors ${
                  selected
                    ? 'bg-[#F5C451]/15 border-[#F5C451]'
                    : 'bg-[#0A0D12] border-[#222A38] hover:border-[#3A4558]'
                }`}
              >
                <OperatorAvatar
                  src={player.avatarUrl}
                  alt={player.gamerTag}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#F1F3F5] truncate">
                    {player.gamerTag}
                  </p>
                  <p className="text-[10px] font-mono-tabular text-[#9CA3AF] truncate">
                    {player.codUid || 'Sin UID'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selectedRecipient && (
        <div className="p-2.5 rounded-xl bg-[#0D1A15] border border-emerald-500/40 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <OperatorAvatar
              src={selectedRecipient.avatarUrl}
              alt={selectedRecipient.gamerTag}
              size="sm"
            />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider font-bold text-[#6EE7B7]">
                Destinatario seleccionado
              </p>
              <p className="text-xs font-bold text-[#F1F3F5] truncate">
                {selectedRecipient.gamerTag}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedRecipient(null)}
            className="text-[11px] font-semibold text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer px-2 py-1"
          >
            Cambiar
          </button>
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
                    <span>{spec.medals} medallas</span>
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

      {/* Historial de auditoría de lotes entregados */}
      <div className="pt-3 border-t border-[#2A3342] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#F1F3F5] flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
            <span>Auditoría de Lotes Entregados ({auditEntries.length})</span>
          </p>
        </div>

        {auditEntries.length === 0 ? (
          <p className="text-[11px] text-[#8B93A1]">
            Aún no hay entregas de lotes registradas en este historial.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {auditEntries.slice(0, 20).map((entry) => (
              <div
                key={entry.id}
                className="p-2.5 rounded-xl bg-[#0A0D12] border border-[#222A38] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px]"
              >
                <div className="min-w-0 space-y-0.5">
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
                    Motivo: <strong className="text-[#D1D5DB]">{entry.reasonLabel}</strong> · +{entry.coinsCredited.toLocaleString('es-ES')} LC, +{entry.wheelTicketsCredited} tickets{entry.medalsCredited > 0 ? `, +${entry.medalsCredited} medallas` : ''}, {entry.tacticalPicksGranted} Tác. / {entry.vipPicksGranted} VIP
                  </p>
                </div>
                <span className="text-[10px] font-mono-tabular text-[#6B7280] shrink-0">
                  {entry.createdAtLabel}
                </span>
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
          selectedSpec.medals > 0 ? `, ${selectedSpec.medals} medallas` : ''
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
