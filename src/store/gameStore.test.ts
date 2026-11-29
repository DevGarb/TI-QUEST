import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY, useGame } from './gameStore';

describe('gameStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useGame.getState().resetDemo();
  });

  it('cria personagem com id único e persiste no localStorage', () => {
    const a = useGame.getState().createCharacter({ employeeDisplayName: 'Ana Lúcia', jobTitle: '', classId: 'cavaleiro_hardware', avatarId: 'av_bot' });
    const b = useGame.getState().createCharacter({ employeeDisplayName: 'Ana Lúcia', jobTitle: '', classId: 'cavaleiro_hardware', avatarId: 'av_bot' });
    expect(a.id).toBe('char_ana_lucia');
    expect(b.id).toBe('char_ana_lucia_2');
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.state.characters.some((c: { id: string }) => c.id === a.id)).toBe(true);
  });

  it('rejeita nome vazio', () => {
    expect(() => useGame.getState().createCharacter({ employeeDisplayName: '  ', jobTitle: '', classId: 'cavaleiro_hardware', avatarId: 'av_bot' })).toThrow();
  });

  it('jogador não altera classe; GM altera', () => {
    const s = useGame.getState();
    s.loginAsPlayer('char_felipe');
    s.assignClass('char_felipe', 'ferreiro_codigo');
    expect(useGame.getState().characters.find((c) => c.id === 'char_felipe')!.classId).toBe('cavaleiro_hardware');
    s.loginAsGameMaster();
    useGame.getState().assignClass('char_felipe', 'ferreiro_codigo');
    expect(useGame.getState().characters.find((c) => c.id === 'char_felipe')!.classId).toBe('ferreiro_codigo');
  });

  it('updateCharacter não aceita nome vazio e não mexe em classe', () => {
    useGame.getState().updateCharacter('char_victor', { employeeDisplayName: ' ', avatarId: 'av_cpu' });
    const v = useGame.getState().characters.find((c) => c.id === 'char_victor')!;
    expect(v.employeeDisplayName).toBe('Victor');
    expect(v.avatarId).toBe('av_cpu');
    expect(v.classId).toBe('ferreiro_codigo');
  });

  it('reset restaura a seed', () => {
    useGame.getState().createCharacter({ employeeDisplayName: 'Temp', jobTitle: '', classId: 'cavaleiro_hardware', avatarId: 'av_bot' });
    useGame.getState().resetDemo();
    expect(useGame.getState().characters).toHaveLength(4);
  });
});

describe('bolsa, Botica e recompensas', () => {
  beforeEach(() => useGame.getState().resetDemo());

  it('compra desconta moedas e não deixa ficar negativo', () => {
    const s = useGame.getState();
    expect(s.buyItem('char_isabelle', 'pocao_vida')).toBe(true);
    const w = useGame.getState().wallets.char_isabelle!;
    expect(w.gold).toBe(50 - 15);
    expect(w.items.pocao_vida).toBe(4);
    expect(useGame.getState().buyItem('char_isabelle', 'elixir')).toBe(false);
  });

  it('saque soma moedas e itens e desconta as poções usadas', () => {
    useGame.getState().settleLoot('char_felipe', { gold: 12, items: { pocao_mana: 1 } }, { pocao_vida: 2, pocao_mana: 1 });
    const w = useGame.getState().wallets.char_felipe!;
    expect(w.gold).toBe(62);
    expect(w.items).toMatchObject({ pocao_vida: 1, pocao_mana: 3 });
  });

  it('recompensa do monstro de um chamado só uma vez por dia', () => {
    const s = useGame.getState();
    expect(s.claimDailyReward('char_victor', 'q1', '2026-11-29')).toBe(true);
    expect(useGame.getState().claimDailyReward('char_victor', 'q1', '2026-11-29')).toBe(false);
    expect(useGame.getState().claimDailyReward('char_victor', 'q1', '2026-11-30')).toBe(true);
  });

  it('XP não muda com compras e saques', () => {
    const before = useGame.getState().ledger.length;
    useGame.getState().settleLoot('char_victor', { gold: 100, items: {} }, {});
    useGame.getState().buyItem('char_victor', 'elixir');
    expect(useGame.getState().ledger).toHaveLength(before);
  });
});

describe('migração dos dados salvos', () => {
  it('v5 → v6 troca as classes antigas e cria bolsas vazias', () => {
    const migrate = useGame.persist.getOptions().migrate!;
    const old = { characters: [{ id: 'x', classId: 'tecnomante' }, { id: 'y', classId: 'lider_tecnico' }], battles: [{ id: 'b' }] };
    const out = migrate(old, 5) as unknown as { characters: { classId: string }[]; battles: unknown[]; wallets: object };
    expect(out.characters.map((c) => c.classId)).toEqual(['arquimago', 'cacador_bugs']);
    expect(out.battles).toEqual([]);
    expect(out.wallets).toEqual({});
  });
});

describe('arsenal e Ferreiro', () => {
  beforeEach(() => useGame.getState().resetDemo());

  it('missão aprovada melhora uma arma da classe uma vez só', () => {
    const s = useGame.getState();
    expect(s.applyWeaponReward('char_victor', 'q_demo_003', 'lanca')).toBe(false); // não é arma do Ferreiro de Código
    expect(useGame.getState().applyWeaponReward('char_victor', 'q_demo_003', 'martelo')).toBe(true);
    expect(useGame.getState().armory.char_victor!.rarity.martelo).toBe('rara');
    expect(useGame.getState().applyWeaponReward('char_victor', 'q_demo_003', 'maca_escudo')).toBe(false);
  });

  it('missão não aprovada não dá melhoria', () => {
    expect(useGame.getState().applyWeaponReward('char_isabelle', 'q_demo_005', 'livro')).toBe(false);
  });

  it('equipar só aceita armas da classe', () => {
    useGame.getState().updateCharacter('char_isabelle', { weapon: 'cajado' });
    expect(useGame.getState().characters.find((c) => c.id === 'char_isabelle')!.weapon).toBe('cajado');
    useGame.getState().updateCharacter('char_isabelle', { weapon: 'martelo' });
    expect(useGame.getState().characters.find((c) => c.id === 'char_isabelle')!.weapon).toBe('cajado');
  });
});
