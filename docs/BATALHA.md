# Batalha contra os chamados (PvE) — Fase 3

Cada chamado aberto vira um **monstro** que ronda a Torre do Arauto. O jogador enfrenta o monstro numa
batalha por turnos com **d20**, usando os poderes da sua classe.

> **Regra de ouro:** a batalha é **recreativa**. Vencer **não dá XP** e perder **não tira nada**.
> O XP do chamado só entra pelo ledger depois que o Game Master valida a missão real (GDD §5.1).

Código: regras em `src/domain/battle.ts` (puro e testado), monstros em `src/domain/monsters.ts`,
tela em `src/pages/Battle.tsx`, efeitos em `src/game/battleVfx.ts`, arte dos monstros em `src/game/monsterArt.ts`.

## Como entrar
- Na vila, chegue perto de um monstro e aperte **E**: **Enfrentar** ou **Treinar (todos os poderes)**.
- Ou abra a **Torre do Arauto** e clique em **Enfrentar** ao lado do chamado.
- **Treino** libera os 4 poderes da classe para experimentar. Vitórias de treino não contam no histórico.

## O turno
1. **Você age**: Golpe, Defender, um poder ou Fugir. Algumas ações dão uma **ação extra** (no máximo uma por turno).
2. **O monstro age**: a próxima ação dele fica **sempre visível** no cartão ("Próxima: …"), então dá para se preparar.
3. **Fim da rodada**: efeitos contínuos, contagem dos status e **+2 de energia** (máximo 6).

Escudos duram até o próximo turno de quem os ergueu.

## Números [PROPOSTO — balancear no piloto]

| Item | Valor |
|---|---|
| Integridade do herói | 80 + 6 por nível acima do 1 |
| Energia | começa com 3, ganha 2 por rodada, máximo 6 |
| Acerto | d20 + modificador (+2 se o alvo estiver **Analisado**, +3 se **Revisado**) ≥ defesa do monstro |
| 1 natural / 20 natural | erra sempre / crítico (dano ×2) |
| Modificador | atributo do elemento ÷ 20 (Arcano=Automação, Luz=Infraestrutura, Engenho=Desenvolvimento, Sabedoria=Liderança) |
| Bônus de nível | (nível − 1) ÷ 2, somado a dano, escudo e cura |
| Ponto fraco | dano ×1,5 se o elemento do poder for a fraqueza do monstro |
| Analisado | o monstro recebe +25% de dano e fica mais fácil de acertar |

### Força dos monstros (pela dificuldade da missão)

| Dificuldade | Integridade | Ataque | Defesa |
|---|---|---|---|
| Fraco (EASY) | 45 | 6 | 9 |
| Comum (MEDIUM) | 70 | 8 | 11 |
| Perigoso (HARD) | 90 | 9 | 12 |
| Chefe (BOSS) | 140 | 11 | 13 |

Ações do monstro: **ataque** (dano = ataque), **efeito negativo** (metade do ataque + Falha ou Lentidão),
**guarda** (escudo de 1,5× o ataque) e **golpe crítico** (2,2× o ataque), que é anunciado antes.

## Tipos de monstro (pelo assunto do chamado)

| Monstro | Palavras do chamado | Fraqueza | Golpe crítico |
|---|---|---|---|
| Impressora Fantasma | impressora, periférico, scanner, toner | Luz | Atolamento Total |
| Serpente do Loop | autenticação, GPO, login, senha, acesso, AD | Arcano | Bloqueio de Conta |
| Bug Intermitente | bug, erro, exceção, painel, sistema, tela | Engenho | Exceção Não Tratada |
| Espectro da Latência | rede, latência, lentidão, Wi-Fi, VPN, switch | Luz | Timeout |
| Mímico do Almoxarifado | inventário, almoxarifado, estoque, patrimônio | Sabedoria | Inventário Fantasma |
| Colosso 503 | API, 503, integração, webhook | Engenho | Indisponibilidade Total |
| Ticket Esquecido | (qualquer outro assunto) | Sabedoria | SLA Estourado |

## Ações básicas

| Ação | Energia | Efeito |
|---|---|---|
| Golpe (Q) | 0 | Ataque de 6 + mod do elemento da classe |
| Defender (W) | 0 | Escudo de 6 + mod + nível e +1 de energia |
| Fugir | 0 | Volta para a vila; o monstro continua lá |

## Poderes por classe

`mod` = modificador do elemento; `nv` = bônus de nível.

### Tecnomante da Automação (Arcano)
| Nv | Poder | Energia | Na batalha | Competência real |
|---|---|---|---|---|
| 1 | Feitiço do Fluxo | 2 | Dano contínuo de 2 + mod + nv por 2 rodadas; acumula e ignora escudo | Automação de rotinas |
| 3 | Oráculo da IA | 1 | Analisa o alvo (3 rodadas), revela a fraqueza e dá um conselho | IA e prompt |
| 5 | Selo das Identidades | 3 | Ataque de 4 e o alvo perde a próxima ação | AD e GPO |
| 8 ★ | Grande Automação | 5 | Ataque de 8 multiplicado por (1 + fluxos ativos) | Inovação com IA |

### Guardião da Infraestrutura (Luz)
| Nv | Poder | Energia | Na batalha | Competência real |
|---|---|---|---|---|
| 1 | Diagnóstico Rápido | 1 | Analisa o alvo (3 rodadas) e revela a fraqueza | Diagnóstico de hardware e rede |
| 3 | Escudo Firewall | 2 | Escudo de 10 + 2×(mod + nv); devolve metade do que absorver | Segurança e contenção |
| 5 | Reparo de Campo | 2 | Cura 10 + mod + nv e remove um efeito negativo | Correção com evidência |
| 8 ★ | Bastião da Rede | 5 | Escudo de 18 + 2×(mod + nv) com devolução; o alvo perde a próxima ação | Estabilidade de rede |

### Engenheiro de Sistemas (Engenho)
| Nv | Poder | Energia | Na batalha | Competência real |
|---|---|---|---|---|
| 1 | Deploy Controlado | 2 | Ataque de 8; +6 se o alvo estiver Analisado | Entregas com plano de retorno |
| 3 | Bateria de Testes | 2 | Os próximos 2 ataques são críticos garantidos | Testes e homologação |
| 5 | Portal de Integração | 3 | Ataque de 6 que cura você no valor do dano; +1 de energia | Integrações e APIs |
| 8 ★ | Arquitetura Arcana | 5 | Golem que causa 6 + mod + nv por rodada durante 3 rodadas | Arquitetura de sistemas |

### Líder Técnico (Sabedoria)
| Nv | Poder | Energia | Na batalha | Competência real |
|---|---|---|---|---|
| 1 | Olhar do Revisor | 1 | Os próximos 2 ataques: +3 de acerto e +2 de dano | Code review que ensina |
| 3 | Mentoria | 2 | +2 de energia e uma ação extra | Mentoria técnica |
| 5 | Plano de Contingência | 3 | Anula o próximo golpe crítico do inimigo e dá escudo de 5 | Gestão de riscos |
| 8 ★ | Chamado da Guilda | 5 | Três aliados atacam (5 cada) e você ganha uma ação extra | Coordenação técnica |

Os poderes que falavam em "party" foram adaptados para a batalha **solo**. Na batalha em grupo (futura),
eles podem voltar a afetar os aliados.

## Efeitos visuais
Cada poder tem uma receita própria em `battleVfx.ts` (Canvas 2D, partículas em pixel com brilho):
projéteis de runas (Fluxo), círculo rúnico com correntes (Selo), raios (Grande Automação), cúpula hexagonal
(Firewall), muralha dourada (Bastião), foguete com fumaça (Deploy), feixe de drenagem (Portal), golem aliado,
estrelas de atordoamento, clarão vermelho no golpe crítico do monstro, números de dano e o d20 na tela.
Com `prefers-reduced-motion`, a flutuação dos sprites é desligada.

## Balanceamento
`src/domain/battle.test.ts` simula batalhas com uma política de jogo razoável e garante que:
- toda batalha termina;
- um herói nível 1 vence monstros **Fracos** na maioria das vezes;
- **Chefes** são difíceis no nível 1 e vencíveis no nível 8.

Para ajustar, mude `RULES` (`battle.ts`) e `MONSTER_STATS` (`monsters.ts`) e rode `npm test`.

## Histórico
Cada batalha gera um registro recreativo (`battles` no store): resultado, rodadas e se foi treino.
Ele **não entra no ledger** e **não deve ser usado em avaliação** (GDD §6, regras de justiça).
A Torre mostra "Vencido na arena · falta a validação do Mestre" para lembrar que o chamado real continua aberto.
