import { describe, expect, it, beforeEach, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { useGame } from './store/gameStore';
import { gameBus } from './game/bus';

// O Phaser precisa de canvas/WebGL reais; nos testes o mundo é substituído por um marcador.
vi.mock('./game/GameCanvas', () => ({ default: () => <div data-testid="game-canvas" /> }));

function renderAt(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

describe('jornada principal (Fase 1)', () => {
  beforeEach(() => {
    localStorage.clear();
    useGame.getState().resetDemo();
  });

  it('seleciona personagem, entra no mundo e abre missões pelo menu', async () => {
    renderAt('/characters');
    fireEvent.click(screen.getAllByRole('button', { name: 'Jogar' })[0]!);
    expect(await screen.findByTestId('game-canvas')).toBeInTheDocument();
    expect(screen.getByText('Isabelle')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
    fireEvent.click(screen.getByRole('button', { name: /Missões/ }));
    expect(screen.getByRole('dialog', { name: /Quadro de Missões/ })).toBeInTheDocument();
    expect(screen.getByText('Loop de Autenticação (GPO)')).toBeInTheDocument();
  });

  it('interagir com a Biblioteca no mundo abre o Grimório', async () => {
    useGame.getState().loginAsPlayer('char_felipe');
    renderAt('/mundo');
    await screen.findByTestId('game-canvas');
    act(() => gameBus.emit('interact', { kind: 'place', id: 'biblioteca' }));
    expect(screen.getByRole('button', { name: 'Abrir o Grimório da Guilda' })).toBeInTheDocument();
  });

  it('falar com um colega mostra o diálogo', async () => {
    useGame.getState().loginAsPlayer('char_felipe');
    renderAt('/mundo');
    await screen.findByTestId('game-canvas');
    act(() => gameBus.emit('interact', { kind: 'npc', id: 'char_danilo' }));
    expect(screen.getByRole('dialog', { name: 'Danilo' })).toHaveTextContent('Líder Técnico');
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

  it('a Academia mostra a trilha de PDI do personagem e as aulas', async () => {
    useGame.getState().loginAsPlayer('char_victor');
    renderAt('/mundo');
    await screen.findByTestId('game-canvas');
    act(() => gameBus.emit('interact', { kind: 'place', id: 'academia' }));
    const panel = screen.getByRole('dialog', { name: /Academia Arcana/ });
    expect(panel).toHaveTextContent('Cronograma de projetos com riscos e responsáveis');
    expect(panel).toHaveTextContent('Missão: PDI 30d — Cronograma com riscos');
    expect(panel).toHaveTextContent('Aulas da Academia');
  });

  it('o menu do jogo mostra os créditos da arte', async () => {
    useGame.getState().loginAsPlayer('char_felipe');
    renderAt('/mundo');
    await screen.findByTestId('game-canvas');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
    fireEvent.click(screen.getByRole('button', { name: /Créditos/ }));
    const panel = screen.getByRole('dialog', { name: 'Créditos da Arte' });
    expect(panel).toHaveTextContent('Liberated Pixel Cup');
    expect(panel).toHaveTextContent('CC-BY-SA');
  });

  it('cria um herói com aparência e entra no mundo com ele', async () => {
    renderAt('/characters');
    fireEvent.click(screen.getByText('Novo personagem'));
    expect(screen.getByRole('heading', { name: 'Criar Herói' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nome do herói'), { target: { value: 'Marina' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardião da Infraestrutura' }));
    fireEvent.click(screen.getByRole('button', { name: 'Feminino' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chanel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Criar herói' }));
    expect(await screen.findByTestId('game-canvas')).toBeInTheDocument();
    const marina = useGame.getState().characters.find((c) => c.employeeDisplayName === 'Marina')!;
    expect(marina.classId).toBe('guardiao');
    expect(marina.appearance).toMatchObject({ body: 'female', outfit: 'leather' });
    expect(screen.getByRole('button', { name: /Lançar Diagnóstico Rápido/ })).toBeInTheDocument();
  });
});
