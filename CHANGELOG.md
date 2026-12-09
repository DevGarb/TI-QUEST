# Versões do TI QUEST

A versão aparece no canto inferior esquerdo da vila e na tela de entrada (`v1.0.0 · <commit>`) e em `/api/version`
(`release`). Cada PR sobe a versão no `package.json` com `npm run versao -- patch` (correção) ou `-- minor` (novidade)
e acrescenta uma linha aqui. `major` só quando o Mestre combinar (mudança grande de regra ou de temporada).

## 1.0.0 — 2026-12-09
Primeira versão numerada. Junta tudo o que está no ar até o PR #21: vila ao vivo, raid em grupo com XP dividido pelo
dano, atributos do zero (sem Fibonacci) com ponto de atributo na caça, um herói por computador, atualização que tira
todo mundo e pede login na versão nova, antiabuso no servidor, vila com identidade (T110–T133).
