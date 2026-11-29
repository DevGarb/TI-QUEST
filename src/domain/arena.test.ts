import { describe, expect, it } from 'vitest';
import { ARENA, canCast, createArena, IDLE_INPUT, nearestEnemy, RULES, step, drinkItem, type ArenaInput, type ArenaState } from './arena';
import { CLASS_LIST, CLASSES } from './classes';
import { monsterFromQuest } from './monsters';
import { POWERS, powerById, powersOf } from './powers';
import { SEED_CHARACTERS } from './seed';
import type { Character, ClassId, Quest } from './types';

const DT = 1 / 30;
const hero = (classId: ClassId): Character => ({ ...SEED_CHARACTERS[0]!, id: `h_${classId}`, classId });
const quest = (difficulty: Quest['difficulty'], title = 'Assunto qualquer'): Quest => ({
  id: `q_${difficulty}`, type: 'TICKET', title, description: '', region: 'Torre', assignedCharacterIds: [], status: 'ASSIGNED',
  difficulty, xpReward: 100, evidenceRequired: true, source: 'MOCK',
});
const start = (classId: ClassId, o: { level?: number; difficulty?: Quest['difficulty']; seed?: number; practice?: boolean } = {}) =>
  createArena({ character: hero(classId), level: o.level ?? 1, monster: monsterFromQuest(quest(o.difficulty ?? 'EASY')), seed: o.seed ?? 3, practice: o.practice });

function run(s: ArenaState, secs: number, input: Partial<ArenaInput> = {}) {
  for (let t = 0; t < secs && s.phase === 'fight'; t += DT) step(s, { ...IDLE_INPUT, ...input }, DT);
  return s;
}

/** Jogador automático razoável: mantém distância (ou encosta, se for corpo a corpo), foge do aviso no chão, usa poderes e poções. */
function bot(s: ArenaState, maxSecs: number = RULES.timeLimit): ArenaState {
  const h = s.hero;
  const melee = h.weapon.range === 'melee';
  for (let t = 0; t < maxSecs && s.phase === 'fight'; t += DT) {
    const target = nearestEnemy(s, h);
    const move = { x: 0, y: 0 };
    let item: ArenaInput['item'] = null;
    if (target) {
      const dx = target.x - h.x;
      const dy = target.y - h.y;
      const d = Math.hypot(dx, dy) || 1;
      const want = melee ? h.weapon.reach * 0.7 + target.r : 4.5;
      const k = d > want ? 1 : d < want - 1 ? -1 : 0;
      move.x = (dx / d) * k;
      move.y = (dy / d) * k;
    }
    // Foge dos avisos de golpe no chão.
    for (const e of s.enemies) {
      if (e.attack && Math.hypot(h.x - e.attack.x, h.y - e.attack.y) < e.attack.r + 0.8) {
        const vx = h.x - e.attack.x || 0.1;
        const vy = h.y - e.attack.y;
        const l = Math.hypot(vx, vy) || 1;
        move.x = vx / l;
        move.y = vy / l;
        // Encostado na parede: anda de lado.
        if (h.x < 1 || h.x > ARENA.w - 1) move.y = move.y >= 0 ? 1 : -1;
        if (h.y < 1 || h.y > ARENA.h - 1) move.x = move.x >= 0 ? 1 : -1;
      }
    }
    if (h.hp < h.maxHp * 0.4 && h.items.pocao_vida > 0) item = 'pocao_vida';
    else if (h.mana < 20 && h.items.pocao_mana > 0) item = 'pocao_mana';
    const castable = [...h.powerIds].reverse().find((id) => canCast(s, id) && (powerById(id)!.mana < h.mana - 10 || powerById(id)!.ultimate));
    step(s, { move, aim: target ? { x: target.x, y: target.y } : null, attack: true, cast: castable ?? null, item }, DT);
  }
  return s;
}

describe('arena em tempo real', () => {
  it('ataque básico gasta mana e respeita o intervalo da arma', () => {
    const s = start('arquimago');
    const mana0 = s.hero.mana;
    step(s, { ...IDLE_INPUT, attack: true }, DT);
    expect(s.hero.mana).toBeLessThan(mana0);
    expect(s.projectiles.length).toBe(1);
    step(s, { ...IDLE_INPUT, attack: true }, DT);
    expect(s.projectiles.length).toBe(1);
  });

  it('sem mana não ataca e avisa', () => {
    const s = start('ferreiro_codigo');
    s.hero.mana = 0.5;
    const ev = step(s, { ...IDLE_INPUT, attack: true }, DT);
    expect(ev.some((e) => e.t === 'warn')).toBe(true);
    expect(ev.some((e) => e.t === 'attack')).toBe(false);
  });

  it('golpe corpo a corpo acerta quem está perto e na frente', () => {
    const s = start('guardiao_firewall');
    const boss = s.enemies[0]!;
    boss.x = s.hero.x + 1.2;
    boss.y = s.hero.y;
    const hp = boss.hp;
    step(s, { ...IDLE_INPUT, attack: true, aim: { x: boss.x, y: boss.y } }, DT);
    expect(boss.hp).toBeLessThan(hp);
  });

  it('poções recuperam e são descontadas; não gasta à toa', () => {
    const s = start('paladino_suporte');
    expect(drinkItem(s, 'pocao_vida')).toBe(false);
    s.hero.hp = 20;
    expect(drinkItem(s, 'pocao_vida')).toBe(true);
    expect(s.hero.hp).toBe(80);
    expect(s.hero.items.pocao_vida).toBe(2);
    expect(s.used.pocao_vida).toBe(1);
    s.hero.hp = 20;
    expect(drinkItem(s, 'pocao_vida')).toBe(false); // recarga de 1 s
  });

  it('poder gasta mana, entra em recarga e só libera no nível (ou no treino)', () => {
    expect(start('druida_redes').hero.powerIds).toEqual(['raiz']);
    expect(start('druida_redes', { practice: true }).hero.powerIds).toHaveLength(4);
    const s = start('druida_redes');
    step(s, { ...IDLE_INPUT, cast: 'raiz' }, DT);
    expect(s.hero.mana).toBeLessThan(s.hero.maxMana);
    expect(canCast(s, 'raiz')).toBe(false);
    run(s, 3.1);
    expect(canCast(s, 'raiz')).toBe(true);
  });

  it('todas as classes têm arma e 4 poderes; todo poder funciona no motor', () => {
    expect(CLASS_LIST).toHaveLength(10);
    for (const c of CLASS_LIST) {
      expect(c.weapon.damage).toBeGreaterThan(0);
      expect(powersOf(c.id)).toHaveLength(4);
    }
    for (const p of POWERS) {
      const s = start(p.classId, { practice: true, level: 8 });
      const boss = s.enemies[0]!;
      boss.x = s.hero.x + 2;
      const ev = step(s, { ...IDLE_INPUT, cast: p.id, aim: { x: boss.x, y: boss.y } }, DT);
      expect(ev.some((e) => e.t === 'cast' && e.powerId === p.id), p.id).toBe(true);
      run(s, 2, { aim: { x: boss.x, y: boss.y } });
    }
  });

  it('aviso no chão: quem sai do círculo não toma o golpe crítico', () => {
    const s = start('arqueiro_nuvem');
    const boss = s.enemies[0]!;
    boss.criticalT = 0.01;
    step(s, IDLE_INPUT, DT);
    expect(boss.attack?.kind).toBe('critical');
    s.hero.x = boss.attack!.x + 5; // saiu do círculo
    const hp = s.hero.hp;
    run(s, 1.5);
    expect(s.hero.hp).toBeGreaterThanOrEqual(hp - RULES.minionDamage * 2);
  });

  it('é determinística com a mesma semente', () => {
    const a = bot(start('oraculo_ia', { seed: 9 }), 20);
    const b = bot(start('oraculo_ia', { seed: 9 }), 20);
    expect(a.enemies.map((e) => Math.round(e.hp))).toEqual(b.enemies.map((e) => Math.round(e.hp)));
    expect(a.hero.hp).toBe(b.hero.hp);
  });

  it('vencer encerra a luta, recolhe o que caiu e não fala de XP', () => {
    const s = start('arquimago');
    s.pickups.push({ id: 99, x: 1, y: 1, kind: 'gold', amount: 4, born: 0 });
    s.enemies[0]!.hp = 1;
    s.enemies[0]!.x = s.hero.x + 1;
    run(s, 2, { attack: true });
    expect(s.phase).toBe('won');
    expect(s.loot.gold).toBeGreaterThanOrEqual(4);
    expect(Object.keys(s)).not.toContain('xp');
  });

  it('balanceamento: nível 1 vence monstro Fraco; chefe exige nível alto', () => {
    for (const c of CLASS_LIST) {
      let easy = 0;
      for (let seed = 1; seed <= 6; seed++) if (bot(start(c.id, { seed })).phase === 'won') easy++;
      expect(easy, `${CLASSES[c.id].name} nv1 x Fraco`).toBeGreaterThanOrEqual(4);
    }
    let bossLow = 0;
    for (let seed = 1; seed <= 4; seed++) if (bot(start('arquimago', { seed, difficulty: 'BOSS' })).phase === 'won') bossLow++;
    expect(bossLow).toBeLessThanOrEqual(2);
  }, 60000);
});
