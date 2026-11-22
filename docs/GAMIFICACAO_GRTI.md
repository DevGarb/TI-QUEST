# Gamificação a partir do GRTI — modelo acordado em princípio

> Status: **PROPOSTO, aceito em linhas gerais pelo gestor** (22/11/2026). Números calibráveis; ajustes pendentes.

## Três usos da pontuação do GRTI

| No jogo | Origem no GRTI | Regra inicial |
|---|---|---|
| XP / Level | Pontos de chamados `Fechado` (`categories.score`; projetos: `story_points`) | 1 pt = 10 XP. Nunca diminui |
| Atributos | Categoria *Macro* do chamado | O atributo correspondente cresce ("você vira o que você faz") |
| Bônus de meta | % da meta individual do mês (`performance_goals`) | 80% → +10% XP e 1 pt de skill · 100% → +25% XP, 2 pts e badge · 120% → +40% XP, 3 pts e título |

Selos de qualidade: CSAT ≥ 4,5 vale "Atendimento Crítico"; retrabalho abaixo da meta vale "Zero Reabertura".
A premiação MVP em dinheiro continua só no GRTI. No jogo ela aparece apenas como troféu cosmético.

## Mecânicas derivadas
- Chamados abertos = horda de mobs (envelhecem perto do prazo). Prioridade Urgente = boss.
- Meta da equipe = boss do mês (raid cooperativa).
- Preventivas = missões diárias.
- Sprints = dungeons.
- CSAT 5 = acerto crítico.
- **P.O.P. publicado = capítulo do Grimório da Guilda** — implementado em `/grimorio` (livro com sumário, virada de página, assinatura caligráfica do autor e selo do GM).

## Proteções
- O bônus usa % da meta individual, não volume bruto.
- Retrabalho reduz bônus e selo, não XP. Estorno só pelo GM, com justificativa.
- Ranking público = raid da equipe e badges. Números individuais ficam com o dono e o GM.
- O XP de chamados precisa bater com `get_metas_tecnicos` (teste de conciliação).

## Pendências
Ajustes que o gestor ainda vai definir. Ver também D21 em `DECISIONS.md`.
