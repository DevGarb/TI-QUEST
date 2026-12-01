"""
Criaturas LPC de fora do gerador (OpenGameArt), convertidas para o formato da arena e adaptadas ao TI QUEST.
Rode DEPOIS de tools/build_lpc_monsters.py (este script substitui algumas criaturas em monsters.json).

Uso:
  python3 -I tools/build_extra_monsters.py <pasta_com_os_pngs> <saida: src/assets/lpc/monsters>

Arquivos esperados na pasta (baixados das páginas):
  golem-walk.png, golem-atk.png, golem-die.png   https://opengameart.org/content/lpc-golem  (William.Thompsonj; CC-BY 3.0/4.0, OGA-BY 3.0, GPL)
  beetle_fire.png, beetle_poison.png            https://opengameart.org/content/lpc-beetle (Redshrike; CC-BY 3.0, CC-BY-SA 3.0, GPL 2.0, OGA-BY 3.0)
  bat_2.png                                     https://opengameart.org/content/lpc-bat-combinedextended (Evert e outros; OGA-BY 3.0)

Formato de saída "compacto": quadros de 64×96 (o corpo de 64 px fica embaixo, sobra espaço em cima para o golpe
com os braços erguidos), linhas: andar (cima, esquerda, baixo, direita), golpe (mesma ordem) e queda (1 linha).
"""
import colorsys
import json
import os
import sys

from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
CREDITS = os.path.join(os.path.dirname(OUT.rstrip('/')), 'credits.json')
CW, CH = 64, 96
ROWS = {'walk': 0, 'slash': 4, 'hurt': 8}
COLS = 9


def cells(path, fw, fh):
    im = Image.open(os.path.join(SRC, path)).convert('RGBA')
    return [[im.crop((c * fw, r * fh, c * fw + fw, r * fh + fh)) for c in range(im.width // fw)] for r in range(im.height // fh)]


def put(sheet, frame, row, col, bottom=92):
    """Coloca o quadro na célula 64×96, centralizado e com a base (pés) na altura `bottom`."""
    bb = frame.getbbox()
    if not bb:
        return
    ox = col * CW + (CW - frame.width) // 2
    oy = row * CH + bottom - bb[3]
    sheet.alpha_composite(frame, (ox, max(row * CH, oy)))


def ramp_recolor(img, colors):
    """Mapa de luz: cada pixel vira a cor da rampa na mesma luminosidade (mantém os detalhes)."""
    cols = [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in colors]
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            t = min(0.999, (0.299 * r + 0.587 * g + 0.114 * b) / 255 * 1.1) * (len(cols) - 1)
            i = int(t)
            k = t - i
            c0, c1 = cols[i], cols[i + 1]
            px[x, y] = (round(c0[0] + (c1[0] - c0[0]) * k), round(c0[1] + (c1[1] - c0[1]) * k), round(c0[2] + (c1[2] - c0[2]) * k), a)
    return img


def hue(img, target_hue, sat=None):
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if s < 0.15:
                continue
            nr, ng, nb = colorsys.hsv_to_rgb(target_hue, sat if sat is not None else s, v)
            px[x, y] = (round(nr * 255), round(ng * 255), round(nb * 255), a)
    return img


def golem(recolor=None):
    walk = cells('golem-walk.png', 64, 64)   # 4 linhas (cima, esquerda, baixo, direita) × 7
    atk = cells('golem-atk.png', 64, 96)     # 4 linhas × 7: ergue os braços e soca o chão
    die = cells('golem-die.png', 64, 64)     # desmorona
    sheet = Image.new('RGBA', (COLS * CW, 9 * CH))
    for d in range(4):
        for c in range(9):
            put(sheet, walk[d][0 if c == 0 else (c - 1) % 7], ROWS['walk'] + d, c)
        for c in range(7):
            put(sheet, atk[d][c], ROWS['slash'] + d, c)
    for c in range(7):
        put(sheet, die[0][c], ROWS['hurt'], c)
    return ramp_recolor(sheet, recolor) if recolor else sheet


def beetle(path, target_hue=None):
    # 4 linhas: baixo, cima, esquerda, direita (o padrão LPC é cima, esquerda, baixo, direita) × 6 (o 6º é esmagado)
    f = cells(path, 38, 38)
    order = {0: 1, 1: 2, 2: 0, 3: 3}  # direção do jogo -> linha da folha
    sheet = Image.new('RGBA', (COLS * CW, 9 * CH))
    for d in range(4):
        src = f[order[d]]
        for c in range(9):
            put(sheet, src[0 if c == 0 else (c - 1) % 5], ROWS['walk'] + d, c)
        # Bote: encolhe e avança (quadros de andar em sequência rápida)
        for c, i in enumerate([0, 1, 2, 3, 4, 2]):
            put(sheet, src[i], ROWS['slash'] + d, c)
    for c, i in enumerate([0, 0, 5, 5, 5, 5]):
        put(sheet, f[0][i], ROWS['hurt'], c)
    return hue(sheet, target_hue) if target_hue is not None else sheet


def bat():
    # 10 linhas: voo (cima, esquerda, baixo, direita) ×4, ataque com a boca aberta ×3, dano, queda
    f = cells('bat_2.png', 32, 32)
    sheet = Image.new('RGBA', (COLS * CW, 9 * CH))
    for d in range(4):
        for c in range(9):
            put(sheet, f[d][c % 4], ROWS['walk'] + d, c, bottom=74)
        for c in range(6):
            put(sheet, f[4 + d][min(2, c // 2)], ROWS['slash'] + d, c, bottom=74)
    for c in range(6):
        put(sheet, f[8][min(3, c)] if c < 4 else f[9][0], ROWS['hurt'], c, bottom=74 + c * 3)
    return sheet


CREATURES = {
    # Colosso 503: golem em brasa, como um servidor superaquecido
    'api503': (lambda: golem(['#120403', '#4a1206', '#a3300f', '#ff7a2e', '#ffe0a0']), 1.4, None),
    # Golem de Compilação (invocação do Ferreiro de Código): golem de pedra e cristal
    'golem': (lambda: golem(), 1.25, None),
    # Bug Intermitente: um besouro de verdade, magenta
    'bug': (lambda: beetle('beetle_fire.png', 0.86), 1.7, None),
    # Pacote Corrompido (caça): besouro verde-veneno
    'pacote': (lambda: beetle('beetle_poison.png'), 1.3, None),
    # Spam Alado (caça): morcego
    'spam': (lambda: bat(), 1.25, None),
}
MOTION = {
    'api503': {'anim': 'slash', 'seq': [0, 1, 2, 3, 4, 5, 6], 'contact': 4},
    'golem': {'anim': 'slash', 'seq': [0, 1, 2, 3, 4, 5, 6], 'contact': 4},
}
CREDITS_NEW = [
    {'file': 'monsters/golem', 'authors': ['William.Thompsonj'], 'licenses': ['CC-BY 3.0', 'CC-BY 4.0', 'OGA-BY 3.0', 'GPL 3.0'], 'urls': ['https://opengameart.org/content/lpc-golem']},
    {'file': 'monsters/beetle', 'authors': ['Redshrike'], 'licenses': ['CC-BY 3.0', 'CC-BY-SA 3.0', 'GPL 2.0', 'OGA-BY 3.0'], 'urls': ['https://opengameart.org/content/lpc-beetle']},
    {'file': 'monsters/bat', 'authors': ['Evert'], 'licenses': ['OGA-BY 3.0'], 'urls': ['https://opengameart.org/content/lpc-bat-combinedextended']},
]


def main():
    path = os.path.join(OUT, 'monsters.json')
    with open(path) as fh:
        manifest = json.load(fh)
    for cid, (make, scale, _w) in CREATURES.items():
        make().save(os.path.join(OUT, f'{cid}.png'), optimize=True)
        manifest[cid] = {
            'body': 'male', 'weapon': None, 'ghost': False, 'noThrust': True,
            'layout': {'cw': CW, 'ch': CH, 'rows': ROWS}, 'scale': scale,
            **({'motion': MOTION[cid]} if cid in MOTION else {}),
        }
    with open(path, 'w') as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=1)
    with open(CREDITS) as fh:
        credits = {c['file']: c for c in json.load(fh)}
    for c in CREDITS_NEW:
        credits[c['file']] = c
    with open(CREDITS, 'w') as fh:
        json.dump(sorted(credits.values(), key=lambda c: c['file']), fh, ensure_ascii=False, indent=1)
    print('criaturas extras:', ', '.join(CREATURES))


main()
