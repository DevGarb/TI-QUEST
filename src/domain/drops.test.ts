import { describe, expect, it } from 'vitest';
import { DROPS, huntGold } from './drops';
import { ITEMS } from './items';
import { MATERIAL_LIST, MATERIALS } from './materials';
import { GEAR_LIST, GEAR_SLOTS } from './gear';

describe('tabela de saque (T97)', () => {
  it('preços e ouro do balanceamento novo', () => {
    expect([ITEMS.pocao_vida.price, ITEMS.pocao_mana.price, ITEMS.elixir.price]).toEqual([35, 35, 120]);
    expect(DROPS.questGold).toEqual({ EASY: 10, MEDIUM: 16, HARD: 27, BOSS: 60 });
    expect(DROPS.common).toMatchObject({ goldMin: 1, goldMax: 2, vida: 0.04, mana: 0.03 });
    expect(DROPS.elite).toMatchObject({ goldMin: 7, goldMax: 12, potion: 0.12, elixir: 0.01 });
    expect(DROPS.questElixir.BOSS).toBe(0.5);
  });
  it('média de moedas da caça acompanha a recompensa do nível, com o arredondamento do motor', () => {
    expect(huntGold()).toEqual({ common: 1.5, elite: 9.5 });
    expect(huntGold(1.3).common).toBe(2); // 1 → 1 e 2 → 3
    expect(huntGold(3)).toEqual({ common: 4.5, elite: 28.5 });
  });
  it('todo equipamento custa múltiplo de 100 (preço ×10)', () => {
    for (const g of GEAR_LIST) expect(g.price % 100).toBe(0);
  });
  it('há um material para armas e um para cada espaço de equipamento', () => {
    expect(MATERIAL_LIST.map((m) => m.for).sort()).toEqual(['arma', ...GEAR_SLOTS].sort());
    expect(Object.keys(MATERIALS)).toHaveLength(8);
  });
});
