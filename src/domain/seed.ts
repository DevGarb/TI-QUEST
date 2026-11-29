import type { Character, Quest, XpLedgerEntry } from './types';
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
  { id: 'q_demo_001', type: 'TICKET', title: 'Impressora Fantasma no 2º andar', description: 'Periférico intermitente; registrar diagnóstico e causa raiz.', region: 'Torre dos Chamados', assignedCharacterIds: ['char_felipe'], status: 'APPROVED', difficulty: 'EASY', xpReward: 120, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-06T18:00:00-03:00' },
  { id: 'q_demo_002', type: 'WEEKLY', title: 'Agenda da semana alimentada', description: 'Prioridades e compromissos atualizados até segunda 10h.', region: 'Sala de Comando', assignedCharacterIds: ['char_isabelle'], status: 'APPROVED', difficulty: 'EASY', xpReward: 80, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-03T10:00:00-03:00' },
  { id: 'q_demo_003', type: 'PROJECT', title: 'Painel Financeiro — ajuste com testes', description: 'Entregar ajuste homologado com evidência de testes.', region: 'Laboratório de Sistemas', assignedCharacterIds: ['char_victor'], status: 'APPROVED', difficulty: 'MEDIUM', xpReward: 250, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-13T18:00:00-03:00' },
  { id: 'q_demo_004', type: 'PROJECT', title: 'Code review da integração de webhooks', description: 'Revisão técnica com checklist e repasse documentado.', region: 'Portal das Integrações', assignedCharacterIds: ['char_danilo'], status: 'APPROVED', difficulty: 'MEDIUM', xpReward: 200, evidenceRequired: true, source: 'MOCK' },
  { id: 'q_demo_005', type: 'TICKET', title: 'Loop de Autenticação (GPO)', description: 'Corrigir política de acesso e documentar a alteração.', region: 'Câmara das Identidades', assignedCharacterIds: ['char_isabelle'], status: 'IN_PROGRESS', difficulty: 'MEDIUM', xpReward: 180, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-25T18:00:00-03:00' },
  { id: 'q_demo_006', type: 'GUILD', title: 'Raid: Auditoria do Almoxarifado', description: 'Conferência amostral do estoque de TI com divergências justificadas.', region: 'Dungeon do Almoxarifado', assignedCharacterIds: ['char_felipe', 'char_isabelle'], status: 'ASSIGNED', difficulty: 'HARD', xpReward: 300, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-28T18:00:00-03:00' },
  { id: 'q_demo_007', type: 'PDI', title: 'PDI 30d — Cronograma com riscos', description: 'Cronograma de projetos com riscos e responsáveis.', region: 'Sala de Comando', assignedCharacterIds: ['char_victor'], status: 'AWAITING_VALIDATION', difficulty: 'MEDIUM', xpReward: 220, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-30T18:00:00-03:00' },
  { id: 'q_demo_008', type: 'BOSS', title: 'Boss: API 503 na integração de rastreamento', description: 'Restaurar integração simulada com documentação pós-incidente.', region: 'Portal das Integrações', assignedCharacterIds: ['char_danilo', 'char_victor'], status: 'AVAILABLE', difficulty: 'BOSS', xpReward: 500, evidenceRequired: true, source: 'MOCK' },
  { id: 'q_demo_009', type: 'PROJECT', title: 'Quest: Fluxo Autônomo (relatório n8n)', description: 'Automatizar relatório semanal de chamados em ambiente de testes.', region: 'Núcleo de Automação', assignedCharacterIds: ['char_isabelle'], status: 'ASSIGNED', difficulty: 'HARD', xpReward: 350, evidenceRequired: true, source: 'MOCK', dueAt: '2026-12-05T18:00:00-03:00' },
  { id: 'q_demo_010', type: 'TICKET', title: 'Latência da Rede no Financeiro', description: 'Lentidão intermitente; medir, registrar e tratar a causa.', region: 'Fortaleza da Infra', assignedCharacterIds: ['char_felipe'], status: 'ASSIGNED', difficulty: 'MEDIUM', xpReward: 160, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-26T18:00:00-03:00' },
  { id: 'q_demo_011', type: 'TICKET', title: 'Bug Intermitente no painel de agendamento', description: 'Reproduzir, corrigir e homologar com o solicitante.', region: 'Laboratório de Sistemas', assignedCharacterIds: ['char_victor'], status: 'IN_PROGRESS', difficulty: 'HARD', xpReward: 240, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-27T18:00:00-03:00' },
  { id: 'q_demo_012', type: 'TICKET', title: 'Divergência no inventário de notebooks', description: 'Conferir patrimônio contra o controle e justificar diferenças.', region: 'Dungeon do Almoxarifado', assignedCharacterIds: ['char_isabelle'], status: 'ASSIGNED', difficulty: 'EASY', xpReward: 100, evidenceRequired: true, source: 'MOCK', dueAt: '2026-11-28T18:00:00-03:00' },
];

/** Ledger inicial construído pelas mesmas regras de produção (aprovação → crédito único). */
export function buildSeedLedger(): XpLedgerEntry[] {
  let ledger: XpLedgerEntry[] = [];
  for (const q of SEED_QUESTS.filter((x) => x.status === 'APPROVED')) {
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
