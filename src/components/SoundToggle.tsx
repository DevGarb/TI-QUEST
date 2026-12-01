import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { sound } from '../game/audio';

/** Liga e desliga o som do jogo (fica salvo neste navegador). */
export default function SoundToggle({ className = '' }: { className?: string }) {
  const [muted, setMuted] = useState(sound.muted);
  useEffect(() => sound.subscribe(() => setMuted(sound.muted)), []);
  const Icon = muted ? VolumeX : Volume2;
  return (
    <button
      type="button"
      onClick={() => sound.setMuted(!muted)}
      aria-pressed={!muted}
      aria-label={muted ? 'Ligar o som' : 'Desligar o som'}
      title={muted ? 'Ligar o som' : 'Desligar o som'}
      className={`grid h-10 w-10 place-items-center rounded-md border border-gilt/50 bg-[#1d1611]/85 text-gilt hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-gilt ${className}`}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}
