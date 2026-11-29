import { describe, expect, it } from 'vitest';
import { levelFromXp, levelProgress, totalXp, xpForLevel, computeAttributes, MAX_LEVEL } from './progression';
import { SEED_CHARACTERS } from './seed';

describe('curva de XP', () => {
  it('limiares conhecidos', () => {
    expect([1, 2, 3, 4, 5].map(xpForLevel)).toEqual([0, 100, 300, 600, 1000]);
  });

  it('levelFromXp é inverso consistente de xpForLevel em todas as bordas', () => {
    for (let n = 1; n < MAX_LEVEL; n++) {
      expect(levelFromXp(xpForLevel(n))).toBe(n);
      expect(levelFromXp(xpForLevel(n + 1) - 1)).toBe(n);
    }
  });

  it('valores inválidos ou negativos ficam no nível 1', () => {
    expect(levelFromXp(-50)).toBe(1);
    expect(levelFromXp(NaN)).toBe(1);
  });

  it('respeita nível máximo', () => {
    expect(levelFromXp(10_000_000)).toBe(MAX_LEVEL);
    expect(levelProgress(10_000_000).ratio).toBe(1);
  });

  it('progresso dentro do nível', () => {
    const p = levelProgress(150);
    expect(p).toMatchObject({ level: 2, intoLevel: 50, needed: 200 });
    expect(p.ratio).toBeCloseTo(0.25);
  });
});

describe('XP derivado do ledger', () => {
  it('soma apenas entradas do personagem, incluindo estornos', () => {
    const ledger = [
      { id: '1', characterId: 'a', sourceType: 'QUEST' as const, sourceId: 'q1', amount: 100, reason: 'x', grantedAt: '' },
      { id: '2', characterId: 'b', sourceType: 'QUEST' as const, sourceId: 'q1', amount: 999, reason: 'x', grantedAt: '' },
      { id: '3', characterId: 'a', sourceType: 'ADJUSTMENT' as const, sourceId: 'adj1', amount: -30, reason: 'x', grantedAt: '' },
    ];
    expect(totalXp(ledger, 'a')).toBe(70);
  });
});

describe('atributos', () => {
  it('base da classe + bônus de nível, com teto 100', () => {
    const c = SEED_CHARACTERS[0]!;
    expect(computeAttributes(c, 1).automacao).toBe(75);
    expect(computeAttributes(c, 11).automacao).toBe(85);
    expect(computeAttributes(c, 60).automacao).toBe(100);
  });
});
