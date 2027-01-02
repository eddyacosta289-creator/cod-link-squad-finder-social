import { useEffect, useRef } from 'react';

function applyTopZero(el?: HTMLElement | null): void {
  if (!el) return;
  try {
    el.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  } catch {
    el.scrollTop = 0;
  }
  el.scrollTop = 0;
}

/**
 * Lleva instantáneamente la vista al inicio de la pantalla y resetea el
 * desplazamiento en los contenedores principales (inmediato + siguiente frame)
 * para una navegación móvil predecible al cambiar de pestaña, sub-pestaña o sección.
 */
export function scrollToTopInstant(container?: HTMLElement | null): void {
  const run = () => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      window.scrollTo(0, 0);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      const mainEl = document.querySelector('main');
      if (mainEl instanceof HTMLElement) {
        applyTopZero(mainEl);
      }
    }
    if (container) {
      applyTopZero(container);
    }
  };

  run();
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(run);
  }
}

/**
 * Reinicia únicamente el desplazamiento interno de un modal (inmediato + rAF)
 * sin alterar inesperadamente el scroll de la página de fondo.
 */
export function resetModalScroll(container?: HTMLElement | null): void {
  if (!container) return;
  applyTopZero(container);
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => applyTopZero(container));
  }
}

/**
 * Hook reutilizable para garantizar que cualquier modal con área desplazable
 * abra exactamente arriba (scrollTop = 0) y se reinicie al cambiar de pestaña interna.
 */
export function useModalScrollReset<T extends HTMLElement = HTMLDivElement>(
  isOpen = true,
  depKey?: unknown
) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    resetModalScroll(ref.current);
  }, [isOpen, depKey]);

  return ref;
}

