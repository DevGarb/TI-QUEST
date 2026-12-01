"""Lê animações do Flare (mods/*/animations/powers/*.txt) e monta tiras de quadros com âncora comum."""
import re
from PIL import Image


def parse(txt_path):
    """-> {'image': rel, 'sections': {name: {'frames': n, 'duration': ms, 'type': str, 'cells': {(i, d): (x, y, w, h, ox, oy)}}}}"""
    out = {'image': None, 'sections': {}}
    cur = None
    for line in open(txt_path):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        if line.startswith('image='):
            out['image'] = line.split('=', 1)[1]
        elif line.startswith('['):
            cur = {'frames': 1, 'duration': 100, 'type': 'play_once', 'cells': {}}
            out['sections'][line.strip('[]')] = cur
        elif cur is not None and '=' in line:
            k, v = line.split('=', 1)
            if k == 'frames':
                cur['frames'] = int(v)
            elif k == 'duration':
                cur['duration'] = int(re.sub(r'\D', '', v) or 100) * (1000 if v.endswith('s') and not v.endswith('ms') else 1)
            elif k == 'type':
                cur['type'] = v
            elif k == 'frame':
                i, d, x, y, w, h, ox, oy = map(int, v.split(','))
                cur['cells'][(i, d)] = (x, y, w, h, ox, oy)
    return out


def strip(sheet, section, dirs=(0,)):
    """Quadros de uma ou mais direções (uma linha por direção), todos com a mesma âncora (ox, oy) do Flare.
    Retorna (imagem, largura do quadro, altura do quadro, âncora x, âncora y) ou None se não houver quadros."""
    n = section['frames']
    cells = [c for d in dirs for i in range(n) if (c := section['cells'].get((i, d))) and c[2] > 1 and c[3] > 1]
    if not cells:
        return None
    left = max(c[4] for c in cells)
    top = max(c[5] for c in cells)
    fw = left + max(c[2] - c[4] for c in cells)
    fh = top + max(c[3] - c[5] for c in cells)
    out = Image.new('RGBA', (fw * n, fh * len(dirs)))
    for row, d in enumerate(dirs):
        for i in range(n):
            c = section['cells'].get((i, d))
            if not c or c[2] <= 1 or c[3] <= 1:
                continue
            x, y, w, h, ox, oy = c
            out.alpha_composite(sheet.crop((x, y, x + w, y + h)), (i * fw + left - ox, row * fh + top - oy))
    return out, fw, fh, left, top
