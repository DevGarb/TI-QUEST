// Modelo de dados — baseado na seção 14.3 do GDD (status: PROPOSTO).
import type { Appearance } from './appearance';

export type UserRole = 'PLAYER' | 'GAME_MASTER';

export type AttributeId =
  | 'diagnostico'
  | 'infraestrutura'
  | 'automacao'
  | 'desenvolvimento'
  | 'comunicacao'
  | 'lideranca';

export type Attributes = Record<AttributeId, number>;

export type ClassId = 'tecnomante' | 'guardiao' | 'engenheiro' | 'lider_tecnico';

export type ClassDefinition = {
  id: ClassId;
  name: string;
  tagline: string;
  specialization: string;
  developmentFocus: string;
  color: 'cyan' | 'purple' | 'amber' | 'green';
  icon: 'cpu' | 'shield' | 'code' | 'crown';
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
  title?: string;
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
  source: 'MANUAL' | 'MOCK' | 'INTEGRATION';
  externalRef?: string;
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
