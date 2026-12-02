# Deploy do TI QUEST na VPS (T80)

> **Status:** preparado e testado localmente (API, Postgres 16, Docker, SSE e webhook assinado). **Ainda não aplicado
> na VPS.** Os pontos marcados `AJUSTAR` dependem do inventário (`inventario.sh`).

## Arquitetura

```
Jogo (navegador) ──HTTPS──▶ Traefik ou Nginx ──▶ tiquest-api (container, porta 8080) ──▶ Postgres da VPS (banco tiquest)
       │  login com a conta do GRTI                     ▲                     ▲
       └─ token do GRTI ──▶ API confere no Auth do GRTI │                     │ LISTEN/NOTIFY → SSE /api/stream
GRTI (Supabase): chamado fechado + pontuado ──webhook HMAC──▶ /api/grti/events
```

- **Banco:** Postgres da VPS, banco `tiquest`, usuário `tiquest_app` (dono só do próprio banco). Schema `tiquest`.
- **Login:** a conta do GRTI. A API confere o token em `GRTI/auth/v1/user` e pergunta `has_role_in_org(admin, T.I)`
  com o próprio token da pessoa. **Nenhuma chave de serviço do GRTI fica na VPS.**
- **Webhook:** o GRTI (gatilho + `pg_net`, `server/grti/0002_quest_webhook.sql`) faz POST assinado para
  `https://<api>/api/grti/events`. O n8n deixa de ser necessário.
- **Tempo real:** gatilho `NOTIFY` no Postgres → API → SSE só para o dono do chamado.

## Passo a passo

1. **Inventário** (só leitura): `bash server/vps/inventario.sh > inventario.txt`. Define Traefik ou Nginx, a rede do
   proxy, onde roda o Postgres e a versão do Nginx/HTTP2.
2. **Domínio:** criar o registro DNS `api.tiquest.<dominio>` apontando para a VPS.
3. **Banco** (uma vez):
   ```bash
   sudo -u postgres psql -v senha="'$(openssl rand -base64 24)'" -f server/vps/criar_banco.sql
   ```
   Se a API rodar em container e o Postgres no sistema: em `postgresql.conf`, `listen_addresses` precisa incluir o IP
   da ponte do Docker (ex.: `localhost,172.17.0.1`), e em `pg_hba.conf` uma linha
   `host tiquest tiquest_app 172.16.0.0/12 scram-sha-256`. **Não abrir a porta 5432 para a internet** (firewall).
4. **Configuração:** `cp server/api/.env.example server/api/.env` e preencher (segredo do webhook:
   `openssl rand -hex 32`). Guardar os valores no cofre.
5. **Proxy:**
   - **Traefik (opção A):** ajustar as linhas `AJUSTAR` do `docker-compose.yml` (rede, entrypoint, resolver, domínio).
   - **Nginx (opção B):** `server/vps/nginx/tiquest-api.conf`, com `http2 on;` e versão estável atual do Nginx.
6. **Subir:** `cd server/vps && docker compose up -d --build`. A API aplica as migrações sozinha ao iniciar.
   Provas padrão: `docker exec tiquest-api node dist/seedExams.js`.
7. **Conferir:** `curl https://api.tiquest.<dominio>/health` → `{"ok":true,...}`.
8. **GRTI:** aplicar `server/grti/0001` e `0002` no Supabase do GRTI (PR no GRTI), criar no Vault
   `tiquest_webhook_url = https://api.tiquest.<dominio>/api/grti/events` e `tiquest_webhook_secret` (= `GRTI_EVENTS_SECRET`),
   definir `go_live_at` e só então `enabled = true`.

## Atualizar

```bash
git pull && cd server/vps && docker compose up -d --build
```

## Backup

```bash
sudo -u postgres pg_dump -Fc tiquest > /var/backups/tiquest_$(date +%F).dump
```

Agendar diariamente (cron) e guardar fora da VPS.
