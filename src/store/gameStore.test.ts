import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY, attrPointsFree, gearOf, useGame } from './gameStore';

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

  it('equipamentos: compra com moedas (vai para a mochila), veste no inventário, tira e não vira XP', () => {
    const ledger = useGame.getState().ledger.length;
    expect(useGame.getState().buyGear('char_isabelle', 'elmo_headset')).toBe(false); // 140 moedas, só tem 50
    expect(useGame.getState().buyGear('char_isabelle', 'capuz_plantao')).toBe(true);
    expect(useGame.getState().wallets.char_isabelle!.gold).toBe(10);
    expect(gearOf(useGame.getState().gear, 'char_isabelle').equipped.elmo).toBeUndefined(); // comprar não veste
    expect(useGame.getState().buyGear('char_isabelle', 'capuz_plantao')).toBe(false);
    expect(useGame.getState().equipGear('char_isabelle', 'elmo', 'capuz_plantao')).toBe(true);
    expect(gearOf(useGame.getState().gear, 'char_isabelle').equipped.elmo).toBe('capuz_plantao');
    expect(useGame.getState().equipGear('char_isabelle', 'elmo', null)).toBe(true);
    expect(gearOf(useGame.getState().gear, 'char_isabelle').equipped.elmo).toBeUndefined();
    expect(useGame.getState().equipGear('char_isabelle', 'anel', 'sinete_root')).toBe(false); // não tem
    expect(useGame.getState().ledger).toHaveLength(ledger);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.state.gear.char_isabelle.owned).toEqual(['capuz_plantao']);
  });

  it('dado salvo de antes dos equipamentos continua valendo (sem equipamentos)', () => {
    expect(gearOf(undefined, 'char_felipe')).toEqual({ owned: [], equipped: {} });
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

describe('mês, atributos, habilidades e provas', () => {
  beforeEach(() => useGame.getState().resetDemo());

  it('só o Mestre fecha o mês; check-in dá os pontos e o pacote uma vez', () => {
    expect(useGame.getState().closeMonth('2026-11', [{ characterId: 'char_isabelle', absences: 1 }])).toBe(0);
    useGame.getState().loginAsGameMaster();
    expect(useGame.getState().closeMonth('2026-11', [{ characterId: 'char_isabelle', absences: 1 }])).toBe(1);
    const g = useGame.getState().monthGrants[0]!;
    expect(g.points).toBe(20);
    expect(Object.keys(g)).not.toContain('reason');
    expect(useGame.getState().claimMonth('char_isabelle', g.id)).toBe(true);
    expect(useGame.getState().claimMonth('char_isabelle', g.id)).toBe(false);
    expect(useGame.getState().wallets.char_isabelle!.items.elixir).toBe(1);
    expect(attrPointsFree(useGame.getState(), 'char_isabelle')).toBe(20);
    // mês já resgatado não é sobrescrito
    expect(useGame.getState().closeMonth('2026-11', [{ characterId: 'char_isabelle', absences: 0 }])).toBe(0);
  });

  it('distribui só pontos livres e redistribui pagando moedas', () => {
    const s = useGame.getState();
    s.loginAsGameMaster();
    s.closeMonth('2026-10', [{ characterId: 'char_felipe', absences: 0 }]);
    useGame.getState().claimMonth('char_felipe', 'mg_2026-10_char_felipe');
    expect(useGame.getState().allocateAttrs('char_felipe', { for: 22 })).toBe(false);
    expect(useGame.getState().allocateAttrs('char_felipe', { for: 15, vit: 6 })).toBe(true);
    expect(attrPointsFree(useGame.getState(), 'char_felipe')).toBe(0);
    expect(useGame.getState().respecAttrs('char_felipe')).toBe(true);
    expect(useGame.getState().wallets.char_felipe!.gold).toBe(0);
    expect(attrPointsFree(useGame.getState(), 'char_felipe')).toBe(21);
    expect(useGame.getState().respecAttrs('char_felipe')).toBe(false);
  });

  it('pontos de habilidade da caça sobem o nível; poder bloqueado não sobe', () => {
    useGame.getState().addHuntPoints('char_victor', 3, 0.4, '2026-11-29');
    expect(useGame.getState().upgradeSkill('char_victor', 'martelada')).toBe(true);
    expect(useGame.getState().upgradeSkill('char_victor', 'martelada')).toBe(true);
    expect(useGame.getState().upgradeSkill('char_victor', 'martelada')).toBe(false); // nível 4 custa 2, sobrou 1
    expect(useGame.getState().upgradeSkill('char_victor', 'golem')).toBe(false); // libera no nível 8 do herói
    const pr = useGame.getState().progress.char_victor!;
    expect(pr.skillLevels.martelada).toBe(3);
    expect(pr.huntDay).toEqual({ date: '2026-11-29', points: 3 });
  });

  it('prova: envia com nota ≥ 70%, só uma pendente, o Mestre valida e a insígnia aparece', () => {
    const tel = { pastes: [], pasteBlocked: 0, copies: 0, leaves: 0, awayMs: 0, perQuestionMs: [], totalMs: 1000 };
    const xpBefore = useGame.getState().ledger.length;
    expect(useGame.getState().submitExam('char_isabelle', 'sql_2', [1, 1, 1, 'distinct'], tel)).toBeNull(); // precisa do nível 1
    expect(useGame.getState().submitExam('char_isabelle', 'sql_1', [0, 0, 0, 'x'], tel)).toBeNull(); // nota baixa
    const a = useGame.getState().submitExam('char_isabelle', 'sql_1', [1, 2, 1, 'COUNT'], tel)!;
    expect(a.status).toBe('PENDING');
    expect(useGame.getState().submitExam('char_isabelle', 'sql_1', [1, 2, 1, 'COUNT'], tel)).toBeNull();
    expect(useGame.getState().reviewExam(a.id, 'APPROVED')).toBe(false); // só o Mestre
    useGame.getState().loginAsGameMaster();
    expect(useGame.getState().reviewExam(a.id, 'APPROVED', 'Boa!')).toBe(true);
    expect(useGame.getState().examAttempts[0]!.status).toBe('APPROVED');
    expect(useGame.getState().ledger).toHaveLength(xpBefore); // provas não mexem no XP do PDI
  });

  it('derrotar o monstro de um chamado fechado dá o XP dos pontos uma vez; chamado aberto não dá', () => {
    const s = useGame.getState();
    s.loginAsPlayer('char_isabelle');
    const xpOf = () => useGame.getState().ledger.filter((e) => e.characterId === 'char_isabelle').reduce((n, e) => n + e.amount, 0);
    const before = xpOf();
    expect(useGame.getState().claimTicketXp('char_isabelle', 'q_demo_014')).toBe(80);
    expect(xpOf()).toBe(before + 80);
    expect(useGame.getState().claimTicketXp('char_isabelle', 'q_demo_014')).toBe(0);
    const open = useGame.getState().quests.find((q) => q.assignedCharacterIds.includes('char_isabelle') && q.type === 'TICKET' && q.status !== 'APPROVED');
    if (open) expect(useGame.getState().claimTicketXp('char_isabelle', open.id)).toBe(0);
  });
});
