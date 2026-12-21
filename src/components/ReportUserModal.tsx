import React, { useEffect, useState } from 'react';
import { CheckCircle2, Flag, RefreshCw, ShieldAlert, X } from 'lucide-react';
import {
  USER_REPORT_REASONS,
  UserReportContext,
  UserReportReason,
  submitUserReport,
} from '../services/moderationReportsService';
import { PlayerGender } from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';

interface ReportUserModalProps {
  open: boolean;
  reporterId: string;
  context: UserReportContext;
  targetPlayer: {
    id: string;
    gamerTag: string;
    avatarUrl?: string;
    isVip?: boolean;
    vipExpiresAt?: string | null;
    gender?: PlayerGender | null;
  };
  onClose: () => void;
  onSubmitted?: () => void;
}

export const ReportUserModal: React.FC<ReportUserModalProps> = ({
  open,
  reporterId,
  context,
  targetPlayer,
  onClose,
  onSubmitted,
}) => {
  const [reason, setReason] = useState<UserReportReason>(USER_REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setReason(USER_REPORT_REASONS[0]);
    setDetails('');
    setErrorMsg('');
    setSubmittedMsg('');
    setSubmitting(false);
  }, [open, targetPlayer.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await submitUserReport({
        reporterId,
        reportedUserId: targetPlayer.id,
        context,
        reason,
        details,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setSubmittedMsg(res.message);
      onSubmitted?.();
    } finally {
      setSubmitting(false);
    }
  };

  const contextLabel =
    context === 'private_chat' ? 'Chat privado' : 'Perfil público';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-user-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#13171F] border border-[#3B2226] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
      >
        <div className="px-4 sm:px-5 py-4 border-b border-[#261A1D] bg-[#161013] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F87171]">
              <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Moderación · {contextLabel}</span>
            </div>
            <h2
              id="report-user-modal-title"
              className="mt-1 font-display text-lg sm:text-xl font-bold text-[#F1F3F5]"
            >
              Reportar usuario
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!submitting) onClose();
            }}
            aria-label="Cerrar modal de reporte"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#23191D] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          <div className="p-3 rounded-xl bg-[#0F1217] border border-[#252B36] flex items-center gap-3">
            <OperatorAvatar
              src={targetPlayer.avatarUrl || ''}
              alt={targetPlayer.gamerTag}
              isVip={Boolean(targetPlayer.isVip)}
              vipExpiresAt={targetPlayer.vipExpiresAt}
              gender={targetPlayer.gender}
              size="sm"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#F1F3F5] truncate">
                @{targetPlayer.gamerTag}
              </p>
              <p className="text-[11px] text-[#9CA3AF]">
                Origen del reporte: {contextLabel}
              </p>
            </div>
          </div>

          {submittedMsg ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#102119] border border-emerald-500/45 flex items-start gap-3">
                <CheckCircle2
                  className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1 text-xs sm:text-sm">
                  <p className="font-bold text-[#6EE7B7]">
                    Reporte enviado al Director Fundador
                  </p>
                  <p className="text-[#D1FAE5]/90 leading-relaxed">
                    {submittedMsg}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold cursor-pointer transition-colors"
                >
                  Entendido
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#E5E7EB]">
                  Selecciona el motivo del reporte
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {USER_REPORT_REASONS.map((item) => {
                    const active = reason === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setReason(item)}
                        className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#3D191E] border-[#EF4444] text-[#FECACA]'
                            : 'bg-[#0E1116] border-[#262D38] text-[#CBD5E1] hover:border-[#5B2A30]'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="report-user-details"
                  className="block text-xs font-semibold text-[#E5E7EB]"
                >
                  Detalles adicionales{' '}
                  <span className="font-normal text-[#8B93A1]">(opcional)</span>
                </label>
                <textarea
                  id="report-user-details"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Describe brevemente lo ocurrido para ayudar al Director Fundador a revisar el caso..."
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B0E12] border border-[#262D38] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#EF4444]/70 resize-none"
                />
                <p className="text-[10px] text-[#8B93A1] text-right">
                  {details.length}/500
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-[#1F1517] border border-[#4A2227] flex items-start gap-2 text-[11px] text-[#FCA5A5]">
                <ShieldAlert
                  className="w-4 h-4 shrink-0 mt-0.5 text-[#F87171]"
                  aria-hidden="true"
                />
                <span>
                  El reporte llegará de forma confidencial al panel del Director
                  Fundador para evaluación y posible baneo inmediato.
                </span>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="text-xs font-medium text-[#FCA5A5] bg-[#3B171A] border border-[#991B1B]/60 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="min-w-0 flex-1">{errorMsg}</span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#4F1D22] hover:bg-[#64242A] border border-[#EF4444]/45 text-[11px] font-bold text-[#FECACA] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>Reintentar</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1B2029] hover:bg-[#242B37] border border-[#2F3746] text-xs font-semibold text-[#D1D5DB] cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{submitting ? 'Enviando...' : 'Enviar reporte'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
