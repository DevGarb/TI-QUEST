import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { useGame } from './store/gameStore';

function renderAt(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

describe('jornada principal (Fase 1)', () => {
  beforeEach(() => {
    localStorage.clear();
    useGame.getState().resetDemo();
  });

  it('seleciona personagem e vê dashboard com missões', () => {
    renderAt('/characters');
    fireEvent.click(screen.getAllByRole('button', { name: 'Jogar' })[0]!);
    expect(screen.getByText('Bem-vindo à Central GR')).toBeInTheDocument();
    expect(screen.getByText('Loop de Autenticação (GPO)')).toBeInTheDocument();
  });

  it('jogador não vê histórico de XP de outro jogador', () => {
    useGame.getState().loginAsPlayer('char_isabelle');
    renderAt('/character/char_felipe');
    expect(screen.getByText(/Visível apenas ao próprio jogador/)).toBeInTheDocument();
  });

  it('rota GM bloqueada para jogador', () => {
    useGame.getState().loginAsPlayer('char_isabelle');
    renderAt('/gm');
    expect(screen.queryByText('Console do Game Master')).not.toBeInTheDocument();
  });

  it('grimório: abre o livro, navega até um capítulo e mostra a assinatura do autor', () => {
    renderAt('/grimorio');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o Grimório da Guilda' }));
    expect(screen.getByRole('heading', { name: 'Sumário' })).toBeInTheDocument();
    expect(screen.queryByText(/Onboarding de Equipamentos/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Substituição de Toner e Baixa no Almoxarifado'));
    expect(screen.getByTestId('grimoire-signature')).toHaveTextContent('Felipe');
  });
});
