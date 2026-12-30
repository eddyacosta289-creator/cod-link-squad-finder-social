import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Info,
  LifeBuoy,
  Send,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_STATUS_LABELS,
  SUPPORT_STATUS_STYLES,
  SupportTicketCategory,
  SupportTicketRecord,
  fetchMySupportTickets,
  submitSupportTicket,
} from '../services/supportTicketsService';
import { UserProfile } from '../types/codlink';

import { SupportTicketPrefill } from '../services/creatorEventLotsService';

interface SupportTicketModalProps {
  open: boolean;
  profile: UserProfile;
  routeHint?: string;
  prefill?: SupportTicketPrefill | null;
  onClose: () => void;
}

const CATEGORIES: SupportTicketCategory[] = [
  'app_bug',
  'missing_gift',
  'purchase_bundle',
  'audio_video',
  'other',
];

function formatTicketDate(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Date(ts).toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const SupportTicketModal: React.FC<SupportTicketModalProps> = ({
  open,
  profile,
  routeHint,
  prefill = null,
  onClose,
}) => {
  const [tab, setTab] = useState<'new' | 'mine'>('new');
  const [category, setCategory] = useState<SupportTicketCategory>(
    prefill?.category ?? 'app_bug'
  );
  const [description, setDescription] = useState(prefill?.description ?? '');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [myTickets, setMyTickets] = useState<SupportTicketRecord[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);

  const loadMyTickets = useCallback(async () => {
    setLoadingMine(true);
    try {
      const list = await fetchMySupportTickets(profile.id);
      setMyTickets(list);
    } finally {
      setLoadingMine(false);
    }
  }, [profile.id]);

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    if (prefill) {
      setTab('new');
      setCategory(prefill.category);
      setDescription(prefill.description);
    }
    loadMyTickets().catch(() => {});
  }, [open, prefill, loadMyTickets]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  useEffect(() => {
    return () => {
      if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
    };
  }, [screenshotPreview]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
    if (!file) {
      setScreenshotFile(null);
      setScreenshotPreview(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({
        ok: false,
        message: 'La captura no debe superar los 5 MB.',
      });
      return;
    }
    setFeedback(null);
    setScreenshotFile(file);
    setScreenshotPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await submitSupportTicket({
        profile,
        category,
        description,
        screenshotFile,
        routeHint,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.ticket) {
        setDescription('');
        if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
        setScreenshotFile(null);
        setScreenshotPreview(null);
        setMyTickets((prev) => [res.ticket!, ...prev]);
        setTab('mine');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
      className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
    >
      <div className="w-full max-w-xl max-h-[90dvh] rounded-2xl bg-[#0D1016] border border-[#E2A43B]/45 shadow-[0_24px_70px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="px-4 py-3.5 border-b border-[#232934] bg-[#12161E] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#E2A43B]/15 border border-[#E2A43B]/45 flex items-center justify-center text-[#F5C451] shrink-0">
              <LifeBuoy className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="support-modal-title"
                className="font-display text-base sm:text-lg font-bold text-[#F1F3F5] truncate"
              >
                Soporte / Reclamos
              </h2>
              <p className="text-[11px] text-[#9CA3AF] truncate">
                Auditoría automática vinculada a tu cuenta COD LINK
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Cerrar soporte"
            className="w-8 h-8 rounded-lg bg-[#1A202B] hover:bg-[#252D3C] border border-[#2C3545] flex items-center justify-center text-[#CBD5E1] cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="px-4 pt-3 pb-2 border-b border-[#1D222D] bg-[#0F131A] shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0A0C10] border border-[#232934]">
            <button
              type="button"
              onClick={() => setTab('new')}
              className={`min-h-[36px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                tab === 'new'
                  ? 'bg-[#E2A43B] text-[#0B0D10]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              Nuevo reclamo
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('mine');
                loadMyTickets().catch(() => {});
              }}
              className={`min-h-[36px] rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                tab === 'mine'
                  ? 'bg-[#E2A43B] text-[#0B0D10]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <span>Mis tickets</span>
              {myTickets.length > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-tabular ${
                    tab === 'mine'
                      ? 'bg-[#0B0D10] text-[#F5C451]'
                      : 'bg-[#1E2532] text-[#E5E7EB]'
                  }`}
                >
                  {myTickets.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Cuerpo scrollable */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {feedback && (
            <div
              role="status"
              className={`px-3 py-2.5 rounded-xl border text-xs flex items-start gap-2 ${
                feedback.ok
                  ? 'bg-emerald-500/12 border-emerald-400/45 text-emerald-200'
                  : 'bg-red-500/12 border-red-400/45 text-red-200'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {tab === 'new' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Categoría */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">
                  Categoría del reclamo
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#E2A43B]/20 border-[#E2A43B] text-[#FDE68A]'
                            : 'bg-[#131822] border-[#252D3B] text-[#CBD5E1] hover:border-[#3A455A]'
                        }`}
                      >
                        {SUPPORT_CATEGORY_LABELS[cat]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Descripción */}
              <div className="space-y-1.5">
                <label
                  htmlFor="support-desc"
                  className="block text-xs font-bold uppercase tracking-wider text-[#9CA3AF]"
                >
                  Describe lo ocurrido
                </label>
                <textarea
                  id="support-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  maxLength={1200}
                  placeholder="Indica qué ocurrió, con qué usuario/regalo/lote y la hora aproximada..."
                  className="w-full rounded-xl bg-[#0A0C10] border border-[#28303F] focus:border-[#E2A43B] focus:outline-none p-3 text-sm text-[#F1F3F5] placeholder-[#6B7280] resize-none"
                />
                <p className="text-[10px] text-[#6B7280] text-right font-mono-tabular">
                  {description.length}/1200
                </p>
              </div>

              {/* Captura opcional */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">
                  Captura de pantalla (opcional)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#131822] hover:bg-[#1B2230] border border-[#2B3547] text-xs font-semibold text-[#E5E7EB] cursor-pointer">
                    <Camera className="w-4 h-4 text-[#F5C451]" />
                    <span>
                      {screenshotFile ? 'Cambiar imagen' : 'Adjuntar captura'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                  {screenshotFile && (
                    <button
                      type="button"
                      onClick={() => {
                        if (screenshotPreview)
                          URL.revokeObjectURL(screenshotPreview);
                        setScreenshotFile(null);
                        setScreenshotPreview(null);
                      }}
                      className="text-xs text-[#FCA5A5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Quitar
                    </button>
                  )}
                </div>
                {screenshotPreview && (
                  <img
                    src={screenshotPreview}
                    alt="Vista previa de captura"
                    className="max-h-40 rounded-xl border border-[#2B3547] object-contain bg-black"
                  />
                )}
              </div>

              {/* Aviso transparente de verificación real */}
              <div className="p-3 rounded-xl bg-[#111824] border border-[#26354D] flex items-start gap-2.5 text-[11px] text-[#CBD5E1]">
                <ShieldCheck
                  className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p>
                  Al enviar este ticket, el sistema adjuntará automáticamente{' '}
                  <strong className="text-[#F1F3F5]">
                    evidencia de solo lectura
                  </strong>{' '}
                  de tu cuenta (<code className="text-[#7DD3FC]">wallet_transactions</code>,{' '}
                  <code className="text-[#7DD3FC]">gift_logs</code>,{' '}
                  <code className="text-[#7DD3FC]">purchase_requests</code>, vales de lote y errores recientes de sesión) para validar tu caso con precisión.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting || description.trim().length < 10}
                className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#F5C451] text-[#0B0D10] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Recolectando auditoría y enviando...'
                    : 'Enviar ticket con verificación'}
                </span>
              </button>
            </form>
          ) : loadingMine ? (
            <div className="py-10 text-center text-xs text-[#9CA3AF]">
              Cargando tus tickets de soporte...
            </div>
          ) : myTickets.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Info className="w-8 h-8 text-[#6B7280] mx-auto" />
              <p className="text-sm font-semibold text-[#CBD5E1]">
                Aún no tienes tickets registrados
              </p>
              <p className="text-xs text-[#6B7280]">
                Si presentas un fallo, problema de audio/video o duda con una compra o regalo, crea un reclamo.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {myTickets.map((t) => (
                <article
                  key={t.id}
                  className="p-3.5 rounded-xl bg-[#12161E] border border-[#242B37] space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F1F3F5]">
                      {SUPPORT_CATEGORY_LABELS[t.category]}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                        SUPPORT_STATUS_STYLES[t.status]
                      }`}
                    >
                      {SUPPORT_STATUS_LABELS[t.status]}
                    </span>
                  </div>
                  <p className="text-xs text-[#CBD5E1] whitespace-pre-wrap break-words">
                    {t.description}
                  </p>
                  {t.screenshotUrl && (
                    <a
                      href={t.screenshotUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block"
                    >
                      <img
                        src={t.screenshotUrl}
                        alt="Captura adjunta"
                        className="max-h-28 rounded-lg border border-[#2C3545] object-cover"
                      />
                    </a>
                  )}
                  <div className="flex items-center gap-1.5 text-[10px] text-[#8B93A1]">
                    <Clock className="w-3 h-3" />
                    <span>{formatTicketDate(t.createdAt)}</span>
                    <span>·</span>
                    <span className="font-mono-tabular">
                      {t.evidence.walletTransactions.length} tx /{' '}
                      {t.evidence.giftLogs.length} regalos adjuntos
                    </span>
                  </div>
                  {t.staffReply && (
                    <div className="p-2.5 rounded-lg bg-[#0D131D] border border-[#E2A43B]/35 space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#F5C451]">
                        Respuesta de {t.staffReplyBy || 'Soporte COD LINK'}
                      </p>
                      <p className="text-xs text-[#F1F3F5] whitespace-pre-wrap">
                        {t.staffReply}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
