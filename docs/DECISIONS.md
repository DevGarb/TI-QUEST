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

Pendência **D21** (XP de chamado `Fechado` no GRTI entra automático ou passa pelo GM): **decidida pela T45**: o chamado fechado e pontuado acorda o monstro, e o XP entra ao derrotá-lo, sem nova validação do GM.

## Fase 3 — Arena em tempo real contra os chamados (substitui a batalha por turnos)

| # | Decisão | Motivo |
|---|---|---|
| T22 | Combate **em tempo real**: andar livre, ataque básico à vontade gastando mana, poderes com recarga | Pedido do gestor: jogabilidade mais dinâmica que o turno |
| T23 | Tipo do monstro vem do **assunto** do chamado; força vem da **dificuldade** da missão | Não exige dado novo do GRTI |
| T24 | Golpes do monstro **avisados no chão** antes de bater | Desviar é habilidade; nada de dano "surpresa" |
| T25 | **10 classes** escolhidas pelo gestor, cada uma com arma e ataque (corpo a corpo ou distância) | Substitui as 4 classes iniciais; "Líder Técnico" saiu por soar como cargo |
| T26 | Classes antigas migram: Tecnomante → Arquimago, Guardião → Cavaleiro do Hardware, Engenheiro → Ferreiro de Código, Líder Técnico → Caçador de Bugs | Dados salvos continuam válidos; o GM reatribui se quiser |
| T27 | Ataque básico custa 2 de mana; mana volta 2,5/s | Mana pesa e as poções têm valor, sem travar quem fica sem |
| T28 | Moedas e poções por herói; recompensa do monstro de cada chamado **uma vez por dia** | Evita "farm"; tudo recreativo, fora do ledger |
| T29 | Treino libera os 4 poderes, empresta poções e não guarda saque | Personagens da demo são nível 1–2 |
| T30 | Armas desenhadas por código e presas à mão do herói | As armas LPC têm animações de tamanho diferente; arte própria fica uniforme |
| T31 | Motor puro e determinístico (semente no estado) com jogador automático nos testes | Balanceamento verificável |

| T32 | Pacote de sensação: pausa de impacto, câmera lenta, tremor por trauma, i-frames e empurrão ao apanhar, números somados | Referências: eclipse-game, flare-engine, LittleJS |
| T33 | Esquiva com invulnerabilidade no meio e esquiva perfeita; combo de 3 golpes com finalizador que devolve mana | Habilidade do jogador; mantém o ataque básico gastando mana (pedido do gestor) |
| T34 | Avisos em cone, linha, anel, chuva e área segura; escolha ponderada sem repetir golpe | Variedade de padrões do chefe |
| T35 | Do rAthena só ideias de mecânica (IA por estados/condições, conjuração, estados negativos); nada de sprites ou código | Arte do Ragnarok é da Gravity; código do rAthena é GPL-3 |

| T36 | Poderes ficam na classe; a arma é equipamento e define só o ataque básico | Decisão do gestor (entrevista) |
| T37 | Cada classe usa 2–3 tipos de arma; a favorita dá +10%; as comuns da classe vêm liberadas | Mantém a fantasia da classe sem limitar o estilo de jogo |
| T38 | Raridade Comum/Rara/Épica vinda de missões validadas (regra padrão ou `weaponReward` na missão) | Progressão do equipamento ligada ao trabalho real, não a moedas |
| T39 | Orbe virou Livro de Magia | Pedido do gestor |

| T40 | Atributos de combate separados dos atributos da TI (PDI); pontos do mês guardam só o número | Evita confundir jogo com avaliação; nenhum dado de saúde no jogo |
| T41 | Pontos de habilidade só pela caça, com limite diário (30) aplicado no servidor quando houver | O jogo não pode competir com o expediente |
| T42 | Telemetria das provas: aviso + aceite, só durante a prova, indício para conversa (não punição automática), retenção de 90 dias | LGPD e boa-fé |
| T43 | Gabarito das provas fora do cliente no servidor; nota calculada no banco | Evita consulta ao gabarito pelo navegador |
| T44 | Outbox do GRTI ganha `ticket.assigned`; título do chamado desligado por padrão | Monstro nasce ao atribuir; título pode ter nome de pessoa |
| T45 | XP de chamado = **10 × pontos**, coletado ao **derrotar o monstro** do chamado fechado (uma vez); força pela pontuação, **8+ = chefe**; chamado aberto fica adormecido (treino); cada derrota enfraquece 25% (mín. 50%); chamados saem da caça | Pedido do gestor: XP na hora da vitória, ligado ao trabalho real; o teto continua sendo o chamado fechado no GRTI |
| T46 | **Campo dos Chamados**: mapa individual com todos os chamados prontos da pessoa; XP garantido por abate; vida a 60% da Torre; derrotas no campo enfraquecem 25% (mín. 50%) | Quem fecha muitos chamados resolve tudo numa caçada só; cada técnico vê só os seus |
| T47 | Integração por **webhook instantâneo**: gatilho no GRTI (chamado fechado + pontuado, manual ou IA) grava na outbox e faz POST assinado (HMAC) via `pg_net` para a edge function; reenvio a cada 2 min pelo `pg_cron`; o jogo recebe pelo Realtime. Começa **daqui pra frente** (`go_live_at`), sem importar chamados antigos. n8n vira opcional | Pedido do gestor: o monstro aparece assim que o chamado é pontuado; a outbox garante auditoria e reenvio |
| T48 | **Monstros passivos**: só reage quem leva dano; sem agressão por proximidade nem em grupo | Pedido do gestor: começar a luta quando quiser, um monstro por vez |

Pendência: **D22** — números do combate e preços da Botica são proposta; balancear no piloto.

## Fase 4 — Árvore de skills

| # | Decisão | Motivo | Pendência |
|---|---|---|---|
| T49 | Árvore de 6 nós por classe a partir da trilha da classe (`skillTrack`), uma árvore para cada uma das 10 classes: raiz → dois ramos de dois nós → supremo que exige os dois ramos | Usa os nomes já definidos; forma simples de ler e testar | D10 |
| T50 | Ranks por linha: raiz 3, ramos 3 e 2, supremo 1. Nível mínimo 1 / 2 / 4 / 6. Custo 1 ponto por rank (supremo 2). Cada rank dá +2 no atributo do nó (teto 100) | Dá função real aos atributos (substitui o placeholder de T07 em parte) e mantém o supremo como meta de médio prazo | **D10** |
| T51 | Pontos disponíveis = `skillPoints` do personagem (pontos iniciais) + 1 por nível acima do 1 − pontos gastos. O saldo é sempre calculado, nunca guardado | Mesmo princípio do XP (T03): impossível divergir; subir de nível já libera pontos | **D10** |
| T52 | Só o próprio jogador aprende skills. O GM vê todas as árvores e pode zerar uma (devolve os pontos). Trocar a classe zera a árvore | Classe é do GM (T10); a árvore depende da classe | D14 |
| T53 | Efeito em combate (`combatEffect`) aponta para os poderes da arena, mas ainda é só texto | Aplicar na arena exige balancear junto com a D22; evita simular funcionalidade (T16) | D22 |

A árvore (pontos por nível do herói, bônus nos atributos da ficha) é separada dos **níveis de habilidade** dos poderes, que sobem com pontos da caça (T41). No mundo: árvore na tecla **V**, níveis de habilidade na **K**.

Lembrete: skill é progressão do jogo; não certifica competência, cargo nem promoção (GDD §7.1). O aviso aparece na tela.

## Fase 2 — Missões e checklist

| # | Decisão | Motivo | Pendência |
|---|---|---|---|
| T54 | Ciclo da missão: atribuída/disponível → **em andamento** (jogador inicia) → **aguardando validação** (jogador envia a entrega) → **aprovada**, **ajustes pedidos** (volta para o jogador) ou **rejeitada**. O GM pode cancelar o que não terminou. Regras em `domain/missions.ts` | GDD §4.1. "Ajustes pedidos" evita rejeitar o que só precisa de complemento | — |
| T55 | Entrega em texto, com mínimo de 20 caracteres quando a missão exige evidência. Sem anexos no protótipo | Evidência demonstrativa (GDD Fase 2); anexo exige backend | — |
| T56 | Pedir ajustes, rejeitar e cancelar exigem justificativa (mín. 10 caracteres); aprovar aceita comentário opcional. Toda decisão fica em `quest.history`, que só cresce | Rastreabilidade (§4.1) sem burocracia na aprovação | — |
| T57 | Aprovar credita `xpReward` a **cada** participante pelo ledger (`sourceType: QUEST`, `approvedBy` = GM). Aprovar de novo é recusado pelo status e, se passar, o ledger barra o duplicado | Aceite da Fase 2: XP exatamente uma vez (T04) | D01 |
| T58 | XP de missão nova vem da tabela de exemplo Fácil 100 / Média 200 / Difícil 300 / Chefe 500, e o GM pode trocar o valor | Precisa de um padrão até D01 ser decidida | **D01** |
| T59 | Agenda agrupada pela segunda-feira da semana no horário de Fortaleza (UTC−3 fixo). "Atrasada" = prazo vencido com a missão ainda na vez do jogador | Aguardando validação não é atraso do jogador | — |
| T60 | Checklist semanal com a rubrica de piloto 20/25/25/20/10 em `domain/checklist.ts`. Critério pode ser marcado **não se aplica** (com motivo) e sai da conta. Rascunho editável; validado trava. Exige justificativa geral para validar | Regras de equidade do §8.2 (ausência não pune) | **D02** |
| T61 | Checklist **não gera XP** nem entra em ranking. Só o GM registra; a pessoa vê apenas os próprios checklists validados | D01/D02 em aberto e dado individual (D20) | D01, D20 |

Novas pendências:
- **D24** Contestação do jogador e reabertura de checklist validado (o GDD pede "ajuste documentado pelo GM").
- **D25** Quem mais pode validar missões ("verificador autorizado" do §4.1) e se o mesmo jogador pode validar a missão de um colega.

## Missões ligadas ao PDI

As decisões antigas desta seção sobre chamado do GRTI (XP direto no fechamento, reabertura decidida pelo GM e simulação da outbox no Console GM) foram **substituídas pela T45 e pela T47**: o XP de chamado vem ao derrotar o monstro, e a integração é pelo webhook, com simulador no Console da Guilda. Chamado (TICKET ou BOSS) não passa pelo ciclo de missão nem pela fila de validação do GM.

| # | Decisão | Motivo | Pendência |
|---|---|---|---|
| T62 | Marco do PDI ligado a missões por `linkedPdiMilestoneId`. O status do marco é **calculado**: concluído quando todas as missões ligadas forem aprovadas; em andamento enquanto houver missão aberta; sem missão, vale o rascunho. Canceladas e rejeitadas não contam | Mesmo princípio do XP: derivado, nunca guardado | — |
| T63 | Ao cadastrar missão, o GM pode escolher um marco do PDI de quem vai recebê-la (a missão vira tipo PDI) | O PDI anda pelas missões validadas | — |
