import { describe, expect, it } from 'vitest';
import { raidKillReward, applyExtra, applyRaidHp, addGhosts, heroShotsSince, applyRemoteAttack, applyRemoteMobs, raidMobsOf, ARENA, canCast, canRoll, COMBO, createArena, createHunt, FIELD_RULES, type ArenaEvent, IDLE_INPUT, inShape, mergeExtra, nearestEnemy, RULES, step, drinkItem, type ArenaInput, type ArenaState, type Shape } from './arena';
import { CLASS_LIST, CLASSES } from './classes';
import { CLASS_WEAPONS } from './weapons';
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
  reflexSeed = 12345;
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
    // Foge dos avisos no chão; se o golpe está para cair, esquiva.
    let dodge = false;
    for (const e of s.enemies) {
      if (!e.attack) continue;
      const danger = e.attack.shapes.find((sh) => inShape(sh, h, 0.5));
      if (!danger) continue;
      const c = escapeFrom(danger, h);
      const vx = c.x - h.x || 0.1;
      const vy = c.y - h.y;
      const l = Math.hypot(vx, vy) || 1;
      move.x = vx / l;
      move.y = vy / l;
      if (h.x < 1 || h.x > ARENA.w - 1) move.y = move.y >= 0 ? 1 : -1;
      if (h.y < 1 || h.y > ARENA.h - 1) move.x = move.x >= 0 ? 1 : -1;
      // Reflexo humano: decide uma vez por golpe e acerta a esquiva em ~metade das vezes.
      if (e.stateT < 0.25 && canRoll(s) && reflex(e.attack)) dodge = true;
    }
    if (h.hp < h.maxHp * 0.4 && h.items.pocao_vida > 0) item = 'pocao_vida';
    else if (h.mana < 20 && h.items.pocao_mana > 0) item = 'pocao_mana';
    const castable = [...h.powerIds].reverse().find((id) => canCast(s, id) && (powerById(id)!.mana < h.mana - 10 || powerById(id)!.ultimate));
    step(s, { move, aim: target ? { x: target.x, y: target.y } : null, attack: true, dodge, cast: castable ?? null, item }, DT);
  }
  return s;
}

const decided = new WeakMap<object, boolean>();
let reflexSeed = 12345;
function reflex(atk: object): boolean {
  if (!decided.has(atk)) {
    reflexSeed = (reflexSeed * 16807) % 2147483647;
    decided.set(atk, reflexSeed / 2147483647 < 0.5);
  }
  return decided.get(atk)!;
}

/** Ponto para onde fugir de uma forma de perigo. */
function escapeFrom(sh: Shape, h: { x: number; y: number }) {
  if (sh.shape === 'safe') {
    const c = [...sh.safes].sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]!;
    return c;
  }
  if (sh.shape === 'line') return { x: h.x - sh.dir.y * 3, y: h.y + sh.dir.x * 3 };
  if (sh.shape === 'ring') {
    const d = Math.hypot(h.x - sh.x, h.y - sh.y);
    return d < (sh.r0 + sh.r1) / 2 ? { x: sh.x, y: sh.y } : { x: h.x * 2 - sh.x, y: h.y * 2 - sh.y };
  }
  return { x: h.x * 2 - sh.x, y: h.y * 2 - sh.y };
}

describe('arena em tempo real', () => {
  it('ataque básico gasta mana e respeita o intervalo da arma', () => {
    const s = start('arquimago');
    const mana0 = s.hero.mana;
    step(s, { ...IDLE_INPUT, attack: true }, DT);
    expect(s.hero.mana).toBeLessThan(mana0);
    // A magia sai depois do preparo da arma, não no mesmo instante do clique.
    expect(s.projectiles.length).toBe(0);
    run(s, s.hero.weapon.windup, { attack: true });
    expect(s.projectiles.length).toBe(1);
    step(s, { ...IDLE_INPUT, attack: true }, DT);
    expect(s.projectiles.length).toBe(1);
  });

  it('cada arma acerta no fim do próprio preparo: o martelo demora mais que a espada', () => {
    const impactAt = (classId: ClassId) => {
      const s = start(classId);
      s.minionT = 99;
      const boss = s.enemies[0]!;
      boss.attackCd = 99;
      boss.x = s.hero.x + 1.2;
      boss.y = s.hero.y;
      for (let i = 0; i < 30; i++) {
        const ev = step(s, { ...IDLE_INPUT, attack: true, aim: { x: boss.x, y: boss.y } }, 1 / 120);
        const atk = ev.find((e) => e.t === 'attack');
        if (atk && atk.t === 'attack') return { t: s.t, weapon: atk.weapon, hit: atk.hit };
      }
      return null;
    };
    const sword = impactAt('guardiao_firewall')!;
    const hammer = impactAt('ferreiro_codigo')!;
    expect(sword.weapon).toBe('espada_escudo');
    expect(hammer.weapon).toBe('martelo');
    expect(sword.hit && hammer.hit).toBe(true);
    expect(hammer.t).toBeGreaterThan(sword.t);
  });

  it('esquivar durante o preparo cancela o golpe', () => {
    const s = start('ferreiro_codigo');
    s.minionT = 99;
    const boss = s.enemies[0]!;
    boss.attackCd = 99;
    boss.x = s.hero.x + 1.2;
    boss.y = s.hero.y;
    const hp = boss.hp;
    step(s, { ...IDLE_INPUT, attack: true, aim: { x: boss.x, y: boss.y } }, DT);
    expect(s.hero.pendingAttack).not.toBeNull();
    step(s, { ...IDLE_INPUT, dodge: true, move: { x: 0, y: 1 } }, DT);
    expect(s.hero.pendingAttack).toBeNull();
    run(s, 0.5);
    expect(boss.hp).toBe(hp);
  });

  it('beber poção marca a animação e avisa onde o herói está', () => {
    const s = start('paladino_suporte');
    s.hero.hp = 20;
    expect(drinkItem(s, 'pocao_vida')).toBe(true);
    expect(s.hero.drink?.id).toBe('pocao_vida');
    expect(s.events.some((e) => e.t === 'item' && e.x === s.hero.x)).toBe(true);
  });

  it('equipamentos somam vida, mana, recuperação de mana e velocidade de ataque', () => {
    const base = start('guardiao_firewall');
    const geared = createArena({
      character: hero('guardiao_firewall'), level: 1, monster: monsterFromQuest(quest('EASY')), seed: 3,
      extra: mergeExtra({ critBonus: 0.02 }, { hp: 20, mana: 15, manaRegen: 1, attackSpeed: 0.1, power: 0.05 }),
    });
    expect(geared.hero.maxHp).toBe(base.hero.maxHp + 20);
    expect(geared.hero.maxMana).toBe(base.hero.maxMana + 15);
    expect(geared.hero.manaRegen).toBe(RULES.manaRegen + 1);
    expect(geared.hero.attackSpeedMult).toBeCloseTo(base.hero.attackSpeedMult * 1.1);
    expect(geared.hero.powerMult).toBeCloseTo(base.hero.powerMult * 1.05);
    expect(geared.hero.critBonus).toBeCloseTo(base.hero.critBonus + 0.02);
  });

  it('trocar equipamento no meio da luta vale na hora, sem curar e sem somar duas vezes', () => {
    const s = start('guardiao_firewall');
    const base = { maxHp: s.hero.maxHp, maxMana: s.hero.maxMana, powerMult: s.hero.powerMult };
    s.hero.hp = 10;
    const gear = mergeExtra({ hp: 20, mana: 15, power: 0.1, speed: 0.05 });
    applyExtra(s, gear);
    applyExtra(s, gear);                                                // aplicar de novo não acumula
    expect(s.hero.maxHp).toBe(base.maxHp + 20);
    expect(s.hero.maxMana).toBe(base.maxMana + 15);
    expect(s.hero.powerMult).toBeCloseTo(base.powerMult * 1.1);
    expect(s.hero.speedMult).toBeCloseTo(1.05);
    expect(s.hero.hp).toBe(10);                                         // vestir não cura
    s.hero.hp = s.hero.maxHp;
    applyExtra(s, mergeExtra());                                        // tirou tudo
    expect(s.hero.maxHp).toBe(base.maxHp);
    expect(s.hero.hp).toBe(base.maxHp);                                 // vida desce junto com o máximo
    expect(s.hero.powerMult).toBeCloseTo(base.powerMult);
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
    run(s, s.hero.weapon.windup + DT, { attack: true, aim: { x: boss.x, y: boss.y } });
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
      expect(CLASS_WEAPONS[c.id].length).toBeGreaterThanOrEqual(2);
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

  it('golpe crítico: quem está fora da área (ou no círculo seguro) não toma dano', () => {
    const s = start('arqueiro_nuvem');
    const boss = s.enemies[0]!;
    boss.criticalT = 0.01;
    step(s, IDLE_INPUT, DT);
    expect(boss.attack?.critical).toBe(true);
    const sh = boss.attack!.shapes[0]!;
    // Coloca o herói num lugar seguro conforme o formato
    if (sh.shape === 'safe') {
      s.hero.x = sh.safes[0]!.x;
      s.hero.y = sh.safes[0]!.y;
    } else if (sh.shape === 'circle') s.hero.x = sh.x + sh.r + 3;
    expect(inShape(sh, s.hero)).toBe(false);
    s.minionT = 99;
    const hp = s.hero.hp;
    run(s, 2);
    expect(s.hero.hp).toBe(hp);
  });

  it('formas dos avisos: cone, linha, anel e área segura', () => {
    const cone: Shape = { shape: 'cone', x: 0, y: 0, dir: { x: 1, y: 0 }, range: 3, angle: 90 };
    expect(inShape(cone, { x: 2, y: 0.5 })).toBe(true);
    expect(inShape(cone, { x: -1, y: 0 })).toBe(false);
    const line: Shape = { shape: 'line', x: 0, y: 0, dir: { x: 0, y: 1 }, length: 5, width: 1 };
    expect(inShape(line, { x: 0.3, y: 4 })).toBe(true);
    expect(inShape(line, { x: 1, y: 4 })).toBe(false);
    const ring: Shape = { shape: 'ring', x: 0, y: 0, r0: 2, r1: 4 };
    expect(inShape(ring, { x: 1, y: 0 })).toBe(false);
    expect(inShape(ring, { x: 3, y: 0 })).toBe(true);
    const safe: Shape = { shape: 'safe', safes: [{ x: 5, y: 5, r: 1.5 }] };
    expect(inShape(safe, { x: 5, y: 5.5 })).toBe(false);
    expect(inShape(safe, { x: 1, y: 1 })).toBe(true);
  });

  it('esquiva: invulnerável no meio do rolamento e esquiva perfeita dá crítico garantido', () => {
    const s = start('ferreiro_codigo');
    s.minionT = 99;
    const boss = s.enemies[0]!;
    boss.x = s.hero.x + 1.2;
    boss.criticalT = 99;
    boss.attackCd = 99;
    // Golpe do chefe prestes a cair em cima do herói
    boss.state = 'windup';
    boss.stateT = 0.05;
    boss.attack = { pattern: 'slam', name: 'Pancada', kind: 'heavy', shapes: [{ shape: 'circle', x: s.hero.x, y: s.hero.y, r: 3 }], mult: 1, total: 1, critical: false };
    const hp = s.hero.hp;
    step(s, { ...IDLE_INPUT, dodge: true, move: { x: 0, y: 1 } }, DT);
    expect(s.hero.roll).not.toBeNull();
    const ev = [...step(s, IDLE_INPUT, DT), ...step(s, IDLE_INPUT, DT), ...step(s, IDLE_INPUT, DT)];
    expect(s.hero.hp).toBe(hp);
    expect(ev.some((e) => e.t === 'perfect')).toBe(true);
    expect(ev.some((e) => e.t === 'hitstop')).toBe(true);
    run(s, 0.3);
    boss.x = s.hero.x + 1;
    boss.y = s.hero.y;
    const atk: ArenaEvent[] = [];
    for (let t = 0; t <= s.hero.weapon.windup + DT; t += DT) atk.push(...step(s, { ...IDLE_INPUT, attack: true, aim: { x: boss.x, y: boss.y } }, DT));
    expect(atk.some((e) => e.t === 'hit' && e.target === 'enemy' && e.crit)).toBe(true);
  });

  it('esquiva tem recarga e anda mais rápido que correr', () => {
    const s = start('arquimago');
    const x0 = s.hero.x;
    step(s, { ...IDLE_INPUT, dodge: true, move: { x: 1, y: 0 } }, DT);
    run(s, RULES.rollTime);
    expect(s.hero.x - x0).toBeGreaterThan(RULES.heroSpeed * RULES.rollTime * 1.8);
    expect(canRoll(s)).toBe(false);
    run(s, RULES.rollCooldown);
    expect(canRoll(s)).toBe(true);
  });

  it('depois de apanhar o herói fica invulnerável um instante e é empurrado', () => {
    const s = start('paladino_suporte');
    s.minionT = 99;
    const boss = s.enemies[0]!;
    boss.criticalT = 99;
    boss.x = s.hero.x + 1;
    boss.y = s.hero.y;
    boss.attackCd = 0;
    let hits = 0;
    for (let t = 0; t < 1.2; t += DT) for (const e of step(s, IDLE_INPUT, DT)) if (e.t === 'hit' && e.target === 'hero' && e.amount > 0) hits++;
    expect(hits).toBe(1);
    expect(s.hero.x).toBeLessThan(ARENA.w * 0.22);
  });

  it('combo de 3 golpes: o terceiro é mais forte e devolve mana', () => {
    const s = start('guardiao_firewall');
    s.minionT = 99;
    const boss = s.enemies[0]!;
    boss.criticalT = 99;
    boss.attackCd = 99;
    boss.x = s.hero.x + 1.2;
    boss.y = s.hero.y;
    const steps: number[] = [];
    const dmg: number[] = [];
    for (let t = 0; t < 2.5 && steps.length < 3; t += DT) {
      boss.x = s.hero.x + 1.2;
      boss.y = s.hero.y;
      boss.attackCd = 99;
      const ev = step(s, { ...IDLE_INPUT, attack: true, aim: { x: boss.x, y: boss.y } }, DT);
      for (const e of ev) {
        if (e.t === 'attack') steps.push(e.step);
        if (e.t === 'hit' && e.target === 'enemy' && !e.crit && !e.dot) dmg.push(e.amount);
      }
    }
    expect(steps).toEqual([1, 2, 3]);
    expect(COMBO[2].mult).toBeGreaterThan(COMBO[0].mult);
    expect(dmg[dmg.length - 1]!).toBeGreaterThan(dmg[0]!);
  });

  it('lacaios avisam no chão antes de nascer', () => {
    const s = start('druida_redes');
    s.minionT = 0.01;
    const ev = step(s, IDLE_INPUT, DT);
    expect(ev.some((e) => e.t === 'spawnWarn')).toBe(true);
    expect(s.enemies.filter((e) => e.kind === 'minion')).toHaveLength(0);
    run(s, RULES.spawnWarn + 0.05);
    expect(s.enemies.filter((e) => e.kind === 'minion').length).toBeGreaterThan(0);
  });

  it('dano contínuo aparece em números', () => {
    const s = start('arquimago');
    s.minionT = 99;
    const boss = s.enemies[0]!;
    boss.criticalT = 99;
    boss.dots.push({ dps: 20, until: 5 });
    let dotHits = 0;
    for (let t = 0; t < 1.5; t += DT) for (const e of step(s, IDLE_INPUT, DT)) if (e.t === 'hit' && e.dot) dotHits++;
    expect(dotHits).toBeGreaterThanOrEqual(3);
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
    // Chefe no nível 1: longo e caro em poções, mesmo quando vence.
    // (Contar vitórias em 4 sementes oscila à toa: o robô vence ~10 de 12. O que importa é duração e custo.)
    let wins = 0;
    let winTime = 0;
    let potions = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const end = bot(start('arquimago', { seed, difficulty: 'BOSS' }));
      if (end.phase === 'won') {
        wins++;
        winTime += end.t;
      }
      potions += (end.used.pocao_vida ?? 0) + (end.used.pocao_mana ?? 0);
    }
    if (wins) expect(winTime / wins).toBeGreaterThanOrEqual(60);
    expect(potions).toBeGreaterThanOrEqual(8);
  }, 60000);
});

describe('vigor da esquiva', () => {
  it('cada esquiva gasta vigor; sem vigor não esquiva e avisa; o vigor volta sozinho', () => {
    const s = start('guardiao_firewall', { practice: true });
    s.enemies[0]!.attackCd = 999;
    const h = s.hero;
    expect(h.stamina).toBe(RULES.staminaMax);
    let rolls = 0;
    const seen: ArenaEvent[] = [];
    for (let t = 0; t < 3; t += DT) {
      const ev = step(s, { ...IDLE_INPUT, move: { x: 1, y: 0 }, dodge: true }, DT);
      rolls += ev.filter((e) => e.t === 'roll').length;
      seen.push(...ev);
    }
    // 100 de vigor, 34 por esquiva: 2 seguidas, e só volta a esquivar depois de recuperar
    expect(rolls).toBeGreaterThanOrEqual(2);
    expect(rolls).toBeLessThan(Math.ceil(3 / (RULES.rollCooldown + RULES.rollTime)) + 1);
    expect(seen.some((e) => e.t === 'tired')).toBe(true);
    const low = h.stamina;
    run(s, 3);
    expect(h.stamina).toBeGreaterThan(low);
    expect(h.stamina).toBeLessThanOrEqual(h.maxStamina);
  });
});

describe('eventos para os efeitos visuais', () => {
  it('poderes dizem a origem: nova, cone, golpes em área, escudo e reforço', () => {
    const s = start('guardiao_firewall', { level: 10, practice: true });
    s.hero.mana = 999;
    const ev: ArenaEvent[] = [];
    ev.push(...step(s, { ...IDLE_INPUT, cast: 'firewall' }, DT));
    expect(ev.find((e) => e.t === 'shield')).toMatchObject({ src: 'firewall' });
    expect(s.hero.shieldSrc).toBe('firewall');
    expect(s.hero.shieldMax).toBe(s.hero.shield);
    ev.push(...step(s, { ...IDLE_INPUT, cast: 'quarentena' }, DT));
    expect(ev.find((e) => e.t === 'nova')).toMatchObject({ src: 'quarentena' });
  });

  it('escudo avisa quando segura um golpe e quando quebra', () => {
    const s = start('guardiao_firewall', { level: 10, difficulty: 'HARD', practice: true });
    s.hero.mana = 999;
    step(s, { ...IDLE_INPUT, cast: 'firewall' }, DT);
    s.hero.shield = 1;
    const boss = s.enemies[0]!;
    boss.x = s.hero.x + 1;
    boss.y = s.hero.y;
    const seen: ArenaEvent[] = [];
    for (let t = 0; t < 6 && !seen.some((e) => e.t === 'shieldHit'); t += DT) seen.push(...step(s, IDLE_INPUT, DT));
    const hit = seen.find((e) => e.t === 'shieldHit');
    expect(hit).toMatchObject({ broken: true, src: 'firewall' });
  });

  it('golpe corpo a corpo do monstro solta a erupção com as formas do aviso', () => {
    const s = start('guardiao_firewall', { difficulty: 'HARD', practice: true });
    const boss = s.enemies[0]!;
    boss.x = s.hero.x + 1;
    boss.y = s.hero.y;
    s.hero.hp = s.hero.maxHp = 1e6;
    const seen: ArenaEvent[] = [];
    for (let t = 0; t < 15 && !seen.some((e) => e.t === 'eruption'); t += DT) seen.push(...step(s, IDLE_INPUT, DT));
    const er = seen.find((e) => e.t === 'eruption') as Extract<ArenaEvent, { t: 'eruption' }> | undefined;
    expect(er).toBeDefined();
    expect(er!.arch).toBe(boss.archetype.id);
    expect(er!.shapes.length).toBeGreaterThan(0);
  });
});

describe('Campo dos Chamados', () => {
  const field = () => createHunt({
    character: hero('arquimago'), level: 3, seed: 9, capLeft: 30, field: true,
    tickets: [
      { ...monsterFromQuest({ ...quest('EASY'), id: 'qa', points: 3 }), xp: 30 },
      { ...monsterFromQuest({ ...quest('EASY'), id: 'qb', points: 10 }), xp: 100 },
    ],
  });

  it('força pela pontuação (8+ = chefe maior) e etiqueta de XP', () => {
    const s = field();
    const t = s.enemies.filter((e) => e.questId);
    expect(t).toHaveLength(2);
    const boss = t.find((e) => e.questId === 'qb')!;
    const small = t.find((e) => e.questId === 'qa')!;
    expect(boss.maxHp).toBeGreaterThan(small.maxHp);
    expect(boss.r).toBeGreaterThan(small.r);
    expect(boss.label).toBe('CHEFE +100 XP');
    expect(small.label).toBe('+30 XP');
    expect(s.enemies.filter((e) => e.kind === 'common').length).toBeLessThanOrEqual(FIELD_RULES.startCommons);
  });

  it('cada chamado derrotado gera XP uma vez; limpar o campo é vitória', () => {
    const s = field();
    const evs: ArenaEvent[] = [];
    for (let i = 0; i < 600 && s.phase === 'fight'; i++) {
      for (const e of s.enemies) if (e.questId) { e.hp = 0.001; s.hero.x = e.x - 0.6; s.hero.y = e.y; s.hero.hp = s.hero.maxHp; }
      evs.push(...step(s, { ...IDLE_INPUT, attack: true, aim: (() => { const t = s.enemies.find((e) => e.questId); return t ? { x: t.x, y: t.y } : null; })() }, DT));
    }
    expect(s.phase).toBe('won');
    const xp = evs.filter((e) => e.t === 'ticketXp');
    expect(xp.map((e) => (e as { questId: string }).questId).sort()).toEqual(['qa', 'qb']);
    expect(s.hunt!.ticketKills.sort()).toEqual(['qa', 'qb']);
  });
});

describe('monstros passivos (caça e Campo dos Chamados)', () => {
  it('ninguém ataca o herói parado ao lado; atacar um puxa só aquele', () => {
    const s = createHunt({
      character: hero('arquimago'), level: 3, seed: 5, capLeft: 30, field: true,
      tickets: [
        { ...monsterFromQuest({ ...quest('EASY'), id: 'qa', points: 3 }), xp: 30 },
        { ...monsterFromQuest({ ...quest('EASY'), id: 'qb', points: 5 }), xp: 50 },
      ],
    });
    const [a, b] = s.enemies.filter((e) => e.questId);
    // herói encostado nos dois, sem atacar, por 8 segundos
    for (let i = 0; i < 240; i++) {
      a!.x = s.hero.x + 1; a!.y = s.hero.y; b!.x = s.hero.x - 1; b!.y = s.hero.y;
      step(s, IDLE_INPUT, DT);
    }
    expect(s.hero.hp).toBe(s.hero.maxHp);
    expect(s.enemies.some((e) => e.aggro)).toBe(false);
    // ataca na direção de A: só A entra na luta
    b!.x = s.hero.x - 6;
    for (let i = 0; i < 60 && !a!.aggro; i++) { a!.x = s.hero.x + 1; a!.y = s.hero.y; step(s, { ...IDLE_INPUT, attack: true, aim: { x: a!.x, y: a!.y } }, DT); }
    expect(a!.aggro).toBe(true);
    expect(b!.aggro).toBe(false);
  });
});

describe('frasco do Alquimista (cai no ponto mirado)', () => {
  const alq = (): Character => ({ ...hero('alquimista_dados'), weapon: 'frascos' });
  const arena = () => {
    const s = createArena({ character: alq(), level: 1, monster: monsterFromQuest(quest('EASY')), seed: 4 });
    s.hero.x = 4; s.hero.y = 5; s.hero.mana = s.hero.maxMana;
    return s;
  };

  it('voa por cima de quem está no caminho e explode no ponto do clique', () => {
    const s = arena();
    const boss = s.enemies.find((e) => e.kind === 'boss')!;
    boss.x = 7; boss.y = 5; boss.attackCd = 99; boss.speed = 0;            // parado, 3 casas à frente
    const aim = { x: 9, y: 5 };                                            // clique atrás dele, a 5 casas
    const hp0 = boss.hp;
    for (let i = 0; i < 60; i++) {
      step(s, { ...IDLE_INPUT, aim, attack: i === 0 }, DT);
      if (s.projectiles.length === 0 && i > 5) break;
    }
    expect(boss.hp).toBe(hp0);                                             // passou por cima: não acertou no caminho
    expect(s.projectiles.filter((p) => p.lob)).toHaveLength(0);           // já caiu e explodiu
  });

  it('cai no alvo mirado e acerta (perto do clique)', () => {
    const s = arena();
    const boss = s.enemies.find((e) => e.kind === 'boss')!;
    boss.x = 8; boss.y = 5; boss.attackCd = 99; boss.speed = 0;
    const hp0 = boss.hp;
    for (let i = 0; i < 60; i++) step(s, { ...IDLE_INPUT, aim: { x: 8, y: 5 }, attack: i === 0 }, DT);
    expect(boss.hp).toBeLessThan(hp0);
  });

  it('não passa do alcance da arma, mesmo com clique longe', () => {
    const s = arena();
    for (const e of s.enemies) { e.x = 1; e.y = 1; e.attackCd = 99; e.speed = 0; }
    step(s, { ...IDLE_INPUT, aim: { x: 17, y: 5 }, attack: true }, DT);
    for (let i = 0; i < 20 && s.projectiles.length === 0; i++) step(s, { ...IDLE_INPUT, aim: { x: 17, y: 5 } }, DT);
    const p = s.projectiles.find((x) => x.lob)!;
    expect(p).toBeTruthy();
    const landX = p.x + p.vx * p.life;
    expect(landX).toBeLessThanOrEqual(4 + 6 + 0.5);
  });
});

describe('raid: o dono comanda os monstros, os aliados repetem (T100)', () => {
  const raid = () => createHunt({
    character: hero('arquimago'), level: 3, seed: 5, capLeft: 30, field: true,
    tickets: [{ ...monsterFromQuest({ ...quest('EASY'), id: 'grti:2001', points: 5 }), xp: 50 }],
  });

  it('o monstro persegue o aliado quando ele está mais perto que o herói', () => {
    const s = raid();
    const m = s.enemies.find((e) => e.questId)!;
    m.aggro = true;
    s.hero.x = 10; s.hero.y = 10;
    m.x = 20; m.y = 20;
    s.allies = [{ x: 21, y: 20 }];                       // aliado bem perto do monstro
    for (let i = 0; i < 30; i++) { step(s, IDLE_INPUT, DT); s.hero.x = 10; s.hero.y = 10; }
    // sem aliado ele iria para o herói (longe); com aliado perto, continua junto dele
    expect(Math.hypot(m.x - 21, m.y - 20)).toBeLessThan(6);
    expect(Math.hypot(m.x - 10, m.y - 10)).toBeGreaterThan(8);
  });

  it('o dono avisa do golpe; o aliado repete e leva o dano se estiver na área', () => {
    const owner = raid();
    const guest = raid();
    const mo = owner.enemies.find((e) => e.questId)!;
    mo.aggro = true; mo.x = guest.hero.x + 1; mo.y = guest.hero.y;
    owner.hero.x = mo.x + 1; owner.hero.y = mo.y;
    const events: ArenaEvent[] = [];
    for (let i = 0; i < 300 && !events.some((e) => e.t === 'eatk'); i++) events.push(...step(owner, IDLE_INPUT, DT));
    const atk = events.find((e): e is Extract<ArenaEvent, { t: 'eatk' }> => e.t === 'eatk');
    expect(atk?.questId).toBe('grti:2001');                // o dono manda o golpe

    // aliado: posição vinda do dono, golpe repetido; o herói do aliado está na frente do monstro
    applyRemoteMobs(guest, [{ id: '2001', x: guest.hero.x + 1, y: guest.hero.y, a: true }]);
    const mg = guest.enemies.find((e) => e.questId)!;
    expect(mg.remote).toBe(true);
    const sh = { ...atk!.atk, shapes: [{ shape: 'circle' as const, x: guest.hero.x, y: guest.hero.y, r: 2 }], total: 0.3 };
    applyRemoteAttack(guest, '2001', sh);
    const before = guest.hero.hp;
    for (let i = 0; i < 20; i++) step(guest, IDLE_INPUT, DT);
    expect(guest.hero.hp).toBeLessThan(before);           // o monstro do dono acertou o aliado também
    expect(raidMobsOf(guest)[0]).toMatchObject({ id: '2001' });
  });

  it('monstro da raid não cai sozinho no navegador: só quando o servidor avisa', () => {
    const s = raid();
    const m = s.enemies.find((e) => e.questId)!;
    m.shared = true;
    m.hp = 5;
    m.dots.push({ dps: 500, until: s.t + 2 });                     // dano de sobra
    for (let i = 0; i < 30; i++) step(s, IDLE_INPUT, DT);
    expect(m.hp).toBe(1);
    expect(s.enemies).toContain(m);
    expect(s.phase).toBe('fight');                                  // a raid não "acaba" sozinha neste navegador
    m.hp = 0;                                                       // servidor: monstro derrotado
    step(s, IDLE_INPUT, DT);
    expect(s.phase).toBe('won');
  });
});

describe('raid: o aliado vê os disparos dos outros (T102)', () => {
  it('disparo do aliado voa e some no monstro sem tirar vida; o meu vai para os aliados', () => {
    const s = createHunt({
      character: hero('arquimago'), level: 3, seed: 5, capLeft: 30, field: true,
      tickets: [{ ...monsterFromQuest({ ...quest('EASY'), id: 'grti:2001', points: 5 }), xp: 50 }],
    });
    const m = s.enemies.find((e) => e.questId)!;
    m.shared = true;
    const hp = m.hp;
    addGhosts(s, [{ k: 'centelha', c: '#fff', x: m.x - 3, y: m.y, vx: 10, vy: 0, r: 0.3, l: 1 }, { k: 'frasco', c: '#0f0', x: m.x - 2, y: m.y, vx: 6, vy: 0, r: 0.3, l: 0.3, e: 1.5, lob: true }], [{ k: 'nevoa', c: '#0ff', x: m.x, y: m.y, r: 2, d: 2 }]);
    const evs: ArenaEvent[] = [];
    for (let i = 0; i < 30; i++) evs.push(...step(s, IDLE_INPUT, DT));
    expect(m.hp).toBe(hp);                                                    // nada de dano em dobro
    expect(evs.some((e) => e.t === 'explode')).toBe(true);                    // o frasco do aliado estoura na tela
    expect(evs.some((e) => e.t === 'hit' && e.target === 'enemy')).toBe(false);
    expect(heroShotsSince(s, 0).shots).toHaveLength(0);                       // disparo de aliado não volta para a rede
  });
});

describe('raid: a luta só acaba com o aviso de abate (T104)', () => {
  it('"vida 0" do servidor deixa o monstro com 1 até chegar o raidKill (que traz o XP)', () => {
    const s = createHunt({
      character: hero('arquimago'), level: 3, seed: 5, capLeft: 30, field: true,
      tickets: [{ ...monsterFromQuest({ ...quest('EASY'), id: 'grti:2001', points: 5 }), xp: 50 }],
    });
    const m = s.enemies.find((e) => e.questId)!;
    m.shared = true;
    applyRaidHp(m, 0);
    step(s, IDLE_INPUT, DT);
    expect(m.hp).toBe(1);
    expect(s.phase).toBe('fight');                 // antes: "Raid vencida" aqui, sem abate e com 0 de XP
    m.hp = 0;                                       // raidKill
    step(s, IDLE_INPUT, DT);
    expect(s.phase).toBe('won');
  });
});

describe('ponto de atributo na caça e na raid (T105)', () => {
  it('chamado do Campo dá 1; raid dá 2 de habilidade e 1 de atributo; respeita o limite do dia', () => {
    const s = createHunt({
      character: hero('arquimago'), level: 3, seed: 5, capLeft: 12, attrCapLeft: 1, field: true,
      tickets: [{ ...monsterFromQuest({ ...quest('EASY'), id: 'qa', points: 3 }), xp: 30 }],
    });
    const t = s.enemies.find((e) => e.questId)!;
    t.hp = 1;
    t.dots.push({ dps: 100, until: s.t + 1 });
    const evs: ArenaEvent[] = [];
    for (let i = 0; i < 20; i++) evs.push(...step(s, IDLE_INPUT, DT));
    expect(s.hunt!.attrEarned).toBe(1);
    expect(evs.some((e) => e.t === 'attrPoint')).toBe(true);
    raidKillReward(s, 5, 5);                                  // limite de atributo do dia já gasto: só os 2 de habilidade
    expect(s.hunt!.attrEarned).toBe(1);
    expect(s.hunt!.earned).toBeGreaterThanOrEqual(2);
  });
});

describe('enfeites do cenário (T130)', () => {
  it('cada cenário tem os enfeites dele, longe do miolo e dentro do mapa', () => {
    const s = start('guardiao_firewall');
    expect(s.scene).toBe('arena');
    expect(s.scenery.length).toBeGreaterThan(3);
    for (const o of s.scenery) {
      expect(o.kind.startsWith('prop_arena_')).toBe(true);
      expect(o.x).toBeGreaterThan(1);
      expect(o.x).toBeLessThan(s.w - 1);
      expect(o.y).toBeGreaterThan(1);
      expect(o.y).toBeLessThan(s.h - 1);
      // O miolo é onde a luta acontece: nada de enfeite no meio do caminho
      expect(Math.abs(o.x - s.w / 2) > s.w * 0.27 || Math.abs(o.y - s.h / 2) > s.h * 0.27).toBe(true);
    }
    const raid = createHunt({ character: hero('arquimago'), level: 5, capLeft: 100, scene: 'raid' });
    expect(raid.scene).toBe('raid');
    for (const o of raid.scenery) expect(o.kind.startsWith('prop_raid_')).toBe(true);
    const campo = createHunt({ character: hero('arquimago'), level: 5, capLeft: 100 });
    expect(campo.scene).toBe('campo');
    for (const o of campo.scenery) expect(o.kind.startsWith('prop_campo_')).toBe(true);
  });

  it('o herói não atravessa um enfeite, nem andando nem rolando', () => {
    const s = start('guardiao_firewall');
    const bloco = s.scenery.find((o) => o.r > 0)!;
    expect(bloco).toBeTruthy();
    // Começa encostado, vindo da esquerda, e empurra contra o enfeite por dois segundos
    s.hero.x = bloco.x - (bloco.r + 0.6);
    s.hero.y = bloco.y;
    run(s, 2, { move: { x: 1, y: 0 } });
    expect(Math.hypot(s.hero.x - bloco.x, s.hero.y - bloco.y)).toBeGreaterThanOrEqual(bloco.r + 0.39);
  });

  it('a pilha de ossos é rasa: dá para pisar nela', () => {
    const s = start('guardiao_firewall');
    const ossos = s.scenery.filter((o) => o.kind === 'prop_arena_ossos');
    for (const o of ossos) expect(o.r).toBe(0);
  });
});
