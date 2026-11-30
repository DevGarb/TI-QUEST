import type { AttributeId, Quest } from './types';

/**
 * PDI como campanha principal (GDD §9) e treinamentos da Academia Arcana.
 * Status: RASCUNHO — metas propostas, ainda não validadas pelo gestor com cada pessoa.
 */
export type PdiStatus = 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDO';

export type PdiMilestone = {
  id: string;
  characterId: string;
  day: 30 | 60 | 90;
  goal: string;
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
  { id: 'pdi_dan_30', characterId: 'char_danilo', day: 30, goal: 'Plano de liderança técnica e condução de reunião', status: 'EM_ANDAMENTO' },
  { id: 'pdi_dan_60', characterId: 'char_danilo', day: 60, goal: 'Liderança de projeto-piloto e apoio à equipe', status: 'PENDENTE' },
  { id: 'pdi_dan_90', characterId: 'char_danilo', day: 90, goal: 'Entrega liderada com métricas, documentação e apresentação', status: 'PENDENTE' },
];

export const TRAININGS: Training[] = [
  { id: 'tr_gpo', title: 'Os Selos da Câmara: políticas de acesso (GPO)', attribute: 'diagnostico', format: 'Lição', minutes: 20, xp: 30, status: 'EM_BREVE' },
  { id: 'tr_n8n', title: 'Feitiço do Fluxo Autônomo: primeira automação no n8n', attribute: 'automacao', format: 'Laboratório', minutes: 45, xp: 60, status: 'EM_BREVE' },
  { id: 'tr_api', title: 'Portais Arcanos: webhooks e autenticação de APIs', attribute: 'desenvolvimento', format: 'Laboratório', minutes: 40, xp: 50, status: 'EM_BREVE' },
  { id: 'tr_rede', title: 'A Névoa Lenta: diagnóstico de latência de rede', attribute: 'infraestrutura', format: 'Desafio', minutes: 30, xp: 40, status: 'EM_BREVE' },
  { id: 'tr_doc', title: 'Escrevendo para o Grimório: como fazer um bom P.O.P.', attribute: 'comunicacao', format: 'Lição', minutes: 15, xp: 25, status: 'EM_BREVE' },
  { id: 'tr_review', title: 'O Olhar do Sábio: code review que ensina', attribute: 'lideranca', format: 'Lição', minutes: 25, xp: 35, status: 'EM_BREVE' },
];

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
