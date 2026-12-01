"""
Efeitos de poderes e de ataques de chefes em pixel art, a partir dos efeitos do jogo Flare.

Uso:
  python3 -I tools/build_flare_fx.py <flare-game/mods/fantasycore> <saida: src/assets/fx>

Fonte: Flare (flareteam/flare-game), arte CC-BY-SA 3.0 — Clint Bellanger e equipe de arte do Flare.
  https://github.com/flareteam/flare-game

Os efeitos do Flare são renders 3D em alta resolução. Aqui cada animação é:
  1. montada numa tira de quadros com a âncora comum (tools/flare_anim.py);
  2. recolorida quando precisa (osso, gelo, energia da cor do poder...);
  3. reduzida para a densidade de pixels do LPC (32 px por casa da arena) e "pixelizada":
     poucas cores e transparência em degraus, para casar com os sprites dos heróis.
Saída: <nome>.png (uma linha por direção) e fx.json (tamanho do quadro, âncora, quadros, duração).
"""
import colorsys
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from flare_anim import parse, strip  # noqa: E402

SRC, OUT = sys.argv[1], sys.argv[2]
CREDITS = os.path.join(os.path.dirname(OUT.rstrip('/')), 'lpc', 'credits.json')


def lum_tint(im, dark, mid, light, gain=1.0):
    """Pinta pela luminosidade: sombra -> dark, meio -> mid, brilho -> light (mantém a transparência).
    gain clareia origens escuras (a névoa do Flare é quase preta)."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            v = min(1.0, (0.3 * r + 0.59 * g + 0.11 * b) / 255 * gain)
            if v < 0.5:
                k = v / 0.5
                c = [dark[i] + (mid[i] - dark[i]) * k for i in range(3)]
            else:
                k = (v - 0.5) / 0.5
                c = [mid[i] + (light[i] - mid[i]) * k for i in range(3)]
            px[x, y] = (int(c[0]), int(c[1]), int(c[2]), a)
    return im


def hue_shift(im, deg, sat=1.0):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            r2, g2, b2 = colorsys.hsv_to_rgb((h + deg / 360) % 1, min(1, s * sat), v)
            px[x, y] = (int(r2 * 255), int(g2 * 255), int(b2 * 255), a)
    return im


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def tint(dark, mid, light, gain=1.0):
    return lambda im: lum_tint(im, hexc(dark), hexc(mid), hexc(light), gain)


def pixelize(im, scale, colors=28):
    w, h = max(1, round(im.width * scale)), max(1, round(im.height * scale))
    small = im.resize((w, h), Image.BOX)
    # Transparência em degraus (borda de pixel art), sem fiapos quase invisíveis
    r, g, b, a = small.split()
    a = a.point(lambda v: 0 if v < 28 else 255 if v > 200 else (v // 56) * 56 + 40)
    rgb = Image.merge('RGB', (r, g, b)).quantize(colors=colors, method=Image.Quantize.FASTOCTREE).convert('RGB')
    out = rgb.convert('RGBA')
    out.putalpha(a)
    return out


# nome: (animação do Flare, seção, escala, recolor, direções, cores)
# Escala ~0,5 = densidade do LPC (o Flare usa 64 px por casa; a arena usa 32).
FX = {
    # Armadilha de Breakpoint: abre ao cair no chão e fecha quando acaba
    'trap_open': ('bear_trap', 'power', 0.42, None, 1, 32),
    'trap_close': ('bear_trap_trigger', 'power', 0.42, None, 1, 32),
    # Cristais de gelo (Espectro da Latência, Timeout)
    'ice': ('freeze', 'power', 0.32, None, 1, 24),
    # Abrolhos/pregos espalhados (Mímico do Almoxarifado)
    'caltrops': ('caltrops', 'power', 0.34, None, 1, 16),
    # Terremoto (Merge Sísmico, golpes no chão)
    'quake': ('quake', 'power', 0.42, None, 1, 28),
    # Círculos de runas (zonas): verde, roxo e dourado
    'runes_purple': ('runes', 'power', 0.5, lambda im: hue_shift(im, 175), 1, 20),
    'runes_gold': ('runes', 'power', 0.5, lambda im: hue_shift(im, -45), 1, 20),
    'runes_teal': ('runes', 'power', 0.5, lambda im: hue_shift(im, 70), 1, 20),
    'triangles': ('runes_blue', 'power', 0.5, None, 1, 16),
    # Névoas (Consulta Lenta, névoa da latência, alucinação)
    'mist_green': ('dark_mist', 'power', 0.3, tint('#1c3a10', '#7cc63a', '#e6ffb0', 5), 1, 24),
    'mist_cyan': ('dark_mist', 'power', 0.3, tint('#123444', '#5cc4e0', '#e8fdff', 5), 1, 24),
    'mist_purple': ('dark_mist', 'power', 0.3, tint('#2a1444', '#9a62e0', '#f4e6ff', 5), 1, 24),
    'mist_red': ('dark_mist', 'power', 0.3, tint('#2a0608', '#a8243a', '#ffb0b8', 5), 1, 24),
    # Raio que cai do céu e faísca elétrica
    'thunder': ('thunderstrike', 'power', 0.26, None, 1, 24),
    'thunder_gold': ('thunderstrike', 'power', 0.26, tint('#2a1a00', '#ffcf3a', '#fffbe0'), 1, 24),
    'thunder_purple': ('thunderstrike', 'power', 0.26, tint('#1a0628', '#b066ff', '#f6e8ff'), 1, 24),
    'thunder_green': ('thunderstrike', 'power', 0.26, tint('#06200f', '#56e08a', '#eafff0'), 1, 24),
    'spark': ('lightning', 'power', 0.4, None, 1, 24),
    'spark_magenta': ('lightning', 'power', 0.4, tint('#24021a', '#ff5ad1', '#ffe8f8'), 1, 24),
    # Onda de energia (nova) em cinza, pintada na cor do poder na hora; e a versão de fogo
    'blast': ('blast', 'power', 0.24, None, 1, 28),
    'wave': ('blast', 'power', 0.24, tint('#000000', '#9a9a9a', '#ffffff'), 1, 16),
    # Cura, brilhos e escudo
    'heal': ('heal', 'power', 0.34, None, 1, 20),
    'heal_gold': ('heal', 'power', 0.34, tint('#2a1a00', '#ffd36b', '#fffbe0'), 1, 20),
    'sparkle': ('sparkle', 'power', 0.34, None, 1, 8),
    'shield_blue': ('shield', 'power', 0.3, tint('#0a2a5a', '#4aa8ff', '#e6f6ff', 1.6), 1, 16),
    'shield_gold': ('shield_orange', 'power', 0.3, tint('#4a2a00', '#ffc23a', '#fffbe0', 1.6), 1, 16),
    # Golpe em arco (poderes em cone e garras dos chefes), 8 direções, cinza para pintar
    'cleave': ('cleave', 'power', 0.4, None, 8, 12),
    # Flechas caindo e cravadas (Chuva de Flechas)
    'arrow_fall': ('arrows', 'power', 0.42, None, 8, 16),
    'arrow_stuck': ('arrow_stuck', 'power', 0.42, None, 8, 16),
    # Orbe de plasma (Feitiço do Fluxo)
    'orb': ('plasmaball', 'power', 0.28, None, 1, 24),
}


def build(name, spec):
    anim, section, scale, recolor, dirs, colors = spec
    a = parse(os.path.join(SRC, 'animations', 'powers', f'{anim}.txt'))
    sheet = Image.open(os.path.join(SRC, a['image'])).convert('RGBA')
    sec = a['sections'][section]
    r = strip(sheet, sec, tuple(range(dirs)))
    if not r:
        raise SystemExit(f'{name}: sem quadros')
    big, fw, fh, left, top = r
    n = sec['frames']
    if recolor:
        big = recolor(big)
    out = pixelize(big, scale, colors)
    sfw, sfh = out.width // n, out.height // dirs
    out.save(os.path.join(OUT, f'{name}.png'), optimize=True)
    return {'fw': sfw, 'fh': sfh, 'ax': round(left * scale), 'ay': round(top * scale), 'n': n, 'dirs': dirs,
            'ms': sec['duration'], 'loop': sec['type'] in ('looped', 'back_forth'), 'backForth': sec['type'] == 'back_forth'}


def main():
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, 'fx.json')
    # Mantém as peças de outros geradores (tools/build_shield_fx.py)
    manifest = json.load(open(path)) if os.path.exists(path) else {}
    manifest.update({name: build(name, spec) for name, spec in FX.items()})
    with open(path, 'w') as fh:
        json.dump(manifest, fh, indent=1)
    with open(CREDITS) as fh:
        credits = {c['file']: c for c in json.load(fh)}
    credits['fx/flare'] = {'file': 'fx/flare', 'authors': ['Clint Bellanger', 'Equipe de arte do Flare (flare-game)'], 'licenses': ['CC-BY-SA 3.0'],
                           'urls': ['https://github.com/flareteam/flare-game', 'https://flarerpg.org']}
    with open(CREDITS, 'w') as fh:
        json.dump(sorted(credits.values(), key=lambda c: c['file']), fh, ensure_ascii=False, indent=1)
    print('efeitos gerados:', len(manifest))


main()
