/**
 * Lleva instantáneamente la vista al inicio de la pantalla y resetea el
 * desplazamiento en los contenedores principales para una navegación móvil
 * predecible al cambiar de pestaña, sub-pestaña o sección.
 */
export function scrollToTopInstant(container?: HTMLElement | null): void {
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
      mainEl.scrollTop = 0;
    }
  }
  if (container) {
    container.scrollTop = 0;
  }
}
