# Arte do TI QUEST — ferramentas grátis e como elas se combinam

Estilo da Season 1: **HD-2D**. Os personagens são **sprites** em pixel art; o cenário é **3D** com texturas em pixel art.
Densidade: **32 pixels por casa do mapa** (personagens em quadros de 64×64).

| O quê | Ferramenta (grátis) | Onde entra no jogo |
|---|---|---|
| Personagens e animações | **Universal LPC Spritesheet Character Generator** (navegador) | `src/assets/sprites/<id_do_personagem>.png` |
| Retoques em sprites (cor, acessório, expressão) | **Pixelorama** ou **LibreSprite** | o mesmo PNG, mantendo a grade de quadros |
| Prédios 3D | **Blockbench** | `src/assets/models/<lugar>.glb` (ver `src/assets/models/LEIAME.md`) |
| Texturas de parede, telhado, chão | Pixelorama/LibreSprite, ou código em `src/game/hdArt.ts` | `hdArt.ts` hoje; trocável por PNG |

## Personagens (LPC)

As folhas atuais foram montadas por `tools/build_lpc_sprites.py`, que junta as camadas oficiais do LPC
(corpo, cabeça, olhos, cabelo, roupa, capa, chapéu) e aplica as paletas de cor do próprio projeto.

```
python3 -I tools/build_lpc_sprites.py <repo_lpc> <pasta_saida>
```

Para mudar a aparência de alguém, edite a receita em `CHARS` no script (peças e cores) e rode de novo.
Também dá para montar no site do gerador e exportar — desde que a folha final siga este formato:

| Linhas | Animação | Quadros |
|---|---|---|
| 0–3 | andar (cima, esquerda, baixo, direita) | 9 (o 0 é parado) |
| 4–7 | lançar feitiço (mesma ordem) | 7 |
| 8 | levar dano | 6 |

Um personagem sem folha própria (ex.: criado na hora) usa a arte gerada por código até ganhar a sua.

### Licença e créditos (obrigatório)
A arte LPC é livre para uso, inclusive comercial, **com atribuição**: o jogo mostra os autores na tela
**Menu → Créditos**, lida de `src/assets/sprites/credits.json` (gerado pelo script). Algumas peças são CC-BY-SA/GPL:
desenhos derivados delas seguem a mesma licença. Não remova a tela de créditos.

## Prédios (Blockbench)
Exportar como **glTF binário (.glb)**, base no chão, porta virada para +Z, 1 unidade = 1 casa.
Basta colocar o arquivo com o nome do lugar (`taverna.glb`, `biblioteca.glb`, `torre.glb`, `academia.glb`) e recompilar:
o jogo usa o modelo no lugar do prédio gerado por código, mantendo porta, interação e luzes.
