import { describe, expect, it } from 'vitest';
import type { Character, ClassId } from './types';
import { CLASSES, CLASS_LIST } from './classes';
import { computeAttributes } from './progression';
import {
  ATTRIBUTE_BONUS_PER_RANK,
  SKILL_TREES,
  availableSkillPoints,
  checkSkill,
  describeBlocker,
  learnSkill,
  skillById,
  skillTreeOf,
  spentSkillPoints,
  validSkillTree,
} from './skillTree';

describe('árvore que volta do save (validSkillTree)', () => {
  it('árvore válida volta inteira', () => {
    const tree = { cav_diagnostico: 2, cav_manutencao: 1 };
    expect(validSkillTree('cavaleiro_hardware', tree, 4)).toEqual(tree);
  });

  it('corta o que o nível, os pré-requisitos e os pontos não permitem', () => {
    // Nível 3 = 2 pontos: o Diagnóstico pede 3 ranks, só cabem 2; Prevenção pede nível 6; Manutenção ficou sem ponto.
    expect(validSkillTree('cavaleiro_hardware', { cav_diagnostico: 3, cav_manutencao: 1, cav_prevencao: 1 }, 3)).toEqual({ cav_diagnostico: 2 });
    // Sem a raiz, nada abaixo dela vale.
    expect(validSkillTree('cavaleiro_hardware', { cav_manutencao: 1 }, 9)).toEqual({});
  });

  it('ignora outra classe, rank acima do máximo e valor estranho', () => {
    expect(validSkillTree('cavaleiro_hardware', { arq_rotina: 3, cav_diagnostico: 99 }, 9)).toEqual({ cav_diagnostico: 3 });
    expect(validSkillTree('cavaleiro_hardware', { cav_diagnostico: 'x' }, 9)).toEqual({});
    expect(validSkillTree('cavaleiro_hardware', null, 9)).toEqual({});
    expect(validSkillTree('cavaleiro_hardware', [1, 2], 9)).toEqual({});
  });
});

function hero(classId: ClassId, unlockedSkills: Record<string, number> = {}, skillPoints = 1): Character {
  return {
    id: 'char_teste', employeeDisplayName: 'Teste', jobTitle: 'Teste', classId, avatarId: 'av_bot',
    isActive: true, skillPoints, unlockedSkills, createdAt: '2026-11-01T00:00:00Z',
  };
}

describe('estrutura das árvores', () => {
  it.each(CLASS_LIST.map((c) => c.id))('%s tem 6 nós seguindo a trilha da classe', (classId) => {
    const tree = skillTreeOf(classId);
    expect(tree).toHaveLength(6);
    expect(new Set(tree.map((n) => n.name))).toEqual(new Set(CLASSES[classId].skillTrack));
    expect(tree.filter((n) => n.prerequisites.length === 0)).toHaveLength(1);
  });

  it('ids são únicos e pré-requisitos existem na mesma classe e em linha anterior', () => {
    const all = Object.values(SKILL_TREES).flat();
    expect(new Set(all.map((n) => n.id)).size).toBe(all.length);
    for (const n of all) {
      for (const p of n.prerequisites) {
        const pre = skillById(p);
        expect(pre, `${n.id} → ${p}`).toBeDefined();
        expect(pre!.classId).toBe(n.classId);
        expect(pre!.tier).toBeLessThan(n.tier);
      }
    }
  });
});

describe('pontos de skill', () => {
  it('disponível = iniciais + 1 por nível acima do 1 − gastos', () => {
    expect(availableSkillPoints(hero('cavaleiro_hardware', {}, 2), 1)).toBe(2);
    expect(availableSkillPoints(hero('cavaleiro_hardware', {}, 2), 4)).toBe(5);
    expect(availableSkillPoints(hero('cavaleiro_hardware', { cav_diagnostico: 2 }, 2), 4)).toBe(3);
  });

  it('ranks de outra classe não contam como gastos (classe trocada pelo GM)', () => {
    expect(spentSkillPoints(hero('cavaleiro_hardware', { arq_rotina: 3 }))).toBe(0);
  });
});

describe('aprender skill', () => {
  it('aprende a raiz e sobe o rank sem alterar o original', () => {
    const c = hero('cacador_bugs', {}, 3);
    const r = learnSkill(c, 'cac_reproduzir', 2);
    expect(r).toEqual({ ok: true, rank: 1, unlockedSkills: { cac_reproduzir: 1 } });
    expect(c.unlockedSkills).toEqual({});
  });

  it('bloqueia sem o pré-requisito', () => {
    const r = checkSkill(hero('cacador_bugs', {}, 5), 'cac_review', 2);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.blockers).toEqual([{ kind: 'prerequisite', missing: [skillById('cac_reproduzir')] }]);
      expect(describeBlocker(r.blockers[0]!)).toBe('Requer Reproduzir o Defeito.');
    }
  });

  it('bloqueia por nível', () => {
    const r = checkSkill(hero('cacador_bugs', { cac_reproduzir: 1 }, 5), 'cac_review', 1);
    expect(r).toEqual({ ok: false, blockers: [{ kind: 'level', required: 2 }] });
  });

  it('bloqueia sem pontos suficientes', () => {
    const r = checkSkill(hero('cacador_bugs', { cac_reproduzir: 1 }, 1), 'cac_review', 1);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.blockers).toContainEqual({ kind: 'points', required: 1, available: 0 });
  });

  it('supremo exige os dois ramos', () => {
    const half = hero('ferreiro_codigo', { fer_logica: 1, fer_git: 1, fer_banco: 1 }, 20);
    const blocked = checkSkill(half, 'fer_arquitetura', 10);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.blockers).toEqual([{ kind: 'prerequisite', missing: [skillById('fer_testes')] }]);

    const full = hero('ferreiro_codigo', { ...half.unlockedSkills, fer_apis: 1, fer_testes: 1 }, 20);
    expect(checkSkill(full, 'fer_arquitetura', 10)).toEqual({ ok: true, nextRank: 1 });
  });

  it('não passa do rank máximo', () => {
    expect(checkSkill(hero('cavaleiro_hardware', { cav_diagnostico: 3 }, 9), 'cav_diagnostico', 9)).toEqual({ ok: false, blockers: [{ kind: 'max_rank' }] });
  });

  it('não aprende skill de outra classe', () => {
    expect(checkSkill(hero('cavaleiro_hardware', {}, 9), 'arq_rotina', 9)).toEqual({ ok: false, blockers: [{ kind: 'wrong_class' }] });
    expect(checkSkill(hero('cavaleiro_hardware', {}, 9), 'nao_existe', 9)).toEqual({ ok: false, blockers: [{ kind: 'wrong_class' }] });
  });
});

describe('efeito nos atributos', () => {
  it('cada rank soma bônus no atributo do nó', () => {
    const base = computeAttributes(hero('cavaleiro_hardware'), 1).diagnostico;
    const withSkill = computeAttributes(hero('cavaleiro_hardware', { cav_diagnostico: 2 }), 1).diagnostico;
    expect(withSkill - base).toBe(2 * ATTRIBUTE_BONUS_PER_RANK);
  });

  it('respeita o teto de 100', () => {
    expect(computeAttributes(hero('cavaleiro_hardware', { cav_diagnostico: 3, cav_inventario: 2 }), 60).diagnostico).toBe(100);
  });
});
