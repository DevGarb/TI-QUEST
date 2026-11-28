import { describe, expect, it } from 'vitest';
import { act, adviceFor, canUse, createBattle, hasStatus, intentOf, RULES, type BattleAction, type BattleState } from './battle';
import { archetypeFor, monsterFromQuest } from './monsters';
import { POWERS } from './powers';
import { SEED_CHARACTERS } from './seed';
import type { Character, ClassId, Quest } from './types';

const hero = (classId: ClassId): Character => ({ ...SEED_CHARACTERS[0]!, id: `h_${classId}`, classId });
const quest = (difficulty: Quest['difficulty'], title = 'Impressora Fantasma'): Quest => ({
  id: `q_${difficulty}`, type: 'TICKET', title, description: '', region: 'Torre', assignedCharacterIds: [], status: 'ASSIGNED',
  difficulty, xpReward: 100, evidenceRequired: true, source: 'MOCK',
});
const start = (classId: ClassId, opts: { level?: number; difficulty?: Quest['difficulty']; title?: string; seed?: number; practice?: boolean } = {}) =>
  createBattle({ character: hero(classId), level: opts.level ?? 1, monster: monsterFromQuest(quest(opts.difficulty ?? 'MEDIUM', opts.title)), seed: opts.seed ?? 42, practice: opts.practice });

/** Política de um jogador razoável: protege-se do crítico, analisa, reforça e então ataca. */
function autoPlay(s: BattleState, maxActions = 300): BattleState {
  const pick = (ids: string[]) => ids.find((id) => canUse(s, id));
  for (let i = 0; i < maxActions && s.phase === 'hero'; i++) {
    const m = s.monster;
    const intent = intentOf(m);
    const mine = s.hero.statuses;
    let id: string | undefined;
    if (intent.kind === 'critical' && !hasStatus(m.statuses, 'atordoado')) id = pick(['bastiao', 'selo', 'contingencia', 'firewall']);
    if (!id && s.hero.hp < s.hero.maxHp * 0.4) id = pick(['reparo', 'portal']);
    if (!id) id = pick(['chamado_guilda', 'golem']);
    if (!id && m.statuses.filter((x) => x.id === 'fluxo').length >= 2) id = pick(['grande_automacao']);
    if (!id && !hasStatus(m.statuses, 'analisado')) id = pick(['diagnostico', 'oraculo']);
    if (!id && !hasStatus(mine, 'critico')) id = pick(['testes']);
    if (!id && !hasStatus(mine, 'revisado')) id = pick(['review']);
    if (!id && !s.extraUsed && s.hero.energy >= 4) id = pick(['mentoria']);
    if (!id) id = pick(['fluxo', 'deploy', 'portal']);
    let action: BattleAction = id ? { type: 'power', powerId: id } : { type: 'golpe' };
    if (!id && intent.kind === 'critical' && s.hero.hp <= intent.amount + 5) action = { type: 'defesa' };
    s = act(s, action);
  }
  return s;
}

describe('monstros a partir dos chamados', () => {
  it('escolhe o tipo pelo assunto do chamado', () => {
    expect(archetypeFor('Loop de Autenticação (GPO)').id).toBe('autenticacao');
    expect(archetypeFor('Latência da Rede no Financeiro').id).toBe('latencia');
    expect(archetypeFor('Bug Intermitente no painel').id).toBe('bug');
    expect(archetypeFor('Divergência no inventário de notebooks').id).toBe('inventario');
    expect(archetypeFor('Boss: API 503 na integração').id).toBe('api503');
    expect(archetypeFor('Assunto qualquer').id).toBe('esquecido');
  });

  it('força cresce com a dificuldade', () => {
    const hp = (['EASY', 'MEDIUM', 'HARD', 'BOSS'] as const).map((d) => monsterFromQuest(quest(d)).maxHp);
    expect(hp).toEqual([...hp].sort((a, b) => a - b));
  });
});

describe('batalha por turnos', () => {
  it('é determinística com a mesma semente', () => {
    const a = autoPlay(start('tecnomante', { seed: 7 }));
    const b = autoPlay(start('tecnomante', { seed: 7 }));
    expect(a).toEqual(b);
  });

  it('não altera o estado anterior', () => {
    const s = start('guardiao');
    const copy = structuredClone(s);
    act(s, { type: 'golpe' });
    expect(s).toEqual(copy);
  });

  it('só libera poderes do nível (ou todos no treino)', () => {
    expect(start('engenheiro', { level: 1 }).hero.powerIds).toEqual(['deploy']);
    expect(start('engenheiro', { level: 1, practice: true }).hero.powerIds).toHaveLength(4);
    const s = start('engenheiro', { level: 1 });
    expect(act(s, { type: 'power', powerId: 'golem' })).toBe(s);
  });

  it('poder gasta energia e energia regenera no turno seguinte', () => {
    const s = act(start('tecnomante'), { type: 'power', powerId: 'fluxo' });
    expect(s.hero.energy).toBe(RULES.energyStart - 2 + RULES.energyRegen);
    expect(s.turn).toBe(2);
  });

  it('fluxo causa dano contínuo no turno do monstro', () => {
    const s = act(start('tecnomante'), { type: 'power', powerId: 'fluxo' });
    expect(s.events.some((e) => e.t === 'damage' && e.target === 'monster' && e.source === 'Fluxo')).toBe(true);
    expect(s.monster.hp).toBeLessThan(s.monster.maxHp);
  });

  it('selo e bastião fazem o monstro perder a ação', () => {
    for (const [cls, id] of [['tecnomante', 'selo'], ['guardiao', 'bastiao']] as const) {
      const s0 = start(cls, { practice: true, level: 8 });
      const s = act({ ...s0, hero: { ...s0.hero, energy: 6 } }, { type: 'power', powerId: id });
      expect(s.events.some((e) => e.t === 'stunned')).toBe(true);
      expect(s.events.some((e) => e.t === 'damage' && e.target === 'hero')).toBe(false);
    }
  });

  it('contingência anula o golpe crítico', () => {
    let s = start('lider_tecnico', { practice: true, level: 8 });
    s = { ...s, monster: { ...s.monster, intentIndex: s.monster.archetype.pattern.indexOf('critical') }, hero: { ...s.hero, energy: 6 } };
    s = act(s, { type: 'power', powerId: 'contingencia' });
    expect(s.events.some((e) => e.t === 'cancelled')).toBe(true);
    expect(hasStatus(s.hero.statuses, 'contingencia')).toBe(false);
  });

  it('bateria de testes garante crítico nos próximos ataques', () => {
    let s = act(start('engenheiro', { practice: true }), { type: 'power', powerId: 'testes' });
    s = act(s, { type: 'golpe' });
    const roll = s.events.find((e) => e.t === 'roll');
    expect(roll).toMatchObject({ hit: true, crit: true, auto: true });
  });

  it('mentoria dá ação extra uma vez por turno', () => {
    let s = start('lider_tecnico', { practice: true });
    s = act(s, { type: 'power', powerId: 'mentoria' });
    expect(s.turn).toBe(1);
    expect(s.actionsLeft).toBe(1);
    s = act(s, { type: 'power', powerId: 'mentoria' });
    expect(s.turn).toBe(2);
  });

  it('escudo absorve dano e expira no turno seguinte do herói', () => {
    const s = act(start('guardiao', { practice: true }), { type: 'power', powerId: 'firewall' });
    const hit = s.events.find((e) => e.t === 'damage' && e.target === 'hero');
    if (hit && hit.t === 'damage') expect(hit.absorbed).toBeGreaterThan(0);
    expect(s.hero.shield).toBe(0);
  });

  it('oráculo revela a fraqueza e dá conselho', () => {
    const s = act(start('tecnomante', { practice: true }), { type: 'power', powerId: 'oraculo' });
    expect(s.monster.revealed).toBe(true);
    expect(s.events.some((e) => e.t === 'hint')).toBe(true);
    expect(adviceFor(s)).toMatch(/\w/);
  });

  it('fugir encerra sem vencedor', () => {
    expect(act(start('guardiao'), { type: 'fugir' }).phase).toBe('fled');
  });

  it('todos os poderes têm regra no motor', () => {
    for (const p of POWERS) {
      const s = start(p.classId, { practice: true, level: 8 });
      const after = act({ ...s, hero: { ...s.hero, energy: 6 } }, { type: 'power', powerId: p.id });
      expect(after.events[0], p.id).toMatchObject({ t: 'action', id: p.id });
      expect(after.events.length, p.id).toBeGreaterThan(1);
    }
  });

  it('toda batalha termina e um herói nível 1 vence monstros fracos na maioria das vezes', () => {
    for (const cls of ['tecnomante', 'guardiao', 'engenheiro', 'lider_tecnico'] as const) {
      let wins = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const end = autoPlay(start(cls, { difficulty: 'EASY', title: 'Assunto qualquer', seed }));
        expect(end.phase).not.toBe('hero');
        if (end.phase === 'won') wins++;
      }
      expect(wins, cls).toBeGreaterThanOrEqual(28);
    }
  });

  it('chefe é desafiador para nível 1 mas vencível no nível 8', () => {
    for (const cls of ['tecnomante', 'guardiao', 'engenheiro', 'lider_tecnico'] as const) {
      let low = 0;
      let high = 0;
      for (let seed = 1; seed <= 40; seed++) {
        if (autoPlay(start(cls, { difficulty: 'BOSS', level: 1, seed })).phase === 'won') low++;
        if (autoPlay(start(cls, { difficulty: 'BOSS', level: 8, seed })).phase === 'won') high++;
      }
      expect(low, `${cls} nv1`).toBeLessThan(20);
      expect(high, `${cls} nv8`).toBeGreaterThanOrEqual(8);
    }
  });
});
