import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import BattleScreen from './Battle';
import { SEED_CHARACTERS, SEED_QUESTS } from '../domain/seed';
import { useGame } from '../store/gameStore';

describe('tela de batalha', () => {
  it('mostra o monstro do chamado, executa uma ação e registra a fuga sem XP', async () => {
    useGame.getState().resetDemo();
    const ledgerBefore = useGame.getState().ledger.length;
    const quest = SEED_QUESTS.find((q) => q.id === 'q_demo_005')!;
    const onExit = vi.fn();
    render(<BattleScreen quest={quest} character={SEED_CHARACTERS[0]!} level={1} practice={false} onExit={onExit} />);

    expect(screen.getByRole('dialog', { name: /Serpente do Loop/ })).toBeInTheDocument();
    expect(screen.getByText(/Próxima:/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Golpe/ }));
    await waitFor(() => expect(screen.getByText(/Rodada 2/)).toBeInTheDocument(), { timeout: 6000 });

    fireEvent.click(screen.getByRole('button', { name: /Fugir/ }));
    await waitFor(() => expect(onExit).toHaveBeenCalledWith('FLED'), { timeout: 3000 });
    const { battles, ledger } = useGame.getState();
    expect(battles[battles.length - 1]).toMatchObject({ questId: 'q_demo_005', result: 'FLED', practice: false });
    expect(ledger).toHaveLength(ledgerBefore);
  }, 15000);
});
