/**
 * Poderes de classe (Season 1). Cada poder tem efeito de jogo (para o combate por turnos)
 * e a competência real que ele representa no dia a dia da TI.
 * Desbloquear um poder no jogo não certifica competência nem muda cargo (GDD §7.1).
 */
import type { ClassId } from './types';

export type PowerElement = 'arcano' | 'luz' | 'engenho' | 'sabedoria';
export type PowerKind = 'ataque' | 'controle' | 'defesa' | 'cura' | 'reforco' | 'invocacao';

export const ELEMENT_LABEL: Record<PowerElement, string> = { arcano: 'Arcano', luz: 'Luz', engenho: 'Engenho', sabedoria: 'Sabedoria' };

export type Power = {
  id: string;
  classId: ClassId;
  name: string;
  /** Efeito no jogo (combate por turnos). As regras ficam em `battle.ts`. */
  effect: string;
  /** Tipo de efeito (agrupa a interface e o efeito visual). */
  kind: PowerKind;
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
  { id: 'fluxo', classId: 'tecnomante', name: 'Feitiço do Fluxo', kind: 'ataque', effect: 'Invoca um fluxo autônomo que causa dano contínuo por 2 rodadas. Acumula.', realSkill: 'Automação de rotinas (n8n, scripts)', unlockLevel: 1, energy: 2, element: 'arcano', color: '#b066ff', icon: 'flow' },
  { id: 'oraculo', classId: 'tecnomante', name: 'Oráculo da IA', kind: 'reforco', effect: 'Revela a fraqueza do inimigo (25% a mais de dano) e sugere a melhor ação.', realSkill: 'Uso de IA e engenharia de prompt', unlockLevel: 3, energy: 1, element: 'arcano', color: '#5ee6d8', icon: 'eye' },
  { id: 'selo', classId: 'tecnomante', name: 'Selo das Identidades', kind: 'controle', effect: 'Runas de acesso ferem e prendem o alvo: ele perde a próxima ação.', realSkill: 'Active Directory e políticas de grupo (GPO)', unlockLevel: 5, energy: 3, element: 'arcano', color: '#7f8cff', icon: 'seal' },
  { id: 'grande_automacao', classId: 'tecnomante', name: 'Grande Automação', kind: 'ataque', effect: 'Golpe arcano multiplicado pelos fluxos ativos no alvo.', realSkill: 'Inovação aplicada com IA', unlockLevel: 8, energy: 5, element: 'arcano', color: '#e070ff', icon: 'storm', ultimate: true },

  // Paladino / Guardião da Infraestrutura
  { id: 'diagnostico', classId: 'guardiao', name: 'Diagnóstico Rápido', kind: 'reforco', effect: 'Revela a fraqueza do alvo: ele recebe 25% a mais de dano e fica mais fácil de acertar.', realSkill: 'Diagnóstico de hardware e rede', unlockLevel: 1, energy: 1, element: 'luz', color: '#7cc7ff', icon: 'scan' },
  { id: 'firewall', classId: 'guardiao', name: 'Escudo Firewall', kind: 'defesa', effect: 'Ergue um escudo que absorve dano e devolve metade do absorvido ao atacante.', realSkill: 'Segurança e contenção de incidentes', unlockLevel: 3, energy: 2, element: 'luz', color: '#4aa8ff', icon: 'shield' },
  { id: 'reparo', classId: 'guardiao', name: 'Reparo de Campo', kind: 'cura', effect: 'Restaura a sua integridade e remove um efeito negativo.', realSkill: 'Correção de falhas com evidência técnica', unlockLevel: 5, energy: 2, element: 'luz', color: '#8affc1', icon: 'heal' },
  { id: 'bastiao', classId: 'guardiao', name: 'Bastião da Rede', kind: 'defesa', effect: 'Grande escudo de luz; o inimigo perde a próxima ação.', realSkill: 'Prevenção de retrabalho e estabilidade de rede', unlockLevel: 8, energy: 5, element: 'luz', color: '#ffe680', icon: 'wall', ultimate: true },

  // Artífice / Engenheiro de Sistemas
  { id: 'deploy', classId: 'engenheiro', name: 'Deploy Controlado', kind: 'ataque', effect: 'Golpe técnico; causa dano extra se o alvo já foi analisado.', realSkill: 'Entregas com plano de retorno', unlockLevel: 1, energy: 2, element: 'engenho', color: '#56e08a', icon: 'rocket' },
  { id: 'testes', classId: 'engenheiro', name: 'Bateria de Testes', kind: 'reforco', effect: 'Seus próximos 2 ataques são críticos garantidos.', realSkill: 'Testes e homologação', unlockLevel: 3, energy: 2, element: 'engenho', color: '#c6ff5e', icon: 'flask' },
  { id: 'portal', classId: 'engenheiro', name: 'Portal de Integração', kind: 'ataque', effect: 'Conecta você ao alvo: drena integridade para você e devolve 1 de energia.', realSkill: 'Integrações, APIs e webhooks', unlockLevel: 5, energy: 3, element: 'engenho', color: '#3fd0c9', icon: 'portal' },
  { id: 'golem', classId: 'engenheiro', name: 'Arquitetura Arcana', kind: 'invocacao', effect: 'Constrói um golem de engrenagens que golpeia o alvo por 3 turnos.', realSkill: 'Arquitetura de sistemas', unlockLevel: 8, energy: 5, element: 'engenho', color: '#ffb347', icon: 'golem', ultimate: true },

  // Sábio / Líder Técnico
  { id: 'review', classId: 'lider_tecnico', name: 'Olhar do Revisor', kind: 'reforco', effect: 'Seus próximos 2 ataques acertam com mais precisão e força.', realSkill: 'Code review que ensina', unlockLevel: 1, energy: 1, element: 'sabedoria', color: '#ffd36b', icon: 'quill' },
  { id: 'mentoria', classId: 'lider_tecnico', name: 'Mentoria', kind: 'reforco', effect: 'Você recupera 2 de energia e ganha uma ação extra no turno.', realSkill: 'Mentoria técnica', unlockLevel: 3, energy: 2, element: 'sabedoria', color: '#f6e3a1', icon: 'mentor' },
  { id: 'contingencia', classId: 'lider_tecnico', name: 'Plano de Contingência', kind: 'defesa', effect: 'Anula o próximo evento crítico do inimigo.', realSkill: 'Gestão de riscos e demandas', unlockLevel: 5, energy: 3, element: 'sabedoria', color: '#ff9f6b', icon: 'plan' },
  { id: 'chamado_guilda', classId: 'lider_tecnico', name: 'Chamado da Guilda', kind: 'invocacao', effect: 'A guilda atende: três aliados golpeiam o alvo e você age de novo.', realSkill: 'Coordenação técnica de projeto', unlockLevel: 8, energy: 5, element: 'sabedoria', color: '#ffcf3f', icon: 'horn', ultimate: true },
];

export function powersOf(classId: ClassId): Power[] {
  return POWERS.filter((p) => p.classId === classId).sort((a, b) => a.unlockLevel - b.unlockLevel);
}

export function isUnlocked(power: Power, level: number): boolean {
  return level >= power.unlockLevel;
}
