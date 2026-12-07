import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Gift,
  Lock,
  MessageCircle,
  Shield,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { getGiftById } from '../data/gifts';
import { RANKS_CATALOG, getRankById } from '../data/ranks';
import { FOUNDER_BADGE_LABEL, isVipActive } from '../services/sessionService';
import {
  FeedPost,
  FriendshipStatus,
  OtherPlayerProfile,
  PrivacyLevel,
  UserGiftRecord,
} from '../types/codlink';
import { GiftArtwork } from './GiftArtwork';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';

interface VisitedProfileViewProps {
  player: OtherPlayerProfile;
  posts: FeedPost[];
  extraReceivedGifts?: UserGiftRecord[];
  canGrantCoins?: boolean;
  canGrantVip?: boolean;
  friendshipStatus: FriendshipStatus;
  onBack: () => void;
  onSendFriendRequest: (playerId: string) => void;
  onAcceptFriendRequest: (playerId: string) => void;
  onRejectFriendRequest?: (playerId: string) => void;
  onOpenPrivateChat: (player: OtherPlayerProfile) => void;
  onOpenSendGift: (player: OtherPlayerProfile) => void;
  onOpenFounderCoinTransfer?: (player: OtherPlayerProfile) => void;
  onActivatePaidVip?: (
    player: OtherPlayerProfile
  ) => Promise<{ ok: boolean; message: string; vipExpiresAt?: string }>;
  onGrantFounderVip?: (
    player: OtherPlayerProfile
  ) => Promise<{ ok: boolean; message: string; vipExpiresAt?: string }>;
}

function canViewSection(
  level: PrivacyLevel,
  friendshipStatus: FriendshipStatus
): boolean {
  if (level === 'todos') return true;
  if (level === 'amigos') return friendshipStatus === 'friends';
  return false;
}

const LockedNotice: React.FC<{
  title: string;
  level: PrivacyLevel;
}> = ({ title, level }) => (
  <div className="p-4 rounded-xl bg-[#0F1216] border border-[#222731] flex items-start gap-3">
    <Lock className="w-4 h-4 text-[#E2A43B] shrink-0 mt-0.5" aria-hidden="true" />
    <div>
      <p className="text-sm font-semibold text-[#E5E7EB]">
        {title} restringido
      </p>
      <p className="mt-0.5 text-xs text-[#9CA3AF]">
        {level === 'solo_yo'
          ? 'Este operador configuró este apartado como privado (Solo yo).'
          : 'Este apartado es solo para amigos. Envía o completa la amistad para desbloquearlo.'}
      </p>
    </div>
  </div>
);

export const VisitedProfileView: React.FC<VisitedProfileViewProps> = ({
  player,
  posts,
  extraReceivedGifts = [],
  canGrantCoins = false,
  canGrantVip = false,
  friendshipStatus,
  onBack,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onRejectFriendRequest,
  onOpenPrivateChat,
  onOpenSendGift,
  onOpenFounderCoinTransfer,
  onActivatePaidVip,
  onGrantFounderVip,
}) => {
  const [grantingVip, setGrantingVip] = useState(false);
  const [activatingPaidVip, setActivatingPaidVip] = useState(false);
  const [founderVipFeedback, setFounderVipFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const rank = getRankById(player.equippedRankId);
  const effectiveVip = isVipActive(
    player.isVip,
    player.vipExpiresAt,
    player.isFounder
  );
  const canSeeRank = canViewSection(player.privacy.rank, friendshipStatus);
  const canSeeBadges = canViewSection(player.privacy.badges, friendshipStatus);
  const canSeeFriends = canViewSection(player.privacy.friends, friendshipStatus);
  const canSeeWall = canViewSection(player.privacy.wall, friendshipStatus);
  const canSeeGifts = canViewSection(player.privacy.gifts, friendshipStatus);
  const isContactPrivate =
    player.privacy.contactMode === 'privado' && friendshipStatus !== 'friends';

  const playerPosts = posts.filter((p) => p.authorId === player.id);

  // Combinar los regalos base del jugador con los nuevos enviados en la sesión
  const mergedReceivedGifts: UserGiftRecord[] = [...player.receivedGifts];
  for (const extra of extraReceivedGifts) {
    const idx = mergedReceivedGifts.findIndex(
      (g) => g.giftId === extra.giftId && g.fromOrToTag === extra.fromOrToTag
    );
    if (idx >= 0) {
      mergedReceivedGifts[idx] = {
        ...mergedReceivedGifts[idx],
        count: mergedReceivedGifts[idx].count + extra.count,
        lastDateLabel: extra.lastDateLabel,
      };
    } else {
      mergedReceivedGifts.unshift(extra);
    }
  }

  const handleActivatePaidVipClick = async () => {
    if (
      !canGrantVip ||
      player.isFounder ||
      !onActivatePaidVip ||
      activatingPaidVip ||
      grantingVip
    ) {
      return;
    }
    setFounderVipFeedback(null);
    setActivatingPaidVip(true);
    try {
      const res = await onActivatePaidVip(player);
      setFounderVipFeedback({ ok: res.ok, message: res.message });
    } finally {
      setActivatingPaidVip(false);
    }
  };

  const handleGrantVipClick = async () => {
    if (
      !canGrantVip ||
      player.isFounder ||
      !onGrantFounderVip ||
      grantingVip ||
      activatingPaidVip
    ) {
      return;
    }
    setFounderVipFeedback(null);
    setGrantingVip(true);
    try {
      const res = await onGrantFounderVip(player);
      setFounderVipFeedback({ ok: res.ok, message: res.message });
    } finally {
      setGrantingVip(false);
    }
  };

  const showFounderCoinBtn =
    canGrantCoins && !player.isFounder && Boolean(onOpenFounderCoinTransfer);
  const showFounderPaidVipBtn =
    canGrantVip && !player.isFounder && Boolean(onActivatePaidVip);
  const showFounderGiftVipBtn =
    canGrantVip && !player.isFounder && Boolean(onGrantFounderVip);
  const showFounderVipBtn = showFounderPaidVipBtn || showFounderGiftVipBtn;

  return (
    <div className="space-y-5">
      {/* Barra de retorno */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#14171C] hover:bg-[#1B2028] border border-[#242A34] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver</span>
        </button>

        <span className="text-xs text-[#8B93A1]">
          Visitando Refugio de operador
        </span>
      </div>

      {/* Cabecera del perfil visitado */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="relative shrink-0">
            <OperatorAvatar
              src={player.avatarUrl}
              alt={player.gamerTag}
              isVip={effectiveVip}
              vipExpiresAt={player.vipExpiresAt}
              isFounder={Boolean(player.isFounder)}
              founderFrameStyle={player.founderFrameStyle}
              gender={player.gender}
              size="xl"
            />
            {canSeeRank && (
              <div className="absolute -bottom-2 -right-2 z-20">
                <RankEmblem rank={rank} size="md" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5] truncate">
                {player.gamerTag}
              </h1>
              {player.gender && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#0F1216] border border-[#252B36] text-[11px] font-semibold text-[#E5E7EB]">
                  <img
                    src={
                      player.gender === 'female'
                        ? CODLINK_ASSETS.genMujer
                        : CODLINK_ASSETS.genHombre
                    }
                    alt={player.gender === 'female' ? 'Mujer' : 'Hombre'}
                    referrerPolicy="no-referrer"
                    className="w-5 h-3.5 rounded object-cover"
                  />
                  <span>{player.gender === 'female' ? 'Mujer' : 'Hombre'}</span>
                </span>
              )}
              {player.isFounder && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E2A43B]/20 border border-[#E2A43B]/50 text-[11px] font-bold text-[#FBBF24]">
                  <Award className="w-3 h-3" aria-hidden="true" />
                  {FOUNDER_BADGE_LABEL}
                </span>
              )}
              {effectiveVip && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E2A43B]/15 border border-[#E2A43B]/40 text-xs font-semibold text-[#FBBF24]">
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>VIP Activo</span>
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-2 text-xs text-[#9CA3AF] flex-wrap">
              <span>{canSeeRank ? rank.name : 'Rango privado'}</span>
              <span aria-hidden="true">·</span>
              <span>Rol: {player.role}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {isContactPrivate ? 'ID privado' : `ID ${player.codUid}`}
              </span>
            </div>

            <p className="mt-2.5 text-sm text-[#D1D5DB]">{player.statusText}</p>
          </div>
        </div>

        {/* Vitrina pública resumida: género, VIP activo, rango e insignias, regalos recibidos */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-2.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center gap-2">
            {player.gender ? (
              <img
                src={
                  player.gender === 'female'
                    ? CODLINK_ASSETS.genMujer
                    : CODLINK_ASSETS.genHombre
                }
                alt={player.gender === 'female' ? 'Mujer' : 'Hombre'}
                referrerPolicy="no-referrer"
                className="w-7 h-5 rounded object-cover shrink-0"
              />
            ) : (
              <Shield className="w-4 h-4 text-[#6B7280] shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="text-[10px] text-[#8B93A1]">Género</p>
              <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                {player.gender === 'female'
                  ? 'Mujer'
                  : player.gender === 'male'
                  ? 'Hombre'
                  : 'Operador'}
              </p>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center gap-2">
            <Crown
              className={`w-4 h-4 shrink-0 ${
                effectiveVip ? 'text-[#FBBF24]' : 'text-[#6B7280]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[10px] text-[#8B93A1]">Membresía</p>
              <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                {player.isFounder
                  ? 'Fundador'
                  : effectiveVip
                  ? 'VIP Activo'
                  : 'Estándar'}
              </p>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#E2A43B] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[10px] text-[#8B93A1]">Insignias</p>
              <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                {canSeeBadges
                  ? `${player.unlockedRankIds.length} / ${RANKS_CATALOG.length}`
                  : 'Privado'}
              </p>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center gap-2">
            <Gift className="w-4 h-4 text-[#E2A43B] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[10px] text-[#8B93A1]">Regalos</p>
              <p className="text-xs font-semibold text-[#F1F3F5] truncate">
                {canSeeGifts
                  ? `${mergedReceivedGifts.reduce((s, g) => s + g.count, 0)} recibidos`
                  : 'Privado'}
              </p>
            </div>
          </div>
        </div>

        {/* Acciones sociales SIEMPRE visibles y funcionales */}
        <div
          className={`mt-5 pt-4 border-t border-[#20252E] grid grid-cols-1 ${
            showFounderCoinBtn || showFounderVipBtn
              ? 'sm:grid-cols-2 lg:grid-cols-4'
              : 'sm:grid-cols-3'
          } gap-2.5`}
        >
          {isContactPrivate ? (
            <div className="sm:col-span-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161A22] border border-[#282F3D] text-xs text-[#9CA3AF] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#E2A43B] shrink-0" aria-hidden="true" />
              <span>
                Contacto privado: este jugador restringe solicitudes y mensajes directos a sus amigos.
              </span>
            </div>
          ) : (
            <>
              {friendshipStatus === 'none' && (
                <button
                  type="button"
                  onClick={() => onSendFriendRequest(player.id)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Enviar solicitud de amistad</span>
                </button>
              )}

              {friendshipStatus === 'pending' && (
                <button
                  type="button"
                  disabled
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1F242D] border border-[#313846] text-[#E2A43B] text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  <span>Solicitud enviada</span>
                </button>
              )}

              {friendshipStatus === 'incoming_pending' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAcceptFriendRequest(player.id)}
                    className="flex-1 min-h-[44px] px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Aceptar solicitud</span>
                  </button>
                  {onRejectFriendRequest && (
                    <button
                      type="button"
                      onClick={() => onRejectFriendRequest(player.id)}
                      className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#1C212A] hover:bg-[#272E3B] border border-[#323947] text-[#D1D5DB] text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Rechazar
                    </button>
                  )}
                </div>
              )}

              {friendshipStatus === 'friends' && (
                <div className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#17251E] border border-[#294A39] text-[#6EE7B7] text-xs font-semibold inline-flex items-center justify-center gap-2">
                  <UserCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Amigos</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => onOpenPrivateChat(player)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B2028] hover:bg-[#232934] border border-[#2E3543] text-[#F1F3F5] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
                <span>Enviar mensaje privado</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onOpenSendGift(player)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B2028] hover:bg-[#232934] border border-[#2E3543] text-[#F1F3F5] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Gift className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <span>Enviar regalo</span>
          </button>

          {showFounderCoinBtn && (
            <button
              type="button"
              onClick={() => onOpenFounderCoinTransfer?.(player)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1E1A11] hover:bg-[#2A2315] border border-[#E2A43B]/50 text-[#FBBF24] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Coins className="w-4 h-4" aria-hidden="true" />
              <span>Enviar Link Coins</span>
            </button>
          )}

          {showFounderPaidVipBtn && (
            <button
              type="button"
              disabled={activatingPaidVip || grantingVip}
              onClick={handleActivatePaidVipClick}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#13251D] hover:bg-[#193327] border border-emerald-500/45 text-emerald-200 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Crown className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>
                {activatingPaidVip
                  ? 'Activando VIP...'
                  : 'Activar VIP Pagado (30 días)'}
              </span>
            </button>
          )}

          {showFounderGiftVipBtn && (
            <button
              type="button"
              disabled={grantingVip || activatingPaidVip}
              onClick={handleGrantVipClick}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#18150E] hover:bg-[#241E13] border border-[#E2A43B]/45 text-[#FDE68A] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
              <span>
                {grantingVip ? 'Enviando regalo...' : 'Regalar 30 días VIP'}
              </span>
            </button>
          )}
        </div>

        {canGrantVip && founderVipFeedback && (
          <div
            role="status"
            className={`mt-3 p-3 rounded-xl border text-xs flex items-center gap-2 ${
              founderVipFeedback.ok
                ? 'bg-[#1A241E] border-[#2B4736] text-[#A7F3D0]'
                : 'bg-[#2C1618] border-[#5B2228] text-[#FCA5A5]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{founderVipFeedback.message}</span>
          </div>
        )}
      </section>

      {/* Apartado Rango e Insignias */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
            Rango e Insignias
          </h2>
        </div>

        {!canSeeRank ? (
          <LockedNotice title="Rango actual" level={player.privacy.rank} />
        ) : (
          <div className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center gap-3.5">
            <RankEmblem rank={rank} size="md" />
            <div>
              <p className="text-sm font-semibold text-[#F1F3F5]">
                {rank.name}
              </p>
              <p className="text-xs text-[#9CA3AF]">
                Categoría {rank.tierLabel} · {rank.minPoints} XP
              </p>
            </div>
          </div>
        )}

        {!canSeeBadges ? (
          <LockedNotice
            title="Vitrina de insignias"
            level={player.privacy.badges}
          />
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-3 pt-1">
            {RANKS_CATALOG.filter((r) =>
              player.unlockedRankIds.includes(r.id)
            ).map((r) => (
              <div
                key={r.id}
                className="flex flex-col items-center text-center p-1.5"
              >
                <RankEmblem rank={r} size="md" />
                <span className="mt-1.5 text-[11px] font-medium text-[#D1D5DB] leading-tight">
                  {r.name}
                </span>
                <span className="text-[10px] font-mono-tabular text-[#6B7280]">
                  #{String(r.order).padStart(2, '0')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Apartado Amistades */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
              Amistades
            </h2>
          </div>
          {canSeeFriends && (
            <span className="text-xs font-mono-tabular text-[#9CA3AF]">
              {player.friendsList.length} amigos
            </span>
          )}
        </div>

        {!canSeeFriends ? (
          <LockedNotice
            title="Lista de amistades"
            level={player.privacy.friends}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {player.friendsList.map((f) => (
              <div
                key={f.id}
                className="p-3 rounded-xl bg-[#0F1216] border border-[#222731] flex items-center justify-between"
              >
                <span className="text-sm font-medium text-[#F1F3F5]">
                  {f.gamerTag}
                </span>
                <span className="text-xs text-[#8B93A1]">{f.role}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Apartado Vitrina de Regalos */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Gift className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
            Vitrina de Regalos
          </h2>
        </div>

        {!canSeeGifts ? (
          <LockedNotice
            title="Vitrina de regalos"
            level={player.privacy.gifts}
          />
        ) : mergedReceivedGifts.length === 0 ? (
          <p className="text-xs text-[#8B93A1]">
            Aún no tiene regalos exhibidos. ¡Puedes enviarle el primero!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mergedReceivedGifts.map((rec, idx) => {
              const gift = getGiftById(rec.giftId);
              if (!gift) return null;
              return (
                <div
                  key={`${rec.giftId}-${rec.fromOrToTag}-${idx}`}
                  className={`p-3 rounded-xl flex items-center gap-3 border ${
                    gift.isVipExclusive
                      ? 'bg-[#14130F] border-[#E2A43B]/35'
                      : 'bg-[#0F1216] border-[#222731]'
                  }`}
                >
                  <GiftArtwork gift={gift} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F1F3F5] truncate">
                      {gift.name}
                    </p>
                    <p className="text-xs text-[#9CA3AF]">
                      De {rec.fromOrToTag} · x{rec.count}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Apartado Muro / Publicaciones */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Check className="w-4 h-4 text-[#E2A43B]" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
            Muro y Publicaciones
          </h2>
        </div>

        {!canSeeWall ? (
          <LockedNotice
            title="Muro de publicaciones"
            level={player.privacy.wall}
          />
        ) : playerPosts.length === 0 ? (
          <p className="text-xs text-[#8B93A1]">
            Sin publicaciones recientes en su muro.
          </p>
        ) : (
          <div className="space-y-3">
            {playerPosts.map((post) => (
              <div
                key={post.id}
                className="p-3.5 rounded-xl bg-[#0F1216] border border-[#222731]"
              >
                <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                  <span className="font-semibold text-[#E2A43B]">
                    {post.category}
                  </span>
                  <span>·</span>
                  <span>{post.createdAtLabel}</span>
                </div>
                <p className="mt-1.5 text-sm text-[#E5E7EB] leading-relaxed">
                  {post.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
