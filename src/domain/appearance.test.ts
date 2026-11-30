import { describe, expect, it } from 'vitest';
import { GEAR_LIST } from './gear';
import { CLASS_LOOK, normalizeAppearance, randomAppearance, recolorPixels, resolveLayers, type Appearance } from './appearance';
import { isUnlocked, powersOf } from './powers';
import { CLASS_LIST } from './classes';
import manifest from '../assets/lpc/manifest.json';
import palettes from '../assets/lpc/palettes.json';

const files = new Set(
  Object.entries(manifest as Record<string, { variants: string[] | null }>).flatMap(([key, m]) => (m.variants ? m.variants.map((v) => `${key}__${v}`) : [key])),
);

describe('aparência', () => {
  it('camadas em ordem de desenho e sempre com arquivo existente', () => {
    for (const look of Object.values(CLASS_LOOK)) {
      const layers = resolveLayers(look);
      expect(layers.map((l) => l.z)).toEqual([...layers.map((l) => l.z)].sort((a, b) => a - b));
      for (const l of layers) expect(files.has(l.file), l.file).toBe(true);
    }
  });

  it('qualquer combinação aleatória gera camadas válidas', () => {
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 300; i++) for (const l of resolveLayers(randomAppearance(r))) expect(files.has(l.file), l.file).toBe(true);
  });

  it('equipamentos viram camadas do herói, com arquivo existente, e o elmo tira o chapéu', () => {
    const pngs = new Set(Object.keys(import.meta.glob('../assets/lpc/*.png')).map((p) => p.split('/').pop()!.replace('.png', '')));
    for (const g of GEAR_LIST) {
      for (const body of ['male', 'female'] as const) {
        const layers = resolveLayers({ ...CLASS_LOOK.arquimago, body, outfit: 'tunic', gear: { [g.slot]: g.id } });
        const file = `gear__${g.id}__${body}`;
        expect(layers.map((l) => l.file)).toContain(file);
        expect(pngs.has(file), file).toBe(true);
      }
    }
    const look = resolveLayers({ ...CLASS_LOOK.arquimago, gear: { elmo: 'elmo_headset', armadura: 'couraca_rack' } });
    expect(look.some((l) => l.file.startsWith('hat_wizard'))).toBe(false);
    const z = (f: string) => look.find((l) => l.file.startsWith(f))!.z;
    expect(z('gear__couraca_rack')).toBeGreaterThan(z('robe_female'));
    expect(z('gear__couraca_rack')).toBeLessThan(z('head_'));
    expect(z('gear__elmo_headset')).toBeGreaterThan(z('hair_'));
  });

  it('peça em espaço errado ou desconhecida é ignorada', () => {
    const a = normalizeAppearance({ ...CLASS_LOOK.guardiao_firewall, gear: { elmo: 'anel_token', anel: 'nao_existe' as never } });
    expect(a.gear).toBeUndefined();
  });

  it('manto só existe no corpo feminino', () => {
    const a: Appearance = { ...CLASS_LOOK.arquimago, body: 'male' };
    expect(normalizeAppearance(a).outfit).toBe('tunic');
    expect(resolveLayers(a).some((l) => l.file.startsWith('robe'))).toBe(false);
  });

  it('couro usa a túnica por baixo e capa tem frente e costas', () => {
    const files = resolveLayers(CLASS_LOOK.guardiao_firewall).map((l) => l.file);
    expect(files).toEqual(expect.arrayContaining(['tunic_male', 'leather_male', 'cape_bg', 'cape_fg']));
    expect(files.indexOf('cape_bg')).toBe(0);
  });

  it('cores usadas existem nas paletas', () => {
    const pal = palettes as Record<string, { colors: Record<string, string[]> }>;
    for (const look of Object.values(CLASS_LOOK))
      for (const l of resolveLayers(look)) if (l.recolor) expect(pal[l.recolor.material]!.colors[l.recolor.to], `${l.recolor.material}:${l.recolor.to}`).toBeDefined();
  });

  it('recolore apenas os pixels da paleta de origem', () => {
    const data = new Uint8ClampedArray([255, 0, 0, 255, 10, 20, 30, 255, 255, 0, 0, 0]);
    recolorPixels(data, ['#ff0000'], ['#00ff00']);
    expect([...data]).toEqual([0, 255, 0, 255, 10, 20, 30, 255, 255, 0, 0, 0]);
  });
});

describe('poderes', () => {
  it('cada classe tem 4 poderes, um inicial e um supremo no nível 8', () => {
    for (const cls of CLASS_LIST.map((c) => c.id)) {
      const p = powersOf(cls);
      expect(p).toHaveLength(4);
      expect(p[0]!.unlockLevel).toBe(1);
      expect(p.filter((x) => x.ultimate)).toHaveLength(1);
      expect(p.map((x) => isUnlocked(x, 3))).toEqual([true, true, false, false]);
    }
  });
});
