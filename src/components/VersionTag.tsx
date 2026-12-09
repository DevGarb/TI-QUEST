import { VERSION_LABEL } from '../version';

/** Versão do jogo no canto, discreta (não pega clique). */
export default function VersionTag({ className = '' }: { className?: string }) {
  return (
    <span aria-label={`Versão ${VERSION_LABEL}`} className={`pointer-events-none select-none font-tome text-xs text-parchment/40 [text-shadow:0_1px_0_#000] ${className}`}>
      {VERSION_LABEL}
    </span>
  );
}
