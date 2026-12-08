import { describe, expect, it } from 'vitest';
import { fibCost, fibTotal } from './fibonacci';
import { attrSpent } from './attributes';

describe('custo em Fibonacci (T98)', () => {
  it('1, 2, 3, 5, 8, 13…', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(fibCost)).toEqual([1, 2, 3, 5, 8, 13, 21]);
    expect(fibTotal(0, 4)).toBe(11);
    expect(fibTotal(2, 4)).toBe(8);
  });
  it('atributo: cada ponto custa 1 (T105: Fibonacci só nas habilidades)', () => {
    expect(attrSpent({ for: 3, vit: 2 })).toBe(5);
  });
});
