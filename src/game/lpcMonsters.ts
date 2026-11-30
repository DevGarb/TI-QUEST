/**
 * Monstros e invocações como criaturas LPC animadas (gerados por tools/build_lpc_monsters.py).
 * Cada criatura tem a folha completa do corpo (andar, golpe, estocada, disparo, conjurar, cair) e
 * segura uma arma LPC (camadas atrás e na frente do corpo, como o herói).
 */
import manifest from '../assets/lpc/monsters/monsters.json';
import type { EnemyState, Summon } from '../domain/arena';
import type { Rarity } from '../domain/weapons';
import type { WeaponId } from '../domain/types';
import { hasLpcWeapon, loadWeapon, type WeaponSheets } from './lpcWeapons';
import { ATTACK_MOTION, STAFF_CAST, type AttackMotion } from './weaponMotion';

export type CreatureId = keyof typeof manifest;
type Info = { body: 'male' | 'female'; weapon: { id: string; rarity: string } | null; ghost: boolean; noThrust: boolean };
const M = manifest as unknown as Record<CreatureId, Info>;

const FILES = import.meta.glob<string>('../assets/lpc/monsters/*.png', { eager: true, query: '?url', import: 'default' });
const URLS = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace('.png', ''), url]));

export type Creature = { id: CreatureId; sheet: HTMLImageElement; weapon: WeaponSheets | null; motion: AttackMotion; ghost: boolean };

/** Monstros comuns da caça (todos do tipo "esquecido", diferenciados pelo nome). */
const COMMONS: Record<string, CreatureId> = {
  'Pacote Corrompido': 'pacote', 'Cookie Velho': 'cookie', 'Log Infinito': 'log', 'Spam Alado': 'spam', 'Driver Fantasma': 'driver',
};

export function creatureOfEnemy(e: Pick<EnemyState, 'kind' | 'archetype'>): CreatureId {
  if (e.kind === 'minion') return 'lacaio';
  if (e.kind === 'common') return COMMONS[e.archetype.name] ?? 'lacaio';
  return e.archetype.id in M ? (e.archetype.id as CreatureId) : 'esquecido';
}

/** Todas as criaturas (a arena carrega todas ao abrir: invocação aparece já animada). */
export const CREATURE_IDS = Object.keys(M) as CreatureId[];

export function creatureOfSummon(kind: Summon['kind']): CreatureId {
  return kind;
}

/** Golpe desarmado (garras): golpe completo com contato no meio. */
const CLAWS: AttackMotion = { anim: 'slash', seq: [0, 1, 2, 3, 4, 5], contact: 3 };

function motionOf(info: Info): AttackMotion {
  if (!info.weapon) return CLAWS;
  const m = ATTACK_MOTION[info.weapon.id as WeaponId] ?? CLAWS;
  // Corpo sem estocada/disparo no LPC (manto): ataca conjurando
  return info.noThrust && (m.anim === 'thrust' || m.anim === 'shoot') ? STAFF_CAST : m;
}

/**
 * Folha "de andar" da criatura para a vila (corpo + arma de 64 px nas linhas de andar), no layout LPC
 * de 13×21 quadros. A vila não desenha camadas separadas, então a arma vai junto na mesma folha.
 */
export async function creatureWalkSheet(id: CreatureId): Promise<HTMLCanvasElement | null> {
  const c = await loadCreature(id);
  if (!c) return null;
  const out = document.createElement('canvas');
  out.width = c.sheet.width;
  out.height = c.sheet.height;
  const g = out.getContext('2d');
  if (!g) return null;
  const walk = c.weapon?.walk;
  const fit = walk && walk.fs === 64;
  if (fit && walk.bg) g.drawImage(walk.bg, 0, 0);
  g.drawImage(c.sheet, 0, 0);
  if (fit && walk.fg) g.drawImage(walk.fg, 0, 0);
  return out;
}

const cache = new Map<CreatureId, Promise<Creature | null>>();

/** Carrega a criatura (folha do corpo + arma). Null sem a imagem (ex.: testes). */
export function loadCreature(id: CreatureId): Promise<Creature | null> {
  let p = cache.get(id);
  if (!p) {
    const info = M[id];
    p = (async () => {
      const url = URLS.get(id);
      if (!url || typeof Image === 'undefined') return null;
      const sheet = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });
      if (!sheet) return null;
      const w = info.weapon;
      const weapon = w && hasLpcWeapon(w.id) ? await loadWeapon(w.id, w.rarity as Rarity, info.body).catch(() => null) : null;
      return { id, sheet, weapon, motion: motionOf(info), ghost: info.ghost };
    })();
    cache.set(id, p);
  }
  return p;
}
