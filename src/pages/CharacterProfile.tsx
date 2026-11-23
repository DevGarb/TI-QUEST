import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Lock, Pencil, ScrollText } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { useCharacterProgress } from '../store/selectors';
import { CLASSES, CLASS_LIST } from '../domain/classes';
import { AVATARS } from '../domain/avatars';
import { computeAttributes } from '../domain/progression';
import { pagesByAuthor } from '../domain/grimoire';
import type { ClassId } from '../domain/types';
import { Avatar, AttributeBars, ClassBadge, LevelBadge, Panel, XpBar, classColor } from '../components/ui';

export default function CharacterProfile({ id: idProp, embedded }: { id?: string; embedded?: boolean } = {}) {
  const params = useParams();
  const id = idProp ?? params.id;
  const character = useGame((s) => s.characters.find((c) => c.id === id));
  const session = useGame((s) => s.session);
  const allLedger = useGame((s) => s.ledger);
  const grimoire = useGame((s) => s.grimoire);
  const progress = useCharacterProgress(id);
  const [editing, setEditing] = useState(false);

  if (!character) {
    return (
      <Panel title="Personagem não encontrado">
        <Link to="/characters" className="btn-ghost">Voltar</Link>
      </Panel>
    );
  }

  const isGM = session.role === 'GAME_MASTER';
  const isOwner = session.characterId === character.id;
  // Governança 11.2: dados individuais (histórico de XP) só para o próprio jogador e o GM.
  const canSeePrivate = isGM || isOwner;
  const cls = CLASSES[character.classId];
  const attrs = computeAttributes(character, progress.level);
  const ledger = allLedger.filter((e) => e.characterId === character.id).slice().reverse();

  return (
    <div className="space-y-6">
      {!embedded && (
        <Link to="/characters" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Personagens
        </Link>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Panel>
          <div className="flex flex-col gap-6 sm:flex-row">
            <Avatar avatarId={character.avatarId} size={140} ring={cls.color} />
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h1 className={`font-display text-2xl font-extrabold ${classColor.text[cls.color]}`}>{character.employeeDisplayName}</h1>
                  <p className="text-sm text-slate-400">{character.jobTitle}</p>
                  {character.title && <p className="text-xs italic text-slate-500">“{character.title}”</p>}
                </div>
                <LevelBadge level={progress.level} />
              </div>
              <div className="flex flex-wrap gap-2">
                <ClassBadge classId={character.classId} />
                {!embedded && (pagesByAuthor(grimoire)[character.id] ?? 0) > 0 && (
                  <Link to="/grimorio" className="chip border-gilt/50 text-gilt hover:bg-gilt/10">
                    <BookOpen className="h-3 w-3" /> {pagesByAuthor(grimoire)[character.id]} no Grimório
                  </Link>
                )}
              </div>
              <p className="text-sm text-slate-300">{cls.tagline}</p>
              <XpBar progress={progress} showNumbers={canSeePrivate} />
              {(isOwner || isGM) && (
                <button className="btn-ghost text-xs" onClick={() => setEditing((v) => !v)}>
                  <Pencil className="h-3.5 w-3.5" /> {editing ? 'Fechar edição' : 'Editar aparência'}
                </button>
              )}
            </div>
          </div>
          {editing && <EditCharacter id={character.id} onDone={() => setEditing(false)} />}
        </Panel>

        <Panel title="Atributos">
          <AttributeBars attributes={attrs} />
          <p className="mt-4 text-[11px] text-slate-500">
            Atributos são do jogo (base da classe + nível). Não representam avaliação de desempenho.
          </p>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Classe & especialização">
          <dl className="space-y-3 text-sm">
            <div><dt className="text-slate-500">Especialização</dt><dd className="text-slate-200">{cls.specialization}</dd></div>
            <div><dt className="text-slate-500">Foco de desenvolvimento</dt><dd className="text-slate-200">{cls.developmentFocus}</dd></div>
            <div>
              <dt className="mb-2 text-slate-500">Trilha de skills (prévia — Fase 4)</dt>
              <dd className="flex flex-wrap items-center gap-1.5">
                {cls.skillTrack.map((s, i) => (
                  <span key={s} className="flex items-center gap-1.5">
                    <span className={`chip ${classColor.border[cls.color]} text-slate-300`}>{s}</span>
                    {i < cls.skillTrack.length - 1 && <span className="text-slate-600">→</span>}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
          {character.classId === 'lider_tecnico' && (
            <p className="mt-4 rounded-md border border-neon-amber/30 bg-neon-amber/5 p-3 text-xs text-neon-amber/90">
              Classe temática do jogo. Não representa cargo formal, supervisão ou coordenação, e não concede privilégios administrativos.
            </p>
          )}
          {isGM && <GmClassAssign id={character.id} current={character.classId} />}
        </Panel>

        <Panel title="Histórico de XP (ledger)" action={<ScrollText className="h-4 w-4 text-slate-500" />}>
          {!canSeePrivate ? (
            <p className="flex items-center gap-2 text-sm text-slate-500"><Lock className="h-4 w-4" /> Visível apenas ao próprio jogador e ao Game Master.</p>
          ) : ledger.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhum XP concedido ainda. XP só entra após validação de missão pelo GM.</p>
          ) : (
            <ul className="divide-y divide-line">
              {ledger.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate text-slate-200">{e.reason}</p>
                    <p className="text-[11px] text-slate-500">
                      {e.sourceType} · {e.sourceId} · {new Date(e.grantedAt).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })}
                      {e.approvedBy && ` · validado por ${e.approvedBy}`}
                    </p>
                  </div>
                  <span className={`shrink-0 font-mono font-semibold ${e.amount >= 0 ? 'text-neon-green' : 'text-neon-red'}`}>
                    {e.amount > 0 ? '+' : ''}{e.amount}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

function EditCharacter({ id, onDone }: { id: string; onDone: () => void }) {
  const c = useGame((s) => s.characters.find((x) => x.id === id))!;
  const update = useGame((s) => s.updateCharacter);
  const [name, setName] = useState(c.employeeDisplayName);
  const [title, setTitle] = useState(c.title ?? '');
  const [avatarId, setAvatarId] = useState(c.avatarId);
  return (
    <form
      className="mt-6 space-y-4 border-t border-line pt-5"
      onSubmit={(e) => {
        e.preventDefault();
        update(id, { employeeDisplayName: name, title, avatarId });
        onDone();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm"><span className="mb-1 block text-slate-300">Nome exibido</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></label>
        <label className="text-sm"><span className="mb-1 block text-slate-300">Título</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} /></label>
      </div>
      <div className="flex flex-wrap gap-2">
        {AVATARS.map((a) => (
          <button type="button" key={a.id} onClick={() => setAvatarId(a.id)} aria-pressed={avatarId === a.id} aria-label={a.label}
            className={`rounded-xl p-0.5 ${avatarId === a.id ? 'ring-2 ring-neon-cyan' : 'opacity-60 hover:opacity-100'}`}>
            <Avatar avatarId={a.id} size={40} />
          </button>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onDone}>Cancelar</button>
        <button type="submit" className="btn-primary" disabled={name.trim().length < 2}>Salvar</button>
      </div>
    </form>
  );
}

function GmClassAssign({ id, current }: { id: string; current: ClassId }) {
  const assign = useGame((s) => s.assignClass);
  return (
    <label className="mt-4 block text-sm">
      <span className="mb-1 block text-neon-amber">Atribuição de classe (Game Master)</span>
      <select className="input" value={current} onChange={(e) => assign(id, e.target.value as ClassId)}>
        {CLASS_LIST.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
}
