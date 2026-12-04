import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  History,
  Send,
  X,
} from 'lucide-react';
import {
  CoinTransferRecord,
  OtherPlayerProfile,
  UserProfile,
} from '../types/codlink';

interface FounderCoinTransferModalProps {
  profile: UserProfile;
  players?: OtherPlayerProfile[];
  initialRecipientId?: string;
  playerCoinExtras: Record<string, number>;
  transfers: CoinTransferRecord[];
  onTransferCoins: (
    recipient: OtherPlayerProfile,
    amount: number,
    note: string
  ) => void;
  onClose: () => void;
}

const PRESET_AMOUNTS = [100, 500, 1000, 2500, 4000];

export const FounderCoinTransferModal: React.FC<
  FounderCoinTransferModalProps
> = ({
  profile,
  players = [],
  initialRecipientId,
  playerCoinExtras,
  transfers,
  onTransferCoins,
  onClose,
}) => {
  const eligiblePlayers = players.filter((p) => p.id !== profile.id);
  const defaultRecipient =
    eligiblePlayers.find((p) => p.id === initialRecipientId) ??
    eligiblePlayers[0];

  const [recipientId, setRecipientId] = useState<string>(
    defaultRecipient?.id ?? ''
  );
  const [amountInput, setAmountInput] = useState<string>('500');
  const [note, setNote] = useState<string>('Bono comunitario de Fundador');
  const [feedback, setFeedback] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const selectedRecipient =
    eligiblePlayers.find((p) => p.id === recipientId) ?? eligiblePlayers[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedback('');

    if (!selectedRecipient) {
      setErrorMsg('Aún no hay otros operadores registrados para transferir.');
      return;
    }

    const numericAmount = Math.floor(Number(amountInput));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setErrorMsg('Ingresa una cantidad válida mayor a 0 Link Coins.');
      return;
    }
    if (numericAmount > 50000) {
      setErrorMsg('El límite por transferencia directa es de 50,000 LC.');
      return;
    }

    onTransferCoins(selectedRecipient, numericAmount, note.trim());
    setFeedback(
      `Se transfirieron +${numericAmount.toLocaleString(
        'es-ES'
      )} Link Coins gratis a ${selectedRecipient.gamerTag}.`
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="founder-transfer-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-[#14171C] border-t sm:border border-[#E2A43B]/40 rounded-t-3xl sm:rounded-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[#222731]">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[11px] font-bold text-[#FBBF24]">
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exclusivo Fundador · {profile.gamerTag}</span>
              </div>
              <h2
                id="founder-transfer-title"
                className="mt-1.5 font-display text-2xl font-bold text-[#F1F3F5]"
              >
                Regalar Link Coins gratis
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Saldo administrativo:{' '}
                <span className="font-mono-tabular text-[#E2A43B] font-semibold">
                  {profile.linkCoins.toLocaleString('es-ES')} LC
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar transferencia de Link Coins"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E232C] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {feedback && (
            <div className="p-3 rounded-xl bg-[#1A241E] border border-[#2B4736] text-xs text-[#A7F3D0] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#34D399]" />
              <span>{feedback}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="founder-coin-recipient"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Operador destinatario
              </label>
              <select
                id="founder-coin-recipient"
                value={recipientId}
                onChange={(e) => {
                  setRecipientId(e.target.value);
                  setFeedback('');
                }}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
              >
                {eligiblePlayers.map((p) => {
                  const extra = playerCoinExtras[p.id] ?? 0;
                  return (
                    <option key={p.id} value={p.id}>
                      {p.gamerTag} ({p.role})
                      {extra > 0
                        ? ` · +${extra.toLocaleString('es-ES')} LC recibidos`
                        : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Montos rápidos (LC)
              </span>
              <div className="flex flex-wrap gap-2">
                {PRESET_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountInput(String(preset))}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold border transition-colors cursor-pointer ${
                      Number(amountInput) === preset
                        ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
                        : 'bg-[#0F1216] border-[#242A34] text-[#E5E7EB] hover:border-[#E2A43B]/60'
                    }`}
                  >
                    +{preset.toLocaleString('es-ES')} LC
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="founder-coin-amount"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Cantidad personalizada de Link Coins
              </label>
              <div className="relative">
                <Coins
                  className="w-4 h-4 text-[#E2A43B] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="founder-coin-amount"
                  type="number"
                  min={1}
                  max={50000}
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-12 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm font-mono-tabular text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono-tabular text-[#8B93A1]">
                  LC
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="founder-coin-note"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Motivo o mensaje (opcional)
              </label>
              <input
                id="founder-coin-note"
                type="text"
                maxLength={80}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ej. Premio de torneo o apoyo de escuadra"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
              />
            </div>

            <button
              type="submit"
              disabled={!selectedRecipient}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 disabled:pointer-events-none text-[#0B0D10] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>
                {selectedRecipient
                  ? `Regalar Link Coins gratis a ${selectedRecipient.gamerTag}`
                  : 'Esperando operadores registrados'}
              </span>
            </button>
          </form>

          {/* Historial de transferencias */}
          <div className="pt-4 border-t border-[#222731] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F1F3F5]">
                <History className="w-3.5 h-3.5 text-[#E2A43B]" />
                <span>Historial de transferencias</span>
              </div>
              <span className="text-[11px] font-mono-tabular text-[#8B93A1]">
                {transfers.length} registros
              </span>
            </div>

            {transfers.length === 0 ? (
              <p className="text-xs text-[#8B93A1] p-3 rounded-xl bg-[#0F1216] border border-[#222731]">
                Aún no has realizado entregas gratuitas de Link Coins en esta sesión.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {transfers.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                        Para {item.recipientTag}
                      </p>
                      <p className="text-[11px] text-[#9CA3AF] truncate">
                        {item.note || 'Transferencia directa de Fundador'} ·{' '}
                        {item.createdAtLabel}
                      </p>
                    </div>
                    <span className="text-xs font-bold font-mono-tabular text-[#6EE7B7] whitespace-nowrap">
                      +{item.amount.toLocaleString('es-ES')} LC
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
