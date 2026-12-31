import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Medal,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  TACTICAL_MEDALS_CATALOG,
  TacticalMedal,
} from '../data/tacticalMedals';
import {
  BUNDLE_VOUCHERS_UPDATED_EVENT,
  UserBundleVouchers,
  getUserBundleVouchers,
  redeemBundleMedalVoucher,
  refreshUserBundleVouchersFromSupabase,
} from '../services/bundleFulfillmentService';
import {
  UserMedalRecord,
  fetchTacticalMedalsCatalog,
  fetchUserMedalsPublic,
} from '../services/tacticalMedalsService';
import { useRewardCelebration } from '../context/RewardCelebrationContext';
import { UserProfile } from '../types/codlink';
import { formatSafeModerationError } from '../utils/moderationGuard';
import { ActionConfirmModal } from './ActionConfirmModal';
import { TacticalMedalArtwork } from './TacticalMedalArtwork';
import { MedalsGridSkeleton } from './TacticalSkeletons';

interface BundleMedalRedeemModalProps {
  profile: UserProfile;
  onVouchersChanged?: (vouchers: UserBundleVouchers) => void;
  onMedalRedeemed?: (payload: {
    medal: TacticalMedal;
    record: UserMedalRecord;
    vouchers: UserBundleVouchers;
  }) => void;
  onClose: () => void;
}

type BundleMedalFilter = 'all' | 'roles' | 'special';

function areVouchersEqual(
  a: UserBundleVouchers,
  b: UserBundleVouchers
): boolean {
  return (
    a.userId === b.userId &&
    a.tactical_picks_remaining === b.tactical_picks_remaining &&
    a.vip_picks_remaining === b.vip_picks_remaining &&
    a.medals_picks_remaining === b.medals_picks_remaining &&
    a.vouchers_redeemed === b.vouchers_redeemed
  );
}

export const BundleMedalRedeemModal: React.FC<BundleMedalRedeemModalProps> = ({
  profile,
  onVouchersChanged,
  onMedalRedeemed,
  onClose,
}) => {
  const { enqueueCelebration } = useRewardCelebration();

  const onVouchersChangedRef = useRef(onVouchersChanged);
  onVouchersChangedRef.current = onVouchersChanged;

  const onMedalRedeemedRef = useRef(onMedalRedeemed);
  onMedalRedeemedRef.current = onMedalRedeemed;

  // Guardia para ejecutar la carga inicial exactamente UNA vez por usuario al abrir el modal
  const loadedForUserRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);
  const isSyncingRef = useRef(false);
  const isRedeemingRef = useRef(false);

  const [vouchers, setVouchers] = useState<UserBundleVouchers>(() =>
    getUserBundleVouchers(profile.id)
  );
  const [catalog, setCatalog] = useState<TacticalMedal[]>(TACTICAL_MEDALS_CATALOG);
  const [ownedMedals, setOwnedMedals] = useState<UserMedalRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<BundleMedalFilter>('all');
  const [redeemingSlug, setRedeemingSlug] = useState<string | null>(null);
  const [confirmMedal, setConfirmMedal] = useState<TacticalMedal | null>(null);
  const [redeemedInSession, setRedeemedInSession] = useState(0);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const pendingCount = Math.max(
    0,
    Math.floor(Number(vouchers.medals_picks_remaining) || 0)
  );

  const performInitialLoad = useCallback(
    async (userId: string, forceRetry = false) => {
      if (!userId) return;
      if (!forceRetry && loadedForUserRef.current === userId) return;
      if (isSyncingRef.current) return;

      loadedForUserRef.current = userId;
      isSyncingRef.current = true;
      setLoadError('');
      // Solo mostrar skeleton si aún no hay catálogo en memoria para evitar parpadeos
      if (catalog.length === 0) {
        setLoading(true);
      }

      try {
        const [loadedCatalog, remoteMedals, freshVouchers] = await Promise.all([
          fetchTacticalMedalsCatalog(),
          fetchUserMedalsPublic(userId),
          refreshUserBundleVouchersFromSupabase(userId),
        ]);
        if (!isMountedRef.current) return;

        if (Array.isArray(loadedCatalog) && loadedCatalog.length > 0) {
          setCatalog(loadedCatalog);
        }
        if (Array.isArray(remoteMedals)) {
          setOwnedMedals(remoteMedals);
        }
        setVouchers((prev) => {
          if (areVouchersEqual(prev, freshVouchers)) return prev;
          onVouchersChangedRef.current?.(freshVouchers);
          return freshVouchers;
        });
      } catch (err) {
        if (!isMountedRef.current) return;
        setLoadError(
          formatSafeModerationError(
            err,
            'No se pudieron cargar las medallas disponibles.'
          )
        );
      } finally {
        isSyncingRef.current = false;
        if (isMountedRef.current) {
          setLoading(false);
        }
      }
    },
    // Dependencia estable: solo se dispara al cambiar userId o al reintentar manualmente
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Carga única por userId al abrir el modal (inmune a re-renders del padre o cambios de badge)
  useEffect(() => {
    const userId = profile.id;
    if (!userId || loadedForUserRef.current === userId) return;
    performInitialLoad(userId, false);
  }, [profile.id, performInitialLoad]);

  // Escucha pasiva de cambios externos de vales sin disparar fetch ni loading
  useEffect(() => {
    const userId = profile.id;
    const handleVouchersUpdated = (ev: Event) => {
      if (isSyncingRef.current || isRedeemingRef.current) return;
      const detail = (ev as CustomEvent<UserBundleVouchers>).detail;
      const next =
        detail && detail.userId === userId
          ? detail
          : getUserBundleVouchers(userId);
      setVouchers((prev) => (areVouchersEqual(prev, next) ? prev : next));
    };
    window.addEventListener(BUNDLE_VOUCHERS_UPDATED_EVENT, handleVouchersUpdated);
    return () => {
      window.removeEventListener(
        BUNDLE_VOUCHERS_UPDATED_EVENT,
        handleVouchersUpdated
      );
    };
  }, [profile.id]);

  const ownedCountBySlug = useMemo(() => {
    const map = new Map<string, number>();
    for (const rec of ownedMedals) {
      const key = String(rec.medalSlug ?? '').toLowerCase();
      if (!key) continue;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [ownedMedals]);

  const visibleCatalog = useMemo(() => {
    if (filter === 'roles') {
      return catalog.filter((m) => m.category === 'rol');
    }
    if (filter === 'special') {
      return catalog.filter(
        (m) => m.category === 'evento' || m.category === 'especial'
      );
    }
    return catalog;
  }, [catalog, filter]);

  const handleConfirmRedeem = async () => {
    if (!confirmMedal || isRedeemingRef.current || pendingCount <= 0) return;
    const targetMedal = confirmMedal;
    const previousVouchers = vouchers;
    const previousOwned = ownedMedals;
    const optimisticId = `optimistic-bundle-${targetMedal.id}-${Date.now()}`;
    const optimisticRecord: UserMedalRecord = {
      id: optimisticId,
      userId: profile.id,
      medalId: targetMedal.id,
      medalSlug: targetMedal.slug,
      unlockMethod: 'event_grant',
      unlockedAt: new Date().toISOString(),
      grantedBy: null,
      grantedByName: 'Canje de lote',
      eventLabel: 'Canje de lote (0 LC)',
      coinsPaid: 0,
    };
    const nextOptimisticCount = Math.max(0, pendingCount - 1);
    const optimisticVouchers: UserBundleVouchers = {
      ...previousVouchers,
      medals_picks_remaining: nextOptimisticCount,
      vouchers_redeemed:
        previousVouchers.tactical_picks_remaining === 0 &&
        previousVouchers.vip_picks_remaining === 0 &&
        nextOptimisticCount === 0,
      updatedAt: new Date().toISOString(),
    };

    // Actualización optimista instantánea sin desmontar ni re-animar la grilla
    isRedeemingRef.current = true;
    setConfirmMedal(null);
    setRedeemingSlug(targetMedal.slug);
    setFeedback(null);
    setVouchers(optimisticVouchers);
    setOwnedMedals((prev) => [optimisticRecord, ...prev]);
    onVouchersChangedRef.current?.(optimisticVouchers);

    try {
      const res = await redeemBundleMedalVoucher({
        profile,
        medal: targetMedal,
      });
      if (!isMountedRef.current) return;

      if (res.ok && res.record) {
        const finalRecord = res.record;
        setVouchers((prev) =>
          areVouchersEqual(prev, res.vouchers) ? prev : res.vouchers
        );
        onVouchersChangedRef.current?.(res.vouchers);
        setOwnedMedals((prev) => {
          const withoutOptimistic = prev.filter((r) => r.id !== optimisticId);
          return withoutOptimistic.some((r) => r.id === finalRecord.id)
            ? withoutOptimistic
            : [finalRecord, ...withoutOptimistic];
        });
        setRedeemedInSession((prev) => prev + 1);
        setFeedback({ ok: true, message: res.message });

        const nextOwnedCount =
          (ownedCountBySlug.get(targetMedal.slug.toLowerCase()) ?? 0) + 1;
        enqueueCelebration({
          id: `bundle-medal-${finalRecord.id}`,
          mode: 'medal',
          medal: targetMedal,
          acquisitionType: 'unlocked',
          multiplier: nextOwnedCount,
        });
        onMedalRedeemedRef.current?.({
          medal: targetMedal,
          record: finalRecord,
          vouchers: res.vouchers,
        });
      } else {
        // Revertir actualización optimista si falló
        setVouchers(previousVouchers);
        setOwnedMedals(previousOwned);
        onVouchersChangedRef.current?.(previousVouchers);
        setFeedback({ ok: false, message: res.message });
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setVouchers(previousVouchers);
      setOwnedMedals(previousOwned);
      onVouchersChangedRef.current?.(previousVouchers);
      setFeedback({
        ok: false,
        message: formatSafeModerationError(
          err,
          'No se pudo canjear la medalla. Intenta nuevamente.'
        ),
      });
    } finally {
      isRedeemingRef.current = false;
      if (isMountedRef.current) {
        setRedeemingSlug(null);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Canje de Medallas de Lote"
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4"
      onClick={() => {
        if (!redeemingSlug && !confirmMedal) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-3xl bg-[#0F131A] border-t sm:border border-[#F5C451]/65 rounded-t-3xl sm:rounded-2xl max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_0_45px_rgba(245,196,81,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header dedicado de canje gratuito */}
        <div className="p-4 sm:p-5 border-b border-[#222A38] space-y-3 shrink-0 bg-[#11151D]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Medal className="w-5 h-5 text-[#F5C451] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5]">
                  Canje de Medallas de Lote
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[#22C55E]/20 border border-[#22C55E]/55 text-[10px] font-bold uppercase tracking-wider text-[#6EE7B7]">
                  0 LC · Gratis
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Selecciona tus medallas para exhibirlas en tu vitrina pública sin descontar Link Coins.
              </p>
            </div>
            <button
              type="button"
              disabled={Boolean(redeemingSlug)}
              onClick={onClose}
              aria-label="Cerrar selector de medallas de lote"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1A202B] hover:bg-[#242C3B] text-[#CBD5E1] flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {pendingCount > 0 ? (
            <div
              role="status"
              className="p-3 sm:p-3.5 rounded-xl bg-gradient-to-r from-[#281F0D] via-[#1C160B] to-[#112419] border border-[#F5C451]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Sparkles
                  className="w-5 h-5 text-[#F5C451] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-[#FDE68A]">
                    Canje de lote: elige {pendingCount}{' '}
                    {pendingCount === 1 ? 'medalla gratis' : 'medallas gratis'} (0 LC)
                  </p>
                  <p className="text-[11px] text-[#E5E7EB]/90">
                    Cada canje resta 1 vale del lote correspondiente y actualiza el badge de tu Monedero en tiempo real.
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#22C55E]/20 border border-[#22C55E]/55 text-[11px] font-mono-tabular font-bold text-[#6EE7B7] shrink-0 self-start sm:self-center whitespace-nowrap">
                {pendingCount} pendiente{pendingCount === 1 ? '' : 's'}
              </span>
            </div>
          ) : (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-[#12261C] border border-[#22C55E]/55 flex items-center justify-between gap-3 flex-wrap"
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#A7F3D0]">
                <CheckCircle2
                  className="w-5 h-5 text-[#4ADE80] shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {redeemedInSession > 0
                    ? '¡Canjeaste todas tus medallas de lote gratis (0 LC)! Ya aparecen en tu vitrina.'
                    : 'No tienes vales de medallas pendientes por canjear en este momento.'}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#05120A] text-xs font-bold cursor-pointer"
              >
                Listo
              </button>
            </div>
          )}

          {pendingCount > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: `Todas (${catalog.length})` },
                  { id: 'roles', label: 'Roles' },
                  { id: 'special', label: 'Eventos y Especial' },
                ] as { id: BundleMedalFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[32px] px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    filter === tab.id
                      ? 'bg-[#F5C451] border-[#F5C451] text-[#0B0D10]'
                      : 'bg-[#0A0D12] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {feedback && (
            <div
              role={feedback.ok ? 'status' : 'alert'}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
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
        </div>

        {/* Grid de selección de medallas */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
          {loadError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#2B1618] border border-[#7F2932] flex flex-wrap items-center justify-between gap-2 text-xs text-[#FCA5A5]"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => performInitialLoad(profile.id, true)}
                className="min-h-[30px] px-3 py-1 rounded-lg bg-[#3D1D20] hover:bg-[#4F2428] border border-[#EF4444]/45 text-[11px] font-bold text-[#FECACA] inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Reintentar</span>
              </button>
            </div>
          )}

          {loading && catalog.length === 0 ? (
            <MedalsGridSkeleton count={8} />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3">
              {visibleCatalog.map((medal) => {
                const ownedQty = ownedCountBySlug.get(medal.slug.toLowerCase()) ?? 0;
                const isRedeeming = redeemingSlug === medal.slug;
                const disabled = Boolean(redeemingSlug) || pendingCount <= 0;

                return (
                  <div
                    key={medal.id || medal.slug}
                    className={`relative p-3 rounded-2xl border flex flex-col items-center text-center gap-2 transition-colors ${
                      ownedQty > 0
                        ? 'bg-[#121720] border-[#E2A43B]/45'
                        : 'bg-[#0C1016] border-[#252D3B] hover:border-[#F5C451]/50'
                    }`}
                  >
                    {ownedQty > 0 && (
                      <span
                        className="absolute top-2 right-2 px-1.5 py-0.5 rounded-lg bg-[#12261C] border border-[#22C55E]/55 text-[10px] font-mono-tabular font-bold text-[#4ADE80]"
                        title={`En tu vitrina: x${ownedQty}`}
                      >
                        x{ownedQty}
                      </span>
                    )}

                    <TacticalMedalArtwork medal={medal} size="md" />

                    <div className="min-w-0 w-full space-y-0.5">
                      <p className="text-xs font-bold leading-tight text-[#F1F3F5] line-clamp-2">
                        {medal.shortName}
                      </p>
                      <p className="text-[10px] font-mono-tabular font-bold text-[#4ADE80]">
                        0 LC · Vale de lote
                      </p>
                      {medal.description && (
                        <p className="text-[10px] text-[#8B93A1] leading-snug line-clamp-2 pt-0.5">
                          {medal.description}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => setConfirmMedal(medal)}
                      className="mt-auto w-full min-h-[36px] px-2 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 disabled:cursor-not-allowed text-[#05120A] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {pendingCount > 0 ? (
                        <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <Award className="w-3 h-3 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {isRedeeming
                          ? 'Canjeando...'
                          : pendingCount > 0
                          ? 'Canjear vale (0 LC)'
                          : 'Sin vales'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ActionConfirmModal
        open={Boolean(confirmMedal)}
        title="Canjear medalla de lote (0 LC)"
        itemName={confirmMedal?.name ?? ''}
        recipientName={profile.gamerTag}
        description={`Se restará 1 vale de medalla de tu lote (te quedarán ${Math.max(
          0,
          pendingCount - 1
        )}) y la medalla se agregará a tu vitrina pública SIN descontar Link Coins.`}
        costLabel="0 LC (Vale de lote)"
        badgeLabel="Canje de lote"
        isFreeFounder
        warningText="Las medallas en vitrina no se pueden reenviar ni revender."
        confirmLabel="Canjear vale (0 LC)"
        cancelLabel="Cancelar"
        busy={Boolean(redeemingSlug)}
        busyLabel="Canjeando..."
        accent="emerald"
        onCancel={() => {
          if (!redeemingSlug) setConfirmMedal(null);
        }}
        onConfirm={handleConfirmRedeem}
      />
    </div>
  );
};
