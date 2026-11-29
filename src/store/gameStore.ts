import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Character, ClassId, Quest, UserRole, XpLedgerEntry } from '../domain/types';
import { CLASS_LOOK, normalizeAppearance, type Appearance } from '../domain/appearance';
import { SEED_CHARACTERS, SEED_QUESTS, buildSeedLedger } from '../domain/seed';
import type { GrimoireEntry } from '../domain/grimoire';
import { SEED_GRIMOIRE } from '../domain/grimoireSeed';
import { LEGACY_CLASS } from '../domain/classes';
import { addLoot, ITEMS, STARTER_WALLET, type ItemId, type Loot, type Wallet } from '../domain/items';
import { CLASS_WEAPONS, canUpgrade, pendingWeaponRewards, type Rarity } from '../domain/weapons';
import type { WeaponId } from '../domain/types';

/** Arsenal do herói: raridade de cada tipo de arma e missões cuja melhoria já foi usada. */
export type Armory = { rarity: Partial<Record<WeaponId, Rarity>>; claimed: string[] };
const EMPTY_ARMORY: Armory = { rarity: {}, claimed: [] };

export const STORAGE_KEY = 'ti-quest:state';
export const STORAGE_VERSION = 7;

export type Session = { role: UserRole; characterId: string | null };

export type NewCharacterInput = {
  employeeDisplayName: string;
  jobTitle: string;
  classId: ClassId;
  avatarId: string;
  title?: string;
  appearance?: Appearance;
  weapon?: WeaponId;
};

/** Registro recreativo de batalha (PvE). Não gera XP e não entra em avaliação. */
export type BattleRecord = {
  id: string;
  characterId: string;
  questId: string;
  result: 'WON' | 'LOST' | 'FLED';
  turns: number;
  practice: boolean;
  at: string;
};

export type CharacterPatch = Partial<Pick<Character, 'employeeDisplayName' | 'avatarId' | 'title' | 'appearance' | 'weapon'>>;

type GameState = {
  session: Session;
  characters: Character[];
  quests: Quest[];
  ledger: XpLedgerEntry[];
  /** P.O.P.s (fonte futura: GRTI). Somente leitura no MVP. */
  grimoire: GrimoireEntry[];
  /** Histórico recreativo das batalhas (separado do ledger de XP). */
  battles: BattleRecord[];
  /** Moedas e itens de cada herói (recreativo). */
  wallets: Record<string, Wallet>;
  /** Recompensa diária do monstro de cada chamado: chave `herói:chamado` → data (AAAA-MM-DD). */
  rewardDays: Record<string, string>;
  /** Arsenal de cada herói (raridade das armas). */
  armory: Record<string, Armory>;

  loginAsPlayer: (characterId: string) => void;
  loginAsGameMaster: () => void;
  logout: () => void;

  createCharacter: (input: NewCharacterInput) => Character;
  /** Jogador edita apenas aparência/nome exibido. Classe é atribuída pelo GM. */
  updateCharacter: (id: string, patch: CharacterPatch) => void;
  /** Somente GM. */
  assignClass: (id: string, classId: ClassId) => void;

  recordBattle: (record: Omit<BattleRecord, 'id' | 'at'>) => void;
  /** Soma moedas e itens à bolsa e desconta os itens usados. */
  settleLoot: (characterId: string, loot: Loot, used: Partial<Record<ItemId, number>>) => void;
  /** Compra na Botica. Devolve false se faltar moeda. */
  buyItem: (characterId: string, itemId: ItemId, qty?: number) => boolean;
  /** Marca a recompensa diária do monstro de um chamado. Devolve false se já foi coletada hoje. */
  claimDailyReward: (characterId: string, questId: string, day: string) => boolean;
  /** Usa a melhoria de uma missão aprovada numa arma da classe. Devolve false se não puder. */
  applyWeaponReward: (characterId: string, questId: string, weaponId: WeaponId) => boolean;

  resetDemo: () => void;
};

const initialData = () => ({
  session: { role: 'PLAYER' as UserRole, characterId: null },
  characters: structuredClone(SEED_CHARACTERS),
  quests: structuredClone(SEED_QUESTS),
  ledger: buildSeedLedger(),
  grimoire: structuredClone(SEED_GRIMOIRE),
  battles: [] as BattleRecord[],
  wallets: {} as Record<string, Wallet>,
  rewardDays: {} as Record<string, string>,
  armory: {} as Record<string, Armory>,
});

export function armoryOf(armory: Record<string, Armory>, characterId: string): Armory {
  return armory[characterId] ?? EMPTY_ARMORY;
}

/** Bolsa do herói (cria a bolsa inicial se ainda não existir). */
export function walletOf(wallets: Record<string, Wallet>, characterId: string): Wallet {
  return wallets[characterId] ?? structuredClone(STARTER_WALLET);
}

function slug(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...initialData(),

      loginAsPlayer: (characterId) => set({ session: { role: 'PLAYER', characterId } }),
      loginAsGameMaster: () => set({ session: { role: 'GAME_MASTER', characterId: null } }),
      logout: () => set({ session: { role: 'PLAYER', characterId: null } }),

      createCharacter: (input) => {
        const name = input.employeeDisplayName.trim();
        if (!name) throw new Error('Nome obrigatório');
        const base = `char_${slug(name) || 'novo'}`;
        const ids = new Set(get().characters.map((c) => c.id));
        let id = base;
        for (let i = 2; ids.has(id); i++) id = `${base}_${i}`;
        const character: Character = {
          id,
          employeeDisplayName: name,
          jobTitle: input.jobTitle.trim() || 'Colaborador de TI',
          classId: input.classId,
          avatarId: input.avatarId,
          appearance: normalizeAppearance(input.appearance ?? CLASS_LOOK[input.classId]),
          weapon: input.weapon && CLASS_WEAPONS[input.classId].includes(input.weapon) ? input.weapon : CLASS_WEAPONS[input.classId][0],
          title: input.title?.trim() || undefined,
          isActive: true,
          skillPoints: 1,
          unlockedSkills: {},
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ characters: [...s.characters, character] }));
        return character;
      },

      updateCharacter: (id, patch) =>
        set((s) => ({
          characters: s.characters.map((c) =>
            c.id === id
              ? {
                  ...c,
                  ...(patch.employeeDisplayName !== undefined && patch.employeeDisplayName.trim()
                    ? { employeeDisplayName: patch.employeeDisplayName.trim() }
                    : {}),
                  ...(patch.avatarId ? { avatarId: patch.avatarId } : {}),
                  ...(patch.appearance ? { appearance: normalizeAppearance(patch.appearance) } : {}),
                  ...(patch.weapon && CLASS_WEAPONS[c.classId].includes(patch.weapon) ? { weapon: patch.weapon } : {}),
                  ...(patch.title !== undefined ? { title: patch.title.trim() || undefined } : {}),
                }
              : c,
          ),
        })),

      assignClass: (id, classId) => {
        if (get().session.role !== 'GAME_MASTER') return;
        set((s) => ({ characters: s.characters.map((c) => (c.id === id ? { ...c, classId } : c)) }));
      },

      recordBattle: (record) =>
        set((s) => ({
          battles: [...s.battles, { ...record, id: `bat_${Date.now().toString(36)}_${s.battles.length}`, at: new Date().toISOString() }].slice(-200),
        })),

      settleLoot: (characterId, loot, used) =>
        set((s) => {
          const w = walletOf(s.wallets, characterId);
          const after = addLoot({ gold: w.gold, items: { ...w.items } }, loot);
          const items = { ...w.items };
          for (const k of Object.keys(ITEMS) as ItemId[]) items[k] = Math.max(0, (after.items[k] ?? 0) - (used[k] ?? 0));
          return { wallets: { ...s.wallets, [characterId]: { gold: after.gold, items } } };
        }),

      buyItem: (characterId, itemId, qty = 1) => {
        const w = walletOf(get().wallets, characterId);
        const cost = ITEMS[itemId].price * qty;
        if (qty <= 0 || w.gold < cost) return false;
        set((s) => ({ wallets: { ...s.wallets, [characterId]: { gold: w.gold - cost, items: { ...w.items, [itemId]: w.items[itemId] + qty } } } }));
        return true;
      },

      claimDailyReward: (characterId, questId, day) => {
        const key = `${characterId}:${questId}`;
        if (get().rewardDays[key] === day) return false;
        set((s) => ({ rewardDays: { ...s.rewardDays, [key]: day } }));
        return true;
      },

      applyWeaponReward: (characterId, questId, weaponId) => {
        const st = get();
        const c = st.characters.find((x) => x.id === characterId);
        if (!c || !CLASS_WEAPONS[c.classId].includes(weaponId)) return false;
        const arm = armoryOf(st.armory, characterId);
        const reward = pendingWeaponRewards(st.quests, characterId, arm.claimed).find((x) => x.questId === questId);
        if (!reward || !canUpgrade(arm.rarity[weaponId] ?? 'comum', reward.tier)) return false;
        set((s) => ({
          armory: { ...s.armory, [characterId]: { rarity: { ...arm.rarity, [weaponId]: reward.tier }, claimed: [...arm.claimed, questId] } },
        }));
        return true;
      },

      resetDemo: () => set(initialData()),
    }),
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        session: s.session, characters: s.characters, quests: s.quests, ledger: s.ledger, grimoire: s.grimoire,
        battles: s.battles, wallets: s.wallets, rewardDays: s.rewardDays, armory: s.armory,
      }),
      // v4/v5 → v6: classes novas (mapeia as antigas), bolsas e recompensas diárias. Batalhas por turno são descartadas.
      migrate: (persisted, version) => {
        // v6 → v7: só acrescenta o arsenal (armas por herói).
        if (version === 6) return { ...(persisted as object), armory: {} } as unknown as GameState;
        if (version === 4 || version === 5) {
          const p = persisted as Partial<GameState>;
          return {
            ...p,
            characters: (p.characters ?? []).map((c) => ({ ...c, classId: LEGACY_CLASS[c.classId as string] ?? c.classId })),
            battles: [],
            wallets: {},
            rewardDays: {},
            armory: {},
          } as unknown as GameState;
        }
        return (version === STORAGE_VERSION ? persisted : initialData()) as GameState;
      },
    },
  ),
);
