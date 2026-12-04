#!/usr/bin/env bash
# Deploy/atualização do TI QUEST na VPS (Swarm). Rodar NA VPS, na raiz do repositório clonado:
#   TIQUEST_API_HOST=tiquest.gpsceara.shop bash server/vps/deploy.sh
# Opcional: AVISO=120 (segundos de contagem regressiva para quem está jogando; padrão 60; AVISO=0 pula o aviso).
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${TIQUEST_API_HOST:?defina TIQUEST_API_HOST (domínio do jogo)}"

# 1) Baixa o código novo e roda a versão NOVA deste script (o bash lê o arquivo enquanto executa;
#    trocar o script no meio da execução faria rodar a versão antiga, ou uma mistura das duas).
if [ -z "${TIQUEST_DEPLOY_ATUALIZADO:-}" ]; then
  git pull --ff-only
  TIQUEST_DEPLOY_ATUALIZADO=1 exec bash server/vps/deploy.sh "$@"
fi

AVISO="${AVISO:-60}"
ENV_FILE=server/api/.env
[ -f "$ENV_FILE" ] || { echo "falta $ENV_FILE (copie de server/api/.env.example)"; exit 1; }

# Token do aviso de atualização: criado uma vez, só existe na VPS.
if ! grep -q '^DEPLOY_TOKEN=' "$ENV_FILE"; then
  printf '\n# Token do deploy.sh para avisar atualização (gerado automaticamente)\nDEPLOY_TOKEN=%s\n' "$(openssl rand -hex 24)" >> "$ENV_FILE"
fi

export TAG="$(git rev-parse --short HEAD)"
docker build -f server/api/Dockerfile --build-arg BUILD_ID="$TAG" -t "tiquest-api:${TAG}" .

# 2) Contagem regressiva para quem está jogando (só se a versão no ar já souber avisar).
ATUAL="$(docker ps -q -f name=tiquest_api | head -1)"
if [ -n "$ATUAL" ] && [ "$AVISO" -gt 0 ]; then
  RESP="$(docker exec "$ATUAL" node -e "
    fetch('http://127.0.0.1:8080/api/admin/maintenance', { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-deploy-token': process.env.DEPLOY_TOKEN || '' },
      body: JSON.stringify({ seconds: Number(process.argv[1]) }) })
      .then(async (r) => console.log(r.status, await r.text())).catch((e) => console.log('erro', e.message));
  " "$AVISO" 2>/dev/null || true)"
  case "$RESP" in
    200*) echo "Aviso enviado aos jogadores: atualização em ${AVISO}s. ${RESP#200 }"; sleep "$AVISO" ;;
    *) echo "Versão no ar ainda não avisa atualização (normal até o deploy com DEPLOY_TOKEN). Seguindo." ;;
  esac
fi

# 3) Troca a versão (a nova sobe antes de a antiga sair; quem estiver jogando recarrega sozinho).
docker stack deploy -c server/vps/tiquest-stack.yml tiquest
echo "Implantado tiquest-api:${TAG}."
echo "Acompanhe: docker service ps tiquest_api && docker service logs -f tiquest_api"
