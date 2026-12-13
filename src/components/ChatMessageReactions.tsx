import React, { useRef, useState } from 'react';
import { Plus, SmilePlus } from 'lucide-react';
import {
  QUICK_TACTICAL_REACTIONS,
  getTacticalReactionMeta,
  normalizeTacticalReactionKey,
} from '../data/tacticalIcons';
import {
  ChatMessageReactionSummary,
  ChatReactionType,
} from '../types/codlink';
import { TacticalIconMenuPortal } from './TacticalIconMenuPortal';

interface ChatReactionTriggerProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  alignRight?: boolean;
}

export const ChatReactionTriggerButton: React.FC<ChatReactionTriggerProps> = ({
  isOpen,
  onToggleOpen,
  alignRight = false,
}) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onToggleOpen();
    }}
    aria-expanded={isOpen}
    aria-label="Reaccionar al mensaje"
    title="Reaccionar al mensaje"
    className={`min-w-[28px] min-h-[28px] w-7 h-7 rounded-full border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
      isOpen
        ? 'bg-[#E2A43B]/20 border-[#E2A43B]/60 text-[#FBBF24]'
        : 'bg-[#141820]/85 border-[#252B37] text-[#8B93A1] hover:text-[#FBBF24] hover:border-[#E2A43B]/45'
    } ${alignRight ? 'order-first' : ''}`}
  >
    <SmilePlus className="w-3.5 h-3.5" aria-hidden="true" />
  </button>
);

interface ChatReactionPickerProps {
  summary?: ChatMessageReactionSummary;
  onSelect: (reaction: ChatReactionType) => void;
  alignRight?: boolean;
}

export const ChatReactionPicker: React.FC<ChatReactionPickerProps> = ({
  summary,
  onSelect,
  alignRight = false,
}) => {
  const [fullCatalogOpen, setFullCatalogOpen] = useState(false);
  const plusBtnRef = useRef<HTMLButtonElement | null>(null);

  const userReactions = (summary?.userReactions ?? []).map(
    (r) => normalizeTacticalReactionKey(r) ?? r
  );

  return (
    <div
      role="toolbar"
      aria-label="Reacciones tácticas"
      onClick={(e) => e.stopPropagation()}
      className={`mt-1 inline-flex flex-wrap items-center gap-1 px-2 py-1 rounded-xl bg-[#161A22] border border-[#2F3645] shadow-lg max-w-full ${
        alignRight ? 'self-end' : 'self-start'
      }`}
    >
      {QUICK_TACTICAL_REACTIONS.map((opt) => {
        const active = userReactions.includes(opt.key);
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onSelect(opt.key)}
            aria-label={opt.label}
            aria-pressed={active}
            title={opt.label}
            className={`min-w-[30px] min-h-[30px] px-1.5 rounded-lg text-sm flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
              active
                ? 'bg-[#E2A43B]/25 ring-1 ring-[#E2A43B]/70'
                : 'hover:bg-[#232936]'
            }`}
          >
            <span aria-hidden="true">{opt.emoji}</span>
          </button>
        );
      })}

      {/* Botón circular "+" para desplegar las 3 categorías tácticas */}
      <button
        ref={plusBtnRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setFullCatalogOpen((prev) => !prev);
        }}
        aria-expanded={fullCatalogOpen}
        aria-label="Más reacciones tácticas"
        title="Más reacciones tácticas"
        className={`w-[28px] h-[28px] rounded-full border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
          fullCatalogOpen
            ? 'bg-[#E2A43B] border-[#E2A43B] text-[#0B0D10]'
            : 'bg-[#1D232E] border-[#323A4A] text-[#D1D5DB] hover:border-[#E2A43B]/65 hover:text-[#FBBF24]'
        }`}
      >
        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      <TacticalIconMenuPortal
        isOpen={fullCatalogOpen}
        anchorEl={plusBtnRef.current}
        onClose={() => setFullCatalogOpen(false)}
        onSelectEmoji={(emoji) => {
          const key = normalizeTacticalReactionKey(emoji) ?? emoji;
          setFullCatalogOpen(false);
          onSelect(key);
        }}
        activeKeys={userReactions}
        preferDirection="up"
        preferAlign={alignRight ? 'right' : 'left'}
        headerTitle="Reacción"
      />
    </div>
  );
};

interface ChatReactionCountersProps {
  summary?: ChatMessageReactionSummary;
  onToggle: (reaction: ChatReactionType) => void;
  alignRight?: boolean;
}

export const ChatReactionCounters: React.FC<ChatReactionCountersProps> = ({
  summary,
  onToggle,
  alignRight = false,
}) => {
  if (!summary) return null;

  const quickOrder = new Map<string, number>(
    QUICK_TACTICAL_REACTIONS.map((item, idx) => [item.key, idx])
  );

  const activeEntries = Object.entries(summary.counts)
    .filter(([, count]) => (count ?? 0) > 0)
    .sort(([a], [b]) => {
      const idxA = quickOrder.get(a) ?? 999;
      const idxB = quickOrder.get(b) ?? 999;
      return idxA - idxB;
    });

  if (activeEntries.length === 0) return null;

  const normalizedUserReactions = summary.userReactions.map(
    (r) => normalizeTacticalReactionKey(r) ?? r
  );

  return (
    <div
      className={`mt-1 flex flex-wrap items-center gap-1 max-w-full ${
        alignRight ? 'justify-end' : 'justify-start'
      }`}
    >
      {activeEntries.map(([key, count]) => {
        const meta = getTacticalReactionMeta(key);
        const reactedByMe = normalizedUserReactions.includes(meta.key);
        return (
          <button
            key={meta.key}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(meta.key);
            }}
            aria-pressed={reactedByMe}
            aria-label={`${meta.label} (${count})`}
            title={`${meta.label} (${count})`}
            className={`min-h-[22px] px-1.5 py-0.5 rounded-full border text-[10px] font-mono-tabular inline-flex items-center gap-1 transition-colors cursor-pointer ${
              reactedByMe
                ? 'bg-[#E2A43B]/20 border-[#E2A43B]/60 text-[#FDE68A]'
                : 'bg-[#13171E] border-[#262C38] text-[#D1D5DB] hover:border-[#3A4354]'
            }`}
          >
            <span className="text-[11px] leading-none" aria-hidden="true">
              {meta.emoji}
            </span>
            <span className="font-semibold leading-none">{count}</span>
          </button>
        );
      })}
    </div>
  );
};
