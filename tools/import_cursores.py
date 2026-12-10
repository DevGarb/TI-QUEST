# -*- coding: utf-8 -*-
"""Cursores do jogo (T144): uma mira por arma na arena, um ponteiro por classe na vila.

A cruz do navegador (`crosshair`) sumia no cenario e o time reclamou. As pecas vem do ChatGPT em folha de
5 por 2 com fundo magenta, na mesma sessao de arte das outras.

Dois modos de ancoragem, porque cursor tem ponto quente:
  mira      a peca e centralizada num quadro de 32x32 e o ponto quente fica no centro (16,16)
  ponteiro  a peca encosta no canto de cima a esquerda e o ponto quente fica na ponta (2,2)

Uso:
    python -I tools/import_cursores.py tools/art_src/gpt/tiquest_cursor_armas.png mira arma
    python -I tools/import_cursores.py tools/art_src/gpt/tiquest_cursor_classes.png ponteiro classe
"""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

DEST = 'src/assets/ui/cursores'
LADO = 32

NOMES = {
    'arma': [
        'livro', 'cajado', 'cajado_nodoso', 'espada_escudo', 'maca_escudo',
        'martelo', 'lanca', 'besta', 'arco_longo', 'frascos',
    ],
    'classe': [
        'arquimago', 'guardiao_firewall', 'cacador_bugs', 'ferreiro_codigo', 'druida_redes',
        'paladino_suporte', 'alquimista_dados', 'arqueiro_nuvem', 'oraculo_ia', 'cavaleiro_hardware',
    ],
}


def fundo_magenta(rgb):
    """Magenta ligado a borda (preenchimento a partir da borda) + magenta puro preso dentro da peca."""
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


def por_grade(art, colunas, linhas):
    """Caixa da arte dentro de cada celula da grade.

    Separar por componente ligado nao serve aqui: a faisca do livro e as pedrinhas da maca ficam soltas da
    mira e viravam peca propria. A grade do pedido e regular, entao a celula e que manda."""
    h, w = art.shape
    caixas = []
    for j in range(linhas):
        for i in range(colunas):
            y1, y2 = h * j // linhas, h * (j + 1) // linhas
            x1, x2 = w * i // colunas, w * (i + 1) // colunas
            celula = art[y1:y2, x1:x2]
            ys, xs = np.nonzero(celula)
            if len(xs) == 0:
                raise SystemExit('celula %d,%d vazia' % (i, j))
            caixas.append((x1 + xs.min(), y1 + ys.min(), x1 + xs.max() + 1, y1 + ys.max() + 1))
    return caixas


def pedacos(art, minimo=400):
    """Caixas das regioes de arte (componentes ligados), grandes o bastante para nao pegar sujeira."""
    h, w = art.shape
    visto = np.zeros_like(art)
    caixas = []
    for y0 in range(h):
        for x0 in range(w):
            if not art[y0, x0] or visto[y0, x0]:
                continue
            q = deque([(y0, x0)])
            visto[y0, x0] = True
            x1 = x2 = x0
            y1 = y2 = y0
            n = 0
            while q:
                y, x = q.popleft()
                n += 1
                x1, x2 = min(x1, x), max(x2, x)
                y1, y2 = min(y1, y), max(y2, y)
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and art[ny, nx] and not visto[ny, nx]:
                        visto[ny, nx] = True
                        q.append((ny, nx))
            if n >= minimo:
                caixas.append((x1, y1, x2 + 1, y2 + 1))
    return caixas


def linhas_de(caixas, tolerancia=0.6):
    """Agrupa as caixas em linhas pela altura do centro e ordena cada linha da esquerda para a direita."""
    if not caixas:
        return []
    alto = max(b[3] - b[1] for b in caixas)
    ordenadas = sorted(caixas, key=lambda b: (b[1] + b[3]) / 2)
    linhas = [[ordenadas[0]]]
    for b in ordenadas[1:]:
        atual = linhas[-1]
        centro = sum((c[1] + c[3]) / 2 for c in atual) / len(atual)
        if abs((b[1] + b[3]) / 2 - centro) <= alto * tolerancia:
            atual.append(b)
        else:
            linhas.append([b])
    return [sorted(linha, key=lambda b: b[0]) for linha in linhas]


def recorta(rgb, art, caixa):
    x1, y1, x2, y2 = caixa
    pedaco = rgb[y1:y2, x1:x2]
    alfa = (art[y1:y2, x1:x2] * 255).astype(np.uint8)
    return Image.fromarray(np.dstack([pedaco, alfa]).astype(np.uint8), 'RGBA')


def encaixa(im, modo):
    """Reduz a peca para caber em 32x32 e a posiciona conforme o ponto quente."""
    w, h = im.size
    escala = min((LADO - 2) / w, (LADO - 2) / h)
    novo = (max(1, round(w * escala)), max(1, round(h * escala)))
    pequena = im.resize(novo, Image.LANCZOS)
    folha = Image.new('RGBA', (LADO, LADO), (0, 0, 0, 0))
    if modo == 'mira':
        folha.paste(pequena, ((LADO - novo[0]) // 2, (LADO - novo[1]) // 2))
    else:
        folha.paste(pequena, (1, 1))
    return folha


def limpa_magenta(im):
    """Tira a franja roxa que a reducao deixa na beirada."""
    a = np.array(im).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    roxo = (al > 0) & ((r - g) > 40) & ((b - g) > 40)
    a[roxo, 3] = 0
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def main():
    if len(sys.argv) < 4:
        raise SystemExit('uso: import_cursores.py <folha.png> <mira|ponteiro> <arma|classe>')
    folha, modo, grupo = sys.argv[1], sys.argv[2], sys.argv[3]
    nomes = NOMES[grupo]
    os.makedirs(DEST, exist_ok=True)
    rgb = np.array(Image.open(folha).convert('RGB'))
    art = ~fundo_magenta(rgb)
    caixas = por_grade(art, 5, 2)
    if len(caixas) != len(nomes):
        raise SystemExit('esperava %d pecas, achei %d' % (len(nomes), len(caixas)))
    for caixa, nome in zip(caixas, nomes):
        im = limpa_magenta(encaixa(recorta(rgb, art, caixa), modo))
        destino = os.path.join(DEST, '%s_%s.png' % (grupo, nome))
        im.save(destino, optimize=True)
        print(destino, im.size)


main()
