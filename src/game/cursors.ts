/**
 * Cursores do jogo (T144). A cruz do navegador (`crosshair`) sumia no cenário e o time reclamou que não
 * achava o ponteiro. São dois, e só dois: a luva de couro apontando na vila e a espada curta na arena.
 *
 * A espada tem dois quadros — parada e no golpe — que a Arena alterna no clique, para o ataque ter resposta
 * na mão de quem joga. Trocar o valor de `cursor` é o jeito de animar um cursor: o sistema desenha o
 * ponteiro fora da página, então nenhuma animação de CSS chega nele.
 *
 * Arte do time (`tools/import_cursores.py`), 32x32 com alfa, apontando para cima à esquerda e com o ponto
 * quente na ponta (2,2). Uma mira por arma e um ponteiro por classe foram tentados antes e descartados:
 * dez desenhos diferentes confundiam mais do que ajudavam.
 */
import luva from '../assets/ui/cursores/mao_luva.png';
import espada from '../assets/ui/cursores/mao_espada.png';
import espadaGolpe from '../assets/ui/cursores/mao_espada_golpe.png';

/** Ponteiro da vila: luva de couro com o indicador apontando. */
export const CURSOR_VILA = `url(${luva}) 2 2, default`;

/** Ponteiro da arena, parado. */
export const CURSOR_ARENA = `url(${espada}) 2 2, crosshair`;

/** Ponteiro da arena no instante do clique. */
export const CURSOR_ARENA_GOLPE = `url(${espadaGolpe}) 2 2, crosshair`;

/** Quanto o quadro do golpe fica na tela, em ms. Curto: é resposta ao clique, não animação de fundo. */
export const GOLPE_MS = 110;
