import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { Panel } from './ui';
import { DEFAULT_REFINE, REFINE_LIMITS, refineInvested, refineTableError, type RefineTable } from '../domain/refine';

/** Linha do formulário: percentuais em número inteiro (10 = 10%), como o Mestre digita. */
type Row = { gold: string; materials: string; gear: string; weapon: string };

const toRows = (t: RefineTable): Row[] =>
  t.map((s) => ({ gold: String(s.gold), materials: String(s.materials), gear: String(Math.round(s.gear * 1000) / 10), weapon: String(Math.round(s.weapon * 1000) / 10) }));
const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));
const toTable = (rows: Row[]): RefineTable =>
  rows.map((r) => ({ gold: num(r.gold), materials: num(r.materials), gear: num(r.gear) / 100, weapon: num(r.weapon) / 100 }));

/**
 * Console do Mestre → Ferreiro: preço e benefício de cada nível do refino.
 * Preço novo vale para o próximo refino; benefício novo vale na hora para as peças já refinadas.
 */
export default function RefineAdmin() {
  const stored = useGame((s) => s.refineTable);
  const meta = useGame((s) => s.refineMeta);
  const setRefineTable = useGame((s) => s.setRefineTable);
  const [rows, setRows] = useState<Row[]>(() => toRows(stored));
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // A tabela do servidor chegou ou mudou (outro Mestre): mostra a nova se não houver edição em andamento
  useEffect(() => { if (!dirty) setRows(toRows(stored)); }, [stored, dirty]);

  const table = toTable(rows);
  const error = refineTableError(table);
  const total = error ? null : refineInvested(table, table.length);

  const edit = (i: number, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    setDirty(true);
    setMsg(null);
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (error) { setMsg({ ok: false, text: error }); return; }
    const err = setRefineTable(table);
    if (err) { setMsg({ ok: false, text: err }); return; }
    setDirty(false);
    setMsg({ ok: true, text: 'Tabela do refino salva. Já vale para todos.' });
  };

  const field = (i: number, key: keyof Row, label: string, max: number, step = 1, suffix = '') => (
    <label className="flex items-center gap-1">
      <span className="sr-only">{label} do +{i + 1}</span>
      <input
        className="input w-20 py-1 text-right font-mono"
        type="number"
        inputMode="decimal"
        min={0}
        max={max}
        step={step}
        value={rows[i]![key]}
        onChange={(e) => edit(i, { [key]: e.target.value })}
        // Rolar a página por cima do campo não muda o número
        onWheel={(e) => e.currentTarget.blur()}
      />
      {suffix && <span className="text-xs text-slate-400">{suffix}</span>}
    </label>
  );

  return (
    <Panel title="Refino do Ferreiro">
      <form onSubmit={save} className="space-y-4">
        <p className="text-sm text-slate-400">
          Quanto custa e quanto rende cada nível do refino (+1 a +5). Equipamento gasta o material do espaço dele; arma gasta Lingote de Silício.
          O <b className="font-normal text-slate-200">preço</b> novo vale para o próximo refino. O <b className="font-normal text-slate-200">benefício</b> novo vale na hora, inclusive para as peças já refinadas.
          O benefício é o total do nível (no +3, “30%” quer dizer bônus da peça ×1,3), e um nível nunca pode dar menos que o anterior.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-slate-400">
                <th className="py-1 pr-3 font-normal">Nível</th>
                <th className="py-1 pr-3 font-normal">Moedas</th>
                <th className="py-1 pr-3 font-normal">Materiais</th>
                <th className="py-1 pr-3 font-normal">Equipamento (bônus)</th>
                <th className="py-1 font-normal">Arma (dano)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((_, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="py-1.5 pr-3 font-mono text-neon-amber">+{i + 1}</td>
                  <td className="py-1.5 pr-3">{field(i, 'gold', 'Moedas', REFINE_LIMITS.gold)}</td>
                  <td className="py-1.5 pr-3">{field(i, 'materials', 'Materiais', REFINE_LIMITS.materials)}</td>
                  <td className="py-1.5 pr-3">{field(i, 'gear', 'Benefício do equipamento', REFINE_LIMITS.gear * 100, 1, '%')}</td>
                  <td className="py-1.5">{field(i, 'weapon', 'Benefício da arma', REFINE_LIMITS.weapon * 100, 1, '%')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-slate-400">
          Limites: até {REFINE_LIMITS.gold} moedas e {REFINE_LIMITS.materials} materiais por nível; benefício até {REFINE_LIMITS.gear * 100}% no equipamento e {REFINE_LIMITS.weapon * 100}% na arma.
          {total && <> Para levar uma peça do +0 ao +5: <span className="text-slate-200">{total.gold} moedas e {total.materials} materiais</span>.</>}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-amber" disabled={!dirty || !!error}><Save className="h-4 w-4" /> Salvar</button>
          <button
            type="button"
            className="btn-ghost text-xs"
            onClick={() => { setRows(toRows(DEFAULT_REFINE)); setDirty(true); setMsg({ ok: true, text: 'Tabela inicial preenchida. Clique em Salvar para valer.' }); }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Voltar ao padrão
          </button>
          {msg ? (
            <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-neon-green' : 'text-neon-red'}`}>{msg.text}</p>
          ) : error && dirty ? (
            <p role="alert" className="text-sm text-neon-red">{error}</p>
          ) : null}
        </div>
        <p className="text-xs text-slate-500">
          {meta ? `Última mudança: ${meta.by}, em ${new Date(meta.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Usando a tabela inicial do jogo.'}
        </p>
      </form>
    </Panel>
  );
}
