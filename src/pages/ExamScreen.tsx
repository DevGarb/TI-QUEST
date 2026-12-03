import { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardList, Eye, ShieldAlert } from 'lucide-react';
import { EMPTY_TELEMETRY, PASS_SCORE, TIER_LABEL, TRACKS, autoScore, type Exam, type Telemetry } from '../domain/quiz';
import { useGame } from '../store/gameStore';
import { SERVER_MODE } from '../server/config';
import { submitExamOnServer } from '../server/sync';

type Phase = 'study' | 'exam' | 'sending' | 'done' | 'failed';

/**
 * Prova de conhecimento. O registro de atenção (colar, copiar, sair da aba) só existe durante a prova,
 * só dentro da página do jogo e só depois do aceite. É um indício para o Mestre, não uma prova.
 */
export default function ExamScreen({ exam, characterId, onClose }: { exam: Exam; characterId: string; onClose: () => void }) {
  const submitExam = useGame((s) => s.submitExam);
  const [phase, setPhase] = useState<Phase>('study');
  const [consent, setConsent] = useState(false);
  const [q, setQ] = useState(0);
  const [answers, setAnswers] = useState<(number | string | null)[]>(() => exam.questions.map(() => null));
  const [score, setScore] = useState(0);
  const tel = useRef<Telemetry>(structuredClone(EMPTY_TELEMETRY));
  const qStart = useRef(0);
  const examStart = useRef(0);
  const leftAt = useRef<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const track = TRACKS[exam.track];

  // Saídas da aba/janela: só durante a prova.
  useEffect(() => {
    if (phase !== 'exam') return;
    const leave = () => {
      if (leftAt.current === null) {
        leftAt.current = performance.now();
        tel.current.leaves += 1;
      }
    };
    const back = () => {
      if (leftAt.current !== null) {
        tel.current.awayMs += performance.now() - leftAt.current;
        leftAt.current = null;
      }
    };
    const vis = () => (document.hidden ? leave() : back());
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('blur', leave);
    window.addEventListener('focus', back);
    return () => {
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('blur', leave);
      window.removeEventListener('focus', back);
    };
  }, [phase]);

  // Colar e copiar dentro da prova.
  useEffect(() => {
    const el = boxRef.current;
    if (phase !== 'exam' || !el) return;
    const paste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData('text') ?? '';
      if (exam.blockPaste) {
        e.preventDefault();
        tel.current.pasteBlocked += 1;
      } else tel.current.pastes.push({ q, chars: text.length });
    };
    const copy = () => {
      tel.current.copies += 1;
    };
    el.addEventListener('paste', paste);
    el.addEventListener('copy', copy);
    return () => {
      el.removeEventListener('paste', paste);
      el.removeEventListener('copy', copy);
    };
  }, [phase, q, exam.blockPaste]);

  const start = () => {
    examStart.current = performance.now();
    qStart.current = examStart.current;
    tel.current = structuredClone(EMPTY_TELEMETRY);
    setPhase('exam');
  };

  const markTime = () => {
    const now = performance.now();
    tel.current.perQuestionMs[q] = (tel.current.perQuestionMs[q] ?? 0) + (now - qStart.current);
    qStart.current = now;
  };

  const go = (to: number) => {
    markTime();
    setQ(to);
  };

  const finish = () => {
    markTime();
    if (leftAt.current !== null) {
      tel.current.awayMs += performance.now() - leftAt.current;
      leftAt.current = null;
    }
    tel.current.totalMs = performance.now() - examStart.current;
    if (SERVER_MODE) {
      // Modo servidor (T82): o jogador não tem o gabarito; a nota vem do servidor.
      setPhase('sending');
      submitExamOnServer(exam.id, answers, tel.current)
        .then((r) => { setScore(r.score); setPhase(r.passed ? 'done' : 'failed'); })
        .catch(() => setPhase('exam'));
      return;
    }
    const sc = autoScore(exam, answers);
    setScore(sc);
    if (sc < PASS_SCORE) {
      setPhase('failed');
      return;
    }
    submitExam(characterId, exam.id, answers, tel.current);
    setPhase('done');
  };

  const cur = exam.questions[q]!;
  const answered = useMemo(() => answers.filter((a) => a !== null && a !== '').length, [answers]);
  const set = (v: number | string) => setAnswers((a) => a.map((x, i) => (i === q ? v : x)));

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/70 p-3 font-fell text-parchment" role="dialog" aria-label={`Prova: ${exam.title}`}>
      <div ref={boxRef} className="hud-frame flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden">
        <header className="flex items-center justify-between gap-2 border-b border-gilt/30 px-5 py-3">
          <div className="min-w-0">
            <p className="font-tome text-xs uppercase tracking-widest" style={{ color: track.color }}>{track.name} · {TIER_LABEL[exam.tier]}</p>
            <p className="truncate font-tome text-lg font-bold">{exam.title}</p>
          </div>
          {phase === 'exam' && <p className="shrink-0 text-sm text-parchment/70">{q + 1}/{exam.questions.length}</p>}
        </header>

        <div className="overflow-y-auto px-5 py-4">
          {phase === 'study' && (
            <div className="space-y-4">
              <section>
                <h3 className="flex items-center gap-2 font-tome text-sm font-bold text-gilt"><ClipboardList className="h-4 w-4" /> Material de estudo</h3>
                <p className="mt-1 text-[17px] leading-relaxed">{exam.study}</p>
                <p className="mt-1 text-xs text-parchment/55">Dica: o Grimório da Biblioteca tem os P.O.P.s da equipe.</p>
              </section>
              <section className="rounded-md border border-[#ffb347]/50 bg-[#ffb347]/10 p-3">
                <h3 className="flex items-center gap-2 font-tome text-sm font-bold text-[#ffd27a]"><ShieldAlert className="h-4 w-4" /> Antes de começar</h3>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                  <li>Durante a prova, o jogo registra <b>quantas vezes você colou ou copiou texto</b> e <b>quantas vezes saiu da aba</b> (e por quanto tempo).</li>
                  <li>Esse resumo vai para o Mestre junto com as respostas. Fora da prova, nada é registrado.</li>
                  {exam.blockPaste && <li>Nesta prova, <b>colar está bloqueado</b> nos campos de resposta.</li>}
                  <li>Nota mínima para enviar: {Math.round(PASS_SCORE * 100)}% nas questões objetivas. O Mestre valida a prova.</li>
                  <li>A insígnia é simbólica, do jogo: não é certificado oficial.</li>
                </ul>
                <label className="mt-2 flex items-start gap-2 text-sm">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
                  Entendi e quero começar a prova.
                </label>
              </section>
            </div>
          )}

          {phase === 'exam' && (
            <div className="space-y-3">
              <p className="text-[18px] leading-relaxed">{cur.text}</p>
              {cur.kind === 'choice' && (
                <div className="space-y-2" role="radiogroup" aria-label="Alternativas">
                  {cur.options.map((o, i) => (
                    <button
                      key={o}
                      role="radio"
                      aria-checked={answers[q] === i}
                      onClick={() => set(i)}
                      className={`block w-full rounded-md border px-3 py-2 text-left transition ${answers[q] === i ? 'border-gilt bg-gilt/15' : 'border-gilt/25 hover:border-gilt/60'}`}
                    >
                      <span className="mr-2 font-tome text-gilt">{String.fromCharCode(65 + i)}</span>{o}
                    </button>
                  ))}
                </div>
              )}
              {cur.kind === 'short' && (
                <input
                  value={(answers[q] as string) ?? ''}
                  onChange={(e) => set(e.target.value)}
                  aria-label="Sua resposta"
                  className="w-full rounded-md border border-gilt/40 bg-black/30 px-3 py-2 text-parchment focus:border-gilt focus:outline-none"
                  autoFocus
                />
              )}
              {cur.kind === 'practical' && (
                <>
                  <textarea
                    value={(answers[q] as string) ?? ''}
                    onChange={(e) => set(e.target.value)}
                    aria-label="Sua resposta (corrigida pelo Mestre)"
                    rows={7}
                    className="w-full rounded-md border border-gilt/40 bg-black/30 px-3 py-2 font-mono text-sm text-parchment focus:border-gilt focus:outline-none"
                    autoFocus
                  />
                  <p className="text-xs text-parchment/55">Questão prática: o Mestre corrige.{cur.hint ? ` Dica: ${cur.hint}.` : ''}</p>
                </>
              )}
              <p className="flex items-center gap-1 text-xs text-parchment/45"><Eye className="h-3.5 w-3.5" /> Registro de atenção ativo durante a prova.</p>
            </div>
          )}

          {phase === 'sending' && <p className="py-6 text-center font-tome text-lg text-gilt" aria-live="polite">Enviando a prova ao Mestre…</p>}
          {phase === 'done' && (
            <div className="py-4 text-center">
              <p className="font-tome text-2xl font-bold text-gilt">Prova enviada!</p>
              <p className="mt-2 text-[17px]">Nota nas objetivas: <b>{Math.round(score * 100)}%</b>. Agora o Mestre valida. Aprovada, você recebe a insígnia {TIER_LABEL[exam.tier]} de {track.name}.</p>
            </div>
          )}
          {phase === 'failed' && (
            <div className="py-4 text-center">
              <p className="font-tome text-2xl font-bold text-[#ff9f6b]">Quase lá</p>
              <p className="mt-2 text-[17px]">Nota nas objetivas: <b>{Math.round(score * 100)}%</b> (mínimo {Math.round(PASS_SCORE * 100)}%). Revise o material e tente de novo; nada foi enviado.</p>
            </div>
          )}
        </div>

        <footer className="flex items-center justify-between gap-2 border-t border-gilt/30 px-5 py-3">
          <button onClick={onClose} className="rounded border border-gilt/50 px-3 py-1 font-tome text-xs text-gilt hover:bg-white/10">
            {phase === 'exam' ? 'Desistir' : 'Fechar'}
          </button>
          {phase === 'study' && (
            <button onClick={start} disabled={!consent} className="rounded border-2 border-gilt bg-gradient-to-b from-[#5a2615] to-[#2c0f07] px-4 py-1.5 font-tome text-sm text-gilt hover:brightness-125 disabled:opacity-40">Começar prova</button>
          )}
          {phase === 'exam' && (
            <div className="flex gap-2">
              <button onClick={() => go(q - 1)} disabled={q === 0} className="rounded border border-gilt/50 px-3 py-1 font-tome text-xs text-gilt disabled:opacity-30">Anterior</button>
              {q < exam.questions.length - 1 ? (
                <button onClick={() => go(q + 1)} className="rounded border border-gilt/60 px-3 py-1 font-tome text-xs text-gilt hover:bg-white/10">Próxima</button>
              ) : (
                <button onClick={finish} disabled={answered < exam.questions.length} className="rounded border-2 border-gilt bg-gradient-to-b from-[#5a2615] to-[#2c0f07] px-4 py-1 font-tome text-sm text-gilt hover:brightness-125 disabled:opacity-40">
                  Enviar ({answered}/{exam.questions.length})
                </button>
              )}
            </div>
          )}
          {phase === 'failed' && (
            <button onClick={() => { setAnswers(exam.questions.map(() => null)); setQ(0); setConsent(false); setPhase('study'); }} className="rounded border border-gilt/60 px-3 py-1 font-tome text-xs text-gilt hover:bg-white/10">Estudar e tentar de novo</button>
          )}
        </footer>
      </div>
    </div>
  );
}
