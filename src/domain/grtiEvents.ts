/**
 * Tradutor de eventos do GRTI (outbox) → jogo. Puro e idempotente por `event_id`.
 * Usado pelo servidor (edge function) quando a integração for ligada; hoje roda nos testes e num
 * simulador local (MockGrtiSource). Ver docs/INTEGRACAO_GRTI.md e server/README.md.
 *
 * Privacidade: o evento traz só metadados (id, título resumido, categoria, prioridade, status, pontos).
 * Nada de solicitante, telefone ou descrição.
 */
import { difficultyFromPoints, xpFromPoints } from './tickets';
import type { Quest, XpLedgerEntry } from './types';

export type GrtiPriority = 'Baixa' | 'Média' | 'Alta' | 'Urgente';

export type GrtiEvent = {
  event_id: string;
  /** ticket.scored = chamado fechado recebeu (ou mudou) a pontuação, manual ou pela IA do GRTI (T47, webhook). */
  event_type: 'ticket.assigned' | 'ticket.closed' | 'ticket.scored' | 'ticket.reopened' | 'ticket.rework';
  /** Usuário do GRTI (técnico responsável). */
  user_id: string | null;
  occurred_at: string;
  payload: {
    ticket_id: string;
    title_short?: string;
    category_name?: string;
    priority?: GrtiPriority;
    type?: string;
    points?: number;
    csat?: number | null;
    reworks?: number;
  };
};

/** Usuário do GRTI → personagem do jogo (vem do login único no Supabase Auth). */
export type GrtiMapping = {
  userToCharacter: Record<string, string>;
  /** Início da integração (T47): eventos anteriores são ignorados. Começa "daqui pra frente", sem importar o passado. */
  goLiveAt?: string;
};

export type GrtiState = { quests: Quest[]; ledger: XpLedgerEntry[]; processed: string[] };

const DIFFICULTY: Record<GrtiPriority, Quest['difficulty']> = { Baixa: 'EASY', 'Média': 'MEDIUM', Alta: 'HARD', Urgente: 'BOSS' };
const HARDER: Record<Quest['difficulty'], Quest['difficulty']> = { EASY: 'MEDIUM', MEDIUM: 'HARD', HARD: 'BOSS', BOSS: 'BOSS' };

export const grtiQuestId = (ticketId: string) => `grti:${ticketId}`;

/** Título curto e seguro (sem quebras, até 80 caracteres). */
function safeTitle(e: GrtiEvent): string {
  const t = (e.payload.title_short ?? e.payload.category_name ?? 'Chamado').replace(/\s+/g, ' ').trim();
  return t.length > 80 ? `${t.slice(0, 77)}…` : t;
}

/** XP de um chamado fechado (fórmula proposta em INTEGRACAO_GRTI.md, D01). */
export function ticketXp(points = 0, csat?: number | null, reworks = 0): number {
  const base = points * 10 * (1 + 0.1 * ((csat ?? 3) - 3)) * (reworks > 0 ? 0.8 : 1);
  return Math.max(10, Math.round(base));
}

export function applyGrtiEvent(state: GrtiState, e: GrtiEvent, map: GrtiMapping): GrtiState {
  if (state.processed.includes(e.event_id)) return state;
  const processed = [...state.processed, e.event_id];
  if (map.goLiveAt && Date.parse(e.occurred_at) < Date.parse(map.goLiveAt)) return { ...state, processed };
  const characterId = e.user_id ? map.userToCharacter[e.user_id] : undefined;
  const qid = grtiQuestId(e.payload.ticket_id);
  const existing = state.quests.find((q) => q.id === qid);
  let quests = state.quests;
  const ledger = state.ledger;

  switch (e.event_type) {
    case 'ticket.assigned': {
      if (!characterId) break;
      const difficulty = DIFFICULTY[e.payload.priority ?? 'Média'];
      const q: Quest = {
        id: qid,
        type: difficulty === 'BOSS' ? 'BOSS' : 'TICKET',
        title: safeTitle(e),
        description: 'Chamado do GRTI.',
        region: e.payload.category_name ?? 'Torre dos Chamados',
        assignedCharacterIds: [characterId],
        status: 'ASSIGNED',
        difficulty,
        xpReward: ticketXp(e.payload.points),
        evidenceRequired: false,
        source: 'INTEGRATION',
        externalRef: e.payload.ticket_id,
      };
      if (e.payload.points !== undefined) q.points = e.payload.points;
      quests = existing ? quests.map((x) => (x.id === qid ? { ...x, ...q, difficulty: x.difficulty } : x)) : [...quests, q];
      break;
    }
    case 'ticket.closed':
    case 'ticket.scored': {
      // T45/T47: fechado E pontuado acorda o monstro (cria, se o chamado nasceu antes do jogo ouvir). Sem pontos
      // ainda, ele espera adormecido ("aguardando pontuação"). O XP (10 por ponto) só entra ao derrotar o monstro.
      const points = e.payload.points;
      const scored = points !== undefined && points > 0;
      const patch: Partial<Quest> = scored
        ? { status: 'APPROVED', points, xpReward: xpFromPoints(points), difficulty: difficultyFromPoints(points), type: difficultyFromPoints(points) === 'BOSS' ? 'BOSS' : 'TICKET' }
        : { status: 'AWAITING_VALIDATION' };
      if (existing) {
        if (!scored && existing.status === 'APPROVED') break; // "fechado" repetido não apaga uma pontuação já recebida
        quests = quests.map((x) => (x.id === qid ? { ...x, ...patch } : x));
      } else if (characterId) {
        quests = [...quests, {
          id: qid, type: 'TICKET', title: safeTitle(e), description: 'Chamado do GRTI.',
          region: e.payload.category_name ?? 'Torre dos Chamados', assignedCharacterIds: [characterId],
          status: 'AWAITING_VALIDATION', difficulty: 'EASY', xpReward: 10, evidenceRequired: false,
          source: 'INTEGRATION', externalRef: e.payload.ticket_id, ...patch,
        }];
      }
      break;
    }
    case 'ticket.reopened':
      // O monstro volta, mais forte ("retrabalho"). Estorno de XP é decisão do Mestre (ajuste com justificativa).
      if (existing) quests = quests.map((x) => (x.id === qid ? { ...x, status: 'IN_PROGRESS', difficulty: HARDER[x.difficulty], type: HARDER[x.difficulty] === 'BOSS' ? 'BOSS' : x.type } : x));
      break;
    case 'ticket.rework':
      break;
  }
  return { quests, ledger, processed };
}

/** Simulador local de eventos no formato da outbox (para testes e demonstração sem GRTI). */
export function mockGrtiSource(userId: string, ticketId: string, priority: GrtiPriority, title: string): GrtiEvent[] {
  const t0 = '2026-12-01T09:00:00-03:00';
  return [
    { event_id: `ticket:${ticketId}:assigned:${t0}`, event_type: 'ticket.assigned', user_id: userId, occurred_at: t0, payload: { ticket_id: ticketId, title_short: title, priority, category_name: 'Infraestrutura', points: 3 } },
    { event_id: `ticket:${ticketId}:closed:${t0}`, event_type: 'ticket.closed', user_id: userId, occurred_at: t0, payload: { ticket_id: ticketId, title_short: title, priority, points: 3, csat: 5, reworks: 0 } },
  ];
}

/** Webhook simulado de "chamado pontuado" (Console do Mestre e testes), no mesmo formato que o GRTI envia. */
export function mockScoredWebhook(userId: string, ticketId: string, points: number, title: string, category = 'Suporte', at = new Date().toISOString()): GrtiEvent {
  return { event_id: `ticket:${ticketId}:scored:${points}`, event_type: 'ticket.scored', user_id: userId, occurred_at: at, payload: { ticket_id: ticketId, title_short: title, category_name: category, points } };
}
