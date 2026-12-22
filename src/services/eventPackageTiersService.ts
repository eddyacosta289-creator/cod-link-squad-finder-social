import { supabase } from '../lib/supabase';
import { isStrictFounderAccount } from './sessionService';
import { UserProfile } from '../types/codlink';

export type EventPackageTierKey = 'basic' | 'intermediate' | 'elite';

export interface EventPackageTier {
  id: string;
  tierKey: EventPackageTierKey;
  name: string;
  playersLabel: string;
  minPlayers: number;
  maxPlayers: number;
  includedMedals: number;
  priceUsd: number;
  isActive: boolean;
  sortOrder: number;
  description?: string;
}

export const EVENT_PACKAGE_NO_SELF_CREDIT_NOTICE =
  'Las medallas de este evento NO se acreditan ni se exhiben en tu perfil/Refugio. Si el evento se pospone o no completa inscripciones, se guardan en tu Bolsa de Eventos para usarlas en un próximo evento.';

export const DEFAULT_EVENT_PACKAGE_TIERS: EventPackageTier[] = [
  {
    id: 'tier-basic',
    tierKey: 'basic',
    name: 'Paquete Básico',
    playersLabel: '10–20 jugadores',
    minPlayers: 10,
    maxPlayers: 20,
    includedMedals: 5,
    priceUsd: 12.5,
    isActive: true,
    sortOrder: 1,
    description: 'Ideal para torneos rápidos o dinámicas de escuadra pequeña.',
  },
  {
    id: 'tier-intermediate',
    tierKey: 'intermediate',
    name: 'Paquete Intermedio',
    playersLabel: '25 jugadores',
    minPlayers: 25,
    maxPlayers: 25,
    includedMedals: 10,
    priceUsd: 15.0,
    isActive: true,
    sortOrder: 2,
    description: 'Equilibrio ideal para copas comunitarias de varios días.',
  },
  {
    id: 'tier-elite',
    tierKey: 'elite',
    name: 'Paquete Élite',
    playersLabel: '30 jugadores',
    minPlayers: 30,
    maxPlayers: 30,
    includedMedals: 15,
    priceUsd: 20.0,
    isActive: true,
    sortOrder: 3,
    description: 'Máxima capacidad competitiva y bolsa amplia de medallas.',
  },
];

const LOCAL_TIERS_CACHE_KEY = 'codlink_event_package_tiers_v1';

function isSchemaMismatchError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    /does not exist|could not find|schema cache|column .* does not exist/i.test(
      err.message ?? ''
    )
  );
}

function readCachedTiers(): EventPackageTier[] {
  if (typeof window === 'undefined') return DEFAULT_EVENT_PACKAGE_TIERS;
  try {
    const raw = window.localStorage.getItem(LOCAL_TIERS_CACHE_KEY);
    if (!raw) return DEFAULT_EVENT_PACKAGE_TIERS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as EventPackageTier[];
    }
    return DEFAULT_EVENT_PACKAGE_TIERS;
  } catch {
    return DEFAULT_EVENT_PACKAGE_TIERS;
  }
}

function writeCachedTiers(tiers: EventPackageTier[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_TIERS_CACHE_KEY, JSON.stringify(tiers));
  } catch {
    // ignore storage errors
  }
}

function normalizeTierKey(raw: unknown): EventPackageTierKey {
  const tok = String(raw ?? '').trim().toLowerCase();
  if (tok === 'elite' || tok === 'élite' || tok.includes('elite') || tok.includes('élite')) {
    return 'elite';
  }
  if (
    tok === 'intermediate' ||
    tok === 'intermedio' ||
    tok.includes('inter') ||
    tok.includes('mid')
  ) {
    return 'intermediate';
  }
  return 'basic';
}

export function formatUsdPrice(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return `$${safe.toFixed(2)} USD`;
}

export function getTierPlayersSummary(tier: EventPackageTier): string {
  if (tier.playersLabel && tier.playersLabel.trim().length > 0) {
    return tier.playersLabel.trim();
  }
  if (tier.minPlayers && tier.minPlayers < tier.maxPlayers) {
    return `${tier.minPlayers}–${tier.maxPlayers} jugadores`;
  }
  return `${tier.maxPlayers} jugadores`;
}

function mapRowToTier(
  row: Record<string, unknown>,
  idx: number
): EventPackageTier {
  const rawKey = row.tier_key ?? row.package_tier ?? row.slug ?? row.tier ?? row.name;
  const tierKey = normalizeTierKey(rawKey);
  const fallback =
    DEFAULT_EVENT_PACKAGE_TIERS.find((t) => t.tierKey === tierKey) ??
    DEFAULT_EVENT_PACKAGE_TIERS[0];

  const maxPlayers = Math.max(
    2,
    Math.floor(
      Number(row.max_players ?? row.player_limit ?? fallback.maxPlayers) ||
        fallback.maxPlayers
    )
  );
  const minPlayers = Math.max(
    1,
    Math.min(
      maxPlayers,
      Math.floor(
        Number(row.min_players ?? fallback.minPlayers) || fallback.minPlayers
      )
    )
  );
  const includedMedals = Math.max(
    1,
    Math.floor(
      Number(
        row.included_medals ??
          row.medals_included ??
          row.medal_count ??
          fallback.includedMedals
      ) || fallback.includedMedals
    )
  );
  const priceRaw = Number(
    row.price_usd ?? row.package_price_usd ?? row.usd_price ?? fallback.priceUsd
  );
  const priceUsd =
    Number.isFinite(priceRaw) && priceRaw >= 0
      ? Number(priceRaw.toFixed(2))
      : fallback.priceUsd;

  const rawPlayersLabel = String(
    row.players_label ?? row.capacity_label ?? ''
  ).trim();
  const playersLabel =
    rawPlayersLabel ||
    (minPlayers < maxPlayers
      ? `${minPlayers}–${maxPlayers} jugadores`
      : `${maxPlayers} jugadores`);

  return {
    id: String(row.id ?? fallback.id),
    tierKey,
    name: String(row.name ?? row.title ?? fallback.name).trim() || fallback.name,
    playersLabel,
    minPlayers,
    maxPlayers,
    includedMedals,
    priceUsd,
    isActive: row.is_active === false ? false : true,
    sortOrder: Number.isFinite(Number(row.sort_order))
      ? Number(row.sort_order)
      : idx + 1,
    description: String(row.description ?? fallback.description ?? '').trim() || undefined,
  };
}

/**
 * Carga los paquetes escalonados desde public.event_package_tiers ordenados por sort_order.
 * Si la tabla aún no existe o hay fallo de red, mantiene el respaldo con los 3 paquetes oficiales.
 */
export async function fetchEventPackageTiers(
  includeInactive = false
): Promise<EventPackageTier[]> {
  try {
    let query = supabase
      .from('event_package_tiers')
      .select('*')
      .order('sort_order', { ascending: true })
      .limit(20);

    if (!includeInactive) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;
    if (error || !Array.isArray(data) || data.length === 0) {
      const cached = readCachedTiers();
      const filtered = includeInactive
        ? cached
        : cached.filter((t) => t.isActive);
      return [...filtered].sort((a, b) => a.sortOrder - b.sortOrder);
    }

    const mapped = (data as Record<string, unknown>[])
      .map((row, idx) => mapRowToTier(row, idx))
      .sort((a, b) => a.sortOrder - b.sortOrder);

    writeCachedTiers(mapped);
    return includeInactive ? mapped : mapped.filter((t) => t.isActive);
  } catch {
    const cached = readCachedTiers();
    const filtered = includeInactive ? cached : cached.filter((t) => t.isActive);
    return [...filtered].sort((a, b) => a.sortOrder - b.sortOrder);
  }
}

export interface UpdateEventPackageTierInput {
  priceUsd: number;
  maxPlayers: number;
  minPlayers?: number;
  includedMedals: number;
  playersLabel?: string;
  isActive: boolean;
}

/**
 * Permite exclusivamente al Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com)
 * editar precios, cupos y medallas incluidas en public.event_package_tiers.
 */
export async function updateEventPackageTierAsFounder(
  founderProfile: UserProfile,
  tier: EventPackageTier,
  updates: UpdateEventPackageTierInput
): Promise<{ ok: boolean; tier?: EventPackageTier; message: string }> {
  if (!isStrictFounderAccount(founderProfile)) {
    return {
      ok: false,
      message: 'Solo el Director Fundador puede editar los paquetes de eventos.',
    };
  }

  const safePrice = Number.isFinite(updates.priceUsd)
    ? Math.max(0, Number(updates.priceUsd.toFixed(2)))
    : tier.priceUsd;
  const safeMax = Math.max(2, Math.min(500, Math.floor(updates.maxPlayers || tier.maxPlayers)));
  const safeMin = Math.max(
    1,
    Math.min(
      safeMax,
      Math.floor(updates.minPlayers ?? (tier.minPlayers <= safeMax ? tier.minPlayers : safeMax))
    )
  );
  const safeMedals = Math.max(
    1,
    Math.min(100, Math.floor(updates.includedMedals || tier.includedMedals))
  );
  const cleanLabel =
    (updates.playersLabel ?? '').trim() ||
    (safeMin < safeMax ? `${safeMin}–${safeMax} jugadores` : `${safeMax} jugadores`);

  const nowIso = new Date().toISOString();

  const updateCandidates: Record<string, unknown>[] = [
    {
      price_usd: safePrice,
      min_players: safeMin,
      max_players: safeMax,
      included_medals: safeMedals,
      players_label: cleanLabel,
      is_active: updates.isActive,
      updated_at: nowIso,
    },
    {
      price_usd: safePrice,
      max_players: safeMax,
      included_medals: safeMedals,
      players_label: cleanLabel,
      is_active: updates.isActive,
    },
    {
      price_usd: safePrice,
      max_players: safeMax,
      included_medals: safeMedals,
      is_active: updates.isActive,
    },
  ];

  let updatedRemote = false;
  let lastErrorMsg = '';
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      tier.id
    );

  for (const payload of updateCandidates) {
    try {
      const q = supabase.from('event_package_tiers').update(payload);
      const { error } = isUuid
        ? await q.eq('id', tier.id)
        : await q.eq('tier_key', tier.tierKey);

      if (!error) {
        updatedRemote = true;
        break;
      }
      lastErrorMsg = error.message || '';
      if (!isSchemaMismatchError(error)) {
        break;
      }
    } catch (err) {
      lastErrorMsg = err instanceof Error ? err.message : String(err);
      break;
    }
  }

  const nextTier: EventPackageTier = {
    ...tier,
    priceUsd: safePrice,
    minPlayers: safeMin,
    maxPlayers: safeMax,
    includedMedals: safeMedals,
    playersLabel: cleanLabel,
    isActive: updates.isActive,
  };

  const cached = readCachedTiers();
  const nextList = cached.map((t) =>
    t.tierKey === tier.tierKey ? nextTier : t
  );
  writeCachedTiers(nextList);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('codlink:event-tiers-updated'));
  }

  if (updatedRemote) {
    return {
      ok: true,
      tier: nextTier,
      message: `Paquete "${nextTier.name}" actualizado (${formatUsdPrice(
        safePrice
      )} · ${cleanLabel} · ${safeMedals} medallas).`,
    };
  }

  return {
    ok: true,
    tier: nextTier,
    message: lastErrorMsg
      ? `Guardado localmente (Supabase: ${lastErrorMsg}).`
      : `Paquete "${nextTier.name}" actualizado localmente (${formatUsdPrice(
          safePrice
        )}).`,
  };
}
