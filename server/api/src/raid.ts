import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Db } from './db.js';
import { difficultyFromPoints, xpFromPoints } from './domain.js';
import { MONSTER_STATS } from '../../../src/domain/monsters';
import { FIELD_RULES } from '../../../src/domain/arena';

/**
 * Raid em grupo (T93). Quem chama escolhe 1 ou mais monstros DOS SEUS chamados prontos (fechados, pontuados e ainda
 * sem XP). Quem está online recebe o convite; quem entrar luta contra os mesmos monstros, com a vida guardada AQUI e
 * descontada pelo dano de todos. Cada monstro derrotado dá o XP do chamado SÓ ao dono (é trabalho dele no PDI); quem
 * ajudou ganha o recreativo da arena (moedas, itens, pontos de habilidade).
 */
export const RAID_RULES = {
  maxMonsters: 5,
  maxMembers: 5,
  /** Vida extra por participante além do dono (mais gente, monstro mais forte). */
  hpPerExtraMember: 0.6,
  /** Na raid o monstro de cada chamado tem 5× a vida do Campo dos Chamados (balanceamento T100). */
  hpMult: 5,
  /** Teto de dano por golpe e de golpes por segundo (o combate roda no navegador). */
  maxHit: 2000,
  maxHitsPerSecond: 30,
  lobbyTtlMs: 5 * 60_000,
  /** Conexão caiu no meio da luta: espera este tempo para a pessoa voltar antes de tirá-la da raid (T107). */
  reconnectGraceMs: 30_000,
} as const;

type Difficulty = keyof typeof MONSTER_STATS;
export type RaidMonster = {
  ticketId: string; questId: string; title: string; region: string; points: number; difficulty: Difficulty;
  xp: number; baseHp: number; maxHp: number; hp: number; dead: boolean;
};
type Raid = {
  id: string; host: string;
  /** Quem comanda os monstros agora: o dono; se ele cair ou sair, o próximo do grupo (o XP continua do dono). */
  leader: string;
  monsters: RaidMonster[]; members: string[]; state: 'lobby' | 'fight' | 'done';
  createdAt: number; hits: Map<string, number[]>;
  /** Dano de cada participante em cada monstro (quem ajudou ganha a parte da recompensa). */
  damage: Map<string, Map<string, number>>;
  /** Quem está sem conexão agora (e desde quando). Continua no grupo até o prazo de volta acabar. */
  offline: Map<string, ReturnType<typeof setTimeout>>;
};

export interface RaidIO {
  sendTo(characterId: string, msg: object): void;
  broadcast(msg: object, except?: string): void;
}

const num = (min: number, max: number) => z.number().finite().min(min).max(max);
const Vec = z.object({ x: num(-2, 2), y: num(-2, 2) });
const Pt = { x: num(-10, 210), y: num(-10, 210) };
/** Golpe do monstro como o motor descreve (o aliado repete): tudo com limites, para um dono malicioso não derrubar ninguém. */
const Attack = z.object({
  pattern: z.string().max(40), name: z.string().max(60), kind: z.enum(['melee', 'heavy', 'ranged', 'charge']),
  shapes: z.array(z.discriminatedUnion('shape', [
    z.object({ shape: z.literal('circle'), ...Pt, r: num(0, 20) }),
    z.object({ shape: z.literal('cone'), ...Pt, dir: Vec, range: num(0, 20), angle: num(0, 360) }),
    z.object({ shape: z.literal('line'), ...Pt, dir: Vec, length: num(0, 30), width: num(0, 5) }),
    z.object({ shape: z.literal('ring'), ...Pt, r0: num(0, 20), r1: num(0, 25) }),
    z.object({ shape: z.literal('safe'), safes: z.array(z.object({ ...Pt, r: num(0, 10) })).max(4) }),
  ])).min(1).max(8),
  mult: num(0, 5), total: num(0.1, 4), critical: z.boolean(),
}).strict();

export const RaidMsg = z.discriminatedUnion('t', [
  z.object({ t: z.literal('raidCreate'), tickets: z.array(z.string().min(1).max(100)).min(1).max(RAID_RULES.maxMonsters) }),
  z.object({ t: z.literal('raidJoin'), raidId: z.string().uuid() }),
  z.object({ t: z.literal('raidLeave') }),
  z.object({ t: z.literal('raidStart') }),
  /** Voltou a conexão no meio da luta: ainda estou na raid? (T107) */
  z.object({ t: z.literal('raidSync') }),
  z.object({ t: z.literal('raidHit'), ticketId: z.string().min(1).max(100), amount: z.number().int().min(1).max(RAID_RULES.maxHit) }),
  z.object({ t: z.literal('raidPos'), x: z.number().min(0).max(200), y: z.number().min(0).max(200) }),
  /** Só o dono: onde estão os monstros dos chamados (o combate dos aliados repete isto). */
  z.object({ t: z.literal('raidMobs'), mobs: z.array(z.object({ id: z.string().min(1).max(100), x: z.number().min(0).max(200), y: z.number().min(0).max(200), a: z.boolean() })).max(RAID_RULES.maxMonsters) }),
  /** Só o dono: um monstro começou um golpe. */
  z.object({ t: z.literal('raidAtk'), id: z.string().min(1).max(100), atk: Attack }),
  /** Qualquer um: o que o herói fez (golpes, magias, disparos), só para os outros verem. O dano já foi pelo raidHit. */
  z.object({
    t: z.literal('raidFx'),
    fx: z.array(z.record(z.unknown())).max(24),
    pr: z.array(z.object({ k: z.string().max(30), c: z.string().max(12), x: num(-5, 205), y: num(-5, 205), vx: num(-60, 60), vy: num(-60, 60), r: num(0, 2), l: num(0, 4), e: num(0, 6).optional(), lob: z.boolean().optional(), h: z.boolean().optional() })).max(12),
    zn: z.array(z.object({ k: z.string().max(30), c: z.string().max(12), x: num(-5, 205), y: num(-5, 205), r: num(0, 8), d: num(0, 15) })).max(4),
  }),
]);
export type RaidMsg = z.infer<typeof RaidMsg>;

const pct = (dmg: Record<string, number>, who: string) => {
  const total = Object.values(dmg).reduce((a, b) => a + b, 0);
  return total > 0 ? Math.round(((dmg[who] ?? 0) / total) * 100) : 0;
};

/**
 * Divide o XP do chamado pelo dano de cada um (T103). Soma exata (sobras vão para as maiores frações); o dono leva
 * pelo menos 1 (a linha dele marca o chamado como coletado). Sem dano registrado, tudo vai para o dono.
 */
export function splitXp(total: number, owner: string, dmg: Record<string, number>): Record<string, number> {
  const entries = Object.entries(dmg).filter(([, d]) => d > 0);
  const sum = entries.reduce((a, [, d]) => a + d, 0);
  if (total <= 0) return { [owner]: 0 };
  if (sum <= 0) return { [owner]: total };
  const raw = entries.map(([who, d]) => ({ who, v: (total * d) / sum }));
  const out: Record<string, number> = Object.fromEntries(raw.map((x) => [x.who, Math.floor(x.v)]));
  let left = total - Object.values(out).reduce((a, b) => a + b, 0);
  for (const x of [...raw].sort((a, b) => (b.v % 1) - (a.v % 1))) { if (left <= 0) break; out[x.who]! += 1; left -= 1; }
  if (!out[owner]) {
    const top = Object.keys(out).filter((k) => k !== owner).sort((a, b) => out[b]! - out[a]!)[0];
    if (top && out[top]! > 1) out[top]! -= 1;
    out[owner] = 1;
  }
  return Object.fromEntries(Object.entries(out).filter(([k, v]) => v > 0 || k === owner));
}

export class RaidManager {
  private raids = new Map<string, Raid>();
  private byMember = new Map<string, string>();

  constructor(private db: Db, private io: RaidIO) {}

  /** Raids esperando gente (para quem acabou de entrar na vila ver os convites). */
  openLobbies() {
    return [...this.raids.values()].filter((r) => r.state === 'lobby').map((r) => this.summary(r));
  }

  private summary(r: Raid) {
    return {
      raidId: r.id, host: r.host, leader: r.leader, state: r.state, members: r.members,
      monsters: r.monsters.map(({ ticketId, questId, title, region, points, difficulty, xp, maxHp, hp, dead }) => ({ ticketId, questId, title, region, points, difficulty, xp, maxHp, hp, dead })),
    };
  }

  private toMembers(r: Raid, msg: object, except?: string) {
    for (const m of r.members) if (m !== except) this.io.sendTo(m, msg);
  }

  private fail(who: string, error: string) {
    this.io.sendTo(who, { t: 'raidError', error });
  }

  async handle(who: string, msg: RaidMsg) {
    switch (msg.t) {
      case 'raidCreate': return this.create(who, msg.tickets);
      case 'raidJoin': return this.join(who, msg.raidId);
      case 'raidLeave': return this.leave(who);
      case 'raidStart': return this.start(who);
      case 'raidSync': return this.resume(who, true);
      case 'raidHit': return this.hit(who, msg.ticketId, msg.amount);
      case 'raidPos': {
        const r = this.raidOf(who);
        if (r?.state === 'fight') this.toMembers(r, { t: 'raidPos', id: who, x: msg.x, y: msg.y }, who);
        return;
      }
      case 'raidFx': {
        const r = this.raidOf(who);
        if (r?.state === 'fight') this.toMembers(r, { ...msg, id: who }, who);     // golpes e magias de cada um, para os outros verem
        return;
      }
      case 'raidMobs': case 'raidAtk': {
        const r = this.raidOf(who);
        if (r?.state === 'fight' && r.leader === who) this.toMembers(r, msg, who);    // só quem comanda manda no combate
        return;
      }
    }
  }

  private raidOf(who: string) {
    const id = this.byMember.get(who);
    return id ? this.raids.get(id) : undefined;
  }

  private async create(host: string, ticketIds: string[]) {
    this.expire();
    if (this.raidOf(host)) return this.fail(host, 'Você já está numa raid.');
    const ids = [...new Set(ticketIds)];
    const { rows } = await this.db.query<{ ticket_id: string; title_short: string | null; category: string | null; points: number | null }>(
      `select t.ticket_id, t.title_short, t.category, t.points from tickets t
       where t.character_id = $1 and t.ticket_id = any($2) and t.status = 'CLOSED'
         and not exists (select 1 from xp_ledger l where l.character_id = t.character_id and l.source_type = 'QUEST' and l.source_id = 'grti:' || t.ticket_id)`,
      [host, ids]);
    if (rows.length !== ids.length) return this.fail(host, 'Só dá para chamar raid com os seus chamados prontos (fechados e ainda sem XP).');
    if (this.raidOf(host)) return this.fail(host, 'Você já está numa raid.');      // dois cliques seguidos
    const monsters: RaidMonster[] = rows.map((t) => {
      const points = t.points ?? 0;
      const difficulty = difficultyFromPoints(points);
      const baseHp = Math.round(MONSTER_STATS[difficulty].maxHp * FIELD_RULES.hpMult * RAID_RULES.hpMult);
      return {
        ticketId: t.ticket_id, questId: `grti:${t.ticket_id}`, title: t.title_short || t.category || 'Chamado do GRTI',
        region: t.category || 'Torre dos Chamados', points, difficulty, xp: xpFromPoints(points), baseHp, maxHp: baseHp, hp: baseHp, dead: false,
      };
    });
    const r: Raid = { id: randomUUID(), host, leader: host, monsters, members: [host], state: 'lobby', createdAt: Date.now(), hits: new Map(), damage: new Map(), offline: new Map() };
    this.raids.set(r.id, r);
    this.byMember.set(host, r.id);
    this.io.sendTo(host, { t: 'raidLobby', raid: this.summary(r) });
    this.io.broadcast({ t: 'raidInvite', raid: this.summary(r) }, host);
  }

  private join(who: string, raidId: string) {
    this.expire();
    const r = this.raids.get(raidId);
    if (!r || r.state !== 'lobby') return this.fail(who, 'Essa raid já começou ou foi cancelada.');
    if (this.raidOf(who)) return this.fail(who, 'Você já está numa raid.');
    if (r.members.length >= RAID_RULES.maxMembers) return this.fail(who, 'A raid está cheia.');
    r.members.push(who);
    this.byMember.set(who, r.id);
    this.toMembers(r, { t: 'raidLobby', raid: this.summary(r) });
    this.io.broadcast({ t: 'raidUpdate', raid: this.summary(r) });
  }

  /**
   * Conexão caiu (T107). No meio da luta, a pessoa continua no grupo por um tempo: se voltar, segue de onde estava.
   * Quem comandava os monstros passa o comando na hora (eles não podem ficar parados).
   */
  disconnect(who: string) {
    const r = this.raidOf(who);
    if (!r) return;
    if (r.state !== 'fight') return this.leave(who);
    if (r.offline.has(who)) return;
    r.offline.set(who, setTimeout(() => { r.offline.delete(who); this.leave(who); }, RAID_RULES.reconnectGraceMs));
    const online = r.members.filter((m) => !r.offline.has(m));
    if (who === r.leader && online.length) {
      r.leader = online[0]!;
      this.toMembers(r, { t: 'raidLeader', id: r.leader });
    }
  }

  /** Voltou a conexão: se ainda está na raid, recebe a vida atual dos monstros e quem comanda; senão, fica sabendo que acabou. */
  resume(who: string, asked = false) {
    const r = this.raidOf(who);
    if (!r) { if (asked) this.io.sendTo(who, { t: 'raidMissing' }); return; }
    const t = r.offline.get(who);
    if (t) { clearTimeout(t); r.offline.delete(who); }
    if (r.state === 'fight') this.io.sendTo(who, { t: 'raidResume', raid: this.summary(r) });
  }

  /** Saiu da raid (ou fechou o jogo). Se o dono sai antes de começar, a raid é cancelada. */
  leave(who: string) {
    const r = this.raidOf(who);
    if (!r) return;
    const t = r.offline.get(who);
    if (t) { clearTimeout(t); r.offline.delete(who); }
    this.byMember.delete(who);
    r.members = r.members.filter((m) => m !== who);
    if (r.state === 'lobby' && who === r.host) return this.close(r, 'cancelled');
    if (r.members.length === 0) return this.close(r, 'abandoned');
    // Quem comandava caiu ou saiu: o próximo do grupo (com conexão) assume os monstros e a luta continua.
    if (r.state === 'fight' && who === r.leader) {
      r.leader = r.members.find((m) => !r.offline.has(m)) ?? r.members[0]!;
      this.toMembers(r, { t: 'raidLeader', id: r.leader });
    }
    this.toMembers(r, { t: r.state === 'lobby' ? 'raidLobby' : 'raidMembers', raid: this.summary(r) });
    if (r.state === 'lobby') this.io.broadcast({ t: 'raidUpdate', raid: this.summary(r) });
  }

  private start(who: string) {
    const r = this.raidOf(who);
    if (!r || r.host !== who) return this.fail(who, 'Só quem chamou a raid pode começar.');
    if (r.state !== 'lobby') return;
    const scale = 1 + RAID_RULES.hpPerExtraMember * (r.members.length - 1);
    for (const m of r.monsters) m.maxHp = m.hp = Math.round(m.baseHp * scale);
    r.state = 'fight';
    this.toMembers(r, { t: 'raidStart', raid: this.summary(r) });
    this.io.broadcast({ t: 'raidGone', raidId: r.id });                           // convite some para quem não entrou
  }

  private async hit(who: string, ticketId: string, amount: number) {
    const r = this.raidOf(who);
    if (!r || r.state !== 'fight') return;
    const now = Date.now();
    const recent = (r.hits.get(who) ?? []).filter((t) => now - t < 1000);
    if (recent.length >= RAID_RULES.maxHitsPerSecond) return;                     // acima do teto: ignorado
    recent.push(now);
    r.hits.set(who, recent);
    const m = r.monsters.find((x) => x.ticketId === ticketId);
    if (!m || m.dead) return;
    const dealt = Math.min(amount, m.hp);
    m.hp = Math.max(0, m.hp - amount);
    const mine = r.damage.get(m.ticketId) ?? new Map<string, number>();
    mine.set(who, (mine.get(who) ?? 0) + dealt);
    r.damage.set(m.ticketId, mine);
    this.toMembers(r, { t: 'raidHp', ticketId, hp: m.hp, maxHp: m.maxHp, by: who, amount: dealt });
    if (m.hp > 0) return;
    m.dead = true;
    const dmg = Object.fromEntries(r.damage.get(m.ticketId) ?? []);
    const shares = await this.awardSplit(r.host, m, dmg).catch(() => ({} as Record<string, number>));
    this.toMembers(r, { t: 'raidKill', ticketId, by: who, owner: r.host, xp: shares[r.host] ?? 0, shares, difficulty: m.difficulty, dmg });
    if (r.monsters.every((x) => x.dead)) this.close(r, 'won');
  }

  /**
   * XP do chamado dividido pelo dano (T103): cada um leva a sua parte, uma única vez. A linha do dono usa a mesma
   * chave da coleta normal (marca o chamado como coletado); a de quem ajudou usa `raid:<chamado>`. Tudo numa transação.
   */
  private async awardSplit(owner: string, m: RaidMonster, dmg: Record<string, number>): Promise<Record<string, number>> {
    const shares = splitXp(m.xp, owner, dmg);
    const c = await this.db.connect();
    try {
      await c.query('begin');
      const ins = await c.query(
        `insert into xp_ledger (id, character_id, source_type, source_id, amount, reason, approved_by)
         select $1, $2, 'QUEST', $3, $4, $5, 'grti'
         where exists (select 1 from tickets where ticket_id = $6 and character_id = $2 and status = 'CLOSED')
         on conflict (character_id, source_type, source_id) do nothing`,
        [`xp_${owner}::QUEST::${m.questId}`, owner, m.questId, shares[owner]!, `Monstro do chamado derrotado em raid: ${m.title} (${m.points} pts, ${pct(dmg, owner)}% do dano)`, m.ticketId]);
      if (!ins.rowCount) { await c.query('rollback'); return {}; }                 // já coletado: ninguém ganha de novo
      for (const [who, amount] of Object.entries(shares)) {
        if (who === owner || amount <= 0) continue;
        await c.query(
          `insert into xp_ledger (id, character_id, source_type, source_id, amount, reason, approved_by)
           values ($1, $2, 'QUEST', $3, $4, $5, 'grti') on conflict (character_id, source_type, source_id) do nothing`,
          [`xp_${who}::QUEST::raid:${m.ticketId}`, who, `raid:${m.ticketId}`, amount, `Raid: ajudou a derrotar ${m.title} (${m.points} pts, ${pct(dmg, who)}% do dano)`]);
      }
      await c.query('commit');
      return shares;
    } catch (e) {
      await c.query('rollback').catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
  }

  private close(r: Raid, result: 'won' | 'cancelled' | 'abandoned') {
    r.state = 'done';
    for (const t of r.offline.values()) clearTimeout(t);
    r.offline.clear();
    this.toMembers(r, { t: 'raidEnd', raidId: r.id, result });
    for (const m of r.members) this.byMember.delete(m);
    this.raids.delete(r.id);
    this.io.broadcast({ t: 'raidGone', raidId: r.id });
  }

  private expire() {
    const now = Date.now();
    for (const r of [...this.raids.values()]) if (r.state === 'lobby' && now - r.createdAt > RAID_RULES.lobbyTtlMs) this.close(r, 'cancelled');
  }
}
