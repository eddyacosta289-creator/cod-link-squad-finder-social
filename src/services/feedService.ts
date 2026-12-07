import { MEDIA_ASSETS } from '../data/assetRegistry';
import { getRankByOrder } from '../data/ranks';
import {
  SupabasePostCommentRow,
  SupabasePostLikeRow,
  SupabasePostRow,
  SupabaseProfileRow,
  supabase,
} from '../lib/supabase';
import {
  FeedComment,
  FeedPost,
  FounderFrameStyle,
  OtherPlayerProfile,
  PlayerGender,
  PostCategory,
  ReactionType,
  UserProfile,
  VictoryHighlight,
} from '../types/codlink';
import { isSupabaseUuid } from './progressionService';
import {
  FOUNDER_GAMER_TAG,
  isFounderEmail,
  isFounderGamerTag,
  isVipActive,
  normalizeFounderFrameStyle,
  normalizePlayerGender,
} from './sessionService';

const VALID_POST_CATEGORIES: PostCategory[] = [
  'Comunidad',
  'Victoria',
  'Armería',
  'Anuncio',
];

function sanitizeCategory(raw: string | null | undefined): PostCategory {
  if (raw && VALID_POST_CATEGORIES.includes(raw as PostCategory)) {
    return raw as PostCategory;
  }
  return 'Comunidad';
}

export function sanitizeMediaUrl(url: string | null | undefined): string | undefined {
  const clean = (url ?? '').trim();
  if (!clean) return undefined;
  if (
    clean.startsWith('https://') ||
    clean.startsWith('http://') ||
    clean.startsWith('/')
  ) {
    return clean;
  }
  return undefined;
}

export function formatRelativeTimeLabel(isoDate?: string | null): string {
  if (!isoDate) return 'Ahora mismo';
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return 'Ahora mismo';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Ahora mismo';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} d`;
  return new Date(ts).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
  });
}

function unwrapJoinedProfile(
  joined: SupabaseProfileRow | SupabaseProfileRow[] | null | undefined
): SupabaseProfileRow | null {
  if (!joined) return null;
  if (Array.isArray(joined)) return joined[0] ?? null;
  return joined;
}

function resolveAuthorInfo(
  authorId: string,
  joinedProfile: SupabaseProfileRow | null,
  profilesMap: Record<string, OtherPlayerProfile>
): {
  authorName: string;
  authorAvatar: string;
  authorRankId: string;
  authorIsVip: boolean;
  authorVipExpiresAt: string | null;
  authorGender: PlayerGender | null;
  authorIsFounder: boolean;
  authorFounderFrameStyle: FounderFrameStyle | null;
} {
  const fallbackPlayer = profilesMap[authorId];
  const rawName = (
    joinedProfile?.username ||
    joinedProfile?.gamer_tag ||
    fallbackPlayer?.gamerTag ||
    joinedProfile?.email?.split('@')[0] ||
    'Operador'
  ).trim();
  const email = joinedProfile?.email ?? undefined;
  const isFounder = email
    ? isFounderEmail(email)
    : Boolean(
        joinedProfile?.is_founder ||
          fallbackPlayer?.isFounder ||
          isFounderGamerTag(rawName)
      );
  const authorName = isFounder ? FOUNDER_GAMER_TAG : rawName;
  const rankLevel = isFounder
    ? 12
    : typeof joinedProfile?.rank_level === 'number' &&
      Number.isFinite(joinedProfile.rank_level)
    ? Math.max(1, Math.min(12, Math.floor(joinedProfile.rank_level)))
    : fallbackPlayer?.rankLevel ?? 1;

  const authorRankId =
    joinedProfile?.equipped_rank_id ||
    fallbackPlayer?.equippedRankId ||
    getRankByOrder(rankLevel).id;

  const authorAvatar =
    sanitizeMediaUrl(joinedProfile?.avatar_url) ||
    fallbackPlayer?.avatarUrl ||
    MEDIA_ASSETS.avatarGhost;

  const authorVipExpiresAt = isFounder
    ? null
    : joinedProfile?.vip_expires_at ?? fallbackPlayer?.vipExpiresAt ?? null;
  const authorIsVip = isVipActive(
    joinedProfile?.is_vip ?? fallbackPlayer?.isVip,
    authorVipExpiresAt,
    isFounder
  );
  const authorGender =
    normalizePlayerGender(joinedProfile?.gender ?? fallbackPlayer?.gender) ??
    (isFounder ? 'male' : null);

  const authorFounderFrameStyle = isFounder
    ? normalizeFounderFrameStyle(
        joinedProfile?.founder_frame_style ?? fallbackPlayer?.founderFrameStyle
      )
    : null;

  return {
    authorName,
    authorAvatar,
    authorRankId,
    authorIsVip,
    authorVipExpiresAt,
    authorGender,
    authorIsFounder: isFounder,
    authorFounderFrameStyle,
  };
}

function parseVictoryMeta(raw: unknown): VictoryHighlight | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (!obj.mode && !obj.result) return undefined;
  return {
    mode: String(obj.mode ?? 'Partida'),
    result: String(obj.result ?? 'Victoria'),
    kdaOrKills: String(obj.kdaOrKills ?? 'MVP'),
    mapName: String(obj.mapName ?? 'COD: Mobile'),
    isMvp: Boolean(obj.isMvp),
  };
}

function parseArmeriaMeta(raw: unknown): FeedPost['armeriaMeta'] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (!obj.weaponName || !obj.gunsmithCode) return undefined;
  return {
    weaponName: String(obj.weaponName),
    mode: obj.mode === 'BR' ? 'BR' : 'MJ',
    gunsmithCode: String(obj.gunsmithCode),
    attachments: Array.isArray(obj.attachments)
      ? obj.attachments.map((a) => String(a))
      : [],
  };
}

function parseReactions(raw: unknown): FeedPost['reactions'] {
  if (!raw || typeof raw !== 'object') {
    return { like: 0, fire: 0, respect: 0 };
  }
  const obj = raw as Record<string, unknown>;
  return {
    like: Math.max(0, Number(obj.like ?? 0) || 0),
    fire: Math.max(0, Number(obj.fire ?? 0) || 0),
    respect: Math.max(0, Number(obj.respect ?? 0) || 0),
  };
}

function sanitizeReactionType(raw: string | null | undefined): ReactionType {
  if (raw === 'fire' || raw === 'respect') return raw;
  return 'like';
}

function mapCommentRow(
  row: SupabasePostCommentRow,
  profilesMap: Record<string, OtherPlayerProfile>
): FeedComment {
  const joined = unwrapJoinedProfile(row.profiles);
  const author = resolveAuthorInfo(row.author_id, joined, profilesMap);
  return {
    id: String(row.id),
    authorId: row.author_id,
    authorName: author.authorName,
    authorAvatar: author.authorAvatar,
    authorRankId: author.authorRankId,
    authorIsVip: author.authorIsVip,
    authorVipExpiresAt: author.authorVipExpiresAt,
    authorGender: author.authorGender,
    authorIsFounder: author.authorIsFounder,
    authorFounderFrameStyle: author.authorFounderFrameStyle,
    text: String(row.content ?? row.text ?? '').trim(),
    createdAtLabel: formatRelativeTimeLabel(row.created_at),
  };
}

interface LikesAggregation {
  tableAvailable: boolean;
  hasTypedReactions: boolean;
  countsByPost: Map<string, FeedPost['reactions']>;
  userReactionsByPost: Map<string, ReactionType[]>;
}

async function fetchPostLikesAggregation(
  currentUserId?: string
): Promise<LikesAggregation> {
  const countsByPost = new Map<string, FeedPost['reactions']>();
  const userReactionsByPost = new Map<string, ReactionType[]>();

  try {
    const res = await supabase
      .from('post_likes')
      .select('*')
      .limit(1500);

    if (res.error || !Array.isArray(res.data)) {
      return {
        tableAvailable: false,
        hasTypedReactions: false,
        countsByPost,
        userReactionsByPost,
      };
    }

    let hasTypedReactions = false;
    const rows = res.data as SupabasePostLikeRow[];
    const seenPairs = new Set<string>();

    for (const row of rows) {
      if (!row?.post_id || !row?.user_id) continue;
      if (row.reaction_type) hasTypedReactions = true;
      const reaction = sanitizeReactionType(row.reaction_type);
      const dedupeKey = `${row.post_id}:${row.user_id}:${reaction}`;
      if (seenPairs.has(dedupeKey)) continue;
      seenPairs.add(dedupeKey);

      const currentCounts = countsByPost.get(row.post_id) ?? {
        like: 0,
        fire: 0,
        respect: 0,
      };
      currentCounts[reaction] += 1;
      countsByPost.set(row.post_id, currentCounts);

      if (currentUserId && row.user_id === currentUserId) {
        const list = userReactionsByPost.get(row.post_id) ?? [];
        if (!list.includes(reaction)) {
          list.push(reaction);
          userReactionsByPost.set(row.post_id, list);
        }
      }
    }

    return {
      tableAvailable: true,
      hasTypedReactions,
      countsByPost,
      userReactionsByPost,
    };
  } catch {
    return {
      tableAvailable: false,
      hasTypedReactions: false,
      countsByPost,
      userReactionsByPost,
    };
  }
}

function mapPostRow(
  row: SupabasePostRow,
  commentsForPost: FeedComment[],
  profilesMap: Record<string, OtherPlayerProfile>,
  likesAgg: LikesAggregation,
  previousUserReactions: ReactionType[]
): FeedPost {
  const joined = unwrapJoinedProfile(row.profiles);
  const author = resolveAuthorInfo(row.author_id, joined, profilesMap);
  const postId = String(row.id);
  const rowParsed = parseReactions(row.reactions);
  const tableCounts = likesAgg.countsByPost.get(postId) ?? {
    like: 0,
    fire: 0,
    respect: 0,
  };

  const reactions: FeedPost['reactions'] = likesAgg.tableAvailable
    ? likesAgg.hasTypedReactions
      ? tableCounts
      : {
          like: tableCounts.like,
          fire: rowParsed.fire,
          respect: rowParsed.respect,
        }
    : rowParsed;

  const userReactions = likesAgg.tableAvailable
    ? likesAgg.userReactionsByPost.get(postId) ?? []
    : previousUserReactions;

  return {
    id: postId,
    authorId: row.author_id,
    authorName: author.authorName,
    authorAvatar: author.authorAvatar,
    authorRankId: author.authorRankId,
    authorIsVip: author.authorIsVip,
    authorVipExpiresAt: author.authorVipExpiresAt,
    authorGender: author.authorGender,
    authorIsFounder: author.authorIsFounder,
    authorFounderFrameStyle: author.authorFounderFrameStyle,
    isPinned: Boolean(row.is_pinned),
    category: sanitizeCategory(row.category),
    content: String(row.content ?? '').trim(),
    imageUrl: sanitizeMediaUrl(row.image_url),
    imageAlt: row.image_alt ?? undefined,
    matchSummary: row.match_summary ?? undefined,
    victoryMeta: parseVictoryMeta(row.victory_meta),
    armeriaMeta: parseArmeriaMeta(row.armeria_meta),
    createdAtLabel: formatRelativeTimeLabel(row.created_at),
    reactions,
    userReactions,
    comments: commentsForPost,
  };
}

function isSchemaQueryError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST200' ||
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    err.code === '42P01' ||
    /relationship|column .* does not exist|schema cache/i.test(err.message ?? '')
  );
}

export async function fetchFeedPostsFromSupabase(
  profilesMap: Record<string, OtherPlayerProfile>,
  previousPosts: FeedPost[] = [],
  currentUserId?: string
): Promise<FeedPost[]> {
  const prevReactionsById = new Map<string, ReactionType[]>();
  for (const p of previousPosts) {
    if (p.userReactions.length > 0) {
      prevReactionsById.set(p.id, p.userReactions);
    }
  }

  try {
    const [joinedPostsRes, likesAgg] = await Promise.all([
      supabase
        .from('posts')
        .select(
          '*, profiles:author_id(id, email, username, gamer_tag, avatar_url, rank_level, equipped_rank_id, is_vip, vip_expires_at, gender, is_founder), post_comments(*, profiles:author_id(id, email, username, gamer_tag, avatar_url, rank_level, equipped_rank_id, is_vip, vip_expires_at, gender, is_founder))'
        )
        .order('created_at', { ascending: false })
        .limit(100),
      fetchPostLikesAggregation(currentUserId),
    ]);

    if (!joinedPostsRes.error && Array.isArray(joinedPostsRes.data)) {
      return (joinedPostsRes.data as SupabasePostRow[]).map((row) => {
        const rawComments = Array.isArray(row.post_comments)
          ? [...row.post_comments]
          : [];
        rawComments.sort((a, b) =>
          String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))
        );
        const mappedComments = rawComments.map((c) =>
          mapCommentRow(c, profilesMap)
        );
        return mapPostRow(
          row,
          mappedComments,
          profilesMap,
          likesAgg,
          prevReactionsById.get(String(row.id)) ?? []
        );
      });
    }

    const [postsRes, commentsRes] = await Promise.all([
      supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('post_comments')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(400),
    ]);

    if (postsRes.error || !Array.isArray(postsRes.data)) {
      return [];
    }

    const mergedProfilesMap = { ...profilesMap };
    if (Object.keys(mergedProfilesMap).length === 0) {
      const profRes = await supabase
        .from('profiles')
        .select('id, email, username, gamer_tag, avatar_url, rank_level, equipped_rank_id, is_vip, vip_expires_at, gender, is_founder')
        .limit(200);
      if (!profRes.error && Array.isArray(profRes.data)) {
        for (const pr of profRes.data as SupabaseProfileRow[]) {
          const info = resolveAuthorInfo(pr.id, pr, {});
          mergedProfilesMap[pr.id] = {
            id: pr.id,
            gamerTag: info.authorName,
            codUid: '',
            role: 'Rusher',
            gender: info.authorGender,
            statusText: '',
            avatarUrl: info.authorAvatar,
            equippedRankId: info.authorRankId,
            unlockedRankIds: [],
            rankLevel: pr.rank_level ?? 1,
            isVip: info.authorIsVip,
            vipExpiresAt: info.authorVipExpiresAt,
            isFounder: info.authorIsFounder,
            founderFrameStyle: info.authorFounderFrameStyle,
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
        }
      }
    }

    const commentsByPostId = new Map<string, FeedComment[]>();
    const rawComments =
      !commentsRes.error && Array.isArray(commentsRes.data)
        ? (commentsRes.data as SupabasePostCommentRow[])
        : [];

    for (const cRow of rawComments) {
      const mapped = mapCommentRow(cRow, mergedProfilesMap);
      const list = commentsByPostId.get(String(cRow.post_id)) ?? [];
      list.push(mapped);
      commentsByPostId.set(String(cRow.post_id), list);
    }

    return (postsRes.data as SupabasePostRow[]).map((row) =>
      mapPostRow(
        row,
        commentsByPostId.get(String(row.id)) ?? [],
        mergedProfilesMap,
        likesAgg,
        prevReactionsById.get(String(row.id)) ?? []
      )
    );
  } catch {
    return [];
  }
}

export async function createPostInSupabase(input: {
  profile: UserProfile;
  category: PostCategory;
  content: string;
  matchSummary?: string;
  victoryMeta?: VictoryHighlight;
  armeriaMeta?: FeedPost['armeriaMeta'];
  imageUrl?: string;
  imageAlt?: string;
  isPinned?: boolean;
}): Promise<FeedPost> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id;
  if (!authUid) {
    throw new Error('Inicia sesión para publicar en COD LINK.');
  }

  const safeImageUrl = sanitizeMediaUrl(input.imageUrl);
  const victoryMeta =
    input.victoryMeta ??
    (input.category === 'Victoria'
      ? {
          mode: 'Partida Destacada',
          result: input.matchSummary || 'Victoria Registrada',
          kdaOrKills: 'MVP',
          mapName: 'Multijugador / BR',
          isMvp: true,
        }
      : undefined);

  const fullPayload = {
    author_id: authUid,
    category: input.category,
    content: input.content.trim(),
    match_summary: input.matchSummary ?? null,
    victory_meta: victoryMeta ?? null,
    armeria_meta: input.armeriaMeta ?? null,
    image_url: safeImageUrl ?? null,
    image_alt: input.imageAlt ?? null,
    is_pinned: Boolean(input.isPinned),
    reactions: { like: 0, fire: 0, respect: 0 },
  };

  let insertedRow: SupabasePostRow | null = null;
  const firstRes = await supabase
    .from('posts')
    .insert(fullPayload)
    .select(
      '*, profiles:author_id(id, email, username, gamer_tag, avatar_url, rank_level, equipped_rank_id, is_vip, vip_expires_at, gender, is_founder)'
    )
    .single();

  if (!firstRes.error && firstRes.data) {
    insertedRow = firstRes.data as SupabasePostRow;
  } else if (isSchemaQueryError(firstRes.error)) {
    const minimalPayload: Record<string, unknown> = {
      author_id: authUid,
      category: input.category,
      content: input.content.trim(),
    };
    if (input.matchSummary) minimalPayload.match_summary = input.matchSummary;
    if (safeImageUrl) minimalPayload.image_url = safeImageUrl;

    const retry = await supabase
      .from('posts')
      .insert(minimalPayload)
      .select('*')
      .single();

    if (retry.error) {
      const bareRetry = await supabase
        .from('posts')
        .insert({
          author_id: authUid,
          content: input.content.trim(),
        })
        .select('*')
        .single();
      if (bareRetry.error || !bareRetry.data) {
        throw new Error('No se pudo guardar la publicación en Supabase.');
      }
      insertedRow = bareRetry.data as SupabasePostRow;
    } else if (retry.data) {
      insertedRow = retry.data as SupabasePostRow;
    }
  } else {
    throw new Error(
      firstRes.error?.message || 'No se pudo publicar en Supabase.'
    );
  }

  if (!insertedRow) {
    throw new Error('No se recibió respuesta al crear la publicación.');
  }

  const joined = unwrapJoinedProfile(insertedRow.profiles);
  return {
    id: String(insertedRow.id),
    authorId: authUid,
    authorName: joined?.username || input.profile.gamerTag,
    authorAvatar: sanitizeMediaUrl(joined?.avatar_url) || input.profile.avatarUrl,
    authorRankId:
      joined?.equipped_rank_id ||
      (joined?.rank_level ? getRankByOrder(joined.rank_level).id : input.profile.equippedRankId),
    authorIsVip: isVipActive(
      input.profile.isVip,
      input.profile.vipExpiresAt,
      input.profile.isFounder
    ),
    authorVipExpiresAt: input.profile.vipExpiresAt ?? null,
    authorGender: input.profile.gender ?? null,
    authorIsFounder: Boolean(input.profile.isFounder),
    authorFounderFrameStyle: input.profile.isFounder
      ? normalizeFounderFrameStyle(input.profile.founderFrameStyle)
      : null,
    isPinned: Boolean(insertedRow.is_pinned ?? input.isPinned),
    category: sanitizeCategory(insertedRow.category ?? input.category),
    content: String(insertedRow.content ?? input.content).trim(),
    imageUrl: sanitizeMediaUrl(insertedRow.image_url) ?? safeImageUrl,
    imageAlt: insertedRow.image_alt ?? input.imageAlt,
    matchSummary: insertedRow.match_summary ?? input.matchSummary,
    victoryMeta: parseVictoryMeta(insertedRow.victory_meta) ?? victoryMeta,
    armeriaMeta: parseArmeriaMeta(insertedRow.armeria_meta) ?? input.armeriaMeta,
    createdAtLabel: 'Ahora mismo',
    reactions: parseReactions(insertedRow.reactions),
    userReactions: [],
    comments: [],
  };
}

export async function createCommentInSupabase(input: {
  postId: string;
  text: string;
  profile: UserProfile;
}): Promise<FeedComment> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const authUid = session?.user?.id;
  if (!authUid) {
    throw new Error('Inicia sesión para comentar.');
  }

  const cleanText = input.text.trim();
  if (!cleanText) {
    throw new Error('El comentario no puede estar vacío.');
  }

  if (!isSupabaseUuid(input.postId)) {
    throw new Error('Identificador de publicación inválido.');
  }

  let inserted: SupabasePostCommentRow | null = null;
  const firstRes = await supabase
    .from('post_comments')
    .insert({
      post_id: input.postId,
      author_id: authUid,
      content: cleanText,
    })
    .select(
      '*, profiles:author_id(id, email, username, gamer_tag, avatar_url, rank_level, equipped_rank_id, is_vip, vip_expires_at, gender, is_founder)'
    )
    .single();

  if (!firstRes.error && firstRes.data) {
    inserted = firstRes.data as SupabasePostCommentRow;
  } else if (isSchemaQueryError(firstRes.error)) {
    const retryText = await supabase
      .from('post_comments')
      .insert({
        post_id: input.postId,
        author_id: authUid,
        text: cleanText,
      })
      .select('*')
      .single();

    if (!retryText.error && retryText.data) {
      inserted = retryText.data as SupabasePostCommentRow;
    } else {
      const retryContent = await supabase
        .from('post_comments')
        .insert({
          post_id: input.postId,
          author_id: authUid,
          content: cleanText,
        })
        .select('*')
        .single();
      if (retryContent.error || !retryContent.data) {
        throw new Error('No se pudo guardar el comentario en Supabase.');
      }
      inserted = retryContent.data as SupabasePostCommentRow;
    }
  } else {
    throw new Error(
      firstRes.error?.message || 'No se pudo enviar el comentario.'
    );
  }

  if (!inserted) {
    throw new Error('No se pudo guardar el comentario.');
  }

  const joined = unwrapJoinedProfile(inserted.profiles);
  return {
    id: String(inserted.id),
    authorId: authUid,
    authorName: joined?.username || input.profile.gamerTag,
    authorAvatar: sanitizeMediaUrl(joined?.avatar_url) || input.profile.avatarUrl,
    authorRankId:
      joined?.equipped_rank_id ||
      (joined?.rank_level ? getRankByOrder(joined.rank_level).id : input.profile.equippedRankId),
    authorIsVip: isVipActive(
      input.profile.isVip,
      input.profile.vipExpiresAt,
      input.profile.isFounder
    ),
    authorVipExpiresAt: input.profile.vipExpiresAt ?? null,
    authorGender: input.profile.gender ?? null,
    authorIsFounder: Boolean(input.profile.isFounder),
    authorFounderFrameStyle: input.profile.isFounder
      ? normalizeFounderFrameStyle(input.profile.founderFrameStyle)
      : null,
    text: String(inserted.content ?? inserted.text ?? cleanText).trim(),
    createdAtLabel: 'Ahora mismo',
  };
}

export async function togglePostReactionInSupabase(
  postId: string,
  reaction: ReactionType,
  isRemoving: boolean,
  reactions: FeedPost['reactions']
): Promise<void> {
  if (!isSupabaseUuid(postId)) return;
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const authUid = session?.user?.id;

    if (authUid) {
      if (isRemoving) {
        const delRes = await supabase
          .from('post_likes')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', authUid)
          .eq('reaction_type', reaction);

        if (delRes.error && isSchemaQueryError(delRes.error)) {
          await supabase
            .from('post_likes')
            .delete()
            .eq('post_id', postId)
            .eq('user_id', authUid);
        }
      } else {
        const insRes = await supabase.from('post_likes').insert({
          post_id: postId,
          user_id: authUid,
          reaction_type: reaction,
        });

        if (insRes.error && isSchemaQueryError(insRes.error)) {
          await supabase.from('post_likes').insert({
            post_id: postId,
            user_id: authUid,
          });
        }
      }
    }

    await supabase
      .from('posts')
      .update({ reactions })
      .eq('id', postId);
  } catch {
    // ignore optional reactions update failure
  }
}

export function subscribeToFeedChanges(
  userId: string,
  onChange: () => void
): () => void {
  if (!userId) return () => {};

  const channel = supabase
    .channel(`codlink-feed-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'posts' },
      () => {
        onChange();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'post_comments' },
      () => {
        onChange();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'post_likes' },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

