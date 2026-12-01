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
| `VITE_MODO_TESTE=1 npm run dev` | Modo de teste: 9.999 moedas por herói e raridade livre no Ferreiro (só para testar) |

## O que já funciona

- **Criar Herói**: aparência em pixel art (corpo, pele, cabelo, roupas, capa, chapéu, óculos) montada a partir da arte LPC, com prévia animada.
- **Vila da Guilda em HD-2D**: personagens em pixel art num cenário 3D (three.js) com luz noturna, lanternas e vagalumes, nítido de perto e de longe. Andar por teclado ou clique.
- **Lugares**: Taverna (quadro de missões), Biblioteca (Grimório de P.O.P.s), Torre do Arauto (chamados abertos viram monstros para enfrentar), Academia Arcana (trilha de PDI 30/60/90 e aulas), Arena e Masmorra (em breve).
- **10 classes da TI** com 4 poderes cada (liberados por nível) e **armas escolhidas pelo jogador** (2–3 tipos por classe: livro, cajado, espada e escudo, arco, besta, lança…), com raridade Comum/Rara/Épica liberada por missões validadas no **Ferreiro**.
- **Arena em tempo real contra os chamados**: cada chamado aberto vira um monstro (7 tipos, pelo assunto). O herói anda,
  ataca à vontade gastando mana, usa poderes com recarga e bebe poções; o monstro avisa os golpes no chão.
  Funciona no computador e no celular (joystick). É recreativa: não dá XP (regras em [`docs/ARENA.md`](docs/ARENA.md)).
- **Animação de combate por arma**: cada arma tem preparo, contato e impacto próprios (o martelo racha o chão,
  o arco puxa a corda, a besta dá coice, o livro folheia), com o dano saindo no instante do contato; beber poção tem animação.
- **Monstros LPC animados com referência de TI**: bug = inseto alado, rato de almoxarifado, vampira que suga a banda,
  processo zumbi, minotauro do labirinto das integrações; invocações (golem, autômato, lobos) também animadas.
- **Inventário** (tecla I): o herói ao vivo com tudo o que veste, espaços de equipamento e mochila por categoria
  (armas, armaduras, acessórios, poções). Menus e janelas em pixel art medieval (Golden UI, ícones da Kyrise).
- **Sons**: cada arma e cada criatura com som próprio, ambiente noturno na vila e de masmorra na arena, botão de som.
- **Equipamentos na pegada medieval da TI**: elmo, armadura, amuleto e anel (Elmo-Headset, Cota de Malha RJ45,
  Relicário do Backup, Sinete do Root…) comprados com moedas no Ferreiro; armas com desenho próprio por raridade.
- **Moedas, poções e Botica**: moedas caem dos monstros; poções compradas na Botica da vila.
- **Atributos de combate** (Força, Agilidade, Vitalidade, Inteligência, Destreza) com pontos do **check-in mensal**
  (21 por mês fechado pelo Mestre; só falta injustificada reduz) e de marcos do PDI.
- **Habilidades de nível 1 a 10** com pontos ganhos nos **Campos de Caça** (comuns, elites e seus chamados; limite de 30 por dia).
- **Provas de conhecimento** em 7 trilhas, com **insígnias** de Aprendiz a Grão-Mestre, registro de atenção
  (colar, copiar, sair da aba) e validação no **Console da Guilda** do Mestre.
- **Servidor e integração com o GRTI preparados** em `server/` (não aplicados).
- **Árvore de skills**: 6 skills para cada uma das 10 classes com pré-requisitos, nível mínimo, ranks e pontos (1 por nível). Cada rank soma no atributo da skill. Abre em `/skills` ou pela tecla V no mundo.
- **Missões**: agenda por semana com filtros e atrasadas em `/missions`. O jogador inicia, registra a entrega e envia para validação (também pelo quadro da Taverna).
- **Console do Game Master** (`/gm`): fila de validação (aprovar, pedir ajustes ou rejeitar com justificativa), cadastro de missões e **checklist semanal de 100 pontos** (rubrica de piloto, com "não se aplica" para ausências).
- **Ligação com o PDI**: missões de PDI fazem o marco 30/60/90 andar, e ele fica concluído quando todas forem aprovadas. Chamados do GRTI não passam pela validação do GM: o XP vem ao derrotar o monstro do chamado fechado e pontuado.
- **Progressão auditável**: XP derivado de um ledger idempotente; só entra com validação do Game Master (ou do GRTI, no chamado), uma vez por origem.
- **Painel do Game Master** (visão de gestão) e ficha do personagem com histórico de XP privado.

## Stack

React 18 · TypeScript (strict) · Vite 6 · Tailwind 3 · Zustand 5 · three.js + postprocessing · Vitest.

## Documentação

| Arquivo | Assunto |
|---|---|
| [`docs/GDD_PRD.md`](docs/GDD_PRD.md) | Visão do produto, regras e roadmap original |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Decisões técnicas e pendências |
| [`docs/PROGRESSAO_E_QUESTS.md`](docs/PROGRESSAO_E_QUESTS.md) | Atributos, pontos do mês, níveis de habilidade, caça, provas e insígnias |
| [`server/README.md`](server/README.md) | Servidor (Supabase) e integração com o GRTI: o que está pronto e a ordem para ligar |
| [`docs/ARENA.md`](docs/ARENA.md) | Arena: controles, classes, armas, poderes, monstros, itens e balanceamento |
| [`docs/GAMIFICACAO_GRTI.md`](docs/GAMIFICACAO_GRTI.md) | Como a pontuação do GRTI vira XP, atributos e bônus |
| [`docs/INTEGRACAO_GRTI.md`](docs/INTEGRACAO_GRTI.md) | Proposta de integração com o GRTI |
| [`docs/ARTE.md`](docs/ARTE.md) | Ferramentas de arte grátis e como elas se combinam |
| [`docs/PESQUISA_MUNDO_2D.md`](docs/PESQUISA_MUNDO_2D.md) | Pesquisa de engines e referências |

## Créditos

Interface: Golden UI (Michele "Buch" Bucelli, CC-BY-SA 3.0) e ícones da Kyrise (CC-BY 4.0).
Poções e frascos do pacote "RPG potions 16x16" (Bonsaiheldin e Borka223, CC-BY-SA 3.0). Golem (William.Thompsonj),
besouro (Redshrike) e morcego (Evert) do OpenGameArt. Sons de pacotes CC0 do OpenGameArt (rubberduck, artisticdude,
Kenney, Wolfgang_, PagDev, JaggedStone).
Personagens, armas e escudos da arena com arte do projeto **Liberated Pixel Cup (LPC)** — autores e licenças em `src/assets/lpc/credits.json`
e na tela Menu → Créditos do jogo. Cenário, monstros (pixel art 32px) e efeitos gerados por código para o TI QUEST.

## Segurança

Sem backend: o `localStorage` não é mecanismo de autorização, e os bloqueios de GM são só de interface.
Não há credenciais, tokens ou dados reais no repositório.
