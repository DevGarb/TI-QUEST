/**
 * Atualização do servidor (T108). Quando o TI QUEST é atualizado, TODO MUNDO sai e entra de novo na versão nova,
 * esteja na vila, na masmorra ou numa raid. O que foi ganho até ali fica salvo (a luta é encerrada e salva antes).
 *
 * O aviso chega por três caminhos, para ninguém ficar para trás: a vila ao vivo (WebSocket), o canal de avisos (SSE) e
 * uma conferência da versão a cada 45 s. No fim: salva, sai da conta (pede login de novo), espera a versão nova responder
 * e abre a página nova sem cache.
 */
import { create } from 'zustand';
import { API_BASE } from './config';

const BUILD_ID = import.meta.env.VITE_BUILD_ID ?? '';

type UpdateState = { phase: 'idle' | 'saving' | 'waiting' };
export const useUpdate = create<UpdateState>(() => ({ phase: 'idle' }));

let hooks: { save: () => Promise<unknown>; signOut: () => Promise<unknown>; stopLive: () => void } | null = null;
/** Quem sabe salvar, sair da conta e desligar a vila (ligado no começo, para este módulo não depender deles). */
export function configureUpdate(h: NonNullable<typeof hooks>) { hooks = h; }

const versionOf = async (): Promise<string | null> => {
  try {
    const r = await fetch(`${API_BASE}/api/version?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    return String(((await r.json()) as { version?: string }).version ?? '');
  } catch { return null; }
};

/** Versão diferente da deste jogo? (servidor de desenvolvimento não conta) */
const isNew = (v: string | null) => !!v && v !== 'dev' && !!BUILD_ID && v !== BUILD_ID;

/** Sai de todo jeito: salva, sai da conta e abre a versão nova quando ela responder. */
export async function forceUpdate() {
  if (useUpdate.getState().phase !== 'idle') return;
  useUpdate.setState({ phase: 'saving' });
  await Promise.race([hooks?.save().catch(() => undefined), new Promise((r) => setTimeout(r, 4000))]);
  hooks?.stopLive();
  await hooks?.signOut().catch(() => undefined);
  useUpdate.setState({ phase: 'waiting' });
  // Espera a versão nova responder (até ~5 min); se o servidor voltar com a mesma versão, entra nela mesmo.
  const started = Date.now();
  for (;;) {
    const v = await versionOf();
    if (isNew(v) || (v && Date.now() - started > 20_000) || Date.now() - started > 300_000) {
      window.location.replace(`/?v=${encodeURIComponent(v ?? String(Date.now()))}`);
      return;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

let maintenanceTimer: ReturnType<typeof setTimeout> | null = null;
/** Contagem do aviso de atualização: no zero, todo mundo sai. */
export function scheduleUpdate(seconds: number) {
  if (maintenanceTimer) clearTimeout(maintenanceTimer);
  maintenanceTimer = setTimeout(() => void forceUpdate(), Math.max(0, seconds) * 1000);
}

let watching = false;
/** Confere a versão a cada 45 s (pega quem perdeu o aviso: conexão caída, aba dormindo). */
export function startVersionWatch() {
  if (watching || !BUILD_ID) return;
  watching = true;
  const check = async () => { if (isNew(await versionOf())) void forceUpdate(); };
  setInterval(() => void check(), 45_000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check(); });
}
