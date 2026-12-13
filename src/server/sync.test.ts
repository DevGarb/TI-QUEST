import { beforeEach, describe, expect, it, vi } from 'vitest';

// O servidor de mentira: devolve o herói sempre com a árvore vazia (como o de verdade) e o save que tiver.
const server = vi.hoisted(() => ({ save: null as Record<string, unknown> | null }));
vi.mock('./api', () => ({
  ApiError: class extends Error {},
  api: vi.fn(async () => ({
    me: { userId: 'u1', email: null, isMaster: false, characterId: 'char_fel' },
    characters: [{
      id: 'char_fel', employeeDisplayName: 'Felipe', jobTitle: 'Técnico', classId: 'cavaleiro_hardware', avatarId: 'av_1',
      isActive: true, skillPoints: 0, unlockedSkills: {}, createdAt: '2026-12-01T00:00:00Z',
    }],
    levels: { char_fel: 4 }, quests: [], ledger: [], checklists: [], pdiPlans: [], pdiMilestones: [], monthGrants: [],
    exams: [], examAttempts: [], save: server.save,
  })),
}));

import { useGame } from '../store/gameStore';
import { loadState } from './sync';

const tree = () => useGame.getState().characters.find((c) => c.id === 'char_fel')?.unlockedSkills;

describe('Árvore de Skills com servidor: sair do jogo e voltar não apaga o que foi aprendido', () => {
  beforeEach(() => { server.save = { skillTree: { char_fel: { cav_diagnostico: 2, arq_rotina: 1 } } }; });

  it('ao entrar, a árvore vem do save (sem nó de outra classe)', async () => {
    await loadState();
    expect(tree()).toEqual({ cav_diagnostico: 2 });
  });

  it('depois de aprender, recarregar o estado do servidor mantém o que o navegador tem', async () => {
    useGame.setState((s) => ({ characters: s.characters.map((c) => (c.id === 'char_fel' ? { ...c, unlockedSkills: { cav_diagnostico: 3 } } : c)) }));
    await loadState();
    expect(tree()).toEqual({ cav_diagnostico: 3 });
  });
});
