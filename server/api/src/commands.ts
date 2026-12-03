import type pg from 'pg';
import { z } from 'zod';
import type { Actor } from './auth.js';
import {
  CLASSES, cancelQuestRule, createQuestRule, reviewQuestRule, saveChecklistRule, savePdiRule, startQuestRule, submitQuestRule,
  validateChecklistRule, type NewQuestInput, type PdiMilestone, type PdiPlan, type Quest, type QuestActor, type WeeklyChecklist, type XpLedgerEntry,
} from './domain.js';
import { characterOf, ledgerEntry, questActor } from './state.js';

/**
 * Comandos do jogo (T82): o servidor roda as MESMAS regras de src/domain que o navegador. O navegador mostra o
 * resultado na hora; aqui é a versão que vale (quem pode, o que muda e o XP gravado).
 */
export class CommandError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const fail = (status: number, m: string): never => { throw new CommandError(status, m); };

type Ctx = { c: pg.PoolClient; a: Actor; me: string | null; actor: QuestActor };
type Handler = (ctx: Ctx, args: unknown[]) => Promise<unknown>;

const str = z.string().max(4000);

async function loadQuest(c: pg.PoolClient, id: string): Promise<Quest> {
  const { rows: [r] } = await c.query<{ data: Quest }>('select data from quests where id = $1 for update', [id]);
  return r?.data ?? fail(404, 'missão não encontrada');
}

async function saveQuest(c: pg.PoolClient, q: Quest) {
  await c.query(
    `insert into quests (id, data, assigned) values ($1, $2, $3)
     on conflict (id) do update set data = excluded.data, assigned = excluded.assigned, updated_at = now()`,
    [q.id, JSON.stringify(q), q.assignedCharacterIds]);
}

async function insertLedger(c: pg.PoolClient, entries: XpLedgerEntry[]) {
  for (const e of entries) {
    await c.query(
      `insert into xp_ledger (id, character_id, source_type, source_id, amount, reason, approved_by, granted_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict do nothing`,
      [e.id, e.characterId, e.sourceType, e.sourceId, e.amount, e.reason, e.approvedBy ?? null, e.grantedAt]);
  }
}

async function ledgerOf(c: pg.PoolClient, characterIds: string[]): Promise<XpLedgerEntry[]> {
  const { rows } = await c.query('select * from xp_ledger where character_id = any($1)', [characterIds]);
  return rows.map(ledgerEntry);
}

const questRule = (rule: (q: Quest, actor: QuestActor, ...rest: never[]) => { ok: true; quest: Quest } | { ok: false; error: string }, extra: (args: unknown[]) => unknown[]): Handler =>
  async ({ c, actor }, args) => {
    const id = str.parse(args[0]);
    if (id.startsWith('grti:')) fail(400, 'chamados do GRTI não mudam por aqui');
    const q = await loadQuest(c, id);
    const r = (rule as (q: Quest, a: QuestActor, ...x: unknown[]) => { ok: true; quest: Quest } | { ok: false; error: string })(q, actor, ...extra(args), Date.now());
    if (!r.ok) fail(422, r.error);
    await saveQuest(c, (r as { quest: Quest }).quest);
    return { ok: true };
  };

async function checklistsOf(c: pg.PoolClient, characterId: string): Promise<WeeklyChecklist[]> {
  const { rows } = await c.query<{ data: WeeklyChecklist }>('select data from checklists where character_id = $1', [characterId]);
  return rows.map((r) => r.data);
}

const checklistCmd = (rule: typeof saveChecklistRule): Handler => async ({ c, actor }, args) => {
  const [characterId, weekStart, scores, summary] = z.tuple([str, str, z.array(z.object({ criterionId: str, score: z.number(), applicable: z.boolean(), note: str.optional() })), str]).parse(args);
  const r = rule(await checklistsOf(c, characterId), { characterId, weekStart, scores, summary }, actor, Date.now());
  if (!r.ok) fail(422, r.error);
  const ck = (r as { checklist: WeeklyChecklist }).checklist;
  await c.query(`insert into checklists (id, character_id, data) values ($1, $2, $3)
                 on conflict (id) do update set data = excluded.data, updated_at = now()`, [ck.id, ck.characterId, JSON.stringify(ck)]);
  return { ok: true };
};

const gmOnly = (ctx: Ctx) => { if (!ctx.a.isMaster) fail(403, 'apenas o Mestre'); };

export const COMMANDS: Record<string, Handler> = {
  startQuest: questRule(startQuestRule as never, () => []),
  submitQuest: questRule(submitQuestRule as never, (a) => [str.parse(a[1])]),
  cancelQuest: questRule(cancelQuestRule as never, (a) => [str.parse(a[1])]),

  reviewQuest: async ({ c, actor }, args) => {
    const [id, decision, reason] = z.tuple([str, z.enum(['APPROVE', 'REQUEST_CHANGES', 'REJECT']), str]).parse(args);
    const q = await loadQuest(c, id);
    const r = reviewQuestRule(q, await ledgerOf(c, q.assignedCharacterIds), actor, decision, reason, Date.now());
    if (!r.ok) fail(422, r.error);
    if (r.ok) {
      await saveQuest(c, r.quest);
      await insertLedger(c, r.granted);                                  // XP só nasce aqui (uma vez por pessoa e missão)
    }
    return { ok: true };
  },

  createQuest: async ({ c, actor }, args) => {
    const input = z.object({}).passthrough().parse(args[0]) as unknown as NewQuestInput;
    const { rows } = await c.query<{ id: string }>(`select id from quests where id ~ '^q_[0-9]+$'`);
    const ids = new Set(rows.map((r) => r.id));
    let n = ids.size + 1;
    while (ids.has(`q_${String(n).padStart(3, '0')}`)) n++;
    const r = createQuestRule(input, actor, `q_${String(n).padStart(3, '0')}`, Date.now());
    if (!r.ok) fail(422, r.error);
    if (r.ok) {
      const known = await c.query('select count(*)::int as n from characters where id = any($1)', [r.quest.assignedCharacterIds]);
      if (known.rows[0].n !== r.quest.assignedCharacterIds.length) fail(422, 'herói inexistente');
      await saveQuest(c, r.quest);
      return { ok: true, id: r.quest.id };
    }
    return null;
  },

  saveChecklist: checklistCmd(saveChecklistRule),
  validateChecklist: checklistCmd(validateChecklistRule),

  savePdi: async (ctx, args) => {
    gmOnly(ctx);
    const { c } = ctx;
    const input = z.object({ characterId: str, goal: str, steps: z.array(z.object({ id: str.optional(), goal: str, month: str.optional(), status: z.enum(['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDO']) })) }).parse(args[0]);
    const plans = (await c.query<{ data: PdiPlan }>('select data from pdi_plans where character_id = $1', [input.characterId])).rows.map((r) => r.data);
    const milestones = (await c.query<{ data: PdiMilestone }>('select data from pdi_milestones where character_id = $1', [input.characterId])).rows.map((r) => r.data);
    const taken = new Set((await c.query<{ id: string }>('select id from pdi_milestones')).rows.map((r) => r.id));
    const base = `pdi_${input.characterId.replace(/^char_/, '')}`;
    let k = 1;
    const newId = () => { while (taken.has(`${base}_${k}`)) k++; taken.add(`${base}_${k}`); return `${base}_${k}`; };
    const r = savePdiRule({ plans, milestones }, input, newId);
    if (!r.ok) fail(422, r.error);
    if (r.ok) {
      await c.query('delete from pdi_plans where character_id = $1', [input.characterId]);
      for (const p of r.plans.filter((p) => p.characterId === input.characterId)) await c.query('insert into pdi_plans (character_id, data) values ($1, $2)', [p.characterId, JSON.stringify(p)]);
      await c.query('delete from pdi_milestones where character_id = $1', [input.characterId]);
      for (const m of r.milestones.filter((m) => m.characterId === input.characterId)) await c.query('insert into pdi_milestones (id, character_id, data) values ($1, $2, $3)', [m.id, m.characterId, JSON.stringify(m)]);
    }
    return { ok: true };
  },

  updateCharacter: async ({ c, a, me }, args) => {
    const [id, patch] = z.tuple([str, z.object({
      employeeDisplayName: z.string().trim().min(1).max(60).optional(), avatarId: z.string().max(40).optional(),
      title: z.string().max(80).optional(), appearance: z.record(z.unknown()).optional(), weapon: z.string().max(40).optional(),
    })]).parse(args);
    if (id !== me && !a.isMaster) fail(403, 'só o próprio herói');
    await c.query(`update characters set display_name = coalesce($2, display_name), avatar_id = coalesce($3, avatar_id),
                   title = coalesce($4, title), appearance = coalesce($5, appearance), weapon = coalesce($6, weapon) where id = $1`,
      [id, patch.employeeDisplayName ?? null, patch.avatarId ?? null, patch.title ?? null, patch.appearance ? JSON.stringify(patch.appearance) : null, patch.weapon ?? null]);
    return { ok: true };
  },

  assignClass: async (ctx, args) => {
    gmOnly(ctx);
    const [id, classId] = z.tuple([str, str.refine((k) => k in CLASSES, 'classe inexistente')]).parse(args);
    await ctx.c.query('update characters set class_id = $2 where id = $1', [id, classId]);
    return { ok: true };
  },

  addExam: async (ctx, args) => {
    gmOnly(ctx);
    const e = z.object({ track: str, tier: z.number().int().min(1).max(5), title: z.string().trim().min(1).max(200), study: str.default(''), questions: z.array(z.record(z.unknown())).min(1).max(50), blockPaste: z.boolean().optional() }).parse(args[0]);
    const id = `custom_${Date.now().toString(36)}`;
    await ctx.c.query('insert into exams (id, track, tier, title, study, questions, block_paste, custom, created_by) values ($1,$2,$3,$4,$5,$6,$7,true,$8)',
      [id, e.track, e.tier, e.title, e.study, JSON.stringify(e.questions), !!e.blockPaste, ctx.a.userId]);
    return { ok: true, id };
  },
};

export async function runCommand(c: pg.PoolClient, a: Actor, name: string, args: unknown[]) {
  const h = COMMANDS[name];
  if (!h) fail(404, 'comando desconhecido');
  const me = await characterOf(c, a.userId);
  const actor = questActor(a, me);
  if (!actor) fail(409, 'crie seu herói primeiro');
  return h!({ c, a, me, actor: actor! }, args);
}
