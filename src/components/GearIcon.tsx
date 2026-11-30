import { gearIconUrl } from '../game/lpcIcons';
import type { GearId } from '../domain/gear';

/** Ícone do equipamento: recortado do próprio sprite que o herói veste (igual ao que aparece no personagem). */
export default function GearIcon({ gear, size = 32, className = '' }: { gear: GearId; size?: number; className?: string }) {
  return <img src={gearIconUrl(gear)} alt="" aria-hidden className={`[image-rendering:pixelated] object-contain ${className}`} style={{ width: size, height: size }} />;
}
