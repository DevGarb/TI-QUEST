// Testes da API contra um Postgres de verdade (TEST_DATABASE_URL). Cada execução usa um banco novo.
import { createHmac } from 'node:crypto';
import { join } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import type { Actor, AuthVerifier } from '../src/auth';
import { GrtiAuth } from '../src/auth';
import { createPool, migrate, type Db } from '../src/db';
import { RealtimeHub } from '../src/realtime';
import { LiveHub, LIVE_MAX_PER_SECOND } from '../src/live';
import { MONSTER_STATS } from '../../../src/domain/monsters';

const BASE = process.env.TEST_DATABASE_URL ?? 'postgres://postgres@localhost:5433/postgres?host=/tmp';
const SECRET = 'segredo-de-teste-com-mais-de-32-caracteres';
const USERS: Record<string, Actor> = {
  tok_isa: { userId: '11111111-1111-4111-8111-111111111111', email: 'isa@ex', isMaster: false },
  tok_fel: { userId: '22222222-2222-4222-8222-222222222222', email: 'fel@ex', isMaster: false },
  tok_gm: { userId: '33333333-3333-4333-8333-333333333333', email: 'gm@ex', isMaster: true },
  tok_dan: { userId: '44444444-4444-4444-8444-444444444444', email: 'dan@ex', isMaster: false },
};
const fakeAuth: AuthVerifier = { verify: async (t) => USERS[t] ?? null };

let admin: pg.Client;
let db: Db;
let dbUrl: string;
let hub: RealtimeHub;
let app: Awaited<ReturnType<typeof buildApp>>;
let live: LiveHub;
const DEPLOY_TOKEN = 'token-de-deploy-de-teste-123456';
const dbName = `tiquest_test_${process.pid}_${Date.now()}`;

const call = (method: 'GET' | 'POST', url: string, token?: string, body?: unknown) =>
  app.inject({ method, url, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, payload: body ? JSON.stringify(body) : undefined });

const sign = (raw: string) => `sha256=${createHmac('sha256', SECRET).update(raw).digest('hex')}`;
const webhook = (ev: object, signature?: string) => {
  const raw = JSON.stringify(ev);
  return app.inject({ method: 'POST', url: '/api/grti/events', headers: { 'content-type': 'application/json', 'x-signature': signature ?? sign(raw) }, payload: raw });
};
const scored = (ticket: string, userId: string, points: number, at = '2026-12-05T12:00:00Z') => ({
  event_id: `ticket:${ticket}:scored:${points}`, event_type: 'ticket.scored', user_id: userId, occurred_at: at,
  payload: { ticket_id: ticket, title_short: `Chamado ${ticket}`, category_name: 'Rede', points },
});

beforeAll(async () => {
  admin = new pg.Client({ connectionString: BASE });
  await admin.connect();
  await admin.query(`create database ${dbName}`);
  const u = new URL(BASE);
  u.pathname = `/${dbName}`;
  dbUrl = u.toString();
  db = createPool(dbUrl);
  await migrate(db, join(__dirname, '..', 'migrations'));
  await db.query(`update tiquest.settings set organization_id = $1, go_live_at = '2026-12-01T00:00:00Z'`, ['44444444-4444-4444-8444-444444444444']);
  hub = new RealtimeHub();
  await hub.start(dbUrl);
  live = new LiveHub(db, fakeAuth, 'v-teste');
  app = await buildApp({ db, auth: fakeAuth, hub, live, deployToken: DEPLOY_TOKEN, logger: false, config: { GRTI_EVENTS_SECRET: SECRET, CORS_ORIGINS: '', TRUST_PROXY: 'true', LOG_LEVEL: 'silent' } });
});

afterAll(async () => {
  live?.stop();
  await app?.close();
  await hub?.stop();
  await db?.end();
  await admin.query(`drop database if exists ${dbName} with (force)`);
  await admin.end();
});

describe('migrações e saúde', () => {
  it('migrar de novo não reaplica nada', async () => {
    expect(await migrate(db, join(__dirname, '..', 'migrations'))).toEqual([]);
  });
  it('/health responde', async () => {
    const r = await call('GET', '/health');
    expect(r.statusCode).toBe(200);
    expect(r.json().ok).toBe(true);
  });
});

describe('login e herói', () => {
  it('sem token: 401; token inválido: 401', async () => {
    expect((await call('GET', '/api/me')).statusCode).toBe(401);
    expect((await call('GET', '/api/me', 'tok_errado')).statusCode).toBe(401);
  });

  it('cria o herói uma vez por pessoa; classe é validada', async () => {
    expect((await call('GET', '/api/me', 'tok_isa')).json().character).toBeNull();
    expect((await call('POST', '/api/characters', 'tok_isa', { displayName: 'Isabelle', classId: 'nao_existe' })).statusCode).toBe(400);
    const r = await call('POST', '/api/characters', 'tok_isa', { displayName: 'Isabelle', jobTitle: 'Assistente de TI', classId: 'arquimago' });
    expect(r.statusCode).toBe(201);
    expect(r.json().id).toBe('char_isabelle');
    expect((await call('POST', '/api/characters', 'tok_isa', { displayName: 'Outra', classId: 'arquimago' })).statusCode).toBe(409);
    expect((await call('POST', '/api/characters', 'tok_fel', { displayName: 'Felipe', classId: 'cavaleiro_hardware' })).statusCode).toBe(201);
    const me = (await call('GET', '/api/me', 'tok_isa')).json();
    expect(me.character.id).toBe('char_isabelle');
    expect(me.isMaster).toBe(false);
  });
});

describe('webhook do GRTI → monstro → XP (T45/T47)', () => {
  it('assinatura inválida é recusada', async () => {
    const r = await webhook(scored('900', USERS.tok_isa!.userId, 3), 'sha256=deadbeef');
    expect(r.statusCode).toBe(401);
  });

  it('chamado pontuado vira monstro pronto só para o dono; repetido é idempotente', async () => {
    const ev = scored('1001', USERS.tok_isa!.userId, 9);
    expect((await webhook(ev)).json().result).toBe('applied');
    expect((await webhook(ev)).json().result).toBe('duplicate');
    const mine = (await call('GET', '/api/tickets', 'tok_isa')).json();
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ ticket_id: '1001', state: 'pronto', points: 9, xp: 90 });
    expect((await call('GET', '/api/tickets', 'tok_fel')).json()).toHaveLength(0);
  });

  it('daqui pra frente: evento anterior ao início é ignorado', async () => {
    const r = await webhook(scored('1002', USERS.tok_isa!.userId, 5, '2026-11-20T10:00:00Z'));
    expect(r.json().result).toBe('ignored');
  });

  it('ignorado por falta de herói não gasta o evento: reenviado depois do herói criado, vale', async () => {
    const ev = scored('1090', USERS.tok_dan!.userId, 3);
    expect((await webhook(ev)).json().result).toBe('ignored');
    expect((await call('POST', '/api/characters', 'tok_dan', { displayName: 'Danilo', classId: 'arquimago' })).statusCode).toBe(201);
    expect((await webhook(ev)).json().result).toBe('applied');
    expect((await webhook(ev)).json().result).toBe('duplicate');
    expect((await call('GET', '/api/tickets', 'tok_dan')).json()).toMatchObject([{ ticket_id: '1090', state: 'pronto', points: 3 }]);
  });

  it('fechado sem pontos fica adormecido; a pontuação depois acorda', async () => {
    const uid = USERS.tok_isa!.userId;
    await webhook({ event_id: 'c-1003', event_type: 'ticket.closed', user_id: uid, occurred_at: '2026-12-05T13:00:00Z', payload: { ticket_id: '1003' } });
    let t = (await call('GET', '/api/tickets', 'tok_isa')).json().find((x: { ticket_id: string }) => x.ticket_id === '1003');
    expect(t.state).toBe('aberto');
    await webhook(scored('1003', uid, 4, '2026-12-05T13:05:00Z'));
    t = (await call('GET', '/api/tickets', 'tok_isa')).json().find((x: { ticket_id: string }) => x.ticket_id === '1003');
    expect(t).toMatchObject({ state: 'pronto', xp: 40 });
  });

  it('derrotar o monstro dá o XP uma vez; outro técnico não coleta', async () => {
    expect((await call('POST', '/api/tickets/1001/claim', 'tok_fel')).statusCode).toBe(404);
    expect((await call('POST', '/api/tickets/1001/claim', 'tok_isa')).json()).toEqual({ xp: 90, alreadyClaimed: false });
    expect((await call('POST', '/api/tickets/1001/claim', 'tok_isa')).json()).toEqual({ xp: 0, alreadyClaimed: true });
    const led = (await call('GET', '/api/ledger', 'tok_isa')).json();
    expect(led.total).toBe(90);
    const t = (await call('GET', '/api/tickets', 'tok_isa')).json().find((x: { ticket_id: string }) => x.ticket_id === '1001');
    expect(t.state).toBe('coletado');
  });

  it('jogador não vê os chamados de outro pedindo pelo id; o Mestre vê', async () => {
    const asPlayer = (await call('GET', '/api/tickets?characterId=char_isabelle', 'tok_fel')).json();
    expect(asPlayer).toHaveLength(0);
    const asGm = (await call('GET', '/api/tickets?characterId=char_isabelle', 'tok_gm')).json();
    expect(asGm.length).toBeGreaterThan(0);
  });
});

describe('tempo real (SSE)', () => {
  it('o NOTIFY do banco chega ao dono do chamado', async () => {
    const got: string[] = [];
    const fake = { raw: { write: (s: string) => { got.push(s); return true; }, on: () => {} } };
    hub.subscribe('char_isabelle', fake as never);
    await webhook(scored('1004', USERS.tok_isa!.userId, 2));
    for (let i = 0; i < 40 && !got.some((s) => s.includes('1004')); i++) await new Promise((r) => setTimeout(r, 50));
    expect(got.join('')).toContain('event: ticket');
    expect(got.join('')).toContain('1004');
  });
});

describe('mês, caça e provas', () => {
  it('só o Mestre fecha o mês; check-in uma vez entrega o pacote', async () => {
    expect((await call('POST', '/api/gm/months/2026-11/close', 'tok_isa', { entries: [{ characterId: 'char_isabelle', absences: 1 }] })).statusCode).toBe(403);
    expect((await call('POST', '/api/gm/months/2026-11/close', 'tok_gm', { entries: [{ characterId: 'char_isabelle', absences: 1 }] })).json().updated).toBe(1);
    const [m] = (await call('GET', '/api/months', 'tok_isa')).json();
    expect(m.points).toBe(20);
    expect((await call('POST', `/api/months/${m.id}/claim`, 'tok_isa')).json().points).toBe(20);
    expect((await call('POST', `/api/months/${m.id}/claim`, 'tok_isa')).statusCode).toBe(404);
    // mês já resgatado não muda
    await call('POST', '/api/gm/months/2026-11/close', 'tok_gm', { entries: [{ characterId: 'char_isabelle', absences: 5 }] });
    expect((await call('GET', '/api/months', 'tok_isa')).json()[0].points).toBe(20);
  });

  it('caça: o limite diário (12 pontos, T95) vale no servidor', async () => {
    expect((await call('POST', '/api/hunt', 'tok_fel', { points: 10, progress: 0.4 })).json().awarded).toBe(10);
    expect((await call('POST', '/api/hunt', 'tok_fel', { points: 10, progress: 0.5 })).json()).toMatchObject({ awarded: 2, usedToday: 12 });
    expect((await call('POST', '/api/hunt', 'tok_fel', { points: 99, progress: 0.5 })).statusCode).toBe(400);
  });

  it('prova: jogador nunca recebe o gabarito; nota é do servidor; Mestre valida', async () => {
    await db.query(`insert into tiquest.exams (id, track, tier, title, questions) values ('t1', 'sql', 1, 'Teste', $1)`,
      [JSON.stringify([{ kind: 'choice', text: 'a?', options: ['x', 'y'], answer: 1 }, { kind: 'short', text: 'b?', accept: ['select'] }])]);
    const [ex] = (await call('GET', '/api/exams', 'tok_isa')).json();
    expect(JSON.stringify(ex)).not.toContain('"answer"');
    expect(JSON.stringify(ex)).not.toContain('accept');
    expect((await call('POST', '/api/exams/t1/attempts', 'tok_isa', { answers: [0, 'nada'] })).json()).toMatchObject({ passed: false, score: 0 });
    const ok = await call('POST', '/api/exams/t1/attempts', 'tok_isa', { answers: [1, ' SELECT '], telemetry: { pastes: [] } });
    expect(ok.statusCode).toBe(201);
    expect((await call('POST', '/api/exams/t1/attempts', 'tok_isa', { answers: [1, 'select'] })).statusCode).toBe(409);
    expect((await call('GET', '/api/gm/attempts', 'tok_isa')).statusCode).toBe(403);
    const [pend] = (await call('GET', '/api/gm/attempts', 'tok_gm')).json();
    expect(pend.display_name).toBe('Isabelle');
    expect((await call('POST', `/api/gm/attempts/${pend.id}/review`, 'tok_gm', { status: 'APPROVED' })).json().ok).toBe(true);
    expect((await call('POST', `/api/gm/attempts/${pend.id}/review`, 'tok_gm', { status: 'APPROVED' })).statusCode).toBe(404);
  });
});

describe('login único com o GRTI (GrtiAuth)', () => {
  it('confere o token no Auth do GRTI e pergunta se é admin da T.I; guarda em cache', async () => {
    const calls: string[] = [];
    const fakeFetch = (async (url: string, init?: RequestInit) => {
      calls.push(url);
      const auth = (init?.headers as Record<string, string>).Authorization;
      if (url.endsWith('/auth/v1/user')) {
        return auth === 'Bearer bom' || auth === 'Bearer chefe'
          ? new Response(JSON.stringify({ id: auth === 'Bearer bom' ? 'u-1' : 'u-2', email: 'a@b' }), { status: 200 })
          : new Response('{}', { status: 401 });
      }
      return new Response(JSON.stringify(auth === 'Bearer chefe'), { status: 200 });
    }) as typeof fetch;
    const a = new GrtiAuth('https://grti.example', 'anon', 'org', fakeFetch);
    expect(await a.verify('ruim')).toBeNull();
    expect(await a.verify('bom')).toEqual({ userId: 'u-1', email: 'a@b', isMaster: false });
    expect(await a.verify('chefe')).toMatchObject({ isMaster: true });
    const before = calls.length;
    await a.verify('bom');
    expect(calls.length).toBe(before);
    expect(calls.some((c) => c.endsWith('/rest/v1/rpc/has_role_in_org'))).toBe(true);
  });
});

describe('jogo ligado ao servidor (T91): estado e comandos com as regras do domínio', () => {
  const act = (token: string, name: string, ...args: unknown[]) => call('POST', `/api/actions/${name}`, token, { args });
  let questId = '';

  it('/api/config expõe só o que é público', async () => {
    const r = (await call('GET', '/api/config')).json();
    expect(Object.keys(r).sort()).toEqual(['grtiAnonKey', 'grtiUrl']);
  });

  it('Mestre cria missão; jogador não cria', async () => {
    const input = { type: 'PDI', title: 'Guia de instalação padrão', description: 'Escrever e publicar o guia no Grimório.', region: 'Biblioteca', assignedCharacterIds: ['char_isabelle'], difficulty: 'MEDIUM', evidenceRequired: true };
    expect((await act('tok_isa', 'createQuest', input)).statusCode).toBe(422);
    const r = await act('tok_gm', 'createQuest', input);
    expect(r.statusCode).toBe(200);
    questId = r.json().id;
    expect(questId).toMatch(/^q_\d{3}$/);
  });

  it('estado: jogador vê só o que é seu; o outro não vê a missão', async () => {
    const isa = (await call('GET', '/api/state', 'tok_isa')).json();
    expect(isa.me).toMatchObject({ characterId: 'char_isabelle', isMaster: false });
    expect(isa.quests.some((q: { id: string }) => q.id === questId)).toBe(true);
    expect(isa.quests.some((q: { id: string }) => q.id.startsWith('grti:'))).toBe(true);   // chamados viram missões
    const fel = (await call('GET', '/api/state', 'tok_fel')).json();
    expect(fel.quests.some((q: { id: string }) => q.id === questId)).toBe(false);
    expect(fel.ledger.every((e: { characterId: string }) => e.characterId === 'char_felipe')).toBe(true);
    expect(fel.characters.map((c: { id: string }) => c.id)).toContain('char_isabelle');     // nomes são públicos (vila)
    expect(fel.levels.char_isabelle).toBeGreaterThanOrEqual(1);
  });

  it('fluxo da missão: iniciar, entregar, só o Mestre aprova, XP uma vez', async () => {
    expect((await act('tok_fel', 'startQuest', questId)).statusCode).toBe(422);                // não é dele
    expect((await act('tok_isa', 'startQuest', questId)).statusCode).toBe(200);
    expect((await act('tok_isa', 'submitQuest', questId, 'curta')).statusCode).toBe(422);       // evidência curta
    expect((await act('tok_isa', 'submitQuest', questId, 'Guia publicado no Grimório com passo a passo e prints.')).statusCode).toBe(200);
    expect((await act('tok_isa', 'reviewQuest', questId, 'APPROVE', 'Ficou muito bom, aprovado.')).statusCode).toBe(422);
    const before = (await call('GET', '/api/ledger', 'tok_isa')).json().total;
    expect((await act('tok_gm', 'reviewQuest', questId, 'APPROVE', 'Ficou muito bom, aprovado.')).statusCode).toBe(200);
    expect((await call('GET', '/api/ledger', 'tok_isa')).json().total).toBe(before + 200);
    expect((await act('tok_gm', 'reviewQuest', questId, 'APPROVE', 'Ficou muito bom, aprovado.')).statusCode).toBe(422);
    expect((await call('GET', '/api/ledger', 'tok_isa')).json().total).toBe(before + 200);
  });

  it('checklist: rascunho do Mestre não aparece para o jogador; validado aparece', async () => {
    const scores = [{ criterionId: 'entregas', score: 3, applicable: true }];
    expect((await act('tok_isa', 'saveChecklist', 'char_isabelle', '2026-11-30', scores, 'Semana boa de entregas.')).statusCode).toBe(422);
    expect((await act('tok_gm', 'saveChecklist', 'char_isabelle', '2026-11-30', scores, 'Semana boa de entregas.')).statusCode).toBe(200);
    expect((await call('GET', '/api/state', 'tok_isa')).json().checklists).toHaveLength(0);
    expect((await act('tok_gm', 'validateChecklist', 'char_isabelle', '2026-11-30', scores, 'Semana boa de entregas.')).statusCode).toBe(200);
    expect((await call('GET', '/api/state', 'tok_isa')).json().checklists).toHaveLength(1);
  });

  it('PDI: só o Mestre grava; a pessoa vê o seu', async () => {
    const pdi = { characterId: 'char_isabelle', goal: 'Dominar automações com n8n', steps: [{ goal: 'Curso básico', month: '2027-01', status: 'PENDENTE' }, { goal: 'Primeiro fluxo em produção', status: 'PENDENTE' }] };
    expect((await act('tok_isa', 'savePdi', pdi)).statusCode).toBe(403);
    expect((await act('tok_gm', 'savePdi', pdi)).statusCode).toBe(200);
    const st = (await call('GET', '/api/state', 'tok_isa')).json();
    expect(st.pdiPlans[0].goal).toBe('Dominar automações com n8n');
    expect(st.pdiMilestones).toHaveLength(2);
    expect((await call('GET', '/api/state', 'tok_fel')).json().pdiMilestones).toHaveLength(0);
  });

  it('refino do Ferreiro: só o Mestre ajusta a tabela, valor fora do limite é recusado e todos recebem a nova', async () => {
    const put = (token: string, table: unknown) => app.inject({ method: 'PUT', url: '/api/gm/refine', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, payload: JSON.stringify({ table }) });
    const before = (await call('GET', '/api/state', 'tok_fel')).json();
    expect(before.refineTable).toHaveLength(5);
    expect(before.refineMeta).toBeUndefined();
    const table = before.refineTable.map((s: { gold: number }) => ({ ...s, gold: s.gold * 2 }));
    expect((await put('tok_fel', table)).statusCode).toBe(403);
    expect((await put('tok_gm', table.map((s: object, i: number) => (i === 0 ? { ...s, gold: 10000 } : s)))).statusCode).toBe(400);
    expect((await put('tok_gm', table)).statusCode).toBe(200);
    const after = (await call('GET', '/api/state', 'tok_fel')).json();
    expect(after.refineTable[0].gold).toBe(before.refineTable[0].gold * 2);
    expect(after.refineMeta.at).toBeTruthy();
  });

  it('save recreativo: guarda só as chaves conhecidas e volta no estado', async () => {
    expect((await call('POST', '/api/actions/naoexiste', 'tok_isa', { args: [] })).statusCode).toBe(404);
    const r = await app.inject({ method: 'PUT', url: '/api/save', headers: { authorization: 'Bearer tok_isa', 'content-type': 'application/json' }, payload: JSON.stringify({ wallets: { char_isabelle: { gold: 77 } }, ledger: [{ hack: true }] }) });
    expect(r.statusCode).toBe(200);
    const st = (await call('GET', '/api/state', 'tok_isa')).json();
    expect(st.save).toEqual({ wallets: { char_isabelle: { gold: 77 } } });
  });

  it('jogador não recebe gabarito pelo estado; o Mestre recebe', async () => {
    const isa = (await call('GET', '/api/state', 'tok_isa')).json();
    expect(JSON.stringify(isa.exams)).not.toContain('"select"');
    const gm = (await call('GET', '/api/state', 'tok_gm')).json();
    expect(JSON.stringify(gm.exams)).toContain('"select"');
  });

  it('tempo real: mudança de missão avisa o dono e o Mestre', async () => {
    const got: Record<string, string> = { isa: '', gm: '' };
    const fake = (k: string) => ({ raw: { write: (s: string) => { got[k] += s; return true; }, on: () => {} } });
    hub.subscribe('char_isabelle', fake('isa') as never);
    hub.subscribe('__gm__', fake('gm') as never);
    const r = await act('tok_gm', 'createQuest', { type: 'GUILD', title: 'Revisar inventário da sala 2', description: 'Conferir patrimônio da sala 2 e atualizar a planilha.', region: 'Almoxarifado', assignedCharacterIds: ['char_isabelle'], difficulty: 'EASY', evidenceRequired: false });
    expect(r.statusCode).toBe(200);
    for (let i = 0; i < 40 && !(got.isa.includes('changed') && got.gm.includes('changed')); i++) await new Promise((r) => setTimeout(r, 50));
    expect(got.isa).toContain('event: changed');
    expect(got.gm).toContain('event: changed');
  });
});


describe('vila ao vivo (T92)', () => {
  type Msg = Record<string, unknown> & { t: string };
  const connect = async (token: string, pos = { x: 10, y: 12, f: 'down' }) => {
    const ws = await app.injectWS('/api/live');
    const inbox: Msg[] = [];
    ws.on('message', (d: Buffer) => inbox.push(JSON.parse(String(d))));
    const closed = new Promise<number>((r) => ws.on('close', (code: number) => r(code)));
    ws.send(JSON.stringify({ t: 'hello', token, pos }));
    return { ws, inbox, closed };
  };
  const until = async (fn: () => boolean) => { for (let i = 0; i < 60 && !fn(); i++) await new Promise((r) => setTimeout(r, 25)); };

  it('sem token válido: a conexão é fechada', async () => {
    const c = await connect('tok_invalido');
    expect(await c.closed).toBe(4003);
  });

  it('dois jogadores: um vê o outro entrar, andar e sair', async () => {
    const isa = await connect('tok_isa', { x: 10, y: 12, f: 'down' });
    await until(() => isa.inbox.some((m) => m.t === 'welcome'));
    expect(isa.inbox.find((m) => m.t === 'welcome')).toMatchObject({ you: 'char_isabelle', version: 'v-teste', online: [] });

    const fel = await connect('tok_fel', { x: 20, y: 5, f: 'up' });
    await until(() => fel.inbox.some((m) => m.t === 'welcome') && isa.inbox.some((m) => m.t === 'join'));
    expect(fel.inbox.find((m) => m.t === 'welcome')!.online).toEqual([{ id: 'char_isabelle', x: 10, y: 12, f: 'down' }]);
    expect(isa.inbox.find((m) => m.t === 'join')).toMatchObject({ id: 'char_felipe', x: 20, y: 5, f: 'up' });

    fel.ws.send(JSON.stringify({ t: 'pos', x: 21, y: 5, f: 'right' }));
    await until(() => isa.inbox.some((m) => m.t === 'pos'));
    expect(isa.inbox.find((m) => m.t === 'pos')).toEqual({ t: 'pos', id: 'char_felipe', x: 21, y: 5, f: 'right' });
    expect(fel.inbox.some((m) => m.t === 'pos')).toBe(false);          // ninguém recebe o próprio passo de volta

    fel.ws.send(JSON.stringify({ t: 'pos', x: 9999, y: 5, f: 'right' }));  // posição absurda: ignorada
    fel.ws.terminate();
    await until(() => isa.inbox.some((m) => m.t === 'leave'));
    expect(isa.inbox.find((m) => m.t === 'leave')).toEqual({ t: 'leave', id: 'char_felipe' });
    expect(isa.inbox.filter((m) => m.t === 'pos')).toHaveLength(1);
    isa.ws.terminate();
  });

  it('limite de mensagens por segundo; mesma pessoa em outra aba fecha a antiga', async () => {
    const isa = await connect('tok_isa');
    const fel = await connect('tok_fel');
    await until(() => isa.inbox.some((m) => m.t === 'join'));
    for (let i = 0; i < LIVE_MAX_PER_SECOND + 15; i++) fel.ws.send(JSON.stringify({ t: 'pos', x: i % 50, y: 1, f: 'down' }));
    await until(() => isa.inbox.filter((m) => m.t === 'pos').length >= LIVE_MAX_PER_SECOND);
    await new Promise((r) => setTimeout(r, 150));
    expect(isa.inbox.filter((m) => m.t === 'pos').length).toBe(LIVE_MAX_PER_SECOND);
    const fel2 = await connect('tok_fel');
    expect(await fel.closed).toBe(4004);
    await until(() => fel2.inbox.some((m) => m.t === 'welcome'));
    expect(live.online.filter((p) => p.id === 'char_felipe')).toHaveLength(1);
    isa.ws.terminate(); fel2.ws.terminate();
  });

  it('aviso de atualização: só com o token do deploy; chega para quem está online e para quem entrar depois', async () => {
    const isa = await connect('tok_isa');
    await until(() => isa.inbox.some((m) => m.t === 'welcome'));
    const bad = await app.inject({ method: 'POST', url: '/api/admin/maintenance', headers: { 'content-type': 'application/json', 'x-deploy-token': 'errado' }, payload: '{"seconds":60}' });
    expect(bad.statusCode).toBe(404);
    const ok = await app.inject({ method: 'POST', url: '/api/admin/maintenance', headers: { 'content-type': 'application/json', 'x-deploy-token': DEPLOY_TOKEN }, payload: '{"seconds":60}' });
    expect(ok.json()).toMatchObject({ ok: true, seconds: 60, online: 1 });
    await until(() => isa.inbox.some((m) => m.t === 'maintenance'));
    expect(isa.inbox.find((m) => m.t === 'maintenance')).toEqual({ t: 'maintenance', seconds: 60 });
    const fel = await connect('tok_fel');
    await until(() => fel.inbox.some((m) => m.t === 'welcome'));
    expect(Number(fel.inbox.find((m) => m.t === 'welcome')!.maintenance)).toBeGreaterThan(50);
    expect((await call('GET', '/api/version')).json()).toMatchObject({ version: 'v-teste' });
    isa.ws.terminate(); fel.ws.terminate();
  });
});

describe('raid em grupo (T93)', () => {
  type Msg = Record<string, unknown> & { t: string };
  const connect = async (token: string) => {
    const ws = await app.injectWS('/api/live');
    const inbox: Msg[] = [];
    ws.on('message', (d: Buffer) => inbox.push(JSON.parse(String(d))));
    ws.send(JSON.stringify({ t: 'hello', token, pos: { x: 10, y: 10, f: 'down' } }));
    return { ws, inbox, send: (m: object) => ws.send(JSON.stringify(m)), last: (t: string) => [...inbox].reverse().find((m) => m.t === t) };
  };
  const until = async (fn: () => boolean) => { for (let i = 0; i < 80 && !fn(); i++) await new Promise((r) => setTimeout(r, 25)); };
  const xpOf = async (token: string) => (await call('GET', '/api/ledger', token)).json().total as number;

  it('dono chama com os próprios chamados; outro entra; dano somado; XP só do dono, uma vez', async () => {
    await webhook(scored('2001', USERS.tok_isa!.userId, 10));
    await webhook(scored('2002', USERS.tok_isa!.userId, 3));
    await webhook(scored('2003', USERS.tok_fel!.userId, 5));
    const isa = await connect('tok_isa');
    const fel = await connect('tok_fel');
    await until(() => !!isa.last('welcome') && !!fel.last('welcome'));

    // não dá para chamar com chamado de outra pessoa
    isa.send({ t: 'raidCreate', tickets: ['2001', '2003'] });
    await until(() => !!isa.last('raidError'));
    expect(String(isa.last('raidError')!.error)).toContain('seus chamados');

    isa.send({ t: 'raidCreate', tickets: ['2001', '2002'] });
    await until(() => !!isa.last('raidLobby') && !!fel.last('raidInvite'));
    const invite = fel.last('raidInvite')!.raid as { raidId: string; host: string; monsters: { ticketId: string; difficulty: string; xp: number }[] };
    expect(invite.host).toBe('char_isabelle');
    expect(invite.monsters.map((m) => [m.ticketId, m.difficulty, m.xp])).toEqual(expect.arrayContaining([['2001', 'BOSS', 100], ['2002', 'MEDIUM', 30]]));

    fel.send({ t: 'raidStart' });                                         // só o dono começa
    await until(() => !!fel.last('raidError'));
    fel.send({ t: 'raidJoin', raidId: invite.raidId });
    await until(() => (isa.last('raidLobby')!.raid as { members: string[] }).members.length === 2);
    isa.send({ t: 'raidStart' });
    await until(() => !!isa.last('raidStart') && !!fel.last('raidStart'));
    const started = fel.last('raidStart')!.raid as { monsters: { ticketId: string; maxHp: number; hp: number }[] };
    const boss = started.monsters.find((m) => m.ticketId === '2001')!;
    expect(boss.maxHp).toBe(Math.round(Math.round(MONSTER_STATS.BOSS.maxHp * 0.6 * 5) * 1.6));  // vida de chefe × 0,6 do campo × 5 da raid × (1 + 0,6 por ajudante)

    const before = await xpOf('tok_isa');
    const felBefore = await xpOf('tok_fel');
    // Só o dono comanda o combate: a posição dos monstros e os golpes dele chegam ao aliado; os do aliado não chegam a ninguém
    fel.send({ t: 'raidMobs', mobs: [{ id: '2001', x: 1, y: 1, a: true }] });
    isa.send({ t: 'raidMobs', mobs: [{ id: '2001', x: 5, y: 6, a: true }] });
    isa.send({ t: 'raidAtk', id: '2001', atk: { pattern: 'x', name: 'x', kind: 'melee', shapes: 'quebra', mult: 999, total: 0.6, critical: false } });   // golpe malformado: não passa
    isa.send({ t: 'raidAtk', id: '2001', atk: { pattern: 'swipe', name: 'Patada', kind: 'melee', shapes: [{ shape: 'circle', x: 5, y: 6, r: 2 }], mult: 1, total: 0.6, critical: false } });
    await until(() => !!fel.last('raidMobs') && !!fel.last('raidAtk'));
    expect(fel.inbox.filter((m) => m.t === 'raidMobs')).toHaveLength(1);
    expect(fel.inbox.filter((m) => m.t === 'raidAtk')).toHaveLength(1);
    expect((fel.last('raidAtk')!.atk as { mult: number }).mult).toBe(1);
    expect((fel.last('raidMobs')!.mobs as { x: number }[])[0]!.x).toBe(5);
    expect(isa.inbox.some((m) => m.t === 'raidMobs')).toBe(false);
    fel.send({ t: 'raidHit', ticketId: '2001', amount: 99999 });           // golpe absurdo: recusado
    let left = boss.hp;
    const hitters = [isa, fel];
    for (let i = 0; left > 0; i++) {
      const amount = Math.min(2000, left);
      hitters[i % 2]!.send({ t: 'raidHit', ticketId: '2001', amount });
      left -= amount;
      await new Promise((r) => setTimeout(r, 40));
    }
    await until(() => !!isa.inbox.find((m) => m.t === 'raidKill' && m.ticketId === '2001'));
    const kill = isa.inbox.find((m) => m.t === 'raidKill' && m.ticketId === '2001')!;
    expect(kill).toMatchObject({ owner: 'char_isabelle', difficulty: 'BOSS' });
    const dmg = kill.dmg as Record<string, number>;
    const shares = kill.shares as Record<string, number>;
    expect(dmg.char_isabelle).toBeGreaterThan(0);                           // o servidor guarda quanto cada um bateu
    expect(dmg.char_felipe).toBeGreaterThan(0);
    // T103: o XP do chamado (100) é dividido pelo dano de cada um, somando exatamente 100
    expect(shares.char_isabelle! + shares.char_felipe!).toBe(100);
    expect(shares.char_felipe).toBe(Math.round((100 * dmg.char_felipe!) / (dmg.char_felipe! + dmg.char_isabelle!)));
    expect(await xpOf('tok_isa')).toBe(before + shares.char_isabelle!);
    expect(await xpOf('tok_fel')).toBe(felBefore + shares.char_felipe!);
    expect((await call('POST', '/api/tickets/2001/claim', 'tok_isa')).json().alreadyClaimed).toBe(true);

    const small = started.monsters.find((m) => m.ticketId === '2002')!;
    for (let left2 = small.hp; left2 > 0; left2 -= 2000) { isa.send({ t: 'raidHit', ticketId: '2002', amount: Math.min(2000, left2) }); await new Promise((r) => setTimeout(r, 40)); }
    await until(() => !!isa.last('raidEnd') && !!fel.last('raidEnd'));
    expect(fel.last('raidEnd')).toMatchObject({ result: 'won' });
    expect(await xpOf('tok_isa')).toBe(before + shares.char_isabelle! + 30);   // o segundo chamado só a dona bateu: 30 inteiros
    isa.ws.terminate(); fel.ws.terminate();
  });

  it('dono sai antes de começar: raid cancelada e o convite some', async () => {
    await webhook(scored('2004', USERS.tok_isa!.userId, 2));
    const isa = await connect('tok_isa');
    const fel = await connect('tok_fel');
    await until(() => !!isa.last('welcome') && !!fel.last('welcome'));
    isa.send({ t: 'raidCreate', tickets: ['2004'] });
    await until(() => !!fel.last('raidInvite'));
    const raidId = (fel.last('raidInvite')!.raid as { raidId: string }).raidId;
    isa.ws.terminate();
    await until(() => fel.inbox.some((m) => m.t === 'raidGone' && m.raidId === raidId));
    fel.send({ t: 'raidJoin', raidId });
    await until(() => !!fel.last('raidError'));
    expect(String(fel.last('raidError')!.error)).toContain('cancelada');
    fel.ws.terminate();
  });
});

describe('antiabuso (T99)', () => {
  const put = (token: string, body: unknown) =>
    app.inject({ method: 'PUT', url: '/api/save', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, payload: JSON.stringify(body) });
  const savedOf = async (token: string) => (await call('GET', '/api/state', token)).json().save as Record<string, any>;
  const flagsOf = async () => (await call('GET', '/api/gm/flags', 'tok_gm')).json() as { characterId: string; kind: string }[];
  const FULL = { pocao_vida: 3, pocao_mana: 3, elixir: 0 };

  it('caça: o balde de tempo limita os pontos, mesmo dentro do limite diário', async () => {
    await db.query(`update tiquest.progress set hunt_bucket = 0, hunt_bucket_at = now(), hunt_date = null, hunt_points = 0 where character_id = 'char_isabelle'`);
    expect((await call('POST', '/api/hunt', 'tok_isa', { points: 6, progress: 0.1 })).json().awarded).toBe(0);     // balde vazio
    await db.query(`update tiquest.progress set hunt_bucket_at = now() - interval '8 minutes' where character_id = 'char_isabelle'`);
    expect((await call('POST', '/api/hunt', 'tok_isa', { points: 10, progress: 0.1 })).json().awarded).toBe(6);    // 8 min × 0,75
    expect((await flagsOf()).some((f) => f.characterId === 'char_isabelle' && f.kind === 'caca_rapida_demais')).toBe(true);
    expect((await call('GET', '/api/gm/flags', 'tok_isa')).statusCode).toBe(403);                                  // só o Mestre vê
  });

  it('carteira: ganho de moedas acima do crédito de tempo é desfeito e vira suspeita', async () => {
    expect((await put('tok_isa', { wallets: { char_isabelle: { gold: 50, items: FULL } }, gear: { char_isabelle: { owned: [], equipped: {} } } })).statusCode).toBe(200);
    expect((await put('tok_isa', { wallets: { char_isabelle: { gold: 900, items: FULL } } })).statusCode).toBe(200);   // 850 cabe nos 1.500 de crédito
    expect((await savedOf('tok_isa')).wallets.char_isabelle.gold).toBe(900);
    await put('tok_isa', { wallets: { char_isabelle: { gold: 5_000_000, items: { ...FULL, elixir: 999 } } } });
    const w = (await savedOf('tok_isa')).wallets.char_isabelle;
    expect(w.gold).toBeLessThan(2000);
    expect(w.items.elixir).toBeLessThan(30);          // 999 elixires viraram o que o crédito paga
    expect((await flagsOf()).some((f) => f.characterId === 'char_isabelle' && f.kind === 'valor_acima_do_tempo')).toBe(true);
  });

  it('equipamento e arma: peça sem moedas e raridade sem melhoria são desfeitas', async () => {
    await db.query(`update tiquest.saves set value_credit = 0, checked_at = now() where character_id = 'char_isabelle'`);
    // sem nenhuma missão aprovada nem chamado fechado, não há melhoria de arma a usar
    await db.query(`delete from tiquest.tickets where character_id = 'char_isabelle'`);
    await db.query(`update tiquest.quests set data = jsonb_set(data, '{status}', '"IN_PROGRESS"') where 'char_isabelle' = any(assigned)`);
    await put('tok_isa', {
      gear: { char_isabelle: { owned: ['sinete_root', 'peca_que_nao_existe'], equipped: { anel: 'sinete_root' } } },
      armory: { char_isabelle: { rarity: { livro: 'epica' }, claimed: [] } },
    });
    const s = await savedOf('tok_isa');
    expect(s.gear.char_isabelle.owned).not.toContain('sinete_root');
    expect(s.gear.char_isabelle.owned).not.toContain('peca_que_nao_existe');
    expect(s.gear.char_isabelle.equipped.anel).toBeUndefined();
    expect(s.armory.char_isabelle.rarity.livro).toBe('comum');
  });

  it('atributos e habilidades: só valem os pontos realmente ganhos', async () => {
    await put('tok_isa', { progress: { char_isabelle: { allocated: { for: 40, vit: 40 }, skillLevels: { frasco_volatil: 10 }, skillPoints: 500, respecs: 0, skillRespecs: 0, skillProgress: 0, huntDay: { date: '', points: 0 } } } });
    const p = (await savedOf('tok_isa')).progress.char_isabelle;
    expect((p.allocated.for ?? 0) + (p.allocated.vit ?? 0)).toBeLessThan(40);     // pediu 80: só fica o que ela ganhou (mês, nível)
    expect(p.skillPoints).toBeLessThan(100);
    const kinds = (await flagsOf()).filter((f) => f.characterId === 'char_isabelle').map((f) => f.kind);
    expect(kinds).toEqual(expect.arrayContaining(['atributos_acima_do_ganho']));
  });
});

describe('raid: comando passa adiante e golpes de todos aparecem (T102)', () => {
  type Msg = Record<string, unknown> & { t: string };
  const connect = async (token: string) => {
    const ws = await app.injectWS('/api/live');
    const inbox: Msg[] = [];
    ws.on('message', (d: Buffer) => inbox.push(JSON.parse(String(d))));
    ws.send(JSON.stringify({ t: 'hello', token, pos: { x: 10, y: 10, f: 'down' } }));
    return { ws, inbox, send: (m: object) => ws.send(JSON.stringify(m)), last: (t: string) => [...inbox].reverse().find((m) => m.t === t) };
  };
  const until = async (fn: () => boolean) => { for (let i = 0; i < 80 && !fn(); i++) await new Promise((r) => setTimeout(r, 25)); };
  const xpOf = async (token: string) => (await call('GET', '/api/ledger', token)).json().total as number;

  it('o dono cai: o aliado assume os monstros, a luta continua e o XP ainda vai para o dono', async () => {
    await webhook(scored('2101', USERS.tok_isa!.userId, 2));
    const isa = await connect('tok_isa');
    const fel = await connect('tok_fel');
    await until(() => !!isa.last('welcome') && !!fel.last('welcome'));
    isa.send({ t: 'raidCreate', tickets: ['2101'] });
    await until(() => !!fel.last('raidInvite'));
    fel.send({ t: 'raidJoin', raidId: (fel.last('raidInvite')!.raid as { raidId: string }).raidId });
    await until(() => (isa.last('raidLobby')?.raid as { members: string[] } | undefined)?.members.length === 2);
    isa.send({ t: 'raidStart' });
    await until(() => !!fel.last('raidStart'));
    // golpe/magia de um aparece para o outro
    fel.send({ t: 'raidFx', fx: [{ t: 'attack', x: 3, y: 4 }], pr: [{ k: 'flecha', c: '#fff', x: 3, y: 4, vx: 8, vy: 0, r: 0.2, l: 1 }], zn: [] });
    await until(() => !!isa.last('raidFx'));
    expect(isa.last('raidFx')).toMatchObject({ id: 'char_felipe' });
    // o dono sai: o aliado vira quem comanda, e só ele manda a posição dos monstros
    isa.send({ t: 'raidLeave' });
    await until(() => !!fel.last('raidLeader'));
    expect(fel.last('raidLeader')).toMatchObject({ id: 'char_felipe' });
    expect(fel.last('raidEnd')).toBeUndefined();
    const hp = (fel.last('raidStart')!.raid as { monsters: { hp: number }[] }).monsters[0]!.hp;
    const before = await xpOf('tok_isa');
    for (let left = hp; left > 0; left -= 2000) { fel.send({ t: 'raidHit', ticketId: '2101', amount: Math.min(2000, left) }); await new Promise((r) => setTimeout(r, 40)); }
    await until(() => !!fel.last('raidEnd'));
    expect(fel.last('raidEnd')).toMatchObject({ result: 'won' });
    expect(await xpOf('tok_isa')).toBe(before + 1);                         // a dona saiu sem bater: leva o mínimo (a linha que marca o chamado)
    expect((fel.last('raidKill')!.shares as Record<string, number>).char_felipe).toBe(19);   // 20 XP: o resto vai para quem lutou
    isa.ws.terminate(); fel.ws.terminate();
  });
});

describe('atributos do zero e ponto de atributo na caça (T105)', () => {
  it('caça dá no máximo 4 pontos de atributo por dia, com balde de tempo', async () => {
    await db.query(`update tiquest.progress set attr_bucket = null, attr_date = null, attr_points = 0 where character_id = 'char_felipe'`);
    expect((await call('POST', '/api/hunt', 'tok_fel', { points: 0, progress: 0, attrPoints: 3, attrProgress: 0.2 })).json().attrAwarded).toBe(3);
    expect((await call('POST', '/api/hunt', 'tok_fel', { points: 0, progress: 0, attrPoints: 3, attrProgress: 0.2 })).json()).toMatchObject({ attrAwarded: 1, attrUsedToday: 4 });
    expect((await call('POST', '/api/hunt', 'tok_fel', { points: 0, progress: 0, attrPoints: 9, attrProgress: 0 })).statusCode).toBe(400);
  });

  it('quem começou do zero pode distribuir os 40 + o que ganhou; mais que isso é desfeito', async () => {
    const put = (body: unknown) => app.inject({ method: 'PUT', url: '/api/save', headers: { authorization: 'Bearer tok_fel', 'content-type': 'application/json' }, payload: JSON.stringify(body) });
    const prog = (allocated: object) => ({ progress: { char_felipe: { attrV2: true, allocated, skillLevels: {}, skillPoints: 0, respecs: 0, skillRespecs: 0, skillProgress: 0, huntDay: { date: '', points: 0 } } } });
    await put(prog({ des: 30, int: 14 }));                                    // 44 = 40 do começo + 4 da caça
    let p = (await call('GET', '/api/state', 'tok_fel')).json().save.progress.char_felipe;
    expect(p.allocated.des + p.allocated.int).toBeGreaterThanOrEqual(44);
    await put(prog({ des: 200, int: 14 }));                                   // muito além
    p = (await call('GET', '/api/state', 'tok_fel')).json().save.progress.char_felipe;
    expect(p.allocated.des + p.allocated.int).toBeLessThan(150);
  });

  it('Árvore de Skills fica no save e volta na próxima carga, só com o que o nível permite', async () => {
    const put = (body: unknown) => app.inject({ method: 'PUT', url: '/api/save', headers: { authorization: 'Bearer tok_fel', 'content-type': 'application/json' }, payload: JSON.stringify(body) });
    await put({ skillTree: { char_felipe: { cav_diagnostico: 1, arq_rotina: 3, cav_prevencao: 1 } } });
    const st = (await call('GET', '/api/state', 'tok_fel')).json();
    const tree = st.save.skillTree.char_felipe as Record<string, number>;
    expect(tree.arq_rotina).toBeUndefined();                                  // nó de outra classe
    if (st.levels.char_felipe >= 2) expect(tree.cav_diagnostico).toBe(1);     // 1 ponto por nível acima do 1
    if (st.levels.char_felipe < 6) expect(tree.cav_prevencao).toBeUndefined(); // supremo: nível 6 e pré-requisitos
    expect(Object.values(tree).reduce((n, r) => n + r, 0)).toBeLessThanOrEqual(Math.max(0, st.levels.char_felipe - 1));
  });
});

describe('um herói, um computador e sumir da vila no painel (T106)', () => {
  type Msg = Record<string, unknown> & { t: string };
  const connect = async (token: string, extra: object = {}) => {
    const ws = await app.injectWS('/api/live');
    const inbox: Msg[] = [];
    const closed: { code?: number } = {};
    ws.on('message', (d: Buffer) => inbox.push(JSON.parse(String(d))));
    ws.on('close', (code: number) => { closed.code = code; });
    ws.send(JSON.stringify({ t: 'hello', token, pos: { x: 10, y: 10, f: 'down' }, ...extra }));
    return { ws, inbox, closed, send: (m: object) => ws.send(JSON.stringify(m)), last: (t: string) => [...inbox].reverse().find((m) => m.t === t) };
  };
  const until = async (fn: () => boolean) => { for (let i = 0; i < 80 && !fn(); i++) await new Promise((r) => setTimeout(r, 25)); };
  const save = (session: string) => app.inject({ method: 'PUT', url: '/api/save', headers: { authorization: 'Bearer tok_fel', 'content-type': 'application/json', 'x-tiquest-session': session }, payload: JSON.stringify({ rewardDays: {} }) });

  it('o mesmo login em outro computador: o antigo é derrubado e não salva mais por cima', async () => {
    const a = await connect('tok_fel', { session: 'pc-a' });
    await until(() => !!a.last('welcome'));
    expect((await save('pc-a')).statusCode).toBe(200);
    const b = await connect('tok_fel', { session: 'pc-b' });
    await until(() => !!b.last('welcome') && a.closed.code !== undefined);
    expect(a.closed.code).toBe(4004);
    expect((await save('pc-a')).statusCode).toBe(409);                        // o computador antigo não atropela o novo
    expect((await save('pc-b')).statusCode).toBe(200);
    b.ws.terminate();
  });

  it('foi para o painel: some da vila dos outros; voltou: aparece de novo', async () => {
    const isa = await connect('tok_isa', { session: 'isa-1' });
    const fel = await connect('tok_fel', { session: 'fel-1', away: true });   // entrou direto no painel
    await until(() => !!isa.last('welcome') && !!fel.last('welcome'));
    expect(isa.inbox.some((m) => m.t === 'join' && m.id === 'char_felipe')).toBe(false);
    fel.send({ t: 'back' });
    await until(() => isa.inbox.some((m) => m.t === 'join' && m.id === 'char_felipe'));
    fel.send({ t: 'away' });
    await until(() => isa.inbox.some((m) => m.t === 'leave' && m.id === 'char_felipe'));
    expect(isa.inbox.some((m) => m.t === 'leave' && m.id === 'char_felipe')).toBe(true);
    isa.ws.terminate(); fel.ws.terminate();
  });
});

describe('raid: conexão cai e volta (T107)', () => {
  type Msg = Record<string, unknown> & { t: string };
  const connect = async (token: string) => {
    const ws = await app.injectWS('/api/live');
    const inbox: Msg[] = [];
    ws.on('message', (d: Buffer) => inbox.push(JSON.parse(String(d))));
    ws.send(JSON.stringify({ t: 'hello', token, pos: { x: 10, y: 10, f: 'down' } }));
    return { ws, inbox, send: (m: object) => ws.send(JSON.stringify(m)), last: (t: string) => [...inbox].reverse().find((m) => m.t === t) };
  };
  const until = async (fn: () => boolean) => { for (let i = 0; i < 80 && !fn(); i++) await new Promise((r) => setTimeout(r, 25)); };

  it('quem cai no meio da luta continua no grupo e, ao voltar, recebe a vida atual; quem não está numa raid fica sabendo', async () => {
    await webhook(scored('2201', USERS.tok_isa!.userId, 5));
    const isa = await connect('tok_isa');
    let fel = await connect('tok_fel');
    await until(() => !!isa.last('welcome') && !!fel.last('welcome'));
    isa.send({ t: 'raidCreate', tickets: ['2201'] });
    await until(() => !!fel.last('raidInvite'));
    fel.send({ t: 'raidJoin', raidId: (fel.last('raidInvite')!.raid as { raidId: string }).raidId });
    await until(() => (isa.last('raidLobby')?.raid as { members: string[] } | undefined)?.members.length === 2);
    isa.send({ t: 'raidStart' });
    await until(() => !!fel.last('raidStart'));
    fel.ws.terminate();                                                      // a conexão do Felipe cai
    await new Promise((r) => setTimeout(r, 100));
    isa.send({ t: 'raidHit', ticketId: '2201', amount: 500 });
    await until(() => !!isa.last('raidHp'));
    expect((isa.last('raidMembers')?.raid as { members: string[] } | undefined)?.members ?? ['char_isabelle', 'char_felipe']).toContain('char_felipe');
    fel = await connect('tok_fel');                                          // volta
    await until(() => !!fel.last('raidResume'));
    const resumed = fel.last('raidResume')!.raid as { members: string[]; monsters: { hp: number; maxHp: number }[] };
    expect(resumed.members).toContain('char_felipe');
    expect(resumed.monsters[0]!.hp).toBe(resumed.monsters[0]!.maxHp - 500);  // vida de agora, com o dano de quem ficou
    isa.ws.terminate(); fel.ws.terminate();
    const dan = await connect('tok_dan');
    await until(() => !!dan.last('welcome'));
    dan.send({ t: 'raidSync' });
    await until(() => !!dan.last('raidMissing'));
    expect(dan.last('raidMissing')).toBeTruthy();
    dan.ws.terminate();
  });
});

describe('teste não grava na produção e teto diário (T150)', () => {
  it('produção recusa gravar o que não vem do jogo de produção; leitura, GRTI e deploy seguem', async () => {
    const web = await buildApp({ db, auth: fakeAuth, logger: false, config: { GRTI_EVENTS_SECRET: SECRET, CORS_ORIGINS: 'https://tiquest.gpsceara.shop,http://localhost:3000', TRUST_PROXY: 'true', LOG_LEVEL: 'silent', PROD_CLIENTS_ONLY: 'true' } });
    const put = (client?: string) => web.inject({ method: 'PUT', url: '/api/save', headers: { authorization: 'Bearer tok_isa', 'content-type': 'application/json', ...(client ? { 'x-tiquest-client': client } : {}) }, payload: JSON.stringify({ rewardDays: {} }) });
    expect((await put()).statusCode).toBe(403);
    expect((await put('dev')).statusCode).toBe(403);
    expect((await put('prod')).statusCode).toBe(200);
    expect((await web.inject({ method: 'GET', url: '/api/state', headers: { authorization: 'Bearer tok_isa' } })).statusCode).toBe(200);
    const raw = JSON.stringify({ event_id: 'x', event_type: 'ticket.scored' });
    expect((await web.inject({ method: 'POST', url: '/api/grti/events', headers: { 'content-type': 'application/json', 'x-signature': 'sha256=00' }, payload: raw })).statusCode).toBe(401);   // passa pela trava, cai na assinatura
    // localhost some da lista de origens em produção
    const cors = await web.inject({ method: 'OPTIONS', url: '/api/save', headers: { origin: 'http://localhost:3000', 'access-control-request-method': 'PUT' } });
    expect(cors.headers['access-control-allow-origin']).toBeUndefined();
    await web.close();
  });

  it('vila ao vivo de produção não aceita versão de teste', async () => {
    const hub2 = new LiveHub(db, fakeAuth, 'v-prod', { prodOnly: true });
    const web = await buildApp({ db, auth: fakeAuth, live: hub2, logger: false, config: { GRTI_EVENTS_SECRET: SECRET, CORS_ORIGINS: '', TRUST_PROXY: 'true', LOG_LEVEL: 'silent' } });
    await web.ready();
    const ws = await web.injectWS('/api/live');
    const closed = new Promise<number>((r) => ws.on('close', (code: number) => r(code)));
    ws.send(JSON.stringify({ t: 'hello', token: 'tok_isa', client: 'dev' }));
    const code = await Promise.race([closed, new Promise<number>((r) => setTimeout(() => r(-1), 3000))]);
    expect(code).toBe(4006);
    hub2.stop();
    ws.terminate();
    await web.close();
  });

  it('teto de valor por dia: depois dele, o ganho do dia é cortado mesmo com crédito por minuto', async () => {
    const put = (gold: number) => app.inject({ method: 'PUT', url: '/api/save', headers: { authorization: 'Bearer tok_dan', 'content-type': 'application/json' }, payload: JSON.stringify({ wallets: { char_dan: { gold, items: { pocao_vida: 3, pocao_mana: 3, elixir: 0 } } } }) });
    const me = (await call('GET', '/api/state', 'tok_dan')).json().me.characterId as string;
    const putMe = (gold: number) => app.inject({ method: 'PUT', url: '/api/save', headers: { authorization: 'Bearer tok_dan', 'content-type': 'application/json' }, payload: JSON.stringify({ wallets: { [me]: { gold, items: { pocao_vida: 3, pocao_mana: 3, elixir: 0 } } } }) });
    void put;
    await putMe(50);
    await db.query(`update tiquest.saves set value_day = current_date, value_day_gain = 9990, value_credit = 1500, checked_at = now() where character_id = $1`, [me]);
    await putMe(1050);                                                     // quer ganhar 1.000; só cabem 10 no dia
    const gold = (await call('GET', '/api/state', 'tok_dan')).json().save.wallets[me].gold as number;
    expect(gold).toBeLessThanOrEqual(60 + 1);
    const flag = (await call('GET', '/api/gm/flags', 'tok_gm')).json().find((f: { characterId: string; kind: string }) => f.characterId === me && f.kind === 'valor_acima_do_tempo');
    expect(flag.detail).toMatchObject({ tetoDoDia: true, moedasEnviadas: 1050 });
  });
});

describe('cache da página depois de atualização (T108)', () => {
  it('index.html nunca fica guardado; /assets fica para sempre', async () => {
    const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const dir = mkdtempSync(join(tmpdir(), 'tiq-pub-'));
    mkdirSync(join(dir, 'assets'));
    writeFileSync(join(dir, 'index.html'), '<html>jogo</html>');
    writeFileSync(join(dir, 'assets', 'index-abc123.js'), 'console.log(1)');
    const web = await buildApp({ db, auth: fakeAuth, logger: false, publicDir: dir, config: { GRTI_EVENTS_SECRET: SECRET, CORS_ORIGINS: '', TRUST_PROXY: 'true', LOG_LEVEL: 'silent' } });
    const raiz = await web.inject({ method: 'GET', url: '/' });
    expect(raiz.statusCode).toBe(200);
    expect(raiz.headers['cache-control']).toContain('no-store');
    const rota = await web.inject({ method: 'GET', url: '/mundo' });
    expect(rota.headers['cache-control']).toContain('no-store');
    const js = await web.inject({ method: 'GET', url: '/assets/index-abc123.js' });
    expect(js.headers['cache-control']).toContain('immutable');
    await web.close();
  });
});

describe('XP da raid dividido pelo dano (T103)', () => {
  it('proporcional, soma exata e o dono com pelo menos 1', async () => {
    const { splitXp } = await import('../src/raid');
    expect(splitXp(100, 'a', { a: 4000, b: 6000 })).toEqual({ a: 40, b: 60 });
    expect(splitXp(10, 'a', { a: 1, b: 1, c: 1 })).toMatchObject({ a: expect.any(Number) });
    expect(Object.values(splitXp(10, 'a', { a: 1, b: 1, c: 1 })).reduce((x, y) => x + y, 0)).toBe(10);
    expect(splitXp(20, 'a', { b: 5000 })).toEqual({ a: 1, b: 19 });
    expect(splitXp(30, 'a', {})).toEqual({ a: 30 });
  });
});

describe('equipamento vestido é público (T101)', () => {
  it('o colega vê as peças que o herói está usando', async () => {
    const r = await app.inject({ method: 'PUT', url: '/api/save', headers: { authorization: 'Bearer tok_fel', 'content-type': 'application/json' },
      payload: JSON.stringify({ gear: { char_felipe: { owned: ['sandalias_homeoffice'], equipped: { botas: 'sandalias_homeoffice' } } } }) });
    expect(r.statusCode).toBe(200);
    const st = (await call('GET', '/api/state', 'tok_isa')).json();
    expect(st.characters.find((c: { id: string }) => c.id === 'char_felipe').gear).toEqual({ botas: 'sandalias_homeoffice' });
    expect(JSON.stringify(st.characters.find((c: { id: string }) => c.id === 'char_felipe'))).not.toContain('owned');   // só o que está vestido
  });
});

describe('raid: todo golpe real do motor passa na conferência do servidor (T100)', () => {
  it('golpes de todos os tipos de monstro cabem no esquema do raidAtk', async () => {
    const { createHunt, step, IDLE_INPUT } = await import('../../../src/domain/arena');
    const { monsterFromQuest } = await import('../../../src/domain/monsters');
    const { SEED_CHARACTERS } = await import('../../../src/domain/seed');
    const { RaidMsg } = await import('../src/raid');
    let seen = 0;
    for (const [i, diff] of (['EASY', 'MEDIUM', 'HARD', 'BOSS'] as const).entries()) {
      for (const title of ['Impressora travada', 'VPN caiu', 'Senha do e-mail', 'Servidor lento', 'Backup falhou', 'Rede Wi-Fi']) {
        const s = createHunt({
          character: SEED_CHARACTERS[0]!, level: 5, seed: 7 + i, capLeft: 0, field: true,
          tickets: [{ ...monsterFromQuest({ id: 'grti:1', title, region: 'Torre', difficulty: diff }), xp: 1 }],
        });
        const m = s.enemies.find((e) => e.questId)!;
        m.aggro = true;
        for (let t = 0; t < 1200; t++) {
          s.hero.hp = s.hero.maxHp;                                         // o herói não cai: só queremos ver os golpes
          m.x = s.hero.x + (t % 400 < 200 ? 1.5 : 6); m.y = s.hero.y;
          for (const ev of step(s, IDLE_INPUT, 1 / 30)) {
            if (ev.t !== 'eatk') continue;
            seen += 1;
            const r = RaidMsg.safeParse({ t: 'raidAtk', id: '1', atk: ev.atk });
            expect(r.success, JSON.stringify(ev.atk)).toBe(true);
          }
          if (s.phase !== 'fight') break;
        }
      }
    }
    expect(seen).toBeGreaterThan(20);
  });
});
