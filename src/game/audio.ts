/**
 * Sons do jogo: efeitos de combate e de interface e ambientes em loop (tools/build_audio.py, pacotes CC0 do
 * OpenGameArt). Web Audio: cada efeito tem variações e uma leve mudança de tom a cada vez, para não repetir.
 *
 * O navegador só deixa tocar som depois de um clique ou tecla: o contexto é criado no primeiro gesto.
 * Sem Web Audio (testes, navegador antigo) tudo vira silêncio. Volume e mudo ficam no localStorage
 * (conveniência por pessoa).
 */
import manifest from '../assets/audio/audio.json';

export type SfxKey = keyof typeof manifest.sfx | 'bow';
export type Ambience = 'vila' | 'arena' | null;

const FILES = import.meta.glob<string>('../assets/audio/*.mp3', { eager: true, query: '?url', import: 'default' });
const URLS = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace('.mp3', ''), url]));
const COUNTS = manifest.sfx as Record<string, number>;
const STORE = 'ti-quest:som';

/** Ambiente de cada cena: camadas e volume. */
const SCENES: Record<Exclude<Ambience, null>, [string, number][]> = {
  vila: [['vila', 0.55], ['fogo', 0.1]],
  arena: [['masmorra', 0.5], ['fogo', 0.22]],
};

type Opts = { vol?: number; rate?: number; delay?: number };

function dataUrlBytes(url: string): ArrayBuffer {
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

class SoundSystem {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambBus: GainNode | null = null;
  buffers = new Map<string, AudioBuffer | null>();
  private last = new Map<string, number>();
  private loops = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  private scene: Ambience = null;
  private listeners = new Set<() => void>();
  muted = false;
  volume = 0.8;

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null') as { muted?: boolean; volume?: number } | null;
      if (saved) {
        this.muted = !!saved.muted;
        if (typeof saved.volume === 'number') this.volume = Math.max(0, Math.min(1, saved.volume));
      }
    } catch {
      /* sem localStorage: usa o padrão */
    }
    if (typeof window !== 'undefined') {
      const unlock = () => this.unlock();
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock);
    }
  }

  /** Avisa a interface (botão de som) quando muda. */
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  private save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ muted: this.muted, volume: this.volume }));
    } catch {
      /* ignora */
    }
    this.listeners.forEach((fn) => fn());
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
    this.save();
  }

  private unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.connect(this.master);
    this.ambBus = this.ctx.createGain();
    this.ambBus.gain.value = 0.6;
    this.ambBus.connect(this.master);
    // Carrega tudo em segundo plano (são arquivos pequenos)
    for (const name of URLS.keys()) void this.load(name);
    const scene = this.scene;
    this.scene = null;
    this.ambient(scene);
  }

  private async load(name: string): Promise<AudioBuffer | null> {
    if (this.buffers.has(name)) return this.buffers.get(name) ?? null;
    this.buffers.set(name, null);
    const url = URLS.get(name);
    if (!url || !this.ctx) return null;
    try {
      // Versão num arquivo só: o som vem embutido (data:). Decodifica direto, sem fetch (a página publicada
      // bloqueia fetch para esse tipo de endereço).
      const data = url.startsWith('data:') ? dataUrlBytes(url) : await (await fetch(url)).arrayBuffer();
      const buf = await this.ctx.decodeAudioData(data);
      this.buffers.set(name, buf);
      return buf;
    } catch {
      return null;
    }
  }

  /** Toca um efeito (uma das variações, com tom levemente diferente). Ignora repetições muito juntas. */
  play(key: SfxKey, o: Opts = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    if (now - (this.last.get(key) ?? -1) < 0.045) return;
    this.last.set(key, now);
    const when = now + (o.delay ?? 0);
    if (key === 'bow') return this.bow(when, o.vol ?? 1);
    const n = COUNTS[key] ?? 0;
    if (!n) return;
    const buf = this.buffers.get(`${key}_${Math.floor(Math.random() * n)}`);
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = (o.rate ?? 1) * (0.94 + Math.random() * 0.12);
    const g = ctx.createGain();
    g.gain.value = o.vol ?? 1;
    src.connect(g).connect(this.sfxBus);
    src.start(when);
  }

  /** Estalo da corda do arco (sintetizado): nota grave que cai rápido + um sopro curto. */
  private bow(when: number, vol: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, when);
    osc.frequency.exponentialRampToValueAtTime(70, when + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.5 * vol, when + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
    osc.connect(g).connect(this.sfxBus!);
    osc.start(when);
    osc.stop(when + 0.25);
    this.play('swing', { vol: 0.35 * vol, rate: 1.6 });
  }

  /** Troca o som de fundo da cena (vila, arena ou silêncio), com transição suave. */
  ambient(scene: Ambience) {
    if (scene === this.scene) return;
    this.scene = scene;
    const ctx = this.ctx;
    if (!ctx || !this.ambBus) return;
    const want = new Map(scene ? SCENES[scene] : []);
    for (const [name, loop] of this.loops) {
      if (want.has(name)) continue;
      loop.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
      loop.src.stop(ctx.currentTime + 3);
      this.loops.delete(name);
    }
    for (const [name, vol] of want) {
      const cur = this.loops.get(name);
      if (cur) {
        cur.gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.6);
        continue;
      }
      void this.load(`amb_${name}`).then((buf) => {
        if (!buf || this.scene !== scene || this.loops.has(name)) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = ctx.createGain();
        g.gain.value = 0;
        g.gain.setTargetAtTime(vol, ctx.currentTime, 0.8);
        src.connect(g).connect(this.ambBus!);
        src.start(ctx.currentTime, Math.random() * buf.duration);
        this.loops.set(name, { src, gain: g });
      });
    }
  }
}

export const sound = new SoundSystem();

/** Diagnóstico (só no modo de teste): quantos sons carregaram e o estado do áudio do navegador. */
if (import.meta.env.VITE_MODO_TESTE === '1' && typeof window !== 'undefined') (window as unknown as { __tiquestSom: unknown }).__tiquestSom = sound;
