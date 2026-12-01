"""
Completa o manto feminino (robe) do LPC nas poses que ele não tem: estocada (thrust) e disparo (shoot).

Uso:
  python3 -I tools/complete_robe.py <repo_lpc> <pasta: src/assets/lpc>

O manto do LPC só tem andar, conjurar, golpe e dano. Sem estocada e disparo, quem usa manto não conseguia apontar
o cajado nem estender o braço para disparar com o livro. Aqui essas linhas da folha robe_female__<cor>.png
(linhas 13–20 do layout do jogo, ver tools/build_lpc_layers.py) ganham a camisa de manga longa e a saia longa
reta do LPC, pintadas com a rampa de cores do próprio manto (mesma cor, mesma luz).

Fontes (Universal LPC, créditos já em credits.json pelas definições):
  torso/clothes/longsleeve/longsleeve2_buttoned/female  · legs/skirts/straight/thin
"""
import os
import sys

from PIL import Image

REPO, OUT = sys.argv[1], sys.argv[2]
S = os.path.join(REPO, 'spritesheets')
FRAME = 64
# (animação, primeira linha no layout do jogo, colunas)
TARGET = [('thrust', 13, 8), ('shoot', 17, 13)]
SHIRT = 'torso/clothes/longsleeve/longsleeve2_buttoned/female/{a}.png'
SKIRT = 'legs/skirts/straight/thin/{a}.png'


def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def ramp_of(sheet):
    """Cores do manto (linhas de andar), da mais escura à mais clara."""
    walk = sheet.crop((0, 0, 9 * FRAME, 4 * FRAME)).convert('RGBA')
    cols = {}
    for c in walk.getdata():
        if c[3] > 200:
            cols[c[:3]] = cols.get(c[:3], 0) + 1
    # Ignora cores raras (contorno de um pixel, brilho solto)
    common = [c for c, n in cols.items() if n > 20]
    return sorted(common, key=lum)


def paint(img, ramp):
    """Pinta pela luminosidade relativa da peça, usando a rampa do manto."""
    px = img.load()
    vals = sorted({lum(px[x, y][:3]) for y in range(img.height) for x in range(img.width) if px[x, y][3]})
    if not vals:
        return img
    lo, hi = vals[0], vals[-1]
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            t = (lum((r, g, b)) - lo) / max(1, hi - lo)
            c = ramp[min(len(ramp) - 1, int(t * len(ramp)))]
            px[x, y] = (*c, a)
    return img


def main():
    robes = sorted(f for f in os.listdir(OUT) if f.startswith('robe_female__') and f.endswith('.png'))
    for f in robes:
        path = os.path.join(OUT, f)
        sheet = Image.open(path).convert('RGBA')
        ramp = ramp_of(sheet)
        for anim, row0, cols in TARGET:
            piece = Image.new('RGBA', (cols * FRAME, 4 * FRAME))
            for src in (SKIRT, SHIRT):
                p = os.path.join(S, src.format(a=anim))
                if os.path.exists(p):
                    piece.alpha_composite(Image.open(p).convert('RGBA').crop((0, 0, cols * FRAME, 4 * FRAME)))
            piece = paint(piece, ramp)
            # Só preenche se a linha estiver vazia (não apaga um manto que já tenha a pose)
            region = sheet.crop((0, row0 * FRAME, cols * FRAME, (row0 + 4) * FRAME))
            if region.getbbox() is None:
                sheet.alpha_composite(piece, (0, row0 * FRAME))
        sheet.save(path, optimize=True)
        print('manto completo:', f, '· rampa', len(ramp), 'cores')


main()
