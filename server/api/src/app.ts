import cors from '@fastify/cors';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import type { Actor, AuthVerifier } from './auth.js';
import type { Config } from './config.js';
import type { Db } from './db.js';
import { ATTR_HUNT_RULES, autoScore, CLASSES, HUNT_RULES, LIMITS, levelFromXp, monthPoints, PASS_SCORE, RARITY_ORDER, refineTableError, validRefineTable, bestReward, dungeonTableError, validDungeonTable, weaponRewardOf, xpFromPoints, type Exam, type Question, type Quest } from './domain.js';
import { attrEarnedOf, sanitizeSave } from './antiabuse.js';
import { GrtiEvent, ingestGrtiEvent, verifySignature } from './grti.js';
import type { RealtimeHub } from './realtime.js';
import { CommandError, runCommand } from './commands.js';
import { buildState, characterOf, dungeonSettings, refineSettings, ticketQuest, type TicketRow } from './state.js';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { timingSafeEqual } from 'node:crypto';
import fastifyWebsocket from '@fastify/websocket';
import type { LiveHub } from './live.js';

declare module 'fastify' {
  interface FastifyRequest { actor: Actor | null; rawBody?: string }
}

export type Deps = {
  db: Db; auth: AuthVerifier; hub?: RealtimeHub; live?: LiveHub; logger?: boolean;
  /** Versão do jogo (package.json da raiz), mostrada em /api/version junto com o commit (T109). */
  release?: string;
  deployToken?: string;
  config: Pick<Config, 'GRTI_EVENTS_SECRET' | 'CORS_ORIGINS' | 'TRUST_PROXY' | 'LOG_LEVEL'> & Partial<Pick<Config, 'GRTI_SUPABASE_URL' | 'GRTI_SUPABASE_ANON_KEY' | 'PROD_CLIENTS_ONLY' | 'NODE_ENV'>>;
  /** Pasta com o jogo já construído (vite build). Servida na mesma origem da API: sem CORS. */
  publicDir?: string;
};

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const bad = (m: string) => new HttpError(400, m);

/** Corpo validado com zod; erro vira 400 com a mensagem do campo. */
function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const r = schema.safeParse(body);
  if (!r.success) throw bad(r.error.issues.map((i) => `${i.path.join('.') || 'corpo'}: ${i.message}`).join('; '));
  return r.data;
}

/** Remove o gabarito antes de mandar a prova para o jogador. */
function publicExam(row: { id: string; track: string; tier: number; title: string; study: string; questions: Question[]; block_paste: boolean }) {
  return {
    id: row.id, track: row.track, tier: row.tier, title: row.title, study: row.study, blockPaste: row.block_paste,
    questions: row.questions.map((q) => {
      const { answer: _a, accept: _b, ...rest } = q as Question & { answer?: unknown; accept?: unknown };
      void _a; void _b;
      return rest;
    }),
  };
}

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'heroi';

export async function buildApp(deps: Deps) {
  const { db, auth, config, hub } = deps;
  const app = Fastify({
    logger: deps.logger === false ? false : {
      level: config.LOG_LEVEL,
      redact: ['req.headers.authorization', 'req.headers["x-signature"]', 'req.query.token'],
    },
    trustProxy: config.TRUST_PROXY === 'true',
    bodyLimit: 512 * 1024,
  });

  // T150: produção só fala com o jogo de produção. Origem local (localhost) é ignorada e o que não vem do build da
  // VPS não grava (o teste não pode virar dado real).
  const prodOnly = (config.PROD_CLIENTS_ONLY ?? (config.NODE_ENV === 'production' ? 'true' : 'false')) === 'true';
  const origins = config.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
    .filter((o) => !prodOnly || !/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|$)/.test(o));
  await app.register(cors, { origin: origins.length ? origins : false, credentials: false });

  if (prodOnly) {
    app.addHook('onRequest', async (req, reply) => {
      const path = req.url.split('?')[0] ?? '';
      if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS' || !path.startsWith('/api/')) return;
      if (path === '/api/grti/events' || path === '/api/admin/maintenance') return;   // GRTI e deploy têm assinatura própria
      if (req.headers['x-tiquest-client'] !== 'prod') {
        return reply.status(403).send({ error: 'versão de teste ou de desenvolvimento não grava no servidor de produção' });
      }
    });
  }

  // Corpo bruto guardado para conferir a assinatura do webhook.
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
    (req as FastifyRequest).rawBody = body as string;
    try { done(null, body === '' ? {} : JSON.parse(body as string)); } catch { done(bad('JSON inválido'), undefined); }
  });

  app.decorateRequest('actor', null);
  app.addHook('onRequest', async (req) => {
    const h = req.headers.authorization;
    const q = (req.query as { token?: string } | undefined)?.token;     // EventSource não envia cabeçalho
    const token = h?.startsWith('Bearer ') ? h.slice(7) : req.url.startsWith('/api/stream') ? q : undefined;
    req.actor = token ? await auth.verify(token) : null;
  });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof HttpError || err instanceof CommandError) return reply.status(err.status).send({ error: err.message });
    if (err instanceof z.ZodError) return reply.status(400).send({ error: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status < 500) return reply.status(status).send({ error: (err as Error).message });
    app.log.error(err);
    return reply.status(500).send({ error: 'erro interno' });
  });

  const needUser = (req: FastifyRequest): Actor => {
    if (!req.actor) throw new HttpError(401, 'faça login com a conta do GRTI');
    return req.actor;
  };
  const needMaster = (req: FastifyRequest): Actor => {
    const a = needUser(req);
    if (!a.isMaster) throw new HttpError(403, 'apenas o Mestre');
    return a;
  };
  const myCharacter = async (a: Actor, q: pg.Pool | pg.PoolClient = db) => {
    const { rows: [c] } = await q.query<{ id: string }>('select id from characters where user_id = $1 and is_active', [a.userId]);
    if (!c) throw new HttpError(409, 'crie seu herói primeiro');
    return c.id;
  };
  const tx = async <T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> => {
    const c = await db.connect();
    try {
      await c.query('begin');
      const r = await fn(c);
      await c.query('commit');
      return r;
    } catch (e) {
      await c.query('rollback').catch(() => {});
      throw e;
    } finally { c.release(); }
  };

  // ───────────── saúde ─────────────
  app.get('/health', async () => {
    await db.query('select 1');
    return { ok: true, sse: hub?.connections ?? 0 };
  });

  // ───────────── jogo ligado ao servidor (T91) ─────────────
  // Configuração pública para o jogo entrar com a conta do GRTI (a anon key é pública, a mesma do front do GRTI).
  app.get('/api/config', async () => ({ grtiUrl: config.GRTI_SUPABASE_URL ?? null, grtiAnonKey: config.GRTI_SUPABASE_ANON_KEY ?? null }));

  app.get('/api/state', async (req) => buildState(db, needUser(req)));

  app.post('/api/actions/:name', async (req) => {
    const a = needUser(req);
    const { name } = req.params as { name: string };
    const { args } = parse(z.object({ args: z.array(z.unknown()).max(10) }), req.body);
    return tx((c) => runCommand(c, a, name, args));
  });

  // Estado recreativo do herói (bolsa, arsenal, equipamentos, atributos, batalhas). Nunca vira XP.
  // `skillTree` é a Árvore de Skills (tecla V): ranks aprendidos, conferidos pelas regras no `sanitizeSave`.
  const SAVE_KEYS = ['wallets', 'rewardDays', 'armory', 'gear', 'progress', 'battles', 'grimoireRead', 'skillTree'] as const;
  app.put('/api/save', async (req) => {
    const a = needUser(req);
    const body = parse(z.record(z.unknown()), req.body);
    const next = Object.fromEntries(SAVE_KEYS.filter((k) => k in body).map((k) => [k, body[k]]));
    const session = String(req.headers['x-tiquest-session'] ?? '');
    return tx(async (c) => {
      const me = await myCharacter(a, c);
      // Um herói, um computador: se o mesmo login foi aberto em outro lugar, só a última sessão salva.
      const active = deps.live?.activeSession(me);
      if (session && active && session !== active) throw new HttpError(409, 'seu herói está aberto em outro computador');
      await c.query(`insert into saves (character_id, data) values ($1, '{}') on conflict do nothing`, [me]);
      await c.query('insert into progress (character_id) values ($1) on conflict do nothing', [me]);
      const { rows: [s] } = await c.query(`select data, value_credit, material_credit, extract(epoch from (now() - checked_at)) as secs,
                case when value_day = current_date then value_day_gain else 0 end as day_gain from saves where character_id = $1 for update`, [me]);
      const { rows: [p] } = await c.query('select hunt_total, skill_baseline, attr_total from progress where character_id = $1 for update', [me]);
      const months = Number((await c.query(`select coalesce(sum(points), 0) as n from month_grants where character_id = $1 and claimed_at is not null`, [me])).rows[0].n);
      const marcos = Number((await c.query(`select count(*) as n from pdi_milestones where character_id = $1 and data->>'status' = 'CONCLUIDO'`, [me])).rows[0].n);
      const xp = Number((await c.query('select coalesce(sum(amount), 0) as n from xp_ledger where character_id = $1', [me])).rows[0].n);
      const approved = (await c.query<{ data: Quest }>(`select data from quests where $1 = any(assigned) and data->>'status' = 'APPROVED'`, [me])).rows.map((r) => r.data);
      const closed = (await c.query<TicketRow>(`select ticket_id, character_id, title_short, category, status, points from tickets where character_id = $1 and status = 'CLOSED'`, [me])).rows.map(ticketQuest);
      const weaponTier = Math.max(0, ...[...approved, ...closed].map((q) => { const t = weaponRewardOf(q); return t ? RARITY_ORDER.indexOf(t) : 0; }));
      const classId = (await c.query<{ class_id: string }>('select class_id from characters where id = $1', [me])).rows[0]?.class_id;
      const refine = await refineSettings(c);
      // Nível da Masmorra que paga mais entre os que o herói pode jogar: o crédito de moedas e materiais acompanha
      const rewardMult = bestReward((await dungeonSettings(c)).table, levelFromXp(xp));
      const r = sanitizeSave({
        classId, level: levelFromXp(xp), refineTable: refine.table, rewardMult,
        cid: me, prev: s.data as Record<string, unknown>, next, elapsedMin: s.secs === null ? 1e6 : Number(s.secs) / 60,
        valueCredit: s.value_credit === null ? null : Number(s.value_credit), dayGain: Number(s.day_gain ?? 0), materialCredit: s.material_credit === null ? null : Number(s.material_credit),
        attrEarned: attrEarnedOf(months, marcos, levelFromXp(xp)) + p.attr_total, attrHunt: p.attr_total, weaponTier, huntTotal: p.hunt_total, skillBaseline: p.skill_baseline,
      });
      const merged = { ...(s.data as Record<string, unknown>), ...r.data };
      await c.query(`update saves set data = $2, value_credit = $3, material_credit = $4, checked_at = now(), updated_at = now(),
                       value_day = current_date, value_day_gain = $5 where character_id = $1`,
        [me, JSON.stringify(merged), r.valueCredit, r.materialCredit, Number(s.day_gain ?? 0) + r.gained]);
      if (p.skill_baseline === null && 'progress' in next) await c.query('update progress set skill_baseline = $2 where character_id = $1', [me, r.skillBaseline]);
      for (const f of r.flags) await flag(c, me, f.kind, f.detail);
      // Trocou de equipamento: os colegas online veem na hora (o visual do herói é público).
      const eqOf = (d: Record<string, unknown> | null) => JSON.stringify(((d?.gear as Record<string, { equipped?: unknown }> | undefined)?.[me])?.equipped ?? {});
      const before = eqOf(s.data as Record<string, unknown>);
      const after = eqOf(merged);
      if (before !== after) deps.live?.broadcast({ t: 'look', id: me, gear: JSON.parse(after) }, me);
      return { ok: true };
    });
  });

  // ───────────── refino do Ferreiro: tabela do Mestre ─────────────
  // Preço vale para o próximo refino; benefício vale na hora para as peças já refinadas (o combate lê a tabela atual).
  app.put('/api/gm/refine', async (req) => {
    const a = needMaster(req);
    const { table } = parse(z.object({ table: z.unknown() }), req.body);
    const err = refineTableError(table);
    if (err) throw bad(err);
    const ok = validRefineTable(table)!;
    await db.query('update settings set refine_table = $1, refine_by = $2, refine_at = now()', [JSON.stringify(ok), a.email ?? 'Mestre']);
    hub?.broadcastAll('changed', { refine: true });
    return { ok: true, table: ok };
  });

  // ───────────── níveis da Masmorra: tabela do Mestre ─────────────
  app.put('/api/gm/dungeon', async (req) => {
    const a = needMaster(req);
    const { table } = parse(z.object({ table: z.unknown() }), req.body);
    const err = dungeonTableError(table);
    if (err) throw bad(err);
    const ok = validDungeonTable(table)!;
    await db.query('update settings set dungeon_table = $1, dungeon_by = $2, dungeon_at = now()', [JSON.stringify(ok), a.email ?? 'Mestre']);
    hub?.broadcastAll('changed', { dungeon: true });
    return { ok: true, table: ok };
  });

  /** Sinal para o Mestre revisar; no máximo um do mesmo tipo por hora e herói. */
  const flag = (c: pg.Pool | pg.PoolClient, characterId: string, kind: string, detail: object) =>
    c.query(`insert into abuse_flags (character_id, kind, detail)
             select $1, $2, $3 where not exists (select 1 from abuse_flags where character_id = $1 and kind = $2 and at > now() - interval '1 hour')`,
      [characterId, kind, JSON.stringify(detail)]);

  app.get('/api/gm/flags', async (req) => {
    needMaster(req);
    const { rows } = await db.query(`select f.id, f.character_id, c.display_name, f.kind, f.detail, f.at
                                     from abuse_flags f join characters c on c.id = f.character_id order by f.at desc limit 200`);
    return rows.map((r) => ({ id: Number(r.id), characterId: r.character_id, name: r.display_name, kind: r.kind, detail: r.detail, at: r.at.toISOString() }));
  });

  // ───────────── vila ao vivo e aviso de atualização (T92) ─────────────
  await app.register(fastifyWebsocket, { options: { maxPayload: 16384 } });
  app.get('/api/live', { websocket: true }, (socket) => {
    if (!deps.live) return socket.close(1013, 'indisponível');
    deps.live.accept(socket);
  });
  app.get('/api/version', async () => ({ version: deps.live?.version ?? 'dev', release: deps.release ?? 'dev', online: deps.live?.online.length ?? 0 }));

  // Chamado pelo deploy.sh (de dentro do container): todo mundo vê a contagem regressiva antes da atualização.
  app.post('/api/admin/maintenance', async (req, reply) => {
    const token = String(req.headers['x-deploy-token'] ?? '');
    const want = deps.deployToken ?? '';
    const ok = want.length > 0 && token.length === want.length && timingSafeEqual(Buffer.from(token), Buffer.from(want));
    if (!ok) return reply.status(404).send({ error: 'não encontrado' });
    const { seconds } = parse(z.object({ seconds: z.number().int().min(5).max(900) }), req.body);
    deps.live?.announceMaintenance(seconds);
    hub?.broadcastAll('maintenance', { seconds });
    return { ok: true, seconds, online: deps.live?.online.length ?? 0 };
  });

  // ───────────── sessão e herói ─────────────
  app.get('/api/me', async (req) => {
    const a = needUser(req);
    const { rows: [c] } = await db.query('select id, display_name, job_title, class_id, avatar_id, weapon, appearance, title from characters where user_id = $1', [a.userId]);
    return { userId: a.userId, email: a.email, isMaster: a.isMaster, character: c ?? null };
  });

  app.post('/api/characters', async (req, reply) => {
    const a = needUser(req);
    const b = parse(z.object({
      displayName: z.string().trim().min(1).max(60),
      jobTitle: z.string().trim().max(80).default(''),
      classId: z.string().refine((k) => k in CLASSES, 'classe inexistente'),
      avatarId: z.string().max(40).default('av_bot'),
    }), req.body);
    const created = await tx(async (c) => {
      const exists = await c.query('select 1 from characters where user_id = $1', [a.userId]);
      if (exists.rowCount) throw new HttpError(409, 'você já tem um herói');
      const base = `char_${slug(b.displayName)}`;
      const { rows } = await c.query<{ id: string }>('select id from characters where id = $1 or id like $2', [base, `${base}\\_%`]);
      const taken = new Set(rows.map((r) => r.id));
      let id = base;
      for (let i = 2; taken.has(id); i++) id = `${base}_${i}`;
      await c.query('insert into characters (id, user_id, display_name, job_title, class_id, avatar_id) values ($1,$2,$3,$4,$5,$6)', [id, a.userId, b.displayName, b.jobTitle, b.classId, b.avatarId]);
      await c.query('insert into wallets (character_id) values ($1)', [id]);
      await c.query('insert into progress (character_id) values ($1)', [id]);
      return id;
    });
    return reply.status(201).send({ id: created });
  });

  app.get('/api/characters', async (req) => {
    needUser(req);                                                     // nome e classe aparecem na vila para todos
    const { rows } = await db.query('select id, display_name, job_title, class_id, avatar_id, weapon, appearance, title from characters where is_active order by display_name');
    return rows;
  });

  // ───────────── XP ─────────────
  app.get('/api/ledger', async (req) => {
    const a = needUser(req);
    const who = (req.query as { characterId?: string }).characterId;
    const id = who && a.isMaster ? who : await myCharacter(a);
    const { rows } = await db.query('select id, source_type, source_id, amount, reason, approved_by, granted_at from xp_ledger where character_id = $1 order by granted_at', [id]);
    return { characterId: id, total: rows.reduce((n, r) => n + r.amount, 0), entries: rows };
  });

  // ───────────── chamados (monstros) ─────────────
  app.get('/api/tickets', async (req) => {
    const a = needUser(req);
    const who = (req.query as { characterId?: string }).characterId;
    const id = who && a.isMaster ? who : await myCharacter(a);
    const { rows } = await db.query<{ ticket_id: string; title_short: string | null; category: string | null; status: string; points: number | null; closed_at: Date | null; claimed: boolean }>(
      `select t.ticket_id, t.title_short, t.category, t.status, t.points, t.closed_at,
              exists (select 1 from xp_ledger l where l.character_id = t.character_id and l.source_type = 'QUEST' and l.source_id = 'grti:' || t.ticket_id) as claimed
       from tickets t where t.character_id = $1 order by t.updated_at desc`, [id]);
    return rows.map((t) => ({
      ...t,
      state: t.status === 'CLOSED' ? (t.claimed ? 'coletado' : 'pronto') : 'aberto',
      xp: xpFromPoints(t.points ?? 0),
    }));
  });

  // Derrotou o monstro do próprio chamado fechado: XP = 10 por ponto, uma única vez (T45).
  app.post('/api/tickets/:ticketId/claim', async (req) => {
    const a = needUser(req);
    const { ticketId } = req.params as { ticketId: string };
    return tx(async (c) => {
      const me = await myCharacter(a, c);
      const { rows: [t] } = await c.query<{ points: number | null; title_short: string | null }>(
        `select points, title_short from tickets where ticket_id = $1 and character_id = $2 and status = 'CLOSED' for update`, [ticketId, me]);
      if (!t) throw new HttpError(404, 'chamado não está pronto para este herói');
      const xp = xpFromPoints(t.points ?? 0);
      const ins = await c.query(
        `insert into xp_ledger (id, character_id, source_type, source_id, amount, reason, approved_by)
         values ($1, $2, 'QUEST', $3, $4, $5, 'grti') on conflict (character_id, source_type, source_id) do nothing`,
        [`xp_${me}::QUEST::grti:${ticketId}`, me, `grti:${ticketId}`, xp,
          `Monstro do chamado derrotado${t.title_short ? `: ${t.title_short}` : ''} (${t.points ?? 0} pts)`]);
      return { xp: ins.rowCount ? xp : 0, alreadyClaimed: !ins.rowCount };
    });
  });

  // ───────────── webhook do GRTI (T47) ─────────────
  app.post('/api/grti/events', async (req, reply) => {
    if (!verifySignature(config.GRTI_EVENTS_SECRET, req.rawBody ?? '', req.headers['x-signature'] as string | undefined)) {
      return reply.status(401).send({ error: 'assinatura inválida' });
    }
    const e = parse(GrtiEvent, req.body);
    const result = await tx((c) => ingestGrtiEvent(c, e));
    return { ok: true, result };
  });

  // ───────────── tempo real (SSE) ─────────────
  app.get('/api/stream', async (req, reply) => {
    const a = needUser(req);
    const me = a.isMaster ? await characterOf(db, a.userId) : await myCharacter(a);
    reply.hijack();
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',                                        // Nginx não segura o stream
    });
    reply.raw.write(`event: hello\ndata: ${JSON.stringify({ characterId: me })}\n\n`);
    if (me) hub?.subscribe(me, reply);
    if (a.isMaster) hub?.subscribe('__gm__', reply);
  });

  // ───────────── mês (pontos de atributo) ─────────────
  app.post('/api/gm/months/:month/close', async (req) => {
    const a = needMaster(req);
    const { month } = req.params as { month: string };
    if (!/^\d{4}-\d{2}$/.test(month)) throw bad('mês no formato AAAA-MM');
    const { entries } = parse(z.object({ entries: z.array(z.object({ characterId: z.string(), absences: z.number().int().min(0).max(31) })).min(1).max(500) }), req.body);
    return tx(async (c) => {
      let n = 0;
      for (const e of entries) {
        const r = await c.query(
          `insert into month_grants (id, character_id, month, points, granted_by) values ($1, $2, $3, $4, $5)
           on conflict (character_id, month) do update set points = excluded.points, granted_by = excluded.granted_by, granted_at = now()
           where month_grants.claimed_at is null`,
          [`mg_${month}_${e.characterId}`, e.characterId, month, monthPoints(e.absences), a.userId]);
        n += r.rowCount ?? 0;
      }
      return { updated: n };
    });
  });

  app.get('/api/months', async (req) => {
    const me = await myCharacter(needUser(req));
    const { rows } = await db.query('select id, month, points, claimed_at from month_grants where character_id = $1 order by month desc', [me]);
    return rows;
  });

  app.post('/api/months/:grantId/claim', async (req) => {
    const a = needUser(req);
    const { grantId } = req.params as { grantId: string };
    return tx(async (c) => {
      const me = await myCharacter(a, c);
      const r = await c.query('update month_grants set claimed_at = now() where id = $1 and character_id = $2 and claimed_at is null returning points', [grantId, me]);
      if (!r.rowCount) throw new HttpError(404, 'mês não disponível para check-in');
      await c.query('insert into wallets (character_id) values ($1) on conflict do nothing', [me]);
      await c.query(`update wallets set items = items || jsonb_build_object(
          'pocao_vida', coalesce((items->>'pocao_vida')::int, 0) + 3,
          'pocao_mana', coalesce((items->>'pocao_mana')::int, 0) + 3,
          'elixir', coalesce((items->>'elixir')::int, 0) + 1) where character_id = $1`, [me]);
      return { points: r.rows[0].points as number };
    });
  });

  // ───────────── caça: pontos de habilidade com limite diário aplicado AQUI ─────────────
  app.post('/api/hunt', async (req) => {
    const a = needUser(req);
    const b = parse(z.object({
      points: z.number().int().min(0).max(HUNT_RULES.dailyCap), progress: z.number().min(0).max(1),
      attrPoints: z.number().int().min(0).max(ATTR_HUNT_RULES.dailyCap).optional(), attrProgress: z.number().min(0).max(1).optional(),
    }), req.body);
    return tx(async (c) => {
      const me = await myCharacter(a, c);
      await c.query('insert into progress (character_id) values ($1) on conflict do nothing', [me]);
      const day = today();
      const { rows: [p] } = await c.query<{ used: number; bucket: string | null; mins: string | null; aused: number; abucket: string | null; amins: string | null }>(
        `select case when hunt_date = $2::date then hunt_points else 0 end as used, hunt_bucket as bucket,
                extract(epoch from (now() - hunt_bucket_at)) / 60 as mins,
                case when attr_date = $2::date then attr_points else 0 end as aused, attr_bucket as abucket,
                extract(epoch from (now() - attr_bucket_at)) / 60 as amins
         from progress where character_id = $1 for update`, [me, day]);
      // Balde por tempo: enche por minuto até o limite diário; pontos não saem do nada.
      const fillOf = (cap: number, stored: string | null | undefined, mins: string | null | undefined, perMin: number) =>
        Math.min(cap, (stored === null || stored === undefined ? cap : Number(stored)) + Number(mins ?? 1e6) * perMin);
      const used = p?.used ?? 0;
      const bucket = fillOf(HUNT_RULES.dailyCap, p?.bucket, p?.mins, LIMITS.hunt.perMin);
      const byDay = Math.max(0, HUNT_RULES.dailyCap - used);
      const ok = Math.max(0, Math.min(b.points, byDay, Math.floor(bucket)));
      if (b.points - ok >= 3 && ok < byDay) await flag(c, me, 'caca_rapida_demais', { pedido: b.points, liberado: ok, balde: Math.round(bucket * 10) / 10 });
      // Pontos de atributo (T105): mesmo esquema, limite de 4 por dia
      const aused = p?.aused ?? 0;
      const abucket = fillOf(ATTR_HUNT_RULES.dailyCap, p?.abucket, p?.amins, LIMITS.attr.perMin);
      const aok = Math.max(0, Math.min(b.attrPoints ?? 0, ATTR_HUNT_RULES.dailyCap - aused, Math.floor(abucket)));
      await c.query(`update progress set skill_points = skill_points + $2, skill_progress = least($3, 0.99), hunt_date = $4::date, hunt_points = $5,
                       hunt_total = hunt_total + $2, hunt_bucket = $6, hunt_bucket_at = now(),
                       attr_total = attr_total + $7, attr_date = $4::date, attr_points = $8, attr_bucket = $9, attr_bucket_at = now()
                     where character_id = $1`,
        [me, ok, b.progress, day, used + ok, bucket - ok, aok, aused + aok, abucket - aok]);
      const { rows: [tot] } = await c.query<{ attr_total: number }>('select attr_total from progress where character_id = $1', [me]);
      return { awarded: ok, usedToday: used + ok, cap: HUNT_RULES.dailyCap, attrAwarded: aok, attrUsedToday: aused + aok, attrCap: ATTR_HUNT_RULES.dailyCap, attrTotal: tot?.attr_total ?? 0 };
    });
  });

  // ───────────── provas (nota calculada no servidor) ─────────────
  app.get('/api/exams', async (req) => {
    needUser(req);
    const { rows } = await db.query('select id, track, tier, title, study, questions, block_paste from exams order by track, tier, id');
    return rows.map(publicExam);
  });

  app.post('/api/exams/:examId/attempts', async (req, reply) => {
    const a = needUser(req);
    const { examId } = req.params as { examId: string };
    const b = parse(z.object({ answers: z.array(z.union([z.number(), z.string().max(2000), z.null()])).max(100), telemetry: z.record(z.unknown()).optional() }), req.body);
    const me = await myCharacter(a);
    const { rows: [ex] } = await db.query('select id, track, tier, title, study, questions, block_paste from exams where id = $1', [examId]);
    if (!ex) throw new HttpError(404, 'prova inexistente');
    const score = autoScore({ ...ex, blockPaste: ex.block_paste } as unknown as Exam, b.answers);
    if (score < PASS_SCORE) return { passed: false, score };
    try {
      const { rows: [att] } = await db.query('insert into exam_attempts (character_id, exam_id, answers, auto_score, telemetry) values ($1,$2,$3,$4,$5) returning id',
        [me, examId, JSON.stringify(b.answers), score, b.telemetry ? JSON.stringify(b.telemetry) : null]);
      return reply.status(201).send({ passed: true, score, attemptId: att.id, status: 'PENDING' });
    } catch (e) {
      if ((e as { code?: string }).code === '23505') throw new HttpError(409, 'já existe uma tentativa desta prova aguardando o Mestre');
      throw e;
    }
  });

  app.get('/api/gm/attempts', async (req) => {
    needMaster(req);
    const status = (req.query as { status?: string }).status ?? 'PENDING';
    const { rows } = await db.query(
      `select a.id, a.character_id, c.display_name, a.exam_id, e.title, a.auto_score, a.status, a.telemetry, a.created_at, a.note
       from exam_attempts a join characters c on c.id = a.character_id join exams e on e.id = a.exam_id
       where a.status = $1 order by a.created_at`, [status]);
    return rows;
  });

  app.post('/api/gm/attempts/:id/review', async (req) => {
    const a = needMaster(req);
    const { id } = req.params as { id: string };
    if (!z.string().uuid().safeParse(id).success) throw bad('tentativa inválida');
    const b = parse(z.object({ status: z.enum(['APPROVED', 'REJECTED', 'RETRY']), note: z.string().max(1000).optional() }), req.body);
    const r = await db.query(`update exam_attempts set status = $2, note = nullif(trim($3), ''), reviewed_by = $4, reviewed_at = now()
                              where id = $1 and status = 'PENDING'`, [id, b.status, b.note ?? '', a.userId]);
    if (!r.rowCount) throw new HttpError(404, 'tentativa não está pendente');
    return { ok: true };
  });

  // ───────────── o próprio jogo (mesma origem) ─────────────
  if (deps.publicDir && existsSync(deps.publicDir)) {
    // Cache (T108): a página (index.html) nunca fica guardada, senão quem recarrega depois de uma atualização pega o jogo
    // velho; os arquivos de /assets têm o hash no nome e podem ficar guardados para sempre.
    await app.register(fastifyStatic, {
      root: deps.publicDir, cacheControl: false,
      setHeaders: (res, file) => {
        if (/[\\/]assets[\\/]/.test(file)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        else if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        else res.setHeader('Cache-Control', 'public, max-age=3600');
      },
    });
    // Rotas do jogo (React Router): GET de página (sem extensão) fora de /api devolve o index.html; arquivo que não
    // existe continua 404 (não devolve HTML no lugar de um .js).
    app.setNotFoundHandler((req, reply) => {
      const path = req.url.split('?')[0] ?? '';
      if (req.method === 'GET' && !path.startsWith('/api') && path !== '/health' && !/\.[a-z0-9]+$/i.test(path)) return reply.type('text/html').header('Cache-Control', 'no-cache, no-store, must-revalidate').sendFile('index.html');
      return reply.status(404).send({ error: 'não encontrado' });
    });
  }

  return app;
}

/** Retenção da telemetria das provas (T42): apaga 90 dias depois da validação. */
export async function purgeOldTelemetry(db: Db): Promise<number> {
  const r = await db.query(`update exam_attempts set telemetry = null where telemetry is not null and reviewed_at < now() - interval '90 days'`);
  return r.rowCount ?? 0;
}

export type { FastifyReply };
