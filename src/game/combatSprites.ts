/**
 * Folhas de sprites das animações de combate, em pixel art gerada por código (arte original do TI QUEST).
 *
 * - Quadros das armas: arco puxando a corda, besta disparando e recarregando, livro folheando,
 *   cajados acendendo, frasco borbulhando.
 * - Rastros dos golpes: arco da espada/maça, varrida pesada do martelo, estocada da lança.
 * - Impactos: faíscas, pancada, rachadura no chão, fumaça, glifos de código, folhas, clarão do orbe.
 * - Poções na mão e bolhas ao beber.
 *
 * Tudo em cache. Sem canvas 2D (testes), as funções devolvem null e o jogo segue sem desenhar.
 */
import type { ItemId } from '../domain/items';
import type { WeaponId } from '../domain/types';
import type { Rarity } from '../domain/weapons';
import { bookPaint, bowPaint, crossbowPaint, disc, druidPaint, flaskPaint, makeCanvas, outline, px, staffPaint, weaponSprite, type G } from './weaponArt';

export type Sheet = { c: HTMLCanvasElement; fw: number; fh: number; n: number };

const sheets = new Map<string, Sheet | null>();

function build(key: string, fw: number, fh: number, n: number, paint: (g: G, i: number) => void, withOutline = false): Sheet | null {
  if (sheets.has(key)) return sheets.get(key)!;
  const sheet = makeCanvas(fw * n, fh);
  const frame = makeCanvas(fw, fh);
  if (!sheet || !frame) {
    sheets.set(key, null);
    return null;
  }
  for (let i = 0; i < n; i++) {
    frame.g.clearRect(0, 0, fw, fh);
    paint(frame.g, i);
    if (withOutline) outline(frame.g, fw, fh);
    sheet.g.drawImage(frame.c, i * fw, 0);
  }
  const out = { c: sheet.c, fw, fh, n };
  sheets.set(key, out);
  return out;
}

/** Semente fixa: os efeitos têm sempre o mesmo desenho (pixel art "de verdade", não ruído). */
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/* ───────────────────────── quadros das armas ───────────────────────── */

/** Quantos quadros cada arma tem na própria folha (1 = sprite parado). */
export const WEAPON_FRAMES: Record<WeaponId, number> = {
  espada_escudo: 1, maca_escudo: 1, martelo: 1, lanca: 1,
  arco_longo: 7, besta: 3, livro: 4, frascos: 3, cajado: 3, cajado_nodoso: 3,
};

/**
 * Folha de quadros 32×32 da arma. Ordem dos quadros:
 * - arco: 0–3 puxando (com flecha), 4–5 corda vibrando depois de soltar, 6 corda parada;
 * - besta: 0 armada, 1 disparou, 2 recarregando;
 * - livro: 0 aberto, 1–3 página virando;
 * - frascos: 0–2 espuma subindo;
 * - cajados: 0–2 orbe/ondas acendendo (o 2 é o clarão do disparo).
 */
export function weaponFrames(id: WeaponId, rarity: Rarity): Sheet | null {
  const n = WEAPON_FRAMES[id];
  return build(`w:${id}:${rarity}`, 32, 32, n, (g, i) => {
    switch (id) {
      case 'arco_longo':
        if (i <= 3) bowPaint(g, rarity, i / 3, false, true);
        else if (i <= 5) bowPaint(g, rarity, 0, true, false, i === 4 ? 1 : -1);
        else bowPaint(g, rarity, 0, true);
        break;
      case 'besta':
        crossbowPaint(g, rarity, i as 0 | 1 | 2);
        break;
      case 'livro':
        bookPaint(g, rarity, i);
        break;
      case 'frascos':
        flaskPaint(g, rarity, i);
        break;
      case 'cajado':
        staffPaint(g, rarity, i);
        break;
      case 'cajado_nodoso':
        druidPaint(g, rarity, i);
        break;
      default: {
        const spr = weaponSprite(id, rarity);
        if (spr) g.drawImage(spr, 0, 0);
      }
    }
  }, n > 1);
}

/* ───────────────────────── rastros dos golpes ───────────────────────── */

/**
 * Rastro em meia-lua (64×64, centro no meio, 0° = direção do golpe). 5 quadros: a lâmina passa, o
 * rastro fica cheio e some pela ponta. `heavy` = varrida grossa do martelo, com poeira.
 */
export function slashSheet(color: string, heavy = false): Sheet | null {
  const R = heavy ? 25 : 27;
  const maxW = heavy ? 10 : 7;
  const a0 = -105;
  const a1 = 105;
  return build(`slash:${color}:${heavy ? 1 : 0}`, 64, 64, 5, (g, i) => {
    // Até onde a lâmina já passou e até onde o rastro já sumiu (em fração do arco)
    const head = [0.35, 0.75, 1, 1, 1][i]!;
    const tail = [0, 0, 0.15, 0.5, 0.8][i]!;
    const thin = [0.8, 1, 1, 0.75, 0.45][i]!;
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        const dx = x - 31.5;
        const dy = y - 31.5;
        const r = Math.hypot(dx, dy);
        const a = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (a < a0 || a > a1) continue;
        const f = (a - a0) / (a1 - a0);
        if (f > head || f < tail) continue;
        const w = maxW * thin * Math.sin(Math.PI * Math.min(1, (f - tail) / Math.max(0.01, head - tail)));
        if (r > R || r < R - w) continue;
        const edge = R - r;
        g.fillStyle = edge < 1.5 ? '#ffffff' : edge < w * 0.55 ? color : heavy ? '#a89c8a' : `${color}99`;
        g.fillRect(x, y, 1, 1);
      }
    if (heavy && i >= 2) {
      const rnd = rng(11 + i);
      for (let k = 0; k < 10; k++) {
        const a = ((a0 + rnd() * (a1 - a0)) * Math.PI) / 180;
        const d = R - 4 + rnd() * 8 + i * 2;
        px(g, rnd() < 0.5 ? '#c9bfae' : '#7d7466', Math.round(31 + Math.cos(a) * d), Math.round(31 + Math.sin(a) * d), 2, 2);
      }
    }
  });
}

/** Estocada (64×16, aponta para a direita): linhas de velocidade e brilho na ponta. 3 quadros. */
export function thrustSheet(color: string): Sheet | null {
  return build(`thrust:${color}`, 64, 16, 3, (g, i) => {
    const len = [44, 60, 60][i]!;
    const start = [16, 2, 24][i]!;
    for (let x = start; x < len; x++) {
      const k = (x - start) / Math.max(1, len - start);
      px(g, '#ffffff', x, 7, 1, 2);
      if (k > 0.25) px(g, color, x, 5, 1, 1);
      if (k > 0.25) px(g, color, x, 10, 1, 1);
      if (k > 0.55 && x % 3 !== 0) px(g, `${color}88`, x, 3, 1, 1);
      if (k > 0.55 && x % 3 !== 1) px(g, `${color}88`, x, 12, 1, 1);
    }
    if (i < 2) {
      px(g, '#ffffff', len - 2, 4, 2, 8);
      px(g, color, len, 6, 2, 4);
    }
  });
}

/* ───────────────────────── impactos ───────────────────────── */

/** Faíscas de metal (32×32, 4 quadros): raios que saem do centro e somem pela ponta. */
export function sparkSheet(color: string): Sheet | null {
  return build(`spark:${color}`, 32, 32, 4, (g, i) => {
    const L = [5, 10, 13, 14][i]!;
    const from = [0, 2, 7, 11][i]!;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + (k % 2) * 0.2;
      const len = k % 2 ? L * 0.65 : L;
      for (let d = from; d <= len; d++) px(g, d > len - 3 ? color : '#ffffff', Math.round(16 + Math.cos(a) * d), Math.round(16 + Math.sin(a) * d), 1, 1);
    }
    if (i === 0) disc(g, '#ffffff', 16, 16, 3);
    if (i === 1) disc(g, color, 16, 16, 2);
  });
}

/** Pancada de maça (32×32, 4 quadros): estrela grossa e anel que se abre. */
export function bonkSheet(color: string): Sheet | null {
  return build(`bonk:${color}`, 32, 32, 4, (g, i) => {
    const s = [6, 10, 12, 12][i]!;
    if (i < 3) {
      const c = i === 0 ? '#ffffff' : color;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (let d = 0; d < s; d++) px(g, c, 16 + dx * d - (dy ? 1 : 0), 16 + dy * d - (dx ? 1 : 0), dx ? 1 : 3, dy ? 1 : 3);
      disc(g, '#ffffff', 16, 16, i === 0 ? 4 : 2);
    }
    const rr = [4, 8, 12, 14][i]!;
    for (let k = 0; k < 24; k++) {
      if (i === 3 && k % 2) continue;
      const a = (k / 24) * Math.PI * 2;
      px(g, i === 3 ? `${color}88` : '#ffd36b', Math.round(16 + Math.cos(a) * rr), Math.round(16 + Math.sin(a) * rr), 1, 1);
    }
  });
}

/** Rachadura no chão do martelo (64×32 visto de cima, achatado; 5 quadros): rachas, poeira e pedrinhas. */
export function crackSheet(): Sheet | null {
  const rnd = rng(503);
  const rays = Array.from({ length: 7 }, (_, k) => {
    const a = (k / 7) * Math.PI * 2 + rnd() * 0.5;
    const pts: [number, number][] = [];
    let x = 32;
    let y = 16;
    let ang = a;
    for (let s = 0; s < 6; s++) {
      ang += (rnd() - 0.5) * 0.8;
      x += Math.cos(ang) * 4;
      y += Math.sin(ang) * 2;
      pts.push([Math.round(x), Math.round(y)]);
    }
    return pts;
  });
  const debris = Array.from({ length: 12 }, () => ({ a: rnd() * Math.PI * 2, v: 6 + rnd() * 14, up: 3 + rnd() * 6 }));
  return build('crack', 64, 32, 5, (g, i) => {
    const grow = [3, 5, 6, 6, 6][i]!;
    const alpha = [1, 1, 1, 0.7, 0.4][i]!;
    g.globalAlpha = alpha;
    for (const pts of rays)
      for (let s = 0; s < grow; s++) {
        const [x, y] = pts[s]!;
        px(g, '#1d1611', x, y, 2, 1);
        px(g, '#5a4a3a', x, y + 1, 2, 1);
      }
    // Poeira: anéis achatados que se abrem
    const dr = [6, 12, 18, 24, 28][i]!;
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * Math.PI * 2;
      const x = Math.round(32 + Math.cos(a) * dr);
      const y = Math.round(16 + Math.sin(a) * dr * 0.42);
      if ((k + i) % 3 !== 0) px(g, i < 3 ? '#c9bfae' : '#8f8676', x, y, 2, 2);
    }
    // Pedrinhas subindo e caindo
    if (i < 4)
      for (const d of debris) {
        const t = (i + 1) / 4;
        const x = Math.round(32 + Math.cos(d.a) * d.v * t);
        const y = Math.round(16 + Math.sin(d.a) * d.v * t * 0.42 - d.up * Math.sin(t * Math.PI));
        px(g, '#7d7466', x, y, 2, 2);
      }
    g.globalAlpha = 1;
  });
}

/** Fumacinha da besta (16×16, 3 quadros). */
export function puffSheet(): Sheet | null {
  return build('puff', 16, 16, 3, (g, i) => {
    const c = ['#ffffff', '#d8d8d8', '#9a9a9a'][i]!;
    disc(g, c, 8, 8, 2 + i);
    if (i > 0) disc(g, '#f0f0f0', 6 + i, 6, 1);
  });
}

/** Glifo de 3×5 px para os efeitos de código. */
const GLYPHS: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '<': ['001', '010', '100', '010', '001'],
  '>': ['100', '010', '001', '010', '100'],
  '{': ['011', '010', '110', '010', '011'],
  '}': ['110', '010', '011', '010', '110'],
};
function glyph(g: G, ch: string, x: number, y: number, c: string) {
  const rows = GLYPHS[ch] ?? GLYPHS['0']!;
  rows.forEach((row, j) => [...row].forEach((b, k) => b === '1' && px(g, c, x + k, y + j)));
}

/** Glifos de código subindo do livro (32×32, 4 quadros). */
export function glyphSheet(color: string): Sheet | null {
  const chars = ['0', '1', '<', '>', '{', '}'];
  return build(`glyph:${color}`, 32, 32, 4, (g, i) => {
    for (let k = 0; k < 6; k++) {
      const x = 3 + ((k * 5) % 26);
      const y = 22 - i * 5 - (k % 3) * 3;
      if (y < 0) continue;
      glyph(g, chars[k]!, x, y, i >= 3 && k % 2 ? `${color}66` : k % 2 ? '#ffffff' : color);
    }
  });
}

/** Folhas voando do cajado nodoso (32×32, 4 quadros). */
export function leafSheet(): Sheet | null {
  const rnd = rng(71);
  const leaves = Array.from({ length: 11 }, () => ({ a: rnd() * Math.PI * 2, v: 5 + rnd() * 9, c: rnd() < 0.5 ? '#56e08a' : '#3fae6a', spin: rnd() < 0.5 }));
  return build('leaves', 32, 32, 4, (g, i) => {
    for (const l of leaves) {
      const d = l.v * ((i + 1) / 4) + 2;
      const x = Math.round(16 + Math.cos(l.a) * d);
      const y = Math.round(16 + Math.sin(l.a) * d + i);
      // Folha de 3×2 que gira (deitada/em pé) e uma nervura clara
      const flat = (i % 2 === 0) !== l.spin;
      px(g, '#1d3b24', x - 1, y - 1, flat ? 5 : 4, flat ? 4 : 5);
      px(g, l.c, x, y, flat ? 3 : 2, flat ? 2 : 3);
      px(g, '#d6ffe6', x, y, 1, 1);
    }
  });
}

/** Clarão do orbe do cajado (32×32, 3 quadros): cruz de luz e anel. */
export function flareSheet(color: string): Sheet | null {
  return build(`flare:${color}`, 32, 32, 3, (g, i) => {
    const L = [8, 13, 10][i]!;
    if (i < 2) {
      px(g, '#ffffff', 16 - L, 15, L * 2, 2);
      px(g, '#ffffff', 15, 16 - L, 2, L * 2);
      disc(g, color, 16, 16, 3 - i);
      disc(g, '#ffffff', 16, 16, 1);
    }
    const rr = [5, 9, 13][i]!;
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      if (i === 2 && k % 2) continue;
      px(g, color, Math.round(16 + Math.cos(a) * rr), Math.round(16 + Math.sin(a) * rr), 1, 1);
    }
  });
}

/* ───────────────────────── poções ───────────────────────── */

/** Frasco 16×16 de cada poção: Vida (redonda), Mana (alta) e Elixir do Sysadmin (âmbar com terminal). */
export function potionSprite(id: ItemId): HTMLCanvasElement | null {
  const s = build(`potion:${id}`, 16, 16, 1, (g) => {
    if (id === 'pocao_vida') {
      px(g, '#9a6a36', 6, 1, 4, 2);
      px(g, '#dfeefa', 7, 3, 2, 2);
      disc(g, '#dfeefa', 8, 10, 5);
      disc(g, '#ff5a6e', 8, 11, 4);
      px(g, '#ffd0d6', 6, 8, 1, 1);
      px(g, '#ffd0d6', 9, 8, 1, 1);
      px(g, '#ffd0d6', 6, 9, 4, 1);
      px(g, '#ffd0d6', 7, 10, 2, 1);
    } else if (id === 'pocao_mana') {
      px(g, '#9a6a36', 6, 0, 4, 2);
      px(g, '#dfeefa', 7, 2, 2, 3);
      px(g, '#dfeefa', 5, 5, 6, 10);
      px(g, '#5a9bff', 6, 7, 4, 7);
      px(g, '#ffffff', 7, 9, 2, 1);
      px(g, '#ffffff', 7, 8, 1, 3);
    } else {
      px(g, '#c9a24a', 5, 0, 6, 2);
      px(g, '#dfeefa', 7, 2, 2, 2);
      px(g, '#c9a24a', 4, 4, 8, 1);
      px(g, '#ffd36b', 4, 5, 8, 10);
      px(g, '#1c1c28', 5, 8, 6, 4);
      px(g, '#5bff8f', 6, 9, 1, 1);
      px(g, '#5bff8f', 7, 10, 1, 1);
      px(g, '#5bff8f', 6, 11, 1, 1);
      px(g, '#5bff8f', 8, 11, 2, 1);
    }
  }, true);
  return s?.c ?? null;
}

/** Bolhas da poção subindo em volta do herói (16×24, 4 quadros). */
export function bubbleSheet(color: string): Sheet | null {
  return build(`bubbles:${color}`, 16, 24, 4, (g, i) => {
    for (let k = 0; k < 5; k++) {
      const y = 20 - ((i * 5 + k * 7) % 22);
      const x = 2 + ((k * 5) % 12);
      if (k % 2) px(g, '#ffffff', x, y, 2, 2);
      else {
        px(g, color, x, y, 3, 3);
        px(g, '#ffffff', x, y, 1, 1);
      }
    }
  });
}
