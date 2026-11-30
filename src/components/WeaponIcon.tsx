import { useEffect, useRef } from 'react';
import { weaponSprite, WEAPON_SIZE, type WeaponArtId } from '../game/weaponArt';
import { weaponIconUrl } from '../game/lpcIcons';
import type { Rarity } from '../domain/weapons';

/** Ícone da arma: o próprio sprite LPC que aparece na mão do herói (livro e frascos: desenho próprio). */
export default function WeaponIcon({ weapon, rarity = 'comum', size = 32, className = '' }: { weapon: WeaponArtId; rarity?: Rarity; size?: number; className?: string }) {
  const url = weaponIconUrl(weapon, rarity);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (url) return;
    const g = ref.current?.getContext?.('2d');
    const spr = weaponSprite(weapon, rarity);
    if (!g || !spr) return;
    g.clearRect(0, 0, WEAPON_SIZE, WEAPON_SIZE);
    g.drawImage(spr, 0, 0);
  }, [weapon, rarity, url]);
  if (url) return <img src={url} alt="" aria-hidden className={`[image-rendering:pixelated] object-contain ${className}`} style={{ width: size, height: size }} />;
  return <canvas ref={ref} width={WEAPON_SIZE} height={WEAPON_SIZE} className={`[image-rendering:pixelated] ${className}`} style={{ width: size, height: size }} aria-hidden />;
}
