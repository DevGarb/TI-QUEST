# Modelos 3D dos prédios (Blockbench)

Coloque aqui um arquivo `.glb` com o **id do lugar** como nome e ele substitui o prédio gerado por código:

| Arquivo | Prédio |
|---|---|
| `taverna.glb` | Taverna da Guilda |
| `biblioteca.glb` | Biblioteca Antiga |
| `torre.glb` | Torre do Arauto |
| `academia.glb` | Academia Arcana |

Como exportar no Blockbench (grátis): **File → Export → Export glTF Model**, formato **binário (.glb)**.

Escala: 1 unidade do jogo = 1 casa do mapa = 16 pixels de textura. O modelo deve ter a **base no chão (y = 0)**, centralizado
na área do prédio no mapa, com a **fachada (porta) virada para +Z** (para o sul, de frente para a câmera).
Largura e profundidade de cada prédio estão em `src/game/villageMap.ts` (`building(...)`).
