import { useEffect, useState, type FormEvent } from 'react';
import { Minus, Plus, RotateCcw, Save } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { Panel } from './ui';
import {
  DEFAULT_DUNGEON, DUNGEON_FIELDS, DUNGEON_MAX_COST, DUNGEON_MAX_HERO_LEVEL, DUNGEON_MAX_LEVELS, DUNGEON_MIN_MULT, defaultDungeonCost, dungeonTableError, type DungeonLevel, type DungeonTable,
} from '../domain/dungeon';

type Key = keyof DungeonLevel;
type Row = Record<Key, string>;

const KEYS: Key[] = ['hp', 'damage', 'move', 'attackSpeed', 'count', 'reward', 'minLevel', 'cost'];
const SHORT: Record<Key, string> = { hp: 'Vida', damage: 'Dano', move: 'Andar', attackSpeed: 'Ataque', count: 'Quantidade', reward: 'Recompensa', minLevel: 'Herói mín.', cost: 'Entrada' };
/** Colunas que são número de verdade (nível, moedas), e não multiplicador "×". */
const PLAIN: Key[] = ['minLevel', 'cost'];

// Tabela gravada antes do preço de entrada existir: a coluna Entrada começa com 100 por nível
const toRows = (t: DungeonTable): Row[] => t.map((l, i) => Object.fromEntries(KEYS.map((k) => [k, String(k === 'cost' ? l.cost ?? defaultDungeonCost(i + 1) : l[k]).replace('.', ',')])) as Row);
const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));
const toTable = (rows: Row[]): DungeonTable => rows.map((r) => Object.fromEntries(KEYS.map((k) => [k, num(r[k])])) as DungeonLevel);

/**
 * Console do Mestre → Masmorra: força dos monstros e recompensa de cada nível dos Campos de Caça.
 * Vale na próxima entrada na Masmorra. Dá para criar quantos níveis quiser; um nível nunca é mais fácil que o anterior.
 */
export default function DungeonAdmin() {
  const stored = useGame((s) => s.dungeonTable);
  const meta = useGame((s) => s.dungeonMeta);
  const setDungeonTable = useGame((s) => s.setDungeonTable);
  const [rows, setRows] = useState<Row[]>(() => toRows(stored));
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // A tabela do servidor chegou ou mudou: mostra a nova se não houver edição em andamento
  useEffect(() => { if (!dirty) setRows(toRows(stored)); }, [stored, dirty]);

  const table = toTable(rows);
  const error = dungeonTableError(table);
  const touch = (next: Row[]) => { setRows(next); setDirty(true); setMsg(null); };
  const edit = (i: number, k: Key, v: string) => touch(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (error) { setMsg({ ok: false, text: error }); return; }
    const err = setDungeonTable(table);
    if (err) { setMsg({ ok: false, text: err }); return; }
    setDirty(false);
    setMsg({ ok: true, text: 'Níveis da Masmorra salvos. Valem na próxima entrada.' });
  };

  const maxOf = (k: Key) => (k === 'cost' ? DUNGEON_MAX_COST : k === 'minLevel' ? DUNGEON_MAX_HERO_LEVEL : DUNGEON_FIELDS.find((f) => f.key === k)!.max);

  return (
    <Panel title="Níveis da Masmorra">
      <form onSubmit={save} className="space-y-4">
        <p className="text-sm text-slate-400">
          Cada nível multiplica os monstros dos Campos de Caça: <b className="font-normal text-slate-200">1 = igual ao normal</b>, 2 = o dobro.
          “Quantidade” põe mais monstros vivos ao mesmo tempo e faz os elites aparecerem mais cedo. “Recompensa” multiplica as moedas e a chance de material
          (pontos de habilidade e de atributo seguem com o limite do dia, e nada vira XP). “Herói mín.” é o nível do herói para entrar.
          “Entrada” é quanto o herói paga em moedas para entrar no nível (0 = de graça). Um nível nunca pode ser mais fácil que o anterior.
          Vale na próxima entrada na Masmorra.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-slate-400">
                <th className="py-1 pr-2 font-normal">Nível</th>
                {KEYS.map((k) => <th key={k} className="py-1 pr-2 font-normal">{SHORT[k]}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="py-1.5 pr-2 font-mono text-neon-amber">{i + 1}</td>
                  {KEYS.map((k) => (
                    <td key={k} className="py-1.5 pr-2">
                      <label className="flex items-center gap-0.5">
                        <span className="sr-only">{SHORT[k]} do nível {i + 1}</span>
                        {!PLAIN.includes(k) && <span className="text-xs text-slate-500" aria-hidden>×</span>}
                        <input
                          className={`input ${k === 'cost' ? 'w-20' : 'w-16'} py-1 text-right font-mono`}
                          inputMode="decimal"
                          value={r[k]}
                          onChange={(e) => edit(i, k, e.target.value)}
                          title={k === 'cost' ? `0 a ${DUNGEON_MAX_COST.toLocaleString('pt-BR')} moedas` : k === 'minLevel' ? `1 a ${maxOf(k)}` : `×${String(DUNGEON_MIN_MULT).replace('.', ',')} a ×${maxOf(k)}`}
                        />
                      </label>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-ghost text-xs"
            disabled={rows.length >= DUNGEON_MAX_LEVELS}
            // O nível novo começa igual ao último: o Mestre sobe o que quiser a partir dele
            onClick={() => touch([...rows, { ...rows[rows.length - 1]!, cost: String(defaultDungeonCost(rows.length + 1)) }])}
          >
            <Plus className="h-3.5 w-3.5" /> Adicionar nível
          </button>
          <button type="button" className="btn-ghost text-xs" disabled={rows.length <= 1} onClick={() => touch(rows.slice(0, -1))}>
            <Minus className="h-3.5 w-3.5" /> Remover o último
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Limites: {DUNGEON_FIELDS.map((f) => `${f.label.toLowerCase()} até ×${f.max}`).join(', ')}; até {DUNGEON_MAX_LEVELS} níveis.
          Acima de ×2 de velocidade os monstros ficam mais rápidos que o herói.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-amber" disabled={!dirty || !!error}><Save className="h-4 w-4" /> Salvar</button>
          <button
            type="button"
            className="btn-ghost text-xs"
            onClick={() => { touch(toRows(DEFAULT_DUNGEON)); setMsg({ ok: true, text: 'Níveis iniciais preenchidos. Clique em Salvar para valer.' }); }}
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
          {meta ? `Última mudança: ${meta.by}, em ${new Date(meta.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Usando os níveis iniciais do jogo.'}
        </p>
      </form>
    </Panel>
  );
}
