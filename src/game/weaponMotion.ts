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
  /** Ordem dos quadros da animação. Maça e martelo tocam o golpe ao contrário: erguem e esmagam. */
  seq: number[];
  /** Posição, em `seq`, do quadro em que a arma encosta. */
  contact: number;
};

export const ATTACK_MOTION: Record<WeaponId, AttackMotion> = {
  // Corte de baixo para cima com o rastro da própria espada (quadros 3–5).
  espada_escudo: { anim: 'slash', seq: [0, 1, 2, 3, 4, 5], contact: 4 },
  // Ergue por cima da cabeça e esmaga à frente (como a ferramenta martelo do LPC).
  maca_escudo: { anim: 'slash', seq: [5, 5, 4, 1, 0, 0], contact: 4 },
  martelo: { anim: 'slash', seq: [5, 5, 4, 4, 1, 0, 0, 0], contact: 5 },
  lanca: { anim: 'thrust', seq: [0, 1, 2, 3, 4, 5, 6, 7], contact: 4 },
  // A besta mira, dispara (o virote some no quadro 6) e baixa.
  besta: { anim: 'thrust', seq: [1, 2, 3, 4, 5, 6, 7], contact: 5 },
  // O arco puxa a corda até o quadro 8 e solta no 9.
  arco_longo: { anim: 'shoot', seq: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], contact: 9 },
  // Cajados: ergue e aponta para o alvo.
  cajado: { anim: 'thrust', seq: [0, 1, 2, 3, 4, 5, 6, 7], contact: 3 },
  cajado_nodoso: { anim: 'thrust', seq: [0, 1, 2, 3, 4, 5, 6, 7], contact: 3 },
  // Arremesso por cima do ombro.
  frascos: { anim: 'slash', seq: [0, 1, 2, 3, 4, 5], contact: 4 },
  livro: { anim: 'spellcast', seq: [0, 1, 2, 3, 4, 5, 6], contact: 4 },
};

/** Conjurar com cajado (ou atacar de manto, que não tem estocada no LPC): o cajado simples ergue e brilha. */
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
    // Abre e flutua à frente: as páginas viram durante o preparo; no contato brilha e dá um pulinho.
    const frame = v < 0 ? 1 + Math.min(2, Math.floor((p / Math.max(0.001, wf)) * 3)) : cast ? 1 + (Math.floor(p * 9) % 3) : 0;
    const flash = v >= 0 && v < 0.35 ? 1 - v / 0.35 : 0;
    return { ...rest(), float: true, frame, flash, scale: 1 + flash * 0.15 };
  }
  // Frasco: agita (espuma sobe) no preparo, sai da mão no contato e um novo aparece no fim.
  if (v < 0) return { ...rest(), frame: 1 + Math.floor((p / Math.max(0.001, wf)) * 1.99), tilt: -0.4 * (p / Math.max(0.001, wf)) };
  if (v < 0.7) return { ...rest(), hidden: true };
  return { ...rest(), scale: 0.4 + ((v - 0.7) / 0.3) * 0.6 };
}
