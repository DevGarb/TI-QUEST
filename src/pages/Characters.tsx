import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, Lock, Plus, UserCircle2 } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { CLASS_LIST, CLASSES } from '../domain/classes';
import { AVATARS } from '../domain/avatars';
import { levelFromXp, totalXp } from '../domain/progression';
import type { ClassId } from '../domain/types';
import { Avatar, ClassBadge, ClassIcon, Panel, classColor } from '../components/ui';
import { GM_USER } from '../domain/seed';

export default function Characters() {
  const characters = useGame((s) => s.characters);
  const ledger = useGame((s) => s.ledger);
  const session = useGame((s) => s.session);
  const loginAsPlayer = useGame((s) => s.loginAsPlayer);
  const loginAsGameMaster = useGame((s) => s.loginAsGameMaster);
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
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
                <Avatar avatarId={c.avatarId} size={64} ring={cls.color} />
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
          onClick={() => setCreating(true)}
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

      {creating && <CreateCharacterDialog onClose={() => setCreating(false)} />}
    </div>
  );
}

function CreateCharacterDialog({ onClose }: { onClose: () => void }) {
  const createCharacter = useGame((s) => s.createCharacter);
  const isGM = useGame((s) => s.session.role === 'GAME_MASTER');
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [classId, setClassId] = useState<ClassId>('guardiao');
  const [avatarId, setAvatarId] = useState(AVATARS[0]!.id);
  const [title, setTitle] = useState('');
  const valid = name.trim().length >= 2;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="create-title">
      <form
        className="hud-panel max-h-[90vh] w-full max-w-3xl overflow-y-auto p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          const c = createCharacter({ employeeDisplayName: name, jobTitle, classId, avatarId, title });
          onClose();
          navigate(`/character/${c.id}`);
        }}
      >
        <h2 id="create-title" className="font-display text-lg font-extrabold text-white">Criar personagem</h2>
        <div className="mt-5 grid gap-6 md:grid-cols-[200px_1fr]">
          <div className="flex flex-col items-center gap-3">
            <Avatar avatarId={avatarId} size={140} ring={CLASSES[classId].color} />
            <p className="text-center text-xs text-slate-400">{AVATARS.find((a) => a.id === avatarId)?.label}</p>
          </div>
          <div className="space-y-4">
            <label className="block text-sm">
              <span className="mb-1 block text-slate-300">Nome exibido</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Ana" maxLength={40} autoFocus />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-300">Cargo de referência</span>
              <input className="input" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Ex.: Técnico de TI" maxLength={60} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-300">Título (cosmético, opcional)</span>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Caçadora de Bugs" maxLength={40} />
            </label>
            <fieldset>
              <legend className="mb-2 text-sm text-slate-300">Avatar</legend>
              <div className="flex flex-wrap gap-2">
                {AVATARS.map((a) => (
                  <button
                    type="button"
                    key={a.id}
                    onClick={() => setAvatarId(a.id)}
                    aria-pressed={avatarId === a.id}
                    aria-label={a.label}
                    className={`rounded-xl p-0.5 ${avatarId === a.id ? 'ring-2 ring-neon-cyan' : 'opacity-60 hover:opacity-100'}`}
                  >
                    <Avatar avatarId={a.id} size={44} />
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </div>

        <fieldset className="mt-6">
          <legend className="mb-2 flex items-center gap-2 text-sm text-slate-300">
            Classe
            {!isGM && <span className="chip border-slate-600 text-slate-400"><Lock className="h-3 w-3" /> definitiva após criação — só o GM altera</span>}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {CLASS_LIST.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => setClassId(c.id)}
                aria-pressed={classId === c.id}
                className={`rounded-lg border p-3 text-left transition ${
                  classId === c.id ? `${classColor.border[c.color]} bg-white/5` : 'border-line hover:border-slate-500'
                }`}
              >
                <p className={`flex items-center gap-2 font-semibold ${classColor.text[c.color]}`}>
                  <ClassIcon classId={c.id} className="h-4 w-4" /> {c.name}
                </p>
                <p className="mt-1 text-xs text-slate-400">{c.specialization}</p>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={!valid}>Criar personagem</button>
        </div>
      </form>
    </div>
  );
}
