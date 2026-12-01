import { useMemo, useState } from 'react';
import { Coins } from 'lucide-react';
import { useGame, gearOf, walletOf } from '../store/gameStore';
import GearIcon from '../components/GearIcon';
import { describeBonus, GEAR, GEAR_SLOT_LABEL, GEAR_SLOTS, gearBonus, gearOfSlot, type GearSlot } from '../domain/gear';
import { RARITY_COLOR, RARITY_LABEL } from '../domain/weapons';
import { sound } from '../game/audio';

/** Ferreiro → Equipamentos: elmo, armadura, amuleto e anel comprados com moedas. */
export default function GearSection({ characterId }: { characterId: string }) {
  const storedGear = useGame((s) => s.gear?.[characterId]);
  const storedWallet = useGame((s) => s.wallets[characterId]);
  const buyGear = useGame((s) => s.buyGear);
  const equipGear = useGame((s) => s.equipGear);
  const set = storedGear ?? gearOf(undefined, characterId);
  const wallet = useMemo(() => storedWallet ?? walletOf({}, characterId), [storedWallet, characterId]);
  const [slot, setSlot] = useState<GearSlot>('elmo');
  const [msg, setMsg] = useState<string | null>(null);
  const total = describeBonus(gearBonus(set.equipped));

  return (
    <section aria-labelledby="gear-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="gear-title" className="font-tome text-sm font-bold uppercase tracking-widest text-gilt">Equipamentos</h3>
        <p className="flex items-center gap-1.5 font-tome text-sm text-[#ffd36b]"><Coins className="h-4 w-4" /> {wallet.gold} moedas</p>
      </div>
      <p className="mt-1 text-sm italic text-parchment/70">Forjados na pegada da guilda: valem só na arena e na caça, nunca viram XP.</p>

      {/* Espaços: o que está equipado em cada um */}
      <div className="mt-2 grid grid-cols-4 gap-1.5" role="tablist" aria-label="Espaços de equipamento">
        {GEAR_SLOTS.map((sl) => {
          const id = set.equipped[sl];
          const on = sl === slot;
          return (
            <button
              key={sl}
              role="tab"
              aria-selected={on}
              onClick={() => setSlot(sl)}
              className={`flex flex-col items-center gap-0.5 rounded-md border p-1.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gilt ${on ? 'border-gilt bg-gilt/15' : 'border-gilt/25 hover:border-gilt/60'}`}
            >
              <span className="grid h-10 w-10 place-items-center rounded bg-black/30" style={{ boxShadow: id && GEAR[id].rarity !== 'comum' ? `0 0 10px ${RARITY_COLOR[GEAR[id].rarity]}66` : undefined }}>
                {id ? <GearIcon gear={id} size={34} /> : <span className="text-xs text-parchment/35">vazio</span>}
              </span>
              <span className="font-tome text-[11px] text-parchment/80">{GEAR_SLOT_LABEL[sl]}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-parchment/65">{total.length ? `Bônus equipados: ${total.join(' · ')}.` : 'Nenhum equipamento: compre o primeiro abaixo.'}</p>

      {/* Peças do espaço escolhido */}
      <ul className="mt-2 space-y-2" role="tabpanel" aria-label={GEAR_SLOT_LABEL[slot]}>
        {gearOfSlot(slot).map((g) => {
          const owned = set.owned.includes(g.id);
          const on = set.equipped[slot] === g.id;
          return (
            <li key={g.id} className={`flex items-center gap-3 rounded-md border p-2.5 ${on ? 'border-gilt bg-gilt/10' : 'border-gilt/25'}`}>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-md bg-black/30" style={{ boxShadow: g.rarity !== 'comum' ? `0 0 14px ${RARITY_COLOR[g.rarity]}66` : undefined }}>
                <GearIcon gear={g.id} size={40} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-tome text-sm font-bold" style={{ color: RARITY_COLOR[g.rarity] }}>
                  {g.name} <span className="font-fell text-xs text-parchment/60">· {RARITY_LABEL[g.rarity]}</span>
                </p>
                <p className="text-sm text-parchment/80">{describeBonus(g.bonus).join(' · ')}</p>
                <p className="text-xs italic text-parchment/55">{g.lore}</p>
              </div>
              {on ? (
                <button onClick={() => { equipGear(characterId, slot, null); sound.play('dodge', { vol: 0.5 }); setMsg(`${g.name} guardado na mochila.`); }} className="shrink-0 rounded border border-gilt/60 px-2.5 py-1 font-tome text-xs text-gilt hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-gilt">
                  Tirar
                </button>
              ) : owned ? (
                <button onClick={() => { equipGear(characterId, slot, g.id); sound.play('equip', { vol: 0.6 }); setMsg(`${g.name} equipado.`); }} className="shrink-0 rounded border border-gilt/60 px-2.5 py-1 font-tome text-xs text-gilt hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-gilt">
                  Equipar
                </button>
              ) : (
                <button
                  disabled={wallet.gold < g.price}
                  onClick={() => {
                    const ok = buyGear(characterId, g.id);
                    if (ok) {
                      sound.play('coin', { vol: 0.6 });
                      sound.play('equip', { vol: 0.6, delay: 0.2 });
                    }
                    setMsg(ok ? `${g.name} forjado!` : 'Moedas insuficientes.');
                  }}
                  className="flex shrink-0 items-center gap-1 rounded border border-[#ffd36b]/70 px-2.5 py-1 font-tome text-xs text-[#ffd36b] hover:bg-white/10 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-gilt"
                  title={wallet.gold < g.price ? `Faltam ${g.price - wallet.gold} moedas` : ''}
                >
                  <Coins className="h-3.5 w-3.5" /> {g.price}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {msg && <p className="mt-1.5 text-sm text-[#8affc1]" aria-live="polite">{msg}</p>}
    </section>
  );
}
