/**
 * Monstros dos chamados em pixel art 32×32, gerados por código (arte original do TI QUEST).
 * Cada folha tem 2 quadros lado a lado (64×32) para a animação parada.
 */
import type { MonsterArchetypeId } from '../domain/monsters';

const S = 32;
const OUTLINE = '#160d1c';

type Ctx = CanvasRenderingContext2D;

function rect(g: Ctx, c: string, x: number, y: number, w: number, h: number) {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
}

function ellipse(g: Ctx, c: string, cx: number, cy: number, rx: number, ry: number) {
  g.fillStyle = c;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1);
    }
}

function ring(g: Ctx, c: string, cx: number, cy: number, r0: number, r1: number, filter?: (angle: number) => boolean) {
  g.fillStyle = c;
  for (let y = Math.floor(cy - r1); y <= Math.ceil(cy + r1); y++)
    for (let x = Math.floor(cx - r1); x <= Math.ceil(cx + r1); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d >= r0 && d <= r1 && (!filter || filter(Math.atan2(y + 0.5 - cy, x + 0.5 - cx)))) g.fillRect(x, y, 1, 1);
    }
}

/** Contorno escuro de 1px em volta de tudo que foi desenhado (visual de sprite). */
function outline(g: Ctx) {
  const img = g.getImageData(0, 0, S, S);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < S && y < S && d[(y * S + x) * 4 + 3]! > 40;
  const marks: number[] = [];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) marks.push(x, y);
  g.fillStyle = OUTLINE;
  for (let i = 0; i < marks.length; i += 2) g.fillRect(marks[i]!, marks[i + 1]!, 1, 1);
}

type Painter = (g: Ctx, f: number) => void;

const PAINTERS: Record<MonsterArchetypeId, Painter> = {
  impressora(g, f) {
    // cauda fantasma
    for (let i = 0; i < 4; i++) rect(g, 'rgba(170,205,255,.75)', 8 + i * 4 + (f ? 1 : 0), 24, 3, 4 + ((i + f) % 2) * 2);
    // folha saindo por cima
    rect(g, '#f4f1e8', 10, 3 + f, 12, 9);
    rect(g, '#c9c3b2', 12, 5 + f, 8, 1);
    rect(g, '#c9c3b2', 12, 7 + f, 6, 1);
    // corpo
    rect(g, '#cfd3dc', 5, 11, 22, 14);
    rect(g, '#a3a9b8', 5, 21, 22, 4);
    rect(g, '#e9ecf2', 6, 12, 20, 2);
    // painel e luz
    rect(g, '#3b4252', 20, 14, 5, 3);
    rect(g, f ? '#ff5a5a' : '#ffb347', 23, 15, 1, 1);
    // olhos zangados
    rect(g, '#1d1d26', 9, 15, 4, 3);
    rect(g, '#1d1d26', 15, 15, 4, 3);
    rect(g, '#7ef0ff', 10, 16, 2, 1);
    rect(g, '#7ef0ff', 16, 16, 2, 1);
    rect(g, '#1d1d26', 8, 14, 3, 1);
    rect(g, '#1d1d26', 17, 14, 3, 1);
    // fenda e língua de papel
    rect(g, '#262a33', 8, 19, 16, 2);
    rect(g, '#f4f1e8', 12, 20, 7, 5 + f);
    rect(g, '#c9c3b2', 13, 22, 5, 1);
  },

  autenticacao(g, f) {
    const off = f ? 0.4 : 0;
    // anel do corpo com escamas alternadas
    ring(g, '#2f9d7e', 16, 17, 6, 11);
    ring(g, '#57c9a2', 16, 17, 7, 9, (a) => Math.floor((a + Math.PI + off) * 3) % 2 === 0);
    ring(g, '#1f6e59', 16, 17, 10, 11);
    // cabeça mordendo a cauda
    ellipse(g, '#2f9d7e', 24, 8, 5, 4);
    ellipse(g, '#57c9a2', 23, 7, 3, 2);
    rect(g, '#ffe14d', 25, 6, 2, 2);
    rect(g, '#1d1d26', 26, 6, 1, 2);
    rect(g, '#f4f1e8', 20, 11, 1, 2);
    rect(g, '#f4f1e8', 22, 11, 1, 2);
    rect(g, '#d14b6a', 17 - f, 10, 3, 1);
    // cadeado no centro
    ring(g, '#9aa3b5', 16, 15, 2, 3.4, (a) => a < 0);
    rect(g, '#e8c14a', 13, 15, 7, 6);
    rect(g, '#b58f2a', 13, 19, 7, 2);
    rect(g, '#3b2a10', 16, 17, 1, 2);
  },

  bug(g, f) {
    // patas
    for (let i = 0; i < 3; i++) {
      const y = 16 + i * 4;
      rect(g, '#2a2030', 4 - ((i + f) % 2), y, 4, 1);
      rect(g, '#2a2030', 24 + ((i + f) % 2), y, 4, 1);
    }
    // antenas
    rect(g, '#2a2030', 12, 3, 1, 4);
    rect(g, '#2a2030', 19, 3, 1, 4);
    rect(g, '#7ef0ff', 11 - f, 2, 2, 2);
    rect(g, '#ff5ad1', 19 + f, 2, 2, 2);
    // cabeça
    ellipse(g, '#3a2c44', 16, 9, 5, 3.5);
    rect(g, '#f4f1e8', 13, 8, 2, 2);
    rect(g, '#f4f1e8', 17, 8, 2, 2);
    rect(g, '#d12b4a', 14, 9, 1, 1);
    rect(g, '#d12b4a', 18, 9, 1, 1);
    // carapaça
    ellipse(g, '#a3243f', 16, 19, 10, 8.5);
    ellipse(g, '#d0455f', 13, 16, 4, 3);
    rect(g, '#5c1224', 16, 11, 1, 16);
    rect(g, '#2a2030', 10, 20, 3, 3);
    rect(g, '#2a2030', 20, 18, 3, 3);
    // falha de imagem (intermitente)
    if (f) {
      rect(g, 'rgba(126,240,255,.85)', 5, 13, 6, 1);
      rect(g, 'rgba(255,90,209,.85)', 22, 23, 7, 1);
    }
  },

  latencia(g, f) {
    // anel de carregamento
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lit = (i + f * 4) % 8 === 0;
      rect(g, lit ? '#e6f6ff' : '#6d86a8', Math.round(16 + Math.cos(a) * 5) - 1, Math.round(5 + Math.sin(a) * 3) - 1, 2, 2);
    }
    // manto
    for (let y = 9; y < 29; y++) {
      const w = 4 + Math.floor((y - 9) * 0.55);
      rect(g, y < 12 ? '#4d5f82' : '#38476a', 16 - w, y, w * 2, 1);
    }
    g.clearRect(7 + f, 27, 2, 2);
    g.clearRect(13 - f, 28, 2, 1);
    g.clearRect(20 + f, 27, 2, 2);
    rect(g, '#6d86a8', 10, 12, 1, 15);
    rect(g, '#6d86a8', 21, 12, 1, 15);
    // capuz e rosto
    ellipse(g, '#4d5f82', 16, 12, 6, 5);
    ellipse(g, '#0d1220', 16, 13, 4, 3.5);
    rect(g, '#7ef0ff', 13, 12, 2, 1 + f);
    rect(g, '#7ef0ff', 17, 12, 2, 1 + f);
    // mãos geladas
    rect(g, '#b8d8ff', 6, 19 + f, 3, 2);
    rect(g, '#b8d8ff', 23, 19 - f, 3, 2);
  },

  inventario(g, f) {
    const lid = f ? 6 : 8;
    // tampa aberta
    rect(g, '#6e4320', 5, lid, 22, 7);
    rect(g, '#8a5a2b', 6, lid + 1, 20, 4);
    rect(g, '#c9a24a', 5, lid + 2, 22, 1);
    // boca e dentes
    rect(g, '#2a0d12', 6, lid + 7, 20, 16 - lid);
    for (let x = 7; x < 25; x += 3) {
      rect(g, '#f4f1e8', x, lid + 7, 2, 2);
      rect(g, '#f4f1e8', x + 1, 15, 2, 2);
    }
    rect(g, '#d14b6a', 11, 14 - f, 9, 2);
    rect(g, '#ffe14d', 10, lid + 9, 2, 1);
    rect(g, '#ffe14d', 20, lid + 9, 2, 1);
    // baú
    rect(g, '#7a4a22', 5, 17, 22, 11);
    rect(g, '#8a5a2b', 6, 18, 20, 3);
    rect(g, '#8a5a2b', 6, 23, 20, 3);
    rect(g, '#c9a24a', 5, 17, 22, 1);
    rect(g, '#c9a24a', 9, 17, 2, 11);
    rect(g, '#c9a24a', 21, 17, 2, 11);
    rect(g, '#e8c14a', 14, 20, 4, 4);
    rect(g, '#3b2a10', 15, 21, 2, 2);
    // etiqueta com "?"
    rect(g, '#f4f1e8', 24, 22, 5, 5);
    rect(g, '#d12b4a', 26, 23, 1, 2);
    rect(g, '#d12b4a', 26, 26, 1, 1);
  },

  api503(g, f) {
    const b = f ? 1 : 0;
    // pernas
    rect(g, '#5d6270', 9, 21, 5, 9);
    rect(g, '#5d6270', 18, 21, 5, 9);
    rect(g, '#474b57', 8, 28, 7, 2);
    rect(g, '#474b57', 17, 28, 7, 2);
    // braços
    rect(g, '#6c7180', 2, 11 + b, 5, 12);
    rect(g, '#6c7180', 25, 11 + b, 5, 12);
    rect(g, '#5d6270', 1, 21 + b, 7, 4);
    rect(g, '#5d6270', 24, 21 + b, 7, 4);
    // tronco
    rect(g, '#7c8292', 6, 10 + b, 20, 12);
    rect(g, '#959bab', 7, 11 + b, 18, 2);
    rect(g, '#474b57', 10, 18 + b, 1, 3);
    rect(g, '#474b57', 22, 13 + b, 1, 4);
    // núcleo
    rect(g, f ? '#ffd27a' : '#ff8a3d', 13, 13 + b, 6, 5);
    rect(g, '#fff1c9', 15, 14 + b, 2, 2);
    // cabeça e visor
    rect(g, '#7c8292', 11, 3 + b, 10, 8);
    rect(g, '#959bab', 12, 4 + b, 8, 1);
    rect(g, '#2a0d12', 12, 6 + b, 8, 3);
    rect(g, '#ff3b3b', 13, 7 + b, 6, 1);
    rect(g, '#ffb3b3', 15 + f * 2, 7 + b, 1, 1);
  },

  esquecido(g, f) {
    const b = f;
    // pergaminho
    rect(g, '#e8d9a8', 8, 6 + b, 16, 20);
    rect(g, '#d4c08a', 8, 22 + b, 16, 4);
    // rolos
    rect(g, '#a8743a', 6, 4 + b, 20, 3);
    rect(g, '#a8743a', 6, 25 + b, 20, 3);
    rect(g, '#7a5226', 6, 6 + b, 20, 1);
    rect(g, '#7a5226', 6, 27 + b, 20, 1);
    // linhas de texto
    for (let i = 0; i < 4; i++) rect(g, '#b5a275', 11, 15 + b + i * 2, 10 - (i % 2) * 3, 1);
    // olhos
    rect(g, '#2a2030', 11, 9 + b, 3, 3);
    rect(g, '#2a2030', 18, 9 + b, 3, 3);
    rect(g, '#d12b4a', 12, 10 + b, 1, 1);
    rect(g, '#d12b4a', 19, 10 + b, 1, 1);
    rect(g, '#2a2030', 10, 8 + b, 3, 1);
    rect(g, '#2a2030', 19, 8 + b, 3, 1);
    // carimbo de atraso
    rect(g, '#c0303f', 18, 19 + b, 5, 5);
    rect(g, '#f4f1e8', 20, 20 + b, 1, 2);
    rect(g, '#f4f1e8', 20, 23 + b, 1, 1);
    // teia
    rect(g, 'rgba(240,240,255,.6)', 4, 2, 1, 6);
    rect(g, 'rgba(240,240,255,.6)', 2, 4, 5, 1);
  },
};

const cache = new Map<MonsterArchetypeId, HTMLCanvasElement>();

/** Folha 64×32 (2 quadros) do monstro. Devolve null se o canvas 2D não existir (ambiente de testes). */
export function makeMonsterSheet(id: MonsterArchetypeId): HTMLCanvasElement | null {
  const hit = cache.get(id);
  if (hit) return hit;
  const sheet = document.createElement('canvas');
  sheet.width = S * 2;
  sheet.height = S;
  const out = sheet.getContext('2d');
  if (!out) return null;
  for (let f = 0; f < 2; f++) {
    const frame = document.createElement('canvas');
    frame.width = frame.height = S;
    const g = frame.getContext('2d')!;
    PAINTERS[id](g, f);
    outline(g);
    out.drawImage(frame, f * S, 0);
  }
  cache.set(id, sheet);
  return sheet;
}

export const MONSTER_FRAME = S;
