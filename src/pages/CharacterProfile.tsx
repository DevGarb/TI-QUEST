import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Lock, Network, Pencil, ScrollText } from 'lucide-react';
import { rankOf, skillTreeOf } from '../domain/skillTree';
import { useGame } from '../store/gameStore';
import { useCharacterProgress } from '../store/selectors';
import { CLASSES, CLASS_LIST } from '../domain/classes';
import { computeAttributes } from '../domain/progression';
import { pagesByAuthor } from '../domain/grimoire';
import { CLASS_LOOK } from '../domain/appearance';
import { isUnlocked, powersOf } from '../domain/powers';
import SpritePreview from '../components/SpritePreview';
import PowerIcon from '../components/PowerIcon';
import type { ClassId } from '../domain/types';
import { CLASS_WEAPONS, WEAPON_TYPES, equippedWeapon } from '../domain/weapons';
import { AttributeBars, ClassBadge, LevelBadge, Panel, XpBar, classColor } from '../components/ui';

export default function CharacterProfile({ id: idProp, embedded }: { id?: string; embedded?: boolean } = {}) {
  const params = useParams();
  const id = idProp ?? params.id;
  const character = useGame((s) => s.characters.find((c) => c.id === id));
  const session = useGame((s) => s.session);
  const allLedger = useGame((s) => s.ledger);
  const grimoire = useGame((s) => s.grimoire);
  const progress = useCharacterProgress(id);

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
            <div className={`grid h-[150px] w-[150px] shrink-0 place-items-center rounded-xl bg-black/40 ring-2 ${classColor.ring[cls.color]}`}>
              <SpritePreview appearance={character.appearance ?? CLASS_LOOK[character.classId]} size={144} />
            </div>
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
                <Link className="btn-ghost text-xs" to={`/criar/${character.id}`}>
                  <Pencil className="h-3.5 w-3.5" /> Editar aparência
                </Link>
              )}
            </div>
          </div>
        </Panel>

        <Panel title="Atributos">
          <AttributeBars attributes={attrs} />
          <p className="mt-4 text-[11px] text-slate-500">
            Atributos são do jogo (base da classe + nível + skills). Não representam avaliação de desempenho.
          </p>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Classe & especialização">
          <dl className="space-y-3 text-sm">
            <div><dt className="text-slate-500">Especialização</dt><dd className="text-slate-200">{cls.specialization}</dd></div>
            <div><dt className="text-slate-500">Foco de desenvolvimento</dt><dd className="text-slate-200">{cls.developmentFocus}</dd></div>
            <div>
              <dt className="mb-2 flex items-center justify-between gap-2 text-slate-500">
                Skills
                {!embedded && (
                  <Link to={`/skills/${character.id}`} className="inline-flex items-center gap-1 text-xs text-neon-cyan hover:underline">
                    <Network className="h-3.5 w-3.5" /> Ver árvore
                  </Link>
                )}
              </dt>
              <dd className="flex flex-wrap items-center gap-1.5">
                {skillTreeOf(character.classId).map((n) => {
                  const rank = rankOf(character, n.id);
                  return (
                    <span key={n.id} className={`chip ${rank > 0 ? `${classColor.border[cls.color]} ${classColor.text[cls.color]}` : 'border-line text-slate-500'}`}>
                      {n.name}{rank > 0 ? ` · ${rank}/${n.maxRank}` : ''}
                    </span>
                  );
                })}
              </dd>
            </div>
          </dl>
          <p className="mt-4 rounded-md border border-line bg-panel-2 p-3 text-xs text-slate-400">
            Armas da classe: {CLASS_WEAPONS[character.classId].map((w, i) => `${WEAPON_TYPES[w].type}${i === 0 ? ' ★' : ''}`).join(', ')}.
            Equipada: <b className="text-slate-200">{WEAPON_TYPES[equippedWeapon(character.classId, character.weapon)].type}</b>.
            Classes são temáticas: não representam cargo, supervisão nem privilégios administrativos.
          </p>
          {isGM && <GmClassAssign id={character.id} current={character.classId} />}
        </Panel>

        <Panel title="Poderes" className="lg:col-span-2">
          <ul className="grid gap-3 sm:grid-cols-2">
            {powersOf(character.classId).map((p) => {
              const open = isUnlocked(p, progress.level);
              return (
                <li key={p.id} className={`flex gap-3 rounded-lg border p-3 ${open ? 'border-line bg-panel-2' : 'border-line/60 opacity-60'}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-black/40">{open ? <PowerIcon power={p} /> : <Lock className="h-4 w-4 text-slate-500" />}</span>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-100">{p.name}{p.ultimate ? ' · Supremo' : ''}</p>
                    <p className="text-sm text-slate-400">{p.effect}</p>
                    <p className="text-xs text-slate-500">{open ? 'Liberado' : `Libera no nível ${p.unlockLevel}`} · Na TI: {p.realSkill}</p>
                  </div>
                </li>
              );
            })}
          </ul>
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
