# -*- coding: utf-8 -*-
"""Boca de caverna da masmorra (T131).

Uma peca so, fundo verde chroma. Sai em `src/assets/ui/predios/masmorra.png`, cabendo numa caixa de 64x64 (duas
casas de largura por duas de altura), que e o tamanho do plano posto na frente do rochedo.

Uso:
    python -I tools/import_masmorra.py tools/art_src/gpt src/assets/ui/predios
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_gpt_art as gpt  # noqa: E402

SRC, OUT = sys.argv[1], sys.argv[2]
CAIXA = 64

rgb, art = gpt.load('tiquest_masmorra.png')
pecas = gpt.pieces(art, 20000)
if not pecas:
    raise SystemExit('nada achado fora do verde')
x1, y1, x2, y2 = max(pecas, key=lambda c: (c[2] - c[0]) * (c[3] - c[1]))
largura, altura = x2 - x1, y2 - y1
if largura >= altura:
    destino_w, destino_h = CAIXA, max(1, round(CAIXA * altura / largura))
else:
    destino_w, destino_h = max(1, round(CAIXA * largura / altura)), CAIXA

os.makedirs(OUT, exist_ok=True)
caminho = os.path.join(OUT, 'masmorra.png')
im = gpt.shrink(rgb, art, (x1, y1, x2, y2), destino_w, destino_h)
im.save(caminho, optimize=True)
print(os.path.basename(caminho), im.size)
