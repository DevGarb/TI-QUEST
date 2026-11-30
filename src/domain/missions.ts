import type { Quest, QuestAction, QuestStatus, QuestType, XpLedgerEntry } from './types';
import { grantXp } from './ledger';
import { isTicketQuest } from './tickets';

/**
 * Ciclo de vida das missões (GDD §4.1):
 * GM atribui → jogador inicia → registra a entrega → aguarda validação →
 * GM aprova (XP uma única vez), pede ajustes ou rejeita, sempre com histórico.
 * Funções puras: recebem o estado e devolvem o novo, sem tocar no store.
 */

export type QuestActor = { role: 'PLAYER'; characterId: string } | { role: 'GAME_MASTER'; userId: string };

export type QuestError =
  | 'not_allowed'
  | 'not_found'
  | 'gm_only'
  | 'player_only'
  | 'not_assigned'
  | 'invalid_status'
  | 'evidence_required'
  | 'reason_required'
  | 'title_required'
  | 'assignee_required'
  | 'managed_by_grti'
  | 'xp_failed';

export type QuestResult = { ok: true; quest: Quest } | { ok: false; error: QuestError };
export type ReviewResult = { ok: true; quest: Quest; ledger: XpLedgerEntry[]; granted: XpLedgerEntry[] } | { ok: false; error: QuestError };

export type ReviewDecision = 'APPROVE' | 'REQUEST_CHANGES' | 'REJECT';

/** Mínimo de caracteres para a entrega e para a justificativa do GM. */
export const MIN_EVIDENCE_LENGTH = 20;
export const MIN_REASON_LENGTH = 10;

/** Tabela de exemplo de XP por dificuldade (D01 ainda em aberto). */
export const XP_BY_DIFFICULTY: Record<Quest['difficulty'], number> = { EASY: 100, MEDIUM: 200, HARD: 300, BOSS: 500 };

/** Esperando ação do jogador. */
export const PLAYER_TURN: ReadonlySet<QuestStatus> = new Set(['AVAILABLE', 'ASSIGNED', 'IN_PROGRESS', 'NEEDS_CHANGES']);
/** Encerradas: não mudam mais. */
export const CLOSED: ReadonlySet<QuestStatus> = new Set(['APPROVED', 'REJECTED', 'CANCELLED']);
/** Abertas = tudo que ainda não terminou (inclui aguardando validação). */
export const OPEN: ReadonlySet<QuestStatus> = new Set(['AVAILABLE', 'ASSIGNED', 'IN_PROGRESS', 'NEEDS_CHANGES', 'AWAITING_VALIDATION']);

const iso = (now: number) => new Date(now).toISOString();
const actorId = (a: QuestActor) => (a.role === 'PLAYER' ? a.characterId : a.userId);

function move(quest: Quest, status: QuestStatus, action: QuestAction, actor: QuestActor, now: number, note?: string, extra?: Partial<Quest>): Quest {
  const event = { at: iso(now), action, actorId: actorId(actor), ...(note ? { note } : {}) };
  return { ...quest, ...extra, status, history: [...(quest.history ?? []), event] };
}

function playerGuard(quest: Quest, actor: QuestActor): QuestError | null {
  // Chamado anda no GRTI; o XP vem ao derrotar o monstro do chamado fechado (T45).
  if (isTicketQuest(quest)) return 'managed_by_grti';
  if (actor.role !== 'PLAYER') return 'player_only';
  if (!quest.assignedCharacterIds.includes(actor.characterId)) return 'not_assigned';
  return null;
}

/** Jogador aceita a missão do quadro. */
export function startQuest(quest: Quest, actor: QuestActor, now: number): QuestResult {
  const denied = playerGuard(quest, actor);
  if (denied) return { ok: false, error: denied };
  if (quest.status !== 'AVAILABLE' && quest.status !== 'ASSIGNED') return { ok: false, error: 'invalid_status' };
  return { ok: true, quest: move(quest, 'IN_PROGRESS', 'STARTED', actor, now) };
}

/** Jogador registra o que fez e envia para o GM validar. */
export function submitQuest(quest: Quest, actor: QuestActor, evidence: string, now: number): QuestResult {
  const denied = playerGuard(quest, actor);
  if (denied) return { ok: false, error: denied };
  if (quest.status !== 'IN_PROGRESS' && quest.status !== 'NEEDS_CHANGES') return { ok: false, error: 'invalid_status' };
  const text = evidence.trim();
  if (quest.evidenceRequired && text.length < MIN_EVIDENCE_LENGTH) return { ok: false, error: 'evidence_required' };
  const by = actorId(actor);
  return {
    ok: true,
    quest: move(quest, 'AWAITING_VALIDATION', 'SUBMITTED', actor, now, undefined, {
      evidence: { text, submittedBy: by, submittedAt: iso(now) },
    }),
  };
}

/**
 * GM decide sobre uma entrega. Aprovar credita o XP de cada participante pelo
 * ledger (idempotente: repetir não duplica). Pedir ajustes ou rejeitar exige justificativa.
 */
export function reviewQuest(
  quest: Quest,
  ledger: XpLedgerEntry[],
  actor: QuestActor,
  decision: ReviewDecision,
  reason: string,
  now: number,
): ReviewResult {
  if (actor.role !== 'GAME_MASTER') return { ok: false, error: 'gm_only' };
  if (isTicketQuest(quest)) return { ok: false, error: 'managed_by_grti' };
  if (quest.status !== 'AWAITING_VALIDATION') return { ok: false, error: 'invalid_status' };
  const note = reason.trim();
  if (decision !== 'APPROVE' && note.length < MIN_REASON_LENGTH) return { ok: false, error: 'reason_required' };

  if (decision === 'REQUEST_CHANGES') {
    return { ok: true, quest: move(quest, 'NEEDS_CHANGES', 'CHANGES_REQUESTED', actor, now, note), ledger, granted: [] };
  }
  if (decision === 'REJECT') {
    return { ok: true, quest: move(quest, 'REJECTED', 'REJECTED', actor, now, note), ledger, granted: [] };
  }

  let next = ledger;
  const granted: XpLedgerEntry[] = [];
  for (const characterId of quest.assignedCharacterIds) {
    const r = grantXp(next, {
      characterId,
      sourceType: 'QUEST',
      sourceId: quest.id,
      amount: quest.xpReward,
      reason: `Missão aprovada: ${quest.title}`,
      approvedBy: actor.userId,
      grantedAt: iso(now),
    });
    if (r.ok) {
      next = r.ledger;
      granted.push(r.entry);
    } else if (r.error !== 'DUPLICATE') {
      return { ok: false, error: 'xp_failed' };
    }
  }
  return { ok: true, quest: move(quest, 'APPROVED', 'APPROVED', actor, now, note || undefined), ledger: next, granted };
}

/** GM cancela uma missão que ainda não terminou. Não mexe no XP. */
export function cancelQuest(quest: Quest, actor: QuestActor, reason: string, now: number): QuestResult {
  if (actor.role !== 'GAME_MASTER') return { ok: false, error: 'gm_only' };
  if (isTicketQuest(quest)) return { ok: false, error: 'managed_by_grti' };
  if (CLOSED.has(quest.status)) return { ok: false, error: 'invalid_status' };
  const note = reason.trim();
  if (note.length < MIN_REASON_LENGTH) return { ok: false, error: 'reason_required' };
  return { ok: true, quest: move(quest, 'CANCELLED', 'CANCELLED', actor, now, note) };
}

export type NewQuestInput = {
  title: string;
  description: string;
  type: QuestType;
  region: string;
  difficulty: Quest['difficulty'];
  assignedCharacterIds: string[];
  dueAt?: string;
  xpReward?: number;
  evidenceRequired?: boolean;
  /** Marco do PDI que a missão comprova. */
  linkedPdiMilestoneId?: string;
};

/** GM cadastra e atribui uma missão (já nasce atribuída). */
export function createQuest(input: NewQuestInput, actor: QuestActor, id: string, now: number): QuestResult {
  if (actor.role !== 'GAME_MASTER') return { ok: false, error: 'gm_only' };
  const title = input.title.trim();
  if (!title) return { ok: false, error: 'title_required' };
  const assigned = [...new Set(input.assignedCharacterIds)];
  if (assigned.length === 0) return { ok: false, error: 'assignee_required' };
  const xp = input.xpReward && Number.isInteger(input.xpReward) && input.xpReward > 0 ? input.xpReward : XP_BY_DIFFICULTY[input.difficulty];
  const base: Quest = {
    id,
    type: input.type,
    title,
    description: input.description.trim(),
    region: input.region.trim() || 'Sala de Comando',
    assignedCharacterIds: assigned,
    status: 'ASSIGNED',
    difficulty: input.difficulty,
    xpReward: xp,
    evidenceRequired: input.evidenceRequired ?? true,
    source: 'MANUAL',
    ...(input.dueAt ? { dueAt: input.dueAt } : {}),
    ...(input.linkedPdiMilestoneId ? { linkedPdiMilestoneId: input.linkedPdiMilestoneId } : {}),
  };
  return { ok: true, quest: move(base, 'ASSIGNED', 'CREATED', actor, now) };
}

// ── Agenda ────────────────────────────────────────────────────────────────

/** America/Fortaleza é UTC-3 o ano todo (sem horário de verão). */
const FORTALEZA_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Segunda-feira (AAAA-MM-DD, horário de Fortaleza) da semana da data. */
export function weekStartOf(date: string | number): string {
  const local = new Date((typeof date === 'number' ? date : Date.parse(date)) - FORTALEZA_OFFSET_MS);
  const sinceMonday = (local.getUTCDay() + 6) % 7;
  return new Date(local.getTime() - sinceMonday * DAY_MS).toISOString().slice(0, 10);
}

/** Atrasada = prazo vencido e a bola ainda está com o jogador. */
export function isOverdue(quest: Quest, now: number): boolean {
  return !!quest.dueAt && Date.parse(quest.dueAt) < now && PLAYER_TURN.has(quest.status);
}

export type QuestView = 'open' | 'awaiting' | 'closed' | 'all';
export type QuestFilter = { view: QuestView; type?: QuestType | 'ALL'; characterId?: string | 'ALL' };

export function matchesView(status: QuestStatus, view: QuestView): boolean {
  if (view === 'open') return PLAYER_TURN.has(status);
  if (view === 'awaiting') return status === 'AWAITING_VALIDATION';
  if (view === 'closed') return CLOSED.has(status);
  return status !== 'DRAFT';
}

export function filterQuests(quests: Quest[], f: QuestFilter): Quest[] {
  return quests.filter(
    (q) =>
      matchesView(q.status, f.view) &&
      (!f.type || f.type === 'ALL' || q.type === f.type) &&
      (!f.characterId || f.characterId === 'ALL' || q.assignedCharacterIds.includes(f.characterId)),
  );
}

export type WeekGroup = { weekStart: string | null; quests: Quest[] };

/** Agrupa por semana do prazo (mais antiga primeiro); sem prazo vai para o fim. */
export function groupByWeek(quests: Quest[]): WeekGroup[] {
  const map = new Map<string | null, Quest[]>();
  for (const q of quests) {
    const key = q.dueAt ? weekStartOf(q.dueAt) : null;
    map.set(key, [...(map.get(key) ?? []), q]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b)))
    .map(([weekStart, list]) => ({
      weekStart,
      quests: list.slice().sort((x, y) => (x.dueAt ?? '').localeCompare(y.dueAt ?? '') || x.title.localeCompare(y.title)),
    }));
}

export function questCounts(quests: Quest[], now: number) {
  return {
    open: quests.filter((q) => PLAYER_TURN.has(q.status)).length,
    awaiting: quests.filter((q) => q.status === 'AWAITING_VALIDATION').length,
    closed: quests.filter((q) => CLOSED.has(q.status)).length,
    overdue: quests.filter((q) => isOverdue(q, now)).length,
  };
}

export function describeQuestError(error: QuestError): string {
  switch (error) {
    case 'not_allowed':
      return 'Entre com um personagem ou como Game Master.';
    case 'not_found':
      return 'Missão não encontrada.';
    case 'gm_only':
      return 'Só o Game Master pode fazer isso.';
    case 'player_only':
      return 'Só o jogador da missão pode fazer isso.';
    case 'not_assigned':
      return 'Esta missão não está atribuída a você.';
    case 'invalid_status':
      return 'A missão não está numa etapa que permita essa ação.';
    case 'evidence_required':
      return `Descreva o que foi feito (mínimo de ${MIN_EVIDENCE_LENGTH} caracteres).`;
    case 'reason_required':
      return `Escreva a justificativa (mínimo de ${MIN_REASON_LENGTH} caracteres).`;
    case 'title_required':
      return 'Dê um título para a missão.';
    case 'assignee_required':
      return 'Escolha pelo menos um jogador.';
    case 'managed_by_grti':
      return 'Este chamado é tratado no GRTI. Quando ele for fechado e pontuado lá, derrote o monstro dele na Torre para coletar o XP.';
    case 'xp_failed':
      return 'Não foi possível registrar o XP no ledger.';
  }
}
