/**
 * Monta a folha de sprites de um herói no navegador, a partir das camadas LPC
 * (src/assets/lpc) e da aparência escolhida. Resultado em cache por aparência.
 */
import { appearanceKey, recolorPixels, resolveLayers, type Appearance } from '../domain/appearance';
import palettes from '../assets/lpc/palettes.json';

export const LPC_FRAME = 64;
export const LPC_SIZE = 9 * LPC_FRAME;

const FILES = import.meta.glob<string>('../assets/lpc/*.png', { eager: true, query: '?url', import: 'default' });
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
    p = (async () => {
      const layers = resolveLayers(appearance);
      const imgs = await Promise.all(layers.map((l) => loadImage(l.file)));
      const out = document.createElement('canvas');
      out.width = out.height = LPC_SIZE;
      const ctx = out.getContext('2d')!;
      const tmp = document.createElement('canvas');
      tmp.width = tmp.height = LPC_SIZE;
      const tctx = tmp.getContext('2d', { willReadFrequently: true })!;
      layers.forEach((l, i) => {
        if (!l.recolor) {
          ctx.drawImage(imgs[i]!, 0, 0);
          return;
        }
        const pal = PALETTES[l.recolor.material]!;
        tctx.clearRect(0, 0, LPC_SIZE, LPC_SIZE);
        tctx.drawImage(imgs[i]!, 0, 0);
        const data = tctx.getImageData(0, 0, LPC_SIZE, LPC_SIZE);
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

/** Linhas da folha: andar (0-3), feitiço (4-7), dano (8). Direções: cima, esquerda, baixo, direita. */
export const LPC_DIR_ROW = { up: 0, left: 1, down: 2, right: 3 } as const;
