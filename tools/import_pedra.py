# -*- coding: utf-8 -*-
"""Rochedo, pedregulhos e boca da masmorra (T140).

Folha de 2 por 2 com fundo magenta: (1) ladrilho de rochedo, que se repete e por isso e cortado no quadrado
central e tem a borda costurada; (2) pedregulho solto; (3) entrada da caverna; (4) grupo de pedras pequenas.

Uso:
    python -I tools/import_pedra.py tools/art_src/gpt src/assets/ui/natureza
"""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_gpt_art as gpt  # noqa: E402

FOLHA = 'tools/art_src/gpt/tiquest_pedra.png'
OUT = 'src/assets/ui/natureza'
# nome, largura, altura
PECAS = [
    [('rochedo', 32, 32), ('pedregulho', 48, 48)],
    [('masmorra_boca', 64, 64), ('pedrinhas', 48, 48)],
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
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and rosa[ny, nx] and not bg[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))
    puro = (r > 200) & (b > 200) & (g < 80)
    return bg | puro


def quadrado(caixa):
    x1, y1, x2, y2 = caixa
    lado = min(x2 - x1, y2 - y1)
    cx, cy = (x1 + x2) // 2, (y1 + y2) // 2
    return (cx - lado // 2, cy - lado // 2, cx - lado // 2 + lado, cy - lado // 2 + lado)


def costura(im, faixa=2):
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


def limpa_magenta(im):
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
    if len(linhas) != 2 or any(len(l) != 2 for l in linhas):
        raise SystemExit('grade inesperada: %s' % [len(l) for l in linhas])
    for linha, pecas in zip(linhas, PECAS):
        for caixa, (nome, larg, alt) in zip(linha, pecas):
            if nome == 'rochedo':
                im = costura(gpt.shrink(rgb, art, quadrado(caixa), larg, alt))
            else:
                x1, y1, x2, y2 = caixa
                w, h = x2 - x1, y2 - y1
                esc = min(float(larg) / w, float(alt) / h)
                peca = limpa_magenta(gpt.shrink(rgb, art, caixa, max(1, round(w * esc)), max(1, round(h * esc))))
                im = Image.new('RGBA', (larg, alt), (0, 0, 0, 0))
                im.paste(peca, ((larg - peca.size[0]) // 2, alt - peca.size[1]))
            im.save(os.path.join(OUT, nome + '.png'), optimize=True)
            print(nome, im.size)


main()
