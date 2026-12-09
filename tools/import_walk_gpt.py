# -*- coding: utf-8 -*-
"""Folha de caminhada do ChatGPT para a geometria LPC (T124, experimento).

O ChatGPT entrega 9 colunas por 4 linhas de quadros grandes (~209 px), com o personagem em tamanho e altura
levemente diferentes de um quadro para o outro — é desenho, não animação feita num editor. O jogo precisa de
quadros de 64 px com o boneco sempre do mesmo tamanho e com o pé sempre na mesma linha, senão ele sobe e desce
enquanto anda.

Então aqui não se recorta e pronto: mede-se o boneco de cada quadro (a caixa do que não é fundo verde), usa-se
**uma escala só** para a folha inteira (a do quadro mais alto) e cada quadro é colado com o pé na linha do chão
e o centro do corpo no meio. O resultado é uma folha LPC de 13 por 21 quadros com as quatro linhas de caminhada
preenchidas (`up`, `left`, `down`, `right` — a mesma ordem que o ChatGPT recebeu) e o resto transparente.

Uso:
    python -I tools/import_walk_gpt.py tools/art_src/gpt/tiquest_ferreiro_caminhada.png src/assets/lpc/folhas/ferreiro_codigo_gpt.png
"""
import os
import sys

import numpy as np
from PIL import Image

COLUNAS, LINHAS = 9, 4
#: Linhas a espelhar. O ChatGPT desenhou as duas linhas de perfil viradas para a **esquerda**, mesmo com o pedido
#: dizendo que a última era para a direita. Espelhar é exato e de graça; pedir de novo não garante nada.
ESPELHAR = {3}
LADO = 64
LPC_COLS, LPC_ROWS = 13, 21
#: Altura do boneco dentro do quadro de 64 px, e a linha onde o pé encosta. Medido nas folhas LPC do projeto.
ALTURA_ALVO = 44
CHAO = 56


def mascara(rec):
    """
    O que não é fundo verde chroma.

    O corte é largo de propósito: o ChatGPT não entrega o chroma chapado, e sobra um halo de verde fraco em volta
    do contorno. Com o corte apertado esse halo entrava no recorte e o boneco ficava com franja verde dentro do
    jogo. Como o personagem não tem nenhum verde (couro marrom, túnica vinho, pele clara), dá para considerar
    fundo todo pixel em que o verde domina, mesmo pouco.
    """
    r, g, b = rec[..., 0].astype(int), rec[..., 1].astype(int), rec[..., 2].astype(int)
    verde = (g > 80) & (g - np.maximum(r, b) > 20)
    return ~verde


def caixa(m):
    ys, xs = np.where(m)
    if len(ys) == 0:
        return None
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def main():
    origem, destino = sys.argv[1], sys.argv[2]
    im = Image.open(origem).convert('RGB')
    arr = np.array(im)
    A, L = arr.shape[0], arr.shape[1]
    cl, ca = L / float(COLUNAS), A / float(LINHAS)

    # 1ª passada: mede todos os bonecos, para uma escala só.
    medidas = {}
    for lin in range(LINHAS):
        for col in range(COLUNAS):
            x0, y0 = int(col * cl), int(lin * ca)
            rec = arr[y0:int(y0 + ca), x0:int(x0 + cl)]
            m = mascara(rec)
            c = caixa(m)
            if c:
                medidas[(lin, col)] = (rec, m, c)
    if not medidas:
        raise SystemExit('Nenhum quadro com desenho: o fundo não foi reconhecido como verde chroma.')
    mais_alto = max(c[3] - c[1] for _, _, c in medidas.values())
    escala = ALTURA_ALVO / float(mais_alto)

    folha = Image.new('RGBA', (LPC_COLS * LADO, LPC_ROWS * LADO), (0, 0, 0, 0))
    for (lin, col), (rec, m, c) in medidas.items():
        x1, y1, x2, y2 = c
        corpo = Image.fromarray(rec[y1:y2, x1:x2], 'RGB').convert('RGBA')
        alfa = Image.fromarray((m[y1:y2, x1:x2] * 255).astype(np.uint8), 'L')
        corpo.putalpha(alfa)
        largura = max(1, int(round((x2 - x1) * escala)))
        altura = max(1, int(round((y2 - y1) * escala)))
        corpo = corpo.resize((largura, altura), Image.NEAREST)
        if lin in ESPELHAR:
            corpo = corpo.transpose(Image.FLIP_LEFT_RIGHT)
        dx = col * LADO + (LADO - largura) // 2
        dy = lin * LADO + CHAO - altura
        folha.alpha_composite(corpo, (dx, dy))

    os.makedirs(os.path.dirname(destino) or '.', exist_ok=True)
    folha.save(destino, optimize=True)
    print('folha:', destino, folha.size, 'escala', round(escala, 3), 'quadros', len(medidas))


if __name__ == '__main__':
    main()
