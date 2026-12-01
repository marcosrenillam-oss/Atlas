import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import maplibregl, { type Map as MLMap, type Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useLiveQuery } from 'dexie-react-hooks';
import { LocateFixed, Navigation, X } from 'lucide-react';
import { db } from '../../data/db';
import type { GeoPoint, ItineraryItem, Place, Trip } from '../../domain/types';
import { MAP_STYLE, isDarkTheme } from '../../maps/provider';
import { recolor, spanishLabels } from '../../maps/VectorMap';
import { distanceKm } from '../../maps/external';
import { fmt } from '../../lib/dates';
import { useFileUrl } from '../../files/files';
import { routeKey } from '../presets/presets';

/**
 * Mapa del día a pantalla completa: edificios en 3D, ruta a pie que se dibuja sola, marcadores
 * por tipo, tu posición y tarjetas deslizables sincronizadas con el mapa.
 */
type Kind = 'must' | 'plan' | 'food' | 'market' | 'hotel' | 'opt' | 'transit';
const KIND: Record<Kind, { label: string; icon: string }> = {
  must: { label: 'Imprescindible', icon: '★' },
  plan: { label: 'Plan del día', icon: '•' },
  food: { label: 'Comer', icon: '🍴' },
  market: { label: 'Mercado', icon: '🎄' },
  hotel: { label: 'Alojamiento', icon: '⌂' },
  opt: { label: 'Para ver', icon: '◦' },
  transit: { label: 'Transporte', icon: '🚆' },
};
interface Stop {
  id: string;
  name: string;
  kind: Kind;
  point: GeoPoint;
  num?: number;
  time?: string;
  short?: string;
  photoId?: string;
}
type Filter = 'all' | 'must' | 'plan' | 'food' | 'more';

const walkMin = (a: GeoPoint, b: GeoPoint) => Math.max(1, Math.round((distanceKm(a, b) * 1.25 * 1000) / 80));
const fmtWalk = (m: number) => (m < 60 ? `${m} min a pie` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''} a pie`);
const firstLine = (s?: string) => (s ?? '').split(/\n+/).find((x) => x.trim())?.trim();

/** Ruta a pie por calles (OSRM de FOSSGIS, gratis) entre los puntos del día; se guarda en el móvil. */
async function walkingRoute(tripId: string, date: string, pts: GeoPoint[]): Promise<[number, number][] | null> {
  const cached = (await db.kv.get(routeKey(tripId, date)))?.value as [number, number][] | undefined;
  if (cached?.length) return cached;
  if (pts.length < 2 || pts.length > 25 || !navigator.onLine) return null;
  const coords = pts.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
  try {
    const r = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coords}?overview=full&geometries=geojson`);
    if (!r.ok) return null;
    const j = (await r.json()) as { routes?: { geometry: { coordinates: [number, number][] }; distance: number }[] };
    const line = j.routes?.[0]?.geometry.coordinates;
    // Si hay tramos larguísimos (otra ciudad, en tren), no se dibuja como paseo.
    if (!line || (j.routes![0].distance > 25_000)) return null;
    await db.kv.put({ key: routeKey(tripId, date), value: line });
    return line;
  } catch {
    return null;
  }
}

export default function DayMapFull({ trip, date, dayLabel, onClose }: { trip: Trip; date: string; dayLabel: string; onClose: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const pins = useRef<Map<string, Marker>>(new Map());
  const meMarker = useRef<Marker | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [me, setMe] = useState<GeoPoint | null>(null);
  const [loading, setLoading] = useState(true);

  const data = useLiveQuery(async () => {
    const [items, places] = await Promise.all([
      db.items.where('tripId').equals(trip.id).filter((i) => i.date === date).toArray(),
      db.places.where('tripId').equals(trip.id).toArray(),
    ]);
    return { items, places };
  }, [trip.id, date]);

  const stops = useMemo<Stop[]>(() => {
    if (!data) return [];
    const items = [...data.items].filter((i) => i.location?.point).sort((a, b) => (a.startTime ?? '99').localeCompare(b.startTime ?? '99') || a.order - b.order);
    const out: Stop[] = [];
    const kindOf = (i: ItineraryItem): Kind => (i.must ? 'must' : i.type === 'restaurante' ? 'food' : i.type === 'transporte' ? 'transit' : i.type === 'alojamiento' ? 'hotel' : 'plan');
    let n = 0;
    for (const i of items) {
      const p = i.location!.point!;
      if (out.some((s) => distanceKm(s.point, p) < 0.03 && s.kind !== 'transit')) continue;
      out.push({ id: i.id, name: i.title, kind: kindOf(i), point: p, num: ++n, time: i.startTime, short: firstLine(i.notes), photoId: i.photoIds[0] });
    }
    // Lugares guardados cerca de los planes del día (≤ 2,5 km) y el alojamiento
    const core = out.filter((s) => s.kind !== 'transit');
    const anchor = core.length ? core.map((s) => s.point) : out.length ? out.map((s) => s.point) : trip.stages.flatMap((s) => (s.point ? [s.point] : []));
    const near = (p: GeoPoint, km: number) => anchor.some((a) => distanceKm(a, p) <= km);
    const kindOfPlace = (pl: Place): Kind => (pl.category === 'hotel' ? 'hotel' : pl.category === 'restaurante' ? 'food' : /markt|mercado|market|weihnacht|engel|heinzel/i.test(pl.name) ? 'market' : pl.must ? 'must' : 'opt');
    for (const pl of data.places) {
      if (!pl.point || !near(pl.point, pl.category === 'hotel' ? 8 : 2.5)) continue;
      const dup = out.find((s) => distanceKm(s.point, pl.point!) < 0.04);
      if (dup) {
        dup.photoId ??= pl.photoIds[0];
        dup.short ??= firstLine(pl.notes);
        continue;
      }
      out.push({ id: pl.id, name: pl.name, kind: kindOfPlace(pl), point: pl.point, short: firstLine(pl.notes), photoId: pl.photoIds[0] });
    }
    return out;
  }, [data, trip.stages]);

  const visible = stops.filter((s) => filter === 'all' || (filter === 'must' ? s.kind === 'must' || s.kind === 'market' : filter === 'plan' ? s.num !== undefined : filter === 'food' ? s.kind === 'food' : s.num === undefined && s.kind !== 'food') || s.kind === 'hotel');

  // Crear el mapa
  useEffect(() => {
    if (!el.current || !data) return;
    const dark = isDarkTheme();
    const first = stops[0]?.point ?? trip.stages.find((s) => s.point)?.point ?? { lat: 40.4, lng: -3.7 };
    const m = new maplibregl.Map({ container: el.current, style: MAP_STYLE, center: [first.lng, first.lat], zoom: 11, pitch: 0, attributionControl: { compact: true }, maxPitch: 70, fadeDuration: 150 });
    map.current = m;
    m.on('style.load', async () => {
      setLoading(false);
      spanishLabels(m);
      recolor(m, dark);
      // Edificios en 3D (más altos y visibles que en el mapa normal)
      try {
        const lbl = m.getStyle().layers.find((l) => l.type === 'symbol');
        if (!m.getLayer('atlas-3d')) m.addLayer({
          id: 'atlas-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14,
          paint: {
            'fill-extrusion-color': dark ? '#2a2e38' : '#ece4d6',
            'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, ['coalesce', ['get', 'render_height'], 10]],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 0.8,
          },
        }, lbl?.id);
      } catch { /* estilo sin edificios */ }
      // Ruta del día (a pie por calles; si no hay, línea entre planes)
      const plan = stops.filter((s) => s.num !== undefined && s.kind !== 'transit').map((s) => s.point);
      const line = (await walkingRoute(trip.id, date, plan)) ?? (plan.length > 1 ? plan.map((p) => [p.lng, p.lat] as [number, number]) : null);
      if (map.current !== m) return; // se cerró mientras se calculaba la ruta
      if (line) drawRoute(m, line);
      // Vuelo de entrada en 3D
      const b = new maplibregl.LngLatBounds();
      const focus = stops.filter((s) => (s.num !== undefined && s.kind !== 'transit') || s.kind === 'must');
      (focus.length ? focus : stops).forEach((s) => b.extend([s.point.lng, s.point.lat]));
      line?.forEach((c) => b.extend(c));
      if (!b.isEmpty()) m.fitBounds(b, { padding: { top: 150, bottom: 260, left: 36, right: 36 }, pitch: 52, bearing: -14, duration: 2400, maxZoom: 16 });
    });
    return () => {
      pins.current.forEach((p) => p.remove());
      pins.current.clear();
      meMarker.current?.remove();
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!data]);

  // Marcadores
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    pins.current.forEach((p) => p.remove());
    pins.current.clear();
    stops.forEach((s, i) => {
      const node = document.createElement('button');
      node.type = 'button';
      node.className = `dm-pin dm-${s.kind}${s.id === sel ? ' on' : ''}${visible.includes(s) ? '' : ' hide'}`;
      node.style.setProperty('--d', `${300 + i * 45}ms`);
      node.setAttribute('aria-label', s.name);
      node.innerHTML = `<span>${s.num ?? KIND[s.kind].icon}</span>`;
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        select(s.id, true);
      });
      pins.current.set(s.id, new maplibregl.Marker({ element: node, anchor: 'bottom' }).setLngLat([s.point.lng, s.point.lat]).addTo(m));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops, filter, loading]);

  useEffect(() => {
    pins.current.forEach((p, id) => p.getElement().classList.toggle('on', id === sel));
  }, [sel]);

  function select(id: string, fromMap = false) {
    setSel(id);
    const s = stops.find((x) => x.id === id);
    if (s) map.current?.easeTo({ center: [s.point.lng, s.point.lat], zoom: Math.max(map.current.getZoom(), 15.6), pitch: 55, duration: 800, offset: [0, -60] });
    if (fromMap) document.getElementById(`dmc-${id}`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  // Tarjetas → mapa
  const scrollT = useRef(0);
  const onCards = () => {
    clearTimeout(scrollT.current);
    scrollT.current = window.setTimeout(() => {
      const box = cards.current;
      if (!box) return;
      const mid = box.scrollLeft + box.clientWidth / 2;
      let best: HTMLElement | null = null, bd = 1e9;
      box.querySelectorAll<HTMLElement>('.dmc').forEach((c) => {
        const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
        if (d < bd) [bd, best] = [d, c];
      });
      const id = (best as HTMLElement | null)?.dataset.id;
      if (id && id !== sel) select(id);
    }, 140);
  };

  // Tu ubicación
  const watch = useRef<number | null>(null);
  function locate() {
    if (!navigator.geolocation) return;
    if (watch.current === null) {
      watch.current = navigator.geolocation.watchPosition((p) => setMe({ lat: p.coords.latitude, lng: p.coords.longitude }), () => undefined, { enableHighAccuracy: true, maximumAge: 10_000 });
    }
    if (me) map.current?.easeTo({ center: [me.lng, me.lat], zoom: 16, pitch: 55, duration: 900 });
  }
  useEffect(() => () => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
  }, []);
  useEffect(() => {
    const m = map.current;
    if (!m || !me) return;
    if (!meMarker.current) {
      const n = document.createElement('div');
      n.className = 'dm-me';
      meMarker.current = new maplibregl.Marker({ element: n }).setLngLat([me.lng, me.lat]).addTo(m);
      m.easeTo({ center: [me.lng, me.lat], zoom: 16, duration: 900 });
    } else meMarker.current.setLngLat([me.lng, me.lat]);
  }, [me]);

  // Cerrar con Escape
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);

  return createPortal(
    <div className="daymap" role="dialog" aria-modal="true" aria-label={`Mapa del ${dayLabel}`}>
      <div ref={el} className="dm-map" />
      {loading && <div className="dm-loading"><i /> Cargando mapa…</div>}
      <header className="dm-top">
        <button type="button" className="dm-btn" aria-label="Cerrar mapa" onClick={onClose}><X /></button>
        <div className="dm-title"><small>{trip.name}</small><b>{dayLabel || fmt.weekday(date)}</b></div>
        <button type="button" className="dm-btn" aria-label="Mi ubicación" onClick={locate}><LocateFixed /></button>
      </header>
      <div className="dm-filters" role="tablist" aria-label="Qué mostrar">
        {([['all', 'Todo'], ['plan', 'Tu plan'], ['must', '★ Imprescindibles'], ['food', '🍴 Comer'], ['more', 'Más sitios']] as [Filter, string][]).map(([f, l]) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} className={filter === f ? 'on' : ''} onClick={() => { setFilter(f); cards.current?.scrollTo({ left: 0 }); }}>{l}</button>
        ))}
      </div>
      <div ref={cards} className="dm-cards" onScroll={onCards}>
        {visible.length === 0 && <div className="dmc empty">Añade ubicación a los planes de este día (o guarda lugares del viaje) y aparecerán aquí.</div>}
        {visible.map((s, i) => {
          const prev = s.num !== undefined ? stops.filter((x) => x.num !== undefined && x.num < s.num!).pop() : undefined;
          const walk = me ? `${fmtWalk(walkMin(me, s.point))} de ti` : prev ? `${fmtWalk(walkMin(prev.point, s.point))} desde el anterior` : '';
          return <StopCard key={s.id} s={s} i={i} on={s.id === sel} walk={walk} onPick={() => select(s.id)} />;
        })}
      </div>
    </div>,
    document.body,
  );
}

function StopCard({ s, i, on, walk, onPick }: { s: Stop; i: number; on: boolean; walk: string; onPick: () => void }) {
  const url = useFileUrl(s.photoId);
  return (
    <article id={`dmc-${s.id}`} data-id={s.id} className={`dmc dmc-${s.kind}${on ? ' on' : ''}`} style={{ '--d': `${i * 60}ms` } as React.CSSProperties} onClick={onPick}>
      <div className="dmc-img" style={url ? { backgroundImage: `url(${url})` } : undefined}>
        <span>{s.num ?? KIND[s.kind].icon}</span>
      </div>
      <div className="dmc-txt">
        <small>{s.time ? `${s.time} · ` : ''}{KIND[s.kind].label}</small>
        <b>{s.name}</b>
        {s.short && <p>{s.short}</p>}
        {walk && <em>{walk}</em>}
      </div>
      <a className="dmc-go" href={`https://maps.apple.com/?daddr=${s.point.lat},${s.point.lng}&dirflg=w`} target="_blank" rel="noopener" aria-label={`Cómo llegar a ${s.name}`} onClick={(e) => e.stopPropagation()}><Navigation /></a>
    </article>
  );
}

/** Ruta que se dibuja sola y luego «camina» (hormigas). */
function drawRoute(m: MLMap, line: [number, number][]) {
  if (m.getSource('dm-route')) return;
  const color = '#e8907e';
  m.addSource('dm-route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line.slice(0, 2) } } });
  m.addLayer({ id: 'dm-glow', type: 'line', source: 'dm-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': 14, 'line-opacity': 0.25, 'line-blur': 4 } });
  m.addLayer({ id: 'dm-line', type: 'line', source: 'dm-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#111113', 'line-width': 4.5 } });
  m.addLayer({ id: 'dm-dash', type: 'line', source: 'dm-route', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 1.6, 'line-dasharray': [0, 3, 2] } });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now(), dur = reduce ? 1 : 2600;
  const set = (n: number) => (m.getSource('dm-route') as maplibregl.GeoJSONSource | undefined)?.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line.slice(0, n) } });
  const alive = () => !(m as unknown as { _removed?: boolean })._removed && !!m.getStyle?.();
  const step = (now: number) => {
    if (!alive() || !m.getSource('dm-route')) return;
    const k = Math.min(1, (now - t0) / dur);
    set(Math.max(2, Math.round(line.length * (1 - Math.pow(1 - k, 3)))));
    if (k < 1) requestAnimationFrame(step);
    else if (!reduce) ants(m);
  };
  requestAnimationFrame(step);
}
function ants(m: MLMap) {
  const seq = [[0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0], [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5]];
  let i = 0;
  const tick = () => {
    if ((m as unknown as { _removed?: boolean })._removed || !m.getStyle?.() || !m.getLayer('dm-dash')) return;
    m.setPaintProperty('dm-dash', 'line-dasharray', seq[i]);
    i = (i + 1) % seq.length;
    setTimeout(() => requestAnimationFrame(tick), 80);
  };
  tick();
}
