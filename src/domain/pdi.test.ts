import { describe, expect, it } from 'vitest';
import { NEXT_STATUS, SEED_PDI_MILESTONES, SEED_PDI_PLANS, milestonesOf, pdiProgress, savePdi, stepWhen } from './pdi';

const seed = { plans: SEED_PDI_PLANS, milestones: SEED_PDI_MILESTONES };
const ids = (prefix: string) => (i: number) => `${prefix}_${i}`;

describe('PDI simples: meta + passos com andamento', () => {
  it('passos do Danilo: 6 meses, de Jan a Jun/2027, em ordem', () => {
    const steps = milestonesOf(SEED_PDI_MILESTONES, 'char_danilo');
    expect(steps.map(stepWhen)).toEqual(['Jan/2027', 'Fev/2027', 'Mar/2027', 'Abr/2027', 'Mai/2027', 'Jun/2027']);
    expect(pdiProgress(steps)).toEqual({ done: 0, total: 6 });
  });

  it('sem mês, o passo mostra os dias', () => {
    expect(stepWhen(milestonesOf(SEED_PDI_MILESTONES, 'char_victor')[1]!)).toBe('60 dias');
  });

  it('a etiqueta gira: A fazer → Fazendo → Feito → A fazer', () => {
    expect(NEXT_STATUS.PENDENTE).toBe('EM_ANDAMENTO');
    expect(NEXT_STATUS.EM_ANDAMENTO).toBe('CONCLUIDO');
    expect(NEXT_STATUS.CONCLUIDO).toBe('PENDENTE');
  });

  it('salvar grava a meta e os passos na ordem da tela, mantém ids e ignora linha vazia', () => {
    const r = savePdi(seed, {
      characterId: 'char_danilo',
      goal: ' Nova meta ',
      steps: [
        { id: 'pdi_dan_fev', month: '2027-02', goal: 'Fevereiro primeiro', status: 'CONCLUIDO' },
        { id: 'pdi_dan_jan', month: '2027-01', goal: 'Janeiro depois', status: 'EM_ANDAMENTO' },
        { goal: '   ', status: 'PENDENTE' },
        { goal: 'Passo novo', status: 'PENDENTE' },
      ],
    }, ids('novo'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plans.find((p) => p.characterId === 'char_danilo')!.goal).toBe('Nova meta');
    const steps = milestonesOf(r.milestones, 'char_danilo');
    expect(steps.map((m) => [m.id, m.day, m.status])).toEqual([
      ['pdi_dan_fev', 30, 'CONCLUIDO'],
      ['pdi_dan_jan', 60, 'EM_ANDAMENTO'],
      ['novo_2', 90, 'PENDENTE'],
    ]);
    expect(r.removed).toEqual(['pdi_dan_mar', 'pdi_dan_abr', 'pdi_dan_mai', 'pdi_dan_jun']);
    expect(milestonesOf(r.milestones, 'char_victor')).toHaveLength(3);
  });

  it('com passo, a meta é obrigatória; mês precisa ser válido', () => {
    expect(savePdi(seed, { characterId: 'char_victor', goal: '', steps: [{ goal: 'x', status: 'PENDENTE' }] }, ids('n'))).toEqual({ ok: false, error: 'goal_required' });
    expect(savePdi(seed, { characterId: 'c', goal: 'Meta', steps: [{ goal: 'x', month: '2027-13', status: 'PENDENTE' }] }, ids('n'))).toEqual({ ok: false, error: 'invalid_month' });
  });

  it('sem meta e sem passos, o PDI da pessoa some', () => {
    const r = savePdi(seed, { characterId: 'char_danilo', goal: '', steps: [] }, ids('n'));
    expect(r.ok && r.plans.some((p) => p.characterId === 'char_danilo')).toBe(false);
    expect(r.ok && milestonesOf(r.milestones, 'char_danilo')).toEqual([]);
  });
});
