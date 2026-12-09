/**
 * Coreografia do ataque básico de cada arma (puro, sem canvas: testável).
 *
 * As armas LPC (espada, maça, martelo, lança, besta, arco e cajados) são desenhadas quadro a quadro junto
 * com o corpo: aqui só se escolhe a animação do corpo, a ordem dos quadros e qual deles é o CONTATO. O
 * contato cai em `wf` = preparo da arma ÷ duração da animação, o mesmo instante em que o motor
 * (domain/arena.ts) aplica o dano ou solta o projétil.
 *
 * Livro e frascos não existem no LPC: são desenhados por código, presos à posição real da mão
 * (lpcWeapons.handAt) e animados por `heldPose`.
 */
import type { WeaponId } from '../domain/types';
import type { LpcAnim } from './lpcComposer';

export type AttackMotion = {
  /** Animação LPC do corpo (e da arma). */
  anim: LpcAnim;
  /** Ordem dos quadros da animação. O martelo toca o golpe ao contrário, porque a folha dele é de ferramenta. */
  seq: number[];
  /** Posição, em `seq`, do quadro em que a arma encosta. */
  contact: number;
};

export const ATTACK_MOTION: Record<WeaponId, AttackMotion> = {
  // Corte de baixo para cima com o rastro da própria espada (quadros 3–5), e **volta à guarda** no fim (quadro 0).
  // Sem esse último quadro o acompanhamento inteiro caía no 5, que é o desenho do rastro: a meia-lua ficava parada
  // na tela por uns 150 ms, como se tivesse travado. O contato continua no índice 4, no mesmo instante de antes.
  espada_escudo: { anim: 'slash', seq: [0, 1, 2, 3, 4, 5, 0], contact: 4 },
  // Ergue por cima do ombro e esmaga à frente, com o rastro no quadro 4. A maça tocava ao contrário, como o
  // martelo, e isso só fazia sentido para a folha de ferramenta do martelo: aqui a folha tem os 6 quadros
  // desenhados, e os 2 e 3 (a maça descendo) ficavam de fora. Pior, o contato caía no quadro 0, que é a guarda —
  // a pancada acertava com a maça em descanso, o rastro piscava 25 ms antes dela, e o resto do golpe eram 320 ms
  // parados na guarda. O quadro do impacto vem **dobrado**: a maça é pesada e fica 135 ms na pancada, enquanto a
  // espada já saiu de lá em 85 ms.
  maca_escudo: { anim: 'slash', seq: [0, 1, 2, 3, 4, 4, 5, 0], contact: 4 },
  // Os quadros 2 e 3 do martelo **não existem** na folha do LPC (a ferramenta só foi desenhada nos quadros
  // 0, 1, 4 e 5), então a ordem anda por 5 → 4 → 1 → 0. Dois defeitos saíram daqui:
  // 1. o quadro 1, o único com o rastro da pancada, tinha uma vaga só no preparo e o `windup` pesado (2.1) a
  //    espremia em ~17 ms — na prática o martelo pulava de erguido para o chão sem desenhar o golpe. Agora são
  //    duas vagas (~37 ms, uns dois quadros a 60 fps);
  // 2. o acompanhamento era três cópias do quadro 0, o martelo no chão, e a pancada ficava congelada. Agora ele
  //    **volta a erguer** (4, 5), a mesma pose em que o golpe começa, então o próximo ataque não dá salto.
  // O contato continua no índice 5, no mesmo instante de antes.
  martelo: { anim: 'slash', seq: [5, 5, 4, 1, 1, 0, 0, 4, 5], contact: 5 },
  lanca: { anim: 'thrust', seq: [0, 1, 2, 3, 4, 5, 6, 7], contact: 4 },
  // A besta mira, dispara (o virote some no quadro 6, e é aí que o motor solta o de verdade) e **recarrega**:
  // baixa (7, 0) e volta armada (1). A ordem antiga gastava cinco vagas nos 120 ms do preparo, e como a besta
  // sobe sem peso (`windup` 0.5, em `animStyle`) as duas primeiras duravam 5 ms e 15 ms — ninguém via a besta
  // subir. Depois o disparo ficava 330 ms parado em dois quadros. Agora a mira vem dobrada (duas vagas no mesmo
  // quadro 3, 30 ms), nenhum quadro dura menos que isso, e os 330 ms do fim são a recarga, uns 82 ms por quadro.
  besta: { anim: 'thrust', seq: [3, 3, 4, 5, 6, 7, 0, 1], contact: 4 },
  // O arco puxa a corda até o quadro 8 e solta no 9.
  arco_longo: { anim: 'shoot', seq: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], contact: 9 },
  // Cajados: as duas mãos apontam o cajado para o alvo, a magia sai da ponta e o cajado volta (sem pular para a
  // vertical). Com manto (sem estocada no LPC) e ao conjurar, o renderer usa o STAFF_CAST com o cajado levitando.
  cajado: { anim: 'thrust', seq: [0, 1, 2, 3, 3, 2, 1, 0], contact: 3 },
  // O nodoso não recolhe no fim: a madeira viva fica estendida enquanto as folhas caem (e balança, em animStyle).
  cajado_nodoso: { anim: 'thrust', seq: [0, 1, 2, 3, 3, 3, 2, 1], contact: 3 },
  // Arremesso por cima do ombro: puxa o braço para trás (quadros 4–5) e solta jogando para a frente.
  frascos: { anim: 'slash', seq: [4, 5, 5, 2, 1, 0], contact: 3 },
  // Livro: fica aberto na mão junto ao peito; o outro braço se estica e a magia sai da mão (pose de disparo do LPC).
  livro: { anim: 'shoot', seq: [1, 2, 3, 4, 5, 6, 7, 10, 11, 12], contact: 4 },
};

/** Conjurar poder com cajado ou frascos: os braços se erguem (o cajado levita e a gema acende no renderer). */
export const STAFF_CAST: AttackMotion = { anim: 'spellcast', seq: [0, 1, 2, 3, 4, 5, 6], contact: 4 };

/** Índice em `seq`: do início ao contato durante o preparo; do contato ao fim no acompanhamento. */
export function seqIndex(len: number, contact: number, p: number, wf: number): number {
  const c = Math.min(len - 1, contact);
  const f = p < wf ? (p / Math.max(0.001, wf)) * c : c + ((p - wf) / Math.max(0.001, 1 - wf)) * (len - c);
  return Math.max(0, Math.min(len - 1, Math.floor(f)));
}

/** Pose de um objeto segurado (livro ou frasco) em relação à mão. Distâncias em fração do tamanho do herói. */
export type HeldPose = {
  /** Deslocamento a partir da mão. */
  dx: number;
  dy: number;
  scale: number;
  /** Inclinação (rad). */
  tilt: number;
  /** Saiu da mão (frasco arremessado). */
  hidden: boolean;
  /** Quadro na folha do objeto (combatSprites.weaponFrames). */
  frame: number;
  /** Brilho (0..1). */
  flash: number;
  /** Flutua à frente (livro conjurando), em vez de ficar na mão. */
  float: boolean;
};

const rest = (): HeldPose => ({ dx: 0, dy: 0, scale: 1, tilt: 0, hidden: false, frame: 0, flash: 0, float: false });

/**
 * @param p progresso da animação (0..1), ou negativo parado/andando
 * @param wf fração da animação em que a arma encosta
 * @param cast conjurando um poder
 */
export function heldPose(id: 'livro' | 'frascos', p: number, wf: number, cast = false): HeldPose {
  if (p < 0) return rest();
  const v = p < wf ? -1 : (p - wf) / Math.max(0.001, 1 - wf);
  if (id === 'livro') {
    // Aberto na mão junto ao peito: as páginas viram no preparo e brilham quando a outra mão dispara.
    const frame = v < 0 ? 1 + Math.min(2, Math.floor((p / Math.max(0.001, wf)) * 3)) : cast ? 1 + (Math.floor(p * 9) % 3) : 1;
    const flash = v >= 0 && v < 0.35 ? 1 - v / 0.35 : 0;
    return { ...rest(), frame, flash, scale: 1.1 + flash * 0.1 };
  }
  // Frasco: agita (espuma sobe) no preparo, sai da mão no contato e um novo aparece no fim.
  if (v < 0) return { ...rest(), frame: 1 + Math.floor((p / Math.max(0.001, wf)) * 1.99), tilt: -0.4 * (p / Math.max(0.001, wf)) };
  if (v < 0.7) return { ...rest(), hidden: true };
  return { ...rest(), scale: 0.4 + ((v - 0.7) / 0.3) * 0.6 };
}
