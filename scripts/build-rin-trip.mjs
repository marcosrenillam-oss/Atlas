// Convierte el cuaderno «Invierno en el Rin» (repo MAPS) en un viaje listo para importar en ATLAS.
// Uso: node scripts/build-rin-trip.mjs <ruta al repo MAPS>  →  src/features/presets/rin-2026.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const dir = process.argv[2];
const code = ['js/data.js', 'js/images.js', 'js/routes.js'].map((f) => readFileSync(join(dir, f), 'utf8')).join('\n;\n');
const appJs = readFileSync(join(dir, 'js/app.js'), 'utf8');
const D = vm.runInNewContext(`${code}\n;({ HOTEL, TRIP, GEO, DAYS, ESSENTIALS, PHRASES, IMG, ROUTES, BASE_NAME })`);

const strip = (s = '') => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const pt = (at) => (D.GEO[at] ? { lat: D.GEO[at][0], lng: D.GEO[at][1] } : undefined);
const fileOf = (url) => decodeURIComponent((url.split('/').slice(-2, -1)[0] || url.split('/').pop()).replace(/_/g, ' '));

// ── Lugares (un registro por sitio) ──
const NAME = { 'dus-hotel': `Apartamento · ${D.HOTEL.address}`, 'dus-hbf': 'Düsseldorf Hbf', 'cgn-hbf': 'Köln Hbf', 'aac-hbf': 'Aachen Hbf', 'dus-nrn': 'Aeropuerto de Weeze (NRN)' };
const places = new Map();
const CAT = (tag = '', food) => (food ? 'restaurante' : /Museo/.test(tag) ? 'museo' : /Vistas/.test(tag) ? 'mirador' : 'actividad');
const addPlace = (p) => {
  const key = `${p.at}|${p.name}`;
  if (![...places.values()].some((x) => x.name === p.name) && pt(p.at)) places.set(key, p);
  if (!NAME[p.at]) NAME[p.at] = p.name;
};
for (const d of D.DAYS) {
  for (const p of [...d.xmas, ...d.always, ...(d.gems || [])]) {
    const mk = d.markets?.list.find((m) => m.at === p.at);
    addPlace({
      name: p.name, at: p.at, category: CAT(p.tag), must: !!p.must, img: p.img,
      notes: [p.short, p.desc, p.tip && `Consejo: ${p.tip}`, mk && `Horario: ${mk.hours}`, [p.time && `Tiempo: ${p.time}`, p.price && `Precio: ${p.price}`].filter(Boolean).join(' · ')].filter(Boolean).join('\n\n'),
    });
  }
  for (const m of d.markets?.list ?? []) addPlace({ name: m.name, at: m.at, category: 'actividad', must: true, notes: [m.tip, `Horario: ${m.hours}`, d.markets.note].filter(Boolean).join('\n\n') });
  for (const f of d.food) addPlace({ name: f.name, at: f.at, category: 'restaurante', img: f.img, notes: [`${f.type} · ${f.price}`, f.what, f.note].filter(Boolean).join('\n\n') });
}
addPlace({ name: D.HOTEL.name, at: D.HOTEL.at, category: 'hotel', notes: `${D.HOTEL.address}\n${D.HOTEL.area}` });

// ── Itinerario ──
const AT = {
  '2026-12-08': { '12:30': 'dus-nrn', '13:15': 'dus-hbf', '14:20': 'dus-japan', '15:15': 'dus-hotel', '15:35': 'dus-eko', '16:00': 'dus-eko', '16:50': 'dus-rhein', '17:30': 'dus-riesenrad', '20:00': 'dus-uerige', '22:00': 'dus-hotel' },
  '2026-12-09': { '09:10': 'dus-hbf', '09:30': 'cgn-hbf', '10:15': 'cgn-dom', '11:30': 'cgn-dommarkt', '12:30': 'cgn-frueh', '13:45': 'cgn-heinzel', '15:00': 'cgn-hafen', '16:15': 'cgn-bridge', '17:00': 'cgn-triangle', '18:15': 'cgn-engel', '20:00': 'cgn-paeffgen' },
  '2026-12-10': { '08:40': 'dus-hbf', '09:00': 'aac-hbf', '10:30': 'aac-elisen', '10:45': 'aac-dom', '11:45': 'aac-schatz', '12:30': 'aac-postwagen', '13:45': 'aac-rathaus', '14:45': 'aac-nobis', '15:30': 'aac-lousberg', '16:30': 'aac-katschhof', '18:30': 'aac-pont', '19:30': 'aac-hbf', '21:00': 'dus-japan' },
  '2026-12-11': { '08:15': 'dus-carlsplatz', '09:15': 'dus-ko', '10:30': 'dus-hotel', '10:50': 'dus-hbf', '11:15': 'dus-hbf', '12:45': 'dus-nrn', '14:55': 'dus-nrn' },
};
const typeOf = (e) =>
  e.tag === 'transit' || /^(Vuelo|Tren|Bus|RE\d|Salida de|Aterrizaje)/.test(e.h) ? 'transporte'
    : /Comida|Cena|Desayuno|comer|Brauhaus|Little Tokyo/.test(e.h) ? 'restaurante'
      : /Catedral|Tesoro|Ayuntamiento|Museo|EKŌ|Elisenbrunnen/.test(e.h) ? 'visita'
        : /maletas|Recoger/.test(e.h) ? 'nota' : 'actividad';
const items = [];
for (const d of D.DAYS) {
  let order = 0;
  const facts = (d.facts || []).map((f) => `· ${f.pre ?? ''}${f.n.toLocaleString('es-ES')}${f.u ? ` ${f.u}` : ''} ${f.t}`).join('\n');
  const prices = (d.prices || []).map(([a, b]) => `· ${a}: ${b}`).join('\n');
  items.push({
    date: d.date, order: order++, type: 'nota', title: `${d.kicker} · ${d.title}`, startTime: undefined,
    notes: [d.subtitle, d.intro, d.rainPlan?.length && `Plan B si llueve: ${d.rainPlan.map((x) => NAME[x] ?? x).join(', ')}.`, facts && `En cifras:\n${facts}`, prices && `Precios orientativos:\n${prices}`].filter(Boolean).join('\n\n'),
  });
  const transit = [...(d.transit || [])];
  for (const e of d.timeline) {
    const time = /^\d\d:\d\d$/.test(e.t) ? e.t : undefined;
    const at = time ? AT[d.date]?.[time] : undefined;
    const type = typeOf(e);
    let notes = strip(e.d);
    if (type === 'transporte' && transit.length) {
      const k = transit.findIndex((t) => (e.h + e.d).includes(t.to.split(' ')[0]) || (e.h + e.d).includes(t.to));
      if (k >= 0) {
        const t = transit.splice(k, 1)[0];
        notes += `\n\n${t.from} → ${t.to} · ${t.time} · ${t.price}${t.freq && t.freq !== '—' ? ` · ${t.freq}` : ''}\nLíneas: ${t.lines.map((l) => l.n).join(' + ')}\n${t.steps.map((s, i) => `${i + 1}. ${strip(s)}`).join('\n')}${t.alt ? `\n\n${strip(t.alt)}` : ''}`;
      }
    }
    const to = type === 'transporte' ? (e.h.match(/→\s*(.+)$/)?.[1] ?? (/^Salida de Málaga/.test(e.h) ? 'Weeze (NRN)' : /^Vuelo a/.test(e.h) ? undefined : undefined)) : undefined;
    items.push({
      date: d.date, order: order++, type, title: e.h.replace(/\s*→\s*.+$/, (m) => (type === 'transporte' ? '' : m)).trim() || e.h, startTime: time,
      to, must: !!e.must, notes, location: at ? { name: NAME[at], point: pt(at) } : undefined,
    });
  }
}

// ── Tareas (lista de comprobación) y kit de viaje ──
const list = appJs.slice(appJs.indexOf('const items = [', appJs.indexOf('buildInfo')), appJs.indexOf('];', appJs.indexOf('const items = [', appJs.indexOf('buildInfo'))) + 2);
const tasks = vm.runInNewContext(`${list.replace('const items =', 'items =')}; items`, { items: null });
const description = [
  'Cuaderno de viaje: Düsseldorf · Köln · Aachen (8–11 diciembre 2026). Precios y horarios aproximados: confirmad los trenes en DB Navigator la víspera.',
  ...D.ESSENTIALS.map((e) => `${e.title}\n${strip(e.body)}`),
  `Frases en alemán\n${D.PHRASES.map((p) => `· ${p.es}: ${p.de} (${p.nl})`).join('\n')}`,
].join('\n\n');

// ── Fotos (Wikimedia Commons) ──
const photo = (key) => {
  const im = D.IMG[key];
  if (!im) return undefined;
  return { url: im.s, credit: `Foto: Wikimedia Commons · ${fileOf(im.l || im.s)}`, page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(fileOf(im.l || im.s).replace(/ /g, '_'))}` };
};

const out = {
  id: 'rin-2026',
  trip: {
    name: 'Invierno en el Rin', origin: 'Málaga', originPoint: { lat: 36.6749, lng: -4.4991 },
    startDate: D.TRIP.start, endDate: D.TRIP.end, type: 'vacaciones', planning: 'confirmed', travelers: 2, currency: 'EUR', description,
    stages: [
      { name: 'Düsseldorf', country: 'Alemania', countryCode: 'DE', start: '2026-12-08', end: '2026-12-11', point: pt('dus-hbf') },
      { name: 'Köln', country: 'Alemania', countryCode: 'DE', start: '2026-12-09', end: '2026-12-09', point: pt('cgn-dom') },
      { name: 'Aachen', country: 'Alemania', countryCode: 'DE', start: '2026-12-10', end: '2026-12-10', point: pt('aac-dom') },
    ],
  },
  cover: photo('dus_city'),
  items,
  places: [...places.values()].map((p) => ({ name: p.name, category: p.category, point: pt(p.at), notes: p.notes, photo: p.img ? photo(p.img) : undefined, must: p.must || undefined })),
  tasks,
  routes: Object.fromEntries(D.DAYS.map((d) => [d.date, D.ROUTES[d.id]?.line]).filter(([, l]) => l)),
};
mkdirSync('src/features/presets', { recursive: true });
writeFileSync('src/features/presets/rin-2026.json', JSON.stringify(out));
console.log(`${out.items.length} planes · ${out.places.length} lugares · ${out.tasks.length} tareas · ${Object.keys(out.routes).length} rutas · ${out.places.filter((p) => p.photo).length} lugares con foto`);
