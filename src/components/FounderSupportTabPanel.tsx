import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Gift,
  Info,
  LifeBuoy,
  Receipt,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_STATUS_LABELS,
  SUPPORT_STATUS_STYLES,
  SupportTicketRecord,
  SupportTicketStatus,
  SupportVerificationFinding,
  collectUserAuditEvidence,
  computeSystemVerificationFindings,
  fetchSupportTicketsForStaff,
  hasLimitedSupportRole,
  updateSupportTicketAsStaff,
} from '../services/supportTicketsService';
import { OtherPlayerProfile, UserProfile } from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';

interface FounderSupportTabPanelProps {
  currentUser: UserProfile;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
}

const STATUS_FILTER_OPTIONS: Array<'todos' | SupportTicketStatus> = [
  'todos',
  'abierto',
  'en_revision',
  'verificado',
  'rechazado_falso',
  'resuelto',
];

const STATUS_SELECT_OPTIONS: SupportTicketStatus[] = [
  'abierto',
  'en_revision',
  'verificado',
  'rechazado_falso',
  'resuelto',
];

function formatDate(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Date(ts).toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getFindingStyle(tone: SupportVerificationFinding['tone']): {
  classes: string;
  Icon: typeof CheckCircle2;
} {
  if (tone === 'verified') {
    return {
      classes: 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200',
      Icon: CheckCircle2,
    };
  }
  if (tone === 'warning') {
    return {
      classes: 'bg-amber-500/15 border-amber-400/45 text-amber-200',
      Icon: AlertTriangle,
    };
  }
  if (tone === 'mismatch') {
    return {
      classes: 'bg-red-500/15 border-red-400/45 text-red-200',
      Icon: XCircle,
    };
  }
  return {
    classes: 'bg-sky-500/15 border-sky-400/45 text-sky-200',
    Icon: Info,
  };
}

export const FounderSupportTabPanel: React.FC<FounderSupportTabPanelProps> = ({
  currentUser,
  extraPlayersById = {},
}) => {
  const allowed = hasLimitedSupportRole(currentUser);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'todos' | SupportTicketStatus>('todos');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [evidenceTabById, setEvidenceTabById] = useState<
    Record<string, 'tx' | 'gifts' | 'requests' | 'errors'>
  >({});
  const [replyDraftById, setReplyDraftById] = useState<Record<string, string>>(
    {}
  );
  const [statusDraftById, setStatusDraftById] = useState<
    Record<string, SupportTicketStatus>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [recheckBusyId, setRecheckBusyId] = useState<string | null>(null);
  const [msgById, setMsgById] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});

  const loadTickets = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    try {
      const list = await fetchSupportTicketsForStaff(currentUser);
      setTickets(list);
      setStatusDraftById((prev) => {
        const next = { ...prev };
        for (const t of list) {
          if (!next[t.id]) next[t.id] = t.status;
        }
        return next;
      });
    } finally {
      setLoading(false);
    }
  }, [allowed, currentUser]);

  useEffect(() => {
    loadTickets().catch(() => {});
  }, [loadTickets]);

  const visibleTickets = useMemo(() => {
    if (filter === 'todos') return tickets;
    return tickets.filter((t) => t.status === filter);
  }, [tickets, filter]);

  if (!allowed) return null;

  const handleRecheckLive = async (ticket: SupportTicketRecord) => {
    if (recheckBusyId) return;
    setRecheckBusyId(ticket.id);
    try {
      const freshEvidence = await collectUserAuditEvidence(
        ticket.userId,
        ticket.evidence.route
      );
      const freshFindings = computeSystemVerificationFindings(
        ticket.category,
        ticket.description,
        freshEvidence
      );
      setTickets((prev) =>
        prev.map((item) =>
          item.id === ticket.id
            ? { ...item, evidence: freshEvidence, findings: freshFindings }
            : item
        )
      );
      setMsgById((prev) => ({
        ...prev,
        [ticket.id]: {
          ok: true,
          message: 'Auditoría en vivo actualizada desde Supabase.',
        },
      }));
    } finally {
      setRecheckBusyId(null);
    }
  };

  const handleSaveTicket = async (ticket: SupportTicketRecord) => {
    if (busyId) return;
    setBusyId(ticket.id);
    try {
      const nextStatus = statusDraftById[ticket.id] ?? ticket.status;
      const reply = replyDraftById[ticket.id] ?? '';
      const res = await updateSupportTicketAsStaff({
        ticket,
        status: nextStatus,
        reply,
        staffUser: currentUser,
        playersById: extraPlayersById,
      });
      setMsgById((prev) => ({
        ...prev,
        [ticket.id]: { ok: res.ok, message: res.message },
      }));
      if (res.ok) {
        setTickets((prev) =>
          prev.map((item) => (item.id === ticket.id ? res.ticket : item))
        );
        if (reply.trim()) {
          setReplyDraftById((prev) => ({ ...prev, [ticket.id]: '' }));
        }
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="p-4 rounded-2xl bg-[#11151D] border border-[#252C38] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#E2A43B]/15 border border-[#E2A43B]/45 flex items-center justify-center text-[#F5C451] shrink-0">
            <LifeBuoy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-[#F1F3F5]">
              Bandeja de Soporte con Verificación Real
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Contrasta cada reclamo contra <code className="text-[#7DD3FC]">wallet_transactions</code>,{' '}
              <code className="text-[#7DD3FC]">gift_logs</code> y{' '}
              <code className="text-[#7DD3FC]">purchase_requests</code>.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => loadTickets().catch(() => {})}
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1A202B] hover:bg-[#232B3A] border border-[#2D3648] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Filtros por estado */}
      <div className="flex flex-wrap gap-1.5">
        {STATUS_FILTER_OPTIONS.map((opt) => {
          const active = filter === opt;
          const count =
            opt === 'todos'
              ? tickets.length
              : tickets.filter((t) => t.status === opt).length;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
                  : 'bg-[#12161E] border-[#252C38] text-[#CBD5E1] hover:border-[#3A4458]'
              }`}
            >
              <span>
                {opt === 'todos' ? 'Todos' : SUPPORT_STATUS_LABELS[opt]}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-tabular ${
                  active
                    ? 'bg-[#0B0D10]/85 text-[#F5C451]'
                    : 'bg-[#1B2230] text-[#9CA3AF]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-[#9CA3AF] rounded-2xl bg-[#101319] border border-[#222834]">
          Cargando tickets y auditorías...
        </div>
      ) : visibleTickets.length === 0 ? (
        <div className="p-8 text-center space-y-2 rounded-2xl bg-[#101319] border border-[#222834]">
          <ShieldCheck className="w-8 h-8 text-[#6B7280] mx-auto" />
          <p className="text-sm font-semibold text-[#CBD5E1]">
            Sin tickets en este filtro
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleTickets.map((ticket) => {
            const expanded = expandedId === ticket.id;
            const activeEvTab = evidenceTabById[ticket.id] ?? 'tx';
            const statusDraft = statusDraftById[ticket.id] ?? ticket.status;
            const replyDraft = replyDraftById[ticket.id] ?? '';
            const feedback = msgById[ticket.id];

            return (
              <article
                key={ticket.id}
                className="rounded-2xl bg-[#11151D] border border-[#252D3A] overflow-hidden"
              >
                {/* Cabecera del ticket */}
                <div className="p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <OperatorAvatar
                        src={ticket.avatarUrl || ''}
                        alt={ticket.username}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-[#F1F3F5] truncate">
                            {ticket.username}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-[#1A202B] border border-[#2C3647] text-[10px] font-semibold text-[#CBD5E1]">
                            {SUPPORT_CATEGORY_LABELS[ticket.category]}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8B93A1] truncate">
                          {ticket.email || 'Sin email'} · UID:{' '}
                          {ticket.codUid || 'N/A'} ·{' '}
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 inline" />
                            {formatDate(ticket.createdAt)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full border text-[10px] font-bold shrink-0 ${
                        SUPPORT_STATUS_STYLES[ticket.status]
                      }`}
                    >
                      {SUPPORT_STATUS_LABELS[ticket.status]}
                    </span>
                  </div>

                  {/* Reclamo */}
                  <p className="text-xs sm:text-sm text-[#E5E7EB] whitespace-pre-wrap break-words bg-[#0B0E14] border border-[#202633] rounded-xl p-3">
                    {ticket.description}
                  </p>

                  {ticket.screenshotUrl && (
                    <a
                      href={ticket.screenshotUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block"
                    >
                      <img
                        src={ticket.screenshotUrl}
                        alt="Evidencia adjunta por el usuario"
                        className="max-h-40 rounded-xl border border-[#2B3547] object-contain bg-black"
                      />
                    </a>
                  )}

                  {/* Verificación real del sistema */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5C451] flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Verificación real del sistema
                      </p>
                      <button
                        type="button"
                        disabled={recheckBusyId === ticket.id}
                        onClick={() => handleRecheckLive(ticket)}
                        className="text-[11px] font-semibold text-[#7DD3FC] hover:text-[#BAE6FD] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${
                            recheckBusyId === ticket.id ? 'animate-spin' : ''
                          }`}
                        />
                        <span>Re-verificar en vivo</span>
                      </button>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {ticket.findings.map((finding) => {
                        const { classes, Icon } = getFindingStyle(finding.tone);
                        return (
                          <div
                            key={finding.id}
                            className={`px-3 py-2 rounded-xl border text-xs flex items-start gap-2 ${classes}`}
                          >
                            <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="font-bold leading-snug">
                                {finding.label}
                              </p>
                              <p className="text-[11px] opacity-90 break-words">
                                {finding.detail}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Acciones de expansión */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(expanded ? null : ticket.id)
                    }
                    className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-[#161B25] hover:bg-[#1E2533] border border-[#283142] text-xs font-semibold text-[#CBD5E1] flex items-center justify-between cursor-pointer"
                  >
                    <span>
                      {expanded
                        ? 'Ocultar auditoría detallada y respuesta'
                        : 'Ver auditoría detallada (tx, regalos, lotes, errores) y responder'}
                    </span>
                    {expanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Detalle expandido */}
                {expanded && (
                  <div className="border-t border-[#202633] bg-[#0B0E14] p-3.5 sm:p-4 space-y-4">
                    {/* Sub-tabs de evidencia */}
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          {
                            id: 'tx' as const,
                            label: `wallet_transactions (${ticket.evidence.walletTransactions.length})`,
                            icon: Wallet,
                          },
                          {
                            id: 'gifts' as const,
                            label: `gift_logs (${ticket.evidence.giftLogs.length})`,
                            icon: Gift,
                          },
                          {
                            id: 'requests' as const,
                            label: `purchase_requests (${ticket.evidence.purchaseRequests.length})`,
                            icon: Receipt,
                          },
                          {
                            id: 'errors' as const,
                            label: `Errores (${ticket.evidence.recentErrors.length})`,
                            icon: AlertTriangle,
                          },
                        ] as const
                      ).map((et) => {
                        const EIcon = et.icon;
                        const isActive = activeEvTab === et.id;
                        return (
                          <button
                            key={et.id}
                            type="button"
                            onClick={() =>
                              setEvidenceTabById((prev) => ({
                                ...prev,
                                [ticket.id]: et.id,
                              }))
                            }
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                              isActive
                                ? 'bg-[#1D283A] border-[#38BDF8]/60 text-[#7DD3FC]'
                                : 'bg-[#12161E] border-[#242B37] text-[#9CA3AF] hover:text-[#E5E7EB]'
                            }`}
                          >
                            <EIcon className="w-3.5 h-3.5" />
                            <span>{et.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Contenido de evidencia de solo lectura */}
                    <div className="rounded-xl bg-[#11151D] border border-[#222A38] p-3 text-xs space-y-2 max-h-56 overflow-y-auto">
                      {activeEvTab === 'tx' &&
                        (ticket.evidence.walletTransactions.length === 0 ? (
                          <p className="text-[#8B93A1]">
                            Sin movimientos registrados en wallet_transactions.
                          </p>
                        ) : (
                          ticket.evidence.walletTransactions.map((tx) => (
                            <div
                              key={tx.id || tx.created_at}
                              className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1C2230] last:border-b-0 last:pb-0"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#E5E7EB] truncate">
                                  {tx.description}
                                </p>
                                <p className="text-[10px] text-[#8B93A1]">
                                  {tx.type} · {formatDate(tx.created_at)}
                                </p>
                              </div>
                              <span
                                className={`font-mono-tabular font-bold ${
                                  tx.amount < 0
                                    ? 'text-red-300'
                                    : 'text-emerald-300'
                                }`}
                              >
                                {tx.amount > 0 ? `+${tx.amount}` : tx.amount} LC
                              </span>
                            </div>
                          ))
                        ))}

                      {activeEvTab === 'gifts' &&
                        (ticket.evidence.giftLogs.length === 0 ? (
                          <p className="text-[#8B93A1]">
                            Sin registros recientes en gift_logs.
                          </p>
                        ) : (
                          ticket.evidence.giftLogs.map((g) => (
                            <div
                              key={g.id || g.created_at}
                              className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1C2230] last:border-b-0 last:pb-0"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#E5E7EB]">
                                  {g.gift_name}
                                </p>
                                <p className="text-[10px] text-[#8B93A1]">
                                  {g.sender_id === ticket.userId
                                    ? 'Enviado'
                                    : 'Recibido'}{' '}
                                  · {formatDate(g.created_at)}
                                </p>
                              </div>
                              <span className="font-mono-tabular font-bold text-[#F5C451]">
                                {g.coins_spent.toLocaleString('es-ES')} LC
                              </span>
                            </div>
                          ))
                        ))}

                      {activeEvTab === 'requests' && (
                        <div className="space-y-2">
                          <div className="p-2 rounded-lg bg-[#0D131D] border border-[#263244] text-[11px] text-[#CBD5E1]">
                            Vales actuales:{' '}
                            <strong className="text-[#F5C451]">
                              {ticket.evidence.vouchers.tactical_picks_remaining}{' '}
                              tácticos
                            </strong>{' '}
                            ·{' '}
                            <strong className="text-[#FDE68A]">
                              {ticket.evidence.vouchers.vip_picks_remaining} VIP
                            </strong>
                          </div>
                          {ticket.evidence.purchaseRequests.length === 0 ? (
                            <p className="text-[#8B93A1]">
                              Sin solicitudes recientes en purchase_requests.
                            </p>
                          ) : (
                            ticket.evidence.purchaseRequests.map((req) => (
                              <div
                                key={req.id}
                                className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1C2230] last:border-b-0 last:pb-0"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#E5E7EB]">
                                    {req.package_name}
                                  </p>
                                  <p className="text-[10px] text-[#8B93A1]">
                                    ${req.usd_amount.toFixed(2)} USD ·{' '}
                                    {formatDate(req.created_at)}
                                  </p>
                                </div>
                                <span className="px-2 py-0.5 rounded-full bg-[#1C2331] text-[10px] font-bold text-[#E5E7EB] uppercase">
                                  {req.status}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}

                      {activeEvTab === 'errors' && (
                        <div className="space-y-2">
                          <p className="text-[10px] text-[#8B93A1]">
                            Ruta al reportar:{' '}
                            <code className="text-[#7DD3FC]">
                              {ticket.evidence.route}
                            </code>{' '}
                            · Capturado: {formatDate(ticket.evidence.capturedAt)}
                          </p>
                          {ticket.evidence.recentErrors.length === 0 ? (
                            <p className="text-[#8B93A1]">
                              Sin errores de consola/red capturados antes del envío.
                            </p>
                          ) : (
                            ticket.evidence.recentErrors.map((err, i) => (
                              <div
                                key={`${err.timestamp}-${i}`}
                                className="p-2 rounded-lg bg-[#1E1416] border border-[#4C2329] text-[11px] text-[#FCA5A5] break-words"
                              >
                                <span className="font-bold uppercase mr-1.5">
                                  [{err.source}]
                                </span>
                                {err.message}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    {/* Control de estado y respuesta */}
                    <div className="space-y-2.5">
                      <div className="grid sm:grid-cols-[180px_1fr] gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                            Cambiar estado
                          </label>
                          <select
                            value={statusDraft}
                            onChange={(e) =>
                              setStatusDraftById((prev) => ({
                                ...prev,
                                [ticket.id]: e.target
                                  .value as SupportTicketStatus,
                              }))
                            }
                            className="w-full min-h-[38px] rounded-xl bg-[#12161E] border border-[#2C3545] px-2.5 text-xs font-semibold text-[#F1F3F5] focus:border-[#E2A43B] focus:outline-none"
                          >
                            {STATUS_SELECT_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {SUPPORT_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                            Responder al usuario (notificación + mensaje directo)
                          </label>
                          <textarea
                            rows={2}
                            value={replyDraft}
                            onChange={(e) =>
                              setReplyDraftById((prev) => ({
                                ...prev,
                                [ticket.id]: e.target.value,
                              }))
                            }
                            placeholder="Escribe la resolución o seguimiento para el usuario..."
                            className="w-full rounded-xl bg-[#12161E] border border-[#2C3545] px-3 py-2 text-xs text-[#F1F3F5] placeholder-[#6B7280] focus:border-[#E2A43B] focus:outline-none resize-none"
                          />
                        </div>
                      </div>

                      {ticket.staffReply && (
                        <p className="text-[11px] text-[#9CA3AF] bg-[#12161E] border border-[#232B39] rounded-lg px-2.5 py-1.5">
                          Última respuesta ({ticket.staffReplyBy}):{' '}
                          <span className="text-[#E5E7EB]">
                            {ticket.staffReply}
                          </span>
                        </p>
                      )}

                      {feedback && (
                        <p
                          role="status"
                          className={`text-xs px-3 py-1.5 rounded-lg border ${
                            feedback.ok
                              ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                              : 'bg-red-500/15 border-red-400/45 text-red-200'
                          }`}
                        >
                          {feedback.message}
                        </p>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={busyId === ticket.id}
                          onClick={() => handleSaveTicket(ticket)}
                          className="min-h-[38px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#F5C451] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            {busyId === ticket.id
                              ? 'Guardando...'
                              : 'Guardar estado y enviar respuesta'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
