// Harness dos cenários de combate (só no servidor de desenvolvimento). Ver tools/preview/README.md.
// Mostra o chão e os enfeites dos três cenários (arena do chefe, campo aberto e salão da raid), sem monstros.
import { createArena, createHunt, type ArenaState } from '../../src/domain/arena';
import { CLASS_LOOK } from '../../src/domain/appearance';
import { SEED_CHARACTERS, SEED_QUESTS } from '../../src/domain/seed';
import { monsterFromQuest } from '../../src/domain/monsters';
import { ArenaRenderer } from '../../src/game/arenaRenderer';
import { composeSheet } from '../../src/game/lpcComposer';
import { sceneReady, sceneryReady } from '../../src/game/arenaScenery';

const out = document.getElementById('out')!;
const stage = document.getElementById('stage') as HTMLCanvasElement;
const q = new URLSearchParams(location.search);
const z = Number(q.get('z') ?? 0.52);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function tira(nome: string, s: ArenaState) {
  const h = document.createElement('h3'); h.textContent = nome; out.appendChild(h);
  const look = CLASS_LOOK[SEED_CHARACTERS[0]!.classId];
  await composeSheet(look);
  const r = new ArenaRenderer(stage, look);
  s.enemies = [];
  const info = document.createElement('p');
  info.textContent = `${s.scenery.length} enfeites, ${s.scenery.filter((o) => o.r > 0).length} barram o passo`;
  out.appendChild(info);
  r.render(s, 0); // o primeiro quadro é o que manda os PNG carregarem
  for (let i = 0; i < 80 && !(sceneReady(s.scene) && sceneryReady()); i++) await wait(100);
  r.render(s, 0);
  const c = document.createElement('canvas');
  c.width = Math.round(stage.width * z);
  c.height = Math.round(stage.height * z);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(stage, 0, 0, c.width, c.height);
  out.appendChild(c);
}

async function main() {
  const character = { ...SEED_CHARACTERS[0]!, id: 'p' };
  const comum = { character, level: 10, seed: 1, practice: true };
  await tira('arena (masmorra / chefe)', createArena({ ...comum, monster: monsterFromQuest(SEED_QUESTS[4]!) }));
  await tira('campo (caça e Campo dos Chamados)', createHunt({ ...comum, capLeft: 100 }));
  await tira('raid (salão de ritual)', createHunt({ ...comum, capLeft: 100, scene: 'raid' }));
  document.title = 'ready';
}

void main();
