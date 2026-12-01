/**
 * Armas e escudos LPC adaptados ao TI QUEST (gerados por tools/build_lpc_weapons.py).
 *
 * Cada arma é desenhada quadro a quadro sobre o corpo do herói: a camada `bg` vai atrás do corpo e a
 * `fg` na frente, no MESMO quadro da animação do corpo. Assim a arma fica sempre na mão.
 * Também traz a posição da mão em cada quadro (centro do anel LPC), usada pelo frasco, pelo livro e pelas poções.
 */
import manifest from '../assets/lpc/weapons/weapons.json';
import type { Rarity } from '../domain/weapons';
import type { BodyType } from '../domain/appearance';
import type { LpcAnim } from './lpcComposer';

export type LpcWeaponId = keyof typeof manifest.weapons;
type AnimInfo = { fs: number; layers: string[]; bodies: boolean };
type Manifest = { weapons: Record<string, { anims: Record<string, AnimInfo>; byRarity?: Record<string, Record<string, AnimInfo>> }>; hands: Record<BodyType, Record<string, ([number, number] | null)[][]>> };
const M = manifest as unknown as Manifest;

const FILES = import.meta.glob<string>('../assets/lpc/weapons/*.png', { eager: true, query: '?url', import: 'default' });
const URLS = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace('.png', ''), url]));

export type WeaponLayer = { fs: number; bg: HTMLImageElement | null; fg: HTMLImageElement | null };
export type WeaponSheets = Partial<Record<LpcAnim, WeaponLayer>>;

export function hasLpcWeapon(id: string): id is LpcWeaponId {
  return id in M.weapons;
}

const images = new Map<string, Promise<HTMLImageElement | null>>();
function load(name: string): Promise<HTMLImageElement | null> {
  let p = images.get(name);
  if (!p) {
    const url = URLS.get(name);
    p = url
      ? new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = url;
        })
      : Promise.resolve(null);
    images.set(name, p);
  }
  return p;
}

const sets = new Map<string, Promise<WeaponSheets>>();

/** Carrega as camadas de uma arma (ou escudo) na raridade e no corpo do herói. */
export function loadWeapon(id: LpcWeaponId, rarity: Rarity, body: BodyType): Promise<WeaponSheets> {
  const key = `${id}:${rarity}:${body}`;
  let p = sets.get(key);
  if (!p) {
    p = (async () => {
      const out: WeaponSheets = {};
      // Cada raridade pode ter um modelo próprio (espada longa, espada de luz, lança-dragão, arco grande…)
      const anims = M.weapons[id]!.byRarity?.[rarity] ?? M.weapons[id]!.anims;
      await Promise.all(
        Object.entries(anims).map(async ([anim, info]) => {
          const name = (layer: string) => `${id}__${rarity}__${layer}__${anim}${info.bodies ? `__${body}` : ''}`;
          const [bg, fg] = await Promise.all([info.layers.includes('bg') ? load(name('bg')) : null, info.layers.includes('fg') ? load(name('fg')) : null]);
          out[anim as LpcAnim] = { fs: info.fs, bg, fg };
        }),
      );
      return out;
    })();
    sets.set(key, p);
  }
  return p;
}

/**
 * Posição da mão da arma (x, y no quadro de 64 px) num quadro do corpo. De costas a mão some atrás do
 * corpo: devolve a posição do quadro mais próximo com a mão visível e `hidden: true`.
 */
export function handAt(body: BodyType, anim: LpcAnim, dirRow: number, col: number): { x: number; y: number; hidden: boolean } {
  const rows = M.hands[body]?.[anim] ?? M.hands[body]?.walk;
  const row = rows?.[dirRow] ?? [];
  const here = row[col];
  if (here) return { x: here[0], y: here[1], hidden: false };
  for (let d = 1; d < row.length; d++) {
    const near = row[col - d] ?? row[col + d];
    if (near) return { x: near[0], y: near[1], hidden: true };
  }
  // Sem referência nenhuma (de costas): mão direita do herói fica à esquerda da tela, na altura da cintura.
  return { x: 42, y: 44, hidden: true };
}
