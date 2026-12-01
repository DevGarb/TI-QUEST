"""
Monta o kit de interface em pixel art (molduras, botões, espaços de item, silhuetas e ícones do menu).

Uso:
  python3 -I tools/build_ui.py <ui_big_pieces.png> <pasta_icones_kyrise_32x32> <saida: src/assets/ui>

Fontes:
  Golden UI - Bigger Than Ever Edition (Michele "Buch" Bucelli) — CC-BY-SA 3.0
    https://opengameart.org/content/golden-ui-bigger-than-ever-edition   (arquivo ui_big_pieces.png)
  Kyrise's Free 16x16 RPG Icon Pack (Kyrise) — CC-BY 4.0
    https://opengameart.org/content/kyrises-free-16x16-rpg-icon-pack     (pasta icons/32x32)

As caixas abaixo são as coordenadas das peças em ui_big_pieces.png (x0, y0, x1, y1).
"""
import json
import os
import sys

from PIL import Image

SHEET, ICONS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
CREDITS = os.path.join(os.path.dirname(OUT.rstrip('/')), 'lpc', 'credits.json')
src = Image.open(SHEET).convert('RGBA')


def crop(box):
    return src.crop(box)


def row(*boxes):
    parts = [crop(b) for b in boxes]
    h = max(p.height for p in parts)
    out = Image.new('RGBA', (sum(p.width for p in parts), h))
    x = 0
    for p in parts:
        out.alpha_composite(p, (x, (h - p.height) // 2))
        x += p.width
    return out


def stack(*rows):
    w = max(r.width for r in rows)
    out = Image.new('RGBA', (w, sum(r.height for r in rows)))
    y = 0
    for r in rows:
        out.alpha_composite(r, (0, y))
        y += r.height
    return out


PIECES = {
    # Moldura de painel (9 partes): topo, meio e base da "small frame"
    'panel': lambda: stack(row((16, 40, 48, 72), (49, 40, 81, 72), (82, 40, 114, 72)),
                           row((478, 24, 510, 56), (511, 24, 543, 56), (544, 24, 576, 56)),
                           row((478, 80, 510, 112), (511, 80, 543, 112), (544, 80, 576, 112))),
    # Barra de título com parafusos (big frame top)
    'title': lambda: row((16, 184, 48, 248), (49, 184, 81, 248), (82, 184, 114, 248)),
    # Botões (normal, cursor em cima, pressionado)
    'btn': lambda: row((634, 24, 674, 50), (675, 25, 715, 49), (716, 24, 756, 50)),
    'btn_hover': lambda: row((633, 53, 674, 81), (675, 54, 715, 80), (716, 53, 757, 81)),
    'btn_down': lambda: row((634, 84, 674, 110), (675, 85, 715, 109), (716, 84, 756, 110)),
    # Botão quadrado pequeno (ícones do menu)
    'sq': lambda: crop((770, 25, 794, 49)),
    'sq_down': lambda: crop((770, 50, 794, 74)),
    # Espaço de item (normal e selecionado)
    'slot': lambda: crop((613, 286, 649, 326)),
    'slot_sel': lambda: crop((613, 372, 649, 412)),
    # Silhuetas dos espaços de equipamento vazios
    'sil_elmo': lambda: crop((210, 430, 238, 450)),
    'sil_armadura': lambda: crop((242, 429, 270, 450)),
    'sil_amuleto': lambda: crop((280, 429, 296, 452)),
    'sil_escudo': lambda: crop((308, 429, 332, 452)),
    'sil_arma': lambda: crop((212, 460, 236, 484)),
    'sil_anel': lambda: crop((311, 463, 329, 481)),
    'sil_botas': lambda: row((274, 463, 287, 480), (289, 463, 302, 480)),
}

# Ícones do menu (Kyrise 32x32)
MENU_ICONS = {
    'ficha': 'scroll_02a', 'missoes': 'scroll_01a', 'grimorio': 'spellbook_01a', 'atributos': 'gem_01a',
    'skills': 'crystal_01a', 'loja': 'potion_01a', 'ferreiro': 'ingot_01a', 'inventario': 'helmet_01a',
    'creditos': 'book_01a', 'trocar': 'key_01a', 'moeda': 'coin_01a', 'menu': 'shield_01a',
}


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, make in PIECES.items():
        make().save(os.path.join(OUT, f'{name}.png'), optimize=True)
    for name, icon in MENU_ICONS.items():
        path = os.path.join(ICONS, f'{icon}.png')
        if not os.path.exists(path):
            # Algumas categorias começam em _01b etc.: pega a primeira variante disponível
            options = sorted(f for f in os.listdir(ICONS) if f.startswith(icon.rsplit('_', 1)[0] + '_'))
            path = os.path.join(ICONS, options[0])
        Image.open(path).convert('RGBA').save(os.path.join(OUT, f'icon_{name}.png'), optimize=True)
    with open(CREDITS) as fh:
        credits = {c['file']: c for c in json.load(fh)}
    credits['ui/golden-ui'] = {'file': 'ui/golden-ui', 'authors': ['Michele "Buch" Bucelli'], 'licenses': ['CC-BY-SA 3.0'],
                               'urls': ['https://opengameart.org/content/golden-ui-bigger-than-ever-edition']}
    credits['ui/icons'] = {'file': 'ui/icons', 'authors': ['Kyrise'], 'licenses': ['CC-BY 4.0'],
                           'urls': ['https://opengameart.org/content/kyrises-free-16x16-rpg-icon-pack']}
    with open(CREDITS, 'w') as fh:
        json.dump(sorted(credits.values(), key=lambda c: c['file']), fh, ensure_ascii=False, indent=1)
    print('kit de interface gerado:', len(PIECES), 'peças +', len(MENU_ICONS), 'ícones')


main()
