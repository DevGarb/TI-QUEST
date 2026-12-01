import { describe, expect, it } from 'vitest';
import {
  CHECKLIST_CRITERIA,
  CHECKLIST_MAX,
  checklistTotal,
  saveChecklist,
  validateChecklist,
  visibleChecklists,
  type ChecklistInput,
} from './checklist';
import type { QuestActor } from './missions';

const NOW = Date.parse('2026-11-29T12:00:00-03:00');
const GM: QuestActor = { role: 'GAME_MASTER', userId: 'gm_demo' };
const ANA: QuestActor = { role: 'PLAYER', characterId: 'char_ana' };

const input = (over: Partial<ChecklistInput> = {}): ChecklistInput => ({
  characterId: 'char_ana',
  weekStart: '2026-11-23',
  scores: [
    { criterionId: 'agenda', score: 18, applicable: true },
    { criterionId: 'compromissos', score: 20, applicable: true },
    { criterionId: 'qualidade', score: 22, applicable: true },
    { criterionId: 'pdi', score: 15, applicable: true },
    { criterionId: 'comunicacao', score: 9, applicable: true },
  ],
  summary: 'Semana organizada, PDI avançou com o protótipo.',
  ...over,
});

describe('checklist semanal', () => {
  it('a rubrica de piloto soma 100 pontos', () => {
    expect(CHECKLIST_MAX).toBe(100);
    expect(CHECKLIST_CRITERIA.map((c) => c.maxScore)).toEqual([20, 25, 25, 20, 10]);
  });

  it('critério que não se aplica sai da conta (não pune ausência justificada)', () => {
    const scores = input().scores.map((s) => (s.criterionId === 'pdi' ? { ...s, applicable: false, note: 'Férias' } : s));
    expect(checklistTotal(input().scores)).toEqual({ score: 84, max: 100, percent: 84 });
    expect(checklistTotal(scores)).toEqual({ score: 69, max: 80, percent: 86 });
  });

  it('GM salva rascunho, edita e valida; validado fica travado', () => {
    const draft = saveChecklist([], input({ summary: '' }), GM, NOW);
    if (!draft.ok) throw new Error(draft.error);
    expect(draft.checklist.status).toBe('DRAFT');

    expect(validateChecklist(draft.checklists, input({ summary: 'ok' }), GM, NOW)).toEqual({ ok: false, error: 'summary_required' });
    const done = validateChecklist(draft.checklists, input(), GM, NOW);
    if (!done.ok) throw new Error(done.error);
    expect(done.checklists).toHaveLength(1);
    expect(done.checklist).toMatchObject({ status: 'VALIDATED', validatedBy: 'gm_demo', id: 'chk_char_ana_2026-11-23' });

    expect(saveChecklist(done.checklists, input(), GM, NOW)).toEqual({ ok: false, error: 'locked' });
  });

  it('valida notas e exige motivo quando não se aplica', () => {
    const bad = input().scores.map((s) => (s.criterionId === 'comunicacao' ? { ...s, score: 11 } : s));
    expect(saveChecklist([], input({ scores: bad }), GM, NOW)).toEqual({ ok: false, error: 'invalid_score' });
    const na = input().scores.map((s) => (s.criterionId === 'agenda' ? { ...s, applicable: false } : s));
    expect(saveChecklist([], input({ scores: na }), GM, NOW)).toEqual({ ok: false, error: 'na_note_required' });
  });

  it('só o GM registra; a pessoa vê apenas os próprios validados', () => {
    expect(saveChecklist([], input(), ANA, NOW)).toEqual({ ok: false, error: 'gm_only' });
    const a = validateChecklist([], input(), GM, NOW);
    if (!a.ok) throw new Error(a.error);
    const b = saveChecklist(a.checklists, input({ weekStart: '2026-11-30' }), GM, NOW);
    if (!b.ok) throw new Error(b.error);
    const c = validateChecklist(b.checklists, input({ characterId: 'char_bia' }), GM, NOW);
    if (!c.ok) throw new Error(c.error);
    expect(visibleChecklists(c.checklists, ANA).map((x) => x.id)).toEqual(['chk_char_ana_2026-11-23']);
    expect(visibleChecklists(c.checklists, GM)).toHaveLength(3);
    expect(visibleChecklists(c.checklists, null)).toEqual([]);
  });
});
