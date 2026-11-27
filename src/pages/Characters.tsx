import { useNavigate } from 'react-router-dom';
import { Crown, Plus, UserCircle2 } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { CLASSES } from '../domain/classes';
import { CLASS_LOOK } from '../domain/appearance';
import SpritePreview from '../components/SpritePreview';
import { levelFromXp, totalXp } from '../domain/progression';
import { ClassBadge, Panel, classColor } from '../components/ui';
import { GM_USER } from '../domain/seed';

export default function Characters() {
  const characters = useGame((s) => s.characters);
  const ledger = useGame((s) => s.ledger);
  const session = useGame((s) => s.session);
  const loginAsPlayer = useGame((s) => s.loginAsPlayer);
  const loginAsGameMaster = useGame((s) => s.loginAsGameMaster);
  const navigate = useNavigate();
  const isGM = session.role === 'GAME_MASTER';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white">Seleção de Personagem</h1>
        <p className="mt-1 text-sm text-slate-400">
          Perfis de demonstração. Em produção, a entrada virá do login corporativo (pendência D08).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {characters.map((c) => {
          const cls = CLASSES[c.classId];
          const lvl = levelFromXp(totalXp(ledger, c.id));
          const selected = session.characterId === c.id;
          return (
            <article
              key={c.id}
              className={`hud-panel flex flex-col p-5 transition ${selected ? 'shadow-glow-cyan' : 'hover:border-neon-cyan/40'}`}
            >
              <div className="flex items-start gap-4">
                <div className={`grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-black/40 ring-2 ${classColor.ring[cls.color]}`}>
                  <SpritePreview appearance={c.appearance ?? CLASS_LOOK[c.classId]} size={64} crop="portrait" mode="idle" />
                </div>
                <div className="min-w-0">
                  <h2 className={`truncate text-lg font-bold ${classColor.text[cls.color]}`}>{c.employeeDisplayName}</h2>
                  <p className="truncate text-xs text-slate-400">{c.jobTitle}</p>
                  <p className="mt-1 font-display text-xs text-neon-amber">Nível {lvl}</p>
                </div>
              </div>
              <div className="mt-3"><ClassBadge classId={c.classId} /></div>
              {c.title && <p className="mt-2 text-xs italic text-slate-500">“{c.title}”</p>}
              <div className="mt-auto flex gap-2 pt-4">
                <button
                  className="btn-primary flex-1"
                  onClick={() => {
                    loginAsPlayer(c.id);
                    navigate('/mundo');
                  }}
                >
                  Jogar
                </button>
                <button className="btn-ghost" onClick={() => navigate(`/character/${c.id}`)} aria-label={`Ver perfil de ${c.employeeDisplayName}`}>
                  <UserCircle2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          );
        })}

        <button
          onClick={() => navigate('/criar')}
          className="hud-panel grid min-h-[220px] place-items-center border-dashed p-5 text-slate-500 transition hover:text-neon-cyan"
        >
          <span className="flex flex-col items-center gap-2"><Plus className="h-8 w-8" /> Novo personagem</span>
        </button>
      </div>

      <Panel title="Acesso de gestão">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-neon-amber/15 text-neon-amber ring-2 ring-neon-amber/50">
              <Crown className="h-6 w-6" />
            </div>
            <div>
              <p className="font-semibold text-white">{GM_USER.displayName}</p>
              <p className="text-xs text-slate-400">{GM_USER.jobTitle} · configura, atribui e valida. Não é player comum.</p>
            </div>
          </div>
          <button
            className="btn-amber"
            onClick={() => {
              loginAsGameMaster();
              navigate('/');
            }}
          >
            {isGM ? 'Continuar como GM' : 'Entrar como Game Master'}
          </button>
        </div>
      </Panel>

    </div>
  );
}
