import { API_BASE } from './config';

/**
 * Login com a conta do GRTI (Supabase Auth do GRTI), direto pela API REST do Auth: e-mail e senha viram um token
 * que a API do TI QUEST confere no próprio GRTI. A senha nunca passa pelo servidor do TI QUEST.
 */
type Session = { access: string; refresh: string; exp: number; email: string };
const KEY = 'ti-quest:auth';
let cfg: { grtiUrl: string; grtiAnonKey: string } | null = null;

export async function authConfig() {
  if (cfg) return cfg;
  const r = await fetch(`${API_BASE}/api/config`);
  if (!r.ok) throw new Error('servidor do TI QUEST indisponível');
  const c = (await r.json()) as { grtiUrl: string | null; grtiAnonKey: string | null };
  if (!c.grtiUrl || !c.grtiAnonKey) throw new Error('servidor sem configuração do GRTI');
  cfg = { grtiUrl: c.grtiUrl, grtiAnonKey: c.grtiAnonKey };
  return cfg;
}

const read = (): Session | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null; } catch { return null; }
};
const write = (s: Session | null) => {
  try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* sem armazenamento */ }
};

type TokenResponse = { access_token: string; refresh_token: string; expires_in: number; user?: { email?: string } };

async function tokenRequest(grant: 'password' | 'refresh_token', body: object): Promise<TokenResponse> {
  const c = await authConfig();
  const r = await fetch(`${c.grtiUrl}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST', headers: { apikey: c.grtiAnonKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(r.status === 400 ? 'Usuário ou senha incorretos.' : 'Não foi possível entrar agora.');
  return (await r.json()) as TokenResponse;
}

const store = (t: TokenResponse, email: string) => {
  const s = { access: t.access_token, refresh: t.refresh_token, exp: Date.now() + t.expires_in * 1000, email: t.user?.email ?? email };
  write(s);
  return s;
};

/**
 * O GRTI entra com o USUÁRIO (ex.: gabriel.porto) e, por baixo, usa o e-mail interno `usuario@grti.local`
 * (src/contexts/AuthContext.tsx do GRTI). Aqui é igual: usuário vira esse e-mail; quem digitar um e-mail completo
 * também entra.
 */
export function grtiLoginEmail(login: string): string {
  const u = login.toLowerCase().trim();
  return u.includes('@') ? u : `${u}@grti.local`;
}

export async function signIn(login: string, password: string) {
  const email = grtiLoginEmail(login);
  return store(await tokenRequest('password', { email, password }), email);
}

let refreshing: Promise<Session | null> | null = null;
/** Token válido (renova sozinho perto de vencer). null = precisa entrar de novo. */
export async function accessToken(): Promise<string | null> {
  const s = read();
  if (!s) return null;
  if (s.exp - Date.now() > 60_000) return s.access;
  refreshing ??= tokenRequest('refresh_token', { refresh_token: s.refresh })
    .then((t) => store(t, s.email))
    .catch(() => { write(null); return null; })
    .finally(() => { refreshing = null; });
  return (await refreshing)?.access ?? null;
}

export function signedEmail(): string | null {
  return read()?.email ?? null;
}

export async function signOut() {
  const s = read();
  write(null);
  if (!s) return;
  try {
    const c = await authConfig();
    await fetch(`${c.grtiUrl}/auth/v1/logout`, { method: 'POST', headers: { apikey: c.grtiAnonKey, Authorization: `Bearer ${s.access}` } });
  } catch { /* já saiu localmente */ }
}
