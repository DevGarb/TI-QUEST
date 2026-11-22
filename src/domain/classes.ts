import type { AttributeId, ClassDefinition, ClassId } from './types';

export const ATTRIBUTE_LABELS: Record<AttributeId, string> = {
  diagnostico: 'Diagnóstico',
  infraestrutura: 'Infraestrutura',
  automacao: 'Automação',
  desenvolvimento: 'Desenvolvimento',
  comunicacao: 'Comunicação',
  lideranca: 'Liderança',
};

export const ATTRIBUTE_ORDER: AttributeId[] = [
  'diagnostico',
  'infraestrutura',
  'automacao',
  'desenvolvimento',
  'comunicacao',
  'lideranca',
];

/** Classes iniciais — seção 2.1 [DEFINIDO]. Valores de atributo: [PROPOSTO] (escala 0–100). */
export const CLASSES: Record<ClassId, ClassDefinition> = {
  tecnomante: {
    id: 'tecnomante',
    name: 'Tecnomante da Automação',
    tagline: 'Converte rotina em fluxo autônomo.',
    specialization: 'Suporte, hardware, estoque, AD e IA',
    developmentFocus: 'Organização da agenda, autonomia, software e inovação com IA',
    color: 'purple',
    icon: 'cpu',
    baseAttributes: { diagnostico: 55, infraestrutura: 45, automacao: 70, desenvolvimento: 40, comunicacao: 50, lideranca: 30 },
    skillTrack: ['Rotina Organizada', 'Excel/Relatórios', 'AD/GPO', 'Prompting', 'Automação n8n', 'Inovação Aplicada'],
  },
  guardiao: {
    id: 'guardiao',
    name: 'Guardião da Infraestrutura',
    tagline: 'Mantém a fortaleza de pé.',
    specialization: 'Hardware, rede, dispositivos, chamados e estabilidade',
    developmentFocus: 'Planejamento, qualidade, documentação, cumprimento de compromissos',
    color: 'cyan',
    icon: 'shield',
    baseAttributes: { diagnostico: 65, infraestrutura: 75, automacao: 35, desenvolvimento: 30, comunicacao: 45, lideranca: 30 },
    skillTrack: ['Diagnóstico', 'Gestão de Agenda', 'Evidência Técnica', 'Qualidade de Encerramento', 'Redes', 'Prevenção de Retrabalho'],
  },
  engenheiro: {
    id: 'engenheiro',
    name: 'Engenheiro de Sistemas',
    tagline: 'Constrói pontes entre sistemas.',
    specialization: 'Projetos, desenvolvimento, integrações e entregas',
    developmentFocus: 'Constância, planejamento, autonomia, comunicação e evolução técnica',
    color: 'green',
    icon: 'code',
    baseAttributes: { diagnostico: 55, infraestrutura: 40, automacao: 55, desenvolvimento: 75, comunicacao: 40, lideranca: 30 },
    skillTrack: ['Planejamento', 'Documentação', 'Integrações', 'Testes/Homologação', 'Autonomia', 'Arquitetura'],
  },
  lider_tecnico: {
    // Classe temática. NÃO implica cargo formal, supervisão ou coordenação (seção 2.1 / D14).
    id: 'lider_tecnico',
    name: 'Líder Técnico',
    tagline: 'Orquestra a party nas entregas técnicas.',
    specialization: 'Arquitetura, projetos, mentoria e coordenação técnica das entregas',
    developmentFocus: 'Liderança técnica, delegação, mediação e gestão de demandas',
    color: 'amber',
    icon: 'crown',
    baseAttributes: { diagnostico: 60, infraestrutura: 50, automacao: 55, desenvolvimento: 65, comunicacao: 60, lideranca: 60 },
    skillTrack: ['Comunicação', 'Gestão de Demandas', 'Code Review', 'Mentoria', 'Delegação', 'Coordenação Técnica de Projeto'],
  },
};

export const CLASS_LIST: ClassDefinition[] = Object.values(CLASSES);
