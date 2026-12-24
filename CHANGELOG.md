# Versões do TI QUEST

A versão aparece no canto inferior esquerdo da vila e na tela de entrada (`v1.0.0 · <commit>`) e em `/api/version`
(`release`). Cada PR sobe a versão no `package.json` com `npm run versao -- patch` (correção) ou `-- minor` (novidade)
e acrescenta uma linha aqui. `major` só quando o Mestre combinar (mudança grande de regra ou de temporada).

## 1.6.0 — 2026-12-24
Masmorra (T151): "Caçar de novo" cobra a entrada do nível, como na porta (antes repetia de graça), mostra o preço e trava
quando faltam moedas. A entrada mostra quantas moedas cada monstro deixa e com quantos comuns ela se paga. Na luta, os
quadrinhos das poções escurecem durante a espera de 1 segundo entre uma e outra.

## 1.5.0 — 2026-12-22
Teste nunca grava na produção (T150): o build recusa juntar modo de teste e servidor; o jogo diz à API se é de
produção, e o servidor de produção recusa gravar (e recusa a vila ao vivo) o que vier de teste ou de desenvolvimento;
`localhost` sai da lista de origens. Trava antiabuso ganha teto de valor por dia (10.000 × a recompensa da Masmorra) e
cada corte fica registrado com as moedas antes, enviadas e gravadas, as poções e peças tiradas. Pontos da caça seguem
o número do servidor logo depois de cada caçada.

## 1.4.0 — 2026-12-13
Menu da vila em três grupos (Herói, Vila, Jogo), com aviso em número nos botões que têm algo esperando
(pontos de atributo, de habilidade e da árvore; chamados para coletar e missões com ajuste pedido), a tecla de atalho
no canto do ícone e quatro botões por linha no celular (T148).
Ferreiro: as melhorias de missão que não servem para nenhuma arma (já Rara ou Épica) viram uma linha só, com o motivo,
e cada botão diz o que acontece ("Arco Longo → Rara" ou "Besta · já é Rara").
Masmorra com preço de entrada por nível (100, 200, 300, 400 e 500 moedas de início), ajustado pelo Mestre na coluna
"Entrada" do Console → Masmorra (T149).

## 1.3.0 — 2026-12-13
Níveis da Masmorra: na entrada dos Campos de Caça o herói escolhe o nível (1 a 5 de início), e cada nível deixa
os monstros com mais vida, mais dano, mais rápidos para andar e atacar e em maior número, pagando mais moedas e
material. O Mestre ajusta tudo e cria novos níveis no Console → Masmorra (T147).
Correção: os pontos de atributo gastos não somem mais ao sair e voltar (o gasto salva na hora, o save pendente
sai mesmo com a página fechando, e os pontos da caça seguem o número do servidor).

## 1.2.0 — 2026-12-13
Refino do Ferreiro: equipamentos e armas sobem de +0 a +5 gastando o material do tipo da peça e moedas, e o Mestre
ajusta o preço e o benefício de cada nível no Console → Ferreiro (T146). Inventário dentro da masmorra (tecla I) para
vestir e tirar peças no meio da luta; Árvore de Skills salva no servidor (não some mais ao sair e voltar); câmera da
caça que não esconde o herói atrás dos painéis.

## 1.1.0 — 2026-12-10
Vila e arena mais legíveis: entrada da masmorra aberta (o rochedo fica translúcido quando o herói chega perto e a
boca não some mais por cima do herói nem do Gorm, que saiu da trilha), poste fora do meio da rua, quatro variantes
de chão na caça e na raid, e ponteiro próprio — luva de couro na interface e espada na arena, as duas com quadro de
clique (T142–T145).

## 1.0.0 — 2026-12-09
Primeira versão numerada. Junta tudo o que está no ar até o PR #21: vila ao vivo, raid em grupo com XP dividido pelo
dano, atributos do zero (sem Fibonacci) com ponto de atributo na caça, um herói por computador, atualização que tira
todo mundo e pede login na versão nova, antiabuso no servidor, vila com identidade (T110–T133).
