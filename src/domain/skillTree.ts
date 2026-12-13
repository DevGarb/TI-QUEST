/**
 * Árvore de skills (Fase 4) — GDD §7.1.
 *
 * Cada classe tem 6 nós montados a partir da trilha definida no GDD:
 * uma raiz, dois ramos de dois nós e um nó supremo que exige os dois ramos.
 *
 * Regras [PROPOSTO — ver docs/DECISIONS.md, Fase 4]:
 * - Pontos disponíveis = pontos iniciais do personagem + 1 por nível acima do 1 − pontos gastos.
 *   O saldo é sempre derivado (como o XP do ledger), nunca guardado.
 * - Cada rank aprendido soma +2 no atributo ligado ao nó (teto 100 no total).
 * - O efeito em combate (combatEffect) ainda é só texto: falta aplicar na arena.
 * - Liberar uma skill é progressão do jogo: não certifica competência, cargo ou promoção.
 */
import type { AttributeId, Character, ClassId } from './types';

export type SkillCategory = 'technical' | 'organization' | 'innovation' | 'communication' | 'leadership';

export type SkillIcon =
  | 'calendar' | 'sheet' | 'key' | 'sparkles' | 'workflow' | 'lightbulb'
  | 'stethoscope' | 'clock' | 'file-check' | 'badge' | 'network' | 'shield'
  | 'compass' | 'book' | 'plug' | 'flask' | 'rocket' | 'landmark'
  | 'chat' | 'list' | 'review' | 'mentor' | 'users' | 'flag';

export type SkillNode = {
  id: string;
  classId: ClassId;
  name: string;
  category: SkillCategory;
  description: string;
  maxRank: number;
  prerequisites: string[];
  requiredLevel: number;
  /** Custo em pontos de cada rank. */
  pointCost: number;
  combatEffect: string;
  realWorldCompetency: string;
  /** Atributo que recebe o bônus de cada rank. */
  attribute: AttributeId;
  icon: SkillIcon;
  /** Posição na árvore: linha (0 = raiz) e coluna (-1 esquerda, 0 centro, 1 direita). */
  tier: 0 | 1 | 2 | 3;
  lane: -1 | 0 | 1;
};

export const ATTRIBUTE_BONUS_PER_RANK = 2;
export const SKILL_POINTS_PER_LEVEL = 1;

const TIER_RULES = {
  0: { maxRank: 3, requiredLevel: 1, pointCost: 1 },
  1: { maxRank: 3, requiredLevel: 2, pointCost: 1 },
  2: { maxRank: 2, requiredLevel: 4, pointCost: 1 },
  3: { maxRank: 1, requiredLevel: 6, pointCost: 2 },
} as const;

type NodeSeed = Omit<SkillNode, 'classId' | 'maxRank' | 'requiredLevel' | 'pointCost' | 'prerequisites' | 'tier' | 'lane'>;

/**
 * Monta a árvore padrão: raiz → (esquerda, direita) → (esquerda 2, direita 2) → supremo.
 * A ordem dos nós segue a trilha da classe em `classes.ts`.
 */
function buildTree(classId: ClassId, [root, left, right, left2, right2, ultimate]: [NodeSeed, NodeSeed, NodeSeed, NodeSeed, NodeSeed, NodeSeed]): SkillNode[] {
  const node = (seed: NodeSeed, tier: SkillNode['tier'], lane: SkillNode['lane'], prerequisites: string[]): SkillNode => ({
    ...seed,
    classId,
    ...TIER_RULES[tier],
    prerequisites,
    tier,
    lane,
  });
  return [
    node(root, 0, 0, []),
    node(left, 1, -1, [root.id]),
    node(right, 1, 1, [root.id]),
    node(left2, 2, -1, [left.id]),
    node(right2, 2, 1, [right.id]),
    node(ultimate, 3, 0, [left2.id, right2.id]),
  ];
}

export const SKILL_TREES: Record<ClassId, SkillNode[]> = {
  arquimago: buildTree('arquimago', [
    { id: 'arq_rotina', name: 'Rotina Organizada', category: 'organization', icon: 'calendar', attribute: 'lideranca',
      description: 'Agenda da semana alimentada, prioridades claras e nenhum chamado esquecido.',
      realWorldCompetency: 'Organização da agenda e autogestão',
      combatEffect: 'Começa a luta com +10 de mana.' },
    { id: 'arq_scripts', name: 'Scripts', category: 'technical', icon: 'list', attribute: 'automacao',
      description: 'Escreve scripts pequenos e seguros para tirar o trabalho repetitivo das mãos.',
      realWorldCompetency: 'PowerShell, Python e scripts de rotina',
      combatEffect: 'Ataque básico custa 1 de mana a menos.' },
    { id: 'arq_n8n', name: 'Automação n8n', category: 'innovation', icon: 'workflow', attribute: 'automacao',
      description: 'Automatiza relatórios e rotinas com fluxos testados e com tratamento de erro.',
      realWorldCompetency: 'Automação de rotinas com n8n',
      combatEffect: 'Feitiço do Fluxo deixa dano contínuo por 1 s a mais.' },
    { id: 'arq_integracoes', name: 'Integrações', category: 'technical', icon: 'plug', attribute: 'desenvolvimento',
      description: 'Conecta sistemas por APIs e webhooks sem quebrar o que já funciona.',
      realWorldCompetency: 'Integrações, APIs e webhooks',
      combatEffect: 'Gatilho Automático dura 2 s a mais.' },
    { id: 'arq_monitoramento', name: 'Monitoramento de Fluxos', category: 'technical', icon: 'stethoscope', attribute: 'diagnostico',
      description: 'Sabe quando um fluxo falhou antes de alguém reclamar.',
      realWorldCompetency: 'Monitoramento e alertas de automações',
      combatEffect: 'Loop Infinito deixa os inimigos lentos por 1 s a mais.' },
    { id: 'arq_inovacao', name: 'Inovação Aplicada', category: 'innovation', icon: 'lightbulb', attribute: 'desenvolvimento',
      description: 'Une automação e IA para resolver um problema real do setor.',
      realWorldCompetency: 'Inovação aplicada com automação',
      combatEffect: 'Grande Automação lança 2 runas a mais.' },
  ]),

  guardiao_firewall: buildTree('guardiao_firewall', [
    { id: 'gfw_politicas', name: 'Políticas de Acesso', category: 'technical', icon: 'key', attribute: 'infraestrutura',
      description: 'Cada pessoa com o acesso de que precisa, nem mais nem menos.',
      realWorldCompetency: 'Gestão de contas, grupos e permissões',
      combatEffect: 'Golpe de Bloqueio empurra os inimigos mais longe.' },
    { id: 'gfw_firewall', name: 'Firewall', category: 'technical', icon: 'shield', attribute: 'infraestrutura',
      description: 'Regras claras, documentadas e revisadas no firewall.',
      realWorldCompetency: 'Regras de firewall e segmentação',
      combatEffect: 'Escudo Firewall absorve 10 de dano a mais.' },
    { id: 'gfw_edr', name: 'Antivírus e EDR', category: 'technical', icon: 'stethoscope', attribute: 'diagnostico',
      description: 'Acompanha os alertas e separa ameaça real de falso positivo.',
      realWorldCompetency: 'Antivírus, EDR e análise de alertas',
      combatEffect: 'Quarentena atordoa por 0,5 s a mais.' },
    { id: 'gfw_incidentes', name: 'Resposta a Incidentes', category: 'organization', icon: 'flag', attribute: 'lideranca',
      description: 'Contém, investiga e registra o incidente com calma e método.',
      realWorldCompetency: 'Resposta e registro de incidentes',
      combatEffect: 'Bastião recarrega 5 s mais rápido.' },
    { id: 'gfw_backup', name: 'Backup', category: 'organization', icon: 'file-check', attribute: 'infraestrutura',
      description: 'Backup que foi testado; restauração que já foi ensaiada.',
      realWorldCompetency: 'Rotina e teste de backup',
      combatEffect: 'Uma vez por luta, ao cair, volta com 30% da vida.' },
    { id: 'gfw_conscientizacao', name: 'Conscientização', category: 'communication', icon: 'chat', attribute: 'comunicacao',
      description: 'Ensina a equipe a reconhecer golpe e phishing sem assustar ninguém.',
      realWorldCompetency: 'Conscientização em segurança',
      combatEffect: 'Bastião também cura 20% da vida.' },
  ]),

  cacador_bugs: buildTree('cacador_bugs', [
    { id: 'cac_reproduzir', name: 'Reproduzir o Defeito', category: 'technical', icon: 'stethoscope', attribute: 'diagnostico',
      description: 'Chega ao passo a passo exato que faz o defeito aparecer.',
      realWorldCompetency: 'Investigação e reprodução de defeitos',
      combatEffect: 'Virote Rastreador marca o alvo por 1 s a mais.' },
    { id: 'cac_casos', name: 'Casos de Teste', category: 'technical', icon: 'list', attribute: 'diagnostico',
      description: 'Escreve casos que cobrem o caminho feliz e os cantos escuros.',
      realWorldCompetency: 'Escrita de casos de teste',
      combatEffect: 'Rajada de Testes dispara 1 virote a mais.' },
    { id: 'cac_review', name: 'Code Review', category: 'communication', icon: 'review', attribute: 'desenvolvimento',
      description: 'Revisa código ensinando, não só apontando erro.',
      realWorldCompetency: 'Code review que ensina',
      combatEffect: 'Armadilha de Breakpoint prende por 1 s a mais.' },
    { id: 'cac_automatizados', name: 'Testes Automatizados', category: 'innovation', icon: 'workflow', attribute: 'automacao',
      description: 'Transforma o teste manual repetido em teste que roda sozinho.',
      realWorldCompetency: 'Testes automatizados',
      combatEffect: 'Teste de Regressão dura 1 s a mais.' },
    { id: 'cac_homologacao', name: 'Homologação', category: 'organization', icon: 'badge', attribute: 'comunicacao',
      description: 'Entrega com o aceite do solicitante, não só com o próprio teste.',
      realWorldCompetency: 'Homologação com o usuário',
      combatEffect: '+5% de chance de crítico.' },
    { id: 'cac_regressao', name: 'Prevenção de Regressão', category: 'technical', icon: 'shield', attribute: 'diagnostico',
      description: 'O defeito corrigido não volta: vira teste e vira aprendizado.',
      realWorldCompetency: 'Prevenção de regressões',
      combatEffect: 'Inimigos marcados recebem +10% de dano a mais.' },
  ]),

  ferreiro_codigo: buildTree('ferreiro_codigo', [
    { id: 'fer_logica', name: 'Lógica', category: 'technical', icon: 'compass', attribute: 'desenvolvimento',
      description: 'Quebra o problema em passos simples antes de escrever código.',
      realWorldCompetency: 'Lógica de programação',
      combatEffect: 'Martelada de Refatoração atordoa por 0,2 s a mais.' },
    { id: 'fer_git', name: 'Versionamento (Git)', category: 'organization', icon: 'review', attribute: 'lideranca',
      description: 'Commits pequenos, branches organizadas e nada perdido.',
      realWorldCompetency: 'Git, branches e pull requests',
      combatEffect: 'Forja Quente dura 2 s a mais.' },
    { id: 'fer_apis', name: 'APIs', category: 'technical', icon: 'plug', attribute: 'desenvolvimento',
      description: 'Constrói e consome APIs com contrato claro e tratamento de erro.',
      realWorldCompetency: 'Desenvolvimento de APIs',
      combatEffect: 'Merge Sísmico alcança uma área maior.' },
    { id: 'fer_banco', name: 'Banco de Dados', category: 'technical', icon: 'sheet', attribute: 'infraestrutura',
      description: 'Modela tabelas, escreve consultas e cuida dos dados com respeito.',
      realWorldCompetency: 'Modelagem e consultas SQL',
      combatEffect: '+10 de vida máxima.' },
    { id: 'fer_testes', name: 'Testes', category: 'technical', icon: 'flask', attribute: 'diagnostico',
      description: 'Entrega com teste que prova que funciona.',
      realWorldCompetency: 'Testes de unidade e integração',
      combatEffect: 'Ataque básico tem +5% de chance de crítico.' },
    { id: 'fer_arquitetura', name: 'Arquitetura', category: 'technical', icon: 'landmark', attribute: 'desenvolvimento',
      description: 'Desenha sistemas que aguentam crescer e mudar.',
      realWorldCompetency: 'Arquitetura de sistemas',
      combatEffect: 'Golem de Compilação dura 4 s a mais.' },
  ]),

  druida_redes: buildTree('druida_redes', [
    { id: 'dru_cabeamento', name: 'Cabeamento', category: 'technical', icon: 'plug', attribute: 'infraestrutura',
      description: 'Rack organizado, cabos identificados e ponto de rede que funciona.',
      realWorldCompetency: 'Cabeamento estruturado',
      combatEffect: 'Raiz de Cabo prende por 0,5 s a mais.' },
    { id: 'dru_ip', name: 'Endereçamento IP', category: 'technical', icon: 'list', attribute: 'diagnostico',
      description: 'Planeja faixas, DHCP e DNS sem conflito.',
      realWorldCompetency: 'Endereçamento IP, DHCP e DNS',
      combatEffect: 'Tempestade de Pacotes dura 1 s a mais.' },
    { id: 'dru_wifi', name: 'Wi-Fi', category: 'technical', icon: 'network', attribute: 'infraestrutura',
      description: 'Cobertura sem buraco e rede de visitante separada.',
      realWorldCompetency: 'Redes sem fio',
      combatEffect: 'Malha Mesh cura 1 de vida a mais por segundo.' },
    { id: 'dru_vlan', name: 'Switches e VLANs', category: 'technical', icon: 'shield', attribute: 'infraestrutura',
      description: 'Separa a rede por função e documenta cada porta.',
      realWorldCompetency: 'Switches gerenciáveis e VLANs',
      combatEffect: 'Recebe 5% menos dano.' },
    { id: 'dru_vpn', name: 'VPN', category: 'technical', icon: 'key', attribute: 'diagnostico',
      description: 'Acesso remoto seguro que não cai a toda hora.',
      realWorldCompetency: 'VPN e acesso remoto',
      combatEffect: 'Corre 10% mais rápido.' },
    { id: 'dru_monitoramento', name: 'Monitoramento de Rede', category: 'technical', icon: 'stethoscope', attribute: 'diagnostico',
      description: 'Vê o link caindo antes do primeiro chamado chegar.',
      realWorldCompetency: 'Monitoramento de rede',
      combatEffect: 'Espírito da Rede invoca um terceiro lobo.' },
  ]),

  paladino_suporte: buildTree('paladino_suporte', [
    { id: 'pal_atendimento', name: 'Atendimento', category: 'communication', icon: 'chat', attribute: 'comunicacao',
      description: 'Escuta, confirma o problema e explica o próximo passo.',
      realWorldCompetency: 'Atendimento ao usuário',
      combatEffect: 'Golpe do Atendimento cura 10% a mais.' },
    { id: 'pal_agenda', name: 'Gestão de Agenda', category: 'organization', icon: 'clock', attribute: 'lideranca',
      description: 'Planeja a semana e cumpre os compromissos combinados.',
      realWorldCompetency: 'Planejamento e cumprimento de prazos',
      combatEffect: 'Cura Remota recarrega 2 s mais rápido.' },
    { id: 'pal_evidencia', name: 'Evidência Técnica', category: 'communication', icon: 'file-check', attribute: 'comunicacao',
      description: 'Registra o que foi feito com prints, testes e passo a passo.',
      realWorldCompetency: 'Documentação e evidência no chamado',
      combatEffect: 'Base de Conhecimento dura 1 s a mais.' },
    { id: 'pal_encerramento', name: 'Qualidade de Encerramento', category: 'organization', icon: 'badge', attribute: 'diagnostico',
      description: 'Só fecha o chamado depois de confirmar com o solicitante.',
      realWorldCompetency: 'Qualidade no encerramento de chamados',
      combatEffect: 'Poções curam 10% a mais.' },
    { id: 'pal_conhecimento', name: 'Base de Conhecimento', category: 'communication', icon: 'book', attribute: 'comunicacao',
      description: 'Transforma a solução de hoje no artigo que evita o chamado de amanhã.',
      realWorldCompetency: 'Base de conhecimento e P.O.P.s',
      combatEffect: 'Base de Conhecimento cura 20% a mais.' },
    { id: 'pal_satisfacao', name: 'Satisfação do Usuário', category: 'leadership', icon: 'users', attribute: 'lideranca',
      description: 'Acompanha o CSAT e age no que faz o usuário voltar a reclamar.',
      realWorldCompetency: 'Satisfação e experiência do usuário',
      combatEffect: 'Juramento do SLA dá +10% de dano a mais.' },
  ]),

  alquimista_dados: buildTree('alquimista_dados', [
    { id: 'alq_planilhas', name: 'Planilhas', category: 'technical', icon: 'sheet', attribute: 'diagnostico',
      description: 'Fórmulas, tabelas dinâmicas e planilhas que outra pessoa entende.',
      realWorldCompetency: 'Excel e planilhas',
      combatEffect: 'Começa a luta com +10 de mana.' },
    { id: 'alq_limpeza', name: 'Limpeza de Dados', category: 'technical', icon: 'flask', attribute: 'automacao',
      description: 'Acha duplicado, padroniza formato e explica o que mudou.',
      realWorldCompetency: 'Qualidade e limpeza de dados',
      combatEffect: 'Frasco Volátil explode numa área maior.' },
    { id: 'alq_sql', name: 'SQL', category: 'technical', icon: 'list', attribute: 'desenvolvimento',
      description: 'Escreve consultas que respondem à pergunta certa, sem travar o banco.',
      realWorldCompetency: 'Consultas SQL',
      combatEffect: 'Consulta Lenta dura 1 s a mais.' },
    { id: 'alq_etl', name: 'ETL', category: 'innovation', icon: 'workflow', attribute: 'automacao',
      description: 'Leva os dados de um lugar a outro sozinho, todo dia, sem perder nada.',
      realWorldCompetency: 'Pipelines de ETL',
      combatEffect: 'Transmutação ETL lança 2 frascos a mais.' },
    { id: 'alq_dashboards', name: 'Dashboards', category: 'communication', icon: 'compass', attribute: 'comunicacao',
      description: 'Painel que a gestão abre e entende em dez segundos.',
      realWorldCompetency: 'Dashboards e visualização',
      combatEffect: 'Elixir de Insight devolve 10 de mana a mais.' },
    { id: 'alq_indicadores', name: 'Indicadores', category: 'leadership', icon: 'flag', attribute: 'lideranca',
      description: 'Define o que medir e acompanha até virar decisão.',
      realWorldCompetency: 'Indicadores e metas',
      combatEffect: 'Mostra a vida exata dos inimigos.' },
  ]),

  arqueiro_nuvem: buildTree('arqueiro_nuvem', [
    { id: 'nuv_contas', name: 'Contas e Licenças', category: 'organization', icon: 'key', attribute: 'lideranca',
      description: 'Conta criada no dia certo, licença sem sobra e desligamento sem esquecer nada.',
      realWorldCompetency: 'Administração de contas e licenças',
      combatEffect: 'Flecha Perfurante causa +5% de dano.' },
    { id: 'nuv_email', name: 'E-mail', category: 'communication', icon: 'chat', attribute: 'comunicacao',
      description: 'Caixa, grupo, regra e spam sob controle.',
      realWorldCompetency: 'Administração de e-mail',
      combatEffect: 'Salto Elástico recarrega 1 s mais rápido.' },
    { id: 'nuv_armazenamento', name: 'Armazenamento', category: 'technical', icon: 'plug', attribute: 'infraestrutura',
      description: 'Arquivos no lugar certo, compartilhados com quem deve.',
      realWorldCompetency: 'OneDrive, SharePoint e armazenamento',
      combatEffect: 'Chuva de Flechas dura 1 s a mais.' },
    { id: 'nuv_permissoes', name: 'Permissões', category: 'technical', icon: 'shield', attribute: 'infraestrutura',
      description: 'Revisa quem vê o quê e corrige o compartilhamento aberto demais.',
      realWorldCompetency: 'Permissões e compartilhamento na nuvem',
      combatEffect: 'Ataque básico alcança 1 casa a mais.' },
    { id: 'nuv_governanca', name: 'Governança', category: 'organization', icon: 'list', attribute: 'lideranca',
      description: 'Regras de uso da nuvem escritas, combinadas e seguidas.',
      realWorldCompetency: 'Governança de serviços em nuvem',
      combatEffect: 'Tempestade na Nuvem atordoa por 0,5 s a mais.' },
    { id: 'nuv_custos', name: 'Custos de Nuvem', category: 'leadership', icon: 'landmark', attribute: 'lideranca',
      description: 'Sabe quanto a nuvem custa e onde dá para economizar.',
      realWorldCompetency: 'Gestão de custos de nuvem',
      combatEffect: 'Tempestade na Nuvem custa 10 de mana a menos.' },
  ]),

  oraculo_ia: buildTree('oraculo_ia', [
    { id: 'ora_prompting', name: 'Prompting', category: 'innovation', icon: 'sparkles', attribute: 'automacao',
      description: 'Pede à IA com contexto, exemplo e formato de resposta.',
      realWorldCompetency: 'Engenharia de prompt',
      combatEffect: 'Prompt Certeiro dispara 1 centelha a mais.' },
    { id: 'ora_assistentes', name: 'Assistentes', category: 'innovation', icon: 'mentor', attribute: 'comunicacao',
      description: 'Monta assistentes que ajudam a equipe numa tarefa concreta.',
      realWorldCompetency: 'Assistentes de IA para a equipe',
      combatEffect: 'Visão Preditiva dura 1 s a mais.' },
    { id: 'ora_avaliacao', name: 'Avaliação de Respostas', category: 'technical', icon: 'review', attribute: 'diagnostico',
      description: 'Confere a resposta da IA antes de confiar nela.',
      realWorldCompetency: 'Avaliação e verificação de respostas de IA',
      combatEffect: '+5% de chance de crítico.' },
    { id: 'ora_dados', name: 'Dados para IA', category: 'technical', icon: 'sheet', attribute: 'desenvolvimento',
      description: 'Prepara documentos e dados para a IA responder com base no que é nosso.',
      realWorldCompetency: 'Preparação de dados e documentos para IA',
      combatEffect: 'Alucinação atordoa por 0,5 s a mais.' },
    { id: 'ora_automacao', name: 'Automação com IA', category: 'innovation', icon: 'workflow', attribute: 'automacao',
      description: 'Coloca a IA dentro de um fluxo que roda sozinho, com revisão humana.',
      realWorldCompetency: 'Automação com IA',
      combatEffect: 'Singularidade puxa os inimigos de mais longe.' },
    { id: 'ora_responsavel', name: 'Uso Responsável', category: 'leadership', icon: 'shield', attribute: 'lideranca',
      description: 'Sabe o que não mandar para a IA e ensina a equipe a fazer o mesmo.',
      realWorldCompetency: 'Uso responsável e seguro de IA',
      combatEffect: 'Singularidade recarrega 5 s mais rápido.' },
  ]),

  cavaleiro_hardware: buildTree('cavaleiro_hardware', [
    { id: 'cav_diagnostico', name: 'Diagnóstico', category: 'technical', icon: 'stethoscope', attribute: 'diagnostico',
      description: 'Encontra a causa raiz antes de trocar peças ou reiniciar tudo.',
      realWorldCompetency: 'Diagnóstico de hardware',
      combatEffect: '+5% de chance de crítico.' },
    { id: 'cav_manutencao', name: 'Manutenção', category: 'technical', icon: 'badge', attribute: 'infraestrutura',
      description: 'Limpeza, troca de peça e formatação feitas com cuidado e registro.',
      realWorldCompetency: 'Manutenção corretiva e preventiva',
      combatEffect: 'Giro da Lança empurra os inimigos mais longe.' },
    { id: 'cav_perifericos', name: 'Periféricos', category: 'technical', icon: 'plug', attribute: 'infraestrutura',
      description: 'Impressora, monitor e leitor funcionando sem drama.',
      realWorldCompetency: 'Impressoras e periféricos',
      combatEffect: 'Investida avança 1 casa a mais.' },
    { id: 'cav_estoque', name: 'Estoque', category: 'organization', icon: 'list', attribute: 'lideranca',
      description: 'Sabe o que tem na prateleira e pede antes de acabar.',
      realWorldCompetency: 'Controle de estoque de TI',
      combatEffect: 'Poções curam 10% a mais.' },
    { id: 'cav_inventario', name: 'Inventário', category: 'organization', icon: 'file-check', attribute: 'diagnostico',
      description: 'Cada equipamento com etiqueta, dono e histórico.',
      realWorldCompetency: 'Inventário de equipamentos',
      combatEffect: 'Armadura de Placa-Mãe absorve 15 de dano a mais.' },
    { id: 'cav_prevencao', name: 'Prevenção', category: 'technical', icon: 'shield', attribute: 'infraestrutura',
      description: 'Ataca a causa para o mesmo problema não voltar.',
      realWorldCompetency: 'Prevenção de falhas e retrabalho',
      combatEffect: 'Sobrecarga de Tensão atordoa por 0,5 s a mais.' },
  ]),
};

const NODE_BY_ID: Record<string, SkillNode> = Object.fromEntries(
  Object.values(SKILL_TREES).flat().map((n) => [n.id, n]),
);

export function skillTreeOf(classId: ClassId): SkillNode[] {
  return SKILL_TREES[classId];
}

export function skillById(id: string): SkillNode | undefined {
  return NODE_BY_ID[id];
}

export function rankOf(character: Pick<Character, 'unlockedSkills'>, nodeId: string): number {
  return Math.max(0, Math.floor(character.unlockedSkills[nodeId] ?? 0));
}

/** Pontos gastos — só conta nós da classe atual (ranks de outra classe são ignorados). */
export function spentSkillPoints(character: Pick<Character, 'classId' | 'unlockedSkills'>): number {
  return skillTreeOf(character.classId).reduce((sum, n) => sum + Math.min(rankOf(character, n.id), n.maxRank) * n.pointCost, 0);
}

export function earnedSkillPoints(character: Pick<Character, 'skillPoints'>, level: number): number {
  return Math.max(0, character.skillPoints) + Math.max(0, Math.floor(level) - 1) * SKILL_POINTS_PER_LEVEL;
}

export function availableSkillPoints(character: Pick<Character, 'classId' | 'skillPoints' | 'unlockedSkills'>, level: number): number {
  return earnedSkillPoints(character, level) - spentSkillPoints(character);
}

export type SkillBlocker =
  | { kind: 'not_allowed' }
  | { kind: 'wrong_class' }
  | { kind: 'max_rank' }
  | { kind: 'level'; required: number }
  | { kind: 'prerequisite'; missing: SkillNode[] }
  | { kind: 'points'; required: number; available: number };

export type SkillCheck = { ok: true; nextRank: number } | { ok: false; blockers: SkillBlocker[] };

/** Diz se o próximo rank do nó pode ser aprendido e, se não, por quê (todos os motivos). */
export function checkSkill(character: Pick<Character, 'classId' | 'skillPoints' | 'unlockedSkills'>, nodeId: string, level: number): SkillCheck {
  const node = skillById(nodeId);
  if (!node || node.classId !== character.classId) return { ok: false, blockers: [{ kind: 'wrong_class' }] };
  const rank = rankOf(character, node.id);
  if (rank >= node.maxRank) return { ok: false, blockers: [{ kind: 'max_rank' }] };

  const blockers: SkillBlocker[] = [];
  if (level < node.requiredLevel) blockers.push({ kind: 'level', required: node.requiredLevel });
  const missing = node.prerequisites.map((id) => skillById(id)!).filter((p) => rankOf(character, p.id) < 1);
  if (missing.length > 0) blockers.push({ kind: 'prerequisite', missing });
  const available = availableSkillPoints(character, level);
  if (available < node.pointCost) blockers.push({ kind: 'points', required: node.pointCost, available });

  return blockers.length === 0 ? { ok: true, nextRank: rank + 1 } : { ok: false, blockers };
}

export type LearnResult =
  | { ok: true; unlockedSkills: Record<string, number>; rank: number }
  | { ok: false; blockers: SkillBlocker[] };

/** Aprende o próximo rank. Função pura: devolve o novo mapa de ranks, sem alterar o original. */
export function learnSkill(character: Pick<Character, 'classId' | 'skillPoints' | 'unlockedSkills'>, nodeId: string, level: number): LearnResult {
  const check = checkSkill(character, nodeId, level);
  if (!check.ok) return check;
  return { ok: true, unlockedSkills: { ...character.unlockedSkills, [nodeId]: check.nextRank }, rank: check.nextRank };
}

/**
 * Árvore que veio de fora (save do servidor ou do navegador), refeita rank a rank pelas mesmas regras de
 * `learnSkill`: só fica o que a classe, o nível, os pré-requisitos e os pontos permitem. Nó de outra classe,
 * rank acima do máximo ou valor estranho caem fora. Os nós saem na ordem da trilha (raiz primeiro), então
 * uma árvore válida volta inteira.
 */
export function validSkillTree(classId: ClassId, tree: unknown, level: number, bonusPoints = 0): Record<string, number> {
  const nodes = SKILL_TREES[classId] ?? [];
  if (!tree || typeof tree !== 'object' || Array.isArray(tree)) return {};
  const want = tree as Record<string, unknown>;
  let character = { classId, skillPoints: bonusPoints, unlockedSkills: {} as Record<string, number> };
  for (const n of nodes) {
    const raw = want[n.id];
    const target = typeof raw === 'number' && Number.isFinite(raw) ? Math.min(Math.floor(raw), n.maxRank) : 0;
    for (let r = 0; r < target; r++) {
      const res = learnSkill(character, n.id, level);
      if (!res.ok) break;
      character = { ...character, unlockedSkills: res.unlockedSkills };
    }
  }
  return character.unlockedSkills;
}

/** Bônus de atributo vindo das skills da classe atual. */
export function skillAttributeBonus(character: Pick<Character, 'classId' | 'unlockedSkills'>): Partial<Record<AttributeId, number>> {
  const out: Partial<Record<AttributeId, number>> = {};
  for (const n of skillTreeOf(character.classId)) {
    const rank = Math.min(rankOf(character, n.id), n.maxRank);
    if (rank > 0) out[n.attribute] = (out[n.attribute] ?? 0) + rank * ATTRIBUTE_BONUS_PER_RANK;
  }
  return out;
}

export function describeBlocker(b: SkillBlocker): string {
  switch (b.kind) {
    case 'not_allowed': return 'Só o próprio jogador aprende skills na sua árvore.';
    case 'wrong_class': return 'Esta skill é de outra classe.';
    case 'max_rank': return 'Rank máximo atingido.';
    case 'level': return `Requer nível ${b.required}.`;
    case 'prerequisite': return `Requer ${b.missing.map((m) => m.name).join(' e ')}.`;
    case 'points': return `Requer ${b.required} ${b.required === 1 ? 'ponto' : 'pontos'} (você tem ${b.available}).`;
  }
}
