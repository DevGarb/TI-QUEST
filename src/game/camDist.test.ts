import { describe, expect, it } from 'vitest';
import { camDist } from './village3d';

/**
 * A distância da câmera da vila já foi `aspect < 1 ? 26 : 20`: um pixel a mais de altura na janela e a vila
 * inteira mudava de zoom de uma vez só. Estes testes travam a versão contínua.
 */
describe('camDist', () => {
  it('mantém o enquadramento de sempre em tela deitada', () => {
    expect(camDist(16 / 9)).toBeCloseTo(20, 1);
    expect(camDist(1)).toBeCloseTo(20, 1);
  });

  it('recua em tela de celular em pé, como antes', () => {
    expect(camDist(0.5)).toBeCloseTo(26.1, 1);
  });

  it('não dá salto ao redor de aspecto 1', () => {
    const antes = camDist(0.99);
    const depois = camDist(1.01);
    expect(Math.abs(antes - depois)).toBeLessThan(0.05);
  });

  it('nunca aproxima mais do que o enquadramento base', () => {
    for (const a of [0.3, 0.6, 0.9, 1, 1.5, 2, 3.5]) expect(camDist(a)).toBeGreaterThanOrEqual(19.9);
  });

  it('cresce sem degrau conforme a tela afina', () => {
    // Passo de 0,001 no aspecto nunca pode mexer mais que 0,2 na distância: é isso que o `? 26 : 20` quebrava,
    // com um salto de 6 unidades entre dois tamanhos de janela vizinhos.
    let anterior = camDist(2);
    for (let a = 2; a >= 0.3; a -= 0.001) {
      const d = camDist(a);
      expect(d).toBeGreaterThanOrEqual(anterior - 1e-9);
      expect(d - anterior).toBeLessThan(0.2);
      anterior = d;
    }
  });

  it('aguenta aspecto inválido sem explodir', () => {
    expect(Number.isFinite(camDist(0))).toBe(true);
    expect(Number.isFinite(camDist(Number.NaN))).toBe(true);
  });
});
