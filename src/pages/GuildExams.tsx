import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { Panel } from '../components/ui';
import { TIER_LABEL, TRACKS, TRACK_IDS, fmtMs, isCorrect, telemetrySummary, type Exam, type Question, type Tier, type TrackId } from '../domain/quiz';
import { allExams, useGame } from '../store/gameStore';

const RISK_STYLE = { ok: 'border-neon-green/40 text-neon-green', atencao: 'border-neon-amber/50 text-neon-amber', alto: 'border-neon-red/60 text-neon-red' } as const;
const RISK_LABEL = { ok: 'Sem sinais', atencao: 'Atenção', alto: 'Verificar com a pessoa' } as const;

/** Fila de provas para validar, com respostas e resumo de atenção. */
export function ExamReviewQueue() {
  const attempts = useGame((s) => s.examAttempts);
  const customExams = useGame((s) => s.customExams);
  const characters = useGame((s) => s.characters);
  const reviewExam = useGame((s) => s.reviewExam);
  const exams = useMemo(() => allExams(customExams), [customExams]);
  const pending = attempts.filter((a) => a.status === 'PENDING');
  const done = attempts.filter((a) => a.status !== 'PENDING').slice(-10).reverse();
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div className="space-y-4">
      <Panel title="Provas para validar">
        <p className="mb-3 text-sm text-slate-400">
          O resumo de atenção é um <b className="text-slate-200">indício, não uma prova</b>: o jogo não vê celular nem outro computador. Use-o para conversar com a pessoa antes de decidir.
        </p>
        {pending.length === 0 && <p className="text-sm text-slate-500">Nenhuma prova aguardando validação.</p>}
        <ul className="space-y-4">
          {pending.map((a) => {
            const e = exams.find((x) => x.id === a.examId);
            const c = characters.find((x) => x.id === a.characterId);
            if (!e) return null;
            const sum = telemetrySummary(a.telemetry);
            return (
              <li key={a.id} className="rounded-lg border border-line bg-panel-2 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold text-slate-100">{c?.employeeDisplayName ?? a.characterId} · {e.title}</p>
                  <p className="text-xs" style={{ color: TRACKS[e.track].color }}>{TRACKS[e.track].name} · {TIER_LABEL[e.tier]}</p>
                </div>
                <p className="text-sm text-slate-400">Nota nas objetivas: <b className="text-slate-200">{Math.round(a.autoScore * 100)}%</b> · enviada {new Date(a.at).toLocaleString('pt-BR')}</p>
                <div className={`mt-2 flex items-start gap-2 rounded border px-3 py-2 text-sm ${RISK_STYLE[sum.risk]}`} aria-label="Resumo de atenção">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span><b>{RISK_LABEL[sum.risk]}:</b> {sum.text}</span>
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-neon-cyan">Ver respostas e tempo por questão</summary>
                  <ol className="mt-2 space-y-2 text-sm">
                    {e.questions.map((q, i) => {
                      const ans = a.answers[i];
                      const ok = isCorrect(q, ans ?? null);
                      const pastes = a.telemetry.pastes.filter((p) => p.q === i);
                      return (
                        <li key={i} className="rounded border border-line p-2">
                          <p className="text-slate-200">{i + 1}. {q.text}</p>
                          <p className={ok === null ? 'text-slate-300' : ok ? 'text-neon-green' : 'text-neon-red'}>
                            Resposta: {q.kind === 'choice' ? (typeof ans === 'number' ? q.options[ans] : '—') : <span className="whitespace-pre-wrap font-mono">{String(ans ?? '—')}</span>}
                            {ok === false && q.kind === 'choice' && <span className="text-slate-400"> (certa: {q.options[q.answer]})</span>}
                            {ok === null && <span className="text-slate-400"> (prática: corrigir)</span>}
                          </p>
                          <p className="text-xs text-slate-500">
                            Tempo: {fmtMs(a.telemetry.perQuestionMs[i] ?? 0)}{pastes.length ? ` · colou ${pastes.length}× (${pastes.reduce((n, p) => n + p.chars, 0)} caracteres)` : ''}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                </details>
                <textarea
                  value={notes[a.id] ?? ''}
                  onChange={(ev) => setNotes((n) => ({ ...n, [a.id]: ev.target.value }))}
                  placeholder="Comentário para a pessoa (opcional)"
                  aria-label="Comentário da validação"
                  rows={2}
                  className="mt-2 w-full rounded border border-line bg-panel px-2 py-1 text-sm text-slate-100"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button onClick={() => reviewExam(a.id, 'APPROVED', notes[a.id])} className="flex items-center gap-1 rounded bg-neon-green px-3 py-1.5 text-sm font-bold text-black"><Check className="h-4 w-4" /> Aprovar</button>
                  <button onClick={() => reviewExam(a.id, 'RETRY', notes[a.id])} className="flex items-center gap-1 rounded border border-neon-amber px-3 py-1.5 text-sm text-neon-amber"><RotateCcw className="h-4 w-4" /> Pedir para refazer</button>
                  <button onClick={() => reviewExam(a.id, 'REJECTED', notes[a.id])} className="flex items-center gap-1 rounded border border-neon-red px-3 py-1.5 text-sm text-neon-red"><X className="h-4 w-4" /> Reprovar</button>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
      {done.length > 0 && (
        <Panel title="Últimas validações">
          <ul className="divide-y divide-line text-sm">
            {done.map((a) => {
              const e = exams.find((x) => x.id === a.examId);
              const c = characters.find((x) => x.id === a.characterId);
              return (
                <li key={a.id} className="flex justify-between gap-2 py-2">
                  <span className="text-slate-300">{c?.employeeDisplayName} · {e?.title}</span>
                  <span className={a.status === 'APPROVED' ? 'text-neon-green' : a.status === 'RETRY' ? 'text-neon-amber' : 'text-neon-red'}>
                    {a.status === 'APPROVED' ? 'Aprovada' : a.status === 'RETRY' ? 'Refazer' : 'Reprovada'}
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </div>
  );
}

type DraftQ = { kind: Question['kind']; text: string; options: string[]; answer: number; accept: string; hint: string };
const emptyQ = (): DraftQ => ({ kind: 'choice', text: '', options: ['', '', '', ''], answer: 0, accept: '', hint: '' });

/** Banco de provas: lista e criação de provas novas (inclusive níveis Mestre e Grão-Mestre). */
export function ExamBank() {
  const customExams = useGame((s) => s.customExams);
  const addExam = useGame((s) => s.addExam);
  const exams = useMemo(() => allExams(customExams), [customExams]);
  const [track, setTrack] = useState<TrackId>('sql');
  const [tier, setTier] = useState<Tier>(4);
  const [title, setTitle] = useState('');
  const [study, setStudy] = useState('');
  const [blockPaste, setBlockPaste] = useState(true);
  const [qs, setQs] = useState<DraftQ[]>([emptyQ()]);
  const [msg, setMsg] = useState<string | null>(null);

  const toQuestion = (d: DraftQ): Question | null => {
    if (!d.text.trim()) return null;
    if (d.kind === 'choice') {
      const options = d.options.map((o) => o.trim()).filter(Boolean);
      return options.length >= 2 && d.answer < options.length ? { kind: 'choice', text: d.text.trim(), options, answer: d.answer } : null;
    }
    if (d.kind === 'short') {
      const accept = d.accept.split(',').map((x) => x.trim()).filter(Boolean);
      return accept.length ? { kind: 'short', text: d.text.trim(), accept } : null;
    }
    return { kind: 'practical', text: d.text.trim(), hint: d.hint.trim() || undefined };
  };

  const save = () => {
    const questions = qs.map(toQuestion);
    if (questions.some((q) => !q)) {
      setMsg('Revise as questões: texto obrigatório; múltipla escolha precisa de 2+ alternativas; resposta curta precisa das respostas aceitas.');
      return;
    }
    const e = addExam({ track, tier, title, study, blockPaste, questions: questions as Question[] });
    if (e) {
      setMsg(`Prova "${e.title}" criada.`);
      setTitle('');
      setStudy('');
      setQs([emptyQ()]);
    } else setMsg('Informe o título e pelo menos uma questão.');
  };

  const upd = (i: number, patch: Partial<DraftQ>) => setQs((l) => l.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  return (
    <div className="space-y-4">
      <Panel title="Provas por trilha">
        <div className="grid gap-3 md:grid-cols-2">
          {TRACK_IDS.map((t) => (
            <div key={t} className="rounded border border-line p-3">
              <p className="font-semibold" style={{ color: TRACKS[t].color }}>{TRACKS[t].name}</p>
              <ul className="mt-1 text-sm text-slate-300">
                {exams.filter((e) => e.track === t).sort((a, b) => a.tier - b.tier).map((e: Exam) => (
                  <li key={e.id}>{TIER_LABEL[e.tier]} · {e.title} <span className="text-xs text-slate-500">({e.questions.length} questões{e.blockPaste ? ', colar bloqueado' : ''}{e.custom ? ', criada pelo Mestre' : ''})</span></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Criar prova">
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-sm text-slate-300">Trilha
            <select value={track} onChange={(e) => setTrack(e.target.value as TrackId)} className="mt-1 w-full rounded border border-line bg-panel-2 px-2 py-1 text-slate-100">
              {TRACK_IDS.map((t) => <option key={t} value={t}>{TRACKS[t].name}</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-300">Nível da insígnia
            <select value={tier} onChange={(e) => setTier(Number(e.target.value) as Tier)} className="mt-1 w-full rounded border border-line bg-panel-2 px-2 py-1 text-slate-100">
              {([1, 2, 3, 4, 5] as Tier[]).map((n) => <option key={n} value={n}>{n} · {TIER_LABEL[n]}</option>)}
            </select>
          </label>
          <label className="flex items-end gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={blockPaste} onChange={(e) => setBlockPaste(e.target.checked)} /> Bloquear colar
          </label>
        </div>
        <label className="mt-3 block text-sm text-slate-300">Título
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded border border-line bg-panel-2 px-2 py-1 text-slate-100" />
        </label>
        <label className="mt-3 block text-sm text-slate-300">Material de estudo
          <textarea value={study} onChange={(e) => setStudy(e.target.value)} rows={3} className="mt-1 w-full rounded border border-line bg-panel-2 px-2 py-1 text-slate-100" />
        </label>
        <ol className="mt-3 space-y-3">
          {qs.map((q, i) => (
            <li key={i} className="rounded border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <select value={q.kind} onChange={(e) => upd(i, { kind: e.target.value as DraftQ['kind'] })} aria-label={`Tipo da questão ${i + 1}`} className="rounded border border-line bg-panel-2 px-2 py-1 text-sm text-slate-100">
                  <option value="choice">Múltipla escolha</option>
                  <option value="short">Resposta curta</option>
                  <option value="practical">Prática (o Mestre corrige)</option>
                </select>
                {qs.length > 1 && <button onClick={() => setQs((l) => l.filter((_, j) => j !== i))} aria-label={`Remover questão ${i + 1}`}><Trash2 className="h-4 w-4 text-slate-400" /></button>}
              </div>
              <input value={q.text} onChange={(e) => upd(i, { text: e.target.value })} placeholder={`Questão ${i + 1}`} aria-label={`Texto da questão ${i + 1}`} className="mt-2 w-full rounded border border-line bg-panel-2 px-2 py-1 text-sm text-slate-100" />
              {q.kind === 'choice' && (
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {q.options.map((o, k) => (
                    <label key={k} className="flex items-center gap-2 text-sm">
                      <input type="radio" name={`ans-${i}`} checked={q.answer === k} onChange={() => upd(i, { answer: k })} aria-label={`Alternativa ${k + 1} é a certa`} />
                      <input value={o} onChange={(e) => upd(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} placeholder={`Alternativa ${String.fromCharCode(65 + k)}`} className="w-full rounded border border-line bg-panel-2 px-2 py-1 text-slate-100" />
                    </label>
                  ))}
                </div>
              )}
              {q.kind === 'short' && <input value={q.accept} onChange={(e) => upd(i, { accept: e.target.value })} placeholder="Respostas aceitas, separadas por vírgula" className="mt-2 w-full rounded border border-line bg-panel-2 px-2 py-1 text-sm text-slate-100" />}
              {q.kind === 'practical' && <input value={q.hint} onChange={(e) => upd(i, { hint: e.target.value })} placeholder="Dica (opcional)" className="mt-2 w-full rounded border border-line bg-panel-2 px-2 py-1 text-sm text-slate-100" />}
            </li>
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button onClick={() => setQs((l) => [...l, emptyQ()])} className="flex items-center gap-1 rounded border border-line px-3 py-1.5 text-sm text-slate-300"><Plus className="h-4 w-4" /> Questão</button>
          <button onClick={save} className="rounded bg-neon-cyan px-4 py-1.5 text-sm font-bold text-black">Salvar prova</button>
          {msg && <p className="text-sm text-neon-green" aria-live="polite">{msg}</p>}
        </div>
      </Panel>
    </div>
  );
}
