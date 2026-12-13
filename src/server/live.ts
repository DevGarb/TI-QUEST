import { create } from 'zustand';
import { gameBus, type LiveSpot } from '../game/bus';
import { accessToken } from './auth';
import { API_BASE, CLIENT_KIND } from './config';
import { forceUpdate, scheduleUpdate } from './update';
import { isKicked, markKicked, onKicked, SESSION_ID } from './session';
import type { EnemyAttack, GhostShot, GhostZone } from '../domain/arena';
import type { Character } from '../domain/types';
import { useGame } from '../store/gameStore';

/**
 * Vila ao vivo (T92): conexão WebSocket com o servidor. Manda os passos do herói e recebe os dos colegas online.
 * Também recebe o aviso de atualização (contagem regressiva) e a versão do servidor: quando sobe versão nova,
 * o jogo salva e recarrega sozinho.
 */
export type LivePeer = LiveSpot & { id: string };

/** Raid em grupo (T93): monstro (chamado do dono) com a vida guardada no servidor. */
export type RaidMonster = { ticketId: string; questId: string; title: string; region: string; points: number; difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'BOSS'; xp: number; maxHp: number; hp: number; dead: boolean };
export type RaidInfo = { raidId: string; host: string; leader?: string; state: 'lobby' | 'fight' | 'done'; members: string[]; monsters: RaidMonster[] };
export type RaidEvent =
  | { t: 'raidHp'; ticketId: string; hp: number; maxHp: number; by: string; amount?: number }
  | { t: 'raidKill'; ticketId: string; by: string; owner: string; xp: number; shares?: Record<string, number>; difficulty?: RaidMonster['difficulty']; dmg?: Record<string, number> }
  | { t: 'raidMobs'; mobs: { id: string; x: number; y: number; a: boolean }[] }
  | { t: 'raidAtk'; id: string; atk: EnemyAttack }
  | { t: 'raidLeader'; id: string }
  /** Voltou a conexão no meio da luta (T107): vida atual dos monstros e quem comanda. */
  | { t: 'raidResume'; raid: RaidInfo }
  /** Voltou a conexão, mas a raid já acabou ou a pessoa ficou fora tempo demais. */
  | { t: 'raidMissing' }
  | { t: 'raidFx'; id: string; fx: Record<string, unknown>[]; pr: GhostShot[]; zn: GhostZone[] }
  | { t: 'raidPos'; id: string; x: number; y: number }
  | { t: 'raidEnd'; raidId: string; result: 'won' | 'cancelled' | 'abandoned' };

type LiveState = {
  connected: boolean;
  online: Record<string, LivePeer>;
  /** Hora (ms) em que a atualização começa; null = nenhuma marcada. */
  maintenanceAt: number | null;
  /** Versão nova no ar: recarregando. */
  reloading: boolean;
  /** O mesmo herói foi aberto em outra aba (esta sai da vila). */
  elsewhere: boolean;
  /** Convites de raid abertos (de outros heróis). */
  invites: Record<string, RaidInfo>;
  /** Raid em que estou (saguão ou luta). */
  raid: RaidInfo | null;
  raidError: string | null;
};

export const useLive = create<LiveState>(() => ({ connected: false, online: {}, maintenanceAt: null, reloading: false, elsewhere: false, invites: {}, raid: null, raidError: null }));

const raidListeners = new Set<(e: RaidEvent) => void>();
/** A arena da raid escuta vida, abates, aliados e fim. */
export const onRaidEvent = (fn: (e: RaidEvent) => void) => { raidListeners.add(fn); return () => void raidListeners.delete(fn); };

export const raidActions = {
  create: (tickets: string[]) => { useLive.setState({ raidError: null }); send({ t: 'raidCreate', tickets }); },
  join: (raidId: string) => { useLive.setState({ raidError: null }); send({ t: 'raidJoin', raidId }); },
  leave: () => { send({ t: 'raidLeave' }); useLive.setState({ raid: null }); },
  start: () => send({ t: 'raidStart' }),
  /** Ainda estou na raid? (depois de a conexão voltar) */
  sync: () => send({ t: 'raidSync' }),
  hit: (ticketId: string, amount: number) => send({ t: 'raidHit', ticketId, amount: Math.max(1, Math.min(2000, Math.round(amount))) }),
  /** Só o dono: onde estão os monstros e que golpe começaram (os aliados repetem). */
  mobs: (mobs: { id: string; x: number; y: number; a: boolean }[]) => send({ t: 'raidMobs', mobs }),
  atk: (id: string, atk: EnemyAttack) => send({ t: 'raidAtk', id, atk }),
  /** O que o meu herói fez (golpes, magias, disparos), para os aliados verem. */
  fx: (fx: object[], pr: GhostShot[], zn: GhostZone[]) => send({ t: 'raidFx', fx, pr, zn }),
  pos: (x: number, y: number) => send({ t: 'raidPos', x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }),
  dismissInvite: (raidId: string) => useLive.setState((s) => { const invites = { ...s.invites }; delete invites[raidId]; return { invites }; }),
};

const BUILD_ID = import.meta.env.VITE_BUILD_ID ?? '';
let ws: WebSocket | null = null;
let last: LiveSpot | null = null;
let sentAt = 0;
let queued: ReturnType<typeof setTimeout> | null = null;
let retry = 1000;
let started = false;
/** O herói está na vila (tela do jogo)? Fora dela (painel, login), não aparece para os outros. */
let inVillage = false;
let offMoved: (() => void) | null = null;
onKicked(() => { useLive.setState({ elsewhere: true }); ws?.close(1000, 'outra sessão'); });

const liveUrl = () => {
  const base = API_BASE || `${location.protocol}//${location.host}`;
  return `${base.replace(/^http/, 'ws')}/api/live`;
};

function send(msg: object) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

/** Passo do herói: vai na hora, no máximo um a cada 60 ms (o último sempre chega). */
function sendPos(p: LiveSpot) {
  last = p;
  const wait = 60 - (Date.now() - sentAt);
  if (wait <= 0) {
    sentAt = Date.now();
    send({ t: 'pos', ...p });
  } else if (!queued) {
    queued = setTimeout(() => { queued = null; if (last) sendPos(last); }, wait);
  }
}

/**
 * O servidor fechou dizendo que vai reiniciar (1001). Se em 3 s ele não responde ou volta com outra versão, é
 * atualização: todo mundo sai (T108). Se responde igual (queda de rede do proxy), só reconecta.
 */
async function restartingCheck() {
  if (!BUILD_ID) return void setTimeout(() => void connect(), 3000);     // desenvolvimento: só reconecta
  await new Promise((r) => setTimeout(r, 3000));
  let same = false;
  try {
    const r = await fetch(`${API_BASE}/api/version?t=${Date.now()}`, { cache: 'no-store' });
    same = r.ok && String(((await r.json()) as { version?: string }).version) === BUILD_ID;
  } catch { same = false; }
  if (same) void connect();
  else void forceUpdate();
}

/** Versão nova no ar (T108): todo mundo sai e entra de novo nela. */
function reloadForNewVersion() {
  useLive.setState({ reloading: true });
  void forceUpdate();
}

async function connect() {
  const token = await accessToken();
  if (!token) return;
  ws = new WebSocket(liveUrl());
  ws.onopen = () => {
    retry = 1000;
    useLive.setState({ connected: true });
    send({ t: 'hello', token, client: CLIENT_KIND, session: SESSION_ID, away: !inVillage, ...(last ? { pos: last } : {}) });
  };
  ws.onmessage = (ev) => {
    let m: Record<string, unknown> & { t: string };
    try { m = JSON.parse(String(ev.data)); } catch { return; }
    if (m.t === 'welcome') {
      // Servidor com versão nova (deploy): recarrega para pegar o jogo novo.
      if (BUILD_ID && m.version && m.version !== 'dev' && m.version !== BUILD_ID) return reloadForNewVersion();
      const online: Record<string, LivePeer> = {};
      for (const p of (m.online as LivePeer[]) ?? []) online[p.id] = p;
      const invites: Record<string, RaidInfo> = {};
      for (const r of (m.raids as RaidInfo[]) ?? []) if (r.host !== m.you) invites[r.raidId] = r;
      useLive.setState({ online, invites, maintenanceAt: typeof m.maintenance === 'number' ? Date.now() + m.maintenance * 1000 : null });
      if (typeof m.maintenance === 'number') scheduleUpdate(m.maintenance);
      // Conexão voltou no meio de uma raid (T107): pergunta se ainda está nela (o servidor guarda o lugar por 30 s).
      if (useLive.getState().raid?.state === 'fight') send({ t: 'raidSync' });
    } else if (m.t === 'join' || m.t === 'pos') {
      const p = { id: String(m.id), x: Number(m.x), y: Number(m.y), f: m.f as LiveSpot['f'] };
      useLive.setState((s) => ({ online: { ...s.online, [p.id]: p } }));
      gameBus.emit('livePos', p);
    } else if (m.t === 'look') {
      // Colega trocou de equipamento: a vila e a raid passam a mostrar o herói como ele está.
      const id = String(m.id);
      const gear = (m.gear && typeof m.gear === 'object' ? m.gear : {}) as Character['gear'];
      useGame.setState((s) => ({ characters: s.characters.map((c) => (c.id === id ? { ...c, gear } : c)) }));
    } else if (m.t === 'leave') {
      useLive.setState((s) => {
        const online = { ...s.online };
        delete online[String(m.id)];
        return { online };
      });
    } else if (m.t === 'raidInvite' || m.t === 'raidUpdate') {
      const r = m.raid as RaidInfo;
      if (useLive.getState().raid?.raidId !== r.raidId) useLive.setState((s) => ({ invites: m.t === 'raidUpdate' && !s.invites[r.raidId] ? s.invites : { ...s.invites, [r.raidId]: r } }));
    } else if (m.t === 'raidGone') {
      raidActions.dismissInvite(String(m.raidId));
    } else if (m.t === 'raidLobby' || m.t === 'raidStart' || m.t === 'raidMembers') {
      const r = m.raid as RaidInfo;
      useLive.setState((s) => { const invites = { ...s.invites }; delete invites[r.raidId]; return { raid: r, invites }; });
    } else if (m.t === 'raidError') {
      useLive.setState({ raidError: String(m.error) });
    } else if (m.t === 'raidHp' || m.t === 'raidKill' || m.t === 'raidPos' || m.t === 'raidEnd' || m.t === 'raidMobs' || m.t === 'raidAtk' || m.t === 'raidLeader' || m.t === 'raidFx' || m.t === 'raidResume' || m.t === 'raidMissing') {
      if (m.t === 'raidEnd' || m.t === 'raidMissing') useLive.setState({ raid: null });
      if (m.t === 'raidResume') useLive.setState({ raid: m.raid as RaidInfo });
      raidListeners.forEach((fn) => fn(m as unknown as RaidEvent));
    } else if (m.t === 'maintenance') {
      useLive.setState({ maintenanceAt: Date.now() + Number(m.seconds) * 1000 });
      scheduleUpdate(Number(m.seconds));
    }
  };
  ws.onclose = (ev) => {
    ws = null;
    useLive.setState({ connected: false, online: {}, invites: {} });
    if (ev.code === 4004) { markKicked(); return useLive.setState({ elsewhere: true }); }   // outro computador/aba assumiu
    if (ev.code === 1001) return void restartingCheck();                  // servidor reiniciando: se for atualização, todo mundo sai
    if (!started || isKicked()) return;                                  // saiu do jogo ou outra sessão assumiu: não reconecta
    // Recusado (herói ainda sendo criado, token renovando): tenta de novo com calma.
    if (ev.code === 4003) retry = Math.max(retry, 5000);
    setTimeout(() => void connect(), retry);
    retry = Math.min(retry * 2, 10_000);
  };
}

/** Entrou ou saiu da tela do jogo (T106): no painel o herói some da vila dos outros, sem desligar. */
export function setInVillage(here: boolean) {
  inVillage = here;
  send({ t: here ? 'back' : 'away' });
}

/** Sair do jogo: salva, desliga a vila (o herói some na hora para os outros). */
export function stopLive() {
  inVillage = false;
  started = false;
  offMoved?.();
  offMoved = null;
  ws?.close(1000, 'saiu');
}

/** Liga a vila ao vivo (uma vez, depois do login e com herói criado, ou para o Mestre). */
export function startLive() {
  if (started) return;
  started = true;
  offMoved = gameBus.on('heroMoved', sendPos);
  void connect();
}
