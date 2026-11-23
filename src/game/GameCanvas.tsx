import { useEffect, useRef } from 'react';
import * as Phaser from 'phaser';
import { GridEngine } from 'grid-engine';
import { VillageScene, type WorldData } from './VillageScene';

/** Monta o jogo Phaser dentro de um div e o destrói ao sair da tela. */
export default function GameCanvas({ data }: { data: WorldData }) {
  const host = useRef<HTMLDivElement>(null);
  // Os dados entram só na criação; mudanças no mundo vêm pelo gameBus.
  const initial = useRef(data);

  useEffect(() => {
    if (!host.current) return;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host.current,
      backgroundColor: '#1b2a14',
      pixelArt: true,
      scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
      plugins: { scene: [{ key: 'gridEngine', plugin: GridEngine, mapping: 'gridEngine' }] },
      scene: [],
      banner: false,
    });
    game.scene.add('village', VillageScene, true, initial.current);
    return () => game.destroy(true);
  }, []);

  return <div ref={host} className="absolute inset-0" aria-label="Mundo do jogo: Vila da Guilda" role="application" />;
}
