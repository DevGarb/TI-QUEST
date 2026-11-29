// Edge function (Deno) que recebe os eventos do GRTI. NÃO PUBLICADA.
// Caminho principal (T47): WEBHOOK instantâneo do próprio GRTI (gatilho + pg_net, grti/0002_quest_webhook.sql),
// disparado no momento em que um chamado fechado é pontuado. O fluxo do n8n fica como alternativa/reprocessamento.
// Responde rápido (2xx) para o GRTI marcar a entrega; o jogo do técnico recebe o monstro pelo Realtime.
// Segredos vêm de variáveis de ambiente do Supabase (nunca do repositório):
//   GRTI_EVENTS_SECRET          segredo compartilhado com o GRTI (Vault: tiquest_webhook_secret) para o HMAC
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (fornecidas pelo próprio Supabase)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const enc = new TextEncoder();

async function hmacHex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Comparação em tempo constante. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const secret = Deno.env.get('GRTI_EVENTS_SECRET');
  if (!secret) return new Response('not configured', { status: 500 });
  const body = await req.text();
  const got = (req.headers.get('x-signature') ?? '').replace(/^sha256=/, '');
  if (!safeEqual(got, await hmacHex(secret, body))) return new Response('bad signature', { status: 401 });

  let event: { event_id?: string; event_type?: string };
  try {
    event = JSON.parse(body);
  } catch {
    return new Response('bad json', { status: 400 });
  }
  if (!event.event_id || !event.event_type) return new Response('missing fields', { status: 400 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { db: { schema: 'tiquest' } });
  const { data, error } = await db.rpc('ingest_grti_event', { _event: event });
  if (error) return new Response('error', { status: 500 }); // sem detalhes: o GRTI reenvia (retry_webhooks a cada 2 min)
  return Response.json({ ok: true, new: data === true });
});
