import { useMemo, useState } from 'react';
import { useGame, armoryOf, gearOf, walletOf } from '../store/gameStore';
import HeroPreview from '../components/HeroPreview';
import GearIcon from '../components/GearIcon';
import WeaponIcon from '../components/WeaponIcon';
import ItemIcon from '../components/ItemIcon';
import { CLASS_LOOK } from '../domain/appearance';
import { CLASSES } from '../domain/classes';
import { describeBonus, GEAR, GEAR_SLOT_LABEL, gearBonus, pieceBonus, type GearId, type GearSlot } from '../domain/gear';
import { refinedName, refineLevel, refineWeaponPct } from '../domain/refine';
import { ITEM_LIST, ITEMS, type ItemId } from '../domain/items';
import { MATERIAL_LIST, MATERIALS, type MaterialId } from '../domain/materials';
import { CLASS_WEAPONS, equippedWeapon, RARITY_COLOR, RARITY_LABEL, WEAPON_TYPES, weaponStats } from '../domain/weapons';
import type { WeaponId } from '../domain/types';
import { sound } from '../game/audio';

const UI = import.meta.glob<string>('../assets/ui/*.png', { eager: true, query: '?url', import: 'default' });
const ui = (name: string) => UI[`../assets/ui/${name}.png`];

type Category = 'tudo' | 'armas' | 'armaduras' | 'acessorios' | 'pocoes' | 'materiais';
const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'tudo', label: 'Tudo' },
  { id: 'armas', label: 'Armas' },
  { id: 'armaduras', label: 'Armaduras' },
  { id: 'acessorios', label: 'Acessórios' },
  { id: 'pocoes', label: 'Poções' },
  { id: 'materiais', label: 'Materiais' },
];

type Entry =
  | { kind: 'weapon'; id: WeaponId }
  | { kind: 'gear'; id: GearId }
  | { kind: 'potion'; id: ItemId; count: number }
  | { kind: 'material'; id: MaterialId; count: number };

const keyOf = (e: Entry) => `${e.kind}:${e.id}`;
/** Espaços que entram na aba Armaduras; capa, amuleto e anel ficam em Acessórios. */
const ARMOR_SLOTS = new Set<GearSlot>(['elmo', 'armadura', 'luvas', 'botas']);

/**
 * Inventário: o herói ao vivo com o que veste, espaços de equipamento em volta e a mochila por categoria.
 * `inFight`: aberto na pausa da masmorra. Só veste e tira peças (elmo, armadura, luvas, botas, capa, amuleto,
 * anel); a arma se troca na vila, e poções e materiais ficam de fora porque a contagem da luta só fecha no fim.
 */
export default function InventoryPanel({ characterId, inFight = false }: { characterId: string; inFight?: boolean }) {
  const character = useGame((s) => s.characters.find((c) => c.id === characterId))!;
  const armoryState = useGame((s) => s.armory);
  const gearState = useGame((s) => s.gear);
  const wallets = useGame((s) => s.wallets);
  const updateCharacter = useGame((s) => s.updateCharacter);
  const equipGear = useGame((s) => s.equipGear);
  const armory = armoryOf(armoryState, characterId);
  const set = gearOf(gearState, characterId);
  const wallet = walletOf(wallets, characterId);
  const weapon = equippedWeapon(character.classId, character.weapon);
  const rarity = armory.rarity[weapon] ?? 'comum';
  const appearance = useMemo(() => ({ ...(character.appearance ?? CLASS_LOOK[character.classId]), gear: set.equipped }), [character.appearance, character.classId, set.equipped]);
  const [cat, setCat] = useState<Category>('tudo');
  const [selected, setSelected] = useState<string | null>(null);

  const entries: (Entry & { cat: Exclude<Category, 'tudo'> })[] = [
    ...CLASS_WEAPONS[character.classId].map((id) => ({ kind: 'weapon' as const, id, cat: 'armas' as const })),
    ...set.owned.map((id) => ({ kind: 'gear' as const, id, cat: ARMOR_SLOTS.has(GEAR[id].slot) ? ('armaduras' as const) : ('acessorios' as const) })),
    ...ITEM_LIST.filter((it) => wallet.items[it.id] > 0).map((it) => ({ kind: 'potion' as const, id: it.id, count: wallet.items[it.id], cat: 'pocoes' as const })),
    ...MATERIAL_LIST.filter((m) => (wallet.items[m.id] ?? 0) > 0).map((m) => ({ kind: 'material' as const, id: m.id, count: wallet.items[m.id] ?? 0, cat: 'materiais' as const })),
  ];
  const usable = inFight ? entries.filter((e) => e.kind === 'gear') : entries;
  const categories = inFight ? CATEGORIES.filter((c) => c.id === 'tudo' || c.id === 'armaduras' || c.id === 'acessorios') : CATEGORIES;
  const shown = usable.filter((e) => cat === 'tudo' || e.cat === cat);
  const cells = Math.max(24, Math.ceil(shown.length / 8) * 8);
  const sel = usable.find((e) => keyOf(e) === selected) ?? null;
  const refineTable = useGame((s) => s.refineTable);
  const bonus = describeBonus(gearBonus(set.equipped, set.refine, refineTable));
  // Nome com o refino do Ferreiro: "Elmo-Headset +2"
  const gearName = (id: GearId) => refinedName(GEAR[id].name, refineLevel(set.refine, id));
  const weaponOf = (id: WeaponId) => {
    const lv = refineLevel(armory.refine, id);
    const w = weaponStats(character.classId, id, armory.rarity[id] ?? 'comum', refineWeaponPct(refineTable, lv));
    return { ...w, name: refinedName(w.name, lv) };
  };

  const equip = (e: Entry) => {
    if (e.kind === 'weapon') {
      if (inFight) return;                                               // arma: só na vila
      updateCharacter(characterId, { weapon: e.id });
    }
    else if (e.kind === 'gear') equipGear(characterId, GEAR[e.id].slot, set.equipped[GEAR[e.id].slot] === e.id ? null : e.id);
    else return;
    sound.play('equip', { vol: 0.6 });
  };

  /** Espaço de equipamento ao lado do boneco: peça vestida ou a silhueta do espaço vazio. */
  const Slot = ({ slot }: { slot: GearSlot }) => {
    const id = set.equipped[slot];
    return (
      <button
        type="button"
        onClick={() => id && equip({ kind: 'gear', id })}
        title={id ? `${gearName(id)} (clique para tirar)` : `${GEAR_SLOT_LABEL[slot]}: vazio`}
        className="px-slot grid h-16 w-16 place-items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-gilt"
      >
        {id ? <GearIcon gear={id} size={42} /> : <img src={ui(`sil_${slot}`)} alt="" className="px-icon h-8 w-8 object-contain opacity-60" />}
        <span className="sr-only">{GEAR_SLOT_LABEL[slot]}</span>
      </button>
    );
  };

  return (
    <div className="grid gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
      {/* Boneco com os espaços de equipamento em volta */}
      <section aria-label="Equipado" className="flex flex-col items-center">
        <div className="flex items-center gap-2">
          <div className="flex flex-col gap-2">
            <Slot slot="elmo" />
            <Slot slot="armadura" />
            <Slot slot="luvas" />
            <Slot slot="botas" />
          </div>
          <div className="px-slot grid place-items-center p-1" style={{ background: 'radial-gradient(circle at 50% 60%, #3b4a3a, #1d2420)' }}>
            <HeroPreview appearance={appearance} weapon={weapon} rarity={rarity} size={240} />
          </div>
          <div className="flex flex-col gap-2">
            <button type="button" title={`${weaponOf(weapon).name} (arma equipada${inFight ? '; troque na vila' : ''})`} className="px-slot grid h-16 w-16 place-items-center">
              <WeaponIcon weapon={weapon} rarity={rarity} size={42} />
            </button>
            <Slot slot="capa" />
            <Slot slot="amuleto" />
            <Slot slot="anel" />
          </div>
        </div>
        <p className="mt-2 font-gothic text-2xl leading-none text-gilt">{character.employeeDisplayName}</p>
        <p className="font-tome text-xs text-parchment/70">{CLASSES[character.classId].name}</p>
        <p className="mt-1 max-w-[20rem] text-center text-xs text-parchment/75">{bonus.length ? bonus.join(' · ') : 'Sem bônus de equipamento.'}</p>
      </section>

      {/* Mochila por categoria */}
      <section aria-label="Mochila" className="min-w-0">
        {inFight ? (
          <p className="mb-2 text-sm text-parchment/80">Vista ou tire peças sem sair da masmorra: vale na hora. A arma se troca na vila.</p>
        ) : (
          <p className="mb-2 flex items-center gap-1.5 font-tome text-sm text-[#ffd36b]" title="Moedas">
            <img src={ui('icon_moeda')} alt="" className="px-icon h-5 w-5" /> {wallet.gold} moedas
          </p>
        )}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Categorias">
          {categories.map((c) => (
            <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} aria-pressed={cat === c.id} onClick={() => { setCat(c.id); sound.play('ui', { vol: 0.3 }); }} className="px-btn px-3 py-1 text-xs">
              {c.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-6 gap-1 sm:grid-cols-8" role="tabpanel">
          {Array.from({ length: cells }, (_, i) => {
            const e = shown[i];
            if (!e) return <div key={`vazio-${i}`} className="px-slot aspect-square" aria-hidden />;
            const k = keyOf(e);
            const on = (e.kind === 'weapon' && e.id === weapon) || (e.kind === 'gear' && set.equipped[GEAR[e.id].slot] === e.id);
            const r = e.kind === 'weapon' ? (armory.rarity[e.id] ?? 'comum') : e.kind === 'gear' ? GEAR[e.id].rarity : null;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setSelected(k)}
                onDoubleClick={() => equip(e)}
                className={`px-slot relative grid aspect-square place-items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-gilt ${selected === k ? 'px-slot-sel' : ''}`}
                title={e.kind === 'weapon' ? weaponOf(e.id).name : e.kind === 'gear' ? gearName(e.id) : e.kind === 'material' ? MATERIALS[e.id].name : ITEMS[e.id].name}
                style={r && r !== 'comum' ? { boxShadow: `inset 0 0 10px ${RARITY_COLOR[r]}88` } : undefined}
              >
                {e.kind === 'weapon' && <WeaponIcon weapon={e.id} rarity={armory.rarity[e.id] ?? 'comum'} size={36} />}
                {e.kind === 'gear' && <GearIcon gear={e.id} size={36} />}
                {e.kind === 'potion' && <ItemIcon item={e.id} size={34} />}
                {e.kind === 'material' && <span className="block h-5 w-5 rotate-45 border border-black/60" style={{ background: MATERIALS[e.id].color }} aria-hidden />}
                {(e.kind === 'potion' || e.kind === 'material') && <span className="absolute bottom-0 right-0.5 font-tome text-xs font-bold text-white [text-shadow:0_1px_0_#000]">{e.count}</span>}
                {on && <span className="absolute left-0 top-0 font-tome text-xs font-bold text-[#8affc1] [text-shadow:0_1px_0_#000]" aria-label="equipado">E</span>}
              </button>
            );
          })}
        </div>

        {/* Detalhe do item escolhido */}
        <div className="px-card mt-3 min-h-[5.5rem] p-2">
          {!sel ? (
            <p className="text-sm text-parchment/70">Escolha um item da mochila (clique duas vezes para equipar).</p>
          ) : sel.kind === 'weapon' ? (
            (() => {
              const w = weaponOf(sel.id);
              return (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-tome text-sm font-bold" style={{ color: RARITY_COLOR[w.rarity] }}>{w.name} <span className="text-xs text-parchment/60">· {RARITY_LABEL[w.rarity]}</span></p>
                    <p className="text-sm text-parchment/80">{WEAPON_TYPES[sel.id].type} · dano {w.damage} · {Math.round(10 / w.interval) / 10} golpes/s</p>
                  </div>
                  <button type="button" disabled={sel.id === weapon} onClick={() => equip(sel)} className="px-btn px-3 py-1 text-xs">{sel.id === weapon ? 'Equipada' : 'Equipar'}</button>
                </div>
              );
            })()
          ) : sel.kind === 'gear' ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-tome text-sm font-bold" style={{ color: RARITY_COLOR[GEAR[sel.id].rarity] }}>{gearName(sel.id)} <span className="text-xs text-parchment/60">· {GEAR_SLOT_LABEL[GEAR[sel.id].slot]} {RARITY_LABEL[GEAR[sel.id].rarity]}</span></p>
                <p className="text-sm text-parchment/80">{describeBonus(pieceBonus(sel.id, set.refine, refineTable)).join(' · ')}</p>
                <p className="text-xs text-parchment/60">{GEAR[sel.id].lore}</p>
              </div>
              <button type="button" onClick={() => equip(sel)} className="px-btn px-3 py-1 text-xs">{set.equipped[GEAR[sel.id].slot] === sel.id ? 'Tirar' : 'Equipar'}</button>
            </div>
          ) : sel.kind === 'material' ? (
            <div>
              <p className="font-tome text-sm font-bold" style={{ color: MATERIALS[sel.id].color }}>{MATERIALS[sel.id].name} <span className="text-xs text-parchment/60">· {sel.count} na mochila</span></p>
              <p className="text-sm text-parchment/80">Material de refino. {MATERIALS[sel.id].lore} Use no Ferreiro, na aba Refinar. Cai de elites e chefes.</p>
            </div>
          ) : (
            <div>
              <p className="font-tome text-sm font-bold" style={{ color: ITEMS[sel.id].color }}>{ITEMS[sel.id].name} <span className="text-xs text-parchment/60">· {sel.count} na mochila</span></p>
              <p className="text-sm text-parchment/80">{ITEMS[sel.id].effect} Use na arena com a tecla {ITEMS[sel.id].key}.</p>
            </div>
          )}
        </div>
        {!inFight && <p className="mt-2 text-xs text-parchment/55">Novas peças: Ferreiro (F). Poções: Botica (B). Itens são do jogo: não viram XP.</p>}
      </section>
    </div>
  );
}
