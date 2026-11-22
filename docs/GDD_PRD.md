# TI QUEST — GRUPO RAMOS
## Game Design Document (GDD) + Product Requirements Document (PRD) + Guia de Implementação para Claude Code

**Versão:** 0.1 — documento de descoberta e definição inicial  
**Data-base:** novembro de 2026  
**Plataforma inicial:** navegador, em ambiente local (`localhost`)  
**Idioma da interface:** português brasileiro (`pt-BR`)  
**Público-alvo:** equipe de Tecnologia e Inovação do Grupo Ramos  
**Estado do projeto:** conceito de produto e direção visual estabelecidos; implementação funcional ainda não iniciada neste documento.

> **INSTRUÇÃO PRIORITÁRIA AO CLAUDE:** este documento distingue claramente fatos acordados de decisões ainda pendentes. Não transforme propostas em requisitos definitivos sem identificá-las como hipóteses. Implemente um MVP navegável com dados fictícios, preserve a arquitetura para integração futura e registre qualquer decisão técnica assumida em `docs/DECISIONS.md`.

### Legenda de status

- **[DEFINIDO]** — requisito ou direção explicitamente combinados durante a concepção.
- **[PROPOSTO]** — recomendação técnica ou de gameplay para facilitar a primeira implementação; pode mudar.
- **[PENDENTE]** — precisa de validação do gestor antes de se tornar regra definitiva.
- **[NÃO IMPLEMENTADO]** — não existe funcionalidade concluída a partir deste material; imagens são apenas conceitos visuais.

---

## 1. Visão do produto

### 1.1 Problema que estamos resolvendo

[DEFINIDO] O setor de TI precisa de uma forma recorrente, objetiva e motivadora de acompanhar o desenvolvimento dos colaboradores, qualidade operacional, organização de agenda, cumprimento de compromissos, aprendizado técnico, automações, inovação e entregas relacionadas aos PDIs.

[DEFINIDO] O sistema deve ser mais do que um painel com pontos: deve parecer um **RPG jogável**, com personagens, classes, níveis, habilidades, missões, mobs, batalhas e progressão temática.

[DEFINIDO] Tudo deve ter referência ao cotidiano da **TI do Grupo Ramos**. O universo do jogo é uma tradução lúdica de Service Desk, infraestrutura, redes, hardware, software, projetos, APIs, banco de dados, IA, n8n, estoque, segurança, Active Directory, GPO, SLA e gestão de demandas.

### 1.2 Identidade do universo

| Elemento | Definição | Status |
|---|---|---|
| Nome do produto | **TI QUEST — Grupo Ramos** | DEFINIDO |
| Universo | **GR Tech Universe** | PROPOSTO, nome ajustável |
| Guilda principal | **Tecnologia & Inovação** | DEFINIDO como conceito |
| Hub / base do jogador | **Central de Operações do Grupo Ramos** | PROPOSTO |
| Tema visual | RPG de ficção científica/cyberpunk com HUD tecnológico | DEFINIDO |
| Inspirações de experiência | Ragnarok (evolução/classes), Cyberpunk (atmosfera/UI), Valorant (confronto tático) | DEFINIDO como inspiração, não como cópia |
| Game Master | Gestor/Supervisor de TI | DEFINIDO |
| Temporada inicial | Piloto de quatro semanas | PROPOSTO |
| Jornada de PDI | Entregas a 30, 60 e 90 dias | DEFINIDO como estrutura do plano |

**Restrições de direção de arte:** usar visual original e elementos de TI do Grupo Ramos, sem copiar personagens, logotipos, assets ou interfaces protegidas de jogos comerciais. O logotipo corporativo oficial só deve ser aplicado quando seu arquivo e regras de uso forem disponibilizados pelo gestor.

### 1.3 Objetivos do MVP

1. [DEFINIDO] Jogadores criam ou personalizam seus personagens.
2. [DEFINIDO] Cada personagem possui **classe relacionada às funções do setor**, atributos, nível, XP e árvore de habilidades.
3. [DEFINIDO] Existe **PvE**: chamados e desafios da TI são representados como mobs e bosses.
4. [DEFINIDO] Existe **PvP 1x1** entre personagens, de maneira tática e gamificada.
5. [DEFINIDO] Agenda, compromissos, pendências, PDI e desempenho geram missões acompanháveis.
6. [DEFINIDO] O gestor possui um papel de **Game Master**, não de jogador comum.
7. [PROPOSTO] A primeira versão funciona integralmente em `localhost`, com dados demonstrativos e persistência local.
8. [PROPOSTO] A primeira versão prioriza um ciclo completo **personagem → missão → batalha → validação → XP → evolução**.

### 1.4 Fora do escopo do primeiro MVP

- Integração real com sistemas corporativos, credenciais, dados pessoais de clientes ou APIs de produção.
- PvP simultâneo entre navegadores pela internet (é uma evolução futura; no MVP, duelo local simulado).
- Premiações reais em dinheiro, alterações de salário, comissões ou promoções automáticas.
- Avaliação de colaboradores por inteligência artificial sem revisão humana.
- Combate com conteúdo gráfico violento; as disputas são representadas por efeitos tecnológicos e indicadores virtuais.

---

## 2. Pessoas, papéis e classes

### 2.1 Elenco inicial

| Perfil | Cargo real de referência | Classe no RPG | Identidade / especialização | Objetivo de desenvolvimento |
|---|---|---|---|---|
| Isabelle | Assistente de TI | **Tecnomante da Automação** | Suporte, hardware, estoque, AD e IA | Organização da agenda, autonomia, software e inovação com IA |
| Felipe | Técnico de TI | **Guardião da Infraestrutura** | Hardware, rede, dispositivos, chamados e estabilidade | Planejamento, qualidade, documentação, cumprimento de compromissos |
| Victor | Analista de TI Júnior | **Engenheiro de Sistemas** | Projetos, desenvolvimento, integrações e entregas | Constância, planejamento, autonomia, comunicação e evolução técnica |
| Danilo | Analista de TI Pleno | **Líder Técnico** (classe aspiracional no jogo) | Arquitetura, projetos, mentoria e coordenação técnica das entregas | Liderança técnica, delegação, mediação e gestão de demandas |
| Gestor de TI | Supervisor/Gestor do setor | **Game Master** | Configuração, validação, acompanhamento e regras | Governança da jornada; não participa como player comum |

**Regra de hierarquia importante [DEFINIDO]:** o nome de classe “Líder Técnico” para Danilo não significa nomeação para cargo formal, supervisão ou coordenação. A atuação real deve ser delimitada pela empresa. O Game Master continua responsável por gestão de pessoas, decisões administrativas, recompensas e validações. **Não atribuir “Coordenador” à classe de Danilo.**

### 2.2 Criação de personagem

**[DEFINIDO]**
- Criar personagem com nome, avatar, identidade visual, classe e perfil.
- Exibir nível, barra de XP e atributos/habilidades.
- Exibir árvore de skills da classe.
- Permitir progressão individual conforme missões concluídas.

**[PROPOSTO para o MVP]**
- Seleção de jogador a partir de perfis de demonstração ou criação de novo personagem.
- Avatar criado a partir de opções de aparência/ícones originais, sem exigir upload de foto real.
- Classe inicial vinculada ao cargo cadastrado pelo GM, não livremente alterável pelo jogador.
- Aparências e cosméticos separados de atributos e avaliações de desempenho.
- Atributos temáticos: `Diagnóstico`, `Infraestrutura`, `Automação`, `Desenvolvimento`, `Comunicação`, `Liderança`.
- `Integridade` e `Energia` são recursos **de combate fictícios**, sem relação com saúde física ou carga de trabalho real.

**[PENDENTE]** Definir classes adicionais, nomes definitivos, subclasses, cosméticos, retratos e eventual personalização avançada.

---

## 3. Mapa do universo: áreas da TI como locais e modos de jogo

| Área do Grupo Ramos | Região / instância no jogo | Mecânicas exemplificativas |
|---|---|---|
| Service Desk | **Torre dos Chamados** | Mobs de tickets, prazo, triagem, resolução, reabertura |
| Infraestrutura e redes | **Fortaleza da Infra** | Falhas de rede, equipamentos, ativos, indisponibilidades |
| Active Directory | **Câmara das Identidades** | Usuários, permissões, políticas de GPO |
| Estoque e hardware | **Dungeon do Almoxarifado** | Inventário, auditoria, manutenção, divergências |
| Desenvolvimento | **Laboratório de Sistemas** | Bugs, entregas, testes, documentação e homologação |
| Integrações/API | **Portal das Integrações** | Webhooks, autenticação, contratos API, monitoramento |
| IA / automação | **Núcleo de Automação** | n8n, agentes de IA, relatórios inteligentes |
| Dados e analytics | **Arquivo de Dados** | SQL, ETL, qualidade de dados, indicadores |
| Operação geral | **Sala de Comando** | Agenda, planejamento semanal, PDI, guilda, ranking |
| Gestão | **Console do Game Master** | Criar, atribuir, auditar, validar e medir |

**[PROPOSTO]** Essas regiões são inicialmente telas/menus navegáveis. Um mapa explorável em tempo real é opcional e fica para fase posterior.

---

## 4. Loop central do jogo

### 4.1 Fluxo de missões reais

```text
GM cadastra/atribui missão
    → Jogador visualiza na agenda
    → Jogador executa atividade real fora do jogo
    → Jogador registra conclusão e evidência
    → Sistema marca como “aguardando validação”
    → GM (ou verificador autorizado) aprova/rejeita com justificativa
    → Em caso de aprovação: XP, progresso de missão e possíveis recompensas
    → Árvore de skills / nível / histórico são atualizados
```

**[DEFINIDO]** Apenas encerrar chamados não deve ser tratado automaticamente como execução bem-feita. O critério precisa considerar qualidade, rastreabilidade e cumprimento de procedimentos.

**[PROPOSTO]** No protótipo todos os eventos reais são simulados/localmente cadastrados. Eventos importados de plataformas externas ficam para fase futura.

### 4.2 Tipos de missões

| Tipo | Origem | Exemplo real | Representação lúdica |
|---|---|---|---|
| Missão diária | Rotina de agenda | Organizar prioridades e atualizar status | Checkpoint diário |
| Missão semanal | Checklist | Cumprir compromissos e tratar pendências | Missão de consistência |
| Missão técnica | Chamado | Resolver falha de impressora | Mob “Dispositivo Offline” |
| Missão técnica | AD/GPO | Corrigir política de acesso | Mob “Guardião da GPO” |
| Missão de projeto | Desenvolvimento | Entregar ajuste com testes | Quest de projeto |
| Missão especial | Incidente crítico | Restaurar serviço com documentação | Boss “Queda do Serviço” |
| Missão de inovação | n8n/IA | Automatizar relatório | Quest “Fluxo Autônomo” |
| Missão PDI | Plano individual | Criar melhoria e apresentar resultado | Trilha principal do personagem |
| Missão de guilda | Trabalho em equipe | Auditoria de estoque concluída | Raid cooperativa |

**Exemplos reais do repertório da TI do Grupo Ramos (usar somente como nomes/assuntos fictícios no seed):** Painel Financeiro, MOTOLOC, aplicativos internos, migração para Omie, chamados internos, integração ProTrack365/iLeva, automações n8n, suporte ao Kommo CRM, controle de estoque, painel de agendamento, painéis de dados, integração de APIs e webhooks.

> **Não incorporar na demonstração números reais, dados de clientes, chaves API, credenciais, IMEIs, documentos pessoais, conteúdo de chamados reais ou informações confidenciais.**

---

## 5. PvE — batalhas contra mobs e bosses de TI

### 5.1 Conceito

**[DEFINIDO]** Mobs representam demandas ou desafios reais do setor; bosses representam incidentes e projetos de maior complexidade. Ao interagir com um chamado, o jogador entra em uma interface de “batalha tecnológica”.

**[PROPOSTO]** A batalha é **um minigame tático por turnos**. A vitória visual não substitui o requisito de concluir a atividade profissional; a liberação de XP operacional depende da validação da missão correspondente.

### 5.2 Inimigos exemplificativos

- `Ticket Esquecido` — compromisso sem acompanhamento.
- `Impressora Fantasma` — incidente de periférico.
- `Loop de Autenticação` — acesso e identidade.
- `Bug Intermitente` — desenvolvimento/testes.
- `API 503` — falha de integração.
- `Divergência do Almoxarifado` — inventário incorreto.
- `Latência da Rede` — disponibilidade/infraestrutura.
- `Boss: Incidente de SLA` — indisponibilidade crítica simulada.
- `Boss: Migração de ERP` — desafio de projeto com marcos, testes e homologação.

### 5.3 Habilidades de combate sugeridas

| Skill | Classe preferencial | Efeito fictício (gameplay) |
|---|---|---|
| Diagnóstico Rápido | Todas | Revela fraqueza do mob |
| Correção de Falha | Guardião | Reduz integridade do erro |
| Firewall de Contenção | Guardião | Cria escudo de proteção |
| Script de Automação | Tecnomante | Efeito progressivo no erro |
| Deploy Controlado | Engenheiro | Golpe técnico com bônus após teste |
| Code Review | Engenheiro / Líder Técnico | Aumenta precisão da próxima ação |
| Mentoria Técnica | Líder Técnico | Bônus de suporte em missão cooperativa |
| Plano de Contingência | Líder Técnico | Mitiga evento crítico |
| Consulta à IA | Tecnomante / Todas | Oferece dica estratégica; não resolve automaticamente uma missão real |

**[PROPOSTO]** Usar indicadores `Integridade do Sistema`, `Energia` e `Escudo` no lugar de combate físico gráfico. Exibir efeitos digitais e mensagens de diagnóstico, não cenas violentas.

### 5.4 Regras a definir

**[PENDENTE]** Fórmula de combate, quantidade de turnos, dificuldade, status negativos, drops, equipamentos, curas, multiplayer cooperativo e consequências de derrota. Para o MVP, adotar um **combate determinístico simples e testável**, com interface clara e sem afetar avaliações reais em caso de derrota no minigame.

---

## 6. PvP 1x1 — duelo técnico

**[DEFINIDO]** O jogo precisa oferecer batalhas entre dois jogadores.

**[PROPOSTO — implementação local]** Duelo tático em turnos no mesmo navegador, escolhendo dois perfis; um jogador pode ser controlado por IA simples local caso só exista uma pessoa usando o aplicativo.

**[PENDENTE]** PvP em navegadores distintos, matchmaking, autenticação dos participantes, tempo limite dos turnos, ranking competitivo e servidor autoritativo.

**Regras de justiça [PROPOSTO]:**
- Nivelar atributos ou usar ligas de nível semelhante para evitar vantagem estrutural entre cargos.
- PvP não deve gerar XP do PDI nem impacto na remuneração.
- Derrotas PvP não retiram XP profissional nem reduzem indicadores reais.
- Preferir recompensas cosméticas, badges e títulos recreativos.
- Usar logs de resultado para auditoria do jogo, não como prova de produtividade.

---

## 7. Árvore de skills e progressão

### 7.1 Estrutura esperada

**[DEFINIDO]** Cada classe possui árvore de habilidades conectada às competências do cargo e às metas do PDI.

**[PROPOSTO]** Nós de skill com:

```ts
type SkillNode = {
  id: string;
  classId: string;
  name: string;
  category: 'technical' | 'organization' | 'innovation' | 'communication' | 'leadership';
  description: string;
  maxRank: number;
  prerequisites: string[];
  requiredLevel: number;
  pointCost: number;
  combatEffect?: string;
  realWorldCompetency?: string;
};
```

**Trilhas sugeridas por classe:**
- **Isabelle / Tecnomante:** Rotina Organizada → Excel/Relatórios → AD/GPO → Prompting → Automação n8n → Inovação Aplicada.
- **Felipe / Guardião:** Diagnóstico → Gestão de Agenda → Evidência Técnica → Qualidade de Encerramento → Redes → Prevenção de Retrabalho.
- **Victor / Engenheiro:** Planejamento → Documentação → Integrações → Testes/Homologação → Autonomia → Arquitetura.
- **Danilo / Líder Técnico:** Comunicação → Gestão de Demandas → Code Review → Mentoria → Delegação → Coordenação Técnica de Projeto.

**Atenção:** os nós representam evolução técnica e habilidades do jogo; liberar uma skill não certifica competência, cargo formal nem promoção.

### 7.2 XP, níveis e moedas

- **[DEFINIDO]** Haverá XP, níveis e recompensas.
- **[PENDENTE]** Curva exata de XP, quantos pontos por ação, moedas virtuais, inventário, recompensas físicas/financeiras e critérios do ranking.
- **[PROPOSTO]** Separar `XP de progresso profissional validado` de `pontuação recreativa de combate`; esta última não pode gerar recompensas corporativas sozinha.
- **[PROPOSTO]** Usar um `XP Ledger` imutável com motivo, origem, data, validador e eventual estorno documentado; proibir dupla premiação do mesmo evento.

---

## 8. Checklist semanal, organização e gamificação

### 8.1 Requisitos definidos

**[DEFINIDO]** O gestor precisa verificar semanalmente se:
- a agenda está alimentada;
- os compromissos planejados foram acompanhados;
- as entregas concluídas estão identificadas;
- pendências têm status e justificativas;
- as atividades estão organizadas e rastreáveis;
- há evolução prática no PDI, incluindo entregas palpáveis (curso, melhoria, automação, processo ou sistema).

**[DEFINIDO]** O acompanhamento deve ser recorrente, e não apenas verbal.

### 8.2 Rubrica sugerida para piloto [PROPOSTO, NÃO APROVADA]

| Critério | Pontos máximos | Evidência |
|---|---:|---|
| Agenda e planejamento | 20 | Calendário/backlog com prioridades e datas |
| Compromissos e acompanhamento | 25 | Marcos concluídos e pendências justificadas |
| Qualidade / documentação / processo | 25 | Checklist de qualidade e amostras validadas |
| Desenvolvimento PDI / inovação | 20 | Entrega incremental demonstrável |
| Comunicação e colaboração | 10 | Bloqueios comunicados, repasses e cooperação |
| **Total** | **100** | **Checklist semanal do GM** |

**Regras de equidade [PROPOSTO]:**
- Não interpretar volume bruto de chamados como produtividade individual total.
- Ajustar critérios por função e tipo de atividade (chamados x projetos x infraestrutura).
- Ausências autorizadas, férias, escala e falta de demanda atribuída devem ser consideradas, sem punição indevida.
- Não fazer inferências sobre honestidade ou esforço sem evidência verificável.
- Auditorias de chamados devem seguir critérios objetivos e aplicáveis a todos.
- Permitir contestação e ajuste documentado pelo GM.
- Definir a pontuação final e vínculo com prêmios somente após aprovação de RH/diretoria, quando necessário.

### 8.3 Frequências

| Frequência | Atividade | Status |
|---|---|---|
| Diária | Check-in, agenda e bloqueios | DEFINIDO como prática desejada |
| Semanal | Checklist, revisão e distribuição de missões | DEFINIDO |
| Quinzenal | Feedback/PDI 1:1 | DEFINIDO |
| Mensal | Resultado e auditoria de estoque / progressão da temporada | DEFINIDO como contexto operacional |
| 30/60/90 dias | Entregas de desenvolvimento por pessoa | DEFINIDO |
| 4 semanas | Duração de temporada piloto | PROPOSTO |

---

## 9. PDI como campanha principal de cada personagem

| Jogador | Marco 30 dias | Marco 60 dias | Marco 90 dias |
|---|---|---|---|
| Isabelle | Agenda estruturada e prática documentada de software | Protótipo de melhoria com IA para atividade real | Solução simples demonstrada, com instruções e antes/depois |
| Felipe | Agenda/checklist de encerramento | Auditoria amostral e correção de causas de retrabalho | Processo de atendimento melhorado e documentado |
| Victor | Cronograma de projetos com riscos e responsáveis | Melhoria técnica testada e homologada | Projeto conduzido com autonomia e apresentação de resultados |
| Danilo | Plano de liderança técnica / condução de reunião | Liderança de projeto-piloto e apoio à equipe | Entrega liderada com métricas, documentação e apresentação |

**Status:** as linhas acima são propostas de metas operacionais derivadas do PDI conversado, não metas contratuais nem aprovações formais. O gestor precisa validar escopo, disponibilidade, critérios e prazo com cada colaborador.

**[DEFINIDO]** Cada pessoa deve apresentar alguma **entrega concreta**, além de evolução comportamental.

---

## 10. Recompensas, itens e temporadas

**[DEFINIDO]** A progressão deve oferecer níveis, conquistas e recompensas.

**[PROPOSTO]** Recompensas do piloto: títulos de guilda, badges, skins, molduras, cosméticos e destaque em conquistas coletivas.

**[PENDENTE]** Qualquer recompensa real — folga, verba, dinheiro, prêmio, benefício, mudança de cargo — depende de definição explícita, orçamento e validação institucional. Não implementar promessa automática ou modificar regras do MVP corporativo existente.

**[PROPOSTO]** Um ranking opcional de progresso recreativo pode existir, mas evitar exibir publicamente dados pessoais detalhados, suspeitas, correções disciplinares, comparações salariais ou feedback confidencial.

---

## 11. Game Master — console de gestão

### 11.1 Permissões [DEFINIDO em conceito]

O Game Master é o gestor, com poderes de configurar e acompanhar o jogo. Não é um player comum. O menu deve incluir:

1. **Painel de guilda:** atividades da semana, status e alertas.
2. **Cadastro de missões/mobs:** dificuldade, origem, prazo, responsáveis e critérios de evidência.
3. **Acompanhamento:** progresso de personagem, PDI e checklist semanal.
4. **Validação:** aprovar, rejeitar ou pedir complementos com justificativa.
5. **Temporadas:** criar período, metas, desafios e recompensas.
6. **Auditoria:** histórico de decisões e concessões de XP.
7. **Configuração:** classes, catálogo de skills e regras (com controle de versões).

### 11.2 Governança [PROPOSTO]

- Nenhum jogador modifica sua própria pontuação validada.
- Aprovações e alterações ficam auditadas.
- Não expor dados individuais do PDI a outros colaboradores por padrão.
- Um perfil Game Master pode visualizar dados de todos; perfis jogadores só visualizam seus próprios dados e as informações públicas do jogo.
- Não permitir que mecânicas recreativas substituam avaliação de desempenho formal.
- Mensagens de feedback devem ser baseadas em fatos e evidências, evitando rótulos pessoais.

---

## 12. Telas mínimas do MVP

| Rota sugerida | Tela | Conteúdo essencial | Prioridade |
|---|---|---|---|
| `/` | Dashboard / Central GR | Status, menu, missões, XP, evento atual | P0 |
| `/characters` | Seleção/criação | Avatares, nomes, classes e customização | P0 |
| `/character/:id` | Perfil | Classe, nível, XP, atributos, conquistas | P0 |
| `/skills/:id` | Árvore de skills | Nós, pré-requisitos, ranks e desbloqueio | P0 |
| `/missions` | Missões | Agenda, filtros, status e evidências | P0 |
| `/battle/pve` | Batalha PvE | Mob, habilidades, turnos, resumo | P0 |
| `/battle/pvp` | Batalha PvP | Seleção de personagens e duelo local 1x1 | P0 |
| `/gm` | Console GM | CRUD de quests, checklists e validações | P0 |
| `/rewards` | Inventário e conquistas | Títulos, cosméticos, badges | P1 |
| `/leaderboard` | Ranking e temporada | Placar recreativo com configurações de privacidade | P1 |
| `/reports` | Relatórios gerenciais | Tendência, andamento PDI, qualidade | P1 |

**P0** = necessário para demonstrar o loop inicial. **P1** = pode entrar após estabilidade do núcleo.

---

## 13. Direção de UI/UX e assets

### 13.1 Visual [DEFINIDO]

- Tema escuro, neon ciano, roxo e âmbar, HUD sci-fi.
- Cartões de personagem, badges, atributos, barras de progresso e telas de batalha.
- Identidade de TI corporativa, com ambientes de data center, redes, consoles, circuitos e hologramas.
- Português do Brasil com vocabulário de TI e RPG: *Missão*, *Chamado*, *Boss*, *Guilda*, *Skills*, *Checkpoint*, *Level Up*.
- Interface responsiva para desktop primeiro; tablet e celular em segunda etapa.

### 13.2 Referências visuais incluídas no pacote

| Arquivo | Propósito |
|---|---|
| `assets/01_pvp_arena.png` | Arena PvP, disposição dos HUDs e habilidades |
| `assets/02_personagem_skills.png` | Criação de personagem, classes, atributos, árvore de skills |
| `assets/03_pve_chamados.png` | Combate PvE contra mob ligado a chamado |
| `assets/04_identidade_grupo_ramos.png` | Direção visual do TI QUEST com temática Grupo Ramos, GM e chamados |

> Imagens ilustrativas geradas durante a concepção. **Não** são protótipos funcionais, nem documentos de identidade visual oficial. Recriar a UI com componentes acessíveis e código próprio; não usar os PNGs inteiros como telas estáticas.

---

## 14. Arquitetura técnica

### 14.1 Stack [PROPOSTA para o MVP]

| Camada | Sugestão | Motivo |
|---|---|---|
| Aplicação web | React + TypeScript + Vite | Desenvolvimento rápido e tipado |
| Estilização | Tailwind CSS | UI consistente e modular |
| Componentes visuais | Biblioteca de ícones, componentes próprios | HUD original e flexível |
| Estado do cliente | Zustand | Estado compartilhado de personagem, quests e combate |
| Árvore interativa | React Flow / `@xyflow/react` | Nós conectados e zoom/pan |
| Batalha 2D | Começar com React/CSS; Phaser opcional | Evitar complexidade antes de validar combate |
| Persistência inicial | `localStorage` com schema/versionamento | Protótipo executável sem servidor |
| Testes | Vitest + React Testing Library | Regras de progressão e fluxo de estado |
| Backend futuro | Node.js (REST) + PostgreSQL | Auditoria, autenticação e integração |
| Multiplayer real futuro | Colyseus/WebSocket, a decidir | Sincronização de PvP entre clientes |
| Integrações futuras | n8n, webhooks e APIs autorizadas | Sincronizar chamados e demandas |

**Observação:** React Flow/Phaser/Colyseus são sugestões técnicas, não dependências obrigatórias do MVP. Avaliar compatibilidade com versões instaladas.

### 14.2 Fronteiras de domínio [PROPOSTO]

```text
UI / Pages
 ├─ Guild Dashboard
 ├─ Character Creator + Profile
 ├─ Skill Tree
 ├─ Quests + Weekly Checklist
 ├─ PvE/PvP Combat UI
 └─ Game Master Console
             ↓
Application Services (TypeScript, sem dependência do UI)
 ├─ CharacterService
 ├─ QuestService
 ├─ ProgressionService
 ├─ CombatEngine
 ├─ ChecklistService
 └─ GMValidationService
             ↓
Repositories / Adapters
 ├─ LocalStorageRepository (MVP)
 ├─ MockTicketProvider (MVP)
 └─ ApiRepository + n8n Event Adapter (futuro)
```

A **CombatEngine** precisa ser uma biblioteca pura e testável, sem dependência do React. A **ProgressionService** não deve conceder XP operacional sem verificação de um evento validado.

### 14.3 Modelo de dados inicial [PROPOSTO]

```ts
type UserRole = 'PLAYER' | 'GAME_MASTER';
type QuestStatus =
  | 'DRAFT' | 'AVAILABLE' | 'ASSIGNED' | 'IN_PROGRESS'
  | 'AWAITING_VALIDATION' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
type QuestType = 'DAILY' | 'WEEKLY' | 'TICKET' | 'PROJECT' | 'PDI' | 'GUILD' | 'BOSS';

type Character = {
  id: string;
  employeeDisplayName: string;
  jobTitle: string;
  classId: string;
  avatarId: string;
  isActive: boolean;
  level: number;
  xp: number;
  skillPoints: number;
  unlockedSkills: Record<string, number>;
};

type Quest = {
  id: string;
  type: QuestType;
  title: string;
  description: string;
  assignedCharacterIds: string[];
  status: QuestStatus;
  dueAt?: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'BOSS';
  evidenceRequired: boolean;
  linkedPdiMilestoneId?: string;
  source: 'MANUAL' | 'MOCK' | 'INTEGRATION';
  externalRef?: string;
};

type QuestValidation = {
  id: string;
  questId: string;
  characterId: string;
  evidenceSummary: string;
  decision: 'APPROVED' | 'REJECTED' | 'NEEDS_CHANGES';
  validatorUserId: string;
  reason: string;
  decidedAt: string;
};

type XpLedgerEntry = {
  id: string;
  characterId: string;
  sourceType: 'QUEST' | 'CHECKLIST' | 'SEASON' | 'ADJUSTMENT';
  sourceId: string;
  amount: number;
  reason: string;
  grantedAt: string;
  approvedBy?: string;
};

type WeeklyChecklist = {
  id: string;
  characterId: string;
  weekStartDate: string;
  criteria: Array<{ criterionId: string; score: number; maxScore: number; evidence?: string }>;
  total: number;
  status: 'DRAFT' | 'SUBMITTED' | 'VALIDATED';
  validatedBy?: string;
};

// Entidades adicionais sugeridas:
// User, ClassDefinition, SkillNode, PdiGoal, Battle, BattleTurn,
// MobDefinition, RewardDefinition, RewardGrant, Season, AuditLog.
```

### 14.4 Eventos e idempotência [PROPOSTO]

```json
{
  "eventId": "evt_demo_001",
  "eventType": "quest.validation.approved",
  "occurredAt": "2026-11-22T12:00:00-03:00",
  "data": {
    "questId": "quest_demo_001",
    "characterId": "char_demo_isabelle",
    "validatorId": "gm_demo",
    "source": "MANUAL"
  }
}
```

Uma aprovação só pode criar um crédito de XP para a mesma origem; processamentos repetidos devem ser **idempotentes**. Se um chamado aprovado reabrir, definir revisão com justificativa e trilha auditável, sem apagar histórico.

**Fuso horário:** America/Fortaleza. Persistir timestamps padronizados; semana operacional e feriados devem ser configuráveis.

### 14.5 Segurança / privacidade [PROPOSTO]

- A demo não usa banco corporativo, tokens, credenciais, dados de clientes ou identificadores sensíveis.
- Perfis de usuários demo, autorização real de backend apenas na fase apropriada.
- Não tratar `localStorage` como autorização segura de produção.
- Logs técnicos sem dados pessoais desnecessários.
- Restringir dados individuais de PDI ao colaborador e ao GM.
- Validar ações de XP/premiação no backend quando houver uso multiusuário.

---

## 15. Referências GitHub para Claude estudar

Bibliotecas e repositórios consultados para orientar a implementação, não código copiado automaticamente:

1. **Phaser:** https://github.com/phaserjs/phaser — framework 2D para efeitos e arenas de combate.
2. **React Flow / xyflow:** https://github.com/xyflow/xyflow — editor/visualizador de nós de skill.
3. **Zustand:** https://github.com/pmndrs/zustand — estado de UI e domínios locais.
4. **Colyseus:** https://github.com/colyseus/colyseus — referência futura para PvP autoritativo/multiplayer.

**Instruções:** verificar versões atuais, documentação e licenças no momento da instalação; incluir avisos de licença de dependências. Priorizar dependências realmente úteis, evitando complexidade desnecessária.

---

## 16. Roadmap de implementação para Claude Code

### Fase 0 — Preparação / contrato de desenvolvimento

**Objetivo:** deixar o projeto reproduzível.

- Criar repositório com Vite + React + TS, Tailwind e ESLint.
- Criar `README.md`, `docs/DECISIONS.md`, `.env.example` (sem segredos).
- Criar tema com tokens visuais, layout responsivo e navegação.
- Criar seeds de personagens/missões fictícias.
- Garantir `npm install` e `npm run dev` sem erros.

**Aceite:** aplicativo abre no localhost, navegação principal funciona e não há uso de API real.

### Fase 1 — Personagens e classes

- Tela de escolha/criação com 4 classes iniciais, além de visão GM.
- Avatar, atributos, XP, nível, cards de classe e perfil.
- Persistir no `localStorage` e suportar reset da demo.

**Aceite:** criar/editar personagem permitido e recarregar página sem perder dados.

### Fase 2 — Missões e checklist

- Listagem de missões, filtros, detalhes, status e evidência textual demonstrativa.
- Agenda por semana, pendências, prazo e categoria.
- Checklist semanal proposto de 100 pontos, configurável no código.
- GM aprova/rejeita missões e grava histórico.

**Aceite:** missão aprovada muda status e XP é concedido exatamente uma vez.

### Fase 3 — PvE funcional

- Catálogo de mobs com temas de TI.
- Arena com turnos, skills, integridade, energia, escudo, efeitos e log.
- Concluir combate demonstrativo; atrelar resultado visual à missão.
- Nunca conceder XP operacional apenas pelo combate; validar quest.

**Aceite:** PvE jogável de início ao fim, com vitória/derrota, feedback claro e reinício.

### Fase 4 — Árvore de skills

- Desenho em nós interativos.
- Pré-requisitos, custos, pontos, níveis e desbloqueios.
- Efeito de habilidades no combate, com testes unitários.

**Aceite:** skills bloqueadas só liberam quando requisitos são atendidos.

### Fase 5 — PvP local 1x1

- Selecionar dois personagens e rodar turnos alternados no mesmo dispositivo.
- Normalização de atributos para equilíbrio inicial.
- Registro de placar recreativo separado do XP profissional.

**Aceite:** duelo completo, sem travamento; derrotas não afetam PDI.

### Fase 6 — Console GM + relatório

- Quests: criar, editar, atribuir e validar.
- Acompanhamento por semana/personagem/PDI.
- Resumo executivo de qualidade, pendências e progressão.
- Ajustes auditáveis no modo demo.

**Aceite:** gestor consegue simular uma semana da equipe e visualizar a origem de cada XP.

### Fase 7 — Hardening e preparação para integração

- Testes unitários das fórmulas; testes da jornada principal.
- Revisar responsividade, estados vazios, acessibilidade e erros.
- Separar contrato de dados mock da integração futura.
- Documentar limites de segurança e próximos passos.

**Aceite:** `npm run build`, `npm run test` e verificações de tipos passam sem erros.

---

## 17. Critérios de aceite funcionais globais

1. Um usuário pode criar ou selecionar um personagem e ver sua classe definida.
2. O dashboard apresenta missões e pendências associadas ao personagem.
3. Um chamado de demonstração aparece como mob de TI e inicia um PvE jogável.
4. É possível executar batalha PvP 1x1 **local**.
5. A árvore de skills apresenta conexões, pré-requisitos e desbloqueio funcional.
6. O GM consegue cadastrar missão, aprovar evidência e conceder XP controlado.
7. A mesma missão não pode premiar XP duas vezes via aprovação repetida.
8. Checklist semanal com pontuação e justificativa é registrado e consultável.
9. Relatórios distinguem quantidade, qualidade, PDI e participação recreativa.
10. Nenhuma tela pressupõe conexão ativa com ERP, n8n ou sistema corporativo.
11. O layout preserva a identidade de TI do Grupo Ramos e usa português correto.
12. Há instruções claras para executar e testar em `localhost`.

---

## 18. Decisões pendentes — backlog do gestor

| ID | Tema | Pergunta a decidir | Prioridade | Valor provisório para protótipo |
|---|---|---|---|---|
| D01 | Pontuação | Quanto XP cada tipo de missão concede? | Alta | Tabela configurável de exemplo |
| D02 | Checklist | Os pesos 20/25/25/20/10 serão adotados? | Alta | Usar apenas como piloto demonstrativo |
| D03 | Validação | Quem além do GM pode aprovar evidências? | Alta | Apenas GM |
| D04 | Fonte de chamados | De qual sistema de chamados importar, e por qual API? | Alta para produção | Dados mock manuais |
| D05 | PDI | Quais metas, prazos e evidências cada pessoa aprova formalmente? | Alta | Metas como rascunho |
| D06 | Premiação | Quais recompensas reais, orçamento e autorizações? | Alta antes de uso corporativo | Apenas cosméticos e títulos |
| D07 | Identidade visual | Logo oficial, cores e fontes da marca | Média | Tema original sem logotipo oficial |
| D08 | Contas | Login corporativo/SSO ou contas próprias? | Alta para multiplayer real | Perfis locais demo |
| D09 | PvP | Haverá multiplayer simultâneo online? | Média | Duelo local no mesmo navegador |
| D10 | Combate | Regras, estatísticas, turnos, itens e balanceamento | Média | Sistema tático simples testável |
| D11 | Temporada | Ciclo semanal, mensal, 4 semanas ou trimestre? | Média | Piloto de 4 semanas |
| D12 | Ranking | O que será público e como evitar competição injusta? | Alta antes de rollout | Ranking recreativo opcional |
| D13 | Folgas | Como considerar escalas, férias, feriados e ausências? | Alta | Semana configurável sem punições automáticas |
| D14 | Líder Técnico | Escopo de delegação do Danilo aprovado formalmente? | Alta | Classe temática, sem privilégios administrativos |
| D15 | Incidente | Reabertura/retrabalho altera XP de que modo? | Média | Marcar para revisão manual auditável |
| D16 | Evidências | Links, anexos, capturas, validação automatizada? | Média | Texto de evidência na demo |
| D17 | Infraestrutura | Onde hospedar a versão multiusuário depois do localhost? | Baixa para MVP | Preparar separação frontend/backend |
| D18 | Integrações | Quais n8n/webhooks/APIs entram primeiro? | Média | Nenhuma na demo |
| D19 | Avatar | Criação por peças, upload, ilustração ou seleção fixa? | Baixa | Avatares originais predefinidos |
| D20 | Política de dados | Quem vê produtividade, checklist, XP e feedback individual? | Alta | GM + próprio colaborador |

**Procedimento:** ao concluir cada fase, Claude deve listar decisões assumidas e perguntas de negócio ainda abertas, **sem bloquear o protótipo por decisões que possam ser simuladas com segurança**.

---

## 19. Prompt pronto para Claude Code

Copie o texto a seguir como mensagem inicial ao Claude Code e envie este arquivo Markdown junto com o diretório `assets/`.

```text
Você é um Senior Full-Stack Engineer, Game Systems Designer e UI Engineer.

Quero implementar o projeto TI QUEST — Grupo Ramos em ambiente localhost.
Use o arquivo TI_QUEST_GUIA_BUILD_CLAUDE.md como documento-fonte (GDD + PRD)
e as 4 imagens da pasta assets/ apenas como referências visuais.

REGRAS CRÍTICAS:
1. Respeite as marcações [DEFINIDO], [PROPOSTO] e [PENDENTE].
2. Não apresente imagens conceituais como se o jogo já estivesse implementado.
3. Não integre APIs reais, não peça credenciais e não use dados corporativos sensíveis.
4. Mantenha todas as missões contextualizadas em TI do Grupo Ramos.
5. O Game Master é o gestor, e Danilo é um personagem de classe Líder Técnico,
   sem poderes de coordenador ou de gestor.
6. XP operacional só pode ser concedido após validação de missão; previna duplicação.
7. PvP é uma competição recreativa independente da avaliação real.
8. Utilize arquitetura modular, TypeScript estrito e testes para regras essenciais.
9. Priorize um MVP totalmente funcional antes de implementar animações complexas.
10. Não fique apenas no planejamento: gere código executável, testes e README.

PLANO DE ENTREGA:
A. Inspecione os arquivos do diretório atual e apresente um plano curto.
B. Monte React + Vite + TypeScript + Tailwind e navegação.
C. Crie personagens, perfis, classes e persistência local de demo.
D. Implemente quests, checklist, aprovação GM, ledger de XP.
E. Implemente PvE tático de chamados e habilidades.
F. Implemente skill tree e PvP local 1x1.
G. Construa Console do Game Master.
H. Rode testes/build e corrija erros.

Entregáveis obrigatórios:
- Código-fonte organizado e tipado;
- README com instalação, execução e testes;
- docs/DECISIONS.md com escolhas feitas e pendências;
- Dados de demonstração contextualizados na TI do Grupo Ramos;
- Fluxo jogável completo em localhost.

Comece pela Fase 0 e Fase 1, mas mantenha o plano das demais fases.
Não faça perguntas sobre detalhes que já podem ser resolvidos com mocks
ou com uma hipótese explicitamente registrada.
```

---

## 20. Definição de sucesso

O TI QUEST terá cumprido sua proposta quando o gestor conseguir entrar como Game Master, cadastrar/atribuir missões reais ou simuladas, cada colaborador puder visualizar sua agenda e PDI como jornada, resolver desafios temáticos de TI, jogar PvE/PvP, evoluir personagem e árvore de habilidades e demonstrar progresso **mensurável, auditável e justo**, sem confundir fantasia do RPG com desempenho profissional ou hierarquia formal.

**Fim do documento — versão 0.1.**
