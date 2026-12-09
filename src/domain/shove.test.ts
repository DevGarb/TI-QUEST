import { describe, expect, it } from 'vitest';

import { createArena, IDLE_INPUT, step, type ArenaState } from './arena';
import { monsterFromQuest } from './monsters';
import { SEED_CHARACTERS } from './seed';
import type { Character, ClassId, Quest } from './types';

const DT = 1 / 30;
const quest: Quest = {
  id: 'q_shove', type: 'TICKET', title: 'Assunto qualquer', description: '', region: 'Torre', assignedCharacterIds: [],
  status: 'ASSIGNED', difficulty: 'EASY', xpReward: 100, evidenceRequired: true, source: 'MOCK',
};
const hero = (classId: ClassId): Character => ({ ...SEED_CHARACTERS[0]!, id: `h_${classId}`, classId });
const start = (classId: ClassId) =>
  createArena({ character: hero(classId), level: 1, monster: monsterFromQuest(quest), seed: 3 });

/** Cola o monstro em cima do herói, como quem entrou no corpo e ficou. */
function grudar(s: ArenaState) {
  const e = s.enemies[0]!;
  e.x = s.hero.x + 0.2;
  e.y = s.hero.y;
  e.kb = { x: 0, y: 0 };
  return e;
}

/**
 * Golpeia e devolve o empurrão do quadro em que o golpe encostou.
 *
 * Mede o empurrão, não a distância depois de um tempo: o monstro anda sozinho para cima do herói, e a distância
 * misturaria as duas coisas — foi assim que a primeira versão deste teste deu chefe voando mais que bicho comum.
 */
function empurraoDoGolpe(s: ArenaState): number {
  const e = grudar(s);
  let maior = 0;
  step(s, { ...IDLE_INPUT, attack: true, aim: { x: e.x, y: e.y } }, DT);
  for (let t = 0; t < 0.6; t += DT) {
    step(s, { ...IDLE_INPUT, aim: { x: e.x, y: e.y } }, DT);
    if (s.events.some((ev) => ev.t === 'hit' && ev.target === 'enemy')) maior = Math.max(maior, Math.hypot(e.kb.x, e.kb.y));
  }
  return maior;
}

describe('empurrão: o golpe tira o corpo de cima do herói', () => {
  it('o primeiro golpe do combo já empurra (antes só o finalizador empurrava)', () => {
    expect(empurraoDoGolpe(start('cavaleiro_hardware'))).toBeGreaterThan(0);
  });

  it('chefe resiste mais que monstro comum ao mesmo golpe', () => {
    const comum = start('cavaleiro_hardware');
    // O monstro do chamado já nasce chefe; quem vira comum para a comparação é o outro.
    comum.enemies[0]!.kind = 'common';
    expect(empurraoDoGolpe(start('cavaleiro_hardware'))).toBeLessThan(empurraoDoGolpe(comum));
  });

  it('não vira boliche: o empurrão não passa do teto de saída', () => {
    const s = start('cavaleiro_hardware');
    s.enemies[0]!.kind = 'common';
    // SAIDA_MAX (1,6 casa) × atrito (8) é o maior empurrão que a saída de área pode pedir.
    expect(empurraoDoGolpe(s)).toBeLessThanOrEqual(1.6 * 8 + 0.001);
  });

  it('o monstro não fica dentro do herói depois de apanhar', () => {
    const s = start('cavaleiro_hardware');
    s.enemies[0]!.kind = 'common';
    const e = grudar(s);
    step(s, { ...IDLE_INPUT, attack: true, aim: { x: e.x, y: e.y } }, DT);
    for (let t = 0; t < 0.4; t += DT) step(s, { ...IDLE_INPUT, aim: { x: e.x, y: e.y } }, DT);
    expect(Math.hypot(e.x - s.hero.x, e.y - s.hero.y)).toBeGreaterThan(0.2);
  });
});
