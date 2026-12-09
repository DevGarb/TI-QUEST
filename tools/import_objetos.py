# -*- coding: utf-8 -*-
"""Objetos de rua da vila: barril, caixote, jarro de flores, banco, poco... (T139).

A folha do ChatGPT e uma grade de 4 colunas por 3 linhas com fundo magenta, uma peca por celula. Cada peca
entra inteira, com a proporcao dela preservada dentro de uma caixa de 48x48, e o fundo recortado. Elas viram
sprites de pe na vila, no lugar das caixinhas 3D que o jogo desenhava por codigo.

Uso:
    python -I tools/import_objetos.py tools/art_src/gpt src/assets/ui/objetos
"""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_gpt_art as gpt  # noqa: E402

FOLHA = 'tools/art_src/gpt/tiquest_objetos.png'
OUT = 'src/assets/ui/objetos'
LADO = 48
NOMES = [
    ['barrel', 'crate', 'hay', 'planter'],
    ['bench', 'well', 'sign', 'trough'],
    ['stall', 'scarecrow', 'coop', 'lenha'],
]


def fundo_magenta(rgb):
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
    if len(linhas) != 3 or any(len(l) != 4 for l in linhas):
        raise SystemExit('grade inesperada: %s' % [len(l) for l in linhas])
    for linha, nomes in zip(linhas, NOMES):
        for caixa, nome in zip(linha, nomes):
            x1, y1, x2, y2 = caixa
            larg, alt = x2 - x1, y2 - y1
            esc = min(float(LADO) / larg, float(LADO) / alt)
            im = limpa_magenta(gpt.shrink(rgb, art, caixa, max(1, round(larg * esc)), max(1, round(alt * esc))))
            fundo = Image.new('RGBA', (LADO, LADO), (0, 0, 0, 0))
            # Encostada no chao: o pe da peca fica na base da caixa, que e onde ela toca o calcamento.
            fundo.paste(im, ((LADO - im.size[0]) // 2, LADO - im.size[1]))
            fundo.save(os.path.join(OUT, nome + '.png'), optimize=True)
            print(nome, im.size)


main()
