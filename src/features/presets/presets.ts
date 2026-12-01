import { db } from '../../data/db';
import { save, storeFile, update } from '../../data/repo';
import type { GeoPoint, ItemType, ItineraryItem, Participant, Place, PlaceCategory, Task, Trip, TripPlanning, TripType } from '../../domain/types';
import { compressImage } from '../../files/files';

/**
 * Viajes preparados que se añaden a ATLAS con un toque. El primero es «Invierno en el Rin»
 * (Düsseldorf · Köln · Aachen), convertido del cuaderno de viaje con scripts/build-rin-trip.mjs.
 */
type Photo = { url: string; credit: string; page: string };
export interface PresetTrip {
  id: string;
  trip: Pick<Trip, 'name' | 'origin' | 'originPoint' | 'startDate' | 'endDate' | 'travelers' | 'currency' | 'description'> & { type: TripType; planning: TripPlanning; stages: Omit<Trip['stages'][number], 'id'>[] };
  cover?: Photo;
  items: { date: string; order: number; type: ItemType; title: string; startTime?: string; to?: string; must?: boolean; notes?: string; location?: { name?: string; point?: GeoPoint } }[];
  places: { name: string; category: PlaceCategory; point?: GeoPoint; notes?: string; photo?: Photo; must?: boolean }[];
  tasks: string[];
  routes: Record<string, [number, number][]>;
}

export const PRESETS = [{ id: 'rin-2026', title: 'Invierno en el Rin', sub: 'Düsseldorf · Köln · Aachen · 8–11 dic', load: () => import('./rin-2026.json').then((m) => m.default as unknown as PresetTrip) }];

const kvKey = (id: string) => `preset:${id}`;
export async function presetTripId(id: string): Promise<string | null> {
  const v = (await db.kv.get(kvKey(id)))?.value as { tripId: string } | undefined;
  if (!v) return null;
  return (await db.trips.get(v.tripId)) ? v.tripId : null;
}

/** Ruta a pie de un día guardada (lng, lat). */
export const routeKey = (tripId: string, date: string) => `route:${tripId}:${date}`;

async function fetchPhoto(p: Photo, name: string, tripId: string) {
  const r = await fetch(p.url);
  if (!r.ok) throw new Error(String(r.status));
  return storeFile(await compressImage(await r.blob(), 1400), name, tripId);
}

/** Crea el viaje completo. Las fotos se descargan después, con `onProgress`, si hay conexión. */
export async function importPreset(id: string, myName: string, onProgress?: (done: number, total: number) => void): Promise<string> {
  const preset = PRESETS.find((x) => x.id === id);
  if (!preset) throw new Error('Viaje no encontrado');
  const P = await preset.load();
  const t = await save<Trip>('trips', {
    ...P.trip, stages: P.trip.stages.map((s) => ({ ...s, id: crypto.randomUUID() })), archived: false, shared: false,
  } as Omit<Trip, 'id' | 'createdAt' | 'updatedAt'>);
  await save<Participant>('participants', { tripId: t.id, name: myName.trim() || 'Yo', role: 'owner', canSeeExpenses: true, isMe: true });
  for (const it of P.items) {
    await save<ItineraryItem>('items', { tripId: t.id, date: it.date, order: it.order, type: it.type, title: it.title, startTime: it.startTime, to: it.to, must: it.must, notes: it.notes, location: it.location, photoIds: [], done: false });
  }
  const placeIds: [string, Photo | undefined, string][] = [];
  for (const p of P.places) {
    const rec = await save<Place>('places', { tripId: t.id, name: p.name, category: p.category, point: p.point, notes: p.photo ? `${p.notes ?? ''}\n\n${p.photo.credit}`.trim() : p.notes, photoIds: [], must: p.must, url: p.photo?.page });
    placeIds.push([rec.id, p.photo, p.name]);
  }
  for (const title of P.tasks) await save<Task>('tasks', { tripId: t.id, title, done: false });
  for (const [date, line] of Object.entries(P.routes)) await db.kv.put({ key: routeKey(t.id, date), value: line });
  await db.kv.put({ key: kvKey(id), value: { tripId: t.id } });
  // Fotos (Wikimedia Commons): portada + lugares, de tres en tres
  if (navigator.onLine) {
    const jobs: (() => Promise<void>)[] = [];
    if (P.cover) jobs.push(async () => {
      const f = await fetchPhoto(P.cover!, 'portada.jpg', t.id);
      await update<Trip>('trips', t.id, { cover: { fileId: f.id, credit: P.cover!.credit, creditUrl: P.cover!.page } });
    });
    for (const [pid, ph, name] of placeIds) if (ph) jobs.push(async () => {
      const f = await fetchPhoto(ph, `${name}.jpg`, t.id);
      await update<Place>('places', pid, { photoIds: [f.id] });
    });
    let done = 0;
    const total = jobs.length;
    onProgress?.(0, total);
    const run = async () => {
      while (jobs.length) {
        const j = jobs.shift()!;
        await j().catch(() => undefined);
        onProgress?.(++done, total);
      }
    };
    void Promise.all([run(), run(), run()]);
  }
  return t.id;
}

/**
 * Añade solo (una vez) los viajes preparados al abrir la app. Si luego borras el viaje, no vuelve.
 * Si no había conexión para las fotos, se completan en una apertura posterior.
 */
let autoRun: Promise<void> | null = null;
export function autoAddPresets(myName: () => string): Promise<void> {
  // Las pruebas automáticas parten de una app vacía (salvo que pidan lo contrario).
  let force = false;
  try {
    force = localStorage.getItem('atlas:auto-presets') === '1';
  } catch { /* sin almacenamiento */ }
  if (navigator.webdriver && !force) return Promise.resolve();
  autoRun ??= (async () => {
    for (const p of PRESETS) {
      const flag = `preset-auto:${p.id}`;
      const done = (await db.kv.get(flag))?.value;
      const existing = await presetTripId(p.id);
      if (!done && !existing) {
        await db.kv.put({ key: flag, value: true });
        await importPreset(p.id, myName());
      } else if (existing) await fillMissingPhotos(p.id, existing);
    }
  })().catch(() => undefined);
  return autoRun;
}

async function fillMissingPhotos(id: string, tripId: string) {
  if (!navigator.onLine) return;
  const P = await PRESETS.find((x) => x.id === id)!.load();
  const places = await db.places.where('tripId').equals(tripId).toArray();
  const missing = places.filter((pl) => !pl.photoIds.length).map((pl) => [pl, P.places.find((x) => x.name === pl.name)?.photo] as const).filter(([, ph]) => ph);
  const trip = await db.trips.get(tripId);
  if (trip && !trip.cover && P.cover) {
    const f = await fetchPhoto(P.cover, 'portada.jpg', tripId).catch(() => null);
    if (f) await update<Trip>('trips', tripId, { cover: { fileId: f.id, credit: P.cover.credit, creditUrl: P.cover.page } });
  }
  for (const [pl, ph] of missing.slice(0, 40)) {
    const f = await fetchPhoto(ph!, `${pl.name}.jpg`, tripId).catch(() => null);
    if (f) await update<Place>('places', pl.id, { photoIds: [f.id] });
  }
}
