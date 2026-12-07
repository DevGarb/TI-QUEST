/**
 * Materiais de refino (T97): um por espaço de equipamento, mais um para armas. Caem de elites e dos chefes dos
 * chamados e serão gastos no refino do Ferreiro (ainda não existe). Recreativos: nunca viram XP nem avaliação.
 * Ficam na mesma mochila das poções (`wallet.items`), como campo opcional: carteiras antigas continuam válidas.
 */
import type { GearSlot } from './gear';

export type MaterialId = 'mat_arma' | 'mat_elmo' | 'mat_armadura' | 'mat_luvas' | 'mat_botas' | 'mat_capa' | 'mat_amuleto' | 'mat_anel';

export type MaterialDef = { id: MaterialId; name: string; color: string; for: 'arma' | GearSlot; lore: string };

export const MATERIALS: Record<MaterialId, MaterialDef> = {
  mat_arma: { id: 'mat_arma', name: 'Lingote de Silício', color: '#9fb8d6', for: 'arma', lore: 'Refinar armas.' },
  mat_elmo: { id: 'mat_elmo', name: 'Placa de Circuito', color: '#4fd18b', for: 'elmo', lore: 'Refinar elmos.' },
  mat_armadura: { id: 'mat_armadura', name: 'Malha de Cobre', color: '#d98a4a', for: 'armadura', lore: 'Refinar armaduras.' },
  mat_luvas: { id: 'mat_luvas', name: 'Fio de Fibra Óptica', color: '#7fe3ff', for: 'luvas', lore: 'Refinar luvas.' },
  mat_botas: { id: 'mat_botas', name: 'Sola Antiestática', color: '#8a8f99', for: 'botas', lore: 'Refinar botas.' },
  mat_capa: { id: 'mat_capa', name: 'Tecido de Patch Cord', color: '#b583ff', for: 'capa', lore: 'Refinar capas.' },
  mat_amuleto: { id: 'mat_amuleto', name: 'Chip Lascado', color: '#ffd36b', for: 'amuleto', lore: 'Refinar amuletos.' },
  mat_anel: { id: 'mat_anel', name: 'Solda de Prata', color: '#e6e6f0', for: 'anel', lore: 'Refinar anéis.' },
};

export const MATERIAL_LIST: MaterialDef[] = Object.values(MATERIALS);
export const isMaterial = (id: string): id is MaterialId => id in MATERIALS;
export const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[];
