import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  TacticalMedal,
  getMedalBatchPricing,
} from '../data/tacticalMedals';
import {
  EVENT_PACKAGE_NO_SELF_CREDIT_NOTICE,
  EventPackageTier,
  formatUsdPrice,
  getTierPlayersSummary,
} from '../services/eventPackageTiersService';
import { TacticalMedalArtwork } from './TacticalMedalArtwork';

interface EventPackageTierPickerProps {
  tiers: EventPackageTier[];
  selectedTierKey: string;
  onSelectTier: (tier: EventPackageTier) => void;
  catalog: TacticalMedal[];
  includedAllocations: Record<string, number>;
  onChangeIncludedAllocations: (next: Record<string, number>) => void;
  extraLcAllocations: Record<string, number>;
  onChangeExtraLcAllocations: (next: Record<string, number>) => void;
  isFounder: boolean;
  userLinkCoins: number;
}

export const EventPackageTierPicker: React.FC<EventPackageTierPickerProps> = ({
  tiers,
  selectedTierKey,
  onSelectTier,
  catalog,
  includedAllocations,
  onChangeIncludedAllocations,
  extraLcAllocations,
  onChangeExtraLcAllocations,
  isFounder,
  userLinkCoins,
}) => {
  const [extrasOpen, setExtrasOpen] = useState(false);

  const selectedTier = useMemo(
    () => tiers.find((t) => t.tierKey === selectedTierKey) ?? tiers[0],
    [tiers, selectedTierKey]
  );

  const targetCount = selectedTier?.includedMedals ?? 5;

  const assignedIncluded = useMemo(
    () =>
      Object.values(includedAllocations).reduce(
        (sum, qty) => sum + Math.max(0, Math.floor(Number(qty) || 0)),
        0
      ),
    [includedAllocations]
  );

  const missingIncluded = Math.max(0, targetCount - assignedIncluded);
  const isComplete = assignedIncluded === targetCount;
  const isOver = assignedIncluded > targetCount;

  const extraEntries = useMemo(() => {
    return catalog
      .map((medal) => {
        const qty = Math.max(0, Math.floor(extraLcAllocations[medal.slug] ?? 0));
        if (qty <= 0) return null;
        const qp = getMedalBatchPricing(medal.priceLc, qty, isFounder);
        return {
          medal,
          qty,
          discountedUnitLc: qp.discountedUnitLc,
          totalLc: qp.totalLc,
          baseTotalLc: qp.baseTotalLc,
          savingsLc: qp.savingsLc,
        };
      })
      .filter((e): e is NonNullable<typeof e> => Boolean(e));
  }, [catalog, extraLcAllocations, isFounder]);

  const extraTotalQty = useMemo(
    () => extraEntries.reduce((s, e) => s + e.qty, 0),
    [extraEntries]
  );

  const extraTotalLc = useMemo(
    () => (isFounder ? 0 : extraEntries.reduce((s, e) => s + e.totalLc, 0)),
    [extraEntries, isFounder]
  );

  const extraSavingsLc = useMemo(
    () =>
      isFounder ? 0 : extraEntries.reduce((s, e) => s + e.savingsLc, 0),
    [extraEntries, isFounder]
  );

  const adjustIncluded = (slug: string, delta: number) => {
    const current = Math.max(0, Math.floor(includedAllocations[slug] ?? 0));
    const next = Math.max(0, current + delta);
    if (delta > 0 && assignedIncluded >= targetCount) return;
    const copy = { ...includedAllocations };
    if (next === 0) {
      delete copy[slug];
    } else {
      copy[slug] = next;
    }
    onChangeIncludedAllocations(copy);
  };

  const adjustExtra = (slug: string, delta: number) => {
    const current = Math.max(0, Math.floor(extraLcAllocations[slug] ?? 0));
    const next = Math.max(0, Math.min(25, current + delta));
    const copy = { ...extraLcAllocations };
    if (next === 0) {
      delete copy[slug];
    } else {
      copy[slug] = next;
    }
    onChangeExtraLcAllocations(copy);
  };

  const hasInsufficientLc = !isFounder && extraTotalLc > userLinkCoins;

  return (
    <div className="space-y-4 pt-2 border-t border-[#222B38]">
      {/* 1. Selector de Paquete de Evento (tarjetas oscuro/dorado) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs sm:text-sm font-bold text-[#FDE68A] flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
            <span>1. Elige tu Paquete de Evento *</span>
          </h4>
          {isFounder && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/45 text-[10px] font-bold text-[#6EE7B7]">
              Fundador · Exento ($0 USD / 0 LC)
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {tiers.map((tier) => {
            const active = selectedTier?.tierKey === tier.tierKey;
            const isElite = tier.tierKey === 'elite';
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => onSelectTier(tier)}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-gradient-to-br from-[#231B0E] to-[#12161E] border-[#E2A43B] shadow-[0_0_24px_rgba(226,164,59,0.18)]'
                    : 'bg-[#0F131A] border-[#262E3B] hover:border-[#E2A43B]/45'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs sm:text-sm font-extrabold ${
                        active ? 'text-[#FDE68A]' : 'text-[#F1F3F5]'
                      }`}
                    >
                      {tier.name}
                    </span>
                    {active ? (
                      <CheckCircle2
                        className="w-4 h-4 text-[#FACC15] shrink-0"
                        aria-hidden="true"
                      />
                    ) : isElite ? (
                      <Sparkles
                        className="w-3.5 h-3.5 text-[#E2A43B] shrink-0"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>

                  <p className="text-[11px] text-[#CBD5E1] flex items-center gap-1.5">
                    <Users
                      className="w-3.5 h-3.5 text-[#38BDF8] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{getTierPlayersSummary(tier)}</span>
                  </p>

                  <p className="text-[11px] font-semibold text-[#6EE7B7] flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{tier.includedMedals} medallas incluidas</span>
                  </p>
                </div>

                <div className="pt-2 border-t border-[#232A36] flex items-baseline justify-between gap-2">
                  <span className="text-base font-mono-tabular font-extrabold text-[#FACC15]">
                    {isFounder ? '$0.00 USD' : formatUsdPrice(tier.priceUsd)}
                  </span>
                  {isFounder && (
                    <span className="text-[10px] font-mono-tabular text-[#6B7280] line-through">
                      {formatUsdPrice(tier.priceUsd)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Armador de Lote Mixto para las medallas incluidas en el paquete */}
      {selectedTier && (
        <div className="p-3.5 rounded-2xl bg-[#0A0D12] border border-[#E2A43B]/35 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#F1F3F5]">
                2. Elige tus {targetCount} medallas incluidas ({selectedTier.name})
              </p>
              <p className="text-[11px] text-[#9CA3AF]">
                Selecciona entre las 16 Medallas Tácticas oficiales (cubiertas por tu paquete USD).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono-tabular font-bold ${
                  isOver
                    ? 'bg-[#2B1618] border-[#EF4444]/60 text-[#FCA5A5]'
                    : isComplete
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-[#6EE7B7]'
                    : 'bg-[#211B10] border-[#E2A43B]/50 text-[#FDE68A]'
                }`}
              >
                Asignadas: {assignedIncluded} / {targetCount} • Faltan{' '}
                {missingIncluded}
              </span>
              {assignedIncluded > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeIncludedAllocations({})}
                  className="min-h-[28px] px-2 py-1 rounded-lg bg-[#1A2029] hover:bg-[#232B37] text-[10px] font-semibold text-[#CBD5E1] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Limpiar</span>
                </button>
              )}
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-[#181D26] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                isOver
                  ? 'bg-[#EF4444]'
                  : isComplete
                  ? 'bg-emerald-400'
                  : 'bg-[#E2A43B]'
              }`}
              style={{
                width: `${Math.min(
                  100,
                  Math.round((assignedIncluded / Math.max(1, targetCount)) * 100)
                )}%`,
              }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[340px] overflow-y-auto pr-1">
            {catalog.map((medal) => {
              const qty = Math.max(
                0,
                Math.floor(includedAllocations[medal.slug] ?? 0)
              );
              const canAdd = assignedIncluded < targetCount;
              return (
                <div
                  key={`inc-${medal.slug}`}
                  className={`p-2 rounded-xl border flex flex-col items-center text-center gap-1.5 transition-colors ${
                    qty > 0
                      ? 'bg-[#211A0E] border-[#E2A43B]/70'
                      : 'bg-[#12161E] border-[#252B36]'
                  }`}
                >
                  <TacticalMedalArtwork medal={medal} size="xs" />
                  <p className="text-[11px] font-bold text-[#F1F3F5] leading-tight line-clamp-2 min-h-[28px] flex items-center">
                    {medal.shortName}
                  </p>
                  <div className="w-full flex items-center justify-between gap-1 pt-0.5 mt-auto">
                    <button
                      type="button"
                      disabled={qty <= 0}
                      onClick={() => adjustIncluded(medal.slug, -1)}
                      aria-label={`Quitar 1 ${medal.name} incluida`}
                      className="w-7 h-7 rounded-lg bg-[#1D232E] hover:bg-[#283140] disabled:opacity-35 text-[#F1F3F5] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span
                      className={`text-xs font-mono-tabular font-extrabold ${
                        qty > 0 ? 'text-[#FDE68A]' : 'text-[#6B7280]'
                      }`}
                    >
                      {qty}
                    </span>
                    <button
                      type="button"
                      disabled={!canAdd}
                      onClick={() => adjustIncluded(medal.slug, 1)}
                      aria-label={`Agregar 1 ${medal.name} incluida`}
                      className="w-7 h-7 rounded-lg bg-[#E2A43B]/25 hover:bg-[#E2A43B]/40 disabled:opacity-35 border border-[#E2A43B]/50 text-[#FDE68A] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-2.5 rounded-xl bg-[#1A1309] border border-[#E2A43B]/35 text-[11px] text-[#FDE68A] flex items-start gap-2">
            <ShieldAlert
              className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{EVENT_PACKAGE_NO_SELF_CREDIT_NOTICE}</span>
          </div>
        </div>
      )}

      {/* 3. Acordeón opcional: Medallas Extra con Link Coins (-20%) */}
      <div className="rounded-2xl bg-[#0B0F16] border border-[#A855F7]/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setExtrasOpen((prev) => !prev)}
          className="w-full p-3.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#121622] transition-colors"
        >
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-[#E9D5FF] flex items-center gap-1.5 flex-wrap">
              <Coins className="w-4 h-4 text-[#C084FC] shrink-0" aria-hidden="true" />
              <span>
                ¿Necesitas más medallas? Añade extras con LC (-20% para creadores/VIP)
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
              {extraTotalQty > 0
                ? `${extraTotalQty} extra(s) seleccionadas · ${
                    isFounder
                      ? '0 LC (Fundador)'
                      : `${extraTotalLc.toLocaleString('es-ES')} LC`
                  } (se guardan como lote separado lc_extra)`
                : 'Opcional · Se registran aparte de las medallas incluidas en tu paquete USD.'}
            </p>
          </div>
          {extrasOpen ? (
            <ChevronUp className="w-4 h-4 text-[#C084FC] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#C084FC] shrink-0" />
          )}
        </button>

        {extrasOpen && (
          <div className="p-3.5 pt-1 border-t border-[#222838] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#CBD5E1]">
                Extras seleccionadas:{' '}
                <strong className="text-[#E9D5FF] font-mono-tabular">
                  {extraTotalQty}
                </strong>
                {' · '}
                Total LC:{' '}
                <strong className="text-[#6EE7B7] font-mono-tabular">
                  {isFounder
                    ? '0 LC (Fundador)'
                    : `${extraTotalLc.toLocaleString('es-ES')} LC`}
                </strong>
                {!isFounder && extraSavingsLc > 0 && (
                  <span className="text-[#FBBF24] ml-1.5">
                    (Ahorras {extraSavingsLc.toLocaleString('es-ES')} LC)
                  </span>
                )}
              </span>
              {extraTotalQty > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeExtraLcAllocations({})}
                  className="min-h-[26px] px-2 py-0.5 rounded-md bg-[#1A2029] text-[10px] font-semibold text-[#CBD5E1] cursor-pointer"
                >
                  Quitar extras
                </button>
              )}
            </div>

            {hasInsufficientLc && (
              <p
                role="alert"
                className="p-2.5 rounded-xl bg-[#2B1618] border border-[#7F2932] text-[11px] text-[#FCA5A5]"
              >
                Saldo insuficiente para estas extras. Tienes{' '}
                {userLinkCoins.toLocaleString('es-ES')} LC y necesitas{' '}
                {extraTotalLc.toLocaleString('es-ES')} LC.
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[280px] overflow-y-auto pr-1">
              {catalog.map((medal) => {
                const qty = Math.max(
                  0,
                  Math.floor(extraLcAllocations[medal.slug] ?? 0)
                );
                const qp = getMedalBatchPricing(medal.priceLc, 1, isFounder);
                return (
                  <div
                    key={`ext-${medal.slug}`}
                    className={`p-2 rounded-xl border flex flex-col items-center text-center gap-1 ${
                      qty > 0
                        ? 'bg-[#1D152C] border-[#C084FC]/65'
                        : 'bg-[#12161E] border-[#252B36]'
                    }`}
                  >
                    <TacticalMedalArtwork medal={medal} size="xs" />
                    <p className="text-[10px] font-bold text-[#F1F3F5] leading-tight line-clamp-1">
                      {medal.shortName}
                    </p>
                    <p className="text-[9px] font-mono-tabular text-[#6EE7B7]">
                      {isFounder
                        ? '0 LC c/u'
                        : `${qp.discountedUnitLc.toLocaleString('es-ES')} LC c/u`}
                    </p>
                    <div className="w-full flex items-center justify-between gap-1 pt-0.5 mt-auto">
                      <button
                        type="button"
                        disabled={qty <= 0}
                        onClick={() => adjustExtra(medal.slug, -1)}
                        aria-label={`Quitar 1 ${medal.name} extra LC`}
                        className="w-6 h-6 rounded-md bg-[#1D232E] hover:bg-[#283140] disabled:opacity-35 text-[#F1F3F5] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span
                        className={`text-xs font-mono-tabular font-extrabold ${
                          qty > 0 ? 'text-[#E9D5FF]' : 'text-[#6B7280]'
                        }`}
                      >
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustExtra(medal.slug, 1)}
                        aria-label={`Agregar 1 ${medal.name} extra LC`}
                        className="w-6 h-6 rounded-md bg-[#A855F7]/25 hover:bg-[#A855F7]/40 border border-[#C084FC]/45 text-[#F3E8FF] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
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
  );
};
