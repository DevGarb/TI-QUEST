import type { Attributes, Character, XpLedgerEntry } from './types';
import { CLASSES } from './classes';
import { skillAttributeBonus } from './skillTree';

/**
 * Curva de XP [PROPOSTO — pendência D01].
 * XP acumulado para atingir o nível n: 50 * n * (n - 1)
 * Nível 1 = 0, 2 = 100, 3 = 300, 4 = 600, 5 = 1000 ...
 */
export const MAX_LEVEL = 60;

export function xpForLevel(level: number): number {
  const n = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return 50 * n * (n - 1);
}

export function levelFromXp(xp: number): number {
  if (!Number.isFinite(xp) || xp <= 0) return 1;
  // Inverso de 50n(n-1) = xp  →  n = (1 + sqrt(1 + 8xp/100)) / 2
  const n = Math.floor((1 + Math.sqrt(1 + (8 * xp) / 100)) / 2);
  return Math.max(1, Math.min(MAX_LEVEL, n));
}

export type LevelProgress = {
  level: number;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  intoLevel: number;
  needed: number;
  ratio: number;
};

export function levelProgress(xp: number): LevelProgress {
  const safeXp = Math.max(0, xp);
  const level = levelFromXp(safeXp);
  const currentLevelXp = xpForLevel(level);
  const nextLevelXp = level >= MAX_LEVEL ? currentLevelXp : xpForLevel(level + 1);
  const needed = nextLevelXp - currentLevelXp;
  const intoLevel = safeXp - currentLevelXp;
  return {
    level,
    xp: safeXp,
    currentLevelXp,
    nextLevelXp,
    intoLevel,
    needed,
    ratio: needed === 0 ? 1 : Math.min(1, intoLevel / needed),
  };
}

/** XP é derivado exclusivamente do ledger — nunca armazenado no personagem. */
export function totalXp(ledger: XpLedgerEntry[], characterId: string): number {
  return ledger.filter((e) => e.characterId === characterId).reduce((sum, e) => sum + e.amount, 0);
}

/**
 * Atributos = base da classe + 1 ponto por nível acima do 1 + bônus das skills (cap 100) [PROPOSTO].
 * Bônus de skill: ver `skillTree.ts` (T50).
 */
export function computeAttributes(character: Character, level: number): Attributes {
  const base = CLASSES[character.classId].baseAttributes;
  const bonus = Math.max(0, level - 1);
  const skill = skillAttributeBonus(character);
  const out = {} as Attributes;
  for (const [k, v] of Object.entries(base) as [keyof Attributes, number][]) {
    out[k] = Math.min(100, v + bonus + (skill[k] ?? 0));
  }
  return out;
}
