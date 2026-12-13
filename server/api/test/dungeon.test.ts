// Crédito do save com os níveis da Masmorra (sem banco: o sanitizeSave é puro).
import { describe, expect, it } from 'vitest';
import { sanitizeSave } from '../src/antiabuse';
import { bestReward, DEFAULT_DUNGEON, DEFAULT_REFINE } from '../src/domain';

const cid = 'char_felipe';
const mine = (v: unknown) => ({ [cid]: v });

/** Ganhou `gold` moedas e `mats` Placas de Circuito em `min` minutos; o herói pode jogar um nível que paga `rewardMult`. */
function save(gold: number, mats: number, min: number, rewardMult?: number) {
  const w = (g: number, m: number) => ({ wallets: mine({ gold: g, items: m ? { mat_elmo: m } : {} }) });
  const r = sanitizeSave({
    cid, prev: w(0, 0), next: w(gold, mats), elapsedMin: min, valueCredit: 0, materialCredit: 0,
    attrEarned: 0, weaponTier: 0, huntTotal: 0, skillBaseline: 0, refineTable: DEFAULT_REFINE, ...(rewardMult ? { rewardMult } : {}),
  });
  const out = (r.data.wallets as Record<string, { gold: number; items: Record<string, number> }>)[cid]!;
  return { gold: out.gold, mats: out.items.mat_elmo ?? 0, flags: r.flags.map((f) => f.kind) };
}

describe('crédito do save pelos níveis da Masmorra', () => {
  it('sem nível que pague mais, o ritmo é o de sempre (150 moedas e 1 material por minuto)', () => {
    const r = save(3000, 10, 10);
    expect(r.gold).toBe(1500);
    expect(r.mats).toBe(10);
    expect(r.flags).toContain('valor_acima_do_tempo');
  });

  it('quem pode jogar o nível 5 (recompensa ×3) ganha no ritmo do nível', () => {
    const mult = bestReward(DEFAULT_DUNGEON, 15);
    expect(mult).toBe(3);
    const r = save(3000, 25, 10, mult);
    expect(r.gold).toBe(3000);
    expect(r.mats).toBe(25);
    expect(r.flags).toEqual([]);
  });

  it('nível do herói baixo não abre o ritmo dos níveis altos', () => {
    const r = save(3000, 10, 10, bestReward(DEFAULT_DUNGEON, 2));
    expect(r.gold).toBe(1500);
  });

  it('o multiplicador tem teto (×5), mesmo se a tabela disser mais', () => {
    const r = save(20_000, 0, 10, 50);
    expect(r.gold).toBe(7500);
  });
});
