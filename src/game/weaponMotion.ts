/**
 * Coreografia do ataque básico de cada arma (puro, sem canvas: testável).
 *
 * Todo golpe tem três tempos: preparo (antecipação), contato e acompanhamento. O contato cai em
 * `wf` = preparo da arma ÷ duração da animação, que é o mesmo instante em que o motor (domain/arena.ts)
 * aplica o dano ou solta o projétil. Assim a espada encosta quando o número de dano aparece, o martelo
 * bate no chão quando a rachadura nasce e a flecha sai quando a corda solta.
 *
 * Ângulos em radianos na tela (0 = direita, y para baixo). Distâncias em fração do tamanho do herói.
 */
import type { WeaponId } from '../domain/types';
import { LPC_ANIM, type LpcAnim } from './lpcComposer';

/** Como a arma é segurada: em pé apontando (along), atravessada (arco) ou flutuando (livro). */
export type Hold = 'along' | 'across' | 'float';

export type Pose = {
  angle: number;
  /** Avanço da arma na direção do ângulo. */
  push: number;
  /** Deslocamento vertical (negativo = para cima). */
  lift: number;
  scale: number;
  /** Quadro na folha da arma (combatSprites.weaponFrames). */
  frame: number;
  /** A arma saiu da mão (frasco arremessado). */
  hidden: boolean;
  /** Ângulos das "sombras" do movimento rápido (rastro da arma). */
  trail: number[];
  /** Avanço do corpo do herói na direção da mira (peso do golpe). */
  lunge: number;
  /** Avanço do escudo (golpe final de quem usa escudo). */
  shieldPush: number;
  /** Brilho na ponta/no livro (0..1). */
  flash: number;
  hold: Hold;
};

/** Animação do corpo (folha LPC) de cada arma e o quadro em que a arma encosta. */
export const BODY_MOTION: Record<WeaponId, { anim: LpcAnim; contact: number }> = {
  espada_escudo: { anim: 'slash', contact: 3 },
  maca_escudo: { anim: 'slash', contact: 3 },
  martelo: { anim: 'slash', contact: 4 },
  frascos: { anim: 'slash', contact: 3 },
  lanca: { anim: 'thrust', contact: 4 },
  besta: { anim: 'thrust', contact: 3 },
  arco_longo: { anim: 'shoot', contact: 9 },
  livro: { anim: 'spellcast', contact: 4 },
  cajado: { anim: 'spellcast', contact: 4 },
  cajado_nodoso: { anim: 'spellcast', contact: 4 },
};

/** Quadro do corpo: do início até o contato durante o preparo; do contato ao fim no acompanhamento. */
export function bodyFrame(anim: LpcAnim, contact: number, p: number, wf: number): number {
  const frames = LPC_ANIM[anim].frames;
  const c = Math.min(frames - 1, contact);
  const f = p < wf ? (p / Math.max(0.001, wf)) * c : c + ((p - wf) / Math.max(0.001, 1 - wf)) * (frames - c);
  return Math.max(0, Math.min(frames - 1, Math.floor(f)));
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t * t;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Ângulo de descanso das armas em pé: inclinada para o lado do rosto. */
export const restAngle = (facing: number) => -Math.PI / 2 + Math.cos(facing) * 0.35;

function base(hold: Hold, angle: number, frame = 0): Pose {
  return { angle, push: 0, lift: 0, scale: 1, frame, hidden: false, trail: [], lunge: 0, shieldPush: 0, flash: 0, hold };
}

/**
 * Golpe em arco: recua um pouco (antecipação), acelera até o contato em `contact` e desacelera até `end`;
 * depois volta devagar para o descanso. Rastro nos instantes rápidos.
 */
function swing(p: number, wf: number, start: number, contact: number, end: number, rest: number, anticip: number): { angle: number; trail: number[]; fast: number } {
  const dir = Math.sign(contact - start) || 1;
  const back = start - dir * anticip;
  if (p < wf) {
    const u = p / Math.max(0.001, wf);
    if (u < 0.55) return { angle: lerp(start, back, easeOut(u / 0.55)), trail: [], fast: 0 };
    const k = easeIn((u - 0.55) / 0.45);
    const angle = lerp(back, contact, k);
    return { angle, trail: k > 0.3 ? [angle - dir * 0.28, angle - dir * 0.56] : [], fast: k };
  }
  const v = (p - wf) / Math.max(0.001, 1 - wf);
  if (v < 0.45) {
    const k = easeOut(v / 0.45);
    const angle = lerp(contact, end, k);
    return { angle, trail: v < 0.3 ? [angle - dir * 0.3, angle - dir * 0.6, angle - dir * 0.9] : [], fast: 1 - v / 0.45 };
  }
  return { angle: lerp(end, rest, easeInOut((v - 0.45) / 0.55) * 0.6), trail: [], fast: 0 };
}

/** Antes do contato: 0; logo depois: 1 decaindo até 0 em `span` do acompanhamento. */
function impulse(p: number, wf: number, span: number): number {
  if (p < wf) return 0;
  const v = (p - wf) / Math.max(0.001, 1 - wf);
  return v < span ? 1 - v / span : 0;
}

/**
 * Pose da arma no ataque básico.
 * @param p progresso da animação (0..1), ou negativo quando parado/andando
 * @param wf fração da animação em que a arma encosta (preparo ÷ duração)
 * @param step golpe do combo (1, 2 ou 3 = finalizador)
 * @param aim ângulo da mira
 * @param facing ângulo para onde o herói olha
 */
export function weaponPose(id: WeaponId, p: number, wf: number, step: number, aim: number, facing: number): Pose {
  const rest = restAngle(facing);
  const fin = step === 3;
  // Lado do golpe: o 2º do combo volta pelo outro lado; armas pesadas passam sempre por cima da cabeça.
  const side = step === 2 ? -1 : 1;
  const over = Math.cos(aim) >= 0 ? 1 : -1;

  if (p < 0) {
    if (id === 'arco_longo') return base('across', facing, 6);
    if (id === 'besta') return base('along', facing);
    if (id === 'livro') return base('float', aim);
    return base('along', rest);
  }

  switch (id) {
    case 'espada_escudo': {
      const w = fin ? 2.3 : 1.7;
      const s = swing(p, wf, aim - side * w, aim, aim + side * (fin ? 2.3 : 1.3), rest, fin ? 0.35 : 0.22);
      const hit = impulse(p, wf, 0.35);
      return { ...base('along', s.angle), trail: s.trail, scale: fin ? 1.12 : 1, lunge: 0.07 * hit, shieldPush: fin ? 0.12 * hit : 0 };
    }
    case 'maca_escudo': {
      const s = swing(p, wf, aim - side * (fin ? 2.2 : 1.3), aim, aim + side * 0.5, rest, 0.35);
      const hit = impulse(p, wf, 0.3);
      return { ...base('along', s.angle), trail: s.trail, push: 0.12 * hit, lunge: 0.06 * hit, shieldPush: fin ? 0.14 * hit : 0 };
    }
    case 'martelo': {
      // Ergue por cima da cabeça e esmaga: preparo longo, contato seco, fica um instante no chão.
      const s = swing(p, wf, aim - over * 2.7, aim, aim + over * 0.15, aim - over * 0.6, 0.25);
      const hit = impulse(p, wf, 0.4);
      const u = p < wf ? p / Math.max(0.001, wf) : 1;
      return { ...base('along', s.angle), trail: s.trail, scale: fin ? 1.18 : 1.05, lift: p < wf ? -0.12 * easeOut(u) : 0, push: 0.18 * hit, lunge: 0.1 * hit };
    }
    case 'lanca': {
      // Recolhe e estoca em linha reta; o finalizador vai mais longe.
      let push: number;
      if (p < wf) push = -0.22 * easeOut(p / Math.max(0.001, wf));
      else {
        const v = (p - wf) / Math.max(0.001, 1 - wf);
        const peak = fin ? 0.85 : 0.6;
        push = v < 0.25 ? lerp(-0.22, peak, easeOut(v / 0.25)) : lerp(peak, 0, easeInOut((v - 0.25) / 0.75));
      }
      return { ...base('along', aim), push, lunge: Math.max(0, push) * 0.15, trail: push > 0.3 ? [aim] : [] };
    }
    case 'besta': {
      // Firma na mira, dispara (coice para trás e para cima) e recarrega.
      const kick = impulse(p, wf, 0.5);
      const v = p < wf ? -1 : (p - wf) / Math.max(0.001, 1 - wf);
      const frame = v < 0 ? 0 : v < 0.45 ? 1 : v < 0.9 ? 2 : 0;
      return { ...base('along', aim - over * 0.35 * kick), push: p < wf ? 0.04 * (p / wf) : -0.18 * kick, frame, flash: kick > 0.7 ? 1 : 0 };
    }
    case 'arco_longo': {
      // Puxa a corda até a orelha (quadros 0–3), solta e a corda vibra (4–5), volta a ficar parada (6).
      const v = p < wf ? -1 : (p - wf) / Math.max(0.001, 1 - wf);
      const frame = v < 0 ? Math.min(3, Math.floor((p / Math.max(0.001, wf)) * 4)) : v < 0.15 ? 4 : v < 0.3 ? 5 : 6;
      return { ...base('across', aim), frame, push: v < 0 ? -0.05 * (p / wf) : 0.04 * impulse(p, wf, 0.3) };
    }
    case 'frascos': {
      // Arremesso por cima: leva o frasco para trás da cabeça, lança e um novo aparece na mão.
      const s = swing(p, wf, aim - over * 2.4, aim, aim + over * 0.6, rest, 0.2);
      const v = p < wf ? -1 : (p - wf) / Math.max(0.001, 1 - wf);
      const back = v >= 0.7 ? (v - 0.7) / 0.3 : 0;
      return { ...base('along', s.angle), trail: v < 0 ? s.trail : [], hidden: v >= 0 && v < 0.7, scale: v >= 0.7 ? 0.4 + back * 0.6 : 1, frame: v < 0 ? 1 + Math.floor((p / wf) * 1.99) : 0, lift: p < wf ? -0.08 : 0 };
    }
    case 'livro': {
      // As páginas viram durante o preparo; no contato o livro brilha e dá um pulinho.
      const v = p < wf ? -1 : (p - wf) / Math.max(0.001, 1 - wf);
      const frame = v < 0 ? 1 + Math.min(2, Math.floor((p / Math.max(0.001, wf)) * 3)) : 0;
      const flash = v >= 0 && v < 0.35 ? 1 - v / 0.35 : 0;
      return { ...base('float', aim), frame, flash, scale: 1 + flash * 0.15, push: 0.08 * flash };
    }
    case 'cajado':
    case 'cajado_nodoso': {
      // Ergue o cajado (o orbe/as ondas acendem) e aponta para o alvo no disparo.
      const upright = -Math.PI / 2 + Math.cos(facing) * 0.1;
      const point = lerp(upright, aim, 0.55);
      if (p < wf) {
        const u = p / Math.max(0.001, wf);
        return { ...base('along', lerp(rest, upright, easeOut(u))), lift: -0.12 * easeOut(u), frame: 1 };
      }
      const v = (p - wf) / Math.max(0.001, 1 - wf);
      const hit = impulse(p, wf, 0.35);
      return { ...base('along', v < 0.2 ? lerp(upright, point, easeOut(v / 0.2)) : lerp(point, rest, easeInOut((v - 0.2) / 0.8))), push: 0.15 * hit, frame: hit > 0 ? 2 : 0, flash: hit, lift: -0.12 * (1 - clamp01(v * 2)) };
    }
  }
}

/** Pose ao conjurar um poder: armas em pé erguidas, livro e cajados brilhando no meio da conjuração. */
export function castPose(id: WeaponId, p: number, aim: number, facing: number): Pose {
  const glow = Math.max(0, 1 - Math.abs(p - 0.5) / 0.25);
  if (id === 'livro') return { ...base('float', aim), frame: 1 + (Math.floor(p * 6) % 3), flash: glow, scale: 1 + glow * 0.12 };
  if (id === 'arco_longo') return base('across', aim, 6);
  if (id === 'besta') return base('along', aim);
  const up = -Math.PI / 2 + Math.cos(facing) * 0.2;
  return { ...base('along', up), lift: -0.1 * Math.sin(Math.PI * clamp01(p)), frame: glow > 0.3 ? 2 : 1, flash: id === 'cajado' || id === 'cajado_nodoso' ? glow : 0 };
}
