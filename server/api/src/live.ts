import type { WebSocket } from 'ws';
import { z } from 'zod';
import type { AuthVerifier } from './auth.js';
import type { Db } from './db.js';
import { characterOf } from './state.js';
import { RaidManager, RaidMsg } from './raid.js';

/**
 * Vila ao vivo (T92): cada jogador online abre um WebSocket. O servidor guarda onde cada herói está (casa e direção)
 * e repassa os passos para os outros. Quem fecha o jogo sai da vila na hora.
 *
 * Também avisa todo mundo de atualização (contagem regressiva antes do deploy) e diz a versão do servidor, para o
 * jogo recarregar sozinho quando a versão nova subir.
 */
type Facing = 'up' | 'down' | 'left' | 'right';
export type LivePos = { x: number; y: number; f: Facing };
/** `away`: conectado, mas fora da vila (no painel): não aparece para os outros. */
type Peer = { socket: WebSocket; characterId: string; pos: LivePos; window: number[]; away: boolean };

const Pos = z.object({ x: z.number().int().min(0).max(500), y: z.number().int().min(0).max(500), f: z.enum(['up', 'down', 'left', 'right']) });
const Hello = z.object({ t: z.literal('hello'), token: z.string().min(1).max(4096), client: z.enum(['prod', 'dev']).optional(), pos: Pos.optional(), session: z.string().max(64).optional(), away: z.boolean().optional() });
const Move = z.object({ t: z.literal('pos') }).merge(Pos);

/** Limite de mensagens por segundo de cada jogador (um passo por casa já fica bem abaixo disso). */
export const LIVE_MAX_PER_SECOND = 40;
const HELLO_TIMEOUT_MS = 5000;
const PING_MS = 25_000;                                                 // o Cloudflare fecha WebSocket parado por 100 s

export class LiveHub {
  private peers = new Map<string, Peer>();
  /** Sessão (aba/computador) que está valendo para cada herói: a última que entrou. As outras não salvam. */
  private sessions = new Map<string, string>();
  private watchers = new Set<WebSocket>();                              // Mestre sem herói: vê, mas não aparece
  private maintenanceAt: number | null = null;
  private pinger: NodeJS.Timeout;
  readonly raids: RaidManager;

  /** `prodOnly` (T148): só o jogo de produção entra na vila ao vivo e na raid (o teste não dá golpe que vira XP). */
  constructor(private db: Db, private auth: AuthVerifier, readonly version: string, private opts: { prodOnly?: boolean } = {}) {
    this.raids = new RaidManager(db, {
      sendTo: (id, msg) => { const p = this.peers.get(id); if (p) this.send(p.socket, msg); },
      broadcast: (msg, except) => this.broadcast(msg, except),
    });
    this.pinger = setInterval(() => {
      for (const p of this.peers.values()) p.socket.ping();
      for (const w of this.watchers) w.ping();
    }, PING_MS);
    this.pinger.unref?.();
  }

  stop() {
    clearInterval(this.pinger);
    for (const p of this.peers.values()) p.socket.close(1001, 'servidor reiniciando');
    for (const w of this.watchers) w.close(1001, 'servidor reiniciando');
  }

  get online() {
    return [...this.peers.values()].filter((p) => !p.away).map((p) => ({ id: p.characterId, ...p.pos }));
  }

  /** Nova conexão: espera o `hello` com o token do GRTI antes de entrar na vila. */
  accept(socket: WebSocket) {
    let joined: Peer | null = null;
    let watching = false;
    let pending = false;                                                 // conferindo o token: ignora o que chegar no meio
    const timer = setTimeout(() => { if (!joined && !watching) socket.close(4001, 'sem login'); }, HELLO_TIMEOUT_MS);

    socket.on('message', (raw) => {
      let msg: unknown;
      try { msg = JSON.parse(String(raw)); } catch { return socket.close(4002, 'mensagem inválida'); }

      if (!joined && !watching) {
        if (pending) return;
        const h = Hello.safeParse(msg);
        if (!h.success) return socket.close(4002, 'mensagem inválida');
        if (this.opts.prodOnly && h.data.client !== 'prod') return socket.close(4006, 'versão de teste não entra na produção');
        pending = true;
        void this.join(socket, h.data.token, h.data.pos, h.data.session, h.data.away).then((r) => {
          pending = false;
          clearTimeout(timer);
          if (r === 'denied') return socket.close(4003, 'não autorizado');
          if (r === 'watcher') watching = true;
          else joined = r;
        });
        return;
      }
      if (!joined) return;
      const kind = (msg as { t?: unknown })?.t;
      // Raid (T93): golpes têm limite próprio, no gerenciador; o resto conta no limite geral.
      if (kind === 'raidHit' || kind === 'raidCreate' || kind === 'raidJoin' || kind === 'raidLeave' || kind === 'raidStart' || kind === 'raidSync') {
        const rm = RaidMsg.safeParse(msg);
        if (rm.success) void this.raids.handle(joined.characterId, rm.data).catch(() => {});
        return;
      }
      const now = Date.now();
      joined.window = joined.window.filter((t) => now - t < 1000);
      if (joined.window.length >= LIVE_MAX_PER_SECOND) return;            // excesso: ignora (não derruba)
      joined.window.push(now);
      if (kind === 'raidPos' || kind === 'raidMobs' || kind === 'raidAtk' || kind === 'raidFx') {
        const rm = RaidMsg.safeParse(msg);
        if (rm.success) void this.raids.handle(joined.characterId, rm.data);
        return;
      }
      // Saiu da vila para o painel (ou voltou): some/aparece para os outros, sem desligar.
      if (kind === 'away' || kind === 'back') {
        const away = kind === 'away';
        if (joined.away === away) return;
        joined.away = away;
        if (away) this.broadcast({ t: 'leave', id: joined.characterId }, joined.characterId);
        else this.broadcast({ t: 'join', id: joined.characterId, ...joined.pos }, joined.characterId);
        return;
      }
      const m = Move.safeParse(msg);
      if (!m.success) return;
      joined.pos = { x: m.data.x, y: m.data.y, f: m.data.f };
      if (!joined.away) this.broadcast({ t: 'pos', id: joined.characterId, ...joined.pos }, joined.characterId);
    });

    socket.on('close', () => {
      clearTimeout(timer);
      this.watchers.delete(socket);
      if (joined && this.peers.get(joined.characterId)?.socket === socket) {
        this.peers.delete(joined.characterId);
        this.raids.disconnect(joined.characterId);                    // na luta: espera a volta (T107)
        this.broadcast({ t: 'leave', id: joined.characterId });
      }
    });
  }

  private async join(socket: WebSocket, token: string, pos?: LivePos, session?: string, away = false): Promise<Peer | 'watcher' | 'denied'> {
    const actor = await this.auth.verify(token).catch(() => null);
    if (!actor) return 'denied';
    const me = await characterOf(this.db, actor.userId);
    const welcome = (you: string | null) => this.send(socket, {
      t: 'welcome', you, version: this.version, online: this.online.filter((p) => p.id !== you), raids: this.raids.openLobbies(),
      ...(this.maintenanceAt ? { maintenance: Math.max(0, Math.round((this.maintenanceAt - Date.now()) / 1000)) } : {}),
    });
    if (!me) {
      if (!actor.isMaster) return 'denied';
      this.watchers.add(socket);
      welcome(null);
      return 'watcher';
    }
    // Mesmo herói em outra aba: a aba nova assume, a antiga sai.
    const old = this.peers.get(me);
    if (old) old.socket.close(4004, 'aberto em outra aba');
    if (session) this.sessions.set(me, session);
    const peer: Peer = { socket, characterId: me, pos: pos ?? { x: 0, y: 0, f: 'down' }, window: [], away };
    this.peers.set(me, peer);
    welcome(me);
    this.raids.resume(me);                                              // voltou no meio de uma raid: segue nela
    if (old && !old.away) this.broadcast({ t: 'leave', id: me }, me);
    if (!away) this.broadcast({ t: 'join', id: me, ...peer.pos }, me);
    return peer;
  }

  /** A sessão que vale para o herói agora (a última aba/computador que entrou). */
  activeSession(characterId: string): string | undefined {
    return this.sessions.get(characterId);
  }

  /** Aviso de atualização: todo mundo vê a contagem regressiva; quem entrar depois também. */
  announceMaintenance(seconds: number) {
    this.maintenanceAt = Date.now() + seconds * 1000;
    this.broadcast({ t: 'maintenance', seconds });
  }

  private send(socket: WebSocket, msg: object) {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(msg));
  }

  broadcast(msg: object, except?: string) {
    const data = JSON.stringify(msg);
    for (const p of this.peers.values()) if (p.characterId !== except && p.socket.readyState === p.socket.OPEN) p.socket.send(data);
    for (const w of this.watchers) if (w.readyState === w.OPEN) w.send(data);
  }
}
