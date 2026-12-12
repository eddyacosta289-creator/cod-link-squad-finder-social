import React, { useMemo, useState } from 'react';
import {
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  Crosshair,
  ExternalLink,
  Film,
  Flame,
  Gift,
  Link2,
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
  Trophy,
  Upload,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { getRankById } from '../data/ranks';
import { resolveCreatorVideoPlayer } from '../services/creatorService';
import {
  FOUNDER_BADGE_LABEL,
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import {
  CreatorEventRecord,
  CreatorEventType,
  CreatorVideoRecord,
  CreatorVideoSourceType,
  OtherPlayerProfile,
  UserProfile,
} from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';

interface CreatorZoneViewProps {
  profile: UserProfile;
  videos: CreatorVideoRecord[];
  events?: CreatorEventRecord[];
  loading?: boolean;
  eventsLoading?: boolean;
  errorMessage?: string;
  eventsErrorMessage?: string;
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  blockedIds?: string[];
  onRefreshVideos?: () => Promise<void> | void;
  onCreateVideo: (input: {
    title: string;
    description: string;
    sourceType: CreatorVideoSourceType;
    videoFile?: File | null;
    videoLink?: string;
  }) => Promise<{ ok: boolean; errorMessage?: string }>;
  onCreateEvent?: (input: {
    eventType: CreatorEventType;
    title: string;
    description: string;
    prizeOrRules: string;
    eventDate: string;
  }) => Promise<{ ok: boolean; errorMessage?: string }>;
  onToggleSupportVideo: (video: CreatorVideoRecord) => Promise<void> | void;
  onDeleteVideo: (
    video: CreatorVideoRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onOpenPrivateChat: (player: OtherPlayerProfile) => void;
  onOpenSendGift: (player: OtherPlayerProfile | null) => void;
}

export const CreatorZoneView: React.FC<CreatorZoneViewProps> = ({
  profile,
  videos,
  events = [],
  loading = false,
  eventsLoading = false,
  errorMessage = '',
  eventsErrorMessage = '',
  extraPlayersById = {},
  blockedIds = [],
  onRefreshVideos,
  onCreateVideo,
  onCreateEvent,
  onToggleSupportVideo,
  onDeleteVideo,
  onVisitPlayer,
  onOpenPrivateChat,
  onOpenSendGift,
}) => {
  const isFounder = isStrictFounderAccount(profile);
  const canUploadVideo = Boolean(profile.isVerifiedCreator) || isFounder;

  const [uploadOpen, setUploadOpen] = useState(false);
  const [sourceType, setSourceType] =
    useState<CreatorVideoSourceType>('link');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoLink, setVideoLink] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const [eventFormOpen, setEventFormOpen] = useState(false);
  const [eventType, setEventType] = useState<CreatorEventType>('sorteo');
  const [eventTitle, setEventTitle] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [eventPrizeOrRules, setEventPrizeOrRules] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [submittingEvent, setSubmittingEvent] = useState(false);
  const [eventFormError, setEventFormError] = useState('');
  const [eventFormSuccess, setEventFormSuccess] = useState('');

  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(
    null
  );
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<
    string | null
  >(null);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const visibleVideos = useMemo(
    () =>
      videos.filter((v) => !blockedIds.includes(v.creatorId)),
    [videos, blockedIds]
  );

  const approvedEvents = useMemo(
    () =>
      events.filter(
        (ev) =>
          ev.status === 'aprobado' && !blockedIds.includes(ev.creatorId)
      ),
    [events, blockedIds]
  );

  const myProposalEvents = useMemo(
    () =>
      canUploadVideo
        ? events.filter(
            (ev) => ev.creatorId === profile.id && ev.status !== 'aprobado'
          )
        : [],
    [events, canUploadVideo, profile.id]
  );

  const videoCountByCreatorId = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of visibleVideos) {
      map.set(v.creatorId, (map.get(v.creatorId) ?? 0) + 1);
    }
    return map;
  }, [visibleVideos]);

  const featuredCreators = useMemo(() => {
    const map = new Map<string, OtherPlayerProfile>();

    if (profile.isVerifiedCreator) {
      map.set(profile.id, {
        id: profile.id,
        gamerTag: profile.gamerTag,
        codUid: profile.codUid,
        role: profile.role,
        gender: profile.gender ?? null,
        statusText: profile.statusText,
        avatarUrl: profile.avatarUrl,
        equippedRankId: profile.equippedRankId,
        unlockedRankIds: profile.unlockedRankIds,
        xp: profile.xp,
        rankLevel: profile.rankLevel,
        isVip: isVipActive(
          profile.isVip,
          profile.vipExpiresAt,
          profile.isFounder
        ),
        vipExpiresAt: profile.vipExpiresAt ?? null,
        isFounder: Boolean(profile.isFounder),
        isVerifiedCreator: true,
        founderFrameStyle: profile.founderFrameStyle ?? null,
        isOnline: true,
        friendsList: [],
        receivedGifts: profile.receivedGifts,
        privacy: profile.privacy,
      });
    }

    for (const player of Object.values(extraPlayersById)) {
      if (player.isVerifiedCreator && !blockedIds.includes(player.id)) {
        map.set(player.id, player);
      }
    }

    for (const v of visibleVideos) {
      if (!map.has(v.creatorId) && v.creatorIsVerifiedCreator) {
        map.set(v.creatorId, {
          id: v.creatorId,
          gamerTag: v.creatorName,
          codUid: '',
          role: 'Flex',
          gender: v.creatorGender ?? null,
          statusText: 'Creador de Contenido Verificado en COD LINK',
          avatarUrl: v.creatorAvatar,
          equippedRankId: v.creatorRankId,
          unlockedRankIds: [],
          isVip: v.creatorIsVip,
          vipExpiresAt: v.creatorVipExpiresAt ?? null,
          isFounder: v.creatorIsFounder,
          isVerifiedCreator: true,
          founderFrameStyle: v.creatorFounderFrameStyle ?? null,
          friendsList: [],
          receivedGifts: [],
          privacy: {
            badges: 'todos',
            rank: 'todos',
            friends: 'todos',
            wall: 'todos',
            gifts: 'todos',
            contactMode: 'publico',
          },
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      const countDiff =
        (videoCountByCreatorId.get(b.id) ?? 0) -
        (videoCountByCreatorId.get(a.id) ?? 0);
      if (countDiff !== 0) return countDiff;
      if (Boolean(a.isOnline) !== Boolean(b.isOnline)) {
        return a.isOnline ? -1 : 1;
      }
      return a.gamerTag.localeCompare(b.gamerTag, 'es');
    });
  }, [profile, extraPlayersById, blockedIds, visibleVideos, videoCountByCreatorId]);

  const filteredVideos = useMemo(() => {
    if (!selectedCreatorId) return visibleVideos;
    return visibleVideos.filter((v) => v.creatorId === selectedCreatorId);
  }, [visibleVideos, selectedCreatorId]);

  const handleRefresh = async () => {
    if (!onRefreshVideos || refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshVideos();
    } finally {
      setRefreshing(false);
    }
  };

  const handleVideoFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    setFormError('');
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setFormError('El archivo de video debe pesar máximo 50 MB.');
      return;
    }
    setVideoFile(file);
  };

  const handleSubmitVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUploadVideo || submitting) return;
    setFormError('');
    setFormSuccess('');

    if (title.trim().length < 3) {
      setFormError('Escribe un título de al menos 3 caracteres para tu video.');
      return;
    }
    if (sourceType === 'upload' && !videoFile) {
      setFormError('Selecciona un archivo de video (MP4, WEBM o MOV).');
      return;
    }
    if (sourceType === 'link' && !videoLink.trim()) {
      setFormError('Pega el enlace de tu clip o video.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onCreateVideo({
        title: title.trim(),
        description: description.trim(),
        sourceType,
        videoFile,
        videoLink,
      });

      if (!res.ok) {
        setFormError(
          res.errorMessage || 'No se pudo publicar el video en Zona Creadores.'
        );
        return;
      }

      setTitle('');
      setDescription('');
      setVideoLink('');
      setVideoFile(null);
      setUploadOpen(false);
      setFormSuccess('¡Video publicado en Zona Creadores!');
      window.setTimeout(() => setFormSuccess(''), 3500);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async (video: CreatorVideoRecord) => {
    if (deletingVideoId) return;
    setDeletingVideoId(video.id);
    try {
      await onDeleteVideo(video);
      setConfirmDeleteVideoId(null);
    } finally {
      setDeletingVideoId(null);
    }
  };

  const handleSubmitEventProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUploadVideo || !onCreateEvent || submittingEvent) return;
    setEventFormError('');
    setEventFormSuccess('');

    if (eventTitle.trim().length < 3) {
      setEventFormError('Escribe un título de al menos 3 caracteres.');
      return;
    }
    if (eventDescription.trim().length < 5) {
      setEventFormError('Agrega una descripción clara del sorteo o evento.');
      return;
    }
    if (eventPrizeOrRules.trim().length < 3) {
      setEventFormError('Especifica el premio y las reglas de participación.');
      return;
    }
    if (!eventDate.trim()) {
      setEventFormError('Indica la fecha y hora del sorteo o evento.');
      return;
    }

    setSubmittingEvent(true);
    try {
      const res = await onCreateEvent({
        eventType,
        title: eventTitle.trim(),
        description: eventDescription.trim(),
        prizeOrRules: eventPrizeOrRules.trim(),
        eventDate: eventDate.trim(),
      });
      if (!res.ok) {
        setEventFormError(
          res.errorMessage ||
            'No se pudo enviar la propuesta a creator_events.'
        );
        return;
      }

      setEventTitle('');
      setEventDescription('');
      setEventPrizeOrRules('');
      setEventDate('');
      setEventFormOpen(false);
      setEventFormSuccess(
        '¡Propuesta enviada! Quedará visible para toda la comunidad cuando Eddyboom28 la apruebe.'
      );
      window.setTimeout(() => setEventFormSuccess(''), 5000);
    } finally {
      setSubmittingEvent(false);
    }
  };

  return (
    <div className="space-y-5 max-w-full overflow-x-hidden">
      {/* Encabezado Hero Zona Creadores */}
      <section className="bg-gradient-to-br from-[#0F1E32] via-[#14171C] to-[#1D180E] border border-[#38BDF8]/45 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0F233A] border border-[#38BDF8]/50 text-[11px] font-bold text-[#7DD3FC]">
              <Star className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15]" aria-hidden="true" />
              <span>Espacio Oficial de la Comunidad</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#F1F3F5] flex items-center gap-2.5">
              <Video className="w-6 h-6 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span>Zona Creadores</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#B4BCC8] max-w-2xl">
              Descubre los mejores clips, configuraciones y jugadas de los Creadores Verificados de COD LINK. Apoya sus videos y envíales regalos tácticos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onRefreshVideos && (
              <button
                type="button"
                disabled={refreshing}
                onClick={handleRefresh}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#161C25] hover:bg-[#1F2733] border border-[#2C3545] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 transition-colors"
              >
                <RefreshCw
                  className={`w-4 h-4 text-[#38BDF8] ${
                    refreshing ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>Actualizar</span>
              </button>
            )}

            {canUploadVideo && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setFormError('');
                    setEventFormOpen(false);
                    setUploadOpen((v) => !v);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] via-[#2563EB] to-[#D97706] hover:brightness-110 border border-[#38BDF8]/65 text-xs font-bold text-white shadow-[0_0_16px_rgba(56,189,248,0.28)] inline-flex items-center gap-2 cursor-pointer transition-all"
                >
                  {uploadOpen ? (
                    <>
                      <X className="w-4 h-4" aria-hidden="true" />
                      <span>Cerrar video</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Subir Video</span>
                    </>
                  )}
                </button>

                {onCreateEvent && (
                  <button
                    type="button"
                    onClick={() => {
                      setEventFormError('');
                      setUploadOpen(false);
                      setEventFormOpen((v) => !v);
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#241C0F] hover:bg-[#312512] border border-[#E2A43B]/60 text-xs font-bold text-[#FDE68A] inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    {eventFormOpen ? (
                      <>
                        <X className="w-4 h-4" aria-hidden="true" />
                        <span>Cerrar propuesta</span>
                      </>
                    ) : (
                      <>
                        <Trophy className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
                        <span>Sorteo / Evento</span>
                      </>
                    )}
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {formSuccess && (
          <div
            role="status"
            className="p-3 rounded-xl bg-[#14271D] border border-emerald-500/45 text-xs font-semibold text-[#6EE7B7]"
          >
            {formSuccess}
          </div>
        )}

        {eventFormSuccess && (
          <div
            role="status"
            className="p-3 rounded-xl bg-[#14271D] border border-emerald-500/45 text-xs font-semibold text-[#6EE7B7]"
          >
            {eventFormSuccess}
          </div>
        )}

        {/* Formulario de subida exclusivo para Creadores Verificados o Fundador */}
        {canUploadVideo && uploadOpen && (
          <form
            onSubmit={handleSubmitVideo}
            className="p-4 sm:p-5 rounded-2xl bg-[#0C1016]/95 border border-[#38BDF8]/45 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#F1F3F5]">
                  Publicar nuevo video en Zona Creadores
                </h2>
              </div>
              <VerifiedCreatorBadge size="xs" />
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#11161F] border border-[#232B38]">
              <button
                type="button"
                onClick={() => {
                  setSourceType('link');
                  setFormError('');
                }}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  sourceType === 'link'
                    ? 'bg-[#1B2A3E] border border-[#38BDF8]/60 text-[#E0F2FE]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Pegar enlace de clip</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceType('upload');
                  setFormError('');
                }}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  sourceType === 'upload'
                    ? 'bg-[#1B2A3E] border border-[#38BDF8]/60 text-[#E0F2FE]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Subir archivo de video</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="creator-video-title"
                  className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                >
                  Título del video *
                </label>
                <input
                  id="creator-video-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={100}
                  placeholder="Ej. Clutch 1v4 en Buscar y Destruir · Clase meta AK117"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              {sourceType === 'link' ? (
                <div>
                  <label
                    htmlFor="creator-video-link"
                    className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                  >
                    Enlace del video o clip (YouTube, TikTok, Twitch, Kick o MP4) *
                  </label>
                  <input
                    id="creator-video-link"
                    type="url"
                    value={videoLink}
                    onChange={(e) => setVideoLink(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... o https://..."
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">
                    Archivo de video (MP4, WEBM, MOV · máx. 50 MB) *
                  </label>
                  <label className="min-h-[54px] px-4 py-3 rounded-xl bg-[#090B0F] hover:bg-[#10151D] border border-dashed border-[#38BDF8]/55 flex items-center justify-between gap-3 cursor-pointer transition-colors">
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Upload
                        className="w-4 h-4 text-[#38BDF8] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-xs text-[#E5E7EB] truncate">
                        {videoFile
                          ? `${videoFile.name} (${(
                              videoFile.size /
                              (1024 * 1024)
                            ).toFixed(1)} MB)`
                          : 'Seleccionar video desde tu dispositivo'}
                      </span>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#162336] text-[11px] font-semibold text-[#7DD3FC] shrink-0">
                      Explorar
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/ogg"
                      onChange={handleVideoFileSelect}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}

              <div>
                <label
                  htmlFor="creator-video-desc"
                  className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                >
                  Descripción (opcional)
                </label>
                <textarea
                  id="creator-video-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={500}
                  placeholder="Comparte detalles de tu jugada, código de clase o consejos para tu comunidad..."
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
              >
                {formError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setUploadOpen(false)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#181C24] hover:bg-[#222834] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#2563EB] hover:brightness-110 disabled:opacity-55 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Subiendo y publicando...'
                    : 'Publicar en Zona Creadores'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* Formulario de propuesta de Sorteo / Evento de Escuadra (Creadores Verificados) */}
        {canUploadVideo && onCreateEvent && eventFormOpen && (
          <form
            onSubmit={handleSubmitEventProposal}
            className="p-4 sm:p-5 rounded-2xl bg-[#0C1016]/95 border border-[#E2A43B]/45 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#F1F3F5]">
                  Proponer Sorteo o Evento de Escuadra
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2B2212] border border-[#FACC15]/40 text-[10px] font-bold text-[#FDE68A]">
                <Clock className="w-3 h-3" aria-hidden="true" />
                Sujeto a aprobación del Fundador
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#11161F] border border-[#232B38]">
              <button
                type="button"
                onClick={() => {
                  setEventType('sorteo');
                  setEventFormError('');
                }}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  eventType === 'sorteo'
                    ? 'bg-[#2B2212] border border-[#E2A43B]/65 text-[#FDE68A]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Sorteo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEventType('evento_escuadra');
                  setEventFormError('');
                }}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  eventType === 'evento_escuadra'
                    ? 'bg-[#12263A] border border-[#38BDF8]/65 text-[#BAE6FD]'
                    : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Evento de Escuadra</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="creator-event-title"
                  className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                >
                  Título del {eventType === 'sorteo' ? 'sorteo' : 'evento'} *
                </label>
                <input
                  id="creator-event-title"
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  maxLength={100}
                  placeholder={
                    eventType === 'sorteo'
                      ? 'Ej. Sorteo de 1000 Link Coins y Pase de Batalla'
                      : 'Ej. Torneo Relámpago 4v4 Battle Royale'
                  }
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                />
              </div>

              <div>
                <label
                  htmlFor="creator-event-desc"
                  className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                >
                  Descripción *
                </label>
                <textarea
                  id="creator-event-desc"
                  rows={2}
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  maxLength={500}
                  placeholder="Explica la dinámica, horarios o cómo participar..."
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="creator-event-prize"
                    className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                  >
                    Premio y reglas *
                  </label>
                  <input
                    id="creator-event-prize"
                    type="text"
                    value={eventPrizeOrRules}
                    onChange={(e) => setEventPrizeOrRules(e.target.value)}
                    maxLength={220}
                    placeholder="Ej. 500 LC al ganador · Seguir al creador y comentar"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="creator-event-date"
                    className="block text-xs font-semibold text-[#D1D5DB] mb-1"
                  >
                    Fecha y hora *
                  </label>
                  <input
                    id="creator-event-date"
                    type="datetime-local"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#090B0F] border border-[#262E3B] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
                  />
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-[#11151D] border border-[#232A36] text-[11px] text-[#9CA3AF]">
              La propuesta se guardará con estado <span className="text-[#FDE68A] font-semibold">Pendiente</span> hasta que el Director Fundador <span className="text-[#F1F3F5] font-semibold">Eddyboom28</span> la apruebe para toda la comunidad.
            </div>

            {eventFormError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
              >
                {eventFormError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submittingEvent}
                onClick={() => setEventFormOpen(false)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#181C24] hover:bg-[#222834] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submittingEvent}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] disabled:opacity-55 text-xs font-bold text-[#0B0D10] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {submittingEvent ? 'Enviando propuesta...' : 'Enviar propuesta'}
                </span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Perfiles destacados de Creadores Verificados */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <Star className="w-4 h-4 text-[#FACC15] fill-[#FACC15]" aria-hidden="true" />
              <span>Creadores Verificados Destacados</span>
              <span className="px-2 py-0.5 rounded-full bg-[#0F233A] border border-[#38BDF8]/50 text-xs font-mono-tabular font-bold text-[#7DD3FC]">
                {featuredCreators.length}
              </span>
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Creadores oficiales verificados por el Director Fundador de COD LINK.
            </p>
          </div>

          {selectedCreatorId && (
            <button
              type="button"
              onClick={() => setSelectedCreatorId(null)}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1A2029] hover:bg-[#232B37] border border-[#2D3645] text-xs font-semibold text-[#7DD3FC] cursor-pointer"
            >
              Ver todos los videos
            </button>
          )}
        </div>

        {featuredCreators.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
            Todavía no hay Creadores Verificados activos. El Director Fundador puede verificar creadores desde el Panel Fundador.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {featuredCreators.map((creator) => {
              const isSelf = creator.id === profile.id;
              const rank = getRankById(creator.equippedRankId);
              const count = videoCountByCreatorId.get(creator.id) ?? 0;
              const isSelected = selectedCreatorId === creator.id;
              const creatorIsVip = isVipActive(
                creator.isVip,
                creator.vipExpiresAt,
                creator.isFounder
              );

              return (
                <article
                  key={creator.id}
                  className={`p-3.5 rounded-xl bg-[#0E1116] border transition-colors space-y-3 ${
                    isSelected
                      ? 'border-[#38BDF8] ring-1 ring-[#38BDF8]/40'
                      : 'border-[#252C38] hover:border-[#38BDF8]/55'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <OperatorAvatar
                      src={creator.avatarUrl}
                      alt={creator.gamerTag}
                      isVip={creatorIsVip}
                      vipExpiresAt={creator.vipExpiresAt}
                      isFounder={Boolean(creator.isFounder)}
                      founderFrameStyle={creator.founderFrameStyle}
                      gender={creator.gender}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => !isSelf && onVisitPlayer(creator)}
                          className={`text-sm font-bold text-[#F1F3F5] truncate ${
                            isSelf
                              ? 'cursor-default'
                              : 'hover:text-[#38BDF8] cursor-pointer'
                          }`}
                        >
                          {creator.gamerTag}
                        </button>
                        <RankEmblem rank={rank} size="xs" />
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <VerifiedCreatorBadge size="xs" />
                        {creator.isFounder && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                            <Award className="w-2.5 h-2.5" aria-hidden="true" />
                            Fundador
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[#8B93A1] font-mono-tabular">
                        {creator.role} · {count}{' '}
                        {count === 1 ? 'video' : 'videos'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#1D222B]">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedCreatorId((prev) =>
                          prev === creator.id ? null : creator.id
                        )
                      }
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#0F233A] border-[#38BDF8]/70 text-[#BAE6FD]'
                          : 'bg-[#151A22] hover:bg-[#1C232E] border-[#293140] text-[#D1D5DB]'
                      }`}
                    >
                      {isSelected ? 'Mostrando sus clips' : 'Ver clips'}
                    </button>

                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => onVisitPlayer(creator)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#151A22] hover:bg-[#1C232E] border border-[#293140] text-[11px] font-semibold text-[#D1D5DB] cursor-pointer"
                        >
                          Perfil
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPrivateChat(creator)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#151A22] hover:bg-[#1C232E] border border-[#293140] text-[11px] font-semibold text-[#D1D5DB] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                          <span>Chat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenSendGift(creator)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1D1912] hover:bg-[#292216] border border-[#E2A43B]/45 text-[11px] font-semibold text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer ml-auto"
                        >
                          <Gift className="w-3 h-3" aria-hidden="true" />
                          <span>Regalar</span>
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Sorteos y Eventos de Escuadra aprobados */}
      <section className="bg-[#14171C] border border-[#E2A43B]/35 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#FACC15]" aria-hidden="true" />
              <span>Sorteos y Eventos de Escuadra</span>
              <span className="px-2 py-0.5 rounded-full bg-[#2B2212] border border-[#E2A43B]/45 text-xs font-mono-tabular font-bold text-[#FDE68A]">
                {approvedEvents.length}
              </span>
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Dinámicas oficiales aprobadas por el Director Fundador y organizadas por Creadores Verificados.
            </p>
          </div>
        </div>

        {eventsErrorMessage && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
          >
            {eventsErrorMessage}
          </div>
        )}

        {eventsLoading && approvedEvents.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
            Cargando sorteos y eventos...
          </div>
        ) : approvedEvents.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0E1116] border border-[#222731] text-xs text-[#9CA3AF]">
            {canUploadVideo
              ? 'Todavía no hay sorteos o eventos aprobados. Usa "Sorteo / Evento" arriba para enviar una nueva propuesta al Fundador.'
              : 'No hay sorteos o eventos aprobados en este momento. Cuando Eddyboom28 apruebe uno, aparecerá aquí.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {approvedEvents.map((ev) => {
              const isOwnEvent = ev.creatorId === profile.id;
              const cachedPlayer = !isOwnEvent
                ? extraPlayersById[ev.creatorId]
                : undefined;
              const creatorName = isOwnEvent
                ? profile.gamerTag
                : cachedPlayer?.gamerTag || ev.creatorName;
              const creatorAvatar = isOwnEvent
                ? profile.avatarUrl
                : cachedPlayer?.avatarUrl || ev.creatorAvatar;
              const creatorIsFounder = isOwnEvent
                ? isFounder
                : Boolean(cachedPlayer?.isFounder ?? ev.creatorIsFounder);
              const creatorVipExpiresAt = isOwnEvent
                ? profile.vipExpiresAt ?? null
                : cachedPlayer?.vipExpiresAt ?? ev.creatorVipExpiresAt ?? null;
              const creatorIsVip = isOwnEvent
                ? isVipActive(
                    profile.isVip,
                    profile.vipExpiresAt,
                    creatorIsFounder
                  )
                : isVipActive(
                    cachedPlayer?.isVip ?? ev.creatorIsVip,
                    creatorVipExpiresAt,
                    creatorIsFounder
                  );
              const creatorGender = isOwnEvent
                ? profile.gender ?? null
                : cachedPlayer?.gender ?? ev.creatorGender ?? null;
              const creatorFounderFrame = isOwnEvent
                ? profile.founderFrameStyle
                : cachedPlayer?.founderFrameStyle ??
                  ev.creatorFounderFrameStyle;
              const actionPlayer: OtherPlayerProfile | null = isOwnEvent
                ? null
                : cachedPlayer ?? {
                    id: ev.creatorId,
                    gamerTag: creatorName,
                    codUid: '',
                    role: 'Flex',
                    gender: creatorGender,
                    statusText: 'Creador Verificado en COD LINK',
                    avatarUrl: creatorAvatar,
                    equippedRankId: ev.creatorRankId,
                    unlockedRankIds: [],
                    isVip: creatorIsVip,
                    vipExpiresAt: creatorVipExpiresAt,
                    isFounder: creatorIsFounder,
                    isVerifiedCreator: ev.creatorIsVerifiedCreator,
                    founderFrameStyle: creatorFounderFrame,
                    friendsList: [],
                    receivedGifts: [],
                    privacy: {
                      badges: 'todos',
                      rank: 'todos',
                      friends: 'todos',
                      wall: 'todos',
                      gifts: 'todos',
                      contactMode: 'publico',
                    },
                  };

              return (
                <article
                  key={ev.id}
                  className="p-4 rounded-xl bg-[#0E1116] border border-[#2A303D] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        ev.eventType === 'sorteo'
                          ? 'bg-[#2B2212] border-[#E2A43B]/50 text-[#FDE68A]'
                          : 'bg-[#0F233A] border-[#38BDF8]/50 text-[#BAE6FD]'
                      }`}
                    >
                      {ev.eventType === 'sorteo' ? (
                        <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {ev.eventType === 'sorteo'
                          ? 'Sorteo Oficial'
                          : 'Evento de Escuadra'}
                      </span>
                    </span>

                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#15291E] border border-emerald-500/45 text-[10px] font-bold text-[#6EE7B7]">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      Aprobado
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-sm sm:text-base font-bold text-[#F1F3F5]">
                      {ev.title}
                    </h3>
                    {ev.description && (
                      <p className="text-xs text-[#D1D5DB] leading-relaxed whitespace-pre-line">
                        {ev.description}
                      </p>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-[#131822] border border-[#232A38] space-y-1.5 text-xs">
                    {ev.prizeOrRules && (
                      <p className="text-[#FDE68A]">
                        <span className="font-semibold text-[#9CA3AF]">
                          Premio / Reglas:{' '}
                        </span>
                        {ev.prizeOrRules}
                      </p>
                    )}
                    <p className="text-[#BAE6FD] flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                      <span>{ev.eventDateLabel}</span>
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#1D222C] flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={!actionPlayer}
                      onClick={() => actionPlayer && onVisitPlayer(actionPlayer)}
                      className={`flex items-center gap-2 min-w-0 text-left ${
                        actionPlayer ? 'cursor-pointer group' : 'cursor-default'
                      }`}
                    >
                      <OperatorAvatar
                        src={creatorAvatar}
                        alt={creatorName}
                        isVip={creatorIsVip}
                        vipExpiresAt={creatorVipExpiresAt}
                        isFounder={creatorIsFounder}
                        founderFrameStyle={creatorFounderFrame}
                        gender={creatorGender}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[#F1F3F5] group-hover:text-[#38BDF8] truncate">
                            {creatorName}
                          </span>
                          {ev.creatorIsVerifiedCreator && (
                            <VerifiedCreatorBadge size="xs" compact />
                          )}
                        </div>
                      </div>
                    </button>

                    {actionPlayer && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenPrivateChat(actionPlayer)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#161B23] hover:bg-[#1E2530] border border-[#2A3240] text-[11px] font-semibold text-[#D1D5DB] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                          <span>Chat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenSendGift(actionPlayer)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1D1912] hover:bg-[#292216] border border-[#E2A43B]/45 text-[11px] font-semibold text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Gift className="w-3 h-3" aria-hidden="true" />
                          <span>Regalar</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Estado privado de propuestas del propio creador (no visible para jugadores normales) */}
        {canUploadVideo && myProposalEvents.length > 0 && (
          <div className="pt-3 border-t border-[#222731] space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#D1D5DB]">
              <ShieldAlert className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
              <span>Tus propuestas enviadas (solo visible para ti y el Fundador)</span>
            </div>
            <div className="space-y-2">
              {myProposalEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl bg-[#0B0E13] border border-[#232935] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F1F3F5] truncate">
                      {ev.eventType === 'sorteo' ? 'Sorteo' : 'Evento de Escuadra'} ·{' '}
                      {ev.title}
                    </p>
                    <p className="text-[11px] text-[#8B93A1]">
                      {ev.eventDateLabel} · {ev.prizeOrRules}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                      ev.status === 'rechazado'
                        ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                        : 'bg-[#2B2212] border-amber-500/45 text-[#FDE68A]'
                    }`}
                  >
                    {ev.status === 'rechazado' ? (
                      <>
                        <XCircle className="w-3 h-3" aria-hidden="true" />
                        <span>Rechazado</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>Pendiente</span>
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Feed de Videos y Clips */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
            <Film className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
            <span>
              {selectedCreatorId
                ? `Videos de ${
                    featuredCreators.find((c) => c.id === selectedCreatorId)
                      ?.gamerTag || 'Creador'
                  }`
                : 'Videos y Clips Recientes'}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#181D26] border border-[#28303E] text-xs font-mono-tabular text-[#D1D5DB]">
              {filteredVideos.length}
            </span>
          </h2>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[#2C1618] border border-[#5B2228] text-xs text-[#FCA5A5]"
          >
            {errorMessage}
          </div>
        )}

        {loading && filteredVideos.length === 0 ? (
          <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-8 text-center text-xs text-[#9CA3AF]">
            Cargando videos de Zona Creadores...
          </div>
        ) : filteredVideos.length === 0 ? (
          <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-8 text-center space-y-2">
            <Video className="w-8 h-8 text-[#38BDF8]/70 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#F1F3F5]">
              Aún no hay videos publicados aquí
            </p>
            <p className="text-xs text-[#9CA3AF]">
              {canUploadVideo
                ? 'Usa el botón "Subir Video" arriba para publicar tu primer clip o enlace.'
                : 'Cuando los Creadores Verificados publiquen sus clips o enlaces, aparecerán aquí para toda la comunidad.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredVideos.map((video) => {
              const isOwnVideo = video.creatorId === profile.id;
              const cachedPlayer = !isOwnVideo
                ? extraPlayersById[video.creatorId]
                : undefined;
              const creatorRank = getRankById(
                isOwnVideo
                  ? profile.equippedRankId
                  : cachedPlayer?.equippedRankId || video.creatorRankId
              );
              const creatorName = isOwnVideo
                ? profile.gamerTag
                : cachedPlayer?.gamerTag || video.creatorName;
              const creatorAvatar = isOwnVideo
                ? profile.avatarUrl
                : cachedPlayer?.avatarUrl || video.creatorAvatar;
              const creatorIsFounder = isOwnVideo
                ? isFounder
                : Boolean(cachedPlayer?.isFounder ?? video.creatorIsFounder);
              const creatorVipExpiresAt = isOwnVideo
                ? profile.vipExpiresAt ?? null
                : cachedPlayer?.vipExpiresAt ?? video.creatorVipExpiresAt ?? null;
              const creatorIsVip = isOwnVideo
                ? isVipActive(
                    profile.isVip,
                    profile.vipExpiresAt,
                    creatorIsFounder
                  )
                : isVipActive(
                    cachedPlayer?.isVip ?? video.creatorIsVip,
                    creatorVipExpiresAt,
                    creatorIsFounder
                  );
              const creatorGender = isOwnVideo
                ? profile.gender ?? null
                : cachedPlayer?.gender ?? video.creatorGender ?? null;
              const creatorFounderFrame = isOwnVideo
                ? profile.founderFrameStyle
                : cachedPlayer?.founderFrameStyle ??
                  video.creatorFounderFrameStyle;
              const creatorPlayerForActions: OtherPlayerProfile | null =
                isOwnVideo
                  ? null
                  : cachedPlayer ?? {
                      id: video.creatorId,
                      gamerTag: creatorName,
                      codUid: '',
                      role: 'Flex',
                      gender: creatorGender,
                      statusText: 'Creador Verificado en COD LINK',
                      avatarUrl: creatorAvatar,
                      equippedRankId: creatorRank.id,
                      unlockedRankIds: [],
                      isVip: creatorIsVip,
                      vipExpiresAt: creatorVipExpiresAt,
                      isFounder: creatorIsFounder,
                      isVerifiedCreator: video.creatorIsVerifiedCreator,
                      founderFrameStyle: creatorFounderFrame,
                      friendsList: [],
                      receivedGifts: [],
                      privacy: {
                        badges: 'todos',
                        rank: 'todos',
                        friends: 'todos',
                        wall: 'todos',
                        gifts: 'todos',
                        contactMode: 'publico',
                      },
                    };

              const playerInfo = resolveCreatorVideoPlayer(
                video.videoUrl,
                video.sourceType
              );
              const canDelete = isOwnVideo || isFounder;

              return (
                <article
                  key={video.id}
                  className="bg-[#14171C] border border-[#232A36] rounded-2xl overflow-hidden"
                >
                  {/* Cabecera del creador */}
                  <div className="p-4 sm:p-5 flex items-start justify-between gap-3">
                    <button
                      type="button"
                      disabled={!creatorPlayerForActions}
                      onClick={() =>
                        creatorPlayerForActions &&
                        onVisitPlayer(creatorPlayerForActions)
                      }
                      className={`flex items-center gap-3 min-w-0 text-left ${
                        creatorPlayerForActions
                          ? 'cursor-pointer group'
                          : 'cursor-default'
                      }`}
                    >
                      <OperatorAvatar
                        src={creatorAvatar}
                        alt={creatorName}
                        isVip={creatorIsVip}
                        vipExpiresAt={creatorVipExpiresAt}
                        isFounder={creatorIsFounder}
                        founderFrameStyle={creatorFounderFrame}
                        gender={creatorGender}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-[#F1F3F5] group-hover:text-[#38BDF8] transition-colors truncate">
                            {creatorName}
                          </span>
                          <RankEmblem rank={creatorRank} size="xs" />
                          {creatorIsFounder && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                              <Award className="w-3 h-3" aria-hidden="true" />
                              {FOUNDER_BADGE_LABEL}
                            </span>
                          )}
                          {video.creatorIsVerifiedCreator && (
                            <VerifiedCreatorBadge size="xs" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#8B93A1]">
                          {video.createdAtLabel} ·{' '}
                          <span className="text-[#7DD3FC]">
                            {playerInfo.providerLabel}
                          </span>
                        </p>
                      </div>
                    </button>

                    {canDelete && (
                      <div className="shrink-0">
                        {confirmDeleteVideoId === video.id ? (
                          <div className="inline-flex items-center gap-1.5 p-1 rounded-lg bg-[#231214] border border-[#EF4444]/50">
                            <button
                              type="button"
                              disabled={deletingVideoId === video.id}
                              onClick={() => handleConfirmDelete(video)}
                              className="min-h-[28px] px-2.5 py-0.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold cursor-pointer"
                            >
                              {deletingVideoId === video.id
                                ? 'Borrando...'
                                : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteVideoId(null)}
                              className="min-h-[28px] px-2 py-0.5 rounded bg-[#181C24] text-[#D1D5DB] text-[11px] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteVideoId(video.id)}
                            aria-label="Eliminar video"
                            title="Eliminar video"
                            className="min-w-[36px] min-h-[36px] rounded-lg bg-[#1A1316] hover:bg-[#2C1618] border border-[#3B2024] text-[#FCA5A5] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Título y descripción */}
                  <div className="px-4 sm:px-5 pb-3 space-y-1">
                    <h3 className="text-base sm:text-lg font-bold text-[#F1F3F5]">
                      {video.title}
                    </h3>
                    {video.description && (
                      <p className="text-xs sm:text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line">
                        {video.description}
                      </p>
                    )}
                  </div>

                  {/* Reproductor embebido o nativo */}
                  <div className="border-y border-[#202631] bg-[#080A0D]">
                    {playerInfo.kind === 'video' ? (
                      <video
                        controls
                        playsInline
                        preload="metadata"
                        src={playerInfo.streamUrl}
                        className="w-full max-h-[440px] bg-black"
                      />
                    ) : playerInfo.kind === 'iframe' ? (
                      <div className="relative w-full aspect-video bg-black">
                        <iframe
                          src={playerInfo.embedUrl}
                          title={video.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="absolute inset-0 w-full h-full border-0"
                        />
                      </div>
                    ) : (
                      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#0E1520] to-[#12161E]">
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-bold text-[#7DD3FC]">
                            {playerInfo.providerLabel}
                          </p>
                          <p className="text-xs text-[#9CA3AF] truncate">
                            {playerInfo.externalUrl}
                          </p>
                        </div>
                        <a
                          href={playerInfo.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ver video completo</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Barra de apoyo y regalos */}
                  <div className="px-4 sm:px-5 py-3 bg-[#101318] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleSupportVideo(video)}
                        aria-pressed={video.supportedByCurrentUser}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                          video.supportedByCurrentUser
                            ? 'bg-gradient-to-r from-orange-500/25 to-amber-500/20 border-orange-400/65 text-orange-300 shadow-[0_0_12px_rgba(249,115,22,0.25)]'
                            : 'bg-[#161A21] border-[#262C37] text-[#CBD5E1] hover:bg-[#1E242E] hover:text-orange-300'
                        }`}
                      >
                        <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Apoyar</span>
                        <span className="font-mono-tabular tabular-nums">
                          {video.supportsCount}
                        </span>
                      </button>

                      {creatorPlayerForActions && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPrivateChat(creatorPlayerForActions)
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#161A21] hover:bg-[#1E242E] border border-[#262C37] text-xs font-semibold text-[#D1D5DB] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <MessageCircle
                            className="w-3.5 h-3.5 text-[#38BDF8]"
                            aria-hidden="true"
                          />
                          <span>Mensaje</span>
                        </button>
                      )}
                    </div>

                    {creatorPlayerForActions && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenSendGift(creatorPlayerForActions)
                        }
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1D1912] hover:bg-[#292216] border border-[#E2A43B]/45 text-xs font-semibold text-[#FBBF24] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Enviar Regalo</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
