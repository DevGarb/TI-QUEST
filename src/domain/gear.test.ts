import { describe, expect, it } from 'vitest';
import { buyGear, describeBonus, EMPTY_GEAR, equipGear, GEAR, GEAR_LIST, GEAR_SLOTS, gearBonus, gearOfSlot } from './gear';
import { RARITY_ORDER } from './weapons';

describe('equipamentos', () => {
  it('cada espaço tem uma peça de cada raridade, mais cara e mais forte conforme sobe', () => {
    for (const slot of GEAR_SLOTS) {
      const list = gearOfSlot(slot);
      expect(list.map((g) => g.rarity).sort()).toEqual([...RARITY_ORDER].sort());
      const byTier = [...list].sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));
      for (let i = 1; i < byTier.length; i++) {
        expect(byTier[i]!.price).toBeGreaterThan(byTier[i - 1]!.price);
        expect(describeBonus(byTier[i]!.bonus).length).toBeGreaterThanOrEqual(describeBonus(byTier[i - 1]!.bonus).length);
      }
    }
    for (const g of GEAR_LIST) expect(GEAR[g.id]).toBe(g);
  });

  it('bônus modestos: o conjunto épico inteiro não passa de limites seguros', () => {
    const best = gearBonus({ elmo: 'coroa_sysadmin', armadura: 'couraca_rack', amuleto: 'relicario_backup', anel: 'sinete_root' });
    expect(best.armor).toBeLessThanOrEqual(0.2);
    expect(best.crit).toBeLessThanOrEqual(0.1);
    expect(best.attackSpeed).toBeLessThanOrEqual(0.1);
    expect(best.hp).toBeLessThanOrEqual(60);
    expect(best.power).toBeLessThanOrEqual(0.15);
  });

  it('comprar exige moedas e não compra a mesma peça duas vezes', () => {
    expect(buyGear(EMPTY_GEAR, 10, 'capuz_plantao')).toBeNull();
    const r = buyGear(EMPTY_GEAR, 50, 'capuz_plantao')!;
    expect(r.cost).toBe(GEAR.capuz_plantao.price);
    expect(r.set.owned).toEqual(['capuz_plantao']);
    expect(buyGear(r.set, 999, 'capuz_plantao')).toBeNull();
  });

  it('só equipa peça que tem e no espaço certo; dá para tirar', () => {
    const owned = { owned: ['anel_token' as const], equipped: {} };
    expect(equipGear(owned, 'anel', 'sinete_root')).toBeNull();
    expect(equipGear(owned, 'elmo', 'anel_token')).toBeNull();
    const on = equipGear(owned, 'anel', 'anel_token')!;
    expect(gearBonus(on.equipped).crit).toBeCloseTo(0.04);
    const off = equipGear(on, 'anel', null)!;
    expect(off.equipped.anel).toBeUndefined();
    expect(gearBonus(off.equipped).crit).toBe(0);
  });

  it('peça em espaço errado (dado salvo estragado) não conta', () => {
    expect(gearBonus({ elmo: 'anel_token' }).crit).toBe(0);
  });
});
