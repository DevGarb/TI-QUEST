import { useMemo, useState } from 'react';
import PxIcon from '../components/PxIcon';
import GearIcon from '../components/GearIcon';
import WeaponIcon from '../components/WeaponIcon';
import MaterialIcon from '../components/MaterialIcon';
import { armoryOf, gearOf, useGame, walletOf } from '../store/gameStore';
import { describeBonus, GEAR, GEAR_SLOT_LABEL, GEAR_SLOTS, gearMaterial, pieceBonus, type GearId } from '../domain/gear';
import { MATERIAL_LIST, MATERIALS, type MaterialId } from '../domain/materials';
import { REFINE_MAX, refineCost, refinedName, refineLevel, refineWeaponPct, weaponMaterial } from '../domain/refine';
import { CLASS_WEAPONS, RARITY_COLOR, weaponStats } from '../domain/weapons';
import type { WeaponId } from '../domain/types';
import { sound } from '../game/audio';

type Piece = { kind: 'weapon'; id: WeaponId } | { kind: 'gear'; id: GearId };

/**
 * Ferreiro → Refinar. Cada peça que o herói tem sobe de +0 a +5 com o material do tipo dela e moedas.
 * O preço e o benefício de cada nível são da tabela que o Mestre ajusta no Console (aba Ferreiro).
 */
export default function RefineSection({ characterId }: { characterId: string }) {
  const character = useGame((s) => s.characters.find((c) => c.id === characterId))!;
  const table = useGame((s) => s.refineTable);
  const storedGear = useGame((s) => s.gear?.[characterId]);
  const storedArmory = useGame((s) => s.armory[characterId]);
  const wallets = useGame((s) => s.wallets);
  const refineGear = useGame((s) => s.refineGear);
  const refineWeapon = useGame((s) => s.refineWeapon);
  const set = storedGear ?? gearOf(undefined, characterId);
  const armory = storedArmory ?? armoryOf({}, characterId);
  const wallet = useMemo(() => walletOf(wallets, characterId), [wallets, characterId]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const pieces: Piece[] = [
    ...CLASS_WEAPONS[character.classId].map((id) => ({ kind: 'weapon' as const, id })),
    ...[...set.owned].sort((a, b) => GEAR_SLOTS.indexOf(GEAR[a].slot) - GEAR_SLOTS.indexOf(GEAR[b].slot)).map((id) => ({ kind: 'gear' as const, id })),
  ];

  const info = (p: Piece) => {
    if (p.kind === 'weapon') {
      const level = refineLevel(armory.refine, p.id);
      const rarity = armory.rarity[p.id] ?? 'comum';
      const now = weaponStats(character.classId, p.id, rarity, refineWeaponPct(table, level));
      const next = level < REFINE_MAX ? weaponStats(character.classId, p.id, rarity, refineWeaponPct(table, level + 1)) : null;
      return {
        level, material: weaponMaterial(), color: RARITY_COLOR[rarity], name: refinedName(now.name, level), kindLabel: 'Arma',
        icon: <WeaponIcon weapon={p.id} rarity={rarity} size={38} />,
        now: `dano ${now.damage}`, next: next ? `dano ${next.damage}` : null,
      };
    }
    const level = refineLevel(set.refine, p.id);
    const def = GEAR[p.id];
    const next = level < REFINE_MAX ? describeBonus(pieceBonus(p.id, { [p.id]: level + 1 }, table)).join(' · ') : null;
    return {
      level, material: gearMaterial(p.id), color: RARITY_COLOR[def.rarity], name: refinedName(def.name, level), kindLabel: GEAR_SLOT_LABEL[def.slot],
      icon: <GearIcon gear={p.id} size={38} />,
      now: describeBonus(pieceBonus(p.id, set.refine, table)).join(' · '), next,
    };
  };

  const refine = (p: Piece, name: string) => {
    const err = p.kind === 'weapon' ? refineWeapon(characterId, p.id) : refineGear(characterId, p.id);
    if (err) { setMsg({ ok: false, text: err }); return; }
    sound.play('slam', { vol: 0.45, rate: 1.3 });
    sound.play('coin', { vol: 0.5, delay: 0.12 });
    const lv = p.kind === 'weapon' ? refineLevel(useGame.getState().armory[characterId]?.refine, p.id) : refineLevel(useGame.getState().gear?.[characterId]?.refine, p.id);
    setMsg({ ok: true, text: `${name.replace(/ \+\d$/, '')} agora é +${lv}!` });
  };

  return (
    <section aria-labelledby="refine-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="refine-title" className="font-tome text-sm font-bold uppercase tracking-widest text-gilt">Refinar peças</h3>
        <p className="flex items-center gap-1.5 font-tome text-sm text-[#ffd36b]"><PxIcon name="moedas" className="h-5 w-5" /> {wallet.gold} moedas</p>
      </div>
      <p className="mt-1 text-sm text-parchment/70">
        Cada nível deixa a peça mais forte, até +{REFINE_MAX}. Equipamento pede o material do espaço dele; arma pede {MATERIALS.mat_arma.name}. Vale só na arena e na caça.
      </p>

      {/* Materiais na mochila */}
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Materiais na mochila">
        {MATERIAL_LIST.map((m) => (
          <li key={m.id} className="px-slot flex items-center gap-1 px-1.5 py-0.5 text-xs" title={`${m.name}: ${m.lore}`}>
            <MaterialIcon id={m.id} size={16} />
            <span className="font-tome text-parchment/90">{wallet.items[m.id] ?? 0}</span>
            <span className="sr-only">{m.name}</span>
          </li>
        ))}
      </ul>

      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {pieces.map((p) => {
          const it = info(p);
          const cost = refineCost(table, it.level);
          const have = wallet.items[it.material] ?? 0;
          const short = cost ? (have < cost.materials ? `Faltam ${cost.materials - have} de ${MATERIALS[it.material].name}` : wallet.gold < cost.gold ? `Faltam ${cost.gold - wallet.gold} moedas` : null) : null;
          return (
            <li key={`${p.kind}:${p.id}`} className="px-card flex items-start gap-2.5 p-1">
              <span className="px-slot grid h-14 w-14 shrink-0 place-items-center" style={{ boxShadow: it.level > 0 ? `inset 0 0 12px ${it.color}88` : undefined }}>{it.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="font-tome text-sm leading-tight" style={{ color: it.color }}>
                  {it.name} <span className="text-xs text-parchment/60">· {it.kindLabel}</span>
                </p>
                <Pips level={it.level} />
                <p className="text-sm leading-tight text-parchment/85">{it.now || 'sem bônus'}</p>
                {it.next && <p className="text-xs leading-tight text-[#8affc1]">No +{it.level + 1}: {it.next}</p>}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  {cost ? (
                    <>
                      <button
                        type="button"
                        disabled={!!short}
                        onClick={() => refine(p, it.name)}
                        className="px-btn px-2.5 py-0.5 text-xs"
                        title={short ?? `Refinar para +${it.level + 1}`}
                      >
                        Refinar → +{it.level + 1}
                      </button>
                      <Cost material={it.material} need={cost.materials} have={have} gold={cost.gold} poor={wallet.gold < cost.gold} />
                    </>
                  ) : (
                    <span className="font-tome text-xs text-gilt">No máximo (+{REFINE_MAX})</span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {set.owned.length === 0 && <p className="mt-1.5 text-sm text-parchment/65">Compre equipamentos na aba Loja para refiná-los também.</p>}
      {msg && <p className={`mt-1.5 text-sm ${msg.ok ? 'text-[#8affc1]' : 'text-[#ff9f6b]'}`} aria-live="polite">{msg.text}</p>}
    </section>
  );
}

/** Cinco marcas: as cheias são os níveis já refinados. */
function Pips({ level }: { level: number }) {
  return (
    <span className="my-0.5 flex gap-0.5" role="img" aria-label={`Refino +${level} de +${REFINE_MAX}`}>
      {Array.from({ length: REFINE_MAX }, (_, i) => (
        <span key={i} className={`block h-1.5 w-3 border border-black/60 ${i < level ? 'bg-gilt' : 'bg-black/40'}`} />
      ))}
    </span>
  );
}

function Cost({ material, need, have, gold, poor }: { material: MaterialId; need: number; have: number; gold: number; poor: boolean }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-parchment/80">
      {need > 0 && (
        <span className={`flex items-center gap-0.5 ${have < need ? 'text-[#ff9f6b]' : ''}`} title={MATERIALS[material].name}>
          <MaterialIcon id={material} size={14} /> {need} <span className="text-parchment/50">(tem {have})</span>
        </span>
      )}
      {gold > 0 && (
        <span className={`flex items-center gap-0.5 ${poor ? 'text-[#ff9f6b]' : ''}`}>
          <PxIcon name="moeda" className="h-3.5 w-3.5" /> {gold}
        </span>
      )}
    </span>
  );
}
