import { beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_PROGRESS, STORAGE_KEY, attrPointsFree, gearOf, useGame } from './gameStore';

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

  it('jogador aprende skill só na própria árvore', () => {
    const s = useGame.getState();
    s.loginAsPlayer('char_danilo');
    expect(useGame.getState().learnSkill('char_danilo', 'cac_reproduzir').ok).toBe(true);
    expect(useGame.getState().learnSkill('char_felipe', 'cav_diagnostico').ok).toBe(false);
    const chars = useGame.getState().characters;
    expect(chars.find((c) => c.id === 'char_danilo')!.unlockedSkills).toEqual({ cac_reproduzir: 1 });
    expect(chars.find((c) => c.id === 'char_felipe')!.unlockedSkills).toEqual({});
  });

  it('GM não aprende skill pelo jogador, mas pode zerar a árvore', () => {
    useGame.getState().loginAsPlayer('char_danilo');
    useGame.getState().learnSkill('char_danilo', 'cac_reproduzir');
    useGame.getState().loginAsGameMaster();
    expect(useGame.getState().learnSkill('char_danilo', 'cac_reproduzir').ok).toBe(false);
    useGame.getState().resetSkills('char_danilo');
    expect(useGame.getState().characters.find((c) => c.id === 'char_danilo')!.unlockedSkills).toEqual({});
  });

  it('jogador não zera a própria árvore', () => {
    useGame.getState().loginAsPlayer('char_danilo');
    useGame.getState().learnSkill('char_danilo', 'cac_reproduzir');
    useGame.getState().resetSkills('char_danilo');
    expect(useGame.getState().characters.find((c) => c.id === 'char_danilo')!.unlockedSkills).toEqual({ cac_reproduzir: 1 });
  });

  it('trocar a classe devolve os pontos de skill', () => {
    useGame.getState().loginAsPlayer('char_danilo');
    useGame.getState().learnSkill('char_danilo', 'cac_reproduzir');
    useGame.getState().loginAsGameMaster();
    useGame.getState().assignClass('char_danilo', 'ferreiro_codigo');
    expect(useGame.getState().characters.find((c) => c.id === 'char_danilo')!.unlockedSkills).toEqual({});
  });

  it('missão: jogador entrega, GM aprova e o XP entra uma única vez', () => {
    const xp = () => useGame.getState().ledger.filter((e) => e.characterId === 'char_felipe').reduce((s, e) => s + e.amount, 0);
    const before = xp();
    useGame.getState().loginAsPlayer('char_felipe');
    expect(useGame.getState().startQuest('q_demo_017').ok).toBe(true);
    expect(useGame.getState().submitQuest('q_demo_017', 'Checklist aplicado em 10 chamados; dois ajustes no roteiro.').ok).toBe(true);
    // O jogador não valida a própria entrega.
    expect(useGame.getState().reviewQuest('q_demo_017', 'APPROVE', '')).toEqual({ ok: false, error: 'gm_only' });

    useGame.getState().loginAsGameMaster();
    expect(useGame.getState().reviewQuest('q_demo_017', 'APPROVE', 'Evidência conferida.').ok).toBe(true);
    expect(useGame.getState().reviewQuest('q_demo_017', 'APPROVE', 'Evidência conferida.').ok).toBe(false);
    expect(xp()).toBe(before + 200);
    expect(useGame.getState().quests.find((q) => q.id === 'q_demo_017')!.status).toBe('APPROVED');
  });

  it('missão: outro jogador não mexe e o GM cria missão nova', () => {
    useGame.getState().loginAsPlayer('char_victor');
    expect(useGame.getState().startQuest('q_demo_017')).toEqual({ ok: false, error: 'not_assigned' });
    expect(useGame.getState().createQuest({ title: 'X', description: '', type: 'DAILY', region: '', difficulty: 'EASY', assignedCharacterIds: ['char_victor'] })).toEqual({ ok: false, error: 'gm_only' });

    useGame.getState().loginAsGameMaster();
    const r = useGame.getState().createQuest({ title: 'Check-in da semana', description: '', type: 'WEEKLY', region: '', difficulty: 'EASY', assignedCharacterIds: ['char_victor'] });
    expect(r.ok && r.quest.id).toBe('q_020');
    expect(useGame.getState().quests).toHaveLength(20);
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
    expect(w.gold).toBe(50 - 35);
    expect(w.items.pocao_vida).toBe(4);
    expect(useGame.getState().buyItem('char_isabelle', 'elixir')).toBe(false);
  });

  it('entrada da Masmorra: cobra as moedas do nível, recusa sem moedas e nível trancado', () => {
    useGame.setState((st) => ({ wallets: { ...st.wallets, char_isabelle: { ...st.wallets.char_isabelle!, gold: 150 } } }));
    expect(useGame.getState().payDungeonEntry('char_isabelle', 1)).toBeNull();
    expect(useGame.getState().wallets.char_isabelle!.gold).toBe(50);
    expect(useGame.getState().payDungeonEntry('char_isabelle', 1)).toBe('Faltam 50 moedas para entrar.');
    expect(useGame.getState().wallets.char_isabelle!.gold).toBe(50);
    expect(useGame.getState().payDungeonEntry('char_isabelle', 5)).toBe('Este nível ainda está trancado para o seu herói.');
  });

  it('equipamentos: compra com moedas (vai para a mochila), veste no inventário, tira e não vira XP', () => {
    const ledger = useGame.getState().ledger.length;
    useGame.getState().settleLoot('char_isabelle', { gold: 450, items: {} }, {}); // 500 moedas no total (preços ×10, T97)
    expect(useGame.getState().buyGear('char_isabelle', 'elmo_headset')).toBe(false); // 1.400 moedas, só tem 500
    expect(useGame.getState().buyGear('char_isabelle', 'capuz_plantao')).toBe(true);
    expect(useGame.getState().wallets.char_isabelle!.gold).toBe(100);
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
  const migrate = () => useGame.persist.getOptions().migrate!;

  it('v5 → v11 troca as classes antigas, cria bolsas vazias e traz checklist e missões de PDI da seed', () => {
    const old = { characters: [{ id: 'x', classId: 'tecnomante' }, { id: 'y', classId: 'lider_tecnico' }], battles: [{ id: 'b' }], quests: [{ id: 'velha' }] };
    const out = migrate()(old, 5) as unknown as { characters: { classId: string }[]; battles: unknown[]; wallets: object; quests: { id: string }[]; checklists: unknown[]; progress: object };
    expect(out.characters.map((c) => c.classId)).toEqual(['arquimago', 'cacador_bugs']);
    expect(out.battles).toEqual([]);
    expect(out.wallets).toEqual({});
    expect(out.progress).toEqual({});
    expect(out.quests.some((q) => q.id === 'q_demo_017')).toBe(true);
    expect(out.checklists.length).toBeGreaterThan(0);
  });

  it('v10 → v11 guarda bolsas, batalhas e checklists e tira skills da árvore que não são da classe atual', () => {
    const v10 = {
      characters: [{ id: 'char_danilo', classId: 'cacador_bugs', unlockedSkills: { arq_rotina: 2, cac_reproduzir: 1 } }],
      quests: [], ledger: [], battles: [{ id: 'b' }], wallets: { char_danilo: { gold: 7, items: {} } }, checklists: [{ id: 'c' }],
    };
    const out = migrate()(v10, 10) as unknown as { characters: { unlockedSkills: object }[]; battles: unknown[]; wallets: Record<string, { gold: number }>; checklists: unknown[] };
    expect(out.characters[0]!.unlockedSkills).toEqual({ cac_reproduzir: 1 });
    expect(out.battles).toHaveLength(1);
    expect(out.wallets.char_danilo!.gold).toBe(7);
    expect(out.checklists).toEqual([{ id: 'c' }]);
  });

  it('v11 → v12 traz o PDI como dado do jogo e religa missões do rascunho antigo do Danilo', () => {
    const v11 = {
      characters: [], ledger: [], checklists: [],
      quests: [
        { id: 'q_demo_018', type: 'PDI', status: 'IN_PROGRESS', linkedPdiMilestoneId: 'pdi_dan_30' },
        { id: 'q_009', type: 'PDI', status: 'ASSIGNED', linkedPdiMilestoneId: 'pdi_dan_60', history: [{ action: 'CREATED' }] },
      ],
    };
    const out = migrate()(v11, 11) as unknown as { quests: { id: string; status: string; linkedPdiMilestoneId?: string }[]; pdiPlans: unknown[]; pdiMilestones: { id: string }[] };
    expect(out.pdiMilestones.some((m) => m.id === 'pdi_dan_jan')).toBe(true);
    expect(out.pdiPlans).toHaveLength(1);
    expect(out.quests.find((q) => q.id === 'q_demo_018')).toMatchObject({ status: 'IN_PROGRESS', linkedPdiMilestoneId: 'pdi_dan_jan' });
    expect(out.quests.find((q) => q.id === 'q_009')!.linkedPdiMilestoneId).toBe('pdi_dan_fev');
  });
});

describe('PDI no estado do jogo', () => {
  beforeEach(() => {
    localStorage.clear();
    useGame.getState().resetDemo();
  });

  it('só o GM salva o PDI', () => {
    useGame.getState().loginAsPlayer('char_danilo');
    expect(useGame.getState().savePdi({ characterId: 'char_danilo', goal: 'x', steps: [] })).toEqual({ ok: false, error: 'gm_only' });
  });

  it('passo marcado como feito rende os pontos de atributo do marco', () => {
    useGame.getState().loginAsGameMaster();
    const before = attrPointsFree(useGame.getState(), 'char_danilo');
    const steps = useGame.getState().pdiMilestones.filter((m) => m.characterId === 'char_danilo').map((m, i) => ({ ...m, status: i === 0 ? ('CONCLUIDO' as const) : m.status }));
    expect(useGame.getState().savePdi({ characterId: 'char_danilo', goal: 'Meta', steps })).toEqual({ ok: true });
    expect(attrPointsFree(useGame.getState(), 'char_danilo')).toBe(before + 3);
  });

  it('passo novo ganha id próprio; passo removido solta a missão ligada', () => {
    useGame.getState().loginAsGameMaster();
    const steps = useGame.getState().pdiMilestones.filter((m) => m.characterId === 'char_danilo' && m.id !== 'pdi_dan_jan');
    useGame.getState().savePdi({ characterId: 'char_danilo', goal: 'Meta', steps: [...steps, { goal: 'Revisão do semestre', month: '2027-07', status: 'PENDENTE' }] });
    const st = useGame.getState();
    expect(st.pdiMilestones.some((m) => m.id === 'pdi_dan_jan')).toBe(false);
    expect(st.pdiMilestones.find((m) => m.goal === 'Revisão do semestre')!.id).toBe('pdi_danilo_1');
    const q = st.quests.find((x) => x.id === 'q_demo_018')!;
    expect(q.linkedPdiMilestoneId).toBeUndefined();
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
    expect(attrPointsFree(useGame.getState(), 'char_isabelle')).toBe(20 + 40);   // 40 do começo (T105) + 20 do mês
    // mês já resgatado não é sobrescrito
    expect(useGame.getState().closeMonth('2026-11', [{ characterId: 'char_isabelle', absences: 0 }])).toBe(0);
  });

  it('distribui só pontos livres e redistribui pagando moedas', () => {
    const s = useGame.getState();
    s.loginAsGameMaster();
    s.closeMonth('2026-10', [{ characterId: 'char_felipe', absences: 0 }]);
    useGame.getState().claimMonth('char_felipe', 'mg_2026-10_char_felipe');
    const free = attrPointsFree(useGame.getState(), 'char_felipe');   // 40 do começo + 21 do mês + 2 por nível
    expect(free).toBeGreaterThanOrEqual(61);
    expect(useGame.getState().allocateAttrs('char_felipe', { for: free + 1 })).toBe(false);  // mais do que tem
    expect(useGame.getState().allocateAttrs('char_felipe', { for: 3, vit: 2 })).toBe(true);  // cada ponto custa 1
    expect(attrPointsFree(useGame.getState(), 'char_felipe')).toBe(free - 5);
    expect(useGame.getState().allocateAttrs('char_felipe', { for: 1 })).toBe(true);
    expect(attrPointsFree(useGame.getState(), 'char_felipe')).toBe(free - 6);
    expect(useGame.getState().respecAttrs('char_felipe')).toBe(true);
    expect(useGame.getState().wallets.char_felipe!.gold).toBe(0);
    expect(attrPointsFree(useGame.getState(), 'char_felipe')).toBe(free);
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

describe('atributos do zero (T105)', () => {
  it('herói de antes troca a base da classe por 40 pontos livres, uma vez', () => {
    useGame.getState().resetDemo();
    useGame.setState((s) => ({ progress: { ...s.progress, char_isabelle: { ...EMPTY_PROGRESS, attrV2: undefined, allocated: { int: 2 } } } }));
    const before = attrPointsFree(useGame.getState(), 'char_isabelle');
    expect(useGame.getState().startAttrsFromZero('char_isabelle')).toBe(true);
    expect(attrPointsFree(useGame.getState(), 'char_isabelle')).toBeGreaterThanOrEqual(Math.max(40, before + 40));   // 40 do começo, base da classe some
    expect(useGame.getState().startAttrsFromZero('char_isabelle')).toBe(false);           // só uma vez
  });
  it('caça: pontos de atributo somam e respeitam o limite de 4 por dia', () => {
    useGame.getState().resetDemo();
    const before = attrPointsFree(useGame.getState(), 'char_isabelle');
    useGame.getState().addHuntPoints('char_isabelle', 0, 0, '2026-12-08', 3, 0.5);
    useGame.getState().addHuntPoints('char_isabelle', 0, 0, '2026-12-08', 3, 0.1);
    expect(attrPointsFree(useGame.getState(), 'char_isabelle')).toBe(before + 4);
  });
});

describe('respec de habilidade depois do custo em Fibonacci (T98)', () => {
  it('quem subiu na tabela antiga recebe o que gastou, não o novo custo', () => {
    useGame.getState().resetDemo();
    useGame.setState((s) => ({
      wallets: { ...s.wallets, char_isabelle: { gold: 9999, items: { pocao_vida: 0, pocao_mana: 0, elixir: 0 } } },
      progress: { ...s.progress, char_isabelle: { ...EMPTY_PROGRESS, skillLevels: { frasco_volatil: 9 }, skillPoints: 0 } },
    }));
    expect(useGame.getState().respecSkills('char_isabelle')).toBe(true);
    expect(useGame.getState().progress.char_isabelle!.skillPoints).toBe(17);   // 1+1+2+2+2+3+3+3 (nível 9 pela tabela antiga)
  });
});
