import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFINE, REFINE_MAX, payRefine, refineCost, refinedBonus, refinedName, refineInvested, refineLevel, refineTableError, validRefineTable,
} from './refine';
import { gearBonus, gearMaterial, pieceBonus } from './gear';
import { weaponStats } from './weapons';

describe('refino do Ferreiro', () => {
  it('cobra o material da peça e as moedas do próximo nível, e sobe um nível', () => {
    const r = payRefine(DEFAULT_REFINE, { gold: 100, items: { mat_elmo: 3 } }, 'mat_elmo', 1);
    expect(r).toEqual({ ok: true, level: 2, wallet: { gold: 60, items: { mat_elmo: 1 } } });
  });

  it('não refina sem material, sem moeda ou além do +5', () => {
    expect(payRefine(DEFAULT_REFINE, { gold: 100, items: { mat_elmo: 0 } }, 'mat_elmo', 0)).toEqual({ ok: false, error: 'Faltam 1 de material.' });
    expect(payRefine(DEFAULT_REFINE, { gold: 5, items: { mat_elmo: 9 } }, 'mat_elmo', 0)).toEqual({ ok: false, error: 'Faltam 15 moedas.' });
    expect(payRefine(DEFAULT_REFINE, { gold: 9999, items: { mat_elmo: 99 } }, 'mat_elmo', REFINE_MAX).ok).toBe(false);
    expect(refineCost(DEFAULT_REFINE, REFINE_MAX)).toBeNull();
  });

  it('o equipamento pede o material do espaço dele', () => {
    expect(gearMaterial('elmo_headset')).toBe('mat_elmo');
    expect(gearMaterial('cota_rj45')).toBe('mat_armadura');
    expect(gearMaterial('sinete_root')).toBe('mat_anel');
  });

  it('o benefício é o total do nível: +3 com 30% multiplica os bônus por 1,3', () => {
    expect(refinedBonus({ hp: 20, crit: 0.05 }, DEFAULT_REFINE, 3)).toEqual({ hp: 26, crit: 0.065 });
    expect(refinedBonus({ hp: 20 }, DEFAULT_REFINE, 0)).toEqual({ hp: 20 });
    const plain = gearBonus({ elmo: 'elmo_headset' });
    const refined = gearBonus({ elmo: 'elmo_headset' }, { elmo_headset: 5 }, DEFAULT_REFINE);
    for (const k of Object.keys(plain) as (keyof typeof plain)[]) expect(refined[k]).toBeGreaterThanOrEqual(plain[k]);
    expect(pieceBonus('elmo_headset', { elmo_headset: 2 }, DEFAULT_REFINE)).toEqual(refinedBonus(pieceBonus('elmo_headset'), DEFAULT_REFINE, 2));
  });

  it('a arma refinada dá mais dano', () => {
    const base = weaponStats('cavaleiro_hardware', 'lanca');
    const plus5 = weaponStats('cavaleiro_hardware', 'lanca', 'comum', DEFAULT_REFINE[4]!.weapon);
    expect(plus5.damage).toBeCloseTo(base.damage * 1.2, 0);
  });

  it('soma o investido até um nível e põe o nível no nome', () => {
    expect(refineInvested(DEFAULT_REFINE, 3)).toEqual({ gold: 140, materials: 6 });
    expect(refineInvested(DEFAULT_REFINE, 0)).toEqual({ gold: 0, materials: 0 });
    expect(refinedName('Elmo-Headset', 2)).toBe('Elmo-Headset +2');
    expect(refinedName('Elmo-Headset', 0)).toBe('Elmo-Headset');
    expect(refineLevel({ x: 9 }, 'x')).toBe(REFINE_MAX);
    expect(refineLevel({ x: -2 }, 'x')).toBe(0);
    expect(refineLevel(undefined, 'x')).toBe(0);
  });
});

describe('tabela do Mestre', () => {
  it('aceita a tabela inicial e uma tabela ajustada', () => {
    expect(refineTableError(DEFAULT_REFINE)).toBeNull();
    const custom = DEFAULT_REFINE.map((s, i) => ({ ...s, gold: s.gold * 2, gear: [0.2, 0.4, 0.6, 0.8, 1][i]! }));
    expect(validRefineTable(custom)).toEqual(custom);
  });

  it('recusa número fora do limite, negativo, quebrado ou benefício que cai', () => {
    const at = (i: number, patch: object) => DEFAULT_REFINE.map((s, j) => (j === i ? { ...s, ...patch } : s));
    expect(refineTableError(at(0, { gold: 10000 }))).toMatch(/Moedas do \+1/);
    expect(refineTableError(at(1, { materials: -1 }))).toMatch(/Materiais do \+2/);
    expect(refineTableError(at(1, { materials: 1.5 }))).toMatch(/Materiais do \+2/);
    expect(refineTableError(at(4, { gear: 1.5 }))).toMatch(/equipamento no \+5/);
    expect(refineTableError(at(4, { weapon: 0.6 }))).toMatch(/arma no \+5/);
    expect(refineTableError(at(3, { gear: 0.1 }))).toMatch(/\+4 não pode dar menos/);
    expect(refineTableError(DEFAULT_REFINE.slice(0, 4))).toMatch(/5 níveis/);
    expect(validRefineTable('x')).toBeNull();
  });
});
