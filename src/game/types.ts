import type { VillageMap } from './villageMap';

export type WorldNpc = { id: string; name: string; classId: string; level: number };
export type WorldMob = { id: string; title: string; difficulty: string };

export type WorldData = {
  map: VillageMap;
  player: { id: string; name: string; classId: string };
  npcs: WorldNpc[];
  mobs: WorldMob[];
};
