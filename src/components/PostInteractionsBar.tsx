import React, { useState } from 'react';
import {
  Award,
  Check,
  Copy,
  ExternalLink,
  Flame,
  Heart,
  Link2,
  MessageSquare,
  Repeat2,
  Send,
  Share2,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { getRankById } from '../data/ranks';
import {
  FOUNDER_BADGE_LABEL,
  isFounderEmail,
  isFounderGamerTag,
  isVipActive,
} from '../services/sessionService';
import {
  FeedComment,
  OtherPlayerProfile,
  ReactionType,
  ShareChannel,
  UserProfile,
} from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';
import { RankEmblem } from './RankEmblem';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';

export interface PostShareContext {
  postId: string;
  authorId: string;
  authorName: string;
  title: string;
  text: string;
  gunsmithCode?: string;
  weaponName?: string;
}

interface PostInteractionsBarProps {
  postId: string;
  profile: UserProfile;
  reactions: {
    like: number;
    dislike: number;
    fire: number;
    heart: number;
  };
  userReactions: ReactionType[];
  sharesCount?: number;
  comments: FeedComment[];
  blockedIds?: string[];
  extraPlayersById?: Record<string, OtherPlayerProfile>;
  shareContext: PostShareContext;
  rightSlot?: React.ReactNode;
  compact?: boolean;
  onToggleReaction: (postId: string, reaction: ReactionType) => void;
  onAddComment: (postId: string, text: string) => void;
  onShare: (channel: ShareChannel, context: PostShareContext) => void;
}

function copyTextSafely(text: string): void {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
    return;
  }
  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
    } catch {
      // ignore clipboard fallback error
    }
    document.body.removeChild(textarea);
  }
}

export const PostInteractionsBar: React.FC<PostInteractionsBarProps> = ({
  postId,
  profile,
  reactions,
  userReactions,
  sharesCount = 0,
  comments,
  blockedIds = [],
  extraPlayersById = {},
  shareContext,
  rightSlot,
  compact = false,
  onToggleReaction,
  onAddComment,
  onShare,
}) => {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [shareNotice, setShareNotice] = useState('');

  const visibleComments =
    blockedIds.length > 0
      ? comments.filter((c) => !c.authorId || !blockedIds.includes(c.authorId))
      : comments;

  const showTempNotice = (msg: string) => {
    setShareNotice(msg);
    window.setTimeout(() => {
      setShareNotice((prev) => (prev === msg ? '' : prev));
    }, 2800);
  };

  const buildShareUrl = () => {
    if (typeof window === 'undefined') {
      return `https://codlink.app/?post=${encodeURIComponent(postId)}`;
    }
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?post=${encodeURIComponent(postId)}`;
  };

  const handleShareInternal = () => {
    onShare('internal_feed', shareContext);
    setShareMenuOpen(false);
    showTempNotice('¡Compartido en el muro de COD LINK!');
  };

  const handleCopyLinkOrCode = () => {
    const url = buildShareUrl();
    const copyPayload = shareContext.gunsmithCode
      ? `${shareContext.weaponName ? `${shareContext.weaponName} · ` : ''}Código de Armería: ${shareContext.gunsmithCode}\n${url}`
      : url;
    copyTextSafely(copyPayload);
    onShare('link_copy', shareContext);
    setShareMenuOpen(false);
    showTempNotice(
      shareContext.gunsmithCode
        ? '¡Código de clase y enlace copiados!'
        : '¡Enlace copiado al portapapeles!'
    );
  };

  const handleShareExternal = async () => {
    const url = buildShareUrl();
    const shareText = shareContext.gunsmithCode
      ? `${shareContext.title} · Código ${shareContext.gunsmithCode} — ${shareContext.text}`
      : `${shareContext.title} — ${shareContext.text}`;

    onShare('external_share', shareContext);

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({
          title: shareContext.title || 'COD LINK',
          text: shareText.slice(0, 220),
          url,
        });
        setShareMenuOpen(false);
        showTempNotice('¡Compartido!');
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          setShareMenuOpen(false);
          return;
        }
      }
    }

    copyTextSafely(`${shareText}\n${url}`);
    setShareMenuOpen(false);
    showTempNotice('Enlace copiado y listo para compartir afuera.');
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentDraft.trim();
    if (!clean) return;
    onAddComment(postId, clean);
    setCommentDraft('');
  };

  const isLikeActive = userReactions.includes('like');
  const isDislikeActive = userReactions.includes('dislike');
  const isFireActive = userReactions.includes('fire');
  const isHeartActive = userReactions.includes('heart');

  const btnPadding = compact
    ? 'min-h-[32px] px-2 py-1 text-[11px]'
    : 'min-h-[34px] px-2 sm:px-3 py-1 text-[11px] sm:text-xs';

  return (
    <div className="border-t border-[#1D222B] bg-[#11141A]/75 max-w-full overflow-x-hidden">
      <div
        className={`${
          compact ? 'px-2.5 py-2' : 'px-3 sm:px-5 py-2'
        } flex flex-wrap items-center justify-between gap-1.5 max-w-full`}
      >
        <div className="flex flex-wrap items-center gap-1.5 max-w-full">
          {/* Manito arriba (like) */}
          <button
            type="button"
            onClick={() => onToggleReaction(postId, 'like')}
            aria-pressed={isLikeActive}
            aria-label="Me gusta"
            title="Me gusta"
            className={`${btnPadding} rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-all cursor-pointer ${
              isLikeActive
                ? 'bg-sky-500/20 border-sky-400/55 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                : 'bg-[#161A21] border-[#252B36] text-[#B4BCC8] hover:bg-[#1E242E] hover:text-[#F1F3F5]'
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular tabular-nums">
              {reactions.like ?? 0}
            </span>
          </button>

          {/* Manito abajo (dislike) */}
          <button
            type="button"
            onClick={() => onToggleReaction(postId, 'dislike')}
            aria-pressed={isDislikeActive}
            aria-label="No me gusta"
            title="No me gusta"
            className={`${btnPadding} rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-all cursor-pointer ${
              isDislikeActive
                ? 'bg-rose-500/20 border-rose-400/55 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.2)]'
                : 'bg-[#161A21] border-[#252B36] text-[#B4BCC8] hover:bg-[#1E242E] hover:text-rose-300'
            }`}
          >
            <ThumbsDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular tabular-nums">
              {reactions.dislike ?? 0}
            </span>
          </button>

          {/* Fuego (fire) */}
          <button
            type="button"
            onClick={() => onToggleReaction(postId, 'fire')}
            aria-pressed={isFireActive}
            aria-label="Fuego"
            title="Fuego"
            className={`${btnPadding} rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-all cursor-pointer ${
              isFireActive
                ? 'bg-gradient-to-r from-orange-500/25 to-amber-500/20 border-orange-500/60 text-orange-300 shadow-[0_0_14px_rgba(249,115,22,0.32)]'
                : 'bg-[#161A21] border-[#252B36] text-[#B4BCC8] hover:bg-[#1E242E] hover:text-orange-300'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular tabular-nums">
              {reactions.fire ?? 0}
            </span>
          </button>

          {/* Corazón (heart) */}
          <button
            type="button"
            onClick={() => onToggleReaction(postId, 'heart')}
            aria-pressed={isHeartActive}
            aria-label="Corazón"
            title="Me encanta"
            className={`${btnPadding} rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-all cursor-pointer ${
              isHeartActive
                ? 'bg-pink-500/20 border-pink-400/60 text-pink-300 shadow-[0_0_14px_rgba(236,72,153,0.28)]'
                : 'bg-[#161A21] border-[#252B36] text-[#B4BCC8] hover:bg-[#1E242E] hover:text-pink-300'
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 shrink-0 ${
                isHeartActive ? 'fill-current' : ''
              }`}
              aria-hidden="true"
            />
            <span className="font-mono-tabular tabular-nums">
              {reactions.heart ?? 0}
            </span>
          </button>

          {/* Comentarios */}
          <button
            type="button"
            onClick={() => {
              setCommentsOpen((prev) => !prev);
              setShareMenuOpen(false);
            }}
            aria-expanded={commentsOpen}
            className={`${btnPadding} rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer ${
              commentsOpen
                ? 'bg-[#E2A43B]/15 border-[#E2A43B]/45 text-[#FBBF24]'
                : 'bg-[#161A21] border-[#252B36] text-[#B4BCC8] hover:bg-[#1E242E] hover:text-[#F1F3F5]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Comentarios</span>
            <span className="font-mono-tabular tabular-nums">
              {visibleComments.length}
            </span>
          </button>

          {/* Compartir */}
          <button
            type="button"
            onClick={() => {
              setShareMenuOpen((prev) => !prev);
              setCommentsOpen(false);
            }}
            aria-expanded={shareMenuOpen}
            aria-label="Compartir"
            className={`${btnPadding} rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer ${
              shareMenuOpen
                ? 'bg-[#E2A43B]/20 border-[#E2A43B]/55 text-[#FBBF24]'
                : 'bg-[#161A21] border-[#252B36] text-[#B4BCC8] hover:bg-[#1E242E] hover:text-[#FBBF24]'
            }`}
          >
            <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Compartir</span>
            <span className="font-mono-tabular tabular-nums">{sharesCount}</span>
          </button>
        </div>

        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>

      {/* Confirmación breve tras compartir */}
      {shareNotice && (
        <div className="px-3.5 sm:px-5 pb-2.5">
          <div className="px-3 py-2 rounded-xl bg-[#14231C] border border-emerald-500/40 text-xs font-semibold text-[#6EE7B7] flex items-center gap-2">
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{shareNotice}</span>
          </div>
        </div>
      )}

      {/* Opciones rápidas de compartir */}
      {shareMenuOpen && (
        <div className="px-3.5 sm:px-5 pb-3 pt-2.5 border-t border-[#1D222B] bg-[#0F1218] space-y-2">
          <p className="text-[11px] font-semibold text-[#E2A43B] flex items-center gap-1.5">
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Opciones rápidas para compartir</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleShareInternal}
              className="min-h-[38px] px-3 py-2 rounded-xl bg-[#1B1811] hover:bg-[#272216] border border-[#E2A43B]/45 text-xs font-semibold text-[#FDE68A] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Repeat2 className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
              <span>Compartir en el muro de COD LINK</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLinkOrCode}
              className="min-h-[38px] px-3 py-2 rounded-xl bg-[#161B23] hover:bg-[#1E2530] border border-[#2A3240] text-xs font-semibold text-[#F1F3F5] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {shareContext.gunsmithCode ? (
                <Copy className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
              )}
              <span>
                {shareContext.gunsmithCode
                  ? 'Copiar enlace / código de clase'
                  : 'Copiar enlace'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                handleShareExternal().catch(() => {});
              }}
              className="min-h-[38px] px-3 py-2 rounded-xl bg-[#161B23] hover:bg-[#1E2530] border border-[#2A3240] text-xs font-semibold text-[#F1F3F5] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
              <span>Compartir afuera</span>
            </button>
          </div>
        </div>
      )}

      {/* Comentarios desplegables */}
      {commentsOpen && (
        <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-[#1D222B] bg-[#101318] space-y-3">
          {visibleComments.length > 0 ? (
            <div className="space-y-2.5">
              {visibleComments.map((comment) => {
                const isOwnComment =
                  comment.authorId === profile.id ||
                  comment.authorName === profile.gamerTag;
                const commentPlayer =
                  !isOwnComment && comment.authorId
                    ? extraPlayersById[comment.authorId]
                    : undefined;
                const cRank = getRankById(
                  isOwnComment
                    ? profile.equippedRankId
                    : commentPlayer?.equippedRankId || comment.authorRankId
                );
                const cAvatar = isOwnComment
                  ? profile.avatarUrl
                  : commentPlayer?.avatarUrl || comment.authorAvatar;
                const cIsFounder = isOwnComment
                  ? isFounderEmail(profile.email) ||
                    Boolean(
                      profile.isFounder &&
                        isFounderGamerTag(profile.gamerTag, profile.email)
                    )
                  : Boolean(
                      comment.authorIsFounder ||
                        commentPlayer?.isFounder ||
                        isFounderGamerTag(comment.authorName)
                    );
                const cGender = isOwnComment
                  ? profile.gender ?? null
                  : commentPlayer?.gender ?? comment.authorGender ?? null;
                const cVipExpiresAt = isOwnComment
                  ? profile.vipExpiresAt ?? null
                  : commentPlayer?.vipExpiresAt ??
                    comment.authorVipExpiresAt ??
                    null;
                const cIsVip = isOwnComment
                  ? isVipActive(
                      profile.isVip,
                      profile.vipExpiresAt,
                      cIsFounder
                    )
                  : isVipActive(
                      comment.authorIsVip || commentPlayer?.isVip,
                      cVipExpiresAt,
                      cIsFounder
                    );
                const cFounderFrame = isOwnComment
                  ? profile.founderFrameStyle
                  : commentPlayer?.founderFrameStyle ??
                    comment.authorFounderFrameStyle;
                const cIsVerifiedCreator = isOwnComment
                  ? Boolean(profile.isVerifiedCreator)
                  : Boolean(
                      commentPlayer?.isVerifiedCreator ??
                        comment.authorIsVerifiedCreator
                    );
                return (
                  <div key={comment.id} className="flex items-start gap-2.5">
                    <OperatorAvatar
                      src={cAvatar}
                      alt={comment.authorName}
                      isVip={cIsVip}
                      vipExpiresAt={cVipExpiresAt}
                      isFounder={cIsFounder}
                      founderFrameStyle={cFounderFrame}
                      gender={cGender}
                      size="xs"
                      className="mt-0.5"
                    />
                    <div className="flex-1 min-w-0 bg-[#161A21] border border-[#232934] rounded-xl px-3 py-2">
                      <div className="flex items-center gap-1.5 text-xs flex-wrap">
                        <span className="font-semibold text-[#F1F3F5]">
                          {isOwnComment ? profile.gamerTag : comment.authorName}
                        </span>
                        <RankEmblem rank={cRank} size="xs" />
                        {cIsFounder && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[10px] font-bold text-[#FBBF24]">
                            <Award className="w-2.5 h-2.5" aria-hidden="true" />
                            {FOUNDER_BADGE_LABEL}
                          </span>
                        )}
                        {cIsVerifiedCreator && (
                          <VerifiedCreatorBadge size="xs" />
                        )}
                        <span className="text-[#6B7280]">·</span>
                        <span className="text-[#6B7280]">
                          {comment.createdAtLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-[#D1D5DB] leading-relaxed">
                        {comment.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#6B7280]">
              Sé el primero en responder a esta publicación.
            </p>
          )}

          <form onSubmit={handleCommentSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder="Escribe un comentario..."
              className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#0B0D10] border border-[#252B35] text-xs sm:text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E2A43B]"
            />
            <button
              type="submit"
              aria-label="Enviar comentario"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[#E2A43B] hover:bg-[#EBAC44] text-[#0B0D10] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
