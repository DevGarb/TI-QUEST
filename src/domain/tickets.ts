/**
 * Chamados como monstros da Torre.
 *
 * Regra: só existe XP de chamado FECHADO e PONTUADO (no GRTI: "Fechado" = atendimento aprovado).
 * O chamado fechado vira um monstro "acordado"; derrotá-lo coleta o XP, uma vez. Chamado em andamento
 * aparece "adormecido" e serve só para treino. A pontuação define o XP e a dificuldade (8+ = chefe).
 * Para o XP não depender de habilidade em jogo, cada derrota deixa o monstro mais fraco (até metade da vida).
 */
import { hasGrant } from './ledger';
import type { Quest, XpLedgerEntry } from './types';

export const BOSS_POINTS = 8;
export const XP_PER_POINT = 10;

export function isTicketQuest(q: Pick<Quest, 'type'>): boolean {
  return q.type === 'TICKET' || q.type === 'BOSS';
}

/** Pontos → dificuldade: 1–2 fraco, 3–5 comum, 6–7 perigoso, 8+ chefe. */
export function difficultyFromPoints(points: number): Quest['difficulty'] {
  if (points >= BOSS_POINTS) return 'BOSS';
  if (points >= 6) return 'HARD';
  if (points >= 3) return 'MEDIUM';
  return 'EASY';
}

export function xpFromPoints(points: number): number {
  return Math.max(XP_PER_POINT, Math.round(points * XP_PER_POINT));
}

const OPEN = new Set<Quest['status']>(['AVAILABLE', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_VALIDATION']);

/** pronto = fechado e com XP para coletar; coletado = XP já recebido; aberto = em andamento (treino). */
export type TicketState = 'pronto' | 'coletado' | 'aberto';

export function ticketState(q: Quest, ledger: XpLedgerEntry[], characterId: string): TicketState | null {
  if (!isTicketQuest(q) || !q.assignedCharacterIds.includes(characterId)) return null;
  if (q.status === 'APPROVED') return hasGrant(ledger, characterId, 'QUEST', q.id) ? 'coletado' : 'pronto';
  if (OPEN.has(q.status)) return 'aberto';
  return null;
}

/** XP que o monstro vale (o da missão, que vem da pontuação do chamado). */
export function ticketXpValue(q: Quest): number {
  return q.points !== undefined ? xpFromPoints(q.points) : q.xpReward;
}

/** Vida do monstro depois de N derrotas: −25% por derrota, no mínimo 50%. */
export function weakenedHpMult(defeats: number): number {
  return Math.max(0.5, 1 - 0.25 * Math.max(0, defeats));
}
