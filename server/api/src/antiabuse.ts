import {
  ATTR_POINTS_PER_LEVEL, COMBAT_ATTRS, GEAR, ITEMS, LIMITS, MATERIAL_IDS, PDI_MILESTONE_POINTS, RARITY_ORDER, SKILL_MAX,
  ATTR_HUNT_RULES, START_ATTR_POINTS, attrSpent, legacySkillCost, validSkillTree, type ClassId,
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
};

export type SaveResult = { data: Rec; valueCredit: number; materialCredit: number; skillBaseline: number; flags: { kind: string; detail: Rec }[] };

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

  // ───── carteira: valor ganho cabe no crédito de tempo; materiais idem
  const prevWallet = prevOwn('wallets') !== undefined ? walletOf(prevOwn('wallets'), null) : walletOf(undefined, null);
  let credit = Math.min(LIMITS.value.cap, (c.valueCredit ?? LIMITS.value.cap) + c.elapsedMin * LIMITS.value.perMin);
  let mcredit = Math.min(LIMITS.materials.cap, (c.materialCredit ?? LIMITS.materials.cap) + c.elapsedMin * LIMITS.materials.perMin);
  const sentWallet = own(c.next.wallets) !== undefined;
  if (sentWallet || isRec(g)) {
    const wallet: Wallet = sentWallet ? walletOf(own(c.next.wallets), prevWallet) : { gold: prevWallet.gold, items: { ...prevWallet.items } };
    const value = (w: Wallet, gear: string[]) => w.gold + potionValue(w.items) + gear.reduce((n, id) => n + gearPrice(id), 0);
    let excess = value(wallet, owned) - value(prevWallet, prevOwned) - credit;
    const attempted = excess + credit;
    if (excess > 0) {
      // 1) tira o ouro; 2) poções acima do que tinha; 3) peças novas, das mais caras
      const cut = Math.min(wallet.gold, excess);
      wallet.gold -= cut; excess -= cut;
      for (const k of POTION_IDS) {
        if (excess <= 0) break;
        const extra = Math.max(0, (wallet.items[k] ?? 0) - (prevWallet.items[k] ?? 0));
        const n = Math.min(extra, Math.ceil(excess / ITEMS[k].price));
        if (n > 0) { wallet.items[k] = (wallet.items[k] ?? 0) - n; excess -= n * ITEMS[k].price; }
      }
      for (const id of owned.filter((x) => !prevOwned.includes(x)).sort((a, b) => gearPrice(b) - gearPrice(a))) {
        if (excess <= 0) break;
        owned = owned.filter((x) => x !== id);
        for (const slot of Object.keys(equipped)) if (equipped[slot] === id) delete equipped[slot];
        excess -= gearPrice(id);
      }
      flags.push({ kind: 'valor_acima_do_tempo', detail: { ganhoTentado: Math.round(attempted), credito: Math.round(credit) } });
      credit = 0;
    } else {
      credit = Math.max(0, credit - Math.max(0, value(wallet, owned) - value(prevWallet, prevOwned)));
    }
    let excessM = matCount(wallet.items) - matCount(prevWallet.items) - mcredit;
    if (excessM > 0) {
      flags.push({ kind: 'materiais_acima_do_tempo', detail: { ganhoTentado: Math.round(excessM + mcredit), credito: Math.round(mcredit) } });
      for (const k of MATERIAL_IDS) {
        if (excessM <= 0) break;
        const extra = Math.max(0, (wallet.items[k] ?? 0) - (prevWallet.items[k] ?? 0));
        const n = Math.min(extra, Math.ceil(excessM));
        if (n > 0) { wallet.items[k] = (wallet.items[k] ?? 0) - n; excessM -= n; }
      }
      mcredit = 0;
    } else {
      mcredit = Math.max(0, mcredit - Math.max(0, matCount(wallet.items) - matCount(prevWallet.items)));
    }
    const hadItems = isRec(own(c.next.wallets)) && isRec((own(c.next.wallets) as Rec).items);
    if (sentWallet) out.wallets = { [c.cid]: hadItems ? wallet : { gold: wallet.gold } };
  }
  if (isRec(g)) out.gear = { [c.cid]: { owned, equipped } };

  // ───── arsenal: raridade só até a melhor melhoria ganha em missão aprovada
  const a = own(c.next.armory);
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
    out.armory = { [c.cid]: { rarity, claimed: Array.isArray(a.claimed) ? a.claimed.filter((x): x is string => typeof x === 'string').slice(0, 500) : [] } };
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
  return { data: out, valueCredit: credit, materialCredit: mcredit, skillBaseline, flags };
}

export const attrEarnedOf = (months: number, milestones: number, level: number) =>
  months + milestones * PDI_MILESTONE_POINTS + Math.max(0, level - 1) * ATTR_POINTS_PER_LEVEL;
