import type { VillageMap } from './villageMap';
import type { Appearance } from '../domain/appearance';
import type { MonsterArchetypeId } from '../domain/monsters';

export type WorldNpc = { id: string; name: string; classId: string; level: number; appearance?: Appearance };
/** Monstro de chamado na vila: `pronto` = chamado fechado (vale XP); `aberto` = em andamento (adormecido, só treino). */
export type WorldMob = { id: string; title: string; difficulty: string; archetype?: MonsterArchetypeId; state?: 'pronto' | 'aberto'; points?: number; xp?: number };

export type WorldData = {
  map: VillageMap;
  player: { id: string; name: string; classId: string; appearance?: Appearance };
  npcs: WorldNpc[];
  mobs: WorldMob[];
};
