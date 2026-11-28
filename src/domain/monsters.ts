/**
 * Monstros da Torre do Arauto. Cada chamado aberto vira um monstro; o tipo do monstro sai do
 * assunto do chamado e a força sai da dificuldade da missão.
 * Os nomes e textos são fictícios e não carregam dados reais do chamado.
 */
import type { PowerElement } from './powers';
import type { Quest } from './types';

export type MonsterArchetypeId = 'impressora' | 'autenticacao' | 'bug' | 'latencia' | 'inventario' | 'api503' | 'esquecido';

/** O que o monstro vai fazer no turno dele (mostrado antes, para o jogador planejar). */
export type IntentKind = 'attack' | 'debuff' | 'guard' | 'critical';
export type DebuffId = 'falha' | 'lentidao';

export type MonsterArchetype = {
  id: MonsterArchetypeId;
  name: string;
  epithet: string;
  weakness: PowerElement;
  /** Ciclo de intenções, repetido do início ao fim. */
  pattern: IntentKind[];
  debuff: DebuffId;
  attackName: string;
  debuffName: string;
  guardName: string;
  criticalName: string;
  /** Palavras do título do chamado que identificam o tipo (sem acento, minúsculas). */
  keywords: string[];
};

export const ARCHETYPES: Record<MonsterArchetypeId, MonsterArchetype> = {
  impressora: {
    id: 'impressora', name: 'Impressora Fantasma', epithet: 'assombra o andar com folhas em branco',
    weakness: 'luz', pattern: ['attack', 'debuff', 'attack', 'critical'], debuff: 'lentidao',
    attackName: 'Rajada de Papel', debuffName: 'Papel Atolado', guardName: 'Bandeja Blindada', criticalName: 'Atolamento Total',
    keywords: ['impressora', 'periferico', 'scanner', 'toner'],
  },
  autenticacao: {
    id: 'autenticacao', name: 'Serpente do Loop', epithet: 'morde a própria cauda a cada login',
    weakness: 'arcano', pattern: ['attack', 'guard', 'attack', 'critical'], debuff: 'falha',
    attackName: 'Bote do Token', debuffName: 'Sessão Expirada', guardName: 'Escamas Cifradas', criticalName: 'Bloqueio de Conta',
    keywords: ['autentica', 'gpo', 'login', 'senha', 'acesso', 'identidade', ' ad '],
  },
  bug: {
    id: 'bug', name: 'Bug Intermitente', epithet: 'some quando alguém olha',
    weakness: 'engenho', pattern: ['attack', 'debuff', 'guard', 'critical'], debuff: 'falha',
    attackName: 'Mordida Nula', debuffName: 'Estado Corrompido', guardName: 'Não Reproduz', criticalName: 'Exceção Não Tratada',
    keywords: ['bug', 'erro', 'excecao', 'painel', 'sistema', 'tela'],
  },
  latencia: {
    id: 'latencia', name: 'Espectro da Latência', epithet: 'arrasta cada pacote pela névoa',
    weakness: 'luz', pattern: ['debuff', 'attack', 'attack', 'critical'], debuff: 'lentidao',
    attackName: 'Toque Gelado', debuffName: 'Névoa de Pacotes', guardName: 'Manto de Ruído', criticalName: 'Timeout',
    keywords: ['rede', 'latencia', 'lentidao', 'wifi', 'internet', 'vpn', 'switch'],
  },
  inventario: {
    id: 'inventario', name: 'Mímico do Almoxarifado', epithet: 'conta o que não existe',
    weakness: 'sabedoria', pattern: ['attack', 'guard', 'debuff', 'critical'], debuff: 'falha',
    attackName: 'Mordida de Tampa', debuffName: 'Planilha Divergente', guardName: 'Cadeado do Estoque', criticalName: 'Inventário Fantasma',
    keywords: ['inventario', 'almoxarifado', 'estoque', 'patrimonio', 'notebook'],
  },
  api503: {
    id: 'api503', name: 'Colosso 503', epithet: 'guarda o portal das integrações',
    weakness: 'engenho', pattern: ['attack', 'debuff', 'guard', 'attack', 'critical'], debuff: 'falha',
    attackName: 'Punho de Timeout', debuffName: 'Fila Travada', guardName: 'Muralha de Retry', criticalName: 'Indisponibilidade Total',
    keywords: ['api', '503', 'integra', 'webhook', 'rastreamento'],
  },
  esquecido: {
    id: 'esquecido', name: 'Ticket Esquecido', epithet: 'cresce a cada dia sem resposta',
    weakness: 'sabedoria', pattern: ['attack', 'debuff', 'attack', 'critical'], debuff: 'lentidao',
    attackName: 'Lembrete Cortante', debuffName: 'Fila Parada', guardName: 'Pilha de Pendências', criticalName: 'SLA Estourado',
    keywords: [],
  },
};

export type MonsterStats = { maxHp: number; attack: number; defense: number };

/** Força por dificuldade da missão [PROPOSTO — balanceamento do piloto]. */
export const MONSTER_STATS: Record<Quest['difficulty'], MonsterStats> = {
  EASY: { maxHp: 45, attack: 6, defense: 9 },
  MEDIUM: { maxHp: 70, attack: 8, defense: 11 },
  HARD: { maxHp: 90, attack: 9, defense: 12 },
  BOSS: { maxHp: 140, attack: 11, defense: 13 },
};

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Escolhe o tipo de monstro a partir do título e da região do chamado. */
export function archetypeFor(text: string): MonsterArchetype {
  const t = ` ${plain(text)} `;
  for (const a of Object.values(ARCHETYPES)) if (a.keywords.some((k) => t.includes(k))) return a;
  return ARCHETYPES.esquecido;
}

export type Monster = { questId: string; title: string; difficulty: Quest['difficulty']; archetype: MonsterArchetype } & MonsterStats;

export function monsterFromQuest(q: Pick<Quest, 'id' | 'title' | 'region' | 'difficulty'>): Monster {
  return { questId: q.id, title: q.title, difficulty: q.difficulty, archetype: archetypeFor(`${q.title} ${q.region}`), ...MONSTER_STATS[q.difficulty] };
}
