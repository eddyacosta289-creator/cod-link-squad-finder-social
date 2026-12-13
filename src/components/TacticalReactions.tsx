import React, { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  QUICK_TACTICAL_REACTIONS,
  getTacticalReactionMeta,
  isQuickTacticalReactionKey,
  normalizeTacticalReactionKey,
} from '../data/tacticalIcons';
import { TacticalIconMenuPortal } from './TacticalIconMenuPortal';

interface TacticalReactionsProps {
  counts: Record<string, number>;
  userReactions: string[];
  onToggleReaction: (reactionKey: string) => void;
  compact?: boolean;
  rightSlot?: React.ReactNode;
  preferAlign?: 'left' | 'right';
}

export const TacticalReactions: React.FC<TacticalReactionsProps> = ({
  counts,
  userReactions,
  onToggleReaction,
  compact = false,
  rightSlot,
  preferAlign = 'left',
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const plusBtnRef = useRef<HTMLButtonElement | null>(null);

  const normalizedUserReactions = userReactions.map(
    (r) => normalizeTacticalReactionKey(r) ?? r
  );

  // Cualquier reacción adicional del catálogo (o heredada como dislike) con conteo > 0
  const extraActiveKeys = Object.entries(counts)
    .filter(([key, count]) => {
      const normalized = normalizeTacticalReactionKey(key) ?? key;
      return !isQuickTacticalReactionKey(normalized) && (count ?? 0) > 0;
    })
    .map(([key]) => normalizeTacticalReactionKey(key) ?? key);

  const uniqueExtraKeys = Array.from(new Set(extraActiveKeys));

  const btnPadding = compact
    ? 'min-h-[32px] px-2 py-1 text-[11px]'
    : 'min-h-[34px] px-2.5 py-1 text-[11px] sm:text-xs';

  const handleSelectFromMenu = (emoji: string) => {
    const key = normalizeTacticalReactionKey(emoji) ?? emoji;
    onToggleReaction(key);
    setMenuOpen(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 max-w-full">
      {QUICK_TACTICAL_REACTIONS.map((item) => {
        const count = counts[item.key] ?? 0;
        const active = normalizedUserReactions.includes(item.key);
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onToggleReaction(item.key)}
            aria-pressed={active}
            aria-label={`${item.label} (${count})`}
            title={item.label}
            className={`${btnPadding} rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-all active:scale-95 cursor-pointer ${
              active
                ? 'bg-[#E2A43B]/20 border-[#E2A43B]/70 text-[#FDE68A] shadow-[0_0_12px_rgba(226,164,59,0.22)]'
                : 'bg-[#161A21] border-[#252B36] text-[#B4BCC8] hover:bg-[#1E242E] hover:text-[#F1F3F5]'
            }`}
          >
            <span className="text-sm leading-none" aria-hidden="true">
              {item.emoji}
            </span>
            <span className="font-mono-tabular tabular-nums">{count}</span>
          </button>
        );
      })}

      {uniqueExtraKeys.map((key) => {
        const meta = getTacticalReactionMeta(key);
        const count = counts[key] ?? 0;
        const active = normalizedUserReactions.includes(key);
        return (
          <button
            key={key}
            type="button"
            onClick={() => onToggleReaction(key)}
            aria-pressed={active}
            aria-label={`${meta.label} (${count})`}
            title={`${meta.label} · Toca para reaccionar o quitar`}
            className={`${btnPadding} rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-all active:scale-95 cursor-pointer ${
              active
                ? 'bg-[#E2A43B]/20 border-[#E2A43B]/70 text-[#FDE68A] shadow-[0_0_12px_rgba(226,164,59,0.22)]'
                : 'bg-[#161A21] border-[#252B36] text-[#D1D5DB] hover:bg-[#1E242E]'
            }`}
          >
            <span className="text-sm leading-none" aria-hidden="true">
              {meta.emoji}
            </span>
            <span className="font-mono-tabular tabular-nums">{count}</span>
          </button>
        );
      })}

      {/* Botón circular "+" desplegable estilo Telegram */}
      <button
        ref={plusBtnRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((prev) => !prev);
        }}
        aria-expanded={menuOpen}
        aria-label="Más reacciones tácticas"
        title="Más reacciones tácticas"
        className={`${
          compact ? 'w-8 h-8' : 'w-[34px] h-[34px]'
        } rounded-full border flex items-center justify-center transition-all shrink-0 cursor-pointer ${
          menuOpen
            ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
            : 'bg-[#161A21] border-[#2C3340] text-[#D1D5DB] hover:border-[#E2A43B]/65 hover:text-[#FBBF24]'
        }`}
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
      </button>

      {rightSlot}

      <TacticalIconMenuPortal
        isOpen={menuOpen}
        anchorEl={plusBtnRef.current}
        onClose={() => setMenuOpen(false)}
        onSelectEmoji={handleSelectFromMenu}
        activeKeys={normalizedUserReactions}
        preferDirection="up"
        preferAlign={preferAlign}
        headerTitle="Reacción"
      />
    </div>
  );
};
