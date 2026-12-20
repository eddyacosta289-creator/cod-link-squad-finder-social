import React, { useMemo } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Coins,
  Gift,
  History,
  Lock,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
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
  /** Historial unitario completo (100% público) de todas las copias obtenidas */
  records?: UserMedalRecord[];
  /** Compatibilidad con callers que envían un solo registro */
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

function formatCopyDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Fecha registrada';
  return new Date(ts).toLocaleString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function describeMedalCopy(rec: UserMedalRecord): {
  title: string;
  detail: string | null;
  kind: 'event' | 'gift' | 'purchase' | 'founder' | 'merit';
} {
  const rawEvent = String(rec.eventLabel ?? '').trim();
  const rawGiver = String(rec.grantedByName ?? '').trim();

  if (rec.unlockMethod === 'merit') {
    return {
      title: 'Desbloqueada por mérito',
      detail: rawEvent || 'Requisito táctico completado en COD LINK',
      kind: 'merit',
    };
  }

  if (rec.unlockMethod === 'lc_purchase' || rec.unlockMethod === 'purchase_lc') {
    return {
      title: 'Compra propia con LC',
      detail: 'Adquirida directamente desde el catálogo oficial',
      kind: 'purchase',
    };
  }

  if (
    rec.unlockMethod === 'friend_gift' ||
    (rec.unlockMethod === 'event_grant' && /regalo/i.test(rawEvent))
  ) {
    const matchHandle = rawEvent.match(/\(@?([^)]+)\)/);
    const sender = rawGiver || (matchHandle ? matchHandle[1].trim() : '');
    return {
      title: sender ? `Regalada por @${sender.replace(/^@/, '')}` : 'Regalada por un amigo',
      detail: 'Compra nueva enviada desde el catálogo oficial',
      kind: 'gift',
    };
  }

  if (rec.unlockMethod === 'founder_grant') {
    return {
      title: 'Otorgada por el Fundador',
      detail: rawEvent
        ? `${rawEvent}${rawGiver ? ` · @${rawGiver.replace(/^@/, '')}` : ''}`
        : rawGiver
        ? `Por @${rawGiver.replace(/^@/, '')}`
        : null,
      kind: 'founder',
    };
  }

  // event_grant (premio de evento oficial)
  return {
    title: rawEvent ? `Evento "${rawEvent}"` : 'Premio de evento oficial',
    detail: rawGiver
      ? `Entregada por @${rawGiver.replace(/^@/, '')}`
      : 'Entregada desde lote oficial de creador',
    kind: 'event',
  };
}

export const TacticalMedalViewerModal: React.FC<TacticalMedalViewerModalProps> = ({
  medal,
  records,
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
  const orderedCopies = useMemo(() => {
    const list: UserMedalRecord[] =
      records && records.length > 0
        ? [...records]
        : record
        ? [record]
        : [];
    // Orden cronológico (Copia #1 = la primera obtenida)
    return list.sort((a, b) => Date.parse(a.unlockedAt) - Date.parse(b.unlockedAt));
  }, [records, record]);

  const copyCount = orderedCopies.length;
  const isUnlocked = copyCount > 0;
  const effectiveCost = getEffectiveMedalPriceLc(medal.priceLc, isFounderViewer);
  const hasEnoughLc = isFounderViewer || currentUserLinkCoins >= effectiveCost;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tactical-medal-viewer-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#111419] border border-[#2C3340] rounded-3xl p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto shadow-[0_0_40px_rgba(0,0,0,0.75)]"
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
                {copyCount > 1 ? `Desbloqueada · x${copyCount}` : 'Desbloqueada'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#1E222A] border border-[#323A48] text-[10px] font-bold text-[#9CA3AF]">
                <Lock className="w-3 h-3" aria-hidden="true" />
                Bloqueada
              </span>
            )}
            <span className="px-2 py-0.5 rounded-lg bg-[#16202C] border border-[#38BDF8]/35 text-[10px] font-bold text-[#7DD3FC]">
              100% público
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar visor de medalla"
            className="min-w-[36px] min-h-[36px] rounded-xl bg-[#1A1F27] hover:bg-[#252C37] text-[#CBD5E1] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Imagen circular destacada */}
        <div className="flex flex-col items-center text-center space-y-2.5 pt-1">
          <div className="relative">
            <TacticalMedalArtwork medal={medal} size="xl" locked={!isUnlocked} />
            {copyCount > 1 && (
              <span className="absolute -top-1 -right-2 px-2.5 py-0.5 rounded-lg bg-[#12261C] border border-[#22C55E]/60 text-xs font-mono-tabular font-bold text-[#4ADE80] shadow-md">
                x{copyCount}
              </span>
            )}
          </div>
          <div className="space-y-1">
            <h2
              id="tactical-medal-viewer-title"
              className="font-display text-2xl font-bold text-[#F1F3F5]"
            >
              {medal.name}
            </h2>
            <p className="text-xs text-[#8B93A1]">
              Vitrina pública de <strong className="text-[#E5E7EB]">{ownerName}</strong>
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

        {/* Historial completo y público de CADA copia obtenida */}
        <div className="p-3.5 rounded-2xl bg-[#0D1311] border border-emerald-500/35 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
              <h3 className="text-xs font-bold text-[#F1F3F5]">
                Historial unitario público
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-mono-tabular font-bold text-[#6EE7B7]">
              {copyCount} {copyCount === 1 ? 'copia' : 'copias'}
            </span>
          </div>

          {!isUnlocked ? (
            <p className="text-[11px] text-[#9CA3AF]">
              {ownerName} aún no posee copias de esta medalla.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
              {orderedCopies.map((copy, idx) => {
                const info = describeMedalCopy(copy);
                const originBadge = getMedalOriginLabel(
                  copy.unlockMethod,
                  copy.eventLabel
                );
                const CopyIcon =
                  info.kind === 'event'
                    ? Trophy
                    : info.kind === 'gift'
                    ? Gift
                    : info.kind === 'purchase'
                    ? Coins
                    : info.kind === 'founder'
                    ? Award
                    : User;

                return (
                  <div
                    key={copy.id || `copy-${idx}`}
                    className="p-2.5 rounded-xl bg-[#111917] border border-emerald-500/25 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#FDE68A] text-[11px]">
                        <CopyIcon className="w-3.5 h-3.5 text-[#34D399] shrink-0" aria-hidden="true" />
                        <span>Copia #{idx + 1}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-semibold text-[#A7F3D0]">
                        {originBadge}
                      </span>
                    </div>

                    <p className="text-xs font-semibold text-[#F1F3F5] leading-snug">
                      {info.title}
                    </p>

                    {info.detail && (
                      <p className="text-[11px] text-[#9CA3AF] leading-snug">
                        {info.detail}
                      </p>
                    )}

                    <div className="pt-1 border-t border-emerald-500/15 flex items-center gap-1.5 text-[10px] text-[#CBD5E1]">
                      <Calendar className="w-3 h-3 text-[#6EE7B7] shrink-0" aria-hidden="true" />
                      <span>{formatCopyDate(copy.unlockedAt)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Política no transferible */}
        <div className="px-3 py-2 rounded-xl bg-[#17130C] border border-[#E2A43B]/35 text-[11px] text-[#FDE68A] flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
          <span>
            Las medallas en vitrina no son transferibles ni reenviables; puedes acumular múltiples copias y cada una queda registrada públicamente.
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

        {/* Acciones en perfil propio (permite acumular múltiples copias) */}
        {isOwnProfile && (
          <div className="space-y-2">
            {!isUnlocked && canUnlockByMerit && onUnlockMerit && (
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
                    ? isUnlocked
                      ? 'Añadir otra copia (0 LC · Fundador)'
                      : 'Añadir a mi perfil (0 LC · Fundador)'
                    : isUnlocked
                    ? `Comprar otra copia · ${effectiveCost.toLocaleString('es-ES')} LC`
                    : `Comprar para mí · ${effectiveCost.toLocaleString('es-ES')} LC`}
                </span>
              </button>
            )}

            {!isFounderViewer && !hasEnoughLc && (
              <p className="text-[11px] text-center text-[#FCA5A5]">
                Te faltan {(effectiveCost - currentUserLinkCoins).toLocaleString('es-ES')} LC para comprar otra copia.
              </p>
            )}
          </div>
        )}

        {/* Acción exclusiva del Fundador en perfil ajeno (permite otorgar múltiples copias) */}
        {!isOwnProfile && isFounderViewer && onFounderGrant && (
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
                : isUnlocked
                ? `Otorgar otra copia a ${ownerName} (0 LC · Fundador)`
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
