import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Castle, ClipboardCheck, Crown, GraduationCap, Hammer, Hourglass, PlusCircle, ShieldAlert } from 'lucide-react';
import { api } from '../server/api';
import { useGame } from '../store/gameStore';
import { XP_BY_DIFFICULTY, describeQuestError } from '../domain/missions';
import type { Quest, QuestType } from '../domain/types';
import { Panel } from '../components/ui';
import { DIFFICULTY_LABEL, QUEST_TYPE_LABEL, QuestDetail } from '../components/quests';
import WeeklyChecklistPanel from '../components/WeeklyChecklistPanel';
import PdiAdmin from '../components/PdiAdmin';
import RefineAdmin from '../components/RefineAdmin';
import DungeonAdmin from '../components/DungeonAdmin';
import { milestonesOf, stepWhen, type PdiMilestone } from '../domain/pdi';
import { isTicketQuest } from '../domain/tickets';

/** Precisa da decisão do GM: entrega para validar. Chamado não passa por aqui: o GRTI valida (T45). */
const needsGm = (q: Quest) => !isTicketQuest(q) && q.status === 'AWAITING_VALIDATION';

type Tab = 'validacao' | 'nova' | 'pdi' | 'checklist' | 'ferreiro' | 'masmorra' | 'suspeitas';

export default function GmConsole() {
  const [params, setParams] = useSearchParams();
  const aba = params.get('aba');
  const tab: Tab = aba === 'nova' || aba === 'pdi' || aba === 'checklist' || aba === 'ferreiro' || aba === 'masmorra' || aba === 'suspeitas' ? aba : 'validacao';
  const awaiting = useGame((s) => s.quests.filter(needsGm).length);

  const TABS: Array<{ id: Tab; label: string; icon: typeof Crown; badge?: number }> = [
    { id: 'validacao', label: 'Validação', icon: Hourglass, badge: awaiting },
    { id: 'nova', label: 'Nova missão', icon: PlusCircle },
    { id: 'pdi', label: 'PDI', icon: GraduationCap },
    { id: 'checklist', label: 'Checklist semanal', icon: ClipboardCheck },
    { id: 'ferreiro', label: 'Ferreiro', icon: Hammer },
    { id: 'masmorra', label: 'Masmorra', icon: Castle },
    { id: 'suspeitas', label: 'Suspeitas', icon: ShieldAlert },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Crown className="h-7 w-7 text-neon-amber" />
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Console do Game Master</h1>
          <p className="text-sm text-slate-400">Validar entregas, distribuir missões, cuidar do PDI de cada pessoa, registrar o checklist da semana e ajustar o refino do Ferreiro e os níveis da Masmorra.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-black/20 p-1" role="tablist" aria-label="Seções do console">
        {TABS.map(({ id, label, icon: Icon, badge }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setParams(id === 'validacao' ? {} : { aba: id }, { replace: true })}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition ${tab === id ? 'bg-neon-amber/15 text-neon-amber' : 'text-slate-400 hover:text-white'}`}
          >
            <Icon className="h-4 w-4" /> {label}
            {!!badge && <span className="rounded-full bg-neon-amber/20 px-1.5 font-mono text-xs text-neon-amber">{badge}</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === 'validacao' && <ValidationQueue />}
        {tab === 'nova' && <NewQuestForm />}
        {tab === 'pdi' && <PdiAdmin />}
        {tab === 'checklist' && <WeeklyChecklistPanel />}
        {tab === 'ferreiro' && <RefineAdmin />}
        {tab === 'masmorra' && <DungeonAdmin />}
        {tab === 'suspeitas' && <SuspectsPanel />}
      </div>
    </div>
  );
}

function ValidationQueue() {
  const quests = useGame((s) => s.quests);
  // Guarda as missões que estavam na fila ao abrir, para a resposta da decisão continuar visível.
  const [ids] = useState(() => quests.filter(needsGm).map((q) => q.id));
  const live = quests.filter((q) => needsGm(q) && !ids.includes(q.id)).map((q) => q.id);
  const shown = [...ids, ...live].map((id) => quests.find((q) => q.id === id)).filter((q): q is Quest => !!q);

  if (shown.length === 0) {
    return (
      <Panel>
        <p className="text-sm text-slate-400">Nada aguardando validação. As entregas dos jogadores aparecem aqui. Chamados do GRTI ficam no Console da Guilda.</p>
      </Panel>
    );
  }
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {shown.map((q) => (
        <Panel key={q.id}>
          <QuestDetail quest={q} />
        </Panel>
      ))}
    </div>
  );
}

/** datetime-local (horário de Fortaleza) → ISO com o fuso -03:00. */
function toFortalezaIso(local: string) {
  return local ? `${local}:00-03:00` : undefined;
}

function NewQuestForm() {
  const allCharacters = useGame((s) => s.characters);
  const characters = allCharacters.filter((c) => c.isActive);
  const milestones = useGame((s) => s.pdiMilestones);
  const create = useGame((s) => s.createQuest);
  const blank = { title: '', description: '', type: 'TICKET' as QuestType, difficulty: 'MEDIUM' as Quest['difficulty'], region: '', due: '', xp: '', evidence: true, assigned: [] as string[], milestone: '' };
  const [form, setForm] = useState(blank);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof typeof blank>(k: K, v: (typeof blank)[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Panel title="Cadastrar e atribuir missão">
      <form
        className="grid gap-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const r = create({
            title: form.title,
            description: form.description,
            type: form.type,
            difficulty: form.difficulty,
            region: form.region,
            assignedCharacterIds: form.assigned,
            dueAt: toFortalezaIso(form.due),
            xpReward: form.xp ? Number(form.xp) : undefined,
            evidenceRequired: form.evidence,
            linkedPdiMilestoneId: form.milestone || undefined,
          });
          if (r.ok) {
            setResult({ ok: true, text: `Missão “${r.quest.title}” atribuída.` });
            setForm(blank);
          } else setResult({ ok: false, text: describeQuestError(r.error) });
        }}
      >
        <Field label="Título" className="md:col-span-2">
          <input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Ex.: Impressora offline no 3º andar" />
        </Field>
        <Field label="Descrição e critério de evidência" className="md:col-span-2">
          <textarea className="input" rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="O que precisa ser feito e o que conta como entrega." />
        </Field>
        <Field label="Tipo">
          <select className="input" value={form.type} onChange={(e) => set('type', e.target.value as QuestType)}>
            {(Object.keys(QUEST_TYPE_LABEL) as QuestType[]).map((t) => <option key={t} value={t}>{QUEST_TYPE_LABEL[t]}</option>)}
          </select>
        </Field>
        <Field label="Dificuldade">
          <select className="input" value={form.difficulty} onChange={(e) => set('difficulty', e.target.value as Quest['difficulty'])}>
            {(Object.keys(DIFFICULTY_LABEL) as Array<Quest['difficulty']>).map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]} · {XP_BY_DIFFICULTY[d]} XP</option>)}
          </select>
        </Field>
        <Field label="XP (opcional)">
          <input className="input" type="number" min={1} step={1} value={form.xp} onChange={(e) => set('xp', e.target.value)} placeholder={`${XP_BY_DIFFICULTY[form.difficulty]} pela tabela`} />
        </Field>
        <Field label="Prazo (horário de Fortaleza)">
          <input className="input" type="datetime-local" value={form.due} onChange={(e) => set('due', e.target.value)} />
        </Field>
        <Field label="Região do mapa" className="md:col-span-2">
          <input className="input" value={form.region} onChange={(e) => set('region', e.target.value)} placeholder="Ex.: Torre dos Chamados (padrão: Sala de Comando)" />
        </Field>
        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-sm text-slate-300">Jogadores</legend>
          <div className="flex flex-wrap gap-2">
            {characters.map((c) => {
              const on = form.assigned.includes(c.id);
              return (
                <label key={c.id} className={`chip cursor-pointer select-none py-1 normal-case ${on ? 'border-neon-cyan/60 text-neon-cyan' : 'border-line text-slate-400'}`}>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={on}
                    onChange={() => {
                      const assigned = on ? form.assigned.filter((x) => x !== c.id) : [...form.assigned, c.id];
                      setForm((f) => ({ ...f, assigned, milestone: milestoneOptions(milestones, assigned).some((m) => m.id === f.milestone) ? f.milestone : '' }));
                    }}
                  />
                  {c.employeeDisplayName}
                </label>
              );
            })}
          </div>
        </fieldset>
        <Field label="Marco do PDI (opcional)" className="md:col-span-2">
          <select
            className="input"
            value={form.milestone}
            disabled={form.assigned.length === 0}
            onChange={(e) => setForm((f) => ({ ...f, milestone: e.target.value, type: e.target.value ? 'PDI' : f.type }))}
          >
            <option value="">{form.assigned.length === 0 ? 'Escolha o jogador primeiro' : 'Nenhum'}</option>
            {milestoneOptions(milestones, form.assigned).map((m) => (
              <option key={m.id} value={m.id}>{allCharacters.find((c) => c.id === m.characterId)?.employeeDisplayName} · {stepWhen(m)} · {m.goal}</option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-300 md:col-span-2">
          <input type="checkbox" checked={form.evidence} onChange={(e) => set('evidence', e.target.checked)} />
          Exigir descrição da entrega
        </label>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <button type="submit" className="btn-amber"><PlusCircle className="h-4 w-4" /> Atribuir missão</button>
          {result && (
            <p role={result.ok ? 'status' : 'alert'} className={`text-sm ${result.ok ? 'text-neon-green' : 'text-neon-red'}`}>
              {result.text} {result.ok && <Link to="/missions" className="underline">Ver em Missões</Link>}
            </p>
          )}
        </div>
        <p className="text-[11px] text-slate-500 md:col-span-2">Use só dados fictícios ou genéricos: sem nomes de clientes, credenciais ou conteúdo de chamados reais.</p>
      </form>
    </Panel>
  );
}

/** Marcos do PDI de quem vai receber a missão. */
const milestoneOptions = (milestones: PdiMilestone[], assigned: string[]) => assigned.flatMap((id) => milestonesOf(milestones, id));

function Field({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1 block text-slate-300">{label}</span>
      {children}
    </label>
  );
}


const FLAG_LABEL: Record<string, string> = {
  caca_rapida_demais: 'Pontos de caça pedidos rápido demais',
  valor_acima_do_tempo: 'Moedas, poções ou peças acima do que o tempo permite',
  materiais_acima_do_tempo: 'Materiais acima do que o tempo permite',
  arma_sem_melhoria: 'Arma com raridade sem missão que a desse',
  atributos_acima_do_ganho: 'Atributos distribuídos acima dos pontos ganhos',
  habilidade_acima_da_caca: 'Pontos de habilidade acima do que a caça deu',
};
type Flag = { id: number; characterId: string; name: string; kind: string; detail: Record<string, unknown>; at: string };

/** Sinais do servidor para o Mestre revisar. Nada aqui bane ninguém: o excesso já foi desfeito, a decisão é humana. */
function SuspectsPanel() {
  const [flags, setFlags] = useState<Flag[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { api<Flag[]>('/api/gm/flags').then(setFlags).catch(() => setError(true)); }, []);
  return (
    <Panel>
      <p className="mb-3 text-sm text-slate-400">
        O servidor confere o save de cada herói contra o tempo e as fontes reais de ganho e <b>desfaz o excesso na hora</b>. Aqui ficam os avisos (no máximo um de cada tipo por hora e herói) para você conversar com a pessoa. Quem joga normal não aparece.
      </p>
      {error && <p className="text-sm text-neon-amber">Disponível só com o servidor ligado.</p>}
      {flags && flags.length === 0 && <p className="text-sm text-slate-400">Nenhum sinal até agora.</p>}
      <ul className="space-y-2">
        {flags?.map((f) => (
          <li key={f.id} className="rounded-md border border-line bg-black/20 p-2 text-sm">
            <p className="text-white"><b>{f.name}</b> · {FLAG_LABEL[f.kind] ?? f.kind}</p>
            <p className="font-mono text-xs text-slate-400">{new Date(f.at).toLocaleString('pt-BR')} · {Object.entries(f.detail).map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
