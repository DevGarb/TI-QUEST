/**
 * Motor da batalha por turnos (PvE) — herói contra o monstro de um chamado.
 *
 * Regras do produto (GDD §5):
 * - A batalha é recreativa: vencer NÃO concede XP. O XP do chamado só entra pelo ledger,
 *   depois que o Game Master valida a missão de verdade.
 * - Perder não tira nada do jogador.
 *
 * O motor é puro e determinístico: o mesmo estado e a mesma ação geram sempre o mesmo resultado
 * (o d20 usa um gerador com semente guardada no próprio estado). Isso permite testar e repetir
 * batalhas. Toda ação devolve um estado novo; o anterior não é alterado.
 */
import { computeAttributes } from './progression';
import { isUnlocked, powersOf, POWERS, type Power, type PowerElement } from './powers';
import type { DebuffId, IntentKind, Monster } from './monsters';
import type { AttributeId, Character, ClassId } from './types';

/** Atributo que alimenta cada elemento. Modificador = atributo ÷ 20 (0 a 5). */
export const ELEMENT_ATTRIBUTE: Record<PowerElement, AttributeId> = {
  arcano: 'automacao',
  luz: 'infraestrutura',
  engenho: 'desenvolvimento',
  sabedoria: 'lideranca',
};

export const CLASS_ELEMENT: Record<ClassId, PowerElement> = {
  tecnomante: 'arcano',
  guardiao: 'luz',
  engenheiro: 'engenho',
  lider_tecnico: 'sabedoria',
};

/** Números do combate [PROPOSTO — balanceamento do piloto]. */
export const RULES = {
  heroBaseHp: 80,
  heroHpPerLevel: 6,
  energyStart: 3,
  energyMax: 6,
  energyRegen: 2,
  weaknessMult: 1.5,
  critMult: 2,
  analyzedHit: 2,
  analyzedMult: 1.25,
  reviewedHit: 3,
  reviewedDamage: 2,
  criticalMult: 2.2,
  debuffMult: 0.5,
  guardMult: 1.5,
} as const;

/* ───────────────────────── tipos ───────────────────────── */

export type StatusId = 'fluxo' | 'analisado' | 'atordoado' | 'revisado' | 'critico' | 'contingencia' | 'golem' | 'refletor' | DebuffId;

/** `turns`: rodadas restantes (status que não expiram por tempo usam 99). `value`: dano por rodada ou cargas. */
export type Status = { id: StatusId; turns: number; value: number };

export const STATUS_INFO: Record<StatusId, { label: string; description: string; good: boolean; ticks: boolean }> = {
  fluxo: { label: 'Fluxo', description: 'Sofre dano contínuo a cada rodada (ignora escudo).', good: false, ticks: true },
  analisado: { label: 'Analisado', description: 'Fraqueza exposta: recebe 25% a mais de dano e é mais fácil de acertar.', good: false, ticks: true },
  atordoado: { label: 'Preso', description: 'Perde a próxima ação.', good: false, ticks: false },
  revisado: { label: 'Revisado', description: 'Próximos ataques com mais precisão e força.', good: true, ticks: false },
  critico: { label: 'Testado', description: 'Próximos ataques são críticos garantidos.', good: true, ticks: false },
  contingencia: { label: 'Contingência', description: 'Anula o próximo golpe crítico do inimigo.', good: true, ticks: true },
  refletor: { label: 'Firewall', description: 'Devolve ao atacante metade do dano que o escudo absorver.', good: true, ticks: true },
  golem: { label: 'Golem', description: 'Um golem de engrenagens golpeia o inimigo a cada rodada.', good: true, ticks: true },
  falha: { label: 'Falha', description: 'Perde integridade a cada rodada.', good: false, ticks: true },
  lentidao: { label: 'Lentidão', description: 'Recupera 1 de energia a menos no próximo turno.', good: false, ticks: true },
};

export type HeroState = {
  id: string;
  name: string;
  classId: ClassId;
  level: number;
  hp: number;
  maxHp: number;
  shield: number;
  energy: number;
  maxEnergy: number;
  statuses: Status[];
  powerIds: string[];
  mods: Record<PowerElement, number>;
  /** Bônus de nível somado a dano, escudo e cura: (nível − 1) ÷ 2. */
  bonus: number;
};

export type MonsterState = Monster & { hp: number; shield: number; statuses: Status[]; intentIndex: number; revealed: boolean };

export type Side = 'hero' | 'monster';
export type BasicActionId = 'golpe' | 'defesa';

export type BattleEvent =
  | { t: 'action'; id: string; name: string; color: string }
  | { t: 'roll'; d20: number; bonus: number; total: number; target: number; hit: boolean; crit: boolean; auto?: boolean }
  | { t: 'damage'; target: Side; amount: number; absorbed: number; weak?: boolean; crit?: boolean; source: string }
  | { t: 'miss'; target: Side }
  | { t: 'heal'; target: Side; amount: number }
  | { t: 'shield'; target: Side; amount: number }
  | { t: 'status'; target: Side; status: StatusId; removed?: boolean }
  | { t: 'energy'; amount: number }
  | { t: 'reveal'; weakness: PowerElement }
  | { t: 'hint'; text: string }
  | { t: 'intent'; kind: IntentKind; name: string }
  | { t: 'stunned' }
  | { t: 'cancelled'; name: string }
  | { t: 'turn'; turn: number }
  | { t: 'end'; result: 'won' | 'lost' | 'fled' };

export type BattlePhase = 'hero' | 'won' | 'lost' | 'fled';

export type BattleState = {
  rng: number;
  turn: number;
  phase: BattlePhase;
  hero: HeroState;
  monster: MonsterState;
  actionsLeft: number;
  extraUsed: boolean;
  practice: boolean;
  /** Histórico em texto (mais recente por último). */
  log: string[];
  /** Eventos gerados pela última ação (a interface reproduz em sequência). */
  events: BattleEvent[];
};

export type BattleAction = { type: 'power'; powerId: string } | { type: BasicActionId } | { type: 'fugir' };

export const BASIC_ACTIONS: Record<BasicActionId, { name: string; effect: string }> = {
  golpe: { name: 'Golpe', effect: 'Ataque simples do seu elemento. Não gasta energia.' },
  defesa: { name: 'Defender', effect: 'Ergue uma guarda até o seu próximo turno e recupera 1 de energia.' },
};

/* ───────────────────────── criação ───────────────────────── */

export function heroMaxHp(level: number): number {
  return RULES.heroBaseHp + RULES.heroHpPerLevel * (Math.max(1, level) - 1);
}

export function createBattle(opts: { character: Character; level: number; monster: Monster; seed?: number; practice?: boolean }): BattleState {
  const { character, level, monster, practice = false } = opts;
  const attrs = computeAttributes(character, level);
  const mods = {} as Record<PowerElement, number>;
  for (const [el, attr] of Object.entries(ELEMENT_ATTRIBUTE) as [PowerElement, AttributeId][]) mods[el] = Math.floor(attrs[attr] / 20);
  const maxHp = heroMaxHp(level);
  return {
    rng: (opts.seed ?? 1) >>> 0,
    turn: 1,
    phase: 'hero',
    hero: {
      id: character.id,
      name: character.employeeDisplayName,
      classId: character.classId,
      level,
      hp: maxHp,
      maxHp,
      shield: 0,
      energy: RULES.energyStart,
      maxEnergy: RULES.energyMax,
      statuses: [],
      powerIds: powersOf(character.classId).filter((p) => practice || isUnlocked(p, level)).map((p) => p.id),
      mods,
      bonus: Math.floor((Math.max(1, level) - 1) / 2),
    },
    monster: { ...monster, hp: monster.maxHp, shield: 0, statuses: [], intentIndex: 0, revealed: false },
    actionsLeft: 1,
    extraUsed: false,
    practice,
    log: [`${monster.archetype.name} surge do chamado “${monster.title}”.`],
    events: [],
  };
}

/* ───────────────────────── consultas ───────────────────────── */

export type IntentPreview = { kind: IntentKind; name: string; amount: number; debuff?: DebuffId };

/** O que o monstro fará no próximo turno dele. */
export function intentOf(m: MonsterState): IntentPreview {
  const kind = m.archetype.pattern[m.intentIndex % m.archetype.pattern.length]!;
  const a = m.archetype;
  switch (kind) {
    case 'attack': return { kind, name: a.attackName, amount: m.attack };
    case 'critical': return { kind, name: a.criticalName, amount: Math.round(m.attack * RULES.criticalMult) };
    case 'debuff': return { kind, name: a.debuffName, amount: Math.round(m.attack * RULES.debuffMult), debuff: a.debuff };
    case 'guard': return { kind, name: a.guardName, amount: Math.round(m.attack * RULES.guardMult) };
  }
}

export function powerById(id: string): Power | undefined {
  return POWERS.find((p) => p.id === id);
}

export function canUse(s: BattleState, powerId: string): boolean {
  const p = powerById(powerId);
  return s.phase === 'hero' && !!p && s.hero.powerIds.includes(powerId) && s.hero.energy >= p.energy;
}

export function statusValue(statuses: Status[], id: StatusId): number {
  return statuses.filter((x) => x.id === id).reduce((n, x) => n + x.value, 0);
}

export function hasStatus(statuses: Status[], id: StatusId): boolean {
  return statuses.some((x) => x.id === id);
}

/* ───────────────────────── execução ───────────────────────── */

type Ctx = { s: BattleState; ev: BattleEvent[] };

function d20(c: Ctx): number {
  // mulberry32
  const t = (c.s.rng + 0x6d2b79f5) >>> 0;
  c.s.rng = t;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return 1 + Math.floor((((r ^ (r >>> 14)) >>> 0) / 4294967296) * 20);
}

function say(c: Ctx, text: string) {
  c.s.log.push(text);
  if (c.s.log.length > 40) c.s.log.splice(0, c.s.log.length - 40);
}

function unit(c: Ctx, side: Side) {
  return side === 'hero' ? c.s.hero : c.s.monster;
}

function addStatus(c: Ctx, side: Side, id: StatusId, turns: number, value: number, stack = false) {
  const list = unit(c, side).statuses;
  const cur = list.find((x) => x.id === id);
  if (cur && !stack) {
    cur.turns = Math.max(cur.turns, turns);
    // Reaplicar renova (não acumula): Bateria de Testes e Olhar do Revisor ficam em no máximo 2 cargas.
    cur.value = Math.max(cur.value, value);
  } else list.push({ id, turns, value });
  c.ev.push({ t: 'status', target: side, status: id });
}

function removeStatus(c: Ctx, side: Side, id: StatusId) {
  const u = unit(c, side);
  const before = u.statuses.length;
  u.statuses = u.statuses.filter((x) => x.id !== id);
  if (u.statuses.length !== before) c.ev.push({ t: 'status', target: side, status: id, removed: true });
}

/** Gasta uma carga de um status de cargas (revisado, crítico). */
function spendCharge(c: Ctx, side: Side, id: StatusId): boolean {
  const st = unit(c, side).statuses.find((x) => x.id === id);
  if (!st) return false;
  st.value -= 1;
  if (st.value <= 0) removeStatus(c, side, id);
  return true;
}

function damage(c: Ctx, side: Side, amount: number, source: string, flags: { weak?: boolean; crit?: boolean; pierce?: boolean } = {}): number {
  const u = unit(c, side);
  if (side === 'monster' && hasStatus(u.statuses, 'analisado')) amount = Math.round(amount * RULES.analyzedMult);
  const absorbed = flags.pierce ? 0 : Math.min(u.shield, amount);
  u.shield -= absorbed;
  const dealt = Math.min(u.hp, amount - absorbed);
  u.hp -= dealt;
  c.ev.push({ t: 'damage', target: side, amount: amount - absorbed, absorbed, weak: flags.weak, crit: flags.crit, source });
  if (side === 'hero' && absorbed > 0 && hasStatus(u.statuses, 'refletor') && c.s.monster.hp > 0) {
    const back = damage(c, 'monster', Math.ceil(absorbed / 2), 'Firewall');
    say(c, `O firewall devolve ${back} de dano.`);
  }
  return dealt;
}

function heal(c: Ctx, amount: number): number {
  const h = c.s.hero;
  const got = Math.min(amount, h.maxHp - h.hp);
  h.hp += got;
  c.ev.push({ t: 'heal', target: 'hero', amount: got });
  return got;
}

function shield(c: Ctx, side: Side, amount: number) {
  unit(c, side).shield += amount;
  c.ev.push({ t: 'shield', target: side, amount });
}

function energy(c: Ctx, amount: number) {
  const h = c.s.hero;
  const before = h.energy;
  h.energy = Math.max(0, Math.min(h.maxEnergy, h.energy + amount));
  if (h.energy !== before) c.ev.push({ t: 'energy', amount: h.energy - before });
}

function extraAction(c: Ctx) {
  if (c.s.extraUsed) {
    c.ev.push({ t: 'hint', text: 'A ação extra já foi usada neste turno.' });
    return;
  }
  c.s.extraUsed = true;
  c.s.actionsLeft += 1;
  say(c, 'Você ganha uma ação extra.');
}

/** Ataque com d20 contra a defesa do monstro. Devolve o dano causado à integridade. */
function strike(c: Ctx, opts: { base: number; element: PowerElement; source: string; bonus?: number; mult?: number }): number {
  const { hero, monster } = c.s;
  const mod = hero.mods[opts.element];
  const reviewed = spendCharge(c, 'hero', 'revisado');
  let hit: boolean;
  let crit: boolean;
  if (spendCharge(c, 'hero', 'critico')) {
    hit = crit = true;
    c.ev.push({ t: 'roll', d20: 20, bonus: 0, total: 20, target: monster.defense, hit, crit, auto: true });
  } else {
    const roll = d20(c);
    const bonus = mod + (hasStatus(monster.statuses, 'analisado') ? RULES.analyzedHit : 0) + (reviewed ? RULES.reviewedHit : 0);
    const total = roll + bonus;
    crit = roll === 20;
    hit = roll !== 1 && (crit || total >= monster.defense);
    c.ev.push({ t: 'roll', d20: roll, bonus, total, target: monster.defense, hit, crit });
  }
  if (!hit) {
    c.ev.push({ t: 'miss', target: 'monster' });
    say(c, `${opts.source} erra o alvo.`);
    return 0;
  }
  let amount = (opts.base + mod + hero.bonus + (opts.bonus ?? 0) + (reviewed ? RULES.reviewedDamage : 0)) * (opts.mult ?? 1);
  const weak = opts.element === monster.archetype.weakness;
  if (weak) amount = Math.round(amount * RULES.weaknessMult);
  if (crit) amount *= RULES.critMult;
  const dealt = damage(c, 'monster', amount, opts.source, { weak, crit });
  say(c, `${opts.source} causa ${dealt} de dano${crit ? ' (crítico!)' : ''}${weak ? ' — ponto fraco' : ''}.`);
  return dealt;
}

function reveal(c: Ctx) {
  const m = c.s.monster;
  if (!m.revealed) {
    m.revealed = true;
    c.ev.push({ t: 'reveal', weakness: m.archetype.weakness });
  }
}

const ELEMENT_NAME: Record<PowerElement, string> = { arcano: 'arcanos', luz: 'de luz', engenho: 'de engenho', sabedoria: 'de sabedoria' };

/** Dica do Oráculo: a melhor ação para o momento. */
export function adviceFor(s: BattleState): string {
  const intent = intentOf(s.monster);
  const own = CLASS_ELEMENT[s.hero.classId];
  if (intent.kind === 'critical' && !hasStatus(s.hero.statuses, 'contingencia'))
    return `${s.monster.archetype.name} prepara ${intent.name} (${intent.amount}). Erga um escudo, prenda-o ou derrube-o antes.`;
  if (s.hero.hp < s.hero.maxHp * 0.35) return 'Sua integridade está baixa: priorize defesa ou cura.';
  if (s.monster.archetype.weakness === own) return `Ponto fraco: poderes ${ELEMENT_NAME[own]}. Ataque com tudo.`;
  return `Ponto fraco: poderes ${ELEMENT_NAME[s.monster.archetype.weakness]}. Use dano contínuo e críticos garantidos.`;
}

function castPower(c: Ctx, p: Power) {
  const h = c.s.hero;
  const mod = h.mods[p.element] + h.bonus;
  const name = p.name;
  switch (p.id) {
    // Tecnomante
    case 'fluxo':
      addStatus(c, 'monster', 'fluxo', 2, 2 + mod, true);
      say(c, `${name}: um fluxo autônomo corrói o alvo por 2 rodadas.`);
      break;
    case 'oraculo':
      addStatus(c, 'monster', 'analisado', 3, 0);
      reveal(c);
      c.ev.push({ t: 'hint', text: adviceFor(c.s) });
      say(c, `${name}: a IA revela a fraqueza do alvo.`);
      break;
    case 'selo':
      strike(c, { base: 4, element: p.element, source: name });
      if (c.s.monster.hp > 0) {
        addStatus(c, 'monster', 'atordoado', 99, 0);
        say(c, 'As runas prendem o alvo: ele perde a próxima ação.');
      }
      break;
    case 'grande_automacao': {
      const flows = c.s.monster.statuses.filter((x) => x.id === 'fluxo').length;
      strike(c, { base: 8, element: p.element, source: name, mult: 1 + flows });
      break;
    }
    // Guardião
    case 'diagnostico':
      addStatus(c, 'monster', 'analisado', 3, 0);
      reveal(c);
      say(c, `${name}: fraqueza exposta, precisão aumentada.`);
      break;
    case 'firewall':
      shield(c, 'hero', 10 + 2 * mod);
      addStatus(c, 'hero', 'refletor', 1, 0);
      say(c, `${name}: escudo erguido; parte do dano volta ao atacante.`);
      break;
    case 'reparo': {
      const got = heal(c, 10 + mod);
      const bad = h.statuses.find((x) => !STATUS_INFO[x.id].good);
      if (bad) removeStatus(c, 'hero', bad.id);
      say(c, `${name}: +${got} de integridade${bad ? ` e ${STATUS_INFO[bad.id].label} removida` : ''}.`);
      break;
    }
    case 'bastiao':
      shield(c, 'hero', 18 + 2 * mod);
      addStatus(c, 'hero', 'refletor', 1, 0);
      addStatus(c, 'monster', 'atordoado', 99, 0);
      say(c, `${name}: muralha de luz; o inimigo perde a próxima ação.`);
      break;
    // Engenheiro
    case 'deploy':
      strike(c, { base: 8, element: p.element, source: name, bonus: hasStatus(c.s.monster.statuses, 'analisado') ? 6 : 0 });
      break;
    case 'testes':
      addStatus(c, 'hero', 'critico', 99, 2);
      say(c, `${name}: os próximos 2 ataques serão críticos.`);
      break;
    case 'portal': {
      const dealt = strike(c, { base: 6, element: p.element, source: name });
      if (dealt > 0) heal(c, dealt);
      energy(c, 1);
      break;
    }
    case 'golem':
      addStatus(c, 'hero', 'golem', 3, 6 + mod);
      say(c, `${name}: um golem de engrenagens entra na luta por 3 rodadas.`);
      break;
    // Líder Técnico
    case 'review':
      addStatus(c, 'hero', 'revisado', 99, 2);
      say(c, `${name}: próximos 2 ataques mais precisos e fortes.`);
      break;
    case 'mentoria':
      energy(c, 2);
      extraAction(c);
      say(c, `${name}: energia renovada.`);
      break;
    case 'contingencia':
      addStatus(c, 'hero', 'contingencia', 3, 0);
      shield(c, 'hero', 5);
      say(c, `${name}: o próximo golpe crítico do inimigo será anulado.`);
      break;
    case 'chamado_guilda':
      for (let i = 0; i < 3 && c.s.monster.hp > 0; i++) strike(c, { base: 5, element: p.element, source: 'Aliado da guilda' });
      extraAction(c);
      break;
  }
}

function monsterTurn(c: Ctx) {
  const { hero, monster } = c.s;
  const a = monster.archetype;
  monster.shield = 0; // a guarda do monstro dura até o turno seguinte dele

  // Efeitos contínuos sobre o monstro e o golem do herói.
  for (const f of monster.statuses.filter((x) => x.id === 'fluxo')) {
    if (monster.hp <= 0) break;
    damage(c, 'monster', f.value, 'Fluxo', { pierce: true });
  }
  const golem = hero.statuses.find((x) => x.id === 'golem');
  if (golem && monster.hp > 0) {
    const dealt = damage(c, 'monster', golem.value, 'Golem');
    say(c, `O golem golpeia: ${dealt} de dano.`);
  }
  if (monster.hp <= 0) return;

  const intent = intentOf(monster);
  monster.intentIndex += 1;
  if (hasStatus(monster.statuses, 'atordoado')) {
    removeStatus(c, 'monster', 'atordoado');
    c.ev.push({ t: 'stunned' });
    say(c, `${a.name} está preso e perde a ação.`);
    return;
  }
  c.ev.push({ t: 'intent', kind: intent.kind, name: intent.name });
  switch (intent.kind) {
    case 'attack': {
      const dealt = damage(c, 'hero', intent.amount, intent.name);
      say(c, `${a.name} usa ${intent.name}: ${dealt} de dano.`);
      break;
    }
    case 'critical':
      if (hasStatus(hero.statuses, 'contingencia')) {
        removeStatus(c, 'hero', 'contingencia');
        c.ev.push({ t: 'cancelled', name: intent.name });
        say(c, `O Plano de Contingência anula ${intent.name}!`);
      } else {
        const dealt = damage(c, 'hero', intent.amount, intent.name, { crit: true });
        say(c, `${a.name} desfere ${intent.name}: ${dealt} de dano!`);
      }
      break;
    case 'debuff': {
      const dealt = damage(c, 'hero', intent.amount, intent.name);
      if (intent.debuff === 'falha') addStatus(c, 'hero', 'falha', 2, 3);
      else addStatus(c, 'hero', 'lentidao', 1, 1);
      say(c, `${a.name} lança ${intent.name}: ${dealt} de dano e ${STATUS_INFO[intent.debuff!].label}.`);
      break;
    }
    case 'guard':
      shield(c, 'monster', intent.amount);
      say(c, `${a.name} se protege com ${intent.name}.`);
      break;
  }
}

/** Fim da rodada: efeitos contínuos no herói e contagem regressiva dos status. */
function endRound(c: Ctx) {
  const { hero, monster } = c.s;
  const fail = hero.statuses.find((x) => x.id === 'falha');
  if (fail && hero.hp > 0) damage(c, 'hero', fail.value, 'Falha', { pierce: true });
  const slow = hasStatus(hero.statuses, 'lentidao');
  for (const u of [hero, monster]) {
    for (const st of u.statuses) if (STATUS_INFO[st.id].ticks) st.turns -= 1;
    u.statuses = u.statuses.filter((st) => st.turns > 0);
  }
  if (hero.hp <= 0) return;
  c.s.turn += 1;
  hero.shield = 0; // a guarda do herói dura até o turno seguinte dele
  c.s.actionsLeft = 1;
  c.s.extraUsed = false;
  c.ev.push({ t: 'turn', turn: c.s.turn });
  energy(c, RULES.energyRegen - (slow ? 1 : 0));
}

function finish(c: Ctx): boolean {
  if (c.s.monster.hp <= 0) {
    c.s.phase = 'won';
    c.ev.push({ t: 'end', result: 'won' });
    say(c, `${c.s.monster.archetype.name} foi derrotado! Agora resolva o chamado de verdade e peça a validação ao Mestre.`);
    return true;
  }
  if (c.s.hero.hp <= 0) {
    c.s.phase = 'lost';
    c.ev.push({ t: 'end', result: 'lost' });
    say(c, 'Você recua ferido. Nada foi perdido: descanse e tente de novo.');
    return true;
  }
  return false;
}

/** Executa uma ação do herói e, se o turno acabar, o turno do monstro. Ação inválida não muda nada. */
export function act(state: BattleState, action: BattleAction): BattleState {
  if (state.phase !== 'hero') return state;
  let power: Power | undefined;
  if (action.type === 'power') {
    if (!canUse(state, action.powerId)) return state;
    power = powerById(action.powerId)!;
  }

  const c: Ctx = { s: structuredClone({ ...state, events: [] }), ev: [] };
  const h = c.s.hero;
  const own = CLASS_ELEMENT[h.classId];

  if (action.type === 'fugir') {
    c.s.phase = 'fled';
    c.ev.push({ t: 'end', result: 'fled' });
    say(c, 'Você recua para a vila. O monstro continua rondando a Torre.');
    c.s.events = c.ev;
    return c.s;
  }

  if (power) {
    h.energy -= power.energy;
    c.ev.push({ t: 'action', id: power.id, name: power.name, color: power.color });
    castPower(c, power);
  } else if (action.type === 'golpe') {
    c.ev.push({ t: 'action', id: 'golpe', name: BASIC_ACTIONS.golpe.name, color: '#f2e6c9' });
    strike(c, { base: 6, element: own, source: 'Golpe' });
  } else if (action.type === 'defesa') {
    c.ev.push({ t: 'action', id: 'defesa', name: BASIC_ACTIONS.defesa.name, color: '#cfd8e3' });
    shield(c, 'hero', 6 + h.mods[own] + h.bonus);
    energy(c, 1);
    say(c, 'Você se defende.');
  }

  if (!finish(c)) {
    c.s.actionsLeft -= 1;
    if (c.s.actionsLeft <= 0) {
      monsterTurn(c);
      if (!finish(c)) {
        endRound(c);
        finish(c);
      }
    }
  }
  c.s.events = c.ev;
  return c.s;
}
