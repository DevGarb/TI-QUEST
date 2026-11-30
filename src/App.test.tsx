import { describe, expect, it, beforeEach, vi } from 'vitest';
import { act, render, screen, fireEvent, within } from '@testing-library/react';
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
    expect(screen.getByRole('dialog', { name: 'Danilo' })).toHaveTextContent('Caçador de Bugs');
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

  it('árvore de skills no mundo: aprende a raiz e libera o próximo nó', async () => {
    useGame.getState().loginAsPlayer('char_danilo');
    renderAt('/mundo');
    await screen.findByTestId('game-canvas');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
    fireEvent.click(screen.getByRole('button', { name: /Árvore/ }));
    const panel = screen.getByRole('dialog', { name: 'Árvore de Skills' });
    expect(panel).toHaveTextContent('4pontos disponíveis');
    expect(screen.getByRole('button', { name: /^Casos de Teste, rank 0 de 3, bloqueada/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Reproduzir o Defeito, rank 0 de 3/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Aprender skill' }));
    expect(screen.getByRole('status')).toHaveTextContent('Reproduzir o Defeito agora está no rank 1.');
    expect(panel).toHaveTextContent('3pontos disponíveis');
    expect(screen.getByRole('button', { name: /^Casos de Teste, rank 0 de 3, disponível/ })).toBeInTheDocument();
    expect(useGame.getState().characters.find((c) => c.id === 'char_danilo')!.unlockedSkills).toEqual({ cac_reproduzir: 1 });
  });

  it('árvore de outro jogador é só leitura', () => {
    useGame.getState().loginAsPlayer('char_isabelle');
    renderAt('/skills/char_felipe');
    expect(screen.getByText('Árvore de Felipe')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aprender skill' })).not.toBeInTheDocument();
    expect(screen.getByText('Só Felipe aprende skills nesta árvore.')).toBeInTheDocument();
  });

  it('missões: jogador inicia e envia a entrega; GM aprova no console e o XP entra uma vez', () => {
    useGame.getState().loginAsPlayer('char_felipe');
    const { unmount } = renderAt('/missions');
    expect(screen.getByRole('heading', { name: 'Minhas missões' })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Checklist de encerramento aplicado/ })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar missão' }));
    expect(screen.getByRole('status')).toHaveTextContent('Missão iniciada.');
    const send = screen.getByRole('button', { name: 'Enviar para validação' });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('O que foi feito'), { target: { value: 'Medi a latência, troquei o patch cord e documentei.' } });
    fireEvent.click(send);
    expect(screen.getByRole('status')).toHaveTextContent('Entrega enviada para o Game Master.');
    unmount();

    const xpBefore = useGame.getState().ledger.filter((e) => e.characterId === 'char_felipe').length;
    useGame.getState().loginAsGameMaster();
    renderAt('/gm');
    const card = screen.getByRole('article', { name: 'Missão PDI 30d — Checklist de encerramento aplicado' });
    expect(card).toHaveTextContent('Medi a latência, troquei o patch cord e documentei.');
    // Pedir ajustes sem justificativa é recusado.
    fireEvent.click(within(card).getByRole('button', { name: 'Pedir ajustes' }));
    expect(within(card).getByRole('alert')).toHaveTextContent('justificativa');
    fireEvent.click(within(card).getByRole('button', { name: 'Aprovar e conceder XP' }));
    expect(within(card).getByRole('status')).toHaveTextContent('Missão aprovada. XP registrado no ledger.');
    expect(within(card).queryByRole('button', { name: 'Aprovar e conceder XP' })).not.toBeInTheDocument();
    expect(useGame.getState().ledger.filter((e) => e.characterId === 'char_felipe')).toHaveLength(xpBefore + 1);
  });

  it('Taverna: aceitar e entregar a missão pelo quadro no mundo', async () => {
    useGame.getState().loginAsPlayer('char_felipe');
    renderAt('/mundo');
    await screen.findByTestId('game-canvas');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
    fireEvent.click(screen.getByRole('button', { name: /Missões/ }));
    const board = screen.getByRole('dialog', { name: /Quadro de Missões/ });
    expect(board).toHaveTextContent('Atenda pelo GRTI. Quando o chamado for fechado e pontuado lá, o monstro dele acorda na Torre.');
    fireEvent.click(within(board).getAllByRole('button', { name: 'Aceitar missão' })[0]!);
    fireEvent.change(within(board).getByLabelText('O que foi feito'), { target: { value: 'Conferência feita e divergências justificadas.' } });
    fireEvent.click(within(board).getByRole('button', { name: 'Entregar ao Mestre' }));
    expect(board).toHaveTextContent('Aguardando a validação do Game Master.');
  });

  it('GM cadastra missão e registra o checklist semanal; jogador vê o próprio checklist', () => {
    useGame.getState().loginAsGameMaster();
    const { unmount } = renderAt('/gm?aba=nova');
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Check-in de segunda' } });
    fireEvent.click(screen.getByRole('button', { name: 'Atribuir missão' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha pelo menos um jogador.');
    fireEvent.click(screen.getByLabelText('Victor'));
    fireEvent.click(screen.getByRole('button', { name: 'Atribuir missão' }));
    expect(screen.getByRole('status')).toHaveTextContent('Missão “Check-in de segunda” atribuída.');
    expect(useGame.getState().quests.find((q) => q.title === 'Check-in de segunda')!.assignedCharacterIds).toEqual(['char_victor']);

    fireEvent.click(screen.getByRole('tab', { name: /Checklist semanal/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Victor' }));
    fireEvent.change(screen.getByLabelText('Agenda e planejamento'), { target: { value: '17' } });
    fireEvent.click(screen.getByLabelText('Não se aplica: Agenda e planejamento'));
    fireEvent.click(screen.getByRole('button', { name: 'Validar checklist' }));
    expect(screen.getByRole('alert')).toHaveTextContent('não se aplica');
    fireEvent.change(screen.getByLabelText('Observação: Agenda e planejamento'), { target: { value: 'Férias na semana' } });
    fireEvent.change(screen.getByLabelText('Justificativa geral'), { target: { value: 'Semana curta por férias, sem pendências.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Validar checklist' }));
    expect(screen.getByText(/Validado: fica registrado/)).toBeInTheDocument();
    unmount();

    useGame.getState().loginAsPlayer('char_victor');
    renderAt('/missions');
    expect(screen.getByText('Meu checklist semanal').closest('section')).toHaveTextContent('Semana curta por férias, sem pendências.');
  });

  it('jogador não vê o checklist de outra pessoa', () => {
    useGame.getState().loginAsPlayer('char_victor');
    renderAt('/missions');
    expect(screen.getByText('O Game Master ainda não validou nenhum checklist seu.')).toBeInTheDocument();
    expect(screen.queryByText(/Agenda em dia e PDI avançando/)).not.toBeInTheDocument();
  });

  it('missão de chamado mostra o GRTI e não tem botão de entrega', () => {
    useGame.getState().loginAsPlayer('char_felipe');
    renderAt('/missions');
    fireEvent.click(screen.getByRole('button', { name: /Latência da Rede no Financeiro/ }));
    const box = screen.getByRole('region', { name: 'Chamado do GRTI' });
    expect(box).toHaveTextContent('Pontuação: 4');
    expect(box).toHaveTextContent('o monstro fica adormecido');
    expect(screen.queryByRole('button', { name: 'Iniciar missão' })).not.toBeInTheDocument();
  });

  it('PDI: a missão mostra o marco e a trilha do jogador lista as missões ligadas', () => {
    useGame.getState().loginAsPlayer('char_victor');
    renderAt('/missions');
    const pdi = screen.getByText('Meu PDI · 30 / 60 / 90 dias').closest('section')!;
    expect(pdi).toHaveTextContent('Cronograma de projetos com riscos e responsáveis');
    fireEvent.click(within(pdi).getByRole('button', { name: /PDI 30d — Cronograma com riscos/ }));
    expect(screen.getByRole('region', { name: 'Marco do PDI de 30 dias' })).toHaveTextContent('0 de 1 missão aprovada');
  });

  it('GM: aprovar a missão de PDI conclui o marco', () => {
    useGame.getState().loginAsGameMaster();
    renderAt('/gm');
    const card = screen.getByRole('article', { name: 'Missão PDI 30d — Cronograma com riscos' });
    fireEvent.click(within(card).getByRole('button', { name: 'Aprovar e conceder XP' }));
    expect(within(card).getByRole('region', { name: 'Marco do PDI de 30 dias' })).toHaveTextContent('Concluído');
  });

  it('chamado não entra na fila do GM: o GRTI valida e o simulador fica no Console da Guilda', () => {
    useGame.getState().loginAsGameMaster();
    renderAt('/gm?aba=grti');
    expect(screen.getByRole('tab', { name: /Validação/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: /GRTI/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('article', { name: /Latência da Rede/ })).not.toBeInTheDocument();
  });

  it('GM cria missão ligada a um marco do PDI', () => {
    useGame.getState().loginAsGameMaster();
    renderAt('/gm?aba=nova');
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Protótipo do relatório com IA' } });
    fireEvent.click(screen.getByLabelText('Isabelle'));
    fireEvent.change(screen.getByLabelText('Marco do PDI (opcional)'), { target: { value: 'pdi_isa_60' } });
    fireEvent.click(screen.getByRole('button', { name: 'Atribuir missão' }));
    const q = useGame.getState().quests.find((x) => x.title === 'Protótipo do relatório com IA')!;
    expect(q).toMatchObject({ type: 'PDI', linkedPdiMilestoneId: 'pdi_isa_60' });
  });

  it('cria um herói com aparência e entra no mundo com ele', async () => {
    renderAt('/characters');
    fireEvent.click(screen.getByText('Novo personagem'));
    expect(screen.getByRole('heading', { name: 'Criar Herói' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nome do herói'), { target: { value: 'Marina' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cavaleiro do Hardware' }));
    fireEvent.click(screen.getByRole('button', { name: 'Feminino' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chanel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Criar herói' }));
    expect(await screen.findByTestId('game-canvas')).toBeInTheDocument();
    const marina = useGame.getState().characters.find((c) => c.employeeDisplayName === 'Marina')!;
    expect(marina.classId).toBe('cavaleiro_hardware');
    expect(marina.appearance).toMatchObject({ body: 'female', outfit: 'leather' });
    expect(screen.getByRole('button', { name: /Lançar Investida/ })).toBeInTheDocument();
  });
});
