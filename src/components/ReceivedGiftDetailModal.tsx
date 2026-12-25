import React, { useEffect, useMemo } from 'react';
import { Clock, Crown, Gift, Lock, User, X } from 'lucide-react';
import { ALL_GIFTS_CATALOG, getGiftById } from '../data/gifts';
import {
  formatGiftDisplayName,
  getCompleteStorageGiftsCatalog,
  resolveExplicitGiftStorageEntry,
} from '../services/giftStorageService';
import { GiftItem, UserGiftUnitRecord } from '../types/codlink';
import { GiftArtwork } from './GiftArtwork';
import { OperatorAvatar } from './OperatorAvatar';

const COMPLETE_STORAGE_GIFTS: GiftItem[] =
  getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG);

/**
 * Resuelve cualquier regalo por ID/código/alias buscando primero en el catálogo
 * completo de Storage (incluyendo gift-t-01..gift-t-20 y VIP) y luego en el catálogo base.
 */
export function resolveCatalogGift(giftId: string | null | undefined): GiftItem | undefined {
  const clean = String(giftId ?? '').trim();
  if (!clean) return undefined;
  const lower = clean.toLowerCase();

  const exact = COMPLETE_STORAGE_GIFTS.find(
    (g) => g.id.toLowerCase() === lower
  );
  if (exact) return exact;

  const explicitEntry = resolveExplicitGiftStorageEntry({ id: clean });
  if (explicitEntry) {
    const byEntry = COMPLETE_STORAGE_GIFTS.find(
      (g) => g.id.toLowerCase() === explicitEntry.id.toLowerCase()
    );
    if (byEntry) return byEntry;
  }

  return (
    COMPLETE_STORAGE_GIFTS.find(
      (g) => formatGiftDisplayName(g.name).toLowerCase() === lower
    ) ?? getGiftById(clean)
  );
}

/**
 * Genera una descripción clara y legible para la ficha del regalo sin mostrar códigos crudos.
 */
export function getGiftDescription(gift: GiftItem): string {
  const displayName = formatGiftDisplayName(gift.name);
  if (gift.isVipExclusive || gift.tier === 'vip') {
    return `${displayName} es un regalo VIP Premium exclusivo de colección para exhibir en la vitrina táctica.`;
  }
  if (gift.coinCost === 0) {
    return `${displayName} es un regalo táctico gratuito de la comunidad para apoyar y reconocer a otros operadores.`;
  }
  return `${displayName} es un regalo táctico de colección (${gift.coinCost.toLocaleString(
    'es-ES'
  )} LC) exhibido permanentemente en tu vitrina.`;
}

interface ReceivedGiftDetailModalProps {
  gift: GiftItem;
  count: number;
  senderName?: string | null;
  dateLabel?: string | null;
  units?: UserGiftUnitRecord[];
  ownerAvatarUrl?: string;
  hideSenderInfo?: boolean;
  onClose: () => void;
}

export const ReceivedGiftDetailModal: React.FC<ReceivedGiftDetailModalProps> = ({
  gift,
  count,
  senderName,
  dateLabel,
  units = [],
  ownerAvatarUrl = '',
  hideSenderInfo = false,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const matchingUnits = useMemo(
    () =>
      hideSenderInfo
        ? []
        : units.filter((u) => u.giftId.toLowerCase() === gift.id.toLowerCase()),
    [units, gift.id, hideSenderInfo]
  );

  const cleanSender = !hideSenderInfo ? String(senderName ?? '').trim() : '';
  const hasRealSender =
    Boolean(cleanSender) &&
    cleanSender.toLowerCase() !== 'operador' &&
    cleanSender.toLowerCase() !== 'undefined' &&
    cleanSender.toLowerCase() !== 'null';
  const cleanDate = String(dateLabel ?? '').trim();
  const isVip = Boolean(gift.isVipExclusive) || gift.tier === 'vip';
  const displayName = formatGiftDisplayName(gift.name);
  const displayTotal = Math.max(1, count, matchingUnits.length);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="received-gift-detail-title"
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-md bg-[#14171C] border-t sm:border rounded-t-3xl sm:rounded-2xl max-h-[88dvh] flex flex-col overflow-hidden ${
          isVip
            ? 'border-[#E2A43B]/60 shadow-[0_0_32px_rgba(226,164,59,0.22)]'
            : 'border-[#2D3646] shadow-[0_0_28px_rgba(0,0,0,0.5)]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-[#222731] shrink-0">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                isVip
                  ? 'bg-[#2A2010] border-[#E2A43B]/55 text-[#FDE68A]'
                  : 'bg-[#141E2E] border-[#3B82F6]/45 text-[#93C5FD]'
              }`}
            >
              {isVip ? (
                <Crown className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
              ) : (
                <Gift className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isVip ? 'Regalo VIP Premium' : 'Regalo Táctico'}</span>
            </span>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalle del regalo"
              className="w-9 h-9 rounded-xl bg-[#1C212A] hover:bg-[#262D39] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <div className="flex flex-col items-center text-center">
            <div
              className={`p-4 rounded-2xl border ${
                isVip
                  ? 'bg-gradient-to-b from-[#2A1F0D] to-[#121418] border-[#E2A43B]/45'
                  : 'bg-gradient-to-b from-[#172030] to-[#101318] border-[#2B3547]'
              }`}
            >
              <GiftArtwork gift={gift} size="xl" />
            </div>

            <h3
              id="received-gift-detail-title"
              className="mt-3 font-display text-xl font-bold text-[#F1F3F5] leading-tight"
            >
              {displayName}
            </h3>

            <span className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#12261C] border border-[#22C55E]/50 text-xs font-mono-tabular font-bold text-[#4ADE80]">
              En vitrina: x{displayTotal}
            </span>

            <p className="mt-3 text-xs sm:text-sm text-[#D1D5DB] leading-relaxed">
              {getGiftDescription(gift)}
            </p>
          </div>

          {!hideSenderInfo && (
            <div className="space-y-2">
              {matchingUnits.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                    Registro recibido
                  </p>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {matchingUnits.map((unit) => {
                      const unitSender = String(unit.senderTag ?? '').trim();
                      const showUnitSender =
                        unit.isSelfPurchase ||
                        (Boolean(unitSender) &&
                          unitSender.toLowerCase() !== 'operador');
                      return (
                        <div
                          key={unit.id}
                          className="p-2.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <OperatorAvatar
                              src={
                                unit.isSelfPurchase
                                  ? ownerAvatarUrl
                                  : unit.senderAvatar || ownerAvatarUrl
                              }
                              alt={showUnitSender ? unitSender : displayName}
                              size="xs"
                            />
                            <div className="min-w-0">
                              {showUnitSender && (
                                <p
                                  className={`text-xs font-semibold truncate ${
                                    unit.isSelfPurchase
                                      ? 'text-[#4ADE80]'
                                      : 'text-[#F1F3F5]'
                                  }`}
                                >
                                  {unit.isSelfPurchase
                                    ? 'Compra propia'
                                    : unitSender}
                                </p>
                              )}
                              {unit.createdAtLabel && (
                                <p className="text-[11px] text-[#9CA3AF] flex items-center gap-1">
                                  <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span>{unit.createdAtLabel}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                (hasRealSender || cleanDate) && (
                  <div className="p-3 rounded-xl bg-[#0F1216] border border-[#222731] space-y-1.5 text-xs">
                    {hasRealSender && (
                      <div className="flex items-center gap-2 text-[#E5E7EB]">
                        <User className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
                        <span>
                          Enviado por:{' '}
                          <strong className="text-[#F1F3F5]">{cleanSender}</strong>
                        </span>
                      </div>
                    )}
                    {cleanDate && (
                      <div className="flex items-center gap-2 text-[#9CA3AF]">
                        <Clock className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                        <span>Fecha: {cleanDate}</span>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#222731] bg-[#101318] flex items-center justify-between gap-2.5 shrink-0">
          <p className="text-[11px] text-[#9CA3AF] inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
            <span>Solo exhibición en vitrina</span>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#1F2530] hover:bg-[#2A3240] border border-[#343E4F] text-[#F1F3F5] text-xs font-semibold cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
