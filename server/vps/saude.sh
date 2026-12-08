#!/usr/bin/env bash
# Varredura de saúde do TI QUEST na VPS (só lê; não muda nada). Uso: bash server/vps/saude.sh
set -u
PG=$(docker ps -qf name=postgres_postgres | head -1)
q() { docker exec "$PG" psql -U postgres -d tiquest -P pager=off -At -c "$1" 2>&1; }
sec() { echo; echo "===== $1"; }

sec "Serviços (réplicas e reinícios)"
docker service ls --format '{{.Name}}\t{{.Replicas}}\t{{.Image}}' | grep -Ei 'tiquest|postgres|traefik'
for s in $(docker service ls --format '{{.Name}}' | grep -i tiquest); do
  echo "-- $s (últimas tarefas)"; docker service ps "$s" --no-trunc --format '{{.CurrentState}}\t{{.Error}}' | head -5
done

sec "Erros na API nas últimas 24 h"
for s in $(docker service ls --format '{{.Name}}' | grep -i tiquest); do
  # Lê os logs uma vez só (com limite de tempo e de linhas: em serviço muito falante o docker demora)
  LOGS=$(timeout 60 docker service logs --since 24h --tail 20000 --raw "$s" 2>&1)
  echo "-- $s: $(printf '%s\n' "$LOGS" | wc -l) linhas lidas, $(printf '%s\n' "$LOGS" | grep -Eic '"level":(50|60)|error|exception|unhandled') com erro"
  printf '%s\n' "$LOGS" | grep -Ei '"level":(50|60)|error|erro|exception|unhandled|ECONN|timeout' | cut -c1-300 | tail -20
done

sec "Versão no ar e saúde"
curl -s -m 10 https://tiquest.gpsceara.shop/health; echo
curl -s -m 10 https://tiquest.gpsceara.shop/api/version; echo

sec "Banco: migrações, tamanho e conexões"
q "select name, applied_at from public.tiquest_migrations order by applied_at desc limit 5"
q "select pg_size_pretty(pg_database_size('tiquest'))"
q "select state, count(*) from pg_stat_activity where datname = 'tiquest' group by 1"
q "select relname, n_live_tup, pg_size_pretty(pg_total_relation_size(relid)) from pg_stat_user_tables where schemaname = 'tiquest' order by pg_total_relation_size(relid) desc limit 12"

sec "Jogo: heróis, XP, eventos do GRTI e suspeitas"
q "select count(*) as herois, count(*) filter (where is_active) as ativos from tiquest.characters"
q "select date(granted_at), count(*), sum(amount) from tiquest.xp_ledger where granted_at > now() - interval '7 days' group by 1 order by 1 desc"
q "select event_type, count(*), max(received_at) from tiquest.events_inbox group by 1"
q "select status, count(*) from tiquest.tickets group by 1"
q "select f.kind, c.display_name, count(*), max(f.at) from tiquest.abuse_flags f join tiquest.characters c on c.id = f.character_id group by 1, 2 order by 4 desc limit 15"
q "select go_live_at from tiquest.settings"

sec "Máquina: disco, memória, carga"
df -h / | tail -1
free -h | head -2
uptime
docker system df | head -5

sec "Portas abertas para a internet"
ss -tlnp 2>/dev/null | awk 'NR>1 {print $4}' | sort -u
command -v ufw >/dev/null && ufw status | head -20
