import { describe, expect, it } from 'vitest';
import type { Quest } from './types';
import {
  XP_BY_DIFFICULTY,
  cancelQuest,
  createQuest,
  filterQuests,
  groupByWeek,
  isOverdue,
  questCounts,
  reviewQuest,
  startQuest,
  submitQuest,
  weekStartOf,
  type QuestActor,
} from './missions';
import { totalXp } from './progression';

const NOW = Date.parse('2026-11-29T12:00:00-03:00');
const GM: QuestActor = { role: 'GAME_MASTER', userId: 'gm_demo' };
const ANA: QuestActor = { role: 'PLAYER', characterId: 'char_ana' };
const BIA: QuestActor = { role: 'PLAYER', characterId: 'char_bia' };
const EVIDENCE = 'Diagnóstico feito, causa raiz registrada no chamado.';

function quest(over: Partial<Quest> = {}): Quest {
  return {
    id: 'q1',
    type: 'PROJECT',
    title: 'Impressora offline',
    description: 'Teste',
    region: 'Torre',
    assignedCharacterIds: ['char_ana'],
    status: 'ASSIGNED',
    difficulty: 'EASY',
    xpReward: 120,
    evidenceRequired: true,
    source: 'MOCK',
    ...over,
  };
}

function awaiting(over: Partial<Quest> = {}) {
  const started = startQuest(quest(over), ANA, NOW);
  if (!started.ok) throw new Error(started.error);
  const sent = submitQuest(started.quest, ANA, EVIDENCE, NOW);
  if (!sent.ok) throw new Error(sent.error);
  return sent.quest;
}

describe('ciclo da missão', () => {
  it('jogador inicia, envia evidência e o GM aprova: XP entra uma vez', () => {
    const q = awaiting();
    expect(q.status).toBe('AWAITING_VALIDATION');
    expect(q.evidence).toMatchObject({ text: EVIDENCE, submittedBy: 'char_ana' });

    const r = reviewQuest(q, [], GM, 'APPROVE', '', NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.quest.status).toBe('APPROVED');
    expect(totalXp(r.ledger, 'char_ana')).toBe(120);
    expect(r.ledger[0]).toMatchObject({ sourceType: 'QUEST', sourceId: 'q1', approvedBy: 'gm_demo' });
    expect(r.quest.history!.map((e) => e.action)).toEqual(['STARTED', 'SUBMITTED', 'APPROVED']);

    // Aprovar de novo: a missão já está encerrada e o ledger não muda.
    expect(reviewQuest(r.quest, r.ledger, GM, 'APPROVE', '', NOW)).toEqual({ ok: false, error: 'invalid_status' });
  });

  it('aprovação repetida da mesma origem não duplica XP no ledger', () => {
    const q = awaiting();
    const first = reviewQuest(q, [], GM, 'APPROVE', '', NOW);
    if (!first.ok) throw new Error(first.error);
    // Mesmo que o status voltasse por engano, o ledger barra o segundo crédito.
    const again = reviewQuest({ ...first.quest, status: 'AWAITING_VALIDATION' }, first.ledger, GM, 'APPROVE', '', NOW);
    if (!again.ok) throw new Error(again.error);
    expect(again.granted).toEqual([]);
    expect(totalXp(again.ledger, 'char_ana')).toBe(120);
  });

  it('missão em grupo credita cada participante', () => {
    const q = awaiting({ assignedCharacterIds: ['char_ana', 'char_bia'], xpReward: 300 });
    const r = reviewQuest(q, [], GM, 'APPROVE', 'Raid concluída.', NOW);
    if (!r.ok) throw new Error(r.error);
    expect(r.granted).toHaveLength(2);
    expect(totalXp(r.ledger, 'char_bia')).toBe(300);
  });

  it('pedir ajustes devolve ao jogador com a justificativa e permite reenviar', () => {
    const q = awaiting();
    expect(reviewQuest(q, [], GM, 'REQUEST_CHANGES', 'curto', NOW)).toEqual({ ok: false, error: 'reason_required' });
    const r = reviewQuest(q, [], GM, 'REQUEST_CHANGES', 'Faltou anexar o antes e depois.', NOW);
    if (!r.ok) throw new Error(r.error);
    expect(r.quest.status).toBe('NEEDS_CHANGES');
    expect(r.ledger).toEqual([]);
    expect(r.quest.history![r.quest.history!.length - 1]).toMatchObject({ action: 'CHANGES_REQUESTED', note: 'Faltou anexar o antes e depois.' });
    const resent = submitQuest(r.quest, ANA, `${EVIDENCE} Antes/depois incluído.`, NOW);
    expect(resent.ok && resent.quest.status).toBe('AWAITING_VALIDATION');
  });

  it('rejeitar encerra sem XP e exige justificativa', () => {
    const q = awaiting();
    const r = reviewQuest(q, [], GM, 'REJECT', 'Atividade não corresponde ao escopo.', NOW);
    if (!r.ok) throw new Error(r.error);
    expect(r.quest.status).toBe('REJECTED');
    expect(r.ledger).toEqual([]);
  });
});

describe('permissões e validações', () => {
  it('só o jogador atribuído inicia e envia', () => {
    expect(startQuest(quest(), BIA, NOW)).toEqual({ ok: false, error: 'not_assigned' });
    expect(startQuest(quest(), GM, NOW)).toEqual({ ok: false, error: 'player_only' });
    expect(submitQuest(quest(), ANA, EVIDENCE, NOW)).toEqual({ ok: false, error: 'invalid_status' });
  });

  it('jogador não valida a própria missão', () => {
    expect(reviewQuest(awaiting(), [], ANA, 'APPROVE', '', NOW)).toEqual({ ok: false, error: 'gm_only' });
  });

  it('evidência curta é recusada quando a missão exige evidência', () => {
    const started = startQuest(quest(), ANA, NOW);
    if (!started.ok) throw new Error(started.error);
    expect(submitQuest(started.quest, ANA, 'feito', NOW)).toEqual({ ok: false, error: 'evidence_required' });
    const optional = startQuest(quest({ evidenceRequired: false }), ANA, NOW);
    if (!optional.ok) throw new Error(optional.error);
    expect(submitQuest(optional.quest, ANA, '', NOW).ok).toBe(true);
  });

  it('GM cancela com justificativa; missão encerrada não cancela', () => {
    expect(cancelQuest(quest(), ANA, 'Demanda saiu do escopo.', NOW)).toEqual({ ok: false, error: 'gm_only' });
    const r = cancelQuest(quest(), GM, 'Demanda saiu do escopo.', NOW);
    expect(r.ok && r.quest.status).toBe('CANCELLED');
    expect(cancelQuest(quest({ status: 'APPROVED' }), GM, 'Demanda saiu do escopo.', NOW)).toEqual({ ok: false, error: 'invalid_status' });
  });

  it('GM cria missão atribuída com XP da tabela de dificuldade', () => {
    const input = { title: ' Auditoria ', description: 'x', type: 'GUILD' as const, region: '', difficulty: 'HARD' as const, assignedCharacterIds: ['char_ana', 'char_ana'] };
    expect(createQuest(input, ANA, 'q9', NOW)).toEqual({ ok: false, error: 'gm_only' });
    expect(createQuest({ ...input, title: ' ' }, GM, 'q9', NOW)).toEqual({ ok: false, error: 'title_required' });
    expect(createQuest({ ...input, assignedCharacterIds: [] }, GM, 'q9', NOW)).toEqual({ ok: false, error: 'assignee_required' });
    const r = createQuest(input, GM, 'q9', NOW);
    if (!r.ok) throw new Error(r.error);
    expect(r.quest).toMatchObject({ title: 'Auditoria', status: 'ASSIGNED', xpReward: XP_BY_DIFFICULTY.HARD, assignedCharacterIds: ['char_ana'], source: 'MANUAL' });
    expect(r.quest.history).toEqual([expect.objectContaining({ action: 'CREATED', actorId: 'gm_demo' })]);
  });
});

describe('agenda', () => {
  it('semana começa na segunda, no horário de Fortaleza', () => {
    expect(weekStartOf('2026-11-29T12:00:00-03:00')).toBe('2026-11-23'); // domingo
    expect(weekStartOf('2026-11-30T00:30:00-03:00')).toBe('2026-11-30'); // segunda
    expect(weekStartOf('2026-11-30T02:00:00Z')).toBe('2026-11-23'); // ainda domingo em Fortaleza
  });

  it('atrasada só quando o prazo venceu e a vez é do jogador', () => {
    expect(isOverdue(quest({ dueAt: '2026-11-25T18:00:00-03:00' }), NOW)).toBe(true);
    expect(isOverdue(quest({ dueAt: '2026-11-25T18:00:00-03:00', status: 'AWAITING_VALIDATION' }), NOW)).toBe(false);
    expect(isOverdue(quest({ dueAt: '2026-12-02T18:00:00-03:00' }), NOW)).toBe(false);
    expect(isOverdue(quest(), NOW)).toBe(false);
  });

  it('filtra, agrupa por semana e conta', () => {
    const list = [
      quest({ id: 'a', type: 'TICKET', dueAt: '2026-12-01T18:00:00-03:00' }),
      quest({ id: 'b', dueAt: '2026-11-24T18:00:00-03:00', type: 'PROJECT' }),
      quest({ id: 'c', status: 'AWAITING_VALIDATION' }),
      quest({ id: 'd', status: 'APPROVED', assignedCharacterIds: ['char_bia'] }),
    ];
    expect(filterQuests(list, { view: 'open' }).map((q) => q.id)).toEqual(['a', 'b']);
    expect(filterQuests(list, { view: 'all', type: 'TICKET' }).map((q) => q.id)).toEqual(['a']);
    expect(filterQuests(list, { view: 'all', characterId: 'char_bia' }).map((q) => q.id)).toEqual(['d']);
    expect(groupByWeek(list).map((g) => [g.weekStart, g.quests.map((q) => q.id)])).toEqual([
      ['2026-11-23', ['b']],
      ['2026-11-30', ['a']],
      [null, ['c', 'd']],
    ]);
    expect(questCounts(list, NOW)).toEqual({ open: 2, awaiting: 1, closed: 1, overdue: 1 });
  });
});

describe('chamados do GRTI', () => {
  it('chamado e chefe não passam pelo ciclo da missão: o GRTI valida e o XP vem do monstro (T45)', () => {
    for (const type of ['TICKET', 'BOSS'] as const) {
      expect(startQuest(quest({ type }), ANA, NOW)).toEqual({ ok: false, error: 'managed_by_grti' });
      expect(reviewQuest(quest({ type, status: 'AWAITING_VALIDATION' }), [], GM, 'APPROVE', '', NOW)).toEqual({ ok: false, error: 'managed_by_grti' });
    }
  });
});
