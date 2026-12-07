import { describe, expect, it } from 'vitest';
import { CLASS_STYLE, MONSTER_STYLE, WEAPON_STYLE, bodyOffset, breathAt, deathFall, easePhase, fadeBlink, hitShove, hurtAlpha } from './animStyle';
import { ATTACK_MOTION, seqIndex } from './weaponMotion';
import { CLASSES } from '../domain/classes';
import { ARCHETYPES } from '../domain/monsters';
import { WEAPON_TYPES } from '../domain/weapons';

const WEAPONS = Object.keys(WEAPON_TYPES) as (keyof typeof WEAPON_TYPES)[];
const CLASS_IDS = Object.keys(CLASSES) as (keyof typeof CLASSES)[];
const ARCH_IDS = Object.keys(ARCHETYPES) as (keyof typeof ARCHETYPES)[];

describe('easePhase', () => {
  it('não tira o contato do lugar: o instante do dano continua sendo wf', () => {
    for (const id of WEAPONS) {
      const st = WEAPON_STYLE[id];
      for (const wf of [0.2, 0.35, 0.5, 0.8]) {
        expect(easePhase(wf, wf, st.windup, st.follow)).toBeCloseTo(wf, 10);
      }
    }
  });

  it('o quadro de contato aparece exatamente no contato, em toda arma', () => {
    for (const id of WEAPONS) {
      const st = WEAPON_STYLE[id];
      const m = ATTACK_MOTION[id];
      const wf = 0.4;
      const i = seqIndex(m.seq.length, m.contact, easePhase(wf, wf, st.windup, st.follow), wf);
      expect(i).toBe(Math.min(m.seq.length - 1, m.contact));
    }
  });

  it('só deforma o tempo: nunca anda para trás nem sai de 0..1', () => {
    for (const id of WEAPONS) {
      const st = WEAPON_STYLE[id];
      let last = -1;
      for (let p = 0; p <= 1.0001; p += 0.01) {
        const e = easePhase(p, 0.45, st.windup, st.follow);
        expect(e).toBeGreaterThanOrEqual(last - 1e-9);
        expect(e).toBeGreaterThanOrEqual(0);
        expect(e).toBeLessThanOrEqual(1);
        last = e;
      }
    }
  });

  it('martelo demora mais para chegar no golpe do que a espada', () => {
    const meio = 0.25; // metade do preparo (wf = 0.5)
    const martelo = easePhase(meio, 0.5, WEAPON_STYLE.martelo.windup, WEAPON_STYLE.martelo.follow);
    const espada = easePhase(meio, 0.5, WEAPON_STYLE.espada_escudo.windup, WEAPON_STYLE.espada_escudo.follow);
    expect(martelo).toBeLessThan(espada);
  });
});

describe('bodyOffset', () => {
  it('o corpo começa e termina no lugar', () => {
    for (const id of WEAPONS) {
      const st = WEAPON_STYLE[id];
      for (const p of [0, 1]) {
        const o = bodyOffset(st, p, 0.4);
        expect(Math.abs(o.fwd)).toBeLessThan(1e-9);
        expect(o.rise).toBeLessThan(1e-9);
        expect(o.side).toBeLessThan(1e-9);
      }
    }
  });

  it('corpo a corpo avança no contato; besta e arco tomam coice', () => {
    const logo = 0.42; // logo depois do contato em wf = 0.4
    expect(bodyOffset(WEAPON_STYLE.lanca, logo, 0.4).fwd).toBeGreaterThan(0);
    expect(bodyOffset(WEAPON_STYLE.martelo, logo, 0.4).fwd).toBeGreaterThan(0);
    expect(bodyOffset(WEAPON_STYLE.besta, logo, 0.4).fwd).toBeLessThan(0);
    expect(bodyOffset(WEAPON_STYLE.arco_longo, logo, 0.4).fwd).toBeLessThan(0);
  });

  it('o martelo é o que mais ergue o corpo no preparo', () => {
    const alturas = WEAPONS.map((id) => ({ id, rise: bodyOffset(WEAPON_STYLE[id], 0.39, 0.4).rise }));
    alturas.sort((a, b) => b.rise - a.rise);
    expect(alturas[0]!.id).toBe('martelo');
  });

  it('a lança é a que mais avança (estocada longa)', () => {
    const avancos = WEAPONS.map((id) => ({ id, fwd: bodyOffset(WEAPON_STYLE[id], 0.405, 0.4).fwd }));
    avancos.sort((a, b) => b.fwd - a.fwd);
    expect(avancos[0]!.id).toBe('lanca');
  });
});

describe('identidade', () => {
  it('toda arma tem um estilo e nenhum é igual a outro', () => {
    const seen = new Map<string, string>();
    for (const id of WEAPONS) {
      const key = JSON.stringify(WEAPON_STYLE[id]);
      expect(seen.has(key), `${id} se move igual a ${seen.get(key)}`).toBe(false);
      seen.set(key, id);
    }
  });

  it('toda classe tem um gesto de conjurar e nenhum é igual a outro', () => {
    const seen = new Map<string, string>();
    for (const id of CLASS_IDS) {
      const st = CLASS_STYLE[id];
      const key = JSON.stringify([st.cast, st.castWindup, st.castFollow]);
      expect(seen.has(key), `${id} conjura igual a ${seen.get(key)}`).toBe(false);
      seen.set(key, id);
    }
  });

  it('nenhuma arma repete a coreografia de outra', () => {
    const seen = new Map<string, string>();
    for (const id of WEAPONS) {
      const key = JSON.stringify(ATTACK_MOTION[id]);
      expect(seen.has(key), `${id} golpeia igual a ${seen.get(key)}`).toBe(false);
      seen.set(key, id);
    }
  });

  it('o contato cabe na sequência de toda arma e de todo gesto de classe', () => {
    for (const id of WEAPONS) {
      const m = ATTACK_MOTION[id];
      expect(m.contact).toBeGreaterThanOrEqual(0);
      expect(m.contact).toBeLessThan(m.seq.length);
    }
    for (const id of CLASS_IDS) {
      const c = CLASS_STYLE[id].cast;
      expect(c.contact).toBeGreaterThanOrEqual(0);
      expect(c.contact).toBeLessThan(c.seq.length);
      // Os quadros de spellcast do LPC vão de 0 a 6
      for (const f of c.seq) expect(f).toBeGreaterThanOrEqual(0);
      for (const f of c.seq) expect(f).toBeLessThanOrEqual(6);
    }
  });
});

describe('MONSTER_STYLE', () => {
  it('todo arquétipo tem estilo e nenhum se mexe igual a outro', () => {
    const seen = new Map<string, string>();
    for (const id of ARCH_IDS) {
      const key = JSON.stringify(MONSTER_STYLE[id]);
      expect(seen.has(key), `${id} se move igual a ${seen.get(key)}`).toBe(false);
      seen.set(key, id);
    }
  });

  it('o bote é para a frente e o aviso do golpe nunca é instantâneo', () => {
    for (const id of ARCH_IDS) {
      const st = MONSTER_STYLE[id];
      expect(st.lunge).toBeGreaterThan(0);
      expect(st.windup).toBeGreaterThan(0);
      expect(st.follow).toBeGreaterThan(0);
    }
  });

  it('o mímico é o que mais espera antes do bote', () => {
    const lentos = ARCH_IDS.map((id) => ({ id, w: MONSTER_STYLE[id].windup })).sort((a, b) => b.w - a.w);
    expect(lentos[0]!.id).toBe('inventario');
  });
});

describe('breathAt', () => {
  it('respira em pixel inteiro, dentro da profundidade da classe', () => {
    for (const id of CLASS_IDS) {
      const st = CLASS_STYLE[id];
      for (let now = 0; now < 8000; now += 37) {
        const b = breathAt(now, st);
        expect(Number.isInteger(b)).toBe(true);
        expect(b).toBeGreaterThanOrEqual(0);
        expect(b).toBeLessThanOrEqual(st.breathDepth);
      }
    }
  });

  it('cada classe respira no seu compasso: ninguém fica em uníssono o tempo todo', () => {
    const traco = (id: (typeof CLASS_IDS)[number]) => {
      let out = '';
      for (let now = 0; now < 6000; now += 60) out += breathAt(now, CLASS_STYLE[id]);
      return out;
    };
    const seen = new Map<string, string>();
    for (const id of CLASS_IDS) {
      const t = traco(id);
      expect(seen.has(t), `${id} respira igual a ${seen.get(t)}`).toBe(false);
      seen.set(t, id);
    }
  });
});

describe('hitShove', () => {
  it('fora da reação o corpo fica no lugar', () => {
    for (const p of [-0.2, 1, 1.5]) {
      const r = hitShove(p, 1);
      expect(r.back).toBe(0);
      expect(r.crouch).toBe(0);
      expect(r.flash).toBe(0);
    }
  });

  it('cambaleia para trás e volta ao lugar: nunca fica deslocado no fim', () => {
    for (const power of [0, 0.3, 1]) {
      let max = 0;
      for (let p = 0; p < 1; p += 0.01) {
        const b = hitShove(p, power).back;
        expect(b).toBeGreaterThanOrEqual(0);
        max = Math.max(max, b);
      }
      expect(hitShove(0.999, power).back).toBeLessThan(max * 0.02 + 1e-6);
    }
  });

  it('o pico do empurrão é no começo, não no fim', () => {
    const cedo = hitShove(0.25, 1).back;
    const tarde = hitShove(0.7, 1).back;
    expect(cedo).toBeGreaterThan(tarde * 2);
  });

  it('pancada forte joga mais longe, encolhe o tronco e brilha mais que um arranhão', () => {
    const forte = hitShove(0.25, 1);
    const fraca = hitShove(0.25, 0.05);
    expect(forte.back).toBeGreaterThan(fraca.back * 2);
    expect(forte.crouch).toBe(2);
    expect(fraca.crouch).toBe(0);
    expect(forte.flash).toBeGreaterThan(fraca.flash);
  });

  it('o tronco encolhe em pixel inteiro e solta antes do fim da reação', () => {
    for (const power of [0.25, 0.6, 1]) {
      expect(Number.isInteger(hitShove(0.1, power).crouch)).toBe(true);
      expect(hitShove(0.8, power).crouch).toBe(0);
    }
  });

  it('o clarão apaga antes de um terço da reação', () => {
    expect(hitShove(0.05, 1).flash).toBeGreaterThan(0.5);
    expect(hitShove(0.35, 1).flash).toBe(0);
  });
});

describe('fadeBlink', () => {
  it('fora da janela está opaco; no fim some de vez', () => {
    expect(fadeBlink(5, 1.5)).toBe(1);
    expect(fadeBlink(1.5, 1.5)).toBe(1);
    expect(fadeBlink(0, 1.5)).toBe(0);
    expect(fadeBlink(-1, 1.5)).toBe(0);
  });

  it('nunca sai de 0..1', () => {
    for (let left = 1.5; left > 0; left -= 0.005) {
      const a = fadeBlink(left, 1.5);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(1);
    }
  });

  it('apaga mais fundo perto do fim do que no começo da piscada', () => {
    const inicio = [];
    const fim = [];
    for (let left = 1.5; left > 1.1; left -= 0.005) inicio.push(fadeBlink(left, 1.5));
    for (let left = 0.4; left > 0.02; left -= 0.005) fim.push(fadeBlink(left, 1.5));
    expect(Math.max(...fim)).toBeLessThan(Math.max(...inicio));
  });
});

describe('deathFall', () => {
  it('começa de pé e termina no chão, sem passar do quadro', () => {
    for (const follow of [0.55, 1, 1.9]) {
      expect(deathFall(0, follow).frame).toBe(0);
      expect(deathFall(5, follow).frame).toBe(1);
      for (let el = 0; el < 3; el += 0.01) {
        const f = deathFall(el, follow).frame;
        expect(f).toBeGreaterThanOrEqual(0);
        expect(f).toBeLessThanOrEqual(1);
      }
    }
  });

  it('o corpo só começa a sumir depois de assentar no chão', () => {
    for (const follow of [0.55, 1, 1.9]) {
      // No instante em que a queda termina o corpo ainda está inteiro
      let caiu = 0;
      for (let el = 0; el < 4; el += 0.01) {
        if (deathFall(el, follow).frame >= 1) { caiu = el; break; }
      }
      expect(deathFall(caiu, follow).alpha).toBe(1);
      expect(deathFall(caiu + 1.2, follow).alpha).toBe(0);
    }
  });

  it('bicho pesado demora mais para cair que bicho leve', () => {
    const pesado = MONSTER_STYLE.api503.follow;
    const leve = MONSTER_STYLE.inventario.follow;
    expect(pesado).toBeGreaterThan(leve);
    expect(deathFall(0.3, pesado).frame).toBeLessThan(deathFall(0.3, leve).frame);
  });
});

describe('hurtAlpha', () => {
  it('fora da invulnerabilidade o corpo fica opaco', () => {
    expect(hurtAlpha(0, 0.45)).toBe(1);
    expect(hurtAlpha(-0.1, 0.45)).toBe(1);
  });

  it('pisca sem sumir: a opacidade nunca cai abaixo de 0,4', () => {
    for (let left = 0.45; left > 0; left -= 0.005) {
      const a = hurtAlpha(left, 0.45);
      expect(a).toBeGreaterThan(0.39);
      expect(a).toBeLessThanOrEqual(1);
    }
  });

  it('a piscada fica mais fraca perto do fim', () => {
    const forte = Math.min(...range(0.45, 0.3).map((l) => hurtAlpha(l, 0.45)));
    const fraca = Math.min(...range(0.15, 0).map((l) => hurtAlpha(l, 0.45)));
    expect(fraca).toBeGreaterThan(forte);
  });
});

function range(from: number, to: number): number[] {
  const out: number[] = [];
  for (let v = from; v > to; v -= 0.002) out.push(v);
  return out;
}
