import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Pencil,
  Plus,
  Users,
} from 'lucide-react';
import { isPlaceholderOperatorName } from '../services/presenceService';
import { fetchSquadHistoryFromSupabase } from '../services/tacticalSquadService';
import {
  OtherPlayerProfile,
  TacticalSquad,
  UserProfile,
} from '../types/codlink';

export interface SquadHistoryMember {
  userId: string;
  gamerTag: string;
  role: string;
}

export interface SquadHistoryRecord {
  id: string;
  name: string;
  mode: string;
  role: string;
  members: SquadHistoryMember[];
  lastActiveIso: string;
  lastActiveLabel: string;
  quickNote: string;
  isActiveNow: boolean;
}

const SQUAD_HISTORY_PREFIX = 'codlink_squad_history_v1_';
const MAX_HISTORY_ITEMS = 25;

function readSquadHistory(userId: string): SquadHistoryRecord[] {
  try {
    if (!userId || typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(`${SQUAD_HISTORY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SquadHistoryRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSquadHistory(userId: string, rows: SquadHistoryRecord[]): void {
  try {
    if (!userId || typeof window === 'undefined') return;
    window.localStorage.setItem(
      `${SQUAD_HISTORY_PREFIX}${userId}`,
      JSON.stringify(rows.slice(0, MAX_HISTORY_ITEMS))
    );
  } catch {
    // ignore storage quota errors
  }
}

function formatDateLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleString('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Reciente';
  }
}

export function resolveBestMemberName(
  userId: string,
  memberProfile: OtherPlayerProfile | undefined,
  extraPlayersById: Record<string, OtherPlayerProfile>,
  selfProfile: UserProfile
): string {
  if (userId === selfProfile.id && !isPlaceholderOperatorName(selfProfile.gamerTag)) {
    return selfProfile.gamerTag;
  }
  const fromExtra = extraPlayersById[userId]?.gamerTag;
  const fromMember = memberProfile?.gamerTag;
  if (fromMember && !isPlaceholderOperatorName(fromMember)) return fromMember;
  if (fromExtra && !isPlaceholderOperatorName(fromExtra)) return fromExtra;
  return 'Operador';
}

interface SquadHistoryPanelProps {
  profile: UserProfile;
  tacticalSquads: TacticalSquad[];
  allTacticalSquads: TacticalSquad[];
  extraPlayersById: Record<string, OtherPlayerProfile>;
  onOpenCreateSquad?: () => void;
  onOpenActiveSquad?: (squadId: string) => void;
}

export const SquadHistoryPanel: React.FC<SquadHistoryPanelProps> = ({
  profile,
  tacticalSquads,
  allTacticalSquads,
  extraPlayersById,
  onOpenCreateSquad,
  onOpenActiveSquad,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [history, setHistory] = useState<SquadHistoryRecord[]>(() =>
    readSquadHistory(profile.id)
  );
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Sincronizar escuadras y salas activas con el historial persistente (Supabase + caché local)
  useEffect(() => {
    const mergedActive = new Map<string, TacticalSquad>();
    for (const s of [...tacticalSquads, ...allTacticalSquads]) {
      if (s?.id) mergedActive.set(s.id, s);
    }

    const applyRecords = (
      entries: { squad: TacticalSquad; isClosed: boolean; closedAt: string | null }[]
    ) => {
      setHistory((prev) => {
        const base = prev.length > 0 ? prev : readSquadHistory(profile.id);
        const byId = new Map<string, SquadHistoryRecord>();
        for (const rec of base) {
          if (!rec?.id) continue;
          byId.set(rec.id, { ...rec, isActiveNow: mergedActive.has(rec.id) });
        }

        const nowIso = new Date().toISOString();
        const combinedEntries: {
          squad: TacticalSquad;
          isActive: boolean;
          timestampIso: string;
        }[] = [
          ...entries.map((e) => ({
            squad: e.squad,
            isActive: !e.isClosed,
            timestampIso: e.closedAt || e.squad.createdAt || nowIso,
          })),
          ...Array.from(mergedActive.values()).map((squad) => ({
            squad,
            isActive: true,
            timestampIso: squad.createdAt || nowIso,
          })),
        ];

        for (const item of combinedEntries) {
          const { squad, isActive, timestampIso } = item;
          const existing = byId.get(squad.id);
          const members: SquadHistoryMember[] = squad.members.map((m) => ({
            userId: m.userId,
            gamerTag: resolveBestMemberName(
              m.userId,
              m.profile,
              extraPlayersById,
              profile
            ),
            role:
              m.userId === profile.id
                ? profile.role || squad.specialty || 'Flex'
                : m.profile?.role || extraPlayersById[m.userId]?.role || 'Flex',
          }));

          byId.set(squad.id, {
            id: squad.id,
            name: squad.name || existing?.name || 'Escuadra táctica',
            mode: squad.mode || existing?.mode || 'BR',
            role: squad.specialty || existing?.role || 'Flex',
            members,
            lastActiveIso: timestampIso || existing?.lastActiveIso || nowIso,
            lastActiveLabel: formatDateLabel(
              timestampIso || existing?.lastActiveIso || nowIso
            ),
            quickNote: existing?.quickNote ?? squad.description ?? '',
            isActiveNow: isActive,
          });
        }

        const next = Array.from(byId.values())
          .sort((a, b) => {
            if (a.isActiveNow !== b.isActiveNow) {
              return a.isActiveNow ? -1 : 1;
            }
            return Date.parse(b.lastActiveIso) - Date.parse(a.lastActiveIso);
          })
          .slice(0, MAX_HISTORY_ITEMS);

        writeSquadHistory(profile.id, next);
        return next;
      });
    };

    applyRecords([]);

    let active = true;
    fetchSquadHistoryFromSupabase(profile.id, extraPlayersById)
      .then((entries) => {
        if (!active || entries.length === 0) return;
        applyRecords(entries);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [profile, tacticalSquads, allTacticalSquads, extraPlayersById]);

  const handleSaveNote = (recordId: string) => {
    const clean = noteDraft.trim().slice(0, 140);
    setHistory((prev) => {
      const next = prev.map((rec) =>
        rec.id === recordId ? { ...rec, quickNote: clean } : rec
      );
      writeSquadHistory(profile.id, next);
      return next;
    });
    setEditingNoteId(null);
    setNoteDraft('');
  };

  if (history.length === 0) {
    return null;
  }

  return (
    <section className="hud-panel hud-bevel-sm border border-[#2A3548] rounded-2xl p-4 space-y-3">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <History className="w-4 h-4 text-[#F5C451] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm sm:text-base font-bold text-[#F1F3F5] truncate">
            Historial de Escuadras y Salas ({history.length})
          </h2>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-[#9CA3AF] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#9CA3AF] shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="space-y-2.5">
          {history.map((rec) => {
            const isEditing = editingNoteId === rec.id;
            return (
              <div
                key={rec.id}
                className="p-3 rounded-xl bg-[#0D1118] border border-[#232C3B] space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-bold text-[#F1F3F5] truncate">
                        {rec.name}
                      </p>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                          rec.isActiveNow
                            ? 'bg-emerald-500/15 border border-emerald-500/40 text-[#6EE7B7]'
                            : 'bg-[#1D2430] border border-[#323B4A] text-[#9CA3AF]'
                        }`}
                      >
                        {rec.isActiveNow ? 'Sala activa' : 'Anterior'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#F5C451]/15 border border-[#F5C451]/35 text-[10px] font-bold text-[#FDE68A]">
                        {rec.mode} · {rec.role}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-mono-tabular text-[#8B93A1] flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      <span>{rec.lastActiveLabel}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {rec.isActiveNow && onOpenActiveSquad && (
                      <button
                        type="button"
                        onClick={() => onOpenActiveSquad(rec.id)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#16271D] hover:bg-[#1E3628] border border-emerald-500/45 text-[11px] font-bold text-[#6EE7B7] cursor-pointer"
                      >
                        Abrir sala
                      </button>
                    )}
                    {onOpenCreateSquad && (
                      <button
                        type="button"
                        onClick={onOpenCreateSquad}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1E1A11] hover:bg-[#2A2315] border border-[#F5C451]/45 text-[11px] font-bold text-[#FDE68A] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        <span>Rearmar</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Miembros y roles */}
                <div className="flex flex-wrap gap-1.5">
                  {rec.members.map((m) => (
                    <span
                      key={`${rec.id}-${m.userId}`}
                      className="px-2 py-0.5 rounded-md bg-[#141A24] border border-[#263042] text-[11px] text-[#D1D5DB] inline-flex items-center gap-1"
                    >
                      <Users className="w-2.5 h-2.5 text-[#60A5FA]" aria-hidden="true" />
                      <span className="font-semibold text-[#F1F3F5]">
                        {m.gamerTag}
                      </span>
                      <span className="text-[#8B93A1]">· {m.role}</span>
                    </span>
                  ))}
                </div>

                {/* Nota rápida editable */}
                {isEditing ? (
                  <div className="flex flex-col sm:flex-row gap-1.5 pt-1">
                    <input
                      type="text"
                      maxLength={140}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Nota rápida (estrategia, horario, mapa)..."
                      className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#0A0D12] border border-[#F5C451]/55 text-xs text-[#F1F3F5] outline-none"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSaveNote(rec.id)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#F5C451] text-[#0A0D12] text-[11px] font-bold cursor-pointer"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(null)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-[#1A202B] text-[11px] text-[#9CA3AF] cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-[#9CA3AF]">
                    <p className="truncate">
                      <span className="text-[#6B7280]">Nota: </span>
                      {rec.quickNote || 'Sin nota rápida.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(rec.id);
                        setNoteDraft(rec.quickNote || '');
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#F5C451] hover:underline cursor-pointer shrink-0"
                    >
                      <Pencil className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>Editar nota</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
