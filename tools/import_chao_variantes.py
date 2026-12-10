# -*- coding: utf-8 -*-
"""Variantes de chao dos cenarios de combate (T143).

O chao da caca e o da raid eram uma textura so, repetida espelhada pelo mapa inteiro: a caca virava um
tapete de grama sem nada e a raid um xadrez azul que competia com os monstros. Agora cada cenario tem 4
variantes do mesmo chao, e o `arenaRenderer` sorteia qual delas pinta em cada bloco de 4 por 4 casas.

A folha do ChatGPT e uma grade 2x2 (1 por variante) **sem** fundo magenta: textura preenche a imagem toda.
Cada quarto vira 128x128 pela mediana por bloco, igual ao `import_arena_cenarios`.

Para as variantes poderem ficar lado a lado sem costura aparente, as bordas das 4 sao **igualadas**: a faixa
de 3 px da beirada vira a media das 4 variantes, com peso que cai para dentro. Sem isso, trocar de variante
no meio do campo desenhava uma linha reta no chao.

Uso:
    python -I tools/import_chao_variantes.py tools/art_src/gpt/tiquest_chao_campo4.png campo
"""
import os
import sys

import numpy as np
from PIL import Image

DEST = 'src/assets/ui/arena'
LADO = 128
# Quantos pixels da beirada entram na mistura. 3 some na tela e ja basta para matar a linha reta.
BORDA = 3


def reduz(rgb):
    """Reduz um pedaco inteiro para LADO x LADO pela mediana de cada bloco (o pixel grande do GPT vira pixel)."""
    h, w = rgb.shape[:2]
    out = np.zeros((LADO, LADO, 3), dtype=np.float64)
    xs = np.linspace(0, w, LADO + 1)
    ys = np.linspace(0, h, LADO + 1)
    for j in range(LADO):
        a, b = int(round(ys[j])), max(int(round(ys[j])) + 1, int(round(ys[j + 1])))
        for i in range(LADO):
            c, d = int(round(xs[i])), max(int(round(xs[i])) + 1, int(round(xs[i + 1])))
            out[j, i] = np.median(rgb[a:b, c:d].reshape(-1, 3), axis=0)
    return out


def iguala_bordas(variantes):
    """Mistura a beirada das 4 com a media delas, para qualquer uma poder encostar em qualquer outra."""
    media = np.mean(variantes, axis=0)
    saida = []
    for v in variantes:
        a = v.copy()
        for i in range(BORDA):
            peso = (BORDA - i) / (BORDA + 1.0)
            for faixa in (np.s_[i, :], np.s_[-1 - i, :], np.s_[:, i], np.s_[:, -1 - i]):
                a[faixa] = a[faixa] * (1 - peso) + media[faixa] * peso
        saida.append(a)
    return saida


def main():
    if len(sys.argv) < 3:
        raise SystemExit('uso: import_chao_variantes.py <folha.png> <cenario>')
    folha, cenario = sys.argv[1], sys.argv[2]
    os.makedirs(DEST, exist_ok=True)
    rgb = np.array(Image.open(folha).convert('RGB'))
    h, w = rgb.shape[:2]
    mh, mw = h // 2, w // 2
    # Margem: o ChatGPT desenha uma linha de separacao entre os quadrantes mesmo quando ela nao e pedida, e
    # ela entrava direto na borda do ladrilho, virando um risco escuro a cada 4 casas no chao.
    m = max(4, min(mh, mw) // 50)
    quartos = [
        rgb[0 + m:mh - m, 0 + m:mw - m], rgb[0 + m:mh - m, mw + m:w - m],
        rgb[mh + m:h - m, 0 + m:mw - m], rgb[mh + m:h - m, mw + m:w - m],
    ]
    variantes = iguala_bordas([reduz(q) for q in quartos])
    for i, v in enumerate(variantes):
        destino = os.path.join(DEST, 'chao_%s_%d.png' % (cenario, i))
        Image.fromarray(v.round().clip(0, 255).astype(np.uint8), 'RGB').save(destino, optimize=True)
        print(destino, (LADO, LADO))


main()
