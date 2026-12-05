import { describe, expect, it } from 'vitest';
import { fibCost, fibTotal } from './fibonacci';
import { attrCostToAdd, attrPointCost, attrSpent } from './attributes';

describe('custo em Fibonacci (T98)', () => {
  it('1, 2, 3, 5, 8, 13…', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(fibCost)).toEqual([1, 2, 3, 5, 8, 13, 21]);
    expect(fibTotal(0, 4)).toBe(11);
    expect(fibTotal(2, 4)).toBe(8);
  });
  it('atributo: cada ponto custa mais que o anterior', () => {
    expect(attrPointCost(0)).toBe(1);
    expect(attrPointCost(3)).toBe(5);
    expect(attrCostToAdd(0, 4)).toBe(11);
    expect(attrCostToAdd(2, 2)).toBe(8);
    expect(attrSpent({ for: 3, vit: 2 })).toBe(9);
  });
});
