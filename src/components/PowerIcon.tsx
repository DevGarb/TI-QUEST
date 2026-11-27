import {
  Bot, Castle, CloudLightning, Eye, Feather, FlaskConical, GraduationCap, HeartPulse, KeyRound, Map as MapIcon, Megaphone, Orbit,
  Rocket, ScanSearch, Shield, Workflow, type LucideIcon,
} from 'lucide-react';
import type { Power } from '../domain/powers';

const ICONS: Record<Power['icon'], LucideIcon> = {
  flow: Workflow, eye: Eye, seal: KeyRound, storm: CloudLightning, scan: ScanSearch, shield: Shield, heal: HeartPulse, wall: Castle,
  rocket: Rocket, flask: FlaskConical, portal: Orbit, golem: Bot, quill: Feather, mentor: GraduationCap, plan: MapIcon, horn: Megaphone,
};

export default function PowerIcon({ power, className = 'h-5 w-5' }: { power: Power; className?: string }) {
  const Icon = ICONS[power.icon];
  return <Icon className={className} style={{ color: power.color }} aria-hidden />;
}
