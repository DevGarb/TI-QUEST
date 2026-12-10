/**
 * Cenário da arena em pixel art (arte do time, importada por `tools/import_gpt_art.py`): muro, canto, portão,
 * estandarte e os 4 quadros da tocha. Cada peça é um PNG; enquanto a imagem não chega, o `arenaRenderer`
 * continua desenhando a muralha por código.
 *
 * Desde a T129 entram também o chão e os enfeites dos três cenários de combate (`tools/import_arena_cenarios.py`):
 * a arena cercada do chefe, o campo aberto da caça e o salão da raid. O chão é uma textura de 128×128 = 4 por 4
 * casas, e quem repete ela é o `arenaRenderer`.
 */
import muroArt from '../assets/ui/arena/muro.png';
import muroCantoArt from '../assets/ui/arena/muro_canto.png';
import muroCurtoArt from '../assets/ui/arena/muro_curto.png';
import portaoArt from '../assets/ui/arena/portao.png';
import estandarteArt from '../assets/ui/arena/estandarte.png';
import tocha0 from '../assets/ui/arena/tocha_0.png';
import tocha1 from '../assets/ui/arena/tocha_1.png';
import tocha2 from '../assets/ui/arena/tocha_2.png';
import tocha3 from '../assets/ui/arena/tocha_3.png';
import chaoArena from '../assets/ui/arena/chao_arena.png';
import chaoCampo0 from '../assets/ui/arena/chao_campo_0.png';
import chaoCampo1 from '../assets/ui/arena/chao_campo_1.png';
import chaoCampo2 from '../assets/ui/arena/chao_campo_2.png';
import chaoCampo3 from '../assets/ui/arena/chao_campo_3.png';
import chaoRaid0 from '../assets/ui/arena/chao_raid_0.png';
import chaoRaid1 from '../assets/ui/arena/chao_raid_1.png';
import chaoRaid2 from '../assets/ui/arena/chao_raid_2.png';
import chaoRaid3 from '../assets/ui/arena/chao_raid_3.png';
import propArenaColuna from '../assets/ui/arena/prop_arena_coluna.png';
import propArenaCaixa from '../assets/ui/arena/prop_arena_caixa.png';
import propArenaOssos from '../assets/ui/arena/prop_arena_ossos.png';
import propArenaBraseiro from '../assets/ui/arena/prop_arena_braseiro.png';
import propCampoArbusto from '../assets/ui/arena/prop_campo_arbusto.png';
import propCampoPedra from '../assets/ui/arena/prop_campo_pedra.png';
import propCampoToco from '../assets/ui/arena/prop_campo_toco.png';
import propCampoCerca from '../assets/ui/arena/prop_campo_cerca.png';
import propRaidPilar from '../assets/ui/arena/prop_raid_pilar.png';
import propRaidBraseiro from '../assets/ui/arena/prop_raid_braseiro.png';
import propRaidEscombro from '../assets/ui/arena/prop_raid_escombro.png';
import propRaidPedestal from '../assets/ui/arena/prop_raid_pedestal.png';
import { SCENE_PROP_KINDS, type ArenaScene } from '../domain/arena';

const SRC = {
  muro: muroArt, muro_canto: muroCantoArt, muro_curto: muroCurtoArt,
  portao: portaoArt, estandarte: estandarteArt,
  tocha_0: tocha0, tocha_1: tocha1, tocha_2: tocha2, tocha_3: tocha3,
  chao_arena: chaoArena,
  chao_campo_0: chaoCampo0, chao_campo_1: chaoCampo1, chao_campo_2: chaoCampo2, chao_campo_3: chaoCampo3,
  chao_raid_0: chaoRaid0, chao_raid_1: chaoRaid1, chao_raid_2: chaoRaid2, chao_raid_3: chaoRaid3,
  prop_arena_coluna: propArenaColuna, prop_arena_caixa: propArenaCaixa,
  prop_arena_ossos: propArenaOssos, prop_arena_braseiro: propArenaBraseiro,
  prop_campo_arbusto: propCampoArbusto, prop_campo_pedra: propCampoPedra,
  prop_campo_toco: propCampoToco, prop_campo_cerca: propCampoCerca,
  prop_raid_pilar: propRaidPilar, prop_raid_braseiro: propRaidBraseiro,
  prop_raid_escombro: propRaidEscombro, prop_raid_pedestal: propRaidPedestal,
} as const;

export type ScenePiece = keyof typeof SRC;

/** Quadros da tocha, na ordem em que a chama cresce. */
export const TORCH_FRAMES: ScenePiece[] = ['tocha_0', 'tocha_1', 'tocha_2', 'tocha_3'];

/** Lado da textura de chão, em pixels de arte: 4 por 4 casas de 32 px. */
export const FLOOR_TILE = 128;

/**
 * As texturas de chão de cada cenário. A caça e a raid têm **quatro variantes** do mesmo chão e o
 * `arenaRenderer` sorteia qual delas pinta em cada bloco de 4 por 4 casas (T143): com uma textura só, a caça
 * virava um tapete de grama sem nada e a raid um xadrez azul que competia com monstro e efeito. As quatro
 * têm a mesma beirada, então qualquer uma encosta em qualquer outra sem desenhar linha no chão.
 */
export const FLOOR_OF: Record<ArenaScene, ScenePiece[]> = {
  arena: ['chao_arena'],
  campo: ['chao_campo_0', 'chao_campo_1', 'chao_campo_2', 'chao_campo_3'],
  raid: ['chao_raid_0', 'chao_raid_1', 'chao_raid_2', 'chao_raid_3'],
};


const images = new Map<ScenePiece, HTMLImageElement>();

/** A imagem da peça, ou `null` enquanto ela não terminou de carregar. */
export function piece(name: ScenePiece): HTMLImageElement | null {
  let img = images.get(name);
  if (!img) {
    img = new Image();
    img.src = SRC[name];
    images.set(name, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

/** O chão e os enfeites de um cenário já chegaram? O `arenaRenderer` desenha o chão de uma vez só, então ele
 *  tem de esperar os enfeites também: feito antes, o chão fica pintado e sem nada em cima para sempre. */
export function sceneReady(scene: ArenaScene): boolean {
  for (const chao of FLOOR_OF[scene]) if (!piece(chao)) return false;
  for (const p of SCENE_PROP_KINDS[scene]) if (!piece(p as ScenePiece)) return false;
  return true;
}

/** Só troca a muralha desenhada por código depois que o conjunto todo chegou (nada de meio muro na tela). */
export function sceneryReady(): boolean {
  for (const name of Object.keys(SRC) as ScenePiece[]) if (!piece(name)) return false;
  return true;
}
