# -*- coding: utf-8 -*-
"""Telha, parede e porta de cada lugar da vila (T131).

Cada folha do ChatGPT e uma grade de 3 colunas por 2 linhas, fundo verde chroma, uma celula por lugar, na
ordem taverna, academia, biblioteca / torre, forja, botica. O recorte e o mesmo do `import_gpt_art.py`; o que
muda aqui e que a celula vira um **ladrilho** de 32x32 que se repete na parede ou no telhado, entao:

- a celula e cortada no quadrado central (a grade do ChatGPT nunca sai com as celulas exatamente quadradas, e
  esticar um ladrilho faz a fileira de telha entortar quando repete);
- a borda e costurada: as 2 colunas da direita viram media com as 2 da esquerda, e o mesmo em cima e embaixo.
  Sem isso aparece uma linha a cada 32 px na parede, que e o tamanho de uma casa na tela.

Uso:
    python -I tools/import_predios.py tools/art_src/gpt src/assets/ui/predios telhados telha
    python -I tools/import_predios.py tools/art_src/gpt src/assets/ui/predios paredes parede
    python -I tools/import_predios.py tools/art_src/gpt src/assets/ui/predios portas porta

Sai em `src/assets/ui/predios/<prefixo>_<lugar>.png`, 32x32.
"""
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_gpt_art as gpt  # noqa: E402

SRC, OUT, FOLHA, PREFIXO = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]

LADO = 32
LUGARES = [
    ['taverna', 'academia', 'biblioteca'],
    ['torre', 'ferreiro', 'botica'],
]


def quadrado(caixa):
    """O maior quadrado no meio da celula."""
    x1, y1, x2, y2 = caixa
    lado = min(x2 - x1, y2 - y1)
    cx = (x1 + x2) // 2
    cy = (y1 + y2) // 2
    return (cx - lado // 2, cy - lado // 2, cx - lado // 2 + lado, cy - lado // 2 + lado)


def costura(im, faixa=2):
    """Faz as bordas opostas se encontrarem: a emenda vira a media das duas pontas."""
    a = np.array(im.convert('RGBA'), dtype=np.float32)
    for i in range(faixa):
        peso = (faixa - i) / (faixa + 1.0)
        esq, dir_ = a[:, i].copy(), a[:, -1 - i].copy()
        a[:, i] = esq * (1 - peso) + dir_ * peso
        a[:, -1 - i] = dir_ * (1 - peso) + esq * peso
        cima, baixo = a[i].copy(), a[-1 - i].copy()
        a[i] = cima * (1 - peso) + baixo * peso
        a[-1 - i] = baixo * (1 - peso) + cima * peso
    return Image.fromarray(a.round().astype(np.uint8), 'RGBA')


def main():
    os.makedirs(OUT, exist_ok=True)
    rgb, art = gpt.load('tiquest_%s.png' % FOLHA)
    linhas = gpt.rows_of(gpt.pieces(art, 4000))
    if len(linhas) != len(LUGARES) or any(len(linha) != len(nomes) for linha, nomes in zip(linhas, LUGARES)):
        raise SystemExit('grade inesperada: %s' % [len(linha) for linha in linhas])
    # A porta não é ladrilho: ela aparece uma vez na fachada, inteira. Costurar a borda dela comeria o batente, e
    # cortar no quadrado central cortaria o arco em cima.
    ladrilho = PREFIXO != 'porta'
    for linha, nomes in zip(linhas, LUGARES):
        for caixa, nome in zip(linha, nomes):
            im = gpt.shrink(rgb, art, quadrado(caixa) if ladrilho else caixa, LADO, LADO)
            if ladrilho:
                im = costura(im)
            destino = os.path.join(OUT, '%s_%s.png' % (PREFIXO, nome))
            im.save(destino, optimize=True)
            print(os.path.basename(destino), im.size)


main()
