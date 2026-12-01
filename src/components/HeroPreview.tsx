import { useEffect, useRef, useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import type { Appearance } from '../domain/appearance';
import type { WeaponId } from '../domain/types';
import type { Rarity } from '../domain/weapons';
import { composeSheet, LPC_DIR_ROW, LPC_FRAME } from '../game/lpcComposer';
import { hasLpcWeapon, loadWeapon, type WeaponSheets } from '../game/lpcWeapons';
import { shieldOf } from '../game/weaponArt';

type Dir = keyof typeof LPC_DIR_ROW;
const ORDER: Dir[] = ['down', 'left', 'up', 'right'];

/**
 * Boneco do herói (inventário): anda no lugar com tudo o que está vestido — roupa, elmo, armadura,
 * amuleto, anel — e a arma e o escudo LPC na mão. Gira nas 4 direções.
 */
export default function HeroPreview({ appearance, weapon, rarity, size = 256 }: { appearance: Appearance; weapon: WeaponId; rarity: Rarity; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [dir, setDir] = useState<Dir>('down');
  const sheets = useRef<{ body: HTMLCanvasElement | null; weapon: WeaponSheets | null; shield: WeaponSheets | null }>({ body: null, weapon: null, shield: null });

  useEffect(() => {
    let alive = true;
    sheets.current = { body: null, weapon: null, shield: null };
    composeSheet(appearance).then((s) => alive && (sheets.current.body = s)).catch(() => undefined);
    if (hasLpcWeapon(weapon)) loadWeapon(weapon, rarity, appearance.body).then((w) => alive && (sheets.current.weapon = w)).catch(() => undefined);
    const sh = shieldOf(weapon);
    if (sh && hasLpcWeapon(sh)) loadWeapon(sh, rarity, appearance.body).then((w) => alive && (sheets.current.shield = w)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [appearance, weapon, rarity]);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext?.('2d');
    if (!c || !g) return;
    let raf = 0;
    const W = 128;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      g.clearRect(0, 0, W, W);
      // Sombra no chão
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.beginPath();
      g.ellipse(64, 94, 16, 5, 0, 0, Math.PI * 2);
      g.fill();
      const { body, weapon: wpn, shield } = sheets.current;
      if (!body) return;
      const row = LPC_DIR_ROW[dir];
      const col = 1 + (Math.floor(now / 110) % 8);
      const layer = (s: WeaponSheets | null, which: 'bg' | 'fg') => {
        const L = s?.walk;
        const img = L?.[which];
        if (!L || !img) return;
        const off = (L.fs - LPC_FRAME) / 2;
        g.drawImage(img, col * L.fs, row * L.fs, L.fs, L.fs, 32 - off, 32 - off, L.fs, L.fs);
      };
      layer(wpn, 'bg');
      g.drawImage(body, col * LPC_FRAME, row * LPC_FRAME, LPC_FRAME, LPC_FRAME, 32, 32, LPC_FRAME, LPC_FRAME);
      layer(shield, 'fg');
      layer(wpn, 'fg');
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [dir]);

  const turn = (d: number) => setDir((cur) => ORDER[(ORDER.indexOf(cur) + d + 4) % 4]!);
  return (
    <div className="flex flex-col items-center">
      <canvas ref={ref} width={128} height={128} className="[image-rendering:pixelated]" style={{ width: size, height: size }} aria-label="Prévia do herói com os equipamentos" role="img" />
      <div className="mt-1 flex gap-2">
        <button type="button" onClick={() => turn(-1)} className="px-btn px-2 py-0.5 text-xs" aria-label="Girar para a esquerda"><RotateCcw className="h-4 w-4" /></button>
        <button type="button" onClick={() => turn(1)} className="px-btn px-2 py-0.5 text-xs" aria-label="Girar para a direita"><RotateCw className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
