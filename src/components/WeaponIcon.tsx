import { useEffect, useRef } from 'react';
import { weaponSprite, WEAPON_SIZE, type WeaponArtId } from '../game/weaponArt';

/** Ícone em pixel art da arma da classe. */
export default function WeaponIcon({ weapon, size = 32, className = '' }: { weapon: WeaponArtId; size?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext?.('2d');
    const spr = weaponSprite(weapon);
    if (!g || !spr) return;
    g.clearRect(0, 0, WEAPON_SIZE, WEAPON_SIZE);
    g.drawImage(spr, 0, 0);
  }, [weapon]);
  return <canvas ref={ref} width={WEAPON_SIZE} height={WEAPON_SIZE} className={`[image-rendering:pixelated] ${className}`} style={{ width: size, height: size }} aria-hidden />;
}
