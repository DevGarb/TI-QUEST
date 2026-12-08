"""
Importa folha de sprites já em grade de pixel (Piskel, Pixilart, PixExact, SpriteCook e afins).

Diferente do `import_gpt_art.py`: lá a arte vem do ChatGPT, que **não** desenha em grade de pixel de verdade,
então é preciso adivinhar o pixel original (chroma key verde, componentes ligados, mediana por bloco). Aqui a
arte já nasce em grade: cada pixel do desenho é um pixel, e o editor só exporta ampliado por um número inteiro.
Então não se adivinha nada — mede-se a ampliação, desfaz-se ela sem perder cor nenhuma e corta-se na grade.

Uso:
  # grade de tiles 3x3 de 32 px, um PNG por célula
  python -I tools/import_sheet.py arte.png src/assets/ui/predios --grade 3x3 \\
      --nomes parede_tijolo,parede_taipa,telha_palha,porta_taverna,janela_vitral,...

  # tira de animação de 4 quadros, um PNG por quadro (tocha_0..tocha_3)
  python -I tools/import_sheet.py tocha.png src/assets/ui/arena --tira 4 --nome tocha --separado

  # tira de animação num arquivo só (o jogo lê por deslocamento, como as folhas dos bichos)
  python -I tools/import_sheet.py chama.png src/assets/ui/arena --tira 6 --nome chama

  # só conferir, sem gravar nada
  python -I tools/import_sheet.py arte.png /tmp --grade 3x3 --seco

Opções:
  --grade CxL     corta em C colunas por L linhas (ordem de leitura: esquerda para a direita, de cima para baixo)
  --tira N        corta em N quadros numa linha só (atalho para --grade Nx1)
  --nomes a,b,c   nome de cada célula, na ordem de leitura. Célula vazia pode ficar sem nome ("")
  --nome x        com --tira: nome da tira (x.png) ou dos quadros (x_0.png… com --separado)
  --separado      com --tira: grava um arquivo por quadro em vez de um só
  --recortar      tira a margem transparente de cada célula (objeto solto). Padrão: não corta, porque textura
                  de parede e telha precisa ocupar a célula inteira para repetir sem emenda
  --tile N        tamanho real de cada célula, em pixels (32 para tile de prédio). Com ele o tamanho manda: o
                  fator de ampliação sai da conta, em vez de ser adivinhado. **Passe sempre que souber**, porque
                  desenho grosseiro engana o palpite e a célula sai menor do que você desenhou
  --fundo COR     cor de fundo a tornar transparente: RRGGBB, `auto` (padrão: canto, se for chapado) ou `nenhum`
  --seco          não grava: só mede e relata

A regra de arte do time continua valendo (CLAUDE.md): só entra arte de licença livre ou gerada pelo próprio
usuário, e com crédito em `src/assets/lpc/credits.json`. Esta ferramenta não confere licença — ela só importa.
"""
import argparse
import os
import sys
from collections import deque

import numpy as np
from PIL import Image


def parse_args(argv):
    p = argparse.ArgumentParser(add_help=True)
    p.add_argument('arquivo')
    p.add_argument('saida')
    p.add_argument('--grade')
    p.add_argument('--tira', type=int)
    p.add_argument('--nomes')
    p.add_argument('--nome')
    p.add_argument('--separado', action='store_true')
    p.add_argument('--recortar', action='store_true')
    p.add_argument('--tile', type=int)
    p.add_argument('--fundo', default='auto')
    p.add_argument('--seco', action='store_true')
    a = p.parse_args(argv)
    if a.tira and a.grade:
        p.error('use --grade ou --tira, não os dois')
    if not a.tira and not a.grade:
        p.error('falta --grade CxL ou --tira N')
    if a.tira:
        a.cols, a.rows = a.tira, 1
        if not a.nome:
            p.error('--tira precisa de --nome')
    else:
        try:
            c, r = a.grade.lower().split('x')
            a.cols, a.rows = int(c), int(r)
        except ValueError:
            p.error('--grade quer o formato CxL, por exemplo 3x3')
    if a.separado and not a.tira:
        p.error('--separado só faz sentido com --tira')
    return a


def strip_background(im, modo):
    """Deixa transparente o fundo chapado ligado à borda. Devolve (imagem, descrição do que foi feito)."""
    if modo == 'nenhum':
        return im, 'fundo mantido'
    a = np.array(im)
    if modo == 'auto':
        # Já veio com transparência de verdade? Então o editor já resolveu.
        if (a[..., 3] == 0).any():
            return im, 'já vinha com transparência'
        cantos = [tuple(a[0, 0, :3]), tuple(a[0, -1, :3]), tuple(a[-1, 0, :3]), tuple(a[-1, -1, :3])]
        cor = max(set(cantos), key=cantos.count)
        if cantos.count(cor) < 3:
            return im, 'cantos não combinam: fundo mantido'
    else:
        cor = tuple(int(modo[i:i + 2], 16) for i in (0, 2, 4))
    igual = (a[..., 0] == cor[0]) & (a[..., 1] == cor[1]) & (a[..., 2] == cor[2])
    # Só o que encosta na borda: cor de fundo usada DENTRO do desenho continua lá
    h, w = igual.shape
    fora = np.zeros_like(igual)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if igual[y, x] and not fora[y, x]:
                fora[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if igual[y, x] and not fora[y, x]:
                fora[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and igual[ny, nx] and not fora[ny, nx]:
                fora[ny, nx] = True
                q.append((ny, nx))
    a[fora] = (0, 0, 0, 0)
    pct = round(100 * float(fora.mean()))
    return Image.fromarray(a, 'RGBA'), f'fundo #{cor[0]:02x}{cor[1]:02x}{cor[2]:02x} removido ({pct}% da folha)'


def uniform_at(a, k):
    """A imagem é feita de blocos k×k de cor única? Então reduzir por k não perde nada."""
    h, w = a.shape[:2]
    if k < 2 or w % k or h % k:
        return False
    b = a.reshape(h // k, k, w // k, k, 4)
    return bool((b == b[:, :1, :, :1]).all())


def zoom_of(a, cols, rows):
    """Maior fator inteiro de ampliação em que a imagem ainda é feita de blocos k×k de cor única.

    É assim que Piskel, Pixilart e companhia exportam: o desenho é 32×32 e sai 256×256, cada pixel virando um
    quadrado 8×8. Desfazer isso devolve o pixel original sem perder nem misturar cor nenhuma.

    Cuidado: desenho grosseiro (barras largas, fundo chapado) pode ser uniforme num fator MAIOR que o real, e aí
    a célula sai menor do que o autor desenhou. Por isso existe `--tile`: com ele o tamanho da célula manda, e
    este palpite nem é usado.
    """
    h, w = a.shape[:2]
    for k in range(min(h // rows, w // cols, 32), 1, -1):
        if (w // k) % cols or (h // k) % rows:
            continue
        if uniform_at(a, k):
            return k
    return 1


def unzoom(a, k):
    return a[::k, ::k] if k > 1 else a


def trim(im):
    box = im.getbbox()
    return im.crop(box) if box else im


def seam(im):
    """Quanto as bordas opostas destoam, de 0 a 255: diz se a textura repete sem emenda."""
    a = np.asarray(im.convert('RGB'), dtype=int)
    return round(float(np.abs(a[:, 0] - a[:, -1]).mean()), 1), round(float(np.abs(a[0, :] - a[-1, :]).mean()), 1)


def resize_int(im, n):
    """Leva a célula para n×n sem interpolar (vizinho mais próximo): nenhuma cor nova aparece."""
    if im.width == n and im.height == n:
        return im
    return im.resize((n, n), Image.NEAREST)


def factor_for(arr, cols, rows, tile):
    """(fator de redução, aviso, a célula já sai no tamanho pedido?).

    Com `--tile N` o tamanho da célula manda: o fator sai da conta `largura ÷ (colunas × N)`. Sem ele, cai no
    palpite de `zoom_of`. Só quando a conta não fecha é que a célula precisa ser redimensionada no fim.
    """
    h, w = arr.shape[:2]
    if not tile:
        return zoom_of(arr, cols, rows), None, True
    k = w // (cols * tile)
    if k < 1 or w != cols * tile * k or h != rows * tile * k:
        g = zoom_of(arr, cols, rows)
        return g, f'{w}×{h} não é {cols}×{rows} células de {tile} px por um fator inteiro; usando {g}× e redimensionando no fim', False
    if k > 1 and not uniform_at(arr, k):
        return k, f'a {k}× os blocos não são de cor única: a folha não foi exportada por ampliação inteira, alguma cor vai se perder', True
    return k, None, True


def main(argv=None):
    a = parse_args(sys.argv[1:] if argv is None else argv)
    im = Image.open(a.arquivo).convert('RGBA')
    im, nota = strip_background(im, a.fundo)
    arr = np.array(im)
    k, aviso, certo = factor_for(arr, a.cols, a.rows, a.tile)
    arr = unzoom(arr, k)
    h, w = arr.shape[:2]
    print(f'{os.path.basename(a.arquivo)}: {im.width}×{im.height} · {nota} · ampliação {k}× · grade {w // a.cols}×{h // a.rows} px por célula')
    if aviso:
        print(f'  aviso: {aviso}')
    if w % a.cols or h % a.rows:
        print(f'  aviso: {w}×{h} não divide certo em {a.cols}×{a.rows}; as células vão sair com 1 px de diferença')
    if not a.tile and k > 1:
        print(f'  (se a célula devia ter outro tamanho, passe --tile N: aí o palpite de ampliação nem é usado)')

    nomes = [n.strip() for n in a.nomes.split(',')] if a.nomes else []
    if a.tira and not nomes:
        nomes = [f'{a.nome}_{i}' for i in range(a.cols)] if a.separado else [a.nome]
    if not a.tira and len(nomes) < a.cols * a.rows:
        nomes += [''] * (a.cols * a.rows - len(nomes))

    if not a.seco:
        os.makedirs(a.saida, exist_ok=True)

    celulas = []
    for r in range(a.rows):
        for c in range(a.cols):
            x1, y1 = c * w // a.cols, r * h // a.rows
            x2, y2 = (c + 1) * w // a.cols, (r + 1) * h // a.rows
            cel = Image.fromarray(arr[y1:y2, x1:x2], 'RGBA')
            # Redimensionar só quando a conta do --tile não fechou: com ela fechando, a célula já sai no tamanho
            if a.tile and not certo:
                cel = resize_int(cel, a.tile)
            if a.recortar:
                cel = trim(cel)
            celulas.append(cel)

    # Tira num arquivo só: os quadros ficam lado a lado, todos do mesmo tamanho (o jogo lê por deslocamento)
    if a.tira and not a.separado:
        cw = max(c.width for c in celulas)
        ch = max(c.height for c in celulas)
        folha = Image.new('RGBA', (cw * len(celulas), ch))
        for i, cel in enumerate(celulas):
            folha.alpha_composite(cel, (i * cw + (cw - cel.width) // 2, ch - cel.height))
        destino = os.path.join(a.saida, f'{nomes[0]}.png')
        print(f'  {nomes[0]}.png: {folha.width}×{folha.height} ({len(celulas)} quadros de {cw}×{ch})')
        if not a.seco:
            folha.save(destino, optimize=True)
        return 0

    escritos = 0
    for nome, cel in zip(nomes, celulas):
        if not nome:
            continue
        vazia = not cel.getbbox()
        marca = ' · CÉLULA VAZIA' if vazia else ''
        # Emenda só vale para textura que preenche a célula inteira (parede, telha): em objeto solto não diz nada
        if cel.width == cel.height and not a.recortar and not vazia and np.asarray(cel)[..., 3].min() == 255:
            lr, tb = seam(cel)
            marca += f' · emenda esq-dir {lr}, cima-baixo {tb}'
        print(f'  {nome}.png: {cel.width}×{cel.height}{marca}')
        if not a.seco and not vazia:
            cel.save(os.path.join(a.saida, f'{nome}.png'), optimize=True)
            escritos += 1
    sobra = len([c for c in celulas[len(nomes):] if c.getbbox()])
    if sobra:
        print(f'  aviso: {sobra} célula(s) com desenho ficaram sem nome e não foram gravadas')
    print(f'  {"(seco) " if a.seco else ""}{escritos} arquivo(s) em {a.saida}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
