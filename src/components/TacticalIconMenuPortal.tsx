import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  TACTICAL_ICON_CATEGORIES,
  TacticalIconCategoryId,
  normalizeTacticalReactionKey,
} from '../data/tacticalIcons';

interface TacticalIconMenuPortalProps {
  isOpen: boolean;
  anchorEl: HTMLElement | null;
  onClose: () => void;
  onSelectEmoji: (emoji: string) => void;
  activeKeys?: string[];
  preferDirection?: 'up' | 'down';
  preferAlign?: 'left' | 'right';
  preserveFocus?: boolean;
  headerTitle?: string;
}

export const TacticalIconMenuPortal: React.FC<TacticalIconMenuPortalProps> = ({
  isOpen,
  anchorEl,
  onClose,
  onSelectEmoji,
  activeKeys = [],
  preferDirection = 'up',
  preferAlign = 'left',
  preserveFocus = false,
  headerTitle,
}) => {
  const [activeCategory, setActiveCategory] =
    useState<TacticalIconCategoryId>('combate');
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    ready: boolean;
  }>({
    top: 0,
    left: 8,
    width: 288,
    ready: false,
  });

  const menuRef = useRef<HTMLDivElement | null>(null);

  const activeSet = new Set(
    activeKeys.map((k) => normalizeTacticalReactionKey(k) ?? k)
  );

  useLayoutEffect(() => {
    if (!isOpen || !anchorEl || typeof window === 'undefined') {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const updatePosition = () => {
      const rect = anchorEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 8;
      const menuWidth = Math.min(296, Math.max(220, vw - margin * 2));
      const measuredHeight = menuRef.current?.offsetHeight || 226;

      const spaceAbove = rect.top - margin;
      const spaceBelow = vh - rect.bottom - margin;

      const openUp =
        preferDirection === 'up'
          ? spaceAbove >= measuredHeight || spaceAbove >= spaceBelow
          : spaceBelow < measuredHeight && spaceAbove > spaceBelow;

      let top = openUp
        ? rect.top - measuredHeight - 8
        : rect.bottom + 8;

      top = Math.max(margin, Math.min(top, vh - measuredHeight - margin));

      let rawLeft =
        preferAlign === 'right' ? rect.right - menuWidth : rect.left;
      const left = Math.max(margin, Math.min(rawLeft, vw - menuWidth - margin));

      setCoords({ top, left, width: menuWidth, ready: true });
    };

    updatePosition();
    const rafId = window.requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, anchorEl, preferDirection, preferAlign, activeCategory]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (menuRef.current?.contains(target)) return;
      if (anchorEl?.contains(target)) return;
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, anchorEl, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const currentCat =
    TACTICAL_ICON_CATEGORIES.find((c) => c.id === activeCategory) ??
    TACTICAL_ICON_CATEGORIES[0];

  const handlePreventBlur = (e: React.MouseEvent) => {
    if (preserveFocus) {
      e.preventDefault();
    }
  };

  return createPortal(
    <div
      ref={menuRef}
      role="dialog"
      aria-label={headerTitle || 'Selector de íconos tácticos'}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={handlePreventBlur}
      style={{
        position: 'fixed',
        top: `${coords.top}px`,
        left: `${coords.left}px`,
        width: `${coords.width}px`,
        zIndex: 9999,
        visibility: coords.ready ? 'visible' : 'hidden',
      }}
      className="rounded-2xl bg-[#11151C]/98 backdrop-blur-md border border-[#2C3442] shadow-[0_14px_38px_rgba(0,0,0,0.68)] p-2.5 select-none"
    >
      {/* 3 pestañas de categorías tácticas */}
      <div
        role="tablist"
        aria-label="Categorías de íconos tácticos"
        className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0A0D12] border border-[#1E2430] mb-2"
      >
        {TACTICAL_ICON_CATEGORIES.map((cat) => {
          const selected = cat.id === activeCategory;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onMouseDown={handlePreventBlur}
              onClick={() => setActiveCategory(cat.id)}
              className={`min-h-[30px] px-1.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                selected
                  ? 'bg-[#E2A43B] text-[#0B0D10] shadow-sm'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#161B24]'
              }`}
            >
              <span aria-hidden="true" className="text-xs leading-none">
                {cat.badgeEmoji}
              </span>
              <span className="truncate">{cat.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Subtítulo compacto de la categoría */}
      <div className="px-1 pb-1.5 flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
          {currentCat.label}
        </span>
        {headerTitle && (
          <span className="text-[10px] text-[#6B7280] truncate">
            {headerTitle}
          </span>
        )}
      </div>

      {/* Cuadrícula compacta estilo Telegram */}
      <div className="grid grid-cols-5 gap-1">
        {currentCat.icons.map((emoji) => {
          const normalized = normalizeTacticalReactionKey(emoji) ?? emoji;
          const isActive =
            activeSet.has(emoji) || activeSet.has(normalized);
          return (
            <button
              key={emoji}
              type="button"
              onMouseDown={handlePreventBlur}
              onClick={() => onSelectEmoji(emoji)}
              aria-label={`Ícono ${emoji}`}
              aria-pressed={isActive}
              className={`min-h-[38px] rounded-xl text-lg flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                isActive
                  ? 'bg-[#E2A43B]/25 ring-1 ring-[#E2A43B] shadow-[0_0_10px_rgba(226,164,59,0.25)]'
                  : 'bg-[#171C25]/80 hover:bg-[#232A37]'
              }`}
            >
              <span aria-hidden="true" className="leading-none">
                {emoji}
              </span>
            </button>
          );
        })}
      </div>
    </div>,
    document.body
  );
};
