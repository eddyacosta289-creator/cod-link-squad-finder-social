import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Crown,
  Eye,
  Gift,
  Lock,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_GIFTS_CATALOG,
  getGiftById,
} from '../data/gifts';
import {
  formatGiftDisplayName,
  getCompleteStorageGiftsCatalog,
} from '../services/giftStorageService';
import { getGiftFinalPrice } from '../services/progressionService';
import { isStrictFounderAccount, isVipActive } from '../services/sessionService';
import {
  GiftItem,
  PrivacyLevel,
  UserGiftRecord,
  UserGiftUnitRecord,
  UserProfile,
} from '../types/codlink';
import { GiftArtwork } from './GiftArtwork';
import { OperatorAvatar } from './OperatorAvatar';
import { BundleVoucherBanner } from './BundleVoucherBanner';
import { GiftPreviewModal } from './GiftPreviewModal';
import {
  getGiftDescription,
  resolveCatalogGift,
} from './ReceivedGiftDetailModal';
import { ActionConfirmModal } from './ActionConfirmModal';
import {
  HISTORY_VISIBILITY_UPDATED_EVENT,
  HiddenHistoryState,
  getHiddenHistoryState,
  hideHistoryItems,
  hydrateHiddenHistoryFromSupabase,
} from '../services/historyVisibilityService';

const COMPLETE_GIFTS_CATALOG: GiftItem[] =
  getCompleteStorageGiftsCatalog(ALL_GIFTS_CATALOG);

function resolveGiftForDisplay(giftId: string): GiftItem | undefined {
  return resolveCatalogGift(giftId) ?? getGiftById(giftId);
}

export type VitrinaTab = 'vitrina' | 'enviados' | 'tacticos' | 'vip';

interface GroupedReceivedGift {
  gift: GiftItem;
  count: number;
  lastDateLabel: string;
}

export function groupReceivedGiftsByGiftId(
  receivedGifts: UserGiftRecord[],
  receivedGiftUnits?: UserGiftUnitRecord[]
): GroupedReceivedGift[] {
  const byId = new Map<string, GroupedReceivedGift>();

  if (Array.isArray(receivedGiftUnits) && receivedGiftUnits.length > 0) {
    for (const unit of receivedGiftUnits) {
      const gift = resolveGiftForDisplay(unit.giftId);
      if (!gift) continue;
      const existing = byId.get(gift.id);
      if (existing) {
        existing.count += 1;
      } else {
        byId.set(gift.id, {
          gift,
          count: 1,
          lastDateLabel: unit.createdAtLabel,
        });
      }
    }
    return Array.from(byId.values());
  }

  for (const rec of receivedGifts) {
    const gift = resolveGiftForDisplay(rec.giftId);
    if (!gift) continue;
    const safeCount = Math.max(1, Math.floor(rec.count || 1));
    const existing = byId.get(gift.id);
    if (existing) {
      existing.count += safeCount;
    } else {
      byId.set(gift.id, {
        gift,
        count: safeCount,
        lastDateLabel: rec.lastDateLabel || 'Reciente',
      });
    }
  }

  return Array.from(byId.values());
}

interface GiftUnitsDetailModalProps {
  gift: GiftItem;
  totalCount: number;
  units: UserGiftUnitRecord[];
  ownerAvatarUrl: string;
  ownerUserId?: string;
  onClose: () => void;
}

export const GiftUnitsDetailModal: React.FC<GiftUnitsDetailModalProps> = ({
  gift,
  totalCount,
  units,
  ownerAvatarUrl,
  ownerUserId,
  onClose,
}) => {
  const [hiddenHistory, setHiddenHistory] = useState<HiddenHistoryState>(() =>
    getHiddenHistoryState(ownerUserId || '')
  );
  const [confirmHideIds, setConfirmHideIds] = useState<{
    ids: string[];
    title: string;
    itemName: string;
  } | null>(null);
  const [hidingBusy, setHidingBusy] = useState(false);

  useEffect(() => {
    if (!ownerUserId) return;
    setHiddenHistory(getHiddenHistoryState(ownerUserId));
    let cancelled = false;
    hydrateHiddenHistoryFromSupabase(ownerUserId)
      .then((fresh) => {
        if (!cancelled) setHiddenHistory(fresh);
      })
      .catch(() => {});
    const onUpdated = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ userId?: string; state?: HiddenHistoryState }>
      ).detail;
      if (detail?.userId === ownerUserId && detail.state) {
        setHiddenHistory(detail.state);
      } else {
        setHiddenHistory(getHiddenHistoryState(ownerUserId));
      }
    };
    window.addEventListener(HISTORY_VISIBILITY_UPDATED_EVENT, onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(HISTORY_VISIBILITY_UPDATED_EVENT, onUpdated);
    };
  }, [ownerUserId]);

  const matchingUnits = useMemo(
    () => units.filter((u) => u.giftId === gift.id),
    [units, gift.id]
  );

  const visibleUnits = useMemo(() => {
    const hiddenSet = new Set(hiddenHistory.receivedGiftIds);
    return matchingUnits.filter((u) => !hiddenSet.has(u.id));
  }, [matchingUnits, hiddenHistory.receivedGiftIds]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gift-units-detail-title"
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-[#14171C] border-t sm:border border-[#E2A43B]/45 rounded-t-3xl sm:rounded-2xl max-h-[88dvh] flex flex-col overflow-hidden shadow-[0_0_32px_rgba(226,164,59,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-[#222731]">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <GiftArtwork gift={gift} size="md" />
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#E2A43B]">
                  <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Historial privado (Solo tú puedes verlo)</span>
                </div>
                <h3
                  id="gift-units-detail-title"
                  className="text-base sm:text-lg font-bold text-[#F1F3F5] leading-tight break-words"
                >
                  {formatGiftDisplayName(gift.name)}
                </h3>
                <p className="text-xs font-mono-tabular text-[#4ADE80] font-semibold">
                  Total en tu Vitrina: x{Math.max(totalCount, matchingUnits.length)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalle de unidades"
              className="w-9 h-9 rounded-xl bg-[#1C212A] text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span
              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wide ${
                gift.isVipExclusive || gift.tier === 'vip'
                  ? 'bg-[#F97316]/20 border-[#F97316]/55 text-[#FACC15]'
                  : 'bg-[#2563EB]/20 border-[#3B82F6]/50 text-[#93C5FD]'
              }`}
            >
              {gift.isVipExclusive || gift.tier === 'vip'
                ? 'VIP Premium'
                : 'Táctico'}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#181C24] border border-[#2C3545] text-[10px] font-mono-tabular font-bold text-[#F5C451]">
              {gift.coinCost === 0 && !gift.isVipExclusive
                ? 'GRATIS (0 LC)'
                : `Valor ref. ${gift.coinCost.toLocaleString('es-ES')} LC`}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-2.5 flex-1">
          <div className="mx-auto w-28 h-28 rounded-2xl bg-[#0B0D12] border border-[#E2A43B]/30 flex items-center justify-center p-2">
            <GiftArtwork
              gift={gift}
              size="xl"
              hideVipBadge
              className="w-full h-full object-contain"
            />
          </div>
          <p className="text-xs text-[#D1D5DB] leading-relaxed p-3 rounded-xl bg-[#0F1216] border border-[#222731]">
            {getGiftDescription(gift)}
          </p>
          {matchingUnits.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] text-xs text-[#9CA3AF]">
              Tienes <strong className="text-[#F1F3F5]">x{totalCount}</strong>{' '}
              unidades de este regalo en tu vitrina. Los nuevos regalos y compras propios mostrarán aquí cada remitente y fecha exacta.
            </div>
          ) : visibleUnits.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] text-xs text-[#9CA3AF]">
              Ocultaste los registros visibles del historial de este regalo. Tu Vitrina sigue conservando intactas tus{' '}
              <strong className="text-[#4ADE80]">
                x{Math.max(totalCount, matchingUnits.length)}
              </strong>{' '}
              unidades.
            </div>
          ) : (
            <div className="space-y-2">
              {ownerUserId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                    Historial recibido ({visibleUnits.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmHideIds({
                        ids: visibleUnits.map((u) => u.id),
                        title: 'Limpiar historial visible',
                        itemName: `${visibleUnits.length} registro${
                          visibleUnits.length === 1 ? '' : 's'
                        } de ${formatGiftDisplayName(gift.name)}`,
                      })
                    }
                    className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#161A22] hover:bg-[#23181A] border border-[#2A313E] hover:border-[#EF4444]/45 text-[10px] font-semibold text-[#9CA3AF] hover:text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Limpiar historial visible</span>
                  </button>
                </div>
              )}
              {visibleUnits.map((unit, index) => (
                <div
                  key={unit.id}
                  className="p-3 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <OperatorAvatar
                      src={
                        unit.isSelfPurchase
                          ? ownerAvatarUrl
                          : unit.senderAvatar || ownerAvatarUrl
                      }
                      alt={unit.senderTag}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-xs font-semibold truncate ${
                            unit.isSelfPurchase
                              ? 'text-[#4ADE80]'
                              : 'text-[#F1F3F5]'
                          }`}
                        >
                          {unit.isSelfPurchase ? 'Compra propia' : unit.senderTag}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#181D26] border border-[#28303E] text-[10px] font-mono-tabular text-[#9CA3AF]">
                          #{visibleUnits.length - index}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#8B93A1] flex items-center gap-1">
                        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{unit.createdAtLabel}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                        unit.coinsSpent > 0 ? 'text-[#E2A43B]' : 'text-[#6EE7B7]'
                      }`}
                    >
                      {unit.coinsSpent > 0
                        ? `${unit.coinsSpent.toLocaleString('es-ES')} LC`
                        : 'Gratis'}
                    </span>
                    {ownerUserId && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmHideIds({
                            ids: [unit.id],
                            title: 'Eliminar del historial',
                            itemName: `${formatGiftDisplayName(gift.name)} · ${
                              unit.isSelfPurchase ? 'Compra propia' : unit.senderTag
                            }`,
                          })
                        }
                        aria-label="Eliminar del historial"
                        title="Eliminar del historial"
                        className="w-7 h-7 rounded-lg bg-[#161A22] hover:bg-[#2A181B] border border-[#242A34] hover:border-[#EF4444]/45 text-[#6B7280] hover:text-[#FCA5A5] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#222731] bg-[#101318] flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-[11px] text-[#9CA3AF] leading-snug inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
            <span>
              Solo exhibición: los regalos de tu vitrina no se pueden reenviar ni regalar.
            </span>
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

      <ActionConfirmModal
        open={Boolean(confirmHideIds && ownerUserId)}
        title={confirmHideIds?.title || 'Eliminar del historial'}
        itemName={confirmHideIds?.itemName || ''}
        description="Solo se ocultará de tu historial visual en todos tus dispositivos."
        costLabel="0 LC (sin cambios)"
        isFreeFounder
        warningText="No elimina el regalo de tu Vitrina ni afecta tu contador de exhibición, saldo de LC, medallas o la auditoría del Fundador."
        confirmLabel="Ocultar del historial"
        cancelLabel="Cancelar"
        busy={hidingBusy}
        busyLabel="Ocultando..."
        accent="amber"
        onCancel={() => {
          if (!hidingBusy) setConfirmHideIds(null);
        }}
        onConfirm={async () => {
          if (!confirmHideIds || !ownerUserId) return;
          setHidingBusy(true);
          try {
            const next = await hideHistoryItems(
              ownerUserId,
              'receivedGiftIds',
              confirmHideIds.ids
            );
            setHiddenHistory(next);
            setConfirmHideIds(null);
          } finally {
            setHidingBusy(false);
          }
        }}
      />
    </div>
  );
};

interface VitrinaCompletaModalProps {
  profile: UserProfile;
  initialTab?: VitrinaTab;
  onUpdateGiftsPrivacy: (level: PrivacyLevel) => void;
  onOpenSendGift: (giftId?: string, mode?: 'self' | 'other') => void;
  onOpenEconomy: (focus?: 'coins' | 'vip') => void;
  onBundleGiftRedeemed?: (payload: {
    gift: GiftItem;
    unit: UserGiftUnitRecord;
  }) => void;
  onClose: () => void;
}

const PRIVACY_OPTIONS: { id: PrivacyLevel; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'amigos', label: 'Solo amigos' },
  { id: 'solo_yo', label: 'Solo yo' },
];

export const VitrinaCompletaModal: React.FC<VitrinaCompletaModalProps> = ({
  profile,
  initialTab = 'vitrina',
  onUpdateGiftsPrivacy,
  onOpenSendGift,
  onOpenEconomy: _onOpenEconomy,
  onBundleGiftRedeemed,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<VitrinaTab>(initialTab);
  const [selectedDetailGift, setSelectedDetailGift] = useState<{
    gift: GiftItem;
    count: number;
  } | null>(null);
  const [previewCatalogGift, setPreviewCatalogGift] = useState<GiftItem | null>(
    null
  );

  const isFounder = isStrictFounderAccount(profile);
  const effectiveVip = isVipActive(
    profile.isVip,
    profile.vipExpiresAt,
    isFounder
  );
  const tacticalCatalog = useMemo(
    () =>
      COMPLETE_GIFTS_CATALOG.filter(
        (g) => !g.isVipExclusive && g.tier !== 'vip'
      ),
    []
  );
  const vipCatalog = useMemo(
    () =>
      COMPLETE_GIFTS_CATALOG.filter(
        (g) => Boolean(g.isVipExclusive) || g.tier === 'vip'
      ),
    []
  );

  const groupedReceived = useMemo(
    () =>
      groupReceivedGiftsByGiftId(
        profile.receivedGifts,
        profile.receivedGiftUnits
      ),
    [profile.receivedGifts, profile.receivedGiftUnits]
  );

  const totalReceivedUnits = useMemo(
    () => groupedReceived.reduce((sum, item) => sum + item.count, 0),
    [groupedReceived]
  );

  const totalSentUnits = useMemo(
    () => profile.sentGifts.reduce((sum, item) => sum + item.count, 0),
    [profile.sentGifts]
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vitrina-completa-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-4xl bg-[#14171C] border-t sm:border border-[#2C3342] rounded-t-3xl sm:rounded-2xl max-h-[94dvh] flex flex-col overflow-hidden">
        {/* Header de Sala de Trofeos */}
        <div className="p-4 sm:p-6 pb-3 border-b border-[#222731] bg-gradient-to-r from-[#181510] via-[#14171C] to-[#11151B]">
          <div className="w-10 h-1 bg-[#2E3543] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E2A43B]">
                <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Sala de Trofeos · Mi Refugio</span>
              </div>
              <h2
                id="vitrina-completa-title"
                className="mt-1 font-display text-2xl font-bold text-[#F1F3F5] leading-tight"
              >
                Vitrina Completa de {profile.gamerTag}
              </h2>
              <p className="mt-1 text-xs text-[#9CA3AF]">
                Los regalos en tu vitrina son <strong className="text-[#F1F3F5]">solo de exhibición</strong> (no se pueden reenviar ni regalar). Toca cualquier insignia o contador (<strong className="text-[#4ADE80]">x1, x2, x3...</strong>) para ver su historial privado.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Vitrina Completa"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#1C212A] text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Barra rápida: acciones + privacidad inline */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSendGift(undefined, 'self');
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#16271D] hover:bg-[#1E3528] border border-[#22C55E]/45 text-[#6EE7B7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Comprar para mí</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSendGift(undefined, 'other');
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Enviar regalo</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9CA3AF]">
                <Eye className="w-3.5 h-3.5 text-[#E2A43B]" aria-hidden="true" />
                <span>Quién ve mi vitrina:</span>
              </span>
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#0D1014] border border-[#232934]">
                {PRIVACY_OPTIONS.map((opt) => {
                  const active = profile.privacy.gifts === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateGiftsPrivacy(opt.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E2A43B] text-[#0B0D10]'
                          : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pestañas superiores de filtro */}
          <div className="mt-3 flex items-center gap-1.5 p-1 rounded-xl bg-[#0D1014] border border-[#222731] overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'vitrina', label: `Mi Vitrina (${totalReceivedUnits})` },
                { id: 'enviados', label: `Enviados (${totalSentUnits})` },
                { id: 'tacticos', label: `Regalos Tácticos (${tacticalCatalog.length})` },
                { id: 'vip', label: `Regalos VIP Premium (${vipCatalog.length})` },
              ] as { id: VitrinaTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                  activeTab === t.id
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                {t.id === 'vip' && (
                  <Crown className="w-3.5 h-3.5 text-[#FACC15]" />
                )}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Contenido Sala de Trofeos */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          <BundleVoucherBanner
            profile={profile}
            compact
            onGiftRedeemed={({ gift, unit }) =>
              onBundleGiftRedeemed?.({ gift, unit })
            }
          />
          {activeTab === 'vitrina' && (
            <>
              {groupedReceived.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#0F1216] border border-[#222731] text-center space-y-3">
                  <Gift
                    className="w-8 h-8 text-[#E2A43B] mx-auto"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#F1F3F5]">
                      Tu Vitrina aún está vacía
                    </p>
                    <p className="text-xs text-[#9CA3AF] max-w-md mx-auto">
                      Compra insignias para exhibirlas en tu perfil o recibe regalos de otros operadores en COD LINK.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSendGift(undefined, 'self');
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Comprar mi primer trofeo</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {groupedReceived.map(({ gift, count, lastDateLabel }) => (
                    <button
                      key={gift.id}
                      type="button"
                      onClick={() => setSelectedDetailGift({ gift, count })}
                      className={`group relative p-3.5 rounded-2xl border flex flex-col items-center text-center transition-colors cursor-pointer ${
                        gift.isVipExclusive
                          ? 'bg-gradient-to-b from-[#1D150E] to-[#121419] border-[#E2A43B]/45 hover:border-[#FACC15]'
                          : 'bg-[#0F1216] border-[#242A36] hover:border-[#3B82F6]/65'
                      }`}
                    >
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-lg bg-[#12261C] border border-[#22C55E]/55 text-xs font-mono-tabular font-bold text-[#4ADE80]">
                        x{count}
                      </span>
                      <GiftArtwork gift={gift} size="xl" />
                      <p className="mt-3 w-full text-xs sm:text-sm font-bold text-[#F1F3F5] leading-snug break-words">
                        {formatGiftDisplayName(gift.name)}
                      </p>
                      <p className="mt-1 text-[11px] text-[#9CA3AF]">
                        Último: {lastDateLabel}
                      </p>
                      <span className="mt-1.5 text-[10px] font-semibold text-[#9CA3AF]">
                        Solo exhibición
                      </span>
                      <span className="mt-1 text-[11px] font-semibold text-[#60A5FA] group-hover:underline inline-flex items-center gap-1">
                        <Users className="w-3 h-3" aria-hidden="true" />
                        <span>Ver detalle (x{count})</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'enviados' && (
            <>
              {profile.sentGifts.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#0F1216] border border-[#222731] text-center space-y-2">
                  <p className="text-sm font-semibold text-[#F1F3F5]">
                    Aún no has enviado regalos a otros operadores
                  </p>
                  <p className="text-xs text-[#9CA3AF]">
                    Puedes enviar Puños de Alianza GRATIS o regalos con Link Coins a cualquier jugador.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {profile.sentGifts.map((rec, idx) => {
                    const gift = resolveGiftForDisplay(rec.giftId);
                    if (!gift) return null;
                    return (
                      <button
                        key={`${rec.giftId}-${rec.fromOrToTag}-${idx}`}
                        type="button"
                        onClick={() => setPreviewCatalogGift(gift)}
                        className="relative p-3.5 rounded-2xl bg-[#0F1216] hover:bg-[#161D29] border border-[#242A36] hover:border-[#3B82F6]/65 flex flex-col items-center text-center cursor-pointer transition-colors"
                      >
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-lg bg-[#162133] border border-[#3B82F6]/50 text-xs font-mono-tabular font-bold text-[#60A5FA]">
                          x{rec.count}
                        </span>
                        <GiftArtwork gift={gift} size="xl" />
                        <p className="mt-3 w-full text-xs sm:text-sm font-bold text-[#F1F3F5] leading-snug break-words">
                          {formatGiftDisplayName(gift.name)}
                        </p>
                        <p className="mt-1 text-[11px] text-[#9CA3AF] break-words">
                          Para {rec.fromOrToTag} · {rec.lastDateLabel}
                        </p>
                        <span className="mt-1 text-[10px] font-semibold text-[#60A5FA]">
                          Ver especificaciones
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {activeTab === 'tacticos' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {tacticalCatalog.map((gift) => {
                const isFreeGift = gift.coinCost === 0;
                return (
                  <div
                    key={gift.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setPreviewCatalogGift(gift)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPreviewCatalogGift(gift);
                      }
                    }}
                    className={`relative p-3.5 rounded-2xl border flex flex-col items-center text-center cursor-pointer transition-colors ${
                      isFreeGift
                        ? 'bg-[#0F1E16] border-[#22C55E]/50 hover:border-[#22C55E]'
                        : 'bg-[#0F1216] border-[#222731] hover:border-[#3B82F6]/65'
                    }`}
                  >
                    {isFreeGift && (
                      <span className="absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded bg-[#22C55E]/20 border border-[#22C55E]/55 text-[9px] font-bold text-[#4ADE80]">
                        GRATIS
                      </span>
                    )}
                    <GiftArtwork gift={gift} size="xl" />
                    <p className="mt-3 w-full text-xs sm:text-sm font-bold text-[#F1F3F5] leading-snug break-words">
                      {formatGiftDisplayName(gift.name)}
                    </p>
                    <p
                      className={`mt-1 text-xs font-mono-tabular font-bold ${
                        isFreeGift ? 'text-[#4ADE80]' : 'text-[#FACC15]'
                      }`}
                    >
                      {isFreeGift
                        ? 'GRATIS (0 LC)'
                        : `${gift.coinCost.toLocaleString('es-ES')} LC`}
                    </p>
                    {isFounder && !isFreeGift && (
                      <span className="mt-1 px-1.5 py-0.5 rounded bg-[#FACC15]/15 border border-[#FACC15]/45 text-[10px] font-semibold text-[#FACC15]">
                        Libre (Fundador)
                      </span>
                    )}
                    <div className="mt-2.5 w-full grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onClose();
                          onOpenSendGift(gift.id, 'self');
                        }}
                        className="min-h-[32px] px-2 py-1 rounded-lg bg-[#16271D] hover:bg-[#1E3528] border border-[#22C55E]/40 text-[#6EE7B7] text-[11px] font-semibold cursor-pointer"
                      >
                        Para mí
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onClose();
                          onOpenSendGift(gift.id, 'other');
                        }}
                        className="min-h-[32px] px-2 py-1 rounded-lg bg-[#1A2433] hover:bg-[#223045] border border-[#3B82F6]/45 text-[#93C5FD] text-[11px] font-semibold cursor-pointer"
                      >
                        Regalar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'vip' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#1A130D] border border-[#F97316]/40 text-xs text-[#FDBA74] flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
                <span>
                  {effectiveVip && !isFounder
                    ? `Tienes -20% VIP automático activo en los ${vipCatalog.length} Regalos VIP Premium.`
                    : `Todos los usuarios pueden comprar y enviar los ${vipCatalog.length} Regalos VIP Premium pagando su precio en Link Coins.`}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {vipCatalog.map((gift) => {
                  const finalPrice = getGiftFinalPrice(
                    gift.coinCost,
                    'vip',
                    effectiveVip,
                    isFounder
                  );
                  const hasVipDiscount =
                    !isFounder && effectiveVip && finalPrice < gift.coinCost;
                  return (
                    <div
                      key={gift.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setPreviewCatalogGift(gift)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setPreviewCatalogGift(gift);
                        }
                      }}
                      className="relative p-3.5 rounded-2xl border flex flex-col items-center text-center bg-gradient-to-b from-[#1D150E] to-[#131419] border-[#F97316]/45 hover:border-[#FACC15] cursor-pointer transition-colors"
                    >
                      {hasVipDiscount && (
                        <span className="absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded bg-[#FACC15]/20 border border-[#FACC15]/60 text-[9px] font-bold text-[#FACC15] leading-none">
                          -20% VIP
                        </span>
                      )}
                      <GiftArtwork gift={gift} size="xl" />
                      <p className="mt-3 w-full text-xs sm:text-sm font-bold text-[#F1F3F5] leading-snug break-words">
                        {formatGiftDisplayName(gift.name)}
                      </p>
                      {hasVipDiscount ? (
                        <div className="mt-1 flex items-center justify-center gap-1.5 flex-wrap font-mono-tabular">
                          <span className="text-[11px] text-[#9CA3AF] line-through">
                            {gift.coinCost.toLocaleString('es-ES')}
                          </span>
                          <span className="text-xs font-bold text-[#FACC15]">
                            {finalPrice.toLocaleString('es-ES')} LC
                          </span>
                        </div>
                      ) : (
                        <p className="mt-1 text-xs font-mono-tabular font-bold text-[#FACC15]">
                          {finalPrice.toLocaleString('es-ES')} LC
                        </p>
                      )}
                      {isFounder && (
                        <span className="mt-1 px-1.5 py-0.5 rounded bg-[#FACC15]/15 border border-[#FACC15]/45 text-[10px] font-semibold text-[#FACC15]">
                          Libre (Fundador)
                        </span>
                      )}
                      <div className="mt-2.5 w-full grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onClose();
                            onOpenSendGift(gift.id, 'self');
                          }}
                          className="min-h-[32px] px-2 py-1 rounded-lg bg-[#16271D] hover:bg-[#1E3528] border border-[#22C55E]/40 text-[#6EE7B7] text-[11px] font-semibold cursor-pointer"
                        >
                          Para mí
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onClose();
                            onOpenSendGift(gift.id, 'other');
                          }}
                          className="min-h-[32px] px-2 py-1 rounded-lg bg-[#2A1D11] hover:bg-[#3A2816] border border-[#F97316]/50 text-[#FDBA74] text-[11px] font-semibold cursor-pointer"
                        >
                          Regalar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {selectedDetailGift && (
        <GiftUnitsDetailModal
          gift={selectedDetailGift.gift}
          totalCount={selectedDetailGift.count}
          units={profile.receivedGiftUnits ?? []}
          ownerAvatarUrl={profile.avatarUrl}
          ownerUserId={profile.id}
          onClose={() => setSelectedDetailGift(null)}
        />
      )}

      {previewCatalogGift && (
        <GiftPreviewModal
          gift={previewCatalogGift}
          profile={profile}
          initialMode="other"
          onSendToRecipient={(_recipient, gift) => {
            setPreviewCatalogGift(null);
            onClose();
            onOpenSendGift(gift.id, 'other');
          }}
          onSaveToMyVitrina={(gift) => {
            setPreviewCatalogGift(null);
            onClose();
            onOpenSendGift(gift.id, 'self');
          }}
          onVoucherRedeemed={({ gift, unit }) => {
            onBundleGiftRedeemed?.({ gift, unit });
          }}
          onOpenVitrina={() => {
            setPreviewCatalogGift(null);
            setActiveTab('vitrina');
          }}
          onOpenEconomy={(focus) => {
            setPreviewCatalogGift(null);
            onClose();
            _onOpenEconomy(focus);
          }}
          onClose={() => setPreviewCatalogGift(null)}
        />
      )}
    </div>
  );
};
