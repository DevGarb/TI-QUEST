"""
Prepara as armas e escudos LPC usados na arena, já adaptados ao TI QUEST.

Uso:
  python3 -I tools/build_lpc_weapons.py <repo_lpc> <saida: src/assets/lpc/weapons>

<repo_lpc> é um clone (pode ser parcial) do Universal LPC Spritesheet Character Generator com:
  sheet_definitions/  spritesheets/weapon  spritesheets/shield  spritesheets/tools/hammer
  spritesheets/arms/hands/ring

Por que LPC: cada arma LPC é desenhada quadro a quadro sobre o corpo, então fica sempre NA MÃO do herói
(a arma desenhada por código e girada ficava "solta"). Cada camada sai em duas partes: `bg` (atrás do corpo)
e `fg` (na frente), por animação, em quadros quadrados de 64, 128 ou 192 px com o corpo de 64 px no centro.

Adaptação ao jogo (pegada TI): raridade Comum/Rara/Épica pela variante de metal do LPC e, nas raras e
épicas, os brilhos do metal viram "LED" (azul na Rara, lilás na Épica). Peças sem variantes (maça,
martelo, besta, escudos) são recoloridas aqui.

Gera:
  <arma>__<raridade>__<camada>__<animação>[__<corpo>].png
  weapons.json  (tamanho do quadro e camadas de cada animação, posição da mão por quadro)
  e acrescenta os autores em src/assets/lpc/credits.json (tela Menu → Créditos).
"""
import colorsys
import json
import os
import sys

from PIL import Image

REPO, OUT = sys.argv[1], sys.argv[2]
SHEETS = os.path.join(REPO, 'spritesheets')
DEFS = os.path.join(REPO, 'sheet_definitions')
CREDITS = os.path.join(os.path.dirname(OUT.rstrip('/')), 'credits.json')
RARITIES = ['comum', 'rara', 'epica']
FRAMES = {'walk': 9, 'spellcast': 7, 'slash': 6, 'thrust': 8, 'shoot': 13}

# Peça: (camada, animação, tamanho do quadro, caminho com {v} = variante e {s} = corpo)
WEAPONS = {
    'espada_escudo': {
        'defs': ['weapons/sword/weapon_sword_arming.json'],
        'variants': {'comum': 'iron', 'rara': 'silver', 'epica': 'gold'},
        'parts': [
            ('bg', 'walk', 64, 'weapon/sword/arming/universal/bg/walk/{v}.png'),
            ('fg', 'walk', 64, 'weapon/sword/arming/universal/fg/walk/{v}.png'),
            ('bg', 'slash', 128, 'weapon/sword/arming/attack_slash/bg/{v}.png'),
            ('fg', 'slash', 128, 'weapon/sword/arming/attack_slash/fg/{v}.png'),
        ],
        'tiers': {
            # Rara: espada longa · Épica: espada de luz (lâmina acesa, o "LED" da TI)
            'rara': {'variant': 'longsword', 'defs': ['weapons/sword/weapon_sword_longsword.json'], 'parts': [
                ('bg', 'walk', 64, 'weapon/sword/longsword/universal_behind/walk/{v}.png'),
                ('fg', 'walk', 64, 'weapon/sword/longsword/walk/{v}.png'),
                ('bg', 'slash', 192, 'weapon/sword/longsword/attack_slash/behind/{v}.png'),
                ('fg', 'slash', 192, 'weapon/sword/longsword/attack_slash/{v}.png'),
            ]},
            'epica': {'variant': 'blue', 'defs': ['weapons/sword/weapon_sword_glowsword.json'], 'parts': [
                ('bg', 'walk', 64, 'weapon/sword/glowsword/universal_behind/walk/{v}.png'),
                ('fg', 'walk', 64, 'weapon/sword/glowsword/walk/{v}.png'),
                ('bg', 'slash', 192, 'weapon/sword/glowsword/attack_slash/behind/{v}.png'),
                ('fg', 'slash', 192, 'weapon/sword/glowsword/attack_slash/{v}.png'),
            ]},
        },
    },
    'maca_escudo': {
        'defs': ['weapons/blunt/weapon_blunt_mace.json'],
        'parts': [
            ('bg', 'walk', 64, 'weapon/blunt/mace/universal_behind/walk/mace.png'),
            ('fg', 'walk', 64, 'weapon/blunt/mace/walk/mace.png'),
            ('bg', 'slash', 192, 'weapon/blunt/mace/attack_slash/behind/mace.png'),
            ('fg', 'slash', 192, 'weapon/blunt/mace/attack_slash/mace.png'),
        ],
        'tiers': {
            # Rara e Épica: mangual (a Épica com o metal lilás de LED)
            **{r: {'variant': 'flail', 'recolor': True, 'defs': ['weapons/blunt/weapon_blunt_flail.json'], 'parts': [
                ('bg', 'walk', 64, 'weapon/blunt/flail/behind/walk/{v}.png'),
                ('fg', 'walk', 64, 'weapon/blunt/flail/walk/{v}.png'),
                ('bg', 'slash', 192, 'weapon/blunt/flail/attack_slash/behind/{v}.png'),
                ('fg', 'slash', 192, 'weapon/blunt/flail/attack_slash/{v}.png'),
            ]} for r in ('rara', 'epica')},
        },
    },
    'martelo': {
        'defs': ['tools/tool_hammer.json'],
        'parts': [
            ('fg', 'walk', 64, 'tools/hammer/{s}/walk.png'),
            ('bg', 'slash', 128, 'tools/hammer/bg.png'),
            ('fg', 'slash', 128, 'tools/hammer/fg.png'),
        ],
        'bodies': {'male': 'male', 'female': 'thin'},
    },
    'lanca': {
        'defs': ['weapons/polearm/weapon_polearm_spear.json'],
        'variants': {'comum': 'iron', 'rara': 'silver', 'epica': 'gold'},
        'parts': [
            ('bg', 'walk', 64, 'weapon/polearm/spear/background/walk/{v}.png'),
            ('fg', 'walk', 64, 'weapon/polearm/spear/foreground/walk/{v}.png'),
            ('bg', 'thrust', 64, 'weapon/polearm/spear/background/thrust/{v}.png'),
            ('fg', 'thrust', 64, 'weapon/polearm/spear/foreground/thrust/{v}.png'),
        ],
        'tiers': {
            # Rara: lança longa de prata · Épica: lança-dragão dourada
            'rara': {'variant': 'silver', 'defs': ['weapons/polearm/weapon_polearm_longspear.json'], 'parts': [
                ('bg', 'walk', 128, 'weapon/polearm/longspear/background/walk/{v}.png'),
                ('fg', 'walk', 128, 'weapon/polearm/longspear/foreground/walk/{v}.png'),
                ('bg', 'thrust', 192, 'weapon/polearm/longspear/background/thrust/{v}.png'),
                ('fg', 'thrust', 192, 'weapon/polearm/longspear/foreground/thrust/{v}.png'),
            ]},
            'epica': {'variant': 'gold', 'defs': ['weapons/polearm/weapon_polearm_dragonspear.json'], 'parts': [
                ('bg', 'walk', 128, 'weapon/polearm/dragonspear/background/walk/{v}.png'),
                ('fg', 'walk', 128, 'weapon/polearm/dragonspear/foreground/walk/{v}.png'),
                ('bg', 'thrust', 192, 'weapon/polearm/dragonspear/background/thrust/{v}.png'),
                ('fg', 'thrust', 192, 'weapon/polearm/dragonspear/foreground/thrust/{v}.png'),
            ]},
        },
    },
    'besta': {
        'defs': ['weapons/ranged/weapon_ranged_crossbow.json'],
        'parts': [
            ('bg', 'walk', 64, 'weapon/ranged/crossbow/background/walk/crossbow.png'),
            ('fg', 'walk', 64, 'weapon/ranged/crossbow/foreground/walk/crossbow.png'),
            ('bg', 'thrust', 64, 'weapon/ranged/crossbow/background/thrust/crossbow.png'),
            ('fg', 'thrust', 64, 'weapon/ranged/crossbow/foreground/thrust/crossbow.png'),
        ],
    },
    'arco_longo': {
        'defs': ['weapons/ranged/bow/weapon_ranged_bow_normal.json', 'weapons/ranged/bow/weapon_ranged_bow_arrow.json'],
        'variants': {'comum': 'medium', 'rara': 'steel', 'epica': 'gold'},
        'parts': [
            ('bg', 'walk', 128, 'weapon/ranged/bow/normal/walk/background/{v}.png'),
            ('fg', 'walk', 128, 'weapon/ranged/bow/normal/walk/foreground/{v}.png'),
            ('bg', 'shoot', 64, 'weapon/ranged/bow/normal/universal/background/shoot/{v}.png'),
            ('fg', 'shoot', 64, 'weapon/ranged/bow/normal/universal/foreground/shoot/{v}.png'),
            ('fg', 'shoot', 64, 'weapon/ranged/bow/arrow/shoot/arrow.png'),
        ],
        'tiers': {
            # Rara: arco recurvo de aço · Épica: arco grande dourado
            **{r: {'variant': v, 'defs': [d, 'weapons/ranged/bow/weapon_ranged_bow_arrow.json'], 'parts': [
                ('bg', 'walk', 128, f'weapon/ranged/bow/{m}/walk/background/{{v}}.png'),
                ('fg', 'walk', 128, f'weapon/ranged/bow/{m}/walk/foreground/{{v}}.png'),
                ('bg', 'shoot', 64, f'weapon/ranged/bow/{m}/universal/background/shoot/{{v}}.png'),
                ('fg', 'shoot', 64, f'weapon/ranged/bow/{m}/universal/foreground/shoot/{{v}}.png'),
                ('fg', 'shoot', 64, 'weapon/ranged/bow/arrow/shoot/arrow.png'),
            ]} for r, m, v, d in (('rara', 'recurve', 'steel', 'weapons/ranged/bow/weapon_ranged_bow_recurve.json'),
                                  ('epica', 'great', 'gold', 'weapons/ranged/bow/weapon_ranged_bow_great.json'))},
        },
    },
    'cajado': {
        # Cajado diamante com o cristal encaixado (no LPC o cristal é um enfeite do cajado)
        'defs': ['weapons/magic/weapon_magic_diamond.json', 'weapons/magic/weapon_magic_crystal.json', 'weapons/magic/weapon_magic_simple.json'],
        'variants': {'comum': ('bronze', 'orange'), 'rara': ('silver', 'blue'), 'epica': ('gold', 'purple')},
        'parts': [
            ('bg', 'walk', 64, 'weapon/magic/diamond/universal/background/walk/{v}.png'),
            ('fg', 'walk', 64, 'weapon/magic/diamond/universal/foreground/walk/{v}.png'),
            ('bg', 'thrust', 192, 'weapon/magic/diamond/thrust/background/{v}.png'),
            ('fg', 'thrust', 192, 'weapon/magic/diamond/thrust/foreground/{v}.png'),
            ('bg', 'walk', 64, 'weapon/magic/crystal/universal/background/walk/{v2}.png'),
            ('fg', 'walk', 64, 'weapon/magic/crystal/universal/foreground/walk/{v2}.png'),
            ('bg', 'thrust', 192, 'weapon/magic/crystal/thrust/background/{v2}.png'),
            ('fg', 'thrust', 192, 'weapon/magic/crystal/thrust/foreground/{v2}.png'),
            # Conjurar (e atacar de manto, que não tem estocada no LPC): cajado simples
            ('bg', 'spellcast', 64, 'weapon/magic/simple/background/spellcast/simple.png'),
            ('fg', 'spellcast', 64, 'weapon/magic/simple/foreground/spellcast/simple.png'),
        ],
    },
    'cajado_nodoso': {
        'defs': ['weapons/magic/weapon_magic_gnarled.json', 'weapons/magic/weapon_magic_simple.json'],
        'variants': {'comum': 'medium', 'rara': 'dark', 'epica': 'gold'},
        'parts': [
            ('bg', 'walk', 64, 'weapon/magic/gnarled/universal/background/walk/{v}.png'),
            ('fg', 'walk', 64, 'weapon/magic/gnarled/universal/foreground/walk/{v}.png'),
            ('bg', 'thrust', 192, 'weapon/magic/gnarled/thrust/background/{v}.png'),
            ('fg', 'thrust', 192, 'weapon/magic/gnarled/thrust/foreground/{v}.png'),
            ('bg', 'spellcast', 64, 'weapon/magic/simple/background/spellcast/simple.png'),
            ('fg', 'spellcast', 64, 'weapon/magic/simple/foreground/spellcast/simple.png'),
        ],
        'wood': '#4e6b2f',
    },
    'escudo_firewall': {
        'defs': ['weapons/shields/shield_kite.json'],
        'parts': [
            ('fg', 'walk', 64, 'shield/kite/{s}/walk/kite_red_gray.png'),
            ('fg', 'slash', 64, 'shield/kite/{s}/slash/kite_red_gray.png'),
            ('fg', 'thrust', 64, 'shield/kite/{s}/thrust/kite_red_gray.png'),
        ],
        'bodies': {'male': 'male', 'female': 'female'},
    },
    'escudo_suporte': {
        'defs': ['weapons/shields/shield_round.json'],
        'parts': [
            ('fg', 'walk', 64, 'shield/round/walk/silver.png'),
            ('fg', 'slash', 64, 'shield/round/slash/silver.png'),
            ('fg', 'thrust', 64, 'shield/round/thrust/silver.png'),
        ],
    },
}

# Ícone de cada arma (Ferreiro, criação, HUD): o quadro em que a arma aparece inteira e sem rastro.
ICONS = {
    'espada_escudo': ('walk', 0, 1), 'maca_escudo': ('walk', 0, 0), 'martelo': ('walk', 1, 0), 'lanca': ('walk', 0, 0),
    'besta': ('thrust', 1, 3), 'arco_longo': ('shoot', 3, 3), 'cajado': ('thrust', 0, 4), 'cajado_nodoso': ('thrust', 0, 4),
}
ICON_DIR = os.path.join(os.path.dirname(OUT.rstrip('/')), 'icons')


def square(img, pad=1):
    """Recorta o que tem desenho e centraliza num quadrado com uma margem."""
    bb = img.getbbox()
    img = img.crop(bb)
    side = max(img.width, img.height) + pad * 2
    out = Image.new('RGBA', (side, side))
    out.alpha_composite(img, ((side - img.width) // 2, (side - img.height) // 2))
    return out


def make_icons(wid):
    if wid not in ICONS:
        return
    anim, row, col = ICONS[wid]
    for rarity in RARITIES:
        info = WEAPON_ANIMS[wid][rarity][anim]
        fs = info['fs']
        cell = Image.new('RGBA', (fs, fs))
        for layer in ('bg', 'fg'):
            if layer not in info['layers']:
                continue
            name = f'{wid}__{rarity}__{layer}__{anim}' + ('__male' if info['bodies'] else '')
            img = Image.open(os.path.join(OUT, f'{name}.png')).convert('RGBA')
            cell.alpha_composite(img.crop((col * fs, row * fs, col * fs + fs, row * fs + fs)))
        square(cell).save(os.path.join(ICON_DIR, f'weapon__{wid}__{rarity}.png'), optimize=True)


WEAPON_ANIMS = {}

LED = {'rara': (126, 240, 255), 'epica': (240, 198, 255)}
TINT = {'rara': (0.58, 0.35), 'epica': (0.78, 0.45)}  # matiz e saturação do metal recolorido


def adapt(img, rarity, recolor_metal, wood=None):
    """Brilho do metal vira LED nas raras/épicas; peças sem variantes também têm o metal tingido."""
    if rarity == 'comum' and not wood:
        return img
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if wood and 0.04 < h < 0.12 and s > 0.3:
                # Madeira do cajado simples puxada para o tom do cajado nodoso
                wr, wg, wb = (int(wood[i:i + 2], 16) for i in (1, 3, 5))
                k = v / 0.7
                px[x, y] = (min(255, int(wr * k)), min(255, int(wg * k)), min(255, int(wb * k)), a)
                continue
            if rarity == 'comum':
                continue
            metal = s < 0.22
            if metal and v > 0.86:
                px[x, y] = (*LED[rarity], a)
            elif metal and recolor_metal:
                th, ts = TINT[rarity]
                nr, ng, nb = colorsys.hsv_to_rgb(th, ts, v)
                px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    return img


def ring_hands():
    """Posição da mão (centro do anel LPC) em cada quadro: [animação][direção][quadro] = [x, y] ou null."""
    out = {}
    for body, folder in (('male', 'male'), ('female', 'thin')):
        out[body] = {}
        for anim, n in FRAMES.items():
            p = os.path.join(SHEETS, f'arms/hands/ring/stud/{folder}/{anim}.png')
            img = Image.open(p).convert('RGBA')
            rows = []
            for r in range(4):
                row = []
                for c in range(n):
                    pts = [(x, y) for y in range(64) for x in range(64) if c * 64 + x < img.width and img.getpixel((c * 64 + x, r * 64 + y))[3] > 0]
                    row.append([round(sum(p[0] for p in pts) / len(pts), 1), round(sum(p[1] for p in pts) / len(pts), 1)] if pts else None)
                rows.append(row)
            out[body][anim] = rows
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    manifest = {'weapons': {}, 'hands': ring_hands()}
    credits = {}
    for wid, cfg in WEAPONS.items():
        bodies = cfg.get('bodies')
        by_rarity = {}
        for rarity in RARITIES:
            # Raridade com modelo próprio (ex.: espada longa na Rara, espada de luz na Épica)
            tier = cfg.get('tiers', {}).get(rarity)
            anims = by_rarity.setdefault(rarity, {})
            v = tier['variant'] if tier else cfg.get('variants', {}).get(rarity)
            v, v2 = v if isinstance(v, tuple) else (v, None)
            written = set()
            for layer, anim, fs, tpl in (tier['parts'] if tier else cfg['parts']):
                sexed = bool(bodies) and '{s}' in tpl
                for body, folder in (bodies if sexed else {None: None}).items():
                    src = os.path.join(SHEETS, tpl.format(v=v, v2=v2, s=folder))
                    if not os.path.exists(src):
                        continue  # alguns modelos não têm a camada de trás em todas as animações
                    img = Image.open(src).convert('RGBA')
                    w = FRAMES[anim] * fs
                    img = img.crop((0, 0, w, 4 * fs))
                    img = adapt(img, rarity, recolor_metal=('variants' not in cfg and not (tier and tier.get('variant'))) or bool(tier and tier.get('recolor')),
                                wood=cfg.get('wood') if 'simple' in tpl else None)
                    name = f'{wid}__{rarity}__{layer}__{anim}' + (f'__{body}' if body else '')
                    dst = os.path.join(OUT, f'{name}.png')
                    # Várias peças na mesma camada (flecha no arco, cristal no cajado) se empilham.
                    if dst in written:
                        base = Image.open(dst).convert('RGBA')
                        base.alpha_composite(img)
                        img = base
                    img.save(dst, optimize=True)
                    written.add(dst)
                    a = anims.setdefault(anim, {'fs': fs, 'layers': [], 'bodies': sexed})
                    if layer not in a['layers']:
                        a['layers'].append(layer)
        manifest['weapons'][wid] = {'anims': by_rarity['comum'], 'byRarity': by_rarity}
        WEAPON_ANIMS[wid] = by_rarity
        os.makedirs(ICON_DIR, exist_ok=True)
        make_icons(wid)
        for d in cfg['defs'] + [d for t in cfg.get('tiers', {}).values() for d in t.get('defs', [])]:
            with open(os.path.join(DEFS, d)) as f:
                for c in json.load(f).get('credits', []):
                    credits[c['file']] = {k: c.get(k) for k in ('file', 'authors', 'licenses', 'urls')}
    with open(os.path.join(OUT, 'weapons.json'), 'w') as f:
        json.dump(manifest, f, ensure_ascii=False, separators=(',', ':'))
    # Créditos: junta com os das camadas do herói (sem duplicar)
    with open(CREDITS) as f:
        old = {c['file']: c for c in json.load(f)}
    old.update(credits)
    with open(CREDITS, 'w') as f:
        json.dump(sorted(old.values(), key=lambda c: c['file']), f, ensure_ascii=False, indent=1)
    print('armas:', len(manifest['weapons']), '· créditos novos:', len(credits))


main()
