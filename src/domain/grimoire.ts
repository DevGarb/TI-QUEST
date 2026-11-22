/**
 * Grimório da Guilda — P.O.P.s publicados apresentados como páginas de um livro.
 * Espelha o modelo de `pops` / `pop_versions` do GRTI (src/lib/pops/types.ts),
 * mantendo só o necessário para leitura. Apenas versões PUBLICADAS entram no livro.
 */

export type GrimoireStepKind = 'task' | 'decision';
export type GrimoirePhase = 'start' | 'middle' | 'end';

export type GrimoireStep = {
  id: string;
  phase: GrimoirePhase;
  kind: GrimoireStepKind;
  title: string;
  description: string;
  /** Responsável pela etapa (raia no fluxograma do GRTI). */
  lane: string;
};

export type GrimoireEntry = {
  id: string;
  /** Número do P.O.P. na organização (pops.code). */
  code: number;
  title: string;
  objective: string;
  categoryName: string;
  versionNumber: number;
  status: 'publicado' | 'rascunho' | 'em_revisao' | 'devolvido' | 'substituido';
  steps: GrimoireStep[];
  authorCharacterId: string;
  reviewedBy: string;
  publishedAt: string;
  source: 'MOCK' | 'GRTI';
  /** pops.id no GRTI, quando vier da integração. */
  externalRef?: string;
};

export function publishedPages(entries: GrimoireEntry[]): GrimoireEntry[] {
  return entries.filter((e) => e.status === 'publicado').sort((a, b) => a.code - b.code);
}

const ROMAN: Array<[number, string]> = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n <= 0 || n >= 4000) return String(n);
  let out = '';
  let rest = n;
  for (const [v, s] of ROMAN) {
    while (rest >= v) {
      out += s;
      rest -= v;
    }
  }
  return out;
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "Aos 14 dias de novembro de 2026" / "No primeiro dia de dezembro de 2026" — data no estilo de manuscrito. */
export function manuscriptDate(iso: string, timeZone = 'America/Fortaleza'): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(iso));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const day = get('day');
  const rest = `de ${MONTHS[get('month') - 1]} de ${get('year')}`;
  return day === 1 ? `No primeiro dia ${rest}` : `Aos ${day} dias ${rest}`;
}

/** Quantas páginas cada personagem escreveu (publicadas). */
export function pagesByAuthor(entries: GrimoireEntry[]): Record<string, number> {
  return publishedPages(entries).reduce<Record<string, number>>((acc, e) => {
    acc[e.authorCharacterId] = (acc[e.authorCharacterId] ?? 0) + 1;
    return acc;
  }, {});
}
