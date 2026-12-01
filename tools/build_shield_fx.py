"""
Arte própria dos escudos (pixel art desenhada por código, CC0 do projeto), na densidade do LPC (32 px por casa).

Uso:
  python3 -I tools/build_shield_fx.py <saida: src/assets/fx>

Peças (cada uma vira <nome>.png e uma entrada em fx.json, junto dos efeitos do Flare):
  dome_blue/gold/cyan/green  cúpula com favo de hexágonos, borda clara e um brilho que corre na diagonal (8 quadros)
  flame                      chama em pixel (6 quadros) — o anel do Escudo Firewall
  pcb                        placa de circuito com chip e LED piscando (2 quadros) — Armadura de Placa-Mãe
  merlon                     bloco de muralha com ameia (1 quadro) — Bastião
  shards                     cacos do escudo quebrando (4 variações lado a lado, 1 linha)
  bone                       presas de osso brotando do chão (5 quadros) — golpes do esqueleto (Impressora Fantasma)
  rock_spike                 estalagmites de pedra com lava brotando do chão (5 quadros) — Colosso 503
  arrow_*/bolt_*             flechas e virotes (apontando para a direita), com as penas na cor do dono
"""
import json
import math
import os
import random
import sys

from PIL import Image

OUT = sys.argv[1]


def hexc(h, a=255):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


def mix(c1, c2, k):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * k) for i in range(4))


def dome(dark, mid, light, frames=8):
    W, H = 56, 62
    cx, cy, rx, ry = 28, 33, 24, 28
    ground = 54
    strip = Image.new('RGBA', (W * frames, H))
    for f in range(frames):
        im = Image.new('RGBA', (W, H))
        px = im.load()

        def inside(x, y):
            if y > ground:
                # Base achatada: a cúpula termina num anel no chão
                return ((x - cx) / rx) ** 2 + ((y - ground) / 7) ** 2 <= 1 and y <= ground + 7
            return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1

        band = -24 + f * (W + 40) / frames
        for y in range(H):
            for x in range(W):
                if not inside(x + 0.5, y + 0.5):
                    continue
                edge = not all(inside(x + 0.5 + dx, y + 0.5 + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                edge2 = not edge and not all(inside(x + 0.5 + dx, y + 0.5 + dy) for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)))
                # Favo de hexágonos (grade em pixel)
                hx, hy = x / 7.0, (y + (3.5 if int(x / 7.0) % 2 else 0)) / 6.0
                on_hex = (x % 7 == 0 and (y // 3) % 2 == 0) or (abs(hy - round(hy)) < 0.09)
                c = hexc(mid, 46)
                if on_hex:
                    c = hexc(light, 70)
                # Luz de cima à esquerda, sombra embaixo
                shade = (y - cy) / ry
                if shade > 0.5 and not edge:
                    c = mix(c, hexc(dark, c[3]), 0.5)
                if edge2:
                    c = hexc(mid, 150)
                if edge:
                    c = hexc(light, 235) if (x < cx and y < cy + 6) or y > ground - 2 else hexc(mid, 220)
                # Brilho correndo na diagonal
                d = (x - y * 0.6) - band
                if 0 <= d < 3 and not edge:
                    c = mix(c, (255, 255, 255, 150), 0.7)
                px[x, y] = c
        # Reflexo fixo
        for x, y in ((14, 14), (15, 13), (16, 12), (13, 16), (17, 12), (18, 11)):
            px[x, y] = (255, 255, 255, 230)
        strip.alpha_composite(im, (f * W, 0))
    return strip, {'fw': W, 'fh': H, 'ax': cx, 'ay': ground, 'n': frames, 'dirs': 1, 'ms': 900, 'loop': True, 'backForth': False}


def flame(frames=6):
    W, H = 12, 20
    rnd = random.Random(7)
    pal = [hexc('#5a0f08'), hexc('#c2260e'), hexc('#ff6a14'), hexc('#ffb02e'), hexc('#fff1a0')]
    strip = Image.new('RGBA', (W * frames, H))
    for f in range(frames):
        im = Image.new('RGBA', (W, H))
        px = im.load()
        sway = [math.sin((f / frames) * math.tau + y * 0.45) * (y / H) * 2.2 for y in range(H)]
        for y in range(H):
            t = 1 - y / (H - 1)  # 0 em cima, 1 embaixo
            half = 5.2 * (t ** 0.7) * (0.85 + 0.15 * math.sin(f * 1.7 + y))
            c0 = W / 2 - 0.5 + sway[y]
            for x in range(W):
                d = abs(x - c0)
                if d > half or half < 0.4:
                    continue
                k = 1 - d / max(half, 0.01)
                heat = k * 0.65 + t * 0.55 + rnd.uniform(-0.08, 0.08)
                idx = 0 if d > half - 1 else min(4, max(1, int(heat * 4.2)))
                px[x, y] = pal[idx]
        strip.alpha_composite(im, (f * W, 0))
    return strip, {'fw': W, 'fh': H, 'ax': W // 2, 'ay': H - 1, 'n': frames, 'dirs': 1, 'ms': 480, 'loop': True, 'backForth': False}


def pcb(frames=2):
    W, H = 12, 12
    board, edge, out, trace, chip, pin = hexc('#1f6b3a'), hexc('#36a860'), hexc('#0b2614'), hexc('#e8c14a'), hexc('#1a1a22'), hexc('#b8bcc8')
    strip = Image.new('RGBA', (W * frames, H))
    for f in range(frames):
        im = Image.new('RGBA', (W, H))
        px = im.load()
        for y in range(H):
            for x in range(W):
                if x in (0, W - 1) or y in (0, H - 1):
                    px[x, y] = out
                elif x == 1 or y == 1:
                    px[x, y] = edge
                else:
                    px[x, y] = board
        # Trilhas douradas
        for x in range(2, 10):
            px[x, 3] = trace
        for y in range(3, 10):
            px[9, y] = trace
        for x in range(2, 6):
            px[x, 9] = trace
        px[2, 6] = px[3, 6] = trace
        # Chip com pinos
        for y in range(5, 8):
            for x in range(4, 8):
                px[x, y] = chip
        for x in (4, 6):
            px[x, 4] = pin
            px[x, 8] = pin
        # LED piscando
        px[8, 2] = hexc('#8affc1') if f == 0 else hexc('#1f6b3a')
        px[3, 9] = trace
        strip.alpha_composite(im, (f * W, 0))
    return strip, {'fw': W, 'fh': H, 'ax': W // 2, 'ay': H // 2, 'n': frames, 'dirs': 1, 'ms': 500, 'loop': True, 'backForth': False}


def merlon():
    W, H = 14, 22
    im = Image.new('RGBA', (W, H))
    px = im.load()
    stone, light, dark, mortar, out, gold = hexc('#8c8a86'), hexc('#c8c4ba'), hexc('#5a5650'), hexc('#4a4640'), hexc('#26221e'), hexc('#ffd36b')
    for y in range(H):
        for x in range(W):
            crenel = y < 5 and 4 <= x <= 9
            if crenel:
                continue
            border = x in (0, W - 1) or y == H - 1 or y == 0 or (y < 5 and x in (3, 10)) or (y == 5 and 4 <= x <= 9)
            if border:
                px[x, y] = out
                continue
            row = (y - 1) // 4
            off = 3 if row % 2 else 0
            if (y - 1) % 4 == 3 or (x + off) % 6 == 0:
                px[x, y] = mortar
            elif x <= 2 or (y - 1) % 4 == 0:
                px[x, y] = light
            elif x >= W - 3:
                px[x, y] = dark
            else:
                px[x, y] = stone
    # Friso dourado (bastião da guilda)
    for x in range(1, W - 1):
        px[x, 13] = gold
    return im, {'fw': W, 'fh': H, 'ax': W // 2, 'ay': H - 1, 'n': 1, 'dirs': 1, 'ms': 1000, 'loop': False, 'backForth': False}


def shards():
    shapes = [[(1, 0), (2, 0), (0, 1), (1, 1), (2, 1), (3, 1), (1, 2), (2, 2), (1, 3)],
              [(0, 0), (1, 0), (1, 1), (2, 1), (2, 2), (3, 2), (3, 3)],
              [(2, 0), (1, 1), (2, 1), (0, 2), (1, 2), (2, 2), (3, 2), (0, 3)],
              [(0, 1), (1, 0), (1, 1), (2, 1), (3, 1), (2, 2), (1, 2)]]
    W = H = 5
    im = Image.new('RGBA', (W * len(shapes), H))
    px = im.load()
    for i, sh in enumerate(shapes):
        for k, (x, y) in enumerate(sh):
            px[i * W + x, y] = (255, 255, 255, 240) if k < 2 else (190, 230, 255, 210)
    return im, {'fw': W, 'fh': H, 'ax': 2, 'ay': 2, 'n': len(shapes), 'dirs': 1, 'ms': 1, 'loop': False, 'backForth': False}


def ground_spikes(spikes, pal, ring_every=7, lava=False, frames=5, W=26, H=40, ground=34):
    """Presas que brotam de um monte de terra rachada (5 quadros: rachadura, ponta, meio, passa um pouco, inteira).
    spikes: (x da base, x da ponta, y da ponta, largura na base); pal: contorno, sombra, base, luz."""
    out_c, shade, base, light = (hexc(c) for c in pal)
    dirt, dirt_d, crack = hexc('#6a5238'), hexc('#43331f'), hexc('#1e160e')
    glow, glow2 = hexc('#ff8a3d'), hexc('#ffd36b')
    rnd = random.Random(5)

    def spike(mask, bx, tipx, tipy, w0):
        cx = (bx + tipx) / 2 + (tipx - bx) * 0.6
        for i in range(140):
            t = i / 139
            x = (1 - t) ** 2 * bx + 2 * (1 - t) * t * cx + t * t * tipx
            y = (1 - t) ** 2 * ground + 2 * (1 - t) * t * ((ground + tipy) / 2) + t * t * tipy
            r = max(0.5, w0 * (1 - t) ** 0.8 / 2)
            for yy in range(int(y - r) - 1, int(y + r) + 2):
                for xx in range(int(x - r) - 1, int(x + r) + 2):
                    if (xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 <= r * r and 0 <= xx < W and 0 <= yy < H:
                        mask.add((xx, yy))

    full = set()
    for sp in spikes:
        spike(full, *sp)
    full = {(x, y) for x, y in full if y <= ground}
    # Rachaduras de lava (rocha): caminhos que sobem pela pedra
    cracks = set()
    if lava:
        for _ in range(4):
            x, y = rnd.choice(sorted(full))
            for _ in range(7):
                cracks.add((x, y))
                x += rnd.choice((-1, 0, 1))
                y += rnd.choice((-1, -1, 0))
    strip = Image.new('RGBA', (W * frames, H))
    for f, k in enumerate([0, 0.3, 0.65, 1.06, 1.0]):
        im = Image.new('RGBA', (W, H))
        px = im.load()
        shift = round((ground - 3) * (1 - k))
        vis = {(x, y + shift) for x, y in full if y + shift <= ground}
        for (x, y) in vis:
            left_out = (x - 1, y) not in vis
            right_out = (x + 1, y) not in vis
            c = shade if right_out else light if left_out else base
            if ring_every and (y - shift) % ring_every == 0 and not left_out and not right_out:
                c = shade
            if (x, y - shift) in cracks and not left_out and not right_out:
                c = glow2 if (x + y) % 3 == 0 else glow
            px[x, y] = c
        for (x, y) in vis:
            for dx, dy in ((1, 0), (-1, 0), (0, -1)):
                q = (x + dx, y + dy)
                if q not in vis and 0 <= q[0] < W and 0 <= q[1] <= ground and px[q][3] == 0:
                    px[q] = out_c
        rx = 6 + 5 * min(1, k + 0.4)
        for y in range(ground - 3, H):
            for x in range(W):
                d = ((x + 0.5 - W / 2) / rx) ** 2 + ((y + 0.5 - (ground + 1)) / 3.2) ** 2
                if d <= 1:
                    px[x, y] = dirt_d if d > 0.7 or y > ground + 1 else dirt
        for x in range(4, W - 3, 3):
            px[x, ground + 1] = glow if lava and x % 2 else crack
        if f in (1, 2):
            for (x, y) in ((5, ground - 8 - f * 3), (W - 5, ground - 6 - f * 4), (9, ground - 12 - f * 2)):
                if 0 <= y < H:
                    px[x, y] = glow if lava else dirt
                    px[x + 1, y] = dirt_d
        strip.alpha_composite(im, (f * W, 0))
    return strip, {'fw': W, 'fh': H, 'ax': W // 2, 'ay': ground + 1, 'n': frames, 'dirs': 1, 'ms': 300, 'loop': False, 'backForth': False}


def bone():
    """Três presas curvas de marfim (golpes do esqueleto)."""
    return ground_spikes([(13, 12, 3, 7), (8, 2, 14, 5), (18, 24, 16, 5)], ('#2b2420', '#b3a48a', '#e9e0cc', '#fffaf0'))


def rock():
    """Estalagmites de pedra grossas com rachaduras de lava (Colosso 503)."""
    return ground_spikes([(14, 15, 5, 13), (7, 3, 17, 9), (21, 25, 19, 8)], ('#1c1612', '#4a3c32', '#6e5e50', '#a08c78'),
                         ring_every=0, lava=True, W=30, H=40)



def thorn():
    """Espinhos de sangue (Ticket Esquecido: SLA estourado)."""
    return ground_spikes([(13, 13, 4, 6), (8, 4, 12, 5), (18, 22, 13, 5), (11, 9, 20, 4)], ('#1e0406', '#6a1420', '#a82a36', '#ff8a8a'), ring_every=0)


def fang():
    """Duas presas de cobra curvas, com veneno verde na ponta (Serpente do Loop)."""
    im, meta = ground_spikes([(8, 11, 6, 7), (18, 15, 6, 7)], ('#0c2a14', '#7fa88a', '#e4f2e6', '#ffffff'), ring_every=0)
    px = im.load()
    W = meta['fw']
    for f in range(meta['n']):
        if f >= 3:
            for (x, y) in ((11, 7), (11, 8), (15, 7), (15, 8), (15, 10)):
                px[f * W + x, y] = hexc('#5aff8a')
    return im, meta



def missile(length, head, fletch, shaft='#8a5a2b', thick=False, paper=False):
    """Flecha/virote em pixel, deitado apontando para a direita (âncora no meio)."""
    H = 7
    W = length
    im = Image.new('RGBA', (W, H))
    px = im.load()
    out = hexc('#1a120c')
    sh, sh_d = hexc(shaft), mix(hexc(shaft), hexc('#000000'), 0.35)
    st, st_l = hexc(head), mix(hexc(head), (255, 255, 255, 255), 0.55)
    fl, fl_d = hexc(fletch), mix(hexc(fletch), hexc('#000000'), 0.3)
    cy = 3
    # Haste (1 ou 2 px)
    for x in range(3, W - 4):
        px[x, cy] = sh
        if thick:
            px[x, cy + 1] = sh_d
    # Ponta de aço (triângulo)
    for i, x in enumerate(range(W - 5, W - 1)):
        h = 1 if i < 2 else 0
        for y in range(cy - h, cy + h + 1 + (1 if thick and i < 3 else 0)):
            px[x, y] = st_l if y < cy else st
    px[W - 1, cy] = st_l
    # Penas em V
    for i in range(4):
        px[i + 1, cy - 1 - (i % 2 == 0)] = fl
        px[i + 1, cy + 1 + (1 if thick else 0) + (i % 2 == 0)] = fl_d
        px[i + 1, cy - 1] = fl
        px[i + 1, cy + 1 + (1 if thick else 0)] = fl_d
    if paper:
        # Folha de papel presa na haste (a Impressora atira o que imprime)
        for y in range(0, 6):
            for x in range(W // 2 - 2, W // 2 + 2):
                px[x, y] = hexc('#f4f1e8') if (x + y) % 5 else hexc('#c9c3b2')
    # Contorno
    base = im.copy()
    bp = base.load()
    for y in range(H):
        for x in range(W):
            if bp[x, y][3]:
                continue
            if any(0 <= x + dx < W and 0 <= y + dy < H and bp[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = (out[0], out[1], out[2], 170)
    return im, {'fw': W, 'fh': H, 'ax': W // 2, 'ay': cy, 'n': 1, 'dirs': 1, 'ms': 1, 'loop': False, 'backForth': False}


PIECES = {
    'arrow_hero': lambda: missile(20, '#cfd6e0', '#9cc9ff'),
    'arrow_paper': lambda: missile(20, '#cfd6e0', '#f4f1e8', paper=True),
    'bolt_hero': lambda: missile(15, '#d8dee8', '#c6ff5e', shaft='#5a3a1e', thick=True),
    'bolt_red': lambda: missile(15, '#b8bcc8', '#d12b4a', shaft='#4a2a18', thick=True),
    'bolt_brass': lambda: missile(15, '#ffd36b', '#b066ff', shaft='#6a4a20', thick=True),
    'bone': bone,
    'rock_spike': rock,
    'thorn': thorn,
    'fang': fang,
    'dome_blue': lambda: dome('#0a2a5a', '#4aa8ff', '#d8f0ff'),
    'dome_gold': lambda: dome('#4a3000', '#ffc23a', '#fff6c8'),
    'dome_cyan': lambda: dome('#06343a', '#3fe0d0', '#dcfffb'),
    'dome_green': lambda: dome('#0a3a1c', '#4adf7e', '#e0ffe8'),
    'flame': flame,
    'pcb': pcb,
    'merlon': merlon,
    'shards': shards,
}


def main():
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, 'fx.json')
    manifest = json.load(open(path)) if os.path.exists(path) else {}
    for name, make in PIECES.items():
        im, meta = make()
        im.save(os.path.join(OUT, f'{name}.png'), optimize=True)
        manifest[name] = meta
    with open(path, 'w') as fh:
        json.dump(manifest, fh, indent=1)
    print('peças de escudo geradas:', len(PIECES))


main()
