import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Character, ClassId, Quest, UserRole, XpLedgerEntry } from '../domain/types';
import { CLASS_LOOK, normalizeAppearance, type Appearance } from '../domain/appearance';
import { SEED_CHARACTERS, SEED_QUESTS, buildSeedLedger } from '../domain/seed';
import type { GrimoireEntry } from '../domain/grimoire';
import { SEED_GRIMOIRE } from '../domain/grimoireSeed';

export const STORAGE_KEY = 'ti-quest:state';
export const STORAGE_VERSION = 5;

export type Session = { role: UserRole; characterId: string | null };

export type NewCharacterInput = {
  employeeDisplayName: string;
  jobTitle: string;
  classId: ClassId;
  avatarId: string;
  title?: string;
  appearance?: Appearance;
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

export type CharacterPatch = Partial<Pick<Character, 'employeeDisplayName' | 'avatarId' | 'title' | 'appearance'>>;

type GameState = {
  session: Session;
  characters: Character[];
  quests: Quest[];
  ledger: XpLedgerEntry[];
  /** P.O.P.s (fonte futura: GRTI). Somente leitura no MVP. */
  grimoire: GrimoireEntry[];
  /** Histórico recreativo das batalhas (separado do ledger de XP). */
  battles: BattleRecord[];

  loginAsPlayer: (characterId: string) => void;
  loginAsGameMaster: () => void;
  logout: () => void;

  createCharacter: (input: NewCharacterInput) => Character;
  /** Jogador edita apenas aparência/nome exibido. Classe é atribuída pelo GM. */
  updateCharacter: (id: string, patch: CharacterPatch) => void;
  /** Somente GM. */
  assignClass: (id: string, classId: ClassId) => void;

  recordBattle: (record: Omit<BattleRecord, 'id' | 'at'>) => void;

  resetDemo: () => void;
};

const initialData = () => ({
  session: { role: 'PLAYER' as UserRole, characterId: null },
  characters: structuredClone(SEED_CHARACTERS),
  quests: structuredClone(SEED_QUESTS),
  ledger: buildSeedLedger(),
  grimoire: structuredClone(SEED_GRIMOIRE),
  battles: [] as BattleRecord[],
});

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

      resetDemo: () => set(initialData()),
    }),
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ session: s.session, characters: s.characters, quests: s.quests, ledger: s.ledger, grimoire: s.grimoire, battles: s.battles }),
      // v4 → v5 só acrescenta o histórico de batalhas. Outra versão incompatível recomeça da seed.
      migrate: (persisted, version) => {
        if (version === 4) return { ...(persisted as object), battles: [] } as unknown as GameState;
        return (version === STORAGE_VERSION ? persisted : initialData()) as GameState;
      },
    },
  ),
);
