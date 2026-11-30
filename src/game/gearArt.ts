/**
 * Ícones 32×32 dos equipamentos (elmo, armadura, amuleto, anel), em pixel art gerada por código,
 * na pegada "medieval da TI" (ver domain/gear.ts).
 */
import type { GearId } from '../domain/gear';
import { arcPx, disc, makeCanvas, outline, px, type G } from './weaponArt';

const IRON = '#9aa3b5';
const IRON_HI = '#dfe6f0';
const IRON_LO = '#5d6270';
const GOLD = '#ffd36b';
const GOLD_LO = '#c9a24a';
const LEATHER = '#6b4a2b';
const LEATHER_LO = '#4a2c18';

/** Tronco de armadura (gibão, cota, couraça): ombros, cintura e cava do pescoço. */
function torso(g: G, fill: string) {
  px(g, fill, 8, 7, 16, 19);
  px(g, fill, 4, 7, 4, 7);
  px(g, fill, 24, 7, 4, 7);
  px(g, fill, 10, 26, 12, 2);
  g.clearRect(13, 7, 6, 3);
}

const PAINTERS: Record<GearId, (g: G) => void> = {
  capuz_plantao(g) {
    disc(g, LEATHER, 16, 13, 9);
    px(g, LEATHER, 8, 13, 16, 13);
    px(g, LEATHER_LO, 9, 24, 14, 3);
    disc(g, '#1d1611', 16, 15, 5);
    px(g, '#1d1611', 11, 15, 11, 5);
    px(g, '#8a6338', 9, 6, 3, 2);
    // Bolso com o celular de sobreaviso (tela acesa)
    px(g, '#2a2a33', 20, 20, 4, 6);
    px(g, '#5bff8f', 21, 21, 2, 3);
  },
  elmo_headset(g) {
    disc(g, IRON, 16, 14, 9);
    px(g, IRON, 7, 14, 18, 10);
    px(g, IRON_HI, 11, 6, 6, 2);
    px(g, '#1d1611', 10, 15, 12, 2);
    px(g, '#1d1611', 15, 17, 2, 5);
    // Fone (concha) e microfone
    disc(g, '#2a2a33', 7, 16, 3);
    px(g, '#5ab0ff', 6, 16, 2, 1);
    px(g, '#2a2a33', 8, 19, 1, 5);
    px(g, '#2a2a33', 9, 24, 6, 1);
    px(g, '#d12b4a', 15, 23, 2, 2);
    px(g, GOLD_LO, 7, 23, 18, 1);
  },
  coroa_sysadmin(g) {
    px(g, GOLD, 6, 16, 20, 8);
    px(g, GOLD_LO, 6, 22, 20, 2);
    for (const x of [6, 14, 22]) {
      px(g, GOLD, x, 10, 4, 6);
      px(g, GOLD, x + 1, 7, 2, 3);
    }
    // Pedras = LEDs de status, tudo verde
    for (const x of [7, 15, 23]) {
      px(g, '#1d1611', x, 11, 2, 2);
      px(g, '#5bff8f', x, 11, 1, 1);
    }
    // Faixa com o prompt ">_"
    px(g, '#1c1c28', 11, 18, 10, 3);
    px(g, '#5bff8f', 12, 18, 1, 1);
    px(g, '#5bff8f', 13, 19, 1, 1);
    px(g, '#5bff8f', 12, 20, 1, 1);
    px(g, '#5bff8f', 15, 20, 3, 1);
  },
  gibao_cabo(g) {
    torso(g, '#2f6fb0');
    // Trança de cabo azul e branco
    for (let y = 8; y < 28; y++) for (let x = 4; x < 28; x++) if ((x + y) % 4 === 0) px(g, '#e6eef8', x, y);
    g.clearRect(13, 7, 6, 3);
    g.clearRect(0, 14, 8, 18);
    g.clearRect(24, 14, 8, 18);
    px(g, LEATHER, 8, 18, 16, 2);
    px(g, GOLD_LO, 15, 18, 2, 2);
  },
  cota_rj45(g) {
    torso(g, IRON_LO);
    // Malha: cada anel é um conector transparente com pinos dourados
    for (let y = 8; y < 27; y += 3)
      for (let x = 5 + ((y / 3) % 2); x < 27; x += 3) {
        px(g, '#cfe6ff', x, y, 2, 2);
        px(g, GOLD_LO, x, y, 1, 1);
      }
    g.clearRect(13, 7, 6, 3);
    g.clearRect(0, 14, 8, 18);
    g.clearRect(24, 14, 8, 18);
    px(g, '#5ab0ff', 15, 12, 2, 1);
  },
  couraca_rack(g) {
    torso(g, '#3a2f48');
    // Unidades de rack, furos de parafuso e trilhas de circuito acesas
    for (let y = 10; y < 26; y += 4) px(g, '#5b4a72', 8, y, 16, 1);
    for (let y = 9; y < 26; y += 4) {
      px(g, '#1c1c28', 9, y, 1, 1);
      px(g, '#1c1c28', 22, y, 1, 1);
    }
    px(g, '#c77dff', 12, 11, 1, 12);
    px(g, '#c77dff', 12, 22, 7, 1);
    px(g, '#c77dff', 19, 14, 1, 9);
    px(g, '#e7c6ff', 12, 11, 1, 1);
    px(g, '#e7c6ff', 19, 14, 1, 1);
    px(g, GOLD, 4, 7, 4, 1);
    px(g, GOLD, 24, 7, 4, 1);
    px(g, '#5bff8f', 20, 24, 1, 1);
  },
  amuleto_pendrive(g) {
    for (let i = 0; i < 9; i++) {
      px(g, LEATHER, 7 + i, 3 + i, 1, 1);
      px(g, LEATHER, 24 - i, 3 + i, 1, 1);
    }
    px(g, '#2f6fb0', 12, 13, 8, 12);
    px(g, '#5ab0ff', 13, 14, 2, 10);
    px(g, '#c0c6d4', 13, 25, 6, 4);
    px(g, '#3a3f4b', 14, 26, 1, 1);
    px(g, '#3a3f4b', 17, 26, 1, 1);
    px(g, '#5bff8f', 17, 15, 1, 1);
  },
  talisma_cadeado(g) {
    for (let i = 0; i < 8; i++) {
      px(g, LEATHER, 7 + i, 2 + i, 1, 1);
      px(g, LEATHER, 24 - i, 2 + i, 1, 1);
    }
    arcPx(g, IRON, 16, 15, 4, 180, 360);
    arcPx(g, IRON_HI, 16, 15, 3, 190, 350);
    px(g, '#b87333', 10, 15, 12, 11);
    px(g, '#d98b4a', 10, 15, 12, 2);
    disc(g, '#1d1611', 16, 19, 1);
    px(g, '#1d1611', 16, 20, 1, 3);
    px(g, '#5ab0ff', 20, 24, 1, 1);
  },
  relicario_backup(g) {
    for (let i = 0; i < 7; i++) {
      px(g, GOLD_LO, 8 + i, 2 + i, 1, 1);
      px(g, GOLD_LO, 23 - i, 2 + i, 1, 1);
    }
    disc(g, GOLD, 16, 18, 9);
    disc(g, '#1c1c28', 16, 18, 7);
    // Fita de backup: dois carretéis e a fita entre eles
    disc(g, '#c0c6d4', 12, 18, 2);
    disc(g, '#c0c6d4', 20, 18, 2);
    px(g, '#1c1c28', 12, 18, 1, 1);
    px(g, '#1c1c28', 20, 18, 1, 1);
    px(g, '#7a5a10', 12, 21, 9, 1);
    px(g, '#c77dff', 15, 12, 2, 1);
    px(g, '#e7c6ff', 16, 10, 1, 1);
  },
  anel_cobre(g) {
    for (let k = 0; k < 3; k++) arcPx(g, k === 1 ? '#f0a060' : '#b87333', 16, 18 - k, 8, 0, 360);
    px(g, '#d98b4a', 22, 10, 3, 2);
    px(g, '#d98b4a', 24, 8, 2, 2);
  },
  anel_token(g) {
    for (let k = 0; k < 2; k++) arcPx(g, k ? IRON_HI : IRON, 16, 20, 8 - k, 0, 360);
    px(g, IRON_LO, 10, 6, 12, 8);
    px(g, '#1c1c28', 11, 7, 10, 6);
    // "42" em verde no visor do token
    for (const [x, y] of [[12, 8], [12, 9], [13, 10], [14, 8], [14, 9], [14, 10], [14, 11], [16, 8], [17, 8], [17, 9], [16, 10], [16, 11], [17, 11]] as const) px(g, '#5bff8f', x, y);
  },
  sinete_root(g) {
    for (let k = 0; k < 2; k++) arcPx(g, k ? GOLD : GOLD_LO, 16, 20, 8 - k, 0, 360);
    disc(g, GOLD, 16, 10, 6);
    disc(g, '#5b2d8a', 16, 10, 4);
    // "#": o prompt de quem é root
    px(g, '#e7c6ff', 14, 8, 1, 5);
    px(g, '#e7c6ff', 17, 8, 1, 5);
    px(g, '#e7c6ff', 13, 9, 6, 1);
    px(g, '#e7c6ff', 13, 11, 6, 1);
  },
};

const cache = new Map<GearId, HTMLCanvasElement | null>();

/** Ícone 32×32 do equipamento (ou null sem canvas 2D, como nos testes). */
export function gearSprite(id: GearId): HTMLCanvasElement | null {
  if (cache.has(id)) return cache.get(id)!;
  const m = makeCanvas(32, 32);
  if (!m) {
    cache.set(id, null);
    return null;
  }
  PAINTERS[id](m.g);
  outline(m.g);
  cache.set(id, m.c);
  return m.c;
}
