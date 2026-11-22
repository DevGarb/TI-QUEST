import { useMemo } from 'react';
import { useGame } from './gameStore';
import { levelProgress, totalXp } from '../domain/progression';

export function useCharacterProgress(characterId: string | null | undefined) {
  const ledger = useGame((s) => s.ledger);
  return useMemo(() => levelProgress(characterId ? totalXp(ledger, characterId) : 0), [ledger, characterId]);
}

export function useActiveCharacter() {
  const id = useGame((s) => s.session.characterId);
  return useGame((s) => s.characters.find((c) => c.id === id) ?? null);
}
