import type { VillageMap } from './villageMap';
import type { Appearance } from '../domain/appearance';

export type WorldNpc = { id: string; name: string; classId: string; level: number; appearance?: Appearance };
export type WorldMob = { id: string; title: string; difficulty: string };

export type WorldData = {
  map: VillageMap;
  player: { id: string; name: string; classId: string; appearance?: Appearance };
  npcs: WorldNpc[];
  mobs: WorldMob[];
};
