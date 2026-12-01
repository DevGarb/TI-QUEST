"""
Prepara os equipamentos (elmo, armadura, luvas, botas, capa, amuleto, anel) como camadas LPC do herói, adaptadas ao TI QUEST.

Uso:
  python3 -I tools/build_lpc_gear.py <repo_lpc> <saida: src/assets/lpc>

<repo_lpc> é um clone (pode ser parcial) do Universal LPC Spritesheet Character Generator com
sheet_definitions/ e as pastas de spritesheets usadas abaixo (hat, torso/armour, torso/chainmail, neck,
facial/earrings, arms/hands/ring).

Cada peça vira uma folha 832×1344 no MESMO layout das camadas do herói (tools/build_lpc_layers.py), então
o jogo a monta junto com o corpo e ela aparece em todas as animações (andar, golpe, estocada, disparo…).
Adaptação: recolor por mapa de luz (rampa de cores da peça), brilhos viram "LED" nas peças raras e épicas,
pedras da coroa viram LEDs verdes e o Elmo-Headset ganha fones e microfone na posição da orelha de cada quadro.

Gera gear__<peça>__<corpo>.png e acrescenta os autores em credits.json.
"""
import colorsys
import json
import os
import sys

from PIL import Image

REPO, OUT = sys.argv[1], sys.argv[2]
SHEETS = os.path.join(REPO, 'spritesheets')
DEFS = os.path.join(REPO, 'sheet_definitions')
FRAME = 64
ANIMS = [('walk', 4, 9), ('spellcast', 4, 7), ('hurt', 1, 6), ('slash', 4, 6), ('thrust', 4, 8), ('shoot', 4, 13)]
COLS = max(c for _, _, c in ANIMS)
ROWS = sum(r for _, r, _ in ANIMS)

# Rampas (do escuro ao claro) usadas no recolor por mapa de luz
LEATHER = ['#1d120b', '#3d2716', '#5e3d22', '#7d5530', '#a07446']
CABLE = ['#0d1a2e', '#16345c', '#2f6fb0', '#5a9be0', '#e6eef8']
STEEL = ['#16171d', '#3a3f4b', '#6b7385', '#a5adbd', '#dfe6f0']
GRAPHITE = ['#120d18', '#2a2236', '#463a5c', '#6d5a8c', '#a48fc7']
BLUE_PLASTIC = ['#0d1a2e', '#1f4f8f', '#2f6fb0', '#5ab0ff', '#cfe6ff']
COPPER = ['#2a1206', '#6b3414', '#b87333', '#d98b4a', '#f6c08a']
SILVER = ['#1d2029', '#545c6e', '#9aa3b5', '#cfd6e2', '#ffffff']
GOLD = ['#2e1d05', '#7a5a10', '#c9a24a', '#ffd36b', '#fff1b0']
RED_LEATHER = ['#1e0806', '#4a1410', '#7a2a1c', '#a8482c', '#d8784a']
GREEN_CLOTH = ['#08140c', '#16301c', '#24482a', '#3a6a3c', '#6a9a5a']
WORN = ['#141210', '#2e2a24', '#4a4238', '#6e6252', '#9a8a72']
NAVY_GOLD = ['#0a0f24', '#16224a', '#24387a', '#3d5ab0', '#ffd36b']
ROYAL = ['#14081e', '#3a1450', '#5e2480', '#8a3ab0', '#ffd36b']

def S(path):
    return lambda body: path.format(s=body)

GEAR = {
    'capuz_plantao': {'def': 'headwear/coverings/hoods/hat_hood_cloth.json', 'path': S('hat/cloth/hood/adult/'), 'file': '{a}.png', 'ramp': LEATHER},
    'elmo_headset': {'def': 'headwear/helmets/helmets/hat_helmet_barbuta.json', 'path': S('hat/helmet/barbuta/{s}/'), 'file': '{a}.png', 'ramp': STEEL, 'led': '#5ab0ff', 'headset': True},
    'coroa_sysadmin': {'def': 'headwear/hats/formal/hat_formal_crown.json', 'path': S('hat/formal/crown/adult/'), 'file': '{a}/crown_gold.png', 'gems': '#5bff8f'},
    'gibao_cabo': {'def': 'torso/armour/torso_armour_leather.json', 'path': S('torso/armour/leather/{s}/'), 'file': '{a}.png', 'ramp': CABLE},
    'cota_rj45': {'def': 'torso/torso_chainmail.json', 'path': S('torso/chainmail/{s}/'), 'file': '{a}.png', 'ramp': STEEL, 'led': '#7ef0ff'},
    'couraca_rack': {'def': 'torso/armour/torso_armour_plate.json', 'path': S('torso/armour/plate/{s}/'), 'file': '{a}.png', 'ramp': GRAPHITE, 'led': '#e7c6ff'},
    'amuleto_pendrive': {'def': 'headwear/neck/charms/neck_charm_box.json', 'path': S('neck/charm/box/{s}/'), 'file': '{a}/silver.png', 'ramp': BLUE_PLASTIC},
    'talisma_cadeado': {'def': 'headwear/neck/charms/neck_charm_oval.json', 'path': S('neck/charm/oval/{s}/'), 'file': '{a}/bronze.png', 'led': '#5ab0ff'},
    'relicario_backup': {'def': 'headwear/neck/charms/neck_amulet_dangle.json', 'path': S('neck/amulet/dangle/{s}/'), 'file': '{a}/brass_purple.png'},
    'anel_cobre': {'def': 'arms/arms_hands_ring_stud.json', 'path': lambda b: f"arms/hands/ring/stud/{'thin' if b == 'female' else 'male'}/", 'file': '{a}.png', 'ramp': COPPER},
    'anel_token': {'def': 'arms/arms_hands_ring_stud.json', 'path': lambda b: f"arms/hands/ring/stud/{'thin' if b == 'female' else 'male'}/", 'file': '{a}.png', 'ramp': SILVER, 'led': '#5bff8f'},
    'sinete_root': {'def': 'arms/arms_hands_ring_stud.json', 'path': lambda b: f"arms/hands/ring/stud/{'thin' if b == 'female' else 'male'}/", 'file': '{a}.png', 'ramp': GOLD, 'led': '#c77dff'},
}
THIN_ = lambda path: (lambda b: path.format(s='thin' if b == 'female' else 'male'))
CAPE = lambda kind, side: (lambda b: f'cape/{kind}/{side}/')
GEAR.update({
    'elmo_nasal': {'def': 'headwear/helmets/helmets/hat_helmet_nasal.json', 'path': S('hat/helmet/nasal/adult/'), 'file': '{a}.png', 'ramp': STEEL},
    'elmo_deploy_sexta': {'def': 'headwear/helmets/helmets/hat_helmet_horned.json', 'path': S('hat/helmet/horned/adult/'), 'file': '{a}.png', 'ramp': STEEL, 'led': '#ff6a3d'},
    'grande_elmo_datacenter': {'def': 'headwear/helmets/helmets/hat_helmet_greathelm.json', 'path': S('hat/helmet/greathelm/{s}/'), 'file': '{a}.png', 'ramp': STEEL, 'led': '#7ef0ff'},
    'brigantina_patch': {'def': 'torso/armour/torso_armour_leather.json', 'path': S('torso/armour/leather/{s}/'), 'file': '{a}.png', 'ramp': RED_LEATHER},
    'loriga_legiao': {'def': 'torso/armour/torso_armour_legion.json', 'path': S('torso/armour/legion/{s}/'), 'file': '{a}.png', 'ramp': SILVER, 'led': '#7ef0ff'},
    'luvas_antiestaticas': {'def': 'arms/arms_gloves.json', 'path': THIN_('arms/hands/gloves/{s}/'), 'file': '{a}.png', 'ramp': BLUE_PLASTIC},
    'bracadeiras_velcro': {'def': 'arms/wrists/arms_bracers.json', 'path': THIN_('arms/bracers/{s}/'), 'file': '{a}.png', 'ramp': LEATHER},
    'manoplas_overclock': {'def': 'arms/arms_armour.json', 'path': THIN_('arms/armour/plate/{s}/'), 'file': '{a}.png', 'ramp': STEEL, 'led': '#ff8a3d'},
    'sandalias_homeoffice': {'def': 'feet/feet_sandals.json', 'path': THIN_('feet/sandals/{s}/'), 'file': '{a}.png', 'ramp': LEATHER},
    'botas_campo': {'def': 'feet/boots/feet_boots_basic.json', 'path': THIN_('feet/boots/basic/{s}/'), 'file': '{a}.png', 'ramp': LEATHER},
    'botas_cano_alto': {'def': 'feet/boots/feet_boots_rim.json', 'path': THIN_('feet/boots/rimmed/{s}/'), 'file': '{a}.png', 'ramp': CABLE},
    'grevas_rack': {'def': 'feet/feet_armour.json', 'path': THIN_('feet/armour/plate/{s}/'), 'file': '{a}.png', 'ramp': GRAPHITE, 'led': '#e7c6ff'},
    'capa_plantao': {'def': 'torso/cape/cape_solid.json', 'path': CAPE('solid', 'fg'), 'bg': CAPE('solid', 'bg'), 'file': '{a}.png', 'ramp': GREEN_CLOTH},
    'capa_legado': {'def': 'torso/cape/cape_tattered.json', 'path': CAPE('tattered', 'fg'), 'bg': CAPE('tattered', 'bg'), 'file': '{a}.png', 'ramp': WORN},
    'manto_mudancas': {'def': 'torso/cape/cape_solid.json', 'path': CAPE('solid', 'fg'), 'bg': CAPE('solid', 'bg'), 'file': '{a}.png', 'ramp': NAVY_GOLD[:4] + ['#5a7ad0']},
    'manto_cio': {'def': 'torso/cape/cape_solid.json', 'path': CAPE('solid', 'fg'), 'bg': CAPE('solid', 'bg'), 'file': '{a}.png', 'ramp': ROYAL},
    'cruz_ping': {'def': 'headwear/neck/charms/neck_amulet_cross.json', 'path': S('neck/amulet/cross/{s}/'), 'file': '{a}/brass_blue.png'},
    'estrela_uptime': {'def': 'headwear/neck/charms/neck_amulet_star.json', 'path': S('neck/amulet/star/{s}/'), 'file': '{a}/brass_yellow.png'},
    'amuleto_crawler': {'def': 'headwear/neck/charms/neck_amulet_spider.json', 'path': S('neck/amulet/spider/{s}/'), 'file': '{a}/bronze_green.png'},
    'anel_fibra': {'def': 'arms/arms_hands_ring_stud.json', 'path': lambda b: f"arms/hands/ring/stud/{'thin' if b == 'female' else 'male'}/", 'file': '{a}.png', 'ramp': SILVER, 'led': '#ff8a3d'},
})
EARS = 'facial/earrings/stud/{s}/{a}.png'
HEADSET = (42, 42, 51)


def hex2rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def recolor(img, cfg):
    ramp = [hex2rgb(c) for c in cfg['ramp']] if 'ramp' in cfg else None
    led = hex2rgb(cfg['led']) if 'led' in cfg else None
    gems = hex2rgb(cfg['gems']) if 'gems' in cfg else None
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
            if gems and s > 0.35 and not (0.08 < h < 0.18):
                px[x, y] = (*gems, a)
                continue
            if led and lum > 0.86:
                px[x, y] = (*led, a)
                continue
            if ramp:
                t = min(0.999, lum * 1.08) * (len(ramp) - 1)
                i = int(t)
                k = t - i
                c0, c1 = ramp[i], ramp[i + 1]
                px[x, y] = (round(c0[0] + (c1[0] - c0[0]) * k), round(c0[1] + (c1[1] - c0[1]) * k), round(c0[2] + (c1[2] - c0[2]) * k), a)
    return img


def crown_leds(img, color):
    """Bolinhas no topo das pontas da coroa viram LEDs de status (pixels claros das 2 linhas mais altas de cada quadro)."""
    px = img.load()
    for fy in range(0, img.height, 64):
        for fx in range(0, img.width, 64):
            rows = [y for y in range(fy, fy + 64) if any(px[x, y][3] > 0 for x in range(fx, fx + 64))]
            for y in rows[:3]:
                for x in range(fx, fx + 64):
                    r, g, b, a = px[x, y]
                    if a > 0 and (r + g + b) / 3 > 90:
                        px[x, y] = (*color, a)
    return img


def headset(sheet_img, body):
    """Fones nas orelhas (posição do brinco LPC em cada quadro) e microfone saindo para a boca."""
    out = sheet_img
    row0 = 0
    for anim, rows, cols in ANIMS:
        p = os.path.join(SHEETS, EARS.format(s=body, a=anim))
        if os.path.exists(p):
            ears = Image.open(p).convert('RGBA')
            for r in range(rows):
                direction = r if rows == 4 else 2  # 0 cima, 1 esquerda, 2 baixo, 3 direita
                for c in range(cols):
                    pts = [(x, y) for y in range(64) for x in range(64)
                           if c * 64 + x < ears.width and r * 64 + y < ears.height and ears.getpixel((c * 64 + x, r * 64 + y))[3] > 0]
                    if not pts or direction == 0:
                        continue
                    # Agrupa os pontos por orelha (esquerda/direita da tela)
                    groups = {}
                    for x, y in pts:
                        groups.setdefault(x // 32 if direction == 2 else 0, []).append((x, y))
                    ox, oy = c * 64, (row0 + r) * 64
                    for gi, g in groups.items():
                        cx = round(sum(p[0] for p in g) / len(g))
                        cy = round(sum(p[1] for p in g) / len(g))
                        for yy in range(cy - 3, cy + 3):
                            for xx in range(cx - 2, cx + 2):
                                edge = yy in (cy - 3, cy + 2) or xx in (cx - 2, cx + 1)
                                out.putpixel((ox + xx, oy + yy), (22, 13, 28, 255) if edge else (*HEADSET, 255))
                        out.putpixel((ox + cx - 1, oy + cy - 1), (90, 176, 255, 255))
                        # Microfone: de lado vai para a frente do rosto; de frente sai da orelha esquerda da tela
                        if direction in (1, 3) or (direction == 2 and gi == 0):
                            dx = -1 if direction == 1 else 1
                            for i in range(1, 6):
                                mx = cx + dx * i if direction != 2 else cx + i
                                my = cy + 2 + i // 2
                                out.putpixel((ox + mx, oy + my), (22, 13, 28, 255))
                            tip = (cx + dx * 6, cy + 5) if direction != 2 else (cx + 6, cy + 5)
                            out.putpixel((ox + tip[0], oy + tip[1]), (209, 43, 74, 255))
        row0 += rows
    return out


ICON_DIR = os.path.join(OUT, 'icons')
# Região do quadro (de frente, andando, quadro 0) que vira o ícone de cada espaço; None = só a peça.
HEAD_SLOTS = {'capuz_plantao', 'elmo_headset', 'coroa_sysadmin', 'elmo_nasal', 'elmo_deploy_sexta', 'grande_elmo_datacenter'}
RINGS = {'anel_cobre', 'anel_token', 'sinete_root', 'anel_fibra'}
# Capas: ícone de costas (onde a capa aparece); botas de lado; luvas de frente, só uma mão de perto
BACK_VIEW = {'capa_plantao', 'capa_legado', 'manto_mudancas', 'manto_cio'}
SIDE_VIEW = {'botas_campo', 'botas_cano_alto', 'grevas_rack'}
HAND_VIEW = {'luvas_antiestaticas', 'bracadeiras_velcro', 'manoplas_overclock'}


def square(img, pad=1):
    bb = img.getbbox()
    img = img.crop(bb)
    side = max(img.width, img.height) + pad * 2
    out = Image.new('RGBA', (side, side))
    out.alpha_composite(img, ((side - img.width) // 2, (side - img.height) // 2))
    return out


def icon(gid, sheet):
    """Ícone igual à peça vestida: o quadro de frente (andar, quadro 0) recortado."""
    y0 = 2 * FRAME  # linha "baixo" da animação de andar
    if gid in BACK_VIEW:
        return square(sheet.crop((0, 0, FRAME, FRAME)))
    if gid in SIDE_VIEW:
        return square(sheet.crop((0, 3 * FRAME, FRAME, 4 * FRAME)))
    piece = sheet.crop((0, y0, FRAME, y0 + FRAME))
    if gid in HAND_VIEW:
        return square(piece.crop((0, 0, FRAME // 2, FRAME)))
    if gid in HEAD_SLOTS:
        # Elmo, capuz e coroa sobre uma cabeça (sem ela, o rosto do elmo fica vazio)
        head = Image.open(os.path.join(SHEETS, 'head/heads/human/male/walk.png')).convert('RGBA').crop((0, y0, FRAME, y0 + FRAME))
        bb = piece.getbbox()
        both = Image.new('RGBA', (FRAME, FRAME))
        both.alpha_composite(head)
        both.alpha_composite(piece)
        return square(both.crop((bb[0] - 1, bb[1] - 1, bb[2] + 1, max(bb[3], 40) + 1)))
    if gid in RINGS:
        # A mão com o anel, de perto
        body = Image.open(os.path.join(SHEETS, 'body/bodies/male/walk.png')).convert('RGBA').crop((0, y0, FRAME, y0 + FRAME))
        bb = piece.getbbox()
        cx, cy = (bb[0] + bb[2]) // 2, (bb[1] + bb[3]) // 2
        both = Image.new('RGBA', (FRAME, FRAME))
        both.alpha_composite(body)
        both.alpha_composite(piece)
        return both.crop((cx - 7, cy - 15, cx + 9, cy + 3))
    return square(piece)


def piece_sheet(path_fn, file, body):
    sheet = Image.new('RGBA', (COLS * FRAME, ROWS * FRAME))
    row0, missing = 0, []
    for anim, rows, cols in ANIMS:
        p = os.path.join(SHEETS, path_fn(body) + file.format(a=anim))
        if os.path.exists(p):
            img = Image.open(p).convert('RGBA').crop((0, 0, cols * FRAME, rows * FRAME))
            sheet.alpha_composite(img, (0, row0 * FRAME))
        else:
            missing.append(anim)
        row0 += rows
    return sheet, missing


# Peças extras que completam o conjunto: (caminho, arquivo, rampa, led, por baixo da peça principal?, definição)
THIN = lambda path: (lambda b: path.format(s='thin' if b == 'female' else 'male'))
EXTRAS = {
    # Gibão: braçadeiras de couro
    'gibao_cabo': [(THIN('arms/bracers/{s}/'), '{a}.png', LEATHER, None, False, 'arms/wrists/arms_bracers.json')],
    # Cota RJ45: manoplas e braçadeiras de aço com LED
    'cota_rj45': [(THIN('arms/hands/gloves/{s}/'), '{a}.png', STEEL, None, False, 'arms/arms_gloves.json'),
                  (THIN('arms/bracers/{s}/'), '{a}.png', STEEL, None, False, 'arms/wrists/arms_bracers.json')],
    # Couraça do Rack: armadura completa (braços, ombreiras, grevas e botas de placa) em grafite com LED lilás
    'couraca_rack': [(THIN('legs/armour/plate/{s}/'), '{a}.png', GRAPHITE, '#e7c6ff', True, 'legs/legs_armour.json'),
                     (THIN('feet/armour/plate/{s}/'), '{a}.png', GRAPHITE, None, True, 'feet/feet_armour.json'),
                     (THIN('arms/armour/plate/{s}/'), '{a}.png', GRAPHITE, '#e7c6ff', False, 'arms/arms_armour.json'),
                     (S('shoulders/legion/{s}/'), '{a}.png', GRAPHITE, '#e7c6ff', False, 'arms/shoulders/shoulders_legion.json')],
    # Mantos: barra dourada bordada por cima da capa
    'manto_mudancas': [(lambda b: 'cape/trim/', '{a}.png', GOLD, None, False, 'torso/cape/cape_trim.json')],
    'manto_cio': [(lambda b: 'cape/trim/', '{a}.png', GOLD, '#fff1b0', False, 'torso/cape/cape_trim.json')],
    # Elmo-Headset: crista de LED azul em cima do elmo
    'elmo_headset': [(S('hat/accessory/crest/adult/'), '{a}.png', BLUE_PLASTIC, '#bff8ff', False, 'headwear/helmets/accessories/hat_accessory_crest.json')],
}


def main():
    credits = {}
    os.makedirs(ICON_DIR, exist_ok=True)
    for gid, cfg in GEAR.items():
        for body in ('male', 'female'):
            sheet = Image.new('RGBA', (COLS * FRAME, ROWS * FRAME))
            row0, missing = 0, []
            for anim, rows, cols in ANIMS:
                p = os.path.join(SHEETS, cfg['path'](body) + cfg['file'].format(a=anim))
                if os.path.exists(p):
                    img = Image.open(p).convert('RGBA').crop((0, 0, cols * FRAME, rows * FRAME))
                    sheet.alpha_composite(img, (0, row0 * FRAME))
                else:
                    missing.append(anim)
                row0 += rows
            sheet = recolor(sheet, cfg)
            # Conjunto completo: peças extras por baixo ou por cima da principal, cada uma com a própria cor
            for path_fn, file, ramp_, led, under, _d in EXTRAS.get(gid, []):
                extra, _m = piece_sheet(path_fn, file, body)
                extra = recolor(extra, {'ramp': ramp_, **({'led': led} if led else {})})
                if under:
                    extra.alpha_composite(sheet)
                    sheet = extra
                else:
                    sheet.alpha_composite(extra)
            if cfg.get('gems'):
                sheet = crown_leds(sheet, hex2rgb(cfg['gems']))
            if cfg.get('headset'):
                sheet = headset(sheet, body)
            sheet.save(os.path.join(OUT, f'gear__{gid}__{body}.png'), optimize=True)
            if cfg.get('bg'):
                # Parte de trás da capa (fica atrás do corpo)
                back, _m = piece_sheet(cfg['bg'], cfg['file'], body)
                recolor(back, cfg).save(os.path.join(OUT, f'gear__{gid}__bg__{body}.png'), optimize=True)
            if body == 'male':
                icon(gid, sheet).save(os.path.join(ICON_DIR, f'gear__{gid}.png'), optimize=True)
            if missing:
                print(f'aviso: {gid}/{body} sem {", ".join(missing)}')
        defs = [cfg['def']] + (['headwear/accessories/earrings/facial_earrings_stud.json'] if cfg.get('headset') else []) + [e[5] for e in EXTRAS.get(gid, [])]
        for d in defs:
            with open(os.path.join(DEFS, d)) as f:
                for c in json.load(f).get('credits', []):
                    credits[c['file']] = {k: c.get(k) for k in ('file', 'authors', 'licenses', 'urls')}
    path = os.path.join(OUT, 'credits.json')
    with open(path) as f:
        old = {c['file']: c for c in json.load(f)}
    old.update(credits)
    with open(path, 'w') as f:
        json.dump(sorted(old.values(), key=lambda c: c['file']), f, ensure_ascii=False, indent=1)
    print('peças:', len(GEAR), '· créditos novos:', len(credits))


main()
