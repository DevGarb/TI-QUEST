/**
 * Armas das classes em pixel art 32×32, geradas por código (arte original do TI QUEST), na pegada
 * "medieval da TI": a lâmina tem trilha de circuito, o cabo é enrolado em cabo de rede, o pomo é um
 * conector USB, o martelo é um HD, o escudo do firewall é uma muralha em chamas…
 * Cada raridade tem desenho próprio: Comum (ferro e couro), Rara (LED azul e cobre), Épica (brilho roxo e ouro).
 *
 * Quase todas as armas são desenhadas "em pé": empunhadura em `gripOf(id)`, ponta para cima. O arco é
 * desenhado de lado (pontas em cima e embaixo, barriga para a direita), porque é segurado atravessado.
 */
import type { Weapon } from '../domain/types';
import type { Rarity } from '../domain/weapons';

const S = 32;
export const OUTLINE = '#160d1c';
export const WEAPON_SIZE = S;
/** Ponto da empunhadura dentro do quadro 32×32 (armas em pé). */
export const WEAPON_GRIP = { x: 16, y: 27 } as const;

export type G = CanvasRenderingContext2D;

/* ───────────── pincéis de pixel art (usados também por combatSprites e gearArt) ───────────── */

export const px = (g: G, c: string, x: number, y: number, w = 1, h = 1) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
export function disc(g: G, c: string, cx: number, cy: number, rad: number) {
  g.fillStyle = c;
  for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) if (x * x + y * y <= rad * rad + rad * 0.6) g.fillRect(cx + x, cy + y, 1, 1);
}
/** Arco de circunferência de 1px (ângulos em graus, 0 = direita, −90 = cima). */
export function arcPx(g: G, c: string, cx: number, cy: number, rad: number, a0: number, a1: number) {
  g.fillStyle = c;
  const n = Math.max(8, Math.ceil(rad * 8));
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    g.fillRect(Math.round(cx + Math.cos(a) * rad), Math.round(cy + Math.sin(a) * rad), 1, 1);
  }
}
/** Contorno escuro de 1px em volta de tudo que foi pintado (estilo do jogo). */
export function outline(g: G, w = S, h = S) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3]! > 40;
  const marks: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) marks.push(x, y);
  g.fillStyle = OUTLINE;
  for (let i = 0; i < marks.length; i += 2) g.fillRect(marks[i]!, marks[i + 1]!, 1, 1);
}
/** Canvas novo com contexto 2D (null sem canvas, como nos testes). */
export function makeCanvas(w: number, h: number): { c: HTMLCanvasElement; g: G } | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext?.('2d') ?? null;
  return g ? { c, g } : null;
}

/** Cores de cada raridade: metal, detalhe (LED/trilha) e brilho. */
export const TIER: Record<Rarity, { metal: string; metalHi: string; metalLo: string; led: string; glow: string; trim: string }> = {
  comum: { metal: '#c9ced8', metalHi: '#f2f4f8', metalLo: '#8a92a3', led: '#c9a24a', glow: '#c9a24a', trim: '#8a6a2a' },
  rara: { metal: '#d6e2f0', metalHi: '#ffffff', metalLo: '#8aa0bd', led: '#5ab0ff', glow: '#9fd2ff', trim: '#c9a24a' },
  epica: { metal: '#e9e1fa', metalHi: '#ffffff', metalLo: '#9a86c4', led: '#c77dff', glow: '#e7c6ff', trim: '#ffd36b' },
};

const WOOD = '#6b4a2b';
const WOOD_HI = '#8a6338';
const LEATHER = '#4a2c18';

/** Cabo enrolado: couro na Comum, cabo de rede (azul e branco) na Rara, cabo dourado e roxo na Épica. */
function wrap(g: G, x: number, y: number, w: number, h: number, rarity: Rarity) {
  const [a, b] = rarity === 'comum' ? [LEATHER, '#6b4a2b'] : rarity === 'rara' ? ['#2f6fb0', '#e6eef8'] : ['#5b2d8a', '#ffd36b'];
  for (let i = 0; i < h; i++) px(g, i % 2 ? b : a, x, y + i, w, 1);
}

/** Trilha de circuito vertical com "vias" (bolinhas) a cada tantos pixels. */
function trace(g: G, x: number, y0: number, y1: number, color: string, via: string, every = 5) {
  for (let y = y0; y <= y1; y++) px(g, (y - y0) % every === 0 ? via : color, x, y);
}

type Painter = (g: G, rarity: Rarity) => void;
export type WeaponArtId = Weapon['id'] | 'escudo_firewall' | 'escudo_suporte';

const PAINTERS: Record<WeaponArtId, Painter> = {
  /** Lâmina com trilha de circuito no sulco, guarda em forma de dissipador, cabo de rede e pomo USB. */
  espada_escudo(g, r) {
    const t = TIER[r];
    px(g, t.metal, 15, 3, 3, 18);
    px(g, t.metalHi, 15, 3, 1, 18);
    px(g, t.metalLo, 17, 5, 1, 16);
    px(g, t.metal, 16, 1, 1, 2);
    if (r === 'comum') px(g, '#a8b0bf', 16, 6, 1, 13);
    else trace(g, 16, 5, 18, t.led, t.glow, 4);
    // Guarda-dissipador (aletas)
    px(g, r === 'epica' ? t.trim : r === 'rara' ? '#8aa0bd' : '#c9a24a', 11, 21, 11, 2);
    for (let x = 11; x <= 21; x += 2) px(g, r === 'epica' ? '#b8860b' : '#6b5a3a', x, 22, 1, 1);
    if (r === 'epica') {
      px(g, '#1c1c28', 15, 20, 3, 3);
      px(g, t.led, 16, 21, 1, 1);
    }
    wrap(g, 15, 23, 3, 4, r);
    // Pomo USB: metal com a fenda escura
    px(g, '#c0c6d4', 15, 27, 3, 3);
    px(g, '#3a3f4b', 16, 28, 1, 1);
  },
  /** Maça flangeada como um dissipador de calor; na Rara/Épica, tubos de cobre e núcleo aceso. */
  maca_escudo(g, r) {
    const t = TIER[r];
    px(g, WOOD, 15, 13, 2, 17);
    px(g, WOOD_HI, 15, 13, 1, 17);
    wrap(g, 15, 22, 2, 5, r);
    px(g, t.metalLo, 11, 4, 10, 9);
    px(g, t.metal, 12, 3, 8, 10);
    for (let x = 12; x <= 19; x += 2) px(g, t.metalLo, x, 4, 1, 8);
    px(g, t.metalHi, 12, 3, 8, 1);
    if (r !== 'comum') {
      px(g, '#d98b4a', 11, 6, 10, 1);
      px(g, '#d98b4a', 11, 10, 10, 1);
    }
    px(g, r === 'comum' ? '#c9a24a' : t.led, 15, 7, 2, 2);
    px(g, '#c9a24a', 14, 13, 4, 1);
    if (r === 'epica') {
      px(g, t.trim, 11, 3, 1, 10);
      px(g, t.trim, 20, 3, 1, 10);
    }
  },
  /** Martelo de HD: caixa metálica com o prato à mostra, etiqueta e LED de atividade. */
  martelo(g, r) {
    const t = TIER[r];
    px(g, WOOD, 15, 11, 2, 18);
    px(g, WOOD_HI, 15, 11, 1, 18);
    wrap(g, 15, 22, 2, 5, r);
    const body = r === 'epica' ? '#3a2f48' : r === 'rara' ? '#8a90a0' : '#5d6270';
    px(g, body, 8, 3, 16, 8);
    px(g, r === 'epica' ? '#5b4a72' : '#a5abb9', 8, 3, 16, 1);
    px(g, '#3a3f4b', 8, 10, 16, 1);
    // Prato e eixo
    disc(g, r === 'epica' ? '#d7c4ff' : '#cfd3dc', 12, 7, 2);
    px(g, '#3a3f4b', 12, 7, 1, 1);
    px(g, '#7d8799', 13, 6, 3, 1);
    // Etiqueta e LED
    px(g, '#f4ead0', 17, 4, 5, 3);
    px(g, '#9a8a66', 18, 5, 3, 1);
    px(g, t.led, 21, 8, 1, 1);
    if (r === 'epica') {
      px(g, t.trim, 8, 3, 1, 8);
      px(g, t.trim, 23, 3, 1, 8);
      px(g, t.led, 9, 9, 6, 1);
    }
  },
  /** Lança com ponta de folha e trilha, conector RJ45 transparente no encaixe e flâmula. */
  lanca(g, r) {
    const t = TIER[r];
    px(g, WOOD, 15, 9, 2, 21);
    px(g, WOOD_HI, 15, 9, 1, 21);
    if (r !== 'comum') for (let y = 12; y < 28; y += 3) px(g, r === 'rara' ? '#2f6fb0' : '#5b2d8a', 15, y, 2, 1);
    // Ponta
    px(g, t.metal, 14, 2, 4, 5);
    px(g, t.metal, 15, 0, 2, 2);
    px(g, t.metalHi, 15, 1, 1, 5);
    if (r !== 'comum') px(g, t.led, 16, 2, 1, 4);
    // Encaixe RJ45: plástico claro com pinos dourados
    px(g, '#cfe6ff', 14, 7, 4, 2);
    px(g, '#c9a24a', 14, 7, 1, 1);
    px(g, '#c9a24a', 16, 7, 1, 1);
    // Flâmula
    const flag = r === 'epica' ? '#8a3fd1' : r === 'rara' ? '#2f6fb0' : '#d12b4a';
    px(g, flag, 17, 10, 5, 2);
    px(g, flag, 17, 12, 3, 1);
    px(g, '#f4ead0', 18, 10, 1, 1);
  },
  /** Besta do caçador de bugs: luneta-lupa na coronha e virote com pena verde. */
  besta(g, r) {
    crossbowPaint(g, r, 0);
  },
  /** Arco de lado: pontas de fibra óptica e corda que brilha nas raridades altas. */
  arco_longo(g, r) {
    bowPaint(g, r, 0, true);
  },
  /** Frasco de dados: rótulo com o ícone de banco de dados (cilindro) e bolhas. */
  frascos(g, r) {
    flaskPaint(g, r, 0);
  },
  /** Livro de magia aberto: código numa página, chaves na outra e marcador em forma de cabo USB. */
  livro(g, r) {
    bookPaint(g, r, 0);
  },
  /** Cajado da automação: engrenagem de latão segurando o orbe. */
  cajado(g, r) {
    staffPaint(g, r, 0);
  },
  /** Cajado nodoso do druida das redes: galho vivo com o símbolo do Wi-Fi brotando no topo. */
  cajado_nodoso(g, r) {
    druidPaint(g, r, 0);
  },
  /** Escudo do firewall: uma muralha de tijolos em chamas (literalmente). */
  escudo_firewall(g) {
    px(g, '#a63a2a', 7, 9, 18, 10);
    for (let i = 0; i < 8; i++) px(g, '#a63a2a', 8 + i, 19 + i, 16 - i * 2, 1);
    for (let y = 11; y < 26; y += 3) px(g, '#5a1d14', 7, y, 18, 1);
    for (let y = 9, row = 0; y < 26; y += 3, row++) for (let x = 9 + (row % 2) * 2; x < 25; x += 4) px(g, '#5a1d14', x, y, 1, 2);
    // Chamas por cima da muralha
    const flame = [[8, 6], [11, 4], [14, 6], [17, 3], [20, 5], [23, 6]] as const;
    for (const [x, y] of flame) {
      px(g, '#ff6b2a', x, y, 2, 9 - y);
      px(g, '#ffd36b', x, y + 2, 1, 7 - y);
    }
    px(g, '#c9a24a', 7, 9, 18, 1);
  },
  /** Escudo do suporte: redondo, cruz vermelha e LEDs de status verdes na borda. */
  escudo_suporte(g) {
    disc(g, '#c9a24a', 16, 15, 11);
    disc(g, '#f6f0dc', 16, 15, 9);
    px(g, '#d12b4a', 15, 9, 3, 13);
    px(g, '#d12b4a', 10, 14, 13, 3);
    for (const [x, y] of [[16, 4], [26, 15], [16, 26], [6, 15], [23, 8], [9, 22]] as const) px(g, '#5bff8f', x, y);
  },
};

/* ───────── desenhos com variação (quadros de animação usam os mesmos, ver combatSprites) ───────── */

/** Arco: `draw` 0..1 puxa a corda para a esquerda; `arrow` põe a flecha encaixada. Empunhadura em (18, 16). */
export function bowPaint(g: G, r: Rarity, draw: number, relaxedString: boolean, arrow = false, vibrate = 0) {
  const t = TIER[r];
  const limb = r === 'epica' ? '#5b2d8a' : '#8a6338';
  const pts: [number, number][] = [];
  for (let y = 1; y <= 30; y++) {
    const k = (y - 15.5) / 14.5;
    const x = Math.round(12 + (1 - k * k) * 7 - draw * (1 - k * k) * 1.5);
    pts.push([x, y]);
    px(g, y < 5 || y > 26 ? (r === 'comum' ? '#cfe6ff' : '#7ef0ff') : limb, x, y, 2, 1);
  }
  px(g, LEATHER, 18, 14, 2, 4);
  if (r === 'epica') px(g, t.trim, 18, 15, 2, 1);
  // Corda: reta quando solta; em "V" quando puxada (com vibração depois de soltar)
  const string = r === 'comum' ? '#e6e6e6' : r === 'rara' ? '#bff8ff' : '#f0d6ff';
  const top = pts[1]!;
  const bot = pts[pts.length - 2]!;
  const nockX = Math.round(top[0] - draw * 9);
  if (relaxedString || draw === 0) {
    for (let y = top[1]; y <= bot[1]; y++) px(g, string, top[0] + (vibrate && y % 4 < 2 ? vibrate : 0), y);
  } else {
    for (let y = top[1]; y <= 16; y++) px(g, string, Math.round(top[0] + ((nockX - top[0]) * (y - top[1])) / (16 - top[1])), y);
    for (let y = 16; y <= bot[1]; y++) px(g, string, Math.round(nockX + ((bot[0] - nockX) * (y - 16)) / (bot[1] - 16)), y);
  }
  if (arrow) {
    const ax = draw > 0 ? nockX : top[0];
    px(g, '#e6e6e6', ax, 16, 26 - ax, 1);
    px(g, t.metalHi, 26, 15, 2, 3);
    px(g, '#9cc9ff', ax, 15, 2, 1);
    px(g, '#9cc9ff', ax, 17, 2, 1);
  }
}

/** Besta: `state` 0 = armada com virote, 1 = acabou de disparar (corda solta), 2 = recarregando. */
export function crossbowPaint(g: G, r: Rarity, state: 0 | 1 | 2) {
  const t = TIER[r];
  px(g, WOOD, 15, 8, 3, 20);
  px(g, WOOD_HI, 15, 8, 1, 20);
  const prod = r === 'epica' ? '#5b2d8a' : r === 'rara' ? '#8aa0bd' : '#5d6270';
  const flex = state === 1 ? 0 : 1;
  px(g, prod, 6, 10, 21, 2);
  px(g, prod, 5, 11 + flex, 2, 2);
  px(g, prod, 26, 11 + flex, 2, 2);
  // Corda: puxada até a trava (armada), reta junto do arco (disparada) ou no meio (recarregando)
  const nut = state === 0 ? 15 : state === 2 ? 13 : 12;
  for (let x = 7; x <= 25; x++) {
    const k = 1 - Math.abs(x - 16) / 9;
    px(g, r === 'comum' ? '#e6e6e6' : t.glow, x, Math.round(12 + flex + (nut - 12 - flex) * k), 1, 1);
  }
  if (state === 0) {
    px(g, t.metalHi, 16, 3, 1, 10);
    px(g, '#c6ff5e', 15, 10, 3, 2);
    px(g, t.metal, 15, 2, 3, 2);
  }
  // Lupa e LED
  arcPx(g, '#c9a24a', 20, 18, 2, 0, 360);
  px(g, '#cfe6ff', 20, 18, 1, 1);
  px(g, state === 1 ? '#ffffff' : t.led, 16, 24, 1, 1);
}

/** Frasco: `fizz` 0..2 aumenta a espuma que sobe do gargalo. */
export function flaskPaint(g: G, r: Rarity, fizz: number) {
  const liquid = r === 'epica' ? '#c77dff' : r === 'rara' ? '#5ab0ff' : '#3fd0c9';
  const deep = r === 'epica' ? '#7d3fbf' : r === 'rara' ? '#2f6fb0' : '#1f8f89';
  px(g, '#9a6a36', 14, 11, 4, 2);
  px(g, '#cfe6ff', 15, 13, 2, 3);
  disc(g, '#dfeefa', 16, 21, 5);
  disc(g, liquid, 16, 22, 4);
  px(g, '#dfeefa', 12, 18, 9, 2);
  px(g, '#ffffff', 13, 19, 1, 2);
  // Rótulo com o cilindro do banco de dados
  px(g, '#f4ead0', 14, 21, 5, 4);
  px(g, deep, 15, 22, 3, 1);
  px(g, deep, 15, 24, 3, 1);
  px(g, deep, 15, 22, 1, 3);
  px(g, deep, 17, 22, 1, 3);
  for (let i = 0; i < fizz * 2; i++) px(g, i % 2 ? '#ffffff' : liquid, 15 + (i % 3) - 1, 10 - i * 2, 2, 2);
  if (r === 'epica') px(g, '#ffd36b', 14, 11, 4, 1);
}

/** Livro aberto: `page` 0..3 vira a página da direita para a esquerda. */
export function bookPaint(g: G, r: Rarity, page: number) {
  const t = TIER[r];
  const cover = r === 'epica' ? '#3a1648' : r === 'rara' ? '#1f3a6b' : '#4a1f5c';
  px(g, cover, 6, 10, 20, 15);
  px(g, '#f4ead0', 7, 11, 8, 12);
  px(g, '#e8dcb8', 17, 11, 8, 12);
  px(g, '#3a1648', 15, 10, 2, 15);
  // Página esquerda: "</>"; direita: "{ }" e linhas de código
  const ink = r === 'comum' ? '#6b5a3a' : t.led;
  px(g, ink, 8, 14, 1, 1); px(g, ink, 9, 13, 1, 1); px(g, ink, 9, 15, 1, 1);
  px(g, ink, 11, 13, 1, 3);
  px(g, ink, 13, 14, 1, 1); px(g, ink, 12, 13, 1, 1); px(g, ink, 12, 15, 1, 1);
  for (let i = 0; i < 3; i++) px(g, '#9a8a66', 8, 18 + i * 2, 6 - (i % 2) * 2, 1);
  px(g, ink, 18, 13, 1, 4); px(g, ink, 23, 13, 1, 4);
  px(g, '#9a8a66', 20, 14, 2, 1); px(g, '#9a8a66', 20, 16, 2, 1);
  for (let i = 0; i < 2; i++) px(g, '#9a8a66', 18, 19 + i * 2, 5 + i, 1);
  // Página virando
  if (page === 1) px(g, '#fffaf0', 18, 9, 6, 13);
  if (page === 2) px(g, '#fffaf0', 15, 6, 2, 17);
  if (page === 3) px(g, '#fffaf0', 9, 9, 6, 13);
  px(g, t.trim, 6, 24, 20, 2);
  px(g, t.trim, 6, 9, 20, 1);
  // Marcador: cabo USB pendurado
  px(g, '#3a3f4b', 20, 26, 1, 3);
  px(g, '#c0c6d4', 19, 29, 3, 2);
  if (r !== 'comum') {
    px(g, t.led, 13, 4, 2, 2);
    px(g, t.glow, 18, 5, 2, 2);
    px(g, '#bff8ff', 16, 2, 1, 2);
  }
  if (r === 'epica') for (const [x, y] of [[6, 10], [25, 10], [6, 23], [25, 23]] as const) px(g, '#ffd36b', x, y);
}

/** Cajado da automação: `charge` 0..2 acende o orbe dentro da engrenagem. */
export function staffPaint(g: G, r: Rarity, charge: number) {
  const t = TIER[r];
  px(g, WOOD, 15, 10, 2, 19);
  px(g, WOOD_HI, 15, 10, 1, 19);
  wrap(g, 15, 21, 2, 5, r);
  // Engrenagem de latão
  const brass = r === 'epica' ? '#ffd36b' : '#c9a24a';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    px(g, brass, Math.round(16 + Math.cos(a) * 5) - 1, Math.round(6 + Math.sin(a) * 5) - 1, 2, 2);
  }
  arcPx(g, brass, 16, 6, 4, 0, 360);
  const orb = r === 'comum' ? '#b066ff' : t.led;
  disc(g, orb, 16, 6, 2 + (charge >= 2 ? 1 : 0));
  px(g, charge ? '#ffffff' : '#f0d6ff', 15, 5, 2, 1 + charge);
  px(g, brass, 14, 10, 4, 1);
}

/** Cajado nodoso: `charge` 0..2 acende mais ondas do Wi-Fi no topo. */
export function druidPaint(g: G, r: Rarity, charge: number) {
  const bark = '#5a3b20';
  px(g, bark, 15, 11, 2, 18);
  px(g, bark, 14, 16, 1, 2);
  px(g, bark, 17, 21, 1, 2);
  px(g, bark, 13, 8, 2, 4);
  px(g, bark, 17, 7, 2, 5);
  if (r !== 'comum') for (let y = 13; y < 27; y += 4) px(g, r === 'rara' ? '#2f6fb0' : '#8a3fd1', 15, y, 2, 1);
  // Folhas
  px(g, '#56e08a', 10, 10, 3, 2);
  px(g, '#3fae6a', 19, 12, 3, 2);
  px(g, '#56e08a', 12, 22, 2, 1);
  // Símbolo do Wi-Fi: ponto e ondas
  const wifi = r === 'epica' ? '#c6ff5e' : '#56e08a';
  const waves = Math.min(3, (r === 'comum' ? 1 : r === 'rara' ? 2 : 3) + charge);
  px(g, '#d6ffe6', 16, 8, 1, 1);
  for (let i = 1; i <= waves; i++) arcPx(g, i <= waves - charge ? wifi : '#ffffff', 16, 9, i * 2, -135, -45);
}

const cache = new Map<string, HTMLCanvasElement | null>();

/** Sprite 32×32 da arma na raridade pedida (ou null sem canvas 2D, como nos testes). */
export function weaponSprite(id: WeaponArtId, rarity: Rarity = 'comum'): HTMLCanvasElement | null {
  const key = `${id}:${rarity}`;
  if (cache.has(key)) return cache.get(key)!;
  const m = makeCanvas(S, S);
  if (!m) {
    cache.set(key, null);
    return null;
  }
  PAINTERS[id](m.g, rarity);
  outline(m.g);
  cache.set(key, m.c);
  return m.c;
}

/** Onde a mão segura cada arma, no quadro 32×32. */
export function gripOf(id: WeaponArtId): { x: number; y: number } {
  if (id === 'arco_longo') return { x: 18, y: 16 };
  if (id === 'frascos') return { x: 16, y: 22 };
  return WEAPON_GRIP;
}

/** Escudo da mão livre, para as classes que usam. */
export function shieldOf(weapon: Weapon['id']): WeaponArtId | null {
  if (weapon === 'espada_escudo') return 'escudo_firewall';
  if (weapon === 'maca_escudo') return 'escudo_suporte';
  return null;
}
