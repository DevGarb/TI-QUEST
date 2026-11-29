/**
 * Combate em tempo real na arena (PvE): o herói anda livremente, ataca à vontade gastando mana,
 * usa poderes com recarga e bebe poções. O monstro do chamado avisa os golpes no chão antes de bater.
 *
 * Regras do produto (GDD §5): a batalha é recreativa. Vencer não dá XP e perder não tira nada.
 * Moedas e itens são do jogo e nunca viram XP nem avaliação.
 *
 * O motor é puro (sem React nem canvas) e determinístico: a aleatoriedade vem de uma semente no estado.
 * `step` avança a simulação em `dt` segundos e devolve os eventos (para efeitos visuais e sons).
 * Por desempenho, `step` altera o estado recebido.
 */
import { CLASSES } from './classes';
import { computeAttributes } from './progression';
import { isUnlocked, powerById, powersOf, type Power, type PowerEffect } from './powers';
import { ITEMS, STARTER_WALLET, type Inventory, type ItemId, type Loot } from './items';
import type { Monster, MonsterArchetype } from './monsters';
import type { AttributeId, Character, ClassId, Element, Weapon } from './types';

export type Vec = { x: number; y: number };

/** Tamanho da arena em casas. */
export const ARENA = { w: 18, h: 11 } as const;

/** Números do combate [PROPOSTO — balancear no piloto]. */
export const RULES = {
  heroHp: 100,
  heroHpPerLevel: 12,
  heroMana: 100,
  heroManaPerLevel: 6,
  manaRegen: 2.5,
  basicManaCost: 2,
  heroSpeed: 4.2,
  heroRadius: 0.35,
  critChance: 0.05,
  critMult: 2,
  weaknessMult: 1.5,
  markMult: 1.25,
  itemCooldown: 1,
  minionEvery: 6,
  minionMax: 5,
  minionHp: 34,
  minionDamage: 5,
  criticalEvery: 8,
  criticalMult: 2.5,
  timeLimit: 300,
} as const;

/** Atributo que fortalece cada elemento. */
export const ELEMENT_ATTRIBUTE: Record<Element, AttributeId> = {
  arcano: 'automacao',
  luz: 'infraestrutura',
  natureza: 'infraestrutura',
  engenho: 'desenvolvimento',
  sabedoria: 'diagnostico',
};

/* ───────────────────────── tipos ───────────────────────── */

export type Dir = 'up' | 'down' | 'left' | 'right';

type Buff = { until: number; damage?: number; speed?: number; attackSpeed?: number; crit?: number; armor?: number };

export type HeroState = {
  id: string;
  name: string;
  classId: ClassId;
  level: number;
  weapon: Weapon;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  shield: number;
  shieldUntil: number;
  reflect: number;
  aim: Vec;
  dir: Dir;
  moving: boolean;
  attackCd: number;
  itemCd: number;
  /** Animação atual (para o desenho). */
  anim: { name: 'attack' | 'cast' | 'hurt' | 'none'; start: number; dur: number };
  cooldowns: Record<string, number>;
  buffs: Buff[];
  hots: { perSec: number; until: number }[];
  stunUntil: number;
  slowUntil: number;
  slowMult: number;
  powerIds: string[];
  items: Inventory;
  /** Multiplicador de dano vindo de atributo e nível. */
  power: number;
};

export type EnemyState = {
  id: string;
  kind: 'boss' | 'minion';
  archetype: MonsterArchetype;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  state: 'chase' | 'windup' | 'recover';
  stateT: number;
  attack: null | { kind: 'melee' | 'ranged' | 'critical'; x: number; y: number; r: number; total: number };
  attackCd: number;
  criticalT: number;
  specialT: number;
  kb: Vec;
  stunUntil: number;
  slowUntil: number;
  slowMult: number;
  markUntil: number;
  dots: { dps: number; until: number }[];
  hitFlash: number;
};

export type Projectile = {
  id: number;
  owner: 'hero' | 'enemy';
  kind: string;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  damage: number;
  element: Element | null;
  pierce: boolean;
  homing: boolean;
  hit: string[];
  explode?: number;
  dot?: { dps: number; secs: number };
  slow?: { mult: number; secs: number };
  root?: number;
  mark?: number;
};

export type Zone = { id: number; x: number; y: number; r: number; until: number; start: number; dps: number; follow: boolean; slow?: { mult: number; secs: number }; pull?: number; heal?: number; color: string; kind: string };
export type Strike = { at: number; x: number; y: number; r: number; damage: number; stun?: number; slow?: { mult: number; secs: number }; color: string };
export type Summon = { id: number; kind: 'automato' | 'golem' | 'espirito'; x: number; y: number; until: number; damage: number; every: number; range: number; cd: number; color: string; dir: Dir };
export type Pickup = { id: number; x: number; y: number; kind: 'gold' | ItemId; amount: number; born: number };

export type ArenaEvent =
  | { t: 'hit'; x: number; y: number; amount: number; target: 'enemy' | 'hero'; crit?: boolean; weak?: boolean; absorbed?: number }
  | { t: 'attack'; x: number; y: number; dir: Vec; melee: boolean; color: string; reach: number }
  | { t: 'cast'; powerId: string; x: number; y: number; tx: number; ty: number; color: string }
  | { t: 'nova'; x: number; y: number; r: number; color: string }
  | { t: 'cone'; x: number; y: number; dir: Vec; range: number; angle: number; color: string }
  | { t: 'explode'; x: number; y: number; r: number; color: string }
  | { t: 'strike'; x: number; y: number; r: number; color: string }
  | { t: 'dash'; x: number; y: number; tx: number; ty: number; color: string }
  | { t: 'heal'; x: number; y: number; amount: number }
  | { t: 'mana'; x: number; y: number; amount: number }
  | { t: 'shield'; x: number; y: number; amount: number }
  | { t: 'summon'; x: number; y: number; kind: Summon['kind'] }
  | { t: 'death'; x: number; y: number; boss: boolean }
  | { t: 'spawn'; x: number; y: number }
  | { t: 'blink'; x: number; y: number; tx: number; ty: number }
  | { t: 'pickup'; x: number; y: number; kind: Pickup['kind']; amount: number }
  | { t: 'item'; id: ItemId }
  | { t: 'stun'; x: number; y: number }
  | { t: 'warn'; text: string }
  | { t: 'end'; result: 'won' | 'lost' };

export type ArenaPhase = 'fight' | 'won' | 'lost';

export type ArenaState = {
  t: number;
  rng: number;
  nextId: number;
  phase: ArenaPhase;
  practice: boolean;
  hero: HeroState;
  enemies: EnemyState[];
  projectiles: Projectile[];
  zones: Zone[];
  strikes: Strike[];
  summons: Summon[];
  pickups: Pickup[];
  minionT: number;
  kills: number;
  /** Moedas e itens recolhidos nesta luta. */
  loot: Loot;
  /** Itens gastos nesta luta (para descontar da bolsa). */
  used: Partial<Inventory>;
  warnT: number;
  /** Última direção de movimento (usada pelo Salto Elástico). */
  lastMove?: Vec;
  events: ArenaEvent[];
};

export type ArenaInput = {
  /** Direção desejada (−1..1 em cada eixo). */
  move: Vec;
  /** Ponto mirado na arena (mouse) ou null para mirar no inimigo mais próximo. */
  aim: Vec | null;
  attack: boolean;
  cast: string | null;
  item: ItemId | null;
};

export const IDLE_INPUT: ArenaInput = { move: { x: 0, y: 0 }, aim: null, attack: false, cast: null, item: null };

/* ───────────────────────── criação ───────────────────────── */

export function heroMaxHp(level: number) {
  return RULES.heroHp + RULES.heroHpPerLevel * (Math.max(1, level) - 1);
}
export function heroMaxMana(level: number) {
  return RULES.heroMana + RULES.heroManaPerLevel * (Math.max(1, level) - 1);
}

export function createArena(opts: { character: Character; level: number; monster: Monster; items?: Inventory; seed?: number; practice?: boolean }): ArenaState {
  const { character, level, monster, practice = false } = opts;
  const cls = CLASSES[character.classId];
  const attrs = computeAttributes(character, level);
  const mod = Math.floor(attrs[ELEMENT_ATTRIBUTE[cls.element]] / 20);
  const maxHp = heroMaxHp(level);
  const maxMana = heroMaxMana(level);
  const boss = makeEnemy('boss', monster.archetype, ARENA.w * 0.75, ARENA.h / 2, monster.maxHp, monster.damage, 'boss');
  return {
    t: 0,
    rng: (opts.seed ?? 1) >>> 0,
    nextId: 1,
    phase: 'fight',
    practice,
    hero: {
      id: character.id,
      name: character.employeeDisplayName,
      classId: character.classId,
      level,
      weapon: cls.weapon,
      x: ARENA.w * 0.22,
      y: ARENA.h / 2,
      hp: maxHp,
      maxHp,
      mana: maxMana,
      maxMana,
      shield: 0,
      shieldUntil: 0,
      reflect: 0,
      aim: { x: 1, y: 0 },
      dir: 'right',
      moving: false,
      attackCd: 0,
      itemCd: 0,
      anim: { name: 'none', start: 0, dur: 0 },
      cooldowns: {},
      buffs: [],
      hots: [],
      stunUntil: 0,
      slowUntil: 0,
      slowMult: 1,
      powerIds: powersOf(character.classId).filter((p) => practice || isUnlocked(p, level)).map((p) => p.id),
      items: { ...(opts.items ?? STARTER_WALLET.items) },
      power: 1 + mod * 0.08 + (Math.max(1, level) - 1) * 0.07,
    },
    enemies: [boss],
    projectiles: [],
    zones: [],
    strikes: [],
    summons: [],
    pickups: [],
    minionT: 3,
    kills: 0,
    loot: { gold: 0, items: {} },
    used: {},
    warnT: 0,
    events: [],
  };
}

function makeEnemy(kind: EnemyState['kind'], archetype: MonsterArchetype, x: number, y: number, hp: number, damage: number, id: string): EnemyState {
  const boss = kind === 'boss';
  return {
    id, kind, archetype, x, y,
    r: boss ? 0.75 : 0.32,
    hp, maxHp: hp, damage,
    speed: boss ? archetype.speed : 2.5,
    state: 'chase', stateT: 0, attack: null,
    attackCd: boss ? 1.2 : 0.8,
    criticalT: RULES.criticalEvery,
    specialT: 5,
    kb: { x: 0, y: 0 },
    stunUntil: 0, slowUntil: 0, slowMult: 1, markUntil: 0, dots: [], hitFlash: 0,
  };
}

/* ───────────────────────── utilidades ───────────────────────── */

function rand(s: ArenaState): number {
  const t = (s.rng + 0x6d2b79f5) >>> 0;
  s.rng = t;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
}

const len = (v: Vec) => Math.hypot(v.x, v.y);
const norm = (v: Vec): Vec => {
  const l = len(v);
  return l > 1e-6 ? { x: v.x / l, y: v.y / l } : { x: 0, y: 0 };
};
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function dirOf(v: Vec): Dir {
  if (Math.abs(v.x) > Math.abs(v.y)) return v.x < 0 ? 'left' : 'right';
  return v.y < 0 ? 'up' : 'down';
}

function buffSum(h: HeroState, key: 'damage' | 'speed' | 'attackSpeed', t: number): number {
  return h.buffs.filter((b) => b.until > t && b[key]).reduce((m, b) => m * b[key]!, 1);
}
function buffMax(h: HeroState, key: 'crit' | 'armor', t: number): number {
  return h.buffs.filter((b) => b.until > t && b[key]).reduce((m, b) => Math.max(m, b[key]!), 0);
}

export function nearestEnemy(s: ArenaState, from: Vec, maxRange = Infinity): EnemyState | null {
  let best: EnemyState | null = null;
  let bd = maxRange;
  for (const e of s.enemies) {
    const d = dist(from, e);
    if (e.hp > 0 && d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

function id(s: ArenaState) {
  return s.nextId++;
}

/* ───────────────────────── dano ───────────────────────── */

function damageEnemy(s: ArenaState, e: EnemyState, base: number, element: Element | null, opts: { crit?: boolean; scale?: boolean } = {}): number {
  if (e.hp <= 0) return 0;
  const h = s.hero;
  let amount = base * (opts.scale === false ? 1 : h.power * buffSum(h, 'damage', s.t));
  const weak = !!element && element === e.archetype.weakness;
  if (weak) amount *= RULES.weaknessMult;
  if (e.markUntil > s.t) amount *= RULES.markMult;
  const crit = opts.crit ?? rand(s) < RULES.critChance + buffMax(h, 'crit', s.t);
  if (crit) amount *= RULES.critMult;
  const dealt = Math.max(1, Math.round(amount));
  e.hp = Math.max(0, e.hp - dealt);
  e.hitFlash = 0.12;
  s.events.push({ t: 'hit', x: e.x, y: e.y - e.r, amount: dealt, target: 'enemy', crit, weak });
  if (e.hp <= 0) killEnemy(s, e);
  return dealt;
}

function damageHero(s: ArenaState, amount: number, from?: EnemyState) {
  const h = s.hero;
  if (s.phase !== 'fight') return;
  let a = amount * (1 - buffMax(h, 'armor', s.t));
  let absorbed = 0;
  if (h.shield > 0 && h.shieldUntil > s.t) {
    absorbed = Math.min(h.shield, a);
    h.shield -= absorbed;
    a -= absorbed;
    if (absorbed > 0 && h.reflect > 0 && from) damageEnemy(s, from, absorbed * h.reflect, null, { scale: false, crit: false });
  }
  const dealt = Math.round(a);
  h.hp = Math.max(0, h.hp - dealt);
  if (dealt > 0) h.anim = { name: 'hurt', start: s.t, dur: 0.25 };
  s.events.push({ t: 'hit', x: h.x, y: h.y - 0.6, amount: dealt, target: 'hero', absorbed: Math.round(absorbed) });
}

function killEnemy(s: ArenaState, e: EnemyState) {
  s.events.push({ t: 'death', x: e.x, y: e.y, boss: e.kind === 'boss' });
  s.kills += 1;
  if (e.kind === 'minion') {
    drop(s, e.x, e.y, 'gold', 1 + Math.floor(rand(s) * 3));
    const r = rand(s);
    if (r < 0.06) drop(s, e.x + 0.3, e.y, 'pocao_vida', 1);
    else if (r < 0.12) drop(s, e.x + 0.3, e.y, 'pocao_mana', 1);
  }
}

function drop(s: ArenaState, x: number, y: number, kind: Pickup['kind'], amount: number) {
  s.pickups.push({ id: id(s), x: clamp(x, 0.5, ARENA.w - 0.5), y: clamp(y, 0.5, ARENA.h - 0.5), kind, amount, born: s.t });
}

function applyHitEffects(s: ArenaState, e: EnemyState, p: { dot?: { dps: number; secs: number }; slow?: { mult: number; secs: number }; root?: number; mark?: number; stun?: number }) {
  if (e.hp <= 0) return;
  if (p.dot) e.dots.push({ dps: p.dot.dps * s.hero.power, until: s.t + p.dot.secs });
  if (p.slow) {
    e.slowMult = Math.min(e.slowUntil > s.t ? e.slowMult : 1, p.slow.mult);
    e.slowUntil = Math.max(e.slowUntil, s.t + p.slow.secs);
  }
  if (p.root) {
    e.slowMult = 0;
    e.slowUntil = Math.max(e.slowUntil, s.t + p.root);
  }
  if (p.mark) e.markUntil = Math.max(e.markUntil, s.t + p.mark);
  if (p.stun) {
    // Chefes resistem: atordoamento pela metade e o golpe crítico em preparo é cancelado.
    const secs = e.kind === 'boss' ? p.stun * 0.5 : p.stun;
    e.stunUntil = Math.max(e.stunUntil, s.t + secs);
    if (e.state === 'windup') {
      e.state = 'recover';
      e.stateT = 0.3;
      e.attack = null;
    }
    s.events.push({ t: 'stun', x: e.x, y: e.y - e.r });
  }
}

/* ───────────────────────── herói ───────────────────────── */

function aimPoint(s: ArenaState, input: ArenaInput): Vec {
  const h = s.hero;
  if (input.aim) return input.aim;
  const n = nearestEnemy(s, h);
  return n ? { x: n.x, y: n.y } : { x: h.x + h.aim.x * 3, y: h.y + h.aim.y * 3 };
}

function basicAttack(s: ArenaState, target: Vec) {
  const h = s.hero;
  const w = h.weapon;
  const cls = CLASSES[h.classId];
  if (h.mana < RULES.basicManaCost) {
    if (s.t > s.warnT) {
      s.events.push({ t: 'warn', text: 'Sem mana! Beba uma poção ou espere recuperar.' });
      s.warnT = s.t + 2;
    }
    h.attackCd = 0.25;
    return;
  }
  h.mana -= RULES.basicManaCost;
  h.attackCd = w.interval / buffSum(h, 'attackSpeed', s.t);
  h.anim = { name: 'attack', start: s.t, dur: Math.min(0.45, h.attackCd * 0.9) };
  const d = norm({ x: target.x - h.x, y: target.y - h.y });
  s.events.push({ t: 'attack', x: h.x, y: h.y, dir: d, melee: w.range === 'melee', color: cls.hex, reach: w.reach });
  if (w.range === 'melee') {
    for (const e of [...s.enemies]) if (inCone(h, d, e, w.reach + e.r, 110)) damageEnemy(s, e, w.damage, cls.element);
  } else {
    const speed = w.projectile === 'flecha' || w.projectile === 'virote' ? 13 : 10;
    s.projectiles.push({
      id: id(s), owner: 'hero', kind: w.projectile ?? 'orbe', color: cls.hex, x: h.x + d.x * 0.4, y: h.y + d.y * 0.4 - 0.3,
      vx: d.x * speed, vy: d.y * speed, r: 0.22, life: w.reach / speed, damage: w.damage, element: cls.element, pierce: false, homing: false, hit: [],
      ...(w.projectile === 'frasco' ? { explode: 1.1 } : {}),
    });
  }
}

function inCone(from: Vec, d: Vec, e: Vec, range: number, angleDeg: number): boolean {
  const v = { x: e.x - from.x, y: e.y - from.y };
  const l = len(v);
  if (l > range) return false;
  if (l < 0.6) return true;
  const cos = (v.x * d.x + v.y * d.y) / l;
  return cos >= Math.cos(((angleDeg / 2) * Math.PI) / 180);
}

export function canCast(s: ArenaState, powerId: string): boolean {
  const p = powerById(powerId);
  const h = s.hero;
  return !!p && s.phase === 'fight' && h.powerIds.includes(powerId) && (h.cooldowns[powerId] ?? 0) <= s.t && h.mana >= p.mana && h.stunUntil <= s.t;
}

function cast(s: ArenaState, p: Power, input: ArenaInput) {
  const h = s.hero;
  h.mana -= p.mana;
  h.cooldowns[p.id] = s.t + p.cooldown;
  h.anim = { name: 'cast', start: s.t, dur: 0.45 };
  const raw = aimPoint(s, input);
  const d = norm({ x: raw.x - h.x, y: raw.y - h.y });
  const dd = d.x === 0 && d.y === 0 ? h.aim : d;
  const range = Math.min(8, dist(h, raw));
  const target = { x: clamp(h.x + dd.x * range, 0.5, ARENA.w - 0.5), y: clamp(h.y + dd.y * range, 0.5, ARENA.h - 0.5) };
  s.events.push({ t: 'cast', powerId: p.id, x: h.x, y: h.y, tx: target.x, ty: target.y, color: p.color });
  for (const fx of p.effects) applyEffect(s, p, fx, dd, target);
}

function applyEffect(s: ArenaState, p: Power, fx: PowerEffect, d: Vec, target: Vec) {
  const h = s.hero;
  switch (fx.type) {
    case 'projectile': {
      const n = fx.count ?? 1;
      const spread = ((fx.spread ?? 0) * Math.PI) / 180;
      const base = Math.atan2(d.y, d.x);
      for (let i = 0; i < n; i++) {
        const a = n === 1 ? base : base - spread / 2 + (spread * i) / (n - 1);
        const speed = fx.speed ?? 10;
        s.projectiles.push({
          id: id(s), owner: 'hero', kind: p.id, color: p.color, x: h.x, y: h.y - 0.3, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
          r: fx.radius ?? 0.28, life: 9 / speed, damage: fx.damage, element: p.element, pierce: !!fx.pierce, homing: !!fx.homing, hit: [],
          explode: fx.explode, dot: fx.dot, slow: fx.slow, root: fx.root, mark: fx.mark,
        });
      }
      break;
    }
    case 'nova':
      s.events.push({ t: 'nova', x: h.x, y: h.y, r: fx.radius, color: p.color });
      for (const e of [...s.enemies]) {
        if (dist(h, e) > fx.radius + e.r) continue;
        if (fx.damage > 0) damageEnemy(s, e, fx.damage, p.element);
        applyHitEffects(s, e, { stun: fx.stun, slow: fx.slow, mark: fx.mark });
        if (fx.knock) knock(e, h, fx.knock);
      }
      break;
    case 'cone':
      s.events.push({ t: 'cone', x: h.x, y: h.y, dir: d, range: fx.range, angle: fx.angle, color: p.color });
      for (const e of [...s.enemies]) {
        if (!inCone(h, d, e, fx.range + e.r, fx.angle)) continue;
        const dealt = damageEnemy(s, e, fx.damage, p.element);
        applyHitEffects(s, e, { stun: fx.stun });
        if (fx.knock) knock(e, h, fx.knock);
        if (fx.lifesteal) healHero(s, dealt * fx.lifesteal);
      }
      break;
    case 'zone': {
      const at = fx.at === 'self' ? { x: h.x, y: h.y } : target;
      s.zones.push({ id: id(s), x: at.x, y: at.y, r: fx.radius, start: s.t, until: s.t + fx.secs, dps: fx.dps, follow: fx.at === 'self', slow: fx.slow, pull: fx.pull, heal: fx.heal, color: p.color, kind: p.id });
      break;
    }
    case 'barrage':
      for (let i = 0; i < fx.count; i++) {
        const a = rand(s) * Math.PI * 2;
        const r = Math.sqrt(rand(s)) * fx.spread;
        s.strikes.push({ at: s.t + 0.35 + i * fx.every, x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r, r: fx.radius, damage: fx.damage, stun: fx.stun, slow: fx.slow, color: p.color });
      }
      break;
    case 'dash': {
      const dir = len(s.lastMove ?? { x: 0, y: 0 }) > 0.1 && !fx.damage ? norm(s.lastMove!) : d;
      const from = { x: h.x, y: h.y };
      h.x = clamp(h.x + dir.x * fx.distance, 0.5, ARENA.w - 0.5);
      h.y = clamp(h.y + dir.y * fx.distance, 0.5, ARENA.h - 0.5);
      s.events.push({ t: 'dash', x: from.x, y: from.y, tx: h.x, ty: h.y, color: p.color });
      if (fx.damage) for (const e of [...s.enemies]) if (distToSegment(e, from, h) < e.r + 0.6) damageEnemy(s, e, fx.damage, p.element);
      break;
    }
    case 'buff':
      h.buffs.push({ until: s.t + fx.secs, damage: fx.damage, speed: fx.speed, attackSpeed: fx.attackSpeed, crit: fx.crit, armor: fx.armor });
      break;
    case 'shield':
      h.shield = Math.max(h.shieldUntil > s.t ? h.shield : 0, 0) + fx.amount * h.power;
      h.shieldUntil = s.t + fx.secs;
      h.reflect = fx.reflect ?? 0;
      s.events.push({ t: 'shield', x: h.x, y: h.y, amount: Math.round(fx.amount * h.power) });
      break;
    case 'heal':
      if (fx.amount > 0) healHero(s, h.maxHp * fx.amount);
      if (fx.hot) h.hots.push({ perSec: fx.hot.perSec * h.power, until: s.t + fx.hot.secs });
      break;
    case 'mana':
      gainMana(s, fx.amount);
      break;
    case 'summon':
      for (let i = 0; i < (fx.count ?? 1); i++) {
        const a = (i / (fx.count ?? 1)) * Math.PI * 2 + Math.PI / 2;
        const x = clamp(h.x + Math.cos(a) * 0.9, 0.5, ARENA.w - 0.5);
        const y = clamp(h.y + Math.sin(a) * 0.9, 0.5, ARENA.h - 0.5);
        s.summons.push({ id: id(s), kind: fx.kind, x, y, until: s.t + fx.secs, damage: fx.damage, every: fx.every, range: fx.range, cd: 0.3, color: p.color, dir: 'right' });
        s.events.push({ t: 'summon', x, y, kind: fx.kind });
      }
      break;
  }
}

function distToSegment(p: Vec, a: Vec, b: Vec): number {
  const ab = { x: b.x - a.x, y: b.y - a.y };
  const l2 = ab.x * ab.x + ab.y * ab.y;
  if (l2 === 0) return dist(p, a);
  const t = clamp(((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / l2, 0, 1);
  return dist(p, { x: a.x + ab.x * t, y: a.y + ab.y * t });
}

function knock(e: EnemyState, from: Vec, power: number) {
  const d = norm({ x: e.x - from.x, y: e.y - from.y });
  const k = e.kind === 'boss' ? power * 0.35 : power;
  e.kb = { x: d.x * k * 6, y: d.y * k * 6 };
}

function healHero(s: ArenaState, amount: number) {
  const h = s.hero;
  const got = Math.min(Math.round(amount), h.maxHp - h.hp);
  if (got <= 0) return;
  h.hp += got;
  s.events.push({ t: 'heal', x: h.x, y: h.y - 0.6, amount: got });
}

function gainMana(s: ArenaState, amount: number) {
  const h = s.hero;
  const got = Math.min(Math.round(amount), h.maxMana - Math.floor(h.mana));
  h.mana = Math.min(h.maxMana, h.mana + amount);
  if (got > 0) s.events.push({ t: 'mana', x: h.x, y: h.y - 0.6, amount: got });
}

export function drinkItem(s: ArenaState, itemId: ItemId): boolean {
  const h = s.hero;
  if (s.phase !== 'fight' || h.itemCd > s.t || (h.items[itemId] ?? 0) <= 0) return false;
  const def = ITEMS[itemId];
  if ((def.hp === 0 || h.hp >= h.maxHp) && (def.mana === 0 || h.mana >= h.maxMana)) return false;
  h.items[itemId] -= 1;
  s.used[itemId] = (s.used[itemId] ?? 0) + 1;
  h.itemCd = s.t + RULES.itemCooldown;
  if (def.hp) healHero(s, def.hp);
  if (def.mana) gainMana(s, def.mana);
  s.events.push({ t: 'item', id: itemId });
  return true;
}

/* ───────────────────────── inimigos ───────────────────────── */

function enemyThink(s: ArenaState, e: EnemyState, dt: number) {
  const h = s.hero;
  const a = e.archetype;
  const boss = e.kind === 'boss';
  // Empurrão
  if (len(e.kb) > 0.05) {
    e.x += e.kb.x * dt;
    e.y += e.kb.y * dt;
    e.kb.x *= Math.max(0, 1 - 8 * dt);
    e.kb.y *= Math.max(0, 1 - 8 * dt);
  }
  // Dano contínuo
  e.dots = e.dots.filter((d) => d.until > s.t);
  for (const d of e.dots) {
    e.hp -= d.dps * dt;
    if (e.hp <= 0) {
      e.hp = 0;
      killEnemy(s, e);
      return;
    }
  }
  e.hitFlash = Math.max(0, e.hitFlash - dt);
  if (e.stunUntil > s.t) return;
  const slow = e.slowUntil > s.t ? e.slowMult : 1;
  const toHero = { x: h.x - e.x, y: h.y - e.y };
  const d = len(toHero);
  const nd = norm(toHero);

  if (e.state === 'windup' && e.attack) {
    e.stateT -= dt;
    if (e.stateT <= 0) resolveEnemyAttack(s, e);
    return;
  }
  if (e.state === 'recover') {
    e.stateT -= dt;
    if (e.stateT <= 0) e.state = 'chase';
    return;
  }

  e.attackCd -= dt;
  if (boss) {
    e.criticalT -= dt;
    e.specialT -= dt;
    if (e.criticalT <= 0) {
      e.criticalT = RULES.criticalEvery;
      startAttack(e, 'critical', h.x, h.y, 2.4, 1.2);
      s.events.push({ t: 'warn', text: `${a.name} prepara ${a.criticalName}! Saia do círculo.` });
      return;
    }
    if (e.specialT <= 0) {
      e.specialT = 7;
      special(s, e);
    }
  }

  const ranged = a.ranged && boss;
  const want = ranged ? 4.5 : e.r + 0.55;
  if (ranged && d < 7 && e.attackCd <= 0) {
    startAttack(e, 'ranged', h.x, h.y, 0.3, 0.45);
    return;
  }
  if (!ranged && d < want + 0.5 && e.attackCd <= 0) {
    const reach = boss ? 1.2 : 0.7;
    startAttack(e, 'melee', e.x + nd.x * (e.r + 0.3), e.y + nd.y * (e.r + 0.3), reach, boss ? 0.6 : 0.45);
    return;
  }
  // Movimento: aproxima (ou mantém distância, se atira de longe).
  const sp = e.speed * slow;
  if (ranged && d < want - 1) {
    e.x -= nd.x * sp * dt;
    e.y -= nd.y * sp * dt;
  } else if (d > want) {
    e.x += nd.x * sp * dt;
    e.y += nd.y * sp * dt;
  }
}

function startAttack(e: EnemyState, kind: 'melee' | 'ranged' | 'critical', x: number, y: number, r: number, windup: number) {
  e.state = 'windup';
  e.stateT = windup;
  e.attack = { kind, x, y, r, total: windup };
}

function resolveEnemyAttack(s: ArenaState, e: EnemyState) {
  const h = s.hero;
  const atk = e.attack!;
  e.state = 'recover';
  e.attack = null;
  e.stateT = atk.kind === 'critical' ? 0.8 : 0.35;
  e.attackCd = e.kind === 'boss' ? 1.4 : 1.1;
  if (atk.kind === 'ranged') {
    const d = norm({ x: h.x - e.x, y: h.y - e.y });
    const shots = e.archetype.id === 'impressora' ? 3 : 1;
    for (let i = 0; i < shots; i++) {
      const ang = Math.atan2(d.y, d.x) + (i - (shots - 1) / 2) * 0.25;
      s.projectiles.push({
        id: id(s), owner: 'enemy', kind: e.archetype.id, color: e.archetype.color, x: e.x, y: e.y - 0.3, vx: Math.cos(ang) * 6.5, vy: Math.sin(ang) * 6.5,
        r: 0.25, life: 2.2, damage: e.damage, element: null, pierce: false, homing: false, hit: [],
        ...(e.archetype.special === 'slow' ? { slow: { mult: 0.5, secs: 1.5 } } : {}),
      });
    }
    return;
  }
  const mult = atk.kind === 'critical' ? RULES.criticalMult : 1;
  if (dist(h, atk) <= atk.r + RULES.heroRadius) damageHero(s, e.damage * mult, e);
  if (atk.kind === 'critical') s.events.push({ t: 'strike', x: atk.x, y: atk.y, r: atk.r, color: '#ff3b3b' });
}

function special(s: ArenaState, e: EnemyState) {
  const h = s.hero;
  switch (e.archetype.special) {
    case 'blink': {
      const a = rand(s) * Math.PI * 2;
      const tx = clamp(h.x + Math.cos(a) * 2.2, 1, ARENA.w - 1);
      const ty = clamp(h.y + Math.sin(a) * 2.2, 1, ARENA.h - 1);
      s.events.push({ t: 'blink', x: e.x, y: e.y, tx, ty });
      e.x = tx;
      e.y = ty;
      break;
    }
    case 'summon':
      for (let i = 0; i < 2; i++) spawnMinion(s, e.x + (i ? 1 : -1), e.y + 0.8);
      break;
    case 'slam':
      startAttack(e, 'critical', e.x, e.y, 3, 0.9);
      s.events.push({ t: 'warn', text: `${e.archetype.name} vai golpear o chão!` });
      break;
    case 'slow':
      s.zones.push({ id: id(s), x: h.x, y: h.y, r: 2, start: s.t, until: s.t + 4, dps: 0, follow: false, slow: { mult: 0.55, secs: 0.4 }, color: '#7ef0ff', kind: 'nevoa' });
      break;
    default:
      break;
  }
}

function spawnMinion(s: ArenaState, x?: number, y?: number) {
  const boss = s.enemies.find((e) => e.kind === 'boss');
  if (!boss || s.enemies.filter((e) => e.kind === 'minion').length >= RULES.minionMax) return;
  const side = rand(s) < 0.5;
  const px = x ?? (side ? 0.6 : ARENA.w - 0.6);
  const py = y ?? 0.6 + rand(s) * (ARENA.h - 1.2);
  const m = makeEnemy('minion', boss.archetype, clamp(px, 0.6, ARENA.w - 0.6), clamp(py, 0.6, ARENA.h - 0.6), RULES.minionHp, RULES.minionDamage, `m${id(s)}`);
  s.enemies.push(m);
  s.events.push({ t: 'spawn', x: m.x, y: m.y });
}

/* ───────────────────────── passo ───────────────────────── */

export function step(s: ArenaState, input: ArenaInput, dt: number): ArenaEvent[] {
  s.events = [];
  if (s.phase !== 'fight') return s.events;
  s.t += dt;
  const h = s.hero;

  // Recuperação e efeitos no herói
  h.mana = Math.min(h.maxMana, h.mana + RULES.manaRegen * dt);
  h.hots = h.hots.filter((x) => x.until > s.t);
  for (const x of h.hots) h.hp = Math.min(h.maxHp, h.hp + x.perSec * dt);
  h.buffs = h.buffs.filter((b) => b.until > s.t);
  if (h.shieldUntil <= s.t) h.shield = 0;
  h.attackCd -= dt;

  const stunned = h.stunUntil > s.t;
  // Movimento
  const mv = norm(input.move);
  s.lastMove = mv;
  h.moving = !stunned && len(mv) > 0;
  if (h.moving) {
    const slow = h.slowUntil > s.t ? h.slowMult : 1;
    const sp = RULES.heroSpeed * buffSum(h, 'speed', s.t) * slow;
    h.x = clamp(h.x + mv.x * sp * dt, 0.4, ARENA.w - 0.4);
    h.y = clamp(h.y + mv.y * sp * dt, 0.4, ARENA.h - 0.4);
  }
  // Mira
  const target = aimPoint(s, input);
  const ad = norm({ x: target.x - h.x, y: target.y - h.y });
  if (len(ad) > 0) h.aim = ad;
  const busy = h.anim.name !== 'none' && h.anim.name !== 'hurt' && s.t < h.anim.start + h.anim.dur;
  h.dir = dirOf(busy || input.attack || !h.moving ? h.aim : mv);

  if (!stunned) {
    if (input.item) drinkItem(s, input.item);
    if (input.cast) {
      const p = powerById(input.cast);
      if (p && canCast(s, p.id)) cast(s, p, input);
      else if (p && h.powerIds.includes(p.id) && h.mana < p.mana && s.t > s.warnT) {
        s.events.push({ t: 'warn', text: 'Mana insuficiente para esse poder.' });
        s.warnT = s.t + 1.5;
      }
    }
    if (input.attack && h.attackCd <= 0) basicAttack(s, target);
  }

  // Projéteis
  for (const p of s.projectiles) {
    if (p.homing && p.owner === 'hero') {
      const n = nearestEnemy(s, p, 6);
      if (n) {
        const sp = Math.hypot(p.vx, p.vy);
        const want = norm({ x: n.x - p.x, y: n.y - p.y });
        const cur = norm({ x: p.vx, y: p.vy });
        const mix = norm({ x: cur.x + want.x * 8 * dt, y: cur.y + want.y * 8 * dt });
        p.vx = mix.x * sp;
        p.vy = mix.y * sp;
      }
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.owner === 'hero') {
      for (const e of [...s.enemies]) {
        if (e.hp <= 0 || p.hit.includes(e.id) || dist(p, e) > e.r + p.r) continue;
        p.hit.push(e.id);
        if (p.explode) {
          explode(s, p);
          p.life = 0;
          break;
        }
        damageEnemy(s, e, p.damage, p.element);
        applyHitEffects(s, e, p);
        if (!p.pierce) {
          p.life = 0;
          break;
        }
      }
      if (p.life <= 0 && p.explode && p.hit.length === 0) explode(s, p);
    } else if (dist(p, h) < RULES.heroRadius + p.r) {
      p.life = 0;
      damageHero(s, p.damage);
      if (p.slow) {
        h.slowMult = p.slow.mult;
        h.slowUntil = s.t + p.slow.secs;
      }
    }
    if (p.x < -1 || p.y < -1 || p.x > ARENA.w + 1 || p.y > ARENA.h + 1) p.life = 0;
  }
  s.projectiles = s.projectiles.filter((p) => p.life > 0);

  // Zonas
  for (const z of s.zones) {
    if (z.follow) {
      z.x = h.x;
      z.y = h.y;
    }
    for (const e of [...s.enemies]) {
      if (e.hp <= 0 || dist(z, e) > z.r + e.r) continue;
      if (z.dps > 0) {
        const amount = z.dps * dt * h.power * (e.markUntil > s.t ? RULES.markMult : 1) * (e.archetype.weakness === CLASSES[h.classId].element ? RULES.weaknessMult : 1);
        e.hp -= amount;
        e.hitFlash = 0.05;
        if (e.hp <= 0) {
          e.hp = 0;
          killEnemy(s, e);
          continue;
        }
      }
      if (z.slow) applyHitEffects(s, e, { slow: z.slow });
      if (z.pull) {
        const d = norm({ x: z.x - e.x, y: z.y - e.y });
        const k = e.kind === 'boss' ? 0.4 : 1;
        e.x += d.x * z.pull * k * dt;
        e.y += d.y * z.pull * k * dt;
      }
    }
    if (z.heal && dist(z, h) <= z.r) h.hp = Math.min(h.maxHp, h.hp + z.heal * h.power * dt);
    if (z.kind === 'nevoa' && dist(z, h) <= z.r) {
      h.slowMult = 0.55;
      h.slowUntil = s.t + 0.3;
    }
  }
  s.zones = s.zones.filter((z) => z.until > s.t);

  // Golpes em área (chuva de runas, raios…)
  for (const st of s.strikes) {
    if (st.at > s.t) continue;
    s.events.push({ t: 'strike', x: st.x, y: st.y, r: st.r, color: st.color });
    for (const e of [...s.enemies]) {
      if (dist(st, e) > st.r + e.r) continue;
      damageEnemy(s, e, st.damage, CLASSES[h.classId].element);
      applyHitEffects(s, e, { stun: st.stun, slow: st.slow });
    }
  }
  s.strikes = s.strikes.filter((st) => st.at > s.t);

  // Invocações
  for (const m of s.summons) {
    m.cd -= dt;
    const n = nearestEnemy(s, m);
    if (!n) continue;
    const d = dist(m, n);
    if (m.kind !== 'automato' && d > m.range) {
      const v = norm({ x: n.x - m.x, y: n.y - m.y });
      const sp = m.kind === 'espirito' ? 5 : 2.8;
      m.x += v.x * sp * dt;
      m.y += v.y * sp * dt;
      m.dir = dirOf(v);
    } else if (m.cd <= 0 && d <= m.range + n.r) {
      m.cd = m.every;
      if (m.kind === 'automato') {
        const v = norm({ x: n.x - m.x, y: n.y - m.y });
        s.projectiles.push({ id: id(s), owner: 'hero', kind: 'automato', color: m.color, x: m.x, y: m.y - 0.3, vx: v.x * 11, vy: v.y * 11, r: 0.18, life: 1, damage: m.damage, element: CLASSES[h.classId].element, pierce: false, homing: true, hit: [] });
      } else damageEnemy(s, n, m.damage, CLASSES[h.classId].element);
    }
  }
  s.summons = s.summons.filter((m) => m.until > s.t);

  // Inimigos
  for (const e of [...s.enemies]) if (e.hp > 0) enemyThink(s, e, dt);
  // Separação simples entre inimigos e limites da arena
  for (const e of s.enemies) {
    for (const o of s.enemies) {
      if (o === e) continue;
      const d = dist(e, o);
      const min = e.r + o.r;
      if (d > 0 && d < min) {
        const push = ((min - d) / 2) * (1 / d);
        e.x += (e.x - o.x) * push;
        e.y += (e.y - o.y) * push;
      }
    }
    e.x = clamp(e.x, e.r, ARENA.w - e.r);
    e.y = clamp(e.y, e.r, ARENA.h - e.r);
  }

  // Mortes, lacaios e vitória
  const boss = s.enemies.find((e) => e.kind === 'boss');
  s.enemies = s.enemies.filter((e) => e.hp > 0);
  if (boss && boss.hp <= 0) {
    for (const m of s.enemies) {
      drop(s, m.x, m.y, 'gold', 1);
      s.events.push({ t: 'death', x: m.x, y: m.y, boss: false });
    }
    s.enemies = [];
    s.phase = 'won';
    s.events.push({ t: 'end', result: 'won' });
    collectAll(s);
    return s.events;
  }
  s.minionT -= dt;
  if (s.minionT <= 0) {
    s.minionT = RULES.minionEvery;
    spawnMinion(s);
  }

  // Coleta (passando por cima) — itens somem depois de 15 s
  for (const p of s.pickups) if (dist(p, h) < 0.7) collect(s, p);
  s.pickups = s.pickups.filter((p) => p.amount > 0 && s.t - p.born < 15);

  if (h.hp <= 0 || s.t >= RULES.timeLimit) {
    s.phase = 'lost';
    s.events.push({ t: 'end', result: 'lost' });
  }
  return s.events;
}

function explode(s: ArenaState, p: Projectile) {
  const r = p.explode ?? 1;
  s.events.push({ t: 'explode', x: p.x, y: p.y, r, color: p.color });
  for (const e of [...s.enemies]) {
    if (dist(p, e) > r + e.r) continue;
    damageEnemy(s, e, p.damage, p.element);
    applyHitEffects(s, e, p);
  }
}

function collect(s: ArenaState, p: Pickup) {
  if (p.kind === 'gold') s.loot.gold += p.amount;
  else {
    s.loot.items[p.kind] = (s.loot.items[p.kind] ?? 0) + p.amount;
    s.hero.items[p.kind] += p.amount;
  }
  s.events.push({ t: 'pickup', x: p.x, y: p.y, kind: p.kind, amount: p.amount });
  p.amount = 0;
}

function collectAll(s: ArenaState) {
  for (const p of s.pickups) if (p.amount > 0) collect(s, p);
  s.pickups = [];
}
