import { describe, expect, it } from 'vitest';
import { normalizeAppearance } from '../domain/appearance';
import { CLASSES } from '../domain/classes';
import { buildVillage } from './villageMap';
import { isKeeperId, keeperFromId, keeperId, SHOPKEEPERS } from './shopkeepers';

const mapa = buildVillage();

describe('donos dos lugares', () => {
  it('cada dono fica num lugar que existe no mapa', () => {
    for (const d of SHOPKEEPERS) expect(mapa.places.some((p) => p.id === d.place)).toBe(true);
  });

  it('nenhum lugar fica sem dono e nenhum lugar tem dois', () => {
    const lugares = mapa.places.map((p) => p.id).sort();
    const donos = SHOPKEEPERS.map((d) => d.place).sort();
    expect(donos).toEqual(lugares);
  });

  it('o visual já está normalizado (manto só em corpo feminino, cor de chapéu válida)', () => {
    for (const d of SHOPKEEPERS) expect(normalizeAppearance(d.look)).toEqual(d.look);
  });

  it('a classe do jeito de andar existe', () => {
    for (const d of SHOPKEEPERS) expect(CLASSES[d.classId]).toBeDefined();
  });

  it('todo dono tem nome, papel, botão e fala', () => {
    for (const d of SHOPKEEPERS) {
      expect(d.name.length).toBeGreaterThan(2);
      expect(d.role.length).toBeGreaterThan(2);
      expect(d.enter.length).toBeGreaterThan(2);
      expect(d.lines.length).toBeGreaterThanOrEqual(2);
      for (const l of d.lines) expect(l.trim()).toBe(l);
    }
  });

  it('dois donos nunca têm o mesmo nome', () => {
    expect(new Set(SHOPKEEPERS.map((d) => d.name)).size).toBe(SHOPKEEPERS.length);
  });

  it('o id do dono não se confunde com o id de um colega', () => {
    for (const d of SHOPKEEPERS) {
      const id = keeperId(d.place);
      expect(isKeeperId(id)).toBe(true);
      expect(keeperFromId(id)).toBe(d);
    }
    expect(isKeeperId('char_isabelle')).toBe(false);
    expect(keeperFromId('char_isabelle')).toBeNull();
  });

  it('cabe alguém ao lado de cada porta, fora da porta e fora da frente dela', () => {
    for (const d of SHOPKEEPERS) {
      const porta = mapa.places.find((p) => p.id === d.place)!.door;
      const perto = [
        { x: porta.x + 1, y: porta.y + 1 }, { x: porta.x - 1, y: porta.y + 1 },
        { x: porta.x + 1, y: porta.y - 1 }, { x: porta.x - 1, y: porta.y - 1 },
        { x: porta.x + 1, y: porta.y }, { x: porta.x - 1, y: porta.y },
      ];
      const vaga = perto.find((p) => {
        const t = mapa.tiles[p.y]?.[p.x];
        return t !== undefined && t !== 1 && t !== 2;
      });
      expect(vaga, `sem vaga ao lado da porta de ${d.place}`).toBeDefined();
      expect(vaga).not.toEqual(porta);
      expect(vaga).not.toEqual({ x: porta.x, y: porta.y + 1 });
    }
  });

  it('a casa fixa de um dono e andavel e nao e a porta', () => {
    for (const d of SHOPKEEPERS) {
      if (!d.spot) continue;
      const porta = mapa.places.find((p) => p.id === d.place)!.door;
      const t = mapa.tiles[d.spot.y]?.[d.spot.x];
      expect(t, `casa do dono de ${d.place} fora do mapa`).toBeDefined();
      // 1 e 2 sao parede e porta; qualquer outro piso aceita alguem em pe.
      expect(t, `casa do dono de ${d.place} bloqueada`).not.toBe(1);
      expect(t).not.toBe(2);
      expect(d.spot).not.toEqual(porta);
    }
  });
});
