/**
 * Movimento em grade, colisão, caminho e interação — sem dependência de motor gráfico.
 * O renderizador (3D, 2D ou o que vier) só lê `renderPos`, `facing` e `moving`.
 */
import { directionTo, isWalkable, placeAt, type FacingDir, type Pos, type VillageMap } from './villageMap';

export type ActorKind = 'player' | 'npc' | 'mob';

export type Actor = {
  id: string;
  kind: ActorKind;
  pos: Pos;
  /** Casa de origem do passo em andamento. */
  from: Pos;
  /** 0→1 durante o passo; 1 = parado. */
  progress: number;
  facing: FacingDir;
  /** Casas por segundo. */
  speed: number;
  /** Andar à toa ao redor de `home` (NPCs e monstros). */
  wander?: { home: Pos; radius: number; every: number; timer: number };
  /** Colega online (vila ao vivo, T92): atravessa e é atravessado; quem manda na posição é o servidor. */
  ghost?: boolean;
  path: Pos[];
};

export type Target =
  | { kind: 'place'; id: string }
  | { kind: 'npc' | 'mob'; id: string };

const STEP: Record<FacingDir, Pos> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const DIRS: FacingDir[] = ['up', 'down', 'left', 'right'];
const key = (p: Pos) => `${p.x},${p.y}`;

export class GridWorld {
  readonly actors = new Map<string, Actor>();
  /** Chamado quando o jogador termina um passo ou muda de direção. */
  onPlayerChange?: () => void;
  /** Chamado quando o jogador chega ao fim de um caminho com interação pendente. */
  onArrive?: (target: Pos) => void;
  private pendingTarget: Pos | null = null;

  constructor(readonly map: VillageMap, private random: () => number = Math.random) {}

  add(a: Omit<Actor, 'from' | 'progress' | 'path' | 'facing'> & { facing?: FacingDir }): Actor {
    const actor: Actor = { facing: 'down', ...a, from: { ...a.pos }, progress: 1, path: [] };
    this.actors.set(actor.id, actor);
    return actor;
  }

  get(id: string) {
    return this.actors.get(id);
  }

  isMoving(id: string) {
    return (this.actors.get(id)?.progress ?? 1) < 1;
  }

  /** Livre = caminhável e sem ninguém parado ou chegando lá. */
  isFree(p: Pos, ignoreId?: string): boolean {
    if (!isWalkable(this.map, p)) return false;
    for (const a of this.actors.values()) {
      if (a.id === ignoreId || a.ghost) continue;
      if (a.pos.x === p.x && a.pos.y === p.y) return false;
    }
    return true;
  }

  /** Vira e tenta dar um passo. Retorna true se começou a andar. */
  tryStep(id: string, dir: FacingDir): boolean {
    const a = this.actors.get(id);
    if (!a || a.progress < 1) return false;
    const changed = a.facing !== dir;
    a.facing = dir;
    const next = { x: a.pos.x + STEP[dir].x, y: a.pos.y + STEP[dir].y };
    if (a.ghost ? !isWalkable(this.map, next) : !this.isFree(next, id)) {
      if (changed && a.kind === 'player') this.onPlayerChange?.();
      return false;
    }
    a.from = { ...a.pos };
    a.pos = next;
    a.progress = 0;
    if (changed && a.kind === 'player') this.onPlayerChange?.();
    return true;
  }

  /**
   * Colega online andou (vila ao vivo): uma casa ao lado vira um passo animado; mais longe (entrou agora, voltou
   * da arena) aparece direto lá. A direção sempre acompanha a do colega.
   */
  moveRemote(id: string, to: Pos, facing: FacingDir) {
    const a = this.actors.get(id);
    if (!a) return;
    const d = Math.abs(to.x - a.pos.x) + Math.abs(to.y - a.pos.y);
    if (d === 0) { a.facing = facing; return; }
    if (d === 1 && a.progress >= 1) {
      a.path = [];
      a.from = { ...a.pos };
      a.pos = { ...to };
      a.progress = 0;
      a.facing = directionTo(a.from, to) ?? facing;
      return;
    }
    if (d === 1) { a.path = [{ ...to }]; return; }                       // ainda no passo anterior: entra na fila
    a.path = [];
    a.pos = { ...to };
    a.from = { ...to };
    a.progress = 1;
    a.facing = facing;
  }

  remove(id: string) {
    this.actors.delete(id);
  }

  /** Interrompe o caminho automático (o jogador assumiu o controle). */
  cancelPath(id: string) {
    const a = this.actors.get(id);
    if (a) a.path = [];
    if (a?.kind === 'player') this.pendingTarget = null;
  }

  /**
   * Caminho mais curto (BFS). Se o destino estiver bloqueado (porta, colega),
   * vai até a casa vizinha alcançável mais próxima.
   */
  findPath(from: Pos, to: Pos, ignoreId?: string): Pos[] | null {
    const goals = new Set<string>();
    if (this.isFree(to, ignoreId)) goals.add(key(to));
    else for (const d of DIRS) {
      const n = { x: to.x + STEP[d].x, y: to.y + STEP[d].y };
      if (this.isFree(n, ignoreId) || (n.x === from.x && n.y === from.y)) goals.add(key(n));
    }
    if (goals.size === 0) return null;
    if (goals.has(key(from))) return [];
    const prev = new Map<string, Pos | null>([[key(from), null]]);
    const queue: Pos[] = [from];
    while (queue.length) {
      const p = queue.shift()!;
      for (const d of DIRS) {
        const n = { x: p.x + STEP[d].x, y: p.y + STEP[d].y };
        const k = key(n);
        if (prev.has(k) || !this.isFree(n, ignoreId)) continue;
        prev.set(k, p);
        if (goals.has(k)) {
          const path: Pos[] = [n];
          let c = p;
          while (key(c) !== key(from)) {
            path.unshift(c);
            c = prev.get(key(c))!;
          }
          return path;
        }
        queue.push(n);
      }
    }
    return null;
  }

  /** Clique/toque: anda até o ponto; se for algo interativo, interage ao chegar. */
  goTo(id: string, target: Pos): boolean {
    const a = this.actors.get(id);
    if (!a) return false;
    const interactive = this.targetAt(target) !== null;
    const path = this.findPath(a.progress < 1 ? a.pos : a.pos, target, id);
    if (path === null) return false;
    a.path = path;
    this.pendingTarget = interactive ? target : null;
    if (path.length === 0 && interactive) this.arrive(a);
    return true;
  }

  private arrive(a: Actor) {
    const t = this.pendingTarget;
    this.pendingTarget = null;
    if (!t) return;
    const dir = directionTo(a.pos, t);
    if (dir) {
      a.facing = dir;
      this.onPlayerChange?.();
      this.onArrive?.(t);
    }
  }

  facingPos(id: string): Pos {
    const a = this.actors.get(id)!;
    return { x: a.pos.x + STEP[a.facing].x, y: a.pos.y + STEP[a.facing].y };
  }

  targetAt(p: Pos): Target | null {
    const place = placeAt(this.map, p);
    if (place) return { kind: 'place', id: place.id };
    for (const a of this.actors.values()) {
      if (a.kind !== 'player' && a.pos.x === p.x && a.pos.y === p.y) return { kind: a.kind, id: a.id };
    }
    return null;
  }

  /** Posição contínua (em casas) para desenhar. */
  renderPos(id: string): { x: number; y: number } {
    const a = this.actors.get(id)!;
    const t = a.progress;
    return { x: a.from.x + (a.pos.x - a.from.x) * t, y: a.from.y + (a.pos.y - a.from.y) * t };
  }

  update(dt: number) {
    for (const a of this.actors.values()) {
      if (a.progress < 1) {
        a.progress = Math.min(1, a.progress + dt * a.speed);
        if (a.progress >= 1) {
          a.from = { ...a.pos };
          if (a.kind === 'player') {
            this.onPlayerChange?.();
            if (a.path.length === 0) this.arrive(a);
          }
        }
        continue;
      }
      if (a.path.length) {
        const next = a.path[0]!;
        const dir = directionTo(a.pos, next);
        if (dir && this.tryStep(a.id, dir)) a.path.shift();
        else {
          // Bloqueado no meio do caminho: recalcula até o mesmo fim.
          const end = a.path[a.path.length - 1]!;
          a.path = this.findPath(a.pos, end, a.id) ?? [];
          if (a.path.length === 0 && a.kind === 'player') this.arrive(a);
        }
        continue;
      }
      if (a.wander) {
        a.wander.timer -= dt;
        if (a.wander.timer <= 0) {
          a.wander.timer = a.wander.every * (0.6 + this.random() * 0.8);
          const dir = DIRS[Math.floor(this.random() * 4)]!;
          const next = { x: a.pos.x + STEP[dir].x, y: a.pos.y + STEP[dir].y };
          const { home, radius } = a.wander;
          if (Math.abs(next.x - home.x) <= radius && Math.abs(next.y - home.y) <= radius) this.tryStep(a.id, dir);
          else a.facing = dir;
        }
      }
    }
  }
}
