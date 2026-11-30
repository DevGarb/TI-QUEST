import type { Character, Quest, WeeklyChecklist, XpLedgerEntry } from './types';
import { grantXp } from './ledger';
import { CLASS_LOOK } from './appearance';

/**
 * Dados de demonstração — TODOS fictícios.
 * Nomes de projetos aparecem apenas como assuntos (seção 4.2). Sem números,
 * clientes, credenciais, IMEIs ou conteúdo de chamados reais.
 */
export const GM_USER = { id: 'gm_demo', displayName: 'Game Master', jobTitle: 'Gestor de TI' } as const;

const T0 = '2026-11-02T09:00:00-03:00';

export const SEED_CHARACTERS: Character[] = [
  { id: 'char_isabelle', appearance: CLASS_LOOK.arquimago, employeeDisplayName: 'Isabelle', jobTitle: 'Assistente de TI', classId: 'arquimago', avatarId: 'av_bot', title: 'Aprendiz do Fluxo', isActive: true, skillPoints: 2, unlockedSkills: {}, createdAt: T0 },
  { id: 'char_felipe', appearance: CLASS_LOOK.cavaleiro_hardware, employeeDisplayName: 'Felipe', jobTitle: 'Técnico de TI', classId: 'cavaleiro_hardware', avatarId: 'av_wrench', title: 'Sentinela da Rede', isActive: true, skillPoints: 2, unlockedSkills: {}, createdAt: T0 },
  { id: 'char_victor', appearance: CLASS_LOOK.ferreiro_codigo, employeeDisplayName: 'Victor', jobTitle: 'Analista de TI Júnior', classId: 'ferreiro_codigo', avatarId: 'av_terminal', title: 'Forjador de APIs', isActive: true, skillPoints: 2, unlockedSkills: {}, createdAt: T0 },
  { id: 'char_danilo', appearance: CLASS_LOOK.cacador_bugs, employeeDisplayName: 'Danilo', jobTitle: 'Analista de TI Pleno', classId: 'cacador_bugs', avatarId: 'av_cpu', title: 'Olho do Revisor', isActive: true, skillPoints: 3, unlockedSkills: {}, createdAt: T0 },
];

export const SEED_QUESTS: Quest[] = [
  { id: 'q_demo_001', points: 3, type: 'TICKET', title: 'Impressora Fantasma no 2º andar', description: 'Periférico intermitente; registrar diagnóstico e causa raiz.', region: 'Torre dos Chamados', assignedCharacterIds: ['char_felipe'], status: 'APPROVED', difficulty: 'MEDIUM', xpReward: 30, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-06T18:00:00-03:00' },
  { id: 'q_demo_002', type: 'WEEKLY', title: 'Agenda da semana alimentada', description: 'Prioridades e compromissos atualizados até segunda 10h.', region: 'Sala de Comando', assignedCharacterIds: ['char_isabelle'], status: 'APPROVED', difficulty: 'EASY', xpReward: 80, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-03T10:00:00-03:00', linkedPdiMilestoneId: 'pdi_isa_30' },
  { id: 'q_demo_003', type: 'PROJECT', title: 'Painel Financeiro — ajuste com testes', description: 'Entregar ajuste homologado com evidência de testes.', region: 'Laboratório de Sistemas', assignedCharacterIds: ['char_victor'], status: 'APPROVED', difficulty: 'MEDIUM', xpReward: 250, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-13T18:00:00-03:00' },
  { id: 'q_demo_004', type: 'PROJECT', title: 'Code review da integração de webhooks', description: 'Revisão técnica com checklist e repasse documentado.', region: 'Portal das Integrações', assignedCharacterIds: ['char_danilo'], status: 'APPROVED', difficulty: 'MEDIUM', xpReward: 200, evidenceRequired: true, source: 'MOCK' },
  { id: 'q_demo_005', points: 5, type: 'TICKET', title: 'Loop de Autenticação (GPO)', description: 'Corrigir política de acesso e documentar a alteração.', region: 'Câmara das Identidades', assignedCharacterIds: ['char_isabelle'], status: 'IN_PROGRESS', difficulty: 'MEDIUM', xpReward: 50, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-25T18:00:00-03:00' },
  { id: 'q_demo_006', type: 'GUILD', title: 'Raid: Auditoria do Almoxarifado', description: 'Conferência amostral do estoque de TI com divergências justificadas.', region: 'Dungeon do Almoxarifado', assignedCharacterIds: ['char_felipe', 'char_isabelle'], status: 'ASSIGNED', difficulty: 'HARD', xpReward: 300, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-28T18:00:00-03:00' },
  { id: 'q_demo_007', type: 'PDI', title: 'PDI 30d — Cronograma com riscos', description: 'Cronograma de projetos com riscos e responsáveis.', region: 'Sala de Comando', assignedCharacterIds: ['char_victor'], status: 'AWAITING_VALIDATION', difficulty: 'MEDIUM', xpReward: 220, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-30T18:00:00-03:00', linkedPdiMilestoneId: 'pdi_vic_30',
    evidence: { text: 'Cronograma dos três projetos do trimestre com marcos, riscos (prazo de fornecedor, homologação) e responsáveis. Revisado com o time na daily.', submittedBy: 'char_victor', submittedAt: '2026-11-27T16:40:00-03:00' },
    history: [{ at: '2026-11-20T09:00:00-03:00', action: 'STARTED', actorId: 'char_victor' }, { at: '2026-11-27T16:40:00-03:00', action: 'SUBMITTED', actorId: 'char_victor' }] },
  { id: 'q_demo_008', points: 10, type: 'BOSS', title: 'Boss: API 503 na integração de rastreamento', description: 'Restaurar integração simulada com documentação pós-incidente.', region: 'Portal das Integrações', assignedCharacterIds: ['char_danilo', 'char_victor'], status: 'AVAILABLE', difficulty: 'BOSS', xpReward: 100, evidenceRequired: true, source: 'MOCK' },
  { id: 'q_demo_009', type: 'PROJECT', title: 'Quest: Fluxo Autônomo (relatório n8n)', description: 'Automatizar relatório semanal de chamados em ambiente de testes.', region: 'Núcleo de Automação', assignedCharacterIds: ['char_isabelle'], status: 'ASSIGNED', difficulty: 'HARD', xpReward: 350, evidenceRequired: true, source: 'MOCK', dueAt: '2026-12-05T18:00:00-03:00', linkedPdiMilestoneId: 'pdi_isa_60' },
  { id: 'q_demo_010', points: 4, type: 'TICKET', title: 'Latência da Rede no Financeiro', description: 'Lentidão intermitente; medir, registrar e tratar a causa.', region: 'Fortaleza da Infra', assignedCharacterIds: ['char_felipe'], status: 'ASSIGNED', difficulty: 'MEDIUM', xpReward: 40, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-26T18:00:00-03:00' },
  { id: 'q_demo_011', points: 6, type: 'TICKET', title: 'Bug Intermitente no painel de agendamento', description: 'Reproduzir, corrigir e homologar com o solicitante.', region: 'Laboratório de Sistemas', assignedCharacterIds: ['char_victor'], status: 'IN_PROGRESS', difficulty: 'HARD', xpReward: 60, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-27T18:00:00-03:00' },
  { id: 'q_demo_012', points: 2, type: 'TICKET', title: 'Divergência no inventário de notebooks', description: 'Conferir patrimônio contra o controle e justificar diferenças.', region: 'Dungeon do Almoxarifado', assignedCharacterIds: ['char_isabelle'], status: 'ASSIGNED', difficulty: 'EASY', xpReward: 20, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-28T18:00:00-03:00' },
  // Chamados já fechados e pontuados: monstros "acordados" na Torre, prontos para render XP.
  { id: 'q_demo_013', points: 3, type: 'TICKET', title: 'Desbloqueio de acesso no AD', description: 'Conta bloqueada por tentativas; desbloqueio registrado.', region: 'Câmara das Identidades', assignedCharacterIds: ['char_isabelle'], status: 'APPROVED', difficulty: 'MEDIUM', xpReward: 30, evidenceRequired: true, source: 'MOCK' },
  { id: 'q_demo_014', points: 8, type: 'BOSS', title: 'Queda da rede no servidor de arquivos', description: 'Indisponibilidade tratada com causa raiz documentada.', region: 'Fortaleza da Infra', assignedCharacterIds: ['char_isabelle'], status: 'APPROVED', difficulty: 'BOSS', xpReward: 80, evidenceRequired: true, source: 'MOCK' },
  { id: 'q_demo_015', points: 5, type: 'TICKET', title: 'Erro no relatório de vendas', description: 'Correção homologada com o solicitante.', region: 'Laboratório de Sistemas', assignedCharacterIds: ['char_victor'], status: 'APPROVED', difficulty: 'MEDIUM', xpReward: 50, evidenceRequired: true, source: 'MOCK' },
  { id: 'q_demo_016', points: 4, type: 'TICKET', title: 'Webhook de integração falhando', description: 'Reprocessamento e alerta configurados.', region: 'Portal das Integrações', assignedCharacterIds: ['char_danilo'], status: 'APPROVED', difficulty: 'MEDIUM', xpReward: 40, evidenceRequired: true, source: 'MOCK' },
  // Missões de PDI: fazem o marco 30/60/90 andar.
  { id: 'q_demo_017', type: 'PDI', title: 'PDI 30d — Checklist de encerramento aplicado', description: 'Aplicar o checklist de encerramento em 10 chamados e anotar o que mudou.', region: 'Sala de Comando', assignedCharacterIds: ['char_felipe'], status: 'ASSIGNED', difficulty: 'MEDIUM', xpReward: 200, evidenceRequired: true, source: 'MOCK', dueAt: '2026-12-04T18:00:00-03:00', linkedPdiMilestoneId: 'pdi_fel_30' },
  { id: 'q_demo_018', type: 'PDI', title: 'PDI Passo 1 — Quadro de demandas com o gestor', description: 'Montar com o Gabriel o quadro de demandas do setor (etapas, responsáveis, datas) e o modelo de status report: Feito · Fazendo · Travado · Próximo.', region: 'Sala de Comando', assignedCharacterIds: ['char_danilo'], status: 'ASSIGNED', difficulty: 'MEDIUM', xpReward: 200, evidenceRequired: true, source: 'MOCK', dueAt: '2027-01-29T18:00:00-03:00', linkedPdiMilestoneId: 'pdi_dan_jan' },
  { id: 'q_demo_019', type: 'PDI', title: 'PDI 30d — Guia de instalação padrão no Grimório', description: 'Documentar a instalação padrão de software como P.O.P. revisado.', region: 'Biblioteca Antiga', assignedCharacterIds: ['char_isabelle'], status: 'ASSIGNED', difficulty: 'MEDIUM', xpReward: 200, evidenceRequired: true, source: 'MOCK', dueAt: '2026-12-05T18:00:00-03:00', linkedPdiMilestoneId: 'pdi_isa_30' },
];

/** Checklists da semana anterior, já validados (notas fictícias). */
export const SEED_CHECKLISTS: WeeklyChecklist[] = [
  {
    id: 'chk_char_isabelle_2026-11-16', characterId: 'char_isabelle', weekStart: '2026-11-16', status: 'VALIDATED',
    scores: [
      { criterionId: 'agenda', score: 18, applicable: true },
      { criterionId: 'compromissos', score: 21, applicable: true, note: 'Uma pendência sem justificativa no meio da semana.' },
      { criterionId: 'qualidade', score: 20, applicable: true },
      { criterionId: 'pdi', score: 16, applicable: true, note: 'Fluxo do relatório rodando em testes.' },
      { criterionId: 'comunicacao', score: 9, applicable: true },
    ],
    summary: 'Agenda em dia e PDI avançando. Próximo passo: justificar pendências no mesmo dia.',
    updatedAt: '2026-11-21T17:00:00-03:00', validatedBy: GM_USER.id, validatedAt: '2026-11-21T17:00:00-03:00',
  },
  {
    id: 'chk_char_felipe_2026-11-16', characterId: 'char_felipe', weekStart: '2026-11-16', status: 'VALIDATED',
    scores: [
      { criterionId: 'agenda', score: 15, applicable: true },
      { criterionId: 'compromissos', score: 22, applicable: true },
      { criterionId: 'qualidade', score: 23, applicable: true, note: 'Encerramentos com causa raiz registrada.' },
      { criterionId: 'pdi', score: 0, applicable: false, note: 'Dois dias de folga compensatória; PDI retomado na semana seguinte.' },
      { criterionId: 'comunicacao', score: 8, applicable: true },
    ],
    summary: 'Boa qualidade de atendimento. PDI fora da conta pela folga autorizada.',
    updatedAt: '2026-11-21T17:10:00-03:00', validatedBy: GM_USER.id, validatedAt: '2026-11-21T17:10:00-03:00',
  },
];

/** Ledger inicial construído pelas mesmas regras de produção (aprovação → crédito único). */
export function buildSeedLedger(): XpLedgerEntry[] {
  let ledger: XpLedgerEntry[] = [];
  // Chamados (TICKET/BOSS) não entram aqui: o XP deles é coletado ao derrotar o monstro na Torre.
  for (const q of SEED_QUESTS.filter((x) => x.status === 'APPROVED' && x.type !== 'TICKET' && x.type !== 'BOSS')) {
    for (const cid of q.assignedCharacterIds) {
      const r = grantXp(ledger, {
        characterId: cid,
        sourceType: 'QUEST',
        sourceId: q.id,
        amount: q.xpReward,
        reason: `Missão aprovada: ${q.title}`,
        approvedBy: GM_USER.id,
        grantedAt: '2026-11-14T17:00:00-03:00',
      });
      ledger = r.ledger;
    }
  }
  return ledger;
}
