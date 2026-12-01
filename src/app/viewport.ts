/**
 * iOS 26 en modo app: a veces el área de la página (innerHeight) es más baja que la pantalla y lo
 * fijado abajo (barra de pestañas, pantallas completas) se queda flotando con un hueco debajo.
 * Se mide ese hueco y se guarda en --vgap para bajar esos elementos hasta el borde real.
 */
export function watchViewportGap(): void {
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const set = () => {
    let gap = 0;
    if (standalone) {
      const portrait = innerHeight > innerWidth;
      const screenH = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
      // No se cuenta el teclado abierto (visualViewport se encoge, pero el hueco no es real)
      const keyboard = (window.visualViewport?.height ?? innerHeight) < innerHeight - 80;
      gap = keyboard ? 0 : Math.max(0, Math.min(120, screenH - innerHeight));
    }
    document.documentElement.style.setProperty('--vgap', `${gap}px`);
  };
  set();
  addEventListener('resize', set);
  addEventListener('orientationchange', () => setTimeout(set, 300));
  addEventListener('pageshow', set);
}
