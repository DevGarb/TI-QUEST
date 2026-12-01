"""
Monta as poções e os frascos do Alquimista a partir do pacote "RPG potions 16x16" (OpenGameArt).

Fonte: https://opengameart.org/content/rpg-potions-16x16 (Bonsaiheldin; frascos transparentes com máscaras
de líquido por Borka223) — CC-BY-SA 3.0, créditos na tela Menu → Créditos.
Arquivo usado: potions_9.png (160×32: linha de cima = 10 frascos vazios; linha de baixo = máscara do líquido).

Uso:
  python3 -I tools/build_potions.py <potions_9.png> <saida: src/assets/items>

O líquido é pintado na máscara com sombra (fundo e lado direito) e brilho (alto à esquerda), depois o vidro
vai por cima. Gera:
  pocao_vida.png, pocao_mana.png, elixir.png        (16×16)
  frasco__<raridade>__<0..2>.png                     (16×16, espuma subindo; frasco de laboratório)
e acrescenta os autores em src/assets/lpc/credits.json.
"""
import colorsys
import json
import os
import sys

from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
CREDITS = os.path.join(os.path.dirname(OUT.rstrip('/')), 'lpc', 'credits.json')
S = 16

# Formato do frasco (coluna da folha) e cor do líquido de cada item
ITEMS = {
    'pocao_vida': (7, '#e8384f'),   # frasco redondo grande, vermelho
    'pocao_mana': (1, '#3f7bff'),   # garrafa alta, azul
    'elixir': (9, '#ffc22e'),       # frasco grande com faixa, âmbar (o "Elixir do Sysadmin")
}
FLASK = 2  # frasco de laboratório (Erlenmeyer): os dados do Alquimista
FLASK_COLORS = {'comum': '#3fd0c9', 'rara': '#5ab0ff', 'epica': '#c77dff'}


def hex2rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def shade(rgb, k):
    h, s, v = colorsys.rgb_to_hsv(*(c / 255 for c in rgb))
    v = max(0, min(1, v * k))
    s = max(0, min(1, s * (1.05 if k < 1 else 0.75)))
    return tuple(round(c * 255) for c in colorsys.hsv_to_rgb(h, s, v))


def potion(sheet, col, color, fizz=0):
    bottle = sheet.crop((col * S, 0, col * S + S, S))
    mask = sheet.crop((col * S, S, col * S + S, 2 * S))
    pts = [(x, y) for y in range(S) for x in range(S) if mask.getpixel((x, y))[3] > 0]
    out = Image.new('RGBA', (S, S))
    base = hex2rgb(color)
    if pts:
        x0 = min(p[0] for p in pts)
        x1 = max(p[0] for p in pts)
        y0 = min(p[1] for p in pts)
        y1 = max(p[1] for p in pts)
        for x, y in pts:
            k = 1.0
            if y == y1 or x == x1:
                k = 0.62  # sombra no fundo e na direita
            elif y >= y1 - 1 or x >= x1 - 1:
                k = 0.8
            if y == y0:
                k = 1.25  # superfície do líquido
            out.putpixel((x, y), (*shade(base, k), 255))
        # Brilho do vidro sobre o líquido e bolhas
        hx, hy = x0 + 1, y0 + 1
        if (hx, hy) in pts:
            out.putpixel((hx, hy), (255, 255, 255, 230))
        for bx, by in ((x0 + (x1 - x0) // 2, y1 - 2), (x0 + 2, y1 - 1)):
            if (bx, by) in pts:
                out.putpixel((bx, by), (*shade(base, 1.45), 255))
    out.alpha_composite(bottle)
    if fizz:
        # Espuma subindo do gargalo (o frasco "agitado" antes do arremesso)
        top = min(y for y in range(S) for x in range(S) if bottle.getpixel((x, y))[3] > 0)
        cx = 7
        for i in range(fizz * 2):
            y = top - 1 - i
            if y < 0:
                break
            x = cx + (1 if i % 2 else 0)
            out.putpixel((x, y), (*shade(base, 1.3), 255) if i % 2 == 0 else (255, 255, 255, 220))
    return out


def main():
    sheet = Image.open(SRC).convert('RGBA')
    os.makedirs(OUT, exist_ok=True)
    for name, (col, color) in ITEMS.items():
        potion(sheet, col, color).save(os.path.join(OUT, f'{name}.png'), optimize=True)
    for rarity, color in FLASK_COLORS.items():
        for f in range(3):
            potion(sheet, FLASK, color, fizz=f).save(os.path.join(OUT, f'frasco__{rarity}__{f}.png'), optimize=True)
    with open(CREDITS) as fh:
        credits = {c['file']: c for c in json.load(fh)}
    credits['items/potions'] = {
        'file': 'items/potions', 'authors': ['Bonsaiheldin', 'Borka223'], 'licenses': ['CC-BY-SA 3.0'],
        'urls': ['https://opengameart.org/content/rpg-potions-16x16'],
    }
    with open(CREDITS, 'w') as fh:
        json.dump(sorted(credits.values(), key=lambda c: c['file']), fh, ensure_ascii=False, indent=1)
    print('poções e frascos gerados')


main()
