/**
 * Armas são equipamento: definem o ataque básico (tipo, dano, velocidade, alcance e animação).
 * Os poderes continuam sendo da classe. Cada classe usa 2–3 tipos de arma; a primeira é a favorita (+10% de dano).
 * A raridade sobe com missões validadas pelo Mestre (Rara/Épica). Tudo recreativo: não vira XP.
 */
import type { ClassId, Quest, Weapon, WeaponId } from './types';

export type Rarity = 'comum' | 'rara' | 'epica';
export const RARITY_ORDER: Rarity[] = ['comum', 'rara', 'epica'];
export const RARITY_LABEL: Record<Rarity, string> = { comum: 'Comum', rara: 'Rara', epica: 'Épica' };
export const RARITY_COLOR: Record<Rarity, string> = { comum: '#c9c3b2', rara: '#5ab0ff', epica: '#c77dff' };

/** Bônus por raridade [PROPOSTO]. */
export const RARITY_BONUS: Record<Rarity, { damage: number; speed: number }> = {
  comum: { damage: 1, speed: 1 },
  rara: { damage: 1.15, speed: 1.1 },
  epica: { damage: 1.3, speed: 1.1 },
};
/** Afinidade: a arma favorita da classe causa +10%. */
export const FAVORITE_BONUS = 1.1;

type Base = Omit<Weapon, 'name'> & { names: Record<Rarity, string>; type: string; epic: string };

export const WEAPON_TYPES: Record<WeaponId, Base> = {
  livro: {
    id: 'livro', type: 'Livro de Magia', anim: 'spellcast', range: 'ranged', projectile: 'centelha', reach: 7, interval: 0.45, damage: 9, windup: 0.08,
    names: { comum: 'Livro do Aprendiz', rara: 'Livro Rúnico', epica: 'Grimório Ancestral' },
    epic: 'A magia ricocheteia para mais um inimigo.',
  },
  cajado: {
    id: 'cajado', type: 'Cajado', anim: 'spellcast', range: 'ranged', projectile: 'orbe', reach: 7, interval: 0.55, damage: 12, windup: 0.11,
    names: { comum: 'Cajado de Carvalho', rara: 'Cajado do Fluxo', epica: 'Cajado da Grande Automação' },
    epic: 'O orbe explode em área ao acertar.',
  },
  cajado_nodoso: {
    id: 'cajado_nodoso', type: 'Cajado Nodoso', anim: 'spellcast', range: 'ranged', projectile: 'folha', reach: 7, interval: 0.55, damage: 13, windup: 0.11,
    names: { comum: 'Galho Vivo', rara: 'Cajado de Fibra', epica: 'Raiz da Topologia' },
    epic: 'As folhas deixam o alvo lento.',
  },
  espada_escudo: {
    id: 'espada_escudo', type: 'Espada e Escudo', anim: 'slash', range: 'melee', reach: 1.5, interval: 0.5, damage: 13, windup: 0.1,
    names: { comum: 'Espada de Treino', rara: 'Espada de Regras', epica: 'Lâmina do Perímetro' },
    epic: 'O golpe final do combo dá um escudo.',
  },
  maca_escudo: {
    id: 'maca_escudo', type: 'Maça e Escudo', anim: 'slash', range: 'melee', reach: 1.5, interval: 0.55, damage: 12, windup: 0.13,
    names: { comum: 'Maça de Ferro', rara: 'Maça do Atendimento', epica: 'Maça do SLA Eterno' },
    epic: 'Cada golpe que acerta recupera um pouco de vida.',
  },
  martelo: {
    id: 'martelo', type: 'Martelo', anim: 'slash', range: 'melee', reach: 1.6, interval: 0.65, damage: 17, windup: 0.17,
    names: { comum: 'Martelo de Bancada', rara: 'Martelo de Refatoração', epica: 'Martelo do Deploy Final' },
    epic: 'O golpe final atordoa mais e alcança mais longe.',
  },
  lanca: {
    id: 'lanca', type: 'Lança', anim: 'thrust', range: 'melee', reach: 2.1, interval: 0.6, damage: 15, windup: 0.12,
    names: { comum: 'Lança de Patrulha', rara: 'Lança de Manutenção', epica: 'Lança da Placa-Mãe' },
    epic: 'Alcance maior.',
  },
  besta: {
    id: 'besta', type: 'Besta', anim: 'thrust', range: 'ranged', projectile: 'virote', reach: 8, interval: 0.6, damage: 13, windup: 0.12,
    names: { comum: 'Besta Leve', rara: 'Besta de Depuração', epica: 'Besta do Breakpoint' },
    epic: 'Os virotes atravessam os inimigos.',
  },
  arco_longo: {
    id: 'arco_longo', type: 'Arco Longo', anim: 'shoot', range: 'ranged', projectile: 'flecha', reach: 9, interval: 0.6, damage: 13, windup: 0.18,
    names: { comum: 'Arco Curto', rara: 'Arco Longo do Céu', epica: 'Arco da Tempestade' },
    epic: 'As flechas atravessam os inimigos.',
  },
  frascos: {
    id: 'frascos', type: 'Frascos', anim: 'spellcast', range: 'ranged', projectile: 'frasco', reach: 6, interval: 0.7, damage: 13, windup: 0.12,
    names: { comum: 'Frascos de Ensaio', rara: 'Frascos de Consulta', epica: 'Frascos de Transmutação' },
    epic: 'Explosão maior que deixa os inimigos lentos.',
  },
};

/** Tipos de arma por classe; o primeiro é o favorito. */
export const CLASS_WEAPONS: Record<ClassId, WeaponId[]> = {
  arquimago: ['livro', 'cajado'],
  guardiao_firewall: ['espada_escudo', 'lanca'],
  cacador_bugs: ['besta', 'arco_longo'],
  ferreiro_codigo: ['martelo', 'maca_escudo'],
  druida_redes: ['cajado_nodoso', 'livro'],
  paladino_suporte: ['maca_escudo', 'espada_escudo'],
  alquimista_dados: ['frascos', 'livro'],
  arqueiro_nuvem: ['arco_longo', 'besta'],
  oraculo_ia: ['livro', 'cajado'],
  cavaleiro_hardware: ['lanca', 'martelo', 'espada_escudo'],
};

export function favoriteWeapon(classId: ClassId): WeaponId {
  return CLASS_WEAPONS[classId][0]!;
}

/** Arma equipada válida para a classe (cai na favorita se a escolhida não serve). */
export function equippedWeapon(classId: ClassId, chosen?: WeaponId): WeaponId {
  return chosen && CLASS_WEAPONS[classId].includes(chosen) ? chosen : favoriteWeapon(classId);
}

/** Estatísticas finais do ataque básico: tipo + raridade + afinidade da classe + refino (`refinePct`: 0.12 = +12% de dano). */
export function weaponStats(classId: ClassId, id: WeaponId, rarity: Rarity = 'comum', refinePct = 0): Weapon & { rarity: Rarity; favorite: boolean; epic: boolean } {
  const base = WEAPON_TYPES[id];
  const favorite = favoriteWeapon(classId) === id;
  const b = RARITY_BONUS[rarity];
  const epic = rarity === 'epica';
  return {
    id,
    name: base.names[rarity],
    anim: base.anim,
    range: base.range,
    projectile: base.projectile,
    reach: base.reach + (epic && id === 'lanca' ? 0.5 : 0),
    interval: base.interval / b.speed,
    windup: base.windup / b.speed,
    damage: Math.round(base.damage * b.damage * (favorite ? FAVORITE_BONUS : 1) * (1 + refinePct) * 10) / 10,
    rarity,
    favorite,
    epic,
  };
}

/** Recompensa de arma de uma missão: explícita na missão ou pela regra padrão. */
export function weaponRewardOf(q: Pick<Quest, 'type' | 'difficulty' | 'weaponReward'>): Exclude<Rarity, 'comum'> | null {
  if (q.weaponReward !== undefined) return q.weaponReward;
  if (q.difficulty === 'BOSS' || (q.type === 'PROJECT' && q.difficulty === 'HARD')) return 'epica';
  if (q.difficulty === 'MEDIUM' || q.difficulty === 'HARD') return 'rara';
  return null;
}

export type WeaponReward = { questId: string; title: string; tier: Exclude<Rarity, 'comum'> };

/** Melhorias ainda não usadas: missões APROVADAS do herói com recompensa e ainda não resgatadas. */
export function pendingWeaponRewards(quests: Quest[], characterId: string, claimed: string[]): WeaponReward[] {
  return quests
    .filter((q) => q.status === 'APPROVED' && q.assignedCharacterIds.includes(characterId) && !claimed.includes(q.id))
    .flatMap((q) => {
      const tier = weaponRewardOf(q);
      return tier ? [{ questId: q.id, title: q.title, tier }] : [];
    });
}

/** Uma melhoria só vale se deixar a arma mais rara. */
export function canUpgrade(current: Rarity, tier: Exclude<Rarity, 'comum'>): boolean {
  return RARITY_ORDER.indexOf(tier) > RARITY_ORDER.indexOf(current);
}

/**
 * Separa as melhorias que ainda sobem alguma arma da classe das que não servem para nenhuma (todas as armas já têm
 * essa raridade ou melhor). As sem uso o Ferreiro mostra numa linha só por raridade, em vez de um cartão apagado cada.
 */
export function sortWeaponRewards(rewards: WeaponReward[], rarity: Partial<Record<WeaponId, Rarity>>, kinds: WeaponId[]) {
  const usable: WeaponReward[] = [];
  const unused: Record<Exclude<Rarity, 'comum'>, WeaponReward[]> = { rara: [], epica: [] };
  for (const rw of rewards) {
    if (kinds.some((w) => canUpgrade(rarity[w] ?? 'comum', rw.tier))) usable.push(rw);
    else unused[rw.tier].push(rw);
  }
  return { usable, unused };
}
