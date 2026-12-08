/**
 * Efeitos visuais da batalha (Canvas 2D, partículas "pixeladas" com brilho aditivo).
 * Cada poder tem uma receita própria; o motor só desenha, as regras ficam em domain/battle.ts.
 */

export type Pt = { x: number; y: number };

type Particle = {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number; color: string;
  gravity?: number; drag?: number; shape?: 'sq' | 'plus' | 'glyph' | 'star';
  glyph?: string;
};

type Shape = {
  start: number; dur: number;
  draw: (g: CanvasRenderingContext2D, t: number, now: number) => void;
};

type Job = { at: number; run: () => void };

type FloatText = { text: string; x: number; y: number; color: string; size: number; start: number; dur: number;
  /** Nome de habilidade: sobe pouco, segura e some, em vez do pulo do número de dano. */
  skill?: boolean };

const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ01{}<>';

export type VfxId = string;

export class BattleVfx {
  private g: CanvasRenderingContext2D | null;
  private parts: Particle[] = [];
  private shapes: Shape[] = [];
  private jobs: Job[] = [];
  private texts: FloatText[] = [];
  private raf = 0;
  private last = 0;
  private w = 0;
  private h = 0;
  private dpr = 1;

  constructor(private canvas: HTMLCanvasElement, private onShake: (power: number) => void = () => undefined) {
    this.g = canvas.getContext?.('2d') ?? null;
    this.resize();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.max(1, Math.round(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * this.dpr));
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.parts = [];
    this.shapes = [];
    this.jobs = [];
  }

  /** Escala dos efeitos (telas pequenas recebem efeitos menores). */
  private get k() {
    return Math.max(0.6, Math.min(1.4, Math.min(this.w, this.h) / 600));
  }

  /* ───────────── primitivas ───────────── */

  private after(ms: number, run: () => void) {
    this.jobs.push({ at: performance.now() + ms, run });
  }

  private shape(dur: number, draw: Shape['draw'], delay = 0) {
    this.after(delay, () => this.shapes.push({ start: performance.now(), dur, draw }));
  }

  private emit(p: Partial<Particle> & Pick<Particle, 'x' | 'y' | 'color'>) {
    const max = p.max ?? 600;
    this.parts.push({ vx: 0, vy: 0, size: 3, ...p, life: max, max });
  }

  burst(at: Pt, color: string, n = 18, speed = 220, size = 4) {
    const k = this.k;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * k * (0.35 + Math.random() * 0.75);
      this.emit({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: size * k * (0.6 + Math.random() * 0.8), max: 350 + Math.random() * 350, drag: 3 });
    }
  }

  /** Anel com raio em pixels exatos (sem a escala da tela). */
  ringPx(at: Pt, color: string, radius: number, dur = 450, width = 3) {
    this.shape(dur, (g, t) => {
      g.strokeStyle = color;
      g.globalAlpha = 1 - t;
      g.lineWidth = width * (1 - t * 0.5);
      g.beginPath();
      g.arc(at.x, at.y, radius * (0.3 + t * 0.7), 0, Math.PI * 2);
      g.stroke();
    });
  }

  ring(at: Pt, color: string, radius = 70, dur = 500, width = 4, delay = 0) {
    const k = this.k;
    this.shape(dur, (g, t) => {
      g.strokeStyle = color;
      g.globalAlpha = 1 - t;
      g.lineWidth = width * k * (1 - t * 0.6);
      g.beginPath();
      g.arc(at.x, at.y, radius * k * (0.25 + t * 0.75), 0, Math.PI * 2);
      g.stroke();
    }, delay);
  }

  private flight(from: Pt, to: Pt, dur: number, color: string, opts: { size?: number; wobble?: number; trail?: string; glyph?: boolean; arc?: number } = {}, delay = 0) {
    const k = this.k;
    const phase = Math.random() * Math.PI * 2;
    this.shape(dur, (g, t) => {
      const e = t * t * (3 - 2 * t);
      const nx = -(to.y - from.y);
      const ny = to.x - from.x;
      const len = Math.hypot(nx, ny) || 1;
      const wob = Math.sin(t * Math.PI * 4 + phase) * (opts.wobble ?? 0) * k;
      const lift = Math.sin(t * Math.PI) * (opts.arc ?? 0) * k;
      const x = from.x + (to.x - from.x) * e + (nx / len) * wob;
      const y = from.y + (to.y - from.y) * e + (ny / len) * wob - lift;
      const s = (opts.size ?? 7) * k;
      g.fillStyle = color;
      if (opts.glyph) {
        g.font = `${Math.round(s * 2.2)}px "Jersey 15", monospace`;
        g.fillText(RUNES[Math.floor((t * 12 + phase) % RUNES.length)]!, x - s / 2, y + s / 2);
      } else g.fillRect(x - s / 2, y - s / 2, s, s);
      if (Math.random() < 0.9) this.emit({ x, y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, color: opts.trail ?? color, size: s * 0.55, max: 260, drag: 2 });
    }, delay);
  }

  projectile(from: Pt, to: Pt, color: string, opts: Parameters<BattleVfx['flight']>[4] & { dur?: number; impact?: number } = {}, delay = 0) {
    const dur = opts.dur ?? 380;
    this.flight(from, to, dur, color, opts, delay);
    this.after(delay + dur, () => {
      this.burst(to, color, opts.impact ?? 20);
      this.ring(to, color, 60, 380, 3);
    });
  }

  slash(at: Pt, color: string, flip = false, delay = 0, scale = 1) {
    const k = this.k * scale;
    this.shape(260, (g, t) => {
      g.strokeStyle = color;
      g.lineWidth = 6 * k * (1 - t);
      g.globalAlpha = 1 - t * 0.7;
      g.beginPath();
      const a0 = flip ? Math.PI * 0.15 : Math.PI * 0.85;
      const sweep = (flip ? 1 : -1) * Math.PI * 0.9 * Math.min(1, t * 1.8);
      g.arc(at.x, at.y, 48 * k, a0 - Math.PI / 2, a0 - Math.PI / 2 + sweep, !flip);
      g.stroke();
    }, delay);
    this.after(delay + 120, () => this.burst(at, color, 10, 160, 3));
  }

  runeCircle(at: Pt, color: string, radius = 60, dur = 900, delay = 0) {
    const k = this.k;
    this.shape(dur, (g, t, now) => {
      const r = radius * k * Math.min(1, t * 3);
      g.globalAlpha = t < 0.8 ? 1 : (1 - t) / 0.2;
      g.strokeStyle = color;
      g.lineWidth = 2 * k;
      g.beginPath();
      g.ellipse(at.x, at.y, r, r * 0.42, 0, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.ellipse(at.x, at.y, r * 0.72, r * 0.3, 0, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = color;
      g.font = `${Math.round(12 * k)}px "Jersey 15", monospace`;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + now / 500;
        g.fillText(RUNES[i]!, at.x + Math.cos(a) * r * 0.86 - 4, at.y + Math.sin(a) * r * 0.36 + 4);
      }
    }, delay);
  }

  dome(at: Pt, color: string, radius = 70, dur = 900, hex = true, delay = 0) {
    const k = this.k;
    this.shape(dur, (g, t) => {
      const r = radius * k * Math.min(1, t * 4);
      const fade = t < 0.7 ? 1 : (1 - t) / 0.3;
      g.globalAlpha = 0.85 * fade;
      g.strokeStyle = color;
      g.lineWidth = 3 * k;
      g.beginPath();
      g.arc(at.x, at.y, r, Math.PI, 0);
      g.stroke();
      g.globalAlpha = 0.18 * fade;
      g.fillStyle = color;
      g.beginPath();
      g.arc(at.x, at.y, r, Math.PI, 0);
      g.fill();
      if (hex) {
        g.globalAlpha = 0.5 * fade;
        g.lineWidth = 1;
        const step = 16 * k;
        for (let y = at.y - r; y < at.y; y += step * 0.86)
          for (let x = at.x - r; x < at.x + r; x += step) {
            const ox = x + ((Math.round((y - at.y) / (step * 0.86)) & 1) * step) / 2;
            if (Math.hypot(ox - at.x, y - at.y) < r - 4) g.strokeRect(ox - 3, y - 3, 6, 6);
          }
      }
    }, delay);
  }

  rise(at: Pt, color: string, n = 16, shape: Particle['shape'] = 'plus', spread = 50) {
    const k = this.k;
    for (let i = 0; i < n; i++) {
      this.after(i * 35, () =>
        this.emit({ x: at.x + (Math.random() - 0.5) * spread * 2 * k, y: at.y + Math.random() * 30 * k, vx: 0, vy: -(60 + Math.random() * 70) * k, color, size: (4 + Math.random() * 3) * k, max: 700 + Math.random() * 300, shape }),
      );
    }
  }

  converge(to: Pt, color: string, n = 18, radius = 110, shape: Particle['shape'] = 'sq') {
    const k = this.k;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = radius * k * (0.7 + Math.random() * 0.5);
      const max = 450 + Math.random() * 200;
      const x = to.x + Math.cos(a) * r;
      const y = to.y + Math.sin(a) * r;
      this.after(i * 20, () => this.emit({ x, y, vx: (to.x - x) / (max / 1000), vy: (to.y - y) / (max / 1000), color, size: 4 * k, max, shape, glyph: shape === 'glyph' ? RUNES[i % RUNES.length] : undefined }));
    }
  }

  beam(from: Pt, to: Pt, color: string, dur = 450, width = 8, delay = 0) {
    const k = this.k;
    this.shape(dur, (g, t) => {
      g.globalAlpha = (1 - t) * (0.6 + Math.random() * 0.4);
      g.strokeStyle = color;
      g.lineWidth = width * k * (1 - t * 0.5);
      g.beginPath();
      g.moveTo(from.x, from.y);
      g.lineTo(to.x, to.y);
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = width * k * 0.3;
      g.stroke();
    }, delay);
  }

  bolt(at: Pt, color: string, delay = 0) {
    const k = this.k;
    const top = { x: at.x + (Math.random() - 0.5) * 80 * k, y: at.y - 260 * k };
    const pts: Pt[] = [top];
    for (let i = 1; i <= 7; i++) pts.push({ x: top.x + (at.x - top.x) * (i / 7) + (Math.random() - 0.5) * 30 * k, y: top.y + (at.y - top.y) * (i / 7) });
    this.shape(220, (g, t) => {
      g.globalAlpha = 1 - t;
      g.strokeStyle = color;
      g.lineWidth = 4 * k;
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5 * k;
      g.stroke();
    }, delay);
    this.after(delay, () => this.burst(at, color, 12, 200));
  }

  scan(at: Pt, color: string, size = 80, dur = 700, vertical = false) {
    const k = this.k;
    this.shape(dur, (g, t) => {
      const s = size * k;
      g.globalAlpha = 1 - Math.abs(t - 0.5) * 1.2;
      g.fillStyle = color;
      if (vertical) g.fillRect(at.x - s + t * s * 2, at.y - s, 3 * k, s * 2);
      else g.fillRect(at.x - s, at.y - s + t * s * 2, s * 2, 3 * k);
      g.globalAlpha *= 0.25;
      if (vertical) g.fillRect(at.x - s, at.y - s, t * s * 2, s * 2);
      else g.fillRect(at.x - s, at.y - s, s * 2, t * s * 2);
    });
  }

  stars(at: Pt, color: string, dur = 1100) {
    const k = this.k;
    this.shape(dur, (g, t, now) => {
      g.globalAlpha = t < 0.85 ? 1 : (1 - t) / 0.15;
      g.fillStyle = color;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + now / 260;
        const x = at.x + Math.cos(a) * 34 * k;
        const y = at.y + Math.sin(a) * 10 * k;
        const s = 4 * k;
        g.fillRect(x - s / 2, y - s * 1.5, s, s * 3);
        g.fillRect(x - s * 1.5, y - s / 2, s * 3, s);
      }
    });
  }

  glitch(at: Pt, colors: string[], dur = 600) {
    const k = this.k;
    this.shape(dur, (g, t) => {
      g.globalAlpha = 1 - t;
      for (let i = 0; i < 10; i++) {
        g.fillStyle = colors[i % colors.length]!;
        g.fillRect(at.x + (Math.random() - 0.5) * 110 * k, at.y + (Math.random() - 0.5) * 110 * k, (6 + Math.random() * 28) * k, 3 * k);
      }
    });
  }

  flash(color: string, dur = 280, alpha = 0.5) {
    this.shape(dur, (g, t) => {
      g.globalAlpha = alpha * (1 - t);
      g.fillStyle = color;
      g.fillRect(0, 0, this.w, this.h);
    });
  }

  shake(power: number) {
    this.onShake(power);
  }

  text(text: string, at: Pt, color: string, size = 26, dur = 1000) {
    this.texts.push({ text, x: at.x + (Math.random() - 0.5) * 30, y: at.y, color, size: size * this.k, start: performance.now(), dur });
  }

  /**
   * Nome da habilidade em cima de quem lançou, como nos MMO antigos.
   *
   * Antes isso era uma placa de madeira no meio da tela: tirava o olho da luta justo no instante em que ela
   * acontece, e toda habilidade abria a mesma placa. Aqui o nome nasce acima da cabeça, sobe um pouco e some —
   * sem sorteio no x, senão o nome sai torto de quem lançou, e sem a placa, que é moldura de janela, não de luta.
   */
  skillName(text: string, at: Pt, color: string) {
    this.texts.push({ text: text.toUpperCase(), x: at.x, y: at.y, color, size: 22 * this.k, start: performance.now(), dur: 1100, skill: true });
  }

  /* ───────────── receitas ───────────── */

  /** Efeito de um poder ou ação. `hero` e `foe` são os centros dos personagens. Devolve a duração em ms. */
  play(id: VfxId, hero: Pt, foe: Pt, color: string): number {
    const hand = { x: hero.x + 30 * this.k, y: hero.y - 10 * this.k };
    const above = (p: Pt, d = 40) => ({ x: p.x, y: p.y - d * this.k });
    switch (id) {
      case 'golpe':
        this.projectile(hand, foe, color, { size: 6, dur: 260, impact: 10 });
        this.after(260, () => this.slash(foe, '#ffffff'));
        return 520;
      case 'defesa':
        this.dome(hero, '#cfd8e3', 62, 700, false);
        return 450;

      // Tecnomante
      case 'fluxo':
        for (let i = 0; i < 6; i++) this.flight(hand, foe, 620, color, { glyph: true, wobble: 26, size: 6, trail: '#e2b8ff' }, i * 70);
        this.after(650, () => { this.runeCircle(foe, color, 55, 700); this.burst(foe, color, 18); });
        return 1000;
      case 'oraculo':
        this.converge(above(hero, 70), '#5ee6d8', 14, 70, 'glyph');
        this.after(350, () => { this.ring(foe, '#5ee6d8', 90, 600, 3); this.scan(foe, '#5ee6d8', 70, 650, true); });
        this.after(700, () => this.rise(foe, '#5ee6d8', 8, 'glyph', 40));
        return 1000;
      case 'selo':
        this.runeCircle(foe, color, 70, 1100);
        this.beam({ x: foe.x - 140 * this.k, y: foe.y + 30 * this.k }, foe, color, 500, 4, 250);
        this.beam({ x: foe.x + 140 * this.k, y: foe.y + 30 * this.k }, foe, color, 500, 4, 250);
        this.after(500, () => { this.burst(foe, color, 22); this.shake(4); });
        return 1000;
      case 'grande_automacao':
        this.flash('#e070ff', 400, 0.25);
        for (let i = 0; i < 7; i++) this.bolt(foe, i % 2 ? '#e070ff' : '#ffffff', 150 + i * 90);
        this.after(850, () => { this.ring(foe, color, 160, 600, 6); this.burst(foe, color, 50, 340, 5); this.shake(12); });
        return 1400;

      // Guardião
      case 'diagnostico':
        this.scan(foe, color, 70, 650);
        this.after(300, () => this.ring(foe, color, 80, 500, 2));
        return 750;
      case 'firewall':
        this.dome(hero, color, 78, 1000);
        this.rise(hero, color, 10, 'sq', 60);
        return 800;
      case 'reparo':
        this.rise(hero, color, 20, 'plus', 45);
        this.ring(hero, color, 70, 700, 3, 150);
        return 900;
      case 'bastiao':
        this.flash('#ffe680', 350, 0.3);
        this.dome(hero, color, 105, 1300);
        for (let i = 0; i < 5; i++) this.after(i * 70, () => this.rise({ x: hero.x + (i - 2) * 32 * this.k, y: hero.y + 30 * this.k }, color, 4, 'sq', 6));
        this.after(500, () => { this.stars(above(foe, 45), '#ffe680', 1000); this.shake(6); });
        return 1300;

      // Engenheiro
      case 'deploy':
        this.projectile(hand, foe, color, { size: 9, dur: 420, arc: 60, trail: '#bfbfbf', impact: 30 });
        this.after(420, () => this.shake(5));
        return 750;
      case 'testes':
        this.rise(hero, color, 16, 'sq', 40);
        this.after(250, () => { this.ring(hero, color, 70, 500, 3); this.ring(hero, color, 50, 500, 3, 150); });
        return 800;
      case 'portal':
        this.ring(foe, color, 60, 900, 4);
        this.ring(hero, color, 60, 900, 4);
        this.beam(foe, hero, color, 600, 6, 250);
        this.after(250, () => this.converge(hero, color, 16, 60));
        this.after(300, () => this.burst(foe, color, 16));
        return 1000;
      case 'golem':
        this.runeCircle({ x: hero.x + 70 * this.k, y: hero.y + 40 * this.k }, color, 55, 1000);
        this.after(500, () => { this.burst({ x: hero.x + 70 * this.k, y: hero.y + 20 * this.k }, color, 30, 260); this.shake(6); });
        return 1000;

      // Líder Técnico
      case 'review':
        this.converge(hero, color, 18, 90, 'star');
        this.after(400, () => this.ring(hero, color, 60, 500, 3));
        return 800;
      case 'mentoria':
        this.rise(hero, color, 20, 'star', 50);
        this.ring(hero, '#ffd36b', 75, 700, 3, 200);
        return 900;
      case 'contingencia':
        this.runeCircle(hero, color, 60, 1000);
        this.dome(hero, color, 60, 800, false, 200);
        return 900;
      case 'chamado_guilda': {
        this.ring(hero, color, 100, 600, 5);
        const starts = [{ x: -20, y: hero.y - 160 * this.k }, { x: -20, y: hero.y }, { x: this.w * 0.35, y: -20 }];
        const tints = ['#b066ff', '#4aa8ff', '#56e08a'];
        starts.forEach((s, i) => this.projectile(s, foe, tints[i]!, { size: 9, dur: 420, impact: 24 }, 250 + i * 240));
        this.after(1200, () => this.shake(8));
        return 1400;
      }

      // Monstro
      case 'monster_attack':
        this.slash(hero, color, true);
        this.after(150, () => this.shake(5));
        return 450;
      case 'monster_critical':
        this.flash('#ff2a2a', 450, 0.45);
        this.slash(hero, color, true, 0, 1.4);
        this.slash(hero, color, false, 150, 1.4);
        this.after(200, () => { this.burst(hero, color, 36, 300); this.shake(14); });
        return 750;
      case 'monster_debuff':
        this.projectile(foe, hero, color, { glyph: true, wobble: 18, size: 6, dur: 420 });
        this.after(420, () => this.glitch(hero, [color, '#7ef0ff', '#ff5ad1'], 650));
        return 800;
      case 'monster_guard':
        this.dome(foe, color, 75, 900);
        return 650;
      case 'stun':
        this.stars(above(foe, 45), '#ffe680', 900);
        return 600;
      case 'cancel':
        this.ring(hero, '#ff9f6b', 90, 500, 5);
        this.burst(hero, '#ff9f6b', 30, 260);
        this.text('ANULADO', above(hero, 70), '#ff9f6b', 24);
        return 700;
      case 'dot':
        this.burst(foe, color, 10, 120, 3);
        return 250;
      case 'golem_hit':
        this.projectile({ x: hero.x + 70 * this.k, y: hero.y + 10 * this.k }, foe, color, { size: 8, dur: 300, impact: 16 });
        return 450;
      case 'victory':
        for (let i = 0; i < 6; i++) this.after(i * 160, () => this.burst({ x: foe.x + (Math.random() - 0.5) * 80, y: foe.y + (Math.random() - 0.5) * 60 }, i % 2 ? '#ffe680' : '#ffffff', 26, 260));
        return 1000;
      default:
        this.burst(foe, color, 16);
        return 400;
    }
  }

  /* ───────────── laço ───────────── */

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    for (let i = this.jobs.length - 1; i >= 0; i--) {
      if (this.jobs[i]!.at <= now) {
        const [job] = this.jobs.splice(i, 1);
        job!.run();
      }
    }
    const g = this.g;
    if (!g) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.globalCompositeOperation = 'lighter';

    this.shapes = this.shapes.filter((s) => {
      const t = (now - s.start) / s.dur;
      if (t >= 1) return false;
      g.save();
      s.draw(g, Math.max(0, t), now);
      g.restore();
      return true;
    });

    this.parts = this.parts.filter((p) => {
      p.life -= dt * 1000;
      if (p.life <= 0) return false;
      if (p.drag) {
        p.vx *= 1 - Math.min(1, p.drag * dt);
        p.vy *= 1 - Math.min(1, p.drag * dt);
      }
      p.vy += (p.gravity ?? 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const a = p.life / p.max;
      g.globalAlpha = Math.min(1, a * 1.6);
      g.fillStyle = p.color;
      const s = Math.max(1, p.size * (0.5 + a * 0.5));
      if (p.shape === 'plus') {
        g.fillRect(p.x - s / 2, p.y - s * 1.5, s, s * 3);
        g.fillRect(p.x - s * 1.5, p.y - s / 2, s * 3, s);
      } else if (p.shape === 'star') {
        g.fillRect(p.x - s / 2, p.y - s, s, s * 2);
        g.fillRect(p.x - s, p.y - s / 2, s * 2, s);
      } else if (p.shape === 'glyph') {
        g.font = `${Math.round(s * 2.4)}px "Jersey 15", monospace`;
        g.fillText(p.glyph ?? '0', p.x, p.y);
      } else g.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      return true;
    });

    g.globalCompositeOperation = 'source-over';
    this.texts = this.texts.filter((t) => {
      const u = (now - t.start) / t.dur;
      if (u >= 1) return false;
      // Dano pula e cai; nome de habilidade cresce de uma vez, segura e some sem sair do lugar.
      const pop = t.skill
        ? (u < 0.12 ? 0.7 + (u / 0.12) * 0.35 : 1.05)
        : u < 0.15 ? 0.6 + (u / 0.15) * 0.6 : 1.2 - Math.min(0.2, (u - 0.15) * 0.5);
      g.globalAlpha = t.skill ? (u < 0.68 ? 1 : (1 - u) / 0.32) : u < 0.75 ? 1 : (1 - u) / 0.25;
      g.font = `${Math.round(t.size * pop)}px "Jersey 15", sans-serif`;
      g.textAlign = 'center';
      g.lineWidth = t.skill ? 6 : 4;
      g.strokeStyle = '#120a08';
      const y = t.y - (t.skill ? 6 + u * 14 : u * 50);
      if (t.skill) {
        // Brilho na cor do poder por baixo do traço: lê em cima de pedra clara e de chão escuro.
        g.save();
        g.shadowColor = t.color;
        g.shadowBlur = 14 * this.k;
        g.strokeText(t.text, t.x, y);
        g.restore();
      }
      g.strokeText(t.text, t.x, y);
      g.fillStyle = t.skill ? '#fff3cf' : t.color;
      g.fillText(t.text, t.x, y);
      g.textAlign = 'start';
      return true;
    });
    g.globalAlpha = 1;
  };
}
