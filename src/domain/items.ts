/**
 * Itens da Season 1. Moedas e itens são recreativos: nunca viram XP nem entram em avaliação.
 * Fonte: loja da vila (Botica), monstros derrotados e, no futuro, missões validadas pelo Mestre.
 */
import { DROPS } from './drops';
import { MATERIALS, type MaterialId } from './materials';

export type ItemId = 'pocao_vida' | 'pocao_mana' | 'elixir';

export type ItemDef = { id: ItemId; name: string; effect: string; price: number; hp: number; mana: number; color: string; key: string };

export const ITEMS: Record<ItemId, ItemDef> = {
  pocao_vida: { id: 'pocao_vida', name: 'Poção de Vida', effect: 'Recupera 60 de vida.', price: 35, hp: 60, mana: 0, color: '#ff5a6e', key: 'Q' },
  pocao_mana: { id: 'pocao_mana', name: 'Poção de Mana', effect: 'Recupera 60 de mana.', price: 35, hp: 0, mana: 60, color: '#5a9bff', key: 'E' },
  elixir: { id: 'elixir', name: 'Elixir do Sysadmin', effect: 'Enche a vida e a mana.', price: 120, hp: 9999, mana: 9999, color: '#ffd36b', key: 'R' },
};

export const ITEM_LIST: ItemDef[] = Object.values(ITEMS);

/** Poções (sempre presentes) + materiais de refino (opcionais, carteiras antigas não têm). */
export type Inventory = Record<ItemId, number> & Partial<Record<MaterialId, number>>;
export type Wallet = { gold: number; items: Inventory };

/** Bolsa inicial de cada herói. */
export const STARTER_WALLET: Wallet = { gold: 50, items: { pocao_vida: 3, pocao_mana: 3, elixir: 0 } };

export type Loot = { gold: number; items: Partial<Inventory> };

/** Recompensa do monstro principal de um chamado, uma vez por dia por herói [PROPOSTO]. */
export const BOSS_GOLD = DROPS.questGold;
/** Moedas quando a recompensa diária daquele chamado já foi coletada. */
export const REPEAT_GOLD = DROPS.repeatGold;

/** Nome e cor de qualquer coisa que cai (poção ou material). */
export function lootInfo(id: ItemId | MaterialId): { name: string; color: string } {
  return id in ITEMS ? ITEMS[id as ItemId] : MATERIALS[id as MaterialId];
}

export function addLoot(a: Loot, b: Loot): Loot {
  const items: Partial<Inventory> = { ...a.items };
  for (const [k, v] of Object.entries(b.items) as [ItemId, number][]) items[k] = (items[k] ?? 0) + v;
  return { gold: a.gold + b.gold, items };
}
