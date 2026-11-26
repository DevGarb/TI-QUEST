import { useEffect, useRef, useState } from 'react';
import { Village3D, qualityPreference } from './village3d';
import type { WorldData } from './types';

/** Monta a Vila em 3D (HD-2D) dentro de um div e a destrói ao sair da tela. */
export default function GameCanvas({ data }: { data: WorldData }) {
  const host = useRef<HTMLDivElement>(null);
  // Os dados entram só na criação; mudanças no mundo vêm pelo gameBus.
  const initial = useRef(data);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!host.current) return;
    let world: Village3D | null = null;
    try {
      world = new Village3D(host.current, initial.current, qualityPreference());
    } catch (err) {
      console.error('Falha ao iniciar o mundo 3D', err);
      setFailed(true);
    }
    return () => world?.dispose();
  }, []);

  if (failed) {
    return (
      <div className="absolute inset-0 grid place-items-center p-6 text-center font-fell text-parchment">
        <p className="max-w-md text-lg">
          Este navegador não conseguiu abrir o mundo em 3D. Use o menu abaixo para acessar Ficha, Missões e Grimório normalmente.
        </p>
      </div>
    );
  }
  return <div ref={host} className="absolute inset-0" aria-label="Mundo do jogo: Vila da Guilda" role="application" />;
}
