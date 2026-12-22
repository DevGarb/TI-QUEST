import { describe, expect, it } from 'vitest';
import { CLASS_LIST } from './classes';
import { CLASS_WEAPONS, FAVORITE_BONUS, WEAPON_TYPES, canUpgrade, equippedWeapon, pendingWeaponRewards, sortWeaponRewards, weaponRewardOf, weaponStats } from './weapons';
import { createArena, IDLE_INPUT, step } from './arena';
import { monsterFromQuest } from './monsters';
import { powersOf } from './powers';
import { SEED_CHARACTERS, SEED_QUESTS } from './seed';
import type { Quest } from './types';

describe('armas', () => {
  it('cada classe usa 2–3 tipos de arma existentes; a primeira é a favorita', () => {
    for (const c of CLASS_LIST) {
      const ws = CLASS_WEAPONS[c.id];
      expect(ws.length).toBeGreaterThanOrEqual(2);
      expect(ws.length).toBeLessThanOrEqual(3);
      for (const w of ws) expect(WEAPON_TYPES[w]).toBeDefined();
      expect(weaponStats(c.id, ws[0]!).favorite).toBe(true);
    }
  });

  it('favorita dá +10% e raridade aumenta dano e velocidade', () => {
    const fav = weaponStats('arquimago', 'livro');
    const other = weaponStats('oraculo_ia', 'cajado');
    expect(fav.damage).toBeCloseTo(WEAPON_TYPES.livro.damage * FAVORITE_BONUS, 1);
    expect(other.favorite).toBe(false);
    const rare = weaponStats('arquimago', 'livro', 'rara');
    const epic = weaponStats('arquimago', 'livro', 'epica');
    expect(rare.damage).toBeGreaterThan(fav.damage);
    expect(epic.damage).toBeGreaterThan(rare.damage);
    expect(rare.interval).toBeLessThan(fav.interval);
    expect(epic.epic).toBe(true);
  });

  it('arma inválida para a classe cai na favorita', () => {
    expect(equippedWeapon('arquimago', 'martelo')).toBe('livro');
    expect(equippedWeapon('arquimago', 'cajado')).toBe('cajado');
  });

  it('os poderes continuam sendo da classe, qualquer que seja a arma', () => {
    const base = { ...SEED_CHARACTERS[0]!, classId: 'arquimago' as const };
    const m = monsterFromQuest(SEED_QUESTS[4]!);
    const a = createArena({ character: { ...base, weapon: 'livro' }, level: 8, monster: m });
    const b = createArena({ character: { ...base, weapon: 'cajado' }, level: 8, monster: m });
    expect(a.hero.powerIds).toEqual(b.hero.powerIds);
    expect(a.hero.powerIds).toEqual(powersOf('arquimago').map((p) => p.id));
    expect(a.hero.weapon.id).toBe('livro');
    expect(b.hero.weapon.id).toBe('cajado');
  });

  it('recompensa da missão: regra padrão e campo explícito', () => {
    const q = (p: Partial<Quest>) => ({ type: 'TICKET', difficulty: 'EASY', ...p }) as Quest;
    expect(weaponRewardOf(q({}))).toBeNull();
    expect(weaponRewardOf(q({ difficulty: 'MEDIUM' }))).toBe('rara');
    expect(weaponRewardOf(q({ difficulty: 'BOSS' }))).toBe('epica');
    expect(weaponRewardOf(q({ type: 'PROJECT', difficulty: 'HARD' }))).toBe('epica');
    expect(weaponRewardOf(q({ difficulty: 'BOSS', weaponReward: null }))).toBeNull();
    expect(weaponRewardOf(q({ weaponReward: 'epica' }))).toBe('epica');
  });

  it('só missões APROVADAS do próprio herói e ainda não usadas viram melhoria', () => {
    const victor = pendingWeaponRewards(SEED_QUESTS, 'char_victor', []);
    expect(victor.map((r) => r.questId)).toEqual(['q_demo_003', 'q_demo_015']);
    expect(pendingWeaponRewards(SEED_QUESTS, 'char_victor', ['q_demo_003', 'q_demo_015'])).toEqual([]);
    expect(canUpgrade('comum', 'rara')).toBe(true);
    expect(canUpgrade('rara', 'rara')).toBe(false);
    expect(canUpgrade('rara', 'epica')).toBe(true);
  });

  it('épicas: flechas atravessam e o livro ricocheteia', () => {
    const shoot = (classId: 'arqueiro_nuvem' | 'arquimago', weapon: 'arco_longo' | 'livro') => {
      const s = createArena({ character: { ...SEED_CHARACTERS[0]!, classId, weapon }, level: 1, monster: monsterFromQuest(SEED_QUESTS[4]!), weaponRarity: { [weapon]: 'epica' } });
      for (let i = 0; i < 30 && !s.projectiles.length; i++) step(s, { ...IDLE_INPUT, attack: true, aim: { x: s.hero.x + 5, y: s.hero.y } }, 1 / 60);
      return s.projectiles[0]!;
    };
    expect(shoot('arqueiro_nuvem', 'arco_longo').pierce).toBe(true);
    expect(shoot('arquimago', 'livro').bounce).toBe(1);
  });
});

describe('melhorias do Ferreiro: as que servem e as sem uso', () => {
  const rara = (id: string) => ({ questId: id, title: 'Avulso Complexo', tier: 'rara' as const });
  const epica = (id: string) => ({ questId: id, title: 'Chefe', tier: 'epica' as const });
  const kinds = CLASS_WEAPONS.arquimago;

  it('armas já Raras: as Raras ficam sem uso, a Épica ainda serve', () => {
    const r = sortWeaponRewards([rara('a'), rara('b'), epica('c')], { livro: 'rara', cajado: 'rara' }, kinds);
    expect(r.usable.map((x) => x.questId)).toEqual(['c']);
    expect(r.unused.rara.map((x) => x.questId)).toEqual(['a', 'b']);
    expect(r.unused.epica).toEqual([]);
  });

  it('basta uma arma ainda Comum para a melhoria Rara servir', () => {
    const r = sortWeaponRewards([rara('a')], { livro: 'epica' }, kinds);
    expect(r.usable).toHaveLength(1);
  });

  it('armas Épicas: nenhuma melhoria serve', () => {
    const r = sortWeaponRewards([rara('a'), epica('b')], { livro: 'epica', cajado: 'epica' }, kinds);
    expect(r.usable).toEqual([]);
    expect(r.unused.rara).toHaveLength(1);
    expect(r.unused.epica).toHaveLength(1);
  });
});
