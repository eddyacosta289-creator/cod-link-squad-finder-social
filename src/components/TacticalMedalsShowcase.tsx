import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import {
  TACTICAL_MEDALS_CATALOG,
  TacticalMedal,
} from '../data/tacticalMedals';
import { isStrictFounderAccount, isVipActive } from '../services/sessionService';
import {
  UserMedalRecord,
  fetchTacticalMedalsCatalog,
  fetchUserMedalsPublic,
  grantMedalAsFounder,
  purchaseMedalForSelf,
  unlockMedalByMerit,
} from '../services/tacticalMedalsService';
import { UserProfile } from '../types/codlink';
import { TacticalMedalArtwork } from './TacticalMedalArtwork';
import { TacticalMedalViewerModal } from './TacticalMedalViewerModal';

interface TacticalMedalsShowcaseProps {
  currentUser: UserProfile;
  targetUserId: string;
  targetUserName: string;
  isOwnProfile: boolean;
  /** Datos de mérito opcionales (usados solo en perfil propio para desbloqueo automático/gratis) */
  meritContext?: {
    hasLoadout?: boolean;
    hasVictory?: boolean;
    hasFavoriteWeapons?: boolean;
    leadsSquad?: boolean;
    friendsCount?: number;
    isCreator?: boolean;
    isVip?: boolean;
    role?: string;
    hasMvpVictory?: boolean;
  };
  onOwnLinkCoinsChanged?: (newBalance: number) => void;
}

type MedalFilter = 'all' | 'unlocked' | 'roles' | 'special';

export const TacticalMedalsShowcase: React.FC<TacticalMedalsShowcaseProps> = ({
  currentUser,
  targetUserId,
  targetUserName,
  isOwnProfile,
  meritContext,
  onOwnLinkCoinsChanged,
}) => {
  const [catalog, setCatalog] = useState<TacticalMedal[]>(TACTICAL_MEDALS_CATALOG);
  const [userMedals, setUserMedals] = useState<UserMedalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<MedalFilter>('all');
  const [selectedMedal, setSelectedMedal] = useState<TacticalMedal | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalFeedback, setModalFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const isFounderViewer = isStrictFounderAccount(currentUser);

  const loadMedals = useCallback(async () => {
    setLoading(true);
    try {
      const loadedCatalog = await fetchTacticalMedalsCatalog();
      setCatalog(loadedCatalog);
      const records = await fetchUserMedalsPublic(targetUserId, loadedCatalog);
      setUserMedals(records);
    } finally {
      setLoading(false);
    }
  }, [targetUserId]);

  useEffect(() => {
    loadMedals();
  }, [loadMedals]);

  const unlockedBySlug = useMemo(() => {
    const map = new Map<string, UserMedalRecord>();
    for (const r of userMedals) {
      map.set(r.medalSlug.toLowerCase(), r);
    }
    return map;
  }, [userMedals]);

  const isEligibleForMerit = useCallback(
    (medal: TacticalMedal): boolean => {
      if (!isOwnProfile || !meritContext) return false;
      const role = String(meritContext.role ?? '').trim().toLowerCase();
      switch (medal.slug) {
        case 'armero':
          return Boolean(meritContext.hasLoadout);
        case 'muro-de-victoria':
          return Boolean(meritContext.hasVictory);
        case 'armas-favoritas':
          return Boolean(meritContext.hasFavoriteWeapons);
        case 'lider-de-escuadra':
          return Boolean(meritContext.leadsSquad);
        case 'creadores':
          return Boolean(meritContext.isCreator || isFounderViewer);
        case 'mejor-amigo':
          return (meritContext.friendsCount ?? 0) >= 5;
        case 'vip':
          return isVipActive(
            Boolean(meritContext.isVip),
            currentUser.vipExpiresAt,
            isFounderViewer
          );
        case 'mejor-jugador-mvp':
          return Boolean(meritContext.hasMvpVictory);
        case 'rol-sniper':
          return role.includes('sniper');
        case 'rol-rusher':
          return role.includes('rusher');
        case 'rol-soporte':
          return role.includes('support') || role.includes('soporte');
        case 'rol-asalto-slayer':
          return role.includes('slayer') || role.includes('asalto');
        case 'rol-recon':
          return role.includes('recon');
        default:
          return false;
      }
    },
    [isOwnProfile, meritContext, isFounderViewer, currentUser.vipExpiresAt]
  );

  const visibleCatalog = useMemo(() => {
    switch (filter) {
      case 'unlocked':
        return catalog.filter((m) => unlockedBySlug.has(m.slug.toLowerCase()));
      case 'roles':
        return catalog.filter((m) => m.category === 'rol');
      case 'special':
        return catalog.filter(
          (m) => m.category === 'especial' || m.category === 'evento'
        );
      default:
        return catalog;
    }
  }, [catalog, filter, unlockedBySlug]);

  const unlockedCount = catalog.filter((m) =>
    unlockedBySlug.has(m.slug.toLowerCase())
  ).length;

  const handleUnlockMerit = async () => {
    if (!selectedMedal || busy || !isOwnProfile) return;
    setBusy(true);
    setModalFeedback(null);
    try {
      const res = await unlockMedalByMerit({
        userId: currentUser.id,
        medal: selectedMedal,
        existingMedals: userMedals,
      });
      setModalFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.record) {
        setUserMedals((prev) => [
          res.record!,
          ...prev.filter((r) => r.medalSlug !== res.record!.medalSlug),
        ]);
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePurchaseSelf = async () => {
    if (!selectedMedal || busy || !isOwnProfile) return;
    setBusy(true);
    setModalFeedback(null);
    try {
      const res = await purchaseMedalForSelf({
        profile: currentUser,
        medal: selectedMedal,
        existingMedals: userMedals,
      });
      setModalFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.record) {
        setUserMedals((prev) => [
          res.record!,
          ...prev.filter((r) => r.medalSlug !== res.record!.medalSlug),
        ]);
        if (typeof res.newLinkCoins === 'number') {
          onOwnLinkCoinsChanged?.(res.newLinkCoins);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleFounderGrant = async () => {
    if (!selectedMedal || busy || isOwnProfile || !isFounderViewer) return;
    setBusy(true);
    setModalFeedback(null);
    try {
      const res = await grantMedalAsFounder({
        founderProfile: currentUser,
        recipientId: targetUserId,
        recipientName: targetUserName,
        medal: selectedMedal,
      });
      setModalFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.record) {
        setUserMedals((prev) => [
          res.record!,
          ...prev.filter((r) => r.medalSlug !== res.record!.medalSlug),
        ]);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-[#14171C] border border-[#E2A43B]/30 rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Award className="w-5 h-5 text-[#FBBF24]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold tracking-wide text-[#F1F3F5]">
              Medallas Tácticas (16)
            </h2>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold text-[#6EE7B7]">
              Públicas
            </span>
          </div>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Colección pública de insignias circulares. Se obtienen por mérito, compra propia con LC o premio de evento. No transferibles.
          </p>
        </div>

        <span className="px-2.5 py-1 rounded-lg bg-[#0E1116] border border-[#E2A43B]/35 text-xs font-mono-tabular font-bold text-[#FBBF24] shrink-0">
          {unlockedCount} / {catalog.length}
        </span>
      </div>

      {/* Filtros compactos */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: `Todas (${catalog.length})` },
            { id: 'unlocked', label: `Desbloqueadas (${unlockedCount})` },
            { id: 'roles', label: 'Roles (5)' },
            { id: 'special', label: 'Eventos y Especial' },
          ] as { id: MedalFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[32px] px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
              filter === tab.id
                ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
                : 'bg-[#0E1116] border-[#252B36] text-[#9CA3AF] hover:text-[#F1F3F5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && userMedals.length === 0 ? (
        <p className="text-xs text-[#9CA3AF] py-4 text-center">
          Cargando colección de medallas...
        </p>
      ) : visibleCatalog.length === 0 ? (
        <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
          {filter === 'unlocked'
            ? isOwnProfile
              ? 'Aún no tienes medallas desbloqueadas. Toca cualquier medalla en "Todas" para ver cómo conseguirla gratis por mérito o con LC.'
              : `${targetUserName} todavía no ha desbloqueado medallas.`
            : 'No hay medallas en esta categoría.'}
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {visibleCatalog.map((medal) => {
            const record = unlockedBySlug.get(medal.slug.toLowerCase());
            const unlocked = Boolean(record);
            const meritReady = !unlocked && isEligibleForMerit(medal);
            return (
              <button
                key={medal.slug}
                type="button"
                onClick={() => {
                  setModalFeedback(null);
                  setSelectedMedal(medal);
                }}
                className={`group relative p-2.5 rounded-2xl border flex flex-col items-center text-center cursor-pointer transition-all hover:scale-[1.02] ${
                  unlocked
                    ? 'bg-[#12161E] border-[#E2A43B]/45 hover:border-[#FBBF24]'
                    : meritReady
                    ? 'bg-[#101C16] border-emerald-500/50 hover:border-[#34D399]'
                    : 'bg-[#0D1014] border-[#222731] hover:border-[#3A4354]'
                }`}
              >
                {meritReady && (
                  <span
                    className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-emerald-500 text-[#05120A] flex items-center justify-center"
                    title="Lista para desbloquear gratis por mérito"
                  >
                    <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                  </span>
                )}
                {unlocked && (
                  <span
                    className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/50 text-[#6EE7B7] flex items-center justify-center"
                    title="Desbloqueada"
                  >
                    <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                  </span>
                )}

                <TacticalMedalArtwork
                  medal={medal}
                  size="md"
                  locked={!unlocked}
                />

                <span
                  className={`mt-2 text-[11px] font-semibold leading-tight line-clamp-2 ${
                    unlocked ? 'text-[#F1F3F5]' : 'text-[#9CA3AF]'
                  }`}
                >
                  {medal.shortName}
                </span>

                {!unlocked && isOwnProfile && (
                  <span
                    className={`mt-0.5 text-[10px] font-mono-tabular font-bold ${
                      meritReady ? 'text-[#6EE7B7]' : 'text-[#FBBF24]'
                    }`}
                  >
                    {meritReady
                      ? 'Gratis'
                      : isFounderViewer
                      ? '0 LC'
                      : `${medal.priceLc} LC`}
                  </span>
                )}
                {!unlocked && !isOwnProfile && (
                  <span className="mt-0.5 inline-flex items-center gap-0.5 text-[9px] text-[#6B7280]">
                    <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                    Bloq.
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {selectedMedal && (
        <TacticalMedalViewerModal
          medal={selectedMedal}
          record={unlockedBySlug.get(selectedMedal.slug.toLowerCase()) ?? null}
          ownerName={targetUserName}
          isOwnProfile={isOwnProfile}
          isFounderViewer={isFounderViewer}
          canUnlockByMerit={isEligibleForMerit(selectedMedal)}
          currentUserLinkCoins={currentUser.linkCoins}
          busy={busy}
          feedback={modalFeedback}
          onUnlockMerit={handleUnlockMerit}
          onPurchaseForSelf={handlePurchaseSelf}
          onFounderGrant={handleFounderGrant}
          onClose={() => {
            setSelectedMedal(null);
            setModalFeedback(null);
          }}
        />
      )}
    </section>
  );
};
