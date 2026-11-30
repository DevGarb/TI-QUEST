import type { AttributeId, Quest } from './types';

/**
 * PDI como campanha principal (GDD §9) e treinamentos da Academia Arcana.
 * Status: RASCUNHO — metas propostas, ainda não validadas pelo gestor com cada pessoa.
 */
export type PdiStatus = 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDO';

export type PdiMilestone = {
  id: string;
  characterId: string;
  /** Ordem do marco em dias desde o início do ciclo (30 = 1º mês, 60 = 2º...). */
  day: number;
  goal: string;
  /** Nome do marco quando o PDI é por passos (ex.: "Passo 1 · Jan · Método"). Sem ele: "Marco dos N dias". */
  label?: string;
  /** Sinal de avanço combinado com o gestor: o que prova que o passo foi dado. */
  signal?: string;
  /** Status do rascunho. Quando há missões ligadas, o status vem delas (ver milestoneStatus). */
  status: PdiStatus;
};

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

export const PDI_DRAFT: PdiMilestone[] = [
  { id: 'pdi_isa_30', characterId: 'char_isabelle', day: 30, goal: 'Agenda estruturada e prática documentada de software', status: 'EM_ANDAMENTO' },
  { id: 'pdi_isa_60', characterId: 'char_isabelle', day: 60, goal: 'Protótipo de melhoria com IA para uma atividade real', status: 'PENDENTE' },
  { id: 'pdi_isa_90', characterId: 'char_isabelle', day: 90, goal: 'Solução simples demonstrada, com instruções e antes/depois', status: 'PENDENTE' },
  { id: 'pdi_fel_30', characterId: 'char_felipe', day: 30, goal: 'Agenda e checklist de encerramento de chamados', status: 'EM_ANDAMENTO' },
  { id: 'pdi_fel_60', characterId: 'char_felipe', day: 60, goal: 'Auditoria amostral e correção das causas de retrabalho', status: 'PENDENTE' },
  { id: 'pdi_fel_90', characterId: 'char_felipe', day: 90, goal: 'Processo de atendimento melhorado e documentado', status: 'PENDENTE' },
  { id: 'pdi_vic_30', characterId: 'char_victor', day: 30, goal: 'Cronograma de projetos com riscos e responsáveis', status: 'EM_ANDAMENTO' },
  { id: 'pdi_vic_60', characterId: 'char_victor', day: 60, goal: 'Melhoria técnica testada e homologada', status: 'PENDENTE' },
  { id: 'pdi_vic_90', characterId: 'char_victor', day: 90, goal: 'Projeto conduzido com autonomia e resultados apresentados', status: 'PENDENTE' },
  // Danilo: PDI real do ciclo Jan–Jun 2027 (Trilha de Carreira com o gestor Gabriel), um passo por mês.
  { id: 'pdi_dan_jan', characterId: 'char_danilo', day: 30, label: 'Passo 1 · Jan · Método', goal: 'Definir com o gestor o quadro de demandas: etapas, responsáveis, datas e o modelo de status report.', signal: 'Quadro ativo com as demandas do setor', status: 'PENDENTE' },
  { id: 'pdi_dan_fev', characterId: 'char_danilo', day: 60, label: 'Passo 2 · Fev · Primeira demanda', goal: 'Assumir 1 demanda de ponta a ponta, do levantamento à entrega, com status report toda sexta.', signal: '4 status reports enviados no prazo', status: 'PENDENTE' },
  { id: 'pdi_dan_mar', characterId: 'char_danilo', day: 90, label: 'Passo 3 · Mar · Ritual de prazo', goal: 'Toda segunda, 15 minutos com a equipe: o que vence na semana e o que está travado.', signal: 'Nenhum atraso sem aviso prévio', status: 'PENDENTE' },
  { id: 'pdi_dan_abr', characterId: 'char_danilo', day: 120, label: 'Passo 4 · Abr · Escalar cedo', goal: 'Aplicar a regra das 48h: travamento vai ao gestor com impacto no prazo e proposta de saída.', signal: 'Travamentos resolvidos em até 1 semana', status: 'PENDENTE' },
  { id: 'pdi_dan_mai', characterId: 'char_danilo', day: 150, label: 'Passo 5 · Mai · Mais frentes', goal: 'Conduzir 2 demandas em paralelo e apresentar o andamento às áreas envolvidas.', signal: 'Áreas informadas sem precisar cobrar', status: 'PENDENTE' },
  { id: 'pdi_dan_jun', characterId: 'char_danilo', day: 180, label: 'Passo 6 · Jun · Líder de projetos', goal: 'Apresentar ao gestor o balanço do semestre: entregas, prazos cumpridos e aprendizados.', signal: '% de entregas no prazo', status: 'PENDENTE' },
];

export const TRAININGS: Training[] = [
  { id: 'tr_gpo', title: 'Os Selos da Câmara: políticas de acesso (GPO)', attribute: 'diagnostico', format: 'Lição', minutes: 20, xp: 30, status: 'EM_BREVE' },
  { id: 'tr_n8n', title: 'Feitiço do Fluxo Autônomo: primeira automação no n8n', attribute: 'automacao', format: 'Laboratório', minutes: 45, xp: 60, status: 'EM_BREVE' },
  { id: 'tr_api', title: 'Portais Arcanos: webhooks e autenticação de APIs', attribute: 'desenvolvimento', format: 'Laboratório', minutes: 40, xp: 50, status: 'EM_BREVE' },
  { id: 'tr_rede', title: 'A Névoa Lenta: diagnóstico de latência de rede', attribute: 'infraestrutura', format: 'Desafio', minutes: 30, xp: 40, status: 'EM_BREVE' },
  { id: 'tr_doc', title: 'Escrevendo para o Grimório: como fazer um bom P.O.P.', attribute: 'comunicacao', format: 'Lição', minutes: 15, xp: 25, status: 'EM_BREVE' },
  { id: 'tr_review', title: 'O Olhar do Sábio: code review que ensina', attribute: 'lideranca', format: 'Lição', minutes: 25, xp: 35, status: 'EM_BREVE' },
];

/** Plano de PDI da pessoa: meta do ciclo. Sem plano: trilha padrão 30/60/90 dias. */
export type PdiPlan = { cycle: string; goal: string; keep: string[]; evolve: string[] };

export const PDI_PLANS: Record<string, PdiPlan> = {
  char_danilo: {
    cycle: 'Jan a Jun 2027 · um passo por mês',
    goal: 'Liderar projetos de ponta a ponta, com prazo e status sob controle',
    keep: ['Desenvolvimento e entregas', 'Compromisso e relacionamento'],
    evolve: ['Liderar do início à entrega', 'Status report claro', 'Prazo e travamentos'],
  },
};

export function pdiPlanOf(characterId: string): PdiPlan | undefined {
  return PDI_PLANS[characterId];
}

/** Título do marco para a tela. */
export function milestoneTitle(m: PdiMilestone): string {
  return m.label ?? `Marco dos ${m.day} dias`;
}

export function milestonesOf(characterId: string): PdiMilestone[] {
  return PDI_DRAFT.filter((m) => m.characterId === characterId).sort((a, b) => a.day - b.day);
}

export function milestoneById(id: string | undefined): PdiMilestone | undefined {
  return id ? PDI_DRAFT.find((m) => m.id === id) : undefined;
}

/** Missões que comprovam o marco (canceladas e rejeitadas não contam). */
export function questsOfMilestone(milestoneId: string, quests: Quest[]): Quest[] {
  return quests.filter((q) => q.linkedPdiMilestoneId === milestoneId && q.status !== 'CANCELLED' && q.status !== 'REJECTED');
}

/**
 * O marco anda pelas missões: concluído quando todas as missões ligadas foram aprovadas
 * pelo GM; em andamento enquanto houver missão aberta. Sem missão, vale o rascunho.
 */
export function milestoneStatus(milestone: PdiMilestone, quests: Quest[]): PdiStatus {
  const linked = questsOfMilestone(milestone.id, quests);
  if (linked.length === 0) return milestone.status;
  return linked.every((q) => q.status === 'APPROVED') ? 'CONCLUIDO' : 'EM_ANDAMENTO';
}
