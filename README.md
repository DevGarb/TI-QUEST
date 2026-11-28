# TI QUEST — Grupo Ramos

RPG de gamificação do setor de Tecnologia & Inovação, para acompanhar o **PDI** de forma lúdica.
Documento de produto: [`docs/GDD_PRD.md`](docs/GDD_PRD.md) · Como contribuir: [`CONTRIBUTING.md`](CONTRIBUTING.md)

> **Estado:** protótipo local jogável, **Season 1 — A Era das Guildas** (fantasia medieval em HD-2D).
> Dados fictícios no navegador; sem servidor e sem conexão real com o GRTI.

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento (porta 3000) |
| `npm test` | Testes (Vitest + Testing Library) |
| `npm run build` | Verificação de tipos + build de produção |
| `npm run lint` | ESLint |

## O que já funciona

- **Criar Herói**: aparência em pixel art (corpo, pele, cabelo, roupas, capa, chapéu, óculos) montada a partir da arte LPC, com prévia animada.
- **Vila da Guilda em HD-2D**: personagens em pixel art num cenário 3D (three.js) com luz noturna, lanternas, vagalumes e efeito miniatura. Andar por teclado ou clique.
- **Lugares**: Taverna (quadro de missões), Biblioteca (Grimório de P.O.P.s), Torre do Arauto (chamados abertos viram monstros para enfrentar), Academia Arcana (trilha de PDI 30/60/90 e aulas), Arena e Masmorra (em breve).
- **Classes e poderes**: 4 classes com 4 poderes cada (liberados por nível), barra de poderes no mundo (teclas 1–4).
- **Batalha contra os chamados**: cada chamado aberto vira um monstro (7 tipos, pelo assunto); batalha por turnos com d20,
  poderes com efeitos visuais e modo treino. É recreativa: não dá XP (regras em [`docs/BATALHA.md`](docs/BATALHA.md)).
- **Progressão auditável**: XP derivado de um ledger idempotente; só entra com validação do Game Master.
- **Painel do Game Master** (visão de gestão) e ficha do personagem com histórico de XP privado.

## Stack

React 18 · TypeScript (strict) · Vite 6 · Tailwind 3 · Zustand 5 · three.js + postprocessing · Vitest.

## Documentação

| Arquivo | Assunto |
|---|---|
| [`docs/GDD_PRD.md`](docs/GDD_PRD.md) | Visão do produto, regras e roadmap original |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Decisões técnicas e pendências |
| [`docs/BATALHA.md`](docs/BATALHA.md) | Regras da batalha, poderes, monstros e balanceamento |
| [`docs/GAMIFICACAO_GRTI.md`](docs/GAMIFICACAO_GRTI.md) | Como a pontuação do GRTI vira XP, atributos e bônus |
| [`docs/INTEGRACAO_GRTI.md`](docs/INTEGRACAO_GRTI.md) | Proposta de integração com o GRTI |
| [`docs/ARTE.md`](docs/ARTE.md) | Ferramentas de arte grátis e como elas se combinam |
| [`docs/PESQUISA_MUNDO_2D.md`](docs/PESQUISA_MUNDO_2D.md) | Pesquisa de engines e referências |

## Créditos

Personagens com arte do projeto **Liberated Pixel Cup (LPC)** — autores e licenças em `src/assets/lpc/credits.json`
e na tela Menu → Créditos do jogo. Cenário, monstros (pixel art 32px) e efeitos gerados por código para o TI QUEST.

## Segurança

Sem backend: o `localStorage` não é mecanismo de autorização, e os bloqueios de GM são só de interface.
Não há credenciais, tokens ou dados reais no repositório.
