/**
 * Poderes de classe (Season 1) para o combate em tempo real.
 * Cada poder gasta mana, tem tempo de recarga e uma lista de efeitos que o motor (arena.ts) aplica.
 * A competência real é só referência: desbloquear um poder não certifica nada nem muda cargo (GDD §7.1).
 */
import type { ClassId, Element } from './types';
import { CLASSES } from './classes';

export type PowerElement = Element;
export type PowerKind = 'ataque' | 'controle' | 'defesa' | 'cura' | 'reforco' | 'invocacao';
export { ELEMENT_LABEL } from './classes';

export type PowerIconId =
  | 'flow' | 'cog' | 'loop' | 'storm' | 'sword' | 'shield' | 'lock' | 'wall' | 'crosshair' | 'spread' | 'trap' | 'bug'
  | 'hammer' | 'flame' | 'quake' | 'golem' | 'leaf' | 'mesh' | 'rain' | 'wolf' | 'mace' | 'heal' | 'book' | 'sun'
  | 'flask' | 'cloud' | 'spark' | 'atom' | 'arrow' | 'arrows' | 'wind' | 'bolt' | 'prompt' | 'eye' | 'brain' | 'vortex'
  | 'charge' | 'spin' | 'armor' | 'zap';

type Slow = { mult: number; secs: number };

/** Efeitos que o motor sabe aplicar. Dano é o valor base (escala com atributo e nível). */
export type PowerEffect =
  | { type: 'projectile'; damage: number; speed?: number; radius?: number; pierce?: boolean; count?: number; spread?: number; homing?: boolean; explode?: number; dot?: { dps: number; secs: number }; slow?: Slow; root?: number; mark?: number }
  | { type: 'nova'; damage: number; radius: number; stun?: number; slow?: Slow; mark?: number; knock?: number }
  | { type: 'cone'; damage: number; range: number; angle: number; knock?: number; lifesteal?: number; stun?: number }
  | { type: 'zone'; dps: number; radius: number; secs: number; at: 'target' | 'self'; slow?: Slow; pull?: number; heal?: number }
  | { type: 'barrage'; damage: number; radius: number; count: number; spread: number; every: number; stun?: number; slow?: Slow }
  | { type: 'dash'; distance: number; damage?: number }
  | { type: 'buff'; secs: number; damage?: number; speed?: number; attackSpeed?: number; crit?: number; armor?: number }
  | { type: 'shield'; amount: number; secs: number; reflect?: number }
  | { type: 'heal'; amount: number; hot?: { perSec: number; secs: number } }
  | { type: 'mana'; amount: number }
  | { type: 'summon'; kind: 'automato' | 'golem' | 'espirito'; count?: number; damage: number; every: number; range: number; secs: number };

export type Power = {
  id: string;
  classId: ClassId;
  name: string;
  /** Efeito em linguagem simples (mostrado ao jogador). */
  effect: string;
  /** Competência real que o poder representa. */
  realSkill: string;
  unlockLevel: number;
  mana: number;
  /** Tempo de recarga em segundos. */
  cooldown: number;
  element: PowerElement;
  kind: PowerKind;
  color: string;
  icon: PowerIconId;
  /** Onde mira: na direção do ataque, no ponto do cursor (ou inimigo mais próximo) ou em si mesmo. */
  aim: 'direction' | 'target' | 'self';
  effects: PowerEffect[];
  ultimate?: boolean;
};

type Def = Omit<Power, 'classId' | 'element' | 'unlockLevel' | 'ultimate'>;
const LEVELS = [1, 3, 5, 8];

function kit(classId: ClassId, defs: [Def, Def, Def, Def]): Power[] {
  const element = CLASSES[classId].element;
  return defs.map((d, i) => ({ ...d, classId, element, unlockLevel: LEVELS[i]!, ...(i === 3 ? { ultimate: true } : {}) }));
}

export const POWERS: Power[] = [
  ...kit('arquimago', [
    { id: 'fluxo', name: 'Feitiço do Fluxo', effect: 'Runa que atravessa a fila de inimigos e deixa dano contínuo por 3 s.', realSkill: 'Automação de rotinas (n8n, scripts)', mana: 10, cooldown: 2, kind: 'ataque', color: '#b066ff', icon: 'flow', aim: 'direction',
      effects: [{ type: 'projectile', damage: 14, speed: 9, pierce: true, dot: { dps: 6, secs: 3 } }] },
    { id: 'automato', name: 'Gatilho Automático', effect: 'Invoca um autômato que dispara sozinho no inimigo mais próximo por 10 s.', realSkill: 'Gatilhos e agendamentos', mana: 22, cooldown: 14, kind: 'invocacao', color: '#d39bff', icon: 'cog', aim: 'self',
      effects: [{ type: 'summon', kind: 'automato', damage: 9, every: 0.7, range: 7, secs: 10 }] },
    { id: 'loop', name: 'Loop Infinito', effect: 'Círculo rúnico no ponto escolhido que causa dano e deixa os inimigos lentos por 4 s.', realSkill: 'Rotinas recorrentes e filas', mana: 26, cooldown: 10, kind: 'controle', color: '#7f8cff', icon: 'loop', aim: 'target',
      effects: [{ type: 'zone', dps: 16, radius: 2.2, secs: 4, at: 'target', slow: { mult: 0.5, secs: 0.6 } }] },
    { id: 'grande_automacao', name: 'Grande Automação', effect: 'Chuva de 8 runas sobre a área escolhida.', realSkill: 'Inovação aplicada com automação', mana: 55, cooldown: 30, kind: 'ataque', color: '#e070ff', icon: 'storm', aim: 'target',
      effects: [{ type: 'barrage', damage: 34, radius: 1.4, count: 8, spread: 2.6, every: 0.12 }] },
  ]),
  ...kit('guardiao_firewall', [
    { id: 'bloqueio', name: 'Golpe de Bloqueio', effect: 'Golpe largo de espada que empurra os inimigos para trás.', realSkill: 'Bloqueio de ameaças', mana: 8, cooldown: 3, kind: 'ataque', color: '#7cc7ff', icon: 'sword', aim: 'direction',
      effects: [{ type: 'cone', damage: 26, range: 2, angle: 150, knock: 1.6 }] },
    { id: 'firewall', name: 'Escudo Firewall', effect: 'Escudo de 50 por 6 s que devolve metade do dano absorvido.', realSkill: 'Firewall e regras de acesso', mana: 18, cooldown: 12, kind: 'defesa', color: '#4aa8ff', icon: 'shield', aim: 'self',
      effects: [{ type: 'shield', amount: 50, secs: 6, reflect: 0.5 }] },
    { id: 'quarentena', name: 'Quarentena', effect: 'Onda de luz que atordoa todos por perto por 1,5 s.', realSkill: 'Contenção de incidentes', mana: 24, cooldown: 12, kind: 'controle', color: '#bfe3ff', icon: 'lock', aim: 'self',
      effects: [{ type: 'nova', damage: 20, radius: 2.8, stun: 1.5 }] },
    { id: 'bastiao', name: 'Bastião', effect: 'Escudo de 140, metade do dano recebido por 8 s e onda atordoante.', realSkill: 'Resposta a incidentes', mana: 50, cooldown: 35, kind: 'defesa', color: '#ffe680', icon: 'wall', aim: 'self',
      effects: [{ type: 'shield', amount: 140, secs: 8, reflect: 0.5 }, { type: 'buff', secs: 8, armor: 0.5 }, { type: 'nova', damage: 40, radius: 3.2, stun: 2 }] },
  ]),
  ...kit('cacador_bugs', [
    { id: 'rastreio', name: 'Virote Rastreador', effect: 'Virote que persegue o alvo e o marca: +25% de dano recebido por 5 s.', realSkill: 'Reproduzir e rastrear defeitos', mana: 8, cooldown: 2.5, kind: 'ataque', color: '#c6ff5e', icon: 'crosshair', aim: 'direction',
      effects: [{ type: 'projectile', damage: 18, speed: 11, homing: true, mark: 5 }] },
    { id: 'rajada', name: 'Rajada de Testes', effect: 'Leque de 5 virotes.', realSkill: 'Casos de teste', mana: 14, cooldown: 5, kind: 'ataque', color: '#e2ff9a', icon: 'spread', aim: 'direction',
      effects: [{ type: 'projectile', damage: 14, speed: 12, count: 5, spread: 40 }] },
    { id: 'breakpoint', name: 'Armadilha de Breakpoint', effect: 'Armadilha no chão que prende e fere quem pisar por 5 s.', realSkill: 'Depuração com breakpoints', mana: 20, cooldown: 10, kind: 'controle', color: '#9be15d', icon: 'trap', aim: 'target',
      effects: [{ type: 'zone', dps: 12, radius: 1.8, secs: 5, at: 'target', slow: { mult: 0.1, secs: 0.4 } }] },
    { id: 'regressao', name: 'Teste de Regressão', effect: 'Por 6 s: ataques 2,5× mais rápidos e todos críticos.', realSkill: 'Testes automatizados', mana: 45, cooldown: 30, kind: 'reforco', color: '#f2ff7a', icon: 'bug', aim: 'self',
      effects: [{ type: 'buff', secs: 6, attackSpeed: 2.5, crit: 1 }] },
  ]),
  ...kit('ferreiro_codigo', [
    { id: 'martelada', name: 'Martelada de Refatoração', effect: 'Golpe pesado à frente que atordoa por 0,6 s.', realSkill: 'Refatoração', mana: 9, cooldown: 3, kind: 'ataque', color: '#ffb347', icon: 'hammer', aim: 'direction',
      effects: [{ type: 'cone', damage: 34, range: 1.9, angle: 110, stun: 0.6 }] },
    { id: 'forja', name: 'Forja Quente', effect: 'Por 8 s: +50% de dano e ataques mais rápidos.', realSkill: 'Boas práticas de código', mana: 16, cooldown: 14, kind: 'reforco', color: '#ff7a1a', icon: 'flame', aim: 'self',
      effects: [{ type: 'buff', secs: 8, damage: 1.5, attackSpeed: 1.3 }] },
    { id: 'merge', name: 'Merge Sísmico', effect: 'Tremor em volta que fere e deixa os inimigos lentos.', realSkill: 'Integração de código (merge)', mana: 24, cooldown: 10, kind: 'controle', color: '#d9a066', icon: 'quake', aim: 'self',
      effects: [{ type: 'nova', damage: 32, radius: 3, slow: { mult: 0.5, secs: 2.5 }, knock: 0.8 }] },
    { id: 'golem', name: 'Golem de Compilação', effect: 'Golem de ferro que luta ao seu lado por 14 s.', realSkill: 'Arquitetura de sistemas', mana: 50, cooldown: 35, kind: 'invocacao', color: '#ffb347', icon: 'golem', aim: 'self',
      effects: [{ type: 'summon', kind: 'golem', damage: 30, every: 0.9, range: 1.6, secs: 14 }] },
  ]),
  ...kit('druida_redes', [
    { id: 'raiz', name: 'Raiz de Cabo', effect: 'Cabo vivo que prende o alvo por 1,5 s.', realSkill: 'Cabeamento estruturado', mana: 9, cooldown: 3, kind: 'controle', color: '#56e08a', icon: 'leaf', aim: 'direction',
      effects: [{ type: 'projectile', damage: 22, speed: 10, root: 1.5 }] },
    { id: 'mesh', name: 'Malha Mesh', effect: 'Recupera 6 de vida por segundo por 6 s e você corre mais rápido.', realSkill: 'Wi-Fi e redes mesh', mana: 18, cooldown: 12, kind: 'cura', color: '#8affc1', icon: 'mesh', aim: 'self',
      effects: [{ type: 'heal', amount: 0, hot: { perSec: 6, secs: 6 } }, { type: 'buff', secs: 6, speed: 1.35 }] },
    { id: 'tempestade_pacotes', name: 'Tempestade de Pacotes', effect: 'Nuvem de raios no ponto escolhido por 4 s.', realSkill: 'Análise de tráfego', mana: 26, cooldown: 10, kind: 'ataque', color: '#7cf0b0', icon: 'rain', aim: 'target',
      effects: [{ type: 'zone', dps: 22, radius: 2.2, secs: 4, at: 'target' }] },
    { id: 'espirito', name: 'Espírito da Rede', effect: 'Dois lobos espirituais caçam os inimigos por 12 s.', realSkill: 'Monitoramento de rede', mana: 50, cooldown: 35, kind: 'invocacao', color: '#56e08a', icon: 'wolf', aim: 'self',
      effects: [{ type: 'summon', kind: 'espirito', count: 2, damage: 16, every: 0.6, range: 1.3, secs: 12 }] },
  ]),
  ...kit('paladino_suporte', [
    { id: 'golpe_atendimento', name: 'Golpe do Atendimento', effect: 'Golpe de maça que cura você em metade do dano causado.', realSkill: 'Atendimento ao usuário', mana: 8, cooldown: 3, kind: 'ataque', color: '#ffd36b', icon: 'mace', aim: 'direction',
      effects: [{ type: 'cone', damage: 24, range: 1.8, angle: 130, lifesteal: 0.5 }] },
    { id: 'cura_remota', name: 'Cura Remota', effect: 'Recupera 40% da vida.', realSkill: 'Acesso remoto', mana: 22, cooldown: 10, kind: 'cura', color: '#8affc1', icon: 'heal', aim: 'self',
      effects: [{ type: 'heal', amount: 0.4 }] },
    { id: 'base_conhecimento', name: 'Base de Conhecimento', effect: 'Círculo sagrado em você por 5 s: fere inimigos e cura você.', realSkill: 'Base de conhecimento', mana: 24, cooldown: 12, kind: 'cura', color: '#fff1b0', icon: 'book', aim: 'self',
      effects: [{ type: 'zone', dps: 14, radius: 2.4, secs: 5, at: 'self', heal: 5 }] },
    { id: 'juramento_sla', name: 'Juramento do SLA', effect: 'Cura total, escudo de 80 e +40% de dano por 8 s.', realSkill: 'Cumprimento de SLA', mana: 55, cooldown: 40, kind: 'cura', color: '#ffe680', icon: 'sun', aim: 'self',
      effects: [{ type: 'heal', amount: 1 }, { type: 'shield', amount: 80, secs: 8 }, { type: 'buff', secs: 8, damage: 1.4 }] },
  ]),
  ...kit('alquimista_dados', [
    { id: 'frasco_volatil', name: 'Frasco Volátil', effect: 'Frasco que explode em área ao cair.', realSkill: 'Limpeza de dados', mana: 10, cooldown: 2.5, kind: 'ataque', color: '#3fd0c9', icon: 'flask', aim: 'direction',
      effects: [{ type: 'projectile', damage: 22, speed: 8, explode: 1.6 }] },
    { id: 'consulta_lenta', name: 'Consulta Lenta', effect: 'Nuvem tóxica que fere e deixa lento por 5 s.', realSkill: 'Otimização de consultas SQL', mana: 18, cooldown: 9, kind: 'controle', color: '#9be15d', icon: 'cloud', aim: 'target',
      effects: [{ type: 'zone', dps: 13, radius: 2.3, secs: 5, at: 'target', slow: { mult: 0.45, secs: 0.6 } }] },
    { id: 'elixir_insight', name: 'Elixir de Insight', effect: 'Recupera 30 de mana e dá 35% de chance de crítico por 8 s.', realSkill: 'Dashboards e indicadores', mana: 0, cooldown: 18, kind: 'reforco', color: '#5ee6d8', icon: 'spark', aim: 'self',
      effects: [{ type: 'mana', amount: 30 }, { type: 'buff', secs: 8, crit: 0.35 }] },
    { id: 'transmutacao', name: 'Transmutação ETL', effect: 'Dez frascos chovem sobre a área e deixam lentos.', realSkill: 'Pipelines de ETL', mana: 50, cooldown: 30, kind: 'ataque', color: '#3fd0c9', icon: 'atom', aim: 'target',
      effects: [{ type: 'barrage', damage: 28, radius: 1.5, count: 10, spread: 2.8, every: 0.1, slow: { mult: 0.5, secs: 2 } }] },
  ]),
  ...kit('arqueiro_nuvem', [
    { id: 'flecha_perfurante', name: 'Flecha Perfurante', effect: 'Flecha forte que atravessa todos os inimigos na linha.', realSkill: 'Administração de contas na nuvem', mana: 9, cooldown: 2.5, kind: 'ataque', color: '#9cc9ff', icon: 'arrow', aim: 'direction',
      effects: [{ type: 'projectile', damage: 26, speed: 15, pierce: true }] },
    { id: 'chuva_flechas', name: 'Chuva de Flechas', effect: 'Flechas caem sobre a área escolhida por 3 s.', realSkill: 'Armazenamento e compartilhamento', mana: 20, cooldown: 9, kind: 'ataque', color: '#cfe6ff', icon: 'arrows', aim: 'target',
      effects: [{ type: 'zone', dps: 24, radius: 2.2, secs: 3, at: 'target' }] },
    { id: 'salto_elastico', name: 'Salto Elástico', effect: 'Salto rápido na direção do movimento e corrida acelerada por 3 s.', realSkill: 'Escalabilidade', mana: 10, cooldown: 6, kind: 'reforco', color: '#e6f6ff', icon: 'wind', aim: 'direction',
      effects: [{ type: 'dash', distance: 3.2 }, { type: 'buff', secs: 3, speed: 1.4 }] },
    { id: 'tempestade_nuvem', name: 'Tempestade na Nuvem', effect: 'Oito raios caem sobre a área e atordoam.', realSkill: 'Governança de nuvem', mana: 50, cooldown: 30, kind: 'ataque', color: '#9cc9ff', icon: 'bolt', aim: 'target',
      effects: [{ type: 'barrage', damage: 36, radius: 1.3, count: 8, spread: 2.6, every: 0.14, stun: 0.5 }] },
  ]),
  ...kit('oraculo_ia', [
    { id: 'prompt', name: 'Prompt Certeiro', effect: 'Três centelhas rápidas que perseguem o alvo.', realSkill: 'Engenharia de prompt', mana: 8, cooldown: 2, kind: 'ataque', color: '#5ee6d8', icon: 'prompt', aim: 'direction',
      effects: [{ type: 'projectile', damage: 10, speed: 12, homing: true, count: 3, spread: 30 }] },
    { id: 'visao_preditiva', name: 'Visão Preditiva', effect: 'Marca todos os inimigos por perto (+25% de dano) e dá 30% de crítico por 6 s.', realSkill: 'Avaliação de respostas da IA', mana: 16, cooldown: 14, kind: 'reforco', color: '#bff8ff', icon: 'eye', aim: 'self',
      effects: [{ type: 'nova', damage: 0, radius: 5, mark: 6 }, { type: 'buff', secs: 6, crit: 0.3 }] },
    { id: 'alucinacao', name: 'Alucinação', effect: 'Onda de ilusões que atordoa por 2 s.', realSkill: 'Uso responsável de IA', mana: 24, cooldown: 12, kind: 'controle', color: '#d3a8f5', icon: 'brain', aim: 'self',
      effects: [{ type: 'nova', damage: 18, radius: 3, stun: 2 }] },
    { id: 'singularidade', name: 'Singularidade', effect: 'Vórtice que puxa os inimigos e causa dano por 5 s.', realSkill: 'Automação com IA', mana: 50, cooldown: 35, kind: 'controle', color: '#5ee6d8', icon: 'vortex', aim: 'target',
      effects: [{ type: 'zone', dps: 30, radius: 3, secs: 5, at: 'target', pull: 2.5 }] },
  ]),
  ...kit('cavaleiro_hardware', [
    { id: 'investida', name: 'Investida', effect: 'Avança com a lança e fere tudo no caminho.', realSkill: 'Atendimento em campo', mana: 10, cooldown: 5, kind: 'ataque', color: '#c0c6d4', icon: 'charge', aim: 'direction',
      effects: [{ type: 'dash', distance: 3.5, damage: 26 }] },
    { id: 'giro_lanca', name: 'Giro da Lança', effect: 'Giro completo que fere e empurra quem estiver em volta.', realSkill: 'Manutenção preventiva', mana: 12, cooldown: 5, kind: 'ataque', color: '#e3e8f0', icon: 'spin', aim: 'self',
      effects: [{ type: 'nova', damage: 28, radius: 2.3, knock: 1.2 }] },
    { id: 'placa_mae', name: 'Armadura de Placa-Mãe', effect: 'Escudo de 60 e 40% menos dano recebido por 8 s.', realSkill: 'Montagem e componentes', mana: 18, cooldown: 14, kind: 'defesa', color: '#8fd3ff', icon: 'armor', aim: 'self',
      effects: [{ type: 'shield', amount: 60, secs: 8 }, { type: 'buff', secs: 8, armor: 0.4 }] },
    { id: 'sobrecarga', name: 'Sobrecarga de Tensão', effect: 'Descarga elétrica que atordoa todos por perto; seus ataques ficam mais rápidos por 8 s.', realSkill: 'Elétrica e energia (nobreak)', mana: 50, cooldown: 35, kind: 'controle', color: '#ffe14d', icon: 'zap', aim: 'self',
      effects: [{ type: 'nova', damage: 55, radius: 3.4, stun: 2 }, { type: 'buff', secs: 8, attackSpeed: 1.6 }] },
  ]),
];

export function powersOf(classId: ClassId): Power[] {
  return POWERS.filter((p) => p.classId === classId).sort((a, b) => a.unlockLevel - b.unlockLevel);
}

export function isUnlocked(power: Power, level: number): boolean {
  return level >= power.unlockLevel;
}

export function powerById(id: string): Power | undefined {
  return POWERS.find((p) => p.id === id);
}
