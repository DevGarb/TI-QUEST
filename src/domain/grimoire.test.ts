import { describe, expect, it } from 'vitest';
import { manuscriptDate, pagesByAuthor, publishedPages, toRoman } from './grimoire';
import { SEED_GRIMOIRE } from './grimoireSeed';

describe('grimório', () => {
  it('mostra só P.O.P.s publicados, em ordem de código', () => {
    const pages = publishedPages(SEED_GRIMOIRE);
    expect(pages.every((p) => p.status === 'publicado')).toBe(true);
    expect(pages.map((p) => p.code)).toEqual([...pages.map((p) => p.code)].sort((a, b) => a - b));
    expect(pages.find((p) => p.id === 'pop_demo_014')).toBeUndefined();
  });

  it('numerais romanos', () => {
    expect([1, 4, 9, 14, 40, 90, 2026].map(toRoman)).toEqual(['I', 'IV', 'IX', 'XIV', 'XL', 'XC', 'MMXXVI']);
    expect(toRoman(0)).toBe('0');
  });

  it('data de manuscrito no fuso de Fortaleza', () => {
    expect(manuscriptDate('2026-11-14T17:00:00-03:00')).toBe('Aos 14 dias de novembro de 2026');
    expect(manuscriptDate('2026-12-01T01:00:00-03:00')).toBe('No primeiro dia de dezembro de 2026');
  });

  it('conta páginas por autor (só publicadas)', () => {
    expect(pagesByAuthor(SEED_GRIMOIRE)).toEqual({ char_isabelle: 2, char_felipe: 1, char_victor: 1, char_danilo: 1 });
  });
});
