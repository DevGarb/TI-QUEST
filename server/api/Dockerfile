# Imagem do TI QUEST (T80/T91): a API e o próprio jogo, na mesma origem. Construir a partir da RAIZ do repositório:
#   docker build -f server/api/Dockerfile -t tiquest-api .

# 1) O jogo (front) no modo servidor: login com a conta do GRTI e dados vindos da API.
FROM node:22-alpine AS web
ARG BUILD_ID=dev
WORKDIR /repo
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json tailwind.config.js postcss.config.js ./
COPY src ./src
RUN VITE_SERVER=1 VITE_BUILD_ID=$BUILD_ID npx vite build --outDir /web

# 2) A API (usa as regras de src/domain).
FROM node:22-alpine AS api
WORKDIR /repo/server/api
COPY server/api/package.json server/api/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY src/domain /repo/src/domain
COPY server/api/ ./
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

# 3) Imagem final, sem ferramentas de build.
FROM node:22-alpine
ARG BUILD_ID=dev
# Versão no ar: quando muda, o jogo de cada um recarrega sozinho (vila ao vivo, T92).
ENV NODE_ENV=production BUILD_ID=$BUILD_ID
WORKDIR /app
COPY server/api/package.json ./
# Versão do jogo (T109): o /api/version mostra junto com o commit
COPY package.json ./tiquest.package.json
COPY --from=api /repo/server/api/node_modules ./node_modules
COPY --from=api /repo/server/api/dist ./dist
COPY server/api/migrations ./migrations
COPY --from=web /web ./public
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/index.js"]
