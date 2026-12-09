/**
 * Monta a folha de sprites de um herói no navegador, a partir das camadas LPC
 * (src/assets/lpc) e da aparência escolhida. Resultado em cache por aparência.
 */
import { appearanceKey, recolorPixels, resolveLayers, type Appearance } from '../domain/appearance';
import palettes from '../assets/lpc/palettes.json';

export const LPC_FRAME = 64;
export const LPC_COLS = 13;
export const LPC_ROWS = 21;
export const LPC_W = LPC_COLS * LPC_FRAME;
export const LPC_H = LPC_ROWS * LPC_FRAME;

const FILES = import.meta.glob<string>('../assets/lpc/*.png', { eager: true, query: '?url', import: 'default' });
/** Folhas prontas (T124): desenho fechado, no lugar das camadas. Chave sem pasta e sem `.png`. */
const FOLHAS = new Map(Object.entries(import.meta.glob<string>('../assets/lpc/folhas/*.png', { eager: true, query: '?url', import: 'default' }))
  .map(([path, url]) => [path.split('/').pop()!.replace('.png', ''), url]));
const URLS = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace('.png', ''), url]));
const PALETTES = palettes as Record<string, { base: string; colors: Record<string, string[]> }>;

const images = new Map<string, Promise<HTMLImageElement>>();
const sheets = new Map<string, Promise<HTMLCanvasElement>>();

function loadImage(file: string): Promise<HTMLImageElement> {
  let p = images.get(file);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const url = URLS.get(file);
      if (!url) return reject(new Error(`Camada LPC não encontrada: ${file}`));
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Falha ao carregar ${file}`));
      img.src = url;
    });
    images.set(file, p);
  }
  return p;
}

export function composeSheet(appearance: Appearance): Promise<HTMLCanvasElement> {
  const key = appearanceKey(appearance);
  let p = sheets.get(key);
  if (!p) {
    // Folha pronta: não há o que montar, o desenho já vem fechado. Entra pelo mesmo cache.
    const pronta = appearance.sheet ? FOLHAS.get(appearance.sheet) : undefined;
    if (pronta) {
      p = (async () => {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = () => reject(new Error(`Falha ao carregar a folha ${appearance.sheet}`));
          i.src = pronta;
        });
        const out = document.createElement('canvas');
        out.width = LPC_W;
        out.height = LPC_H;
        out.getContext('2d')!.drawImage(img, 0, 0);
        return out;
      })();
      sheets.set(key, p);
      return p;
    }
    p = (async () => {
      const layers = resolveLayers(appearance);
      const imgs = await Promise.all(layers.map((l) => loadImage(l.file)));
      const out = document.createElement('canvas');
      out.width = LPC_W;
      out.height = LPC_H;
      const ctx = out.getContext('2d')!;
      const tmp = document.createElement('canvas');
      tmp.width = LPC_W;
      tmp.height = LPC_H;
      const tctx = tmp.getContext('2d', { willReadFrequently: true })!;
      layers.forEach((l, i) => {
        if (!l.recolor) {
          ctx.drawImage(imgs[i]!, 0, 0);
          return;
        }
        const pal = PALETTES[l.recolor.material]!;
        tctx.clearRect(0, 0, LPC_W, LPC_H);
        tctx.drawImage(imgs[i]!, 0, 0);
        const data = tctx.getImageData(0, 0, LPC_W, LPC_H);
        const to = pal.colors[l.recolor.to];
        if (to && l.recolor.to !== pal.base) recolorPixels(data.data, pal.colors[pal.base]!, to);
        tctx.putImageData(data, 0, 0);
        ctx.drawImage(tmp, 0, 0);
      });
      return out;
    })();
    sheets.set(key, p);
    p.catch(() => sheets.delete(key));
  }
  return p;
}

/** Direções na folha: cima, esquerda, baixo, direita. */
export const LPC_DIR_ROW = { up: 0, left: 1, down: 2, right: 3 } as const;

/** Animações da folha: primeira linha e número de quadros (ver tools/build_lpc_layers.py). */
export const LPC_ANIM = {
  walk: { row: 0, frames: 9 },
  spellcast: { row: 4, frames: 7 },
  hurt: { row: 8, frames: 6 },
  slash: { row: 9, frames: 6 },
  thrust: { row: 13, frames: 8 },
  shoot: { row: 17, frames: 13 },
} as const;
export type LpcAnim = keyof typeof LPC_ANIM;
