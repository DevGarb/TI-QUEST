import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY, useGame } from './gameStore';

describe('gameStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useGame.getState().resetDemo();
  });

  it('cria personagem com id único e persiste no localStorage', () => {
    const a = useGame.getState().createCharacter({ employeeDisplayName: 'Ana Lúcia', jobTitle: '', classId: 'guardiao', avatarId: 'av_bot' });
    const b = useGame.getState().createCharacter({ employeeDisplayName: 'Ana Lúcia', jobTitle: '', classId: 'guardiao', avatarId: 'av_bot' });
    expect(a.id).toBe('char_ana_lucia');
    expect(b.id).toBe('char_ana_lucia_2');
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.state.characters.some((c: { id: string }) => c.id === a.id)).toBe(true);
  });

  it('rejeita nome vazio', () => {
    expect(() => useGame.getState().createCharacter({ employeeDisplayName: '  ', jobTitle: '', classId: 'guardiao', avatarId: 'av_bot' })).toThrow();
  });

  it('jogador não altera classe; GM altera', () => {
    const s = useGame.getState();
    s.loginAsPlayer('char_felipe');
    s.assignClass('char_felipe', 'engenheiro');
    expect(useGame.getState().characters.find((c) => c.id === 'char_felipe')!.classId).toBe('guardiao');
    s.loginAsGameMaster();
    useGame.getState().assignClass('char_felipe', 'engenheiro');
    expect(useGame.getState().characters.find((c) => c.id === 'char_felipe')!.classId).toBe('engenheiro');
  });

  it('updateCharacter não aceita nome vazio e não mexe em classe', () => {
    useGame.getState().updateCharacter('char_victor', { employeeDisplayName: ' ', avatarId: 'av_cpu' });
    const v = useGame.getState().characters.find((c) => c.id === 'char_victor')!;
    expect(v.employeeDisplayName).toBe('Victor');
    expect(v.avatarId).toBe('av_cpu');
    expect(v.classId).toBe('engenheiro');
  });

  it('reset restaura a seed', () => {
    useGame.getState().createCharacter({ employeeDisplayName: 'Temp', jobTitle: '', classId: 'guardiao', avatarId: 'av_bot' });
    useGame.getState().resetDemo();
    expect(useGame.getState().characters).toHaveLength(4);
  });
});
