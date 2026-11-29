/**
 * Armas das classes em pixel art 32×32, geradas por código (arte original do TI QUEST).
 * Cada arma é desenhada "em pé": empunhadura em (16, 27), ponta para cima. O desenho da arena gira
 * a arma em volta da empunhadura para animar golpes, estocadas e disparos.
 */
import type { Weapon } from '../domain/types';

const S = 32;
const OUTLINE = '#160d1c';
export const WEAPON_SIZE = S;
/** Ponto da empunhadura dentro do quadro 32×32. */
export const WEAPON_GRIP = { x: 16, y: 27 } as const;

type G = CanvasRenderingContext2D;
const r = (g: G, c: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
function disc(g: G, c: string, cx: number, cy: number, rad: number) {
  g.fillStyle = c;
  for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) if (x * x + y * y <= rad * rad + rad * 0.6) g.fillRect(cx + x, cy + y, 1, 1);
}
function outline(g: G) {
  const img = g.getImageData(0, 0, S, S);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < S && y < S && d[(y * S + x) * 4 + 3]! > 40;
  const marks: number[] = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) marks.push(x, y);
  g.fillStyle = OUTLINE;
  for (let i = 0; i < marks.length; i += 2) g.fillRect(marks[i]!, marks[i + 1]!, 1, 1);
}

type Painter = (g: G) => void;
export type WeaponArtId = Weapon['id'] | 'escudo_firewall' | 'escudo_suporte';

const PAINTERS: Record<WeaponArtId, Painter> = {
  cajado(g) {
    r(g, '#6b4a2b', 15, 9, 2, 20);
    r(g, '#8a6338', 15, 9, 1, 20);
    r(g, '#c9a24a', 14, 8, 4, 2);
    r(g, '#c9a24a', 13, 4, 1, 5);
    r(g, '#c9a24a', 18, 4, 1, 5);
    disc(g, '#b066ff', 16, 5, 3);
    r(g, '#f0d6ff', 15, 3, 2, 2);
  },
  cajado_nodoso(g) {
    r(g, '#5a3b20', 15, 8, 2, 21);
    r(g, '#5a3b20', 14, 14, 1, 2);
    r(g, '#5a3b20', 17, 19, 1, 2);
    r(g, '#5a3b20', 13, 4, 2, 5);
    r(g, '#5a3b20', 17, 3, 2, 6);
    r(g, '#5a3b20', 15, 6, 2, 2);
    disc(g, '#56e08a', 16, 5, 2);
    r(g, '#56e08a', 11, 7, 3, 2);
    r(g, '#3fae6a', 19, 9, 3, 2);
    r(g, '#d6ffe6', 16, 4, 1, 1);
  },
  espada_escudo(g) {
    r(g, '#dfe6f0', 15, 4, 3, 17);
    r(g, '#ffffff', 15, 4, 1, 17);
    r(g, '#dfe6f0', 16, 3, 1, 1);
    r(g, '#9aa3b5', 17, 6, 1, 15);
    r(g, '#c9a24a', 12, 21, 9, 2);
    r(g, '#4a2c18', 15, 23, 3, 5);
    r(g, '#c9a24a', 15, 28, 3, 2);
  },
  maca_escudo(g) {
    r(g, '#6b4a2b', 15, 12, 2, 17);
    disc(g, '#cfd3dc', 16, 8, 4);
    r(g, '#ffffff', 14, 6, 2, 2);
    for (const [x, y] of [[16, 2], [11, 8], [21, 8], [12, 4], [20, 4]] as const) r(g, '#9aa3b5', x, y, 1, 2);
    r(g, '#ffd36b', 14, 12, 4, 1);
  },
  martelo(g) {
    r(g, '#7a5226', 15, 10, 2, 19);
    r(g, '#9a6a36', 15, 10, 1, 19);
    r(g, '#5d6270', 9, 3, 14, 8);
    r(g, '#8a90a0', 9, 3, 14, 2);
    r(g, '#474b57', 9, 9, 14, 2);
    r(g, '#ff9f43', 13, 5, 6, 2);
  },
  lanca(g) {
    r(g, '#7a5226', 15, 7, 2, 23);
    r(g, '#9a6a36', 15, 7, 1, 23);
    r(g, '#dfe6f0', 14, 2, 4, 5);
    r(g, '#dfe6f0', 15, 0, 2, 2);
    r(g, '#ffffff', 15, 1, 1, 5);
    r(g, '#d12b4a', 13, 7, 6, 2);
    r(g, '#a31f3a', 14, 9, 4, 2);
  },
  besta(g) {
    r(g, '#6b4a2b', 15, 8, 3, 20);
    r(g, '#8a6338', 15, 8, 1, 20);
    r(g, '#5d6270', 6, 10, 21, 2);
    r(g, '#5d6270', 5, 12, 2, 2);
    r(g, '#5d6270', 26, 12, 2, 2);
    r(g, '#e6e6e6', 7, 13, 1, 1);
    r(g, '#e6e6e6', 25, 13, 1, 1);
    r(g, '#c6ff5e', 16, 3, 1, 7);
    r(g, '#dfe6f0', 15, 2, 3, 2);
  },
  arco_longo(g) {
    for (let y = 1; y <= 30; y++) {
      const t = (y - 15.5) / 14.5;
      const x = Math.round(19 - (1 - t * t) * 6);
      r(g, y < 5 || y > 26 ? '#cfe6ff' : '#8a6338', x, y, 2, 1);
    }
    r(g, '#e6e6e6', 19, 2, 1, 28);
    r(g, '#4a2c18', 12, 14, 3, 4);
  },
  frascos(g) {
    r(g, '#9a6a36', 14, 13, 4, 2);
    r(g, '#cfe6ff', 14, 15, 4, 3);
    disc(g, '#3fd0c9', 16, 21, 5);
    r(g, '#a8fff8', 13, 18, 2, 2);
    r(g, '#1f8f89', 12, 23, 8, 2);
  },
  livro(g) {
    // Livro de magia aberto, com runas brilhando
    r(g, '#4a1f5c', 6, 10, 20, 15);
    r(g, '#f4ead0', 7, 11, 8, 12);
    r(g, '#e8dcb8', 17, 11, 8, 12);
    r(g, '#3a1648', 15, 10, 2, 15);
    for (let i = 0; i < 4; i++) {
      r(g, '#9a8a66', 8, 13 + i * 2, 6 - (i % 2) * 2, 1);
      r(g, '#9a8a66', 18, 13 + i * 2, 5 + (i % 2), 1);
    }
    r(g, '#c9a24a', 6, 24, 20, 2);
    r(g, '#c9a24a', 6, 9, 20, 1);
    r(g, '#5ee6d8', 13, 4, 2, 2);
    r(g, '#b066ff', 18, 5, 2, 2);
    r(g, '#bff8ff', 16, 2, 1, 2);
  },
  escudo_firewall(g) {
    r(g, '#2f6fb0', 7, 5, 18, 14);
    for (let i = 0; i < 8; i++) r(g, '#2f6fb0', 8 + i, 19 + i, 16 - i * 2, 1);
    r(g, '#4aa8ff', 9, 7, 14, 10);
    r(g, '#cfe6ff', 15, 7, 2, 16);
    r(g, '#cfe6ff', 9, 11, 14, 2);
    r(g, '#c9a24a', 7, 5, 18, 1);
  },
  escudo_suporte(g) {
    disc(g, '#c9a24a', 16, 15, 11);
    disc(g, '#f6f0dc', 16, 15, 9);
    r(g, '#d12b4a', 15, 9, 3, 13);
    r(g, '#d12b4a', 10, 14, 13, 3);
  },
};

const cache = new Map<WeaponArtId, HTMLCanvasElement | null>();

/** Sprite 32×32 da arma (ou null sem canvas 2D, como nos testes). */
export function weaponSprite(id: WeaponArtId): HTMLCanvasElement | null {
  if (cache.has(id)) return cache.get(id)!;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext?.('2d');
  if (!g) {
    cache.set(id, null);
    return null;
  }
  PAINTERS[id](g);
  outline(g);
  cache.set(id, c);
  return c;
}

/** Escudo da mão livre, para as classes que usam. */
export function shieldOf(weapon: Weapon['id']): WeaponArtId | null {
  if (weapon === 'espada_escudo') return 'escudo_firewall';
  if (weapon === 'maca_escudo') return 'escudo_suporte';
  return null;
}
