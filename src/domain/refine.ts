/**
 * Refino do Ferreiro: cada peça que o herói tem (equipamento ou arma) sobe de +0 a +5 gastando o material do
 * tipo dela e moedas. Cada nível aumenta os bônus da peça (equipamento) ou o dano (arma).
 *
 * O Mestre ajusta a tabela (preço e benefício de cada nível) no Console → Ferreiro. A tabela vale para todos:
 * preço novo vale para o próximo refino; benefício novo vale na hora para as peças já refinadas.
 * Recreativo, como o resto do Ferreiro: só vale na arena e na caça, nunca vira XP nem avaliação.
 */
import type { GearBonus, GearSlot } from './gear';
import type { MaterialId } from './materials';

export const REFINE_MAX = 5;

/** Um nível da tabela. `gear` e `weapon` são o total acumulado até este nível (0.3 = +30%). */
export type RefineStep = { gold: number; materials: number; gear: number; weapon: number };
/** Cinco linhas: índice 0 = +1, …, índice 4 = +5. */
export type RefineTable = RefineStep[];

/** Tabela inicial [PROPOSTO — balancear no piloto]. */
export const DEFAULT_REFINE: RefineTable = [
  { gold: 20, materials: 1, gear: 0.1, weapon: 0.04 },
  { gold: 40, materials: 2, gear: 0.2, weapon: 0.08 },
  { gold: 80, materials: 3, gear: 0.3, weapon: 0.12 },
  { gold: 150, materials: 4, gear: 0.4, weapon: 0.16 },
  { gold: 250, materials: 5, gear: 0.5, weapon: 0.2 },
];

/** Tetos do que o Mestre pode digitar (um erro de digitação não deixa o herói invencível). */
export const REFINE_LIMITS = { gold: 9999, materials: 99, gear: 1, weapon: 0.5 } as const;

/** Material que cada tipo de peça pede. */
export const REFINE_MATERIAL: Record<GearSlot | 'arma', MaterialId> = {
  arma: 'mat_arma', elmo: 'mat_elmo', armadura: 'mat_armadura', luvas: 'mat_luvas', botas: 'mat_botas', capa: 'mat_capa', amuleto: 'mat_amuleto', anel: 'mat_anel',
};

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Confere a tabela do Mestre. Devolve o motivo do erro (para a tela e para o servidor) ou null se estiver certa. */
export function refineTableError(v: unknown): string | null {
  if (!Array.isArray(v) || v.length !== REFINE_MAX) return `A tabela precisa ter ${REFINE_MAX} níveis.`;
  for (let i = 0; i < v.length; i++) {
    const s = v[i] as Partial<RefineStep> | null;
    const lv = `+${i + 1}`;
    if (!s || typeof s !== 'object') return `Nível ${lv} está vazio.`;
    if (!isNum(s.gold) || !Number.isInteger(s.gold) || s.gold < 0 || s.gold > REFINE_LIMITS.gold) return `Moedas do ${lv}: um número inteiro de 0 a ${REFINE_LIMITS.gold}.`;
    if (!isNum(s.materials) || !Number.isInteger(s.materials) || s.materials < 0 || s.materials > REFINE_LIMITS.materials) return `Materiais do ${lv}: um número inteiro de 0 a ${REFINE_LIMITS.materials}.`;
    if (!isNum(s.gear) || s.gear < 0 || s.gear > REFINE_LIMITS.gear) return `Benefício do equipamento no ${lv}: de 0% a ${REFINE_LIMITS.gear * 100}%.`;
    if (!isNum(s.weapon) || s.weapon < 0 || s.weapon > REFINE_LIMITS.weapon) return `Benefício da arma no ${lv}: de 0% a ${REFINE_LIMITS.weapon * 100}%.`;
    const before = v[i - 1] as RefineStep | undefined;
    if (before && (s.gear < before.gear || s.weapon < before.weapon)) return `O ${lv} não pode dar menos benefício que o +${i}.`;
  }
  return null;
}

/** A tabela só com os campos conhecidos, ou null se não passar na conferência. Percentuais com 3 casas. */
export function validRefineTable(v: unknown): RefineTable | null {
  if (refineTableError(v) !== null) return null;
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  return (v as RefineStep[]).map((s) => ({ gold: s.gold, materials: s.materials, gear: r3(s.gear), weapon: r3(s.weapon) }));
}

/** Nível guardado no save, sempre entre 0 e +5. */
export function refineLevel(levels: Partial<Record<string, number>> | undefined, id: string): number {
  const n = levels?.[id];
  return isNum(n) ? Math.min(REFINE_MAX, Math.max(0, Math.floor(n))) : 0;
}

/** O que custa subir do nível atual para o próximo, ou null se já está no máximo. */
export function refineCost(table: RefineTable, level: number): { gold: number; materials: number } | null {
  const step = table[level];
  return level >= REFINE_MAX || !step ? null : { gold: step.gold, materials: step.materials };
}

/** Moedas e materiais gastos para chegar a um nível pela tabela atual (o servidor confere o refino por aqui). */
export function refineInvested(table: RefineTable, level: number): { gold: number; materials: number } {
  let gold = 0;
  let materials = 0;
  for (let i = 0; i < Math.min(level, REFINE_MAX); i++) { gold += table[i]?.gold ?? 0; materials += table[i]?.materials ?? 0; }
  return { gold, materials };
}

/** Benefício acumulado do nível (0 no +0). */
export const refineGearPct = (table: RefineTable, level: number) => (level > 0 ? table[Math.min(level, REFINE_MAX) - 1]?.gear ?? 0 : 0);
export const refineWeaponPct = (table: RefineTable, level: number) => (level > 0 ? table[Math.min(level, REFINE_MAX) - 1]?.weapon ?? 0 : 0);

/** Bônus da peça com o refino: vida e mana em número inteiro; o resto em fração com 3 casas. */
export function refinedBonus(bonus: GearBonus, table: RefineTable, level: number): GearBonus {
  const m = 1 + refineGearPct(table, level);
  if (m === 1) return bonus;
  const out: GearBonus = {};
  for (const [k, v] of Object.entries(bonus) as [keyof GearBonus, number][]) {
    out[k] = k === 'hp' || k === 'mana' ? Math.round(v * m) : Math.round(v * m * 1000) / 1000;
  }
  return out;
}

/** Nome com o nível na frente da raridade: "Elmo-Headset +2". */
export const refinedName = (name: string, level: number) => (level > 0 ? `${name} +${level}` : name);

type Bag = { gold: number; items: Partial<Record<string, number>> };
export type RefineResult =
  | { ok: true; level: number; wallet: { gold: number; items: Partial<Record<string, number>> } }
  | { ok: false; error: string };

/** Paga e sobe um nível. Não mexe em nada se faltar moeda ou material, ou se a peça já estiver no +5. */
export function payRefine(table: RefineTable, wallet: Bag, material: MaterialId, level: number): RefineResult {
  const cost = refineCost(table, level);
  if (!cost) return { ok: false, error: `Já está no +${REFINE_MAX}, o máximo.` };
  const have = wallet.items[material] ?? 0;
  if (have < cost.materials) return { ok: false, error: `Faltam ${cost.materials - have} de material.` };
  if (wallet.gold < cost.gold) return { ok: false, error: `Faltam ${cost.gold - wallet.gold} moedas.` };
  return { ok: true, level: level + 1, wallet: { gold: wallet.gold - cost.gold, items: { ...wallet.items, [material]: have - cost.materials } } };
}

/** Toda arma usa o Lingote de Silício, qualquer que seja (equipamento: `gearMaterial` em gear.ts). */
export const weaponMaterial = (): MaterialId => REFINE_MATERIAL.arma;
