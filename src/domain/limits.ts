/**
 * Limites por tempo contra abuso (T99). O servidor é quem confere; o jogador honesto nunca chega perto.
 * Calibrado com o ritmo máximo de quem joga bem (caça: ~0,5 ponto/min e ~75 de valor em saque/min).
 */
export const LIMITS = {
  /** Balde de pontos de habilidade da caça: enche por minuto até o limite diário (12). */
  hunt: { perMin: 0.75 },
  /** Pontos de atributo da caça e da raid (T105): enche por minuto até o limite diário (4). */
  attr: { perMin: 0.2 },
  /** Valor ganho no saque (moedas + poções pelo preço + equipamentos pelo preço): crédito que enche por minuto. */
  value: { cap: 1500, perMin: 150, /** Teto de ganho por dia (T150), também multiplicado pela recompensa da Masmorra. */ perDay: 10000 },
  /** Materiais de refino ganhos. */
  materials: { cap: 12, perMin: 1 },
  /** Folga para o espelho de pontos de caça chegar ao servidor depois do save. */
  skillSlack: 12,
} as const;
