import { itemUrl } from '../game/itemArt';
import type { ItemId } from '../domain/items';

/** Desenho da poção (o mesmo que aparece na arena). */
export default function ItemIcon({ item, size = 24, className = '' }: { item: ItemId; size?: number; className?: string }) {
  return <img src={itemUrl(item)} alt="" aria-hidden className={`[image-rendering:pixelated] object-contain ${className}`} style={{ width: size, height: size }} />;
}
