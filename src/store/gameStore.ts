import { create } from 'zustand';
import { SERVER_MODE } from '../server/config';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Character, ChecklistScore, ClassId, Quest, UserRole, WeeklyChecklist, XpLedgerEntry } from '../domain/types';
import { CLASS_LOOK, normalizeAppearance, type Appearance } from '../domain/appearance';
import { SEED_CHARACTERS, SEED_CHECKLISTS, SEED_QUESTS, buildSeedLedger } from '../domain/seed';
import { saveChecklist as saveChecklistRule, validateChecklist as validateChecklistRule, type ChecklistResult } from '../domain/checklist';
import { learnSkill as learnSkillRule, skillById, type LearnResult } from '../domain/skillTree';
import {
  cancelQuest as cancelQuestRule,
  createQuest as createQuestRule,
  reviewQuest as reviewQuestRule,
  startQuest as startQuestRule,
  submitQuest as submitQuestRule,
  type NewQuestInput,
  type QuestActor,
  type QuestResult,
  type ReviewDecision,
  type ReviewResult,
} from '../domain/missions';
import type { GrimoireEntry } from '../domain/grimoire';
import { SEED_GRIMOIRE } from '../domain/grimoireSeed';
import { LEGACY_CLASS } from '../domain/classes';
import { MATERIAL_IDS } from '../domain/materials';
import { addLoot, ITEMS, STARTER_WALLET, type ItemId, type Loot, type Wallet } from '../domain/items';
import { CLASS_WEAPONS, canUpgrade, pendingWeaponRewards, type Rarity } from '../domain/weapons';
import { buyGear as buyGearRule, EMPTY_GEAR, equipGear as equipGearRule, gearMaterial, type GearId, type GearSet, type GearSlot } from '../domain/gear';
import { DEFAULT_REFINE, payRefine, refineLevel, validRefineTable, weaponMaterial, type RefineTable } from '../domain/refine';
import { canEnterDungeon, DEFAULT_DUNGEON, dungeonCost, validDungeonTable, type DungeonTable } from '../domain/dungeon';
import type { WeaponId } from '../domain/types';

import { ATTR_HUNT_RULES, ATTR_POINTS_PER_LEVEL, START_ATTR_POINTS, COMBAT_ATTRS, PDI_MILESTONE_POINTS, attrSpent, monthPoints, respecCost, sumAttrs, type CombatAttrs } from '../domain/attributes';
import { SKILL_MAX, legacySkillCost, skillCost } from '../domain/skills';

/** Quem subiu habilidade antes do custo em Fibonacci gastou pela tabela antiga. */
function legacySpent(levels: Record<string, number>): number {
  let n = 0;
  for (const lvl of Object.values(levels)) for (let l = 2; l <= lvl; l++) n += legacySkillCost(l);
  return n;
}
import { isUnlocked, powerById } from '../domain/powers';
import {
  LEGACY_MILESTONE_IDS,
  SEED_PDI_MILESTONES,
  SEED_PDI_PLANS,
  savePdi as savePdiRule,
  type PdiError,
  type PdiInput,
  type PdiMilestone,
  type PdiPlan,
} from '../domain/pdi';
import { levelFromXp, totalXp } from '../domain/progression';
import { GM_USER } from '../domain/seed';
import { grantXp } from '../domain/ledger';
import { isTicketQuest, ticketState, ticketXpValue } from '../domain/tickets';
import { applyGrtiEvent, grtiQuestId, type GrtiEvent } from '../domain/grtiEvents';

/** Progresso recreativo do herói: atributos distribuídos, níveis de habilidade e caça do dia. */
export type Progress = {
  allocated: Partial<CombatAttrs>;
  respecs: number;
  skillLevels: Record<string, number>;
  /** Pontos de habilidade ainda não gastos. */
  skillPoints: number;
  skillRespecs: number;
  /** Pontos de habilidade já gastos (T98): o respec devolve isto. Ausente = calcula pela tabela antiga. */
  skillSpent?: number;
  /** Barra de progresso para o próximo ponto (0–1). */
  skillProgress: number;
  huntDay: { date: string; points: number };
  /** T105: começou do zero (40 pontos livres, sem a base da classe). Ausente = herói de antes, ainda com a base. */
  attrV2?: boolean;
  /** Pontos de atributo ganhos jogando (caça e raid), a barra do próximo e quantos hoje. */
  attrBonus?: number;
  attrProgress?: number;
  attrDay?: { date: string; points: number };
};
export const EMPTY_PROGRESS: Progress = { allocated: {}, respecs: 0, skillLevels: {}, skillPoints: 0, skillRespecs: 0, skillProgress: 0, huntDay: { date: '', points: 0 }, attrV2: true };

/** Fechamento do mês lançado pelo Mestre: só o número de pontos (o motivo de faltas nunca é registrado). */
export type MonthGrant = { id: string; characterId: string; month: string; points: number; grantedBy: string; at: string; claimedAt?: string };

export function progressOf(progress: Record<string, Progress>, characterId: string): Progress {
  return progress[characterId] ?? EMPTY_PROGRESS;
}

/**
 * Pontos de atributo ganhos (T105): 40 do começo (quem começou do zero) + meses resgatados + 3 por marco de PDI
 * + 2 por nível do herói + os ganhos na caça e na raid. Cada ponto custa 1.
 */
type PointsState = { monthGrants: MonthGrant[]; pdiMilestones: PdiMilestone[]; ledger?: XpLedgerEntry[]; publicLevels?: Record<string, number>; progress?: Record<string, Progress> };

export function attrPointsEarned(st: PointsState, characterId: string): number {
  const months = st.monthGrants.filter((g) => g.characterId === characterId && g.claimedAt).reduce((n, g) => n + g.points, 0);
  // Passo do PDI marcado como feito pelo Game Master.
  const milestones = st.pdiMilestones.filter((m) => m.characterId === characterId && m.status === 'CONCLUIDO').length;
  const level = st.ledger ? heroLevel(st.ledger, st.publicLevels, characterId) : 1;
  const pr = st.progress ? progressOf(st.progress, characterId) : EMPTY_PROGRESS;
  return (pr.attrV2 ? START_ATTR_POINTS : 0) + (pr.attrBonus ?? 0) + months + milestones * PDI_MILESTONE_POINTS + (level - 1) * ATTR_POINTS_PER_LEVEL;
}

/** Pontos livres (nunca negativo). */
export function attrPointsFree(st: PointsState & { progress: Record<string, Progress> }, characterId: string): number {
  return Math.max(0, attrPointsEarned(st, characterId) - attrSpent(progressOf(st.progress, characterId).allocated));
}

import { PASS_SCORE, autoScore as examAutoScore, insigniaTier, type Attempt, type AttemptStatus, type Exam, type Telemetry } from '../domain/quiz';
import { SEED_EXAMS } from '../domain/examsSeed';

/** Todas as provas: banco inicial + criadas pelo Mestre. */
export function allExams(customExams: Exam[]): Exam[] {
  // Modo servidor: as provas (padrão e do Mestre) vêm do servidor, sem gabarito para o jogador.
  if (SERVER_MODE) return customExams;
  return [...SEED_EXAMS, ...customExams];
}

/** Pode fazer a prova? Precisa ter a insígnia do nível anterior e nenhuma tentativa pendente dela. */
export function canTakeExam(st: { customExams: Exam[]; examAttempts: Attempt[] }, characterId: string, exam: Exam): boolean {
  const exams = allExams(st.customExams);
  const tier = insigniaTier(st.examAttempts, exams, characterId, exam.track);
  const pending = st.examAttempts.some((a) => a.characterId === characterId && a.examId === exam.id && a.status === 'PENDING');
  const approved = st.examAttempts.some((a) => a.characterId === characterId && a.examId === exam.id && a.status === 'APPROVED');
  return !pending && !approved && exam.tier <= tier + 1;
}

/** Pacote do check-in mensal. */
export const CHECKIN_PACK = { pocao_vida: 3, pocao_mana: 3, elixir: 1 } as const;

/** Arsenal do herói: raridade de cada tipo de arma, missões cuja melhoria já foi usada e refino de cada arma (+0 a +5; opcional). */
export type Armory = { rarity: Partial<Record<WeaponId, Rarity>>; claimed: string[]; refine?: Partial<Record<WeaponId, number>> };
const EMPTY_ARMORY: Armory = { rarity: {}, claimed: [] };

export const STORAGE_KEY = 'ti-quest:state';
export const STORAGE_VERSION = 12;

export type Session = { role: UserRole; characterId: string | null };

export type NewCharacterInput = {
  employeeDisplayName: string;
  jobTitle: string;
  classId: ClassId;
  avatarId: string;
  title?: string;
  appearance?: Appearance;
  weapon?: WeaponId;
};

/** Registro recreativo de batalha (PvE). Não gera XP e não entra em avaliação. */
export type BattleRecord = {
  id: string;
  characterId: string;
  questId: string;
  result: 'WON' | 'LOST' | 'FLED';
  turns: number;
  practice: boolean;
  at: string;
};

export type CharacterPatch = Partial<Pick<Character, 'employeeDisplayName' | 'avatarId' | 'title' | 'appearance' | 'weapon'>>;

export type PdiResult = { ok: true } | { ok: false; error: PdiError };

type GameState = {
  session: Session;
  characters: Character[];
  quests: Quest[];
  ledger: XpLedgerEntry[];
  /** Checklist semanal do GM (visível só para a pessoa e o GM). */
  checklists: WeeklyChecklist[];
  /** P.O.P.s (fonte futura: GRTI). Somente leitura no MVP. */
  grimoire: GrimoireEntry[];
  /** Histórico recreativo das batalhas (separado do ledger de XP). */
  battles: BattleRecord[];
  /** Moedas e itens de cada herói (recreativo). */
  wallets: Record<string, Wallet>;
  /** Recompensa diária do monstro de cada chamado: chave `herói:chamado` → data (AAAA-MM-DD). */
  rewardDays: Record<string, string>;
  /** Arsenal de cada herói (raridade das armas). */
  armory: Record<string, Armory>;
  /** Equipamentos de cada herói (elmo, armadura, amuleto, anel). Sem versão nova: falta = vazio. */
  gear: Record<string, GearSet>;
  /** Atributos, habilidades e caça de cada herói. */
  progress: Record<string, Progress>;
  /** Meses fechados pelo Mestre. */
  monthGrants: MonthGrant[];
  /** Provas criadas pelo Mestre (além do banco inicial). */
  customExams: Exam[];
  /** Provas enviadas, com respostas e telemetria, aguardando ou já validadas. */
  examAttempts: Attempt[];
  /** Ids de eventos do GRTI já aplicados (webhook idempotente). */
  grtiProcessed: string[];
  /** Modo servidor (T91): nível público de cada herói (o XP dos outros não vem para o navegador). */
  publicLevels?: Record<string, number>;
  /** PDI de cada pessoa: a meta e os passos. Editado só pelo GM. */
  pdiPlans: PdiPlan[];
  pdiMilestones: PdiMilestone[];
  /** Tabela do refino do Ferreiro (preço e benefício de cada nível). Ajustada pelo Mestre; no servidor vem de tiquest.settings. */
  refineTable: RefineTable;
  /** Quem mudou a tabela por último e quando (falta = tabela inicial). */
  refineMeta?: { by: string; at: string };
  /** Níveis da Masmorra (força dos monstros e recompensa de cada um). Ajustados pelo Mestre; no servidor vêm de tiquest.settings. */
  dungeonTable: DungeonTable;
  dungeonMeta?: { by: string; at: string };

  loginAsPlayer: (characterId: string) => void;
  loginAsGameMaster: () => void;
  logout: () => void;

  createCharacter: (input: NewCharacterInput) => Character;
  /** Jogador edita apenas aparência/nome exibido. Classe é atribuída pelo GM. */
  updateCharacter: (id: string, patch: CharacterPatch) => void;
  /** Somente GM. Trocar a classe devolve os pontos da árvore de skills (a árvore é outra). */
  assignClass: (id: string, classId: ClassId) => void;

  recordBattle: (record: Omit<BattleRecord, 'id' | 'at'>) => void;
  /** Soma moedas e itens à bolsa e desconta os itens usados. */
  settleLoot: (characterId: string, loot: Loot, used: Partial<Record<ItemId, number>>) => void;
  /** Compra na Botica. Devolve false se faltar moeda. */
  buyItem: (characterId: string, itemId: ItemId, qty?: number) => boolean;
  /** Marca a recompensa diária do monstro de um chamado. Devolve false se já foi coletada hoje. */
  claimDailyReward: (characterId: string, questId: string, day: string) => boolean;
  /** GM: fecha o mês para cada herói informando só as faltas injustificadas. Não altera meses já resgatados. */
  closeMonth: (month: string, entries: { characterId: string; absences: number }[]) => number;
  /** Jogador confirma o check-in do mês: recebe os pontos e o pacote de consumíveis. */
  claimMonth: (characterId: string, grantId: string) => boolean;
  /** Distribui pontos livres nos atributos. */
  allocateAttrs: (characterId: string, delta: Partial<CombatAttrs>) => boolean;
  /** Redistribui os atributos pagando moedas no Ferreiro. */
  respecAttrs: (characterId: string) => boolean;
  /** Sobe uma habilidade de nível gastando pontos de habilidade. */
  upgradeSkill: (characterId: string, powerId: string) => boolean;
  /** Zera os níveis de habilidade (devolve os pontos) pagando moedas. */
  respecSkills: (characterId: string) => boolean;
  /** Soma os pontos de habilidade ganhos na caça (o limite diário já vem aplicado pelo motor). */
  addHuntPoints: (characterId: string, points: number, progress: number, day: string, attrPoints?: number, attrProgress?: number) => void;
  /** T105: herói de antes começa do zero (uma vez, grátis): some a base da classe e ficam 40 pontos + os ganhos para distribuir. */
  startAttrsFromZero: (characterId: string) => boolean;
  /** Envia uma prova (nota automática ≥ 70%) para validação do Mestre. */
  submitExam: (characterId: string, examId: string, answers: (number | string | null)[], telemetry: Telemetry) => Attempt | null;
  /** GM: aprova, reprova ou pede para refazer. */
  reviewExam: (attemptId: string, status: Exclude<AttemptStatus, 'PENDING'>, note?: string) => boolean;
  /** GM: cria uma prova nova. */
  addExam: (exam: Omit<Exam, 'id' | 'custom'>) => Exam | null;
  /** Derrotou o monstro de um chamado FECHADO: coleta o XP do chamado (uma vez). Devolve o XP ou 0. */
  claimTicketXp: (characterId: string, questId: string) => number;
  /** Evento do GRTI (webhook → Realtime; no protótipo, o simulador do Mestre). Idempotente. Devolve a missão criada/alterada. */
  receiveGrtiEvent: (event: GrtiEvent) => string | null;
  /** Usa a melhoria de uma missão aprovada numa arma da classe. Devolve false se não puder. */
  applyWeaponReward: (characterId: string, questId: string, weaponId: WeaponId) => boolean;
  /** Só no modo de teste: troca a raridade de uma arma da classe (para ver os modelos Raro e Épico). */
  setWeaponRarityTest: (characterId: string, weaponId: WeaponId, rarity: Rarity) => boolean;
  /** Compra um equipamento no Ferreiro com moedas (e já equipa se o espaço estiver vazio). */
  buyGear: (characterId: string, gearId: GearId) => boolean;
  /** Equipa uma peça que o herói tem, ou esvazia o espaço (null). */
  equipGear: (characterId: string, slot: GearSlot, gearId: GearId | null) => boolean;
  /** Refina uma peça que o herói tem (+1), pagando o material dela e moedas. Devolve o erro, ou null se deu certo. */
  refineGear: (characterId: string, gearId: GearId) => string | null;
  /** Refina uma arma da classe (+1) com Lingote de Silício e moedas. Devolve o erro, ou null se deu certo. */
  refineWeapon: (characterId: string, weaponId: WeaponId) => string | null;
  /** Somente GM: grava a tabela do refino (preço e benefício). Devolve o erro, ou null se gravou. */
  setRefineTable: (table: RefineTable) => string | null;
  /** Somente GM: grava os níveis da Masmorra. Devolve o erro, ou null se gravou. */
  setDungeonTable: (table: DungeonTable) => string | null;
  /** Paga a entrada de um nível da Masmorra. Devolve o erro (nível trancado, moedas faltando), ou null se pagou. */
  payDungeonEntry: (characterId: string, depth: number) => string | null;

  /** Somente o próprio jogador aprende skills na sua árvore. */
  learnSkill: (characterId: string, nodeId: string) => LearnResult;
  /** Somente GM: zera a árvore e devolve todos os pontos. */
  resetSkills: (characterId: string) => void;

  /** Jogador atribuído aceita a missão. */
  startQuest: (questId: string) => QuestResult;
  /** Jogador atribuído registra a entrega e envia para validação. */
  submitQuest: (questId: string, evidence: string) => QuestResult;
  /** Somente GM: aprova (XP pelo ledger, uma vez), pede ajustes ou rejeita. */
  reviewQuest: (questId: string, decision: ReviewDecision, reason: string) => ReviewResult;
  /** Somente GM. */
  cancelQuest: (questId: string, reason: string) => QuestResult;
  /** Somente GM: cadastra e atribui. */
  createQuest: (input: NewQuestInput) => QuestResult;

  /** Somente GM: rascunho do checklist da semana. */
  saveChecklist: (characterId: string, weekStart: string, scores: ChecklistScore[], summary: string) => ChecklistResult;
  /** Somente GM: valida e trava o checklist da semana. */
  validateChecklist: (characterId: string, weekStart: string, scores: ChecklistScore[], summary: string) => ChecklistResult;

  /** Somente GM: grava o PDI inteiro de uma pessoa (meta e passos com o andamento). */
  savePdi: (input: PdiInput) => PdiResult;

  resetDemo: () => void;
};

// No modo servidor (T91) o jogo começa vazio: tudo vem do servidor depois do login (nada de dados de demonstração).
const initialData = () => ({
  session: { role: 'PLAYER' as UserRole, characterId: null },
  characters: SERVER_MODE ? [] : structuredClone(SEED_CHARACTERS),
  quests: SERVER_MODE ? [] : structuredClone(SEED_QUESTS),
  ledger: SERVER_MODE ? [] : buildSeedLedger(),
  checklists: SERVER_MODE ? [] : structuredClone(SEED_CHECKLISTS),
  grimoire: structuredClone(SEED_GRIMOIRE),
  battles: [] as BattleRecord[],
  wallets: {} as Record<string, Wallet>,
  rewardDays: {} as Record<string, string>,
  armory: {} as Record<string, Armory>,
  gear: {} as Record<string, GearSet>,
  progress: {} as Record<string, Progress>,
  monthGrants: [] as MonthGrant[],
  customExams: [] as Exam[],
  examAttempts: [] as Attempt[],
  grtiProcessed: [] as string[],
  pdiPlans: SERVER_MODE ? [] : structuredClone(SEED_PDI_PLANS),
  pdiMilestones: SERVER_MODE ? [] : structuredClone(SEED_PDI_MILESTONES),
  refineTable: structuredClone(DEFAULT_REFINE),
  refineMeta: undefined as { by: string; at: string } | undefined,
  dungeonTable: structuredClone(DEFAULT_DUNGEON),
  dungeonMeta: undefined as { by: string; at: string } | undefined,
});

/** Início da integração por webhook (T47): o jogo começa "daqui pra frente". No servidor vem de tiquest.settings. */
export const GRTI_GO_LIVE_AT = '2026-11-29T00:00:00-03:00';

export function armoryOf(armory: Record<string, Armory>, characterId: string): Armory {
  return armory[characterId] ?? EMPTY_ARMORY;
}

/** Equipamentos do herói (vazio se ainda não comprou nada ou se o dado salvo é de antes desta versão). */
export function gearOf(gear: Record<string, GearSet> | undefined, characterId: string): GearSet {
  return gear?.[characterId] ?? EMPTY_GEAR;
}

/** Bolsa do herói (cria a bolsa inicial se ainda não existir). */
/** Quem está agindo, segundo a sessão. Guarda de UI: localStorage não é autorização real (seção 14.5). */
function actorOf(session: Session): QuestActor | null {
  if (session.role === 'GAME_MASTER') return { role: 'GAME_MASTER', userId: GM_USER.id };
  return session.characterId ? { role: 'PLAYER', characterId: session.characterId } : null;
}

function nextQuestId(quests: Quest[]): string {
  const ids = new Set(quests.map((q) => q.id));
  let n = quests.length + 1;
  while (ids.has(`q_${String(n).padStart(3, '0')}`)) n++;
  return `q_${String(n).padStart(3, '0')}`;
}

/** Aplica uma regra de missão em nome de quem está na sessão e grava o resultado. */
function runQuest(questId: string, rule: (quest: Quest, actor: QuestActor) => QuestResult): QuestResult {
  const { session, quests } = useGame.getState();
  const actor = actorOf(session);
  if (!actor) return { ok: false, error: 'not_allowed' };
  const quest = quests.find((q) => q.id === questId);
  if (!quest) return { ok: false, error: 'not_found' };
  const result = rule(quest, actor);
  if (result.ok) useGame.setState((s) => ({ quests: s.quests.map((q) => (q.id === questId ? result.quest : q)) }));
  return result;
}

function runChecklist(rule: typeof saveChecklistRule, input: Parameters<typeof saveChecklistRule>[1]): ChecklistResult {
  const st = useGame.getState();
  const actor = actorOf(st.session);
  if (!actor) return { ok: false, error: 'gm_only' };
  const result = rule(st.checklists, input, actor, Date.now());
  if (result.ok) useGame.setState({ checklists: result.checklists });
  return result;
}

/**
 * Modo de teste: ligado só na versão de teste (build com VITE_MODO_TESTE=1). Todo herói tem 9.999 moedas
 * e o Ferreiro deixa trocar a raridade das armas, para ver todos os itens. No jogo normal fica desligado.
 */
export const TEST_MODE = import.meta.env.VITE_MODO_TESTE === '1';
export const TEST_GOLD = 9999;

export function walletOf(wallets: Record<string, Wallet>, characterId: string): Wallet {
  const w = wallets[characterId] ?? structuredClone(STARTER_WALLET);
  return TEST_MODE && w.gold < TEST_GOLD ? { ...w, gold: TEST_GOLD } : w;
}

function slug(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...initialData(),

      loginAsPlayer: (characterId) => set({ session: { role: 'PLAYER', characterId } }),
      loginAsGameMaster: () => set({ session: { role: 'GAME_MASTER', characterId: null } }),
      logout: () => set({ session: { role: 'PLAYER', characterId: null } }),

      createCharacter: (input) => {
        const name = input.employeeDisplayName.trim();
        if (!name) throw new Error('Nome obrigatório');
        const base = `char_${slug(name) || 'novo'}`;
        const ids = new Set(get().characters.map((c) => c.id));
        let id = base;
        for (let i = 2; ids.has(id); i++) id = `${base}_${i}`;
        const character: Character = {
          id,
          employeeDisplayName: name,
          jobTitle: input.jobTitle.trim() || 'Colaborador de TI',
          classId: input.classId,
          avatarId: input.avatarId,
          appearance: normalizeAppearance(input.appearance ?? CLASS_LOOK[input.classId]),
          weapon: input.weapon && CLASS_WEAPONS[input.classId].includes(input.weapon) ? input.weapon : CLASS_WEAPONS[input.classId][0],
          title: input.title?.trim() || undefined,
          isActive: true,
          skillPoints: 1,
          unlockedSkills: {},
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ characters: [...s.characters, character] }));
        return character;
      },

      updateCharacter: (id, patch) =>
        set((s) => ({
          characters: s.characters.map((c) =>
            c.id === id
              ? {
                  ...c,
                  ...(patch.employeeDisplayName !== undefined && patch.employeeDisplayName.trim()
                    ? { employeeDisplayName: patch.employeeDisplayName.trim() }
                    : {}),
                  ...(patch.avatarId ? { avatarId: patch.avatarId } : {}),
                  ...(patch.appearance ? { appearance: normalizeAppearance(patch.appearance) } : {}),
                  ...(patch.weapon && CLASS_WEAPONS[c.classId].includes(patch.weapon) ? { weapon: patch.weapon } : {}),
                  ...(patch.title !== undefined ? { title: patch.title.trim() || undefined } : {}),
                }
              : c,
          ),
        })),

      assignClass: (id, classId) => {
        if (get().session.role !== 'GAME_MASTER') return;
        set((s) => ({
          characters: s.characters.map((c) => (c.id === id && c.classId !== classId ? { ...c, classId, unlockedSkills: {} } : c)),
        }));
      },

      learnSkill: (characterId, nodeId) => {
        const { session, characters, ledger } = get();
        const character = characters.find((c) => c.id === characterId);
        // Guarda de UI: localStorage não é autorização real (seção 14.5).
        if (!character || session.role !== 'PLAYER' || session.characterId !== characterId) {
          return { ok: false, blockers: [{ kind: 'not_allowed' }] };
        }
        const result = learnSkillRule(character, nodeId, levelFromXp(totalXp(ledger, characterId)));
        if (result.ok) {
          set((s) => ({ characters: s.characters.map((c) => (c.id === characterId ? { ...c, unlockedSkills: result.unlockedSkills } : c)) }));
        }
        return result;
      },

      resetSkills: (characterId) => {
        if (get().session.role !== 'GAME_MASTER') return;
        set((s) => ({ characters: s.characters.map((c) => (c.id === characterId ? { ...c, unlockedSkills: {} } : c)) }));
      },

      startQuest: (questId) => runQuest(questId, (q, actor) => startQuestRule(q, actor, Date.now())),
      submitQuest: (questId, evidence) => runQuest(questId, (q, actor) => submitQuestRule(q, actor, evidence, Date.now())),
      cancelQuest: (questId, reason) => runQuest(questId, (q, actor) => cancelQuestRule(q, actor, reason, Date.now())),

      reviewQuest: (questId, decision, reason) => {
        const { session, quests, ledger } = get();
        const actor = actorOf(session);
        if (!actor) return { ok: false, error: 'not_allowed' };
        const quest = quests.find((q) => q.id === questId);
        if (!quest) return { ok: false, error: 'not_found' };
        const result = reviewQuestRule(quest, ledger, actor, decision, reason, Date.now());
        if (result.ok) set((s) => ({ quests: s.quests.map((q) => (q.id === questId ? result.quest : q)), ledger: result.ledger }));
        return result;
      },

      createQuest: (input) => {
        const { session, quests } = get();
        const actor = actorOf(session);
        if (!actor) return { ok: false, error: 'not_allowed' };
        const result = createQuestRule(input, actor, nextQuestId(quests), Date.now());
        if (result.ok) set((s) => ({ quests: [...s.quests, result.quest] }));
        return result;
      },

      saveChecklist: (characterId, weekStart, scores, summary) => runChecklist(saveChecklistRule, { characterId, weekStart, scores, summary }),
      validateChecklist: (characterId, weekStart, scores, summary) => runChecklist(validateChecklistRule, { characterId, weekStart, scores, summary }),

      savePdi: (input) => {
        const st = get();
        if (st.session.role !== 'GAME_MASTER') return { ok: false, error: 'gm_only' };
        const ids = new Set(st.pdiMilestones.map((m) => m.id));
        const base = `pdi_${input.characterId.replace(/^char_/, '')}`;
        let n = 1;
        const newId = () => {
          while (ids.has(`${base}_${n}`)) n++;
          ids.add(`${base}_${n}`);
          return `${base}_${n}`;
        };
        const r = savePdiRule({ plans: st.pdiPlans, milestones: st.pdiMilestones }, input, newId);
        if (!r.ok) return r;
        // Passo removido: a missão ligada continua, só perde a ligação.
        const removed = new Set(r.removed);
        set((s) => ({
          pdiPlans: r.plans,
          pdiMilestones: r.milestones,
          quests: removed.size === 0 ? s.quests : s.quests.map((q) => {
            if (!q.linkedPdiMilestoneId || !removed.has(q.linkedPdiMilestoneId)) return q;
            const { linkedPdiMilestoneId: _drop, ...rest } = q;
            void _drop;
            return rest;
          }),
        }));
        return { ok: true };
      },

      recordBattle: (record) =>
        set((s) => ({
          battles: [...s.battles, { ...record, id: `bat_${Date.now().toString(36)}_${s.battles.length}`, at: new Date().toISOString() }].slice(-200),
        })),

      settleLoot: (characterId, loot, used) =>
        set((s) => {
          const w = walletOf(s.wallets, characterId);
          const after = addLoot({ gold: w.gold, items: { ...w.items } }, loot);
          const items = { ...w.items };
          for (const k of Object.keys(ITEMS) as ItemId[]) items[k] = Math.max(0, (after.items[k] ?? 0) - (used[k] ?? 0));
          for (const k of MATERIAL_IDS) if (after.items[k]) items[k] = after.items[k];
          return { wallets: { ...s.wallets, [characterId]: { gold: after.gold, items } } };
        }),

      buyItem: (characterId, itemId, qty = 1) => {
        const w = walletOf(get().wallets, characterId);
        const cost = ITEMS[itemId].price * qty;
        if (qty <= 0 || w.gold < cost) return false;
        set((s) => ({ wallets: { ...s.wallets, [characterId]: { gold: w.gold - cost, items: { ...w.items, [itemId]: w.items[itemId] + qty } } } }));
        return true;
      },

      claimDailyReward: (characterId, questId, day) => {
        const key = `${characterId}:${questId}`;
        if (get().rewardDays[key] === day) return false;
        set((s) => ({ rewardDays: { ...s.rewardDays, [key]: day } }));
        return true;
      },

      claimTicketXp: (characterId, questId) => {
        const st = get();
        const q = st.quests.find((x) => x.id === questId);
        if (!q || ticketState(q, st.ledger, characterId) !== 'pronto') return 0;
        const amount = ticketXpValue(q);
        const res = grantXp(st.ledger, {
          characterId,
          sourceType: 'QUEST',
          sourceId: q.id,
          amount,
          reason: `Monstro do chamado derrotado: ${q.title}${q.points !== undefined ? ` (${q.points} pts)` : ''}`,
          // O chamado já foi validado ao ser fechado (GRTI); a luta só coleta o XP.
          approvedBy: q.source === 'INTEGRATION' ? 'grti' : GM_USER.id,
        });
        if (!res.ok) return 0;
        set({ ledger: res.ledger });
        return amount;
      },

      applyWeaponReward: (characterId, questId, weaponId) => {
        const st = get();
        const c = st.characters.find((x) => x.id === characterId);
        if (!c || !CLASS_WEAPONS[c.classId].includes(weaponId)) return false;
        const arm = armoryOf(st.armory, characterId);
        const reward = pendingWeaponRewards(st.quests, characterId, arm.claimed).find((x) => x.questId === questId);
        if (!reward || !canUpgrade(arm.rarity[weaponId] ?? 'comum', reward.tier)) return false;
        set((s) => ({
          armory: { ...s.armory, [characterId]: { rarity: { ...arm.rarity, [weaponId]: reward.tier }, claimed: [...arm.claimed, questId] } },
        }));
        return true;
      },

      setWeaponRarityTest: (characterId, weaponId, rarity) => {
        const c = get().characters.find((x) => x.id === characterId);
        if (!TEST_MODE || !c || !CLASS_WEAPONS[c.classId].includes(weaponId)) return false;
        const arm = armoryOf(get().armory, characterId);
        set((s) => ({ armory: { ...s.armory, [characterId]: { ...arm, rarity: { ...arm.rarity, [weaponId]: rarity } } } }));
        return true;
      },

      buyGear: (characterId, gearId) => {
        const st = get();
        const w = walletOf(st.wallets, characterId);
        const bought = buyGearRule(gearOf(st.gear, characterId), w.gold, gearId);
        if (!bought) return false;
        // Comprar só põe na mochila: vestir é no Inventário
        set((s) => ({
          gear: { ...s.gear, [characterId]: bought.set },
          wallets: { ...s.wallets, [characterId]: { ...w, gold: w.gold - bought.cost } },
        }));
        return true;
      },

      equipGear: (characterId, slot, gearId) => {
        const next = equipGearRule(gearOf(get().gear, characterId), slot, gearId);
        if (!next) return false;
        set((s) => ({ gear: { ...s.gear, [characterId]: next } }));
        return true;
      },

      refineGear: (characterId, gearId) => {
        const st = get();
        const set0 = gearOf(st.gear, characterId);
        if (!set0.owned.includes(gearId)) return 'Essa peça não está na sua mochila.';
        const r = payRefine(st.refineTable, walletOf(st.wallets, characterId), gearMaterial(gearId), refineLevel(set0.refine, gearId));
        if (!r.ok) return r.error;
        set((s) => ({
          gear: { ...s.gear, [characterId]: { ...set0, refine: { ...set0.refine, [gearId]: r.level } } },
          wallets: { ...s.wallets, [characterId]: { ...walletOf(s.wallets, characterId), ...(r.wallet as Wallet) } },
        }));
        return null;
      },

      refineWeapon: (characterId, weaponId) => {
        const st = get();
        const c = st.characters.find((x) => x.id === characterId);
        if (!c || !CLASS_WEAPONS[c.classId].includes(weaponId)) return 'Essa arma não é da sua classe.';
        const arm = armoryOf(st.armory, characterId);
        const r = payRefine(st.refineTable, walletOf(st.wallets, characterId), weaponMaterial(), refineLevel(arm.refine, weaponId));
        if (!r.ok) return r.error;
        set((s) => ({
          armory: { ...s.armory, [characterId]: { ...arm, refine: { ...arm.refine, [weaponId]: r.level } } },
          wallets: { ...s.wallets, [characterId]: { ...walletOf(s.wallets, characterId), ...(r.wallet as Wallet) } },
        }));
        return null;
      },

      setRefineTable: (table) => {
        if (get().session.role !== 'GAME_MASTER') return 'Só o Mestre ajusta o refino.';
        const ok = validRefineTable(table);
        if (!ok) return 'Tabela inválida.';
        set({ refineTable: ok, refineMeta: { by: GM_USER.displayName, at: new Date().toISOString() } });
        return null;
      },

      payDungeonEntry: (characterId, depth) => {
        const st = get();
        if (!canEnterDungeon(st.dungeonTable, depth, heroLevel(st.ledger, st.publicLevels, characterId))) return 'Este nível ainda está trancado para o seu herói.';
        const cost = dungeonCost(st.dungeonTable, depth);
        const w = walletOf(st.wallets, characterId);
        if (w.gold < cost) return `Faltam ${cost - w.gold} moedas para entrar.`;
        if (cost > 0) set((s) => ({ wallets: { ...s.wallets, [characterId]: { ...w, gold: w.gold - cost } } }));
        return null;
      },

      setDungeonTable: (table) => {
        if (get().session.role !== 'GAME_MASTER') return 'Só o Mestre ajusta a Masmorra.';
        const ok = validDungeonTable(table);
        if (!ok) return 'Tabela inválida.';
        set({ dungeonTable: ok, dungeonMeta: { by: GM_USER.displayName, at: new Date().toISOString() } });
        return null;
      },

      closeMonth: (month, entries) => {
        if (get().session.role !== 'GAME_MASTER' || !/^\d{4}-\d{2}$/.test(month)) return 0;
        let n = 0;
        set((s) => {
          const grants = [...s.monthGrants];
          for (const e of entries) {
            const i = grants.findIndex((g) => g.characterId === e.characterId && g.month === month);
            if (i >= 0 && grants[i]!.claimedAt) continue;
            const g: MonthGrant = { id: `mg_${month}_${e.characterId}`, characterId: e.characterId, month, points: monthPoints(e.absences), grantedBy: GM_USER.id, at: new Date().toISOString() };
            if (i >= 0) grants[i] = g;
            else grants.push(g);
            n++;
          }
          return { monthGrants: grants };
        });
        return n;
      },

      claimMonth: (characterId, grantId) => {
        const g = get().monthGrants.find((x) => x.id === grantId && x.characterId === characterId);
        if (!g || g.claimedAt) return false;
        set((s) => {
          const w = walletOf(s.wallets, characterId);
          const items = { ...w.items };
          for (const [k, v] of Object.entries(CHECKIN_PACK) as [ItemId, number][]) items[k] += v;
          return {
            monthGrants: s.monthGrants.map((x) => (x.id === grantId ? { ...x, claimedAt: new Date().toISOString() } : x)),
            wallets: { ...s.wallets, [characterId]: { gold: w.gold, items } },
          };
        });
        return true;
      },

      allocateAttrs: (characterId, delta) => {
        const st = get();
        const pr = progressOf(st.progress, characterId);
        const add = COMBAT_ATTRS.reduce((n, k) => n + Math.max(0, Math.floor(delta[k] ?? 0)), 0);
        const cost = add;
        if (add <= 0 || COMBAT_ATTRS.some((k) => (delta[k] ?? 0) < 0) || attrPointsFree(st, characterId) < cost) return false;
        const allocated = { ...pr.allocated };
        for (const k of COMBAT_ATTRS) allocated[k] = (allocated[k] ?? 0) + Math.floor(delta[k] ?? 0);
        set((s) => ({ progress: { ...s.progress, [characterId]: { ...pr, allocated } } }));
        return true;
      },

      respecAttrs: (characterId) => {
        const st = get();
        const pr = progressOf(st.progress, characterId);
        const w = walletOf(st.wallets, characterId);
        const cost = respecCost(pr.respecs);
        if (sumAttrs(pr.allocated) === 0 || w.gold < cost) return false;
        set((s) => ({
          progress: { ...s.progress, [characterId]: { ...pr, allocated: {}, respecs: pr.respecs + 1 } },
          wallets: { ...s.wallets, [characterId]: { ...w, gold: w.gold - cost } },
        }));
        return true;
      },

      upgradeSkill: (characterId, powerId) => {
        const st = get();
        const c = st.characters.find((x) => x.id === characterId);
        const p = powerById(powerId);
        if (!c || !p || p.classId !== c.classId || !isUnlocked(p, levelFromXp(totalXp(st.ledger, characterId)))) return false;
        const pr = progressOf(st.progress, characterId);
        const cur = pr.skillLevels[powerId] ?? 1;
        const cost = skillCost(cur + 1);
        if (cur >= SKILL_MAX || pr.skillPoints < cost) return false;
        const spent = (pr.skillSpent ?? legacySpent(pr.skillLevels)) + cost;
        set((s) => ({ progress: { ...s.progress, [characterId]: { ...pr, skillSpent: spent, skillPoints: pr.skillPoints - cost, skillLevels: { ...pr.skillLevels, [powerId]: cur + 1 } } } }));
        return true;
      },

      respecSkills: (characterId) => {
        const st = get();
        const pr = progressOf(st.progress, characterId);
        const w = walletOf(st.wallets, characterId);
        const cost = respecCost(pr.skillRespecs);
        const refund = pr.skillSpent ?? legacySpent(pr.skillLevels);
        if (refund === 0 || w.gold < cost) return false;
        set((s) => ({
          progress: { ...s.progress, [characterId]: { ...pr, skillLevels: {}, skillSpent: 0, skillPoints: pr.skillPoints + refund, skillRespecs: pr.skillRespecs + 1 } },
          wallets: { ...s.wallets, [characterId]: { ...w, gold: w.gold - cost } },
        }));
        return true;
      },

      addHuntPoints: (characterId, points, progress, day, attrPoints = 0, attrProgress) =>
        set((s) => {
          const pr = progressOf(s.progress, characterId);
          const today = pr.huntDay.date === day ? pr.huntDay.points : 0;
          const attrToday = pr.attrDay?.date === day ? pr.attrDay.points : 0;
          const attr = Math.max(0, Math.min(attrPoints, ATTR_HUNT_RULES.dailyCap - attrToday));
          return {
            progress: {
              ...s.progress,
              [characterId]: {
                ...pr, skillPoints: pr.skillPoints + points, skillProgress: progress, huntDay: { date: day, points: today + points },
                attrBonus: (pr.attrBonus ?? 0) + attr, attrProgress: attrProgress ?? pr.attrProgress ?? 0, attrDay: { date: day, points: attrToday + attr },
              },
            },
          };
        }),

      startAttrsFromZero: (characterId) => {
        const pr = progressOf(get().progress, characterId);
        if (pr.attrV2) return false;
        set((s) => ({ progress: { ...s.progress, [characterId]: { ...pr, allocated: {}, attrV2: true } } }));
        return true;
      },

      submitExam: (characterId, examId, answers, telemetry) => {
        const st = get();
        const exam = allExams(st.customExams).find((e) => e.id === examId);
        if (!exam || !canTakeExam(st, characterId, exam)) return null;
        const score = examAutoScore(exam, answers);
        if (score < PASS_SCORE) return null;
        const attempt: Attempt = {
          id: `ex_${Date.now().toString(36)}_${st.examAttempts.length}`, characterId, examId, answers, autoScore: score,
          status: 'PENDING', telemetry, at: new Date().toISOString(),
        };
        set((s) => ({ examAttempts: [...s.examAttempts, attempt] }));
        return attempt;
      },

      reviewExam: (attemptId, status, note) => {
        if (get().session.role !== 'GAME_MASTER') return false;
        const a = get().examAttempts.find((x) => x.id === attemptId);
        if (!a || a.status !== 'PENDING') return false;
        set((s) => ({ examAttempts: s.examAttempts.map((x) => (x.id === attemptId ? { ...x, status, note: note?.trim() || undefined, reviewedAt: new Date().toISOString() } : x)) }));
        return true;
      },

      addExam: (input) => {
        if (get().session.role !== 'GAME_MASTER' || !input.title.trim() || input.questions.length === 0) return null;
        const exam: Exam = { ...input, title: input.title.trim(), id: `custom_${Date.now().toString(36)}`, custom: true };
        set((s) => ({ customExams: [...s.customExams, exam] }));
        return exam;
      },

      receiveGrtiEvent: (event) => {
        const st = get();
        if (st.grtiProcessed.includes(event.event_id)) return null;
        const userToCharacter: Record<string, string> = {};
        for (const c of st.characters) {
          userToCharacter[`sim:${c.id}`] = c.id;
          if (c.grtiUserId) userToCharacter[c.grtiUserId] = c.id;
        }
        const next = applyGrtiEvent({ quests: st.quests, ledger: st.ledger, processed: st.grtiProcessed }, event, { userToCharacter, goLiveAt: GRTI_GO_LIVE_AT });
        set({ quests: next.quests, grtiProcessed: next.processed.slice(-500) });
        const qid = grtiQuestId(event.payload.ticket_id);
        return next.quests !== st.quests && next.quests.some((q) => q.id === qid) ? qid : null;
      },

      resetDemo: () => set(initialData()),
    }),
    {
      name: SERVER_MODE ? `${STORAGE_KEY}:servidor` : STORAGE_KEY,
      version: STORAGE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        session: s.session, characters: s.characters, quests: s.quests, ledger: s.ledger, grimoire: s.grimoire,
        battles: s.battles, wallets: s.wallets, rewardDays: s.rewardDays, armory: s.armory, gear: s.gear,
        progress: s.progress, monthGrants: s.monthGrants, customExams: s.customExams, examAttempts: s.examAttempts,
        grtiProcessed: s.grtiProcessed, checklists: s.checklists,
        pdiPlans: s.pdiPlans, pdiMilestones: s.pdiMilestones, refineTable: s.refineTable, refineMeta: s.refineMeta, dungeonTable: s.dungeonTable, dungeonMeta: s.dungeonMeta,
      }),
      // Migrações em cadeia: v4/v5 → v6 (classes novas, bolsas; batalhas por turno descartadas) → … → v9.
      migrate: (persisted, version) => {
        let st = persisted as Record<string, unknown>;
        let v = version;
        if (v === 4 || v === 5) {
          const p = st as Partial<GameState>;
          st = { ...p, characters: (p.characters ?? []).map((c) => ({ ...c, classId: LEGACY_CLASS[c.classId as string] ?? c.classId })), battles: [], wallets: {}, rewardDays: {} };
          v = 6;
        }
        // v6 → v7: arsenal.
        if (v === 6) { st = { ...st, armory: {} }; v = 7; }
        // v7 → v8: progresso (atributos, habilidades, caça), meses e provas.
        if (v === 7) { st = { ...st, progress: {}, monthGrants: [], customExams: [], examAttempts: [] }; v = 8; }
        // v8 → v9: chamados com pontuação; o XP de chamado passa a ser coletado ao derrotar o monstro (T45).
        if (v === 8) {
          const seedTickets = new Map(SEED_QUESTS.filter(isTicketQuest).map((q) => [q.id, q]));
          const quests = (st.quests as Quest[] | undefined) ?? [];
          const known = new Set(quests.map((q) => q.id));
          st = {
            ...st,
            quests: [...quests.map((q) => seedTickets.get(q.id) ?? q), ...[...seedTickets.values()].filter((q) => !known.has(q.id))],
            ledger: ((st.ledger as XpLedgerEntry[] | undefined) ?? []).filter((e) => !(e.sourceType === 'QUEST' && seedTickets.has(e.sourceId) && e.approvedBy !== 'grti' && !e.reason.startsWith('Monstro do chamado'))),
          };
          v = 9;
        }
        // v9 → v10: eventos do GRTI já recebidos (idempotência do webhook).
        if (v === 9) { st = { ...st, grtiProcessed: [] }; v = 10; }
        // v10 → v11: missões com entrega e validação, checklist semanal e árvore de skills por classe.
        // Missões novas da seed (ligadas ao PDI) entram; nó da árvore de outra classe sai e devolve o ponto.
        if (v === 10) {
          const seedById = new Map(SEED_QUESTS.map((q) => [q.id, q]));
          const quests = (st.quests as Quest[] | undefined) ?? [];
          const known = new Set(quests.map((q) => q.id));
          st = {
            ...st,
            characters: ((st.characters as Character[] | undefined) ?? []).map((c) => ({
              ...c,
              unlockedSkills: Object.fromEntries(Object.entries(c.unlockedSkills ?? {}).filter(([id]) => skillById(id)?.classId === c.classId)),
            })),
            quests: [
              ...quests.map((q) => (seedById.has(q.id) && !q.history ? { ...seedById.get(q.id)!, status: q.status } : q)),
              ...SEED_QUESTS.filter((q) => !known.has(q.id)),
            ],
            checklists: Array.isArray(st.checklists) ? st.checklists : structuredClone(SEED_CHECKLISTS),
          };
          v = 11;
        }
        // v11 → v12: o PDI sai do código e vira dado do jogo (meta e passos editados pelo GM).
        // O rascunho 30/60/90 do Danilo vira os 6 passos mensais; missões ligadas seguem o passo equivalente.
        if (v === 11) {
          const seedById = new Map(SEED_QUESTS.map((q) => [q.id, q]));
          st = {
            ...st,
            pdiPlans: structuredClone(SEED_PDI_PLANS),
            pdiMilestones: structuredClone(SEED_PDI_MILESTONES),
            quests: ((st.quests as Quest[] | undefined) ?? []).map((q) => {
              const fresh = seedById.get(q.id);
              if (fresh && !q.history) return { ...fresh, status: q.status };
              const legacy = q.linkedPdiMilestoneId && LEGACY_MILESTONE_IDS[q.linkedPdiMilestoneId];
              return legacy ? { ...q, linkedPdiMilestoneId: legacy } : q;
            }),
          };
          v = 12;
        }
        if (v === STORAGE_VERSION) return st as unknown as GameState;
        return (version === STORAGE_VERSION ? persisted : initialData()) as GameState;
      },
    },
  ),
);

// Outra aba gravou (ex.: o Mestre simulou o webhook): recarrega o estado aqui, como o Realtime faria em produção.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    try {
      const parsed = JSON.parse(e.newValue) as { state?: Partial<GameState>; version?: number };
      if (parsed.version !== STORAGE_VERSION || !parsed.state) return;
      // A sessão (quem está logado) é de cada aba: só os dados do jogo vêm da outra.
      const { session: _session, ...data } = parsed.state;
      void _session;
      // Com duas abas abertas isto virava pingue-pongue: a aba A gravava, a B aplicava o estado inteiro, o
      // `persist` da B gravava de volta, a A aplicava... dezenas de vezes por segundo. Como cada aplicada troca
      // TODOS os objetos do estado, a tela inteira se repintava e a janela aberta piscava. Aplicar só quando o
      // conteúdo mudou de verdade corta o ciclo: estado igual não gera gravação, e o eco morre na primeira volta.
      const atual = useGame.getState() as unknown as Record<string, unknown>;
      const mudou = Object.keys(data).some(
        (k) => JSON.stringify(atual[k]) !== JSON.stringify((data as Record<string, unknown>)[k]),
      );
      if (!mudou) return;
      useGame.setState(data);
    } catch {
      /* ignora gravações inválidas */
    }
  });
}

/**
 * Nível do herói. Modo servidor: o próprio vem do XP (mais recente); os outros, do nível público enviado pelo
 * servidor. Modo demonstração: sempre do XP.
 */
export function heroLevel(ledger: XpLedgerEntry[], publicLevels: Record<string, number> | undefined, characterId: string): number {
  return Math.max(levelFromXp(totalXp(ledger, characterId)), publicLevels?.[characterId] ?? 1);
}
