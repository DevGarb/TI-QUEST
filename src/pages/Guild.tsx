import { useMemo, useState, type ReactNode } from 'react';
import { SERVER_MODE } from '../server/config';
import { CalendarCheck, ClipboardCheck, Library, Webhook } from 'lucide-react';
import { Panel } from '../components/ui';
import { MONTH_MAX_POINTS, monthPoints } from '../domain/attributes';
import { useGame } from '../store/gameStore';
import { mockScoredWebhook } from '../domain/grtiEvents';
import { difficultyFromPoints, xpFromPoints, BOSS_POINTS } from '../domain/tickets';
import { ExamReviewQueue, ExamBank } from './GuildExams';

type Tab = 'mes' | 'provas' | 'banco' | 'grti';

/** Console da Guilda (só Mestre): fechamento do mês, validação de provas e banco de provas. */
export default function Guild() {
  const [tab, setTab] = useState<Tab>('mes');
  const pending = useGame((s) => s.examAttempts.filter((a) => a.status === 'PENDING').length);
  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-extrabold text-slate-100">Console da Guilda</h1>
        <p className="text-sm text-slate-400">Fechamento do mês, validação de provas e banco de provas. Tudo recreativo: não altera o XP do PDI.</p>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Seções do console">
        <TabButton on={tab === 'mes'} onClick={() => setTab('mes')} icon={<CalendarCheck className="h-4 w-4" />}>Fechamento do mês</TabButton>
        <TabButton on={tab === 'provas'} onClick={() => setTab('provas')} icon={<ClipboardCheck className="h-4 w-4" />}>
          Provas para validar {pending > 0 && <span className="ml-1 rounded-full bg-neon-amber px-1.5 text-xs font-bold text-black">{pending}</span>}
        </TabButton>
        <TabButton on={tab === 'banco'} onClick={() => setTab('banco')} icon={<Library className="h-4 w-4" />}>Banco de provas</TabButton>
        {!SERVER_MODE && <TabButton on={tab === 'grti'} onClick={() => setTab('grti')} icon={<Webhook className="h-4 w-4" />}>Webhook do GRTI</TabButton>}
      </nav>
      {tab === 'mes' && <MonthClose />}
      {tab === 'provas' && <ExamReviewQueue />}
      {tab === 'banco' && <ExamBank />}
      {tab === 'grti' && <GrtiWebhookSim />}
    </div>
  );
}

function TabButton({ on, onClick, icon, children }: { on: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition ${on ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan' : 'border-line text-slate-300 hover:border-slate-500'}`}
    >
      {icon}
      {children}
    </button>
  );
}

function lastMonth(): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().slice(0, 7);
}

function MonthClose() {
  const allCharacters = useGame((s) => s.characters);
  const characters = useMemo(() => allCharacters.filter((c) => c.isActive), [allCharacters]);
  const grants = useGame((s) => s.monthGrants);
  const closeMonth = useGame((s) => s.closeMonth);
  const [month, setMonth] = useState(lastMonth);
  const [absences, setAbsences] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const ofMonth = useMemo(() => grants.filter((g) => g.month === month), [grants, month]);

  const submit = () => {
    const n = closeMonth(month, characters.map((c) => ({ characterId: c.id, absences: absences[c.id] ?? 0 })));
    setMsg(n ? `Mês ${month} fechado para ${n} herói(s). Cada um confirma o check-in ao entrar no jogo.` : 'Nada foi alterado (meses já resgatados não mudam).');
  };

  return (
    <Panel title="Fechamento do mês">
      <p className="text-sm text-slate-400">
        Cada mês fechado dá até {MONTH_MAX_POINTS} pontos de atributo, um por dia útil. Informe <b className="text-slate-200">só as faltas injustificadas</b>.
        Atestado, férias, licenças, folga compensada e feriados contam como dia cheio. O motivo de uma ausência nunca é registrado no jogo.
      </p>
      <label className="mt-4 flex items-center gap-2 text-sm text-slate-300">
        Mês
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="rounded border border-line bg-panel-2 px-2 py-1 text-slate-100" />
      </label>
      <table className="mt-4 w-full text-left text-sm">
        <thead className="text-xs uppercase text-slate-500">
          <tr><th className="py-1">Herói</th><th>Faltas injustificadas</th><th>Pontos</th><th>Situação</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {characters.map((c) => {
            const g = ofMonth.find((x) => x.characterId === c.id);
            const locked = !!g?.claimedAt;
            const a = absences[c.id] ?? 0;
            return (
              <tr key={c.id}>
                <td className="py-2 text-slate-200">{c.employeeDisplayName}</td>
                <td>
                  <input
                    type="number" min={0} max={MONTH_MAX_POINTS} value={a} disabled={locked}
                    aria-label={`Faltas injustificadas de ${c.employeeDisplayName}`}
                    onChange={(e) => setAbsences((x) => ({ ...x, [c.id]: Math.max(0, Math.min(MONTH_MAX_POINTS, Number(e.target.value) || 0)) }))}
                    className="w-20 rounded border border-line bg-panel-2 px-2 py-1 text-slate-100 disabled:opacity-50"
                  />
                </td>
                <td className="text-neon-cyan">{locked ? g!.points : monthPoints(a)}</td>
                <td className="text-xs text-slate-400">{g ? (locked ? 'Check-in feito' : `Lançado (${g.points} pts), aguardando check-in`) : 'Não lançado'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-4 flex items-center gap-3">
        <button onClick={submit} className="rounded-lg bg-neon-cyan px-4 py-2 text-sm font-bold text-black hover:brightness-110">Fechar mês</button>
        {msg && <p className="text-sm text-neon-green" aria-live="polite">{msg}</p>}
      </div>
      <p className="mt-3 text-xs text-slate-500">Registro auditável: cada lançamento guarda quem lançou e quando. Os pontos de cada pessoa são visíveis só para ela e para o Mestre.</p>
    </Panel>
  );
}

const DIFF_LABEL = { EASY: 'Fraco', MEDIUM: 'Comum', HARD: 'Perigoso', BOSS: 'Chefe' } as const;

/** Simula o webhook que o GRTI envia quando um chamado fechado é pontuado (manual ou pela IA). */
function GrtiWebhookSim() {
  const allCharacters = useGame((s) => s.characters);
  const characters = useMemo(() => allCharacters.filter((c) => c.isActive), [allCharacters]);
  const receive = useGame((s) => s.receiveGrtiEvent);
  const [who, setWho] = useState(characters[0]?.id ?? '');
  const [title, setTitle] = useState('Impressora do financeiro sem conexão');
  const [category, setCategory] = useState('Impressora');
  const [points, setPoints] = useState(3);
  const [log, setLog] = useState<string[]>([]);

  const send = () => {
    const ticketId = `sim-${Date.now().toString(36)}`;
    const ev = mockScoredWebhook(`sim:${who}`, ticketId, points, title.trim() || 'Chamado', category.trim() || 'Suporte');
    const qid = receive(ev);
    const name = characters.find((c) => c.id === who)?.employeeDisplayName ?? who;
    setLog((l) => [
      qid ? `${new Date().toLocaleTimeString('pt-BR')} · ${ev.event_type} #${ticketId} → monstro ${DIFF_LABEL[difficultyFromPoints(points)]} (+${xpFromPoints(points)} XP) no mapa de ${name}` : `Evento ignorado (repetido ou anterior ao início da integração).`,
      ...l,
    ].slice(0, 8));
  };

  return (
    <Panel title="Webhook do GRTI: chamado pontuado">
      <p className="text-sm text-slate-400">
        Em produção, o GRTI envia este evento sozinho no instante em que um chamado <b className="text-slate-200">fechado</b> recebe pontuação,
        seja do técnico, seja da IA. O monstro aparece na hora só no mapa do técnico responsável. Aqui dá para simular o envio.
        Abra o jogo do técnico em outra aba para ver o monstro surgir na ponte da Torre.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-slate-300">Técnico responsável
          <select value={who} onChange={(e) => setWho(e.target.value)} className="mt-1 w-full rounded border border-line bg-panel-2 px-2 py-1 text-slate-100">
            {characters.map((c) => <option key={c.id} value={c.id}>{c.employeeDisplayName}</option>)}
          </select>
        </label>
        <label className="text-sm text-slate-300">Pontuação do chamado
          <input type="number" min={1} max={20} value={points} onChange={(e) => setPoints(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} className="mt-1 w-full rounded border border-line bg-panel-2 px-2 py-1 text-slate-100" />
          <span className="text-xs text-slate-500">{DIFF_LABEL[difficultyFromPoints(points)]} · +{xpFromPoints(points)} XP{points >= BOSS_POINTS ? ` (8+ pontos)` : ''}</span>
        </label>
        <label className="text-sm text-slate-300">Título curto
          <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded border border-line bg-panel-2 px-2 py-1 text-slate-100" />
        </label>
        <label className="text-sm text-slate-300">Categoria
          <input value={category} maxLength={40} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded border border-line bg-panel-2 px-2 py-1 text-slate-100" />
        </label>
      </div>
      <button onClick={send} className="mt-4 rounded-lg bg-neon-cyan px-4 py-2 text-sm font-bold text-black hover:brightness-110">Enviar webhook</button>
      {log.length > 0 && (
        <ul className="mt-4 space-y-1 font-mono text-xs text-neon-green" aria-live="polite">
          {log.map((l) => <li key={l}>{l}</li>)}
        </ul>
      )}
      <p className="mt-3 text-xs text-slate-500">Começa daqui pra frente: chamados fechados antes do início da integração não viram monstros.</p>
    </Panel>
  );
}
