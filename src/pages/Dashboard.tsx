import { Link } from 'react-router-dom';
import { CalendarClock, Crown, Hourglass, MapPin, Shield, Sparkles } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { useActiveCharacter, useCharacterProgress } from '../store/selectors';
import { CLASSES } from '../domain/classes';
import { levelProgress, totalXp } from '../domain/progression';
import type { Quest } from '../domain/types';
import { Avatar, ClassBadge, LevelBadge, Panel, QuestStatusChip, XpBar, classColor } from '../components/ui';

const OPEN = new Set(['AVAILABLE', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_VALIDATION']);

function fmtDue(iso?: string) {
  if (!iso) return 'Sem prazo';
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function QuestRow({ q, showAssignees }: { q: Quest; showAssignees?: boolean }) {
  const characters = useGame((s) => s.characters);
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-100">{q.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
          <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{q.region}</span>
          <span className="flex items-center gap-1"><CalendarClock className="h-3 w-3" />{fmtDue(q.dueAt)}</span>
          {showAssignees && <span>{q.assignedCharacterIds.map((id) => characters.find((c) => c.id === id)?.employeeDisplayName ?? id).join(', ')}</span>}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="font-mono text-xs text-neon-amber">+{q.xpReward} XP</span>
        <QuestStatusChip status={q.status} />
      </div>
    </li>
  );
}

export default function Dashboard() {
  const role = useGame((s) => s.session.role);
  const active = useActiveCharacter();
  if (role === 'GAME_MASTER') return <GmDashboard />;
  if (!active) return <Welcome />;
  return <PlayerDashboard />;
}

function Welcome() {
  return (
    <div className="hud-panel mx-auto max-w-2xl p-10 text-center">
      <Shield className="mx-auto h-14 w-14 text-neon-cyan" />
      <h1 className="mt-4 font-display text-3xl font-extrabold text-white">TI <span className="text-neon-cyan">QUEST</span></h1>
      <p className="mt-2 text-slate-400">Jornada da equipe de Tecnologia &amp; Inovação do Grupo Ramos.</p>
      <Link to="/characters" className="btn-primary mt-6">Escolher personagem</Link>
    </div>
  );
}

function PlayerDashboard() {
  const c = useActiveCharacter()!;
  const progress = useCharacterProgress(c.id);
  const quests = useGame((s) => s.quests).filter((q) => q.assignedCharacterIds.includes(c.id));
  const open = quests.filter((q) => OPEN.has(q.status));
  const done = quests.filter((q) => q.status === 'APPROVED');
  const cls = CLASSES[c.classId];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Panel>
          <div className="flex items-center gap-4">
            <Avatar avatarId={c.avatarId} size={84} ring={cls.color} />
            <div className="min-w-0 flex-1">
              <p className="text-xs uppercase tracking-widest text-slate-500">Bem-vindo à Central GR</p>
              <h1 className={`truncate font-display text-2xl font-extrabold ${classColor.text[cls.color]}`}>{c.employeeDisplayName}</h1>
              <ClassBadge classId={c.classId} />
            </div>
            <LevelBadge level={progress.level} />
          </div>
          <div className="mt-5"><XpBar progress={progress} /></div>
          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <Stat label="Abertas" value={open.length} />
            <Stat label="Aprovadas" value={done.length} />
            <Stat label="Pontos de skill" value={c.skillPoints} />
          </div>
          <Link to={`/character/${c.id}`} className="btn-ghost mt-5 w-full">Ver perfil completo</Link>
        </Panel>

        <Panel title="Missões ativas" action={<Link to="/missions" className="text-xs text-neon-cyan hover:underline">Todas →</Link>}>
          {open.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhuma missão aberta. O Game Master distribui missões na revisão semanal.</p>
          ) : (
            <ul className="divide-y divide-line">{open.map((q) => <QuestRow key={q.id} q={q} />)}</ul>
          )}
        </Panel>
      </div>

      <Panel title="Evento da temporada">
        <div className="flex flex-wrap items-center gap-4">
          <Sparkles className="h-8 w-8 text-neon-purple" />
          <div className="flex-1">
            <p className="font-semibold text-white">Temporada piloto · 4 semanas</p>
            <p className="text-sm text-slate-400">Boss em destaque: <span className="text-neon-red">API 503 na integração de rastreamento</span>. Batalhas PvE chegam na Fase 3.</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}

function GmDashboard() {
  const characters = useGame((s) => s.characters);
  const quests = useGame((s) => s.quests);
  const ledger = useGame((s) => s.ledger);
  const awaiting = quests.filter((q) => q.status === 'AWAITING_VALIDATION');
  const open = quests.filter((q) => OPEN.has(q.status));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Crown className="h-7 w-7 text-neon-amber" />
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Painel da Guilda</h1>
          <p className="text-sm text-slate-400">Visão do Game Master · Tecnologia &amp; Inovação</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Panel><Stat label="Jogadores ativos" value={characters.filter((c) => c.isActive).length} /></Panel>
        <Panel><Stat label="Missões abertas" value={open.length} /></Panel>
        <Panel><Stat label="Aguardando validação" value={awaiting.length} accent /></Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Party">
          <ul className="space-y-4">
            {characters.map((c) => {
              const p = levelProgress(totalXp(ledger, c.id));
              return (
                <li key={c.id}>
                  <Link to={`/character/${c.id}`} className="flex items-center gap-3 rounded-lg p-1 hover:bg-white/5">
                    <Avatar avatarId={c.avatarId} size={44} ring={CLASSES[c.classId].color} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-semibold text-slate-100">{c.employeeDisplayName}</p>
                        <span className="font-display text-xs text-neon-amber">Nv {p.level}</span>
                      </div>
                      <XpBar progress={p} showNumbers={false} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Fila de validação" action={<Hourglass className="h-4 w-4 text-neon-amber" />}>
          {awaiting.length === 0 ? (
            <p className="text-sm text-slate-500">Nada pendente.</p>
          ) : (
            <ul className="divide-y divide-line">{awaiting.map((q) => <QuestRow key={q.id} q={q} showAssignees />)}</ul>
          )}
          <p className="mt-3 text-[11px] text-slate-500">Aprovação/rejeição com justificativa: Fase 2 (Console GM).</p>
        </Panel>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div>
      <p className={`font-display text-2xl font-extrabold ${accent ? 'text-neon-amber' : 'text-white'}`}>{value}</p>
      <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
    </div>
  );
}
