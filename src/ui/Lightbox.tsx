import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { X } from 'lucide-react';
import { useFileUrl } from '../files/files';

/**
 * Visor de fotos a pantalla completa: la foto crece desde su miniatura, se desliza entre fotos,
 * doble toque para ampliar y deslizar hacia abajo para cerrar.
 */
type State = { ids: string[]; index: number; from: DOMRect | null } | null;
let state: State = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function openLightbox(ids: string[], index: number, origin?: Element | null) {
  if (!ids.length) return;
  state = { ids, index, from: origin?.getBoundingClientRect() ?? null };
  emit();
}
const close = () => {
  state = null;
  emit();
};

export function LightboxHost() {
  const s = useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state, () => state);
  return s ? <Lightbox key={s.ids.join()} {...s} /> : null;
}

function Lightbox({ ids, index, from }: NonNullable<State>) {
  const track = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(index);
  const [drag, setDrag] = useState(0);
  const start = useRef<{ x: number; y: number; t: number } | null>(null);

  useLayoutEffect(() => {
    const t = track.current;
    if (t) t.scrollLeft = index * t.clientWidth;
  }, [index]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') go(cur + 1);
      if (e.key === 'ArrowLeft') go(cur - 1);
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  });

  const go = (i: number) => {
    const t = track.current;
    if (!t || i < 0 || i >= ids.length) return;
    t.scrollTo({ left: i * t.clientWidth, behavior: 'smooth' });
  };
  const onScroll = () => {
    const t = track.current;
    if (t) setCur(Math.round(t.scrollLeft / t.clientWidth));
  };
  const animateClose = () => {
    const el = root.current;
    if (!el?.animate) return close();
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out' }).onfinish = close;
  };

  return (
    <div
      ref={root}
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Foto ${cur + 1} de ${ids.length}`}
      style={{ '--drag': `${drag}px`, background: drag ? `rgba(0, 0, 0, ${Math.max(0.35, 1 - drag / 500).toFixed(3)})` : '#000' } as React.CSSProperties}
      onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY, t: Date.now() })}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s) return;
        const dy = e.clientY - s.y, dx = e.clientX - s.x;
        if (Math.abs(dy) > Math.abs(dx) && dy > 0) setDrag(dy);
      }}
      onPointerUp={() => {
        start.current = null;
        if (drag > 110) animateClose();
        else setDrag(0);
      }}
      onPointerCancel={() => {
        start.current = null;
        setDrag(0);
      }}
    >
      <div className="lb-top">
        <span className="lb-count">{cur + 1} / {ids.length}</span>
        <button type="button" className="lb-close" aria-label="Cerrar" onClick={animateClose}><X /></button>
      </div>
      <div ref={track} className="lb-track" onScroll={onScroll}>
        {ids.map((id, i) => <Slide key={id} id={id} from={i === index ? from : null} />)}
      </div>
      {ids.length > 1 && (
        <div className="lb-dots" aria-hidden="true">
          {ids.map((id, i) => <i key={id} className={i === cur ? 'on' : ''} />)}
        </div>
      )}
    </div>
  );
}

function Slide({ id, from }: { id: string; from: DOMRect | null }) {
  const url = useFileUrl(id);
  const img = useRef<HTMLImageElement>(null);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const lastTap = useRef(0);
  const onLoad = () => {
    // La foto crece desde la miniatura que se tocó (técnica FLIP)
    const el = img.current;
    if (!el || !from || !el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = el.getBoundingClientRect();
    if (!to.width) return;
    const sx = from.width / to.width, sy = from.height / to.height;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
    el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, borderRadius: '14px' }, { transform: 'none', borderRadius: '0px' }], { duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  };
  return (
    <div className="lb-slide">
      {url && (
        <img
          ref={img}
          src={url}
          alt=""
          onLoad={onLoad}
          draggable={false}
          className={zoom ? 'zoomed' : ''}
          style={zoom ? { transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          onClick={(e) => {
            const now = Date.now();
            if (now - lastTap.current < 300) {
              const r = (e.target as HTMLElement).getBoundingClientRect();
              setZoom(zoom ? null : { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
            }
            lastTap.current = now;
          }}
        />
      )}
    </div>
  );
}
