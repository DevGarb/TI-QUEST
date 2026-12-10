/**
 * Cursor da arena (T144). A cruz do navegador (`crosshair`) sumia no cenário e o time reclamou que não
 * achava o ponteiro. A luva de couro do resto da interface mora no `body`, em `index.css`, porque menu e
 * painel abrem em portal e ali um estilo preso à tela da vila não chega.
 *
 * A espada tem dois quadros — parada e no golpe — que a Arena alterna no clique, para o ataque ter resposta
 * na mão de quem joga. Trocar o valor de `cursor` é o jeito de animar um cursor: o sistema desenha o
 * ponteiro fora da página, então nenhuma animação de CSS chega nele.
 *
 * Arte do time (`tools/import_cursores.py`), 48x48 com alfa, apontando para cima à esquerda e com o ponto
 * quente na ponta (3,3). Começou em 32x32 e era pequena demais para se reconhecer o desenho. Uma mira por
 * arma e um ponteiro por classe foram tentados antes e descartados: dez desenhos confundiam mais.
 */
import espada from '../assets/ui/cursores/mao_espada.png';
import espadaGolpe from '../assets/ui/cursores/mao_espada_golpe.png';

/** Ponteiro da arena, parado. */
export const CURSOR_ARENA = `url(${espada}) 3 3, crosshair`;

/** Ponteiro da arena no instante do clique. */
export const CURSOR_ARENA_GOLPE = `url(${espadaGolpe}) 3 3, crosshair`;

/** Quanto o quadro do golpe fica na tela, em ms. Curto: é resposta ao clique, não animação de fundo. */
export const GOLPE_MS = 110;
