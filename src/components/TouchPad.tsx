import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Hand } from 'lucide-react';
import { gameBus } from '../game/bus';

type Dir = 'up' | 'down' | 'left' | 'right';

/** Só em telas de toque (celular/tablet): a vila anda pelo teclado, e no toque por este direcional. */
export const IS_TOUCH = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

function PadButton({ dir, label, className, children }: { dir: Dir; label: string; className: string; children: React.ReactNode }) {
  const press = (down: boolean) => (e: React.PointerEvent) => {
    e.preventDefault();
    gameBus.emit('pad', { dir, down });
  };
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={press(true)}
      onPointerUp={press(false)}
      onPointerCancel={press(false)}
      onPointerLeave={press(false)}
      className={`absolute grid h-14 w-14 place-items-center rounded-lg border border-gilt/50 bg-[#1d1611]/75 text-gilt active:bg-gilt/30 ${className}`}
    >
      {children}
    </button>
  );
}

/** Direcional e botão de interagir da vila no celular. */
export default function TouchPad() {
  if (!IS_TOUCH) return null;
  return (
    <>
      <div className="pointer-events-auto absolute h-[10.5rem] w-[10.5rem] touch-none select-none" style={{ left: 'max(12px, env(safe-area-inset-left))', bottom: 'max(84px, calc(env(safe-area-inset-bottom) + 84px))' }}>
        <PadButton dir="up" label="Andar para cima" className="left-14 top-0"><ChevronUp className="h-7 w-7" /></PadButton>
        <PadButton dir="left" label="Andar para a esquerda" className="left-0 top-14"><ChevronLeft className="h-7 w-7" /></PadButton>
        <PadButton dir="right" label="Andar para a direita" className="left-28 top-14"><ChevronRight className="h-7 w-7" /></PadButton>
        <PadButton dir="down" label="Andar para baixo" className="left-14 top-28"><ChevronDown className="h-7 w-7" /></PadButton>
      </div>
      <button
        type="button"
        aria-label="Interagir"
        onPointerDown={(e) => { e.preventDefault(); gameBus.emit('padInteract', null); }}
        className="pointer-events-auto absolute grid h-16 w-16 touch-none select-none place-items-center rounded-full border-2 border-gilt/70 bg-[#1d1611]/80 text-gilt active:bg-gilt/30"
        style={{ right: 'max(16px, env(safe-area-inset-right))', bottom: 'max(96px, calc(env(safe-area-inset-bottom) + 96px))' }}
      >
        <Hand className="h-7 w-7" />
      </button>
    </>
  );
}
