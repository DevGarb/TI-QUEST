/**
 * Ícones gerados a partir dos próprios sprites LPC (tools/build_lpc_weapons.py e build_lpc_gear.py):
 * o item vendido no Ferreiro é igual ao que aparece no herói.
 */
const FILES = import.meta.glob<string>('../assets/lpc/icons/*.png', { eager: true, query: '?url', import: 'default' });
const URLS = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace('.png', ''), url]));

/** URL do ícone LPC da arma na raridade (ou undefined: livro e frascos usam o desenho próprio). */
export function weaponIconUrl(id: string, rarity: string): string | undefined {
  return URLS.get(`weapon__${id}__${rarity}`);
}

/** URL do ícone LPC do equipamento. */
export function gearIconUrl(id: string): string | undefined {
  return URLS.get(`gear__${id}`);
}
