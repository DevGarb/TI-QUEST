import { accessToken } from './auth';
import { API_BASE, CLIENT_KIND } from './config';
import { markKicked, SESSION_ID } from './session';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Chamada à API do TI QUEST com o token do GRTI. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; keepalive?: boolean } = {}): Promise<T> {
  const token = await accessToken();
  if (!token) throw new ApiError(401, 'Sessão expirada. Entre de novo.');
  const body = init.body !== undefined ? JSON.stringify(init.body) : undefined;
  const r = await fetch(`${API_BASE}${path}`, {
    method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
    headers: { Authorization: `Bearer ${token}`, 'X-TIQuest-Session': SESSION_ID, 'X-TIQuest-Client': CLIENT_KIND, ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body,
    // keepalive: o pedido segue mesmo com a página fechando (o navegador só aceita até 64 KB nesse modo)
    ...(init.keepalive && (body?.length ?? 0) < 60_000 ? { keepalive: true } : {}),
  });
  const data = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (r.status === 409 && String(data.error ?? '').includes('outro computador')) markKicked();
  if (!r.ok) throw new ApiError(r.status, data.error ?? `erro ${r.status}`);
  return data;
}
