import type { ChecklistScore, WeeklyChecklist } from './types';
import type { QuestActor } from './missions';

/**
 * Checklist semanal do GM (GDD §8). Rubrica de piloto, ainda não aprovada (D02):
 * os pesos ficam aqui para serem trocados num lugar só.
 * Não gera XP nem ranking: é acompanhamento, visível só para a pessoa e o GM.
 */

export type ChecklistCriterion = { id: string; label: string; maxScore: number; evidenceHint: string };

export const CHECKLIST_CRITERIA: readonly ChecklistCriterion[] = [
  { id: 'agenda', label: 'Agenda e planejamento', maxScore: 20, evidenceHint: 'Calendário ou backlog com prioridades e datas' },
  { id: 'compromissos', label: 'Compromissos e acompanhamento', maxScore: 25, evidenceHint: 'Marcos concluídos e pendências justificadas' },
  { id: 'qualidade', label: 'Qualidade, documentação e processo', maxScore: 25, evidenceHint: 'Checklist de qualidade e amostras validadas' },
  { id: 'pdi', label: 'Desenvolvimento do PDI e inovação', maxScore: 20, evidenceHint: 'Entrega incremental demonstrável' },
  { id: 'comunicacao', label: 'Comunicação e colaboração', maxScore: 10, evidenceHint: 'Bloqueios comunicados, repasses e cooperação' },
];

export const CHECKLIST_MAX = CHECKLIST_CRITERIA.reduce((s, c) => s + c.maxScore, 0);
export const MIN_SUMMARY_LENGTH = 10;

export type ChecklistError = 'gm_only' | 'locked' | 'invalid_score' | 'na_note_required' | 'summary_required';
export type ChecklistResult = { ok: true; checklists: WeeklyChecklist[]; checklist: WeeklyChecklist } | { ok: false; error: ChecklistError };

export type ChecklistInput = { characterId: string; weekStart: string; scores: ChecklistScore[]; summary: string };

export function checklistId(characterId: string, weekStart: string) {
  return `chk_${characterId}_${weekStart}`;
}

export function findChecklist(list: WeeklyChecklist[], characterId: string, weekStart: string) {
  return list.find((c) => c.characterId === characterId && c.weekStart === weekStart);
}

/** Todos os critérios, preenchidos com o que já foi salvo. */
export function normalizeScores(scores: ChecklistScore[]): ChecklistScore[] {
  return CHECKLIST_CRITERIA.map((c) => {
    const s = scores.find((x) => x.criterionId === c.id);
    return s ? { ...s } : { criterionId: c.id, score: 0, applicable: true };
  });
}

/** Total sobre os critérios que se aplicam (ausência justificada não pune). */
export function checklistTotal(scores: ChecklistScore[]) {
  let score = 0;
  let max = 0;
  for (const c of CHECKLIST_CRITERIA) {
    const s = scores.find((x) => x.criterionId === c.id);
    if (s && !s.applicable) continue;
    max += c.maxScore;
    score += s ? s.score : 0;
  }
  return { score, max, percent: max === 0 ? null : Math.round((score / max) * 100) };
}

function check(input: ChecklistInput, final: boolean): ChecklistError | null {
  for (const c of CHECKLIST_CRITERIA) {
    const s = input.scores.find((x) => x.criterionId === c.id);
    if (!s) continue;
    if (s.applicable && (!Number.isInteger(s.score) || s.score < 0 || s.score > c.maxScore)) return 'invalid_score';
    if (!s.applicable && !s.note?.trim()) return 'na_note_required';
  }
  if (final && input.summary.trim().length < MIN_SUMMARY_LENGTH) return 'summary_required';
  return null;
}

function upsert(list: WeeklyChecklist[], input: ChecklistInput, actor: QuestActor, now: number, validate: boolean): ChecklistResult {
  if (actor.role !== 'GAME_MASTER') return { ok: false, error: 'gm_only' };
  const existing = findChecklist(list, input.characterId, input.weekStart);
  if (existing?.status === 'VALIDATED') return { ok: false, error: 'locked' };
  const problem = check(input, validate);
  if (problem) return { ok: false, error: problem };
  const at = new Date(now).toISOString();
  const checklist: WeeklyChecklist = {
    id: checklistId(input.characterId, input.weekStart),
    characterId: input.characterId,
    weekStart: input.weekStart,
    scores: normalizeScores(input.scores).map((s) => (s.applicable ? { ...s, note: s.note?.trim() || undefined } : { ...s, score: 0, note: s.note!.trim() })),
    summary: input.summary.trim(),
    status: validate ? 'VALIDATED' : 'DRAFT',
    updatedAt: at,
    ...(validate ? { validatedBy: actor.userId, validatedAt: at } : {}),
  };
  const checklists = existing ? list.map((c) => (c === existing ? checklist : c)) : [...list, checklist];
  return { ok: true, checklists, checklist };
}

/** GM guarda um rascunho (pode voltar e mudar). */
export function saveChecklist(list: WeeklyChecklist[], input: ChecklistInput, actor: QuestActor, now: number) {
  return upsert(list, input, actor, now, false);
}

/** GM valida: fica registrado e não muda mais. Exige justificativa geral. */
export function validateChecklist(list: WeeklyChecklist[], input: ChecklistInput, actor: QuestActor, now: number) {
  return upsert(list, input, actor, now, true);
}

/** O que cada um pode ver: GM vê tudo; a pessoa vê só os próprios checklists validados. */
export function visibleChecklists(list: WeeklyChecklist[], viewer: QuestActor | null): WeeklyChecklist[] {
  if (!viewer) return [];
  if (viewer.role === 'GAME_MASTER') return list;
  return list.filter((c) => c.characterId === viewer.characterId && c.status === 'VALIDATED');
}

export function describeChecklistError(error: ChecklistError): string {
  switch (error) {
    case 'gm_only':
      return 'Só o Game Master registra o checklist semanal.';
    case 'locked':
      return 'Este checklist já foi validado e não pode mais ser alterado.';
    case 'invalid_score':
      return 'Cada nota precisa ser um número inteiro entre 0 e o máximo do critério.';
    case 'na_note_required':
      return 'Explique por que o critério não se aplica nesta semana.';
    case 'summary_required':
      return `Escreva a justificativa geral (mínimo de ${MIN_SUMMARY_LENGTH} caracteres) para validar.`;
  }
}
