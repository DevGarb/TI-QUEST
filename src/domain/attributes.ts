/**
 * Atributos de combate (recreativos): Força, Agilidade, Vitalidade, Inteligência e Destreza.
 * O jogador distribui pontos; os atributos da TI (PDI) continuam separados e não são distribuídos.
 *
 * Pontos (T105): o herói começa com os atributos zerados e 40 pontos para distribuir; ganha mais com o nível (+2),
 * o fechamento do mês (até 21), os marcos do PDI (+3) e a caça/raid (barra própria, até 4 por dia). Cada ponto custa 1
 * (sem Fibonacci: o custo crescente é só das habilidades). Os efeitos têm retorno decrescente: bônus = máx × x / (x + k).
 * Heróis de antes da T105 continuam com a base da classe até escolherem começar do zero (uma vez, grátis).
 */
import type { ClassId, WeaponId } from './types';

export type CombatAttr = 'for' | 'agi' | 'vit' | 'int' | 'des';
export const COMBAT_ATTRS: CombatAttr[] = ['for', 'agi', 'vit', 'int', 'des'];
export const COMBAT_ATTR_LABEL: Record<CombatAttr, string> = { for: 'Força', agi: 'Agilidade', vit: 'Vitalidade', int: 'Inteligência', des: 'Destreza' };
export const COMBAT_ATTR_HINT: Record<CombatAttr, string> = {
  for: 'Dano de espada, martelo, lança e maça.',
  agi: 'Velocidade de ataque e recarga da esquiva.',
  vit: 'Vida máxima e redução de dano.',
  int: 'Dano de livro e cajados, dano de todos os poderes e mana máxima.',
  des: 'Dano de arco, besta e frascos e chance de crítico.',
};

export type CombatAttrs = Record<CombatAttr, number>;

export const MONTH_MAX_POINTS = 21;
export const PDI_MILESTONE_POINTS = 3;
/** Pontos de atributo por nível do herói acima do 1º (T98): o XP do PDI também fortalece o herói. */
export const ATTR_POINTS_PER_LEVEL = 2;

/** Pontos para distribuir ao criar o herói (T105). */
export const START_ATTR_POINTS = 40;
/** Atributo cai na caça e na raid (T105): barra própria, mais lenta que a de habilidade. */
export const ATTR_HUNT_RULES = {
  /** Barra por monstro comum (~125 abates = 1 ponto). */
  commonProgress: 0.008,
  /** Elite: 15% da barra. */
  eliteProgress: 0.15,
  /** Chamado derrotado (Campo ou raid): 1 ponto. */
  ticketPoints: 1,
  dailyCap: 4,
} as const;

/** Cada ponto num atributo custa 1 (T105: sem Fibonacci; o custo crescente é só das habilidades). Pontos gastos com tudo o que já foi distribuído. */
export function attrSpent(a: Partial<CombatAttrs>): number {
  return COMBAT_ATTRS.reduce((n, k) => n + Math.max(0, a[k] ?? 0), 0);
}

/** Base de cada classe (soma 40). */
export const CLASS_BASE_ATTRS: Record<ClassId, CombatAttrs> = {
  arquimago: { for: 2, agi: 6, vit: 6, int: 18, des: 8 },
  guardiao_firewall: { for: 14, agi: 6, vit: 14, int: 2, des: 4 },
  cacador_bugs: { for: 4, agi: 10, vit: 6, int: 4, des: 16 },
  ferreiro_codigo: { for: 16, agi: 4, vit: 12, int: 4, des: 4 },
  druida_redes: { for: 4, agi: 6, vit: 8, int: 16, des: 6 },
  paladino_suporte: { for: 12, agi: 4, vit: 16, int: 6, des: 2 },
  alquimista_dados: { for: 2, agi: 6, vit: 6, int: 10, des: 16 },
  arqueiro_nuvem: { for: 4, agi: 10, vit: 6, int: 2, des: 18 },
  oraculo_ia: { for: 2, agi: 8, vit: 6, int: 18, des: 6 },
  cavaleiro_hardware: { for: 14, agi: 8, vit: 12, int: 2, des: 4 },
};

export const EMPTY_ATTRS: CombatAttrs = { for: 0, agi: 0, vit: 0, int: 0, des: 0 };

export function sumAttrs(a: Partial<CombatAttrs>): number {
  return COMBAT_ATTRS.reduce((n, k) => n + (a[k] ?? 0), 0);
}

/** Pontos distribuídos (+ a base da classe, para quem ainda não começou do zero). */
export function totalAttrs(classId: ClassId, allocated: Partial<CombatAttrs> = {}, withBase = true): CombatAttrs {
  const base = withBase ? CLASS_BASE_ATTRS[classId] : EMPTY_ATTRS;
  const out = { ...EMPTY_ATTRS };
  for (const k of COMBAT_ATTRS) out[k] = base[k] + (allocated[k] ?? 0);
  return out;
}

const curve = (max: number, k: number, x: number) => (max * Math.max(0, x)) / (Math.max(0, x) + k);

/** Armas que escalam com cada atributo. */
const MAGIC: WeaponId[] = ['livro', 'cajado', 'cajado_nodoso'];
const RANGED: WeaponId[] = ['arco_longo', 'besta', 'frascos'];

/** Efeitos de combate calculados a partir dos atributos (todos em fração, ex.: 0.25 = +25%). */
export type CombatStats = {
  /** Multiplicador de dano do ataque básico (depende do tipo de arma). */
  basicMult: number;
  /** Multiplicador de dano, cura e escudo dos poderes. */
  powerMult: number;
  critBonus: number;
  bonusMana: number;
  bonusHp: number;
  attackSpeed: number;
  rollCooldownMult: number;
  damageReduction: number;
};

export function combatStats(attrs: CombatAttrs, weapon: WeaponId): CombatStats {
  const melee = curve(1.5, 100, attrs.for);
  const ranged = curve(1.5, 100, attrs.des);
  const magic = curve(1.5, 100, attrs.int);
  const basic = MAGIC.includes(weapon) ? magic : RANGED.includes(weapon) ? ranged : melee;
  return {
    basicMult: 1 + basic,
    powerMult: 1 + magic,
    critBonus: curve(0.2, 150, attrs.des),
    bonusMana: attrs.int * 3,
    bonusHp: attrs.vit * 6,
    attackSpeed: 1 + curve(0.6, 120, attrs.agi),
    rollCooldownMult: 1 - curve(0.3, 120, attrs.agi),
    damageReduction: curve(0.4, 150, attrs.vit),
  };
}

/** Custo de cada redistribuição (moedas): 50, 100, 200, 400… */
export function respecCost(timesDone: number): number {
  return 50 * 2 ** Math.max(0, timesDone);
}

/** Pontos de um mês: dias úteis menos faltas injustificadas (o motivo nunca é registrado). */
export function monthPoints(unjustifiedAbsences: number): number {
  return Math.max(0, MONTH_MAX_POINTS - Math.max(0, Math.floor(unjustifiedAbsences)));
}
