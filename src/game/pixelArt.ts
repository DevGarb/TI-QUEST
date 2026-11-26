/**
 * Pixel art gerada por código (placeholder original, sem assets de terceiros).
 * Tudo em 16×16. Quando a arte definitiva (ex.: LPC) chegar, troca-se só este módulo.
 */
import { TILE, TILE_COUNT } from './villageMap';

export const TS = 16;

type Ctx = CanvasRenderingContext2D;

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Ruído determinístico para textura dos tiles. */
function hash(x: number, y: number, s: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function grass(ctx: Ctx, ox: number, flowers: boolean) {
  px(ctx, '#5d9c3f', ox, 0, TS, TS);
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      const h = hash(x, y, 1);
      if (h > 0.86) px(ctx, '#77b84f', ox + x, y);
      else if (h < 0.08) px(ctx, '#4b8434', ox + x, y);
    }
  if (flowers) {
    const spots: Array<[number, number, string]> = [[3, 4, '#f4e04d'], [11, 3, '#ffffff'], [7, 10, '#e8708a'], [13, 12, '#f4e04d'], [2, 13, '#ffffff']];
    for (const [x, y, c] of spots) {
      px(ctx, c, ox + x, y);
      px(ctx, '#3f7a2b', ox + x, y + 1);
    }
  }
}

function drawTile(ctx: Ctx, id: number) {
  const o = id * TS;
  switch (id) {
    case TILE.GRASS: grass(ctx, o, false); break;
    case TILE.FLOWERS: grass(ctx, o, true); break;
    case TILE.PATH:
    case TILE.SAND: {
      const [base, light, dark] = id === TILE.PATH ? ['#c9a46a', '#dcbb85', '#a98552'] : ['#e3cf98', '#efe0b2', '#c7b07a'];
      px(ctx, base, o, 0, TS, TS);
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        const h = hash(x, y, id);
        if (h > 0.88) px(ctx, light, o + x, y);
        else if (h < 0.1) px(ctx, dark, o + x, y);
      }
      break;
    }
    case TILE.WATER:
    case TILE.FOUNTAIN: {
      px(ctx, '#3a78c2', o, 0, TS, TS);
      for (let y = 2; y < TS; y += 5) { px(ctx, '#6aa6e8', o + 2 + (y % 3), y, 4, 1); px(ctx, '#6aa6e8', o + 9 - (y % 2), y + 2, 4, 1); }
      if (id === TILE.FOUNTAIN) {
        px(ctx, '#9aa3ad', o, 0, TS, 2); px(ctx, '#9aa3ad', o, 14, TS, 2);
        px(ctx, '#9aa3ad', o, 0, 2, TS); px(ctx, '#9aa3ad', o + 14, 0, 2, TS);
        px(ctx, '#d9f1ff', o + 7, 6, 2, 3);
      }
      break;
    }
    case TILE.TREE:
      grass(ctx, o, false);
      px(ctx, '#6b4423', o + 7, 11, 2, 5);
      px(ctx, '#2f6b2a', o + 2, 2, 12, 10);
      px(ctx, '#2f6b2a', o + 4, 0, 8, 2);
      px(ctx, '#3f8a36', o + 4, 3, 5, 4);
      px(ctx, '#21501e', o + 3, 10, 10, 2);
      break;
    case TILE.WALL:
    case TILE.WINDOW:
    case TILE.DOOR: {
      px(ctx, '#d8c8a8', o, 0, TS, TS);
      px(ctx, '#7a5a3a', o, 0, TS, 1);
      px(ctx, '#7a5a3a', o, 7, TS, 1);
      px(ctx, '#7a5a3a', o + 4, 0, 1, 7);
      px(ctx, '#7a5a3a', o + 11, 8, 1, 8);
      if (id === TILE.WINDOW) { px(ctx, '#4a3624', o + 4, 3, 8, 8); px(ctx, '#f6d76b', o + 5, 4, 6, 6); px(ctx, '#4a3624', o + 7, 4, 2, 6); }
      if (id === TILE.DOOR) {
        px(ctx, '#4a2e17', o + 3, 2, 10, 14); px(ctx, '#7b4b26', o + 4, 3, 8, 13);
        px(ctx, '#5a381c', o + 7, 3, 2, 13); px(ctx, '#e2b84a', o + 10, 9, 1, 2);
      }
      break;
    }
    case TILE.ROOF_RED:
    case TILE.ROOF_BLUE:
    case TILE.ROOF_PURPLE:
    case TILE.ROOF_STONE: {
      const pal: Record<number, [string, string]> = {
        [TILE.ROOF_RED]: ['#a63a2c', '#c4513f'],
        [TILE.ROOF_BLUE]: ['#2f4f8f', '#4468b0'],
        [TILE.ROOF_PURPLE]: ['#5b3a8a', '#7651ad'],
        [TILE.ROOF_STONE]: ['#6d7480', '#8a919c'],
      };
      const [dark, light] = pal[id]!;
      px(ctx, dark, o, 0, TS, TS);
      for (let y = 0; y < TS; y += 4) { px(ctx, light, o, y, TS, 2); for (let x = (y / 4) % 2 ? 0 : 4; x < TS; x += 8) px(ctx, dark, o + x, y, 1, 2); }
      break;
    }
    case TILE.FENCE:
      grass(ctx, o, false);
      px(ctx, '#8a5a2b', o, 5, TS, 2); px(ctx, '#8a5a2b', o, 10, TS, 2);
      px(ctx, '#6b4423', o + 2, 3, 2, 11); px(ctx, '#6b4423', o + 12, 3, 2, 11);
      break;
    case TILE.ROCK:
    case TILE.CAVE:
      px(ctx, '#6e6a62', o, 0, TS, TS);
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        const h = hash(x, y, 9);
        if (h > 0.8) px(ctx, '#8c877d', o + x, y); else if (h < 0.15) px(ctx, '#4f4b45', o + x, y);
      }
      if (id === TILE.CAVE) { px(ctx, '#1b1714', o + 3, 4, 10, 12); px(ctx, '#1b1714', o + 5, 2, 6, 2); px(ctx, '#c0392b', o + 6, 9, 1, 1); px(ctx, '#c0392b', o + 9, 9, 1, 1); }
      break;
    case TILE.BRIDGE:
      px(ctx, '#3a78c2', o, 0, TS, TS);
      px(ctx, '#9b6a3a', o, 2, TS, 12);
      for (let x = 0; x < TS; x += 4) px(ctx, '#6b4423', o + x, 2, 1, 12);
      break;
    case TILE.GATE:
      px(ctx, '#e3cf98', o, 0, TS, TS);
      px(ctx, '#6b4423', o, 0, 3, TS); px(ctx, '#6b4423', o + 13, 0, 3, TS);
      px(ctx, '#8a5a2b', o, 0, TS, 3);
      px(ctx, '#c9a24a', o + 6, 0, 4, 3);
      break;
  }
}

/** Atlas horizontal com todos os tiles (índice = TILE.*). */
export function makeTileset(): HTMLCanvasElement {
  const [c, ctx] = canvas(TS * TILE_COUNT, TS);
  for (let i = 0; i < TILE_COUNT; i++) drawTile(ctx, i);
  return c;
}

/* ───────────────────────── personagens ───────────────────────── */

export type Palette = { body: string; trim: string; hair: string; skin: string };

export const CLASS_PALETTES: Record<string, Palette> = {
  tecnomante: { body: '#6d3fb3', trim: '#c9a24a', hair: '#3b2416', skin: '#e9c19c' },
  guardiao: { body: '#2f6fb0', trim: '#d8dee6', hair: '#2a1c12', skin: '#d9a982' },
  engenheiro: { body: '#2f8a5a', trim: '#e2b84a', hair: '#1c1c1c', skin: '#e3b791' },
  lider_tecnico: { body: '#a8662a', trim: '#f2d27a', hair: '#4a3420', skin: '#c99671' },
};

/**
 * Folha 3×4 de 16×16. Linhas: 0 baixo, 1 esquerda, 2 direita, 3 cima.
 * Colunas: 0 pé esquerdo, 1 parado, 2 pé direito.
 */
export function makeCharacterSheet(p: Palette): HTMLCanvasElement {
  const [c, ctx] = canvas(TS * 3, TS * 4);
  const dirs = ['down', 'left', 'right', 'up'] as const;
  dirs.forEach((dir, row) => {
    for (let col = 0; col < 3; col++) {
      const ox = col * TS;
      const oy = row * TS;
      const step = col === 1 ? 0 : col === 0 ? -1 : 1;
      // sombra
      px(ctx, 'rgba(0,0,0,.25)', ox + 4, oy + 14, 8, 2);
      // pernas
      px(ctx, '#3a2a1c', ox + 5 + (step < 0 ? -1 : 0), oy + 12, 2, 3 - (step > 0 ? 1 : 0));
      px(ctx, '#3a2a1c', ox + 9 + (step > 0 ? 1 : 0), oy + 12, 2, 3 - (step < 0 ? 1 : 0));
      // corpo (túnica)
      px(ctx, p.body, ox + 4, oy + 7, 8, 6);
      px(ctx, p.trim, ox + 4, oy + 11, 8, 1);
      // braços
      const armSwing = step === 0 ? 0 : step;
      px(ctx, p.body, ox + 3, oy + 8 + (armSwing > 0 ? 1 : 0), 1, 3);
      px(ctx, p.body, ox + 12, oy + 8 + (armSwing < 0 ? 1 : 0), 1, 3);
      px(ctx, p.skin, ox + 3, oy + 11 + (armSwing > 0 ? 1 : 0), 1, 1);
      px(ctx, p.skin, ox + 12, oy + 11 + (armSwing < 0 ? 1 : 0), 1, 1);
      // cabeça
      px(ctx, p.skin, ox + 5, oy + 2, 6, 5);
      px(ctx, p.hair, ox + 4, oy + 1, 8, 2);
      if (dir === 'up') px(ctx, p.hair, ox + 4, oy + 1, 8, 6);
      if (dir === 'left') { px(ctx, p.hair, ox + 9, oy + 1, 3, 5); px(ctx, '#1b1b1b', ox + 6, oy + 4, 1, 1); }
      if (dir === 'right') { px(ctx, p.hair, ox + 4, oy + 1, 3, 5); px(ctx, '#1b1b1b', ox + 9, oy + 4, 1, 1); }
      if (dir === 'down') { px(ctx, p.hair, ox + 4, oy + 3, 1, 3); px(ctx, p.hair, ox + 11, oy + 3, 1, 3); px(ctx, '#1b1b1b', ox + 6, oy + 4, 1, 1); px(ctx, '#1b1b1b', ox + 9, oy + 4, 1, 1); }
      // gola
      px(ctx, p.trim, ox + 6, oy + 7, 4, 1);
    }
  });
  return c;
}

/** Monstro de chamado (gosma com olhos) — cor por dificuldade. 2 quadros de "respiração". */
export function makeMobSheet(color: string): HTMLCanvasElement {
  const [c, ctx] = canvas(TS * 2, TS);
  for (let f = 0; f < 2; f++) {
    const o = f * TS;
    const squash = f === 1 ? 1 : 0;
    px(ctx, 'rgba(0,0,0,.25)', o + 3, 14, 10, 2);
    px(ctx, color, o + 3, 6 + squash, 10, 8 - squash);
    px(ctx, color, o + 5, 4 + squash, 6, 2);
    px(ctx, 'rgba(255,255,255,.35)', o + 5, 6 + squash, 2, 2);
    px(ctx, '#ffffff', o + 5, 9, 2, 2); px(ctx, '#ffffff', o + 9, 9, 2, 2);
    px(ctx, '#1b1b1b', o + 6, 10, 1, 1); px(ctx, '#1b1b1b', o + 10, 10, 1, 1);
  }
  return c;
}

export const MOB_COLORS: Record<string, string> = {
  EASY: '#7cc46a',
  MEDIUM: '#e0a83a',
  HARD: '#d9573b',
  BOSS: '#8e3bd9',
};

/* ───────────────────────── texturas do modo HD-2D (3D) ───────────────────────── */

/** Árvore recortada (fundo transparente) 16×24 — 0: copa redonda, 1: pinheiro. */
export function makeTreeSprite(variant: 0 | 1): HTMLCanvasElement {
  const [c, ctx] = canvas(16, 24);
  px(ctx, '#5a3a1e', 7, 17, 2, 7);
  px(ctx, '#3f2814', 8, 17, 1, 7);
  if (variant === 0) {
    const rows: Array<[number, number]> = [[5, 6], [3, 10], [2, 12], [1, 14], [1, 14], [1, 14], [1, 14], [2, 12], [2, 12], [3, 10], [4, 8], [6, 4]];
    rows.forEach(([x, w], i) => px(ctx, '#2f6b2a', x, 4 + i, w, 1));
    for (let y = 4; y < 16; y++) for (let x = 1; x < 15; x++) {
      const h = hash(x, y, 3);
      if (ctx.getImageData(x, y, 1, 1).data[3] === 0) continue;
      if (h > 0.8 && y < 11) px(ctx, '#4a9a3e', x, y);
      else if (h < 0.15 || y > 13) px(ctx, '#1f4d1c', x, y);
    }
  } else {
    for (let i = 0; i < 16; i++) {
      const w = 2 + Math.floor(i * 0.75) + (i % 4 === 3 ? -2 : 0);
      px(ctx, i % 4 < 2 ? '#2a5e36' : '#1f4a2b', 8 - Math.ceil(w / 2), 1 + i, w, 1);
    }
    px(ctx, '#3f7d4c', 7, 2, 1, 10);
  }
  return c;
}

/** Brilho redondo (lanternas, vagalumes, orbes). */
export function makeGlowSprite(color: string): HTMLCanvasElement {
  const [c, ctx] = canvas(32, 32);
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return c;
}

/** Lanterna de papel flutuante 8×10. */
export function makeLanternSprite(): HTMLCanvasElement {
  const [c, ctx] = canvas(8, 10);
  px(ctx, '#7a3b12', 2, 0, 4, 1);
  px(ctx, '#ffb347', 1, 1, 6, 7);
  px(ctx, '#ffe29a', 2, 2, 4, 5);
  px(ctx, '#7a3b12', 2, 8, 4, 1);
  px(ctx, '#ff7a1a', 3, 9, 2, 1);
  return c;
}

/** Recorta um tile do atlas como canvas próprio (para texturas repetidas). */
export function tileCanvas(atlas: HTMLCanvasElement, id: number): HTMLCanvasElement {
  const [c, ctx] = canvas(TS, TS);
  ctx.drawImage(atlas, id * TS, 0, TS, TS, 0, 0, TS, TS);
  return c;
}

/**
 * Fachada de prédio: parede + janelas + porta. Retorna a cor e o mapa de brilho
 * (só os vidros acesos), usado como emissive para o bloom.
 */
export function makeFacade(atlas: HTMLCanvasElement, w: number, rows: number, doorCol: number): { color: HTMLCanvasElement; glow: HTMLCanvasElement } {
  const [c, ctx] = canvas(w * TS, rows * TS);
  const [g, gctx] = canvas(w * TS, rows * TS);
  px(gctx, '#000000', 0, 0, w * TS, rows * TS);
  for (let r = 0; r < rows; r++)
    for (let col = 0; col < w; col++) {
      const bottom = r === rows - 1;
      let id: number = TILE.WALL;
      if (bottom && col === doorCol) id = TILE.DOOR;
      else if ((col % 2 === 1 && col < w - 1) && !(bottom && Math.abs(col - doorCol) <= 1)) id = TILE.WINDOW;
      ctx.drawImage(atlas, id * TS, 0, TS, TS, col * TS, r * TS, TS, TS);
      if (id === TILE.WINDOW) px(gctx, '#ffd27a', col * TS + 5, r * TS + 4, 6, 6);
      if (id === TILE.DOOR) px(gctx, '#5a3a12', col * TS + 4, r * TS + 3, 8, 13);
    }
  return { color: c, glow: g };
}

/** Chão da vila inteiro numa textura: o que vira 3D (árvores, prédios, pedras) recebe o piso de baixo. */
export function makeGroundCanvas(atlas: HTMLCanvasElement, tiles: number[][]): HTMLCanvasElement {
  const h = tiles.length;
  const w = tiles[0]!.length;
  const [c, ctx] = canvas(w * TS, h * TS);
  const under: Record<number, number> = {
    [TILE.TREE]: TILE.GRASS, [TILE.FENCE]: TILE.GRASS, [TILE.ROCK]: TILE.GRASS, [TILE.CAVE]: TILE.PATH,
    [TILE.WALL]: TILE.PATH, [TILE.WINDOW]: TILE.PATH, [TILE.DOOR]: TILE.PATH, [TILE.ROOF_RED]: TILE.PATH,
    [TILE.ROOF_BLUE]: TILE.PATH, [TILE.ROOF_PURPLE]: TILE.PATH, [TILE.ROOF_STONE]: TILE.PATH,
    [TILE.FOUNTAIN]: TILE.PATH, [TILE.GATE]: TILE.SAND,
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const id = under[tiles[y]![x]!] ?? tiles[y]![x]!;
      ctx.drawImage(atlas, id * TS, 0, TS, TS, x * TS, y * TS, TS, TS);
    }
  return c;
}
