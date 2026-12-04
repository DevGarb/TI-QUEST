import { create } from 'zustand';
import { gameBus, type LiveSpot } from '../game/bus';
import { accessToken } from './auth';
import { API_BASE } from './config';
import { flushSave } from './sync';

/**
 * Vila ao vivo (T92): conexão WebSocket com o servidor. Manda os passos do herói e recebe os dos colegas online.
 * Também recebe o aviso de atualização (contagem regressiva) e a versão do servidor: quando sobe versão nova,
 * o jogo salva e recarrega sozinho.
 */
export type LivePeer = LiveSpot & { id: string };
type LiveState = {
  connected: boolean;
  online: Record<string, LivePeer>;
  /** Hora (ms) em que a atualização começa; null = nenhuma marcada. */
  maintenanceAt: number | null;
  /** Versão nova no ar: recarregando. */
  reloading: boolean;
  /** O mesmo herói foi aberto em outra aba (esta sai da vila). */
  elsewhere: boolean;
};

export const useLive = create<LiveState>(() => ({ connected: false, online: {}, maintenanceAt: null, reloading: false, elsewhere: false }));

const BUILD_ID = import.meta.env.VITE_BUILD_ID ?? '';
let ws: WebSocket | null = null;
let last: LiveSpot | null = null;
let sentAt = 0;
let queued: ReturnType<typeof setTimeout> | null = null;
let retry = 1000;
let started = false;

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

function reloadForNewVersion(version: string) {
  if (useLive.getState().reloading) return;
  // Proteção: recarrega uma vez por versão. Se mesmo assim não bater, segue jogando (sem ciclo de recargas).
  try {
    if (sessionStorage.getItem('ti-quest:reload-for') === version) return;
    sessionStorage.setItem('ti-quest:reload-for', version);
  } catch { /* sem armazenamento: recarrega mesmo assim */ }
  useLive.setState({ reloading: true });
  void flushSave().finally(() => setTimeout(() => window.location.reload(), 1500));
}

async function connect() {
  const token = await accessToken();
  if (!token) return;
  ws = new WebSocket(liveUrl());
  ws.onopen = () => {
    retry = 1000;
    useLive.setState({ connected: true });
    send({ t: 'hello', token, ...(last ? { pos: last } : {}) });
  };
  ws.onmessage = (ev) => {
    let m: Record<string, unknown> & { t: string };
    try { m = JSON.parse(String(ev.data)); } catch { return; }
    if (m.t === 'welcome') {
      // Servidor com versão nova (deploy): recarrega para pegar o jogo novo.
      if (BUILD_ID && m.version && m.version !== 'dev' && m.version !== BUILD_ID) return reloadForNewVersion(String(m.version));
      const online: Record<string, LivePeer> = {};
      for (const p of (m.online as LivePeer[]) ?? []) online[p.id] = p;
      useLive.setState({ online, maintenanceAt: typeof m.maintenance === 'number' ? Date.now() + m.maintenance * 1000 : null });
    } else if (m.t === 'join' || m.t === 'pos') {
      const p = { id: String(m.id), x: Number(m.x), y: Number(m.y), f: m.f as LiveSpot['f'] };
      useLive.setState((s) => ({ online: { ...s.online, [p.id]: p } }));
      gameBus.emit('livePos', p);
    } else if (m.t === 'leave') {
      useLive.setState((s) => {
        const online = { ...s.online };
        delete online[String(m.id)];
        return { online };
      });
    } else if (m.t === 'maintenance') {
      useLive.setState({ maintenanceAt: Date.now() + Number(m.seconds) * 1000 });
    }
  };
  ws.onclose = (ev) => {
    ws = null;
    useLive.setState({ connected: false, online: {} });
    if (ev.code === 4004) return useLive.setState({ elsewhere: true });   // outra aba assumiu
    // Recusado (herói ainda sendo criado, token renovando): tenta de novo com calma.
    if (ev.code === 4003) retry = Math.max(retry, 5000);
    setTimeout(() => void connect(), retry);
    retry = Math.min(retry * 2, 10_000);
  };
}

/** Liga a vila ao vivo (uma vez, depois do login e com herói criado, ou para o Mestre). */
export function startLive() {
  if (started) return;
  started = true;
  gameBus.on('heroMoved', sendPos);
  void connect();
}
