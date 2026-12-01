import type { AttributeId, Quest } from './types';

/**
 * PDI como campanha principal (GDD §9) e treinamentos da Academia Arcana.
 * Simples de propósito: o Game Master escreve a meta de cada pessoa e os passos,
 * e marca cada passo como A fazer, Fazendo ou Feito. A pessoa só acompanha.
 */
export type PdiStatus = 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDO';

export const PDI_STATUS_LABEL: Record<PdiStatus, string> = { PENDENTE: 'A fazer', EM_ANDAMENTO: 'Fazendo', CONCLUIDO: 'Feito' };

/** Próximo andamento ao clicar na etiqueta: A fazer → Fazendo → Feito → A fazer. */
export const NEXT_STATUS: Record<PdiStatus, PdiStatus> = { PENDENTE: 'EM_ANDAMENTO', EM_ANDAMENTO: 'CONCLUIDO', CONCLUIDO: 'PENDENTE' };

/** Um passo do PDI. */
export type PdiMilestone = {
  id: string;
  characterId: string;
  /** Ordem do passo (30, 60, 90…). Sem mês, a tela mostra "N dias". */
  day: number;
  /** Mês do passo (AAAA-MM), opcional. */
  month?: string;
  /** O que fazer neste passo. */
  goal: string;
  /** Andamento marcado pelo Game Master. */
  status: PdiStatus;
};

/** A meta do ciclo de cada pessoa. */
export type PdiPlan = { characterId: string; goal: string };

export type Training = {
  id: string;
  title: string;
  /** Atributo do jogo que o treinamento desenvolve. */
  attribute: AttributeId;
  format: 'Lição' | 'Laboratório' | 'Desafio';
  minutes: number;
  xp: number;
  status: 'EM_BREVE';
};

export const SEED_PDI_MILESTONES: PdiMilestone[] = [
  { id: 'pdi_isa_30', characterId: 'char_isabelle', day: 30, goal: 'Agenda estruturada e prática documentada de software', status: 'EM_ANDAMENTO' },
  { id: 'pdi_isa_60', characterId: 'char_isabelle', day: 60, goal: 'Protótipo de melhoria com IA para uma atividade real', status: 'PENDENTE' },
  { id: 'pdi_isa_90', characterId: 'char_isabelle', day: 90, goal: 'Solução simples demonstrada, com instruções e antes/depois', status: 'PENDENTE' },
  { id: 'pdi_fel_30', characterId: 'char_felipe', day: 30, goal: 'Agenda e checklist de encerramento de chamados', status: 'EM_ANDAMENTO' },
  { id: 'pdi_fel_60', characterId: 'char_felipe', day: 60, goal: 'Auditoria amostral e correção das causas de retrabalho', status: 'PENDENTE' },
  { id: 'pdi_fel_90', characterId: 'char_felipe', day: 90, goal: 'Processo de atendimento melhorado e documentado', status: 'PENDENTE' },
  { id: 'pdi_vic_30', characterId: 'char_victor', day: 30, goal: 'Cronograma de projetos com riscos e responsáveis', status: 'EM_ANDAMENTO' },
  { id: 'pdi_vic_60', characterId: 'char_victor', day: 60, goal: 'Melhoria técnica testada e homologada', status: 'PENDENTE' },
  { id: 'pdi_vic_90', characterId: 'char_victor', day: 90, goal: 'Projeto conduzido com autonomia e resultados apresentados', status: 'PENDENTE' },
  // Danilo: PDI do ciclo Jan–Jun 2027 combinado com o gestor, um passo por mês.
  { id: 'pdi_dan_jan', characterId: 'char_danilo', day: 30, month: '2027-01', goal: 'Método: definir com o gestor o quadro de demandas (etapas, responsáveis, datas) e o modelo de status report.', status: 'PENDENTE' },
  { id: 'pdi_dan_fev', characterId: 'char_danilo', day: 60, month: '2027-02', goal: 'Primeira demanda: assumir 1 demanda de ponta a ponta, com status report toda sexta.', status: 'PENDENTE' },
  { id: 'pdi_dan_mar', characterId: 'char_danilo', day: 90, month: '2027-03', goal: 'Ritual de prazo: toda segunda, 15 minutos com a equipe sobre o que vence e o que está travado.', status: 'PENDENTE' },
  { id: 'pdi_dan_abr', characterId: 'char_danilo', day: 120, month: '2027-04', goal: 'Escalar cedo: travou 2 dias, leva ao gestor com o impacto no prazo e uma proposta de saída.', status: 'PENDENTE' },
  { id: 'pdi_dan_mai', characterId: 'char_danilo', day: 150, month: '2027-05', goal: 'Mais frentes: conduzir 2 demandas em paralelo e manter as áreas envolvidas informadas.', status: 'PENDENTE' },
  { id: 'pdi_dan_jun', characterId: 'char_danilo', day: 180, month: '2027-06', goal: 'Líder de projetos: apresentar ao gestor o balanço do semestre (entregas, prazos e aprendizados).', status: 'PENDENTE' },
];

export const SEED_PDI_PLANS: PdiPlan[] = [
  { characterId: 'char_danilo', goal: 'Liderar projetos de ponta a ponta, com prazo e status sob controle' },
];

/** Ids antigos do rascunho 30/60/90 do Danilo → passos mensais (missões já ligadas seguem o passo). */
export const LEGACY_MILESTONE_IDS: Record<string, string> = { pdi_dan_30: 'pdi_dan_jan', pdi_dan_60: 'pdi_dan_fev', pdi_dan_90: 'pdi_dan_mar' };

export const TRAININGS: Training[] = [
  { id: 'tr_gpo', title: 'Os Selos da Câmara: políticas de acesso (GPO)', attribute: 'diagnostico', format: 'Lição', minutes: 20, xp: 30, status: 'EM_BREVE' },
  { id: 'tr_n8n', title: 'Feitiço do Fluxo Autônomo: primeira automação no n8n', attribute: 'automacao', format: 'Laboratório', minutes: 45, xp: 60, status: 'EM_BREVE' },
  { id: 'tr_api', title: 'Portais Arcanos: webhooks e autenticação de APIs', attribute: 'desenvolvimento', format: 'Laboratório', minutes: 40, xp: 50, status: 'EM_BREVE' },
  { id: 'tr_rede', title: 'A Névoa Lenta: diagnóstico de latência de rede', attribute: 'infraestrutura', format: 'Desafio', minutes: 30, xp: 40, status: 'EM_BREVE' },
  { id: 'tr_doc', title: 'Escrevendo para o Grimório: como fazer um bom P.O.P.', attribute: 'comunicacao', format: 'Lição', minutes: 15, xp: 25, status: 'EM_BREVE' },
  { id: 'tr_review', title: 'O Olhar do Sábio: code review que ensina', attribute: 'lideranca', format: 'Lição', minutes: 25, xp: 35, status: 'EM_BREVE' },
];

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

/** "2027-01" → "Jan/2027". */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-');
  return `${MONTHS[Number(m) - 1] ?? m}/${y}`;
}

/** Quando é o passo: o mês, ou "N dias" quando não tem mês. */
export function stepWhen(m: PdiMilestone): string {
  return m.month ? monthLabel(m.month) : `${m.day} dias`;
}

/** Nome do passo para a missão ligada e listas. */
export function milestoneTitle(m: PdiMilestone): string {
  return m.month ? `Passo de ${monthLabel(m.month)}` : `Marco dos ${m.day} dias`;
}

export function pdiPlanOf(plans: PdiPlan[], characterId: string): PdiPlan | undefined {
  return plans.find((p) => p.characterId === characterId);
}

export function milestonesOf(milestones: PdiMilestone[], characterId: string): PdiMilestone[] {
  return milestones.filter((m) => m.characterId === characterId).sort((a, b) => a.day - b.day);
}

export function milestoneById(milestones: PdiMilestone[], id: string | undefined): PdiMilestone | undefined {
  return id ? milestones.find((m) => m.id === id) : undefined;
}

/** Missões da pessoa ligadas ao passo (canceladas e rejeitadas ficam de fora). */
export function questsOfStep(quests: Quest[], stepId: string, characterId: string): Quest[] {
  return quests.filter(
    (q) => q.linkedPdiMilestoneId === stepId && q.assignedCharacterIds.includes(characterId) && q.status !== 'CANCELLED' && q.status !== 'REJECTED',
  );
}

export function pdiProgress(steps: PdiMilestone[]): { done: number; total: number } {
  return { done: steps.filter((m) => m.status === 'CONCLUIDO').length, total: steps.length };
}

// ── Edição pelo Game Master ──

export type PdiError = 'gm_only' | 'goal_required' | 'invalid_month';

export type PdiStepInput = { id?: string; month?: string; goal: string; status: PdiStatus };
export type PdiInput = { characterId: string; goal: string; steps: PdiStepInput[] };

const isMonth = (v: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

/**
 * Grava o PDI inteiro de uma pessoa: a meta e os passos na ordem da tela.
 * Linha sem texto é ignorada. Sem meta e sem passos, o PDI da pessoa é apagado.
 */
export function savePdi(
  st: { plans: PdiPlan[]; milestones: PdiMilestone[] },
  input: PdiInput,
  newId: (i: number) => string,
): { ok: true; plans: PdiPlan[]; milestones: PdiMilestone[]; removed: string[] } | { ok: false; error: PdiError } {
  const goal = input.goal.trim();
  const rows = input.steps.map((s) => ({ ...s, goal: s.goal.trim(), month: s.month?.trim() || undefined })).filter((s) => s.goal);
  if (!goal && rows.length > 0) return { ok: false, error: 'goal_required' };
  if (rows.some((s) => s.month && !isMonth(s.month))) return { ok: false, error: 'invalid_month' };

  const before = st.milestones.filter((m) => m.characterId === input.characterId);
  const steps: PdiMilestone[] = rows.map((s, i) => ({
    id: s.id && before.some((m) => m.id === s.id) ? s.id : newId(i),
    characterId: input.characterId,
    day: (i + 1) * 30,
    ...(s.month ? { month: s.month } : {}),
    goal: s.goal,
    status: s.status,
  }));
  const kept = new Set(steps.map((m) => m.id));
  const others = st.plans.filter((p) => p.characterId !== input.characterId);
  return {
    ok: true,
    plans: goal ? [...others, { characterId: input.characterId, goal }] : others,
    milestones: [...st.milestones.filter((m) => m.characterId !== input.characterId), ...steps],
    removed: before.filter((m) => !kept.has(m.id)).map((m) => m.id),
  };
}

export function describePdiError(error: PdiError): string {
  switch (error) {
    case 'gm_only': return 'Só o Game Master edita o PDI.';
    case 'goal_required': return 'Escreva a meta antes de salvar.';
    case 'invalid_month': return 'Mês inválido em algum passo.';
  }
}
