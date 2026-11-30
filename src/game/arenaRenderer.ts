/**
 * Desenha a arena (Canvas 2D, visão de cima em pixel art). Só lê o estado do motor (domain/arena.ts).
 */
import { type ArenaEvent, type ArenaState, type EnemyState, type Projectile } from '../domain/arena';
import { CLASSES } from '../domain/classes';
import type { Appearance } from '../domain/appearance';
import { ITEMS, type ItemId } from '../domain/items';
import { LPC_ANIM, LPC_DIR_ROW, LPC_FRAME, composeSheet, type LpcAnim } from './lpcComposer';
import { makeMonsterSheet, MONSTER_FRAME } from './monsterArt';
import { makeMobSheet } from './pixelArt';
import { gripOf, shieldOf, weaponSprite, WEAPON_SIZE } from './weaponArt';
import { bonkSheet, bubbleSheet, crackSheet, flareSheet, glyphSheet, leafSheet, potionSprite, puffSheet, slashSheet, sparkSheet, thrustSheet, weaponFrames, type Sheet } from './combatSprites';
import { BODY_MOTION, bodyFrame, castPose, weaponPose, type Pose } from './weaponMotion';

export type Camera = { scale: number; ox: number; oy: number };

/** Sprite de efeito no mundo: posição e largura em casas, tempo no relógio do jogo (congela na pausa de impacto). */
type FxSprite = { sheet: Sheet; x: number; y: number; angle: number; flip?: boolean; start: number; dur: number; w: number; ground?: boolean };

/** Tempo da animação de beber poção (s). */
const DRINK_TIME = 0.55;

type HandPose = { x: number; y: number; behind: boolean };
/** Posição da mão da arma no quadro LPC (64px) por direção. */
const HAND: Record<keyof typeof LPC_DIR_ROW, HandPose> = {
  down: { x: 21, y: 44, behind: false },
  up: { x: 43, y: 42, behind: true },
  left: { x: 25, y: 43, behind: false },
  right: { x: 39, y: 43, behind: true },
};
const OFF_HAND: Record<keyof typeof LPC_DIR_ROW, HandPose> = {
  down: { x: 42, y: 44, behind: false },
  up: { x: 22, y: 42, behind: true },
  left: { x: 36, y: 43, behind: true },
  right: { x: 28, y: 43, behind: false },
};
const ANGLE: Record<keyof typeof LPC_DIR_ROW, number> = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 };

export class ArenaRenderer {
  private g: CanvasRenderingContext2D | null;
  private floor: HTMLCanvasElement | null = null;
  private heroSheet: HTMLCanvasElement | null = null;
  private mobSheets = new Map<string, HTMLCanvasElement>();
  private mapW = 18;
  private mapH = 11;
  private theme: 'boss' | 'hunt' = 'boss';
  private w = 0;
  private h = 0;
  private dpr = 1;
  cam: Camera = { scale: 40, ox: 0, oy: 0 };

  constructor(private canvas: HTMLCanvasElement, private appearance: Appearance) {
    this.g = canvas.getContext?.('2d') ?? null;
    composeSheet(appearance).then((s) => (this.heroSheet = s)).catch(() => undefined);
    this.resize();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.max(1, Math.round(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * this.dpr));
    this.floor = null;
  }

  /** Celular em pé: câmera segue o herói com zoom; senão a arena inteira cabe na tela. */
  private updateCamera(s: ArenaState) {
    const portrait = this.h > this.w * 1.1;
    const big = s.w > 20;
    // Arena da Torre: cabe inteira na tela. Celular e mapa de caça: a câmera segue o herói.
    const viewW = portrait ? 9.5 : big ? 19 : s.w + 0.6;
    const viewH = portrait ? (this.h / this.w) * viewW : big ? (this.h / this.w) * viewW : s.h + 1.4;
    const scale = Math.min(this.w / viewW, this.h / viewH);
    let cx = s.w / 2;
    let cy = s.h / 2;
    const follow = portrait || big;
    if (follow) {
      const halfW = this.w / scale / 2;
      const halfH = this.h / scale / 2;
      cx = Math.max(halfW - 0.3, Math.min(s.w - halfW + 0.3, s.hero.x));
      cy = Math.max(halfH - 0.6, Math.min(s.h - halfH + 0.6, s.hero.y));
      if (halfW * 2 > s.w + 0.6) cx = s.w / 2;
      if (halfH * 2 > s.h + 1.2) cy = s.h / 2;
    }
    if (Math.abs(scale - this.cam.scale) > 0.01) this.floor = null;
    this.cam = { scale, ox: this.w / 2 - cx * scale, oy: this.h / 2 - cy * scale + (follow ? 0 : scale * 0.3) };
  }

  toScreen(x: number, y: number) {
    return { x: this.cam.ox + x * this.cam.scale, y: this.cam.oy + y * this.cam.scale };
  }

  toWorld(px: number, py: number) {
    return { x: (px - this.cam.ox) / this.cam.scale, y: (py - this.cam.oy) / this.cam.scale };
  }

  private buildFloor() {
    const sc = this.cam.scale;
    const W = this.mapW;
    const H = this.mapH;
    const field = this.theme === 'hunt';
    const c = document.createElement('canvas');
    c.width = Math.ceil(W * sc);
    c.height = Math.ceil(H * sc);
    const g = c.getContext('2d')!;
    // Arena: lajotas de pedra. Caça: campo de grama com trilhas e flores (semente fixa).
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const tones = field ? ['#3f6b35', '#3a6331', '#44723a'] : ['#4a4f45', '#454a40', '#50554a'];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        g.fillStyle = tones[Math.floor(rnd() * 3)]!;
        g.fillRect(x * sc, y * sc, sc, sc);
        if (!field) {
          g.fillStyle = 'rgba(0,0,0,.28)';
          g.fillRect(x * sc, y * sc + sc - Math.max(1, sc * 0.06), sc, Math.max(1, sc * 0.06));
          g.fillRect(x * sc + sc - Math.max(1, sc * 0.06), y * sc, Math.max(1, sc * 0.06), sc);
          g.fillStyle = 'rgba(255,255,255,.05)';
          g.fillRect(x * sc, y * sc, sc, Math.max(1, sc * 0.05));
        }
        if (rnd() < (field ? 0.35 : 0.18)) {
          g.fillStyle = field ? 'rgba(120,170,80,.55)' : 'rgba(86,140,60,.45)';
          g.fillRect(x * sc + rnd() * sc * 0.7, y * sc + rnd() * sc * 0.7, sc * 0.12, sc * 0.25);
        }
        if (rnd() < (field ? 0.05 : 0.06)) {
          g.fillStyle = field ? ['#f2d27a', '#ff9fb2', '#cfe6ff'][Math.floor(rnd() * 3)]! : 'rgba(201,162,74,.35)';
          g.fillRect(x * sc + sc * 0.4, y * sc + sc * 0.4, sc * 0.16, sc * 0.16);
        }
      }
    if (field) {
      // Trilhas de terra em cruz
      g.fillStyle = 'rgba(122,92,52,.55)';
      g.fillRect(0, (H / 2 - 0.6) * sc, W * sc, sc * 1.2);
      g.fillRect((W / 2 - 0.6) * sc, 0, sc * 1.2, H * sc);
    } else {
      g.strokeStyle = 'rgba(201,162,74,.25)';
      g.lineWidth = Math.max(1, sc * 0.06);
      g.beginPath();
      g.arc((W / 2) * sc, (H / 2) * sc, sc * 3, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc((W / 2) * sc, (H / 2) * sc, sc * 2.4, 0, Math.PI * 2);
      g.stroke();
    }
    this.floor = c;
  }

  render(s: ArenaState, now: number) {
    const g = this.g;
    if (!g) return;
    if (s.w !== this.mapW || s.h !== this.mapH || s.mode !== this.theme) {
      this.mapW = s.w;
      this.mapH = s.h;
      this.theme = s.mode;
      this.floor = null;
    }
    this.updateCamera(s);
    if (!this.floor) this.buildFloor();
    const sc = this.cam.scale;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#1a140f';
    g.fillRect(0, 0, this.w, this.h);

    // Muralha em volta
    const o = this.toScreen(0, 0);
    g.fillStyle = '#2d2620';
    g.fillRect(o.x - sc * 0.5, o.y - sc * 1.1, s.w * sc + sc, s.h * sc + sc * 1.6);
    g.fillStyle = '#3d342b';
    for (let x = -0.5; x < s.w + 0.5; x += 1) g.fillRect(o.x + x * sc, o.y - sc * 1.1, sc * 0.9, sc * 0.55);
    g.fillStyle = '#4a3f33';
    g.fillRect(o.x - sc * 0.5, o.y - sc * 0.55, s.w * sc + sc, sc * 0.55);
    // Tochas
    for (const tx of [1.5, s.w / 2, s.w - 1.5]) {
      const p = this.toScreen(tx, -0.6);
      const f = 0.75 + Math.sin(now / 90 + tx) * 0.15;
      const grd = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, sc * 2.2);
      grd.addColorStop(0, `rgba(255,170,70,${0.35 * f})`);
      grd.addColorStop(1, 'rgba(255,170,70,0)');
      g.fillStyle = grd;
      g.fillRect(p.x - sc * 2.2, p.y - sc * 2.2, sc * 4.4, sc * 4.4);
      g.fillStyle = '#ffb347';
      g.fillRect(p.x - sc * 0.08, p.y - sc * 0.22 * f, sc * 0.16, sc * 0.22 * f);
    }
    if (this.floor) g.drawImage(this.floor, o.x, o.y);

    // Zonas e avisos no chão
    for (const z of s.zones) this.zone(z.x, z.y, z.r, z.color, now, (s.t - z.start) / (z.until - z.start));
    for (const st of s.strikes) {
      const p = this.toScreen(st.x, st.y);
      const k = Math.max(0, Math.min(1, 1 - (st.at - s.t) / 0.35));
      g.strokeStyle = st.color;
      g.globalAlpha = 0.5 + k * 0.5;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(p.x, p.y, st.r * sc * (1.4 - k * 0.4), 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
    for (const e of s.enemies) if (e.attack) this.telegraph(e);
    for (const sp of s.spawns) this.spawnMarker(sp.x, sp.y, 1 - Math.max(0, sp.at - s.t) / 0.8, now);

    // Coletáveis
    for (const p of s.pickups) {
      const q = this.toScreen(p.x, p.y);
      const bob = Math.sin(now / 200 + p.id) * sc * 0.06;
      const blink = s.t - p.born > 12 && Math.floor(now / 120) % 2 === 0;
      if (blink) continue;
      if (p.kind === 'gold') {
        g.fillStyle = '#7a5a10';
        g.fillRect(q.x - sc * 0.15, q.y - sc * 0.12 + bob, sc * 0.3, sc * 0.3);
        g.fillStyle = '#ffd36b';
        g.fillRect(q.x - sc * 0.12, q.y - sc * 0.1 + bob, sc * 0.24, sc * 0.24);
        g.fillStyle = '#fff1b0';
        g.fillRect(q.x - sc * 0.06, q.y - sc * 0.06 + bob, sc * 0.07, sc * 0.07);
      } else {
        const c = ITEMS[p.kind].color;
        g.fillStyle = '#160d1c';
        g.fillRect(q.x - sc * 0.16, q.y - sc * 0.22 + bob, sc * 0.32, sc * 0.4);
        g.fillStyle = c;
        g.fillRect(q.x - sc * 0.13, q.y - sc * 0.08 + bob, sc * 0.26, sc * 0.24);
        g.fillStyle = '#cfe6ff';
        g.fillRect(q.x - sc * 0.06, q.y - sc * 0.2 + bob, sc * 0.12, sc * 0.12);
      }
    }

    this.drawFx(s.t, true);

    // Personagens em ordem de profundidade
    type Drawable = { y: number; draw: () => void };
    const list: Drawable[] = [];
    for (const e of s.enemies) list.push({ y: e.y, draw: () => this.enemy(e, s.t, now) });
    for (const m of s.summons) list.push({ y: m.y, draw: () => this.summon(m.kind, m.x, m.y, m.color, now, m.until - s.t) });
    list.push({ y: s.hero.y, draw: () => this.hero(s, now) });
    list.sort((a, b) => a.y - b.y);
    for (const d of list) d.draw();

    this.drawFx(s.t, false);
    for (const p of s.projectiles) this.projectile(p, now);
    this.offscreenArrow(s, now);
  }

  /** Seta na borda quando o monstro principal está fora da tela (celular). */
  private offscreenArrow(s: ArenaState, now: number) {
    const boss =
      s.enemies.find((e) => e.kind === 'boss') ??
      s.enemies.filter((e) => e.questId).sort((a, b) => Math.hypot(a.x - s.hero.x, a.y - s.hero.y) - Math.hypot(b.x - s.hero.x, b.y - s.hero.y))[0];
    if (!boss) return;
    const p = this.toScreen(boss.x, boss.y - 0.8);
    const m = 28;
    if (p.x > m && p.x < this.w - m && p.y > m && p.y < this.h - m) return;
    const g = this.g!;
    const cx = Math.max(m, Math.min(this.w - m, p.x));
    const cy = Math.max(m + 90, Math.min(this.h - m - 120, p.y));
    const a = Math.atan2(p.y - cy, p.x - cx);
    g.save();
    g.translate(cx, cy);
    g.rotate(a);
    g.globalAlpha = 0.7 + Math.sin(now / 150) * 0.3;
    g.fillStyle = boss.kind === 'boss' ? '#ff4d4d' : '#ffd36b';
    g.beginPath();
    g.moveTo(14, 0);
    g.lineTo(-8, -10);
    g.lineTo(-8, 10);
    g.closePath();
    g.fill();
    g.restore();
  }

  private zone(x: number, y: number, r: number, color: string, now: number, t: number) {
    const g = this.g!;
    const p = this.toScreen(x, y);
    const rad = r * this.cam.scale;
    const fade = t > 0.85 ? (1 - t) / 0.15 : Math.min(1, t * 6);
    g.globalAlpha = 0.18 * fade;
    g.fillStyle = color;
    g.beginPath();
    g.arc(p.x, p.y, rad, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 0.7 * fade;
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.setLineDash([6, 6]);
    g.lineDashOffset = -now / 40;
    g.beginPath();
    g.arc(p.x, p.y, rad, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
  }

  private telegraph(e: EnemyState) {
    const g = this.g!;
    const a = e.attack!;
    const k = 1 - Math.max(0, e.stateT) / a.total;
    const sc = this.cam.scale;
    const crit = a.critical;
    const ranged = a.kind === 'ranged';
    const base = crit ? 'rgba(255,40,40,' : ranged ? 'rgba(255,220,120,' : 'rgba(255,110,60,';
    const stroke = crit ? '#ff3b3b' : ranged ? '#ffd27a' : '#ff9f6b';
    for (const sh of a.shapes) {
      g.save();
      // Caminho da forma inteira
      const path = (grow: number) => {
        g.beginPath();
        if (sh.shape === 'circle') {
          const p = this.toScreen(sh.x, sh.y);
          g.arc(p.x, p.y, sh.r * sc * grow, 0, Math.PI * 2);
        } else if (sh.shape === 'ring') {
          const p = this.toScreen(sh.x, sh.y);
          const r1 = sh.r0 + (sh.r1 - sh.r0) * grow;
          g.arc(p.x, p.y, r1 * sc, 0, Math.PI * 2);
          g.moveTo(p.x + sh.r0 * sc, p.y);
          g.arc(p.x, p.y, sh.r0 * sc, 0, Math.PI * 2, true);
        } else if (sh.shape === 'cone') {
          const p = this.toScreen(sh.x, sh.y);
          const ang = Math.atan2(sh.dir.y, sh.dir.x);
          const half = (sh.angle / 2) * (Math.PI / 180);
          g.moveTo(p.x, p.y);
          g.arc(p.x, p.y, sh.range * sc * grow, ang - half, ang + half);
          g.closePath();
        } else if (sh.shape === 'line') {
          const p = this.toScreen(sh.x, sh.y);
          g.translate(p.x, p.y);
          g.rotate(Math.atan2(sh.dir.y, sh.dir.x));
          g.rect(0, (-sh.width / 2) * sc, sh.length * sc * grow, sh.width * sc);
          g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        } else {
          const o = this.toScreen(0, 0);
          g.rect(o.x, o.y, this.mapW * sc, this.mapH * sc);
          for (const c of sh.safes) {
            const p = this.toScreen(c.x, c.y);
            g.moveTo(p.x + c.r * sc, p.y);
            g.arc(p.x, p.y, c.r * sc, 0, Math.PI * 2, true);
          }
        }
      };
      path(1);
      g.fillStyle = `${base}${sh.shape === 'safe' ? 0.12 : 0.14})`;
      g.fill('evenodd');
      g.lineWidth = crit ? 3 : 2;
      g.strokeStyle = stroke;
      g.stroke();
      if (sh.shape === 'safe') {
        // Áreas seguras pulsando em verde; o perigo escurece conforme o golpe se aproxima.
        g.fillStyle = `rgba(255,40,40,${0.1 + k * 0.3})`;
        path(1);
        g.fill('evenodd');
        for (const c of sh.safes) {
          const p = this.toScreen(c.x, c.y);
          g.strokeStyle = '#8affc1';
          g.lineWidth = 3;
          g.beginPath();
          g.arc(p.x, p.y, c.r * sc, 0, Math.PI * 2);
          g.stroke();
        }
      } else {
        path(Math.max(0.05, k));
        g.fillStyle = `${base}${ranged ? 0.25 : 0.42})`;
        g.fill('evenodd');
      }
      g.restore();
    }
  }

  private spawnMarker(x: number, y: number, k: number, now: number) {
    const g = this.g!;
    const p = this.toScreen(x, y);
    const r = this.cam.scale * 0.45;
    g.strokeStyle = '#b066ff';
    g.lineWidth = 2;
    g.globalAlpha = 0.5 + Math.sin(now / 60) * 0.3;
    g.beginPath();
    g.ellipse(p.x, p.y, r * (1.4 - k * 0.6), r * 0.5 * (1.4 - k * 0.6), 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(176,102,255,.25)';
    g.fill();
    g.globalAlpha = 1;
  }

  private shadow(x: number, y: number, w: number) {
    const g = this.g!;
    const p = this.toScreen(x, y);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.ellipse(p.x, p.y, w * this.cam.scale * 0.5, w * this.cam.scale * 0.18, 0, 0, Math.PI * 2);
    g.fill();
  }

  private hero(s: ArenaState, now: number) {
    const g = this.g!;
    const h = s.hero;
    const sc = this.cam.scale;
    this.shadow(h.x, h.y, 0.8);
    const size = sc * 2;
    const dir = h.dir;
    const aim = Math.atan2(h.aim.y, h.aim.x);
    const p = (s.t - h.anim.start) / Math.max(0.01, h.anim.dur);
    const attacking = h.anim.name === 'attack' && p < 1;
    const casting = h.anim.name === 'cast' && p < 1;
    const wid = h.weapon.id;
    const wf = attacking && h.anim.hit !== undefined ? (h.anim.hit - h.anim.start) / Math.max(0.01, h.anim.dur) : 0.3;
    const pose = attacking ? weaponPose(wid, p, wf, h.combo.step || 1, aim, ANGLE[dir]) : casting ? castPose(wid, p, aim, ANGLE[dir]) : weaponPose(wid, -1, 0, 1, aim, ANGLE[dir]);
    // O corpo avança um pouco no golpe (peso), na direção da mira.
    const base = this.toScreen(h.x, h.y);
    const lx = Math.cos(aim) * pose.lunge * size;
    const ly = Math.sin(aim) * pose.lunge * size * 0.6;
    const left = base.x - size / 2 + lx;
    const top = base.y - size * 0.86 + ly;

    // Corpo: cada arma usa a animação LPC dela, com o quadro de contato no instante do impacto.
    let anim: LpcAnim = 'walk';
    let col = h.moving ? 1 + (Math.floor(now / (h.roll ? 35 : 85)) % 8) : 0;
    if (attacking || casting) {
      const bm = attacking ? BODY_MOTION[wid] : { anim: 'spellcast' as LpcAnim, contact: 4 };
      anim = bm.anim;
      if (this.appearance.outfit === 'robe' && (anim === 'thrust' || anim === 'shoot')) anim = 'spellcast';
      col = bodyFrame(anim, anim === bm.anim ? bm.contact : 4, p, attacking ? wf : 0.5);
    }
    const row = LPC_ANIM[anim].row + LPC_DIR_ROW[dir];
    const hurt = h.invulnUntil > s.t;
    // Esquiva: rastro de silhuetas e andar acelerado
    if (h.roll && this.heroSheet) {
      const rt = (s.t - h.roll.start) / 0.3;
      for (let i = 3; i >= 1; i--) {
        const back = i * 0.35 * this.cam.scale;
        g.globalAlpha = 0.12 * (4 - i) * (1 - rt * 0.5);
        g.drawImage(this.heroSheet, (1 + ((Math.floor(now / 40) + i) % 8)) * LPC_FRAME, (LPC_ANIM.walk.row + LPC_DIR_ROW[dir]) * LPC_FRAME, LPC_FRAME, LPC_FRAME, left - h.roll.dir.x * back, top - h.roll.dir.y * back, size, size);
      }
      g.globalAlpha = 1;
    }

    const drinking = h.drink && s.t - h.drink.start < DRINK_TIME ? h.drink : null;
    // O arco vai na mão da frente: só fica atrás do corpo quando o herói está de costas.
    const weaponFirst = pose.hold === 'across' ? dir === 'up' : HAND[dir].behind;
    if (weaponFirst && !drinking) this.weapon(s, pose, left, top, size, now);
    const shield = shieldOf(wid);
    if (shield && OFF_HAND[dir].behind) this.shieldAt(shield, left, top, size, dir, pose.shieldPush, aim);
    if (this.heroSheet) {
      if (hurt && Math.floor(now / 60) % 2 === 0) g.globalAlpha = 0.45;
      if (h.roll) g.globalAlpha = 0.85;
      g.drawImage(this.heroSheet, col * LPC_FRAME, row * LPC_FRAME, LPC_FRAME, LPC_FRAME, left, top, size, size);
      g.globalAlpha = 1;
    } else {
      g.fillStyle = CLASSES[h.classId].hex;
      g.fillRect(base.x - sc * 0.3, base.y - sc * 1.2, sc * 0.6, sc * 1.2);
    }
    if (shield && !OFF_HAND[dir].behind) this.shieldAt(shield, left, top, size, dir, pose.shieldPush, aim);
    if (!weaponFirst && !drinking) this.weapon(s, pose, left, top, size, now);
    if (drinking) this.potion(drinking.id, (s.t - drinking.start) / DRINK_TIME, left, top, size, dir);

    // Escudo mágico, lentidão e atordoamento
    if (h.shield > 0 && h.shieldUntil > s.t) {
      g.strokeStyle = h.reflect > 0 ? 'rgba(124,199,255,.8)' : 'rgba(207,216,227,.7)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(base.x, base.y - sc * 0.7, sc * 0.75 + Math.sin(now / 150) * 1.5, 0, Math.PI * 2);
      g.stroke();
    }
    if (h.stunUntil > s.t) this.stars(base.x, base.y - sc * 1.7, now);
    if (h.perfectUntil > s.t) {
      g.strokeStyle = `rgba(255,211,107,${0.6 + Math.sin(now / 70) * 0.3})`;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(base.x, base.y, sc * 0.55, sc * 0.2, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }

  /** Desenha a arma na pose do instante (ver weaponMotion.ts), com rastro e brilho. */
  private weapon(s: ArenaState, pose: Pose, left: number, top: number, size: number, now: number) {
    const g = this.g!;
    const h = s.hero;
    const w = h.weapon;
    if (pose.hidden) return;
    const sheet = weaponFrames(w.id, w.rarity);
    if (!sheet) return;
    const k = size / LPC_FRAME;
    const hand = HAND[h.dir];
    const hx = left + hand.x * k;
    const hy = top + hand.y * k + pose.lift * size;
    const frame = Math.min(sheet.n - 1, Math.max(0, pose.frame));
    const tint = w.rarity === 'epica' ? '#c77dff' : w.rarity === 'rara' ? '#5ab0ff' : null;
    const cls = CLASSES[h.classId].hex;

    if (pose.hold === 'float') {
      // Livro flutuando à frente, na direção da mira (parado, ao lado da mão)
      const idle = h.anim.name === 'none' || s.t >= h.anim.start + h.anim.dur;
      const bob = Math.sin(now / 250) * size * 0.03;
      const bx = idle ? hx : hx + Math.cos(pose.angle) * size * (0.18 + pose.push);
      const by = idle ? hy - size * 0.17 + bob : hy - size * 0.2 + Math.sin(pose.angle) * size * 0.1;
      const bs = size * 0.42 * pose.scale;
      if (tint) this.aura(bx, by, size * 0.3, tint, now);
      if (pose.flash > 0) this.aura(bx, by, size * 0.45 * pose.flash, cls, now, 1);
      g.drawImage(sheet.c, frame * 32, 0, 32, 32, bx - bs / 2, by - bs / 2, bs, bs);
      return;
    }
    const across = pose.hold === 'across';
    const grip = gripOf(w.id);
    const ws = size * (across ? 0.6 : 0.55 * (w.id === 'lanca' ? 1.25 : 1)) * pose.scale;
    const unit = ws / WEAPON_SIZE;
    const fwd = pose.push * 0.5 + (across ? 0.16 : 0);
    const ox = hx + Math.cos(pose.angle) * fwd * size;
    const oy = hy + Math.sin(pose.angle) * fwd * size;
    if (tint) this.aura(hx, hy - size * 0.15, size * 0.32, tint, now);
    const draw = (angle: number, alpha: number) => {
      g.save();
      g.globalAlpha = alpha;
      g.translate(ox, oy);
      // Em pé: a ponta (para cima no desenho) aponta para o ângulo. Atravessado: a barriga do arco aponta.
      g.rotate(across ? angle : angle + Math.PI / 2);
      g.drawImage(sheet.c, frame * 32, 0, 32, 32, -grip.x * unit, -grip.y * unit, ws, ws);
      g.restore();
    };
    // Rastro: cópias apagadas da arma nos ângulos por onde ela acabou de passar
    pose.trail.forEach((a, i) => draw(a, 0.32 - i * 0.1));
    draw(pose.angle, 1);
    if (pose.flash > 0) {
      // Brilho na ponta (orbe do cajado, boca da besta)
      const reach = across ? 0 : (grip.y - 4) * unit;
      const tx = ox + Math.cos(pose.angle) * reach;
      const ty = oy + Math.sin(pose.angle) * reach;
      this.aura(tx, ty, size * 0.28 * pose.flash, w.id === 'besta' ? '#ffffff' : cls, now, 1);
    }
  }

  /** Brilho das armas raras (azul) e épicas (roxo); `strength` 1 = clarão de disparo. */
  private aura(x: number, y: number, r: number, color: string, now: number, strength = 0) {
    const g = this.g!;
    if (r <= 0) return;
    const k = strength ? 1 : 0.75 + Math.sin(now / 180) * 0.25;
    const grd = g.createRadialGradient(x, y, 0, x, y, r * k);
    grd.addColorStop(0, strength ? '#ffffffcc' : `${color}88`);
    grd.addColorStop(strength ? 0.35 : 0, `${color}${strength ? 'aa' : '88'}`);
    grd.addColorStop(1, `${color}00`);
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  private shieldAt(id: Parameters<typeof weaponSprite>[0], left: number, top: number, size: number, dir: keyof typeof LPC_DIR_ROW, push: number, aim: number) {
    const spr = weaponSprite(id);
    if (!spr) return;
    const k = size / LPC_FRAME;
    const hand = OFF_HAND[dir];
    // Golpe final com escudo: o escudo avança junto (empurrão), e cresce um pouco.
    const ws = size * (dir === 'left' || dir === 'right' ? 0.3 : 0.38) * (1 + push);
    const x = left + hand.x * k + Math.cos(aim) * push * size;
    const y = top + hand.y * k + Math.sin(aim) * push * size * 0.6;
    this.g!.drawImage(spr, x - ws / 2, y - ws * 0.6, ws, ws);
  }

  /** Beber poção: o frasco sobe da mão até a boca e inclina. */
  private potion(id: ItemId, t: number, left: number, top: number, size: number, dir: keyof typeof LPC_DIR_ROW) {
    const spr = potionSprite(id);
    if (!spr) return;
    const g = this.g!;
    const k = size / LPC_FRAME;
    const hand = HAND[dir];
    // Boca: perto do centro da cabeça, puxada para o lado do rosto
    const mouth = { x: dir === 'left' ? 27 : dir === 'right' ? 37 : 32, y: dir === 'up' ? 22 : 27 };
    const rise = Math.min(1, t / 0.35);
    const x = left + (hand.x + (mouth.x - hand.x) * rise) * k;
    const y = top + (hand.y + (mouth.y - hand.y) * rise) * k;
    const tilt = t < 0.35 ? 0 : Math.min(1, (t - 0.35) / 0.25) * (dir === 'left' ? -1 : 1) * 1.9;
    const ps = size * 0.24;
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    if (dir === 'up') g.globalAlpha = 0.6;
    g.drawImage(spr, -ps / 2, -ps / 2, ps, ps);
    g.restore();
  }

  /* ───────────── sprites de efeito no mundo (rastros, impactos, poeira) ───────────── */

  private fx: FxSprite[] = [];

  private addFx(f: Omit<FxSprite, 'sheet'> & { sheet: Sheet | null }) {
    if (!f.sheet) return;
    this.fx.push(f as FxSprite);
    if (this.fx.length > 60) this.fx.shift();
  }

  /** Efeito do golpe ou disparo no instante do contato, próprio de cada arma. */
  attackFx(e: Extract<ArenaEvent, { t: 'attack' }>, t: number) {
    const a = Math.atan2(e.dir.y, e.dir.x);
    const fin = e.step === 3;
    const flip = e.step === 2;
    const hand = { x: e.x + e.dir.x * 0.35, y: e.y + e.dir.y * 0.35 - 0.55 };
    const at = (d: number, lift = 0.55) => ({ x: e.x + e.dir.x * d, y: e.y + e.dir.y * d - lift });
    const tip = at(e.reach * 0.75);
    switch (e.weapon) {
      case 'espada_escudo':
        this.addFx({ sheet: slashSheet(e.color), ...at(0.2), angle: a, flip, start: t, dur: 0.22, w: (e.reach + 0.3) * 1.55 * (fin ? 1.2 : 1) });
        if (fin) this.addFx({ sheet: slashSheet('#ffffff'), ...at(0.2), angle: a, flip: !flip, start: t + 0.04, dur: 0.2, w: (e.reach + 0.3) * 1.45 });
        if (e.hit) this.addFx({ sheet: sparkSheet('#ffe680'), ...tip, angle: 0, start: t, dur: 0.22, w: fin ? 1.4 : 1 });
        break;
      case 'maca_escudo':
        this.addFx({ sheet: slashSheet(e.color), ...at(0.1), angle: a, flip, start: t, dur: 0.18, w: (e.reach + 0.2) * 1.35 });
        if (e.hit) this.addFx({ sheet: bonkSheet('#ffd36b'), ...tip, angle: 0, start: t, dur: 0.26, w: fin ? 1.6 : 1.2 });
        break;
      case 'martelo':
        this.addFx({ sheet: slashSheet(e.color, true), ...at(0.1), angle: a, flip: Math.cos(a) < 0, start: t - 0.03, dur: 0.2, w: (e.reach + 0.3) * 1.6 });
        // O martelo bate no chão: a rachadura fica deitada no chão, à frente do herói.
        this.addFx({ sheet: crackSheet(), ...at(e.reach * 0.7, 0), angle: 0, start: t, dur: fin ? 0.75 : 0.55, w: fin ? 3.6 : 2.6, ground: true });
        if (e.hit) this.addFx({ sheet: bonkSheet('#ffffff'), ...tip, angle: 0, start: t, dur: 0.2, w: 1.2 });
        break;
      case 'lanca':
        this.addFx({ sheet: thrustSheet(e.color), x: hand.x + e.dir.x * e.reach * 0.5, y: hand.y + e.dir.y * e.reach * 0.5, angle: a, start: t, dur: 0.18, w: e.reach * 1.1 });
        if (e.hit) this.addFx({ sheet: sparkSheet('#ffffff'), ...at(e.reach * 0.9), angle: 0, start: t + 0.03, dur: 0.2, w: 0.9 });
        break;
      case 'besta':
        this.addFx({ sheet: puffSheet(), x: hand.x + e.dir.x * 0.35, y: hand.y + e.dir.y * 0.35, angle: 0, start: t, dur: 0.3, w: 0.7 });
        break;
      case 'arco_longo':
        this.addFx({ sheet: flareSheet('#cfe6ff'), x: hand.x + e.dir.x * 0.2, y: hand.y + e.dir.y * 0.2, angle: 0, start: t, dur: 0.16, w: 0.7 });
        break;
      case 'livro':
        this.addFx({ sheet: glyphSheet(e.color), x: hand.x + e.dir.x * 0.3, y: hand.y - 0.3, angle: 0, start: t, dur: 0.45, w: 1.1 });
        break;
      case 'cajado':
        this.addFx({ sheet: flareSheet(e.color), x: hand.x + e.dir.x * 0.5, y: hand.y + e.dir.y * 0.5 - 0.3, angle: 0, start: t, dur: 0.24, w: fin ? 1.4 : 1 });
        break;
      case 'cajado_nodoso':
        this.addFx({ sheet: leafSheet(), x: hand.x + e.dir.x * 0.5, y: hand.y + e.dir.y * 0.5 - 0.3, angle: 0, start: t, dur: 0.4, w: 1.1 });
        break;
      case 'frascos':
        break;
    }
  }

  /** Bolhas da poção subindo em volta do herói. */
  drinkFx(id: ItemId, x: number, y: number, t: number) {
    this.addFx({ sheet: bubbleSheet(ITEMS[id].color), x, y: y - 0.75, angle: 0, start: t + 0.15, dur: 0.6, w: 0.9 });
  }

  private drawFx(t: number, ground: boolean) {
    const g = this.g!;
    const sc = this.cam.scale;
    this.fx = this.fx.filter((f) => t < f.start + f.dur);
    for (const f of this.fx) {
      if (!!f.ground !== ground || t < f.start) continue;
      const i = Math.min(f.sheet.n - 1, Math.floor(((t - f.start) / f.dur) * f.sheet.n));
      const p = this.toScreen(f.x, f.y);
      const w = f.w * sc;
      const h = (w * f.sheet.fh) / f.sheet.fw;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(f.angle);
      if (f.flip) g.scale(1, -1);
      g.drawImage(f.sheet.c, i * f.sheet.fw, 0, f.sheet.fw, f.sheet.fh, -w / 2, -h / 2, w, h);
      g.restore();
    }
  }

  private enemy(e: EnemyState, t: number, now: number) {
    const g = this.g!;
    const sc = this.cam.scale;
    const boss = e.kind === 'boss' || e.kind === 'elite';
    const size = (e.kind === 'boss' ? 2.4 : e.kind === 'elite' ? 1.8 : 0.95) * sc;
    this.shadow(e.x, e.y, boss ? (e.kind === 'boss' ? 1.6 : 1.2) : 0.7);
    const p = this.toScreen(e.x, e.y);
    const frame = Math.floor(now / 380 + e.x) % 2;
    const sheet = boss ? makeMonsterSheet(e.archetype.id) : this.mobSheet(e.archetype.color);
    const fsz = boss ? MONSTER_FRAME : 16;
    const bob = Math.sin(now / 260 + e.y * 3) * sc * 0.05;
    const flash = e.hitFlash > 0;
    if (sheet) {
      if (flash) g.filter = 'brightness(2.8) saturate(0)';
      else if (e.slowUntil > t) g.filter = e.slowMult === 0 ? 'sepia(1) hue-rotate(70deg) saturate(3)' : 'sepia(.6) hue-rotate(160deg) saturate(2)';
      g.drawImage(sheet, frame * fsz, 0, fsz, fsz, p.x - size / 2, p.y - size * 0.92 + bob, size, size);
      g.filter = 'none';
    } else {
      g.fillStyle = e.archetype.color;
      g.fillRect(p.x - size / 3, p.y - size * 0.8, size * 0.66, size * 0.7);
    }
    if (e.markUntil > t) {
      g.strokeStyle = '#c6ff5e';
      g.lineWidth = 2;
      const my = p.y - size * 0.45;
      const mr = size * 0.42;
      g.beginPath();
      g.arc(p.x, my, mr, 0, Math.PI * 2);
      g.moveTo(p.x - mr - 4, my);
      g.lineTo(p.x - mr + 4, my);
      g.moveTo(p.x + mr - 4, my);
      g.lineTo(p.x + mr + 4, my);
      g.stroke();
    }
    if (e.dots.length) {
      g.fillStyle = '#b066ff';
      for (let i = 0; i < 3; i++) g.fillRect(p.x + Math.sin(now / 130 + i * 2) * size * 0.3, p.y - size * (0.3 + ((now / 600 + i / 3) % 1) * 0.6), 3, 3);
    }
    if (e.stunUntil > t) this.stars(p.x, p.y - size * 0.95, now);
    if (e.kind === 'elite') {
      // Barra de vida e etiqueta dos elites (chamados aparecem como "Chamado")
      const bw = sc * 1.4;
      g.fillStyle = 'rgba(0,0,0,.65)';
      g.fillRect(p.x - bw / 2, p.y - size - 6, bw, 5);
      g.fillStyle = e.questId ? '#ffd36b' : '#c77dff';
      g.fillRect(p.x - bw / 2, p.y - size - 6, bw * (e.hp / e.maxHp), 5);
      g.font = `bold ${Math.round(sc * 0.32)}px Georgia, serif`;
      g.textAlign = 'center';
      g.fillStyle = e.questId ? '#ffd36b' : '#e0c3ff';
      g.fillText(e.questId ? (e.label ?? 'Chamado') : 'Elite', p.x, p.y - size - 9);
      g.textAlign = 'start';
    } else if (!boss && e.hp < e.maxHp) {
      g.fillStyle = 'rgba(0,0,0,.6)';
      g.fillRect(p.x - sc * 0.35, p.y - size - 4, sc * 0.7, 4);
      g.fillStyle = '#ff6b6b';
      g.fillRect(p.x - sc * 0.35, p.y - size - 4, sc * 0.7 * (e.hp / e.maxHp), 4);
    }
  }

  private mobSheet(color: string): HTMLCanvasElement | null {
    let s = this.mobSheets.get(color);
    if (!s) {
      try {
        s = makeMobSheet(color);
      } catch {
        return null;
      }
      this.mobSheets.set(color, s);
    }
    return s;
  }

  private summon(kind: string, x: number, y: number, color: string, now: number, left: number) {
    const g = this.g!;
    const sc = this.cam.scale;
    const p = this.toScreen(x, y);
    if (left < 1.5 && Math.floor(now / 100) % 2 === 0) return;
    this.shadow(x, y, kind === 'golem' ? 1.2 : 0.6);
    if (kind === 'golem') {
      const sheet = makeMonsterSheet('api503');
      if (sheet) {
        g.filter = 'hue-rotate(160deg) saturate(1.3) brightness(1.1)';
        const size = sc * 1.7;
        g.drawImage(sheet, (Math.floor(now / 380) % 2) * MONSTER_FRAME, 0, MONSTER_FRAME, MONSTER_FRAME, p.x - size / 2, p.y - size * 0.92, size, size);
        g.filter = 'none';
      }
      return;
    }
    if (kind === 'automato') {
      // Torre de engrenagens
      const s = sc * 0.5;
      g.fillStyle = '#3b2f48';
      g.fillRect(p.x - s * 0.6, p.y - s * 0.5, s * 1.2, s * 0.5);
      g.fillStyle = '#6d4fa0';
      g.fillRect(p.x - s * 0.4, p.y - s * 1.3, s * 0.8, s * 0.85);
      g.save();
      g.translate(p.x, p.y - s * 1.55);
      g.rotate(now / 300);
      g.fillStyle = color;
      for (let i = 0; i < 6; i++) {
        g.rotate(Math.PI / 3);
        g.fillRect(-s * 0.08, -s * 0.45, s * 0.16, s * 0.2);
      }
      g.beginPath();
      g.arc(0, 0, s * 0.3, 0, Math.PI * 2);
      g.fill();
      g.restore();
      return;
    }
    // Espírito (lobo de luz)
    const s = sc * 0.55;
    const bob = Math.sin(now / 120 + x) * s * 0.08;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = color;
    g.globalAlpha = 0.85;
    g.fillRect(p.x - s * 0.6, p.y - s * 0.75 + bob, s * 1.1, s * 0.5);
    g.fillRect(p.x + s * 0.3, p.y - s * 1.05 + bob, s * 0.45, s * 0.45);
    g.fillRect(p.x + s * 0.35, p.y - s * 1.25 + bob, s * 0.12, s * 0.2);
    g.fillRect(p.x + s * 0.58, p.y - s * 1.25 + bob, s * 0.12, s * 0.2);
    g.fillRect(p.x - s * 0.55, p.y - s * 0.3 + bob, s * 0.15, s * 0.3);
    g.fillRect(p.x + s * 0.25, p.y - s * 0.3 + bob, s * 0.15, s * 0.3);
    g.fillRect(p.x - s * 0.85, p.y - s * 0.85 + bob, s * 0.3, s * 0.12);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ffffff';
    g.fillRect(p.x + s * 0.55, p.y - s * 0.92 + bob, s * 0.1, s * 0.1);
  }

  private projectile(pr: Projectile, now: number) {
    const g = this.g!;
    const sc = this.cam.scale;
    const p = this.toScreen(pr.x, pr.y);
    const ang = Math.atan2(pr.vy, pr.vx);
    const r = pr.r * sc;
    g.save();
    g.translate(p.x, p.y);
    if (pr.kind === 'flecha' || pr.kind === 'virote' || pr.kind === 'flecha_perfurante' || pr.kind === 'rastreio' || pr.kind === 'rajada') {
      g.rotate(ang);
      g.fillStyle = '#e6e6e6';
      g.fillRect(-r * 2, -1, r * 3.2, 2);
      g.fillStyle = pr.color;
      g.fillRect(r * 1.0, -2.5, r * 0.9, 5);
      g.fillRect(-r * 2.2, -3, r * 0.6, 6);
    } else if (pr.kind === 'frasco' || pr.kind === 'frasco_volatil') {
      g.rotate(now / 80);
      g.fillStyle = '#160d1c';
      g.fillRect(-r * 0.75, -r * 0.9, r * 1.5, r * 1.8);
      g.fillStyle = pr.color;
      g.fillRect(-r * 0.6, -r * 0.2, r * 1.2, r * 0.95);
      g.fillStyle = '#cfe6ff';
      g.fillRect(-r * 0.3, -r * 0.8, r * 0.6, r * 0.6);
    } else if (pr.kind === 'folha' || pr.kind === 'raiz') {
      g.rotate(now / 60);
      g.fillStyle = pr.color;
      g.fillRect(-r, -r * 0.4, r * 2, r * 0.8);
      g.fillStyle = '#d6ffe6';
      g.fillRect(-r * 0.2, -r * 0.4, r * 0.4, r * 0.8);
    } else if (pr.owner === 'enemy' && pr.kind === 'impressora') {
      g.rotate(now / 90);
      g.fillStyle = '#f4f1e8';
      g.fillRect(-r, -r * 1.2, r * 2, r * 2.4);
      g.fillStyle = '#c9c3b2';
      g.fillRect(-r * 0.6, -r * 0.6, r * 1.2, 2);
    } else {
      g.globalCompositeOperation = 'lighter';
      const grd = g.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(0.3, pr.color);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(-r * 2.2, -r * 2.2, r * 4.4, r * 4.4);
    }
    g.restore();
  }

  private stars(x: number, y: number, now: number) {
    const g = this.g!;
    g.fillStyle = '#ffe680';
    for (let i = 0; i < 3; i++) {
      const a = now / 200 + (i * Math.PI * 2) / 3;
      const sx = x + Math.cos(a) * 12;
      const sy = y + Math.sin(a) * 4;
      g.fillRect(sx - 1, sy - 3, 2, 6);
      g.fillRect(sx - 3, sy - 1, 6, 2);
    }
  }
}
