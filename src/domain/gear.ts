/**
 * Equipamentos do herói (além da arma): elmo, armadura, amuleto e anel, na pegada "medieval da TI".
 * Comprados com moedas no Ferreiro e equipados um por espaço. Bônus pequenos e só na arena/caça:
 * como moedas e itens, são recreativos e nunca viram XP nem avaliação (D06).
 */
import type { Rarity } from './weapons';

export type GearSlot = 'elmo' | 'armadura' | 'amuleto' | 'anel';
export const GEAR_SLOTS: GearSlot[] = ['elmo', 'armadura', 'amuleto', 'anel'];
export const GEAR_SLOT_LABEL: Record<GearSlot, string> = { elmo: 'Elmo', armadura: 'Armadura', amuleto: 'Amuleto', anel: 'Anel' };

export type GearId =
  | 'capuz_plantao' | 'elmo_headset' | 'coroa_sysadmin'
  | 'gibao_cabo' | 'cota_rj45' | 'couraca_rack'
  | 'amuleto_pendrive' | 'talisma_cadeado' | 'relicario_backup'
  | 'anel_cobre' | 'anel_token' | 'sinete_root';

/** Bônus de um equipamento (frações: 0.05 = +5%). */
export type GearBonus = {
  /** Vida máxima. */
  hp?: number;
  /** Mana máxima. */
  mana?: number;
  /** Mana recuperada por segundo, somada à regra base. */
  manaRegen?: number;
  /** Redução de dano recebido. */
  armor?: number;
  /** Chance de crítico. */
  crit?: number;
  /** Velocidade de ataque. */
  attackSpeed?: number;
  /** Velocidade de movimento. */
  speed?: number;
  /** Dano, cura e escudo dos poderes. */
  power?: number;
};

export type GearDef = {
  id: GearId;
  slot: GearSlot;
  rarity: Rarity;
  name: string;
  /** Uma linha com a piada de TI da peça. */
  lore: string;
  price: number;
  bonus: GearBonus;
};

/** Catálogo [PROPOSTO — balancear no piloto]. Três peças por espaço, uma de cada raridade. */
export const GEAR: Record<GearId, GearDef> = {
  capuz_plantao: {
    id: 'capuz_plantao', slot: 'elmo', rarity: 'comum', name: 'Capuz do Plantão', price: 40,
    lore: 'Couro grosso e um bolso para o celular de sobreaviso. Feito para os chamados da madrugada.',
    bonus: { hp: 12 },
  },
  elmo_headset: {
    id: 'elmo_headset', slot: 'elmo', rarity: 'rara', name: 'Elmo-Headset', price: 140,
    lore: 'Elmo de ferro com fone e microfone embutidos: ouve o usuário sem baixar a guarda.',
    bonus: { hp: 25, armor: 0.03 },
  },
  coroa_sysadmin: {
    id: 'coroa_sysadmin', slot: 'elmo', rarity: 'epica', name: 'Coroa do Sysadmin', price: 320,
    lore: 'As pedras são LEDs de status. Enquanto estiverem verdes, o reino dorme tranquilo.',
    bonus: { hp: 35, armor: 0.04, power: 0.05 },
  },
  gibao_cabo: {
    id: 'gibao_cabo', slot: 'armadura', rarity: 'comum', name: 'Gibão de Cabo Trançado', price: 40,
    lore: 'Sobras de cabo de rede trançadas em camadas. Não para espada, mas segura um tropeço.',
    bonus: { armor: 0.04 },
  },
  cota_rj45: {
    id: 'cota_rj45', slot: 'armadura', rarity: 'rara', name: 'Cota de Malha RJ45', price: 140,
    lore: 'Cada anel da malha é um conector crimpado à mão, no padrão T568B.',
    bonus: { armor: 0.07, hp: 10 },
  },
  couraca_rack: {
    id: 'couraca_rack', slot: 'armadura', rarity: 'epica', name: 'Couraça do Rack', price: 320,
    lore: 'Placas de rack de 19 polegadas com trilhas de circuito gravadas. Refrigeração por convecção.',
    bonus: { armor: 0.11, hp: 20 },
  },
  amuleto_pendrive: {
    id: 'amuleto_pendrive', slot: 'amuleto', rarity: 'comum', name: 'Amuleto do Pendrive', price: 40,
    lore: 'Um pendrive de 4 GB num cordão de couro. Ninguém sabe o que tem dentro, mas todos têm medo de formatar.',
    bonus: { mana: 15 },
  },
  talisma_cadeado: {
    id: 'talisma_cadeado', slot: 'amuleto', rarity: 'rara', name: 'Talismã do Cadeado', price: 140,
    lore: 'Cadeado de bronze com a chave guardada em outro cofre. Segurança em camadas.',
    bonus: { mana: 25, manaRegen: 0.5 },
  },
  relicario_backup: {
    id: 'relicario_backup', slot: 'amuleto', rarity: 'epica', name: 'Relicário do Backup', price: 320,
    lore: 'Guarda uma fita de backup testada e restaurada. A cópia que já salvou o reino uma vez.',
    bonus: { mana: 40, manaRegen: 1, power: 0.08 },
  },
  anel_cobre: {
    id: 'anel_cobre', slot: 'anel', rarity: 'comum', name: 'Anel de Cobre Crimpado', price: 40,
    lore: 'Um fio de cobre enrolado no dedo. Conduz bem e não deixa o golpe escapar.',
    bonus: { attackSpeed: 0.03 },
  },
  anel_token: {
    id: 'anel_token', slot: 'anel', rarity: 'rara', name: 'Anel do Token 2FA', price: 140,
    lore: 'Os números no aro mudam a cada 30 segundos. Só quem o usa sabe o próximo golpe.',
    bonus: { crit: 0.04, attackSpeed: 0.05 },
  },
  sinete_root: {
    id: 'sinete_root', slot: 'anel', rarity: 'epica', name: 'Sinete do Root', price: 320,
    lore: 'O selo de quem tem acesso total. Use com moderação e registre tudo no log.',
    bonus: { crit: 0.07, attackSpeed: 0.08, speed: 0.05 },
  },
};

export const GEAR_LIST: GearDef[] = Object.values(GEAR);

export function gearOfSlot(slot: GearSlot): GearDef[] {
  return GEAR_LIST.filter((g) => g.slot === slot);
}

/** O que o herói tem e o que está usando em cada espaço. */
export type GearSet = { owned: GearId[]; equipped: Partial<Record<GearSlot, GearId>> };
export const EMPTY_GEAR: GearSet = { owned: [], equipped: {} };

/** Soma os bônus das peças equipadas (ignora ids desconhecidos e peças em espaço errado). */
export function gearBonus(equipped: Partial<Record<GearSlot, GearId>>): Required<GearBonus> {
  const out: Required<GearBonus> = { hp: 0, mana: 0, manaRegen: 0, armor: 0, crit: 0, attackSpeed: 0, speed: 0, power: 0 };
  for (const slot of GEAR_SLOTS) {
    const def = GEAR[equipped[slot] as GearId];
    if (!def || def.slot !== slot) continue;
    for (const k of Object.keys(out) as (keyof GearBonus)[]) out[k] += def.bonus[k] ?? 0;
  }
  return out;
}

/** Bônus no formato que o motor da arena recebe (`extra` de createArena/createHunt). */
export function gearExtra(equipped: Partial<Record<GearSlot, GearId>>) {
  const b = gearBonus(equipped);
  return { hp: b.hp, mana: b.mana, manaRegen: b.manaRegen, damageReduction: b.armor, critBonus: b.crit, attackSpeed: b.attackSpeed, speed: b.speed, power: b.power };
}

/** Textos curtos dos bônus, para a interface. */
export function describeBonus(b: GearBonus): string[] {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const out: string[] = [];
  if (b.hp) out.push(`+${b.hp} de vida`);
  if (b.mana) out.push(`+${b.mana} de mana`);
  if (b.manaRegen) out.push(`+${String(b.manaRegen).replace('.', ',')} de mana/s`);
  if (b.armor) out.push(`${pct(b.armor)} menos dano`);
  if (b.crit) out.push(`+${pct(b.crit)} de crítico`);
  if (b.attackSpeed) out.push(`+${pct(b.attackSpeed)} de velocidade de ataque`);
  if (b.speed) out.push(`+${pct(b.speed)} de velocidade`);
  if (b.power) out.push(`+${pct(b.power)} nos poderes`);
  return out;
}

/** Compra: só se não tiver a peça e houver moedas. Devolve o novo conjunto e o custo, ou null. */
export function buyGear(set: GearSet, gold: number, id: GearId): { set: GearSet; cost: number } | null {
  const def = GEAR[id];
  if (!def || set.owned.includes(id) || gold < def.price) return null;
  return { set: { owned: [...set.owned, id], equipped: { ...set.equipped } }, cost: def.price };
}

/** Equipa uma peça que o herói tem (no espaço dela) ou esvazia um espaço (id null). */
export function equipGear(set: GearSet, slot: GearSlot, id: GearId | null): GearSet | null {
  if (id === null) {
    const equipped = { ...set.equipped };
    delete equipped[slot];
    return { owned: set.owned, equipped };
  }
  const def = GEAR[id];
  if (!def || def.slot !== slot || !set.owned.includes(id)) return null;
  return { owned: set.owned, equipped: { ...set.equipped, [slot]: id } };
}
