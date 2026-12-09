import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, BadgeCheck, BookOpen, CalendarCheck, CalendarClock, Check, Compass, FileCheck, FileSpreadsheet, Flag,
  FlaskConical, GitPullRequest, GraduationCap, KeyRound, Landmark, Lightbulb, ListTodo, Lock, MessagesSquare, Network,
  Plug, Rocket, RotateCcw, ShieldCheck, Sparkles, Stethoscope, Users, Workflow, X,
} from 'lucide-react';
import { useGame, heroLevel } from '../store/gameStore';
import { useCharacterProgress } from '../store/selectors';
import { CLASSES, ATTRIBUTE_LABELS } from '../domain/classes';
import {
  ATTRIBUTE_BONUS_PER_RANK, availableSkillPoints, checkSkill, describeBlocker, rankOf, skillById, skillTreeOf,
  type SkillCategory, type SkillIcon, type SkillNode,
} from '../domain/skillTree';
import type { Character } from '../domain/types';
import { ClassBadge, LevelBadge, Panel, classColor } from '../components/ui';

const ICONS: Record<SkillIcon, ComponentType<{ className?: string }>> = {
  calendar: CalendarCheck, sheet: FileSpreadsheet, key: KeyRound, sparkles: Sparkles, workflow: Workflow, lightbulb: Lightbulb,
  stethoscope: Stethoscope, clock: CalendarClock, 'file-check': FileCheck, badge: BadgeCheck, network: Network, shield: ShieldCheck,
  compass: Compass, book: BookOpen, plug: Plug, flask: FlaskConical, rocket: Rocket, landmark: Landmark,
  chat: MessagesSquare, list: ListTodo, review: GitPullRequest, mentor: GraduationCap, users: Users, flag: Flag,
};

const CATEGORY: Record<SkillCategory, string> = {
  technical: 'Técnica', organization: 'Organização', innovation: 'Inovação', communication: 'Comunicação', leadership: 'Liderança',
};

const HEX_CLIP = 'polygon(25% 3%, 75% 3%, 100% 50%, 75% 97%, 25% 97%, 0 50%)';

/** Posição do nó no quadro da árvore, em % (x pela coluna, y pela linha). */
const pos = (n: SkillNode) => ({ x: 50 + n.lane * 30, y: 11 + n.tier * 26 });

type NodeState = 'learned' | 'available' | 'locked';

// ── Rotas ────────────────────────────────────────────────────

export default function SkillTreePage() {
  const { id } = useParams();
  const session = useGame((s) => s.session);
  if (!id && session.role === 'PLAYER' && session.characterId) return <Navigate to={`/skills/${session.characterId}`} replace />;
  if (!id) return <SkillTreeChooser />;
  return (
    <div className="space-y-4">
      <Link to="/skills" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Árvores da guilda
      </Link>
      <SkillTreeView characterId={id} />
    </div>
  );
}

function SkillTreeChooser() {
  const characters = useGame((s) => s.characters);
  const ledger = useGame((s) => s.ledger);
  const publicLevels = useGame((s) => s.publicLevels);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white">Árvores de Skills</h1>
        <p className="mt-1 text-sm text-slate-400">Escolha um herói para ver a árvore. Só o próprio jogador aprende skills na sua árvore.</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {characters.filter((c) => c.isActive).map((c) => {
          const level = heroLevel(ledger, publicLevels, c.id);
          const learned = skillTreeOf(c.classId).filter((n) => rankOf(c, n.id) > 0).length;
          return (
            <li key={c.id}>
              <Link to={`/skills/${c.id}`} className="hud-panel block p-5 transition hover:border-neon-cyan/40">
                <p className={`font-display text-lg font-bold ${classColor.text[CLASSES[c.classId].color]}`}>{c.employeeDisplayName}</p>
                <div className="mt-2"><ClassBadge classId={c.classId} compact /></div>
                <p className="mt-3 text-xs text-slate-400">Nível {level} · {learned} de 6 skills aprendidas</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Árvore ───────────────────────────────────────────────────

export function SkillTreeView({ characterId, embedded }: { characterId: string; embedded?: boolean }) {
  const character = useGame((s) => s.characters.find((c) => c.id === characterId));
  const session = useGame((s) => s.session);
  const progress = useCharacterProgress(characterId);

  if (!character) {
    return (
      <Panel title="Personagem não encontrado">
        <Link to="/skills" className="btn-ghost">Voltar</Link>
      </Panel>
    );
  }
  const canLearn = session.role === 'PLAYER' && session.characterId === character.id;
  const isGM = session.role === 'GAME_MASTER';
  return <TreeBody key={character.classId} character={character} level={progress.level} canLearn={canLearn} isGM={isGM} embedded={embedded} />;
}

function TreeBody({ character, level, canLearn, isGM, embedded }: { character: Character; level: number; canLearn: boolean; isGM: boolean; embedded?: boolean }) {
  const learn = useGame((s) => s.learnSkill);
  const cls = CLASSES[character.classId];
  const color = cls.hex;
  const tree = skillTreeOf(character.classId);
  const points = availableSkillPoints(character, level);
  const totalRanks = tree.reduce((s, n) => s + n.maxRank, 0);
  const learnedRanks = tree.reduce((s, n) => s + Math.min(rankOf(character, n.id), n.maxRank), 0);

  const stateOf = useMemo(() => {
    const out: Record<string, NodeState> = {};
    for (const n of tree) {
      out[n.id] = rankOf(character, n.id) > 0 ? 'learned' : checkSkill(character, n.id, level).ok ? 'available' : 'locked';
    }
    return out;
  }, [tree, character, level]);

  const [selectedId, setSelectedId] = useState<string>(() => tree.find((n) => stateOf[n.id] === 'available')?.id ?? tree[0]!.id);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 3500);
    return () => clearTimeout(t);
  }, [message]);

  const selected = skillById(selectedId) ?? tree[0]!;

  const onLearn = () => {
    const r = learn(character.id, selected.id);
    setMessage(r.ok ? `${selected.name} agora está no rank ${r.rank}.` : r.blockers.map(describeBlocker).join(' '));
  };

  return (
    <div className="space-y-4 font-sans">
      <Panel>
        <div className="flex flex-wrap items-center gap-4">
          <LevelBadge level={level} />
          <div className="min-w-0 flex-1 basis-48">
            {!embedded && <h1 className={`font-display text-xl font-extrabold ${classColor.text[cls.color]}`}>Árvore de {character.employeeDisplayName}</h1>}
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <ClassBadge classId={character.classId} />
              <span className="text-xs text-slate-400">{learnedRanks} de {totalRanks} ranks</span>
            </div>
          </div>
          <div className="ml-auto text-right" aria-live="polite">
            <p className="font-display text-3xl font-extrabold text-neon-amber">{points}</p>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">{points === 1 ? 'ponto disponível' : 'pontos disponíveis'}</p>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">Você ganha 1 ponto a cada nível. Cada rank aprendido soma +{ATTRIBUTE_BONUS_PER_RANK} no atributo da skill.</p>
      </Panel>

      <div className={`grid gap-4 ${embedded ? 'md:grid-cols-[1fr_300px]' : 'lg:grid-cols-[1fr_340px]'}`}>
        <Panel title={`Trilha · ${cls.name}`}>
          <div className="relative mx-auto h-[460px] w-full max-w-[560px]" role="group" aria-label={`Árvore de skills de ${character.employeeDisplayName}`}>
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              {tree.flatMap((n) =>
                n.prerequisites.map((pid) => {
                  const p = skillById(pid)!;
                  const a = pos(p);
                  const b = pos(n);
                  const lit = stateOf[p.id] === 'learned' && stateOf[n.id] === 'learned';
                  const open = stateOf[p.id] === 'learned' && stateOf[n.id] === 'available';
                  const midY = (a.y + b.y) / 2;
                  return (
                    <path
                      key={`${pid}-${n.id}`}
                      d={`M ${a.x} ${a.y} L ${a.x} ${midY} L ${b.x} ${midY} L ${b.x} ${b.y}`}
                      fill="none"
                      stroke={lit ? color : open ? '#f59e0b' : '#334155'}
                      strokeWidth={lit ? 3 : 2}
                      strokeDasharray={open ? '6 5' : undefined}
                      vectorEffect="non-scaling-stroke"
                      opacity={lit || open ? 0.95 : 0.7}
                    />
                  );
                }),
              )}
            </svg>
            {tree.map((n) => (
              <SkillNodeButton
                key={n.id}
                node={n}
                state={stateOf[n.id]!}
                rank={rankOf(character, n.id)}
                color={color}
                selected={n.id === selected.id}
                onSelect={() => setSelectedId(n.id)}
              />
            ))}
          </div>
        </Panel>

        <SkillDetails
          node={selected}
          character={character}
          level={level}
          canLearn={canLearn}
          isGM={isGM}
          color={color}
          message={message}
          onLearn={onLearn}
        />
      </div>

      <p className="text-[11px] text-slate-500">
        Skills são progressão do jogo. Aprender uma skill não certifica competência, não muda cargo e não vale como avaliação.
      </p>
    </div>
  );
}

function SkillNodeButton({ node, state, rank, color, selected, onSelect }: { node: SkillNode; state: NodeState; rank: number; color: string; selected: boolean; onSelect: () => void }) {
  const Icon = ICONS[node.icon];
  const { x, y } = pos(node);
  // As cores cruas viram variáveis para a mesma árvore servir aos dois temas: neon na tela do app, madeira
  // quando ela abre dentro da vila (`.px-mundo` troca os valores). T134.
  const ring = state === 'learned' ? color : state === 'available' ? '#f59e0b' : 'var(--skill-borda, #334155)';
  const label = `${node.name}, rank ${rank} de ${node.maxRank}${state === 'available' ? ', disponível' : state === 'locked' ? ', bloqueada' : ''}`;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={label}
      className="group absolute flex w-28 -translate-x-1/2 -translate-y-[38%] flex-col items-center gap-1 focus:outline-none"
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      <span
        className={`relative grid h-[60px] w-[68px] place-items-center transition ${state === 'available' ? 'animate-pulse' : ''} ${selected ? 'scale-110' : 'group-hover:scale-105'}`}
        style={{ clipPath: HEX_CLIP, background: selected ? '#ffffff' : ring }}
      >
        <span
          className="absolute inset-[3px] grid place-items-center"
          style={{
            clipPath: HEX_CLIP,
            background: state === 'learned'
              ? `linear-gradient(${color}33, ${color}33), var(--skill-fundo, #0b1220)`
              : 'var(--skill-fundo, #0b1220)',
            color: state === 'learned' ? color : state === 'available' ? '#fcd34d' : 'var(--skill-apagado, #94a3b8)',
          }}
        >
          {state === 'locked' && rank === 0 ? (
            <Lock className="h-5 w-5 text-slate-500" />
          ) : (
            <Icon className="h-6 w-6" />
          )}
        </span>
      </span>
      <span className="flex flex-col items-center gap-1 rounded bg-panel px-1.5 py-0.5">
        <span className={`text-center text-[11px] font-semibold leading-tight ${state === 'locked' ? 'text-slate-500' : 'text-slate-100'} group-focus-visible:underline`}>
          {node.name}
        </span>
        <RankPips rank={rank} max={node.maxRank} color={color} />
      </span>
    </button>
  );
}

function RankPips({ rank, max, color }: { rank: number; max: number; color: string }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className="h-1.5 w-3 rounded-full" style={{ background: i < rank ? color : 'var(--skill-pip, #1e293b)' }} />
      ))}
    </span>
  );
}

function SkillDetails({ node, character, level, canLearn, isGM, color, message, onLearn }: {
  node: SkillNode; character: Character; level: number; canLearn: boolean; isGM: boolean; color: string; message: string | null; onLearn: () => void;
}) {
  const Icon = ICONS[node.icon];
  const rank = rankOf(character, node.id);
  const check = checkSkill(character, node.id, level);
  const maxed = rank >= node.maxRank;
  const prereqs = node.prerequisites.map((id) => skillById(id)!);
  const points = availableSkillPoints(character, level);

  const requirements = [
    { ok: level >= node.requiredLevel, text: `Nível ${node.requiredLevel}` },
    ...prereqs.map((p) => ({ ok: rankOf(character, p.id) > 0, text: p.name })),
    { ok: maxed || points >= node.pointCost, text: `${node.pointCost} ${node.pointCost === 1 ? 'ponto' : 'pontos'} por rank` },
  ];

  return (
    <Panel title="Detalhes da skill">
      <div className="flex items-start gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-black/40" style={{ color }}><Icon className="h-6 w-6" /></span>
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold text-white">{node.name}</h3>
          <p className="text-xs text-slate-400">{CATEGORY[node.category]} · rank {rank}/{node.maxRank}{node.tier === 3 ? ' · Supremo' : ''}</p>
        </div>
      </div>

      <p className="mt-3 text-sm text-slate-200">{node.description}</p>

      <dl className="mt-4 space-y-2 text-sm">
        <div><dt className="text-[11px] uppercase tracking-wider text-slate-500">Na TI</dt><dd className="text-slate-300">{node.realWorldCompetency}</dd></div>
        <div><dt className="text-[11px] uppercase tracking-wider text-slate-500">No jogo</dt><dd className="text-slate-300">+{ATTRIBUTE_BONUS_PER_RANK} {ATTRIBUTE_LABELS[node.attribute]} por rank</dd></div>
        <div><dt className="text-[11px] uppercase tracking-wider text-slate-500">Em combate (Fase 3)</dt><dd className="text-slate-300">{node.combatEffect}</dd></div>
      </dl>

      <h4 className="mt-4 text-[11px] uppercase tracking-wider text-slate-500">Requisitos</h4>
      <ul className="mt-1 space-y-1 text-sm">
        {requirements.map((r) => (
          <li key={r.text} className={`flex items-center gap-2 ${r.ok ? 'text-slate-300' : 'text-slate-500'}`}>
            {r.ok ? <Check className="h-4 w-4 text-neon-green" /> : <X className="h-4 w-4 text-neon-red" />}
            {r.text}
          </li>
        ))}
      </ul>

      <div className="mt-5 space-y-2">
        {canLearn ? (
          <>
            <button type="button" className="btn-amber w-full" disabled={!check.ok} onClick={onLearn}>
              {maxed ? 'Rank máximo' : rank === 0 ? 'Aprender skill' : `Subir para o rank ${rank + 1}`}
            </button>
            {!check.ok && !maxed && <p className="text-xs text-slate-400">{check.blockers.map(describeBlocker).join(' ')}</p>}
          </>
        ) : (
          <p className="text-xs text-slate-400">Só {character.employeeDisplayName} aprende skills nesta árvore.</p>
        )}
        {message && <p role="status" className="rounded-md border border-neon-amber/40 bg-neon-amber/10 px-3 py-2 text-sm text-neon-amber">{message}</p>}
        {isGM && <GmResetSkills characterId={character.id} />}
      </div>
    </Panel>
  );
}

function GmResetSkills({ characterId }: { characterId: string }) {
  const reset = useGame((s) => s.resetSkills);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      className="btn-ghost w-full text-xs"
      onClick={() => {
        if (!armed) return setArmed(true);
        reset(characterId);
        setArmed(false);
      }}
    >
      <RotateCcw className="h-3.5 w-3.5" /> {armed ? 'Clique de novo para zerar a árvore' : 'Zerar árvore (Game Master)'}
    </button>
  );
}
