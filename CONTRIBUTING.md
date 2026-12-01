# Guia de contribuição — TI QUEST

Bem-vindo à guilda! Este guia explica como rodar o projeto, onde fica cada coisa e como enviar suas mudanças.

## 1. O que é o projeto

O **TI QUEST** é a gamificação do setor de Tecnologia & Inovação do Grupo Ramos: um RPG que acompanha o
**PDI** de cada pessoa de forma lúdica. Chamados e projetos do GRTI viram missões e monstros, os P.O.P.s viram
capítulos do Grimório, e o XP só entra depois da validação do gestor (Game Master).

- Documento de produto: [`docs/GDD_PRD.md`](docs/GDD_PRD.md)
- Decisões técnicas: [`docs/DECISIONS.md`](docs/DECISIONS.md)
- Modelo de pontuação com o GRTI: [`docs/GAMIFICACAO_GRTI.md`](docs/GAMIFICACAO_GRTI.md) e [`docs/INTEGRACAO_GRTI.md`](docs/INTEGRACAO_GRTI.md)
- Arte e ferramentas: [`docs/ARTE.md`](docs/ARTE.md)

Hoje é um **protótipo local**: dados fictícios no navegador, sem servidor e sem conexão real com o GRTI.

## 2. Rodando na sua máquina

Pré-requisitos: **Node.js 20 ou mais novo** e **Git**.

```bash
git clone https://github.com/DevGarb/TI-QUEST.git
cd TI-QUEST
npm install
npm run dev
```

Abra http://localhost:3000. Escolha um personagem em **Jogar** (ou crie um em **Novo personagem**) e você entra na vila.

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento na porta 3000 |
| `npm test` | Testes (Vitest + Testing Library) |
| `npm run build` | Verificação de tipos + build de produção |
| `npm run lint` | ESLint |

Dicas:
- `http://localhost:3000/mundo?qualidade=alta` ou `?qualidade=leve` força a qualidade gráfica do 3D.
- Para zerar os dados de teste, use **Resetar demo** (dois cliques) ou apague a chave `ti-quest:state` do localStorage.

## 3. Mapa do código

```
src/
  domain/      Regras puras, sem React (testáveis):
               classes, progressão de XP, ledger, missões, checklist, árvore de skills, PDI, poderes, arena (Torre e caça), monstros, itens, armas,
               atributos, habilidades, provas, eventos do GRTI, aparência, Grimório, seed
  store/       Estado global (Zustand) com persistência no localStorage
  game/        O mundo do jogo:
               villageMap (mapa e portas) · gridWorld (andar, colisão, caminho)
               village3d (renderização 3D HD-2D com three.js) · lpcComposer (monta os heróis)
               hdArt / pixelArt (texturas geradas por código) · bus (eventos jogo ⇄ interface)
               arenaRenderer (desenho da arena) · weaponArt (armas) · monsterArt (monstros) · battleVfx (efeitos)
  pages/       Telas: World (o jogo), Arena (combate), ProgressPanels (atributos, skills, provas), ExamScreen,
               Guild/GuildExams (Console da Guilda do GM), Missions, GmConsole
               (validação de missões e checklist semanal), SkillTree, CharacterCreator, Characters, CharacterProfile, Grimoire, Dashboard
  components/  Peças de interface reutilizáveis
  assets/      Camadas de arte LPC (lpc/) e modelos 3D opcionais (models/)
tools/         Scripts de preparação de arte (Python)
server/        Servidor (Supabase), outbox do GRTI e fluxo do n8n — preparados, não aplicados
docs/          Documentação do produto
```

Regra de ouro da arquitetura: **regra de negócio fica em `domain/`**, sem depender de React nem do motor gráfico.
O jogo (`game/`) só desenha e lê a entrada; a interface (`pages/`) só exibe e chama o store.

## 4. Regras do produto que não podem quebrar

1. **XP só entra pelo ledger** (`domain/ledger.ts`), com validador identificado e sem duplicar a mesma origem.
2. **PvP, arena, poderes, moedas e itens são recreativos**: não geram XP profissional nem afetam avaliação.
3. **Classe é atribuída pelo Game Master**; o jogador muda só a aparência.
4. **Dados individuais** (histórico de XP, PDI) são visíveis só para a própria pessoa e para o GM.
5. **Nada de dados reais** no repositório: sem credenciais, tokens, dados de clientes ou conteúdo de chamados reais.
6. **Arte LPC exige créditos**: não remova a tela Menu → Créditos (veja `docs/ARTE.md`).
7. Visual e nomes **originais**: inspiração em RPGs é livre, cópia de personagens, marcas ou assets de jogos comerciais não.

## 5. Como enviar uma mudança

O branch **`main`** é o oficial. Ninguém envia direto para ele: tudo entra por **pull request**.

```bash
git checkout main
git pull
git checkout -b feat/nome-curto-da-mudanca
```

Prefixos de branch: `feat/` (novidade), `fix/` (correção), `docs/` (documentação), `art/` (arte), `chore/` (manutenção).

Antes de enviar, rode:

```bash
npm run lint && npm test && npm run build
```

Depois:

```bash
git add -A
git commit -m "feat: descreva o que muda em uma linha"
git push -u origin feat/nome-curto-da-mudanca
```

No GitHub, abra o pull request para o `main`, preencha o modelo (o que mudou, como testar, prints) e peça revisão.

Boas práticas:
- Pull requests pequenos e com um assunto só são revisados mais rápido.
- Mexeu em regra de `domain/`? Acrescente ou ajuste o teste ao lado (`*.test.ts`).
- Mudou algo visual? Coloque um print ou vídeo curto no PR.
- Commits e textos de interface em **português**.

## 6. Por onde começar

Boas primeiras tarefas (combine no PR ou com o gestor antes de começar):

- **Efeito das skills na arena**: a árvore (`domain/skills.ts`) já descreve o `combatEffect` de cada nó, citando os poderes da arena; falta aplicar no motor (`domain/arena.ts`).
- **Aulas da Academia**: abrir uma lição de `domain/pdi.ts`, concluir e enviar para validação do GM.
- **Ficha do Herói**: radar de atributos, origem do XP e mapa de atividade (inspirado no HackerDNA).
- **Missões e checklist (Fase 2)**: quadro de missões com filtros, evidência e validação do GM (em andamento com o Danilo).
  Ao validar uma missão, dá para também creditar moedas na bolsa com `settleLoot` (`store/gameStore.ts`).
- **Retoques nos monstros** (`src/game/monsterArt.ts`) ou novos tipos de monstro em `src/domain/monsters.ts`.
- **Modelos 3D dos prédios** no Blockbench (`src/assets/models/LEIAME.md`).

Dúvidas: abra uma *issue* no GitHub ou fale com o gestor do setor.
