import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildApp, purgeOldTelemetry } from './app.js';
import { GrtiAuth } from './auth.js';
import { loadConfig } from './config.js';
import { createPool, migrate } from './db.js';
import { RealtimeHub } from './realtime.js';
import { LiveHub } from './live.js';

const here = dirname(fileURLToPath(import.meta.url));
const config = loadConfig();
const db = createPool(config.DATABASE_URL);

if (config.MIGRATE_ON_START === 'true') {
  const applied = await migrate(db, join(here, '..', 'migrations'));
  if (applied.length) console.log(`migrações aplicadas: ${applied.join(', ')}`);
}
// Configuração do banco vem do ambiente (organização T.I e início da integração).
await db.query('update tiquest.settings set organization_id = $1, go_live_at = coalesce($2::timestamptz, go_live_at)', [config.GRTI_ORG_ID, config.GO_LIVE_AT ?? null]);

const hub = new RealtimeHub();
await hub.start(config.DATABASE_URL);
const auth = new GrtiAuth(config.GRTI_SUPABASE_URL, config.GRTI_SUPABASE_ANON_KEY, config.GRTI_ORG_ID);
const prodOnly = (config.PROD_CLIENTS_ONLY ?? (config.NODE_ENV === 'production' ? 'true' : 'false')) === 'true';
const live = new LiveHub(db, auth, config.BUILD_ID, { prodOnly });
// Versão do jogo (T109): o Dockerfile copia o package.json da raiz para cá.
const release = (() => { try { return String(JSON.parse(readFileSync(join(here, '..', 'tiquest.package.json'), 'utf8')).version); } catch { return 'dev'; } })();
const app = await buildApp({ db, auth, config, hub, live, release, deployToken: config.DEPLOY_TOKEN, publicDir: process.env.PUBLIC_DIR ?? join(here, '..', 'public') });

const purge = setInterval(() => void purgeOldTelemetry(db).catch((e) => app.log.error(e)), 24 * 3600_000);

const shutdown = async () => {
  clearInterval(purge);
  live.stop();
  await app.close();
  await hub.stop();
  await db.end();
  process.exit(0);
};
process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());

await app.listen({ port: config.PORT, host: config.HOST });
