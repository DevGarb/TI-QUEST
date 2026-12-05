/**
 * Níveis de habilidade (1 a 10) dos poderes da classe. O poder é liberado pelo nível do herói (XP do PDI);
 * o nível da habilidade sobe com pontos de habilidade ganhos na caça (recreativo).
 */
import { fibCost } from './fibonacci';
import type { PowerEffect } from './powers';

export const SKILL_MAX = 10;

/** Custo para subir PARA o nível `to`, em Fibonacci (T98): 2→1, 3→2, 4→3, 5→5, 6→8, 7→13, 8→21, 9→34, 10→55. */
export function skillCost(to: number): number {
  if (to <= 1 || to > SKILL_MAX) return Infinity;
  return fibCost(to - 1);
}

/** Tabela antiga (antes da T98). Só serve para devolver pontos de quem subiu habilidade nela. */
export function legacySkillCost(to: number): number {
  if (to <= 1 || to > SKILL_MAX) return 0;
  return to <= 3 ? 1 : to <= 6 ? 2 : to <= 9 ? 3 : 4;
}

/** Pontos para levar uma habilidade do 1 ao 10 (142). */
export const SKILL_COST_TO_MAX = Array.from({ length: SKILL_MAX - 1 }, (_, i) => skillCost(i + 2)).reduce((a, b) => a + b, 0);

export const skillPowerMult = (lvl: number) => 1 + 0.1 * (Math.max(1, lvl) - 1);
export const skillDurationMult = (lvl: number) => 1 + 0.03 * (Math.max(1, lvl) - 1);
export const skillManaMult = (lvl: number) => 1 + 0.03 * (Math.max(1, lvl) - 1);
/** Marco do nível 5: recarga 15% menor. */
export const skillCooldownMult = (lvl: number) => (lvl >= 5 ? 0.85 : 1);

export function skillMilestones(lvl: number): string[] {
  const out: string[] = [];
  if (lvl >= 5) out.push('Nível 5: recarga 15% menor.');
  if (lvl >= 10) out.push('Nível 10: +1 projétil, raio, invocação ou golpe extra (ou +20% de efeito).');
  return out;
}

const scaleSlow = (s: { mult: number; secs: number } | undefined, d: number) => (s ? { mult: s.mult, secs: s.secs * d } : undefined);

/**
 * Aplica nível da habilidade e multiplicador de dano (atributos) a um efeito.
 * `mult` multiplica dano, cura e escudo; a duração cresce 3% por nível; o nível 10 dá um extra.
 */
export function scaleEffect(fx: PowerEffect, lvl: number, mult: number): PowerEffect {
  const m = mult * skillPowerMult(lvl);
  const d = skillDurationMult(lvl);
  const top = lvl >= SKILL_MAX;
  switch (fx.type) {
    case 'projectile':
      return {
        ...fx,
        damage: fx.damage * m * (top && !fx.count ? 1.2 : 1),
        count: fx.count ? fx.count + (top ? 1 : 0) : fx.count,
        dot: fx.dot ? { dps: fx.dot.dps * m, secs: fx.dot.secs * d } : undefined,
        slow: scaleSlow(fx.slow, d),
        root: fx.root ? fx.root * d : undefined,
        mark: fx.mark ? fx.mark * d : undefined,
      };
    case 'nova':
      return { ...fx, damage: fx.damage * m * (top ? 1.2 : 1), stun: fx.stun ? fx.stun * d : undefined, slow: scaleSlow(fx.slow, d), mark: fx.mark ? fx.mark * d : undefined };
    case 'cone':
      return { ...fx, damage: fx.damage * m * (top ? 1.2 : 1), stun: fx.stun ? fx.stun * d : undefined };
    case 'zone':
      return { ...fx, dps: fx.dps * m, secs: fx.secs * d * (top ? 1.2 : 1), heal: fx.heal ? fx.heal * m : undefined, slow: scaleSlow(fx.slow, d) };
    case 'barrage':
      return { ...fx, damage: fx.damage * m, count: fx.count + (top ? 2 : 0), stun: fx.stun ? fx.stun * d : undefined, slow: scaleSlow(fx.slow, d) };
    case 'dash':
      return { ...fx, damage: fx.damage ? fx.damage * m * (top ? 1.2 : 1) : undefined };
    case 'buff':
      return { ...fx, secs: fx.secs * d * (top ? 1.2 : 1) };
    case 'shield':
      return { ...fx, amount: fx.amount * m * (top ? 1.2 : 1), secs: fx.secs * d };
    case 'heal':
      return { ...fx, amount: Math.min(1, fx.amount * skillPowerMult(lvl)), hot: fx.hot ? { perSec: fx.hot.perSec * m, secs: fx.hot.secs * d } : undefined };
    case 'mana':
      return { ...fx, amount: fx.amount * skillPowerMult(lvl) };
    case 'summon':
      return { ...fx, damage: fx.damage * m, secs: fx.secs * d, count: (fx.count ?? 1) + (top ? 1 : 0) };
  }
}

/* ───────── Caça: pontos de habilidade ───────── */

/**
 * Cada abate comum enche 15% da barra (~7 abates = 1 ponto) e tem 5% de chance de ponto extra na hora.
 * Elite = 1 ponto; chamado = 2. Calibrado com o caçador automático para ~2–3 pontos/min (limite diário 30).
 */
/**
 * Ritmo dos pontos de habilidade na caça (T95). Meta: ~0,5 ponto por minuto para quem joga bem (o robô de testes
 * mata 12–18 comuns por minuto), 12 por dia (~25–30 min de caça). Uma habilidade no nível 10 (21 pontos) leva
 * ~2 dias; as quatro, ~7 dias de quem farma todo dia.
 */
export const HUNT_RULES = {
  /** Barra por monstro comum (~40 abates = 1 ponto). */
  commonProgress: 0.025,
  /** Chance de um ponto extra na hora, por abate de comum. */
  luckyChance: 0.004,
  /** Elite: 40% da barra (2,5 elites = 1 ponto). */
  eliteProgress: 0.4,
  ticketPoints: 2,
  dailyCap: 12,
} as const;
