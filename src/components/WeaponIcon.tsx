import { useEffect, useRef } from 'react';
import { weaponSprite, WEAPON_SIZE, type WeaponArtId } from '../game/weaponArt';
import type { Rarity } from '../domain/weapons';

/** Ícone em pixel art da arma da classe (cada raridade tem desenho próprio). */
export default function WeaponIcon({ weapon, rarity = 'comum', size = 32, className = '' }: { weapon: WeaponArtId; rarity?: Rarity; size?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext?.('2d');
    const spr = weaponSprite(weapon, rarity);
    if (!g || !spr) return;
    g.clearRect(0, 0, WEAPON_SIZE, WEAPON_SIZE);
    g.drawImage(spr, 0, 0);
  }, [weapon, rarity]);
  return <canvas ref={ref} width={WEAPON_SIZE} height={WEAPON_SIZE} className={`[image-rendering:pixelated] ${className}`} style={{ width: size, height: size }} aria-hidden />;
}
