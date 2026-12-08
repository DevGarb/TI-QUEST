import { describe, expect, it } from 'vitest';
import { SHOPKEEPERS, tipsFor, type Shopkeeper, type VillageState } from './shopkeepers';

const BASE: VillageState = {
  level: 1, skillPoints: 0, attrPoints: 0, gold: 50,
  potions: 6, elixirs: 0, rarity: 'comum', prontos: 0, abertos: 0,
};

const dono = (place: string): Shopkeeper => SHOPKEEPERS.find((d) => d.place === place)!;

/** Estados de verdade, nos cantos que importam: herói novinho, herói parado em cima de ponto, bolsa vazia. */
const CENARIOS: VillageState[] = [
  BASE,
  { ...BASE, potions: 0, elixirs: 0 },
  { ...BASE, skillPoints: 1, attrPoints: 1 },
  { ...BASE, skillPoints: 7, attrPoints: 4, level: 9, rarity: 'epica', gold: 900, potions: 12, elixirs: 3 },
  { ...BASE, prontos: 1, abertos: 2 },
  { ...BASE, prontos: 4, level: 6, rarity: 'rara' },
  { ...BASE, gold: 0, potions: 1 },
];

describe('falas por estado', () => {
  it('todo dono tem fala solta curta o bastante para o balão', () => {
    for (const d of SHOPKEEPERS) {
      expect(d.chatter.length).toBeGreaterThanOrEqual(3);
      for (const f of d.chatter) expect(f.length, `${d.name}: "${f}"`).toBeLessThanOrEqual(70);
    }
  });

  it('nenhum dono fica mudo em nenhum estado', () => {
    for (const d of SHOPKEEPERS) {
      for (const st of CENARIOS) {
        const falas = [...d.lines, ...tipsFor(d, st)];
        expect(falas.length, `${d.name} sem fala`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('entrega no máximo duas dicas, para a caixa não virar parede de texto', () => {
    for (const d of SHOPKEEPERS) for (const st of CENARIOS) expect(tipsFor(d, st).length).toBeLessThanOrEqual(2);
  });

  it('respeita o limite pedido', () => {
    for (const d of SHOPKEEPERS) for (const st of CENARIOS) expect(tipsFor(d, st, 1).length).toBeLessThanOrEqual(1);
  });

  it('a bibliotecária cobra ponto de habilidade parado e cala quando não tem', () => {
    const edwiges = dono('biblioteca');
    expect(tipsFor(edwiges, { ...BASE, skillPoints: 3 })[0]).toContain('3 pontos de habilidade');
    expect(tipsFor(edwiges, { ...BASE, skillPoints: 1 })[0]).toContain('1 ponto de habilidade');
    expect(tipsFor(edwiges, BASE).join(' ')).not.toContain('habilidade');
  });

  it('a boticária só insiste em poção quando a mochila está curta', () => {
    const marta = dono('botica');
    expect(tipsFor(marta, { ...BASE, potions: 0 })[0]).toContain('poção');
    expect(tipsFor(marta, { ...BASE, potions: 1 })[0]).toContain('Uma poção só');
    expect(tipsFor(marta, { ...BASE, potions: 2 })[0]).toContain('Duas poções');
    expect(tipsFor(marta, { ...BASE, potions: 9, elixirs: 2 })).toEqual([]);
  });

  it('o ferreiro muda a conversa conforme a arma e o bolso', () => {
    const osmar = dono('ferreiro');
    expect(tipsFor(osmar, { ...BASE, rarity: 'comum', gold: 200 })[0]).toContain('200 moedas');
    expect(tipsFor(osmar, { ...BASE, rarity: 'comum', gold: 3 })[0]).toContain('Masmorra');
    expect(tipsFor(osmar, { ...BASE, rarity: 'epica' })[0]).toContain('Inventário');
  });

  it('a taverneira conta chamado pronto e cai no plural certo', () => {
    const brida = dono('taverna');
    expect(tipsFor(brida, { ...BASE, prontos: 1 })[0]).toContain('um chamado seu fechado');
    expect(tipsFor(brida, { ...BASE, prontos: 3 })[0]).toContain('3 chamados seus prontos');
  });

  it('nenhuma fala sai com espaço sobrando ou campo vazio no meio', () => {
    for (const d of SHOPKEEPERS) {
      for (const st of CENARIOS) {
        for (const f of [...d.lines, ...d.chatter, ...tipsFor(d, st)]) {
          expect(f.trim()).toBe(f);
          expect(f).not.toContain('  ');
          expect(f).not.toContain('undefined');
          expect(f).not.toContain('NaN');
        }
      }
    }
  });
});

/**
 * Concordância: um teste pegou "3 chamados seus fechado e pontuado" na primeira versão. Qualquer fala que
 * conte alguma coisa passa por aqui com 1 e com vários.
 */
describe('plural das falas que contam', () => {
  const CONTAM: Array<[string, keyof VillageState]> = [
    ['taverna', 'prontos'], ['taverna', 'abertos'], ['arena', 'abertos'],
    ['biblioteca', 'skillPoints'], ['biblioteca', 'attrPoints'], ['botica', 'potions'],
  ];

  it('nunca mistura número no singular com palavra no plural', () => {
    for (const [place, campo] of CONTAM) {
      for (const n of [1, 2, 3, 7]) {
        const base = campo === 'potions' ? { ...BASE, potions: 0 } : BASE;
        const falas = tipsFor(dono(place), { ...base, [campo]: n });
        for (const f of falas) {
          expect(f, `${place}/${campo}=${n}`).not.toMatch(/\b1 \w+s\b/);
          expect(f, `${place}/${campo}=${n}`).not.toMatch(/\b([2-9]|\d\d+) (chamado|ponto|poção|moeda) /);
        }
      }
    }
  });
});
