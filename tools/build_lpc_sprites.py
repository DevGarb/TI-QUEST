"""
Monta as folhas de sprites dos personagens a partir das camadas do
Universal LPC Spritesheet Character Generator (arte livre com atribuição).

Uso:
  python3 -I tools/build_lpc_sprites.py <pasta_do_repo_lpc> <pasta_saida>

Saída por personagem: <id>.png com 9 linhas × 9 colunas de quadros 64×64
  linhas 0-3: andar (cima, esquerda, baixo, direita), 9 quadros
  linhas 4-7: lançar feitiço (cima, esquerda, baixo, direita), 7 quadros
  linha 8:    levar dano, 6 quadros
E um credits.json com autores, licenças e links de todas as camadas usadas.
"""
import json
import os
import sys

from PIL import Image

REPO, OUT = sys.argv[1], sys.argv[2]
SHEETS = os.path.join(REPO, 'spritesheets')
FRAME = 64
ANIMS = [('walk', 4, 9), ('spellcast', 4, 7), ('hurt', 1, 6)]

def palette(material, name, source='ulpc'):
    with open(os.path.join(REPO, 'palette_definitions', material, f'{material}_{source}.json')) as f:
        return json.load(f)[name]

BASES = {'body': ('body', 'light'), 'hair': ('hair', 'orange'), 'cloth': ('cloth', 'white')}

def hexrgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def recolor(img, material, target, base=None):
    bmat, bname = BASES[material]
    src = [hexrgb(c) for c in palette(bmat, base or bname)]
    dst = [hexrgb(c) for c in palette(bmat, target)]
    table = dict(zip(src, dst))
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in table:
                px[x, y] = (*table[(r, g, b)], a)
    return img

# Camada: (definição, caminho por tipo de corpo, zPos, cor)
# cor = ('recolor', material, alvo[, base]) | ('variant', nome) | None
def layer(defn, path, z, color=None):
    return {'def': defn, 'path': path, 'z': z, 'color': color}

def character(body, skin, eyes, parts):
    head = 'head/heads/human/female/' if body == 'female' else 'head/heads/human/male/'
    body_path = f'body/bodies/{body}/'
    return [
        layer('body/body.json', body_path, 10, ('recolor', 'body', skin)),
        layer(f'head/heads/human/heads_human_{body}.json', head, 100, ('recolor', 'body', skin)),
        layer(f'head/heads/human/heads_human_{body}.json', 'eyes/human/adult/default/', 105, ('variant', eyes)),
        *parts,
    ]

CHARS = {
    # Arcanista (Isabelle): manto e chapéu de mago roxos.
    'char_isabelle': character('female', 'light', 'brown', [
        layer('feet/shoes/feet_shoes_basic.json', 'feet/shoes/basic/thin/', 15, ('recolor', 'cloth', 'black')),
        layer('torso/shirts/torso_clothes_robe.json', 'torso/clothes/robe/female/', 35, ('variant', 'purple')),
        layer('torso/waist/belt_robe.json', 'torso/waist/belt_robe/female/', 70, ('variant', 'white')),
        layer('hair/long/hair_long.json', 'hair/long/adult/', 120, ('recolor', 'hair', 'dark_brown')),
        layer('headwear/hats/magic/hat_magic_wizard.json', 'hat/magic/wizard/base/adult/', 130, ('variant', 'purple')),
    ]),
    # Guardião/Paladino (Felipe): couro sobre camisa azul e capa azul.
    'char_felipe': character('male', 'olive', 'brown', [
        layer('torso/cape/cape_solid.json', 'cape/solid/bg/', 5, ('recolor', 'cloth', 'blue')),
        layer('feet/shoes/feet_shoes_basic.json', 'feet/shoes/basic/male/', 15, ('recolor', 'cloth', 'brown')),
        layer('legs/pants/legs_pants.json', 'legs/pants/male/', 20, ('recolor', 'cloth', 'charcoal')),
        layer('torso/shirts/longsleeve/torso_clothes_longsleeve.json', 'torso/clothes/longsleeve/longsleeve/male/', 35, ('recolor', 'cloth', 'navy')),
        layer('torso/armour/torso_armour_leather.json', 'torso/armour/leather/male/', 60, None),
        layer('torso/cape/cape_solid.json', 'cape/solid/fg/', 85, ('recolor', 'cloth', 'blue')),
        layer('hair/short/hair_parted.json', 'hair/parted/adult/', 120, ('recolor', 'hair', 'black')),
    ]),
    # Artífice/Engenheiro (Victor): camisa verde e óculos redondos.
    'char_victor': character('male', 'light', 'green', [
        layer('feet/shoes/feet_shoes_basic.json', 'feet/shoes/basic/male/', 15, ('recolor', 'cloth', 'black')),
        layer('legs/pants/legs_pants.json', 'legs/pants/male/', 20, ('recolor', 'cloth', 'walnut')),
        layer('torso/shirts/longsleeve/torso_clothes_longsleeve.json', 'torso/clothes/longsleeve/longsleeve/male/', 35, ('recolor', 'cloth', 'forest')),
        layer('hair/short/hair_plain.json', 'hair/plain/adult/', 120, ('recolor', 'hair', 'dark_brown')),
        layer('headwear/accessories/glasses/facial_glasses_round.json', 'facial/glasses/round/adult/', 115, ('variant', 'black')),
    ]),
    # Sábio (Danilo): barba, camisa de couro claro e capa dourada.
    'char_danilo': character('male', 'bronze', 'brown', [
        layer('torso/cape/cape_solid.json', 'cape/solid/bg/', 5, ('recolor', 'cloth', 'yellow')),
        layer('feet/boots/feet_boots_basic.json', 'feet/boots/basic/male/', 25, ('recolor', 'cloth', 'black')),
        layer('legs/pants/legs_pants.json', 'legs/pants/male/', 20, ('recolor', 'cloth', 'brown')),
        layer('torso/shirts/longsleeve/torso_clothes_longsleeve.json', 'torso/clothes/longsleeve/longsleeve/male/', 35, ('recolor', 'cloth', 'tan')),
        layer('torso/cape/cape_solid.json', 'cape/solid/fg/', 85, ('recolor', 'cloth', 'yellow')),
        layer('hair/beards/beards_beard.json', 'beards/beard/basic/', 110, ('recolor', 'hair', 'chestnut')),
        layer('hair/short/hair_parted.json', 'hair/parted/adult/', 120, ('recolor', 'hair', 'chestnut')),
    ]),
}

def layer_image(l, anim):
    kind = l['color'][0] if l['color'] else None
    if kind == 'variant':
        name = l['color'][1]
        for cand in (f"{anim}/{name}.png", f"{anim}/{name.replace(' ', '_')}.png"):
            p = os.path.join(SHEETS, l['path'], cand)
            if os.path.exists(p):
                return Image.open(p).convert('RGBA')
        return None
    p = os.path.join(SHEETS, l['path'], f'{anim}.png')
    if not os.path.exists(p):
        return None
    img = Image.open(p).convert('RGBA')
    if kind == 'recolor':
        recolor(img, l['color'][1], l['color'][2], *(l['color'][3:] or []))
    return img

def needed_files():
    """Lista de arquivos a baixar (para o sparse checkout)."""
    out = set()
    for layers in CHARS.values():
        for l in layers:
            out.add('/sheet_definitions/' + l['def'])
            for anim, _, _ in ANIMS:
                if l['color'] and l['color'][0] == 'variant':
                    out.add(f"/spritesheets/{l['path']}{anim}/{l['color'][1].replace(' ', '_')}.png")
                    out.add(f"/spritesheets/{l['path']}{anim}/{l['color'][1]}.png")
                else:
                    out.add(f"/spritesheets/{l['path']}{anim}.png")
    return sorted(out)

def build():
    os.makedirs(OUT, exist_ok=True)
    credits = {}
    missing = []
    for cid, layers in CHARS.items():
        sheet = Image.new('RGBA', (9 * FRAME, 9 * FRAME))
        row0 = 0
        for anim, rows, cols in ANIMS:
            canvas = Image.new('RGBA', (cols * FRAME, rows * FRAME))
            for l in sorted(layers, key=lambda l: l['z']):
                img = layer_image(l, anim)
                if img is None:
                    missing.append(f"{cid}: {l['path']} {anim}")
                    continue
                canvas.alpha_composite(img.crop((0, 0, cols * FRAME, rows * FRAME)))
            sheet.alpha_composite(canvas, (0, row0 * FRAME))
            row0 += rows
        sheet.save(os.path.join(OUT, f'{cid}.png'), optimize=True)
        for l in layers:
            with open(os.path.join(REPO, 'sheet_definitions', l['def'])) as f:
                d = json.load(f)
            for c in d.get('credits', []):
                if l['path'].startswith(c['file'].rstrip('/') + '/') or l['path'].rstrip('/') == c['file'].rstrip('/') or c['file'].rstrip('/').startswith(l['path'].rstrip('/')):
                    credits[c['file']] = {k: c.get(k) for k in ('file', 'authors', 'licenses', 'urls', 'notes')}
    with open(os.path.join(OUT, 'credits.json'), 'w') as f:
        json.dump(sorted(credits.values(), key=lambda c: c['file']), f, ensure_ascii=False, indent=1)
    print('ok', len(CHARS), 'personagens,', len(credits), 'créditos')
    if missing:
        print('faltando:', *missing, sep='\n  ')

if __name__ == '__main__':
    if len(sys.argv) > 3 and sys.argv[3] == '--list':
        print('\n'.join(needed_files()))
    else:
        build()
