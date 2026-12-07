import React from 'react';
import { SmilePlus } from 'lucide-react';
import { CHAT_REACTION_OPTIONS } from '../services/chatReactionsService';
import {
  ChatMessageReactionSummary,
  ChatReactionType,
} from '../types/codlink';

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
  const userReactions = summary?.userReactions ?? [];

  return (
    <div
      role="toolbar"
      aria-label="Reacciones tácticas"
      onClick={(e) => e.stopPropagation()}
      className={`mt-1 inline-flex flex-wrap items-center gap-1 px-2 py-1 rounded-xl bg-[#161A22] border border-[#2F3645] shadow-lg max-w-full ${
        alignRight ? 'self-end' : 'self-start'
      }`}
    >
      {CHAT_REACTION_OPTIONS.map((opt) => {
        const active = userReactions.includes(opt.type);
        return (
          <button
            key={opt.type}
            type="button"
            onClick={() => onSelect(opt.type)}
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

  const activeItems = CHAT_REACTION_OPTIONS.filter(
    (opt) => (summary.counts[opt.type] ?? 0) > 0
  );
  if (activeItems.length === 0) return null;

  return (
    <div
      className={`mt-1 flex flex-wrap items-center gap-1 max-w-full ${
        alignRight ? 'justify-end' : 'justify-start'
      }`}
    >
      {activeItems.map((opt) => {
        const count = summary.counts[opt.type] ?? 0;
        const reactedByMe = summary.userReactions.includes(opt.type);
        return (
          <button
            key={opt.type}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(opt.type);
            }}
            aria-pressed={reactedByMe}
            aria-label={`${opt.label} (${count})`}
            title={`${opt.label} (${count})`}
            className={`min-h-[22px] px-1.5 py-0.5 rounded-full border text-[10px] font-mono-tabular inline-flex items-center gap-1 transition-colors cursor-pointer ${
              reactedByMe
                ? 'bg-[#E2A43B]/20 border-[#E2A43B]/60 text-[#FDE68A]'
                : 'bg-[#13171E] border-[#262C38] text-[#D1D5DB] hover:border-[#3A4354]'
            }`}
          >
            <span className="text-[11px] leading-none" aria-hidden="true">
              {opt.emoji}
            </span>
            <span className="font-semibold leading-none">{count}</span>
          </button>
        );
      })}
    </div>
  );
};
