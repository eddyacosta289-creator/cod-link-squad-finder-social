import { MEDIA_ASSETS } from '../data/assetRegistry';
import { getRankByOrder } from '../data/ranks';
import {
  SupabaseCreatorEventParticipantRow,
  SupabaseCreatorEventRow,
  SupabaseCreatorVideoRow,
  SupabaseProfileRow,
  ensureActiveSupabaseSession,
  formatSupabaseError,
  supabase,
} from '../lib/supabase';
import {
  CreatorApplicationStatus,
  CreatorEventDurationDays,
  CreatorEventParticipantPaymentStatus,
  CreatorEventParticipantRecord,
  CreatorEventRecord,
  CreatorEventStatus,
  CreatorEventType,
  CreatorMainPlatform,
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
  uploadEventCoverMedia,
} from './mediaStorageService';
import { isSupabaseUuid } from './progressionService';
import {
  FOUNDER_COD_UID,
  FOUNDER_GAMER_TAG,
  isFounderEmail,
  isFounderGamerTag,
  isStrictFounderAccount,
  isVipActive,
  normalizeCreatorApplicationStatus,
  normalizeCreatorPlatform,
  normalizeFounderFrameStyle,
  normalizePlayerGender,
  sanitizeCreatorPlatformUrl,
  sanitizeSocialProfileUrl,
} from './sessionService';
import { verifyCurrentSessionIsStrictFounder } from './walletService';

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
    err.code === '23514' ||
    err.code === '23502' ||
    err.code === '22007' ||
    /relationship|column .* does not exist|schema cache|could not find the table|check constraint|null value in column|invalid input syntax for type timestamp/i.test(
      err.message ?? ''
    )
  );
}

function extractMissingColumnFromCreatorError(
  err: { code?: string; message?: string } | null
): string | null {
  const msg = err?.message ?? '';
  const pgrstMatch = msg.match(/Could not find the '([^']+)' column/i);
  if (pgrstMatch?.[1]) return pgrstMatch[1];
  const pgMatch = msg.match(
    /column "?([a-zA-Z0-9_]+)"? (?:of relation "[^"]+" )?does not exist/i
  );
  if (pgMatch?.[1]) return pgMatch[1];
  return null;
}

export function parseNumericEntryFee(
  raw: string | number | null | undefined
): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Number(raw.toFixed(2)) : 0;
  }
  const str = String(raw ?? '').trim();
  if (!str) return 0;
  const lower = str.toLowerCase();
  if (
    lower === 'gratis' ||
    lower === 'free' ||
    lower === 'sin costo' ||
    lower === 'ninguna'
  ) {
    return 0;
  }
  let numericStr = str.replace(/[^0-9.,]/g, '');
  if (!numericStr) return 0;

  if (numericStr.includes(',') && !numericStr.includes('.')) {
    numericStr = /,\d{1,2}$/.test(numericStr)
      ? numericStr.replace(',', '.')
      : numericStr.replace(/,/g, '');
  } else if (numericStr.includes(',') && numericStr.includes('.')) {
    numericStr = numericStr.replace(/,/g, '');
  }

  const dotParts = numericStr.split('.');
  const normalized =
    dotParts.length > 1
      ? `${dotParts[0]}.${dotParts.slice(1).join('')}`
      : dotParts[0];

  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Number(parsed.toFixed(2));
}

export function formatEntryFeeDisplay(
  numericFee: number,
  rawInput?: string | number | null
): string {
  if (!Number.isFinite(numericFee) || numericFee <= 0) {
    return 'Gratis';
  }
  const formatted = Number.isInteger(numericFee)
    ? String(numericFee)
    : numericFee.toFixed(2);
  const rawStr = typeof rawInput === 'string' ? rawInput.trim() : '';
  if (rawStr && /[a-zA-Z]{2,}/.test(rawStr) && !/^[$€]?\s*\d+([.,]\d+)?\s*(usd)?$/i.test(rawStr)) {
    return rawStr;
  }
  return `$${formatted} USD`;
}

function getLocalDraftEventIdsStorageKey(userId: string): string {
  return `codlink-local-draft-events-${userId}`;
}

function loadLocalDraftEventIds(userId?: string): Set<string> {
  if (!userId || typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(
      getLocalDraftEventIdsStorageKey(userId)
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

function markLocalDraftEventId(
  userId: string | undefined,
  eventId: string,
  isDraft: boolean
): void {
  if (!userId || !eventId || typeof window === 'undefined') return;
  try {
    const ids = loadLocalDraftEventIds(userId);
    if (isDraft) {
      ids.add(eventId);
    } else {
      ids.delete(eventId);
    }
    window.localStorage.setItem(
      getLocalDraftEventIdsStorageKey(userId),
      JSON.stringify(Array.from(ids).slice(-200))
    );
  } catch {
    // ignore storage quota errors
  }
}

function formatFlyerUploadError(err: unknown): string {
  const raw = formatSupabaseError(err);
  if (/image_decode_failed/i.test(raw)) {
    return 'No se pudo decodificar la imagen en este dispositivo (image_decode_failed). Puedes guardar el borrador sin flyer y reintentar con otra imagen JPG o PNG.';
  }
  return raw;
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
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      users: [],
      errorMessage:
        founderCheck.errorMessage ||
        'Solo el Director Fundador (Eddyboom28) puede gestionar Creadores Verificados.',
    };
  }

  try {
    const res = await supabase
      .from('profiles')
      .select(
        'id, email, username, gamer_tag, cod_uid, role, avatar_url, is_vip, vip_expires_at, is_founder, is_creator, is_verified_creator, creator_status, creator_platform, creator_display_name, creator_channel_url, creator_bio, creator_requested_at, creator_activated_at, whatsapp_url, tiktok_url, facebook_url, founder_frame_style, gender, is_online, created_at'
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

function parseCreatorMetadataFromRow(row: SupabaseProfileRow): {
  creatorPlatform?: CreatorMainPlatform | string;
  creatorDisplayName?: string;
  creatorChannelUrl?: string;
  creatorBio?: string;
  whatsappUrl?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
} {
  let rawBio = typeof row.creator_bio === 'string' ? row.creator_bio.trim() : '';
  let creatorPlatform: CreatorMainPlatform | string | undefined =
    normalizeCreatorPlatform(row.creator_platform) ??
    (typeof row.creator_platform === 'string' && row.creator_platform.trim()
      ? row.creator_platform.trim()
      : undefined);
  let creatorDisplayName =
    typeof row.creator_display_name === 'string' && row.creator_display_name.trim()
      ? row.creator_display_name.trim()
      : undefined;

  const platMatch = rawBio.match(/\[Plataforma:\s*([^\]]+)\]/i);
  if (platMatch?.[1]) {
    if (!creatorPlatform) {
      creatorPlatform = normalizeCreatorPlatform(platMatch[1]) ?? platMatch[1].trim();
    }
    rawBio = rawBio.replace(platMatch[0], '').trim();
  }

  const nameMatch = rawBio.match(/\[Comunidad:\s*([^\]]+)\]/i);
  if (nameMatch?.[1]) {
    if (!creatorDisplayName) {
      creatorDisplayName = nameMatch[1].trim();
    }
    rawBio = rawBio.replace(nameMatch[0], '').trim();
  }

  let fallbackChannel: string | undefined;
  const canalMatch = rawBio.match(/\[Canal:\s*(https?:\/\/[^\s\]]+)\]/i);
  if (canalMatch?.[1]) {
    fallbackChannel = canalMatch[1].trim();
    rawBio = rawBio.replace(canalMatch[0], '').trim();
  }

  const whatsappUrl = sanitizeSocialProfileUrl('whatsapp', row.whatsapp_url);
  const tiktokUrl = sanitizeSocialProfileUrl('tiktok', row.tiktok_url);
  const facebookUrl = sanitizeSocialProfileUrl('facebook', row.facebook_url);

  const normalizedPlat = normalizeCreatorPlatform(creatorPlatform);
  let creatorChannelUrl: string | undefined;
  if (typeof row.creator_channel_url === 'string' && row.creator_channel_url.trim()) {
    creatorChannelUrl = normalizedPlat
      ? sanitizeCreatorPlatformUrl(normalizedPlat, row.creator_channel_url)
      : sanitizeMediaUrl(row.creator_channel_url);
  }
  if (!creatorChannelUrl) {
    if (normalizedPlat === 'TikTok') creatorChannelUrl = tiktokUrl;
    else if (normalizedPlat === 'Facebook') creatorChannelUrl = facebookUrl;
    else if (fallbackChannel) {
      creatorChannelUrl = normalizedPlat
        ? sanitizeCreatorPlatformUrl(normalizedPlat, fallbackChannel)
        : sanitizeMediaUrl(fallbackChannel);
    }
  }

  return {
    creatorPlatform,
    creatorDisplayName,
    creatorChannelUrl,
    creatorBio: rawBio || undefined,
    whatsappUrl,
    tiktokUrl,
    facebookUrl,
  };
}

function mapFounderCreatorAccountRows(
  rows: SupabaseProfileRow[]
): FounderCreatorAccountRecord[] {
  const mapped = rows
    .filter((r) => Boolean(r?.id))
    .map((row): FounderCreatorAccountRecord => {
      const rawTag = String(
        row.gamer_tag ||
          row.username ||
          row.display_name ||
          row.full_name ||
          row.email?.split('@')[0] ||
          'Operador'
      ).trim();
      const isFounder = row.email
        ? isFounderEmail(row.email)
        : Boolean(row.is_founder) || isFounderGamerTag(rawTag);
      const gamerTag = isFounder ? FOUNDER_GAMER_TAG : rawTag;
      const vipExpiresAt = isFounder ? null : row.vip_expires_at ?? null;
      const isVerifiedCreator = Boolean(
        row.is_creator || row.is_verified_creator
      );
      const parsedMeta = parseCreatorMetadataFromRow(row);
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
        isCreator: isVerifiedCreator,
        isVerifiedCreator,
        creatorStatus: normalizeCreatorApplicationStatus(
          row.creator_status,
          isVerifiedCreator
        ),
        creatorPlatform: parsedMeta.creatorPlatform,
        creatorDisplayName: parsedMeta.creatorDisplayName,
        creatorChannelUrl: parsedMeta.creatorChannelUrl,
        creatorBio: parsedMeta.creatorBio,
        creatorRequestedAt: row.creator_requested_at ?? null,
        creatorActivatedAt: row.creator_activated_at ?? null,
        creatorPaymentRef:
          typeof row.creator_payment_ref === 'string' &&
          row.creator_payment_ref.trim()
            ? row.creator_payment_ref.trim()
            : undefined,
        creatorFeePaid: Boolean(row.creator_fee_paid),
        creatorPayoutInfo:
          typeof row.creator_payout_info === 'string' &&
          row.creator_payout_info.trim()
            ? row.creator_payout_info.trim()
            : undefined,
        creatorPaymentMethod:
          typeof row.creator_payment_method === 'string' &&
          row.creator_payment_method.trim()
            ? row.creator_payment_method.trim()
            : undefined,
        whatsappUrl: parsedMeta.whatsappUrl,
        tiktokUrl: parsedMeta.tiktokUrl,
        facebookUrl: parsedMeta.facebookUrl,
        founderFrameStyle: isFounder
          ? normalizeFounderFrameStyle(row.founder_frame_style)
          : null,
        gender: normalizePlayerGender(row.gender) ?? (isFounder ? 'male' : null),
        isBanned: isFounder ? false : Boolean(row.is_banned),
        banReason: isFounder ? null : row.ban_reason ?? null,
        bannedAt: isFounder ? null : row.banned_at ?? null,
        isOnline: Boolean(row.is_online),
        createdAt: row.created_at ?? null,
      };
    });

  mapped.sort((a, b) => {
    const reqA = a.creatorRequestedAt ? Date.parse(a.creatorRequestedAt) : 0;
    const reqB = b.creatorRequestedAt ? Date.parse(b.creatorRequestedAt) : 0;
    if (reqA !== reqB) return reqB - reqA;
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

export interface QuickCreatorApplicationInput {
  creatorPlatform: CreatorMainPlatform;
  channelUrl: string;
  contactBackupInput?: string;
  whatsappInput?: string;
  creatorDisplayName?: string;
  creatorBio: string;
}

function resolveCreatorBackupContact(rawInput: string): {
  ok: boolean;
  kind: 'whatsapp' | 'facebook' | null;
  url?: string;
  message?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: true, kind: null, url: undefined };
  }

  const looksLikeFacebook =
    /(?:facebook\.com|fb\.com|fb\.watch|m\.facebook\.com|fb\.me)/i.test(
      trimmed
    ) || /^(?:fb:|facebook:)/i.test(trimmed);

  if (looksLikeFacebook) {
    const cleanedFb = trimmed.replace(/^(?:fb:|facebook:)\s*/i, '').trim();
    const fbUrl = sanitizeSocialProfileUrl('facebook', cleanedFb);
    if (!fbUrl) {
      return {
        ok: false,
        kind: null,
        message:
          'Enlace de Facebook de respaldo inválido. Usa https://www.facebook.com/tupagina.',
      };
    }
    return { ok: true, kind: 'facebook', url: fbUrl };
  }

  const waUrl = sanitizeSocialProfileUrl('whatsapp', trimmed);
  if (!waUrl) {
    return {
      ok: false,
      kind: null,
      message:
        'Enlace de contacto/respaldo inválido. Usa WhatsApp (https://wa.me/... o teléfono) o Facebook (https://www.facebook.com/...).',
    };
  }
  return { ok: true, kind: 'whatsapp', url: waUrl };
}

export async function submitCreatorVerificationRequestInSupabase(
  profile: UserProfile,
  input: QuickCreatorApplicationInput
): Promise<{
  ok: boolean;
  message: string;
  creatorStatus?: CreatorApplicationStatus;
  creatorPlatform?: CreatorMainPlatform;
  creatorDisplayName?: string;
  creatorChannelUrl?: string;
  creatorBio?: string;
  creatorRequestedAt?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
  whatsappUrl?: string;
}> {
  if (isStrictFounderAccount(profile)) {
    return {
      ok: false,
      message: 'El Director Fundador ya posee acceso total en COD LINK.',
    };
  }
  if (profile.isCreator || profile.isVerifiedCreator) {
    return {
      ok: false,
      message: 'Tu cuenta ya cuenta con la activación de Creador Verificado.',
    };
  }

  const platform =
    normalizeCreatorPlatform(input.creatorPlatform) ?? 'TikTok';
  const cleanChannelUrl = sanitizeCreatorPlatformUrl(
    platform,
    input.channelUrl
  );
  if (!cleanChannelUrl) {
    return {
      ok: false,
      message: `Ingresa un enlace o usuario válido para ${platform} (ej. https://...).`,
    };
  }

  const rawBackup = (
    input.contactBackupInput ??
    input.whatsappInput ??
    ''
  ).trim();
  const backupContact = resolveCreatorBackupContact(rawBackup);
  if (!backupContact.ok) {
    return {
      ok: false,
      message:
        backupContact.message ??
        'Enlace de contacto/respaldo inválido.',
    };
  }

  const cleanBio = input.creatorBio.trim().slice(0, 140);
  if (cleanBio.length < 2) {
    return {
      ok: false,
      message:
        'Ingresa tu nombre/ID en el juego o una nota breve (mínimo 2 caracteres).',
    };
  }

  const cleanDisplayName = (
    input.creatorDisplayName?.trim() ||
    profile.creatorDisplayName?.trim() ||
    profile.gamerTag ||
    'Operador'
  ).slice(0, 60);

  const sessionRes = await ensureActiveSupabaseSession();
  const authUid = sessionRes.userId || profile.id;
  if (!isSupabaseUuid(authUid)) {
    return {
      ok: false,
      message:
        sessionRes.errorMessage ||
        'Inicia sesión con tu cuenta para enviar tu solicitud.',
    };
  }

  const nextTiktokUrl =
    platform === 'TikTok' ? cleanChannelUrl : profile.tiktokUrl;
  const nextFacebookUrl =
    backupContact.kind === 'facebook'
      ? backupContact.url
      : platform === 'Facebook'
      ? cleanChannelUrl
      : profile.facebookUrl;
  const nextWhatsappUrl =
    backupContact.kind === 'whatsapp'
      ? backupContact.url
      : profile.whatsappUrl;

  const nowIso = new Date().toISOString();
  const dynamicPayload: Record<string, unknown> = {
    creator_status: 'pending',
    creator_platform: platform,
    creator_display_name: cleanDisplayName,
    creator_channel_url: cleanChannelUrl,
    creator_bio: cleanBio,
    creator_requested_at: nowIso,
    tiktok_url: nextTiktokUrl ?? null,
    facebook_url: nextFacebookUrl ?? null,
    whatsapp_url: nextWhatsappUrl ?? null,
    updated_at: nowIso,
  };

  const strippedColumns = new Set<string>();
  let lastError = 'No se pudo enviar tu solicitud de Creador de Contenido.';

  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (
      strippedColumns.has('creator_platform') ||
      strippedColumns.has('creator_display_name') ||
      (strippedColumns.has('creator_channel_url') &&
        platform !== 'TikTok' &&
        platform !== 'Facebook')
    ) {
      const tags: string[] = [];
      if (strippedColumns.has('creator_platform')) {
        tags.push(`[Plataforma: ${platform}]`);
      }
      if (strippedColumns.has('creator_display_name')) {
        tags.push(`[Comunidad: ${cleanDisplayName}]`);
      }
      if (
        strippedColumns.has('creator_channel_url') &&
        platform !== 'TikTok' &&
        platform !== 'Facebook'
      ) {
        tags.push(`[Canal: ${cleanChannelUrl}]`);
      }
      dynamicPayload.creator_bio =
        tags.length > 0 ? `${cleanBio}\n${tags.join(' ')}` : cleanBio;
    }

    const res = await supabase
      .from('profiles')
      .update(dynamicPayload)
      .eq('id', authUid)
      .select('id, creator_status, creator_bio, creator_requested_at')
      .maybeSingle();

    if (!res.error && res.data) {
      return {
        ok: true,
        message:
          '¡Solicitud enviada! Quedó en revisión por el equipo fundador.',
        creatorStatus: 'pending',
        creatorPlatform: platform,
        creatorDisplayName: cleanDisplayName,
        creatorChannelUrl: cleanChannelUrl,
        creatorBio: cleanBio,
        creatorRequestedAt: nowIso,
        tiktokUrl: nextTiktokUrl,
        facebookUrl: nextFacebookUrl,
        whatsappUrl: nextWhatsappUrl,
      };
    }

    if (res.error) {
      lastError = formatSupabaseError(res.error) || lastError;
      const missingCol = extractMissingColumnFromCreatorError(res.error);
      if (missingCol && missingCol in dynamicPayload) {
        strippedColumns.add(missingCol);
        delete dynamicPayload[missingCol];
        continue;
      }
      if (!isSchemaQueryError(res.error)) {
        break;
      }
      break;
    }
  }

  return {
    ok: false,
    message: lastError,
  };
}

export async function updateCreatorPayoutSettingsInSupabase(params: {
  profile: UserProfile;
  paymentMethod: string;
  payoutInfo: string;
}): Promise<{
  ok: boolean;
  message: string;
  paymentMethod?: string;
  payoutInfo?: string;
}> {
  const cleanMethod = params.paymentMethod.trim() || 'PayPal / Binance Pay';
  const cleanInfo = params.payoutInfo.trim();
  if (cleanInfo.length < 5) {
    return {
      ok: false,
      message:
        'Ingresa tu dato de cobro (correo PayPal, ID Binance, Nequi, Zelle, etc.).',
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id || params.profile.id;
  if (!isSupabaseUuid(authUid)) {
    return {
      ok: false,
      message: 'Inicia sesión para guardar tu método de cobro.',
    };
  }

  const nowIso = new Date().toISOString();
  const payloads: Record<string, unknown>[] = [
    {
      creator_payment_method: cleanMethod,
      creator_payout_info: cleanInfo,
      updated_at: nowIso,
    },
    {
      creator_payout_info: `${cleanMethod}: ${cleanInfo}`,
      updated_at: nowIso,
    },
    {
      creator_payout_info: cleanInfo,
    },
  ];

  let lastError = 'No se pudo guardar tus datos de cobro.';
  for (const payload of payloads) {
    const res = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', authUid)
      .select('id')
      .maybeSingle();

    if (!res.error && res.data) {
      return {
        ok: true,
        message: 'Datos de cobro guardados correctamente.',
        paymentMethod: cleanMethod,
        payoutInfo: cleanInfo,
      };
    }
    if (res.error) {
      lastError = res.error.message || lastError;
      if (!isSchemaQueryError(res.error)) break;
    }
  }

  return { ok: false, message: lastError };
}

export async function fetchPendingCreatorRequestsForFounder(
  currentUser: UserProfile | null
): Promise<{
  ok: boolean;
  requests: FounderCreatorAccountRecord[];
  errorMessage?: string;
}> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      requests: [],
      errorMessage:
        founderCheck.errorMessage ||
        'Solo el Director Fundador (Eddyboom28) puede revisar solicitudes de creador.',
    };
  }

  try {
    const res = await supabase
      .from('profiles')
      .select(
        'id, email, username, gamer_tag, cod_uid, role, avatar_url, is_vip, vip_expires_at, is_founder, is_creator, is_verified_creator, creator_status, creator_platform, creator_display_name, creator_channel_url, creator_bio, creator_requested_at, creator_activated_at, creator_payment_ref, creator_fee_paid, creator_payout_info, creator_payment_method, whatsapp_url, tiktok_url, facebook_url, founder_frame_style, gender, is_online, created_at'
      )
      .in('creator_status', ['pending', 'in_review'])
      .order('creator_requested_at', { ascending: false })
      .limit(100);

    if (!res.error) {
      const mapped = mapFounderCreatorAccountRows(
        (res.data as SupabaseProfileRow[]) ?? []
      ).filter(
        (u) =>
          !u.isFounder &&
          (u.creatorStatus === 'pending' || u.creatorStatus === 'in_review')
      );
      return { ok: true, requests: mapped };
    }

    if (isSchemaQueryError(res.error)) {
      const fallback = await supabase
        .from('profiles')
        .select('*')
        .in('creator_status', ['pending', 'in_review'])
        .limit(100);
      if (fallback.error) {
        return {
          ok: false,
          requests: [],
          errorMessage:
            fallback.error.message ||
            'No se pudieron consultar las solicitudes de creador.',
        };
      }
      const mapped = mapFounderCreatorAccountRows(
        (fallback.data as SupabaseProfileRow[]) ?? []
      ).filter(
        (u) =>
          !u.isFounder &&
          (u.creatorStatus === 'pending' || u.creatorStatus === 'in_review')
      );
      return { ok: true, requests: mapped };
    }

    return {
      ok: false,
      requests: [],
      errorMessage:
        res.error.message ||
        'No se pudieron consultar las solicitudes de creador.',
    };
  } catch (err) {
    return {
      ok: false,
      requests: [],
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error de red al consultar solicitudes.',
    };
  }
}

export async function fetchAllCreatorRequestsForFounder(
  currentUser: UserProfile | null
): Promise<{
  ok: boolean;
  requests: FounderCreatorAccountRecord[];
  errorMessage?: string;
}> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      requests: [],
      errorMessage:
        founderCheck.errorMessage ||
        'Solo el Director Fundador (Eddyboom28) puede consultar solicitudes de creador.',
    };
  }

  try {
    const res = await supabase
      .from('profiles')
      .select(
        'id, email, username, gamer_tag, cod_uid, role, avatar_url, is_vip, vip_expires_at, is_founder, is_creator, is_verified_creator, creator_status, creator_platform, creator_display_name, creator_channel_url, creator_bio, creator_requested_at, creator_activated_at, creator_payment_ref, creator_fee_paid, creator_payout_info, creator_payment_method, whatsapp_url, tiktok_url, facebook_url, founder_frame_style, gender, is_online, created_at'
      )
      .in('creator_status', ['pending', 'in_review', 'approved', 'rejected'])
      .order('creator_requested_at', { ascending: false })
      .limit(120);

    if (!res.error) {
      const mapped = mapFounderCreatorAccountRows(
        (res.data as SupabaseProfileRow[]) ?? []
      ).filter(
        (u) =>
          !u.isFounder &&
          (u.creatorStatus === 'pending' ||
            u.creatorStatus === 'in_review' ||
            u.creatorStatus === 'rejected' ||
            (u.creatorStatus === 'approved' && Boolean(u.creatorRequestedAt)))
      );
      return { ok: true, requests: mapped };
    }

    if (isSchemaQueryError(res.error)) {
      const fallback = await supabase
        .from('profiles')
        .select('*')
        .in('creator_status', ['pending', 'in_review', 'approved', 'rejected'])
        .limit(120);
      if (fallback.error) {
        return {
          ok: false,
          requests: [],
          errorMessage:
            fallback.error.message ||
            'No se pudieron consultar las solicitudes de creador.',
        };
      }
      const mapped = mapFounderCreatorAccountRows(
        (fallback.data as SupabaseProfileRow[]) ?? []
      ).filter(
        (u) =>
          !u.isFounder &&
          (u.creatorStatus === 'pending' ||
            u.creatorStatus === 'in_review' ||
            u.creatorStatus === 'rejected' ||
            (u.creatorStatus === 'approved' && Boolean(u.creatorRequestedAt)))
      );
      return { ok: true, requests: mapped };
    }

    return {
      ok: false,
      requests: [],
      errorMessage:
        res.error.message ||
        'No se pudieron consultar las solicitudes de creador.',
    };
  } catch (err) {
    return {
      ok: false,
      requests: [],
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Error de red al consultar solicitudes.',
    };
  }
}

export async function searchProfilesForCreatorBadgeAsFounder(params: {
  query: string;
  currentUser: UserProfile | null;
}): Promise<{
  ok: boolean;
  users: FounderCreatorAccountRecord[];
  errorMessage?: string;
}> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      users: [],
      errorMessage:
        founderCheck.errorMessage ||
        'Solo el Director Fundador (Eddyboom28) puede buscar usuarios para asignar insignias.',
    };
  }

  const clean = params.query.trim();
  if (!clean) {
    return { ok: true, users: [] };
  }

  const safeTerm = clean.replace(/[,()%_\\]/g, '').trim();
  if (!safeTerm) {
    return { ok: true, users: [] };
  }
  const pattern = `%${safeTerm}%`;

  try {
    const res = await supabase
      .from('profiles')
      .select(
        'id, email, username, gamer_tag, cod_uid, role, avatar_url, is_vip, vip_expires_at, is_founder, is_creator, is_verified_creator, creator_status, creator_platform, creator_display_name, creator_channel_url, creator_bio, creator_requested_at, creator_activated_at, creator_payment_ref, creator_fee_paid, creator_payout_info, creator_payment_method, whatsapp_url, tiktok_url, facebook_url, founder_frame_style, gender, is_online, is_banned, ban_reason, banned_at, created_at'
      )
      .or(
        `username.ilike.${pattern},gamer_tag.ilike.${pattern},cod_uid.ilike.${pattern}`
      )
      .limit(25);

    if (!res.error) {
      return {
        ok: true,
        users: mapFounderCreatorAccountRows(
          (res.data as SupabaseProfileRow[]) ?? []
        ).filter((u) => !u.isFounder),
      };
    }

    if (isSchemaQueryError(res.error)) {
      const fallback = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', pattern)
        .limit(25);
      if (fallback.error) {
        return {
          ok: false,
          users: [],
          errorMessage:
            fallback.error.message || 'No se pudo buscar ese nombre de usuario.',
        };
      }
      return {
        ok: true,
        users: mapFounderCreatorAccountRows(
          (fallback.data as SupabaseProfileRow[]) ?? []
        ).filter((u) => !u.isFounder),
      };
    }

    return {
      ok: false,
      users: [],
      errorMessage:
        res.error.message || 'No se pudo buscar ese nombre de usuario.',
    };
  } catch (err) {
    return {
      ok: false,
      users: [],
      errorMessage:
        err instanceof Error ? err.message : 'Error de red al buscar usuarios.',
    };
  }
}

export type CreatorActivationOrigin = 'verified_payment' | 'founder_grant';

export const CREATOR_ACTIVATION_ORIGIN_LABELS: Record<
  CreatorActivationOrigin,
  string
> = {
  verified_payment: 'Activación de creador verificada',
  founder_grant: 'Regalo del fundador',
};

export async function reviewCreatorRequestAsFounder(params: {
  targetUserId: string;
  decision: 'approved' | 'pending' | 'in_review' | 'rejected';
  currentUser: UserProfile | null;
  activationOrigin?: CreatorActivationOrigin;
}): Promise<{ ok: boolean; message: string; originLabel?: string }> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).',
    };
  }
  if (!isSupabaseUuid(params.targetUserId)) {
    return { ok: false, message: 'ID de usuario inválido.' };
  }

  const origin: CreatorActivationOrigin =
    params.activationOrigin ?? 'verified_payment';
  const originLabel = CREATOR_ACTIVATION_ORIGIN_LABELS[origin];

  // Preferir RPC SECURITY DEFINER en backend cuando esté desplegado
  try {
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      'founder_review_creator_request',
      {
        p_target_user_id: params.targetUserId,
        p_decision: params.decision,
        p_fee_paid: origin === 'verified_payment',
      }
    );
    if (!rpcErr) {
      const obj = (rpcData ?? {}) as { ok?: boolean; error?: string; message?: string };
      if (obj.ok === false) {
        return {
          ok: false,
          message: obj.error || obj.message || 'No autorizado para ejecutar esta acción.',
        };
      }
      return {
        ok: true,
        originLabel: params.decision === 'approved' ? originLabel : undefined,
        message:
          params.decision === 'approved'
            ? `¡Creador activado! Origen registrado: ${originLabel}. Ya tiene acceso completo en Zona Creadores.`
            : params.decision === 'pending'
            ? 'Solicitud devuelta a estado Pendiente.'
            : params.decision === 'in_review'
            ? 'Solicitud marcada En revisión.'
            : 'Solicitud rechazada.',
      };
    }
    const isMissingRpc =
      rpcErr.code === 'PGRST202' ||
      rpcErr.code === '42883' ||
      /could not find the function|function .* does not exist/i.test(rpcErr.message ?? '');
    if (!isMissingRpc) {
      return {
        ok: false,
        message: rpcErr.message || 'No se pudo actualizar la solicitud en Supabase.',
      };
    }
  } catch {
    // Continuar con actualización protegida por RLS
  }

  const nowIso = new Date().toISOString();
  const dynamicPayload: Record<string, unknown> =
    params.decision === 'approved'
      ? {
          creator_status: 'approved',
          is_creator: true,
          is_verified_creator: true,
          creator_activated_at: nowIso,
          creator_fee_paid: origin === 'verified_payment',
          updated_at: nowIso,
        }
      : params.decision === 'pending'
      ? {
          creator_status: 'pending',
          is_creator: false,
          is_verified_creator: false,
          updated_at: nowIso,
        }
      : params.decision === 'in_review'
      ? {
          creator_status: 'in_review',
          updated_at: nowIso,
        }
      : {
          creator_status: 'rejected',
          is_creator: false,
          is_verified_creator: false,
          creator_fee_paid: false,
          updated_at: nowIso,
        };

  try {
    let finalData: unknown = null;
    let finalError: { code?: string; message?: string } | null = null;

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const res = await supabase
        .from('profiles')
        .update(dynamicPayload)
        .eq('id', params.targetUserId)
        .select('id, creator_status')
        .maybeSingle();

      finalData = res.data;
      finalError = res.error;
      if (!res.error) break;

      const missingCol = extractMissingColumnFromCreatorError(res.error);
      if (missingCol && missingCol in dynamicPayload) {
        delete dynamicPayload[missingCol];
        continue;
      }
      if (!isSchemaQueryError(res.error)) break;
      break;
    }

    if (finalError) {
      return {
        ok: false,
        message:
          finalError.message ||
          'No se pudo actualizar la solicitud de creador en Supabase.',
      };
    }
    if (!finalData) {
      return {
        ok: false,
        message:
          'No se encontró el usuario o las políticas RLS bloquearon la actualización.',
      };
    }

    return {
      ok: true,
      originLabel: params.decision === 'approved' ? originLabel : undefined,
      message:
        params.decision === 'approved'
          ? `¡Creador activado! Origen registrado: ${originLabel}. Ya tiene acceso completo en Zona Creadores.`
          : params.decision === 'pending'
          ? 'Solicitud devuelta a estado Pendiente.'
          : params.decision === 'in_review'
          ? 'Solicitud marcada En revisión.'
          : 'Solicitud rechazada.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Error inesperado al revisar solicitud.',
    };
  }
}

export async function clearCreatorRequestAsFounder(params: {
  targetUserId: string;
  currentUser: UserProfile | null;
}): Promise<{ ok: boolean; message: string }> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).',
    };
  }
  if (!isSupabaseUuid(params.targetUserId)) {
    return { ok: false, message: 'ID de usuario inválido.' };
  }

  try {
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      'founder_clear_creator_request',
      { p_target_user_id: params.targetUserId }
    );
    if (!rpcErr) {
      const obj = (rpcData ?? {}) as { ok?: boolean; error?: string; message?: string };
      if (obj.ok === false) {
        return {
          ok: false,
          message: obj.error || obj.message || 'No autorizado para eliminar la solicitud.',
        };
      }
      return {
        ok: true,
        message: 'Solicitud de creador eliminada del panel.',
      };
    }
    const isMissingRpc =
      rpcErr.code === 'PGRST202' ||
      rpcErr.code === '42883' ||
      /could not find the function|function .* does not exist/i.test(rpcErr.message ?? '');
    if (!isMissingRpc) {
      return {
        ok: false,
        message: rpcErr.message || 'No se pudo eliminar la solicitud en Supabase.',
      };
    }
  } catch {
    // Continuar con actualización protegida por RLS
  }

  const nowIso = new Date().toISOString();
  const dynamicPayload: Record<string, unknown> = {
    creator_status: 'none',
    creator_requested_at: null,
    creator_fee_paid: false,
    updated_at: nowIso,
  };

  try {
    let finalData: unknown = null;
    let finalError: { code?: string; message?: string } | null = null;

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const res = await supabase
        .from('profiles')
        .update(dynamicPayload)
        .eq('id', params.targetUserId)
        .select('id')
        .maybeSingle();

      finalData = res.data;
      finalError = res.error;
      if (!res.error) break;

      const missingCol = extractMissingColumnFromCreatorError(res.error);
      if (missingCol && missingCol in dynamicPayload) {
        delete dynamicPayload[missingCol];
        continue;
      }
      if (!isSchemaQueryError(res.error)) break;
      break;
    }

    if (finalError) {
      return {
        ok: false,
        message:
          finalError.message ||
          'No se pudo eliminar la solicitud de creador en Supabase.',
      };
    }
    if (!finalData) {
      return {
        ok: false,
        message:
          'No se encontró el usuario o las políticas RLS bloquearon la eliminación.',
      };
    }

    return {
      ok: true,
      message: 'Solicitud de creador eliminada del panel.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Error inesperado al eliminar solicitud.',
    };
  }
}

export async function setUserVerifiedCreatorStatusAsFounder(params: {
  targetUserId: string;
  isVerified: boolean;
  currentUser: UserProfile | null;
  activationOrigin?: CreatorActivationOrigin;
}): Promise<{ ok: boolean; message: string; originLabel?: string }> {
  const founderCheck = await verifyCurrentSessionIsStrictFounder();
  if (!founderCheck.ok) {
    return {
      ok: false,
      message:
        founderCheck.errorMessage ||
        'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).',
    };
  }
  if (!isSupabaseUuid(params.targetUserId)) {
    return {
      ok: false,
      message: 'ID de usuario inválido.',
    };
  }

  const origin: CreatorActivationOrigin =
    params.activationOrigin ?? 'verified_payment';
  const originLabel = CREATOR_ACTIVATION_ORIGIN_LABELS[origin];
  const nowIso = new Date().toISOString();
  const nextStatus = params.isVerified ? 'approved' : 'none';
  const dynamicPayload: Record<string, unknown> = {
    is_creator: params.isVerified,
    is_verified_creator: params.isVerified,
    creator_status: nextStatus,
    ...(params.isVerified
      ? {
          creator_activated_at: nowIso,
          creator_fee_paid: origin === 'verified_payment',
        }
      : {}),
    updated_at: nowIso,
  };

  try {
    let finalData: unknown = null;
    let finalError: { code?: string; message?: string } | null = null;

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const res = await supabase
        .from('profiles')
        .update(dynamicPayload)
        .eq('id', params.targetUserId)
        .select('id')
        .maybeSingle();

      finalData = res.data;
      finalError = res.error;
      if (!res.error) break;
      const missingCol = extractMissingColumnFromCreatorError(res.error);
      if (missingCol && missingCol in dynamicPayload) {
        delete dynamicPayload[missingCol];
        continue;
      }
      if (!isSchemaQueryError(res.error)) break;
      break;
    }

    if (finalError) {
      if (isSchemaQueryError(finalError)) {
        return {
          ok: false,
          message:
            'Falta la columna is_creator / is_verified_creator en la tabla profiles de Supabase.',
        };
      }
      return {
        ok: false,
        message:
          finalError.message ||
          'No se pudo actualizar el estado de Creador Verificado en Supabase.',
      };
    }

    if (!finalData) {
      return {
        ok: false,
        message:
          'No se encontró el usuario o las políticas RLS de profiles bloquearon la actualización.',
      };
    }

    return {
      ok: true,
      originLabel: params.isVerified ? originLabel : undefined,
      message: params.isVerified
        ? `¡Creador Verificado activado! Origen registrado: ${originLabel}.`
        : 'Rol de creador desactivado.',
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

export async function updateSocialLinksInSupabase(params: {
  profile: UserProfile;
  whatsappInput: string;
  tiktokInput: string;
  facebookInput: string;
}): Promise<{
  ok: boolean;
  message: string;
  whatsappUrl?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
}> {
  const rawWa = params.whatsappInput.trim();
  const rawTt = params.tiktokInput.trim();
  const rawFb = params.facebookInput.trim();

  const whatsappUrl = rawWa
    ? sanitizeSocialProfileUrl('whatsapp', rawWa)
    : undefined;
  if (rawWa && !whatsappUrl) {
    return {
      ok: false,
      message:
        'Enlace de WhatsApp inválido. Usa un enlace https://wa.me/... o número con código de país.',
    };
  }

  const tiktokUrl = rawTt ? sanitizeSocialProfileUrl('tiktok', rawTt) : undefined;
  if (rawTt && !tiktokUrl) {
    return {
      ok: false,
      message:
        'Enlace de TikTok inválido. Usa @usuario o https://www.tiktok.com/@usuario.',
    };
  }

  const facebookUrl = rawFb
    ? sanitizeSocialProfileUrl('facebook', rawFb)
    : undefined;
  if (rawFb && !facebookUrl) {
    return {
      ok: false,
      message:
        'Enlace de Facebook inválido. Usa tu usuario o https://www.facebook.com/...',
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id || params.profile.id;
  if (!isSupabaseUuid(authUid)) {
    return {
      ok: false,
      message: 'Inicia sesión para guardar tus accesos directos.',
    };
  }

  const nowIso = new Date().toISOString();
  const dynamicPayload: Record<string, unknown> = {
    whatsapp_url: whatsappUrl ?? null,
    tiktok_url: tiktokUrl ?? null,
    facebook_url: facebookUrl ?? null,
    updated_at: nowIso,
  };

  let lastError: { code?: string; message?: string } | null = null;
  let saved = false;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const res = await supabase
      .from('profiles')
      .update(dynamicPayload)
      .eq('id', authUid)
      .select('id')
      .maybeSingle();

    if (!res.error && res.data) {
      saved = true;
      break;
    }
    lastError = res.error;
    if (!res.error || !isSchemaQueryError(res.error)) break;

    const msg = res.error.message ?? '';
    const match =
      msg.match(/Could not find the '([^']+)' column/i) ||
      msg.match(/column "?([a-zA-Z0-9_]+)"? (?:of relation "[^"]+" )?does not exist/i);
    const missingCol = match?.[1];
    if (missingCol && missingCol in dynamicPayload) {
      delete dynamicPayload[missingCol];
    } else {
      break;
    }
  }

  if (!saved && lastError) {
    return {
      ok: false,
      message:
        lastError.message ||
        'No se pudieron guardar tus enlaces sociales en Supabase.',
    };
  }

  return {
    ok: true,
    message: 'Accesos directos de WhatsApp, TikTok y Facebook guardados.',
    whatsappUrl,
    tiktokUrl,
    facebookUrl,
  };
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

function normalizeCreatorEventType(
  raw: string | null | undefined,
  rawModality?: string | null
): CreatorEventType {
  const mod = String(rawModality ?? '').trim().toLowerCase();
  const clean = String(raw ?? '').trim().toLowerCase();
  if (mod === 'squads' || mod === 'escuadras') return 'evento_escuadra';
  if (mod === 'internal' || mod === 'interno') return 'dinamica';
  if (clean === 'torneo' || clean === 'tournament') {
    return 'torneo';
  }
  if (
    clean === 'dinamica' ||
    clean === 'dinámica' ||
    clean === 'dynamic' ||
    clean === 'internal' ||
    clean === 'interno'
  ) {
    return 'dinamica';
  }
  if (
    clean === 'evento_escuadra' ||
    clean === 'evento' ||
    clean === 'escuadra' ||
    clean === 'squad_event' ||
    clean === 'squads' ||
    clean === 'escuadras'
  ) {
    return 'evento_escuadra';
  }
  return 'sorteo';
}

function normalizeCreatorEventModality(
  eventType: CreatorEventType,
  rawModality?: string | null
): 'squads' | 'internal' {
  const mod = String(rawModality ?? '').trim().toLowerCase();
  if (mod === 'internal' || mod === 'interno') return 'internal';
  if (mod === 'squads' || mod === 'escuadras') return 'squads';
  return eventType === 'dinamica' || eventType === 'sorteo'
    ? 'internal'
    : 'squads';
}

function normalizeCreatorEventDurationDays(
  raw: number | null | undefined
): CreatorEventDurationDays {
  if (raw === 3) return 3;
  if (raw === 4) return 4;
  return 2;
}

export function isCreatorEventDraft(ev: {
  status: CreatorEventStatus;
}): boolean {
  return ev.status === 'draft';
}

export function isCreatorEventApproved(ev: {
  status: CreatorEventStatus;
}): boolean {
  return (
    ev.status === 'approved' ||
    ev.status === 'active' ||
    ev.status === 'aprobado'
  );
}

export function isCreatorEventActive(ev: {
  status: CreatorEventStatus;
  isClosed?: boolean;
}): boolean {
  return !ev.isClosed && isCreatorEventApproved(ev);
}

export function isCreatorEventPendingPayment(ev: {
  status: CreatorEventStatus;
}): boolean {
  return (
    ev.status === 'pending_review' ||
    ev.status === 'pending_payment' ||
    ev.status === 'pendiente'
  );
}

export const isCreatorEventPendingReview = isCreatorEventPendingPayment;

export function isCreatorEventRejected(ev: {
  status: CreatorEventStatus;
}): boolean {
  return ev.status === 'rejected' || ev.status === 'rechazado';
}

export function isCreatorEventClosed(ev: {
  status: CreatorEventStatus;
  isClosed?: boolean;
}): boolean {
  return (
    Boolean(ev.isClosed) || ev.status === 'closed' || ev.status === 'cerrado'
  );
}

export function getCreatorEventStatusLabel(ev: {
  status: CreatorEventStatus;
  isClosed?: boolean;
}): string {
  if (isCreatorEventDraft(ev)) return 'Borrador';
  if (isCreatorEventPendingReview(ev)) return 'En revisión';
  if (isCreatorEventRejected(ev)) return 'Rechazado';
  if (isCreatorEventApproved(ev)) return 'Aprobado';
  if (isCreatorEventClosed(ev)) return 'Cerrado';
  return 'En revisión';
}

function normalizeCreatorEventStatus(
  raw: string | null | undefined,
  isClosedFlag?: boolean | null
): CreatorEventStatus {
  const clean = String(raw ?? '').trim().toLowerCase();
  if (clean === 'draft' || clean === 'borrador') {
    return 'draft';
  }
  if (
    clean === 'pending_review' ||
    clean === 'in_review' ||
    clean === 'en_revision' ||
    clean === 'pending_payment' ||
    clean === 'pendiente' ||
    clean === 'pending'
  ) {
    return 'pending_review';
  }
  if (clean === 'rechazado' || clean === 'rejected') {
    return 'rejected';
  }
  if (
    clean === 'approved' ||
    clean === 'aprobado' ||
    clean === 'active' ||
    clean === 'activo' ||
    clean === 'publicado' ||
    clean === 'published'
  ) {
    return 'approved';
  }
  if (
    clean === 'closed' ||
    clean === 'cerrado' ||
    clean === 'finalizado' ||
    clean === 'ended'
  ) {
    return 'closed';
  }
  if (isClosedFlag) return 'closed';
  return 'pending_review';
}

function normalizeParticipantPaymentStatus(
  raw: string | null | undefined
): CreatorEventParticipantPaymentStatus {
  const clean = String(raw ?? '').trim().toLowerCase();
  if (clean === 'confirmed' || clean === 'confirmado' || clean === 'paid') {
    return 'confirmed';
  }
  if (clean === 'rejected' || clean === 'rechazado') {
    return 'rejected';
  }
  return 'pending';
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

function mapCreatorEventParticipantRow(
  row: SupabaseCreatorEventParticipantRow,
  playersById: Record<string, OtherPlayerProfile>
): CreatorEventParticipantRecord | null {
  const id = String(row?.id ?? '').trim();
  const eventId = String(row.event_id || row.creator_event_id || '').trim();
  const userId = String(row.user_id || row.participant_id || '').trim();
  if (!eventId || !userId) return null;

  const joined = unwrapJoinedProfile(row.profiles);
  const player = playersById[userId];
  const rawName = String(
    joined?.username ||
      joined?.gamer_tag ||
      row.gamer_tag ||
      row.username ||
      player?.gamerTag ||
      joined?.email?.split('@')[0] ||
      'Operador'
  ).trim();

  const isFounder = joined?.email
    ? isFounderEmail(joined.email)
    : Boolean(
        joined?.is_founder ||
          player?.isFounder ||
          isFounderGamerTag(rawName)
      );
  const gamerTag = isFounder ? FOUNDER_GAMER_TAG : rawName;
  const vipExpiresAt = isFounder
    ? null
    : joined?.vip_expires_at ?? player?.vipExpiresAt ?? null;

  return {
    id: id || `${eventId}-${userId}`,
    eventId,
    userId,
    gamerTag,
    avatarUrl:
      sanitizeMediaUrl(joined?.avatar_url) ||
      player?.avatarUrl ||
      (isFounder ? MEDIA_ASSETS.avatarValkyrie : MEDIA_ASSETS.avatarGhost),
    role: sanitizeRole(joined?.role ?? player?.role),
    isVip: isVipActive(joined?.is_vip ?? player?.isVip, vipExpiresAt, isFounder),
    vipExpiresAt,
    isFounder,
    isVerifiedCreator: Boolean(
      joined?.is_verified_creator ?? player?.isVerifiedCreator
    ),
    founderFrameStyle: isFounder
      ? normalizeFounderFrameStyle(
          joined?.founder_frame_style ?? player?.founderFrameStyle
        )
      : null,
    gender:
      normalizePlayerGender(joined?.gender ?? player?.gender) ??
      (isFounder ? 'male' : null),
    squadName:
      typeof row.squad_name === 'string' && row.squad_name.trim()
        ? row.squad_name.trim()
        : undefined,
    paymentRef:
      typeof row.payment_ref === 'string' && row.payment_ref.trim()
        ? row.payment_ref.trim()
        : undefined,
    paymentStatus: normalizeParticipantPaymentStatus(row.payment_status),
    joinedAt: row.created_at ?? null,
    joinedAtLabel: formatRelativeTimeLabel(row.created_at),
  };
}

async function fetchCreatorEventParticipantsMap(
  playersById: Record<string, OtherPlayerProfile>
): Promise<Map<string, CreatorEventParticipantRecord[]>> {
  const map = new Map<string, CreatorEventParticipantRecord[]>();
  try {
    const joinedRes = await supabase
      .from('creator_event_participants')
      .select(
        '*, profiles:user_id(id, email, username, gamer_tag, role, avatar_url, is_vip, vip_expires_at, gender, is_founder, is_verified_creator, founder_frame_style)'
      )
      .order('created_at', { ascending: true })
      .limit(1000);

    let rows: SupabaseCreatorEventParticipantRow[] = [];
    if (!joinedRes.error && Array.isArray(joinedRes.data)) {
      rows = joinedRes.data as SupabaseCreatorEventParticipantRow[];
    } else {
      const plainRes = await supabase
        .from('creator_event_participants')
        .select('*')
        .limit(1000);
      if (!plainRes.error && Array.isArray(plainRes.data)) {
        rows = plainRes.data as SupabaseCreatorEventParticipantRow[];
      }
    }

    const seenPair = new Set<string>();
    for (const row of rows) {
      const mapped = mapCreatorEventParticipantRow(row, playersById);
      if (!mapped) continue;
      const pairKey = `${mapped.eventId}:${mapped.userId}`;
      if (seenPair.has(pairKey)) continue;
      seenPair.add(pairKey);
      const list = map.get(mapped.eventId) ?? [];
      list.push(mapped);
      map.set(mapped.eventId, list);
    }
  } catch {
    // Graceful fallback if table hasn't been initialized yet
  }
  return map;
}

function mapCreatorEventRow(
  row: SupabaseCreatorEventRow,
  playersById: Record<string, OtherPlayerProfile>,
  participantsByEventId?: Map<string, CreatorEventParticipantRecord[]>,
  currentUserId?: string
): CreatorEventRecord | null {
  const id = String(row?.id ?? '').trim();
  const creatorId = String(
    row.creator_user_id || row.creator_id || row.user_id || row.author_id || ''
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

  const rewardDetails = String(
    row.reward_details ||
      row.prize_rules ||
      row.prize_or_rules ||
      row.prize ||
      row.rules ||
      ''
  ).trim();
  const rawFee = row.entry_fee;
  const numericFee = parseNumericEntryFee(rawFee);
  const entryFee = formatEntryFeeDisplay(numericFee, rawFee);
  const eventType = normalizeCreatorEventType(
    row.event_type || row.type,
    row.modality
  );
  const modality = normalizeCreatorEventModality(eventType, row.modality);
  const durationDays = normalizeCreatorEventDurationDays(row.duration_days);
  const eventDate = String(row.event_date || row.scheduled_at || '').trim();
  const localDraftIds = loadLocalDraftEventIds(currentUserId);
  let status = normalizeCreatorEventStatus(row.status, row.is_closed);
  if (
    status === 'pending_review' &&
    localDraftIds.has(id) &&
    String(row.status ?? '').trim().toLowerCase() === 'pendiente'
  ) {
    status = 'draft';
  }
  const isClosed = status === 'closed' || Boolean(row.is_closed);
  const participants = participantsByEventId?.get(id) ?? [];
  const myParticipation =
    (currentUserId && participants.find((p) => p.userId === currentUserId)) ||
    null;

  const creatorPaymentMethod =
    (typeof row.creator_payment_method === 'string' &&
      row.creator_payment_method.trim()) ||
    (typeof joined?.creator_payment_method === 'string' &&
      joined.creator_payment_method.trim()) ||
    player?.creatorPaymentMethod ||
    undefined;
  const creatorPayoutInfo =
    (typeof row.creator_payout_info === 'string' &&
      row.creator_payout_info.trim()) ||
    (typeof joined?.creator_payout_info === 'string' &&
      joined.creator_payout_info.trim()) ||
    player?.creatorPayoutInfo ||
    undefined;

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
      joined?.is_verified_creator ?? player?.isVerifiedCreator ?? !isFounder
    ),
    creatorFounderFrameStyle: isFounder
      ? normalizeFounderFrameStyle(
          joined?.founder_frame_style ?? player?.founderFrameStyle
        )
      : null,
    eventType,
    modality,
    durationDays,
    title,
    description: String(row.description ?? '').trim(),
    prizeOrRules: rewardDetails,
    rewardDetails,
    entryFee,
    coverImageUrl: sanitizeMediaUrl(row.cover_image_url || row.flyer_url),
    eventDate,
    eventDateLabel: formatCreatorEventDateLabel(eventDate),
    status,
    isClosed,
    publishedToFeed:
      typeof row.published_to_feed === 'boolean'
        ? row.published_to_feed
        : true,
    maxParticipants:
      typeof row.max_participants === 'number' &&
      Number.isFinite(row.max_participants) &&
      row.max_participants > 0
        ? Math.floor(row.max_participants)
        : null,
    publishPaymentRef:
      typeof row.publish_payment_ref === 'string' &&
      row.publish_payment_ref.trim()
        ? row.publish_payment_ref.trim()
        : undefined,
    publishFeePaid:
      typeof row.publish_fee_paid === 'boolean'
        ? row.publish_fee_paid
        : isFounder || status === 'approved',
    creatorPaymentMethod,
    creatorPayoutInfo,
    participantsCount: participants.length,
    isParticipating: Boolean(myParticipation),
    myParticipation,
    participants,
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

  const filterVisible = (list: CreatorEventRecord[]): CreatorEventRecord[] => {
    if (isFounder) return list;
    return list.filter((ev) => {
      if (isCreatorEventActive(ev)) return true;
      if (currentUser && ev.creatorId === currentUser.id) {
        return true;
      }
      return false;
    });
  };

  try {
    const [joinedRes, participantsMap] = await Promise.all([
      supabase
        .from('creator_events')
        .select(
          '*, profiles:creator_id(id, email, username, gamer_tag, avatar_url, rank_level, equipped_rank_id, is_vip, vip_expires_at, gender, is_founder, is_verified_creator, creator_payment_method, creator_payout_info)'
        )
        .order('created_at', { ascending: false })
        .limit(120),
      fetchCreatorEventParticipantsMap(playersById),
    ]);

    if (!joinedRes.error && Array.isArray(joinedRes.data)) {
      const mapped = (joinedRes.data as SupabaseCreatorEventRow[])
        .map((row) =>
          mapCreatorEventRow(row, playersById, participantsMap, currentUser?.id)
        )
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
          'No se pudieron cargar los eventos de creator_events.',
      };
    }

    const mapped = ((plainRes.data as SupabaseCreatorEventRow[]) ?? [])
      .map((row) =>
        mapCreatorEventRow(row, playersById, participantsMap, currentUser?.id)
      )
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

export async function createAutonomousCreatorEventInSupabase(input: {
  profile: UserProfile;
  eventType: CreatorEventType;
  modality?: 'squads' | 'internal';
  durationDays?: CreatorEventDurationDays;
  title: string;
  description: string;
  prizeOrRules: string;
  entryFee?: string;
  coverImageUrl?: string;
  coverImageFile?: File | null;
  maxParticipants?: number | null;
  eventDate: string;
  publishPaymentRef?: string;
  creatorPaymentMethod?: string;
  creatorPayoutInfo?: string;
  saveAsDraft?: boolean;
  publishToFeed?: boolean;
}): Promise<{
  ok: boolean;
  event?: CreatorEventRecord;
  errorMessage?: string;
  coverUploadError?: string;
}> {
  const isFounder = isStrictFounderAccount(input.profile);
  const canPublish = Boolean(input.profile.isVerifiedCreator) || isFounder;
  if (!canPublish) {
    return {
      ok: false,
      errorMessage:
        'Solo los Creadores Verificados o el Director Fundador pueden crear y publicar eventos.',
    };
  }

  const isDraft = Boolean(input.saveAsDraft);
  const cleanTitle = input.title.trim();
  const cleanDescription = input.description.trim();
  const cleanPrizeOrRules = input.prizeOrRules.trim();
  const cleanEventDate = input.eventDate.trim();
  const numericEntryFee = parseNumericEntryFee(input.entryFee);
  const displayEntryFee = formatEntryFeeDisplay(numericEntryFee, input.entryFee);
  const cleanPublishRef = (input.publishPaymentRef ?? '').trim();
  const resolvedDuration = normalizeCreatorEventDurationDays(input.durationDays);
  const resolvedModality = normalizeCreatorEventModality(
    input.eventType,
    input.modality
  );
  const resolvedEventType: CreatorEventType =
    resolvedModality === 'squads'
      ? input.eventType === 'torneo'
        ? 'torneo'
        : 'evento_escuadra'
      : 'dinamica';
  const cleanMaxParticipants =
    typeof input.maxParticipants === 'number' &&
    Number.isFinite(input.maxParticipants) &&
    input.maxParticipants > 0
      ? Math.floor(input.maxParticipants)
      : null;

  const resolvedPayoutMethod = (
    input.creatorPaymentMethod ??
    input.profile.creatorPaymentMethod ??
    ''
  ).trim();
  const resolvedPayoutInfo = (
    input.creatorPayoutInfo ??
    input.profile.creatorPayoutInfo ??
    ''
  ).trim();

  if (cleanTitle.length < 3) {
    return {
      ok: false,
      errorMessage: 'Ingresa un título de al menos 3 caracteres.',
    };
  }

  if (!isDraft) {
    if (cleanDescription.length < 5) {
      return {
        ok: false,
        errorMessage: 'Describe brevemente de qué trata tu evento o dinámica.',
      };
    }
    if (cleanPrizeOrRules.length < 3) {
      return {
        ok: false,
        errorMessage: 'Indica los premios, reglas o formato del evento.',
      };
    }
    if (!cleanEventDate) {
      return {
        ok: false,
        errorMessage: 'Selecciona o escribe la fecha y hora de inicio del evento.',
      };
    }
    if (!isFounder && cleanPublishRef.length < 4) {
      return {
        ok: false,
        errorMessage:
          'Ingresa tu referencia del pago de $10 USD al Fundador para publicar el evento.',
      };
    }

    if (numericEntryFee > 0 && resolvedPayoutInfo.length < 4) {
      return {
        ok: false,
        errorMessage:
          'Configura primero tus datos de cobro propios para recibir el pago de inscripción de los jugadores.',
      };
    }
  }

  const sessionCheck = await ensureActiveSupabaseSession();
  const authUid =
    sessionCheck.session?.user?.id || sessionCheck.userId || input.profile.id;
  if (!sessionCheck.userId && sessionCheck.errorMessage) {
    return {
      ok: false,
      errorMessage: sessionCheck.errorMessage,
    };
  }
  if (!isSupabaseUuid(authUid)) {
    return {
      ok: false,
      errorMessage: 'Inicia sesión para guardar tu evento.',
    };
  }

  let uploadedCoverUrl: string | undefined;
  let coverUploadError: string | undefined;
  let resolvedCoverUrl = sanitizeMediaUrl(input.coverImageUrl);
  if (input.coverImageFile) {
    try {
      uploadedCoverUrl = await uploadEventCoverMedia(input.coverImageFile);
      resolvedCoverUrl = sanitizeMediaUrl(uploadedCoverUrl);
    } catch (err) {
      coverUploadError = formatFlyerUploadError(err);
      if (isDraft && !resolvedCoverUrl) {
        resolvedCoverUrl = undefined;
      }
    }
  }

  const nowIso = new Date().toISOString();
  const primaryStatus: CreatorEventStatus = isDraft
    ? 'draft'
    : isFounder
    ? 'approved'
    : 'pending_review';
  const legacyStatus = isDraft
    ? 'pendiente'
    : isFounder
    ? 'aprobado'
    : 'pendiente';
  const feePaid = !isDraft && isFounder;
  const publishedToFeedFlag = input.publishToFeed !== false;

  const storedDescription =
    cleanDescription || (isDraft ? 'Borrador en preparación' : '');
  const storedPrizeOrRules =
    cleanPrizeOrRules || (isDraft ? 'Por definir' : '');
  const parsedEventDateMs = cleanEventDate ? Date.parse(cleanEventDate) : NaN;
  const storedEventDateForDb: string | null = cleanEventDate
    ? Number.isFinite(parsedEventDateMs)
      ? new Date(parsedEventDateMs).toISOString()
      : cleanEventDate
    : null;
  const displayEventDate = cleanEventDate || (isDraft ? 'Por confirmar' : '');

  const fullModernPayload: Record<string, unknown> = {
    user_id: authUid,
    creator_user_id: authUid,
    creator_id: authUid,
    creator_username: input.profile.gamerTag,
    event_type: resolvedEventType,
    modality: resolvedModality,
    duration_days: resolvedDuration,
    title: cleanTitle,
    description: storedDescription,
    prize_rules: storedPrizeOrRules,
    reward_details: storedPrizeOrRules,
    entry_fee: numericEntryFee,
    cover_image_url: resolvedCoverUrl ?? null,
    flyer_url: resolvedCoverUrl ?? '',
    max_participants: cleanMaxParticipants,
    event_date: storedEventDateForDb,
    publish_payment_ref: isFounder
      ? 'FOUNDER_EXEMPT'
      : cleanPublishRef || null,
    publish_fee_paid: feePaid,
    creator_payment_method: resolvedPayoutMethod || null,
    creator_payout_info: resolvedPayoutInfo || null,
    published_to_feed: publishedToFeedFlag,
    status: primaryStatus,
    is_closed: false,
    created_at: nowIso,
  };

  const candidates: Record<string, unknown>[] = [
    {
      user_id: authUid,
      creator_user_id: authUid,
      creator_id: authUid,
      creator_username: input.profile.gamerTag,
      event_type: resolvedEventType,
      modality: resolvedModality,
      duration_days: resolvedDuration,
      title: cleanTitle,
      description: storedDescription,
      prize_rules: storedPrizeOrRules,
      reward_details: storedPrizeOrRules,
      entry_fee: numericEntryFee,
      cover_image_url: resolvedCoverUrl ?? null,
      max_participants: cleanMaxParticipants,
      event_date: storedEventDateForDb,
      publish_payment_ref: isFounder
        ? 'FOUNDER_EXEMPT'
        : cleanPublishRef || null,
      publish_fee_paid: feePaid,
      creator_payment_method: resolvedPayoutMethod || null,
      creator_payout_info: resolvedPayoutInfo || null,
      status: primaryStatus,
      is_closed: false,
      created_at: nowIso,
    },
    {
      user_id: authUid,
      creator_user_id: authUid,
      creator_id: authUid,
      creator_username: input.profile.gamerTag,
      event_type: resolvedEventType,
      duration_days: resolvedDuration,
      title: cleanTitle,
      description: storedDescription,
      prize_rules: storedPrizeOrRules,
      entry_fee: numericEntryFee,
      cover_image_url: resolvedCoverUrl ?? null,
      flyer_url: resolvedCoverUrl ?? '',
      max_participants: cleanMaxParticipants,
      event_date: storedEventDateForDb ?? nowIso,
      publish_payment_ref: isFounder
        ? 'FOUNDER_EXEMPT'
        : cleanPublishRef || null,
      publish_fee_paid: feePaid,
      status: legacyStatus,
      is_closed: false,
      created_at: nowIso,
    },
    {
      user_id: authUid,
      creator_user_id: authUid,
      creator_id: authUid,
      creator_username: input.profile.gamerTag,
      event_type: resolvedEventType,
      title: cleanTitle,
      description: storedDescription,
      prize_rules: storedPrizeOrRules,
      entry_fee: numericEntryFee,
      flyer_url: resolvedCoverUrl ?? '',
      event_date: storedEventDateForDb ?? nowIso,
      max_participants: cleanMaxParticipants,
      status: legacyStatus,
      is_closed: false,
      created_at: nowIso,
    },
    {
      user_id: authUid,
      creator_user_id: authUid,
      event_type: resolvedEventType,
      title: cleanTitle,
      description: storedDescription,
      prize_or_rules: storedPrizeOrRules,
      entry_fee: numericEntryFee,
      event_date: storedEventDateForDb ?? nowIso,
      status: legacyStatus,
    },
    {
      user_id: authUid,
      event_type: resolvedEventType,
      title: cleanTitle,
      description: storedDescription,
      prize_rules: storedPrizeOrRules,
      entry_fee: numericEntryFee,
      event_date: storedEventDateForDb ?? nowIso,
      status: legacyStatus,
    },
  ];

  const buildSuccessResult = (
    insertedRow: SupabaseCreatorEventRow
  ): {
    ok: boolean;
    event: CreatorEventRecord;
    coverUploadError?: string;
  } | null => {
    const rowId = String(insertedRow?.id ?? '').trim();
    if (rowId) {
      markLocalDraftEventId(input.profile.id, rowId, isDraft);
    }
    const mapped = mapCreatorEventRow(
      insertedRow,
      {},
      undefined,
      input.profile.id
    );
    if (!mapped) return null;
    return {
      ok: true,
      coverUploadError,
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
        creatorIsFounder: isFounder,
        creatorIsVerifiedCreator: Boolean(input.profile.isVerifiedCreator),
        creatorFounderFrameStyle: input.profile.founderFrameStyle ?? null,
        modality: resolvedModality,
        durationDays: resolvedDuration,
        prizeOrRules: mapped.prizeOrRules || storedPrizeOrRules,
        rewardDetails: mapped.rewardDetails || storedPrizeOrRules,
        entryFee: displayEntryFee,
        coverImageUrl: mapped.coverImageUrl || resolvedCoverUrl,
        publishedToFeed: publishedToFeedFlag,
        maxParticipants: mapped.maxParticipants ?? cleanMaxParticipants,
        publishPaymentRef:
          mapped.publishPaymentRef ||
          (isFounder ? undefined : cleanPublishRef || undefined),
        publishFeePaid: feePaid,
        creatorPaymentMethod:
          mapped.creatorPaymentMethod || resolvedPayoutMethod || undefined,
        creatorPayoutInfo:
          mapped.creatorPayoutInfo || resolvedPayoutInfo || undefined,
        eventDate: mapped.eventDate || displayEventDate,
        eventDateLabel: formatCreatorEventDateLabel(
          mapped.eventDate || displayEventDate
        ),
        status: primaryStatus,
        isClosed: false,
        participantsCount: 0,
        isParticipating: false,
        myParticipation: null,
        participants: [],
      },
    };
  };

  let lastError = 'No se pudo registrar el evento en creator_events.';

  try {
    const dynamicPayload: Record<string, unknown> = { ...fullModernPayload };
    let schemaFailedWithoutColumnName = false;

    for (let attempt = 0; attempt < 15; attempt += 1) {
      const res = await supabase
        .from('creator_events')
        .insert(dynamicPayload)
        .select('*')
        .maybeSingle();

      if (!res.error && res.data) {
        const success = buildSuccessResult(res.data as SupabaseCreatorEventRow);
        if (success) return success;
      }

      if (res.error) {
        lastError = formatSupabaseError(res.error);
        if (!isSchemaQueryError(res.error)) {
          break;
        }
        const missingCol = extractMissingColumnFromCreatorError(res.error);
        if (missingCol && missingCol in dynamicPayload) {
          delete dynamicPayload[missingCol];
          continue;
        }
        if (
          res.error.code === '23502' ||
          /null value in column/i.test(lastError)
        ) {
          if (dynamicPayload.event_date === null) {
            dynamicPayload.event_date = nowIso;
            continue;
          }
        }
        if (
          /check constraint|status/i.test(lastError) &&
          dynamicPayload.status !== legacyStatus
        ) {
          dynamicPayload.status = legacyStatus;
          continue;
        }
        schemaFailedWithoutColumnName = true;
        break;
      }
    }

    if (schemaFailedWithoutColumnName) {
      for (const payload of candidates) {
        const res = await supabase
          .from('creator_events')
          .insert(payload)
          .select('*')
          .maybeSingle();

        if (!res.error && res.data) {
          const success = buildSuccessResult(res.data as SupabaseCreatorEventRow);
          if (success) return success;
        }

        if (res.error) {
          lastError = formatSupabaseError(res.error);
          if (!isSchemaQueryError(res.error)) {
            break;
          }
        }
      }
    }
  } catch (err) {
    lastError = formatSupabaseError(err);
  }

  if (uploadedCoverUrl) {
    deleteMediaFromCodlinkBucket(uploadedCoverUrl).catch(() => {});
  }

  return {
    ok: false,
    coverUploadError,
    errorMessage: coverUploadError
      ? `${lastError} · Flyer: ${coverUploadError}`
      : lastError,
  };
}

export const createCreatorEventProposalInSupabase =
  createAutonomousCreatorEventInSupabase;

export async function updateAutonomousCreatorEventInSupabase(input: {
  profile: UserProfile;
  event: CreatorEventRecord;
  eventType: CreatorEventType;
  modality?: 'squads' | 'internal';
  durationDays?: CreatorEventDurationDays;
  title: string;
  description: string;
  prizeOrRules: string;
  entryFee?: string;
  coverImageUrl?: string | null;
  coverImageFile?: File | null;
  removeCoverImage?: boolean;
  maxParticipants?: number | null;
  eventDate: string;
  publishPaymentRef?: string;
  saveAsDraft?: boolean;
  publishNow?: boolean;
  publishToFeed?: boolean;
}): Promise<{
  ok: boolean;
  event?: CreatorEventRecord;
  errorMessage?: string;
  coverUploadError?: string;
}> {
  const isFounder = isStrictFounderAccount(input.profile);
  const canEdit =
    isFounder ||
    (Boolean(input.profile.isVerifiedCreator) &&
      input.event.creatorId === input.profile.id);

  if (!canEdit) {
    return {
      ok: false,
      errorMessage: 'No tienes permiso para editar este evento.',
    };
  }

  const sessionCheck = await ensureActiveSupabaseSession();
  const authUid =
    sessionCheck.session?.user?.id || sessionCheck.userId || input.profile.id;
  if (!sessionCheck.userId && sessionCheck.errorMessage) {
    return {
      ok: false,
      errorMessage: sessionCheck.errorMessage,
    };
  }

  const isDraftSave = Boolean(input.saveAsDraft);
  const isPublishNow = Boolean(input.publishNow);
  const cleanTitle = input.title.trim();
  const cleanDescription = input.description.trim();
  const cleanPrizeOrRules = input.prizeOrRules.trim();
  const cleanEventDate = input.eventDate.trim();
  const numericEntryFee = parseNumericEntryFee(
    input.entryFee ?? input.event.entryFee
  );
  const displayEntryFee = formatEntryFeeDisplay(
    numericEntryFee,
    input.entryFee ?? input.event.entryFee
  );
  const cleanPublishRef = (
    input.publishPaymentRef ??
    input.event.publishPaymentRef ??
    ''
  ).trim();
  const resolvedDuration = normalizeCreatorEventDurationDays(
    input.durationDays ?? input.event.durationDays
  );
  const resolvedModality = normalizeCreatorEventModality(
    input.eventType,
    input.modality ?? input.event.modality
  );
  const cleanMaxParticipants =
    typeof input.maxParticipants === 'number' &&
    Number.isFinite(input.maxParticipants) &&
    input.maxParticipants > 0
      ? Math.floor(input.maxParticipants)
      : input.maxParticipants === null
      ? null
      : input.event.maxParticipants ?? null;

  if (cleanTitle.length < 3) {
    return {
      ok: false,
      errorMessage: 'Ingresa un título de al menos 3 caracteres.',
    };
  }

  if (!isDraftSave) {
    if (cleanDescription.length < 5) {
      return {
        ok: false,
        errorMessage: 'Agrega una descripción clara de tu evento o competencia.',
      };
    }
    if (cleanPrizeOrRules.length < 3) {
      return {
        ok: false,
        errorMessage: 'Indica los premios, reglas o formato del evento.',
      };
    }
    if (!cleanEventDate) {
      return {
        ok: false,
        errorMessage: 'Selecciona o escribe la fecha y hora de inicio.',
      };
    }
    if (
      isPublishNow &&
      !isFounder &&
      !input.event.publishFeePaid &&
      cleanPublishRef.length < 4
    ) {
      return {
        ok: false,
        errorMessage:
          'Ingresa tu referencia del pago de $10 USD al Fundador para publicar el evento.',
      };
    }
  }

  let nextCoverUrl: string | null = input.event.coverImageUrl ?? null;
  let uploadedCoverUrl: string | undefined;
  let coverUploadError: string | undefined;
  if (input.coverImageFile) {
    try {
      uploadedCoverUrl = await uploadEventCoverMedia(input.coverImageFile);
      nextCoverUrl = sanitizeMediaUrl(uploadedCoverUrl) ?? null;
    } catch (err) {
      coverUploadError = formatFlyerUploadError(err);
    }
  } else if (input.removeCoverImage) {
    nextCoverUrl = null;
  } else if (input.coverImageUrl !== undefined) {
    nextCoverUrl = sanitizeMediaUrl(input.coverImageUrl) ?? null;
  }

  const nextStatus: CreatorEventStatus = isDraftSave
    ? 'draft'
    : isPublishNow
    ? isFounder
      ? 'approved'
      : 'pending_review'
    : input.event.status;
  const legacyStatus =
    nextStatus === 'approved'
      ? 'aprobado'
      : nextStatus === 'rejected'
      ? 'rechazado'
      : nextStatus === 'closed'
      ? 'cerrado'
      : 'pendiente';
  const nextFeePaid =
    isPublishNow && isFounder ? true : input.event.publishFeePaid;
  const nextPublishedToFeed =
    input.publishToFeed ?? input.event.publishedToFeed ?? true;

  const storedDescription =
    cleanDescription || (isDraftSave ? 'Borrador en preparación' : '');
  const storedPrizeOrRules =
    cleanPrizeOrRules || (isDraftSave ? 'Por definir' : '');
  const parsedEventDateMs = cleanEventDate ? Date.parse(cleanEventDate) : NaN;
  const storedEventDateForDb: string | null = cleanEventDate
    ? Number.isFinite(parsedEventDateMs)
      ? new Date(parsedEventDateMs).toISOString()
      : cleanEventDate
    : null;
  const displayEventDate =
    cleanEventDate || (isDraftSave ? 'Por confirmar' : '');

  const nowIso = new Date().toISOString();
  const fullUpdatePayload: Record<string, unknown> = {
    user_id: authUid,
    creator_user_id: authUid,
    event_type: input.eventType,
    modality: resolvedModality,
    duration_days: resolvedDuration,
    title: cleanTitle,
    description: storedDescription,
    prize_rules: storedPrizeOrRules,
    reward_details: storedPrizeOrRules,
    entry_fee: numericEntryFee,
    cover_image_url: nextCoverUrl,
    flyer_url: nextCoverUrl ?? '',
    max_participants: cleanMaxParticipants,
    event_date: storedEventDateForDb,
    publish_payment_ref: isFounder
      ? 'FOUNDER_EXEMPT'
      : cleanPublishRef || null,
    publish_fee_paid: nextFeePaid,
    published_to_feed: nextPublishedToFeed,
    status: nextStatus,
    is_closed: nextStatus === 'draft' ? false : input.event.isClosed,
    updated_at: nowIso,
  };

  const payloads: Record<string, unknown>[] = [
    {
      user_id: authUid,
      creator_user_id: authUid,
      event_type: input.eventType,
      modality: resolvedModality,
      duration_days: resolvedDuration,
      title: cleanTitle,
      description: storedDescription,
      prize_rules: storedPrizeOrRules,
      reward_details: storedPrizeOrRules,
      entry_fee: numericEntryFee,
      cover_image_url: nextCoverUrl,
      max_participants: cleanMaxParticipants,
      event_date: storedEventDateForDb,
      status: nextStatus,
      is_closed: nextStatus === 'draft' ? false : input.event.isClosed,
      updated_at: nowIso,
    },
    {
      user_id: authUid,
      creator_user_id: authUid,
      event_type: input.eventType,
      modality: resolvedModality,
      duration_days: resolvedDuration,
      title: cleanTitle,
      description: storedDescription,
      prize_rules: storedPrizeOrRules,
      reward_details: storedPrizeOrRules,
      entry_fee: numericEntryFee,
      flyer_url: nextCoverUrl ?? '',
      max_participants: cleanMaxParticipants,
      event_date: storedEventDateForDb ?? nowIso,
      status: legacyStatus,
      updated_at: nowIso,
    },
    {
      user_id: authUid,
      creator_user_id: authUid,
      event_type: input.eventType,
      title: cleanTitle,
      description: storedDescription,
      prize_rules: storedPrizeOrRules,
      entry_fee: numericEntryFee,
      max_participants: cleanMaxParticipants,
      event_date: storedEventDateForDb ?? nowIso,
      status: legacyStatus,
      updated_at: nowIso,
    },
    {
      user_id: authUid,
      event_type: input.eventType,
      title: cleanTitle,
      description: storedDescription,
      prize_or_rules: storedPrizeOrRules,
      entry_fee: numericEntryFee,
      event_date: storedEventDateForDb ?? nowIso,
      status: legacyStatus,
    },
    {
      type: input.eventType,
      title: cleanTitle,
      description: storedDescription,
      rules: storedPrizeOrRules,
      entry_fee: numericEntryFee,
      event_date: storedEventDateForDb ?? nowIso,
      status: legacyStatus,
    },
  ];

  const buildUpdateSuccess = (updatedRow: SupabaseCreatorEventRow) => {
    markLocalDraftEventId(
      input.profile.id,
      input.event.id,
      nextStatus === 'draft'
    );
    if (
      input.event.coverImageUrl &&
      input.event.coverImageUrl !== nextCoverUrl
    ) {
      deleteMediaFromCodlinkBucket(input.event.coverImageUrl).catch(() => {});
    }
    const mapped = mapCreatorEventRow(
      updatedRow,
      {},
      undefined,
      input.profile.id
    );
    return {
      ok: true,
      coverUploadError,
      event: {
        ...(mapped ?? input.event),
        eventType: input.eventType,
        modality: resolvedModality,
        durationDays: resolvedDuration,
        title: cleanTitle,
        description: storedDescription,
        prizeOrRules: storedPrizeOrRules,
        rewardDetails: storedPrizeOrRules,
        entryFee: displayEntryFee,
        coverImageUrl: nextCoverUrl ?? undefined,
        publishedToFeed: nextPublishedToFeed,
        maxParticipants: cleanMaxParticipants,
        publishPaymentRef: isFounder
          ? undefined
          : cleanPublishRef || input.event.publishPaymentRef,
        publishFeePaid: nextFeePaid,
        eventDate: displayEventDate,
        eventDateLabel: formatCreatorEventDateLabel(displayEventDate),
        status: nextStatus,
        isClosed: nextStatus === 'draft' ? false : input.event.isClosed,
        participantsCount: input.event.participantsCount,
        isParticipating: input.event.isParticipating,
        myParticipation: input.event.myParticipation,
        participants: input.event.participants,
      },
    };
  };

  let lastError = 'No se pudo actualizar el evento en creator_events.';
  try {
    const dynamicPayload: Record<string, unknown> = { ...fullUpdatePayload };
    let schemaFailedWithoutColumnName = false;

    for (let attempt = 0; attempt < 15; attempt += 1) {
      const res = await supabase
        .from('creator_events')
        .update(dynamicPayload)
        .eq('id', input.event.id)
        .select('*')
        .maybeSingle();

      if (!res.error && res.data) {
        return buildUpdateSuccess(res.data as SupabaseCreatorEventRow);
      }
      if (res.error) {
        lastError = formatSupabaseError(res.error);
        if (!isSchemaQueryError(res.error)) break;
        const missingCol = extractMissingColumnFromCreatorError(res.error);
        if (missingCol && missingCol in dynamicPayload) {
          delete dynamicPayload[missingCol];
          continue;
        }
        if (
          res.error.code === '23502' ||
          /null value in column/i.test(lastError)
        ) {
          if (dynamicPayload.event_date === null) {
            dynamicPayload.event_date = nowIso;
            continue;
          }
        }
        if (
          /check constraint|status/i.test(lastError) &&
          dynamicPayload.status !== legacyStatus
        ) {
          dynamicPayload.status = legacyStatus;
          continue;
        }
        schemaFailedWithoutColumnName = true;
        break;
      }
    }

    if (schemaFailedWithoutColumnName) {
      for (const payload of payloads) {
        const res = await supabase
          .from('creator_events')
          .update(payload)
          .eq('id', input.event.id)
          .select('*')
          .maybeSingle();

        if (!res.error && res.data) {
          return buildUpdateSuccess(res.data as SupabaseCreatorEventRow);
        }
        if (res.error) {
          lastError = formatSupabaseError(res.error);
          if (!isSchemaQueryError(res.error)) break;
        }
      }
    }
  } catch (err) {
    lastError = formatSupabaseError(err);
  }

  if (uploadedCoverUrl) {
    deleteMediaFromCodlinkBucket(uploadedCoverUrl).catch(() => {});
  }

  return {
    ok: false,
    coverUploadError,
    errorMessage: coverUploadError
      ? `${lastError} · Flyer: ${coverUploadError}`
      : lastError,
  };
}

export async function setCreatorEventClosedInSupabase(params: {
  event: CreatorEventRecord;
  close: boolean;
  currentUser: UserProfile | null;
}): Promise<{ ok: boolean; message: string }> {
  if (!params.currentUser) {
    return { ok: false, message: 'Sesión no disponible.' };
  }
  const isFounder = isStrictFounderAccount(params.currentUser);
  const canToggle =
    isFounder ||
    (Boolean(params.currentUser.isVerifiedCreator) &&
      params.event.creatorId === params.currentUser.id);

  if (!canToggle) {
    return {
      ok: false,
      message: 'Solo el creador del evento o el Director Fundador pueden cerrarlo.',
    };
  }

  if (!params.close && !isFounder && !params.event.publishFeePaid) {
    return {
      ok: false,
      message:
        'Este evento aún espera confirmación del pago de $10 USD por el Fundador.',
    };
  }

  const nextCanonical = params.close ? 'closed' : 'approved';
  const nextLegacy = params.close ? 'cerrado' : 'aprobado';
  const nowIso = new Date().toISOString();
  const payloads: Record<string, unknown>[] = [
    {
      status: nextCanonical,
      is_closed: params.close,
      updated_at: nowIso,
    },
    {
      status: nextLegacy,
      is_closed: params.close,
      updated_at: nowIso,
    },
    {
      status: nextLegacy,
      updated_at: nowIso,
    },
    {
      status: nextLegacy,
    },
  ];

  let lastError = 'No se pudo actualizar el estado del evento.';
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
        message: params.close
          ? 'Evento cerrado para nuevas inscripciones.'
          : 'Evento reactivado y visible en la comunidad.',
      };
    }

    if (res.error) {
      lastError = res.error.message || lastError;
      if (!isSchemaQueryError(res.error)) break;
    }
  }

  return { ok: false, message: lastError };
}

export async function updateCreatorEventStatusAsFounder(params: {
  event: CreatorEventRecord;
  nextStatus:
    | 'draft'
    | 'pending_review'
    | 'approved'
    | 'rejected'
    | 'active'
    | 'closed'
    | 'aprobado'
    | 'cerrado'
    | 'rechazado';
  currentUser: UserProfile | null;
}): Promise<{ ok: boolean; message: string }> {
  if (!isStrictFounderAccount(params.currentUser)) {
    return {
      ok: false,
      message:
        'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).',
    };
  }

  const normalizedTarget = normalizeCreatorEventStatus(params.nextStatus);
  const isApprove = normalizedTarget === 'approved';
  const isReview = normalizedTarget === 'pending_review';
  const isDraft = normalizedTarget === 'draft';
  const isClose = normalizedTarget === 'closed';

  const canonical = isApprove
    ? 'approved'
    : isReview
    ? 'pending_review'
    : isDraft
    ? 'draft'
    : isClose
    ? 'closed'
    : 'rejected';
  const legacy = isApprove
    ? 'aprobado'
    : isClose
    ? 'cerrado'
    : isReview || isDraft
    ? 'pendiente'
    : 'rechazado';

  const nowIso = new Date().toISOString();
  const payloads: Record<string, unknown>[] = [
    {
      status: canonical,
      is_closed: isClose,
      publish_fee_paid: isApprove ? true : params.event.publishFeePaid,
      reviewed_by: params.currentUser?.id ?? null,
      reviewed_at: nowIso,
      updated_at: nowIso,
    },
    {
      status: legacy,
      is_closed: isClose,
      publish_fee_paid: isApprove ? true : params.event.publishFeePaid,
      reviewed_by: params.currentUser?.id ?? null,
      reviewed_at: nowIso,
      updated_at: nowIso,
    },
    {
      status: legacy,
      is_closed: isClose,
      updated_at: nowIso,
    },
    {
      status: legacy,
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
      if (params.currentUser?.id) {
        markLocalDraftEventId(params.currentUser.id, params.event.id, isDraft);
      }
      if (params.event.creatorId && params.event.creatorId !== params.currentUser?.id) {
        markLocalDraftEventId(params.event.creatorId, params.event.id, isDraft);
      }
      return {
        ok: true,
        message: isApprove
          ? 'Evento aprobado y visible para toda la comunidad.'
          : isReview
          ? 'Evento marcado En revisión.'
          : isDraft
          ? 'Evento guardado como Borrador.'
          : isClose
          ? 'Evento marcado como cerrado.'
          : 'Evento marcado como Rechazado.',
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

export async function deleteCreatorEventInSupabase(params: {
  event: CreatorEventRecord;
  currentUser: UserProfile | null;
}): Promise<{ ok: boolean; message: string }> {
  if (!params.currentUser) {
    return { ok: false, message: 'Sesión no disponible.' };
  }
  const isFounder = isStrictFounderAccount(params.currentUser);
  const canDelete =
    isFounder ||
    (Boolean(params.currentUser.isVerifiedCreator) &&
      params.event.creatorId === params.currentUser.id);

  if (!canDelete) {
    return {
      ok: false,
      message:
        'Solo el creador del evento o el Director Fundador pueden eliminarlo.',
    };
  }

  try {
    await supabase
      .from('creator_event_participants')
      .delete()
      .eq('event_id', params.event.id);

    const { error } = await supabase
      .from('creator_events')
      .delete()
      .eq('id', params.event.id);

    if (error) {
      return {
        ok: false,
        message:
          error.message || 'No se pudo eliminar el evento en creator_events.',
      };
    }

    try {
      await supabase
        .from('posts')
        .delete()
        .contains('event_meta', { eventId: params.event.id });
    } catch {
      // ignore optional feed post cleanup if event_meta column or RLS differs
    }

    if (params.event.coverImageUrl) {
      deleteMediaFromCodlinkBucket(params.event.coverImageUrl).catch(() => {});
    }

    return {
      ok: true,
      message: 'Evento eliminado correctamente.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error ? err.message : 'Error al eliminar el evento.',
    };
  }
}

export const deleteCreatorEventAsFounder = deleteCreatorEventInSupabase;

export function isPaidEventEntry(entryFee?: string | number | null): boolean {
  if (parseNumericEntryFee(entryFee) > 0) return true;
  const clean = String(entryFee ?? '').trim().toLowerCase();
  if (!clean) return false;
  if (
    clean === 'gratis' ||
    clean === 'free' ||
    clean === '0' ||
    clean === '$0' ||
    clean === '$0 usd' ||
    clean === '0 usd'
  ) {
    return false;
  }
  return false;
}

export async function toggleJoinCreatorEventInSupabase(params: {
  event: CreatorEventRecord;
  currentUser: UserProfile | null;
  squadName?: string;
  paymentRef?: string;
}): Promise<{
  ok: boolean;
  isParticipating: boolean;
  message: string;
}> {
  if (!params.currentUser) {
    return {
      ok: false,
      isParticipating: false,
      message: 'Inicia sesión para inscribirte en este evento.',
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id || params.currentUser.id;
  if (!isSupabaseUuid(authUid)) {
    return {
      ok: false,
      isParticipating: false,
      message: 'Inicia sesión con tu cuenta para participar.',
    };
  }

  let alreadyJoined = params.event.isParticipating;
  try {
    const checkRes = await supabase
      .from('creator_event_participants')
      .select('id')
      .eq('event_id', params.event.id)
      .eq('user_id', authUid)
      .maybeSingle();
    if (!checkRes.error && checkRes.data?.id) {
      alreadyJoined = true;
    } else if (checkRes.error && isSchemaQueryError(checkRes.error)) {
      const altCheck = await supabase
        .from('creator_event_participants')
        .select('id')
        .eq('event_id', params.event.id)
        .eq('participant_id', authUid)
        .maybeSingle();
      if (!altCheck.error && altCheck.data?.id) {
        alreadyJoined = true;
      }
    }
  } catch {
    // fallback to passed state
  }

  if (alreadyJoined) {
    const delPrimary = await supabase
      .from('creator_event_participants')
      .delete()
      .eq('event_id', params.event.id)
      .eq('user_id', authUid);

    if (delPrimary.error && isSchemaQueryError(delPrimary.error)) {
      const delAlt = await supabase
        .from('creator_event_participants')
        .delete()
        .eq('event_id', params.event.id)
        .eq('participant_id', authUid);
      if (delAlt.error) {
        return {
          ok: false,
          isParticipating: true,
          message:
            delAlt.error.message ||
            'No se pudo cancelar tu inscripción al evento.',
        };
      }
    } else if (delPrimary.error) {
      return {
        ok: false,
        isParticipating: true,
        message:
          delPrimary.error.message ||
          'No se pudo cancelar tu inscripción al evento.',
      };
    }

    return {
      ok: true,
      isParticipating: false,
      message: 'Has salido del evento.',
    };
  }

  if (!isCreatorEventActive(params.event)) {
    return {
      ok: false,
      isParticipating: false,
      message: 'Este evento ya está cerrado o pendiente de activación.',
    };
  }

  if (
    params.event.maxParticipants &&
    params.event.participantsCount >= params.event.maxParticipants
  ) {
    return {
      ok: false,
      isParticipating: false,
      message: 'Cupos llenos para este evento.',
    };
  }

  const paidEntry = isPaidEventEntry(params.event.entryFee);
  const cleanSquadName = (params.squadName ?? '').trim();
  const cleanPaymentRef = (params.paymentRef ?? '').trim();

  if (params.event.modality === 'squads' && cleanSquadName.length < 2) {
    return {
      ok: false,
      isParticipating: false,
      message: 'Ingresa el nombre de tu escuadra para inscribirte.',
    };
  }
  if (paidEntry && cleanPaymentRef.length < 4) {
    return {
      ok: false,
      isParticipating: false,
      message:
        'Ingresa tu referencia de pago al organizador para completar la inscripción.',
    };
  }

  const initialPaymentStatus: CreatorEventParticipantPaymentStatus = paidEntry
    ? 'pending'
    : 'confirmed';

  const nowIso = new Date().toISOString();
  const insertPayloads: Record<string, unknown>[] = [
    {
      event_id: params.event.id,
      user_id: authUid,
      username: params.currentUser.gamerTag,
      squad_name: cleanSquadName || null,
      payment_ref: cleanPaymentRef || null,
      payment_status: initialPaymentStatus,
      created_at: nowIso,
    },
    {
      event_id: params.event.id,
      user_id: authUid,
      username: params.currentUser.gamerTag,
      created_at: nowIso,
    },
    {
      event_id: params.event.id,
      user_id: authUid,
      created_at: nowIso,
    },
    {
      event_id: params.event.id,
      user_id: authUid,
    },
    {
      event_id: params.event.id,
      participant_id: authUid,
    },
    {
      creator_event_id: params.event.id,
      user_id: authUid,
    },
  ];

  let lastError = 'No se pudo completar tu inscripción en creator_event_participants.';
  for (const payload of insertPayloads) {
    const res = await supabase
      .from('creator_event_participants')
      .insert(payload)
      .select('id')
      .maybeSingle();

    if (!res.error) {
      return {
        ok: true,
        isParticipating: true,
        message: paidEntry
          ? 'Inscripción enviada. El organizador confirmará tu pago pronto.'
          : '¡Inscripción confirmada en el evento!',
      };
    }

    if (res.error.code === '23505') {
      return {
        ok: true,
        isParticipating: true,
        message: 'Ya estás inscrito en este evento.',
      };
    }

    lastError = res.error.message || lastError;
    if (!isSchemaQueryError(res.error)) break;
  }

  return {
    ok: false,
    isParticipating: false,
    message: lastError,
  };
}

export async function updateEventParticipantPaymentStatusInSupabase(params: {
  event: CreatorEventRecord;
  participant: CreatorEventParticipantRecord;
  paymentStatus: 'confirmed' | 'rejected';
  currentUser: UserProfile | null;
}): Promise<{ ok: boolean; message: string }> {
  if (!params.currentUser) {
    return { ok: false, message: 'Sesión no disponible.' };
  }
  const isFounder = isStrictFounderAccount(params.currentUser);
  const isOwner = params.event.creatorId === params.currentUser.id;
  if (!isFounder && !isOwner) {
    return {
      ok: false,
      message: 'Solo el organizador del evento o el Fundador pueden confirmar pagos.',
    };
  }

  const payloads: Record<string, unknown>[] = [
    { payment_status: params.paymentStatus },
  ];

  let lastError = 'No se pudo actualizar el estado del participante.';
  for (const payload of payloads) {
    const byId = await supabase
      .from('creator_event_participants')
      .update(payload)
      .eq('id', params.participant.id)
      .select('id')
      .maybeSingle();

    if (!byId.error && byId.data) {
      return {
        ok: true,
        message:
          params.paymentStatus === 'confirmed'
            ? `Pago de ${params.participant.gamerTag} confirmado.`
            : `Inscripción de ${params.participant.gamerTag} rechazada.`,
      };
    }
    if (byId.error) {
      lastError = byId.error.message || lastError;
      if (!isSchemaQueryError(byId.error)) break;
    }
  }

  return { ok: false, message: lastError };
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
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'creator_event_participants',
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

