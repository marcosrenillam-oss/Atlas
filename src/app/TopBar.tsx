import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useScrolled } from './hooks';

/** Barra superior. Con `over`, flota transparente sobre una foto a sangre hasta que se desplaza `solidAfter` px. */
export function TopBar({ title, back, right, over, solidAfter }: { title?: string; back?: string; right?: ReactNode; over?: boolean; solidAfter?: number }) {
  const nav = useNavigate();
  const scrolled = useScrolled(over ? (solidAfter ?? 240) : 8);
  return (
    <header className={`topbar${scrolled ? ' scrolled' : ''}${over ? ' over' : ''}`}>
      <button
        className="icon-btn"
        aria-label="Atrás"
        onClick={() => (window.history.length > 1 && window.history.state?.idx > 0 ? nav(-1) : nav(back ?? '/'))}
      >
        <ChevronLeft />
      </button>
      <div className="title">{scrolled ? title : ''}</div>
      <div className="row" style={{ gap: 0, justifySelf: 'end' }}>{right}</div>
    </header>
  );
}
