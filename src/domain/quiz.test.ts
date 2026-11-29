import { describe, expect, it } from 'vitest';
import { EMPTY_TELEMETRY, autoScore, insigniaBonus, insigniaTier, isCorrect, nextExam, telemetrySummary, TRACK_IDS, type Attempt } from './quiz';
import { SEED_EXAMS } from './examsSeed';

const att = (examId: string, status: Attempt['status'] = 'APPROVED'): Attempt => ({ id: examId, characterId: 'c', examId, answers: [], autoScore: 1, status, telemetry: EMPTY_TELEMETRY, at: '' });

describe('provas', () => {
  it('banco inicial: 7 trilhas com níveis 1, 2 e 3 e respostas válidas', () => {
    for (const t of TRACK_IDS) expect(SEED_EXAMS.filter((e) => e.track === t).map((e) => e.tier).sort()).toEqual([1, 2, 3]);
    for (const e of SEED_EXAMS) for (const q of e.questions) if (q.kind === 'choice') expect(q.answer, `${e.id}: ${q.text}`).toBeLessThan(q.options.length);
  });

  it('correção: múltipla escolha, resposta curta sem acento/maiúscula e prática para o Mestre', () => {
    expect(isCorrect({ kind: 'choice', text: '', options: ['a', 'b'], answer: 1 }, 1)).toBe(true);
    expect(isCorrect({ kind: 'short', text: '', accept: ['Idempotência'] }, '  idempotencia ')).toBe(true);
    expect(isCorrect({ kind: 'practical', text: '' }, 'qualquer')).toBeNull();
    const sql1 = SEED_EXAMS.find((e) => e.id === 'sql_1')!;
    expect(autoScore(sql1, [1, 2, 1, 'count'])).toBe(1);
    expect(autoScore(sql1, [0, 2, 1, 'count'])).toBe(0.75);
  });

  it('insígnia = maior nível aprovado; próxima prova = nível seguinte', () => {
    const a = [att('sql_1'), att('sql_2'), att('int_1', 'PENDING')];
    expect(insigniaTier(a, SEED_EXAMS, 'c', 'sql')).toBe(2);
    expect(insigniaTier(a, SEED_EXAMS, 'c', 'integracoes')).toBe(0);
    expect(nextExam(SEED_EXAMS, 2, 'sql')!.id).toBe('sql_3');
    expect(nextExam(SEED_EXAMS, 3, 'sql')).toBeNull();
    expect(insigniaBonus(a, SEED_EXAMS, 'c').lootLuck).toBeCloseTo(0.04);
  });

  it('resumo de atenção para o Mestre: colagens e saídas da aba', () => {
    expect(telemetrySummary({ ...EMPTY_TELEMETRY, totalMs: 60000 }).risk).toBe('ok');
    const s = telemetrySummary({ ...EMPTY_TELEMETRY, pastes: [{ q: 2, chars: 120 }], leaves: 3, awayMs: 75000, totalMs: 540000 });
    expect(s.risk).toBe('alto');
    expect(s.text).toContain('colou 1×');
    expect(s.text).toContain('questões 3');
    expect(s.text).toContain('saiu da aba 3×');
    expect(telemetrySummary({ ...EMPTY_TELEMETRY, leaves: 1, awayMs: 3000 }).risk).toBe('atencao');
  });
});
