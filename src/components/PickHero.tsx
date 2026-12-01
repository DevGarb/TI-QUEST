import { useMemo } from 'react';
import { useGame } from '../store/gameStore';
import { CLASSES } from '../domain/classes';
import { Avatar, Panel } from './ui';

/**
 * Páginas do jogador (Missões, Meu PDI) sem herói escolhido: em vez de voltar calado para Personagens,
 * pede para escolher o herói ali mesmo e continua na página. (No piloto o login corporativo substitui isto.)
 */
export function PickHero({ what }: { what: string }) {
  const all = useGame((s) => s.characters);
  const characters = useMemo(() => all.filter((c) => c.isActive), [all]);
  const loginAsPlayer = useGame((s) => s.loginAsPlayer);
  return (
    <div className="mx-auto max-w-3xl">
      <Panel title="Escolha seu herói">
        <p className="text-sm text-slate-300">Para ver {what}, escolha com qual herói você está jogando.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Heróis">
          {characters.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => loginAsPlayer(c.id)}
                className="flex w-full items-center gap-3 rounded-lg border border-line bg-black/20 px-3 py-2 text-left transition hover:border-neon-cyan/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
              >
                <Avatar avatarId={c.avatarId} size={40} ring={CLASSES[c.classId].color} />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-white">Entrar como {c.employeeDisplayName}</span>
                  <span className="block truncate text-xs text-slate-400">{CLASSES[c.classId].name}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
