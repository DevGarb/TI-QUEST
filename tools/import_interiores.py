# -*- coding: utf-8 -*-
"""Cenario de fundo de cada janela do mundo (T132).

A folha do ChatGPT e uma grade com fundo verde chroma separando as celulas, cada uma um comodo deitado. Cada
celula sai em `src/assets/ui/interiores/<painel>.png` com 256 px de largura: a janela estica para ~1150 px, entao
mais que isso so pesa, e menos vira bloco grande demais perto do texto.

Uso:
    python -I tools/import_interiores.py tools/art_src/gpt src/assets/ui/interiores interiores \
        loja grimorio missoes ferreiro academia torre
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_gpt_art as gpt  # noqa: E402

SRC, OUT, FOLHA = sys.argv[1], sys.argv[2], sys.argv[3]
NOMES = sys.argv[4:]
LARGURA = 256

rgb, art = gpt.load('tiquest_%s.png' % FOLHA)
linhas = gpt.rows_of(gpt.pieces(art, 20000))
celulas = [caixa for linha in linhas for caixa in linha]
if len(celulas) != len(NOMES):
    raise SystemExit('a folha tem %d celulas e vieram %d nomes' % (len(celulas), len(NOMES)))

os.makedirs(OUT, exist_ok=True)
for (x1, y1, x2, y2), nome in zip(celulas, NOMES):
    altura = max(1, round(LARGURA * (y2 - y1) / (x2 - x1)))
    im = gpt.shrink(rgb, art, (x1, y1, x2, y2), LARGURA, altura)
    caminho = os.path.join(OUT, '%s.png' % nome)
    im.save(caminho, optimize=True)
    print(os.path.basename(caminho), im.size)
