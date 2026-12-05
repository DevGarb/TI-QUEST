import { describe, expect, it } from 'vitest';
import { CLASS_BASE_ATTRS, COMBAT_ATTRS, combatStats, monthPoints, respecCost, sumAttrs, totalAttrs } from './attributes';
import { SKILL_COST_TO_MAX, scaleEffect, skillCost, skillPowerMult, HUNT_RULES } from './skills';
import { CLASS_LIST } from './classes';
import { canCast, createArena, createHunt, IDLE_INPUT, nearestEnemy, step, type ArenaState } from './arena';
import { monsterFromQuest } from './monsters';
import { SEED_CHARACTERS, SEED_QUESTS } from './seed';

describe('atributos de combate', () => {
  it('base de 40 pontos por classe, nos 5 atributos', () => {
    for (const c of CLASS_LIST) expect(sumAttrs(CLASS_BASE_ATTRS[c.id]), c.id).toBe(40);
    expect(COMBAT_ATTRS).toEqual(['for', 'agi', 'vit', 'int', 'des']);
  });

  it('Força escala armas corpo a corpo; Inteligência, magia e poderes; Destreza, distância', () => {
    const a = { for: 50, agi: 0, vit: 0, int: 0, des: 0 };
    expect(combatStats(a, 'martelo').basicMult).toBeGreaterThan(1.3);
    expect(combatStats(a, 'livro').basicMult).toBe(1);
    expect(combatStats({ ...a, for: 0, int: 50 }, 'livro').basicMult).toBeGreaterThan(1.3);
    expect(combatStats({ ...a, for: 0, int: 50 }, 'martelo').powerMult).toBeGreaterThan(1.3);
    expect(combatStats({ ...a, for: 0, des: 50 }, 'arco_longo').basicMult).toBeGreaterThan(1.3);
  });

  it('retorno decrescente: 12 meses de pontos não multiplicam o dano sem limite', () => {
    const one = combatStats({ for: 0, agi: 0, vit: 0, int: 21, des: 0 }, 'livro').basicMult - 1;
    const year = combatStats({ for: 0, agi: 0, vit: 0, int: 252, des: 0 }, 'livro').basicMult - 1;
    expect(year).toBeLessThan(1.5);
    expect(year / one).toBeLessThan(6);
  });

  it('pontos do mês: 21 menos faltas injustificadas; redistribuição dobra de preço', () => {
    expect(monthPoints(0)).toBe(21);
    expect(monthPoints(1)).toBe(20);
    expect(monthPoints(30)).toBe(0);
    expect([0, 1, 2].map(respecCost)).toEqual([50, 100, 200]);
  });

  it('Vitalidade dá vida e Inteligência dá mana na arena', () => {
    const c = { ...SEED_CHARACTERS[0]!, classId: 'arquimago' as const };
    const m = monsterFromQuest(SEED_QUESTS[4]!);
    const a = createArena({ character: c, level: 1, monster: m });
    const b = createArena({ character: c, level: 1, monster: m, allocated: { vit: 10, int: 10 } });
    expect(b.hero.maxHp - a.hero.maxHp).toBe(60);
    expect(b.hero.maxMana - a.hero.maxMana).toBe(30);
    expect(totalAttrs('arquimago', { int: 10 }).int).toBe(28);
  });
});

describe('níveis de habilidade', () => {
  it('custo em Fibonacci 1/2/3/5/8/13/21/34/55 = 142 até o nível 10', () => {
    expect([2, 3, 4, 5, 6, 7, 8, 9, 10].map(skillCost)).toEqual([1, 2, 3, 5, 8, 13, 21, 34, 55]);
    expect(SKILL_COST_TO_MAX).toBe(142);
    expect(skillCost(11)).toBe(Infinity);
  });

  it('+10% por nível e extra no nível 10', () => {
    expect(skillPowerMult(10)).toBeCloseTo(1.9);
    const fx = scaleEffect({ type: 'projectile', damage: 10, count: 3 }, 10, 1);
    expect(fx.type === 'projectile' && fx.count).toBe(4);
    expect(fx.type === 'projectile' && fx.damage).toBeCloseTo(19);
  });

  it('habilidade de nível maior causa mais dano na arena', () => {
    const c = { ...SEED_CHARACTERS[0]!, classId: 'ferreiro_codigo' as const };
    const hit = (lvl: number) => {
      const s = createArena({ character: c, level: 1, monster: monsterFromQuest(SEED_QUESTS[4]!), seed: 5, skillLevels: { martelada: lvl } });
      const boss = s.enemies[0]!;
      boss.x = s.hero.x + 1;
      boss.y = s.hero.y;
      const hp = boss.hp;
      step(s, { ...IDLE_INPUT, cast: 'martelada', aim: { x: boss.x, y: boss.y } }, 1 / 60);
      return hp - boss.hp;
    };
    expect(hit(5)).toBeGreaterThan(hit(1));
  });
});

/** Caçador automático: vai no monstro mais perto, ataca, usa poderes e poções. */
function hunter(s: ArenaState, secs: number) {
  const h = s.hero;
  const DT = 1 / 30;
  for (let t = 0; t < secs && s.phase === 'fight'; t += DT) {
    const target = nearestEnemy(s, h);
    const move = { x: 0, y: 0 };
    if (target) {
      const dx = target.x - h.x;
      const dy = target.y - h.y;
      const d = Math.hypot(dx, dy) || 1;
      const want = h.weapon.range === 'melee' ? h.weapon.reach * 0.7 + target.r : 4;
      const k = d > want ? 1 : d < want - 1 ? -1 : 0;
      move.x = (dx / d) * k;
      move.y = (dy / d) * k;
    }
    const item = h.hp < h.maxHp * 0.4 && h.items.pocao_vida > 0 ? 'pocao_vida' as const : h.mana < 15 && h.items.pocao_mana > 0 ? 'pocao_mana' as const : null;
    const cast = h.powerIds.find((id) => canCast(s, id)) ?? null;
    step(s, { move, aim: target ? { x: target.x, y: target.y } : null, attack: true, cast, item }, DT);
  }
  return s;
}

describe('caça', () => {
  const char = (classId: 'arquimago' | 'cavaleiro_hardware') => ({ ...SEED_CHARACTERS[0]!, classId });

  it('comuns enchem a barra; elites e chamados dão pontos; chamado só uma vez por dia', () => {
    const s = createHunt({ character: char('arquimago'), level: 3, capLeft: 30, tickets: [monsterFromQuest(SEED_QUESTS[4]!)], rewardable: ['q_demo_005'], seed: 2 });
    expect(s.mode).toBe('hunt');
    expect(s.enemies.some((e) => e.kind === 'elite' && e.questId === 'q_demo_005')).toBe(true);
    expect(s.enemies.filter((e) => e.kind === 'common').length).toBeGreaterThan(0);
    const ticket = s.enemies.find((e) => e.questId)!;
    ticket.hp = 1;
    ticket.x = s.hero.x + 1;
    ticket.y = s.hero.y;
    for (let i = 0; i < 60 && ticket.hp > 0; i++) step(s, { ...IDLE_INPUT, attack: true, aim: { x: ticket.x, y: ticket.y } }, 1 / 30);
    expect(s.hunt!.ticketKills).toEqual(['q_demo_005']);
    expect(s.hunt!.earned).toBeGreaterThanOrEqual(HUNT_RULES.ticketPoints);
  });

  it('respeita o limite diário', () => {
    const s = hunter(createHunt({ character: char('arquimago'), level: 5, capLeft: 3, seed: 4, practice: true }), 240);
    expect(s.hunt!.earned).toBeLessThanOrEqual(3);
  });

  it('ritmo (T95): ~0,3–1 ponto por minuto para quem joga bem (12/dia em ~25–30 min)', () => {
    for (const cls of ['arquimago', 'cavaleiro_hardware'] as const) {
      const s = hunter(createHunt({ character: char(cls), level: 3, capLeft: 999, seed: 7 }), 300);
      const perMin = s.hunt!.earned / (s.t / 60);
      expect(perMin, cls).toBeGreaterThan(0.3);
      expect(perMin, cls).toBeLessThan(1);
    }
  }, 60000);
});
