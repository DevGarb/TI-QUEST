# -*- coding: utf-8 -*-
"""Cursores do jogo (T144): a luva na vila e a espada na arena, com o quadro do golpe.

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
# A arte entra numa grade de 24x24 e sai dobrada em 48x48, pixel quadrado. Comecou em 16x16: ficou legivel
# de perto, mas na tela o desenho era pequeno demais para se reconhecer o que e (T145).
GRADE = 24
LADO = 48

# Quantas celulas a folha tem, por grupo. A folha da mao e uma linha de 3: luva, espada parada, espada no golpe.
GRADES = {'arma': (5, 2), 'classe': (5, 2), 'mao': (3, 1), 'luva': (2, 1)}

NOMES = {
    'mao': ['luva', 'espada', 'espada_golpe'],
    'luva': ['luva', 'luva_clique'],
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


def reduz(im, lado):
    """Reduz para `lado` x `lado` tirando a media so dos pixels de arte, com alfa em degrau.

    Filtro suave (LANCZOS) numa reducao de 8x comia o contorno preto de 1 px do desenho e a peca chegava em
    16x16 sem borda nenhuma - justamente o que fazia o cursor sumir no cenario.
    """
    a = np.array(im).astype(float)
    w, h = im.size
    out = np.zeros((lado, lado, 4), dtype=np.uint8)
    xs = np.linspace(0, w, lado + 1)
    ys = np.linspace(0, h, lado + 1)
    for j in range(lado):
        y1, y2 = int(round(ys[j])), max(int(round(ys[j])) + 1, int(round(ys[j + 1])))
        for i in range(lado):
            x1, x2 = int(round(xs[i])), max(int(round(xs[i])) + 1, int(round(xs[i + 1])))
            bloco = a[y1:y2, x1:x2].reshape(-1, 4)
            cheio = bloco[bloco[:, 3] > 128]
            if len(cheio) < max(1, len(bloco) * 0.35):
                continue
            # Moda, nao media nem mediana: media devolve um cinza que nao existe na peca, e mediana puxa para
            # o contorno preto (que no desenho grande e espesso) e engrossa a borda ate comer o miolo. A moda
            # deixa o preto vencer so no bloco em que ele e maioria, que e exatamente a linha do contorno.
            cor = (cheio[:, :3] // 24).astype(int)
            chave = cor[:, 0] * 2601 + cor[:, 1] * 51 + cor[:, 2]
            vals, contas = np.unique(chave, return_counts=True)
            escolhida = vals[int(np.argmax(contas))]
            iguais = cheio[chave == escolhida]
            out[j, i, :3] = np.median(iguais[:, :3], axis=0)
            out[j, i, 3] = 255
    return Image.fromarray(out, 'RGBA')


def tampa_vaos(im):
    """Fecha os buracos transparentes dentro da peca (o vao do arco, o meio do anel do cajado).

    Vao vazado deixa o cenario aparecer por dentro do cursor e e isso que faz ele se perder no fundo. So o
    transparente que chega na borda da imagem continua transparente; o resto vira a cor do contorno.
    """
    a = np.array(im)
    vazio = a[..., 3] == 0
    h, w = vazio.shape
    fora = np.zeros_like(vazio)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if vazio[y, x] and not fora[y, x]:
                fora[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if vazio[y, x] and not fora[y, x]:
                fora[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and vazio[ny, nx] and not fora[ny, nx]:
                fora[ny, nx] = True
                q.append((ny, nx))
    buraco = vazio & ~fora
    a[buraco] = (18, 14, 20, 255)
    return Image.fromarray(a, 'RGBA')


def encaixa(im, modo):
    """Leva a peca para a grade de 16x16, redesenha o contorno e dobra para 32x32 em pixel inteiro.

    O desenho do ChatGPT tem detalhe demais para 32 px e virava borrao cinza, que e o que o time nao
    enxergava. Em 16x16 ele e obrigado a virar silhueta, e dobrar com vizinho mais proximo mantem o pixel
    quadrado. A peca cabe em 14x14 para o contorno ter onde entrar.
    """
    void = modo  # os dois tipos ancoram no canto: o ponto quente e sempre a ponta de cima a esquerda
    del void
    # Sem redesenhar contorno: a peca ja vem com a linha preta dela e a moda por bloco a preserva em 1 px.
    # Desenhar outra por cima dobrava a espessura e o cursor virava um borrao escuro.
    return tampa_vaos(reduz(im, GRADE)).resize((LADO, LADO), Image.NEAREST)


def limpa_magenta(im):
    """Tira a franja roxa que a reducao deixa na beirada."""
    a = np.array(im).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    roxo = (al > 0) & ((r - g) > 40) & ((b - g) > 40)
    a[roxo, 3] = 0
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def alinha_par(caixas, largura_celula, quais):
    """Da aos dois quadros de uma mesma peca o mesmo recorte, medido dentro da celula.

    Os quadros se alternam no clique: recortados cada um na sua propria caixa, os dois encostariam no canto
    de cima a esquerda e o golpe perderia justamente o deslocamento que da a sensacao de ataque.
    """
    saida = list(caixas)
    locais = []
    for i in quais:
        x1, y1, x2, y2 = caixas[i]
        base = i * largura_celula
        locais.append((x1 - base, y1, x2 - base, y2))
    uniao = (min(l[0] for l in locais), min(l[1] for l in locais),
             max(l[2] for l in locais), max(l[3] for l in locais))
    for i in quais:
        base = i * largura_celula
        saida[i] = (uniao[0] + base, uniao[1], uniao[2] + base, uniao[3])
    return saida


def main():
    if len(sys.argv) < 4:
        raise SystemExit('uso: import_cursores.py <folha.png> <mira|ponteiro> <arma|classe>')
    folha, modo, grupo = sys.argv[1], sys.argv[2], sys.argv[3]
    nomes = NOMES[grupo]
    os.makedirs(DEST, exist_ok=True)
    rgb = np.array(Image.open(folha).convert('RGB'))
    art = ~fundo_magenta(rgb)
    colunas, linhas = GRADES[grupo]
    caixas = por_grade(art, colunas, linhas)
    if len(caixas) != len(nomes):
        raise SystemExit('esperava %d pecas, achei %d' % (len(nomes), len(caixas)))
    # Os dois quadros que se alternam no clique sobrem com o mesmo recorte, senao a troca pula na tela.
    if grupo == 'mao':
        caixas = alinha_par(caixas, art.shape[1] // colunas, (1, 2))
    if grupo == 'luva':
        caixas = alinha_par(caixas, art.shape[1] // colunas, (0, 1))
    for caixa, nome in zip(caixas, nomes):
        im = limpa_magenta(encaixa(recorta(rgb, art, caixa), modo))
        destino = os.path.join(DEST, '%s_%s.png' % (grupo, nome))
        im.save(destino, optimize=True)
        print(destino, im.size)


main()
