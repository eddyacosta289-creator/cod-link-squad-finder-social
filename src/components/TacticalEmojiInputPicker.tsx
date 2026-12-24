import React, { useRef, useState } from 'react';
import { Smile } from 'lucide-react';
import { TacticalIconMenuPortal } from './TacticalIconMenuPortal';

interface TacticalEmojiInputPickerProps {
  inputRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  value: string;
  onChange: (nextValue: string) => void;
  selectionRef?: React.MutableRefObject<{ start: number; end: number } | null>;
  disabled?: boolean;
  compact?: boolean;
  preferDirection?: 'up' | 'down';
  ariaLabel?: string;
}

export const TacticalEmojiInputPicker: React.FC<
  TacticalEmojiInputPickerProps
> = ({
  inputRef,
  value,
  onChange,
  selectionRef,
  disabled = false,
  compact = false,
  preferDirection = 'up',
  ariaLabel = 'Insertar ícono táctico',
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const handleInsertEmoji = (emoji: string) => {
    const el = inputRef.current;
    const saved = selectionRef?.current;
    const start =
      el && typeof el.selectionStart === 'number'
        ? el.selectionStart
        : saved
        ? saved.start
        : value.length;
    const end =
      el && typeof el.selectionEnd === 'number'
        ? el.selectionEnd
        : saved
        ? saved.end
        : start;

    const safeStart = Math.max(0, Math.min(start, value.length));
    const safeEnd = Math.max(safeStart, Math.min(end, value.length));
    const nextValue =
      value.slice(0, safeStart) + emoji + value.slice(safeEnd);
    const nextCaret = safeStart + emoji.length;

    if (selectionRef) {
      selectionRef.current = { start: nextCaret, end: nextCaret };
    }

    onChange(nextValue);

    window.requestAnimationFrame(() => {
      const target = inputRef.current;
      if (!target) return;
      try {
        target.focus({ preventScroll: true });
      } catch {
        target.focus();
      }
      try {
        target.setSelectionRange(nextCaret, nextCaret);
      } catch {
        // ignore selection range failure on unsupported elements
      }
    });
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onMouseDown={(e) => {
          // Mantiene el foco y teclado móvil abiertos y conserva la posición del cursor
          e.preventDefault();
          const el = inputRef.current;
          if (
            el &&
            selectionRef &&
            typeof el.selectionStart === 'number' &&
            typeof el.selectionEnd === 'number'
          ) {
            selectionRef.current = {
              start: el.selectionStart,
              end: el.selectionEnd,
            };
          }
        }}
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-label={ariaLabel}
        title="Insertar ícono táctico o de guerra"
        className={`${
          compact
            ? 'min-w-[34px] min-h-[34px] w-[34px] h-[34px] sm:min-w-[38px] sm:min-h-[38px] sm:w-[38px] sm:h-[38px]'
            : 'min-w-[40px] min-h-[40px] w-10 h-10'
        } rounded-xl border flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:opacity-45 ${
          menuOpen
            ? 'bg-[#E2A43B]/20 border-[#E2A43B]/70 text-[#FBBF24]'
            : 'bg-[#171C24] hover:bg-[#202733] border-[#2A313E] text-[#CBD5E1] hover:text-[#FBBF24] hover:border-[#E2A43B]/50'
        }`}
      >
        <span className="relative inline-flex items-center justify-center">
          <Smile className="w-4 h-4" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="absolute -top-1.5 -right-2 text-[10px] leading-none"
          >
            🎯
          </span>
        </span>
      </button>

      <TacticalIconMenuPortal
        isOpen={menuOpen}
        anchorEl={triggerRef.current}
        onClose={() => setMenuOpen(false)}
        onSelectEmoji={handleInsertEmoji}
        preferDirection={preferDirection}
        preferAlign="right"
        preserveFocus
        headerTitle="Insertar"
      />
    </>
  );
};
