# Progressão, caça e provas de conhecimento — desenho

> Status: **Etapas A e B implementadas** (protótipo no navegador); **Etapas C e D preparadas** em `server/`
> (não aplicadas). Diferenças em relação ao desenho original estão em "Ajustes na implementação", no fim.

**Onde está no código:** `src/domain/attributes.ts`, `skills.ts`, `arena.ts` (caça), `quiz.ts`, `examsSeed.ts`,
`grtiEvents.ts`; telas em `src/pages/ProgressPanels.tsx`, `ExamScreen.tsx`, `Guild.tsx`, `GuildExams.tsx`.
Na vila: menu **Atributos (T)**, **Skills (K)**, **Ferreiro (F)**, porta da **Masmorra** (caça) e **Academia**
(provas). Para o Mestre: **Console da Guilda** no site.

## 0. Princípios (não mudam)
1. **XP do PDI** só entra pelo ledger, validado pelo Mestre. Caça, provas e arena **não dão XP do PDI**.
2. Atributos de combate, níveis de habilidade, moedas, itens e insígnias são **recreativos**.
3. **Nenhum dado de saúde** entra no jogo. Ausências justificadas (atestado, férias, licenças) não reduzem nada.
4. Dados individuais (pontos do mês, telemetria das provas) são visíveis **só para a pessoa e o Mestre**.
5. O jogo não pode competir com o trabalho: a caça tem **limite diário** (ver §3.5).

---

## 1. Atributos de combate (decidido)

**Cinco atributos**, distribuídos pelo jogador: **Força, Agilidade, Vitalidade, Inteligência e Destreza**.
Os seis atributos da TI (Diagnóstico, Infraestrutura, Automação…) continuam na ficha como espelho do PDI e
**não são distribuídos**.

| Atributo | Efeito (fórmula com retorno decrescente: `bônus = máx × x / (x + k)`) |
|---|---|
| **Força** | Dano de espada, martelo, lança e maça: até **+150%** (k = 100) |
| **Destreza** | Dano de arco, besta e frascos: até **+150%** (k = 100); chance de crítico até **+20%** (k = 150) |
| **Inteligência** | Dano de livro, cajados e **de todos os poderes**: até **+150%** (k = 100); mana **+3 por ponto** |
| **Agilidade** | Velocidade de ataque até **+60%** (k = 120); recarga da esquiva até **−30%** (k = 120) |
| **Vitalidade** | Vida **+6 por ponto**; redução de dano até **40%** (k = 150) |

O retorno decrescente evita que alguém com 12 meses de pontos fique imbatível: os primeiros pontos valem muito,
os seguintes cada vez menos.

**Base por classe** (pontos iniciais, total 40). Exemplos: Arquimago INT 18 / DES 8 / AGI 6 / VIT 6 / FOR 2;
Guardião do Firewall VIT 14 / FOR 14 / AGI 6 / DES 4 / INT 2; Arqueiro da Nuvem DES 18 / AGI 10 / VIT 6 / FOR 4 /
INT 2. As 10 tabelas ficam em `domain/attributes.ts` na implementação.

### 1.1 Pontos do mês (decidido)
- Cada **mês fechado** dá até **21 pontos**, um por dia útil.
- **Só falta injustificada reduz** (21 → 20). Atestado, férias, licenças, folga compensada e feriado contam
  como dia cheio. **O jogo guarda só o número**, nunca o motivo.
- O **Mestre lança** no fechamento do mês, no painel do GM: um número por pessoa, com registro auditável
  (quem lançou, quando, valor) no mesmo estilo do ledger. A integração com o ponto fica para depois.
- **Marcos do PDI validados** (30/60/90 dias) dão **+3 pontos** cada.

### 1.2 Check-in mensal **[assumido — confirmar]**
- Quando o Mestre fecha o mês, ao entrar no jogo aparece um **pop-up**: "Novembro fechado: 21 pontos +
  recompensa". A pessoa **confirma o check-in** e recebe os pontos e um **pacote de consumíveis**
  (3 poções de vida, 3 de mana e 1 elixir) para usar enquanto evolui.
- Os pontos recebidos por mês são **privados** (pessoa e Mestre), porque 20 em vez de 21 revelaria uma falta.

### 1.3 Redistribuição (decidido)
No **Ferreiro**, pagando moedas; o preço sobe a cada redistribuição (ex.: 50, 100, 200…).

---

## 2. Níveis de habilidade (1 a 10)

Cada um dos 4 poderes da classe passa a ter **nível 1 a 10**. O poder continua **liberado pelo nível do herói**
(1/3/5/8, que vem do XP do PDI); o **nível da habilidade** sobe com **pontos de habilidade** ganhos na caça.

### 2.1 Efeito por nível
| Por nível acima do 1 | Valor |
|---|---|
| Dano, cura e escudo | **+10%** (nível 10 = +90%) |
| Duração de efeitos (lentidão, atordoamento, zonas, invocações) | +3% |
| Custo de mana | +3% (a habilidade forte custa um pouco mais) |
| Nos níveis 5 e 10 | **marco**: um bônus de forma (ex.: Fluxo nível 5 = +1 rodada; nível 10 = acumula 2 por lançamento) |

### 2.2 Custo para subir (pontos de habilidade)
| Subir para | 2–3 | 4–6 | 7–9 | 10 |
|---|---|---|---|---|
| Custo por nível | 1 | 2 | 3 | 4 |

Total para levar **uma** habilidade ao 10: **21 pontos**. As quatro: **84 pontos**.
Resetar os níveis de habilidade: no Ferreiro/Academia, com moedas (mesma regra dos atributos).

---

## 3. Caça: o mapa dos monstros

### 3.1 O mapa
Um **mapa de caça** (saindo da vila, ex.: "Planície dos Pacotes Perdidos") com vários monstros andando ao mesmo
tempo, reaparecendo depois de alguns segundos. É a mesma arena em tempo real, maior e com a câmera
seguindo o herói. Três tipos de monstro:

| Tipo | O que é | Quantos | Recompensa de habilidade |
|---|---|---|---|
| **Comum** | Monstros genéricos de TI (Pacote Corrompido, Cookie Velho, Log Infinito…) | muitos, reaparecem | barra de progresso |
| **Elite** | Versão mais forte, com aviso no chão e saque melhor | 1 a cada ~2 min | 1 ponto garantido |
| **Chamado** | Um chamado **aberto do GRTI** atribuído à pessoa (ver §4) | só os chamados reais | 2 pontos, **1 vez por dia** por chamado |

Os monstros comuns não dependem do GRTI. Assim ninguém fica sem caça, e ninguém ganha nada por deixar um
chamado aberto.

### 3.2 Como se ganha ponto de habilidade (proposta para balancear)
Comparação das duas ideias:
- **25% de chance por abate:** emocionante, mas tem "azar" (dá para passar 15 abates sem nada) e frustra.
- **1 ponto a cada 3 abates:** previsível, mas sem surpresa.

**Proposta: barra com bônus de sorte.** Cada abate comum enche **1/4 da barra** (4 abates = 1 ponto) e tem
**10% de chance de dar um ponto extra na hora**. A média é ~1 ponto a cada 2,9 abates, sem longas secas.
Elites e chamados dão pontos garantidos.

### 3.3 Ritmo esperado (para validar no teste)
Com ~4 abates comuns por minuto: **~1,4 ponto por minuto**. Levar uma habilidade ao 10 (21 pontos) leva
~15 min de caça; as quatro (84 pontos), **~1 h**, respeitando o limite diário de §3.5. Se ficar rápido demais,
sobe o tamanho da barra (5 abates). O balanceamento será feito com o mesmo "jogador automático" dos testes
da arena, medindo pontos por minuto e taxa de vitória por nível.

### 3.4 Força dos monstros do mapa
Escala com o **nível do herói** (faixa ±2), para que o mapa sirva a todos. Elites: 4× a vida de um comum.
Os chefes de chamado na Torre continuam como hoje.

### 3.5 Limite diário (proteção do trabalho)
- Pontos de habilidade da caça: **até 30 por dia**. Depois disso, a caça continua divertida (moedas e itens),
  mas sem pontos.
- O limite zera à meia-noite. Valor ajustável pelo Mestre.

---

## 4. Chamados do GRTI como monstros

Usa a arquitetura já proposta em [`INTEGRACAO_GRTI.md`](INTEGRACAO_GRTI.md): outbox no Postgres do GRTI,
pull pelo n8n e eventos idempotentes. O que muda:

| Evento no GRTI | No jogo |
|---|---|
| Chamado **atribuído** à pessoa (Aberto/Em andamento) | Aparece um **monstro de chamado** no mapa dela e na Torre. Tipo e força vêm do assunto e da prioridade |
| Chamado **fechado/aprovado** | O monstro some; o XP do PDI entra pelo ledger (como já previsto); a missão aprovada dá a melhoria de arma |
| Chamado **reaberto/retrabalho** | O monstro volta, mais forte ("retrabalho") |

**Sem dados pessoais**: o monstro recebe só id, título resumido, categoria, prioridade e status. Nada de
solicitante, telefone ou descrição.

---

## 5. Provas de conhecimento (quests de estudo) e insígnias

### 5.1 Trilhas e níveis
Trilhas por área: **SQL e Banco de Dados**, **Integrações e APIs**, **Redes**, **Segurança**, **Sistemas internos**
(ex.: o próprio GRTI), **Automação/n8n**, **IA e prompts**. Cada trilha tem **5 níveis de insígnia**:

| Nível | Insígnia | Requisito |
|---|---|---|
| 1 | Aprendiz | 1 prova da trilha aprovada |
| 2 | Praticante | 3 provas |
| 3 | Especialista | 6 provas, uma delas "prática" |
| 4 | Mestre | 10 provas + 1 prova final |
| 5 | **Grão-Mestre** | prova final avançada validada pelo Mestre |

### 5.2 A prova
- Uma **quest de estudo** tem material de leitura (pode apontar para o Grimório ou um P.O.P.) e uma **prova**:
  múltipla escolha, resposta curta e, nos níveis altos, **prática** (ex.: escrever uma consulta SQL;
  a correção da prática é feita pelo Mestre).
- Nota mínima para enviar: 70%. A prova vai para **validação do Mestre** (fila no painel do GM).

### 5.3 O que a insígnia dá
- **Símbolo** na ficha (moldura e cor por nível) e um título ("SQL Mestre").
- Um **bônus pequeno** ligado à área, por exemplo: SQL → +2% de saque raro, Segurança → +2% de redução de dano,
  Redes → +3% de velocidade de movimento. Valor por nível da insígnia (1% a 5%).
- **Importante:** a insígnia é **simbólica, do jogo**. Não é certificação oficial nem entra em avaliação
  sem decisão formal do RH.

### 5.4 Antitrapaça: o que o Mestre vê ao validar
Durante a prova, o jogo registra **só eventos dentro da página do jogo**:

| Registro | Como |
|---|---|
| **Colar** (Ctrl+V ou menu) nos campos de resposta | evento `paste`: quantas vezes, em qual questão e quantos caracteres colados |
| **Copiar** texto da prova | evento `copy`: quantas vezes |
| **Saída da aba/janela** | eventos `visibilitychange` e `blur`: quantas vezes e quanto tempo fora |
| Tempo por questão | início e fim de cada resposta |

No painel do GM, cada prova enviada mostra um **resumo**, por exemplo: "Colou 2× (questões 3 e 5, 180
caracteres) · saiu da aba 4× (total 2 min 10 s) · prova feita em 9 min". O Mestre aprova, reprova ou pede refazer.

**Transparência e limites (obrigatório, LGPD e boa-fé):**
- Antes de começar, a prova mostra um aviso claro: "Esta prova registra colagens e saídas da aba para o Mestre".
  Só começa depois do aceite.
- O registro só existe **durante a prova**. Fora dela o jogo não monitora nada.
- É um **indício, não uma prova**: o jogo não vê um celular ao lado nem outro computador. O resumo apoia a
  conversa do Mestre com a pessoa; não serve como punição automática.
- Opcional por prova: **bloquear o colar** nos campos de resposta (o registro continua).
- Os registros ficam guardados por tempo limitado (ex.: até a validação + 90 dias) e só para a pessoa e o Mestre.

### 5.5 De onde vêm as perguntas
As duas fontes: o jogo traz um **banco inicial** (21 provas, níveis 1 a 3 das 7 trilhas) e o Mestre **cria provas**
no Console da Guilda (inclusive Mestre e Grão-Mestre, práticas). Geração por IA a partir dos P.O.P.s fica para
quando houver servidor (sem chave de API no navegador).

---

## 6. O que exige servidor (importante)

Hoje o jogo roda **só no navegador**, com dados no `localStorage`. Isso basta para protótipo, mas **não é seguro**:
qualquer pessoa pode alterar os próprios dados. Estes itens só funcionam de verdade com um servidor:

| Item | Por quê |
|---|---|
| Pontos do mês lançados pelo GM | precisam ser gravados de forma que o jogador não altere |
| Validação das provas e telemetria | o GM precisa ver o que o jogador enviou, em outro computador |
| Chamados do GRTI como monstros | os eventos chegam do servidor (n8n) |
| Limite diário e recompensas | não podem ser burlados apagando o navegador |

**Proposta:** usar o **Supabase** (o mesmo tipo de stack do GRTI), com login pelo Supabase Auth do GRTI
(admin = Mestre; técnico/desenvolvedor = jogador), schema `quest` e regras de acesso (RLS) por pessoa.

---

## 7. Ordem sugerida
1. **Etapa A — Protótipo jogável (local):** atributos e redistribuição, pontos do mês lançados pelo GM e
   check-in, níveis de habilidade 1–10, mapa de caça com barra de pontos e limite diário, balanceamento
   com testes. (A Fase 2 do Danilo encaixa aqui: validação de missões.)
2. **Etapa B — Provas e insígnias (local):** trilhas, provas, telemetria e fila de validação do GM, ainda no
   navegador, para validar a experiência.
3. **Etapa C — Servidor:** Supabase, login, gravação segura de pontos, provas e telemetria.
4. **Etapa D — GRTI:** outbox + n8n trazendo os chamados como monstros.
5. **Pacote 3 da arena** (fases do chefe, resistência, conjuração, estados negativos) entra depois da Etapa A,
   já com os atributos no lugar.


---

## Ajustes na implementação (o que mudou em relação ao desenho)

| Item | Desenho | Implementado | Por quê |
|---|---|---|---|
| Barra de pontos da caça | 25% por abate + 10% de sorte | **15% por abate + 5% de sorte** | Na arena em tempo real o ritmo de abates é bem maior (~12/min); com 25% saíam ~15 pontos/min. Calibrado com o caçador automático para **2–4 pontos/min** (o limite de 30/dia sai em 10–15 min) |
| Monstros da caça | Todos perseguem | **Só perseguem quando o herói chega perto ou ataca**, e desistem se ele for longe | Senão o mapa inteiro corria atrás do herói |
| Força dos monstros da caça | — | Vida 120 + 12/nível, dano 6 + 0,8/nível; elites 4× vida e 1,6× dano | Calibrado nos testes |
| Insígnia | Por quantidade de provas (1/3/6/10) | **Maior nível aprovado na trilha**; banco inicial com níveis 1–3; níveis 4–5 criados pelo Mestre | Com poucas provas por trilha, a contagem nunca chegaria aos níveis altos |
| Check-in mensal | [assumido] | Pop-up ao entrar no jogo, pacote de 3 poções de vida, 3 de mana e 1 elixir; pontos privados | Respostas não vieram; usadas as opções recomendadas |
| Golpe crítico de área segura | Chefes | Só no **chefe da Torre**; elites da caça usam o círculo grande | Mapa de caça é grande demais para a área segura |
