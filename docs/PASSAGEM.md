# Passagem de trabalho — equipamentos, combate e arte em pixel

Estado em 01/12/2026, para continuar em outra sessão (por exemplo, uma sessão do Claude Code rodando no computador
do usuário, que consegue abrir o navegador dele). O código está todo na branch `claude/gracious-fermat-ezl8jr` do
fork `onaloiroc/TI-QUEST` (PR #1 no fork).

## Como começar

```bash
git fetch origin claude/gracious-fermat-ezl8jr
```

```bash
git checkout claude/gracious-fermat-ezl8jr
```

```bash
npm install
```

```bash
npm run dev:teste
```

Abra `http://localhost:3000`, clique em **Jogar** num personagem. No modo teste: 9999 moedas, botões de raridade
(Comum/Rara/Épica) nas armas do Ferreiro e selo "MODO TESTE" no topo.

Versão publicada para o usuário testar sem instalar nada (feita na sessão de nuvem): o artifact
https://claude.ai/artifact/VEq9x5AZvRmr6cBgiC6u6U (privado do usuário).

## Como o usuário trabalha

- Fala português informal, digita rápido (com erros de digitação). Testa visualmente e dá retorno curto
  ("as animações estão estranhas", "não combina com o medieval"). Gosta de **ver prints/filmagens** do que mudou.
- Quer **pixel art medieval com referências de TI**, legível, imersivo. Rejeita "cara de site" e ícones modernos.
- Pediu várias vezes para usar o ChatGPT para gerar arte. Na nuvem não dá (sem navegador dele; o site bloqueia).
  Numa sessão local dá para **abrir** o ChatGPT no navegador dele, mas quem gera e baixa as imagens é ele;
  depois é só pôr as imagens no projeto que a sessão recorta, ajusta a paleta e encaixa.
- Trabalha com mais dois devs (Victor e Danilo). O repositório principal é do time (DevGarb); PRs só no fork.

## O que foi feito (decisões T60–T77 em `docs/DECISIONS.md`)

| Tema | Onde |
|---|---|
| Equipamentos: 32 peças em 7 espaços (elmo, armadura, luvas, botas, capa, amuleto, anel), todas visíveis no herói (camadas LPC) | `src/domain/gear.ts`, `tools/build_lpc_gear.py` |
| Ferreiro = loja (não equipa); Inventário estilo Minecraft com boneco ao vivo e 8 espaços | `src/pages/GearPanel.tsx`, `src/pages/InventoryPanel.tsx`, `World.tsx` (SmithPanel) |
| Armas LPC na mão, um modelo por raridade; animação por arma com preparo e quadro de contato | `tools/build_lpc_weapons.py`, `src/game/weaponMotion.ts` |
| Cajado aponta e dispara da ponta (levita ao conjurar); livro numa mão e a outra dispara; manto completo nas poses de estocada/disparo | `arenaRenderer.ts`, `tools/complete_robe.py` |
| Monstros e invocações LPC com ataque e morte; projéteis seguem a arma (flecha, virote, orbe) | `tools/build_lpc_monsters.py`, `src/game/lpcMonsters.ts`, `spellFx.ts` |
| Poderes com sprites (Flare pixelizado + arte própria): armadilha de urso, escudos por poder, zonas, ondas; chefes erguem ossos/pedra/gelo/espinhos do chão | `src/game/spellFx.ts`, `tools/build_flare_fx.py`, `tools/build_shield_fx.py` |
| Ícones de habilidade em pixel (recortados do próprio efeito) | `tools/build_power_icons.py`, `src/components/PowerIcon.tsx` |
| Interface: fonte única Jersey 15, janelas de madeira escura, placas de leitura nos cards | `src/index.css`, `tools/build_wood_ui.py` |
| Sons (CC0), ambiente de vila e arena; poções e frascos em pixel | `tools/build_audio.py`, `tools/build_potions.py` |
| Vila: só WASD (sem clique para andar), sem desfoque | `src/game/village3d.ts` |

## Arte do ChatGPT

O usuário gera no ChatGPT e entrega aqui. Regras dos prompts: pixel art nítida de 16 bits (como LPC), contorno
escuro, **fundo verde #00FF00 liso**, **sem texto**, peças separadas em grade; nunca "no estilo de" jogos/artistas.
Originais em `tools/art_src/gpt`; importar com `python3 -I tools/import_gpt_art.py tools/art_src/gpt src/assets/ui`
(ajustar a ordem dos ícones em `ICON_ORDER` se a grade mudar).

## Pendente

1. **Skins de arma** (pedido do usuário, ainda não começado): modelos alternativos do LPC para cada arma, vendidos
   no Ferreiro e escolhidos no Inventário. O LPC tem: espadas `katana`, `rapier`, `saber`, `scimitar`,
   `longsword_alt`, `dagger`; hastes `halberd`, `trident`, `scythe`; contundentes `waraxe`, `flail`, `club`;
   cajados `crystal`, `diamond`, `loop`, `s`, `wand`; arcos e bestas. Seguir o padrão de
   `tools/build_lpc_weapons.py` (camadas bg/fg por animação) e guardar a skin escolhida como campo opcional.
2. **Pose de defesa com escudo** (oferecida, sem resposta): herói erguendo o escudo físico (Espada/Maça e Escudo)
   com faísca de bloqueio.
3. **Branch no repositório principal**: só quando o usuário pedir (precisa de acesso de escrita; nome sugerido
   `feat/equipamentos-e-combate-lpc`). Antes, `git fetch upstream main` e conferir conflitos com `X-Danilo`.
   Em 01/12/2026 a junção simulada com `upstream/X-Danilo` (PDI e missões) dá **8 trechos em conflito** em 4 arquivos:
   `World.tsx` (5), `CharacterProfile.tsx`, `Dashboard.tsx` e `gameStore.ts` (1 cada). São acréscimos dos dois lados
   no mesmo lugar (ex.: modo teste aqui, `actorOf` da sessão lá): manter os dois. `upstream/main` não mudou.
4. **Balanceamento** dos bônus com o conjunto completo de 7 peças (D22, no piloto). Os testes limitam a soma.
5. Atualizar a descrição do PR #1 no fork quando houver mudanças grandes.

## Pipeline de arte (só para regenerar os assets; o jogo já tem tudo em `src/assets`)

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator.git lpc
```

```bash
git -C lpc sparse-checkout set sheet_definitions palette_definitions spritesheets/body spritesheets/head spritesheets/hair spritesheets/torso spritesheets/legs spritesheets/feet spritesheets/arms spritesheets/hat spritesheets/neck spritesheets/cape spritesheets/shoulders spritesheets/shield spritesheets/weapon spritesheets/tools spritesheets/facial spritesheets/eyes spritesheets/beards spritesheets/torso/waist
```

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/flareteam/flare-game.git flare
```

```bash
git -C flare sparse-checkout set mods/fantasycore/images/powers mods/fantasycore/animations/powers
```

Ordem dos scripts (Python 3 + Pillow, sempre com `python3 -I`):
`build_lpc_layers.py` → `complete_robe.py` → `build_lpc_weapons.py` → `build_lpc_gear.py` → `build_lpc_monsters.py`
→ `build_extra_monsters.py` → `build_flare_fx.py` → `build_shield_fx.py` → `build_wood_ui.py` →
`build_power_icons.py`. Cada um explica o uso no topo do arquivo e acrescenta os créditos em
`src/assets/lpc/credits.json`. Pacotes do OpenGameArt usados (golem, besouro, morcego, poções, sons, Golden UI,
ícones da Kyrise) estão citados em `docs/ARTE.md` com os links.

## Verificação antes de entregar

```bash
npm run lint
```

```bash
npm test
```

```bash
npm run typecheck
```

E filmar o que mudou com `tools/preview/` (ver o README de lá).
