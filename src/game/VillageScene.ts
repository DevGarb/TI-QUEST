import * as Phaser from 'phaser';
import { Direction, type GridEngine } from 'grid-engine';
import { gameBus, type InteractTarget } from './bus';
import { BLOCKING, directionTo, placeAt, type Pos, type VillageMap } from './villageMap';
import { CLASS_PALETTES, MOB_COLORS, TS, makeCharacterSheet, makeMobSheet, makeTileset } from './pixelArt';

export type WorldNpc = { id: string; name: string; classId: string; level: number };
export type WorldMob = { id: string; title: string; difficulty: string };

export type WorldData = {
  map: VillageMap;
  player: { id: string; name: string; classId: string };
  npcs: WorldNpc[];
  mobs: WorldMob[];
};

const PLAYER = 'player';
const WALK = {
  [Direction.DOWN]: { leftFoot: 0, standing: 1, rightFoot: 2 },
  [Direction.LEFT]: { leftFoot: 3, standing: 4, rightFoot: 5 },
  [Direction.RIGHT]: { leftFoot: 6, standing: 7, rightFoot: 8 },
  [Direction.UP]: { leftFoot: 9, standing: 10, rightFoot: 11 },
};
const DIR: Record<string, Direction> = { up: Direction.UP, down: Direction.DOWN, left: Direction.LEFT, right: Direction.RIGHT };

export class VillageScene extends Phaser.Scene {
  declare gridEngine: GridEngine;
  private data_!: WorldData;
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd' | 'e' | 'space' | 'enter', Phaser.Input.Keyboard.Key>;
  private inputEnabled = true;
  private labels: Array<{ text: Phaser.GameObjects.Text; sprite: Phaser.GameObjects.Sprite }> = [];
  private sprites: Phaser.GameObjects.Sprite[] = [];
  private unsub: Array<() => void> = [];
  private pendingInteract: Pos | null = null;

  constructor() {
    super('village');
  }

  init(data: WorldData) {
    this.data_ = data;
  }

  private ensureSheet(key: string, canvas: HTMLCanvasElement, frames: number, cols: number) {
    if (this.textures.exists(key)) return;
    const tex = this.textures.addCanvas(key, canvas)!;
    for (let i = 0; i < frames; i++) tex.add(i, 0, (i % cols) * TS, Math.floor(i / cols) * TS, TS, TS);
  }

  create() {
    const { map, player, npcs, mobs } = this.data_;

    // Texturas geradas por código.
    if (!this.textures.exists('tiles')) this.textures.addCanvas('tiles', makeTileset());
    for (const [cls, pal] of Object.entries(CLASS_PALETTES)) this.ensureSheet(`char_${cls}`, makeCharacterSheet(pal), 12, 3);
    for (const [diff, color] of Object.entries(MOB_COLORS)) this.ensureSheet(`mob_${diff}`, makeMobSheet(color), 2, 2);

    for (const diff of Object.keys(MOB_COLORS)) {
      const key = `mob_${diff}`;
      if (!this.anims.exists(`${key}_idle`)) this.anims.create({ key: `${key}_idle`, frames: [{ key, frame: 0 }, { key, frame: 1 }], frameRate: 2, repeat: -1 });
    }

    // Tilemap a partir da matriz; colisão via propriedade ge_collide.
    const tilemap = this.make.tilemap({ data: map.tiles, tileWidth: TS, tileHeight: TS });
    const tileset = tilemap.addTilesetImage('tiles', 'tiles', TS, TS, 0, 0)!;
    const layer = tilemap.createLayer(0, tileset, 0, 0)!;
    layer.forEachTile((t) => {
      t.properties = BLOCKING.has(t.index) ? { ge_collide: true } : {};
    });

    // Personagens.
    const mkSprite = (key: string, frame = 1) => {
      const s = this.add.sprite(0, 0, key, frame);
      this.sprites.push(s);
      return s;
    };
    const characters: Array<Parameters<GridEngine['addCharacter']>[0]> = [];

    const playerSprite = mkSprite(`char_${player.classId}`);
    characters.push({ id: PLAYER, sprite: playerSprite, walkingAnimationMapping: WALK, startPosition: map.spawn, speed: 5 });

    for (const npc of npcs) {
      const spot = map.npcSpots[npc.classId];
      if (!spot) continue;
      const s = mkSprite(`char_${npc.classId}`);
      characters.push({ id: `npc:${npc.id}`, sprite: s, walkingAnimationMapping: WALK, startPosition: spot, speed: 2 });
      this.addLabel(s, `${npc.name} · Nv ${npc.level}`, '#f6e3a1');
    }

    const area = map.mobArea;
    const free: Pos[] = [];
    for (let y = area.y; y < area.y + area.h; y++)
      for (let x = area.x; x < area.x + area.w; x++) if (!BLOCKING.has(map.tiles[y]![x]!)) free.push({ x, y });
    mobs.slice(0, free.length).forEach((mob, i) => {
      const key = `mob_${MOB_COLORS[mob.difficulty] ? mob.difficulty : 'MEDIUM'}`;
      const s = mkSprite(key, 0);
      s.play(`${key}_idle`);
      characters.push({ id: `mob:${mob.id}`, sprite: s, startPosition: free[(i * 7) % free.length]!, speed: 1.5 });
    });

    this.gridEngine.create(tilemap, { characters, numberOfDirections: 4 });
    for (const npc of npcs) if (map.npcSpots[npc.classId]) this.gridEngine.moveRandomly(`npc:${npc.id}`, 2500, 1);
    for (const mob of mobs.slice(0, free.length)) this.gridEngine.moveRandomly(`mob:${mob.id}`, 900, 2);

    // Câmera.
    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.width * TS, map.height * TS);
    cam.startFollow(playerSprite, true, 0.15, 0.15);
    cam.setRoundPixels(true);
    this.fitZoom();
    this.scale.on('resize', this.fitZoom, this);

    // Teclado.
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = kb.addKeys({ up: K.UP, down: K.DOWN, left: K.LEFT, right: K.RIGHT, w: K.W, a: K.A, s: K.S, d: K.D, e: K.E, space: K.SPACE, enter: K.ENTER }) as typeof this.keys;
    for (const k of ['e', 'space', 'enter'] as const) this.keys[k].on('down', () => this.inputEnabled && this.interactFacing());

    // Toque/clique: anda até o ponto; se for porta/personagem, interage ao chegar.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.inputEnabled) return;
      const target = { x: Math.floor(p.worldX / TS), y: Math.floor(p.worldY / TS) };
      const interactive = this.targetAt(target);
      this.pendingInteract = interactive ? target : null;
      const here = this.gridEngine.getPosition(PLAYER);
      if (interactive && directionTo(here, target)) {
        this.faceAndInteract(target);
        return;
      }
      this.gridEngine
        .moveTo(PLAYER, target, { noPathFoundStrategy: 'CLOSEST_REACHABLE' as never })
        .subscribe(() => {
          if (this.pendingInteract) this.faceAndInteract(this.pendingInteract);
        });
    });

    // Aviso "E · ..." sempre que muda posição ou direção.
    const updateHint = () => gameBus.emit('hint', this.hintFor(this.gridEngine.getFacingPosition(PLAYER)));
    const s1 = this.gridEngine.positionChangeFinished().subscribe(({ charId }) => charId === PLAYER && updateHint());
    const s2 = this.gridEngine.directionChanged().subscribe(({ charId }) => charId === PLAYER && updateHint());
    this.unsub.push(() => s1.unsubscribe(), () => s2.unsubscribe());

    this.unsub.push(
      gameBus.on('input', (enabled) => {
        this.inputEnabled = enabled;
        if (enabled) kb.enableGlobalCapture();
        else {
          kb.disableGlobalCapture();
          kb.resetKeys();
        }
      }),
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unsub.forEach((f) => f()));
    updateHint();
  }

  private addLabel(sprite: Phaser.GameObjects.Sprite, text: string, color: string) {
    const t = this.add
      .text(0, 0, text, { fontFamily: '"IM Fell English", Georgia, serif', fontSize: '22px', color, stroke: '#1b120a', strokeThickness: 5 })
      .setOrigin(0.5, 1)
      .setScale(0.25)
      .setResolution(2);
    this.labels.push({ text: t, sprite });
  }

  private fitZoom() {
    const { width, height } = this.scale;
    // ~15 tiles na menor dimensão; zoom inteiro para pixel nítido.
    const zoom = Math.max(2, Math.round(Math.min(width, height) / (TS * 15)));
    this.cameras.main.setZoom(zoom);
  }

  private targetAt(p: Pos): InteractTarget | null {
    const place = placeAt(this.data_.map, p);
    if (place) return { kind: 'place', id: place.id };
    const chars = this.gridEngine.getCharactersAt(p);
    const id = chars.find((c) => c !== PLAYER);
    if (!id) return null;
    if (id.startsWith('npc:')) return { kind: 'npc', id: id.slice(4) };
    if (id.startsWith('mob:')) return { kind: 'mob', id: id.slice(4) };
    return null;
  }

  private hintFor(p: Pos): string | null {
    const t = this.targetAt(p);
    if (!t) return null;
    if (t.kind === 'place') return this.data_.map.places.find((pl) => pl.id === t.id)!.action;
    if (t.kind === 'npc') return `Falar com ${this.data_.npcs.find((n) => n.id === t.id)?.name ?? 'colega'}`;
    return `Enfrentar: ${this.data_.mobs.find((m) => m.id === t.id)?.title ?? 'monstro'}`;
  }

  private faceAndInteract(target: Pos) {
    const here = this.gridEngine.getPosition(PLAYER);
    const dir = directionTo(here, target);
    this.pendingInteract = null;
    if (!dir) return;
    this.gridEngine.turnTowards(PLAYER, DIR[dir]!);
    const t = this.targetAt(target);
    if (t) gameBus.emit('interact', t);
  }

  private interactFacing() {
    const t = this.targetAt(this.gridEngine.getFacingPosition(PLAYER));
    if (t) gameBus.emit('interact', t);
  }

  update() {
    if (this.inputEnabled) {
      const k = this.keys;
      if (k.left.isDown || k.a.isDown) this.gridEngine.move(PLAYER, Direction.LEFT);
      else if (k.right.isDown || k.d.isDown) this.gridEngine.move(PLAYER, Direction.RIGHT);
      else if (k.up.isDown || k.w.isDown) this.gridEngine.move(PLAYER, Direction.UP);
      else if (k.down.isDown || k.s.isDown) this.gridEngine.move(PLAYER, Direction.DOWN);
      if (k.left.isDown || k.right.isDown || k.up.isDown || k.down.isDown || k.w.isDown || k.a.isDown || k.s.isDown || k.d.isDown) this.pendingInteract = null;
    }
    // Profundidade por Y e rótulos acompanhando os colegas.
    for (const s of this.sprites) s.setDepth(s.y);
    for (const { text, sprite } of this.labels) text.setPosition(sprite.x + TS / 2, sprite.y - 1).setDepth(10000);
  }
}
