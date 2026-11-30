import { useState, type ReactNode } from 'react';
import { AlertTriangle, CalendarClock, Check, GraduationCap, Hourglass, MapPin, MessageSquareWarning, Play, Send, Ticket, Users, X } from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  MIN_EVIDENCE_LENGTH,
  MIN_REASON_LENGTH,
  CLOSED,
  describeQuestError,
  isOverdue,
  type QuestError,
  type ReviewDecision,
} from '../domain/missions';
import { GM_USER } from '../domain/seed';
import { isTicketQuest, ticketState, ticketXpValue } from '../domain/tickets';
import { milestoneById, milestoneStatus, milestoneTitle, questsOfMilestone, type PdiStatus } from '../domain/pdi';
import type { Quest, QuestAction, QuestType } from '../domain/types';
import { QuestStatusChip } from './ui';

export const QUEST_TYPE_LABEL: Record<QuestType, string> = {
  DAILY: 'Diária', WEEKLY: 'Semanal', TICKET: 'Chamado', PROJECT: 'Projeto', PDI: 'PDI', GUILD: 'Guilda', BOSS: 'Boss',
};
export const DIFFICULTY_LABEL: Record<Quest['difficulty'], string> = { EASY: 'Fácil', MEDIUM: 'Média', HARD: 'Difícil', BOSS: 'Chefe' };

const ACTION_LABEL: Record<QuestAction, string> = {
  CREATED: 'Missão criada', STARTED: 'Missão iniciada', SUBMITTED: 'Entrega enviada', APPROVED: 'Aprovada',
  CHANGES_REQUESTED: 'Ajustes pedidos', REJECTED: 'Rejeitada', CANCELLED: 'Cancelada',
};

const TZ = 'America/Fortaleza';

export function formatDue(iso?: string) {
  if (!iso) return 'Sem prazo';
  return new Date(iso).toLocaleString('pt-BR', { timeZone: TZ, weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/** Nome para exibir de um personagem ou do GM. */
export function useActorName() {
  const characters = useGame((s) => s.characters);
  return (id: string) =>
    id === GM_USER.id ? GM_USER.displayName : id === 'grti' ? 'GRTI' : characters.find((c) => c.id === id)?.employeeDisplayName ?? id;
}

/** Última justificativa do GM, para mostrar ao jogador o que precisa mudar. */
export function lastGmNote(quest: Quest) {
  const h = quest.history ?? [];
  for (let i = h.length - 1; i >= 0; i--) {
    const e = h[i]!;
    if (e.action === 'CHANGES_REQUESTED' || e.action === 'REJECTED' || e.action === 'CANCELLED') return e;
    if (e.action === 'SUBMITTED') return undefined;
  }
  return undefined;
}

type Feedback = { kind: 'ok' | 'error'; text: string } | null;

function FeedbackLine({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return feedback.kind === 'ok' ? (
    <p role="status" className="flex items-center gap-1.5 text-sm text-neon-green"><Check className="h-4 w-4" /> {feedback.text}</p>
  ) : (
    <p role="alert" className="flex items-center gap-1.5 text-sm text-neon-red"><AlertTriangle className="h-4 w-4" /> {feedback.text}</p>
  );
}

const err = (e: QuestError): Feedback => ({ kind: 'error', text: describeQuestError(e) });

// ── Detalhe ───────────────────────────────────────────────────────────────

export function QuestDetail({ quest }: { quest: Quest }) {
  const session = useGame((s) => s.session);
  const name = useActorName();
  const isGM = session.role === 'GAME_MASTER';
  const isAssigned = !!session.characterId && quest.assignedCharacterIds.includes(session.characterId);
  const overdue = isOverdue(quest, Date.now());
  const note = lastGmNote(quest);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <article className="space-y-5" aria-label={`Missão ${quest.title}`}>
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <QuestStatusChip status={quest.status} />
          <span className="chip border-line text-slate-400">{QUEST_TYPE_LABEL[quest.type]}</span>
          <span className="chip border-line text-slate-400">{DIFFICULTY_LABEL[quest.difficulty]}</span>
          {overdue && <span className="chip border-neon-red/60 text-neon-red">Atrasada</span>}
        </div>
        <h2 className="font-display text-xl font-bold leading-snug text-white">{quest.title}</h2>
        <p className="text-sm text-slate-300">{quest.description}</p>
      </header>

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <Info icon={<CalendarClock className="h-4 w-4" />} label="Prazo"><span className={overdue ? 'text-neon-red' : ''}>{formatDue(quest.dueAt)}</span></Info>
        <Info icon={<MapPin className="h-4 w-4" />} label="Região">{quest.region}</Info>
        <Info icon={<Users className="h-4 w-4" />} label="Party">{quest.assignedCharacterIds.map(name).join(', ')}</Info>
        <Info icon={<span className="font-mono text-[11px] font-bold">XP</span>} label="Recompensa">
          <span className="font-mono text-neon-amber">+{isTicketQuest(quest) ? ticketXpValue(quest) : quest.xpReward} XP</span>
          {quest.assignedCharacterIds.length > 1 && <span className="text-slate-500"> para cada</span>}
        </Info>
      </dl>

      {isTicketQuest(quest) && <TicketBox quest={quest} viewerId={session.characterId} />}
      {quest.linkedPdiMilestoneId && <PdiLinkBox milestoneId={quest.linkedPdiMilestoneId} />}

      {note && (
        <div className="rounded-md border border-orange-400/40 bg-orange-400/5 p-3 text-sm">
          <p className="mb-1 flex items-center gap-1.5 font-semibold text-orange-300">
            <MessageSquareWarning className="h-4 w-4" /> {ACTION_LABEL[note.action]} por {name(note.actorId)}
          </p>
          <p className="text-slate-200">{note.note}</p>
        </div>
      )}

      {quest.evidence && (
        <section>
          <h3 className="hud-title mb-2">Entrega</h3>
          <blockquote className="rounded-md border border-line bg-black/30 p-3 text-sm text-slate-200">
            <p className="whitespace-pre-wrap">{quest.evidence.text || <span className="italic text-slate-500">Sem descrição (evidência opcional).</span>}</p>
            <footer className="mt-2 text-[11px] text-slate-500">{name(quest.evidence.submittedBy)} · {formatDateTime(quest.evidence.submittedAt)}</footer>
          </blockquote>
        </section>
      )}

      {notice && <FeedbackLine feedback={{ kind: 'ok', text: notice }} />}
      {isGM && !isTicketQuest(quest) && quest.status === 'AWAITING_VALIDATION' && <ReviewForm key={quest.id} quest={quest} onDone={setNotice} />}
      {isGM && !isTicketQuest(quest) && !CLOSED.has(quest.status) && quest.status !== 'AWAITING_VALIDATION' && <CancelForm key={quest.id} quest={quest} onDone={setNotice} />}
      {!isGM && isAssigned && <PlayerQuestActions key={quest.id} quest={quest} />}

      <QuestHistory quest={quest} />
    </article>
  );
}

/** Chamado do GRTI: anda lá; aqui o monstro dele dá o XP quando o chamado é fechado e pontuado (T45). */
function TicketBox({ quest, viewerId }: { quest: Quest; viewerId: string | null }) {
  const ledger = useGame((s) => s.ledger);
  const state = viewerId ? ticketState(quest, ledger, viewerId) : null;
  const closed = quest.status === 'APPROVED';
  const xp = ticketXpValue(quest);
  return (
    <section className="rounded-md border border-sky-500/30 bg-sky-500/5 p-3 text-sm" aria-label="Chamado do GRTI">
      <h3 className="hud-title mb-2 flex items-center gap-1.5 text-sky-300">
        <Ticket className="h-3.5 w-3.5" /> Chamado do GRTI{quest.externalRef ? ` ${quest.externalRef}` : ''}
      </h3>
      <dl className="grid gap-x-6 gap-y-1 text-slate-300 sm:grid-cols-2">
        <div><dt className="inline text-slate-500">Pontuação: </dt><dd className="inline">{quest.points ?? '—'}</dd></div>
        <div><dt className="inline text-slate-500">Monstro: </dt><dd className="inline">{quest.type === 'BOSS' ? 'Chefe' : DIFFICULTY_LABEL[quest.difficulty]}</dd></div>
      </dl>
      <p className="mt-2 text-slate-200">
        {state === 'coletado'
          ? `XP coletado: +${xp} XP.`
          : state === 'pronto'
            ? `Fechado e pontuado. Derrote o monstro deste chamado na Torre para coletar +${xp} XP.`
            : closed
              ? 'Fechado e pontuado no GRTI. O XP é coletado quando o responsável derrota o monstro do chamado.'
              : 'O atendimento acontece no GRTI. Até ele ser fechado e pontuado, o monstro fica adormecido (só treino).'}
      </p>
      <p className="mt-1 text-[11px] text-slate-500">XP = 10 por ponto do chamado; 8 pontos ou mais vira chefe.</p>
    </section>
  );
}

const PDI_LABEL: Record<PdiStatus, { label: string; cls: string }> = {
  PENDENTE: { label: 'Pendente', cls: 'border-slate-600 text-slate-400' },
  EM_ANDAMENTO: { label: 'Em andamento', cls: 'border-neon-purple/50 text-neon-purple' },
  CONCLUIDO: { label: 'Concluído', cls: 'border-neon-green/50 text-neon-green' },
};

export function PdiStatusChip({ status }: { status: PdiStatus }) {
  const s = PDI_LABEL[status];
  return <span className={`chip ${s.cls}`}>{s.label}</span>;
}

/** Marco do PDI que a missão comprova. */
function PdiLinkBox({ milestoneId }: { milestoneId: string }) {
  const quests = useGame((s) => s.quests);
  const m = milestoneById(milestoneId);
  if (!m) return null;
  const linked = questsOfMilestone(m.id, quests);
  const approved = linked.filter((q) => q.status === 'APPROVED').length;
  return (
    <section className="rounded-md border border-gilt/30 bg-gilt/5 p-3 text-sm" aria-label={m.label ? `PDI · ${m.label}` : `Marco do PDI de ${m.day} dias`}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="hud-title flex items-center gap-1.5 text-gilt"><GraduationCap className="h-3.5 w-3.5" /> PDI · {milestoneTitle(m)}</h3>
        <PdiStatusChip status={milestoneStatus(m, quests)} />
      </div>
      <p className="text-slate-200">{m.goal}</p>
      <p className="mt-1 text-[11px] text-slate-500">
        {approved} de {linked.length} {linked.length === 1 ? 'missão aprovada' : 'missões aprovadas'}. O marco fica concluído quando todas as missões ligadas forem aprovadas pelo Game Master.
      </p>
    </section>
  );
}

function Info({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 grid w-4 shrink-0 place-items-center text-slate-500">{icon}</span>
      <div className="min-w-0">
        <dt className="text-[11px] uppercase tracking-wide text-slate-500">{label}</dt>
        <dd className="text-slate-200">{children}</dd>
      </div>
    </div>
  );
}

export function QuestHistory({ quest }: { quest: Quest }) {
  const name = useActorName();
  const history = quest.history ?? [];
  if (history.length === 0) return null;
  return (
    <section>
      <h3 className="hud-title mb-2">Histórico</h3>
      <ol className="space-y-2 border-l border-line pl-4">
        {history.slice().reverse().map((e, i) => (
          <li key={`${e.at}-${i}`} className="relative text-sm">
            <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-slate-500" aria-hidden />
            <p className="text-slate-200">
              {ACTION_LABEL[e.action]} <span className="text-slate-500">· {name(e.actorId)} · {formatDateTime(e.at)}</span>
            </p>
            {e.note && <p className="text-slate-400">“{e.note}”</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

// ── Ações do jogador ──────────────────────────────────────────────────────

/**
 * Iniciar e entregar. `tone="parchment"` é o visual do quadro da Taverna no mundo.
 */
export function PlayerQuestActions({ quest, tone = 'hud' }: { quest: Quest; tone?: 'hud' | 'parchment' }) {
  const start = useGame((s) => s.startQuest);
  const submit = useGame((s) => s.submitQuest);
  const [text, setText] = useState(quest.status === 'NEEDS_CHANGES' ? quest.evidence?.text ?? '' : '');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const parchment = tone === 'parchment';
  const btn = parchment
    ? 'inline-flex items-center gap-1.5 rounded-sm bg-[#7a1f12] px-3 py-1.5 font-tome text-sm font-bold text-parchment hover:bg-[#8e2a1a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7a1f12]/60 disabled:opacity-50'
    : 'btn-primary';
  const fieldId = `evidence-${quest.id}`;

  if (isTicketQuest(quest)) {
    // No detalhe, o quadro do chamado já explica; o aviso fica só no pergaminho da Taverna.
    if (!parchment) return null;
    return (
      <p className="flex items-start gap-1.5 text-sm italic text-ink/80">
        <Ticket className="mt-0.5 h-4 w-4 shrink-0" />
        {quest.status === 'APPROVED'
          ? 'Chamado fechado e pontuado: derrote o monstro dele na Torre para coletar o XP.'
          : 'Atenda pelo GRTI. Quando o chamado for fechado e pontuado lá, o monstro dele acorda na Torre.'}
      </p>
    );
  }

  if (quest.status === 'AVAILABLE' || quest.status === 'ASSIGNED') {
    return (
      <div className="space-y-2">
        <button
          className={btn}
          onClick={() => {
            const r = start(quest.id);
            setFeedback(r.ok ? { kind: 'ok', text: 'Missão iniciada.' } : err(r.error));
          }}
        >
          <Play className="h-4 w-4" /> {parchment ? 'Aceitar missão' : 'Iniciar missão'}
        </button>
        {!parchment && <FeedbackLine feedback={feedback} />}
      </div>
    );
  }

  if (quest.status === 'IN_PROGRESS' || quest.status === 'NEEDS_CHANGES') {
    const short = quest.evidenceRequired && text.trim().length < MIN_EVIDENCE_LENGTH;
    return (
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          const r = submit(quest.id, text);
          setFeedback(r.ok ? { kind: 'ok', text: 'Entrega enviada para o Game Master.' } : err(r.error));
        }}
      >
        <label htmlFor={fieldId} className={parchment ? 'block font-tome text-sm font-bold text-ink' : 'hud-title block'}>
          O que foi feito{quest.evidenceRequired ? '' : ' (opcional)'}
        </label>
        <textarea
          id={fieldId}
          rows={parchment ? 3 : 4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ex.: diagnóstico, causa raiz, o que mudou e onde está documentado."
          className={parchment ? 'w-full rounded-sm border border-ink/30 bg-white/40 p-2 text-[15px] text-ink placeholder:text-ink/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7a1f12]/50' : 'input min-h-24'}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`text-xs ${parchment ? 'text-ink/60' : 'text-slate-500'}`}>
            {quest.evidenceRequired ? `${text.trim().length}/${MIN_EVIDENCE_LENGTH} caracteres mínimos` : 'Sem dados reais de clientes ou credenciais.'}
          </span>
          <button type="submit" className={btn} disabled={short}>
            <Send className="h-4 w-4" /> {parchment ? 'Entregar ao Mestre' : 'Enviar para validação'}
          </button>
        </div>
        {!parchment && <FeedbackLine feedback={feedback} />}
        {parchment && feedback?.kind === 'error' && <p role="alert" className="text-sm text-[#7a1f12]">{feedback.text}</p>}
      </form>
    );
  }

  if (quest.status === 'AWAITING_VALIDATION') {
    return (
      <div className="space-y-2">
        {feedback?.kind === 'ok' && !parchment && <FeedbackLine feedback={feedback} />}
        <p className={`flex items-center gap-1.5 text-sm ${parchment ? 'italic text-ink/80' : 'text-neon-amber'}`}>
          <Hourglass className="h-4 w-4" /> Aguardando a validação do Game Master.
        </p>
      </div>
    );
  }
  return null;
}

// ── Ações do GM ───────────────────────────────────────────────────────────

const DECISIONS: Array<{ id: ReviewDecision; label: string; cls: string; done: string }> = [
  { id: 'APPROVE', label: 'Aprovar e conceder XP', cls: 'btn bg-neon-green/15 text-neon-green hover:bg-neon-green/25', done: 'Missão aprovada. XP registrado no ledger.' },
  { id: 'REQUEST_CHANGES', label: 'Pedir ajustes', cls: 'btn-amber', done: 'Ajustes pedidos. A missão voltou para o jogador.' },
  { id: 'REJECT', label: 'Rejeitar', cls: 'btn border border-neon-red/50 text-neon-red hover:bg-neon-red/10', done: 'Missão rejeitada, sem XP.' },
];

export function ReviewForm({ quest, onDone }: { quest: Quest; onDone: (text: string) => void }) {
  const review = useGame((s) => s.reviewQuest);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const fieldId = `reason-${quest.id}`;
  return (
    <section className="space-y-2 rounded-md border border-neon-amber/30 bg-neon-amber/5 p-3">
      <label htmlFor={fieldId} className="hud-title block text-neon-amber">Validação do Game Master</label>
      <textarea
        id={fieldId}
        rows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Justificativa: o que foi conferido ou o que precisa mudar."
        className="input"
      />
      <p className="text-[11px] text-slate-500">Obrigatória para pedir ajustes ou rejeitar (mínimo de {MIN_REASON_LENGTH} caracteres). Opcional para aprovar.</p>
      <div className="flex flex-wrap gap-2">
        {DECISIONS.map((d) => (
          <button
            key={d.id}
            type="button"
            className={d.cls}
            onClick={() => {
              const r = review(quest.id, d.id, reason);
              if (r.ok) onDone(d.done);
              else setFeedback(err(r.error));
            }}
          >
            {d.label}
          </button>
        ))}
      </div>
      <FeedbackLine feedback={feedback} />
    </section>
  );
}

export function CancelForm({ quest, onDone }: { quest: Quest; onDone: (text: string) => void }) {
  const cancel = useGame((s) => s.cancelQuest);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  if (!open) {
    return (
      <button className="btn-ghost text-xs" onClick={() => setOpen(true)}>
        <X className="h-3.5 w-3.5" /> Cancelar missão
      </button>
    );
  }
  return (
    <form
      className="space-y-2 rounded-md border border-line p-3"
      onSubmit={(e) => {
        e.preventDefault();
        const r = cancel(quest.id, reason);
        if (r.ok) onDone('Missão cancelada.');
        else setFeedback(err(r.error));
      }}
    >
      <label htmlFor={`cancel-${quest.id}`} className="hud-title block">Motivo do cancelamento</label>
      <textarea id={`cancel-${quest.id}`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="input" />
      <div className="flex gap-2">
        <button type="submit" className="btn border border-neon-red/50 text-neon-red hover:bg-neon-red/10">Confirmar cancelamento</button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Voltar</button>
      </div>
      <FeedbackLine feedback={feedback} />
    </form>
  );
}
