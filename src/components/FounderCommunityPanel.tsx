import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Gift,
  History,
  MessageCircle,
  RefreshCw,
  Search,
  Ticket,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { MEDIA_ASSETS } from '../data/assetRegistry';
import { supabase } from '../lib/supabase';
import {
  isStrictFounderAccount,
} from '../services/sessionService';
import {
  SupportAuditEvidence,
  collectUserAuditEvidence,
} from '../services/supportTicketsService';
import { OtherPlayerProfile, UserProfile } from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';

interface CommunityProfileRow {
  id: string;
  username: string;
  email: string;
  cod_uid: string;
  avatar_url: string;
  updated_at?: string | null;
}

interface FounderCommunityPanelProps {
  profile: UserProfile;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  onVisitPlayer?: (player: OtherPlayerProfile) => void;
  onOpenPrivateChat?: (player: OtherPlayerProfile) => void;
}

export const FounderCommunityPanel: React.FC<FounderCommunityPanelProps> = ({
  profile,
  extraPlayersById = {},
  onVisitPlayer,
  onOpenPrivateChat,
}) => {
  const [rows, setRows] = useState<CommunityProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [query, setQuery] = useState('');
  const [activityTarget, setActivityTarget] =
    useState<CommunityProfileRow | null>(null);
  const [activityEvidence, setActivityEvidence] =
    useState<SupportAuditEvidence | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);

  const isFounder = isStrictFounderAccount(profile);

  const loadCommunity = async () => {
    if (!isFounder) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, email, cod_uid, avatar_url, updated_at')
        .order('updated_at', { ascending: false, nullsFirst: false })
        .limit(500);
      if (error) {
        setErrorMsg(error.message || 'No se pudo cargar public.profiles.');
        return;
      }
      setRows(
        Array.isArray(data)
          ? data.map((r) => ({
              id: String(r.id ?? ''),
              username: String(r.username ?? '').trim() || 'Operador',
              email: String(r.email ?? '').trim(),
              cod_uid: String(r.cod_uid ?? '').trim(),
              avatar_url: String(r.avatar_url ?? '').trim(),
              updated_at: r.updated_at ? String(r.updated_at) : null,
            }))
          : []
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Error de red al consultar la comunidad.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCommunity();
  }, [isFounder]);

  // Doble barrera de seguridad: jamás renderizar para cuentas no fundadoras
  if (!isFounder) return null;

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.cod_uid.toLowerCase().includes(q)
    );
  }, [rows, query]);

  const toOtherPlayer = (row: CommunityProfileRow): OtherPlayerProfile => {
    const known = extraPlayersById[row.id];
    if (known) {
      return {
        ...known,
        gamerTag: row.username || known.gamerTag,
        avatarUrl: row.avatar_url || known.avatarUrl,
        codUid: row.cod_uid || known.codUid,
      };
    }
    return {
      id: row.id,
      gamerTag: row.username || 'Operador',
      codUid: row.cod_uid || '',
      role: 'Rusher',
      statusText: 'Operador registrado en COD LINK',
      avatarUrl: row.avatar_url || MEDIA_ASSETS.avatarGhost,
      xp: 0,
      rankLevel: 1,
      equippedRankId: 'rank-01',
      unlockedRankIds: ['rank-01'],
      isVip: false,
      isFounder: false,
      isOnline: false,
      friendsList: [],
      receivedGifts: [],
      privacy: {
        badges: 'todos',
        rank: 'todos',
        friends: 'todos',
        wall: 'todos',
        gifts: 'todos',
        contactMode: 'publico',
        showCodUidPublic: true,
      },
    };
  };

  const handleOpenActivity = async (row: CommunityProfileRow) => {
    setActivityTarget(row);
    setActivityEvidence(null);
    setActivityLoading(true);
    try {
      const ev = await collectUserAuditEvidence(row.id, 'founder/comunidad');
      setActivityEvidence(ev);
    } finally {
      setActivityLoading(false);
    }
  };

  return (
    <section className="rounded-2xl bg-[#10141C] border border-[#E2A43B]/40 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#F5C451]" aria-hidden="true" />
            <span>Comunidad registrada</span>
            <span className="px-2 py-0.5 rounded-lg bg-[#E2A43B]/20 border border-[#E2A43B]/50 text-xs font-mono-tabular text-[#FDE68A]">
              {rows.length}
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Directorio exclusivo del Director Fundador desde <code className="text-[#CBD5E1]">public.profiles</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCommunity()}
          disabled={loading}
          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#171C25] hover:bg-[#202735] border border-[#2C3546] text-xs font-semibold text-[#E5E7EB] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-[#F5C451] ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Actualizar lista</span>
        </button>
      </div>

      {/* Buscador rápido */}
      <div className="relative">
        <Search
          className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por username, email o cod_uid..."
          className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#0B0E14] border border-[#263042] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#F5C451]"
        />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-[#2C1618] border border-[#7F2932] text-xs text-[#FCA5A5]"
        >
          {errorMsg}
        </div>
      )}

      {loading && rows.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#9CA3AF]">
          Cargando usuarios registrados...
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="p-6 rounded-xl bg-[#0B0E14] border border-[#222A38] text-center text-xs text-[#9CA3AF]">
          No se encontraron operadores para esa búsqueda.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[65vh] overflow-y-auto pr-0.5">
          {filteredRows.map((u) => {
            const player = toOtherPlayer(u);
            const updatedLabel = u.updated_at
              ? new Date(u.updated_at).toLocaleDateString('es-ES', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
              : '—';
            return (
              <div
                key={u.id}
                className="p-3.5 rounded-xl bg-[#0B0E14] border border-[#232C3B] hover:border-[#E2A43B]/45 transition-colors space-y-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <OperatorAvatar
                    src={u.avatar_url || MEDIA_ASSETS.avatarGhost}
                    alt={u.username}
                    isVip={player.isVip}
                    isFounder={player.isFounder}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#F1F3F5] truncate">
                      {u.username}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF] truncate">
                      {u.email || 'Sin correo'}
                    </p>
                    <div className="mt-1 flex items-center gap-2 flex-wrap text-[10px] font-mono-tabular text-[#CBD5E1]">
                      <span>UID: {u.cod_uid || '—'}</span>
                      <span className="text-[#6B7280]">· Act.: {updatedLabel}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onVisitPlayer?.(player)}
                    className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#161D29] hover:bg-[#1F293A] border border-[#2C384E] text-[11px] font-semibold text-[#E5E7EB] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-[#60A5FA]" aria-hidden="true" />
                    <span>Ver perfil</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPrivateChat?.(player)}
                    className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#11241B] hover:bg-[#173326] border border-emerald-500/45 text-[11px] font-semibold text-[#6EE7B7] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mensaje directo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleOpenActivity(u)}
                    className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#231B0E] hover:bg-[#312512] border border-[#E2A43B]/45 text-[11px] font-semibold text-[#FDE68A] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                    <span>Historial</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal rápido de historial / actividad de solo lectura */}
      {activityTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Historial y actividad del usuario"
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setActivityTarget(null)}
        >
          <div
            className="w-full sm:max-w-2xl bg-[#0F131A] border-t sm:border border-[#E2A43B]/50 rounded-t-3xl sm:rounded-2xl max-h-[88dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-[#222A38] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Activity className="w-5 h-5 text-[#F5C451] shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#F1F3F5] truncate">
                    Actividad de {activityTarget.username}
                  </h3>
                  <p className="text-[11px] text-[#9CA3AF] truncate">
                    {activityTarget.email || 'Sin correo'} · Solo lectura
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivityTarget(null)}
                aria-label="Cerrar historial"
                className="w-9 h-9 rounded-xl bg-[#1A202B] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              {activityLoading || !activityEvidence ? (
                <p className="text-center text-[#9CA3AF] py-6">
                  Consultando gift_logs, wallet_transactions y lotes...
                </p>
              ) : (
                <>
                  {/* Vales de lote */}
                  <div className="p-3 rounded-xl bg-[#17130B] border border-[#F5C451]/40 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#F5C451]">
                      <Ticket className="w-4 h-4" />
                      Vales de lote pendientes
                    </span>
                    <span className="font-mono-tabular text-[#F1F3F5] font-bold">
                      {activityEvidence.vouchers.tactical_picks_remaining} tácticos ·{' '}
                      {activityEvidence.vouchers.vip_picks_remaining} VIP
                    </span>
                  </div>

                  {/* Gift logs */}
                  <div className="space-y-2">
                    <p className="font-bold text-[#93C5FD] flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5" />
                      Regalos en gift_logs ({activityEvidence.giftLogs.length})
                    </p>
                    {activityEvidence.giftLogs.length === 0 ? (
                      <p className="text-[#8B93A1] p-2.5 rounded-lg bg-[#0A0D12] border border-[#222A38]">
                        Sin movimientos recientes en gift_logs.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {activityEvidence.giftLogs.map((g) => (
                          <div
                            key={g.id}
                            className="p-2.5 rounded-lg bg-[#0A0D12] border border-[#222A38] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#F1F3F5] truncate">
                                {g.gift_name}
                              </p>
                              <p className="text-[10px] text-[#8B93A1]">
                                {g.sender_id === activityTarget.id
                                  ? 'Enviado'
                                  : 'Recibido'}{' '}
                                · {new Date(g.created_at).toLocaleString('es-ES')}
                              </p>
                            </div>
                            <span className="font-mono-tabular font-bold text-[#F5C451] shrink-0">
                              {g.coins_spent.toLocaleString('es-ES')} LC
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Wallet transactions */}
                  <div className="space-y-2">
                    <p className="font-bold text-[#6EE7B7] flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5" />
                      Movimientos en wallet_transactions (
                      {activityEvidence.walletTransactions.length})
                    </p>
                    {activityEvidence.walletTransactions.length === 0 ? (
                      <p className="text-[#8B93A1] p-2.5 rounded-lg bg-[#0A0D12] border border-[#222A38]">
                        Sin movimientos recientes en wallet_transactions.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {activityEvidence.walletTransactions.map((t) => (
                          <div
                            key={t.id}
                            className="p-2.5 rounded-lg bg-[#0A0D12] border border-[#222A38] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#F1F3F5] truncate">
                                {t.description}
                              </p>
                              <p className="text-[10px] text-[#8B93A1]">
                                {t.type} ·{' '}
                                {new Date(t.created_at).toLocaleString('es-ES')}
                              </p>
                            </div>
                            <span className="font-mono-tabular font-bold text-[#6EE7B7] shrink-0">
                              {t.amount.toLocaleString('es-ES')} LC
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Purchase requests */}
                  <div className="space-y-2">
                    <p className="font-bold text-[#FDE68A]">
                      Solicitudes de compra (
                      {activityEvidence.purchaseRequests.length})
                    </p>
                    {activityEvidence.purchaseRequests.length === 0 ? (
                      <p className="text-[#8B93A1] p-2.5 rounded-lg bg-[#0A0D12] border border-[#222A38]">
                        Sin solicitudes registradas.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {activityEvidence.purchaseRequests.map((r) => (
                          <div
                            key={r.id}
                            className="p-2.5 rounded-lg bg-[#0A0D12] border border-[#222A38] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#F1F3F5] truncate">
                                {r.package_name}
                              </p>
                              <p className="text-[10px] text-[#8B93A1]">
                                ${r.usd_amount.toFixed(2)} USD ·{' '}
                                {new Date(r.created_at).toLocaleString('es-ES')}
                              </p>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-[#1A2230] border border-[#2E3A50] text-[10px] font-bold uppercase text-[#FDE68A]">
                              {r.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
