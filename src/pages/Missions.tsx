import { useMemo, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CalendarClock, Crown, ListChecks, ScrollText } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { filterQuests, groupByWeek, isOverdue, questCounts, weekStartOf, type QuestView } from '../domain/missions';
import type { Quest, QuestType, WeeklyChecklist } from '../domain/types';
import { Panel, QuestStatusChip } from '../components/ui';
import { PdiStatusChip, QUEST_TYPE_LABEL, QuestDetail, formatDue, useActorName } from '../components/quests';
import { milestoneStatus, milestoneTitle, milestonesOf, pdiPlanOf, questsOfMilestone } from '../domain/pdi';
import { ChecklistCard } from '../components/WeeklyChecklistPanel';
import { visibleChecklists } from '../domain/checklist';
import { isTicketQuest } from '../domain/tickets';

const DAY_MS = 24 * 60 * 60 * 1000;

function weekLabel(weekStart: string | null, current: string) {
  if (!weekStart) return 'Sem prazo';
  const start = new Date(`${weekStart}T12:00:00Z`);
  const end = new Date(start.getTime() + 6 * DAY_MS);
  const fmt = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit' });
  const range = `${fmt(start)} a ${fmt(end)}`;
  if (weekStart === current) return `Esta semana · ${range}`;
  const diff = Math.round((start.getTime() - new Date(`${current}T12:00:00Z`).getTime()) / (7 * DAY_MS));
  if (diff === -1) return `Semana passada · ${range}`;
  if (diff === 1) return `Próxima semana · ${range}`;
  return `Semana de ${range}`;
}

export default function Missions() {
  const session = useGame((s) => s.session);
  const allQuests = useGame((s) => s.quests);
  const characters = useGame((s) => s.characters);
  const checklists = useGame((s) => s.checklists);
  const name = useActorName();
  const isGM = session.role === 'GAME_MASTER';

  const [view, setView] = useState<QuestView>(isGM ? 'awaiting' : 'open');
  const [type, setType] = useState<QuestType | 'ALL'>('ALL');
  const [who, setWho] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const now = Date.now();

  // Jogador vê só as próprias missões; o GM vê a guilda inteira.
  const mine = useMemo(
    () => (isGM ? allQuests : allQuests.filter((q) => !!session.characterId && q.assignedCharacterIds.includes(session.characterId))),
    [allQuests, isGM, session.characterId],
  );
  const counts = questCounts(isGM && who !== 'ALL' ? filterQuests(mine, { view: 'all', characterId: who }) : mine, now);
  const visible = filterQuests(mine, { view, type, characterId: isGM ? who : 'ALL' });
  const groups = groupByWeek(visible);
  // A missão escolhida continua aberta mesmo se sair do filtro (ex.: acabou de ser aprovada).
  const selected = mine.find((q) => q.id === selectedId) ?? visible[0] ?? null;

  if (!isGM && !session.characterId) return <Navigate to="/characters" replace />;

  const VIEWS: Array<{ id: QuestView; label: string; count?: number }> = [
    { id: 'open', label: isGM ? 'Com os jogadores' : 'Na sua vez', count: counts.open },
    { id: 'awaiting', label: 'Aguardando validação', count: counts.awaiting },
    { id: 'closed', label: 'Encerradas', count: counts.closed },
    { id: 'all', label: 'Todas' },
  ];

  const pick = (q: Quest) => {
    setSelectedId(q.id);
    if (window.matchMedia?.('(max-width: 1023px)').matches) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <ListChecks className="h-7 w-7 text-neon-cyan" />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-white">{isGM ? 'Missões da guilda' : 'Minhas missões'}</h1>
            <p className="text-sm text-slate-400">
              {isGM ? 'Agenda da equipe e fila de validação.' : 'Inicie, registre o que fez e envie para o Game Master validar. O XP só entra depois da validação.'}
            </p>
          </div>
        </div>
        {isGM && (
          <Link to="/gm" className="btn-amber"><Crown className="h-4 w-4" /> Console GM</Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={isGM ? 'Com os jogadores' : 'Na sua vez'} value={counts.open} />
        <Stat label="Aguardando validação" value={counts.awaiting} tone="amber" />
        <Stat label="Encerradas" value={counts.closed} />
        <Stat label="Atrasadas" value={counts.overdue} tone={counts.overdue > 0 ? 'red' : undefined} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-black/20 p-1" role="group" aria-label="Situação">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              aria-pressed={view === v.id}
              onClick={() => setView(v.id)}
              className={`rounded-md px-3 py-1.5 text-sm transition ${view === v.id ? 'bg-neon-cyan/15 text-neon-cyan' : 'text-slate-400 hover:text-white'}`}
            >
              {v.label}{v.count !== undefined && <span className="ml-1.5 font-mono text-xs opacity-70">{v.count}</span>}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-400">
          Tipo
          <select className="input w-auto py-1.5" value={type} onChange={(e) => setType(e.target.value as QuestType | 'ALL')}>
            <option value="ALL">Todos</option>
            {(Object.keys(QUEST_TYPE_LABEL) as QuestType[]).map((t) => <option key={t} value={t}>{QUEST_TYPE_LABEL[t]}</option>)}
          </select>
        </label>
        {isGM && (
          <label className="flex items-center gap-2 text-sm text-slate-400">
            Jogador
            <select className="input w-auto py-1.5" value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="ALL">Todos</option>
              {characters.map((c) => <option key={c.id} value={c.id}>{c.employeeDisplayName}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-5">
          {groups.length === 0 && (
            <Panel>
              <p className="flex items-center gap-2 text-sm text-slate-400">
                <ScrollText className="h-4 w-4" />
                {view === 'open' && !isGM ? 'Nenhuma missão esperando por você. Bom trabalho!' : 'Nenhuma missão neste filtro.'}
              </p>
            </Panel>
          )}
          {groups.map((g) => (
            <section key={g.weekStart ?? 'none'} aria-label={weekLabel(g.weekStart, weekStartOf(now))}>
              <h2 className="hud-title mb-2 flex items-center gap-2"><CalendarClock className="h-3.5 w-3.5" /> {weekLabel(g.weekStart, weekStartOf(now))}</h2>
              <ul className="space-y-2">
                {g.quests.map((q) => {
                  const active = selected?.id === q.id;
                  const late = isOverdue(q, now);
                  return (
                    <li key={q.id}>
                      <button
                        onClick={() => pick(q)}
                        aria-current={active ? 'true' : undefined}
                        className={`w-full rounded-lg border p-3 text-left transition ${active ? 'border-neon-cyan/60 bg-neon-cyan/5' : 'border-line bg-panel/60 hover:border-slate-500'}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 font-medium text-slate-100">{q.title}</p>
                          <span className="shrink-0 font-mono text-xs text-neon-amber">+{q.xpReward}</span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                          <QuestStatusChip status={q.status} />
                          <span>{QUEST_TYPE_LABEL[q.type]}</span>
                          {isTicketQuest(q) && <span className="font-semibold text-sky-300">Chamado GRTI{q.points !== undefined ? ` · ${q.points} pts` : ''}</span>}
                          {q.linkedPdiMilestoneId && <span className="font-semibold text-gilt">PDI</span>}
                          <span className={late ? 'font-semibold text-neon-red' : ''}>{late ? 'Atrasada · ' : ''}{formatDue(q.dueAt)}</span>
                          {isGM && <span>{q.assignedCharacterIds.map(name).join(', ')}</span>}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <div ref={detailRef} className="scroll-mt-4 lg:sticky lg:top-6">
          <Panel>
            {selected ? <QuestDetail key={selected.id} quest={selected} /> : <p className="text-sm text-slate-500">Escolha uma missão para ver os detalhes.</p>}
          </Panel>
        </div>
      </div>

      {!isGM && session.characterId && <MyPdi characterId={session.characterId} quests={mine} onPick={pick} />}

      {!isGM && session.characterId && <MyChecklists checklists={visibleChecklists(checklists, { role: 'PLAYER', characterId: session.characterId })} />}
    </div>
  );
}

/** Trilha do PDI: cada marco anda pelas missões ligadas a ele. */
function MyPdi({ characterId, quests, onPick }: { characterId: string; quests: Quest[]; onPick: (q: Quest) => void }) {
  const milestones = milestonesOf(characterId);
  const plan = pdiPlanOf(characterId);
  if (milestones.length === 0) return null;
  return (
    <Panel
      title={plan ? `Meu PDI · ${plan.cycle}` : 'Meu PDI · 30 / 60 / 90 dias'}
      action={<span className="text-[11px] text-slate-500">{plan ? 'Combinado com o gestor' : 'Rascunho validado com o Game Master'}</span>}
    >
      {plan && (
        <div className="mb-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-sky-400/40 bg-sky-400/5 p-3 md:col-span-1">
            <p className="text-[11px] uppercase tracking-wide text-sky-300">Meta do ciclo</p>
            <p className="mt-1 font-semibold text-white">{plan.goal}</p>
          </div>
          <div className="rounded-lg border border-line bg-black/20 p-3">
            <p className="text-[11px] uppercase tracking-wide text-sky-300">Manter</p>
            <ul className="mt-1 space-y-0.5 text-sm text-slate-300">{plan.keep.map((k) => <li key={k}>✓ {k}</li>)}</ul>
          </div>
          <div className="rounded-lg border border-line bg-black/20 p-3">
            <p className="text-[11px] uppercase tracking-wide text-gilt">Evoluir</p>
            <ul className="mt-1 space-y-0.5 text-sm text-slate-300">{plan.evolve.map((k) => <li key={k}>↑ {k}</li>)}</ul>
          </div>
        </div>
      )}
      <ol className="grid gap-4 md:grid-cols-3">
        {milestones.map((m) => {
          const linked = questsOfMilestone(m.id, quests);
          return (
            <li key={m.id} className="rounded-lg border border-line bg-black/20 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-gilt">{milestoneTitle(m)}</p>
                <PdiStatusChip status={milestoneStatus(m, quests)} />
              </div>
              <p className="mt-1 text-sm text-slate-300">{m.goal}</p>
              {m.signal && <p className="mt-2 rounded border border-sky-400/30 px-2 py-1 text-xs text-sky-200"><span className="uppercase tracking-wide text-sky-400">Sinal de avanço · </span>{m.signal}</p>}
              {linked.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">Nenhuma missão ligada ainda. O Game Master cria ao combinar o marco.</p>
              ) : (
                <ul className="mt-2 space-y-1">
                  {linked.map((q) => (
                    <li key={q.id}>
                      <button onClick={() => onPick(q)} className="flex w-full items-center justify-between gap-2 rounded px-1 py-0.5 text-left text-xs text-slate-300 hover:bg-white/5 hover:text-white">
                        <span className="min-w-0 truncate">{q.title}</span>
                        <QuestStatusChip status={q.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

/** Checklist semanal validado pelo GM: só a própria pessoa vê. */
function MyChecklists({ checklists }: { checklists: WeeklyChecklist[] }) {
  const list = checklists.slice().sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  return (
    <Panel title="Meu checklist semanal" action={<span className="text-[11px] text-slate-500">Visível só para você e o Game Master</span>}>
      {list.length === 0 ? (
        <p className="text-sm text-slate-500">O Game Master ainda não validou nenhum checklist seu.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {list.map((c) => <ChecklistCard key={c.id} checklist={c} />)}
        </div>
      )}
    </Panel>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'amber' | 'red' }) {
  const color = tone === 'amber' ? 'text-neon-amber' : tone === 'red' ? 'text-neon-red' : 'text-white';
  return (
    <div className="hud-panel px-4 py-3">
      <p className={`font-display text-2xl font-extrabold ${color}`}>{value}</p>
      <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
    </div>
  );
}
