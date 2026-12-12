import { MEDIA_ASSETS } from '../data/assetRegistry';
import { getRankByOrder } from '../data/ranks';
import {
  SupabaseCreatorEventRow,
  SupabaseCreatorVideoRow,
  SupabaseProfileRow,
  supabase,
} from '../lib/supabase';
import {
  CreatorEventRecord,
  CreatorEventStatus,
  CreatorEventType,
  CreatorVideoRecord,
  CreatorVideoSourceType,
  FounderCreatorAccountRecord,
  OtherPlayerProfile,
  PlayerRole,
  UserProfile,
} from '../types/codlink';
import { formatRelativeTimeLabel, sanitizeMediaUrl } from './feedService';
import {
  deleteMediaFromCodlinkBucket,
  uploadCreatorVideoMedia,
} from './mediaStorageService';
import { isSupabaseUuid } from './progressionService';
import {
  FOUNDER_COD_UID,
  FOUNDER_GAMER_TAG,
  isFounderEmail,
  isFounderGamerTag,
  isStrictFounderAccount,
  isVipActive,
  normalizeFounderFrameStyle,
  normalizePlayerGender,
} from './sessionService';

const VALID_ROLES: PlayerRole[] = [
  'Rusher',
  'Sniper',
  'IGL',
  'Soporte',
  'Flex',
];

function sanitizeRole(raw: string | null | undefined): PlayerRole {
  return VALID_ROLES.includes(raw as PlayerRole)
    ? (raw as PlayerRole)
    : 'Rusher';
}

function isSchemaQueryError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST200' ||
    err.code === 'PGRST204' ||
    err.code === 'PGRST205' ||
    err.code === '42703' ||
    err.code === '42P01' ||
    /relationship|column .* does not exist|schema cache|could not find the table/i.test(
      err.message ?? ''
    )
  );
}

function getSupportedVideosStorageKey(userId: string): string {
  return `codlink-creator-video-supports-${userId}`;
}

function loadLocallySupportedVideoIds(userId?: string): Set<string> {
  if (!userId || typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(
      getSupportedVideosStorageKey(userId)
    );
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.map((id) => String(id)))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveLocallySupportedVideoIds(
  userId: string | undefined,
  ids: Set<string>
): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getSupportedVideosStorageKey(userId),
      JSON.stringify(Array.from(ids).slice(-250))
    );
  } catch {
    // ignore storage quota errors
  }
}

export function normalizeExternalVideoUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate =
    trimmed.startsWith('https://') || trimmed.startsWith('http://')
      ? trimmed
      : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export type EmbeddedVideoPlayerInfo =
  | { kind: 'iframe'; embedUrl: string; providerLabel: string }
  | { kind: 'video'; streamUrl: string; providerLabel: string }
  | { kind: 'external'; externalUrl: string; providerLabel: string };

export function resolveCreatorVideoPlayer(
  rawUrl: string,
  sourceType: CreatorVideoSourceType
): EmbeddedVideoPlayerInfo {
  const safe = sanitizeMediaUrl(rawUrl) || '';
  if (!safe) {
    return {
      kind: 'external',
      externalUrl: rawUrl,
      providerLabel: 'Enlace externo',
    };
  }

  if (
    sourceType === 'upload' ||
    /\.(mp4|webm|mov|ogv)(\?.*)?$/i.test(safe)
  ) {
    return {
      kind: 'video',
      streamUrl: safe,
      providerLabel: sourceType === 'upload' ? 'Clip subido' : 'Video directo',
    };
  }

  try {
    const url = new URL(safe);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');

    // YouTube (watch, shorts, live, youtu.be)
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be'
    ) {
      let videoId = '';
      if (host === 'youtu.be') {
        videoId = url.pathname.split('/').filter(Boolean)[0] ?? '';
      } else if (url.pathname.startsWith('/shorts/')) {
        videoId = url.pathname.split('/')[2] ?? '';
      } else if (url.pathname.startsWith('/embed/')) {
        videoId = url.pathname.split('/')[2] ?? '';
      } else if (url.pathname.startsWith('/live/')) {
        videoId = url.pathname.split('/')[2] ?? '';
      } else {
        videoId = url.searchParams.get('v') ?? '';
      }

      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          kind: 'iframe',
          embedUrl: `https://www.youtube.com/embed/${videoId}`,
          providerLabel: 'YouTube',
        };
      }
    }

    // TikTok
    if (host.endsWith('tiktok.com')) {
      const match = url.pathname.match(/\/video\/(\d+)/);
      if (match?.[1]) {
        return {
          kind: 'iframe',
          embedUrl: `https://www.tiktok.com/embed/v2/${match[1]}`,
          providerLabel: 'TikTok',
        };
      }
      return {
        kind: 'external',
        externalUrl: safe,
        providerLabel: 'TikTok',
      };
    }

    // Twitch clips / videos
    if (host === 'twitch.tv' || host === 'clips.twitch.tv') {
      const parentHost =
        typeof window !== 'undefined' ? window.location.hostname : 'localhost';
      if (host === 'clips.twitch.tv') {
        const clipSlug = url.pathname.split('/').filter(Boolean)[0];
        if (clipSlug) {
          return {
            kind: 'iframe',
            embedUrl: `https://clips.twitch.tv/embed?clip=${encodeURIComponent(
              clipSlug
            )}&parent=${encodeURIComponent(parentHost)}`,
            providerLabel: 'Twitch Clip',
          };
        }
      }
      const videoMatch = url.pathname.match(/\/videos\/(\d+)/);
      if (videoMatch?.[1]) {
        return {
          kind: 'iframe',
          embedUrl: `https://player.twitch.tv/?video=${videoMatch[1]}&parent=${encodeURIComponent(
            parentHost
          )}&autoplay=false`,
          providerLabel: 'Twitch',
        };
      }
      return {
        kind: 'external',
        externalUrl: safe,
        providerLabel: 'Twitch',
      };
    }

    if (host.includes('kick.com')) {
      return {
        kind: 'external',
        externalUrl: safe,
        providerLabel: 'Kick',
      };
    }

    if (host.includes('instagram.com')) {
      return {
        kind: 'external',
        externalUrl: safe,
        providerLabel: 'Instagram Reels',
      };
    }

    if (host.includes('facebook.com') || host.includes('fb.watch')) {
      return {
        kind: 'external',
        externalUrl: safe,
        providerLabel: 'Facebook Gaming',
      };
    }
  } catch {
    // ignore URL parse error
  }

  return {
    kind: 'external',
    externalUrl: safe,
    providerLabel: 'Enlace de clip',
  };
}

function unwrapJoinedProfile(
  joined: SupabaseProfileRow | SupabaseProfileRow[] | null | undefined
): SupabaseProfileRow | null {
  if (!joined) return null;
  if (Array.isArray(joined)) return joined[0] ?? null;
  return joined;
}

export async function fetchAllProfilesForFounderCreatorManager(
  currentUser: UserProfile | null
): Promise<{
  ok: boolean;
  users: FounderCreatorAccountRecord[];
  errorMessage?: string;
}> {
  if (!isStrictFounderAccount(currentUser)) {
    return {
      ok: false,
      users: [],
      errorMessage:
        'Solo el Director Fundador (Eddyboom28) puede gestionar Creadores Verificados.',
    };
  }

  try {
    const res = await supabase
      .from('profiles')
      .select(
        'id, email, username, gamer_tag, cod_uid, role, avatar_url, is_vip, vip_expires_at, is_founder, is_verified_creator, founder_frame_style, gender, is_online, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(400);

    if (res.error) {
      if (isSchemaQueryError(res.error)) {
        const fallback = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(400);
        if (fallback.error) {
          return {
            ok: false,
            users: [],
            errorMessage:
              fallback.error.message ||
              'No se pudo consultar la lista de usuarios en profiles.',
          };
        }
        return {
          ok: true,
          users: mapFounderCreatorAccountRows(
            (fallback.data as SupabaseProfileRow[]) ?? []
          ),
        };
      }
      return {
        ok: false,
        users: [],
        errorMessage:
          res.error.message ||
          'No se pudo consultar la lista de usuarios en profiles.',
      };
    }

    return {
      ok: true,
      users: mapFounderCreatorAccountRows(
        (res.data as SupabaseProfileRow[]) ?? []
      ),
    };
  } catch (err) {
    return {
      ok: false,
      users: [],
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error de red al consultar usuarios.',
    };
  }
}

function mapFounderCreatorAccountRows(
  rows: SupabaseProfileRow[]
): FounderCreatorAccountRecord[] {
  const mapped = rows
    .filter((r) => Boolean(r?.id))
    .map((row): FounderCreatorAccountRecord => {
      const rawTag = String(
        row.username || row.gamer_tag || row.email?.split('@')[0] || 'Operador'
      ).trim();
      const isFounder = row.email
        ? isFounderEmail(row.email)
        : Boolean(row.is_founder) || isFounderGamerTag(rawTag);
      const gamerTag = isFounder ? FOUNDER_GAMER_TAG : rawTag;
      const vipExpiresAt = isFounder ? null : row.vip_expires_at ?? null;
      return {
        id: String(row.id),
        gamerTag,
        email: row.email ?? null,
        codUid: isFounder ? FOUNDER_COD_UID : String(row.cod_uid ?? ''),
        role: sanitizeRole(row.role),
        avatarUrl:
          sanitizeMediaUrl(row.avatar_url) ||
          (isFounder ? MEDIA_ASSETS.avatarValkyrie : MEDIA_ASSETS.avatarGhost),
        isVip: isVipActive(row.is_vip, vipExpiresAt, isFounder),
        vipExpiresAt,
        isFounder,
        isVerifiedCreator: Boolean(row.is_verified_creator),
        founderFrameStyle: isFounder
          ? normalizeFounderFrameStyle(row.founder_frame_style)
          : null,
        gender: normalizePlayerGender(row.gender) ?? (isFounder ? 'male' : null),
        isOnline: Boolean(row.is_online),
        createdAt: row.created_at ?? null,
      };
    });

  mapped.sort((a, b) => {
    if (a.isVerifiedCreator !== b.isVerifiedCreator) {
      return a.isVerifiedCreator ? -1 : 1;
    }
    if (a.isFounder !== b.isFounder) {
      return a.isFounder ? -1 : 1;
    }
    return a.gamerTag.localeCompare(b.gamerTag, 'es');
  });

  return mapped;
}

export async function setUserVerifiedCreatorStatusAsFounder(params: {
  targetUserId: string;
  isVerified: boolean;
  currentUser: UserProfile | null;
}): Promise<{ ok: boolean; message: string }> {
  if (!isStrictFounderAccount(params.currentUser)) {
    return {
      ok: false,
      message:
        'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).',
    };
  }
  if (!isSupabaseUuid(params.targetUserId)) {
    return {
      ok: false,
      message: 'ID de usuario inválido.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .update({
        is_verified_creator: params.isVerified,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.targetUserId)
      .select('id, is_verified_creator')
      .maybeSingle();

    if (error) {
      if (isSchemaQueryError(error)) {
        return {
          ok: false,
          message:
            'Falta la columna is_verified_creator en la tabla profiles de Supabase.',
        };
      }
      return {
        ok: false,
        message:
          error.message ||
          'No se pudo actualizar el estado de Creador Verificado en Supabase.',
      };
    }

    if (!data) {
      return {
        ok: false,
        message:
          'No se encontró el usuario o las políticas RLS de profiles bloquearon la actualización.',
      };
    }

    return {
      ok: true,
      message: params.isVerified
        ? '¡Creador Verificado activado!'
        : 'Verificación de creador retirada.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Error inesperado al actualizar verificación.',
    };
  }
}

function mapCreatorVideoRow(
  row: SupabaseCreatorVideoRow,
  playersById: Record<string, OtherPlayerProfile>,
  supportedIds: Set<string>
): CreatorVideoRecord | null {
  const id = String(row?.id ?? '').trim();
  const creatorId = String(
    row.creator_id || row.user_id || row.author_id || ''
  ).trim();
  const videoUrl = sanitizeMediaUrl(row.video_url || row.url);
  if (!id || !creatorId || !videoUrl) return null;

  const joined = unwrapJoinedProfile(row.profiles);
  const player = playersById[creatorId];

  const rawName = String(
    joined?.username ||
      joined?.gamer_tag ||
      row.creator_username ||
      row.creator_name ||
      player?.gamerTag ||
      joined?.email?.split('@')[0] ||
      'Creador'
  ).trim();

  const isFounder = joined?.email
    ? isFounderEmail(joined.email)
    : Boolean(
        joined?.is_founder ||
          player?.isFounder ||
          isFounderGamerTag(rawName)
      );
  const creatorName = isFounder ? FOUNDER_GAMER_TAG : rawName;
  const rankLevel = isFounder
    ? 12
    : typeof joined?.rank_level === 'number' && Number.isFinite(joined.rank_level)
    ? Math.max(1, Math.min(12, Math.floor(joined.rank_level)))
    : player?.rankLevel ?? 1;

  const creatorRankId =
    joined?.equipped_rank_id ||
    player?.equippedRankId ||
    getRankByOrder(rankLevel).id;

  const creatorVipExpiresAt = isFounder
    ? null
    : joined?.vip_expires_at ?? player?.vipExpiresAt ?? null;

  const rawSource = String(
    row.source_type || row.video_source || ''
  ).toLowerCase();
  const sourceType: CreatorVideoSourceType =
    rawSource === 'upload' ||
    videoUrl.includes('/creator-videos/') ||
    /\.(mp4|webm|mov|ogv)(\?.*)?$/i.test(videoUrl)
      ? 'upload'
      : 'link';

  const rawSupports = Number(row.supports_count ?? row.likes_count ?? 0);

  return {
    id,
    creatorId,
    creatorName,
    creatorAvatar:
      sanitizeMediaUrl(joined?.avatar_url) ||
      player?.avatarUrl ||
      MEDIA_ASSETS.avatarGhost,
    creatorRankId,
    creatorIsVip: isVipActive(
      joined?.is_vip ?? player?.isVip,
      creatorVipExpiresAt,
      isFounder
    ),
    creatorVipExpiresAt,
    creatorGender:
      normalizePlayerGender(joined?.gender ?? player?.gender) ??
      (isFounder ? 'male' : null),
    creatorIsFounder: isFounder,
    creatorIsVerifiedCreator: Boolean(
      joined?.is_verified_creator ?? player?.isVerifiedCreator ?? true
    ),
    creatorFounderFrameStyle: isFounder
      ? normalizeFounderFrameStyle(
          joined?.founder_frame_style ?? player?.founderFrameStyle
        )
      : null,
    title: String(row.title ?? '').trim() || 'Clip de Creador',
    description: String(row.description ?? '').trim(),
    videoUrl,
    sourceType,
    thumbnailUrl: sanitizeMediaUrl(row.thumbnail_url),
    supportsCount: Number.isFinite(rawSupports)
      ? Math.max(0, Math.floor(rawSupports))
      : 0,
    supportedByCurrentUser: supportedIds.has(id),
    createdAt: row.created_at ?? null,
    createdAtLabel: formatRelativeTimeLabel(row.created_at),
  };
}

export async function fetchCreatorVideosFromSupabase(
  playersById: Record<string, OtherPlayerProfile>,
  currentUserId?: string
): Promise<{
  ok: boolean;
  videos: CreatorVideoRecord[];
  errorMessage?: string;
}> {
  const supportedIds = loadLocallySupportedVideoIds(currentUserId);

  try {
    const joinedRes = await supabase
      .from('creator_videos')
      .select(
        '*, profiles:creator_id(id, email, username, gamer_tag, avatar_url, rank_level, equipped_rank_id, is_vip, vip_expires_at, gender, is_founder, is_verified_creator)'
      )
      .order('created_at', { ascending: false })
      .limit(120);

    if (!joinedRes.error && Array.isArray(joinedRes.data)) {
      const videos = (joinedRes.data as SupabaseCreatorVideoRow[])
        .map((row) => mapCreatorVideoRow(row, playersById, supportedIds))
        .filter((v): v is CreatorVideoRecord => Boolean(v));
      return { ok: true, videos };
    }

    const plainRes = await supabase
      .from('creator_videos')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(120);

    if (plainRes.error) {
      return {
        ok: false,
        videos: [],
        errorMessage:
          plainRes.error.message ||
          'No se pudieron cargar los videos de creator_videos.',
      };
    }

    const videos = ((plainRes.data as SupabaseCreatorVideoRow[]) ?? [])
      .map((row) => mapCreatorVideoRow(row, playersById, supportedIds))
      .filter((v): v is CreatorVideoRecord => Boolean(v));
    return { ok: true, videos };
  } catch (err) {
    return {
      ok: false,
      videos: [],
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error al consultar creator_videos.',
    };
  }
}

export async function createCreatorVideoInSupabase(input: {
  profile: UserProfile;
  title: string;
  description: string;
  sourceType: CreatorVideoSourceType;
  videoFile?: File | null;
  videoLink?: string;
}): Promise<{
  ok: boolean;
  video?: CreatorVideoRecord;
  errorMessage?: string;
}> {
  const canUpload =
    Boolean(input.profile.isVerifiedCreator) ||
    isStrictFounderAccount(input.profile);
  if (!canUpload) {
    return {
      ok: false,
      errorMessage:
        'Solo los Creadores Verificados o el Director Fundador pueden subir videos en Zona Creadores.',
    };
  }

  const cleanTitle = input.title.trim();
  const cleanDescription = input.description.trim();
  if (cleanTitle.length < 3) {
    return {
      ok: false,
      errorMessage: 'Ingresa un título de al menos 3 caracteres.',
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id || input.profile.id;
  if (!isSupabaseUuid(authUid)) {
    return {
      ok: false,
      errorMessage: 'Inicia sesión para subir videos.',
    };
  }

  let resolvedVideoUrl = '';
  try {
    if (input.sourceType === 'upload') {
      if (!input.videoFile) {
        return {
          ok: false,
          errorMessage: 'Selecciona un archivo de video para subir.',
        };
      }
      resolvedVideoUrl = await uploadCreatorVideoMedia(input.videoFile);
    } else {
      const normalized = normalizeExternalVideoUrl(input.videoLink ?? '');
      if (!normalized) {
        return {
          ok: false,
          errorMessage:
            'Pega un enlace válido de video o clip (https://...).',
        };
      }
      resolvedVideoUrl = normalized;
    }
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error ? err.message : 'No se pudo procesar el video.',
    };
  }

  const nowIso = new Date().toISOString();
  const candidates: Record<string, unknown>[] = [
    {
      creator_id: authUid,
      creator_username: input.profile.gamerTag,
      title: cleanTitle,
      description: cleanDescription,
      video_url: resolvedVideoUrl,
      source_type: input.sourceType,
      supports_count: 0,
      created_at: nowIso,
    },
    {
      creator_id: authUid,
      title: cleanTitle,
      description: cleanDescription,
      video_url: resolvedVideoUrl,
      source_type: input.sourceType,
      supports_count: 0,
    },
    {
      creator_id: authUid,
      title: cleanTitle,
      description: cleanDescription,
      video_url: resolvedVideoUrl,
    },
    {
      user_id: authUid,
      title: cleanTitle,
      description: cleanDescription,
      video_url: resolvedVideoUrl,
    },
  ];

  let lastError = 'No se pudo guardar el video en creator_videos.';

  for (const payload of candidates) {
    const res = await supabase
      .from('creator_videos')
      .insert(payload)
      .select('*')
      .maybeSingle();

    if (!res.error && res.data) {
      const mapped = mapCreatorVideoRow(
        res.data as SupabaseCreatorVideoRow,
        {},
        new Set()
      );
      if (mapped) {
        return {
          ok: true,
          video: {
            ...mapped,
            creatorName: input.profile.gamerTag,
            creatorAvatar: input.profile.avatarUrl,
            creatorRankId: input.profile.equippedRankId,
            creatorIsVip: isVipActive(
              input.profile.isVip,
              input.profile.vipExpiresAt,
              input.profile.isFounder
            ),
            creatorVipExpiresAt: input.profile.vipExpiresAt ?? null,
            creatorGender: input.profile.gender ?? null,
            creatorIsFounder: Boolean(input.profile.isFounder),
            creatorIsVerifiedCreator: Boolean(input.profile.isVerifiedCreator),
            creatorFounderFrameStyle: input.profile.founderFrameStyle ?? null,
          },
        };
      }
    }

    if (res.error) {
      lastError = res.error.message || lastError;
      if (!isSchemaQueryError(res.error)) {
        break;
      }
    }
  }

  return {
    ok: false,
    errorMessage: lastError,
  };
}

export async function toggleCreatorVideoSupportInSupabase(params: {
  video: CreatorVideoRecord;
  currentUserId: string;
}): Promise<{
  ok: boolean;
  nextSupported: boolean;
  nextCount: number;
}> {
  const supportedIds = loadLocallySupportedVideoIds(params.currentUserId);
  const currentlySupported = supportedIds.has(params.video.id);
  const nextSupported = !currentlySupported;
  const nextCount = Math.max(
    0,
    params.video.supportsCount + (nextSupported ? 1 : -1)
  );

  if (nextSupported) {
    supportedIds.add(params.video.id);
  } else {
    supportedIds.delete(params.video.id);
  }
  saveLocallySupportedVideoIds(params.currentUserId, supportedIds);

  try {
    const res = await supabase
      .from('creator_videos')
      .update({ supports_count: nextCount })
      .eq('id', params.video.id);

    if (res.error && isSchemaQueryError(res.error)) {
      await supabase
        .from('creator_videos')
        .update({ likes_count: nextCount })
        .eq('id', params.video.id);
    }
  } catch {
    // keep optimistic local counter if optional update fails
  }

  return {
    ok: true,
    nextSupported,
    nextCount,
  };
}

export async function deleteCreatorVideoInSupabase(params: {
  video: CreatorVideoRecord;
  currentUser: UserProfile;
}): Promise<{ ok: boolean; message: string }> {
  const isOwner = params.video.creatorId === params.currentUser.id;
  const isFounder = isStrictFounderAccount(params.currentUser);
  if (!isOwner && !isFounder) {
    return {
      ok: false,
      message: 'Solo el autor o el Director Fundador puede eliminar este video.',
    };
  }

  try {
    const { error } = await supabase
      .from('creator_videos')
      .delete()
      .eq('id', params.video.id);

    if (error) {
      return {
        ok: false,
        message:
          error.message ||
          'No se pudo eliminar el video en creator_videos.',
      };
    }

    if (params.video.sourceType === 'upload') {
      await deleteMediaFromCodlinkBucket(params.video.videoUrl).catch(() => {});
    }

    return {
      ok: true,
      message: 'Video eliminado de Zona Creadores.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Error al eliminar el video.',
    };
  }
}

export function subscribeToCreatorVideos(
  userId: string,
  onChange: () => void,
  channelSuffix = 'main'
): () => void {
  if (!userId) return () => {};
  const channel = supabase
    .channel(`codlink-creator-videos-${userId}-${channelSuffix}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'creator_videos',
      },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel).catch(() => {});
  };
}

function normalizeCreatorEventType(raw: string | null | undefined): CreatorEventType {
  const clean = String(raw ?? '').trim().toLowerCase();
  if (
    clean === 'evento_escuadra' ||
    clean === 'evento' ||
    clean === 'escuadra' ||
    clean === 'squad_event'
  ) {
    return 'evento_escuadra';
  }
  return 'sorteo';
}

function normalizeCreatorEventStatus(
  raw: string | null | undefined
): CreatorEventStatus {
  const clean = String(raw ?? '').trim().toLowerCase();
  if (clean === 'aprobado' || clean === 'approved') return 'aprobado';
  if (clean === 'rechazado' || clean === 'rejected') return 'rechazado';
  return 'pendiente';
}

export function formatCreatorEventDateLabel(raw: string | null | undefined): string {
  const clean = String(raw ?? '').trim();
  if (!clean) return 'Por confirmar';
  const parsed = Date.parse(clean);
  if (!Number.isFinite(parsed)) {
    return clean;
  }
  return new Date(parsed).toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function mapCreatorEventRow(
  row: SupabaseCreatorEventRow,
  playersById: Record<string, OtherPlayerProfile>
): CreatorEventRecord | null {
  const id = String(row?.id ?? '').trim();
  const creatorId = String(
    row.creator_id || row.user_id || row.author_id || ''
  ).trim();
  const title = String(row.title ?? '').trim();
  if (!id || !creatorId || !title) return null;

  const joined = unwrapJoinedProfile(row.profiles);
  const player = playersById[creatorId];

  const rawName = String(
    joined?.username ||
      joined?.gamer_tag ||
      row.creator_username ||
      row.creator_name ||
      player?.gamerTag ||
      joined?.email?.split('@')[0] ||
      'Creador'
  ).trim();

  const isFounder = joined?.email
    ? isFounderEmail(joined.email)
    : Boolean(
        joined?.is_founder ||
          player?.isFounder ||
          isFounderGamerTag(rawName)
      );
  const creatorName = isFounder ? FOUNDER_GAMER_TAG : rawName;
  const rankLevel = isFounder
    ? 12
    : typeof joined?.rank_level === 'number' && Number.isFinite(joined.rank_level)
    ? Math.max(1, Math.min(12, Math.floor(joined.rank_level)))
    : player?.rankLevel ?? 1;

  const creatorRankId =
    joined?.equipped_rank_id ||
    player?.equippedRankId ||
    getRankByOrder(rankLevel).id;

  const creatorVipExpiresAt = isFounder
    ? null
    : joined?.vip_expires_at ?? player?.vipExpiresAt ?? null;

  const prizeOrRules = String(
    row.prize_rules ||
      row.prize_or_rules ||
      row.prize ||
      row.rules ||
      ''
  ).trim();
  const eventDate = String(row.event_date || row.scheduled_at || '').trim();

  return {
    id,
    creatorId,
    creatorName,
    creatorAvatar:
      sanitizeMediaUrl(joined?.avatar_url) ||
      player?.avatarUrl ||
      MEDIA_ASSETS.avatarGhost,
    creatorRankId,
    creatorIsVip: isVipActive(
      joined?.is_vip ?? player?.isVip,
      creatorVipExpiresAt,
      isFounder
    ),
    creatorVipExpiresAt,
    creatorGender:
      normalizePlayerGender(joined?.gender ?? player?.gender) ??
      (isFounder ? 'male' : null),
    creatorIsFounder: isFounder,
    creatorIsVerifiedCreator: Boolean(
      joined?.is_verified_creator ?? player?.isVerifiedCreator ?? true
    ),
    creatorFounderFrameStyle: isFounder
      ? normalizeFounderFrameStyle(
          joined?.founder_frame_style ?? player?.founderFrameStyle
        )
      : null,
    eventType: normalizeCreatorEventType(row.event_type || row.type),
    title,
    description: String(row.description ?? '').trim(),
    prizeOrRules,
    eventDate,
    eventDateLabel: formatCreatorEventDateLabel(eventDate),
    status: normalizeCreatorEventStatus(row.status),
    createdAt: row.created_at ?? null,
    createdAtLabel: formatRelativeTimeLabel(row.created_at),
  };
}

export async function fetchCreatorEventsFromSupabase(
  playersById: Record<string, OtherPlayerProfile>,
  currentUser: UserProfile | null
): Promise<{
  ok: boolean;
  events: CreatorEventRecord[];
  errorMessage?: string;
}> {
  const isFounder = isStrictFounderAccount(currentUser);
  const canSeeOwnPending = Boolean(currentUser?.isVerifiedCreator) || isFounder;

  const filterVisible = (list: CreatorEventRecord[]): CreatorEventRecord[] => {
    if (isFounder) return list;
    return list.filter((ev) => {
      if (ev.status === 'aprobado') return true;
      if (canSeeOwnPending && currentUser && ev.creatorId === currentUser.id) {
        return true;
      }
      return false;
    });
  };

  try {
    const joinedRes = await supabase
      .from('creator_events')
      .select(
        '*, profiles:creator_id(id, email, username, gamer_tag, avatar_url, rank_level, equipped_rank_id, is_vip, vip_expires_at, gender, is_founder, is_verified_creator)'
      )
      .order('created_at', { ascending: false })
      .limit(120);

    if (!joinedRes.error && Array.isArray(joinedRes.data)) {
      const mapped = (joinedRes.data as SupabaseCreatorEventRow[])
        .map((row) => mapCreatorEventRow(row, playersById))
        .filter((ev): ev is CreatorEventRecord => Boolean(ev));
      return { ok: true, events: filterVisible(mapped) };
    }

    const plainRes = await supabase
      .from('creator_events')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(120);

    if (plainRes.error) {
      return {
        ok: false,
        events: [],
        errorMessage:
          plainRes.error.message ||
          'No se pudieron cargar los sorteos y eventos de creator_events.',
      };
    }

    const mapped = ((plainRes.data as SupabaseCreatorEventRow[]) ?? [])
      .map((row) => mapCreatorEventRow(row, playersById))
      .filter((ev): ev is CreatorEventRecord => Boolean(ev));
    return { ok: true, events: filterVisible(mapped) };
  } catch (err) {
    return {
      ok: false,
      events: [],
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error al consultar creator_events.',
    };
  }
}

export async function createCreatorEventProposalInSupabase(input: {
  profile: UserProfile;
  eventType: CreatorEventType;
  title: string;
  description: string;
  prizeOrRules: string;
  eventDate: string;
}): Promise<{
  ok: boolean;
  event?: CreatorEventRecord;
  errorMessage?: string;
}> {
  const canPropose =
    Boolean(input.profile.isVerifiedCreator) ||
    isStrictFounderAccount(input.profile);
  if (!canPropose) {
    return {
      ok: false,
      errorMessage:
        'Solo los Creadores Verificados o el Director Fundador pueden proponer sorteos o eventos de escuadra.',
    };
  }

  const cleanTitle = input.title.trim();
  const cleanDescription = input.description.trim();
  const cleanPrizeOrRules = input.prizeOrRules.trim();
  const cleanEventDate = input.eventDate.trim();

  if (cleanTitle.length < 3) {
    return {
      ok: false,
      errorMessage: 'Ingresa un título de al menos 3 caracteres.',
    };
  }
  if (cleanDescription.length < 5) {
    return {
      ok: false,
      errorMessage: 'Describe brevemente de qué trata el sorteo o evento.',
    };
  }
  if (cleanPrizeOrRules.length < 3) {
    return {
      ok: false,
      errorMessage: 'Indica el premio y/o las reglas de participación.',
    };
  }
  if (!cleanEventDate) {
    return {
      ok: false,
      errorMessage: 'Selecciona o escribe la fecha del sorteo o evento.',
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id || input.profile.id;
  if (!isSupabaseUuid(authUid)) {
    return {
      ok: false,
      errorMessage: 'Inicia sesión para enviar la propuesta.',
    };
  }

  const nowIso = new Date().toISOString();
  const candidates: Record<string, unknown>[] = [
    {
      creator_id: authUid,
      creator_username: input.profile.gamerTag,
      event_type: input.eventType,
      title: cleanTitle,
      description: cleanDescription,
      prize_rules: cleanPrizeOrRules,
      event_date: cleanEventDate,
      status: 'pendiente',
      created_at: nowIso,
    },
    {
      creator_id: authUid,
      event_type: input.eventType,
      title: cleanTitle,
      description: cleanDescription,
      prize_or_rules: cleanPrizeOrRules,
      event_date: cleanEventDate,
      status: 'pendiente',
    },
    {
      creator_id: authUid,
      event_type: input.eventType,
      title: cleanTitle,
      description: cleanDescription,
      prize_rules: cleanPrizeOrRules,
      event_date: cleanEventDate,
      status: 'pendiente',
    },
    {
      creator_id: authUid,
      type: input.eventType,
      title: cleanTitle,
      description: cleanDescription,
      rules: cleanPrizeOrRules,
      event_date: cleanEventDate,
      status: 'pendiente',
    },
    {
      user_id: authUid,
      event_type: input.eventType,
      title: cleanTitle,
      description: cleanDescription,
      prize_rules: cleanPrizeOrRules,
      event_date: cleanEventDate,
      status: 'pendiente',
    },
  ];

  let lastError = 'No se pudo guardar la propuesta en creator_events.';

  for (const payload of candidates) {
    const res = await supabase
      .from('creator_events')
      .insert(payload)
      .select('*')
      .maybeSingle();

    if (!res.error && res.data) {
      const mapped = mapCreatorEventRow(
        res.data as SupabaseCreatorEventRow,
        {}
      );
      if (mapped) {
        return {
          ok: true,
          event: {
            ...mapped,
            creatorName: input.profile.gamerTag,
            creatorAvatar: input.profile.avatarUrl,
            creatorRankId: input.profile.equippedRankId,
            creatorIsVip: isVipActive(
              input.profile.isVip,
              input.profile.vipExpiresAt,
              input.profile.isFounder
            ),
            creatorVipExpiresAt: input.profile.vipExpiresAt ?? null,
            creatorGender: input.profile.gender ?? null,
            creatorIsFounder: Boolean(input.profile.isFounder),
            creatorIsVerifiedCreator: Boolean(input.profile.isVerifiedCreator),
            creatorFounderFrameStyle: input.profile.founderFrameStyle ?? null,
            prizeOrRules: mapped.prizeOrRules || cleanPrizeOrRules,
            eventDate: mapped.eventDate || cleanEventDate,
            eventDateLabel: formatCreatorEventDateLabel(
              mapped.eventDate || cleanEventDate
            ),
            status: 'pendiente',
          },
        };
      }
    }

    if (res.error) {
      lastError = res.error.message || lastError;
      if (!isSchemaQueryError(res.error)) {
        break;
      }
    }
  }

  return {
    ok: false,
    errorMessage: lastError,
  };
}

export async function updateCreatorEventStatusAsFounder(params: {
  event: CreatorEventRecord;
  nextStatus: 'aprobado' | 'rechazado';
  currentUser: UserProfile | null;
}): Promise<{ ok: boolean; message: string }> {
  if (!isStrictFounderAccount(params.currentUser)) {
    return {
      ok: false,
      message:
        'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).',
    };
  }

  const nowIso = new Date().toISOString();
  const payloads: Record<string, unknown>[] = [
    {
      status: params.nextStatus,
      reviewed_by: params.currentUser?.id ?? null,
      reviewed_at: nowIso,
      updated_at: nowIso,
    },
    {
      status: params.nextStatus,
      updated_at: nowIso,
    },
    {
      status: params.nextStatus,
    },
  ];

  let lastError = 'No se pudo actualizar el estado en creator_events.';

  for (const payload of payloads) {
    const res = await supabase
      .from('creator_events')
      .update(payload)
      .eq('id', params.event.id)
      .select('id, status')
      .maybeSingle();

    if (!res.error && res.data) {
      return {
        ok: true,
        message:
          params.nextStatus === 'aprobado'
            ? 'Propuesta aprobada y publicada en Zona Creadores.'
            : 'Propuesta rechazada.',
      };
    }

    if (res.error) {
      lastError = res.error.message || lastError;
      if (!isSchemaQueryError(res.error)) {
        break;
      }
    }
  }

  return {
    ok: false,
    message: lastError,
  };
}

export async function deleteCreatorEventAsFounder(params: {
  event: CreatorEventRecord;
  currentUser: UserProfile | null;
}): Promise<{ ok: boolean; message: string }> {
  if (!isStrictFounderAccount(params.currentUser)) {
    return {
      ok: false,
      message:
        'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).',
    };
  }

  try {
    const { error } = await supabase
      .from('creator_events')
      .delete()
      .eq('id', params.event.id);

    if (error) {
      return {
        ok: false,
        message:
          error.message ||
          'No se pudo eliminar la propuesta en creator_events.',
      };
    }

    return {
      ok: true,
      message: 'Propuesta eliminada correctamente.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Error al eliminar la propuesta.',
    };
  }
}

export function subscribeToCreatorEvents(
  userId: string,
  onChange: () => void,
  channelSuffix = 'main'
): () => void {
  if (!userId) return () => {};
  const channel = supabase
    .channel(`codlink-creator-events-${userId}-${channelSuffix}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'creator_events',
      },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel).catch(() => {});
  };
}

