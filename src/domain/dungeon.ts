/**
 * Níveis da Masmorra (Campos de Caça). Cada nível deixa os monstros com mais vida, mais dano, mais rápidos (andar e
 * atacar) e em maior número, e paga mais (moedas e chance de material). O herói só entra a partir do nível mínimo.
 *
 * O Mestre ajusta a tabela no Console → Masmorra e pode criar quantos níveis quiser. Um nível nunca é mais fácil
 * que o anterior. Pontos de habilidade e de atributo seguem com o limite diário; nada disso vira XP.
 */

/** Um nível da Masmorra. Multiplicadores sobre o monstro do nível 1 (1 = igual). */
export type DungeonLevel = {
  /** Vida dos monstros. */
  hp: number;
  /** Dano dos monstros. */
  damage: number;
  /** Velocidade de andar. */
  move: number;
  /** Velocidade de ataque (2 = ataca duas vezes mais rápido). */
  attackSpeed: number;
  /** Quantidade: monstros vivos ao mesmo tempo, reaparecimento e elites mais frequentes. */
  count: number;
  /** Nível mínimo do herói para entrar. */
  minLevel: number;
  /** Recompensa: moedas e chance de material. */
  reward: number;
  /** Moedas para entrar neste nível (cobradas na entrada). */
  cost: number;
};
export type DungeonTable = DungeonLevel[];

/** Tabela inicial [PROPOSTO — balancear no piloto]. */
export const DEFAULT_DUNGEON: DungeonTable = [
  { hp: 1, damage: 1, move: 1, attackSpeed: 1, count: 1, minLevel: 1, reward: 1, cost: 100 },
  { hp: 1.5, damage: 1.25, move: 1.1, attackSpeed: 1.1, count: 1.25, minLevel: 3, reward: 1.3, cost: 200 },
  { hp: 2.2, damage: 1.6, move: 1.2, attackSpeed: 1.2, count: 1.5, minLevel: 6, reward: 1.7, cost: 300 },
  { hp: 3, damage: 2, move: 1.3, attackSpeed: 1.35, count: 1.75, minLevel: 10, reward: 2.2, cost: 400 },
  { hp: 4, damage: 2.5, move: 1.4, attackSpeed: 1.5, count: 2, minLevel: 15, reward: 3, cost: 500 },
];

/** Preço de entrada de um nível quando a tabela gravada é de antes do preço existir: 100 moedas por nível. */
export const defaultDungeonCost = (depth: number) => 100 * depth;
export const DUNGEON_MAX_COST = 99_999;

/** Campos que o Mestre digita, com nome e teto. O mínimo de todo multiplicador é 0,5 (nível 1 pode ser mais fácil). */
export const DUNGEON_FIELDS = [
  { key: 'hp', label: 'Vida', max: 50 },
  { key: 'damage', label: 'Dano', max: 20 },
  { key: 'move', label: 'Velocidade de andar', max: 2 },
  { key: 'attackSpeed', label: 'Velocidade de ataque', max: 3 },
  { key: 'count', label: 'Quantidade de monstros', max: 3 },
  { key: 'reward', label: 'Recompensa', max: 5 },
] as const satisfies readonly { key: keyof DungeonLevel; label: string; max: number }[];
export const DUNGEON_MIN_MULT = 0.5;
/** Teto de níveis só por segurança (a tela e o save não crescem sem fim). */
export const DUNGEON_MAX_LEVELS = 50;
export const DUNGEON_MAX_HERO_LEVEL = 200;
/** Tabela vinda do Mestre: o preço de entrada pode faltar (tabela gravada antes dele existir). */
type StoredLevel = Omit<DungeonLevel, 'cost'> & { cost?: number };

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Confere a tabela do Mestre. Devolve o motivo do erro ou null se estiver certa. */
export function dungeonTableError(v: unknown): string | null {
  if (!Array.isArray(v) || v.length < 1) return 'A Masmorra precisa de pelo menos um nível.';
  if (v.length > DUNGEON_MAX_LEVELS) return `No máximo ${DUNGEON_MAX_LEVELS} níveis.`;
  for (let i = 0; i < v.length; i++) {
    const s = v[i] as Partial<StoredLevel> | null;
    const lv = `nível ${i + 1}`;
    if (!s || typeof s !== 'object') return `O ${lv} está vazio.`;
    for (const f of DUNGEON_FIELDS) {
      const x = s[f.key];
      if (!isNum(x) || x < DUNGEON_MIN_MULT || x > f.max) return `${f.label} do ${lv}: de ×${String(DUNGEON_MIN_MULT).replace('.', ',')} a ×${f.max}.`;
    }
    if (!isNum(s.minLevel) || !Number.isInteger(s.minLevel) || s.minLevel < 1 || s.minLevel > DUNGEON_MAX_HERO_LEVEL) return `Nível mínimo do ${lv}: um número inteiro de 1 a ${DUNGEON_MAX_HERO_LEVEL}.`;
    if (s.cost !== undefined && (!isNum(s.cost) || !Number.isInteger(s.cost) || s.cost < 0 || s.cost > DUNGEON_MAX_COST)) return `Entrada do ${lv}: um número inteiro de 0 a ${DUNGEON_MAX_COST.toLocaleString('pt-BR')} moedas.`;
    const before = v[i - 1] as StoredLevel | undefined;
    if (before) {
      for (const f of DUNGEON_FIELDS) if ((s[f.key] as number) < before[f.key]) return `${f.label} do ${lv} não pode ser menor que a do nível ${i}.`;
      if (s.minLevel < before.minLevel) return `Nível mínimo do ${lv} não pode ser menor que o do nível ${i}.`;
    }
  }
  return null;
}

/** A tabela só com os campos conhecidos (multiplicadores com 2 casas), ou null se não passar na conferência. */
export function validDungeonTable(v: unknown): DungeonTable | null {
  if (dungeonTableError(v) !== null) return null;
  const r2 = (x: number) => Math.round(x * 100) / 100;
  return (v as StoredLevel[]).map((s, i) => ({
    hp: r2(s.hp), damage: r2(s.damage), move: r2(s.move), attackSpeed: r2(s.attackSpeed), count: r2(s.count), minLevel: s.minLevel, reward: r2(s.reward),
    cost: s.cost ?? defaultDungeonCost(i + 1),
  }));
}

/** Linha do nível `depth` (1 = primeiro); fora da tabela fica no mais próximo. */
export function dungeonLevel(table: DungeonTable, depth: number): DungeonLevel {
  const i = Math.min(table.length, Math.max(1, Math.floor(depth || 1))) - 1;
  return table[i] ?? DEFAULT_DUNGEON[0]!;
}

/** Moedas para entrar no nível `depth` (tabela antiga sem preço: 100 por nível). */
export function dungeonCost(table: DungeonTable, depth: number): number {
  return dungeonLevel(table, depth).cost ?? defaultDungeonCost(Math.max(1, Math.floor(depth || 1)));
}

/** O herói pode entrar neste nível? */
export const canEnterDungeon = (table: DungeonTable, depth: number, heroLevel: number) =>
  depth >= 1 && depth <= table.length && heroLevel >= dungeonLevel(table, depth).minLevel;

/** Maior nível em que o herói pode entrar (sempre pelo menos 1). */
export function highestDungeon(table: DungeonTable, heroLevel: number): number {
  let n = 1;
  for (let d = 1; d <= table.length; d++) if (canEnterDungeon(table, d, heroLevel)) n = d;
  return n;
}

/** Maior recompensa que o herói consegue hoje (o servidor aceita moedas e materiais nesse ritmo). */
export function bestReward(table: DungeonTable, heroLevel: number): number {
  return Math.max(1, ...table.filter((l) => heroLevel >= l.minLevel).map((l) => l.reward));
}

/** Resumo curto para a entrada da Masmorra: "vida ×2,2 · dano ×1,6 · mais rápidos · 50% mais monstros · recompensa ×1,7". */
export function describeDungeon(l: DungeonLevel): string {
  const x = (n: number) => `×${String(n).replace('.', ',')}`;
  const out: string[] = [];
  if (l.hp !== 1) out.push(`vida ${x(l.hp)}`);
  if (l.damage !== 1) out.push(`dano ${x(l.damage)}`);
  if (l.move !== 1 || l.attackSpeed !== 1) out.push(l.move > 1 || l.attackSpeed > 1 ? 'mais rápidos' : 'mais lentos');
  if (l.count !== 1) out.push(l.count > 1 ? `${Math.round((l.count - 1) * 100)}% mais monstros` : `${Math.round((1 - l.count) * 100)}% menos monstros`);
  if (l.reward !== 1) out.push(`recompensa ${x(l.reward)}`);
  return out.length ? out.join(' · ') : 'monstros normais';
}
