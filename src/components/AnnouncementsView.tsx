import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Megaphone,
  Pin,
  Plus,
  Shield,
  X,
} from 'lucide-react';
import {
  FOUNDER_BADGE_LABEL,
  FOUNDER_GAMER_TAG,
  isFounderEmail,
  isFounderGamerTag,
} from '../services/sessionService';
import {
  AnnouncementCategory,
  AnnouncementItem,
  FeedPost,
  OtherPlayerProfile,
  ReactionType,
  ShareChannel,
  UserProfile,
} from '../types/codlink';
import { PostInteractionSnapshot } from './ArmeriaView';
import {
  PostInteractionsBar,
  PostShareContext,
} from './PostInteractionsBar';

interface AnnouncementsViewProps {
  profile: UserProfile;
  announcements: AnnouncementItem[];
  feedPosts?: FeedPost[];
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  extraInteractionsById?: Record<string, PostInteractionSnapshot>;
  onPublishAnnouncement: (input: {
    title: string;
    category: AnnouncementCategory;
    body: string;
    pinnedToFeed: boolean;
  }) => void;
  onToggleReaction?: (
    postId: string,
    reaction: ReactionType,
    targetAuthorId?: string
  ) => void;
  onAddComment?: (
    postId: string,
    text: string,
    targetAuthorId?: string
  ) => void;
  onSharePost?: (channel: ShareChannel, context: PostShareContext) => void;
  onBackToFeed: () => void;
}

const CATEGORIES: AnnouncementCategory[] = [
  'Novedad',
  'Evento',
  'Torneo',
  'Regalos',
];

export const AnnouncementsView: React.FC<AnnouncementsViewProps> = ({
  profile,
  announcements,
  feedPosts = [],
  extraPlayersById = {},
  extraInteractionsById = {},
  onPublishAnnouncement,
  onToggleReaction,
  onAddComment,
  onSharePost,
  onBackToFeed,
}) => {
  const [filter, setFilter] = useState<'Todos' | AnnouncementCategory>('Todos');
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('Novedad');
  const [body, setBody] = useState('');
  const [pinnedToFeed, setPinnedToFeed] = useState(true);
  const [publishedBanner, setPublishedBanner] = useState('');

  const isFounder =
    isFounderEmail(profile.email) ||
    Boolean(
      profile.isFounder && isFounderGamerTag(profile.gamerTag, profile.email)
    );

  const baseAnnouncements =
    filter === 'Todos'
      ? announcements
      : announcements.filter((a) => a.category === filter);
  const visibleAnnouncements = [...baseAnnouncements].sort(
    (a, b) => Number(Boolean(b.pinnedToFeed)) - Number(Boolean(a.pinnedToFeed))
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFounder || !title.trim() || !body.trim()) return;

    onPublishAnnouncement({
      title: title.trim(),
      category,
      body: body.trim(),
      pinnedToFeed,
    });

    setTitle('');
    setBody('');
    setPinnedToFeed(true);
    setFormOpen(false);
    setPublishedBanner(
      pinnedToFeed
        ? 'Anuncio oficial publicado y fijado en el feed principal.'
        : 'Anuncio oficial publicado en el tablón.'
    );
    setTimeout(() => setPublishedBanner(''), 3500);
  };

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Cabecera de Anuncios Oficiales */}
      <section className="bg-[#14171C] border border-[#232832] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E2A43B]">
              <Megaphone className="w-4 h-4" aria-hidden="true" />
              <span>Canal Oficial · COD LINK</span>
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
              Noticias y Anuncios Oficiales
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
              Novedades de temporada, torneos de escuadra, eventos y actualizaciones.
            </p>
          </div>

          {isFounder && (
            <button
              type="button"
              onClick={() => setFormOpen((v) => !v)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              {formOpen ? (
                <>
                  <X className="w-4 h-4" />
                  <span>Cancelar</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>+ Publicar Anuncio</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Filtros por tipo */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#0D1014] border border-[#222731] max-w-full">
          {(['Todos', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === cat
                  ? 'bg-[#1F242D] text-[#E2A43B]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {!isFounder && (
        <div className="p-3.5 rounded-xl bg-[#11151B] border border-[#232934] flex items-center gap-2 text-xs text-[#9CA3AF]">
          <Shield className="w-4 h-4 text-[#E2A43B] shrink-0" />
          <span>
            Canal oficial administrado exclusivamente por el {FOUNDER_BADGE_LABEL} ({FOUNDER_GAMER_TAG}).
          </span>
        </div>
      )}

      {publishedBanner && (
        <div className="p-3.5 rounded-xl bg-[#1A241E] border border-[#2B4736] text-xs text-[#A7F3D0] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0 text-[#34D399]" />
          <span>{publishedBanner}</span>
        </div>
      )}

      {/* Formulario exclusivo Director Fundador */}
      {isFounder && formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#14171C] border border-[#E2A43B]/45 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#E2A43B]" />
              Publicar comunicado oficial
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="ann-title"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Título del anuncio
              </label>
              <input
                id="ann-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Torneo Relámpago 5v5 este domingo"
                maxLength={80}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
              />
            </div>

            <div>
              <label
                htmlFor="ann-cat"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Categoría
              </label>
              <select
                id="ann-cat"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as AnnouncementCategory)
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#E2A43B]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="ann-body"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              Mensaje oficial
            </label>
            <textarea
              id="ann-body"
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Detalla fechas, premios, cambios o avisos para toda la comunidad..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#252B35] text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B] resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPinnedToFeed((v) => !v)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                pinnedToFeed
                  ? 'bg-[#E2A43B]/15 border-[#E2A43B] text-[#FBBF24]'
                  : 'bg-[#0F1216] border-[#252B35] text-[#9CA3AF]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>
                {pinnedToFeed
                  ? 'Fijado en el Feed principal'
                  : 'Solo en pestaña Anuncios'}
              </span>
            </button>

            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] text-xs font-semibold cursor-pointer"
            >
              Publicar ahora
            </button>
          </div>
        </form>
      )}

      {/* Listado de anuncios */}
      <div className="space-y-3">
        {visibleAnnouncements.length === 0 ? (
          <div className="bg-[#14171C] border border-[#232832] rounded-2xl p-6 text-center">
            <Megaphone
              className="w-6 h-6 text-[#E2A43B] mx-auto mb-2"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-[#F1F3F5]">
              Sin anuncios en esta categoría
            </p>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Los comunicados oficiales publicados por el Fundador aparecerán aquí en tiempo real.
            </p>
          </div>
        ) : (
          visibleAnnouncements.map((item) => {
            const linkedPost = feedPosts.find((fp) => fp.id === item.id);
            const fallbackState = extraInteractionsById[item.id];
            const reactions = linkedPost?.reactions ??
              fallbackState?.reactions ?? {
                like: 0,
                dislike: 0,
                fire: 0,
                heart: 0,
              };
            const userReactions =
              linkedPost?.userReactions ?? fallbackState?.userReactions ?? [];
            const sharesCount =
              linkedPost?.sharesCount ?? fallbackState?.sharesCount ?? 0;
            const comments =
              linkedPost?.comments ?? fallbackState?.comments ?? [];

            return (
              <article
                key={item.id}
                className={`bg-[#14171C] border rounded-2xl overflow-hidden ${
                  item.pinnedToFeed ? 'border-[#E2A43B]/40' : 'border-[#232832]'
                }`}
              >
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#E2A43B]">
                        {item.category}
                      </span>
                      <span className="text-[#6B7280]">·</span>
                      <span className="text-[#9CA3AF]">
                        {item.createdAtLabel}
                      </span>
                    </div>

                    {item.pinnedToFeed && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FBBF24]">
                        <Pin className="w-3 h-3" />
                        Fijado en Feed
                      </span>
                    )}
                  </div>

                  <h2 className="mt-2 font-display text-xl font-bold text-[#F1F3F5]">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line">
                    {item.body}
                  </p>

                  <div className="mt-3 pt-3 border-t border-[#1F242D] flex items-center gap-2 text-xs text-[#9CA3AF]">
                    <span className="font-semibold text-[#F1F3F5]">
                      {item.authorName}
                    </span>
                    {item.authorIsFounder && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E2A43B]/15 border border-[#E2A43B]/40 text-[11px] font-semibold text-[#FBBF24]">
                        <Award className="w-3 h-3" />
                        {FOUNDER_BADGE_LABEL}
                      </span>
                    )}
                  </div>
                </div>

                <PostInteractionsBar
                  postId={item.id}
                  profile={profile}
                  reactions={reactions}
                  userReactions={userReactions}
                  sharesCount={sharesCount}
                  comments={comments}
                  extraPlayersById={extraPlayersById}
                  shareContext={{
                    postId: item.id,
                    authorId:
                      linkedPost?.authorId ?? item.authorId ?? 'founder',
                    authorName: item.authorName,
                    title: item.title,
                    text: item.body,
                  }}
                  onToggleReaction={(pid, reaction) =>
                    onToggleReaction?.(
                      pid,
                      reaction,
                      linkedPost?.authorId ?? item.authorId
                    )
                  }
                  onAddComment={(pid, text) =>
                    onAddComment?.(
                      pid,
                      text,
                      linkedPost?.authorId ?? item.authorId
                    )
                  }
                  onShare={(channel, ctx) => onSharePost?.(channel, ctx)}
                />
              </article>
            );
          })
        )}
      </div>

      <div className="pt-1">
        <button
          type="button"
          onClick={onBackToFeed}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#14171C] hover:bg-[#1B2028] border border-[#242A34] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver al feed principal</span>
        </button>
      </div>
    </div>
  );
};
