import { useState } from 'react';
import { PlusCircle, Save, X } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { NEXT_STATUS, PDI_STATUS_LABEL, describePdiError, milestonesOf, pdiPlanOf, type PdiStatus, type PdiStepInput } from '../domain/pdi';
import { Panel } from './ui';

export const PDI_TAG: Record<PdiStatus, string> = {
  PENDENTE: 'border-slate-600 text-slate-300',
  EM_ANDAMENTO: 'border-neon-amber/60 bg-neon-amber/10 text-neon-amber',
  CONCLUIDO: 'border-neon-green/60 bg-neon-green/10 text-neon-green',
};

/** Aba PDI do Console do GM: escolhe a pessoa, escreve a meta e os passos, marca o andamento e salva. */
export default function PdiAdmin() {
  const all = useGame((s) => s.characters);
  const characters = all.filter((c) => c.isActive);
  const [who, setWho] = useState(() => characters[0]?.id ?? '');
  const person = characters.find((c) => c.id === who);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Pessoa">
        <span className="text-sm text-slate-400">PDI de</span>
        {characters.map((c) => (
          <button
            key={c.id}
            aria-pressed={who === c.id}
            onClick={() => setWho(c.id)}
            className={`chip cursor-pointer py-1 normal-case ${who === c.id ? 'border-neon-cyan/70 text-neon-cyan' : 'border-line text-slate-400 hover:text-white'}`}
          >
            {c.employeeDisplayName}
          </button>
        ))}
      </div>
      {person && <PdiForm key={person.id} characterId={person.id} name={person.employeeDisplayName} />}
    </div>
  );
}

type Row = PdiStepInput & { key: string };

/** A caixa do passo cresce com o texto: o passo inteiro fica visível, sem rolagem. */
function autoGrow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

function PdiForm({ characterId, name }: { characterId: string; name: string }) {
  const savePdi = useGame((s) => s.savePdi);
  const [goal, setGoal] = useState(() => pdiPlanOf(useGame.getState().pdiPlans, characterId)?.goal ?? '');
  const [rows, setRows] = useState<Row[]>(() =>
    milestonesOf(useGame.getState().pdiMilestones, characterId).map((m) => ({ key: m.id, id: m.id, month: m.month ?? '', goal: m.goal, status: m.status })),
  );
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const edit = (key: string, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setDirty(true);
    setMsg(null);
  };

  return (
    <Panel title={`PDI de ${name}`}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          const r = savePdi({ characterId, goal, steps: rows });
          if (r.ok) {
            setDirty(false);
            setMsg({ ok: true, text: 'PDI salvo.' });
          } else setMsg({ ok: false, text: describePdiError(r.error) });
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-slate-300">Meta</span>
          <input
            className="input"
            value={goal}
            onChange={(e) => { setGoal(e.target.value); setDirty(true); setMsg(null); }}
            placeholder="Ex.: Liderar projetos de ponta a ponta, com prazo e status sob controle"
          />
        </label>

        <fieldset>
          <legend className="mb-2 text-sm text-slate-300">Passos</legend>
          {rows.length === 0 && <p className="mb-2 text-sm text-slate-500">Nenhum passo ainda.</p>}
          <ol className="space-y-3">
            {rows.map((r, i) => (
              <li key={r.key} className={`rounded-lg border bg-black/20 p-3 ${r.status === 'CONCLUIDO' ? 'border-neon-green/30' : r.status === 'EM_ANDAMENTO' ? 'border-neon-amber/30' : 'border-line'}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-20 shrink-0 whitespace-nowrap font-display text-xs font-semibold uppercase tracking-wide text-slate-400">Passo {i + 1}</span>
                  <input
                    type="month"
                    className="input w-48 shrink-0 py-1"
                    aria-label={`Mês do passo ${i + 1}`}
                    value={r.month ?? ''}
                    onChange={(e) => edit(r.key, { month: e.target.value })}
                  />
                  <span className="flex-1" />
                  <button
                    type="button"
                    className={`chip w-24 shrink-0 cursor-pointer justify-center py-1 ${PDI_TAG[r.status]}`}
                    onClick={() => edit(r.key, { status: NEXT_STATUS[r.status] })}
                    aria-label={`Andamento do passo ${i + 1}: ${PDI_STATUS_LABEL[r.status]}. Clique para trocar`}
                    title="Clique para trocar"
                  >
                    {PDI_STATUS_LABEL[r.status]}
                  </button>
                  <button
                    type="button"
                    className="shrink-0 rounded p-1.5 text-slate-500 hover:bg-white/5 hover:text-neon-red"
                    onClick={() => { setRows((rs) => rs.filter((x) => x.key !== r.key)); setDirty(true); setMsg(null); }}
                    aria-label={`Remover passo ${i + 1}`}
                    title="Remover passo"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <textarea
                  ref={autoGrow}
                  rows={1}
                  className="input mt-2 resize-none overflow-hidden leading-relaxed"
                  aria-label={`Passo ${i + 1}`}
                  value={r.goal}
                  onChange={(e) => edit(r.key, { goal: e.target.value })}
                  placeholder="O que fazer neste passo. Ex.: Método: definir com o gestor o quadro de demandas."
                />
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="btn-ghost mt-3 text-xs"
            onClick={() => {
              setRows((rs) => [...rs, { key: `novo_${Date.now()}_${rs.length}`, month: '', goal: '', status: 'PENDENTE' }]);
              setDirty(true);
            }}
          >
            <PlusCircle className="h-3.5 w-3.5" /> Adicionar passo
          </button>
          <p className="mt-2 text-[11px] text-slate-500">Clique na etiqueta para trocar: A fazer → Fazendo → Feito. O mês é opcional.</p>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <button type="submit" className="btn-amber"><Save className="h-4 w-4" /> Salvar PDI</button>
          {msg ? (
            <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-neon-green' : 'text-neon-red'}`}>{msg.text}</p>
          ) : (
            dirty && <p className="text-sm text-slate-400">Alterações ainda não salvas.</p>
          )}
        </div>
      </form>
    </Panel>
  );
}
