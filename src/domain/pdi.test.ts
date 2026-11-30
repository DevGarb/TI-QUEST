import { describe, expect, it } from 'vitest';
import type { Quest } from './types';
import { milestoneById, milestoneStatus, questsOfMilestone } from './pdi';

const base: Quest = {
  id: 'q', type: 'PDI', title: 'x', description: '', region: '', assignedCharacterIds: ['char_victor'], status: 'ASSIGNED',
  difficulty: 'MEDIUM', xpReward: 200, evidenceRequired: true, source: 'MOCK', linkedPdiMilestoneId: 'pdi_vic_60',
};

describe('PDI ligado às missões', () => {
  const m = milestoneById('pdi_vic_60')!;

  it('sem missão ligada, vale o status do rascunho', () => {
    expect(milestoneStatus(m, [])).toBe('PENDENTE');
  });

  it('em andamento enquanto houver missão aberta; concluído quando todas forem aprovadas', () => {
    const a = { ...base, id: 'a' };
    const b = { ...base, id: 'b', status: 'APPROVED' as const };
    expect(milestoneStatus(m, [a, b])).toBe('EM_ANDAMENTO');
    expect(milestoneStatus(m, [{ ...a, status: 'APPROVED' }, b])).toBe('CONCLUIDO');
  });

  it('missão cancelada ou rejeitada não conta', () => {
    const list = [{ ...base, id: 'a', status: 'CANCELLED' as const }, { ...base, id: 'b', status: 'REJECTED' as const }, { ...base, id: 'c', status: 'APPROVED' as const }];
    expect(questsOfMilestone('pdi_vic_60', list).map((q) => q.id)).toEqual(['c']);
    expect(milestoneStatus(m, list)).toBe('CONCLUIDO');
  });
});
