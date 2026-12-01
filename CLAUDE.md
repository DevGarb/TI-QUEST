# TI QUEST — guia para o Claude Code

RPG gamificado da TI do Grupo Ramos (PDI). React 18 + TypeScript (strict) + Vite + Tailwind + Zustand; vila em
three.js (`src/game/village3d.ts`), arena em Canvas 2D (`src/game/arenaRenderer.ts`) com motor puro e testado
(`src/domain/arena.ts`). Arte LPC/OpenGameArt/Flare adaptada por scripts em `tools/`.

**Leia `docs/PASSAGEM.md` antes de começar**: estado atual, o que está pendente e como testar.

## Comandos

```bash
npm install
npm run dev          # http://localhost:3000
npm run dev:teste    # modo de teste: 9999 moedas, botões de raridade no Ferreiro
npm test             # Vitest
npm run lint
npm run typecheck
npm run build
```

## Regras do time

- **PRs só no fork** `onaloiroc/TI-QUEST` (remote `origin`). O repositório principal `DevGarb/TI-QUEST`
  (remote `upstream`) é só para **consultar**: antes de cada entrega, `git fetch upstream main` e veja se a base mudou.
  Criar branch no principal só quando o usuário pedir.
- Branch de trabalho atual: `claude/gracious-fermat-ezl8jr` (PR #1 no fork).
- Não suba a versão dos dados salvos (`STORAGE_VERSION`) sem combinar: o ramo do Danilo (`X-Danilo`) usa a v11.
  Estado novo entra como campo opcional com padrão.
- Decisões numeradas em `docs/DECISIONS.md` (Danilo usa T49–T56; este trabalho usa T60 em diante). Toda mudança
  de regra ou de visual importante ganha uma linha lá. Arte e scripts: `docs/ARTE.md`. Combate: `docs/ARENA.md`.
- **Arte só com licença livre** (LPC, OpenGameArt, Flare, CC0/CC-BY/CC-BY-SA/OGA-BY) e crédito em
  `src/assets/lpc/credits.json` (aparece em Menu → Créditos). Pinterest/Google/ChatGPT só como referência de estilo,
  ou imagens que o próprio usuário gerou e entregou. Nunca copiar arte com direitos (CONTRIBUTING §4.7).
- Itens, moedas e equipamentos são recreativos: **nunca viram XP nem avaliação**.

## Padrões visuais (pedidos do usuário)

- Pixel art medieval com referências de TI (nomes como "Elmo do Deploy de Sexta", "Manto do CIO").
- **Fonte única**: Jersey 15 (embutida). Nada de itálico/negrito falso; mínimo 12 px.
- Janelas em madeira escura (`.hud-frame`), títulos `.px-title`, botões `.px-btn`, espaços `.px-slot`, e
  **cards de leitura em placa** (`.px-card`, `.px-card-sel`) para o texto não se misturar com a madeira.
- **Ferreiro só vende; vestir e trocar arma é no Inventário** (tecla I). Comprar não veste sozinho.
- Ícones em pixel (nunca ícones de traço fino de biblioteca): habilidades em `src/assets/ui/powers`.
- Animações coerentes com a arma: conferir quadro a quadro com os harnesses de `tools/preview/` antes de entregar.

## Testar visualmente

`tools/preview/README.md`: harnesses que filmam poderes, inimigos e armas quadro a quadro (precisam do
`npm run dev` rodando). O usuário gosta de ver prints/filmagens do que mudou.
