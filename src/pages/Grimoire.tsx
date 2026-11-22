import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { CLASSES } from '../domain/classes';
import { manuscriptDate, publishedPages, toRoman, type GrimoireEntry } from '../domain/grimoire';
import type { Character } from '../domain/types';

/* ───────────── ornamentos (SVG originais) ───────────── */

function Flourish({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 24" className={`mx-auto h-5 w-48 text-ink/60 ${className}`} aria-hidden>
      <path d="M4 12h86M150 12h86" stroke="currentColor" strokeWidth="1" />
      <path d="M90 12c10-10 20-10 30 0s20 10 30 0" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M90 12c10 10 20 10 30 0s20-10 30 0" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="120" cy="12" r="3" fill="currentColor" />
    </svg>
  );
}

function Sigil({ className = '' }: { className?: string }) {
  // Brasão original da guilda: escudo com trilhas de circuito.
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden>
      <defs>
        <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e3a1" />
          <stop offset=".5" stopColor="#c9a24a" />
          <stop offset="1" stopColor="#7d5a1c" />
        </linearGradient>
      </defs>
      <path d="M60 6 108 24v40c0 34-22 58-48 70C34 122 12 98 12 64V24Z" fill="none" stroke="url(#gold)" strokeWidth="4" />
      <path d="M60 20 96 34v30c0 25-16 44-36 54-20-10-36-29-36-54V34Z" fill="none" stroke="url(#gold)" strokeWidth="1.5" />
      <g stroke="url(#gold)" strokeWidth="2.5" fill="none" strokeLinecap="round">
        <path d="M60 40v56M42 56h36M42 56v14h-8M78 56v14h8M60 96l-14 8M60 96l14 8" />
      </g>
      <g fill="url(#gold)">
        <circle cx="60" cy="40" r="4" /><circle cx="34" cy="70" r="3.5" /><circle cx="86" cy="70" r="3.5" />
        <circle cx="46" cy="104" r="3" /><circle cx="74" cy="104" r="3" />
      </g>
    </svg>
  );
}

function WaxSeal({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 80 80" className="h-16 w-16 drop-shadow-[0_3px_3px_rgba(60,10,10,.45)]" aria-hidden>
        <defs>
          <radialGradient id="wax" cx=".38" cy=".32" r=".75">
            <stop offset="0" stopColor="#c0392b" />
            <stop offset=".7" stopColor="#8e1b12" />
            <stop offset="1" stopColor="#5e0f0a" />
          </radialGradient>
        </defs>
        <path d="M40 3c6 0 8 4 13 5s9-1 12 3 1 8 3 12 6 6 6 11-4 7-4 12 3 9 0 13-8 3-11 6-4 8-9 9-7-3-10-3-6 4-11 3-6-6-9-9-9-2-11-6 2-8 1-13-6-7-5-12 5-7 6-11-1-9 3-12 9 0 13-2 6-6 13-6Z" fill="url(#wax)" />
        <circle cx="40" cy="40" r="22" fill="none" stroke="#5e0f0a" strokeWidth="2" opacity=".7" />
        <text x="40" y="47" textAnchor="middle" fontFamily="'Cinzel Decorative', serif" fontSize="20" fontWeight="700" fill="#f3c9a8" opacity=".85">GM</text>
      </svg>
      <span className="mt-1 font-fell text-[11px] italic text-ink/70">{label}</span>
    </div>
  );
}

/* ───────────── páginas ───────────── */

type PageProps = { children: ReactNode; side: 'left' | 'right'; number?: number };

function Page({ children, side, number }: PageProps) {
  return (
    <div className={`parchment ${side === 'left' ? 'page-left' : 'page-right'} flex h-full min-h-[560px] flex-col px-8 pb-6 pt-8 md:px-10`}>
      <div className="flex-1">{children}</div>
      {number !== undefined && <p className="mt-4 text-center font-fell text-sm italic text-ink/60">— {number} —</p>}
    </div>
  );
}

function Frontispiece({ count }: { count: number }) {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <Sigil className="h-28 w-24 opacity-90" />
      <h2 className="mt-6 font-tome text-3xl font-bold leading-tight text-ink">Grimório<br />da Guilda</h2>
      <Flourish className="my-4" />
      <p className="font-fell text-lg italic text-ink/80">Tecnologia &amp; Inovação</p>
      <p className="font-fell text-sm uppercase tracking-[0.3em] text-ink/60">Grupo Ramos</p>
      <p className="mx-auto mt-8 max-w-xs font-fell text-[15px] leading-relaxed text-ink/80">
        Aqui repousam os procedimentos que a guilda aprendeu, testou e selou. Quem os escreve deixa seu nome para os que virão.
      </p>
      <p className="mt-6 font-fell text-xs italic text-ink/50">{count} {count === 1 ? 'capítulo selado' : 'capítulos selados'}</p>
    </div>
  );
}

function TableOfContents({ pages, authors, onGo }: { pages: GrimoireEntry[]; authors: Map<string, Character>; onGo: (spread: number) => void }) {
  return (
    <div>
      <h2 className="text-center font-tome text-2xl font-bold text-ink">Sumário</h2>
      <Flourish className="my-3" />
      {pages.length === 0 ? (
        <p className="mt-8 text-center font-fell italic text-ink/70">Nenhum procedimento foi selado ainda.</p>
      ) : (
        <ol className="mt-4 space-y-3">
          {pages.map((p, i) => (
            <li key={p.id}>
              <button onClick={() => onGo(i + 1)} className="group flex w-full items-baseline gap-2 text-left font-fell text-[15px] text-ink focus:outline-none focus-visible:underline">
                <span className="w-10 shrink-0 font-tome text-sm text-ink/70">{toRoman(i + 1)}.</span>
                <span className="min-w-0">
                  <span className="group-hover:underline">{p.title}</span>
                  <span className="block text-xs italic text-ink/60">por {authors.get(p.authorCharacterId)?.employeeDisplayName ?? '—'}</span>
                </span>
                <span className="mx-1 min-w-[1rem] flex-1 translate-y-[-3px] border-b border-dotted border-ink/40" />
                <span className="shrink-0 text-sm italic text-ink/70">{(i + 1) * 2 + 1}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function ChapterOpening({ entry, chapter }: { entry: GrimoireEntry; chapter: number }) {
  return (
    <div>
      <p className="text-center font-fell text-sm uppercase tracking-[0.35em] text-ink/60">Capítulo {toRoman(chapter)}</p>
      <h2 className="mt-3 text-center font-tome text-[26px] font-bold leading-snug text-ink">{entry.title}</h2>
      <Flourish className="my-4" />
      <p className="text-center font-fell text-sm italic text-ink/70">
        P.O.P. nº {entry.code} · {entry.categoryName} · {entry.versionNumber}ª edição
      </p>
      <p className="mt-6 font-fell text-[17px] leading-relaxed text-ink first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:font-tome first-letter:text-[56px] first-letter:font-bold first-letter:leading-[0.8] first-letter:text-[#7a1f12]">
        {entry.objective}
      </p>
      {entry.steps.some((s) => s.lane) && (
        <p className="mt-6 font-fell text-sm italic text-ink/70">
          Ofícios envolvidos: {[...new Set(entry.steps.map((s) => s.lane))].join(', ')}.
        </p>
      )}
    </div>
  );
}

function ChapterRitual({ entry, author }: { entry: GrimoireEntry; author?: Character }) {
  return (
    <div className="flex h-full flex-col">
      <h3 className="text-center font-tome text-lg font-bold text-ink">O Ritual</h3>
      <ol className="mt-4 space-y-3">
        {entry.steps.map((s, i) => (
          <li key={s.id} className="flex gap-3 font-fell text-[15px] leading-snug text-ink">
            <span className="w-8 shrink-0 text-right font-tome text-sm font-bold text-[#7a1f12]">{toRoman(i + 1)}.</span>
            <span>
              {s.kind === 'decision' ? (
                <><em className="font-semibold">Encruzilhada — {s.title}</em> {s.description}</>
              ) : (
                <><span className="font-semibold">{s.title}.</span> {s.description}</>
              )}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-auto pt-8">
        <Flourish className="mb-4" />
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="font-fell text-xs uppercase tracking-[0.25em] text-ink/60">Escrito por</p>
            <p className="mt-2 font-signature text-[44px] leading-none text-[#1f2a52]" style={{ transform: 'rotate(-3deg)' }} data-testid="grimoire-signature">
              {author?.employeeDisplayName ?? 'Autor desconhecido'}
            </p>
            <div className="mt-1 h-px w-48 bg-ink/40" />
            <p className="mt-1 font-fell text-xs italic text-ink/70">
              {author ? `${author.jobTitle} · ${CLASSES[author.classId].name}` : ''}
            </p>
            <p className="mt-2 font-fell text-xs italic text-ink/60">{manuscriptDate(entry.publishedAt)}</p>
          </div>
          <WaxSeal label={`Selado por ${entry.reviewedBy || 'Game Master'}`} />
        </div>
      </div>
    </div>
  );
}

/* ───────────── livro ───────────── */

export default function Grimoire() {
  const entries = useGame((s) => s.grimoire);
  const characters = useGame((s) => s.characters);
  const pages = useMemo(() => publishedPages(entries), [entries]);
  const authors = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const totalSpreads = pages.length + 1;

  const [open, setOpen] = useState(false);
  const [spread, setSpread] = useState(0);
  const [turn, setTurn] = useState<{ dir: 'next' | 'prev'; to: number } | null>(null);

  const renderSide = (idx: number, side: 'left' | 'right'): ReactNode => {
      const number = idx * 2 + (side === 'left' ? 0 : 1);
      if (idx === 0) {
        return side === 'left' ? (
          <Page side="left"><Frontispiece count={pages.length} /></Page>
        ) : (
          <Page side="right" number={number}><TableOfContents pages={pages} authors={authors} onGo={(i) => go(i)} /></Page>
        );
      }
      const entry = pages[idx - 1]!;
      return side === 'left' ? (
        <Page side="left" number={number}><ChapterOpening entry={entry} chapter={idx} /></Page>
      ) : (
        <Page side="right" number={number}><ChapterRitual entry={entry} author={authors.get(entry.authorCharacterId)} /></Page>
      );
  };

  const go = useCallback(
    (to: number) => {
      if (turn || to === spread || to < 0 || to >= totalSpreads) return;
      setTurn({ dir: to > spread ? 'next' : 'prev', to });
    },
    [turn, spread, totalSpreads],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(spread + 1);
      if (e.key === 'ArrowLeft') go(spread - 1);
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, go, spread]);

  const finishTurn = () => {
    if (!turn) return;
    setSpread(turn.to);
    setTurn(null);
  };

  if (!open) {
    return (
      <div className="flex flex-col items-center py-6">
        <button
          onClick={() => setOpen(true)}
          className="leather group relative flex aspect-[3/4] w-full max-w-sm flex-col items-center justify-center rounded-r-2xl rounded-l-md p-10 text-center transition duration-500 hover:-translate-y-1 focus:outline-none focus-visible:ring-4 focus-visible:ring-gilt/60"
          aria-label="Abrir o Grimório da Guilda"
        >
          <span className="pointer-events-none absolute inset-4 rounded-r-xl rounded-l border-2 border-gilt/60" />
          <span className="pointer-events-none absolute inset-6 rounded-r-lg rounded-l-sm border border-gilt/30" />
          <span className="pointer-events-none absolute left-0 top-0 h-full w-5 rounded-l-md bg-black/30" />
          <Sigil className="h-36 w-32" />
          <span className="gilt-text mt-6 font-tome text-4xl font-bold leading-tight">Grimório<br />da Guilda</span>
          <span className="mt-4 font-fell text-sm uppercase tracking-[0.35em] text-gilt/80">Tecnologia &amp; Inovação</span>
          <span className="mt-10 font-fell text-sm italic text-gilt/70 opacity-0 transition group-hover:opacity-100">Toque para abrir</span>
        </button>
        <p className="mt-6 max-w-md text-center text-sm text-slate-400">
          Cada P.O.P. aprovado no GRTI vira um capítulo, assinado por quem o escreveu e selado pelo Game Master.
        </p>
      </div>
    );
  }

  // Durante a virada: a base já mostra o destino do lado que fica descoberto.
  const baseLeft = turn?.dir === 'prev' ? turn.to : spread;
  const baseRight = turn?.dir === 'next' ? turn.to : spread;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 font-display text-xl font-extrabold text-white">
          <BookOpen className="h-5 w-5 text-gilt" /> Grimório da Guilda
        </h1>
        <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => { setOpen(false); setSpread(0); }}>
          <X className="h-3.5 w-3.5" /> Fechar livro
        </button>
      </div>

      <div className="leather mx-auto max-w-6xl rounded-2xl p-3 md:p-4">
        <div className="relative grid gap-0 md:grid-cols-2 [perspective:2400px]" aria-live="polite">
          <div className="relative">{renderSide(baseLeft, 'left')}</div>
          <div className="relative">{renderSide(baseRight, 'right')}</div>
          <div className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-px -translate-x-1/2 bg-black/30 md:block" />

          {turn && (
            <div
              className={`leaf absolute inset-y-0 hidden w-1/2 md:block ${turn.dir === 'next' ? 'leaf-next left-1/2' : 'leaf-prev left-0'}`}
              onAnimationEnd={finishTurn}
            >
              <div className="leaf-face absolute inset-0">{renderSide(spread, turn.dir === 'next' ? 'right' : 'left')}</div>
              <div className="leaf-face leaf-back absolute inset-0">{renderSide(turn.to, turn.dir === 'next' ? 'left' : 'right')}</div>
            </div>
          )}
          {/* Em telas pequenas não há folha 3D: troca direta. */}
          {turn && <MobileTurnFallback onDone={finishTurn} />}
        </div>
      </div>

      <div className="flex items-center justify-center gap-4">
        <button className="btn-ghost" onClick={() => go(spread - 1)} disabled={spread === 0 || !!turn} aria-label="Página anterior">
          <ChevronLeft className="h-4 w-4" /> Anterior
        </button>
        <span className="font-fell text-sm italic text-slate-400">
          {spread === 0 ? 'Sumário' : `Capítulo ${toRoman(spread)} de ${toRoman(pages.length)}`}
        </span>
        <button className="btn-ghost" onClick={() => go(spread + 1)} disabled={spread >= totalSpreads - 1 || !!turn} aria-label="Próxima página">
          Próxima <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function MobileTurnFallback({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    // Em desktop a animação CSS chama onDone; aqui só garantimos a conclusão no mobile e em jsdom.
    if (window.matchMedia?.('(min-width: 768px)').matches) return;
    const t = setTimeout(onDone, 0);
    return () => clearTimeout(t);
  }, [onDone]);
  return null;
}
