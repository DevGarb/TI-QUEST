import { describe, expect, it } from 'vitest';
import manifest from '../assets/lpc/monsters/monsters.json';
import { ARCHETYPES } from '../domain/monsters';
import { HUNT_COMMONS } from '../domain/arena';
import { CREATURE_IDS, creatureOfEnemy, creatureOfSummon } from './lpcMonsters';
import { hasLpcWeapon } from './lpcWeapons';

const PNGS = new Set(Object.keys(import.meta.glob('../assets/lpc/monsters/*.png')).map((p) => p.split('/').pop()!.replace('.png', '')));

describe('monstros LPC', () => {
  it('cada tipo de chamado tem criatura própria, com folha e arma LPC', () => {
    const ids = new Set<string>();
    for (const a of Object.values(ARCHETYPES)) {
      const id = creatureOfEnemy({ kind: 'boss', archetype: a });
      ids.add(id);
      expect(PNGS.has(id), id).toBe(true);
    }
    expect(ids.size).toBe(Object.keys(ARCHETYPES).length);
    for (const id of CREATURE_IDS) {
      const w = manifest[id].weapon;
      if (w) expect(hasLpcWeapon(w.id), `${id}: ${w.id}`).toBe(true);
    }
  });

  it('comuns da caça, lacaios e invocações também viram criaturas', () => {
    const commons = new Set(HUNT_COMMONS.map((a) => creatureOfEnemy({ kind: 'common', archetype: a })));
    expect(commons.size).toBe(HUNT_COMMONS.length);
    expect(commons.has('lacaio')).toBe(false);
    expect(creatureOfEnemy({ kind: 'minion', archetype: ARCHETYPES.bug })).toBe('lacaio');
    for (const k of ['golem', 'automato', 'espirito'] as const) expect(PNGS.has(creatureOfSummon(k))).toBe(true);
  });
});
