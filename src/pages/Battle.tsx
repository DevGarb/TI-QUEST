import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Footprints, Lock, ScrollText, Shield, Skull, Sparkles, Swords, Zap } from 'lucide-react';
import {
  act, BASIC_ACTIONS, canUse, createBattle, intentOf, powerById, STATUS_INFO,
  type BattleAction, type BattleEvent, type BattleState, type Status,
} from '../domain/battle';
import { monsterFromQuest } from '../domain/monsters';
import { ELEMENT_LABEL, isUnlocked, powersOf, type Power } from '../domain/powers';
import { CLASS_LOOK } from '../domain/appearance';
import type { Character, Quest } from '../domain/types';
import SpritePreview from '../components/SpritePreview';
import PowerIcon from '../components/PowerIcon';
import { BattleVfx, type Pt } from '../game/battleVfx';
import { makeMonsterSheet, MONSTER_FRAME } from '../game/monsterArt';
import type { MonsterArchetypeId } from '../domain/monsters';
import { useGame } from '../store/gameStore';

type View = { heroHp: number; heroShield: number; energy: number; monHp: number; monShield: number };
const viewOf = (s: BattleState): View => ({ heroHp: s.hero.hp, heroShield: s.hero.shield, energy: s.hero.energy, monHp: s.monster.hp, monShield: s.monster.shield });

/** Momento do impacto de cada efeito (ms) — o dano aparece junto com o golpe. */
const IMPACT: Record<string, number> = {
  golpe: 300, deploy: 430, fluxo: 680, selo: 520, grande_automacao: 860, portal: 320, chamado_guilda: 520, oraculo: 450, diagnostico: 350,
  firewall: 250, reparo: 300, bastiao: 450, testes: 350, golem: 550, review: 400, mentoria: 350, contingencia: 350, defesa: 200,
};

const DIFFICULTY_LABEL: Record<Quest['difficulty'], string> = { EASY: 'Fraco', MEDIUM: 'Comum', HARD: 'Perigoso', BOSS: 'Chefe' };
const TOUCH = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

export type BattleResult = 'WON' | 'LOST' | 'FLED';

export default function BattleScreen({ quest, character, level, practice, onExit }: {
  quest: Quest; character: Character; level: number; practice: boolean; onExit: (result: BattleResult) => void;
}) {
  const recordBattle = useGame((s) => s.recordBattle);
  const [seed, setSeed] = useState(() => (Date.now() ^ (Math.random() * 1e9)) >>> 0);
  const initial = useMemo(() => createBattle({ character, level, monster: monsterFromQuest(quest), seed, practice }), [character, level, quest, seed, practice]);
  const [state, setState] = useState(initial);
  const [view, setView] = useState<View>(() => viewOf(initial));
  const [busy, setBusy] = useState(false);
  const [castKey, setCastKey] = useState(0);
  const [roll, setRoll] = useState<Extract<BattleEvent, { t: 'roll' }> | null>(null);
  const [banner, setBanner] = useState<{ text: string; color: string; foe?: boolean } | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [result, setResult] = useState<BattleResult | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);

  const arenaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const foeRef = useRef<HTMLDivElement>(null);
  const vfx = useRef<BattleVfx | null>(null);
  const alive = useRef(true);
  const recorded = useRef(false);

  useEffect(() => {
    setState(initial);
    setView(viewOf(initial));
    setResult(null);
    setHint(null);
    recorded.current = false;
  }, [initial]);

  useLayoutEffect(() => {
    alive.current = true;
    const c = canvasRef.current;
    if (!c) return;
    const fx = new BattleVfx(c, (p) => {
      const d = Math.min(14, p);
      arenaRef.current?.animate?.(
        [{ transform: 'translate(0,0)' }, { transform: `translate(${-d}px,${d / 2}px)` }, { transform: `translate(${d}px,${-d / 2}px)` }, { transform: `translate(${-d / 2}px,0)` }, { transform: 'translate(0,0)' }],
        { duration: 320, easing: 'ease-out' },
      );
    });
    vfx.current = fx;
    const onResize = () => fx.resize();
    window.addEventListener('resize', onResize);
    return () => {
      alive.current = false;
      window.removeEventListener('resize', onResize);
      fx.destroy();
    };
  }, []);

  const center = useCallback((el: HTMLElement | null): Pt => {
    const arena = arenaRef.current?.getBoundingClientRect();
    const r = el?.getBoundingClientRect();
    if (!arena || !r) return { x: 0, y: 0 };
    return { x: r.left - arena.left + r.width / 2, y: r.top - arena.top + r.height * 0.55 };
  }, []);

  const finish = useCallback(
    (res: BattleResult, s: BattleState) => {
      if (!recorded.current) {
        recorded.current = true;
        recordBattle({ characterId: character.id, questId: quest.id, result: res, turns: s.turn, practice });
      }
      if (res === 'FLED') onExit('FLED');
      else window.setTimeout(() => alive.current && setResult(res), 900);
    },
    [recordBattle, character.id, quest.id, practice, onExit],
  );

  const play = useCallback(
    async (events: BattleEvent[], prev: BattleState) => {
      const fx = vfx.current;
      const v = viewOf(prev);
      const push = () => alive.current && setView({ ...v });
      let monsterPhase = false;
      let tail = 0;
      for (const e of events) {
        if (!alive.current) return;
        const hero = center(heroRef.current);
        const foe = center(foeRef.current);
        switch (e.t) {
          case 'action': {
            setHint(null);
            setBanner({ text: e.name, color: e.color });
            setCastKey((k) => k + 1);
            const dur = fx?.play(e.id, hero, foe, e.color) ?? 400;
            const impact = IMPACT[e.id] ?? 350;
            await sleep(impact);
            tail = Math.max(0, dur - impact);
            break;
          }
          case 'roll':
            setRoll(e);
            await sleep(e.auto ? 150 : 380);
            break;
          case 'damage': {
            const target = e.target;
            if (target === 'monster' && monsterPhase && e.source === 'Golem') await sleep((fx?.play('golem_hit', hero, foe, '#ffb347') ?? 300) * 0.7);
            if (target === 'monster' && e.source === 'Fluxo') fx?.play('dot', hero, foe, '#b066ff');
            const at = target === 'monster' ? foe : hero;
            if (target === 'monster') {
              v.monShield = Math.max(0, v.monShield - e.absorbed);
              v.monHp = Math.max(0, v.monHp - e.amount);
            } else {
              v.heroShield = Math.max(0, v.heroShield - e.absorbed);
              v.heroHp = Math.max(0, v.heroHp - e.amount);
            }
            push();
            if (e.amount > 0) hitFlash(target === 'monster' ? foeRef.current : heroRef.current, target);
            if (e.absorbed > 0) fx?.text(`${e.absorbed} bloqueado`, { x: at.x, y: at.y - 40 }, '#9cc9ff', 18);
            if (e.amount > 0) fx?.text(`-${e.amount}`, at, target === 'hero' ? '#ff6b6b' : e.crit ? '#ffd36b' : '#ffffff', e.crit ? 38 : 28);
            if (e.weak) fx?.text('PONTO FRACO', { x: at.x, y: at.y - 70 }, '#7ef0ff', 16);
            if (e.crit && target === 'monster') fx?.text('CRÍTICO!', { x: at.x, y: at.y - 95 }, '#ffd36b', 20);
            await sleep(target === 'monster' ? 260 : 220);
            break;
          }
          case 'miss':
            fx?.text('ERROU', foe, '#c9c3b2', 24);
            await sleep(300);
            break;
          case 'heal':
            v.heroHp += e.amount;
            push();
            if (e.amount > 0) fx?.text(`+${e.amount}`, hero, '#8affc1', 28);
            await sleep(200);
            break;
          case 'shield': {
            if (e.target === 'hero') v.heroShield += e.amount;
            else v.monShield += e.amount;
            push();
            fx?.text(`+${e.amount} escudo`, e.target === 'hero' ? hero : foe, '#9cc9ff', 20);
            await sleep(180);
            break;
          }
          case 'energy':
            v.energy += e.amount;
            push();
            break;
          case 'status':
            if (!e.removed) {
              const info = STATUS_INFO[e.status];
              const at = e.target === 'hero' ? hero : foe;
              fx?.text(info.label, { x: at.x, y: at.y - 110 }, info.good ? '#ffd36b' : '#d3a8f5', 17, 1100);
              await sleep(120);
            }
            break;
          case 'reveal':
            fx?.text(`Fraqueza: ${ELEMENT_LABEL[e.weakness]}`, { x: foe.x, y: foe.y - 150 }, '#7ef0ff', 20, 1500);
            break;
          case 'hint':
            setHint(e.text);
            break;
          case 'intent': {
            if (!monsterPhase) await sleep(tail + 350);
            monsterPhase = true;
            tail = 0;
            v.monShield = 0;
            setBanner({ text: e.name, color: e.kind === 'critical' ? '#ff4d4d' : '#ff9f6b', foe: true });
            const id = e.kind === 'attack' ? 'monster_attack' : e.kind === 'critical' ? 'monster_critical' : e.kind === 'debuff' ? 'monster_debuff' : 'monster_guard';
            const color = e.kind === 'debuff' ? '#b066ff' : e.kind === 'guard' ? '#9aa3b5' : '#ff4d4d';
            fx?.play(id, hero, foe, color);
            await sleep(e.kind === 'debuff' ? 430 : e.kind === 'critical' ? 220 : 160);
            break;
          }
          case 'stunned':
            if (!monsterPhase) await sleep(tail + 350);
            monsterPhase = true;
            tail = 0;
            setBanner({ text: 'Preso! Perde a ação', color: '#ffe680', foe: true });
            fx?.play('stun', hero, foe, '#ffe680');
            await sleep(700);
            break;
          case 'cancelled':
            fx?.play('cancel', hero, foe, '#ff9f6b');
            await sleep(600);
            break;
          case 'turn':
            v.heroShield = 0;
            push();
            break;
          case 'end':
            if (e.result === 'won') fx?.play('victory', hero, foe, '#ffe680');
            break;
        }
      }
      await sleep(Math.min(tail, 600) + 150);
    },
    [center],
  );

  const doAction = useCallback(
    async (action: BattleAction) => {
      if (busy || state.phase !== 'hero') return;
      const next = act(state, action);
      if (next === state) return;
      setBusy(true);
      await play(next.events, state);
      if (!alive.current) return;
      setState(next);
      setView(viewOf(next));
      setRoll(null);
      setBanner(null);
      setBusy(false);
      if (next.phase === 'won') finish('WON', next);
      else if (next.phase === 'lost') finish('LOST', next);
      else if (next.phase === 'fled') finish('FLED', next);
    },
    [busy, state, play, finish],
  );

  const classPowers = useMemo(() => powersOf(character.classId), [character.classId]);

  // Teclas: 1–4 poderes, Q golpe, W defender.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (result) return;
      const n = Number(e.key);
      if (n >= 1 && n <= classPowers.length) doAction({ type: 'power', powerId: classPowers[n - 1]!.id });
      else if (e.key === 'q' || e.key === 'Q') doAction({ type: 'golpe' });
      else if (e.key === 'w' || e.key === 'W') doAction({ type: 'defesa' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [classPowers, doAction, result]);

  const m = state.monster;
  const h = state.hero;
  const intent = intentOf(m);
  const appearance = character.appearance ?? CLASS_LOOK[character.classId];
  const boss = m.difficulty === 'BOSS';
  const focused = focus ? (focus === 'golpe' || focus === 'defesa' ? { name: BASIC_ACTIONS[focus].name, effect: BASIC_ACTIONS[focus].effect } : powerById(focus)) : null;

  return (
    <div className="fixed inset-0 z-30 overflow-hidden bg-[#0b1020] font-fell text-parchment" role="dialog" aria-label={`Batalha contra ${m.archetype.name}`}>
      {/* Cenário */}
      <div
        ref={arenaRef}
        className="absolute inset-x-0 top-0 bottom-[190px] sm:bottom-[170px]"
      >
        <ArenaBackdrop />

        {/* Monstro */}
        <div className="absolute right-[6%] top-[14%] flex flex-col items-center sm:right-[12%] sm:top-[12%]">
          <Platform />
          <div ref={foeRef} className="relative -mb-[12%]" style={{ order: -1 }}>
            <MonsterSprite id={m.archetype.id} size={boss ? 'min(46vw, 300px)' : 'min(36vw, 230px)'} dead={state.phase === 'won' && !busy} />
          </div>
        </div>

        {/* Herói */}
        <div className="absolute bottom-[4%] left-[4%] flex flex-col items-center sm:left-[12%]">
          <div ref={heroRef} className="relative -mb-[14%]">
            <SpritePreview appearance={appearance} size={heroSize()} dir="right" mode="idle" castKey={castKey} fallen={state.phase === 'lost' && !busy} />
            {state.hero.statuses.some((s) => s.id === 'golem') && (
              <div className="absolute -right-[40%] bottom-[6%] opacity-95" style={{ filter: 'hue-rotate(150deg) saturate(1.2)' }}>
                <MonsterSprite id="api503" size="min(16vw, 96px)" />
              </div>
            )}
          </div>
          <Platform />
        </div>

        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />

        {/* Cartão do monstro */}
        <div className="absolute left-2 top-2 w-[min(60vw,340px)] sm:left-6 sm:top-6" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="hud-frame px-3 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate font-tome text-sm font-bold sm:text-base">{m.archetype.name}</p>
              <span className={`shrink-0 rounded border px-1.5 font-tome text-[10px] ${boss ? 'border-[#b06be8] text-[#d3a8f5]' : 'border-gilt/50 text-gilt'}`}>{DIFFICULTY_LABEL[m.difficulty]}</span>
            </div>
            <p className="truncate text-xs italic text-parchment/70" title={m.title}>Chamado: {m.title}</p>
            <Bar value={view.monHp} max={m.maxHp} shield={view.monShield} color="from-[#c0392b] to-[#ff7a59]" label="Integridade do monstro" />
            <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px]">
              <span className="text-parchment/70">Fraqueza:</span>
              <span className={m.revealed ? 'font-bold text-[#7ef0ff]' : 'text-parchment/50'}>{m.revealed ? ELEMENT_LABEL[m.archetype.weakness] : '???'}</span>
              <Statuses list={m.statuses} />
            </div>
            {state.phase === 'hero' && (
              <div className={`mt-1.5 flex items-center gap-1.5 rounded border px-2 py-1 text-xs ${intent.kind === 'critical' ? 'border-[#ff4d4d]/70 bg-[#ff4d4d]/10 text-[#ffb3b3]' : 'border-gilt/30 bg-black/20'}`} aria-label="Próxima ação do monstro">
                <IntentIcon kind={intent.kind} />
                <span className="truncate">
                  Próxima: <b>{intent.name}</b>
                  {intent.kind === 'guard' ? ` (+${intent.amount} escudo)` : ` (${intent.amount}${intent.debuff ? ` + ${STATUS_INFO[intent.debuff].label}` : ''})`}
                </span>
                {m.statuses.some((s) => s.id === 'atordoado') && <span className="ml-auto shrink-0 text-[#ffe680]">preso</span>}
              </div>
            )}
          </div>
        </div>

        {/* Cartão do herói */}
        <div className="absolute bottom-3 right-2 w-[min(54vw,320px)] sm:bottom-8 sm:right-6">
          <div className="hud-frame px-3 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate font-tome text-sm font-bold sm:text-base">{h.name}</p>
              <span className="shrink-0 font-tome text-xs text-gilt">Nv {h.level}</span>
            </div>
            <Bar value={view.heroHp} max={h.maxHp} shield={view.heroShield} color="from-[#2f9d5a] to-[#8affc1]" label="Sua integridade" />
            <div className="mt-1 flex items-center gap-1" aria-label={`Energia ${view.energy} de ${h.maxEnergy}`}>
              <Zap className="h-3.5 w-3.5 text-[#ffd36b]" aria-hidden />
              {Array.from({ length: h.maxEnergy }, (_, i) => (
                <span key={i} className={`h-2.5 w-3 rounded-sm border ${i < view.energy ? 'border-[#ffd36b] bg-[#ffd36b] shadow-[0_0_6px_#ffd36b]' : 'border-gilt/40 bg-black/40'}`} />
              ))}
              <span className="ml-1 text-[11px] text-parchment/70">{view.energy}/{h.maxEnergy}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1"><Statuses list={h.statuses} /></div>
          </div>
        </div>

        {/* Faixa da ação */}
        {banner && (
          <div className="pointer-events-none absolute inset-x-0 top-[38%] flex justify-center">
            <div className="hud-frame px-4 py-1.5 font-tome text-sm font-bold sm:text-base" style={{ boxShadow: `0 0 26px ${banner.color}88`, color: banner.color }}>
              {banner.foe ? '☠ ' : ''}{banner.text}
            </div>
          </div>
        )}

        {/* d20 */}
        {roll && (
          <div className="pointer-events-none absolute inset-x-0 top-[50%] flex justify-center">
            <D20 roll={roll} />
          </div>
        )}

        {practice && (
          <div className="absolute right-2 top-2 hidden rounded border border-[#7ef0ff]/50 bg-black/50 px-2 py-0.5 font-tome text-[10px] uppercase tracking-widest text-[#7ef0ff] sm:block">
            Treino · todos os poderes
          </div>
        )}
      </div>

      {/* Painel de ações */}
      <div className="absolute inset-x-0 bottom-0 h-[190px] border-t-2 border-gilt/60 bg-gradient-to-b from-[#3a1a0c] to-[#1c0b05] px-2 pt-2 sm:h-[170px] sm:px-6" style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}>
        <div className="mx-auto flex h-full max-w-6xl gap-4">
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="mb-1.5 min-h-[2.5em] text-[13px] leading-snug text-parchment/85 sm:text-sm" aria-live="polite">
              {hint ? <span className="text-[#7ef0ff]">🔮 {hint}</span> : focused ? <><b className="text-gilt">{focused.name}:</b> {focused.effect}</> : busy ? '…' : TOUCH ? 'Escolha sua ação. Toque e segure um poder para ler o efeito.' : 'Escolha sua ação. Teclas 1–4 para poderes, Q golpe, W defender.'}
            </p>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
              <ActionButton label="Golpe" sub="Q" onClick={() => doAction({ type: 'golpe' })} onFocus={() => setFocus('golpe')} disabled={busy || state.phase !== 'hero'} icon={<Swords className="h-5 w-5 text-parchment" />} />
              <ActionButton label="Defender" sub="W" onClick={() => doAction({ type: 'defesa' })} onFocus={() => setFocus('defesa')} disabled={busy || state.phase !== 'hero'} icon={<Shield className="h-5 w-5 text-[#cfd8e3]" />} />
              {classPowers.map((p, i) => (
                <PowerButton key={p.id} power={p} index={i} state={state} level={level} practice={practice} busy={busy} onUse={() => doAction({ type: 'power', powerId: p.id })} onFocus={() => setFocus(p.id)} />
              ))}
              <ActionButton label="Fugir" sub="vila" onClick={() => doAction({ type: 'fugir' })} onFocus={() => setFocus(null)} disabled={busy || state.phase !== 'hero'} icon={<Footprints className="h-5 w-5 text-parchment/70" />} />
            </div>
          </div>
          <div className="hidden w-72 shrink-0 flex-col md:flex">
            <p className="font-tome text-xs uppercase tracking-widest text-gilt">Registro · Rodada {state.turn}</p>
            <BattleLog lines={state.log} />
          </div>
          <button onClick={() => setShowLog((v) => !v)} className="absolute right-2 top-[-38px] rounded border border-gilt/50 bg-black/60 p-1.5 md:hidden" aria-label="Registro da batalha" aria-expanded={showLog}>
            <ScrollText className="h-4 w-4 text-gilt" />
          </button>
        </div>
      </div>

      {showLog && (
        <div className="absolute inset-x-2 bottom-[200px] max-h-[40%] md:hidden">
          <div className="hud-frame px-3 py-2"><BattleLog lines={state.log} /></div>
        </div>
      )}

      {result && (
        <ResultCard
          result={result}
          monster={m.archetype.name}
          quest={quest.title}
          practice={practice}
          onBack={() => onExit(result)}
          onRetry={() => setSeed((s) => (s * 1103515245 + 12345) >>> 0)}
        />
      )}
    </div>
  );
}

function hitFlash(el: HTMLElement | null, side: 'hero' | 'monster') {
  el?.animate?.(
    side === 'monster'
      ? [{ filter: 'brightness(1)', transform: 'translateX(0)' }, { filter: 'brightness(3) saturate(0)', transform: 'translateX(10px)' }, { filter: 'brightness(1)', transform: 'translateX(-4px)' }, { filter: 'brightness(1)', transform: 'translateX(0)' }]
      : [{ filter: 'none', transform: 'translateX(0)' }, { filter: 'sepia(1) saturate(6) hue-rotate(-40deg) brightness(1.2)', transform: 'translateX(-10px)' }, { filter: 'none', transform: 'translateX(4px)' }, { filter: 'none', transform: 'translateX(0)' }],
    { duration: 340, easing: 'ease-out' },
  );
}

function heroSize() {
  if (typeof window === 'undefined') return 192;
  const portrait = window.innerHeight > window.innerWidth;
  return Math.round(Math.max(140, Math.min(window.innerWidth * (portrait ? 0.44 : 0.2), window.innerHeight * 0.32, 240)));
}

/* ───────────── peças ───────────── */

function ArenaBackdrop() {
  return (
    <div className="absolute inset-0" aria-hidden>
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,#070b18 0%,#14203a 38%,#2a2440 52%,#262b22 53%,#151a12 100%)' }} />
      <div className="absolute inset-0 opacity-70" style={{ backgroundImage: 'radial-gradient(1px 1px at 12% 14%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 34% 8%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 58% 20%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 76% 6%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 90% 28%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 22% 34%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 47% 30%,#cfe 50%,transparent 51%)' }} />
      <div className="absolute right-[18%] top-[6%] h-16 w-16 rounded-full bg-[#f6e3a1] opacity-80 shadow-[0_0_60px_20px_rgba(246,227,161,.25)]" />
      {/* Torre do Arauto ao fundo */}
      <div className="absolute bottom-[47%] left-[46%] h-[34%] w-[7%] bg-[#0d1222]" style={{ clipPath: 'polygon(15% 100%,15% 18%,0 18%,50% 0,100% 18%,85% 18%,85% 100%)' }} />
      <div className="absolute bottom-[47%] left-[49.2%] h-[3%] w-[0.8%] bg-[#ffb347] shadow-[0_0_12px_#ffb347]" style={{ marginBottom: '18%' }} />
      <div className="absolute bottom-[47%] left-0 h-[10%] w-full bg-[#0f1520]" style={{ clipPath: 'polygon(0 100%,0 40%,8% 20%,15% 55%,24% 10%,33% 50%,41% 30%,52% 60%,60% 15%,70% 45%,80% 25%,90% 50%,100% 20%,100% 100%)' }} />
      <div className="absolute inset-x-0 bottom-0 h-[47%] opacity-40" style={{ backgroundImage: 'repeating-linear-gradient(90deg,rgba(0,0,0,.25) 0 2px,transparent 2px 64px),repeating-linear-gradient(0deg,rgba(0,0,0,.25) 0 2px,transparent 2px 40px)' }} />
    </div>
  );
}

function Platform() {
  return <div className="h-[clamp(30px,6vw,56px)] w-[clamp(170px,30vw,330px)] rounded-[50%] border-2 border-[#5c5a4a]/70 bg-[radial-gradient(ellipse_at_center,#4a4a3c_0%,#2c2c22_60%,#1a1a14_100%)] shadow-[0_10px_30px_rgba(0,0,0,.6)]" aria-hidden />;
}

function MonsterSprite({ id, size, dead = false }: { id: MonsterArchetypeId; size: string; dead?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext?.('2d');
    const sheet = makeMonsterSheet(id);
    if (!c || !g || !sheet) return;
    g.imageSmoothingEnabled = false;
    let f = 0;
    const draw = () => {
      g.clearRect(0, 0, MONSTER_FRAME, MONSTER_FRAME);
      g.drawImage(sheet, f * MONSTER_FRAME, 0, MONSTER_FRAME, MONSTER_FRAME, 0, 0, MONSTER_FRAME, MONSTER_FRAME);
      f = 1 - f;
    };
    draw();
    const t = window.setInterval(draw, 480);
    return () => window.clearInterval(t);
  }, [id]);
  return (
    <canvas
      ref={ref}
      width={MONSTER_FRAME}
      height={MONSTER_FRAME}
      className={`[image-rendering:pixelated] ${dead ? 'animate-[battle-dissolve_1.2s_forwards]' : 'animate-[battle-float_2.4s_ease-in-out_infinite]'}`}
      style={{ width: size, height: size }}
      aria-hidden
    />
  );
}

function Bar({ value, max, shield, color, label }: { value: number; max: number; shield: number; color: string; label: string }) {
  const pct = Math.max(0, Math.min(1, value / max));
  return (
    <div className="mt-1.5">
      <div className="relative h-3 overflow-hidden rounded-full bg-black/60 ring-1 ring-gilt/40" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemax={max}>
        <div className={`h-full bg-gradient-to-r ${color} transition-[width] duration-300`} style={{ width: `${pct * 100}%` }} />
        {shield > 0 && <div className="absolute inset-y-0 right-0 bg-[#9cc9ff]/60" style={{ width: `${Math.min(1, shield / max) * 100}%` }} />}
      </div>
      <div className="mt-0.5 flex justify-between text-[11px] text-parchment/75">
        <span>{value}/{max}</span>
        {shield > 0 && <span className="text-[#9cc9ff]">🛡 {shield}</span>}
      </div>
    </div>
  );
}

function Statuses({ list }: { list: Status[] }) {
  const grouped = new Map<Status['id'], { n: number; turns: number; value: number }>();
  for (const s of list) {
    const g = grouped.get(s.id);
    grouped.set(s.id, g ? { n: g.n + 1, turns: Math.max(g.turns, s.turns), value: g.value + s.value } : { n: 1, turns: s.turns, value: s.value });
  }
  return (
    <>
      {[...grouped.entries()].map(([id, g]) => {
        const info = STATUS_INFO[id];
        const charges = id === 'critico' || id === 'revisado';
        return (
          <span key={id} title={info.description} className={`rounded px-1.5 py-px text-[10px] font-bold ${info.good ? 'bg-[#ffd36b]/20 text-[#ffd36b]' : 'bg-[#b066ff]/25 text-[#e0c3ff]'}`}>
            {info.label}{g.n > 1 ? ` ×${g.n}` : ''}{charges ? ` (${g.value})` : g.turns < 99 ? ` ${g.turns}r` : ''}
          </span>
        );
      })}
    </>
  );
}

function IntentIcon({ kind }: { kind: string }) {
  if (kind === 'critical') return <Skull className="h-4 w-4 shrink-0 text-[#ff4d4d]" aria-hidden />;
  if (kind === 'guard') return <Shield className="h-4 w-4 shrink-0 text-[#9aa3b5]" aria-hidden />;
  if (kind === 'debuff') return <Sparkles className="h-4 w-4 shrink-0 text-[#d3a8f5]" aria-hidden />;
  return <Swords className="h-4 w-4 shrink-0 text-[#ff9f6b]" aria-hidden />;
}

function D20({ roll }: { roll: Extract<BattleEvent, { t: 'roll' }> }) {
  const color = roll.crit ? '#ffd36b' : roll.hit ? '#8affc1' : '#c9c3b2';
  return (
    <div className="flex animate-[battle-pop_0.3s] items-center gap-2 rounded-lg bg-black/60 px-3 py-1.5 ring-1 ring-gilt/40">
      <svg viewBox="0 0 40 40" className="h-11 w-11" aria-hidden>
        <polygon points="20,2 37,11 37,29 20,38 3,29 3,11" fill="#1d1410" stroke={color} strokeWidth="2.5" />
        <polygon points="20,8 31,27 9,27" fill="none" stroke={color} strokeOpacity=".45" strokeWidth="1.2" />
        <text x="20" y="25" textAnchor="middle" fontSize="13" fontWeight="bold" fill={color} fontFamily="Georgia, serif">{roll.auto ? '★' : roll.d20}</text>
      </svg>
      <div className="text-xs leading-tight">
        {roll.auto ? <p className="font-bold" style={{ color }}>Crítico garantido</p> : (
          <>
            <p className="text-parchment/80">d20 {roll.d20} + {roll.bonus} = <b style={{ color }}>{roll.total}</b></p>
            <p className="text-parchment/60">defesa {roll.target} · <b style={{ color }}>{roll.crit ? 'CRÍTICO' : roll.hit ? 'acertou' : 'errou'}</b></p>
          </>
        )}
      </div>
    </div>
  );
}

function ActionButton({ label, sub, icon, onClick, onFocus, disabled }: { label: string; sub: string; icon: ReactNode; onClick: () => void; onFocus: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      onMouseEnter={onFocus}
      onContextMenu={(e) => { e.preventDefault(); onFocus(); }}
      onFocus={onFocus}
      disabled={disabled}
      className="hud-frame flex h-[58px] flex-col items-center justify-center gap-0.5 !rounded-md px-1 text-[11px] leading-none transition enabled:hover:brightness-125 disabled:opacity-50 sm:h-[64px] sm:text-xs"
    >
      {icon}
      <span className="truncate">{label}</span>
      <span className="font-tome text-[9px] text-parchment/50">{sub}</span>
    </button>
  );
}

function PowerButton({ power, index, state, level, practice, busy, onUse, onFocus }: {
  power: Power; index: number; state: BattleState; level: number; practice: boolean; busy: boolean; onUse: () => void; onFocus: () => void;
}) {
  const open = practice || isUnlocked(power, level);
  const usable = open && !busy && canUse(state, power.id);
  return (
    <button
      onClick={onUse}
      onMouseEnter={onFocus}
      onContextMenu={(e) => { e.preventDefault(); onFocus(); }}
      onFocus={onFocus}
      disabled={!usable}
      aria-label={open ? `${power.name}, custa ${power.energy} de energia (tecla ${index + 1})` : `${power.name}: libera no nível ${power.unlockLevel}`}
      className="hud-frame relative flex h-[58px] flex-col items-center justify-center gap-0.5 !rounded-md px-1 text-[11px] leading-none transition enabled:hover:brightness-125 disabled:opacity-50 sm:h-[64px] sm:text-xs"
      style={usable ? { boxShadow: `inset 0 0 14px ${power.color}55, 0 0 10px ${power.color}33` } : undefined}
    >
      {open ? <PowerIcon power={power} className="h-5 w-5" /> : <Lock className="h-4 w-4 text-parchment/50" />}
      <span className="w-full truncate text-center">{power.name.split(' ').slice(-1)[0]}</span>
      <span className="flex gap-0.5" aria-hidden>
        {open ? Array.from({ length: power.energy }, (_, i) => <span key={i} className="h-1.5 w-1.5 rounded-full bg-[#ffd36b]" />) : <span className="font-tome text-[9px] text-gilt/80">Nv{power.unlockLevel}</span>}
      </span>
      <span className="absolute left-1 top-0.5 font-tome text-[9px] text-parchment/50">{index + 1}</span>
      {power.ultimate && open && <span className="absolute right-1 top-0.5 text-[9px] text-[#ffd36b]">★</span>}
    </button>
  );
}

function BattleLog({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);
  return (
    <div ref={ref} className="mt-1 max-h-[130px] flex-1 space-y-0.5 overflow-y-auto pr-1 text-[13px] leading-snug text-parchment/80">
      {lines.slice(-14).map((l, i) => <p key={`${i}-${l}`}>{l}</p>)}
    </div>
  );
}

function ResultCard({ result, monster, quest, practice, onBack, onRetry }: { result: BattleResult; monster: string; quest: string; practice: boolean; onBack: () => void; onRetry: () => void }) {
  const won = result === 'WON';
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/60 p-4">
      <div className="hud-frame w-full max-w-md px-6 py-5 text-center" role="alertdialog" aria-label={won ? 'Vitória' : 'Derrota'}>
        <p className={`font-tome text-3xl font-bold ${won ? 'text-gilt' : 'text-[#ff9f6b]'}`}>{won ? 'Vitória!' : 'Derrota'}</p>
        <p className="mt-3 text-[17px] leading-relaxed">
          {won ? `${monster} foi derrotado na arena.` : `${monster} venceu desta vez. Nada foi perdido.`}
        </p>
        <p className="mt-2 text-sm italic text-parchment/75">
          {practice ? 'Batalha de treino: não fica no histórico de vitórias.' : 'A batalha é recreativa: o XP do chamado só entra quando o Mestre validar a missão real.'}
        </p>
        <p className="mt-1 truncate text-xs text-parchment/60" title={quest}>Chamado: {quest}</p>
        <div className="mt-5 flex justify-center gap-2">
          <button onClick={onRetry} className="rounded border border-gilt/60 px-4 py-1.5 font-tome text-sm text-gilt hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-gilt">
            Lutar de novo
          </button>
          <button onClick={onBack} autoFocus className="rounded border-2 border-gilt bg-gradient-to-b from-[#5a2615] to-[#2c0f07] px-4 py-1.5 font-tome text-sm text-gilt hover:brightness-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-gilt">
            Voltar à vila
          </button>
        </div>
      </div>
    </div>
  );
}
