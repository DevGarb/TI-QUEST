import { afterEach, describe, expect, it } from 'vitest';
import { instalaCursorClique } from './cursorClique';

let desfaz: (() => void) | null = null;

afterEach(() => {
  desfaz?.();
  desfaz = null;
});

describe('quadro de clique do ponteiro', () => {
  it('marca o documento enquanto o botao esquerdo esta apertado', () => {
    desfaz = instalaCursorClique(document);
    document.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    expect(document.documentElement.classList.contains('clicando')).toBe(true);
    document.dispatchEvent(new MouseEvent('mouseup'));
    expect(document.documentElement.classList.contains('clicando')).toBe(false);
  });

  it('nao marca no botao direito, que no jogo e esquiva e nao clique', () => {
    desfaz = instalaCursorClique(document);
    document.dispatchEvent(new MouseEvent('mousedown', { button: 2 }));
    expect(document.documentElement.classList.contains('clicando')).toBe(false);
  });

  it('solta a marca quando o ponteiro sai da pagina', () => {
    desfaz = instalaCursorClique(document);
    document.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    document.dispatchEvent(new MouseEvent('mouseleave'));
    expect(document.documentElement.classList.contains('clicando')).toBe(false);
  });

  it('desinstalar para de marcar e limpa o que ficou', () => {
    const fim = instalaCursorClique(document);
    document.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    fim();
    expect(document.documentElement.classList.contains('clicando')).toBe(false);
    document.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    expect(document.documentElement.classList.contains('clicando')).toBe(false);
  });
});
