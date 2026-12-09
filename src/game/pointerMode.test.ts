import { describe, expect, it } from 'vitest';

import { touchOnly } from './pointerMode';

describe('ponteiro: quando o jogo é de toque', () => {
  it('celular e tablet sem mouse: só ponteiro grosso', () => {
    expect(touchOnly(true, false)).toBe(true);
  });

  it('notebook com tela sensível ao toque e mouse: vale o mouse', () => {
    // O caso que motivou a regra: `(pointer: coarse)` sozinho dava verdadeiro e a arena enchia a tela de botão.
    expect(touchOnly(true, true)).toBe(false);
  });

  it('computador de mesa: nem grosso nem toque', () => {
    expect(touchOnly(false, true)).toBe(false);
  });

  it('sem ponteiro nenhum (TV, leitor de tela): não inventa controle de toque', () => {
    expect(touchOnly(false, false)).toBe(false);
  });
});
