/**
 * Que tipo de ponteiro o aparelho tem — a regra fica num lugar só.
 *
 * Antes cada tela perguntava `(pointer: coarse)` por conta própria, e isso sozinho não quer dizer celular:
 * notebook com tela sensível ao toque responde "coarse" mesmo com o mouse na mão, e aí a arena desenhava o
 * botão redondo da arma e o da esquiva por cima do jogo de quem joga de teclado. O ponteiro **fino** é o que
 * decide: se existe mouse ou caneta, o jogo é de teclado e mouse, tenha o aparelho toque ou não.
 *
 * Avaliado uma vez, no carregamento: plugar um mouse no meio da partida só vale na próxima recarga, que é o
 * mesmo que o jogo já fazia — trocar os controles no meio da luta seria pior que esperar o F5.
 */

/** Regra pura, para teste: toque de verdade é ponteiro grosso **sem** nenhum ponteiro fino disponível. */
export function touchOnly(coarse: boolean, fine: boolean): boolean {
  return coarse && !fine;
}

function detect(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return touchOnly(window.matchMedia('(pointer: coarse)').matches, window.matchMedia('(any-pointer: fine)').matches);
}

/** Aparelho só de toque (celular, tablet sem mouse): mostra direcional, botão de arma e botão de esquiva. */
export const IS_TOUCH = detect();
