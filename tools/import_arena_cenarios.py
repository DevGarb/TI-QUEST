# -*- coding: utf-8 -*-
"""Chao e props dos tres cenarios de combate (T129).

Sao quatro imagens do ChatGPT, na mesma sessao de arte das outras:

  tiquest_chao_arena.png   grama escura e pisada da arena da masmorra (chefe e chamado)
  tiquest_chao_campo.png   grama clara com trilha de terra do mapa grande (cacada e Campo dos Chamados)
  tiquest_chao_raid.png    pedra polida quase preta com os veios de luz azul da raid
  tiquest_props_arena.png  grade 4x3 de objetos soltos, 4 por cenario, fundo verde chroma

As tres texturas de chao **nao** tem fundo verde: elas preenchem a imagem inteira, porque sao textura e nao
peca recortada. Por isso elas nao passam pelo `background()` do `import_gpt_art`; so pela mediana por bloco,
que e o que transforma o "pixel" grande do ChatGPT no pixel de verdade do jogo.

Uma casa do mapa da arena vale 32 px de arte (o heroi LPC tem 64 px e ocupa 2 casas), entao cada textura sai
em 128x128 = 4 por 4 casas. O renderer repete a textura **espelhando** as copias vizinhas, que e o jeito de
nao aparecer emenda numa textura que nao foi desenhada para repetir.

Uso:
    python -I tools/import_arena_cenarios.py tools/art_src/gpt src/assets/ui

Sai em `src/assets/ui/arena/chao_<cenario>.png` e `src/assets/ui/arena/prop_<cenario>_<nome>.png`.
"""
import os
import sys

import numpy as np
from PIL import Image

# `import_gpt_art` le SRC e OUT do argv ao ser carregado, entao o argv tem de estar pronto antes do import.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_gpt_art as gpt  # noqa: E402

SRC, OUT = sys.argv[1], sys.argv[2]
DEST = os.path.join(OUT, 'arena')

# 4 por 4 casas de 32 px.
LADO = 128

CHAOS = {
    'arena': 'tiquest_chao_arena.png',
    'campo': 'tiquest_chao_campo.png',
    'raid': 'tiquest_chao_raid.png',
}

# Grade dos props: uma linha por cenario, na ordem em que foram pedidos.
PROPS = [
    ['arena_coluna', 'arena_caixa', 'arena_ossos', 'arena_braseiro'],
    ['campo_arbusto', 'campo_pedra', 'campo_toco', 'campo_cerca'],
    ['raid_pilar', 'raid_braseiro', 'raid_escombro', 'raid_pedestal'],
]
# O maior prop fica com 48 px de largura e os outros acompanham na mesma escala: eles dividem a tela com o
# heroi de 64 px, entao um bloco de pedra nao pode sair do mesmo tamanho que ele.
PROP_MAIOR = 48


def chao(arquivo, destino):
    """Reduz a textura inteira para LADO x LADO pela mediana de cada bloco."""
    im = Image.open(os.path.join(SRC, arquivo)).convert('RGB')
    rgb = np.array(im)
    h, w = rgb.shape[:2]
    out = np.zeros((LADO, LADO, 3), dtype=np.uint8)
    xs = np.linspace(0, w, LADO + 1)
    ys = np.linspace(0, h, LADO + 1)
    for j in range(LADO):
        a, b = int(round(ys[j])), max(int(round(ys[j])) + 1, int(round(ys[j + 1])))
        for i in range(LADO):
            c, d = int(round(xs[i])), max(int(round(xs[i])) + 1, int(round(xs[i + 1])))
            bloco = rgb[a:b, c:d].reshape(-1, 3)
            out[j, i] = np.median(bloco, axis=0)
    Image.fromarray(out, 'RGB').save(destino, optimize=True)
    return (LADO, LADO)


def props():
    """Corta a grade 4x3 de objetos, todos na mesma escala de pixel."""
    rgb, art = gpt.load('tiquest_props_arena.png')
    linhas = gpt.rows_of(gpt.pieces(art, 4000))
    if len(linhas) != len(PROPS) or any(len(linha) != len(nomes) for linha, nomes in zip(linhas, PROPS)):
        raise SystemExit('grade de props inesperada: %s' % [len(linha) for linha in linhas])
    maior = max(b[2] - b[0] for linha in linhas for b in linha)
    pixel = maior / PROP_MAIOR
    saiu = {}
    for linha, nomes in zip(linhas, PROPS):
        for caixa, nome in zip(linha, nomes):
            im = gpt.scaled(rgb, art, caixa, pixel)
            im.save(os.path.join(DEST, 'prop_%s.png' % nome), optimize=True)
            saiu[nome] = im.size
    return saiu


def main():
    os.makedirs(DEST, exist_ok=True)
    for cenario, arquivo in CHAOS.items():
        destino = os.path.join(DEST, 'chao_%s.png' % cenario)
        print('chao_%s' % cenario, chao(arquivo, destino))
    for nome, tamanho in props().items():
        print('prop_%s' % nome, tamanho)


main()
