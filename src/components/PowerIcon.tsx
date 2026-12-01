import {
  Atom, Bot, BookOpen, BrickWall, Brain, Bug, ChevronsRight, Cloud, CloudLightning, CloudRain, Cog, Crosshair, Eye, FlaskConical, Flame,
  Gavel, Grid3x3, Hammer, HeartPulse, Leaf, Lock, MessageSquareCode, Mountain, MoveUpRight, Network, PawPrint, Repeat, RotateCw, Shield,
  ShieldPlus, Sparkles, Split, Sun, Sword, Tornado, Wind, Workflow, Zap, type LucideIcon,
} from 'lucide-react';
import type { Power, PowerIconId } from '../domain/powers';

const ICONS: Record<PowerIconId, LucideIcon> = {
  flow: Workflow, cog: Cog, loop: Repeat, storm: CloudLightning, sword: Sword, shield: Shield, lock: Lock, wall: BrickWall,
  crosshair: Crosshair, spread: Split, trap: Grid3x3, bug: Bug, hammer: Hammer, flame: Flame, quake: Mountain, golem: Bot,
  leaf: Leaf, mesh: Network, rain: CloudRain, wolf: PawPrint, mace: Gavel, heal: HeartPulse, book: BookOpen, sun: Sun,
  flask: FlaskConical, cloud: Cloud, spark: Sparkles, atom: Atom, arrow: MoveUpRight, arrows: ChevronsRight, wind: Wind,
  bolt: Zap, prompt: MessageSquareCode, eye: Eye, brain: Brain, vortex: Tornado, charge: ChevronsRight, spin: RotateCw,
  armor: ShieldPlus, zap: Zap,
};

/** Ícones em pixel art de cada habilidade (tools/build_power_icons.py: recortados do próprio efeito da arena). */
const PIXEL = import.meta.glob<string>('../assets/ui/powers/*.png', { eager: true, query: '?url', import: 'default' });

export default function PowerIcon({ power, className = 'h-5 w-5' }: { power: Power; className?: string }) {
  const src = PIXEL[`../assets/ui/powers/${power.id}.png`];
  if (src) return <img src={src} alt="" aria-hidden className={`${className} object-contain [image-rendering:pixelated]`} draggable={false} />;
  const Icon = ICONS[power.icon];
  return <Icon className={className} style={{ color: power.color }} aria-hidden />;
}
