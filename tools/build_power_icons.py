"""
Ícones das 40 habilidades em pixel art (no lugar dos ícones de traço fino), recortados do próprio efeito que a
habilidade solta na arena: a Armadilha de Breakpoint é a armadilha de urso, o Bastião é a ameia, a Placa-Mãe é a
placa de circuito, o Golem é o golem... Onde o efeito não diz nada sozinho, usa um ícone do pacote da Kyrise.

Uso:
  python3 -I tools/build_power_icons.py <pasta_icones_kyrise_32x32> <saida: src/assets/ui/powers>

Lê src/assets/fx (efeitos), src/assets/lpc (ícones de armas, criaturas) e src/assets/items (frascos).
Cada ícone: 32×32, a arte encaixada com 1 px de folga, sem suavização, contorno escuro para ler sobre a madeira.
"""
import json
import os
import sys

from PIL import Image

KYRISE, OUT = sys.argv[1], sys.argv[2]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets')
FX = json.load(open(os.path.join(ROOT, 'fx', 'fx.json')))
MON = json.load(open(os.path.join(ROOT, 'lpc', 'monsters', 'monsters.json')))
SIZE = 32


def fx(name, frame=None, row=0):
    m = FX[name]
    im = Image.open(os.path.join(ROOT, 'fx', f'{name}.png')).convert('RGBA')
    f = m['n'] - 1 if frame is None else frame
    return im.crop((f * m['fw'], row * m['fh'], (f + 1) * m['fw'], (row + 1) * m['fh']))


def bolt(name):
    """Raio caindo: só a parte de baixo (impacto e o começo do raio), que lê em 32 px."""
    im = fx(name, 0)
    bb = im.getbbox()
    h = bb[3] - bb[1]
    return im.crop((bb[0], bb[1] + int(h * 0.55), bb[2], bb[3]))


def tint(im, color, k=0.6):
    """Pinta por cima mantendo um pouco da luz original (como o jogo faz)."""
    c = tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = (int(r + (c[0] - r) * k), int(g + (c[1] - g) * k), int(b + (c[2] - b) * k), a)
    return im


def kyrise(name):
    path = os.path.join(KYRISE, f'{name}.png')
    if not os.path.exists(path):
        opts = sorted(f for f in os.listdir(KYRISE) if f.startswith(name.rsplit('_', 1)[0] + '_'))
        path = os.path.join(KYRISE, opts[0])
    return Image.open(path).convert('RGBA')


def lpc_icon(name):
    return Image.open(os.path.join(ROOT, 'lpc', 'icons', f'{name}.png')).convert('RGBA')


def creature(cid):
    """Quadro de frente (andando, quadro 0) da criatura LPC."""
    info = MON[cid]
    im = Image.open(os.path.join(ROOT, 'lpc', 'monsters', f'{cid}.png')).convert('RGBA')
    lay = info.get('layout')
    if lay:
        cw, ch = lay['cw'], lay['ch']
        return im.crop((0, (lay['rows']['walk'] + 2) * ch, cw, (lay['rows']['walk'] + 3) * ch))
    return im.crop((0, 2 * 64, 64, 3 * 64))


def rotate(im, deg):
    return im.rotate(deg, resample=Image.NEAREST, expand=True)


def group(parts):
    """Junta várias imagens (imagem, x, y) numa só."""
    w = max(x + im.width for im, x, y in parts)
    h = max(y + im.height for im, x, y in parts)
    out = Image.new('RGBA', (w, h))
    for im, x, y in parts:
        out.alpha_composite(im, (x, y))
    return out


def fit(im):
    """Encaixa em 32×32: recorta o conteúdo, reduz por fator inteiro (ou amplia) e põe contorno escuro."""
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    side = SIZE - 4
    if im.width > side or im.height > side:
        k = max(im.width / side, im.height / side)
        im = im.resize((max(1, round(im.width / k)), max(1, round(im.height / k))), Image.BOX)
    else:
        k = max(1, int(min(side / im.width, side / im.height)))
        im = im.resize((im.width * k, im.height * k), Image.NEAREST)
    # Transparência em degraus e contorno
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 0 if a < 60 else 255)
    out = Image.new('RGBA', (SIZE, SIZE))
    ox, oy = (SIZE - im.width) // 2, (SIZE - im.height) // 2
    out.alpha_composite(im, (ox, oy))
    base = out.copy().load()
    o = out.load()
    for y in range(SIZE):
        for x in range(SIZE):
            if base[x, y][3]:
                continue
            if any(0 <= x + dx < SIZE and 0 <= y + dy < SIZE and base[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                o[x, y] = (16, 10, 6, 230)
    return out


ICONS = {
    # Arquimago
    'fluxo': lambda: fx('orb', 0),
    'automato': lambda: creature('automato'),
    'loop': lambda: fx('runes_purple', 1),
    'grande_automacao': lambda: bolt('thunder_purple'),
    # Guardião do Firewall
    'bloqueio': lambda: tint(fx('cleave', 3, row=4), '#7cc7ff', 0.5),
    'firewall': lambda: group([(fx('flame', 2), 0, 2), (fx('flame', 4), 9, 0), (fx('flame', 0), 18, 2)]),
    'quarentena': lambda: kyrise('shield_03a'),
    'bastiao': lambda: group([(fx('merlon'), 0, 0), (fx('merlon'), 13, 0)]),
    # Caçador de Bugs
    'rastreio': lambda: rotate(fx('bolt_hero'), 35),
    'rajada': lambda: group([(rotate(fx('bolt_hero'), 30), 0, 0), (rotate(fx('bolt_hero'), 0), 2, 8), (rotate(fx('bolt_hero'), -30), 0, 14)]),
    'breakpoint': lambda: fx('trap_open', 3),
    'regressao': lambda: tint(fx('spark', 2), '#f2ff7a', 0.5),
    # Ferreiro do Código
    'martelada': lambda: lpc_icon('weapon__martelo__comum') if os.path.exists(os.path.join(ROOT, 'lpc', 'icons', 'weapon__martelo__comum.png')) else fx('quake', 2),
    'forja': lambda: group([(fx('flame', 1), 0, 4), (fx('flame', 3), 8, 0), (fx('flame', 5), 16, 4)]),
    'merge': lambda: fx('rock_spike', 4),
    'golem': lambda: creature('golem'),
    # Druida das Redes
    'raiz': lambda: fx('fang', 4),
    'mesh': lambda: fx('heal', 2),
    'tempestade_pacotes': lambda: bolt('thunder_green'),
    'espirito': lambda: creature('espirito'),
    # Paladino do Suporte
    'golpe_atendimento': lambda: tint(fx('cleave', 3, row=4), '#ffd36b', 0.55),
    'cura_remota': lambda: fx('heal_gold', 2),
    'base_conhecimento': lambda: kyrise('spellbook_01a'),
    'juramento_sla': lambda: fx('dome_gold', 2),
    # Alquimista de Dados
    'frasco_volatil': lambda: Image.open(os.path.join(ROOT, 'items', 'frasco__comum__0.png')).convert('RGBA'),
    'consulta_lenta': lambda: fx('mist_green', 5),
    'elixir_insight': lambda: kyrise('potion_02a'),
    'transmutacao': lambda: group([(Image.open(os.path.join(ROOT, 'items', 'frasco__rara__1.png')).convert('RGBA'), 0, 4), (Image.open(os.path.join(ROOT, 'items', 'frasco__epica__2.png')).convert('RGBA'), 12, 0)]),
    # Arqueiro da Nuvem
    'flecha_perfurante': lambda: rotate(fx('arrow_hero'), 35),
    'chuva_flechas': lambda: group([(fx('arrow_stuck', 0, row=6), 0, 2), (fx('arrow_stuck', 0, row=6), 10, 0), (fx('arrow_stuck', 0, row=6), 20, 3)]),
    'salto_elastico': lambda: lpc_icon('gear__botas_cano_alto'),
    'tempestade_nuvem': lambda: bolt('thunder'),
    # Oráculo da IA
    'prompt': lambda: kyrise('scroll_01a'),
    'visao_preditiva': lambda: kyrise('crystal_01a'),
    'alucinacao': lambda: fx('mist_purple', 5),
    'singularidade': lambda: fx('runes_teal', 1),
    # Cavaleiro do Hardware
    'investida': lambda: tint(fx('cleave', 3, row=4), '#c0c6d4', 0.35),
    'giro_lanca': lambda: group([(tint(fx('cleave', 3, row=0), '#e3e8f0', 0.3), 0, 0), (tint(fx('cleave', 3, row=4), '#e3e8f0', 0.3), 40, 22)]),
    'placa_mae': lambda: fx('pcb', 0),
    'sobrecarga': lambda: bolt('thunder_gold'),
}


def main():
    os.makedirs(OUT, exist_ok=True)
    for pid, make in ICONS.items():
        fit(make()).save(os.path.join(OUT, f'{pid}.png'), optimize=True)
    print('ícones de habilidade:', len(ICONS))


main()
