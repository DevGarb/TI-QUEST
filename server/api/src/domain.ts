// Regras do jogo reaproveitadas de src/domain (mesmo código e mesmos testes do front).
export { difficultyFromPoints, xpFromPoints, BOSS_POINTS } from '../../../src/domain/tickets';
export { monthPoints, MONTH_MAX_POINTS } from '../../../src/domain/attributes';
export { HUNT_RULES } from '../../../src/domain/skills';
export { autoScore, PASS_SCORE, type Exam, type Question, type Telemetry } from '../../../src/domain/quiz';
export { SEED_EXAMS } from '../../../src/domain/examsSeed';
export { CLASSES } from '../../../src/domain/classes';
export {
  startQuest as startQuestRule, submitQuest as submitQuestRule, cancelQuest as cancelQuestRule,
  reviewQuest as reviewQuestRule, createQuest as createQuestRule, type QuestActor, type NewQuestInput, type ReviewDecision,
} from '../../../src/domain/missions';
export { saveChecklist as saveChecklistRule, validateChecklist as validateChecklistRule, visibleChecklists, type ChecklistInput } from '../../../src/domain/checklist';
export { savePdi as savePdiRule, type PdiInput, type PdiPlan, type PdiMilestone } from '../../../src/domain/pdi';
export { levelFromXp } from '../../../src/domain/progression';
export type { Quest, WeeklyChecklist, XpLedgerEntry } from '../../../src/domain/types';
export { GEAR } from '../../../src/domain/gear';
export { ITEMS } from '../../../src/domain/items';
export { MATERIAL_IDS } from '../../../src/domain/materials';
export { legacySkillCost, SKILL_MAX } from '../../../src/domain/skills';
export { ATTR_HUNT_RULES, ATTR_POINTS_PER_LEVEL, COMBAT_ATTRS, PDI_MILESTONE_POINTS, START_ATTR_POINTS, attrSpent } from '../../../src/domain/attributes';
export { RARITY_ORDER, WEAPON_TYPES, weaponRewardOf } from '../../../src/domain/weapons';
export { LIMITS } from '../../../src/domain/limits';
export { validSkillTree } from '../../../src/domain/skillTree';
export { DEFAULT_REFINE, REFINE_MATERIAL, REFINE_MAX, refineInvested, refineTableError, validRefineTable, type RefineTable } from '../../../src/domain/refine';
export { DEFAULT_DUNGEON, bestReward, dungeonTableError, validDungeonTable, type DungeonTable } from '../../../src/domain/dungeon';
export type { ClassId } from '../../../src/domain/types';
