import { useEffect, useRef, useState } from 'react';
import type { Appearance } from '../domain/appearance';
import { LPC_DIR_ROW, LPC_FRAME, composeSheet } from '../game/lpcComposer';

type Dir = keyof typeof LPC_DIR_ROW;

/**
 * Herói animado em pixel art. `mode`: andar no lugar, parado (retrato) ou lançando feitiço.
 * `crop` = 'portrait' mostra só cabeça e tronco.
 */
export default function SpritePreview({
  appearance, size = 192, dir = 'down', mode = 'walk', crop = 'full', castKey = 0, fallen = false, className = '',
}: { appearance: Appearance; size?: number; dir?: Dir; mode?: 'walk' | 'idle'; crop?: 'full' | 'portrait'; castKey?: number; fallen?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [sheet, setSheet] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let alive = true;
    composeSheet(appearance).then((s) => alive && setSheet(s)).catch(() => undefined);
    return () => { alive = false; };
  }, [appearance]);

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext?.('2d');
    if (!c || !ctx || !sheet) return;
    ctx.imageSmoothingEnabled = false;
    const start = performance.now();
    const castStart = castKey ? performance.now() : -1;
    const fallStart = fallen ? performance.now() : -1;
    let raf = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      let row: number = LPC_DIR_ROW[dir];
      let col = 0;
      const castT = castStart >= 0 ? (now - castStart) / 700 : 2;
      if (fallStart >= 0) {
        // Linha 8: cair (6 quadros), segura no último.
        row = 8;
        col = Math.min(5, Math.floor(((now - fallStart) / 600) * 6));
      } else if (castT < 1) {
        row += 4;
        col = Math.min(6, Math.floor(castT * 7));
      } else if (mode === 'walk') col = 1 + (Math.floor((now - start) / 95) % 8);
      ctx.clearRect(0, 0, c.width, c.height);
      const [sx, sy, sw, sh] = crop === 'portrait' ? [col * LPC_FRAME + 16, row * LPC_FRAME + 6, 32, 32] : [col * LPC_FRAME, row * LPC_FRAME, LPC_FRAME, LPC_FRAME];
      ctx.drawImage(sheet, sx, sy, sw, sh, 0, 0, c.width, c.height);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [sheet, dir, mode, crop, castKey, fallen]);

  return <canvas ref={ref} width={size} height={size} className={`[image-rendering:pixelated] ${className}`} style={{ width: size, height: size }} aria-hidden />;
}
