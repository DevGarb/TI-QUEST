import { useEffect, useRef } from 'react';

import type { Appearance } from '../domain/appearance';
import { composeSheet, LPC_ANIM, LPC_DIR_ROW, LPC_FRAME } from '../game/lpcComposer';

/**
 * Retrato de quem fala na vila, na caixa de fala.
 *
 * O desenho vem da arte do time feita no ChatGPT (`assets/ui/retratos_npc/<nome>.png`, 64×64, importada por
 * `tools/import_npc_portraits.py`): rosto de verdade, com olhar e expressão, como os monstros já tinham desde a
 * T78. Recorte de folha LPC não serve para isso — a cabeça tem 16 px de lado e não sobra pixel para boca nem
 * sobrancelha. São dois conjuntos: um por dono de lugar (`place`) e um por classe (`classId`), que atende o
 * colega da praça — o herói de outra pessoa, que muda de roupa no Ferreiro e não poderia ter desenho próprio.
 *
 * **Parado de propósito.** Uma versão com respiração (tronco e cabeça separados, descendo um texel fora de fase)
 * foi testada e reprovada pelo usuário: "ficou estranho subindo e descendo assim". O recorte da folha LPC, usado
 * só quando falta o desenho, também fica parado pelo mesmo motivo.
 */

const DESENHADOS = import.meta.glob<string>('../assets/ui/retratos_npc/*.png', { eager: true, query: '?url', import: 'default' });

/** Recorte do busto dentro do quadro de 64 px: do alto da cabeça até o peito. */
const CROP = { x: 16, y: 8, w: 32, h: 32 };
/** Quadro parado da caminhada (o 0 é o de pé; os outros são passo). */
const PARADO = 0;

/** Moldura fina, para o retrato pequeno que aparece solto. */
const MOLDURA = 'shrink-0 rounded-sm bg-black/35 object-contain ring-1 ring-gilt/40 [image-rendering:pixelated]';
/** Sem moldura: quem chama já pôs o retrato dentro de uma (a placa `.px-slot` da caixa de fala). */
const NU = 'shrink-0 object-contain [image-rendering:pixelated]';

export default function NpcPortrait({ appearance, art, className = 'h-16 w-16', label, bare }: {
  appearance: Appearance;
  /** Nome do desenho em `assets/ui/retratos_npc`: o `place` do dono do lugar ou o `classId` do colega. */
  art?: string;
  className?: string;
  label?: string;
  bare?: boolean;
}) {
  const moldura = bare ? NU : MOLDURA;
  const desenho = art ? DESENHADOS[`../assets/ui/retratos_npc/${art}.png`] : undefined;
  if (desenho) {
    return <img src={desenho} alt={label ?? ''} aria-hidden={label ? undefined : true} draggable={false} className={`${className} ${moldura}`} />;
  }
  return <BustoLpc appearance={appearance} className={className} label={label} moldura={moldura} />;
}

/** Reserva, para quando faltar o desenho: busto recortado da folha LPC do próprio personagem. */
function BustoLpc({ appearance, className, label, moldura }: { appearance: Appearance; className: string; label?: string; moldura: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext?.('2d');
    if (!c || !g) return;
    let vivo = true;
    composeSheet(appearance).then((folha) => {
      if (!vivo) return;
      g.imageSmoothingEnabled = false;
      const col = LPC_ANIM.walk.row + LPC_DIR_ROW.down;
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(
        folha,
        CROP.x + PARADO * LPC_FRAME, col * LPC_FRAME + CROP.y,
        CROP.w, CROP.h,
        0, 0,
        c.width, c.height,
      );
    }).catch(() => undefined);
    return () => { vivo = false; };
  }, [appearance]);

  return (
    <canvas
      ref={ref}
      width={CROP.w * 3}
      height={CROP.h * 3}
      aria-label={label}
      role={label ? 'img' : undefined}
      aria-hidden={label ? undefined : true}
      className={`${className} ${moldura}`}
    />
  );
}
