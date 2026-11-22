import type { XpLedgerEntry, XpSourceType } from './types';

/**
 * XP Ledger imutável (seções 7.2 e 14.4).
 * Regra crítica: uma mesma origem (sourceType + sourceId) credita XP no máximo
 * uma vez por personagem. Repetições são idempotentes (retornam o ledger inalterado).
 * Estornos/ajustes entram como novas entradas ADJUSTMENT — nada é apagado.
 */

export type GrantRequest = {
  characterId: string;
  sourceType: XpSourceType;
  sourceId: string;
  amount: number;
  reason: string;
  approvedBy?: string;
  grantedAt?: string;
};

export type GrantResult =
  | { ok: true; ledger: XpLedgerEntry[]; entry: XpLedgerEntry }
  | { ok: false; ledger: XpLedgerEntry[]; error: 'DUPLICATE' | 'INVALID_AMOUNT' | 'MISSING_REASON' | 'MISSING_APPROVER' };

export function ledgerKey(characterId: string, sourceType: XpSourceType, sourceId: string): string {
  return `${characterId}::${sourceType}::${sourceId}`;
}

export function hasGrant(ledger: XpLedgerEntry[], characterId: string, sourceType: XpSourceType, sourceId: string) {
  const key = ledgerKey(characterId, sourceType, sourceId);
  return ledger.some((e) => ledgerKey(e.characterId, e.sourceType, e.sourceId) === key);
}

export function grantXp(ledger: XpLedgerEntry[], req: GrantRequest): GrantResult {
  if (!Number.isInteger(req.amount) || req.amount === 0) return { ok: false, ledger, error: 'INVALID_AMOUNT' };
  if (req.sourceType !== 'ADJUSTMENT' && req.amount < 0) return { ok: false, ledger, error: 'INVALID_AMOUNT' };
  if (!req.reason.trim()) return { ok: false, ledger, error: 'MISSING_REASON' };
  // XP operacional exige validador identificado (seção 14.2).
  if ((req.sourceType === 'QUEST' || req.sourceType === 'ADJUSTMENT') && !req.approvedBy) {
    return { ok: false, ledger, error: 'MISSING_APPROVER' };
  }
  if (hasGrant(ledger, req.characterId, req.sourceType, req.sourceId)) {
    return { ok: false, ledger, error: 'DUPLICATE' };
  }
  const entry: XpLedgerEntry = Object.freeze({
    id: `xp_${ledgerKey(req.characterId, req.sourceType, req.sourceId)}`,
    characterId: req.characterId,
    sourceType: req.sourceType,
    sourceId: req.sourceId,
    amount: req.amount,
    reason: req.reason.trim(),
    grantedAt: req.grantedAt ?? new Date().toISOString(),
    approvedBy: req.approvedBy,
  });
  return { ok: true, ledger: [...ledger, entry], entry };
}
