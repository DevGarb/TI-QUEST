import type { GrimoireEntry } from './grimoire';

/** P.O.P.s fictícios para demonstração. Sem dados reais, senhas, IPs ou nomes de clientes. */
export const SEED_GRIMOIRE: GrimoireEntry[] = [
  {
    id: 'pop_demo_003', code: 3, title: 'Redefinição de Senha no Active Directory', categoryName: 'Identidades & Acesso',
    objective: 'Restaurar o acesso de um colaborador com segurança, confirmando a identidade antes de qualquer alteração e deixando rastro auditável.',
    versionNumber: 2, status: 'publicado', authorCharacterId: 'char_isabelle', reviewedBy: 'Game Master', publishedAt: '2026-10-08T15:00:00-03:00', source: 'MOCK',
    steps: [
      { id: 's1', phase: 'start', kind: 'task', lane: 'Service Desk', title: 'Registrar o chamado', description: 'Abrir ou localizar o chamado no GRTI antes de qualquer ação.' },
      { id: 's2', phase: 'middle', kind: 'decision', lane: 'Service Desk', title: 'A identidade foi confirmada?', description: 'Validar por canal oficial com o gestor imediato. Sem confirmação, não prosseguir.' },
      { id: 's3', phase: 'middle', kind: 'task', lane: 'Service Desk', title: 'Gerar senha temporária', description: 'Definir senha temporária e marcar troca obrigatória no próximo logon.' },
      { id: 's4', phase: 'end', kind: 'task', lane: 'Service Desk', title: 'Registrar evidência', description: 'Anotar no chamado quem confirmou a identidade e o horário da alteração.' },
    ],
  },
  {
    id: 'pop_demo_005', code: 5, title: 'Substituição de Toner e Baixa no Almoxarifado', categoryName: 'Hardware & Periféricos',
    objective: 'Trocar suprimentos de impressão mantendo o estoque de TI fiel ao que existe na prateleira.',
    versionNumber: 1, status: 'publicado', authorCharacterId: 'char_felipe', reviewedBy: 'Game Master', publishedAt: '2026-10-21T10:30:00-03:00', source: 'MOCK',
    steps: [
      { id: 's1', phase: 'start', kind: 'task', lane: 'Técnico', title: 'Conferir o modelo', description: 'Identificar o modelo exato do equipamento e do suprimento compatível.' },
      { id: 's2', phase: 'middle', kind: 'decision', lane: 'Técnico', title: 'Há unidade em estoque?', description: 'Se não houver, abrir solicitação de compra e informar o prazo ao solicitante.' },
      { id: 's3', phase: 'middle', kind: 'task', lane: 'Técnico', title: 'Realizar a troca', description: 'Substituir, imprimir página de teste e descartar o usado conforme a política.' },
      { id: 's4', phase: 'end', kind: 'task', lane: 'Técnico', title: 'Dar baixa', description: 'Registrar a saída no controle de estoque e vincular ao chamado.' },
    ],
  },
  {
    id: 'pop_demo_008', code: 8, title: 'Homologação e Deploy Controlado', categoryName: 'Sistemas & Integrações',
    objective: 'Levar uma alteração de sistema à produção somente após testes registrados e aceite de quem pediu.',
    versionNumber: 3, status: 'publicado', authorCharacterId: 'char_victor', reviewedBy: 'Game Master', publishedAt: '2026-11-04T17:20:00-03:00', source: 'MOCK',
    steps: [
      { id: 's1', phase: 'start', kind: 'task', lane: 'Desenvolvimento', title: 'Descrever a mudança', description: 'Registrar o que muda, o motivo e o plano de retorno em caso de falha.' },
      { id: 's2', phase: 'middle', kind: 'task', lane: 'Desenvolvimento', title: 'Testar em homologação', description: 'Executar o roteiro de testes e anexar as evidências ao chamado.' },
      { id: 's3', phase: 'middle', kind: 'decision', lane: 'Solicitante', title: 'O solicitante aprovou?', description: 'Sem aceite formal, a mudança volta para ajustes.' },
      { id: 's4', phase: 'end', kind: 'task', lane: 'Desenvolvimento', title: 'Publicar e monitorar', description: 'Fazer o deploy fora do horário crítico e acompanhar logs na primeira hora.' },
    ],
  },
  {
    id: 'pop_demo_011', code: 11, title: 'Revisão Técnica de Integrações', categoryName: 'Sistemas & Integrações',
    objective: 'Garantir que toda integração nova tenha autenticação, tratamento de erro e monitoramento antes de entrar em operação.',
    versionNumber: 1, status: 'publicado', authorCharacterId: 'char_danilo', reviewedBy: 'Game Master', publishedAt: '2026-11-12T09:45:00-03:00', source: 'MOCK',
    steps: [
      { id: 's1', phase: 'start', kind: 'task', lane: 'Revisor', title: 'Ler o contrato da API', description: 'Conferir endpoints, formato de dados e limites de uso.' },
      { id: 's2', phase: 'middle', kind: 'task', lane: 'Revisor', title: 'Checar segredos', description: 'Credenciais só em cofre ou variável de ambiente; nunca no código.' },
      { id: 's3', phase: 'middle', kind: 'decision', lane: 'Revisor', title: 'Erros e repetições estão tratados?', description: 'Exigir nova tentativa com espera e registro das falhas antes de aprovar.' },
      { id: 's4', phase: 'end', kind: 'task', lane: 'Revisor', title: 'Registrar o parecer', description: 'Aprovar ou devolver com comentários objetivos e repassar ao autor.' },
    ],
  },
  {
    id: 'pop_demo_013', code: 13, title: 'Relatório Semanal Automatizado no n8n', categoryName: 'Automação & IA',
    objective: 'Gerar e enviar o resumo semanal de chamados sem trabalho manual, com alerta quando o fluxo falhar.',
    versionNumber: 1, status: 'publicado', authorCharacterId: 'char_isabelle', reviewedBy: 'Game Master', publishedAt: '2026-11-18T14:10:00-03:00', source: 'MOCK',
    steps: [
      { id: 's1', phase: 'start', kind: 'task', lane: 'Automação', title: 'Agendar o gatilho', description: 'Disparo semanal na segunda-feira pela manhã.' },
      { id: 's2', phase: 'middle', kind: 'task', lane: 'Automação', title: 'Coletar e resumir', description: 'Buscar os chamados da semana e montar os indicadores principais.' },
      { id: 's3', phase: 'end', kind: 'task', lane: 'Automação', title: 'Enviar e alertar', description: 'Enviar o resumo ao gestor e avisar a equipe se alguma etapa falhar.' },
    ],
  },
  {
    id: 'pop_demo_014', code: 14, title: 'Onboarding de Equipamentos (rascunho)', categoryName: 'Hardware & Periféricos',
    objective: 'Ainda em revisão — não deve aparecer no Grimório.',
    versionNumber: 1, status: 'em_revisao', authorCharacterId: 'char_felipe', reviewedBy: '', publishedAt: '2026-11-20T10:00:00-03:00', source: 'MOCK',
    steps: [],
  },
];
