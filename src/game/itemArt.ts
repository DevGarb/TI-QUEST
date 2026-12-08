/**
 * Poções e frascos do Alquimista (tools/build_potions.py, a partir do pacote "RPG potions 16x16",
 * CC-BY-SA 3.0, créditos no jogo). O mesmo desenho aparece na Botica, nos botões da arena, na mão do
 * herói ao beber, no chão quando cai do monstro e no frasco arremessado.
 */
import type { ItemId } from '../domain/items';
import type { Rarity } from '../domain/weapons';

const FILES = import.meta.glob<string>('../assets/items/*.png', { eager: true, query: '?url', import: 'default' });
const URLS = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace('.png', ''), url]));
const IMAGES = new Map<string, HTMLImageElement>();

/** URL do desenho (para <img> na interface). */
export function itemUrl(name: ItemId | `frasco__${Rarity}__${0 | 1 | 2}`): string | undefined {
  return URLS.get(name);
}

/** Imagem carregada (ou null enquanto carrega / sem navegador). Carrega tudo na primeira chamada. */
export function itemImage(name: string): HTMLImageElement | null {
  if (!IMAGES.size && typeof Image !== 'undefined') {
    for (const [k, url] of URLS) {
      const img = new Image();
      img.src = url;
      IMAGES.set(k, img);
    }
  }
  const img = IMAGES.get(name);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

export function flaskName(rarity: Rarity, fizz = 0): `frasco__${Rarity}__${0 | 1 | 2}` {
  return `frasco__${rarity}__${Math.max(0, Math.min(2, fizz)) as 0 | 1 | 2}`;
}

/**
 * Desenho do ouro caído no chão conforme a quantia: moeda solta (comum, 1–2), pilha de três (3–5) ou monte
 * (elite e chefe, 6+). Os três saem da mesma tira de 24 px do ChatGPT (`tools/art_src/gpt/moedas.png`).
 */
export function coinArt(amount: number): 'moeda' | 'moeda_pilha' | 'moeda_monte' {
  return amount >= 6 ? 'moeda_monte' : amount >= 3 ? 'moeda_pilha' : 'moeda';
}
