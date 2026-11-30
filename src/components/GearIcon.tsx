import { useEffect, useRef } from 'react';
import { gearSprite } from '../game/gearArt';
import type { GearId } from '../domain/gear';

/** Ícone em pixel art de um equipamento (elmo, armadura, amuleto ou anel). */
export default function GearIcon({ gear, size = 32, className = '' }: { gear: GearId; size?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext?.('2d');
    const spr = gearSprite(gear);
    if (!g || !spr) return;
    g.clearRect(0, 0, 32, 32);
    g.drawImage(spr, 0, 0);
  }, [gear]);
  return <canvas ref={ref} width={32} height={32} className={`[image-rendering:pixelated] ${className}`} style={{ width: size, height: size }} aria-hidden />;
}
