import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MoreHorizontal, SearchX, Share } from 'lucide-react';
import { ShareItinerary } from './ShareItinerary';
import { useParticipants, useTrip } from '../../data/queries';
import { TopBar } from '../../app/TopBar';
import { scroller } from '../../app/scroller';
import { Cover } from '../../ui/Cover';
import { Empty } from '../../ui/Empty';
import { StatusPill, destinationsLabel } from '../trips/TripCard';
import { TripForm } from '../trips/TripForm';
import { useTripActions } from '../trips/useTripActions';
import { formatRange } from '../../lib/dates';
import { tripLength } from '../../domain/status';
import { save } from '../../data/repo';
import { enrichTrip } from '../../services/geo';
import { useProfile } from '../../data/settings';
import type { Participant } from '../../domain/types';
import { t } from '../../i18n';
import { SummaryTab } from './SummaryTab';
import { ItineraryTab } from './ItineraryTab';
import { TripMapTab } from './TripMapTab';
import { ExpensesTab } from './ExpensesTab';
import { DocsTab } from './DocsTab';
import { PackingTab } from './PackingTab';

const TABS = [
  { id: 'resumen', label: t('trip.tab.summary') },
  { id: 'itinerario', label: t('trip.tab.itinerary') },
  { id: 'mapa', label: t('trip.tab.map') },
  { id: 'gastos', label: t('trip.tab.expenses') },
  { id: 'documentos', label: t('trip.tab.docs') },
  { id: 'equipaje', label: t('trip.tab.packing') },
] as const;
export type TripTab = (typeof TABS)[number]['id'];
/** Cuatro secciones; Plan y Maleta agrupan dos vistas cada una. */
const GROUPS: { id: string; label: string; ids: TripTab[] }[] = [
  { id: 'resumen', label: 'Resumen', ids: ['resumen'] },
  { id: 'plan', label: 'Plan', ids: ['itinerario', 'mapa'] },
  { id: 'gastos', label: 'Gastos', ids: ['gastos'] },
  { id: 'maleta', label: 'Maleta', ids: ['equipaje', 'documentos'] },
];

export function TripPage() {
  const { tripId, tab = 'resumen' } = useParams();
  const trip = useTrip(tripId);
  const participants = useParticipants(tripId);
  const profile = useProfile();
  const nav = useNavigate();
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const [heroH, setHeroH] = useState(420);
  // Paralaje: al desplazar, la foto se mueve más despacio y el título se desvanece.
  useEffect(() => {
    const el = scroller();
    const hero = heroRef.current;
    if (!el || !hero) return;
    setHeroH(hero.offsetHeight);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = Math.max(0, el.scrollTop);
        hero.style.setProperty('--py', reduce ? '0' : String(Math.min(y, 600)));
      });
    };
    el.addEventListener('scroll', on, { passive: true });
    on();
    return () => {
      el.removeEventListener('scroll', on);
      cancelAnimationFrame(raf);
    };
  }, [trip?.id]);
  const actions = useTripActions(() => setEditing(true));
  const ensured = useRef(false);
  // Completa coordenadas y país de los destinos (tiempo, mapa y pasaporte).
  useEffect(() => {
    if (tripId) void enrichTrip(tripId);
  }, [tripId, trip?.stages.length, trip?.origin]);

  // Todo viaje necesita al menos un participante (tú) para registrar gastos.
  useEffect(() => {
    if (!trip || ensured.current || participants === undefined) return;
    if (participants.length === 0) {
      ensured.current = true;
      void save<Participant>('participants', { tripId: trip.id, name: profile.name.trim() || 'Yo', role: 'owner', canSeeExpenses: true, isMe: true });
    }
  }, [trip, participants, profile.name]);

  if (trip === undefined) return <main className="page" aria-busy="true" />;
  if (trip === null)
    return (
      <main className="page">
        <Empty icon={SearchX} title="Este viaje no existe" text="Puede que se haya eliminado en este dispositivo." action={<Link className="btn" to="/viajes">Ir a Viajes</Link>} />
      </main>
    );

  const active = (TABS.find((x) => x.id === tab)?.id ?? 'resumen') as TripTab;
  const days = tripLength(trip);

  return (
    <>
      <TopBar title={trip.name} back="/viajes" over solidAfter={heroH - 90} right={
        <div className="row" style={{ gap: 2 }}>
          <button className="icon-btn" aria-label="Compartir itinerario" onClick={() => setSharing(true)}>
            <Share />
          </button>
          <button className="icon-btn" aria-label="Opciones del viaje" onClick={() => actions.open(trip, () => nav('/viajes', { replace: true }))}>
            <MoreHorizontal />
          </button>
        </div>
      } />
      <header className="trip-hero" ref={heroRef}>
        <div className="th-media" style={{ viewTransitionName: `cover-${trip.id}` } as React.CSSProperties}>
          <Cover trip={trip} showCredit ticket className="trip-cover th-cover" />
        </div>
        <div className="th-shade" aria-hidden="true" />
        <div className="th-info">
          <StatusPill status={trip.status} />
          <h1 className="poster trip-title">{trip.name}</h1>
          <p>
            {destinationsLabel(trip)} · {formatRange(trip.startDate, trip.endDate)}
            {days ? ` · ${days} ${days === 1 ? 'día' : 'días'}` : ''}
          </p>
        </div>
      </header>
      <main className="page trip-main">
        <nav className="tabs tabs-4" aria-label="Secciones del viaje" style={{ marginTop: 14, position: 'sticky', top: 'calc(var(--sat) + 52px)', background: 'var(--bg)', zIndex: 10 }}>
          {GROUPS.map((g) => {
            const on = g.ids.includes(active);
            return (
              <Link key={g.id} to={`/viajes/${trip.id}/${on ? active : g.ids[0]}`} replace className={on ? 'active' : ''} aria-current={on ? 'page' : undefined}>
                {g.label}
              </Link>
            );
          })}
        </nav>
        {(() => {
          const g = GROUPS.find((x) => x.ids.includes(active));
          if (!g || g.ids.length < 2) return null;
          return (
            <nav className="subtabs" aria-label={`Vista de ${g.label}`}>
              {g.ids.map((id) => (
                <Link key={id} to={`/viajes/${trip.id}/${id}`} replace className={id === active ? 'on' : ''} aria-current={id === active ? 'page' : undefined}>
                  {TABS.find((x) => x.id === id)!.label}
                </Link>
              ))}
            </nav>
          );
        })()}
        <div style={{ marginTop: 18 }}>
          {active === 'resumen' && <SummaryTab trip={trip} />}
          {active === 'itinerario' && <ItineraryTab trip={trip} />}
          {active === 'mapa' && <TripMapTab trip={trip} />}
          {active === 'gastos' && <ExpensesTab trip={trip} />}
          {active === 'documentos' && <DocsTab trip={trip} />}
          {active === 'equipaje' && <PackingTab trip={trip} />}
        </div>
      </main>
      {editing && <TripForm open trip={trip} onClose={() => setEditing(false)} />}
      {sharing && <ShareItinerary trip={trip} onClose={() => setSharing(false)} />}
    </>
  );
}
