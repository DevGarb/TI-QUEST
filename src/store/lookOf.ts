import { CLASS_LOOK, type Appearance } from '../domain/appearance';
import { GEAR, type GearId, type GearSet, type GearSlot } from '../domain/gear';
import type { Character } from '../domain/types';

/**
 * Como um herói aparece para todo mundo: aparência + equipamentos vestidos. Os do próprio jogador vêm do estado
 * local (troca na hora); os dos colegas vêm do servidor (`character.gear`).
 */
export function lookOf(c: Pick<Character, 'id' | 'classId' | 'appearance' | 'gear'>, gearState?: Record<string, GearSet>): Appearance {
  const raw = gearState?.[c.id]?.equipped ?? c.gear ?? {};
  // Só peças do catálogo no espaço certo (dado de outro herói vem da rede).
  const gear: Partial<Record<GearSlot, GearId>> = {};
  for (const [slot, id] of Object.entries(raw) as [GearSlot, GearId][]) if (GEAR[id]?.slot === slot) gear[slot] = id;
  return { ...(c.appearance ?? CLASS_LOOK[c.classId]), gear };
}
