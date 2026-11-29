import { describe, expect, it } from 'vitest';
import { difficultyFromPoints, ticketState, ticketXpValue, weakenedHpMult, xpFromPoints } from './tickets';
import { monsterFromQuest, MONSTER_STATS } from './monsters';
import { SEED_QUESTS } from './seed';
import type { Quest } from './types';

const base = SEED_QUESTS.find((q) => q.id === 'q_demo_013')!;

describe('chamados como monstros', () => {
  it('pontos → dificuldade: 8+ é chefe', () => {
    expect(difficultyFromPoints(1)).toBe('EASY');
    expect(difficultyFromPoints(3)).toBe('MEDIUM');
    expect(difficultyFromPoints(6)).toBe('HARD');
    expect(difficultyFromPoints(8)).toBe('BOSS');
    expect(difficultyFromPoints(10)).toBe('BOSS');
  });

  it('XP = 10 por ponto (mínimo 10)', () => {
    expect(xpFromPoints(3)).toBe(30);
    expect(xpFromPoints(10)).toBe(100);
    expect(xpFromPoints(0)).toBe(10);
    expect(ticketXpValue({ ...base, points: 4 })).toBe(40);
  });

  it('estado: fechado = pronto; depois de coletado some; aberto = treino; de outro técnico = nada', () => {
    const q: Quest = { ...base, status: 'APPROVED', points: 3 };
    const who = q.assignedCharacterIds[0]!;
    expect(ticketState(q, [], who)).toBe('pronto');
    const ledger = [{ id: 'x', characterId: who, sourceType: 'QUEST' as const, sourceId: q.id, amount: 30, reason: '', approvedBy: 'grti', grantedAt: '' }];
    expect(ticketState(q, ledger, who)).toBe('coletado');
    expect(ticketState({ ...q, status: 'IN_PROGRESS' }, [], who)).toBe('aberto');
    expect(ticketState(q, [], 'char_ninguem')).toBeNull();
  });

  it('monstro mais forte com mais pontos e enfraquece após derrotas (até 50%)', () => {
    const boss = monsterFromQuest({ ...base, points: 10 });
    expect(boss.difficulty).toBe('BOSS');
    expect(boss.maxHp).toBe(MONSTER_STATS.BOSS.maxHp);
    expect(weakenedHpMult(1)).toBe(0.75);
    expect(weakenedHpMult(5)).toBe(0.5);
    expect(monsterFromQuest({ ...base, points: 10 }, weakenedHpMult(2)).maxHp).toBe(MONSTER_STATS.BOSS.maxHp / 2);
  });
});
