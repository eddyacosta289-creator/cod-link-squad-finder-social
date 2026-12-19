import React from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Coins,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  MEDAL_CATEGORY_LABELS,
  TacticalMedal,
  getEffectiveMedalPriceLc,
  getMedalOriginLabel,
} from '../data/tacticalMedals';
import { UserMedalRecord } from '../services/tacticalMedalsService';
import { TacticalMedalArtwork } from './TacticalMedalArtwork';

interface TacticalMedalViewerModalProps {
  medal: TacticalMedal;
  record?: UserMedalRecord | null;
  ownerName: string;
  isOwnProfile: boolean;
  isFounderViewer: boolean;
  canUnlockByMerit?: boolean;
  currentUserLinkCoins?: number;
  busy?: boolean;
  feedback?: { ok: boolean; message: string } | null;
  onUnlockMerit?: () => void;
  onPurchaseForSelf?: () => void;
  onFounderGrant?: () => void;
  onClose: () => void;
}

export const TacticalMedalViewerModal: React.FC<TacticalMedalViewerModalProps> = ({
  medal,
  record = null,
  ownerName,
  isOwnProfile,
  isFounderViewer,
  canUnlockByMerit = false,
  currentUserLinkCoins = 0,
  busy = false,
  feedback = null,
  onUnlockMerit,
  onPurchaseForSelf,
  onFounderGrant,
  onClose,
}) => {
  const isUnlocked = Boolean(record);
  const effectiveCost = getEffectiveMedalPriceLc(medal.priceLc, isFounderViewer);
  const hasEnoughLc = isFounderViewer || currentUserLinkCoins >= effectiveCost;

  const unlockedDateLabel = record?.unlockedAt
    ? new Date(record.unlockedAt).toLocaleString('es-ES', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tactical-medal-viewer-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#111419] border border-[#2C3340] rounded-3xl p-5 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto shadow-[0_0_40px_rgba(0,0,0,0.75)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-lg bg-[#1A202B] border border-[#2F394A] text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1]">
              {MEDAL_CATEGORY_LABELS[medal.category]}
            </span>
            {isUnlocked ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-500/45 text-[10px] font-bold text-[#6EE7B7]">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                Desbloqueada
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#1E222A] border border-[#323A48] text-[10px] font-bold text-[#9CA3AF]">
                <Lock className="w-3 h-3" aria-hidden="true" />
                Bloqueada
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar visor de medalla"
            className="min-w-[36px] min-h-[36px] rounded-xl bg-[#1A1F27] hover:bg-[#252C37] text-[#CBD5E1] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Imagen circular destacada */}
        <div className="flex flex-col items-center text-center space-y-3 pt-1">
          <TacticalMedalArtwork medal={medal} size="xl" locked={!isUnlocked} />
          <div className="space-y-1">
            <h2
              id="tactical-medal-viewer-title"
              className="font-display text-2xl font-bold text-[#F1F3F5]"
            >
              {medal.name}
            </h2>
            <p className="text-xs text-[#8B93A1]">
              Perfil público de <strong className="text-[#E5E7EB]">{ownerName}</strong>
            </p>
          </div>
        </div>

        {/* Descripción y tarea de mérito */}
        <div className="p-3.5 rounded-2xl bg-[#0B0E13] border border-[#222731] space-y-2.5 text-xs">
          <p className="text-[#D1D5DB] leading-relaxed">{medal.description}</p>
          <div className="pt-2 border-t border-[#1E242E] flex items-start gap-2">
            <Sparkles
              className="w-3.5 h-3.5 text-[#E2A43B] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-[#9CA3AF] leading-relaxed">
              <strong className="text-[#FDE68A]">Mérito:</strong>{' '}
              {medal.meritRequirement}
            </p>
          </div>
        </div>

        {/* Fecha y origen exacto si está desbloqueada */}
        {isUnlocked && record && (
          <div className="p-3.5 rounded-2xl bg-[#121C18] border border-emerald-500/35 space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <Award
                className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-[11px] text-[#9CA3AF]">Origen de obtención</p>
                <p className="font-bold text-[#6EE7B7]">
                  {getMedalOriginLabel(record.unlockMethod, record.eventLabel)}
                </p>
                {record.eventLabel && (
                  <p className="mt-0.5 text-[11px] text-[#D1D5DB]">
                    Evento: <strong className="text-[#FDE68A]">{record.eventLabel}</strong>
                  </p>
                )}
                {record.grantedByName && (
                  <p className="text-[11px] text-[#9CA3AF]">
                    Otorgada por: <strong className="text-[#F1F3F5]">{record.grantedByName}</strong>
                  </p>
                )}
              </div>
            </div>
            <div className="pt-2 border-t border-emerald-500/20 flex items-center gap-2 text-[11px] text-[#CBD5E1]">
              <Calendar className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
              <span>Obtenida el {unlockedDateLabel}</span>
            </div>
          </div>
        )}

        {/* Política no transferible */}
        <div className="px-3 py-2 rounded-xl bg-[#17130C] border border-[#E2A43B]/35 text-[11px] text-[#FDE68A] flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
          <span>
            Las medallas son únicas de cada perfil y no son transferibles ni reenviables desde vitrina.
          </span>
        </div>

        {feedback && (
          <p
            role="status"
            className={`text-xs px-3 py-2 rounded-xl border ${
              feedback.ok
                ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
                : 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
            }`}
          >
            {feedback.message}
          </p>
        )}

        {/* Acciones en perfil propio si está bloqueada */}
        {isOwnProfile && !isUnlocked && (
          <div className="space-y-2">
            {canUnlockByMerit && onUnlockMerit && (
              <button
                type="button"
                disabled={busy}
                onClick={onUnlockMerit}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#05120A] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>
                  {busy
                    ? 'Desbloqueando...'
                    : 'Desbloquear gratis por mérito'}
                </span>
              </button>
            )}

            {onPurchaseForSelf && (
              <button
                type="button"
                disabled={busy || (!isFounderViewer && !hasEnoughLc)}
                onClick={onPurchaseForSelf}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Coins className="w-4 h-4" aria-hidden="true" />
                <span>
                  {busy
                    ? 'Procesando...'
                    : isFounderViewer
                    ? 'Añadir a mi perfil (0 LC · Fundador)'
                    : `Comprar para mí · ${effectiveCost.toLocaleString('es-ES')} LC`}
                </span>
              </button>
            )}

            {!isFounderViewer && !hasEnoughLc && (
              <p className="text-[11px] text-center text-[#FCA5A5]">
                Te faltan {(effectiveCost - currentUserLinkCoins).toLocaleString('es-ES')} LC para comprarla directamente.
              </p>
            )}
          </div>
        )}

        {/* Acción exclusiva del Fundador en perfil ajeno */}
        {!isOwnProfile && isFounderViewer && !isUnlocked && onFounderGrant && (
          <button
            type="button"
            disabled={busy}
            onClick={onFounderGrant}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Award className="w-4 h-4" aria-hidden="true" />
            <span>
              {busy
                ? 'Otorgando...'
                : `Otorgar a ${ownerName} (0 LC · Fundador)`}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#1C212A] hover:bg-[#262D39] border border-[#2F3746] text-xs font-semibold text-[#E5E7EB] cursor-pointer"
        >
          Cerrar visor
        </button>
      </div>
    </div>
  );
};
