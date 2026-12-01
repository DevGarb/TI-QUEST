"""
Monta os monstros e as invocações da arena como criaturas LPC animadas, adaptadas ao TI QUEST.

Uso:
  python3 -I tools/build_lpc_monsters.py <repo_lpc> <saida: src/assets/lpc/monsters>

<repo_lpc> é um clone (pode ser parcial) do Universal LPC Spritesheet Character Generator com
sheet_definitions/, palette_definitions/ e spritesheets/{body/bodies, body/tail, head/heads, legs/pants,
torso/armour, torso/clothes/robe, hat/cloth/hood}.

As criaturas humanoides do LPC (esqueleto, zumbi, goblin, orc, troll, minotauro, homem-javali, homem-lobo,
homem-lagarto, vampiro) têm o mesmo conjunto de animações dos heróis: andar, golpe, estocada, disparo,
conjurar e cair. Cada uma sai numa folha 832×1344 no layout do herói; a arma vem das camadas de
tools/build_lpc_weapons.py (desenhadas atrás e na frente do corpo, como no herói).

Gera <criatura>.png, monsters.json (arma e corpo de cada uma) e acrescenta os autores em credits.json.
"""
import json
import os
import sys

from PIL import Image

REPO, OUT = sys.argv[1], sys.argv[2]
SHEETS = os.path.join(REPO, 'spritesheets')
DEFS = os.path.join(REPO, 'sheet_definitions')
CREDITS = os.path.join(os.path.dirname(OUT.rstrip('/')), 'credits.json')
FRAME = 64
ANIMS = [('walk', 4, 9), ('spellcast', 4, 7), ('hurt', 1, 6), ('slash', 4, 6), ('thrust', 4, 8), ('shoot', 4, 13)]
COLS = max(c for _, _, c in ANIMS)
ROWS = sum(r for _, r, _ in ANIMS)

with open(os.path.join(REPO, 'palette_definitions/body/body_ulpc.json')) as f:
    BODY_PAL = json.load(f)
with open(os.path.join(REPO, 'palette_definitions/cloth/cloth_ulpc.json')) as f:
    CLOTH_PAL = json.load(f)


def pal(table, base, to):
    """Troca exata de cores de uma paleta LPC por outra (como o gerador faz)."""
    return ('map', {c.lower(): t for c, t in zip(table[base], table[to])})


def ramp(*colors):
    return ('ramp', list(colors))


def skin(base, to):
    return pal(BODY_PAL, base, to)


def cloth(to):
    return pal(CLOTH_PAL, 'white', to)


# Rampas (do escuro ao claro) para peças sem paleta (armaduras)
TEAL = ramp('#0b1f1c', '#145449', '#1f8f78', '#57c9a2', '#c9fff0')
MAGENTA = ramp('#1f0718', '#5c1250', '#a3268f', '#ff5ad1', '#ffd0f2')
GOLDBROWN = ramp('#1d120b', '#4a2c18', '#7a5226', '#c9a24a', '#ffe6a0')
TICKET = ramp('#1a0508', '#5c0f1c', '#a31f3a', '#d12b4a', '#ffd0d6')
PURPLE = ramp('#120d18', '#3a1648', '#6b2d8a', '#b066ff', '#ead6ff')
BLUE = ramp('#0d1a2e', '#16345c', '#2f6fb0', '#5ab0ff', '#e6eef8')
TONER = ramp('#050507', '#15151c', '#2a2a33', '#45454f', '#7d7d88')
BRASS = ramp('#1d1205', '#5c3d0f', '#a3772a', '#e0b04a', '#fff1b0')
STONE = ramp('#0e0e10', '#2a2a2f', '#4a4a52', '#75757e', '#a8a8b0')

# Camadas: (caminho, z, recolor). O arquivo é <caminho><animação>.png ou <caminho><animação>/<variante>.png.
CAPE = lambda color, z=(5, 85): [('cape/solid/bg/', z[0], cloth(color)), ('cape/solid/fg/', z[1], cloth(color))]
BRACERS = ('arms/bracers/male/', 70, ramp('#16171d', '#3a3f4b', '#6b7385', '#a5adbd', '#dfe6f0'))
PLATE_ARMS = ('arms/armour/plate/male/', 61, ramp('#16171d', '#3a3f4b', '#6b7385', '#a5adbd', '#dfe6f0'))
SHOULDERS = ('shoulders/legion/male/', 62, ramp('#16171d', '#3a3f4b', '#6b7385', '#a5adbd', '#dfe6f0'))

BODY = {'male': 'body/bodies/male/', 'female': 'body/bodies/female/', 'muscular': 'body/bodies/muscular/',
        'skeleton': 'body/bodies/skeleton/', 'zombie': 'body/bodies/zombie/'}
PANTS = {'male': 'legs/pants/male/', 'muscular': 'legs/pants/muscular/'}
LEATHER = {'male': 'torso/armour/leather/male/', 'female': 'torso/armour/leather/female/'}


def head(name, sex='adult'):
    return f'head/heads/{name}/{sex}/'


CREATURES = {
    # Monstros dos chamados (o tipo sai do assunto do chamado)
    'impressora': {'body': 'skeleton', 'layers': [(BODY['skeleton'], 10, cloth('white')), (head('skeleton'), 100, cloth('white')),
                   (LEATHER['male'], 60, ramp('#c9c3b2', '#e8e2d0', '#f4f1e8', '#ffffff', '#ffffff')), ('hat/cloth/hood/adult/', 130, TONER),
                   *CAPE('black')],
                   'weapon': ('arco_longo', 'comum'), 'variant': 'zombie'},
    'autenticacao': {'body': 'male', 'layers': [(BODY['male'], 10, skin('light', 'green')), (head('lizard', 'male'), 100, skin('green', 'green')),
                     ('body/tail/lizard/adult/bg/', 5, skin('light', 'green')), ('body/tail/lizard/adult/fg/', 85, skin('light', 'green')),
                     (PANTS['male'], 20, cloth('charcoal')), (LEATHER['male'], 60, TEAL), BRACERS, SHOULDERS], 'weapon': ('lanca', 'rara')},
    # Bug = inseto: goblin com asas de libélula
    'bug': {'body': 'male', 'layers': [(BODY['male'], 10, skin('light', 'bright_green')), (head('goblin'), 100, skin('green', 'bright_green')),
            ('body/wings/dragonfly/solid/bg/', 5, None), ('body/wings/dragonfly/solid/fg/', 105, None),
            (PANTS['male'], 20, cloth('black')), (LEATHER['male'], 60, MAGENTA)], 'variant': 'bright_green', 'weapon': ('espada_escudo', 'comum')},
    'latencia': {'body': 'female', 'layers': [(BODY['female'], 10, skin('light', 'blue')), (head('vampire'), 100, skin('light', 'blue')),
                 ('torso/clothes/robe/female/', 35, None), *CAPE('maroon')], 'robe': 'blue', 'weapon': ('cajado', 'rara'), 'ghost': True},
    # "Rato de almoxarifado" (e rato = mouse)
    'inventario': {'body': 'male', 'layers': [(BODY['male'], 10, None), (head('rat'), 100, None),
                   (PANTS['male'], 20, cloth('walnut')), (LEATHER['male'], 60, GOLDBROWN), BRACERS, *CAPE('brown')], 'weapon': ('martelo', 'comum')},
    'api503': {'body': 'muscular', 'layers': [(BODY['muscular'], 10, skin('light', 'fur_tan')), (head('minotaur', 'male'), 100, skin('fur_tan', 'fur_tan')),
               (PANTS['muscular'], 20, cloth('orange'))], 'weapon': ('maca_escudo', 'comum')},
    'esquecido': {'body': 'zombie', 'layers': [(BODY['zombie'], 10, None), (head('zombie'), 100, None), (LEATHER['male'], 60, TICKET), PLATE_ARMS, *CAPE('red')],
                  'variant': 'zombie', 'weapon': ('besta', 'comum')},
    # Monstros comuns da caça
    'pacote': {'body': 'male', 'layers': [(BODY['male'], 10, skin('light', 'green')), (head('orc', 'male'), 100, skin('green', 'green')),
               (PANTS['male'], 20, cloth('maroon')), (LEATHER['male'], 60, PURPLE)], 'weapon': ('maca_escudo', 'comum')},
    'cookie': {'body': 'male', 'layers': [(BODY['male'], 10, skin('light', 'amber')), (head('troll'), 100, skin('green', 'amber')),
               (PANTS['male'], 20, cloth('brown'))], 'weapon': ('martelo', 'comum')},
    'log': {'body': 'skeleton', 'layers': [(BODY['skeleton'], 10, cloth('green')), (head('skeleton'), 100, cloth('green'))], 'weapon': ('espada_escudo', 'comum')},
    # Spam Alado: goblin com asas de morcego
    'spam': {'body': 'male', 'layers': [(BODY['male'], 10, skin('light', 'lavender')), (head('goblin'), 100, skin('green', 'lavender')),
             ('body/wings/bat/lizard/adult/bg/', 5, skin('light', 'lavender')), ('body/wings/bat/lizard/adult/fg/', 105, skin('light', 'lavender')),
             (PANTS['male'], 20, cloth('red')), (LEATHER['male'], 60, TICKET)], 'weapon': ('lanca', 'comum')},
    # Driver Fantasma: esqueleto azulado e translúcido (instalado e esquecido)
    'driver': {'body': 'skeleton', 'layers': [(BODY['skeleton'], 10, cloth('sky')), (head('skeleton'), 100, cloth('sky'))],
               'weapon': ('espada_escudo', 'comum'), 'ghost': True},
    # Lacaios do monstro principal
    'lacaio': {'body': 'skeleton', 'layers': [(BODY['skeleton'], 10, cloth('gray')), (head('skeleton'), 100, cloth('gray'))], 'weapon': ('espada_escudo', 'comum')},
    # Invocações dos heróis
    'golem': {'body': 'muscular', 'layers': [(BODY['muscular'], 10, ('ramp', STONE[1])), (head('troll'), 100, ('ramp', STONE[1])),
              (PANTS['muscular'], 20, cloth('charcoal'))], 'weapon': ('martelo', 'rara'), 'cracks': True},
    'automato': {'body': 'skeleton', 'layers': [(BODY['skeleton'], 10, BRASS), (head('skeleton'), 100, BRASS)], 'weapon': ('besta', 'rara'), 'eyes': '#b066ff'},
    'espirito': {'body': 'male', 'layers': [(BODY['male'], 10, skin('light', 'fur_white')), (head('wolf', 'male'), 100, skin('fur_brown', 'fur_white'))],
                 'weapon': None, 'ghost': True},
}
DEFS_USED = ['body/body.json', 'body/special/body_skeleton.json', 'body/special/body_zombie.json', 'head/heads/undead/heads_skeleton.json',
             'head/heads/undead/heads_zombie.json', 'head/heads/undead/heads_vampire.json', 'head/heads/fantasy/heads_goblin.json',
             'head/heads/fantasy/heads_orc_male.json', 'head/heads/fantasy/heads_troll.json', 'head/heads/beast/heads_minotaur.json',
             'head/heads/beast/heads_boarman.json', 'head/heads/beast/heads_wolf_male.json', 'head/heads/reptile/heads_lizard_male.json',
             'body/lizard/tail_lizard.json', 'legs/pants/legs_pants.json', 'torso/armour/torso_armour_leather.json',
             'torso/shirts/torso_clothes_robe.json', 'headwear/coverings/hoods/hat_hood_cloth.json',
             'head/heads/farm/heads_rat.json', 'body/wings/dragonfly/wings_dragonfly.json', 'body/lizard/wings_lizard_bat.json',
             'torso/cape/cape_solid.json', 'arms/wrists/arms_bracers.json', 'arms/arms_armour.json', 'arms/shoulders/shoulders_legion.json']


def hex2rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def recolor(img, rc):
    if not rc:
        return img
    kind, data = rc
    px = img.load()
    if kind == 'map':
        table = {hex2rgb(k): hex2rgb(v) for k, v in data.items()}
        for y in range(img.height):
            for x in range(img.width):
                r, g, b, a = px[x, y]
                if a and (r, g, b) in table:
                    px[x, y] = (*table[(r, g, b)], a)
        return img
    cols = [hex2rgb(c) for c in data]
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            t = min(0.999, (0.299 * r + 0.587 * g + 0.114 * b) / 255 * 1.08) * (len(cols) - 1)
            i = int(t)
            k = t - i
            c0, c1 = cols[i], cols[i + 1]
            px[x, y] = (round(c0[0] + (c1[0] - c0[0]) * k), round(c0[1] + (c1[1] - c0[1]) * k), round(c0[2] + (c1[2] - c0[2]) * k), a)
    return img


def anim_file(path, anim, variant):
    for p in (f'{path}{anim}.png', f'{path}{anim}/{variant}.png' if variant else None):
        if p and os.path.exists(os.path.join(SHEETS, p)):
            return os.path.join(SHEETS, p)
    return None


def build(cid, cfg):
    layers = sorted(cfg['layers'], key=lambda l: l[1])
    sheet = Image.new('RGBA', (COLS * FRAME, ROWS * FRAME))
    missing = set()
    for path, _z, rc in layers:
        row0 = 0
        layer = Image.new('RGBA', sheet.size)
        variant = cfg.get('robe') if 'robe' in path else cfg.get('variant')
        for anim, rows, cols in ANIMS:
            f = anim_file(path, anim, variant)
            if f:
                img = Image.open(f).convert('RGBA').crop((0, 0, cols * FRAME, rows * FRAME))
                layer.alpha_composite(img, (0, row0 * FRAME))
            else:
                missing.add(f'{path}{anim}')
            row0 += rows
        sheet.alpha_composite(recolor(layer, rc))
    if cfg.get('cracks'):
        # Golem: rachaduras acesas em laranja (o "compilador" esquentando) nos tons médios da pedra
        px = sheet.load()
        for y in range(sheet.height):
            for x in range(sheet.width):
                r, g, b, a = px[x, y]
                if a and 60 < r < 90 and abs(r - g) < 8 and (x * 7 + y * 13) % 17 == 0:
                    px[x, y] = (255, 159, 67, a)
    if cfg.get('eyes'):
        # Autômato: órbitas acesas (pixels mais escuros da metade de cima da cabeça)
        px = sheet.load()
        col = hex2rgb(cfg['eyes'])
        for fy in range(0, sheet.height, FRAME):
            for y in range(fy + 20, fy + 30):
                for x in range(sheet.width):
                    r, g, b, a = px[x, y]
                    if a and r + g + b < 120 and r > 20:
                        px[x, y] = (*col, a)
    sheet.save(os.path.join(OUT, f'{cid}.png'), optimize=True)
    return missing


def main():
    os.makedirs(OUT, exist_ok=True)
    manifest = {}
    for cid, cfg in CREATURES.items():
        missing = build(cid, cfg)
        w = cfg.get('weapon')
        manifest[cid] = {
            'body': 'female' if cfg['body'] == 'female' else 'male',
            'weapon': {'id': w[0], 'rarity': w[1]} if w else None,
            'ghost': bool(cfg.get('ghost')),
            # Sem estocada/disparo no corpo (manto, musculoso): o ataque usa conjurar
            'noThrust': cfg['body'] == 'female',
        }
        important = [m for m in missing if not m.endswith('hurt') and not m.endswith(('spellcast',))]
        if important:
            print(f'aviso: {cid} sem {sorted(important)[:6]}')
    with open(os.path.join(OUT, 'monsters.json'), 'w') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    credits = {}
    for d in DEFS_USED:
        p = os.path.join(DEFS, d)
        if not os.path.exists(p):
            print('aviso: sem definição', d)
            continue
        with open(p) as f:
            for c in json.load(f).get('credits', []):
                credits[c['file']] = {k: c.get(k) for k in ('file', 'authors', 'licenses', 'urls')}
    with open(CREDITS) as f:
        old = {c['file']: c for c in json.load(f)}
    old.update(credits)
    with open(CREDITS, 'w') as f:
        json.dump(sorted(old.values(), key=lambda c: c['file']), f, ensure_ascii=False, indent=1)
    print('criaturas:', len(CREATURES), '· créditos:', len(credits))


main()
