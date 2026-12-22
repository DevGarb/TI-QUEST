import {
  ATTR_POINTS_PER_LEVEL, COMBAT_ATTRS, GEAR, ITEMS, LIMITS, MATERIAL_IDS, PDI_MILESTONE_POINTS, RARITY_ORDER, SKILL_MAX,
  ATTR_HUNT_RULES, START_ATTR_POINTS, attrSpent, legacySkillCost, validSkillTree, type ClassId,
  DEFAULT_REFINE, REFINE_MATERIAL, REFINE_MAX, WEAPON_TYPES, refineInvested, type RefineTable,
} from './domain.js';

/**
 * Conferência do save recreativo (T99). O navegador manda o estado do herói; o servidor não confia: confere se o
 * que subiu cabe nos créditos de tempo e nas fontes reais (pontos de caça, nível, mês, missões) e desfaz o excesso.
 * Quem joga normal nunca chega perto dos limites (`src/domain/limits.ts`).
 */
type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const int = (v: unknown, min = 0, max = 1e9, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : d);

export type SaveCtx = {
  cid: string;
  prev: Rec | null;
  next: Rec;
  elapsedMin: number;
  valueCredit: number | null;
  /** Valor já ganho hoje (T150): o crédito não passa do teto diário. */
  dayGain?: number;
  materialCredit: number | null;
  /** Pontos de atributo realmente ganhos (mês + marcos + nível + caça/raid). Os 40 do começo entram se começou do zero. */
  attrEarned: number;
  /** Pontos de atributo aceitos da caça e da raid (o save não pode dizer mais que isso). */
  attrHunt?: number;
  /** Maior melhoria de arma ganha em missão aprovada (índice em RARITY_ORDER; 0 = nenhuma). */
  weaponTier: number;
  /** Pontos de habilidade da caça aceitos pelo servidor desde sempre, e a base de quem já tinha antes. */
  huntTotal: number;
  skillBaseline: number | null;
  /** Classe e nível do herói: a Árvore de Skills do save só guarda o que eles permitem. Sem classe, a árvore não é salva. */
  classId?: string;
  level?: number;
  /** Tabela do refino do Ferreiro (a do Mestre). Sem ela, vale a tabela inicial do jogo. */
  refineTable?: RefineTable;
  /** Maior recompensa dos níveis da Masmorra que o herói pode jogar: o crédito de moedas e materiais cresce junto. */
  rewardMult?: number;
};

export type SaveResult = { data: Rec; valueCredit: number; materialCredit: number; skillBaseline: number; flags: { kind: string; detail: Rec }[]; /** Valor aceito neste save (soma no teto do dia). */ gained: number };

const STARTER = { gold: 50, items: { pocao_vida: 3, pocao_mana: 3, elixir: 0 } };
const POTION_IDS = Object.keys(ITEMS) as (keyof typeof ITEMS)[];
const KNOWN_ITEMS = new Set<string>([...POTION_IDS, ...MATERIAL_IDS]);

type Wallet = { gold: number; items: Record<string, number> };
function walletOf(v: unknown, fallback: Wallet | null): Wallet {
  if (!isRec(v)) return fallback ?? { gold: STARTER.gold, items: { ...STARTER.items } };
  const items: Record<string, number> = {};
  if (isRec(v.items)) for (const [k, n] of Object.entries(v.items)) if (KNOWN_ITEMS.has(k)) items[k] = int(n, 0, 100000);
  return { gold: int(v.gold, 0, 100_000_000, fallback?.gold ?? STARTER.gold), items };
}
const gearPrice = (id: string) => (id in GEAR ? GEAR[id as keyof typeof GEAR].price : 0);
const potionValue = (items: Record<string, number>) => POTION_IDS.reduce((n, k) => n + (items[k] ?? 0) * ITEMS[k].price, 0);
const matCount = (items: Record<string, number>) => MATERIAL_IDS.reduce((n, k) => n + (items[k] ?? 0), 0);

export function sanitizeSave(c: SaveCtx): SaveResult {
  const out: Rec = {};
  const flags: SaveResult['flags'] = [];
  const own = (m: unknown): unknown => (isRec(m) ? m[c.cid] : undefined);
  const prevOwn = (k: string): unknown => (c.prev ? own(c.prev[k]) : undefined);

  // ───── equipamentos: só peças do catálogo, sem repetir, vestidas só se forem do espaço e do herói
  let owned: string[] = [];
  let equipped: Record<string, string> = {};
  const prevGear = prevOwn('gear');
  const prevOwned = isRec(prevGear) && Array.isArray(prevGear.owned) ? (prevGear.owned as string[]).filter((id) => id in GEAR) : [];
  const g = own(c.next.gear);
  if (isRec(g)) {
    owned = [...new Set((Array.isArray(g.owned) ? g.owned : []).filter((id): id is string => typeof id === 'string' && id in GEAR))];
    equipped = {};
    if (isRec(g.equipped)) for (const [slot, id] of Object.entries(g.equipped)) if (typeof id === 'string' && owned.includes(id) && GEAR[id as keyof typeof GEAR].slot === slot) equipped[slot] = id;
  }

  // ───── refino do Ferreiro: nível de cada peça e arma (0 a +5). Moedas e materiais gastos ficam "dentro" da
  // peça: entram na conta do valor e dos materiais, então refino que não pagou estoura o crédito e é desfeito.
  const table = c.refineTable ?? DEFAULT_REFINE;
  const a = own(c.next.armory);
  const prevArm = prevOwn('armory');
  const levels = (m: unknown, keep: (id: string) => boolean) => {
    const out: Record<string, number> = {};
    if (isRec(m)) for (const [id, n] of Object.entries(m)) { const l = int(n, 0, REFINE_MAX); if (l > 0 && keep(id)) out[id] = l; }
    return out;
  };
  const isWeapon = (id: string) => id in WEAPON_TYPES;
  const prevGR = levels(isRec(prevGear) ? prevGear.refine : undefined, (id) => prevOwned.includes(id));
  const prevWR = levels(isRec(prevArm) ? prevArm.refine : undefined, isWeapon);
  // Navegador antigo, sem o campo: mantém o que já estava salvo
  const gearR = isRec(g) && g.refine !== undefined ? levels(g.refine, (id) => owned.includes(id)) : levels(prevGR, (id) => !isRec(g) || owned.includes(id));
  const weaponR = isRec(a) && a.refine !== undefined ? levels(a.refine, isWeapon) : { ...prevWR };
  const matOf = (kind: 'g' | 'w', id: string) => (kind === 'w' ? REFINE_MATERIAL.arma : REFINE_MATERIAL[GEAR[id as keyof typeof GEAR].slot]);
  const refGold = (gr: Record<string, number>, wr: Record<string, number>) =>
    [...Object.values(gr), ...Object.values(wr)].reduce((n, l) => n + refineInvested(table, l).gold, 0);
  const refMats = (gr: Record<string, number>, wr: Record<string, number>) => {
    const out: Record<string, number> = {};
    for (const [kind, m] of [['g', gr], ['w', wr]] as const) for (const [id, l] of Object.entries(m)) out[matOf(kind, id)] = (out[matOf(kind, id)] ?? 0) + refineInvested(table, l).materials;
    return out;
  };
  /** Desfaz o refino que subiu neste save, do nível mais alto para baixo, até `enough()` dizer que basta. */
  const undoRefine = (enough: () => boolean, only?: string) => {
    let undone = false;
    for (const [kind, m, before] of [['g', gearR, prevGR], ['w', weaponR, prevWR]] as const) {
      for (const id of Object.keys(m).sort((x, y) => (m[y] ?? 0) - (m[x] ?? 0))) {
        while (!enough() && (m[id] ?? 0) > (before[id] ?? 0) && (!only || matOf(kind, id) === only)) {
          m[id] = (m[id] ?? 0) - 1;
          if (!m[id]) delete m[id];
          undone = true;
        }
      }
    }
    return undone;
  };

  // ───── carteira: valor ganho cabe no crédito de tempo; materiais idem
  const prevWallet = prevOwn('wallets') !== undefined ? walletOf(prevOwn('wallets'), null) : walletOf(undefined, null);
  const rm = Math.max(1, Math.min(5, c.rewardMult ?? 1));
  const minuteCredit = Math.min(LIMITS.value.cap * rm, (c.valueCredit ?? LIMITS.value.cap * rm) + c.elapsedMin * LIMITS.value.perMin * rm);
  const dayLeft = Math.max(0, LIMITS.value.perDay * rm - (c.dayGain ?? 0));
  let credit = Math.min(minuteCredit, dayLeft);
  let valueGained = 0;
  let valueCut = false;
  let mcredit = Math.min(LIMITS.materials.cap * rm, (c.materialCredit ?? LIMITS.materials.cap * rm) + c.elapsedMin * LIMITS.materials.perMin * rm);
  const sentWallet = own(c.next.wallets) !== undefined;
  if (sentWallet || isRec(g) || isRec(a)) {
    const wallet: Wallet = sentWallet ? walletOf(own(c.next.wallets), prevWallet) : { gold: prevWallet.gold, items: { ...prevWallet.items } };
    // Materiais: o que ganhou de cada tipo (na bolsa + dentro das peças refinadas). Gastar um tipo não paga outro.
    const before = refMats(prevGR, prevWR);
    const gainOf = (k: string) => (wallet.items[k] ?? 0) + (refMats(gearR, weaponR)[k] ?? 0) - (prevWallet.items[k] ?? 0) - (before[k] ?? 0);
    const gained = () => MATERIAL_IDS.reduce((n, k) => n + Math.max(0, gainOf(k)), 0);
    let excessM = gained() - mcredit;
    if (excessM > 0) {
      flags.push({ kind: 'materiais_acima_do_tempo', detail: { ganhoTentado: Math.round(excessM + mcredit), credito: Math.round(mcredit) } });
      // 1) refino que subiu sem gastar o material dele; 2) materiais acima do que tinha
      let undone = false;
      for (const k of MATERIAL_IDS) if (gainOf(k) > 0) undone = undoRefine(() => gainOf(k) <= 0 || gained() <= mcredit, k) || undone;
      if (undone) flags.push({ kind: 'refino_sem_pagar', detail: { material: true } });
      excessM = gained() - mcredit;
      for (const k of MATERIAL_IDS) {
        if (excessM <= 0) break;
        const extra = Math.max(0, Math.min(gainOf(k), wallet.items[k] ?? 0));
        const n = Math.min(extra, Math.ceil(excessM));
        if (n > 0) { wallet.items[k] = (wallet.items[k] ?? 0) - n; excessM -= n; }
      }
      mcredit = 0;
    } else {
      mcredit = Math.max(0, mcredit - gained());
    }
    const value = (w: Wallet, gear: string[], gr: Record<string, number>, wr: Record<string, number>) =>
      w.gold + potionValue(w.items) + gear.reduce((n, id) => n + gearPrice(id), 0) + refGold(gr, wr);
    const valueNow = () => value(wallet, owned, gearR, weaponR);
    const valueBefore = value(prevWallet, prevOwned, prevGR, prevWR);
    let excess = valueNow() - valueBefore - credit;
    const attempted = excess + credit;
    if (excess > 0) {
      // 1) tira o ouro; 2) poções acima do que tinha; 3) peças novas, das mais caras; 4) refino que subiu.
      // T150: o aviso guarda o que foi cortado (antes e depois), para a investigação ter rastro.
      const goldSent = wallet.gold;
      const cut = Math.min(wallet.gold, excess);
      wallet.gold -= cut; excess -= cut;
      const potionsCut: Record<string, number> = {};
      for (const k of POTION_IDS) {
        if (excess <= 0) break;
        const extra = Math.max(0, (wallet.items[k] ?? 0) - (prevWallet.items[k] ?? 0));
        const n = Math.min(extra, Math.ceil(excess / ITEMS[k].price));
        if (n > 0) { wallet.items[k] = (wallet.items[k] ?? 0) - n; excess -= n * ITEMS[k].price; potionsCut[k] = n; }
      }
      const gearCut: string[] = [];
      for (const id of owned.filter((x) => !prevOwned.includes(x)).sort((a, b) => gearPrice(b) - gearPrice(a))) {
        if (excess <= 0) break;
        owned = owned.filter((x) => x !== id);
        for (const slot of Object.keys(equipped)) if (equipped[slot] === id) delete equipped[slot];
        delete gearR[id];
        excess -= gearPrice(id);
        gearCut.push(id);
      }
      if (excess > 0 && undoRefine(() => valueNow() - valueBefore - credit <= 0)) {
        flags.push({ kind: 'refino_sem_pagar', detail: { moeda: true } });
      }
      flags.push({ kind: 'valor_acima_do_tempo', detail: {
        ganhoTentado: Math.round(attempted), credito: Math.round(credit), ...(credit >= dayLeft - 0.5 ? { tetoDoDia: true } : {}),
        moedasAntes: prevWallet.gold, moedasEnviadas: goldSent, moedasGravadas: wallet.gold,
        ...(Object.keys(potionsCut).length ? { pocoesCortadas: potionsCut } : {}), ...(gearCut.length ? { pecasRemovidas: gearCut } : {}),
      } });
      valueGained = Math.max(0, valueNow() - valueBefore);
      valueCut = true;
      credit = 0;
    } else {
      valueGained = Math.max(0, valueNow() - valueBefore);
      credit = Math.max(0, credit - valueGained);
    }
    const hadItems = isRec(own(c.next.wallets)) && isRec((own(c.next.wallets) as Rec).items);
    if (sentWallet) out.wallets = { [c.cid]: hadItems ? wallet : { gold: wallet.gold } };
  }
  const gearOut = Object.fromEntries(Object.entries(gearR).filter(([id]) => owned.includes(id)));
  if (isRec(g)) out.gear = { [c.cid]: { owned, equipped, ...(Object.keys(gearOut).length ? { refine: gearOut } : {}) } };

  // ───── arsenal: raridade só até a melhor melhoria ganha em missão aprovada
  if (isRec(a)) {
    const rarity: Record<string, string> = {};
    let clipped = false;
    if (isRec(a.rarity)) {
      for (const [w, r] of Object.entries(a.rarity)) {
        const idx = RARITY_ORDER.indexOf(r as never);
        if (idx < 0) continue;
        if (idx > c.weaponTier) { clipped = true; rarity[w] = RARITY_ORDER[c.weaponTier]!; } else rarity[w] = r as string;
      }
    }
    if (clipped) flags.push({ kind: 'arma_sem_melhoria', detail: { maxima: RARITY_ORDER[c.weaponTier] ?? 'comum' } });
    out.armory = { [c.cid]: {
      rarity, claimed: Array.isArray(a.claimed) ? a.claimed.filter((x): x is string => typeof x === 'string').slice(0, 500) : [],
      ...(Object.keys(weaponR).length ? { refine: weaponR } : {}),
    } };
  }

  // ───── progresso: atributos pelo que foi ganho; pontos de habilidade pelo que a caça deu
  let skillBaseline = c.skillBaseline ?? 0;
  const p = own(c.next.progress);
  if (isRec(p)) {
    const allocated: Record<string, number> = {};
    if (isRec(p.allocated)) for (const k of COMBAT_ATTRS) if (p.allocated[k] !== undefined) allocated[k] = int(p.allocated[k], 0, 1000);
    const limit = c.attrEarned + (p.attrV2 ? START_ATTR_POINTS : 0);
    const before = attrSpent(allocated);
    while (attrSpent(allocated) > limit) {
      const top = COMBAT_ATTRS.reduce((m, k) => ((allocated[k] ?? 0) > (allocated[m] ?? 0) ? k : m), COMBAT_ATTRS[0]!);
      if (!(allocated[top] ?? 0)) break;
      allocated[top] = (allocated[top] ?? 0) - 1;
    }
    if (attrSpent(allocated) < before) flags.push({ kind: 'atributos_acima_do_ganho', detail: { gastoTentado: before, ganho: limit } });

    const levels: Record<string, number> = {};
    if (isRec(p.skillLevels)) for (const [id, l] of Object.entries(p.skillLevels)) { const n = int(l, 1, SKILL_MAX, 1); if (n > 1) levels[id] = n; }
    const legacy = () => Object.values(levels).reduce((n, l) => { let s = 0; for (let x = 2; x <= l; x++) s += legacySkillCost(x); return n + s; }, 0);
    let free = int(p.skillPoints, 0, 100000);
    const claimed = free + legacy();
    if (c.skillBaseline === null) skillBaseline = Math.max(0, Math.min(claimed, 600) - c.huntTotal);   // quem já jogava: vale o que tinha, uma vez
    const allowed = skillBaseline + c.huntTotal + LIMITS.skillSlack;
    if (claimed > allowed) {
      let over = claimed - allowed;
      const cut = Math.min(free, over); free -= cut; over -= cut;
      while (over > 0) {
        const top = Object.keys(levels).sort((x, y) => levels[y]! - levels[x]!)[0];
        if (!top) break;
        over -= legacySkillCost(levels[top]!);
        levels[top] = levels[top]! - 1;
        if (levels[top]! <= 1) delete levels[top];
      }
      flags.push({ kind: 'habilidade_acima_da_caca', detail: { tentado: claimed, permitido: allowed } });
    }
    out.progress = {
      [c.cid]: {
        ...p, allocated, skillLevels: levels, skillPoints: free,
        respecs: int(p.respecs, 0, 1000), skillRespecs: int(p.skillRespecs, 0, 1000),
        skillProgress: typeof p.skillProgress === 'number' ? Math.min(1, Math.max(0, p.skillProgress)) : 0,
        ...(p.skillSpent !== undefined ? { skillSpent: int(p.skillSpent, 0, 10000) } : {}),
        ...(p.attrBonus !== undefined ? { attrBonus: Math.min(int(p.attrBonus, 0, 10000), (c.attrHunt ?? 0) + ATTR_HUNT_RULES.dailyCap) } : {}),
        ...(p.attrV2 !== undefined ? { attrV2: !!p.attrV2 } : {}),
      },
    };
  }

  // chaves sem regra especial (histórico e dias de recompensa): só as do próprio herói
  if (isRec(c.next.rewardDays)) out.rewardDays = Object.fromEntries(Object.entries(c.next.rewardDays).filter(([k, v]) => (k === c.cid || k.startsWith(`${c.cid}:`)) && typeof v === 'string'));
  if (Array.isArray(c.next.battles)) out.battles = c.next.battles.filter((b) => isRec(b) && b.characterId === c.cid).slice(-200);
  if (c.next.grimoireRead !== undefined) out.grimoireRead = c.next.grimoireRead;

  // ───── Árvore de Skills: refeita pelas regras (classe, nível, pré-requisitos, pontos); o excesso cai fora
  const tree = own(c.next.skillTree);
  if (tree !== undefined && c.classId) {
    const kept = validSkillTree(c.classId as ClassId, tree, c.level ?? 1);
    const ranks = (t: unknown) => (isRec(t) ? Object.values(t).reduce<number>((n, v) => n + int(v, 0, 100), 0) : 0);
    if (ranks(kept) < ranks(tree)) flags.push({ kind: 'arvore_acima_do_nivel', detail: { tentado: ranks(tree), aceito: ranks(kept) } });
    out.skillTree = { [c.cid]: kept };
  }
  // Crédito por minuto que sobra (o teto do dia é conferido à parte, pelo valor ganho hoje).
  const valueCredit = valueCut ? 0 : Math.max(0, minuteCredit - valueGained);
  return { data: out, valueCredit, materialCredit: mcredit, skillBaseline, flags, gained: valueGained };
}

export const attrEarnedOf = (months: number, milestones: number, level: number) =>
  months + milestones * PDI_MILESTONE_POINTS + Math.max(0, level - 1) * ATTR_POINTS_PER_LEVEL;
