import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Coins, RefreshCw, Save, Trophy } from 'lucide-react';
import {
  EventPackageTier,
  fetchEventPackageTiers,
  formatUsdPrice,
  updateEventPackageTierAsFounder,
} from '../services/eventPackageTiersService';
import { UserProfile } from '../types/codlink';

interface FounderEventPackageTiersCardProps {
  founderProfile: UserProfile;
}

interface TierDraft {
  priceUsd: string;
  maxPlayers: string;
  includedMedals: string;
  playersLabel: string;
  isActive: boolean;
}

export const FounderEventPackageTiersCard: React.FC<
  FounderEventPackageTiersCardProps
> = ({ founderProfile }) => {
  const [tiers, setTiers] = useState<EventPackageTier[]>([]);
  const [drafts, setDrafts] = useState<Record<string, TierDraft>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const loadTiers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchEventPackageTiers(true);
      setTiers(list);
      const nextDrafts: Record<string, TierDraft> = {};
      for (const t of list) {
        nextDrafts[t.tierKey] = {
          priceUsd: t.priceUsd.toFixed(2),
          maxPlayers: String(t.maxPlayers),
          includedMedals: String(t.includedMedals),
          playersLabel: t.playersLabel,
          isActive: t.isActive,
        };
      }
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTiers();
  }, [loadTiers]);

  const updateDraftField = <K extends keyof TierDraft>(
    tierKey: string,
    field: K,
    value: TierDraft[K]
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [tierKey]: {
        ...prev[tierKey],
        [field]: value,
      },
    }));
  };

  const handleSaveTier = async (tier: EventPackageTier) => {
    const draft = drafts[tier.tierKey];
    if (!draft || savingKey) return;
    setSavingKey(tier.tierKey);
    setFeedback(null);
    try {
      const res = await updateEventPackageTierAsFounder(founderProfile, tier, {
        priceUsd: Number(draft.priceUsd),
        maxPlayers: Number(draft.maxPlayers),
        includedMedals: Number(draft.includedMedals),
        playersLabel: draft.playersLabel,
        isActive: draft.isActive,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.tier) {
        setTiers((prev) =>
          prev.map((t) => (t.tierKey === tier.tierKey ? res.tier! : t))
        );
      }
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-[#0E1116] border border-[#E2A43B]/40 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#FDE68A] flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
            <span>Paquetes de Eventos (event_package_tiers)</span>
          </h3>
          <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
            Edita precios en USD, cupos máximos y medallas incluidas para los 3 planes escalonados.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={loadTiers}
          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#1A2029] hover:bg-[#232B37] border border-[#E2A43B]/40 text-[11px] font-semibold text-[#FDE68A] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Recargar</span>
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.ok
              ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
              : 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
          }`}
        >
          {feedback.ok && (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {loading && tiers.length === 0 ? (
        <p className="text-xs text-[#8B93A1]">Cargando paquetes...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {tiers.map((tier) => {
            const draft = drafts[tier.tierKey];
            if (!draft) return null;
            const isSaving = savingKey === tier.tierKey;
            return (
              <div
                key={tier.tierKey}
                className={`p-3 rounded-xl border space-y-2.5 ${
                  draft.isActive
                    ? 'bg-[#14171D] border-[#E2A43B]/35'
                    : 'bg-[#101216] border-[#252A34] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F1F3F5] truncate">
                      {tier.name}
                    </p>
                    <p className="text-[10px] font-mono-tabular text-[#FBBF24]">
                      {formatUsdPrice(Number(draft.priceUsd) || 0)}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#CBD5E1] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={draft.isActive}
                      onChange={(e) =>
                        updateDraftField(
                          tier.tierKey,
                          'isActive',
                          e.target.checked
                        )
                      }
                      className="w-3.5 h-3.5 accent-[#E2A43B] cursor-pointer"
                    />
                    <span>Activo</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div>
                    <label className="block text-[#9CA3AF] mb-0.5">
                      Precio (USD)
                    </label>
                    <div className="relative">
                      <Coins className="w-3 h-3 text-[#FBBF24] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={draft.priceUsd}
                        onChange={(e) =>
                          updateDraftField(
                            tier.tierKey,
                            'priceUsd',
                            e.target.value
                          )
                        }
                        className="w-full min-h-[32px] pl-6 pr-2 py-1 rounded-lg bg-[#0B0D10] border border-[#2C3442] text-xs font-mono-tabular text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[#9CA3AF] mb-0.5">
                      Cupo máx.
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={500}
                      value={draft.maxPlayers}
                      onChange={(e) =>
                        updateDraftField(
                          tier.tierKey,
                          'maxPlayers',
                          e.target.value
                        )
                      }
                      className="w-full min-h-[32px] px-2 py-1 rounded-lg bg-[#0B0D10] border border-[#2C3442] text-xs font-mono-tabular text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div>
                    <label className="block text-[#9CA3AF] mb-0.5">
                      Medallas incl.
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={draft.includedMedals}
                      onChange={(e) =>
                        updateDraftField(
                          tier.tierKey,
                          'includedMedals',
                          e.target.value
                        )
                      }
                      className="w-full min-h-[32px] px-2 py-1 rounded-lg bg-[#0B0D10] border border-[#2C3442] text-xs font-mono-tabular text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#9CA3AF] mb-0.5">
                      Etiqueta cupo
                    </label>
                    <input
                      type="text"
                      maxLength={32}
                      value={draft.playersLabel}
                      onChange={(e) =>
                        updateDraftField(
                          tier.tierKey,
                          'playersLabel',
                          e.target.value
                        )
                      }
                      className="w-full min-h-[32px] px-2 py-1 rounded-lg bg-[#0B0D10] border border-[#2C3442] text-[11px] text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSaveTier(tier)}
                  className="w-full min-h-[34px] px-3 py-1 rounded-lg bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-50 text-[#0B0D10] text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isSaving ? 'Guardando...' : 'Guardar paquete'}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
