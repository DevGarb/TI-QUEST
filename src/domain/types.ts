// Modelo de dados — baseado na seção 14.3 do GDD (status: PROPOSTO).
import type { Appearance } from './appearance';
import type { GearId, GearSlot } from './gear';

export type UserRole = 'PLAYER' | 'GAME_MASTER';

export type AttributeId =
  | 'diagnostico'
  | 'infraestrutura'
  | 'automacao'
  | 'desenvolvimento'
  | 'comunicacao'
  | 'lideranca';

export type Attributes = Record<AttributeId, number>;

export type ClassId =
  | 'arquimago'
  | 'guardiao_firewall'
  | 'cacador_bugs'
  | 'ferreiro_codigo'
  | 'druida_redes'
  | 'paladino_suporte'
  | 'alquimista_dados'
  | 'arqueiro_nuvem'
  | 'oraculo_ia'
  | 'cavaleiro_hardware';

/** Elemento da classe e dos poderes (fraquezas dos monstros usam o mesmo). */
export type Element = 'arcano' | 'luz' | 'natureza' | 'engenho' | 'sabedoria';

/** Arma da classe: define o ataque básico e a animação. */
export type WeaponId = 'livro' | 'cajado' | 'cajado_nodoso' | 'espada_escudo' | 'maca_escudo' | 'martelo' | 'lanca' | 'besta' | 'arco_longo' | 'frascos';

export type Weapon = {
  id: WeaponId;
  name: string;
  /** Animação do herói ao atacar (linhas da folha LPC). */
  anim: 'spellcast' | 'slash' | 'thrust' | 'shoot';
  range: 'melee' | 'ranged';
  /** Projétil do ataque básico à distância. */
  projectile?: 'orbe' | 'virote' | 'folha' | 'frasco' | 'flecha' | 'centelha';
  /** Alcance em casas (corpo a corpo: raio do golpe; distância: alcance do projétil). */
  reach: number;
  /** Segundos entre ataques básicos. */
  interval: number;
  damage: number;
  /** Segundos entre apertar o ataque e a arma acertar (ou soltar o projétil): preparo do golpe. */
  windup: number;
};

export type ClassDefinition = {
  id: ClassId;
  name: string;
  tagline: string;
  specialization: string;
  developmentFocus: string;
  /** Tom da interface do site (chips, anéis). */
  color: 'cyan' | 'purple' | 'amber' | 'green' | 'red';
  /** Cor da classe no jogo. */
  hex: string;
  icon: 'staff' | 'shield' | 'bug' | 'hammer' | 'network' | 'heart' | 'flask' | 'cloud' | 'eye' | 'cpu';
  element: Element;
  baseAttributes: Attributes;
  /** Trilha de skills sugerida (seção 7.1). Detalhamento real na Fase 4. */
  skillTrack: string[];
};

export type Character = {
  id: string;
  employeeDisplayName: string;
  jobTitle: string;
  classId: ClassId;
  avatarId: string;
  /** Aparência do herói (camadas LPC). Sem ela, usa o visual sugerido da classe. */
  appearance?: Appearance;
  /** Equipamentos vestidos, públicos (vêm do servidor): os colegas veem o herói como ele está. */
  gear?: Partial<Record<GearSlot, GearId>>;
  /** Arma equipada (um dos tipos da classe). Sem ela, usa a favorita da classe. */
  weapon?: WeaponId;
  title?: string;
  /** Usuário do GRTI (Supabase Auth) deste herói: o webhook de chamado pontuado chega para ele (T47). */
  grtiUserId?: string;
  isActive: boolean;
  skillPoints: number;
  unlockedSkills: Record<string, number>;
  createdAt: string;
};

export type QuestStatus =
  | 'DRAFT'
  | 'AVAILABLE'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'AWAITING_VALIDATION'
  | 'NEEDS_CHANGES'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';

export type QuestType = 'DAILY' | 'WEEKLY' | 'TICKET' | 'PROJECT' | 'PDI' | 'GUILD' | 'BOSS';

export type Quest = {
  id: string;
  type: QuestType;
  title: string;
  description: string;
  region: string;
  assignedCharacterIds: string[];
  status: QuestStatus;
  dueAt?: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'BOSS';
  xpReward: number;
  evidenceRequired: boolean;
  linkedPdiMilestoneId?: string;
  /** Pontuação do chamado (GRTI). Define o XP (10 por ponto) e a força do monstro (8+ = chefe). */
  points?: number;
  /** Melhoria de arma ao ser aprovada. Sem o campo, vale a regra padrão (weapons.ts). null = nenhuma. */
  weaponReward?: 'rara' | 'epica' | null;
  source: 'MANUAL' | 'MOCK' | 'INTEGRATION';
  externalRef?: string;
  /** Última entrega registrada pelo jogador (texto demonstrativo, sem dados reais). */
  evidence?: QuestEvidence;
  /** Histórico de decisões e mudanças de status. Só cresce: nada é apagado. */
  history?: QuestEvent[];
};

export type QuestEvidence = { text: string; submittedBy: string; submittedAt: string };

export type QuestAction =
  | 'CREATED' | 'STARTED' | 'SUBMITTED' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED' | 'CANCELLED';

export type QuestEvent = { at: string; action: QuestAction; actorId: string; note?: string };

export type ChecklistScore = {
  criterionId: string;
  /** Pontos dados pelo GM (0 até o máximo do critério). Ignorado quando não se aplica. */
  score: number;
  /** Falso para férias, ausência autorizada ou falta de demanda: sai da conta sem punir. */
  applicable: boolean;
  note?: string;
};

export type WeeklyChecklist = {
  id: string;
  characterId: string;
  /** Segunda-feira da semana (AAAA-MM-DD, horário de Fortaleza). */
  weekStart: string;
  scores: ChecklistScore[];
  /** Justificativa geral do GM. */
  summary: string;
  status: 'DRAFT' | 'VALIDATED';
  updatedAt: string;
  validatedBy?: string;
  validatedAt?: string;
};

export type XpSourceType = 'QUEST' | 'CHECKLIST' | 'SEASON' | 'ADJUSTMENT';

export type XpLedgerEntry = {
  id: string;
  characterId: string;
  sourceType: XpSourceType;
  sourceId: string;
  amount: number;
  reason: string;
  grantedAt: string;
  approvedBy?: string;
};
