import { useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Save, ShieldCheck } from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  CHECKLIST_CRITERIA,
  checklistTotal,
  describeChecklistError,
  findChecklist,
  normalizeScores,
} from '../domain/checklist';
import { weekStartOf } from '../domain/missions';
import type { ChecklistScore, WeeklyChecklist } from '../domain/types';
import { Panel } from './ui';
import { formatDateTime, useActorName } from './quests';

const DAY_MS = 24 * 60 * 60 * 1000;

function shiftWeek(weekStart: string, weeks: number) {
  return new Date(Date.parse(`${weekStart}T12:00:00Z`) + weeks * 7 * DAY_MS).toISOString().slice(0, 10);
}

export function weekRange(weekStart: string) {
  const start = new Date(`${weekStart}T12:00:00Z`);
  const end = new Date(start.getTime() + 6 * DAY_MS);
  const fmt = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit' });
  return `${fmt(start)} a ${fmt(end)}`;
}

function TotalBadge({ scores }: { scores: ChecklistScore[] }) {
  const t = checklistTotal(scores);
  return (
    <p className="text-right" aria-label={`Total ${t.score} de ${t.max}`}>
      <span className="font-display text-2xl font-extrabold text-white">{t.score}</span>
      <span className="text-slate-500"> / {t.max}</span>
      {t.max !== 100 && t.percent !== null && <span className="block text-[11px] text-slate-500">{t.percent}% dos critérios que se aplicam</span>}
    </p>
  );
}

/** Checklist já registrado, só leitura. */
export function ChecklistCard({ checklist }: { checklist: WeeklyChecklist }) {
  const name = useActorName();
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold text-slate-100">Semana de {weekRange(checklist.weekStart)}</p>
          <p className="text-[11px] text-slate-500">
            {checklist.status === 'VALIDATED' && checklist.validatedAt
              ? `Validado por ${name(checklist.validatedBy ?? '')} em ${formatDateTime(checklist.validatedAt)}`
              : 'Rascunho do Game Master'}
          </p>
        </div>
        <TotalBadge scores={checklist.scores} />
      </div>
      <ul className="divide-y divide-line text-sm">
        {CHECKLIST_CRITERIA.map((c) => {
          const s = checklist.scores.find((x) => x.criterionId === c.id);
          return (
            <li key={c.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="text-slate-200">{c.label}</p>
                {s?.note && <p className="text-xs text-slate-400">{s.note}</p>}
              </div>
              <span className="shrink-0 font-mono text-slate-300">{s && !s.applicable ? 'Não se aplica' : `${s?.score ?? 0}/${c.maxScore}`}</span>
            </li>
          );
        })}
      </ul>
      {checklist.summary && <p className="rounded-md border border-line bg-black/20 p-3 text-sm text-slate-300">{checklist.summary}</p>}
    </div>
  );
}

/** Console GM: escolher pessoa e semana, dar as notas e validar. */
export default function WeeklyChecklistPanel() {
  const characters = useGame((s) => s.characters);
  const checklists = useGame((s) => s.checklists);
  const active = characters.filter((c) => c.isActive);
  const [characterId, setCharacterId] = useState(active[0]?.id ?? '');
  const [weekStart, setWeekStart] = useState(() => weekStartOf(Date.now()));
  const current = weekStartOf(Date.now());
  const existing = findChecklist(checklists, characterId, weekStart);
  const history = checklists.filter((c) => c.characterId === characterId).sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  const person = characters.find((c) => c.id === characterId);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Panel>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Pessoa">
            {active.map((c) => (
              <button
                key={c.id}
                aria-pressed={c.id === characterId}
                onClick={() => setCharacterId(c.id)}
                className={`chip py-1 normal-case ${c.id === characterId ? 'border-neon-amber/60 text-neon-amber' : 'border-line text-slate-400 hover:text-white'}`}
              >
                {c.employeeDisplayName}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button className="btn-ghost px-2" onClick={() => setWeekStart((w) => shiftWeek(w, -1))} aria-label="Semana anterior"><ChevronLeft className="h-4 w-4" /></button>
            <span className="min-w-36 text-center text-sm text-slate-200">{weekStart === current ? 'Esta semana' : weekRange(weekStart)}</span>
            <button className="btn-ghost px-2" onClick={() => setWeekStart((w) => shiftWeek(w, 1))} disabled={weekStart >= current} aria-label="Próxima semana"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>

        {existing?.status === 'VALIDATED' ? (
          <>
            <p className="mb-4 flex items-center gap-1.5 text-xs text-slate-500"><Lock className="h-3.5 w-3.5" /> Validado: fica registrado e não muda mais.</p>
            <ChecklistCard checklist={existing} />
          </>
        ) : (
          <ChecklistForm key={`${characterId}-${weekStart}`} characterId={characterId} weekStart={weekStart} initial={existing} />
        )}
      </Panel>

      <Panel title={`Histórico de ${person?.employeeDisplayName ?? ''}`}>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum checklist registrado ainda.</p>
        ) : (
          <ul className="divide-y divide-line">
            {history.map((c) => {
              const t = checklistTotal(c.scores);
              return (
                <li key={c.id}>
                  <button onClick={() => setWeekStart(c.weekStart)} className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:text-white">
                    <span className="text-slate-300">{weekRange(c.weekStart)}</span>
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-slate-200">{t.score}/{t.max}</span>
                      <span className={`chip ${c.status === 'VALIDATED' ? 'border-neon-green/50 text-neon-green' : 'border-slate-600 text-slate-400'}`}>
                        {c.status === 'VALIDATED' ? 'Validado' : 'Rascunho'}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4 text-[11px] text-slate-500">
          Rubrica de piloto (pesos ainda não aprovados). Não gera XP nem ranking e só a própria pessoa e o GM veem.
        </p>
      </Panel>
    </div>
  );
}

function ChecklistForm({ characterId, weekStart, initial }: { characterId: string; weekStart: string; initial?: WeeklyChecklist }) {
  const save = useGame((s) => s.saveChecklist);
  const validate = useGame((s) => s.validateChecklist);
  const [scores, setScores] = useState(() => normalizeScores(initial?.scores ?? []));
  const [summary, setSummary] = useState(initial?.summary ?? '');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const update = (id: string, patch: Partial<ChecklistScore>) => setScores((list) => list.map((s) => (s.criterionId === id ? { ...s, ...patch } : s)));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const r = validate(characterId, weekStart, scores, summary);
        setFeedback(r.ok ? { ok: true, text: 'Checklist validado.' } : { ok: false, text: describeChecklistError(r.error) });
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">{initial ? `Rascunho salvo em ${formatDateTime(initial.updatedAt)}` : 'Ainda não registrado.'}</p>
        <TotalBadge scores={scores} />
      </div>

      <ul className="space-y-3">
        {CHECKLIST_CRITERIA.map((c) => {
          const s = scores.find((x) => x.criterionId === c.id)!;
          const id = `chk-${c.id}`;
          return (
            <li key={c.id} className={`rounded-md border p-3 ${s.applicable ? 'border-line' : 'border-dashed border-line/70'}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <label htmlFor={id} className="font-medium text-slate-100">{c.label}</label>
                  <p className="text-xs text-slate-500">{c.evidenceHint}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 text-sm text-slate-400">
                    <input
                      id={id}
                      type="number"
                      min={0}
                      max={c.maxScore}
                      step={1}
                      disabled={!s.applicable}
                      value={s.applicable ? s.score : ''}
                      onChange={(e) => update(c.id, { score: e.target.value === '' ? 0 : Number(e.target.value) })}
                      className="input w-16 py-1 text-right disabled:opacity-40"
                    />
                    / {c.maxScore}
                  </span>
                  <label className="flex items-center gap-1.5 text-xs text-slate-400">
                    <input type="checkbox" aria-label={`Não se aplica: ${c.label}`} checked={!s.applicable} onChange={(e) => update(c.id, { applicable: !e.target.checked })} />
                    Não se aplica
                  </label>
                </div>
              </div>
              <input
                aria-label={`Observação: ${c.label}`}
                value={s.note ?? ''}
                onChange={(e) => update(c.id, { note: e.target.value })}
                placeholder={s.applicable ? 'Observação (opcional)' : 'Motivo: férias, ausência autorizada, sem demanda…'}
                className="input mt-2 py-1.5"
              />
            </li>
          );
        })}
      </ul>

      <label className="block text-sm">
        <span className="mb-1 block text-slate-300">Justificativa geral</span>
        <textarea className="input" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Resumo da semana e próximo passo combinado." />
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn-amber"><ShieldCheck className="h-4 w-4" /> Validar checklist</button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            const r = save(characterId, weekStart, scores, summary);
            setFeedback(r.ok ? { ok: true, text: 'Rascunho salvo.' } : { ok: false, text: describeChecklistError(r.error) });
          }}
        >
          <Save className="h-4 w-4" /> Salvar rascunho
        </button>
        {feedback && (
          <p role={feedback.ok ? 'status' : 'alert'} className={`text-sm ${feedback.ok ? 'text-neon-green' : 'text-neon-red'}`}>{feedback.text}</p>
        )}
      </div>
    </form>
  );
}
