"""
Prepara as camadas LPC usadas pela tela de criação de personagem.

Uso:
  python3 -I tools/build_lpc_layers.py <repo_lpc> <saida: src/assets/lpc>
  python3 -I tools/build_lpc_layers.py <repo_lpc> - --list   # arquivos a baixar (sparse checkout)

Para cada camada gera UMA folha 832×1344 no layout do jogo (quadros 64×64, 13 colunas × 21 linhas):
  linhas 0-3   andar (cima, esquerda, baixo, direita) · 9 quadros
  linhas 4-7   feitiço (mesma ordem) · 7 quadros
  linha 8      dano · 6 quadros
  linhas 9-12  golpe (slash) · 6 quadros
  linhas 13-16 estocada (thrust) · 8 quadros
  linhas 17-20 disparo (shoot) · 13 quadros
Camadas recoloríveis ficam na cor base da paleta; o jogo recolore no navegador.
Também gera manifest.json (camadas), palettes.json (cores) e credits.json (autores).
"""
import json
import os
import sys

from PIL import Image

REPO, OUT = sys.argv[1], sys.argv[2]
SHEETS = os.path.join(REPO, 'spritesheets')
FRAME = 64
ANIMS = [('walk', 4, 9), ('spellcast', 4, 7), ('hurt', 1, 6), ('slash', 4, 6), ('thrust', 4, 8), ('shoot', 4, 13)]
COLS = max(c for _, _, c in ANIMS)
ROWS = sum(r for _, r, _ in ANIMS)

# key: (definição, caminho, z, material | None, variantes | None)
L = {}
def add(key, defn, path, z, material=None, variants=None):
    L[key] = {'def': defn, 'path': path, 'z': z, 'material': material, 'variants': variants}

for b in ('male', 'female'):
    add(f'body_{b}', 'body/body.json', f'body/bodies/{b}/', 10, 'body')
    add(f'head_{b}', f'head/heads/human/heads_human_{b}.json', f'head/heads/human/{b}/', 100, 'body')
    thin = 'thin' if b == 'female' else 'male'
    add(f'tunic_{b}', 'torso/shirts/longsleeve/torso_clothes_longsleeve.json', f'torso/clothes/longsleeve/longsleeve/{b}/', 35, 'cloth')
    add(f'leather_{b}', 'torso/armour/torso_armour_leather.json', f'torso/armour/leather/{b}/', 60)
    add(f'pants_{b}', 'legs/pants/legs_pants.json', f'legs/pants/{thin}/', 20, 'cloth')
    add(f'shoes_{b}', 'feet/shoes/feet_shoes_basic.json', f'feet/shoes/basic/{thin}/', 15, 'cloth')
    add(f'boots_{b}', 'feet/boots/feet_boots_basic.json', f'feet/boots/basic/{thin}/', 25, 'cloth')
add('eyes', 'head/heads/human/heads_human_male.json', 'eyes/human/adult/default/', 105, variants=['brown', 'blue', 'green', 'gray'])
HAIR_GROUP = {'long': 'long', 'parted': 'short', 'plain': 'short', 'bob': 'bob', 'messy1': 'short', 'buzzcut': 'bald'}
for style, group in HAIR_GROUP.items():
    add(f'hair_{style}', f'hair/{group}/hair_{style}.json', f'hair/{style}/adult/', 120, 'hair')
add('beard', 'hair/beards/beards_beard.json', 'beards/beard/basic/', 110, 'hair')
add('robe_female', 'torso/shirts/torso_clothes_robe.json', 'torso/clothes/robe/female/', 35,
    variants=['purple', 'blue', 'red', 'forest_green', 'black', 'white'])
add('belt_robe_female', 'torso/waist/belt_robe.json', 'torso/waist/belt_robe/female/', 70, variants=['white'])
add('cape_bg', 'torso/cape/cape_solid.json', 'cape/solid/bg/', 5, 'cloth')
add('cape_fg', 'torso/cape/cape_solid.json', 'cape/solid/fg/', 85, 'cloth')
add('hat_wizard', 'headwear/hats/magic/hat_magic_wizard.json', 'hat/magic/wizard/base/adult/', 130,
    variants=['purple', 'blue', 'red', 'teal', 'black', 'forest'])
add('glasses', 'headwear/accessories/glasses/facial_glasses_round.json', 'facial/glasses/round/adult/', 115, variants=['black'])

PALETTES = {
    'body': ('light', ['light', 'amber', 'olive', 'taupe', 'bronze', 'brown', 'black']),
    'hair': ('orange', ['black', 'dark_brown', 'chestnut', 'light_brown', 'blonde', 'ginger', 'red', 'white', 'gray', 'platinum', 'purple', 'blue']),
    'cloth': ('white', None),
}

def files_for(key):
    l = L[key]
    for anim, _, _ in ANIMS:
        if l['variants']:
            for v in l['variants']:
                yield f"spritesheets/{l['path']}{anim}/{v}.png"
        else:
            yield f"spritesheets/{l['path']}{anim}.png"

def build_sheet(paths_by_anim):
    sheet = Image.new('RGBA', (COLS * FRAME, ROWS * FRAME))
    row0, missing = 0, []
    for anim, rows, cols in ANIMS:
        p = paths_by_anim[anim]
        if os.path.exists(p):
            img = Image.open(p).convert('RGBA').crop((0, 0, cols * FRAME, rows * FRAME))
            sheet.alpha_composite(img, (0, row0 * FRAME))
        else:
            missing.append(anim)
        row0 += rows
    return sheet, missing

def main():
    if len(sys.argv) > 3 and sys.argv[3] == '--list':
        for key in L:
            print('/sheet_definitions/' + L[key]['def'])
            for f in files_for(key):
                print('/' + f)
        return
    os.makedirs(OUT, exist_ok=True)
    manifest, credits, warnings = {}, {}, []
    for key, l in L.items():
        names = [(f'{key}__{v}', v) for v in l['variants']] if l['variants'] else [(key, None)]
        for fname, v in names:
            paths = {a: os.path.join(SHEETS, l['path'], f'{a}/{v}.png' if v else f'{a}.png') for a, _, _ in ANIMS}
            sheet, missing = build_sheet(paths)
            if missing:
                warnings.append(f'{fname}: sem {", ".join(missing)}')
            if sheet.getbbox() is None:
                warnings.append(f'{fname}: vazio, ignorado')
                continue
            sheet.save(os.path.join(OUT, f'{fname}.png'), optimize=True)
        manifest[key] = {'z': l['z'], 'material': l['material'], 'variants': l['variants']}
        with open(os.path.join(REPO, 'sheet_definitions', l['def'])) as f:
            d = json.load(f)
        for c in d.get('credits', []):
            cf = c['file'].rstrip('/')
            if l['path'].rstrip('/').startswith(cf) or cf.startswith(l['path'].rstrip('/')):
                credits[c['file']] = {k: c.get(k) for k in ('file', 'authors', 'licenses', 'urls')}
    palettes = {}
    for mat, (base, names) in PALETTES.items():
        with open(os.path.join(REPO, 'palette_definitions', mat, f'{mat}_ulpc.json')) as f:
            all_colors = json.load(f)
        keep = names or list(all_colors)
        palettes[mat] = {'base': base, 'colors': {n: all_colors[n] for n in [base, *keep] if n in all_colors}}
    for name, data in (('manifest', manifest), ('palettes', palettes), ('credits', sorted(credits.values(), key=lambda c: c['file']))):
        with open(os.path.join(OUT, f'{name}.json'), 'w') as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
    print('camadas:', len(manifest), '· créditos:', len(credits))
    for w in warnings:
        print('aviso:', w)

main()
