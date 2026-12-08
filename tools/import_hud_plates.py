"""
Recorta as três molduras do HUD da arena a partir da arte feita no ChatGPT (fundo magenta).

Uso:
  python3 -I tools/import_hud_plates.py tools/art_src/gpt/paineis_hud.png src/assets/ui

Original: `tools/art_src/gpt/paineis_hud.png` (prompt em docs/PASSAGEM.md) — três painéis quadrados lado a
lado sobre magenta puro, cada um com borda de espessura igual nos quatro lados e o miolo liso.

Por que magenta e não o verde do `import_gpt_art.py`: a folhagem do painel da caça é verde, e o preenchimento
a partir da borda daquele script comeria as folhas junto com o fundo.

Saída: `plate_heroi.png`, `plate_chefe.png` e `plate_caca.png`, 48×48, usadas como `border-image` de 12 px
(`.px-plate` em `src/index.css`). Cada pixel novo é a média só dos pixels da arte dentro do bloco, com
transparência em degrau — mesma ideia do `import_gpt_art.py`, para não sobrar franja do fundo.
"""
import sys

import numpy as np
from PIL import Image

LADO = 48
NOMES = ['plate_heroi', 'plate_chefe', 'plate_caca']


def faixas_dos_paineis(arte):
    """Colunas de cada painel: trechos seguidos de coluna com arte, ignorando sujeira de poucos pixels."""
    col = arte.any(axis=0)
    faixas, x, w = [], 0, len(col)
    while x < w:
        if not col[x]:
            x += 1
            continue
        ini = x
        while x < w and col[x]:
            x += 1
        if x - ini > 20:
            faixas.append((ini, x))
    return faixas


def reduz(rec, mask):
    """Reduz o recorte para LADO×LADO: cada pixel é a média da arte do bloco; bloco mais fundo que arte sai vazio."""
    h, w = mask.shape
    saida = np.zeros((LADO, LADO, 4), np.uint8)
    for j in range(LADO):
        ya, yb = int(j * h / LADO), max(int(j * h / LADO) + 1, int((j + 1) * h / LADO))
        for i in range(LADO):
            xa, xb = int(i * w / LADO), max(int(i * w / LADO) + 1, int((i + 1) * w / LADO))
            m = mask[ya:yb, xa:xb]
            if m.sum() * 2 < m.size:
                continue
            saida[j, i, :3] = rec[ya:yb, xa:xb][m][:, :3].mean(axis=0).round()
            saida[j, i, 3] = 255
    return saida


def main():
    orig, out = sys.argv[1], sys.argv[2]
    a = np.array(Image.open(orig).convert('RGBA'))
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    fundo = (r > 150) & (b > 150) & (g < 110) & (np.minimum(r, b) - g > 70)
    arte = ~fundo

    faixas = faixas_dos_paineis(arte)
    if len(faixas) != len(NOMES):
        raise SystemExit('esperava %d painéis lado a lado, achei %d' % (len(NOMES), len(faixas)))

    for nome, (x0, x1) in zip(NOMES, faixas):
        ys = np.nonzero(arte[:, x0:x1].any(axis=1))[0]
        y0, y1 = int(ys[0]), int(ys[-1]) + 1
        Image.fromarray(reduz(a[y0:y1, x0:x1], arte[y0:y1, x0:x1])).save('%s/%s.png' % (out, nome))
        print(nome, (x1 - x0, y1 - y0), '->', (LADO, LADO))


if __name__ == '__main__':
    main()
