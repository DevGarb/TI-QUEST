/**
 * Tabela única de saque (T97). Todo número de drop do jogo mora aqui, para o balanceamento (e, depois, o painel do
 * Mestre) mexer num lugar só. `luck` (insígnia de SQL) soma nas chances de poção e elixir.
 */
import type { Quest } from './types';

export const DROPS = {
  /** Inimigo comum e lacaio: ouro sempre; poção de vida e de mana num sorteio só. */
  common: { goldMin: 1, goldMax: 2, vida: 0.04, mana: 0.03 },
  /** Elite: ouro sempre; uma poção (50% vida, 50% mana); elixir; um material aleatório. */
  elite: { goldMin: 7, goldMax: 12, potion: 0.12, elixir: 0.01, material: 0.1 },
  /** Chefe derrotado: cada lacaio vivo solta esta quantidade de moedas. */
  bossMinionGold: 1,
  /** Monstro principal do chamado (1ª vez no dia): ouro por dificuldade, 1 poção de vida garantida. */
  questGold: { EASY: 10, MEDIUM: 16, HARD: 27, BOSS: 60 } as Record<Quest['difficulty'], number>,
  /** Chance de elixir (só em chamado BOSS). */
  questElixir: { EASY: 0, MEDIUM: 0, HARD: 0, BOSS: 0.5 } as Record<Quest['difficulty'], number>,
  /** Chance de um material aleatório pelo chefe do chamado. */
  questMaterial: { EASY: 0.1, MEDIUM: 0.2, HARD: 0.35, BOSS: 1 } as Record<Quest['difficulty'], number>,
  /** Chamado já coletado no dia. */
  repeatGold: 5,
} as const;

/** Média de moedas que cada monstro da caça deixa no nível da Masmorra (`reward`), com o arredondamento do motor. */
export function huntGold(reward = 1): { common: number; elite: number } {
  const avg = ({ goldMin, goldMax }: { goldMin: number; goldMax: number }) => {
    let sum = 0;
    for (let g = goldMin; g <= goldMax; g++) sum += Math.round(g * reward);
    return sum / (goldMax - goldMin + 1);
  };
  return { common: avg(DROPS.common), elite: avg(DROPS.elite) };
}
