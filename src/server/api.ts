import { accessToken } from './auth';
import { API_BASE } from './config';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Chamada à API do TI QUEST com o token do GRTI. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await accessToken();
  if (!token) throw new ApiError(401, 'Sessão expirada. Entre de novo.');
  const r = await fetch(`${API_BASE}${path}`, {
    method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
    headers: { Authorization: `Bearer ${token}`, ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new ApiError(r.status, data.error ?? `erro ${r.status}`);
  return data;
}
