"""
Interface em madeira velha (pixel art desenhada por código, CC0 do projeto): fundo das janelas, barra de título e
espaços de item, no lugar da pedra clara do kit Golden UI. Os botões dourados do Golden UI continuam.

Uso:
  python3 -I tools/build_wood_ui.py <saida: src/assets/ui>

Peças (9 partes, usadas com border-image em src/index.css):
  wood_panel.png   tábuas escuras com veios, nós e pregos; borda com faixa de ferro, cantoneiras rebitadas e
                   entalhes em losango (miolo 32×32 que se repete)
  wood_title.png   viga mais escura com friso dourado e cravos de ferro nas pontas
  wood_slot.png    buraco entalhado com aro de ferro; wood_slot_sel.png com aro dourado
  plaque.png       placa lisa e escura (aviso pregado no quadro) com aro de ferro e rebites só nos cantos:
                   o texto dos cards não se mistura com o veio da madeira; plaque_sel.png com aro dourado
"""
import os
import random
import sys

from PIL import Image

OUT = sys.argv[1]


def hexc(h, a=255):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


WOOD = [hexc('#24160c'), hexc('#2f1d10'), hexc('#3a2414'), hexc('#452c18'), hexc('#52351d')]
SEAM = hexc('#140b05')
NAIL, NAIL_L = hexc('#2a2a2e'), hexc('#8a8a94')
IRON, IRON_D, IRON_L = hexc('#3c3c44'), hexc('#1e1e24'), hexc('#7c7c88')
GOLD, GOLD_D = hexc('#c9a24a'), hexc('#7a5a1a')
OUTLINE = hexc('#0a0603')


def planks(w, h, seed, plank=8, base=1, nails=True, calm=False):
    """Tábuas horizontais com veio, nós, juntas e pregos (emendas que se repetem lado a lado)."""
    rnd = random.Random(seed)
    im = Image.new('RGBA', (w, h))
    px = im.load()
    for y0 in range(0, h, plank):
        tone = base + rnd.choice((0, 0, 1))
        joint = rnd.randrange(6, w - 6)
        for y in range(y0, min(h, y0 + plank)):
            for x in range(w):
                t = tone
                # Veio: linhas onduladas mais escuras/claras
                g = (x * 0.35 + (y - y0) * 2.2 + rnd.random() * 0.6)
                if int(g) % 7 == 0:
                    t -= 1
                elif int(g) % 11 == 0 and not calm:
                    t += 1
                c = WOOD[max(0, min(len(WOOD) - 1, t))]
                if y == y0:
                    c = SEAM
                elif y == y0 + 1:
                    c = WOOD[min(len(WOOD) - 1, tone + 1)]
                if x == joint and y > y0:
                    c = SEAM
                px[x, y] = c
        # Pregos nas pontas da emenda (só em algumas: em grade regular viram padrão)
        for nx in ((joint - 2, joint + 2) if nails and rnd.random() < 0.35 else ()):
            ny = y0 + plank // 2
            if 0 <= nx < w and ny < h:
                px[nx, ny] = NAIL_L
                if nx + 1 < w:
                    px[nx + 1, ny] = NAIL
        # Um nó de vez em quando
        if not calm and rnd.random() < 0.5:
            kx, ky = rnd.randrange(3, w - 3), y0 + plank // 2
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                if 0 <= ky + dy < h:
                    px[kx + dx, ky + dy] = WOOD[0]
            if ky - 1 >= 0:
                px[kx, ky - 1] = WOOD[3]
    return im


def bracket(px, x0, y0, sx, sy, size=12):
    """Cantoneira de ferro em L com rebites (sx, sy = sentido do canto)."""
    for i in range(size):
        for k in range(4):
            for (x, y) in ((x0 + sx * i, y0 + sy * k), (x0 + sx * k, y0 + sy * i)):
                edge = k == 0 or i == 0
                px[x, y] = IRON_L if edge and k == 0 else IRON_D if k == 3 else IRON
    for (i, k) in ((2, 1), (8, 1), (1, 8)):
        for (x, y) in ((x0 + sx * i, y0 + sy * k + sy), (x0 + sx * k + sx, y0 + sy * i)):
            px[x, y] = NAIL_L


def panel():
    """9 partes: borda 14 px; miolo 32×32 de tábuas que se repete."""
    B, C = 14, 32
    S = B * 2 + C
    im = Image.new('RGBA', (S, S))
    im.alpha_composite(planks(S, S, 3, base=1, nails=False, calm=True))
    px = im.load()
    # Moldura: faixa de madeira mais escura com bisel, entalhes e faixa de ferro
    for y in range(S):
        for x in range(S):
            d = min(x, y, S - 1 - x, S - 1 - y)
            if d >= B:
                continue
            if d == 0:
                c = OUTLINE
            elif d in (1, 2):
                c = IRON_L if d == 1 and (x < S // 2 and y < S // 2) else IRON
            elif d == 3:
                c = IRON_D
            elif d < B - 2:
                c = WOOD[1] if d % 4 else WOOD[2]
            elif d == B - 2:
                c = WOOD[0]
            else:
                c = SEAM
            px[x, y] = c
    # Entalhes em losango ao longo das bordas (na faixa de madeira), repetidos a cada 8 px
    for t in range(B, S - B, 8):
        for (cx, cy) in ((t + 4, 8), (t + 4, S - 9), (8, t + 4), (S - 9, t + 4)):
            for dx, dy in ((0, -2), (-1, -1), (1, -1), (-2, 0), (2, 0), (-1, 1), (1, 1), (0, 2)):
                px[cx + dx, cy + dy] = WOOD[0]
            px[cx, cy] = GOLD_D
    # Cantoneiras de ferro
    bracket(px, 1, 1, 1, 1)
    bracket(px, S - 2, 1, -1, 1)
    bracket(px, 1, S - 2, 1, -1)
    bracket(px, S - 2, S - 2, -1, -1)
    return im


def title():
    """Viga escura com friso dourado e cravos; 9 partes 24 (cima/baixo) × 30 (lados)."""
    W, H = 96, 60
    im = planks(W, H, 9, plank=10, base=0)
    px = im.load()
    for y in range(H):
        for x in range(W):
            d = min(x, y, W - 1 - x, H - 1 - y)
            if d == 0:
                px[x, y] = OUTLINE
            elif d == 1:
                px[x, y] = GOLD if y < H // 2 else GOLD_D
            elif d == 2:
                px[x, y] = GOLD_D
            elif d in (3, 4):
                px[x, y] = IRON_D if d == 3 else IRON
    # Cravos de ferro nas pontas
    for cx in (12, W - 13):
        for cy in (H // 2 - 8, H // 2 + 8):
            for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)):
                px[cx + dx, cy + dy] = NAIL
            px[cx, cy] = NAIL_L
    return im


def slot(rim, rim_l):
    """Buraco entalhado na madeira com aro (7 px de borda)."""
    W, H = 36, 36
    im = Image.new('RGBA', (W, H))
    px = im.load()
    rnd = random.Random(4)
    for y in range(H):
        for x in range(W):
            d = min(x, y, W - 1 - x, H - 1 - y)
            if d == 0:
                c = OUTLINE
            elif d == 1:
                c = rim_l if (x < W // 2 and y < H // 2) or y == 1 or x == 1 else rim
            elif d == 2:
                c = rim
            elif d == 3:
                c = IRON_D
            elif d in (4, 5):
                c = hexc('#120a05')  # sombra da borda (fundo do buraco)
            else:
                c = hexc('#1c120a') if (x + y + rnd.randrange(3)) % 9 else hexc('#24160c')
            px[x, y] = c
    for (x, y) in ((3, 3), (W - 4, 3), (3, H - 4), (W - 4, H - 4)):
        px[x, y] = NAIL_L
    return im


def plaque(rim, rim_l):
    """Placa de leitura: miolo liso (só um degradê de 1 px no alto), aro de ferro e 4 rebites. 9 partes de 8 px."""
    W = H = 32
    im = Image.new('RGBA', (W, H))
    px = im.load()
    face, face_l, face_d = hexc('#1d1712'), hexc('#2a221a'), hexc('#140f0b')
    for y in range(H):
        for x in range(W):
            d = min(x, y, W - 1 - x, H - 1 - y)
            if d == 0:
                c = OUTLINE
            elif d == 1:
                c = rim_l if (y == 1 or x == 1) else rim
            elif d == 2:
                c = rim
            elif d == 3:
                c = face_d
            elif y == 4:
                c = face_l
            else:
                c = face
            px[x, y] = c
    for (x, y) in ((5, 5), (W - 6, 5), (5, H - 6), (W - 6, H - 6)):
        px[x, y] = NAIL_L
        px[x + 1, y + 1] = NAIL
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    panel().save(os.path.join(OUT, 'wood_panel.png'), optimize=True)
    title().save(os.path.join(OUT, 'wood_title.png'), optimize=True)
    slot(IRON, IRON_L).save(os.path.join(OUT, 'wood_slot.png'), optimize=True)
    slot(GOLD_D, GOLD).save(os.path.join(OUT, 'wood_slot_sel.png'), optimize=True)
    plaque(IRON, IRON_L).save(os.path.join(OUT, 'plaque.png'), optimize=True)
    plaque(GOLD_D, GOLD).save(os.path.join(OUT, 'plaque_sel.png'), optimize=True)
    print('interface de madeira gerada')


main()
