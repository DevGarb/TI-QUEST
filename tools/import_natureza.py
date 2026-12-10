# -*- coding: utf-8 -*-
"""Grama, calcamento e arvores da vila (T136).

A folha do ChatGPT e uma grade de 4 colunas por 3 linhas com fundo magenta. As duas primeiras linhas sao
ladrilhos de chao: a celula vira um quadrado de 32x32 com a borda costurada, senao aparece uma linha a cada
32 px, que e o tamanho de uma casa na tela. A terceira linha sao pecas soltas (arvores e arbusto), que entram
inteiras, em 32x48, com o fundo recortado.

Uso:
    python -I tools/import_natureza.py

Sai em `src/assets/ui/natureza/<nome>.png`.
"""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_gpt_art as gpt  # noqa: E402

FOLHA = 'tools/art_src/gpt/tiquest_natureza.png'
OUT = 'src/assets/ui/natureza'
CHAO = [
    ['grama', 'grama_flores', 'grama_alta', 'calcamento'],
    ['calcamento_gasto', 'grama_folhas', 'grama_pedras', 'terra'],
]
PECAS = ['arvore_copa', 'arvore_pinho', 'arvore_flor', 'arbusto']


def quadrado(caixa):
    """O maior quadrado no meio da celula: a grade do ChatGPT nunca sai exatamente quadrada, e esticar um
    ladrilho faz o desenho entortar quando ele repete."""
    x1, y1, x2, y2 = caixa
    lado = min(x2 - x1, y2 - y1)
    cx, cy = (x1 + x2) // 2, (y1 + y2) // 2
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


def fundo_magenta(rgb):
    """Mascara do fundo: magenta forte ligado a borda da imagem."""
    r, g, b = rgb[..., 0].astype(int), rgb[..., 1].astype(int), rgb[..., 2].astype(int)
    rosa = (r > 170) & (b > 170) & (g < 120) & (np.minimum(r, b) - g > 90)
    h, w = rosa.shape
    bg = np.zeros_like(rosa)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if rosa[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if rosa[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        # Oito direcoes: a sombra magenta embaixo da peca encosta no fundo so pela diagonal.
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and rosa[ny, nx] and not bg[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))
    # Buracos: magenta preso dentro da peca (vao entre as tabuas do banco, miolo da placa, embaixo do toldo).
    # So o magenta puro entra, para nao comer uma flor rosa, que tem verde demais para passar aqui.
    puro = (r > 200) & (b > 200) & (g < 80)
    return bg | puro


def limpa_magenta(im):
    """Tira o roxo que sobra na borda da peca.

    O recorte e feito na folha grande e so depois a peca encolhe, entao a media de cada bloco mistura um fio de
    magenta com o desenho: no jogo isso aparece como uma barra roxa embaixo do banco e da placa.
    """
    a = np.array(im.convert('RGBA')).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    roxo = (al > 0) & ((r - g) > 40) & ((b - g) > 40)
    a[roxo, 3] = 0
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def main():
    os.makedirs(OUT, exist_ok=True)
    rgb = np.array(Image.open(FOLHA).convert('RGB'))
    art = ~fundo_magenta(rgb)
    linhas = gpt.rows_of(gpt.pieces(art, 4000))
    if len(linhas) != 3:
        raise SystemExit('esperava 3 linhas, veio %s' % [len(l) for l in linhas])
    for linha, nomes in zip(linhas[:2], CHAO):
        if len(linha) != 4:
            raise SystemExit('linha de chao com %d celulas' % len(linha))
        for caixa, nome in zip(linha, nomes):
            im = costura(gpt.shrink(rgb, art, quadrado(caixa), 32, 32))
            im.save(os.path.join(OUT, nome + '.png'), optimize=True)
            print(nome, im.size)
    if len(linhas[2]) != 4:
        raise SystemExit('linha de pecas com %d celulas' % len(linhas[2]))
    for caixa, nome in zip(linhas[2], PECAS):
        x1, y1, x2, y2 = caixa
        # A peca mantem a proporcao dela dentro de 32x48: arvore alta nao pode virar arbusto gordo.
        larg, alt = x2 - x1, y2 - y1
        esc = min(32.0 / larg, 48.0 / alt)
        im = limpa_magenta(gpt.shrink(rgb, art, caixa, max(1, round(larg * esc)), max(1, round(alt * esc))))
        fundo = Image.new('RGBA', (32, 48), (0, 0, 0, 0))
        fundo.paste(im, ((32 - im.size[0]) // 2, 48 - im.size[1]))
        fundo.save(os.path.join(OUT, nome + '.png'), optimize=True)
        print(nome, fundo.size)


main()
