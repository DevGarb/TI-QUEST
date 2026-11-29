import { describe, expect, it } from 'vitest';
import { grantXp, type GrantRequest } from './ledger';
import { buildSeedLedger, SEED_QUESTS } from './seed';

const base: GrantRequest = {
  characterId: 'char_x',
  sourceType: 'QUEST',
  sourceId: 'q1',
  amount: 100,
  reason: 'Missão aprovada',
  approvedBy: 'gm_demo',
  grantedAt: '2026-11-22T12:00:00-03:00',
};

describe('XP ledger', () => {
  it('concede XP válido', () => {
    const r = grantXp([], base);
    expect(r.ok).toBe(true);
    expect(r.ledger).toHaveLength(1);
  });

  it('é idempotente: mesma origem não credita duas vezes', () => {
    const first = grantXp([], base);
    const second = grantXp(first.ledger, base);
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.error).toBe('DUPLICATE');
    expect(second.ledger).toBe(first.ledger);
    expect(second.ledger).toHaveLength(1);
  });

  it('mesma missão em grupo credita cada personagem uma vez', () => {
    const a = grantXp([], base);
    const b = grantXp(a.ledger, { ...base, characterId: 'char_y' });
    expect(b.ok).toBe(true);
    expect(b.ledger).toHaveLength(2);
  });

  it('exige validador para XP de missão', () => {
    const r = grantXp([], { ...base, approvedBy: undefined });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe('MISSING_APPROVER');
  });

  it('rejeita valor zero, fracionado ou negativo fora de ajuste', () => {
    for (const amount of [0, 10.5, -10]) {
      const r = grantXp([], { ...base, amount });
      expect(r.ok).toBe(false);
    }
  });

  it('permite estorno negativo apenas via ADJUSTMENT com justificativa', () => {
    const r = grantXp([], { ...base, sourceType: 'ADJUSTMENT', sourceId: 'adj_1', amount: -50, reason: 'Reabertura (D15)' });
    expect(r.ok).toBe(true);
    const noReason = grantXp([], { ...base, sourceType: 'ADJUSTMENT', sourceId: 'adj_2', amount: -50, reason: '   ' });
    expect(noReason.ok).toBe(false);
  });

  it('entradas são imutáveis', () => {
    const r = grantXp([], base);
    if (!r.ok) throw new Error('esperava sucesso');
    expect(Object.isFrozen(r.entry)).toBe(true);
  });

  it('seed só credita missões aprovadas (não chamados: esses se coletam na Torre), uma vez por responsável', () => {
    const ledger = buildSeedLedger();
    const approved = SEED_QUESTS.filter((q) => q.status === 'APPROVED' && q.type !== 'TICKET' && q.type !== 'BOSS');
    expect(ledger).toHaveLength(approved.reduce((n, q) => n + q.assignedCharacterIds.length, 0));
    expect(ledger.every((e) => approved.some((q) => q.id === e.sourceId))).toBe(true);
  });
});
