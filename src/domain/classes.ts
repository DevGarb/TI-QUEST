import type { AttributeId, ClassDefinition, ClassId, Element } from './types';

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

/** Classes da Season 1 (decididas com o gestor). Atributos: [PROPOSTO] (escala 0–100). Nenhuma classe representa cargo. */
export const CLASSES: Record<ClassId, ClassDefinition> = {
  arquimago: {
    id: 'arquimago', name: 'Arquimago da Automação', tagline: 'Transforma rotina em feitiço que roda sozinho.',
    specialization: 'Automação de rotinas: n8n, scripts, RPA e integrações simples',
    developmentFocus: 'Organização, autonomia e inovação com automação',
    color: 'purple', hex: '#b066ff', icon: 'staff', element: 'arcano',
    weapon: { id: 'cajado', name: 'Cajado do Fluxo', anim: 'spellcast', range: 'ranged', projectile: 'orbe', reach: 7, interval: 0.55, damage: 12 },
    baseAttributes: { diagnostico: 50, infraestrutura: 40, automacao: 75, desenvolvimento: 50, comunicacao: 45, lideranca: 30 },
    skillTrack: ['Rotina Organizada', 'Scripts', 'Automação n8n', 'Integrações', 'Monitoramento de Fluxos', 'Inovação Aplicada'],
  },
  guardiao_firewall: {
    id: 'guardiao_firewall', name: 'Guardião do Firewall', tagline: 'Nada passa sem autorização.',
    specialization: 'Segurança da informação, contenção de incidentes e políticas de acesso',
    developmentFocus: 'Prevenção, documentação de incidentes e conscientização',
    color: 'cyan', hex: '#4aa8ff', icon: 'shield', element: 'luz',
    weapon: { id: 'espada_escudo', name: 'Espada e Escudo de Regras', anim: 'slash', range: 'melee', reach: 1.5, interval: 0.5, damage: 13 },
    baseAttributes: { diagnostico: 60, infraestrutura: 70, automacao: 35, desenvolvimento: 30, comunicacao: 45, lideranca: 35 },
    skillTrack: ['Políticas de Acesso', 'Firewall', 'Antivírus e EDR', 'Resposta a Incidentes', 'Backup', 'Conscientização'],
  },
  cacador_bugs: {
    id: 'cacador_bugs', name: 'Caçador de Bugs', tagline: 'Nenhum defeito escapa da mira.',
    specialization: 'Qualidade: testes, homologação, code review e investigação de defeitos',
    developmentFocus: 'Testes automatizados, revisão que ensina e prevenção de regressões',
    color: 'green', hex: '#c6ff5e', icon: 'bug', element: 'sabedoria',
    weapon: { id: 'besta', name: 'Besta de Depuração', anim: 'thrust', range: 'ranged', projectile: 'virote', reach: 8, interval: 0.6, damage: 13 },
    baseAttributes: { diagnostico: 75, infraestrutura: 35, automacao: 50, desenvolvimento: 60, comunicacao: 45, lideranca: 40 },
    skillTrack: ['Reproduzir o Defeito', 'Casos de Teste', 'Code Review', 'Testes Automatizados', 'Homologação', 'Prevenção de Regressão'],
  },
  ferreiro_codigo: {
    id: 'ferreiro_codigo', name: 'Ferreiro de Código', tagline: 'Forja sistemas que aguentam o tranco.',
    specialization: 'Desenvolvimento: back-end, APIs, banco de dados e entregas',
    developmentFocus: 'Constância, planejamento das entregas e boas práticas',
    color: 'amber', hex: '#ff9f43', icon: 'hammer', element: 'engenho',
    weapon: { id: 'martelo', name: 'Martelo de Refatoração', anim: 'slash', range: 'melee', reach: 1.6, interval: 0.65, damage: 17 },
    baseAttributes: { diagnostico: 55, infraestrutura: 40, automacao: 55, desenvolvimento: 75, comunicacao: 40, lideranca: 30 },
    skillTrack: ['Lógica', 'Versionamento (Git)', 'APIs', 'Banco de Dados', 'Testes', 'Arquitetura'],
  },
  druida_redes: {
    id: 'druida_redes', name: 'Druida das Redes', tagline: 'Escuta o que corre pelos cabos.',
    specialization: 'Redes: cabeamento, Wi-Fi, switches, VPN e conectividade',
    developmentFocus: 'Diagnóstico de rede, documentação da topologia e planejamento',
    color: 'green', hex: '#56e08a', icon: 'network', element: 'natureza',
    weapon: { id: 'cajado_nodoso', name: 'Cajado de Fibra', anim: 'spellcast', range: 'ranged', projectile: 'folha', reach: 7, interval: 0.55, damage: 13 },
    baseAttributes: { diagnostico: 65, infraestrutura: 75, automacao: 40, desenvolvimento: 30, comunicacao: 45, lideranca: 30 },
    skillTrack: ['Cabeamento', 'Endereçamento IP', 'Wi-Fi', 'Switches e VLANs', 'VPN', 'Monitoramento de Rede'],
  },
  paladino_suporte: {
    id: 'paladino_suporte', name: 'Paladino do Suporte', tagline: 'Ninguém fica sem atendimento.',
    specialization: 'Service desk: atendimento, chamados, acessos e orientação ao usuário',
    developmentFocus: 'Agenda, qualidade de encerramento e comunicação com o usuário',
    color: 'amber', hex: '#ffd36b', icon: 'heart', element: 'luz',
    weapon: { id: 'maca_escudo', name: 'Maça e Escudo do Atendimento', anim: 'slash', range: 'melee', reach: 1.5, interval: 0.55, damage: 12 },
    baseAttributes: { diagnostico: 60, infraestrutura: 55, automacao: 35, desenvolvimento: 30, comunicacao: 70, lideranca: 35 },
    skillTrack: ['Atendimento', 'Gestão de Agenda', 'Evidência Técnica', 'Qualidade de Encerramento', 'Base de Conhecimento', 'Satisfação do Usuário'],
  },
  alquimista_dados: {
    id: 'alquimista_dados', name: 'Alquimista de Dados', tagline: 'Transforma planilha bagunçada em ouro.',
    specialization: 'Dados: BI, relatórios, dashboards, ETL e planilhas',
    developmentFocus: 'Qualidade de dados, visualização e indicadores',
    color: 'cyan', hex: '#3fd0c9', icon: 'flask', element: 'sabedoria',
    weapon: { id: 'frascos', name: 'Frascos de Consulta', anim: 'spellcast', range: 'ranged', projectile: 'frasco', reach: 6, interval: 0.7, damage: 13 },
    baseAttributes: { diagnostico: 60, infraestrutura: 35, automacao: 60, desenvolvimento: 55, comunicacao: 50, lideranca: 30 },
    skillTrack: ['Planilhas', 'Limpeza de Dados', 'SQL', 'ETL', 'Dashboards', 'Indicadores'],
  },
  arqueiro_nuvem: {
    id: 'arqueiro_nuvem', name: 'Arqueiro da Nuvem', tagline: 'Acerta qualquer alvo, de qualquer lugar.',
    specialization: 'Nuvem: Microsoft 365, e-mail, armazenamento e serviços em nuvem',
    developmentFocus: 'Administração de serviços em nuvem, custos e governança',
    color: 'cyan', hex: '#9cc9ff', icon: 'cloud', element: 'natureza',
    weapon: { id: 'arco_longo', name: 'Arco Longo do Céu', anim: 'shoot', range: 'ranged', projectile: 'flecha', reach: 9, interval: 0.6, damage: 13 },
    baseAttributes: { diagnostico: 55, infraestrutura: 60, automacao: 50, desenvolvimento: 40, comunicacao: 45, lideranca: 30 },
    skillTrack: ['Contas e Licenças', 'E-mail', 'Armazenamento', 'Permissões', 'Governança', 'Custos de Nuvem'],
  },
  oraculo_ia: {
    id: 'oraculo_ia', name: 'Oráculo da IA', tagline: 'Pergunta certa, resposta certeira.',
    specialization: 'Inteligência artificial: prompts, assistentes e uso responsável de IA',
    developmentFocus: 'Engenharia de prompt, avaliação de respostas e casos de uso',
    color: 'purple', hex: '#5ee6d8', icon: 'eye', element: 'arcano',
    weapon: { id: 'orbe', name: 'Orbe Preditivo', anim: 'spellcast', range: 'ranged', projectile: 'centelha', reach: 7, interval: 0.45, damage: 10 },
    baseAttributes: { diagnostico: 60, infraestrutura: 35, automacao: 65, desenvolvimento: 50, comunicacao: 55, lideranca: 35 },
    skillTrack: ['Prompting', 'Assistentes', 'Avaliação de Respostas', 'Dados para IA', 'Automação com IA', 'Uso Responsável'],
  },
  cavaleiro_hardware: {
    id: 'cavaleiro_hardware', name: 'Cavaleiro do Hardware', tagline: 'Mantém cada máquina de pé.',
    specialization: 'Hardware: computadores, periféricos, impressoras, estoque e manutenção',
    developmentFocus: 'Planejamento, controle de estoque e cumprimento de compromissos',
    color: 'red', hex: '#c0c6d4', icon: 'cpu', element: 'engenho',
    weapon: { id: 'lanca', name: 'Lança de Manutenção', anim: 'thrust', range: 'melee', reach: 2.1, interval: 0.6, damage: 15 },
    baseAttributes: { diagnostico: 65, infraestrutura: 75, automacao: 35, desenvolvimento: 30, comunicacao: 45, lideranca: 30 },
    skillTrack: ['Diagnóstico', 'Manutenção', 'Periféricos', 'Estoque', 'Inventário', 'Prevenção'],
  },
};

export const CLASS_LIST: ClassDefinition[] = Object.values(CLASSES);

export const ELEMENT_LABEL: Record<Element, string> = { arcano: 'Arcano', luz: 'Luz', natureza: 'Natureza', engenho: 'Engenho', sabedoria: 'Sabedoria' };

/** Classes antigas (até a versão 5 dos dados salvos) → classes atuais. */
export const LEGACY_CLASS: Record<string, ClassId> = {
  tecnomante: 'arquimago',
  guardiao: 'cavaleiro_hardware',
  engenheiro: 'ferreiro_codigo',
  lider_tecnico: 'cacador_bugs',
};
