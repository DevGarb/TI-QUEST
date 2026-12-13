import { describe, expect, it } from 'vitest';
import {
  bestReward, canEnterDungeon, DEFAULT_DUNGEON, describeDungeon, dungeonCost, dungeonLevel, dungeonTableError, highestDungeon, validDungeonTable, type DungeonLevel,
} from './dungeon';
import { createHunt, IDLE_INPUT, step, type ArenaState } from './arena';
import { SEED_CHARACTERS } from './seed';
import type { Character } from './types';

const hero: Character = { ...SEED_CHARACTERS[0]!, id: 'h_dungeon', classId: 'arquimago' };
const hunt = (depth?: number, table = DEFAULT_DUNGEON) =>
  createHunt({ character: hero, level: 20, seed: 7, capLeft: 30, ...(depth ? { dungeon: { depth, ...dungeonLevel(table, depth) } } : {}) });
const commons = (s: ArenaState) => s.enemies.filter((e) => e.kind === 'common');

describe('tabela dos níveis da Masmorra', () => {
  it('a tabela inicial passa na conferência e cada nível é mais difícil que o anterior', () => {
    expect(dungeonTableError(DEFAULT_DUNGEON)).toBeNull();
    for (let i = 1; i < DEFAULT_DUNGEON.length; i++) {
      const a = DEFAULT_DUNGEON[i - 1]!;
      const b = DEFAULT_DUNGEON[i]!;
      expect(b.hp).toBeGreaterThan(a.hp);
      expect(b.damage).toBeGreaterThan(a.damage);
      expect(b.count).toBeGreaterThan(a.count);
    }
  });

  it('recusa nível mais fácil que o anterior, valor fora do teto e tabela vazia', () => {
    const t = structuredClone(DEFAULT_DUNGEON);
    t[2]!.hp = 1.2;
    expect(dungeonTableError(t)).toBe('Vida do nível 3 não pode ser menor que a do nível 2.');
    const fast = structuredClone(DEFAULT_DUNGEON);
    fast[4]!.move = 2.5;
    expect(dungeonTableError(fast)).toMatch(/Velocidade de andar do nível 5/);
    const lvl = structuredClone(DEFAULT_DUNGEON);
    lvl[1]!.minLevel = 2.5;
    expect(dungeonTableError(lvl)).toMatch(/Nível mínimo do nível 2/);
    expect(dungeonTableError([])).toBe('A Masmorra precisa de pelo menos um nível.');
  });

  it('o Mestre pode criar níveis além do 5', () => {
    const seis: DungeonLevel = { hp: 6, damage: 3, move: 1.5, attackSpeed: 1.7, count: 2.4, minLevel: 20, reward: 4, cost: 600 };
    const t = validDungeonTable([...DEFAULT_DUNGEON, seis]);
    expect(t).toHaveLength(6);
    expect(dungeonLevel(t!, 6)).toEqual(seis);
  });

  it('nível mínimo do herói tranca a entrada', () => {
    expect(canEnterDungeon(DEFAULT_DUNGEON, 1, 1)).toBe(true);
    expect(canEnterDungeon(DEFAULT_DUNGEON, 3, 5)).toBe(false);
    expect(canEnterDungeon(DEFAULT_DUNGEON, 3, 6)).toBe(true);
    expect(canEnterDungeon(DEFAULT_DUNGEON, 6, 99)).toBe(false);
    expect(highestDungeon(DEFAULT_DUNGEON, 10)).toBe(4);
    expect(bestReward(DEFAULT_DUNGEON, 1)).toBe(1);
    expect(bestReward(DEFAULT_DUNGEON, 15)).toBe(3);
  });

  it('entrada: 100 moedas por nível na tabela inicial e na tabela gravada antes do preço existir', () => {
    expect(DEFAULT_DUNGEON.map((l) => l.cost)).toEqual([100, 200, 300, 400, 500]);
    const antiga = DEFAULT_DUNGEON.map((l) => Object.fromEntries(Object.entries(l).filter(([k]) => k !== 'cost')));
    expect(dungeonTableError(antiga)).toBeNull();
    expect(validDungeonTable(antiga)!.map((l) => l.cost)).toEqual([100, 200, 300, 400, 500]);
    expect(dungeonCost(antiga as never, 3)).toBe(300);
  });

  it('entrada recusa valor negativo, quebrado ou acima do teto', () => {
    for (const cost of [-1, 10.5, 100_000]) {
      const t = structuredClone(DEFAULT_DUNGEON);
      t[1]!.cost = cost;
      expect(dungeonTableError(t)).toMatch(/Entrada do nível 2/);
    }
    const gratis = structuredClone(DEFAULT_DUNGEON);
    gratis[0]!.cost = 0;
    expect(dungeonTableError(gratis)).toBeNull();
  });

  it('o resumo da entrada diz o que muda', () => {
    expect(describeDungeon(DEFAULT_DUNGEON[0]!)).toBe('monstros normais');
    expect(describeDungeon(DEFAULT_DUNGEON[2]!)).toBe('vida ×2,2 · dano ×1,6 · mais rápidos · 50% mais monstros · recompensa ×1,7');
  });
});

describe('caçada com nível da Masmorra', () => {
  it('sem nível é a caçada de sempre (o nível 1 não muda nada)', () => {
    const a = hunt();
    const b = hunt(1);
    expect(commons(b).length).toBe(commons(a).length);
    expect(commons(b)[0]!.maxHp).toBe(commons(a)[0]!.maxHp);
    expect(commons(b)[0]!.pace).toBe(1);
  });

  it('nível 5: mais vida, mais dano, mais rápidos e o dobro de monstros', () => {
    const a = commons(hunt())[0]!;
    const s = hunt(5);
    const b = commons(s)[0]!;
    expect(b.maxHp).toBe(Math.round(a.maxHp * 4));
    expect(b.damage).toBe(Math.round(a.damage * 2.5));
    expect(b.speed).toBeCloseTo(a.speed * 1.4);
    expect(b.pace).toBeCloseTo(1 / 1.5);
    expect(commons(s).length).toBe(20);
    expect(s.hunt!.dungeon?.depth).toBe(5);
    expect(s.hunt!.eliteT).toBeCloseTo(15);
  });

  it('nível alto mantém mais monstros vivos e reaparece mais rápido', () => {
    const run = (s: ArenaState) => {
      for (const e of [...s.enemies]) e.hp = 0;
      s.enemies = [];
      for (let i = 0; i < 60 * 8; i++) step(s, IDLE_INPUT, 1 / 60);
      return commons(s).length;
    };
    expect(run(hunt(5))).toBeGreaterThan(run(hunt(1)));
  });
});
