/** La página se desplaza con normalidad (documento). */
export const scroller = (): HTMLElement => (document.scrollingElement as HTMLElement) ?? document.documentElement;
/** Escucha el desplazamiento de la página. */
export function onPageScroll(cb: () => void): () => void {
  addEventListener('scroll', cb, { passive: true });
  return () => removeEventListener('scroll', cb);
}

/** Bloquea el zoom del navegador (pellizcar y doble toque). Los mapas y el Mundo 3D usan sus propios gestos. */
export function lockZoom(): void {
  const stop = (e: Event) => e.preventDefault();
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  document.addEventListener('gestureend', stop, { passive: false });
  document.addEventListener(
    'touchmove',
    (e) => {
      const t = e as TouchEvent & { scale?: number };
      if (t.scale !== undefined && t.scale !== 1 && !(e.target as HTMLElement)?.closest?.('.map, .world-canvas, .maplibregl-canvas, .dm-map')) e.preventDefault();
    },
    { passive: false },
  );
}
