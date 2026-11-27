/**
 * Poderes de classe (Season 1). Cada poder tem efeito de jogo (para o combate por turnos)
 * e a competência real que ele representa no dia a dia da TI.
 * Desbloquear um poder no jogo não certifica competência nem muda cargo (GDD §7.1).
 */
import type { ClassId } from './types';

export type PowerElement = 'arcano' | 'luz' | 'engenho' | 'sabedoria';

export type Power = {
  id: string;
  classId: ClassId;
  name: string;
  /** Efeito no jogo (combate por turnos — Fase 3). */
  effect: string;
  /** Competência real que o poder representa. */
  realSkill: string;
  unlockLevel: number;
  energy: number;
  element: PowerElement;
  /** Cor do efeito visual. */
  color: string;
  icon: 'flow' | 'eye' | 'seal' | 'storm' | 'scan' | 'shield' | 'heal' | 'wall' | 'rocket' | 'flask' | 'portal' | 'golem' | 'quill' | 'mentor' | 'plan' | 'horn';
  ultimate?: boolean;
};

export const POWERS: Power[] = [
  // Arcanista / Tecnomante da Automação
  { id: 'fluxo', classId: 'tecnomante', name: 'Feitiço do Fluxo', effect: 'Invoca um fluxo autônomo que causa dano contínuo por 3 turnos.', realSkill: 'Automação de rotinas (n8n, scripts)', unlockLevel: 1, energy: 2, element: 'arcano', color: '#b066ff', icon: 'flow' },
  { id: 'oraculo', classId: 'tecnomante', name: 'Oráculo da IA', effect: 'Revela a fraqueza do inimigo e sugere a melhor ação da party.', realSkill: 'Uso de IA e engenharia de prompt', unlockLevel: 3, energy: 1, element: 'arcano', color: '#5ee6d8', icon: 'eye' },
  { id: 'selo', classId: 'tecnomante', name: 'Selo das Identidades', effect: 'Prende o alvo por 1 turno com runas de acesso.', realSkill: 'Active Directory e políticas de grupo (GPO)', unlockLevel: 5, energy: 3, element: 'arcano', color: '#7f8cff', icon: 'seal' },
  { id: 'grande_automacao', classId: 'tecnomante', name: 'Grande Automação', effect: 'Golpe em área multiplicado pelos fluxos ativos.', realSkill: 'Inovação aplicada com IA', unlockLevel: 8, energy: 5, element: 'arcano', color: '#e070ff', icon: 'storm', ultimate: true },

  // Paladino / Guardião da Infraestrutura
  { id: 'diagnostico', classId: 'guardiao', name: 'Diagnóstico Rápido', effect: 'Revela a fraqueza do alvo e aumenta a precisão em 10%.', realSkill: 'Diagnóstico de hardware e rede', unlockLevel: 1, energy: 1, element: 'luz', color: '#7cc7ff', icon: 'scan' },
  { id: 'firewall', classId: 'guardiao', name: 'Escudo Firewall', effect: 'Ergue um escudo que absorve o próximo dano.', realSkill: 'Segurança e contenção de incidentes', unlockLevel: 3, energy: 2, element: 'luz', color: '#4aa8ff', icon: 'shield' },
  { id: 'reparo', classId: 'guardiao', name: 'Reparo de Campo', effect: 'Restaura a integridade de um aliado e remove um efeito de falha.', realSkill: 'Correção de falhas com evidência técnica', unlockLevel: 5, energy: 2, element: 'luz', color: '#8affc1', icon: 'heal' },
  { id: 'bastiao', classId: 'guardiao', name: 'Bastião da Rede', effect: 'Toda a party recebe escudo e o inimigo perde a próxima ação.', realSkill: 'Prevenção de retrabalho e estabilidade de rede', unlockLevel: 8, energy: 5, element: 'luz', color: '#ffe680', icon: 'wall', ultimate: true },

  // Artífice / Engenheiro de Sistemas
  { id: 'deploy', classId: 'engenheiro', name: 'Deploy Controlado', effect: 'Golpe técnico; causa dano extra se o alvo já foi analisado.', realSkill: 'Entregas com plano de retorno', unlockLevel: 1, energy: 2, element: 'engenho', color: '#56e08a', icon: 'rocket' },
  { id: 'testes', classId: 'engenheiro', name: 'Bateria de Testes', effect: 'Os próximos 2 ataques da party são críticos garantidos.', realSkill: 'Testes e homologação', unlockLevel: 3, energy: 2, element: 'engenho', color: '#c6ff5e', icon: 'flask' },
  { id: 'portal', classId: 'engenheiro', name: 'Portal de Integração', effect: 'Conecta dois aliados: eles dividem energia e efeitos.', realSkill: 'Integrações, APIs e webhooks', unlockLevel: 5, energy: 3, element: 'engenho', color: '#3fd0c9', icon: 'portal' },
  { id: 'golem', classId: 'engenheiro', name: 'Arquitetura Arcana', effect: 'Constrói um golem de engrenagens que luta por 3 turnos.', realSkill: 'Arquitetura de sistemas', unlockLevel: 8, energy: 5, element: 'engenho', color: '#ffb347', icon: 'golem', ultimate: true },

  // Sábio / Líder Técnico
  { id: 'review', classId: 'lider_tecnico', name: 'Olhar do Revisor', effect: 'A próxima ação de cada aliado acerta com mais precisão.', realSkill: 'Code review que ensina', unlockLevel: 1, energy: 1, element: 'sabedoria', color: '#ffd36b', icon: 'quill' },
  { id: 'mentoria', classId: 'lider_tecnico', name: 'Mentoria', effect: 'Um aliado recupera energia e ganha uma ação extra.', realSkill: 'Mentoria técnica', unlockLevel: 3, energy: 2, element: 'sabedoria', color: '#f6e3a1', icon: 'mentor' },
  { id: 'contingencia', classId: 'lider_tecnico', name: 'Plano de Contingência', effect: 'Anula o próximo evento crítico do inimigo.', realSkill: 'Gestão de riscos e demandas', unlockLevel: 5, energy: 3, element: 'sabedoria', color: '#ff9f6b', icon: 'plan' },
  { id: 'chamado_guilda', classId: 'lider_tecnico', name: 'Chamado da Guilda', effect: 'Toda a party age de novo neste turno.', realSkill: 'Coordenação técnica de projeto', unlockLevel: 8, energy: 5, element: 'sabedoria', color: '#ffcf3f', icon: 'horn', ultimate: true },
];

export function powersOf(classId: ClassId): Power[] {
  return POWERS.filter((p) => p.classId === classId).sort((a, b) => a.unlockLevel - b.unlockLevel);
}

export function isUnlocked(power: Power, level: number): boolean {
  return level >= power.unlockLevel;
}
