import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Loader2, Sparkles, X } from 'lucide-react';
import { db } from '../../data/db';
import { useProfile } from '../../data/settings';
import { useUI } from '../../ui/UIProvider';
import { PRESETS, importPreset, presetTripId } from './presets';

/** Tarjeta «Tu viaje está listo»: añade un viaje preparado a ATLAS con un toque. */
export function PresetCard() {
  const nav = useNavigate();
  const ui = useUI();
  const profile = useProfile();
  const p = PRESETS[0];
  const state = useLiveQuery(async () => ({
    imported: !!(await presetTripId(p.id)),
    hidden: !!(await db.kv.get(`preset-hidden:${p.id}`))?.value || !!(await db.kv.get(`preset-auto:${p.id}`))?.value,
  }), [p.id]);
  const [busy, setBusy] = useState(false);
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    void p.load().then((x) => setImg(x.cover?.url ?? null));
  }, [p]);
  if (!state || state.imported || state.hidden) return null;

  async function add() {
    setBusy(true);
    try {
      let shown = false;
      const id = await importPreset(p.id, profile.name, (done, total) => {
        if (done === total && total) ui.toast(`Fotos del viaje descargadas (${total})`);
        else if (!shown && total) {
          shown = true;
          ui.toast(`Descargando ${total} fotos en segundo plano…`);
        }
      });
      nav(`/viajes/${id}`);
    } catch (e) {
      ui.toast((e as Error).message || 'No se pudo añadir el viaje', { kind: 'error' });
      setBusy(false);
    }
  }

  return (
    <section className="preset-card" aria-label={`Viaje preparado: ${p.title}`}>
      {img && <img src={img} alt="" loading="lazy" onError={() => setImg(null)} />}
      <div className="pc-shade" />
      <button type="button" className="glass-circle pc-x" aria-label="Ocultar" onClick={() => void db.kv.put({ key: `preset-hidden:${p.id}`, value: true })}><X /></button>
      <div className="pc-body">
        <span className="tag-blush"><Sparkles size={13} /> Tu viaje está listo</span>
        <h2 className="poster">{p.title}</h2>
        <p>{p.sub} · plan hora a hora, mercados, trenes, dónde comer y mapa de cada día.</p>
        <button type="button" className="btn pc-btn" disabled={busy} onClick={() => void add()}>
          {busy ? <><Loader2 className="spin" /> Añadiendo…</> : 'Añadir a ATLAS'}
        </button>
      </div>
    </section>
  );
}
