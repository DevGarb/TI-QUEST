import { MATERIALS, type MaterialId } from '../domain/materials';

/**
 * Material de refino. Enquanto a grade de ícones em pixel não chega (pedido ao ChatGPT, T97/T113), é o losango
 * na cor do material, o mesmo da mochila. Quando a arte chegar, troque só aqui.
 */
export default function MaterialIcon({ id, size = 20, className = '' }: { id: MaterialId; size?: number; className?: string }) {
  const d = Math.round(size * 0.7);
  return (
    <span className={`inline-grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }} aria-hidden>
      <span className="block rotate-45 border border-black/60" style={{ width: d, height: d, background: MATERIALS[id].color }} />
    </span>
  );
}
