import { useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Dices, Lock, RotateCcw, RotateCw, Sparkles, Wand2 } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { CLASSES, CLASS_LIST, ELEMENT_LABEL } from '../domain/classes';
import WeaponIcon from '../components/WeaponIcon';
import { CLASS_WEAPONS, WEAPON_TYPES, equippedWeapon, favoriteWeapon, weaponStats } from '../domain/weapons';
import type { WeaponId } from '../domain/types';
import {
  BODY_OPTIONS, CLASS_LOOK, CLOTH_COLORS, EYE_OPTIONS, FOOTWEAR_OPTIONS, HAIR_COLORS, HAIR_OPTIONS, HAT_COLORS, OUTFIT_OPTIONS,
  ROBE_COLORS, SKIN_OPTIONS, normalizeAppearance, randomAppearance, type Appearance,
} from '../domain/appearance';
import { isUnlocked, powersOf } from '../domain/powers';
import { levelFromXp, totalXp } from '../domain/progression';
import type { ClassId } from '../domain/types';
import SpritePreview from '../components/SpritePreview';
import PowerIcon from '../components/PowerIcon';
import palettes from '../assets/lpc/palettes.json';

const PAL = palettes as Record<string, { colors: Record<string, string[]> }>;
const swatch = (material: 'body' | 'hair' | 'cloth', id: string) => PAL[material]!.colors[id]?.[3] ?? '#888';
const FIXED: Record<string, string> = {
  purple: '#6b2fa0', blue: '#2f56b0', red: '#a3262a', forest_green: '#2f6b3a', forest: '#2f6b3a', black: '#222', white: '#e9e6dc', teal: '#1f8a8a',
};
const DIRS = ['down', 'left', 'up', 'right'] as const;

export default function CharacterCreator() {
  const { id } = useParams();
  const session = useGame((s) => s.session);
  const existing = useGame((s) => s.characters.find((c) => c.id === id));
  const isGM = session.role === 'GAME_MASTER';
  if (id && (!existing || (!isGM && session.characterId !== id))) return <Navigate to="/characters" replace />;
  return <Creator key={id ?? 'novo'} editingId={id} />;
}

function Creator({ editingId }: { editingId?: string }) {
  const navigate = useNavigate();
  const existing = useGame((s) => s.characters.find((c) => c.id === editingId));
  const ledger = useGame((s) => s.ledger);
  const isGM = useGame((s) => s.session.role === 'GAME_MASTER');
  const createCharacter = useGame((s) => s.createCharacter);
  const updateCharacter = useGame((s) => s.updateCharacter);
  const assignClass = useGame((s) => s.assignClass);
  const loginAsPlayer = useGame((s) => s.loginAsPlayer);

  const [name, setName] = useState(existing?.employeeDisplayName ?? '');
  const [jobTitle, setJobTitle] = useState(existing?.jobTitle ?? '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [classId, setClassId] = useState<ClassId>(existing?.classId ?? 'arquimago');
  const [look, setLook] = useState<Appearance>(existing?.appearance ?? CLASS_LOOK[existing?.classId ?? 'arquimago']);
  const [weapon, setWeapon] = useState<WeaponId>(equippedWeapon(existing?.classId ?? 'arquimago', existing?.weapon));
  const [dirIdx, setDirIdx] = useState(0);
  const [castKey, setCastKey] = useState(0);
  const [touched, setTouched] = useState(Boolean(existing));

  const appearance = useMemo(() => normalizeAppearance(look), [look]);
  const level = existing ? levelFromXp(totalXp(ledger, existing.id)) : 1;
  const classLocked = Boolean(existing) && !isGM;
  const powers = powersOf(classId);
  const valid = name.trim().length >= 2;

  const set = <K extends keyof Appearance>(k: K, v: Appearance[K]) => {
    setTouched(true);
    setLook((a) => normalizeAppearance({ ...a, [k]: v }));
  };
  const chooseClass = (c: ClassId) => {
    if (classLocked) return;
    setClassId(c);
    setWeapon(favoriteWeapon(c));
    if (!touched) setLook(CLASS_LOOK[c]);
  };

  const save = () => {
    if (!valid) return;
    if (existing) {
      updateCharacter(existing.id, { employeeDisplayName: name, title, appearance, weapon });
      if (isGM && classId !== existing.classId) assignClass(existing.id, classId);
      navigate(isGM ? `/character/${existing.id}` : '/mundo');
      return;
    }
    const c = createCharacter({ employeeDisplayName: name, jobTitle, classId, avatarId: 'av_terminal', title, appearance, weapon });
    if (isGM) navigate('/characters');
    else {
      loginAsPlayer(c.id);
      navigate('/mundo');
    }
  };

  const cls = CLASSES[classId];

  return (
    <div className="min-h-screen bg-[#140d0a] bg-[radial-gradient(circle_at_30%_20%,rgba(120,60,30,.35),transparent_55%),radial-gradient(circle_at_80%_90%,rgba(80,40,120,.3),transparent_50%)] font-fell text-parchment">
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-parchment/70 hover:text-parchment">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </button>
        <h1 className="font-tome text-xl font-bold text-gilt sm:text-2xl">{existing ? 'Aparência do Herói' : 'Criar Herói'}</h1>
        <span className="hidden text-xs italic text-parchment/60 sm:block">Season 1 · A Era das Guildas</span>
      </header>

      <main className="mx-auto grid max-w-7xl gap-5 px-4 pb-28 sm:px-8 lg:grid-cols-[320px_1fr_340px]">
        {/* Prévia */}
        <section className="hud-frame flex flex-col items-center gap-4 p-5 lg:sticky lg:top-4 lg:self-start">
          <div className="relative grid h-[264px] w-full place-items-center overflow-hidden rounded-md bg-[radial-gradient(circle_at_50%_70%,rgba(255,200,120,.25),rgba(0,0,0,.55)_70%)]">
            <div className="absolute bottom-6 h-4 w-28 rounded-[50%] bg-black/40 blur-[2px]" />
            <SpritePreview appearance={appearance} size={256} dir={DIRS[dirIdx]} castKey={castKey} />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <IconBtn label="Girar para a esquerda" onClick={() => setDirIdx((d) => (d + 3) % 4)}><RotateCcw className="h-4 w-4" /></IconBtn>
            <IconBtn label="Girar para a direita" onClick={() => setDirIdx((d) => (d + 1) % 4)}><RotateCw className="h-4 w-4" /></IconBtn>
            <IconBtn label="Lançar feitiço" onClick={() => setCastKey((k) => k + 1)}><Wand2 className="h-4 w-4" /></IconBtn>
            <IconBtn label="Visual aleatório" onClick={() => { setTouched(true); setLook(randomAppearance()); }}><Dices className="h-4 w-4" /></IconBtn>
            <IconBtn label="Visual sugerido da classe" onClick={() => setLook(CLASS_LOOK[classId])}><Sparkles className="h-4 w-4" /></IconBtn>
          </div>
          <div className="w-full text-center">
            <p className="font-tome text-lg font-bold text-parchment">{name.trim() || 'Seu herói'}</p>
            <p className="text-sm italic text-parchment/70">{cls.name}{title.trim() ? ` · “${title.trim()}”` : ''}</p>
          </div>
        </section>

        {/* Aparência */}
        <section className="hud-frame min-w-0 space-y-5 p-5">
          <Group title="Corpo">
            <Chips value={appearance.body} options={BODY_OPTIONS} onChange={(v) => set('body', v)} />
          </Group>
          <Group title="Tom de pele">
            <Swatches value={appearance.skin} options={SKIN_OPTIONS} color={(o) => swatch('body', o)} onChange={(v) => set('skin', v)} />
          </Group>
          <Group title="Olhos">
            <Chips value={appearance.eyes} options={EYE_OPTIONS} onChange={(v) => set('eyes', v)} />
          </Group>
          <Group title="Cabelo">
            <Chips value={appearance.hair} options={HAIR_OPTIONS} onChange={(v) => set('hair', v)} />
            <Swatches value={appearance.hairColor} options={HAIR_COLORS} color={(o) => swatch('hair', o)} onChange={(v) => set('hairColor', v)} />
            <Toggle label="Barba" checked={appearance.beard} onChange={(v) => set('beard', v)} />
          </Group>
          <Group title="Traje">
            <Chips value={appearance.outfit} options={OUTFIT_OPTIONS.filter((o) => !o.only || o.only === appearance.body)} onChange={(v) => set('outfit', v)} />
            {appearance.outfit === 'robe' ? (
              <Swatches value={appearance.outfitColor} options={ROBE_COLORS} color={(o) => FIXED[o] ?? '#888'} onChange={(v) => set('outfitColor', v)} />
            ) : (
              <Swatches value={appearance.outfitColor} options={CLOTH_COLORS} color={(o) => swatch('cloth', o)} onChange={(v) => set('outfitColor', v)} />
            )}
          </Group>
          <Group title="Calça">
            <Swatches value={appearance.legsColor} options={CLOTH_COLORS} color={(o) => swatch('cloth', o)} onChange={(v) => set('legsColor', v)} />
          </Group>
          <Group title="Calçado">
            <Chips value={appearance.feet} options={FOOTWEAR_OPTIONS} onChange={(v) => set('feet', v)} />
            <Swatches value={appearance.feetColor} options={CLOTH_COLORS} color={(o) => swatch('cloth', o)} onChange={(v) => set('feetColor', v)} />
          </Group>
          <Group title="Capa">
            <Swatches value={appearance.cape ?? 'none'} options={[{ id: 'none', label: 'Sem capa' }, ...CLOTH_COLORS]} color={(o) => (o === 'none' ? 'none' : swatch('cloth', o))} onChange={(v) => set('cape', v === 'none' ? null : v)} />
          </Group>
          <Group title="Chapéu de mago">
            <Swatches value={appearance.hat ?? 'none'} options={[{ id: 'none', label: 'Sem chapéu' }, ...HAT_COLORS]} color={(o) => (o === 'none' ? 'none' : FIXED[o] ?? '#888')} onChange={(v) => set('hat', v === 'none' ? null : v)} />
          </Group>
          <Group title="Acessórios">
            <Toggle label="Óculos redondos" checked={appearance.glasses} onChange={(v) => set('glasses', v)} />
          </Group>
        </section>

        {/* Identidade, classe e poderes */}
        <section className="space-y-5">
          <div className="hud-frame space-y-3 p-5">
            <Field label="Nome do herói" id="cc-name" value={name} onChange={setName} placeholder="Ex.: Ana" max={40} />
            {!existing && <Field label="Cargo de referência" id="cc-job" value={jobTitle} onChange={setJobTitle} placeholder="Ex.: Técnico de TI" max={60} />}
            <Field label="Título (opcional)" id="cc-title" value={title} onChange={setTitle} placeholder="Ex.: Caçadora de Bugs" max={40} />
          </div>

          <div className="hud-frame p-5">
            <h2 className="flex items-center gap-2 font-tome text-sm font-bold uppercase tracking-widest text-gilt">
              Classe {classLocked && <Lock className="h-3.5 w-3.5" aria-label="Definida pelo Mestre" />}
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {CLASS_LIST.map((c) => (
                <button
                  key={c.id}
                  disabled={classLocked && c.id !== classId}
                  aria-pressed={classId === c.id}
                  onClick={() => chooseClass(c.id)}
                  className={`rounded-md border px-2 py-2 text-left text-sm transition disabled:opacity-35 ${classId === c.id ? 'border-gilt bg-gilt/15 text-parchment' : 'border-gilt/25 text-parchment/80 hover:border-gilt/60'}`}
                >
                  <span className="flex items-center gap-1.5">
                    <WeaponIcon weapon={favoriteWeapon(c.id)} size={24} className="shrink-0" />
                    <span className="block font-tome text-xs font-bold leading-tight">{c.name}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs uppercase tracking-widest text-gilt/80">Arma inicial · elemento {ELEMENT_LABEL[cls.element]}</p>
            <div className="mt-1.5 grid gap-2" role="radiogroup" aria-label="Arma inicial">
              {CLASS_WEAPONS[classId].map((wid) => {
                const w = weaponStats(classId, wid);
                return (
                  <button
                    key={wid}
                    role="radio"
                    aria-checked={weapon === wid}
                    onClick={() => setWeapon(wid)}
                    className={`flex items-center gap-3 rounded-md border p-2 text-left transition ${weapon === wid ? 'border-gilt bg-gilt/15' : 'border-gilt/25 hover:border-gilt/60'}`}
                  >
                    <WeaponIcon weapon={wid} size={40} className="shrink-0" />
                    <span className="min-w-0 text-sm">
                      <span className="block font-tome font-bold text-parchment">
                        {WEAPON_TYPES[wid].type} {w.favorite && <span className="ml-1 text-xs text-gilt">★ favorita +10%</span>}
                      </span>
                      <span className="block text-parchment/70">{w.range === 'melee' ? 'Corpo a corpo' : 'À distância'} · dano {w.damage} · {Math.round(10 / w.interval) / 10} golpes/s</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-xs text-parchment/55">Os poderes são da classe. A arma muda só o ataque básico; dá para trocar depois no Ferreiro da vila.</p>
            <p className="mt-3 text-sm italic text-parchment/75">{cls.tagline} {cls.specialization}.</p>
            <p className="mt-1 text-xs text-parchment/55">
              {classLocked ? 'A classe é definida pelo Mestre da Guilda.' : existing ? 'Como Mestre, você pode reatribuir a classe.' : 'Depois de criada, só o Mestre altera a classe.'}
            </p>
          </div>

          <div className="hud-frame p-5">
            <h2 className="font-tome text-sm font-bold uppercase tracking-widest text-gilt">Poderes da classe</h2>
            <ul className="mt-3 space-y-3">
              {powers.map((p) => {
                const open = isUnlocked(p, level);
                return (
                  <li key={p.id} className={`flex gap-3 rounded-md border p-3 ${open ? 'border-gilt/40 bg-black/25' : 'border-gilt/15 bg-black/15 opacity-75'}`}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-gilt/40 bg-black/40" style={{ boxShadow: open ? `0 0 12px ${p.color}55` : undefined }}>
                      {open ? <PowerIcon power={p} /> : <Lock className="h-4 w-4 text-parchment/50" />}
                    </span>
                    <div className="min-w-0">
                      <p className="font-tome text-sm font-bold text-parchment">
                        {p.name} {p.ultimate && <span className="ml-1 rounded border border-gilt/50 px-1 text-[10px] text-gilt">SUPREMO</span>}
                      </p>
                      <p className="text-sm leading-snug text-parchment/80">{p.effect}</p>
                      <p className="mt-1 text-xs italic text-parchment/55">
                        {open ? 'Liberado' : `Nível ${p.unlockLevel}`} · {p.mana} de mana · recarga {p.cooldown}s · Na TI: {p.realSkill}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs italic text-parchment/50">Poderes do jogo não certificam competência nem mudam cargo.</p>
          </div>
        </section>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-10 border-t border-gilt/30 bg-[#1d110b]/95 px-4 py-3 backdrop-blur" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
        <div className="mx-auto flex max-w-7xl items-center justify-end gap-3">
          {!valid && <span className="mr-auto text-sm italic text-parchment/60">Dê um nome ao herói para continuar.</span>}
          <button onClick={() => navigate(-1)} className="rounded-md border border-gilt/40 px-4 py-2 text-sm text-parchment hover:bg-white/5">Cancelar</button>
          <button
            onClick={save}
            disabled={!valid}
            className="rounded-md border-2 border-gilt bg-gradient-to-b from-[#7a3a17] to-[#3b1709] px-5 py-2 font-tome text-sm font-bold text-gilt shadow-[0_4px_14px_rgba(0,0,0,.5)] transition hover:brightness-110 disabled:opacity-40"
          >
            {existing ? 'Salvar aparência' : 'Criar herói'}
          </button>
        </div>
      </footer>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 font-tome text-sm font-bold uppercase tracking-widest text-gilt">{title}</legend>
      {children}
    </fieldset>
  );
}

function Chips<T extends string>({ value, options, onChange }: { value: T; options: Array<{ id: T; label: string }>; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-full border px-3 py-1 text-sm transition ${value === o.id ? 'border-gilt bg-gilt/20 text-parchment' : 'border-gilt/25 text-parchment/75 hover:border-gilt/60'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Swatches({ value, options, color, onChange }: { value: string; options: Array<{ id: string; label: string }>; color: (id: string) => string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const c = color(o.id);
        return (
          <button
            key={o.id}
            aria-pressed={value === o.id}
            aria-label={o.label}
            title={o.label}
            onClick={() => onChange(o.id)}
            className={`grid h-8 w-8 place-items-center rounded-full border-2 transition ${value === o.id ? 'scale-110 border-gilt' : 'border-black/40 hover:border-gilt/60'}`}
            style={{ background: c === 'none' ? 'repeating-linear-gradient(45deg,#3a2a20 0 4px,#24170f 4px 8px)' : c }}
          >
            {c === 'none' && <span className="text-xs text-parchment/70">✕</span>}
          </button>
        );
      })}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-parchment/85">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#c9a24a]" />
      {label}
    </label>
  );
}

function Field({ label, id, value, onChange, placeholder, max }: { label: string; id: string; value: string; onChange: (v: string) => void; placeholder: string; max: number }) {
  return (
    <label htmlFor={id} className="block text-sm">
      <span className="mb-1 block font-tome text-xs font-bold uppercase tracking-widest text-gilt">{label}</span>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={max}
        className="w-full rounded-md border border-gilt/40 bg-black/40 px-3 py-2 font-sans text-sm text-parchment placeholder:text-parchment/35 focus:border-gilt focus:outline-none"
      />
    </label>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="grid h-9 w-9 place-items-center rounded-full border border-gilt/50 bg-black/30 text-gilt transition hover:bg-gilt/15">
      {children}
    </button>
  );
}
