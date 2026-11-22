# Pesquisa: mundo 2D jogável (estilo top-down em tiles e quartos isométricos)

> Pesquisa no GitHub em 22/11/2026. Objetivo: trocar a "tela de site" por uma **tela de jogo** em que o jogador anda pelo mundo, com menus flutuantes por cima.
> Restrição: mundo, personagens e arte **originais**. Pokémon e Habbo servem só como referência de mecânica (andar em grade, quartos isométricos), sem nomes, arte ou mapas deles.

## 1. O que existe

### Engines e bibliotecas (base técnica)
| Projeto | ★ | Licença | Uso para nós |
|---|---|---|---|
| phaserjs/phaser (npm 4.2.1) | 40,8k | MIT | Engine 2D principal. Lê mapas do Tiled (ortogonal **e** isométrico), câmera, sprites, animação |
| Annoraaq/grid-engine (npm 2.55.1) | 283 | Apache-2.0 | Movimento em grade (estilo top-down clássico): colisão por tile, pathfinding, 4/8 direções, mapas ortogonais **ou isométricos**. Compatível com Phaser 4 |
| mapeditor/tiled | 13k | Editor GPL; mapas exportados são livres | Editor de mapas: desenhamos a vila, os prédios e as colisões |
| pixijs/pixijs | 48,9k | MIT | Renderizador. Alternativa mais baixo nível que o Phaser |
| RSamaium/RPG-JS (v5) | 1,7k | MIT | Framework RPG/MMORPG completo (Tiled, diálogos, inventário, servidor). Interface em Vue, não React; ele controla o loop do jogo inteiro |
| excaliburjs/Excalibur | 2,4k | BSD-2 | Engine TS alternativa |
| kaplayjs/kaplay | 1,8k | MIT | Engine simples, boa para protótipos |
| colyseus/colyseus | 7,6k | MIT | Servidor multiplayer (fase futura: ver os colegas andando em tempo real) |

### Referências do estilo "Habbo" (isométrico)
| Projeto | Licença | Situação |
|---|---|---|
| open-hotel/open-hotel-client | MIT | Cliente HTML5 Canvas, parado desde 2023 |
| Josedn/bobba_client (PixiJS + React) | GPL-3.0 | **Arquivado** em 02/2024; copyleft |
| mathishouis/scuti-renderer (PixiJS) | **Não declarada** | Ativo, API instável; depende de assets do Habbo |
| billsonnn/nitro-renderer / nitro-react | GPL-3.0 / não declarada | Clientes de servidores "retro" |
| axaq/traviso.js | MIT | Engine isométrica sobre PixiJS 7; parada (sem suporte a Pixi 8) |

**Conclusão:** nenhum projeto Habbo-like é ao mesmo tempo permissivo, mantido e livre de assets proprietários. Servem só como estudo de técnica (ordem de profundidade, paredes, móveis). O isométrico deve ser feito com **Phaser + Tiled isométrico + grid-engine**, que já suportam isso.

### Referências do estilo top-down em tiles
| Projeto | ★ | Licença | O que ensina |
|---|---|---|---|
| devshareacademy/monster-tamer | 106 | MIT (só código) | Overworld em tiles + batalha por turnos com Phaser 3. Assets têm licenças próprias |
| aaron5670/PokeMMO-Online-Realtime-Multiplayer-Game | 339 | WTFPL | Phaser 3 + Colyseus: multiplayer em tempo real num mapa top-down |
| ariroffe/personal-website | 134 | MIT | Site pessoal como mundo andável em Phaser 3 (muito próximo da nossa ideia) |
| jvnm-dev/pokemon-react-phaser | 12 | — | Phaser para o mundo + **React para a interface** + Tiled |
| workadventure/workadventure | 5,9k | **Não confirmada** (não foi achado arquivo de licença) | "Escritório virtual como RPG 16-bit". Ótima referência de produto; não reaproveitar código sem confirmar a licença |

### Arte (sprites e tiles)
| Fonte | Licença | Observação |
|---|---|---|
| Universal LPC Spritesheet Character Generator | Código GPL-3.0; arte CC0 / CC-BY / CC-BY-SA / OGA-BY / GPL por item | Gerador de personagens com roupas, cabelos e acessórios: casa com a criação de avatar. **Exige tela de Créditos** (CREDITS.csv) |
| Kenney.nl | Normalmente CC0; **confirmar por pacote** | Tiles e UI genéricos |
| OpenGameArt (tilesets LPC) | Por item | Vilas, interiores, masmorras no mesmo estilo dos personagens LPC |

## 2. Recomendação de stack

**Phaser 4 + grid-engine + mapas do Tiled**, com o React continuando responsável pela interface (HUD e janelas flutuantes).

- Uma única base atende os dois estilos: a Season 1 (fantasia) em top-down e, se quisermos, interiores isométricos estilo Habbo depois (Salão da Guilda, salas).
- Todas as licenças de código são permissivas (MIT/Apache).
- O que já está pronto continua: o domínio (XP, ledger, missões), o store e o Grimório. Eles viram janelas por cima do mundo.
- RPG-JS foi descartado por enquanto: ele traria Vue e um servidor próprio, e brigaria com a nossa arquitetura (React + GRTI).

```
App React
 ├─ <GameCanvas>  → Phaser (cenas: Vila, Interior, Masmorra)
 │      grid-engine (andar, colidir, achar caminho)
 │      mapas .tmj do Tiled
 ├─ HUD React por cima do canvas (barra de XP, minimapa, botão de menu)
 ├─ Janelas flutuantes: Ficha, Missões, Grimório, Skills, Inventário
 └─ EventBus  Phaser ⇄ Zustand  (entrar num prédio → abrir janela; aprovar missão → animação no mundo)
```

## 3. Como o mundo usa o que já existe

| Lugar no mapa | Abre |
|---|---|
| Taverna da Guilda | Quadro de missões (pergaminhos pregados) |
| Biblioteca | Grimório (já pronto) |
| Torre do Arauto | Chamados do GRTI viram mobs na entrada |
| Masmorra | Combate PvE por turnos (d20) |
| Arena | Duelo PvP |
| Mesa do Mestre | Console do Game Master (só GM) |
| Colegas | Ficam no posto de cada um como personagens, com nível e título; mais tarde, em tempo real (Colyseus) |

Menus: botão flutuante no canto (ou atalhos `M` missões, `G` grimório, `K` skills, `I` inventário), janelas que abrem por cima do mundo e fecham com Esc. Nada de barra lateral de site.

## 4. Riscos
- **Arte é o maior custo.** O LPC resolve personagens e tiles com consistência, mas exige créditos visíveis e CC-BY-SA nas derivações da arte.
- **Mobile:** andar com teclado não funciona no celular. É preciso um direcional na tela ou tocar para andar (o grid-engine tem pathfinding).
- **Acessibilidade:** manter todas as funções acessíveis também pelo menu, sem obrigar a andar até o prédio.
