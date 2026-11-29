import { describe, expect, it } from 'vitest';
import { applyGrtiEvent, grtiQuestId, mockGrtiSource, mockScoredWebhook, ticketXp, type GrtiState } from './grtiEvents';
import { ticketState } from './tickets';
import { archetypeFor } from './monsters';

const map = { userToCharacter: { 'u-felipe': 'char_felipe' } };
const empty: GrtiState = { quests: [], ledger: [], processed: [] };

describe('eventos do GRTI → jogo', () => {
  it('chamado atribuído vira monstro com tipo pelo assunto e força pela prioridade', () => {
    const [assigned] = mockGrtiSource('u-felipe', 't1', 'Alta', 'Impressora do 3º andar sem conexão');
    const s = applyGrtiEvent(empty, assigned!, map);
    const q = s.quests[0]!;
    expect(q.id).toBe(grtiQuestId('t1'));
    expect(q.difficulty).toBe('HARD');
    expect(q.assignedCharacterIds).toEqual(['char_felipe']);
    expect(q.source).toBe('INTEGRATION');
    expect(archetypeFor(`${q.title} ${q.region}`).id).toBe('impressora');
  });

  it('fechado: o monstro acorda com a pontuação; o XP NÃO entra direto (só ao derrotar na Torre)', () => {
    const [a, c] = mockGrtiSource('u-felipe', 't2', 'Média', 'Lentidão na rede do RH');
    let s = applyGrtiEvent(empty, a!, map);
    s = applyGrtiEvent(s, c!, map);
    s = applyGrtiEvent(s, c!, map); // repetido: idempotente
    expect(s.quests[0]!.status).toBe('APPROVED');
    expect(s.ledger).toHaveLength(0);
    expect(s.quests[0]).toMatchObject({ points: 3, xpReward: 30, difficulty: 'MEDIUM' });
    expect(ticketState(s.quests[0]!, s.ledger, 'char_felipe')).toBe('pronto');
  });

  it('reaberto: o monstro volta mais forte; usuário sem personagem é ignorado', () => {
    const [a] = mockGrtiSource('u-felipe', 't3', 'Baixa', 'Mouse sem fio');
    let s = applyGrtiEvent(empty, a!, map);
    s = applyGrtiEvent(s, { event_id: 'r1', event_type: 'ticket.reopened', user_id: 'u-felipe', occurred_at: '', payload: { ticket_id: 't3' } }, map);
    expect(s.quests[0]).toMatchObject({ status: 'IN_PROGRESS', difficulty: 'MEDIUM' });
    const [x] = mockGrtiSource('u-desconhecido', 't4', 'Alta', 'Algo');
    expect(applyGrtiEvent(empty, x!, map).quests).toHaveLength(0);
  });

  it('fórmula de XP: mínimo 10, bônus por satisfação, desconto por retrabalho', () => {
    expect(ticketXp(0)).toBe(10);
    expect(ticketXp(3, 5, 0)).toBe(36);
    expect(ticketXp(3, 3, 1)).toBe(24);
  });

  it('webhook de pontuação: cria o monstro na hora (mesmo sem "atribuído" antes) e só para o técnico do chamado', () => {
    const e = mockScoredWebhook('u-felipe', 't9', 10, 'Servidor de e-mail fora', 'Infraestrutura', '2026-12-02T10:00:00Z');
    const s = applyGrtiEvent(empty, e, map);
    expect(s.quests).toHaveLength(1);
    expect(s.quests[0]).toMatchObject({ status: 'APPROVED', points: 10, difficulty: 'BOSS', type: 'BOSS', assignedCharacterIds: ['char_felipe'] });
    expect(ticketState(s.quests[0]!, s.ledger, 'char_felipe')).toBe('pronto');
    expect(ticketState(s.quests[0]!, s.ledger, 'char_isabelle')).toBeNull();
    expect(s.ledger).toHaveLength(0);
  });

  it('fechado sem pontos espera adormecido; a pontuação da IA depois acorda', () => {
    const closed = { event_id: 'c1', event_type: 'ticket.closed' as const, user_id: 'u-felipe', occurred_at: '2026-12-02T10:00:00Z', payload: { ticket_id: 't10' } };
    let s = applyGrtiEvent(empty, closed, map);
    expect(ticketState(s.quests[0]!, s.ledger, 'char_felipe')).toBe('aberto');
    s = applyGrtiEvent(s, mockScoredWebhook('u-felipe', 't10', 4, 'x', 'y', '2026-12-02T10:01:00Z'), map);
    expect(s.quests[0]).toMatchObject({ status: 'APPROVED', points: 4 });
  });

  it('daqui pra frente: eventos antes do início da integração são ignorados', () => {
    const old = mockScoredWebhook('u-felipe', 't11', 5, 'antigo', 'x', '2026-11-01T10:00:00Z');
    const s = applyGrtiEvent(empty, old, { ...map, goLiveAt: '2026-12-01T00:00:00Z' });
    expect(s.quests).toHaveLength(0);
    expect(s.processed).toContain(old.event_id);
  });
});
