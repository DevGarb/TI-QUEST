import type pg from 'pg';
import type { Actor } from './auth.js';
import { DEFAULT_DUNGEON, DEFAULT_REFINE, difficultyFromPoints, validDungeonTable, type DungeonTable, levelFromXp, validRefineTable, visibleChecklists, xpFromPoints, type PdiMilestone, type PdiPlan, type Quest, type QuestActor, type RefineTable, type WeeklyChecklist, type XpLedgerEntry } from './domain.js';

type Q = pg.Pool | pg.PoolClient;

/** Tabela do refino do Ferreiro: a do Mestre, ou a inicial do jogo se ele nunca gravou (ou se o dado não passa na conferência). */
export async function refineSettings(q: Q): Promise<{ table: RefineTable; meta?: { by: string; at: string } }> {
  const { rows: [s] } = await q.query<{ refine_table: unknown; refine_by: string | null; refine_at: Date | null }>('select refine_table, refine_by, refine_at from settings');
  const table = validRefineTable(s?.refine_table) ?? DEFAULT_REFINE;
  return { table, ...(s?.refine_at ? { meta: { by: s.refine_by ?? 'Mestre', at: s.refine_at.toISOString() } } : {}) };
}

/** Níveis da Masmorra: os do Mestre, ou os iniciais do jogo se ele nunca gravou (ou se o dado não passa na conferência). */
export async function dungeonSettings(q: Q): Promise<{ table: DungeonTable; meta?: { by: string; at: string } }> {
  const { rows: [s] } = await q.query<{ dungeon_table: unknown; dungeon_by: string | null; dungeon_at: Date | null }>('select dungeon_table, dungeon_by, dungeon_at from settings');
  const table = validDungeonTable(s?.dungeon_table) ?? DEFAULT_DUNGEON;
  return { table, ...(s?.dungeon_at ? { meta: { by: s.dungeon_by ?? 'Mestre', at: s.dungeon_at.toISOString() } } : {}) };
}

/** Quem age, no formato das regras do domínio. */
export function questActor(a: Actor, characterId: string | null): QuestActor | null {
  if (a.isMaster) return { role: 'GAME_MASTER', userId: a.userId };
  return characterId ? { role: 'PLAYER', characterId } : null;
}

export async function characterOf(q: Q, userId: string): Promise<string | null> {
  const { rows: [c] } = await q.query<{ id: string }>('select id from characters where user_id = $1 and is_active', [userId]);
  return c?.id ?? null;
}

type LedgerRow = { id: string; character_id: string; source_type: XpLedgerEntry['sourceType']; source_id: string; amount: number; reason: string; approved_by: string | null; granted_at: Date };
export const ledgerEntry = (r: LedgerRow): XpLedgerEntry => ({
  id: r.id, characterId: r.character_id, sourceType: r.source_type, sourceId: r.source_id, amount: r.amount, reason: r.reason,
  grantedAt: r.granted_at.toISOString(), ...(r.approved_by ? { approvedBy: r.approved_by } : {}),
});

export type TicketRow = { ticket_id: string; character_id: string; title_short: string | null; category: string | null; status: 'OPEN' | 'CLOSED'; points: number | null };
/** Chamado do GRTI no formato de missão do jogo (o monstro da Torre). */
export function ticketQuest(t: TicketRow): Quest {
  const pts = t.points ?? undefined;
  const diff = pts !== undefined ? difficultyFromPoints(pts) : 'EASY';
  return {
    id: `grti:${t.ticket_id}`, type: diff === 'BOSS' ? 'BOSS' : 'TICKET', title: t.title_short || t.category || 'Chamado do GRTI',
    description: 'Chamado do GRTI.', region: t.category || 'Torre dos Chamados', assignedCharacterIds: [t.character_id],
    status: t.status === 'CLOSED' ? 'APPROVED' : 'IN_PROGRESS', difficulty: diff, xpReward: xpFromPoints(pts ?? 0),
    evidenceRequired: false, source: 'INTEGRATION', externalRef: t.ticket_id, ...(pts !== undefined ? { points: pts } : {}),
  };
}

/** Tudo o que esta pessoa pode ver (jogador: só o que é seu; Mestre: tudo). Nomes e níveis dos heróis são públicos (vila). */
export async function buildState(q: Q, a: Actor) {
  const me = await characterOf(q, a.userId);
  const gm = a.isMaster;
  const who = gm ? null : me;
  const only = (col: string) => (gm ? 'true' : `${col} = $1`);
  const args = gm ? [] : [who];

  const characters = (await q.query(
    `select c.id, c.display_name, c.job_title, c.class_id, c.avatar_id, c.weapon, c.appearance, c.title, c.created_at,
            coalesce((select sum(amount) from xp_ledger l where l.character_id = c.id), 0)::int as xp,
            (select s.data->'gear'->c.id->'equipped' from saves s where s.character_id = c.id) as gear
     from characters c where c.is_active order by c.display_name`)).rows;
  const levels = Object.fromEntries(characters.map((c) => [c.id, levelFromXp(c.xp)]));

  if (!gm && !me) {
    return { me: { userId: a.userId, email: a.email, isMaster: false, characterId: null }, characters: characters.map(publicCharacter), levels, quests: [], ledger: [], checklists: [], pdiPlans: [], pdiMilestones: [], monthGrants: [], exams: [], examAttempts: [], save: null };
  }
  const quests = (await q.query<{ data: Quest }>(`select data from quests where ${gm ? 'true' : '$1 = any(assigned)'}`, args)).rows.map((r) => r.data);
  const tickets = (await q.query<TicketRow>(`select ticket_id, character_id, title_short, category, status, points from tickets where ${only('character_id')}`, args)).rows.map(ticketQuest);
  const ledger = (await q.query<LedgerRow>(`select * from xp_ledger where ${only('character_id')} order by granted_at`, args)).rows.map(ledgerEntry);
  const allChecklists = (await q.query<{ data: WeeklyChecklist }>(`select data from checklists where ${only('character_id')}`, args)).rows.map((r) => r.data);
  const checklists = visibleChecklists(allChecklists, questActor(a, me));
  const pdiPlans = (await q.query<{ data: PdiPlan }>(`select data from pdi_plans where ${only('character_id')}`, args)).rows.map((r) => r.data);
  const pdiMilestones = (await q.query<{ data: PdiMilestone }>(`select data from pdi_milestones where ${only('character_id')}`, args)).rows.map((r) => r.data);
  const monthGrants = (await q.query(`select id, character_id, month, points, granted_by, granted_at, claimed_at from month_grants where ${only('character_id')}`, args)).rows
    .map((g) => ({ id: g.id, characterId: g.character_id, month: g.month, points: g.points, grantedBy: g.granted_by, at: g.granted_at.toISOString(), ...(g.claimed_at ? { claimedAt: g.claimed_at.toISOString() } : {}) }));
  const exams = (await q.query('select id, track, tier, title, study, questions, block_paste, custom from exams order by track, tier, id')).rows
    .map((e) => ({ id: e.id, track: e.track, tier: e.tier, title: e.title, study: e.study, blockPaste: e.block_paste, custom: e.custom, questions: gm ? e.questions : stripAnswers(e.questions) }));
  const examAttempts = (await q.query(`select id, character_id, exam_id, answers, auto_score, status, telemetry, created_at, reviewed_at, note from exam_attempts where ${only('character_id')} order by created_at`, args)).rows
    .map((t) => ({ id: t.id, characterId: t.character_id, examId: t.exam_id, answers: t.answers, autoScore: Number(t.auto_score), status: t.status,
      telemetry: t.telemetry ?? { pastes: [], pasteBlocked: 0, copies: 0, leaves: 0, awayMs: 0, perQuestionMs: [], totalMs: 0 },
      at: t.created_at.toISOString(), ...(t.reviewed_at ? { reviewedAt: t.reviewed_at.toISOString() } : {}), ...(t.note ? { note: t.note } : {}) }));
  const save = me ? (await q.query<{ data: Record<string, unknown> }>('select data from saves where character_id = $1', [me])).rows[0]?.data ?? null : null;
  // Pontos de atributo que a caça e a raid já deram (o servidor é quem conta): o navegador usa este número, e não o
  // que somou sozinho, senão mostra pontos que o save depois corta ("gastei e sumiu").
  const attrTotal = me ? Number((await q.query<{ attr_total: number }>('select attr_total from progress where character_id = $1', [me])).rows[0]?.attr_total ?? 0) : 0;
  const refine = await refineSettings(q);
  const dungeon = await dungeonSettings(q);

  return {
    me: { userId: a.userId, email: a.email, isMaster: gm, characterId: me },
    characters: characters.map(publicCharacter), levels,
    quests: [...quests, ...tickets], ledger, checklists, pdiPlans, pdiMilestones, monthGrants, exams, examAttempts, save, attrTotal,
    refineTable: refine.table, ...(refine.meta ? { refineMeta: refine.meta } : {}),
    dungeonTable: dungeon.table, ...(dungeon.meta ? { dungeonMeta: dungeon.meta } : {}),
  };
}

function publicCharacter(c: Record<string, unknown>) {
  return {
    id: c.id, employeeDisplayName: c.display_name, jobTitle: c.job_title, classId: c.class_id, avatarId: c.avatar_id,
    ...(c.weapon ? { weapon: c.weapon } : {}), ...(c.appearance ? { appearance: c.appearance } : {}), ...(c.title ? { title: c.title } : {}),
    ...(c.gear && typeof c.gear === 'object' && Object.keys(c.gear).length ? { gear: c.gear } : {}),
    isActive: true, skillPoints: 0, unlockedSkills: {}, createdAt: (c.created_at as Date).toISOString(),
  };
}

function stripAnswers(questions: Array<Record<string, unknown>>) {
  return questions.map((q) => {
    const { answer: _a, accept: _b, ...rest } = q;
    void _a; void _b;
    return q.kind === 'choice' ? { ...rest, answer: -1 } : q.kind === 'short' ? { ...rest, accept: [] } : rest;
  });
}
