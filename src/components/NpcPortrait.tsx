import { useEffect, useRef } from 'react';

import type { Appearance } from '../domain/appearance';
import { composeSheet, LPC_ANIM, LPC_DIR_ROW, LPC_FRAME } from '../game/lpcComposer';

/**
 * Retrato do NPC na caixa de fala: cabeça e ombros recortados da folha LPC do próprio personagem.
 *
 * Os monstros já tinham retrato (`MonsterFace`, PNG em `assets/ui/retratos`); quem fala na vila não tinha, e a
 * conversa saía só com nome e texto. O retrato sai da mesma folha que anda na rua — mesma roupa, mesmo cabelo,
 * mesma pele —, então não há arte nova para manter em dia nem risco de o retrato e o boneco discordarem.
 *
 * Respira um texel, não mais: fração de pixel faria o recorte cintilar, porque a folha é desenhada em `nearest`.
 */

/** Recorte do busto dentro do quadro de 64 px: do alto da cabeça até o peito. */
const CROP = { x: 16, y: 8, w: 32, h: 32 };
/** Quadro parado da caminhada (o 0 é o de pé; os outros são passo). */
const PARADO = 0;

export default function NpcPortrait({ appearance, className = 'h-16 w-16', label }: { appearance: Appearance; className?: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext?.('2d');
    if (!c || !g) return;
    let folha: HTMLCanvasElement | null = null;
    let raf = 0;
    let vivo = true;
    composeSheet(appearance).then((s) => vivo && (folha = s)).catch(() => undefined);

    const desenha = (agora: number) => {
      raf = requestAnimationFrame(desenha);
      g.clearRect(0, 0, c.width, c.height);
      if (!folha) return;
      g.imageSmoothingEnabled = false;
      // Fôlego: um texel para cima na metade do ciclo, nunca meio pixel.
      const sobe = Math.sin(agora / 1400) > 0 ? 1 : 0;
      const col = LPC_ANIM.walk.row + LPC_DIR_ROW.down;
      g.drawImage(
        folha,
        CROP.x + PARADO * LPC_FRAME, col * LPC_FRAME + CROP.y,
        CROP.w, CROP.h,
        0, -sobe * (c.height / CROP.h),
        c.width, c.height,
      );
    };
    raf = requestAnimationFrame(desenha);
    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
    };
  }, [appearance]);

  return (
    <canvas
      ref={ref}
      width={CROP.w * 3}
      height={CROP.h * 3}
      aria-label={label}
      role={label ? 'img' : undefined}
      aria-hidden={label ? undefined : true}
      className={`${className} shrink-0 rounded-sm bg-black/35 object-contain ring-1 ring-gilt/40 [image-rendering:pixelated]`}
    />
  );
}
