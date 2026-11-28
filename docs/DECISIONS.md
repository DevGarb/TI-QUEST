# Decisões técnicas — TI QUEST

Registro das hipóteses assumidas na implementação (instrução prioritária do GDD). Cada item referencia a pendência correspondente (D01–D20) quando houver.

## Fase 0 / Fase 1

| # | Decisão | Motivo | Pendência |
|---|---|---|---|
| T01 | React 18 + Vite 6 + TS strict (`noUncheckedIndexedAccess`) + Tailwind 3 + Zustand 5 | Stack proposta no GDD §14.1; versões estáveis e compatíveis entre si | — |
| T02 | `src/domain` sem dependência de React | CombatEngine/Progression precisam ser puras e testáveis (§14.2) e reaproveitáveis em um backend Node futuro | D17 |
| T03 | **XP não é armazenado no personagem** — é sempre `Σ ledger` | Fonte única da verdade; impossível divergir do histórico auditável | — |
| T04 | Ledger idempotente por `characterId + sourceType + sourceId` | "A mesma missão não pode premiar XP duas vezes" (§17.7). Missão em grupo credita cada participante uma vez | D15 |
| T05 | XP de `QUEST`/`ADJUSTMENT` exige `approvedBy`; valor negativo só em `ADJUSTMENT` com justificativa | XP operacional só após validação (§14.2); estorno documentado, nunca apagar | D15 |
| T06 | Curva de XP: acumulado para o nível n = `50·n·(n−1)`; nível máximo 60 | Simples, previsível, testável | **D01** |
| T07 | Atributos = base da classe + 1 por nível acima do 1 (teto 100) | Placeholder até a árvore de skills (Fase 4) influenciar atributos | D10 |
| T08 | Persistência: `localStorage`, chave `ti-quest:state`, `version: 1`; versão incompatível → recarrega a seed | Protótipo sem servidor e sem quebrar a UI após mudança de schema | — |
| T09 | Sessão demo: escolher perfil de jogador ou "Game Master" — sem senha | Perfis locais demo | **D08** |
| T10 | Na criação, o usuário escolhe a classe; depois disso **só o GM altera** | GDD: "classe vinculada ao cargo cadastrado pelo GM". Criação aberta facilita a demo | D14 |
| T11 | Avatares: 8 ícones originais com gradiente (sem upload, sem retratos) | Evita assets de terceiros e dados pessoais | **D19**, D07 |
| T12 | Histórico de XP visível só ao dono e ao GM; nível/classe são públicos | Governança §11.2 | **D20**, D12 |
| T13 | Danilo = "Líder Técnico", sem privilégios; aviso explícito no perfil | Regra de hierarquia §2.1 | **D14** |
| T14 | Fuso de exibição `America/Fortaleza`; timestamps em ISO 8601 | §14.4 | D13 |
| T15 | Seed: ledger inicial gerado pela mesma função `grantXp` usada em produção | A demo não pode "furar" a regra de validação | — |
| T16 | Rotas futuras existem com placeholder "Não implementado · Fase X" | Navegação completa sem simular funcionalidade inexistente | — |
| T17 | Sem logotipo oficial; nome "Grupo Ramos" apenas em texto | Logo depende de arquivo e regras de uso | **D07** |

## Perguntas de negócio ainda abertas (prioridade alta)

- **D01** Tabela de XP por tipo/dificuldade de missão.
- **D02** Pesos do checklist semanal (20/25/25/20/10).
- **D04 / D18** Sistema de chamados de origem (GRTI?) e forma de acesso — ver `INTEGRACAO_GRTI.md`.
- **D08** Login: SSO corporativo (Google/Microsoft) ou contas próprias.
- **D20** Política de visibilidade dos dados individuais.

## Integração com o GRTI (após análise do repositório `DevGarb/GRTI`)

| # | Decisão | Motivo |
|---|---|---|
| T18 | GRTI = fonte da verdade operacional; TI QUEST só **lê** eventos validados | Evita dois sistemas de pontuação concorrentes |
| T19 | Integração via **outbox no Postgres + pull pelo n8n**, não pelos webhooks atuais | Webhooks são disparados pelo navegador e não cobrem o fechamento por IA nem o POP→chamado |
| T20 | Login futuro = Supabase Auth do GRTI; `admin` → GM, `tecnico`/`desenvolvedor` → Player | Resolve D08 sem nova base de usuários |
| T21 | TI QUEST não concede recompensa financeira; o MVP em R$ continua só no GRTI | D06 e para não duplicar premiação |

Nova pendência: **D21** — XP de chamado `Fechado` no GRTI entra automático (recomendado) ou passa por nova validação do GM? Ver `INTEGRACAO_GRTI.md` §4.

## Fase 3 — Batalha PvE contra os chamados

| # | Decisão | Motivo |
|---|---|---|
| T22 | Combate **solo** por turnos com d20 e semente guardada no estado (determinístico, testável) | GDD §5.4 pede combate simples e testável; a semente permite repetir e testar batalhas |
| T23 | Tipo do monstro vem do **assunto** do chamado (palavras-chave), força vem da **dificuldade** da missão | Não exige dado novo do GRTI; funciona com o título e a dificuldade que já existem |
| T24 | Intenção do monstro sempre visível antes do turno dele | Decisão tática clara, sem sorte escondida |
| T25 | Poderes de "party" adaptados para solo (ver `BATALHA.md`) | Ainda não há batalha em grupo; os textos voltam a falar de aliados quando houver |
| T26 | Vitória **não** gera XP nem entra no ledger; histórico recreativo separado (`battles`) | GDD §5.1 e §6: XP só pela validação da missão real |
| T27 | Modo **Treino** libera todos os poderes da classe | Os personagens da demo são nível 1–2 e só teriam 1 poder |
| T28 | A vila 3D para de desenhar enquanto a batalha está aberta | Economiza GPU e bateria |

Pendência nova: **D22** — números de combate (`RULES`, `MONSTER_STATS`) são proposta; balancear no piloto.
