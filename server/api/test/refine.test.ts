// Conferência do refino no save (sem banco: o sanitizeSave é puro).
import { describe, expect, it } from 'vitest';
import { sanitizeSave, type SaveCtx } from '../src/antiabuse';
import { DEFAULT_REFINE } from '../src/domain';

const cid = 'char_felipe';
const mine = (v: unknown) => ({ [cid]: v });

/** Save anterior com bolsa, peças e refino; o próximo muda só o que o teste mandar. Crédito zerado: nada "de graça" passa. */
function check(prev: { gold: number; items: Record<string, number>; gearRefine?: object; weaponRefine?: object }, next: { gold: number; items: Record<string, number>; gearRefine?: object; weaponRefine?: object }, extra: Partial<SaveCtx> = {}) {
  const save = (s: typeof prev) => ({
    wallets: mine({ gold: s.gold, items: s.items }),
    gear: mine({ owned: ['elmo_headset'], equipped: { elmo: 'elmo_headset' }, ...(s.gearRefine ? { refine: s.gearRefine } : {}) }),
    armory: mine({ rarity: {}, claimed: [], ...(s.weaponRefine ? { refine: s.weaponRefine } : {}) }),
  });
  return sanitizeSave({
    cid, prev: save(prev), next: save(next), elapsedMin: 0, valueCredit: 0, materialCredit: 0,
    attrEarned: 0, weaponTier: 0, huntTotal: 0, skillBaseline: 0, refineTable: DEFAULT_REFINE, ...extra,
  });
}
const gearOut = (r: ReturnType<typeof sanitizeSave>) => (r.data.gear as Record<string, { refine?: Record<string, number> }>)[cid]!;
const armoryOut = (r: ReturnType<typeof sanitizeSave>) => (r.data.armory as Record<string, { refine?: Record<string, number> }>)[cid]!;
const walletOut = (r: ReturnType<typeof sanitizeSave>) => (r.data.wallets as Record<string, { gold: number; items: Record<string, number> }>)[cid]!;
const kinds = (r: ReturnType<typeof sanitizeSave>) => r.flags.map((f) => f.kind);

describe('refino no save', () => {
  it('refino pago (material do espaço + moedas) passa sem aviso', () => {
    const r = check({ gold: 100, items: { mat_elmo: 3 } }, { gold: 40, items: { mat_elmo: 0 }, gearRefine: { elmo_headset: 2 } });
    expect(gearOut(r).refine).toEqual({ elmo_headset: 2 });
    expect(walletOut(r)).toEqual({ gold: 40, items: { mat_elmo: 0 } });
    expect(r.flags).toEqual([]);
  });

  it('arma refinada com Lingote de Silício passa', () => {
    const r = check({ gold: 50, items: { mat_arma: 1 } }, { gold: 30, items: { mat_arma: 0 }, weaponRefine: { lanca: 1 } });
    expect(armoryOut(r).refine).toEqual({ lanca: 1 });
    expect(r.flags).toEqual([]);
  });

  it('refino sem gastar material é desfeito e vira aviso para o Mestre', () => {
    const r = check({ gold: 100, items: {} }, { gold: 100, items: {}, gearRefine: { elmo_headset: 2 } });
    expect(gearOut(r).refine).toBeUndefined();
    expect(kinds(r)).toContain('refino_sem_pagar');
    expect(walletOut(r).gold).toBe(100);
  });

  it('gastar material de outro tipo não paga o refino', () => {
    const r = check({ gold: 100, items: { mat_anel: 1 } }, { gold: 80, items: { mat_anel: 0 }, gearRefine: { elmo_headset: 1 } });
    expect(gearOut(r).refine).toBeUndefined();
    expect(kinds(r)).toContain('refino_sem_pagar');
  });

  it('refino com material mas sem moeda: o servidor cobra as moedas', () => {
    const r = check({ gold: 100, items: { mat_elmo: 1 } }, { gold: 100, items: { mat_elmo: 0 }, gearRefine: { elmo_headset: 1 } });
    expect(gearOut(r).refine).toEqual({ elmo_headset: 1 });
    expect(walletOut(r).gold).toBe(80);
    expect(kinds(r)).toContain('valor_acima_do_tempo');
  });

  it('nível acima de +5 fica no +5; peça que não é do herói não guarda refino', () => {
    const r = check(
      { gold: 0, items: {}, gearRefine: { elmo_headset: 5 } },
      { gold: 0, items: {}, gearRefine: { elmo_headset: 9, coroa_sysadmin: 3 } },
    );
    expect(gearOut(r).refine).toEqual({ elmo_headset: 5 });
    expect(r.flags).toEqual([]);
  });

  it('navegador antigo, sem o campo de refino, não apaga o refino salvo', () => {
    const r = check({ gold: 10, items: {}, gearRefine: { elmo_headset: 3 }, weaponRefine: { lanca: 2 } }, { gold: 10, items: {} });
    expect(gearOut(r).refine).toEqual({ elmo_headset: 3 });
    expect(armoryOut(r).refine).toEqual({ lanca: 2 });
  });

  it('usa a tabela do Mestre: preço maior exige mais material', () => {
    const caro = DEFAULT_REFINE.map((s) => ({ ...s, materials: s.materials * 3 }));
    const r = check({ gold: 100, items: { mat_elmo: 1 } }, { gold: 80, items: { mat_elmo: 0 }, gearRefine: { elmo_headset: 1 } }, { refineTable: caro });
    expect(gearOut(r).refine).toBeUndefined();
    expect(kinds(r)).toContain('refino_sem_pagar');
  });
});
