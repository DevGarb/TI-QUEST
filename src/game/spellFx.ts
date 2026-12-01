/**
 * Efeitos visuais dos poderes, das zonas, dos escudos e dos golpes dos chefes, com sprites de verdade
 * (tools/build_flare_fx.py: efeitos do Flare pixelizados; tools/build_shield_fx.py: arte própria dos escudos).
 *
 * Só lê o estado e os eventos do motor (domain/arena.ts): nada aqui muda o combate.
 * Densidade: 1 pixel do sprite = escala/32 na tela, a mesma dos heróis LPC.
 */
import manifest from '../assets/fx/fx.json';
import type { ArenaEvent, ArenaState, Projectile, Shape, Zone } from '../domain/arena';

export type FxName = keyof typeof manifest;
type Meta = { fw: number; fh: number; ax: number; ay: number; n: number; dirs: number; ms: number; loop: boolean; backForth: boolean };
const META = manifest as Record<FxName, Meta>;
const FILES = import.meta.glob<string>('../assets/fx/*.png', { eager: true, query: '?url', import: 'default' });

/** Tela: posição em pixels de um ponto do mundo e tamanho da casa. */
export type View = { g: CanvasRenderingContext2D; toScreen: (x: number, y: number) => { x: number; y: number }; scale: number };

type Inst = {
  name: FxName;
  x: number;
  y: number;
  start: number;
  /** Duração (s). Sem loop: a animação toca uma vez nesse tempo; com hold, para no último quadro e some no fim. */
  life: number;
  /** Multiplica o tamanho natural (1 = densidade do LPC). */
  scale: number;
  dir?: number;
  tint?: string;
  alpha?: number;
  ground?: boolean;
  /** Tempo de uma volta da animação (s). Padrão: o do Flare. */
  cycle?: number;
  loop?: boolean;
  hold?: boolean;
  blend?: GlobalCompositeOperation;
  /** Altura acima do chão (casas): flechas caindo. */
  fall?: { from: number; dur: number; then?: Inst };
};

type Shard = { x: number; y: number; z: number; vx: number; vy: number; vz: number; frame: number; start: number; life: number };

/** Gerador de números fixo (o visual não usa o sorteio do motor). */
function hash(a: number, b = 0): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Matiz (0–360) de uma cor #rrggbb. */
function hueOf(hex: string): number {
  const n = parseInt(hex.slice(1, 7), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d < 0.08) return 45; // quase cinza: dourado
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/** Direção do Flare (0 = oeste, sentido horário até 7 = sudoeste) para um vetor. */
function flareDir(dx: number, dy: number): number {
  const a = Math.atan2(dy, dx);
  return (((4 + Math.round(a / (Math.PI / 4))) % 8) + 8) % 8;
}

/** Sprite de erupção de cada chefe (o golpe sai do chão no formato do aviso). */
const ERUPTION: Record<string, { name: FxName; spacing: number; size: number; life: number }> = {
  impressora: { name: 'bone', spacing: 1.05, size: 1.1, life: 0.85 },
  api503: { name: 'rock_spike', spacing: 1.25, size: 1.2, life: 0.95 },
  latencia: { name: 'ice', spacing: 0.95, size: 1.0, life: 0.8 },
  inventario: { name: 'caltrops', spacing: 1.1, size: 1.9, life: 1 },
  esquecido: { name: 'thorn', spacing: 1.05, size: 1.05, life: 0.85 },
  bug: { name: 'spark_magenta', spacing: 1.0, size: 1.0, life: 0.45 },
  autenticacao: { name: 'fang', spacing: 1.1, size: 1.05, life: 0.8 },
};

/** Espinhos que sobem e ficam (toca a subida uma vez e para no último quadro). */
const SPIKES = new Set<FxName>(['bone', 'rock_spike', 'thorn', 'fang']);

/** Projéteis com sprite: flechas e virotes seguem a arma de quem atira (arco, besta); magias viram orbe. */
const MISSILE: Record<string, { name: FxName; scale: number; glow?: boolean }> = {
  // Monstros (pelo tipo do chefe que atira)
  'enemy:impressora': { name: 'arrow_paper', scale: 1.15 },
  'enemy:esquecido': { name: 'bolt_red', scale: 1.2 },
  // Herói e invocações
  flecha: { name: 'arrow_hero', scale: 1.1 },
  flecha_perfurante: { name: 'arrow_hero', scale: 1.35, glow: true },
  virote: { name: 'bolt_hero', scale: 1.15 },
  rastreio: { name: 'bolt_hero', scale: 1.25, glow: true },
  rajada: { name: 'bolt_hero', scale: 1.05, glow: true },
  automato: { name: 'bolt_brass', scale: 1.1 },
};

/** Magias do herói desenhadas como orbe animado com rastro (na cor do projétil), e o tamanho de cada uma. */
const HERO_ORB: Record<string, number> = { centelha: 0.55, orbe: 0.8, folha: 0.7, fluxo: 1, prompt: 0.55 };

/** Visual do escudo de cada poder. */
const SHIELD: Record<string, { dome: FxName; ring?: FxName; extra?: 'flames' | 'wall' | 'pcb' | 'halo'; spark: string }> = {
  firewall: { dome: 'dome_blue', ring: 'shield_blue', extra: 'flames', spark: '#ff9a3a' },
  bastiao: { dome: 'dome_gold', ring: 'shield_gold', extra: 'wall', spark: '#ffd36b' },
  placa_mae: { dome: 'dome_green', extra: 'pcb', spark: '#8affc1' },
  juramento_sla: { dome: 'dome_gold', ring: 'shield_gold', extra: 'halo', spark: '#fff1b0' },
  espada: { dome: 'dome_blue', spark: '#cfe6ff' },
};

export class SpellFx {
  private img = new Map<FxName, HTMLImageElement>();
  private tinted = new Map<string, HTMLCanvasElement>();
  private list: Inst[] = [];
  private shards: Shard[] = [];
  private spawned = new Map<number, number>();
  private shieldStart = 0;
  private shieldHit = -9;
  private lastHealFx = -9;

  constructor() {
    if (typeof Image === 'undefined') return;
    for (const name of Object.keys(META) as FxName[]) {
      const url = FILES[`../assets/fx/${name}.png`];
      if (!url) continue;
      const im = new Image();
      im.src = url;
      this.img.set(name, im);
    }
  }

  private ready(name: FxName) {
    const im = this.img.get(name);
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  /** Cópia pintada na cor (os efeitos em cinza: onda e corte). */
  private source(name: FxName, tint?: string): CanvasImageSource | null {
    const im = this.ready(name);
    if (!im || !tint) return im;
    const key = `${name}|${tint}`;
    const hit = this.tinted.get(key);
    if (hit) return hit;
    const c = document.createElement('canvas');
    c.width = im.naturalWidth;
    c.height = im.naturalHeight;
    const g = c.getContext('2d');
    if (!g) return im;
    // Pinta por cima só onde há pixel, mantendo um pouco do brilho original (cinza claro fica cor clara)
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.62;
    g.fillStyle = tint;
    g.fillRect(0, 0, c.width, c.height);
    this.tinted.set(key, c);
    return c;
  }

  private add(i: Inst) {
    this.list.push(i);
    if (this.list.length > 260) this.list.splice(0, this.list.length - 260);
  }

  /** Quadro de uma animação no tempo `el` (s). */
  private frame(m: Meta, el: number, cycle: number, loop: boolean) {
    const per = cycle / m.n;
    const raw = Math.floor(el / per);
    if (!loop) return Math.min(m.n - 1, raw);
    if (m.backForth && m.n > 2) {
      const span = m.n * 2 - 2;
      const k = raw % span;
      return k < m.n ? k : span - k;
    }
    return raw % m.n;
  }

  /** Desenha um quadro com a âncora do sprite no ponto do mundo (x, y), subindo `lift` casas. */
  sprite(v: View, name: FxName, x: number, y: number, frame: number, scale: number, o: { dir?: number; tint?: string; alpha?: number; blend?: GlobalCompositeOperation; lift?: number; scaleY?: number } = {}) {
    const m = META[name];
    const src = this.source(name, o.tint);
    if (!src || (o.alpha ?? 1) <= 0.01) return;
    const k = (v.scale / 32) * scale;
    const p = v.toScreen(x, y - (o.lift ?? 0));
    const g = v.g;
    const prevA = g.globalAlpha;
    const prevB = g.globalCompositeOperation;
    g.globalAlpha = prevA * Math.min(1, o.alpha ?? 1);
    if (o.blend) g.globalCompositeOperation = o.blend;
    const ky = k * (o.scaleY ?? 1);
    g.drawImage(src, frame * m.fw, (o.dir ?? 0) * m.fh, m.fw, m.fh, p.x - m.ax * k, p.y - m.ay * ky, m.fw * k, m.fh * ky);
    g.globalAlpha = prevA;
    g.globalCompositeOperation = prevB;
  }

  /** Escala para o sprite ocupar `tiles` casas de largura. */
  private fit(name: FxName, tiles: number) {
    return (tiles * 32) / META[name].fw;
  }

  /* ───────────────────────── eventos do motor ───────────────────────── */

  event(e: ArenaEvent, s: ArenaState) {
    const t = s.t;
    switch (e.t) {
      case 'cast': {
        // Círculo de conjuração no tom do poder: roxo, verde-água ou dourado
        const hue = hueOf(e.color);
        const runes: FxName = hue >= 230 && hue < 330 ? 'runes_purple' : hue >= 80 && hue < 230 ? 'runes_teal' : 'runes_gold';
        this.add({ name: runes, x: e.x, y: e.y, start: t, life: 0.55, scale: this.fit(runes, 1.6), ground: true, alpha: 0.9 });
        // Curas aparecem ao conjurar, mesmo com a vida cheia
        if (e.powerId === 'cura_remota') this.add({ name: 'heal', x: e.x, y: e.y, start: t, life: 0.85, scale: 1.3 });
        if (e.powerId === 'juramento_sla') this.add({ name: 'heal_gold', x: e.x, y: e.y, start: t, life: 0.9, scale: 1.5 });
        if (e.powerId === 'mesh') this.add({ name: 'heal', x: e.x, y: e.y, start: t, life: 0.7, scale: 1 });
        break;
      }
      case 'nova':
        this.nova(e, t);
        break;
      case 'cone':
        this.cone(e, t);
        break;
      case 'strike':
        this.strike(e, t);
        break;
      case 'heal':
        if (e.src === 'cura_remota' || e.src === 'juramento_sla') break; // já desenhado na conjuração
        if (t - this.lastHealFx > 0.7) {
          // Cura contínua (Malha Mesh) e roubo de vida: brilho menor, sem poluir a tela
          this.add({ name: 'heal', x: e.x, y: e.y + 0.6, start: t, life: 0.6, scale: 0.8, alpha: 0.8 });
          this.lastHealFx = t;
        }
        break;
      case 'shield': {
        this.shieldStart = t;
        const kind = SHIELD[e.src] ?? SHIELD.espada!;
        this.add({ name: 'wave', x: e.x, y: e.y, start: t, life: 0.45, scale: this.fit('wave', 2.4), tint: kind.spark, blend: 'lighter', alpha: 0.7, ground: true });
        if (e.src === 'juramento_sla') this.add({ name: 'thunder_gold', x: e.x, y: e.y, start: t, life: 0.35, scale: 0.9 });
        break;
      }
      case 'shieldHit': {
        this.shieldHit = t;
        const kind = SHIELD[e.src] ?? SHIELD.espada!;
        this.add({ name: 'spark', x: e.x + (hash(t * 1000) - 0.5) * 0.6, y: e.y - 0.1, start: t, life: 0.22, scale: 0.8, tint: kind.spark, blend: 'lighter' });
        if (e.broken) {
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2 + hash(i, t * 100) * 0.4;
            const sp = 1.6 + hash(t * 100, i) * 1.8;
            this.shards.push({ x: e.x + Math.cos(a) * 0.5, y: e.y + Math.sin(a) * 0.25, z: 0.8 + hash(i) * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5, vz: 1.5 + hash(i, 7) * 2, frame: i % 4, start: t, life: 0.7 + hash(i, 3) * 0.3 });
          }
          this.add({ name: 'wave', x: e.x, y: e.y, start: t, life: 0.35, scale: this.fit('wave', 2), tint: kind.spark, blend: 'lighter', ground: true });
        }
        break;
      }
      case 'eruption':
        this.eruption(e, s);
        break;
      case 'summon':
        this.add({ name: 'runes_gold', x: e.x, y: e.y, start: t, life: 0.8, scale: this.fit('runes_gold', 1.8), ground: true });
        break;
      default:
        break;
    }
  }

  private nova(e: Extract<ArenaEvent, { t: 'nova' }>, t: number) {
    const d = e.r * 2;
    switch (e.src) {
      case 'merge':
        this.add({ name: 'quake', x: e.x, y: e.y, start: t, life: 0.7, scale: this.fit('quake', d * 1.05), ground: true });
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + 0.4;
          this.add({ name: 'rock_spike', x: e.x + Math.cos(a) * e.r * 0.7, y: e.y + Math.sin(a) * e.r * 0.7, start: t + 0.05 + i * 0.04, life: 0.8, scale: 0.75 });
        }
        break;
      case 'quarentena':
        this.add({ name: 'wave', x: e.x, y: e.y, start: t, life: 0.45, scale: this.fit('wave', d), tint: e.color, blend: 'lighter', alpha: 0.5, ground: true });
        this.add({ name: 'triangles', x: e.x, y: e.y, start: t, life: 0.9, scale: this.fit('triangles', d), ground: true, loop: true });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.add({ name: 'spark', x: e.x + Math.cos(a) * e.r * 0.8, y: e.y + Math.sin(a) * e.r * 0.8, start: t + 0.08, life: 0.3, scale: 0.7, blend: 'lighter' });
        }
        break;
      case 'bastiao':
        this.add({ name: 'wave', x: e.x, y: e.y, start: t, life: 0.55, scale: this.fit('wave', d), tint: '#ffd36b', blend: 'lighter', ground: true });
        this.add({ name: 'quake', x: e.x, y: e.y, start: t, life: 0.6, scale: this.fit('quake', d * 0.9), ground: true, alpha: 0.8 });
        break;
      case 'visao_preditiva':
        // Olho que tudo vê: triângulos girando em volta do herói e brilho sobre os inimigos marcados
        this.add({ name: 'triangles', x: e.x, y: e.y, start: t, life: 0.9, scale: this.fit('triangles', 3.2), ground: true, loop: true, alpha: 0.7 });
        this.add({ name: 'sparkle', x: e.x, y: e.y, start: t, life: 1, scale: 1.4, loop: true, tint: '#bff8ff', blend: 'lighter' });
        break;
      case 'alucinacao':
        this.add({ name: 'wave', x: e.x, y: e.y, start: t, life: 0.45, scale: this.fit('wave', d), tint: e.color, blend: 'lighter', alpha: 0.4, ground: true });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          this.add({ name: 'mist_purple', x: e.x + Math.cos(a) * e.r * 0.65, y: e.y + Math.sin(a) * e.r * 0.65, start: t + i * 0.03, life: 0.9, scale: 0.55, alpha: 0.6 });
        }
        break;
      case 'giro_lanca':
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          this.add({ name: 'cleave', x: e.x + Math.cos(a) * e.r * 0.55, y: e.y + Math.sin(a) * e.r * 0.55 - 0.4, start: t + i * 0.05, life: 0.3, scale: this.fit('cleave', e.r * 1.2), dir: flareDir(Math.cos(a), Math.sin(a)), tint: e.color });
        }
        this.add({ name: 'quake', x: e.x, y: e.y, start: t, life: 0.5, scale: this.fit('quake', d * 0.8), ground: true, alpha: 0.6 });
        break;
      case 'sobrecarga':
        this.add({ name: 'thunder_gold', x: e.x, y: e.y, start: t, life: 0.4, scale: 1.1 });
        this.add({ name: 'wave', x: e.x, y: e.y, start: t, life: 0.45, scale: this.fit('wave', d), tint: e.color, blend: 'lighter', alpha: 0.4, ground: true });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.add({ name: 'thunder_gold', x: e.x + Math.cos(a) * e.r * 0.75, y: e.y + Math.sin(a) * e.r * 0.75, start: t + 0.05 + i * 0.03, life: 0.3, scale: 0.6 });
        }
        break;
      default:
        if (e.src?.startsWith('monstro:')) break; // anel dos chefes: a erupção desenha
        this.add({ name: 'wave', x: e.x, y: e.y, start: t, life: 0.5, scale: this.fit('wave', d), tint: e.color, blend: 'lighter', alpha: 0.8, ground: true });
    }
  }

  private cone(e: Extract<ArenaEvent, { t: 'cone' }>, t: number) {
    const dir = flareDir(e.dir.x, e.dir.y);
    const mid = { x: e.x + e.dir.x * e.range * 0.55, y: e.y + e.dir.y * e.range * 0.55 };
    const tip = { x: e.x + e.dir.x * e.range * 0.9, y: e.y + e.dir.y * e.range * 0.9 };
    this.add({ name: 'cleave', x: mid.x, y: mid.y - 0.45, start: t, life: 0.32, scale: this.fit('cleave', e.range * 1.7), dir, tint: e.color });
    if (e.src === 'martelada') {
      this.add({ name: 'quake', x: tip.x, y: tip.y, start: t + 0.04, life: 0.55, scale: this.fit('quake', 2.2), ground: true });
      this.add({ name: 'rock_spike', x: tip.x, y: tip.y, start: t + 0.04, life: 0.7, scale: 0.7 });
    } else if (e.src === 'golpe_atendimento') {
      this.add({ name: 'heal_gold', x: e.x, y: e.y, start: t + 0.1, life: 0.6, scale: 0.8 });
    } else if (e.src === 'bloqueio') {
      this.add({ name: 'spark', x: tip.x, y: tip.y - 0.4, start: t + 0.05, life: 0.25, scale: 0.9, tint: '#bfe3ff', blend: 'lighter' });
    }
  }

  private strike(e: Extract<ArenaEvent, { t: 'strike' }>, t: number) {
    switch (e.src) {
      case 'grande_automacao':
        this.add({ name: 'thunder_purple', x: e.x, y: e.y, start: t, life: 0.3, scale: 0.9 });
        this.add({ name: 'runes_purple', x: e.x, y: e.y, start: t, life: 0.45, scale: this.fit('runes_purple', e.r * 2), ground: true });
        break;
      case 'tempestade_nuvem':
        this.add({ name: 'thunder', x: e.x, y: e.y, start: t, life: 0.3, scale: 0.95 });
        this.add({ name: 'spark', x: e.x, y: e.y - 0.2, start: t + 0.05, life: 0.25, scale: 0.8, blend: 'lighter' });
        break;
      case 'transmutacao':
        // Frasco estourando: onda do líquido e faíscas químicas
        this.add({ name: 'wave', x: e.x, y: e.y, start: t, life: 0.4, scale: this.fit('wave', e.r * 2), tint: '#3fd0c9', blend: 'lighter', alpha: 0.6, ground: true });
        this.add({ name: 'spark', x: e.x, y: e.y - 0.2, start: t, life: 0.3, scale: 0.7, tint: '#5ee6d8', blend: 'lighter' });
        break;
      default:
        if (e.src) this.add({ name: 'blast', x: e.x, y: e.y, start: t, life: 0.45, scale: this.fit('blast', e.r * 2), ground: true });
    }
  }

  /** Pontos onde o golpe do chefe sai do chão, no formato do aviso. */
  private points(sh: Shape, s: ArenaState, spacing: number, from: { x: number; y: number }): { x: number; y: number }[] {
    const out: { x: number; y: number }[] = [];
    const jitter = (i: number) => (hash(i, Math.round(s.t * 100)) - 0.5) * spacing * 0.4;
    switch (sh.shape) {
      case 'circle':
        out.push({ x: sh.x, y: sh.y });
        for (let r = spacing; r <= sh.r + 0.01; r += spacing) {
          const n = Math.max(5, Math.round((Math.PI * 2 * r) / spacing));
          for (let i = 0; i < n; i++) out.push({ x: sh.x + Math.cos((i / n) * Math.PI * 2 + r) * r + jitter(i), y: sh.y + Math.sin((i / n) * Math.PI * 2 + r) * r + jitter(i + 50) });
        }
        break;
      case 'ring':
        for (let r = sh.r0 + spacing * 0.5; r <= sh.r1; r += spacing) {
          const n = Math.max(6, Math.round((Math.PI * 2 * r) / spacing));
          for (let i = 0; i < n; i++) out.push({ x: sh.x + Math.cos((i / n) * Math.PI * 2 + r) * r, y: sh.y + Math.sin((i / n) * Math.PI * 2 + r) * r });
        }
        break;
      case 'cone': {
        const base = Math.atan2(sh.dir.y, sh.dir.x);
        const half = (sh.angle / 2) * (Math.PI / 180);
        for (let r = spacing; r <= sh.range + 0.01; r += spacing) {
          const n = Math.max(2, Math.round((2 * half * r) / spacing) + 1);
          for (let i = 0; i < n; i++) {
            const a = base - half + (2 * half * i) / (n - 1);
            out.push({ x: sh.x + Math.cos(a) * r + jitter(i), y: sh.y + Math.sin(a) * r + jitter(i + 9) });
          }
        }
        break;
      }
      case 'line': {
        const side = { x: -sh.dir.y, y: sh.dir.x };
        const cols = Math.max(1, Math.round(sh.width / spacing));
        for (let d = spacing * 0.6; d <= sh.length; d += spacing) {
          for (let c = 0; c < cols; c++) {
            const off = cols === 1 ? 0 : (c / (cols - 1) - 0.5) * sh.width * 0.8;
            out.push({ x: sh.x + sh.dir.x * d + side.x * off, y: sh.y + sh.dir.y * d + side.y * off });
          }
        }
        break;
      }
      case 'safe':
        for (let y = 0.8; y < s.h; y += spacing * 1.5) {
          for (let x = 0.8; x < s.w; x += spacing * 1.5) {
            const p = { x: x + jitter(x * 7 + y), y: y + jitter(x + y * 7) };
            if (!sh.safes.some((c) => Math.hypot(p.x - c.x, p.y - c.y) < c.r + 0.3)) out.push(p);
          }
        }
        break;
    }
    // Onda: os mais perto do monstro sobem primeiro
    return out.filter((p) => p.x > 0.2 && p.y > 0.2 && p.x < s.w - 0.2 && p.y < s.h - 0.2).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
  }

  private eruption(e: Extract<ArenaEvent, { t: 'eruption' }>, s: ArenaState) {
    const t = s.t;
    const spec = ERUPTION[e.arch];
    const light = e.pattern === 'bite' || e.pattern === 'swipe';
    // Lacaios e mordidas: garra em arco na cor do monstro
    for (const sh of e.shapes) {
      if (sh.shape === 'cone') {
        const mid = { x: sh.x + sh.dir.x * sh.range * 0.55, y: sh.y + sh.dir.y * sh.range * 0.55 };
        this.add({ name: 'cleave', x: mid.x, y: mid.y - 0.45, start: t, life: 0.3, scale: this.fit('cleave', sh.range * 1.6), dir: flareDir(sh.dir.x, sh.dir.y), tint: '#ffe0d0' });
      }
    }
    if (!spec || (!e.boss && light)) return;
    if (light && e.pattern === 'bite') return;
    for (const sh of e.shapes) {
      const pts = this.points(sh, s, spec.spacing, e);
      const cap = sh.shape === 'safe' ? 70 : 40;
      pts.slice(0, cap).forEach((p, i) => {
        const delay = Math.min(0.45, Math.hypot(p.x - e.x, p.y - e.y) * 0.045);
        const big = e.critical ? 1.15 : 1;
        this.add({ name: spec.name, x: p.x, y: p.y, start: t + delay, life: spec.life, scale: spec.size * big * (0.85 + hash(i, 3) * 0.3), loop: SPIKES.has(spec.name) ? false : undefined, cycle: SPIKES.has(spec.name) ? 0.32 : undefined, hold: true });
      });
      if (sh.shape === 'circle' || sh.shape === 'ring') {
        const r = sh.shape === 'circle' ? sh.r : sh.r1;
        if (e.arch === 'api503' || e.arch === 'inventario') this.add({ name: 'quake', x: sh.x, y: sh.y, start: t, life: 0.7, scale: this.fit('quake', r * 2), ground: true });
        if (e.arch === 'latencia') this.add({ name: 'mist_cyan', x: sh.x, y: sh.y, start: t, life: 1, scale: this.fit('mist_cyan', r * 1.6), alpha: 0.5 });
        if (e.arch === 'esquecido') this.add({ name: 'mist_red', x: sh.x, y: sh.y, start: t, life: 1, scale: this.fit('mist_red', r * 1.6), alpha: 0.45 });
      }
    }
  }

  /* ───────────────────────── desenho por quadro ───────────────────────── */

  private drawInst(v: View, i: Inst, t: number) {
    const m = META[i.name];
    const el = t - i.start;
    if (el < 0) return;
    const cycle = i.cycle ?? m.ms / 1000;
    const loop = i.loop ?? m.loop;
    let alpha = i.alpha ?? 1;
    const left = i.life - el;
    if (left < 0.2) alpha *= Math.max(0, left / 0.2);
    let lift = 0;
    let frame: number;
    if (i.fall) {
      const k = Math.min(1, el / i.fall.dur);
      lift = i.fall.from * (1 - k * k);
      frame = Math.floor(el / (cycle / m.n)) % m.n;
    } else if (!loop && !i.hold) {
      frame = Math.min(m.n - 1, Math.floor((el / i.life) * m.n));
    } else frame = this.frame(m, el, cycle, loop);
    this.sprite(v, i.name, i.x, i.y, frame, i.scale, { dir: i.dir, tint: i.tint, alpha, blend: i.blend, lift });
  }

  private step(t: number) {
    const next: Inst[] = [];
    for (const i of this.list) {
      if (i.fall && i.fall.then && t - i.start >= i.fall.dur) {
        next.push({ ...i.fall.then, start: i.start + i.fall.dur });
        continue;
      }
      if (t < i.start + i.life) next.push(i);
    }
    this.list = next;
  }

  /** Efeitos deitados no chão (runas, terremoto, onda), antes dos personagens. */
  drawGround(v: View, s: ArenaState) {
    this.step(s.t);
    for (const i of this.list) if (i.ground) this.drawInst(v, i, s.t);
  }

  /** Efeitos em pé (ossos, pedras, raios, cortes), depois dos personagens; cacos do escudo. */
  drawTop(v: View, s: ArenaState) {
    const standing = this.list.filter((i) => !i.ground).sort((a, b) => a.y - b.y);
    for (const i of standing) this.drawInst(v, i, s.t);
    const m = META.shards;
    this.shards = this.shards.filter((p) => s.t < p.start + p.life);
    for (const p of this.shards) {
      const el = s.t - p.start;
      const z = Math.max(0, p.z + p.vz * el - 4.5 * el * el);
      this.sprite(v, 'shards', p.x + p.vx * el, p.y + p.vy * el, p.frame, 1.4, { lift: z, alpha: 1 - el / p.life });
      void m;
    }
  }

  /* ───────────────────────── projéteis ───────────────────────── */

  /** Desenha o quadro inteiro de um sprite centrado em (px, py) na tela, girado. */
  private spun(v: View, name: FxName, px: number, py: number, frame: number, scale: number, angle: number, o: { tint?: string; alpha?: number; blend?: GlobalCompositeOperation } = {}) {
    const m = META[name];
    const src = this.source(name, o.tint);
    if (!src) return;
    const k = (v.scale / 32) * scale;
    const g = v.g;
    g.save();
    g.globalAlpha *= o.alpha ?? 1;
    if (o.blend) g.globalCompositeOperation = o.blend;
    g.translate(px, py);
    g.rotate(angle);
    g.drawImage(src, frame * m.fw, 0, m.fw, m.fh, -(m.fw * k) / 2, -(m.fh * k) / 2, m.fw * k, m.fh * k);
    g.restore();
  }

  /**
   * Flechas, virotes e magias dos monstros com sprite, na altura da mão (o motor guarda o projétil 0,3 casa
   * acima do chão) e com sombra no chão. Devolve false quando o tipo usa o desenho antigo do renderer.
   */
  projectile(v: View, pr: Projectile, now: number): boolean {
    const key = pr.owner === 'enemy' ? `enemy:${pr.kind}` : pr.kind;
    const spec = MISSILE[key];
    const orbScale = pr.owner === 'enemy' ? 1 : HERO_ORB[pr.kind];
    const orb = !spec && orbScale !== undefined;
    if (!spec && !orb) return false;
    if (!this.ready(spec ? spec.name : 'orb')) return false;
    const g = v.g;
    const ground = v.toScreen(pr.x, pr.y + 0.32);
    const p = v.toScreen(pr.x, pr.y - 0.22);
    const ang = Math.atan2(pr.vy, pr.vx);
    const speed = Math.hypot(pr.vx, pr.vy) || 1;
    const back = { x: -pr.vx / speed, y: -pr.vy / speed };
    // Sombra no chão
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.beginPath();
    g.ellipse(ground.x, ground.y, v.scale * 0.16, v.scale * 0.05, 0, 0, Math.PI * 2);
    g.fill();
    if (orb) {
      // Orbe de magia na cor do monstro, com rastro
      const f = Math.floor(now / 100) % META.orb.n;
      const os = orbScale!;
      for (let i = 3; i >= 1; i--) this.spun(v, 'orb', p.x + back.x * v.scale * 0.2 * i * os, p.y + back.y * v.scale * 0.2 * i * os, f, (0.9 - i * 0.15) * os, 0, { tint: pr.color, alpha: 0.35 / i, blend: 'lighter' });
      this.spun(v, 'orb', p.x, p.y, f, os, now / 300, { tint: pr.color, blend: 'lighter' });
      return true;
    }
    // Rastro curto de velocidade e brilho dos poderes
    for (let i = 1; i <= 2; i++) this.spun(v, spec!.name, p.x + back.x * v.scale * 0.2 * i, p.y + back.y * v.scale * 0.2 * i, 0, spec!.scale, ang, { alpha: 0.22 / i });
    if (spec!.glow) this.spun(v, 'orb', p.x - back.x * v.scale * 0.12, p.y - back.y * v.scale * 0.12, Math.floor(now / 100) % META.orb.n, 0.45, 0, { tint: pr.color, alpha: 0.3, blend: 'lighter' });
    this.spun(v, spec!.name, p.x, p.y, 0, spec!.scale, ang);
    return true;
  }

  /* ───────────────────────── zonas no chão ───────────────────────── */

  /** Desenha a zona com sprites. Devolve false se o tipo não tem visual próprio (fica o círculo antigo). */
  zone(v: View, z: Zone, s: ArenaState): boolean {
    const t = s.t;
    const el = t - z.start;
    const left = z.until - t;
    const fade = Math.min(1, el * 5, left * 4);
    const d = z.r * 2;
    const ring = (color: string, a = 0.35) => {
      const p = v.toScreen(z.x, z.y);
      v.g.save();
      v.g.globalAlpha = a * fade;
      v.g.strokeStyle = color;
      v.g.lineWidth = 2;
      v.g.setLineDash([4, 6]);
      v.g.beginPath();
      v.g.arc(p.x, p.y, z.r * v.scale, 0, Math.PI * 2);
      v.g.stroke();
      v.g.restore();
    };
    switch (z.kind) {
      case 'breakpoint': {
        ring(z.color, 0.45);
        const sc = this.fit('trap_open', 2.5);
        const closing = left < 0.25;
        if (closing) this.sprite(v, 'trap_close', z.x, z.y, Math.min(3, Math.floor((0.25 - left) / 0.0625)), sc, { alpha: Math.min(1, left * 8 + 0.3) });
        else this.sprite(v, 'trap_open', z.x, z.y, Math.min(3, Math.floor(el / 0.1)), sc);
        // Quem pisou fica preso: mandíbula fechada nos pés
        for (const e of s.enemies) {
          if (Math.hypot(e.x - z.x, e.y - z.y) > z.r + e.r * 0.5) continue;
          this.sprite(v, 'trap_close', e.x, e.y + 0.05, 1, this.fit('trap_close', 1.1), { alpha: 0.95 });
        }
        return true;
      }
      case 'loop':
        this.sprite(v, 'runes_purple', z.x, z.y, this.frame(META.runes_purple, el, 0.5, true), this.fit('runes_purple', d * 1.15), { alpha: 0.9 * fade, blend: 'lighter' });
        return true;
      case 'base_conhecimento':
        this.sprite(v, 'runes_gold', z.x, z.y, this.frame(META.runes_gold, el, 0.6, true), this.fit('runes_gold', d * 1.05), { alpha: 0.55 * fade, blend: 'lighter' });
        this.every(z, 0.7, t, (k) => this.add({ name: 'heal_gold', x: s.hero.x + (hash(z.id, k) - 0.5) * 0.4, y: s.hero.y + 0.6, start: t, life: 0.6, scale: 0.75 }));
        return true;
      case 'consulta_lenta':
      case 'nevoa':
        this.puffs(v, z, z.kind === 'nevoa' ? 'mist_cyan' : 'mist_green', el, fade, 0.6);
        ring(z.color, 0.3);
        return true;
      case 'tempestade_pacotes':
        this.puffs(v, z, 'mist_cyan', el, fade, 0.35);
        ring(z.color, 0.35);
        this.every(z, 0.28, t, (k) => {
          const a = hash(z.id, k) * Math.PI * 2;
          const r = Math.sqrt(hash(k, z.id)) * z.r * 0.85;
          this.add({ name: 'thunder_green', x: z.x + Math.cos(a) * r, y: z.y + Math.sin(a) * r, start: t, life: 0.3, scale: 0.8 });
        });
        return true;
      case 'chuva_flechas':
        ring(z.color, 0.35);
        this.every(z, 0.06, t, (k) => {
          const a = hash(z.id, k) * Math.PI * 2;
          const r = Math.sqrt(hash(k, z.id + 1)) * z.r * 0.9;
          const x = z.x + Math.cos(a) * r;
          const y = z.y + Math.sin(a) * r;
          const stuck: Inst = { name: 'arrow_stuck', x, y, start: 0, life: Math.max(0.3, z.until - t + 0.2), scale: 0.9, dir: 6, hold: true };
          this.add({ name: 'arrow_fall', x, y, start: t, life: 1, scale: 0.9, dir: 6, fall: { from: 3, dur: 0.2, then: stuck } });
        });
        return true;
      case 'singularidade': {
        this.sprite(v, 'runes_teal', z.x, z.y, this.frame(META.runes_teal, el, 0.35, true), this.fit('runes_teal', d), { alpha: 0.8 * fade, blend: 'lighter' });
        for (let i = 0; i < 7; i++) {
          const k = (el * 0.6 + i / 7) % 1;
          const r = z.r * (1 - k);
          const a = i * 0.9 + el * 3.2 + k * 4;
          this.sprite(v, 'mist_purple', z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, 2 + (i % 3), 0.35 + (1 - k) * 0.35, { alpha: 0.7 * fade * Math.min(1, k * 4) });
        }
        return true;
      }
      default:
        return false;
    }
  }

  /** Nuvem de fumaça: vários sopros animados dentro da zona, cada um num tempo. */
  private puffs(v: View, z: Zone, name: FxName, el: number, fade: number, alpha: number) {
    const n = 6;
    const m = META[name];
    const spots = [{ x: 0, y: 0 }, ...Array.from({ length: n }, (_, i) => ({ x: Math.cos((i / n) * Math.PI * 2 + z.id) * 0.55, y: Math.sin((i / n) * Math.PI * 2 + z.id) * 0.55 }))];
    spots.forEach((p, i) => {
      // Fica nos quadros do meio (névoa cheia), indo e voltando
      const ph = (el * 0.9 + i * 0.37) % 1;
      const frame = 3 + Math.floor(Math.abs(Math.sin(ph * Math.PI)) * (m.n - 5));
      this.sprite(v, name, z.x + p.x * z.r, z.y + p.y * z.r + 0.3, frame, this.fit(name, z.r * 1.1), { alpha: alpha * fade });
    });
  }

  /** Dispara `fn` a cada `every` segundos enquanto a zona existe (sem repetir entre quadros). */
  private every(z: Zone, every: number, t: number, fn: (k: number) => void) {
    let k = this.spawned.get(z.id) ?? Math.floor((t - z.start) / every);
    const target = Math.floor((t - z.start) / every);
    let guard = 0;
    while (k <= target && guard++ < 12) {
      fn(k);
      k++;
    }
    this.spawned.set(z.id, k);
    if (this.spawned.size > 50) for (const id of [...this.spawned.keys()].slice(0, 20)) this.spawned.delete(id);
  }

  /* ───────────────────────── escudos e reforços no herói ───────────────────────── */

  /** Parte de trás do escudo e dos reforços (antes do corpo do herói). */
  heroBack(v: View, s: ArenaState) {
    const h = s.hero;
    const t = s.t;
    if (h.shield > 0 && h.shieldUntil > t) {
      const kind = SHIELD[h.shieldSrc] ?? SHIELD.espada!;
      const el = t - this.shieldStart;
      if (kind.ring) this.sprite(v, kind.ring, h.x, h.y + 0.25, this.frame(META[kind.ring], el, 0.4, true), 1, { alpha: 0.85, blend: 'lighter', scaleY: 0.5 });
      if (kind.extra === 'flames') this.flames(v, s, el, true);
      if (kind.extra === 'wall') this.wall(v, s, el, true);
      if (kind.extra === 'pcb') this.pcb(v, s, el, true);
    }
  }

  /** Frente do escudo (cúpula, chamas da frente, placas) e reforços, depois do corpo. */
  heroFront(v: View, s: ArenaState) {
    const h = s.hero;
    const t = s.t;
    if (h.shield > 0 && h.shieldUntil > t) {
      const kind = SHIELD[h.shieldSrc] ?? SHIELD.espada!;
      const el = t - this.shieldStart;
      const grow = Math.min(1, el / 0.18);
      const left = h.shieldUntil - t;
      // Cúpula: fica mais fraca conforme o escudo se gasta; pisca ao segurar golpe e nos últimos segundos
      const hp = h.shieldMax > 0 ? Math.max(0, Math.min(1, h.shield / h.shieldMax)) : 1;
      const hitFlash = Math.max(0, 1 - (t - this.shieldHit) / 0.2);
      const blink = left < 1.5 && Math.floor(t * 8) % 2 === 0 ? 0.45 : 1;
      const size = (kind.dome === 'dome_gold' && h.shieldSrc !== 'espada' ? 1.2 : 1.05) * grow;
      this.sprite(v, kind.dome, h.x, h.y + 0.08, this.frame(META[kind.dome], el, 0.9, true), size, { alpha: (0.55 + 0.45 * hp) * blink });
      if (hitFlash > 0) this.sprite(v, kind.dome, h.x, h.y + 0.08, 0, size, { alpha: hitFlash, blend: 'lighter' });
      if (kind.extra === 'flames') this.flames(v, s, el, false);
      if (kind.extra === 'wall') this.wall(v, s, el, false);
      if (kind.extra === 'pcb') this.pcb(v, s, el, false);
      if (kind.extra === 'halo') this.sprite(v, 'sparkle', h.x, h.y, this.frame(META.sparkle, el, 1, true), 1.3, { blend: 'lighter' });
      // Barrinha do escudo sobre a cabeça
      const p = v.toScreen(h.x, h.y - 1.75);
      const w = v.scale * 0.9;
      v.g.fillStyle = 'rgba(0,0,0,.6)';
      v.g.fillRect(p.x - w / 2 - 1, p.y - 1, w + 2, 5);
      v.g.fillStyle = kind.spark;
      v.g.fillRect(p.x - w / 2, p.y, w * hp, 3);
    }
    for (const b of h.buffs) {
      if (b.until <= t) continue;
      const el = t;
      switch (b.src) {
        case 'forja':
          // Mãos em brasa: duas chamas e faíscas
          this.sprite(v, 'flame', h.x - 0.32, h.y - 0.35, this.frame(META.flame, el, 0.48, true), 0.9);
          this.sprite(v, 'flame', h.x + 0.32, h.y - 0.35, this.frame(META.flame, el + 0.2, 0.48, true), 0.9);
          break;
        case 'regressao':
          this.sprite(v, 'sparkle', h.x, h.y, this.frame(META.sparkle, el, 0.8, true), 1.1, { blend: 'lighter', tint: '#f2ff7a' });
          break;
        case 'elixir_insight':
        case 'visao_preditiva':
          this.sprite(v, 'sparkle', h.x, h.y, this.frame(META.sparkle, el, 1, true), 1.1, { blend: 'lighter', tint: '#7ef0ff' });
          break;
        case 'sobrecarga':
          if (Math.floor(t * 6) % 3 === 0) this.sprite(v, 'spark', h.x, h.y + 0.4, Math.floor(t * 30) % 6, 0.8, { tint: '#ffe14d', blend: 'lighter', alpha: 0.8 });
          break;
        case 'mesh':
          this.sprite(v, 'heal', h.x, h.y + 0.05, this.frame(META.heal, el, 0.9, true), 0.85, { alpha: 0.85 });
          break;
        default:
          break;
      }
    }
  }

  /** Escudo Firewall: anel de chamas em volta do herói (as de trás antes do corpo). */
  private flames(v: View, s: ArenaState, el: number, back: boolean) {
    const h = s.hero;
    const n = 12;
    const rise = Math.min(1, el / 0.3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + el * 0.8;
      const sy = Math.sin(a);
      if (back !== sy < 0) continue;
      this.sprite(v, 'flame', h.x + Math.cos(a) * 0.85, h.y + sy * 0.42 + 0.1, this.frame(META.flame, el + i * 0.13, 0.48, true), 1.1 * rise, { scaleY: rise });
    }
  }

  /** Bastião: ameias de pedra que sobem do chão em volta do herói. */
  private wall(v: View, s: ArenaState, el: number, back: boolean) {
    const h = s.hero;
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / n;
      const sy = Math.sin(a);
      if (back !== sy < 0) continue;
      const rise = Math.max(0, Math.min(1, (el - i * 0.025) / 0.25));
      this.sprite(v, 'merlon', h.x + Math.cos(a) * 1.05, h.y + sy * 0.55 + 0.15, 0, 1.15, { scaleY: rise, alpha: 0.95 });
    }
  }

  /** Placa-Mãe: placas de circuito orbitando o herói. */
  private pcb(v: View, s: ArenaState, el: number, back: boolean) {
    const h = s.hero;
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + el * 2.2;
      const sy = Math.sin(a);
      if (back !== sy < 0) continue;
      const bob = Math.sin(el * 4 + i) * 0.06;
      this.sprite(v, 'pcb', h.x + Math.cos(a) * 0.8, h.y + sy * 0.35 - 0.55 + bob, Math.floor(el * 4 + i) % 2, 1.25, { alpha: 0.95 });
    }
  }
}
