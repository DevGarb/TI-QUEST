/**
 * Aparência do herói (camadas LPC). Cosmética: não altera atributos nem avaliação.
 * A classe continua sendo atribuída pelo Game Master.
 */
import type { ClassId } from './types';
import { GEAR, type GearId, type GearSlot } from './gear';

export type BodyType = 'male' | 'female';
export type HairStyle = 'long' | 'parted' | 'plain' | 'bob' | 'messy1' | 'buzzcut' | 'none';
export type Outfit = 'tunic' | 'leather' | 'robe';
export type Footwear = 'shoes' | 'boots';

export type Appearance = {
  body: BodyType;
  skin: string;
  eyes: string;
  hair: HairStyle;
  hairColor: string;
  beard: boolean;
  outfit: Outfit;
  outfitColor: string;
  legsColor: string;
  feet: Footwear;
  feetColor: string;
  cape: string | null;
  hat: string | null;
  glasses: boolean;
  /** Equipamentos vestidos (elmo, armadura, amuleto, anel), desenhados por cima da roupa. Vem do Ferreiro, não da criação. */
  gear?: Partial<Record<GearSlot, GearId>>;
  /**
   * Folha pronta, em `src/assets/lpc/folhas` e sem a extensão (experimento da T124): um desenho só, no lugar das
   * camadas LPC. Quem tem isso ignora pele, cabelo, roupa e equipamento — o desenho já vem fechado. Campo
   * opcional e sem padrão: herói salvo sem ele continua montado por camadas, como sempre.
   */
  sheet?: string;
};

/** Ordem de desenho de cada espaço de equipamento (entre as camadas LPC do herói). */
const GEAR_Z: Record<GearSlot, number> = { botas: 26, armadura: 66, luvas: 72, anel: 76, amuleto: 82, capa: 86, elmo: 132 };
/** Capas com parte de trás (vista de frente, a capa fica atrás do corpo): camada extra gear__<id>__bg__<corpo>. */
const CAPE_BACK = new Set<GearId>(['capa_plantao', 'capa_legado', 'manto_mudancas', 'manto_cio']);

type Opt<T extends string = string> = { id: T; label: string };

export const BODY_OPTIONS: Opt<BodyType>[] = [{ id: 'male', label: 'Masculino' }, { id: 'female', label: 'Feminino' }];
export const SKIN_OPTIONS: Opt[] = [
  { id: 'light', label: 'Clara' }, { id: 'amber', label: 'Âmbar' }, { id: 'olive', label: 'Oliva' }, { id: 'taupe', label: 'Morena clara' },
  { id: 'bronze', label: 'Bronze' }, { id: 'brown', label: 'Morena' }, { id: 'black', label: 'Retinta' },
];
export const EYE_OPTIONS: Opt[] = [{ id: 'brown', label: 'Castanhos' }, { id: 'blue', label: 'Azuis' }, { id: 'green', label: 'Verdes' }, { id: 'gray', label: 'Cinzas' }];
export const HAIR_OPTIONS: Opt<HairStyle>[] = [
  { id: 'long', label: 'Longo' }, { id: 'bob', label: 'Chanel' }, { id: 'parted', label: 'Repartido' }, { id: 'plain', label: 'Liso curto' },
  { id: 'messy1', label: 'Bagunçado' }, { id: 'buzzcut', label: 'Raspado' }, { id: 'none', label: 'Careca' },
];
export const HAIR_COLORS: Opt[] = [
  { id: 'black', label: 'Preto' }, { id: 'dark_brown', label: 'Castanho escuro' }, { id: 'chestnut', label: 'Castanho' },
  { id: 'light_brown', label: 'Castanho claro' }, { id: 'blonde', label: 'Loiro' }, { id: 'ginger', label: 'Ruivo' }, { id: 'red', label: 'Vermelho' },
  { id: 'gray', label: 'Grisalho' }, { id: 'white', label: 'Branco' }, { id: 'platinum', label: 'Platinado' }, { id: 'purple', label: 'Roxo' }, { id: 'blue', label: 'Azul' },
];
export const OUTFIT_OPTIONS: Array<Opt<Outfit> & { only?: BodyType }> = [
  { id: 'tunic', label: 'Túnica' }, { id: 'leather', label: 'Couro de aventureiro' }, { id: 'robe', label: 'Manto de mago', only: 'female' },
];
/** Cores de tecido (recoloridas pela paleta LPC). */
export const CLOTH_COLORS: Opt[] = [
  { id: 'purple', label: 'Roxo' }, { id: 'blue', label: 'Azul' }, { id: 'navy', label: 'Marinho' }, { id: 'teal', label: 'Turquesa' },
  { id: 'forest', label: 'Verde-floresta' }, { id: 'green', label: 'Verde' }, { id: 'red', label: 'Vermelho' }, { id: 'maroon', label: 'Vinho' },
  { id: 'yellow', label: 'Dourado' }, { id: 'tan', label: 'Areia' }, { id: 'brown', label: 'Marrom' }, { id: 'walnut', label: 'Nogueira' },
  { id: 'white', label: 'Branco' }, { id: 'gray', label: 'Cinza' }, { id: 'charcoal', label: 'Grafite' }, { id: 'black', label: 'Preto' },
];
/** O manto e o chapéu vêm em cores prontas (variantes LPC). */
export const ROBE_COLORS: Opt[] = [
  { id: 'purple', label: 'Roxo' }, { id: 'blue', label: 'Azul' }, { id: 'red', label: 'Vermelho' },
  { id: 'forest_green', label: 'Verde-floresta' }, { id: 'black', label: 'Preto' }, { id: 'white', label: 'Branco' },
];
export const HAT_COLORS: Opt[] = [
  { id: 'purple', label: 'Roxo' }, { id: 'blue', label: 'Azul' }, { id: 'red', label: 'Vermelho' },
  { id: 'teal', label: 'Turquesa' }, { id: 'forest', label: 'Verde' }, { id: 'black', label: 'Preto' },
];
export const FOOTWEAR_OPTIONS: Opt<Footwear>[] = [{ id: 'shoes', label: 'Sapatos' }, { id: 'boots', label: 'Botas' }];

/** Aparência inicial sugerida por classe (o jogador muda o que quiser). */
export const CLASS_LOOK: Record<ClassId, Appearance> = {
  arquimago: { body: 'female', skin: 'light', eyes: 'brown', hair: 'long', hairColor: 'dark_brown', beard: false, outfit: 'robe', outfitColor: 'purple', legsColor: 'black', feet: 'shoes', feetColor: 'black', cape: null, hat: 'purple', glasses: false },
  guardiao_firewall: { body: 'male', skin: 'taupe', eyes: 'gray', hair: 'buzzcut', hairColor: 'black', beard: false, outfit: 'leather', outfitColor: 'navy', legsColor: 'charcoal', feet: 'boots', feetColor: 'black', cape: 'blue', hat: null, glasses: false },
  cacador_bugs: { body: 'male', skin: 'bronze', eyes: 'brown', hair: 'parted', hairColor: 'chestnut', beard: true, outfit: 'leather', outfitColor: 'forest', legsColor: 'brown', feet: 'boots', feetColor: 'brown', cape: 'green', hat: null, glasses: false },
  ferreiro_codigo: { body: 'male', skin: 'light', eyes: 'green', hair: 'messy1', hairColor: 'dark_brown', beard: false, outfit: 'tunic', outfitColor: 'maroon', legsColor: 'walnut', feet: 'boots', feetColor: 'black', cape: null, hat: null, glasses: false },
  druida_redes: { body: 'female', skin: 'olive', eyes: 'green', hair: 'messy1', hairColor: 'ginger', beard: false, outfit: 'robe', outfitColor: 'forest_green', legsColor: 'brown', feet: 'shoes', feetColor: 'brown', cape: null, hat: null, glasses: false },
  paladino_suporte: { body: 'male', skin: 'brown', eyes: 'brown', hair: 'buzzcut', hairColor: 'black', beard: true, outfit: 'tunic', outfitColor: 'white', legsColor: 'tan', feet: 'boots', feetColor: 'brown', cape: 'yellow', hat: null, glasses: false },
  alquimista_dados: { body: 'female', skin: 'amber', eyes: 'blue', hair: 'messy1', hairColor: 'black', beard: false, outfit: 'tunic', outfitColor: 'teal', legsColor: 'charcoal', feet: 'shoes', feetColor: 'black', cape: null, hat: null, glasses: false },
  arqueiro_nuvem: { body: 'female', skin: 'light', eyes: 'blue', hair: 'long', hairColor: 'platinum', beard: false, outfit: 'leather', outfitColor: 'blue', legsColor: 'gray', feet: 'boots', feetColor: 'gray', cape: 'blue', hat: null, glasses: false },
  oraculo_ia: { body: 'male', skin: 'black', eyes: 'gray', hair: 'none', hairColor: 'gray', beard: true, outfit: 'tunic', outfitColor: 'teal', legsColor: 'black', feet: 'shoes', feetColor: 'black', cape: 'teal', hat: null, glasses: false },
  cavaleiro_hardware: { body: 'male', skin: 'olive', eyes: 'brown', hair: 'parted', hairColor: 'black', beard: false, outfit: 'leather', outfitColor: 'gray', legsColor: 'charcoal', feet: 'boots', feetColor: 'black', cape: 'red', hat: null, glasses: false },
};

export type LayerSpec = {
  /** Nome do arquivo em src/assets/lpc (sem .png). */
  file: string;
  z: number;
  recolor?: { material: 'body' | 'hair' | 'cloth'; to: string };
};

const ROBE_IDS = new Set(ROBE_COLORS.map((c) => c.id));
const HAT_IDS = new Set(HAT_COLORS.map((c) => c.id));

/** Corrige combinações impossíveis (ex.: manto só existe no corpo feminino). */
export function normalizeAppearance(a: Appearance): Appearance {
  const out = { ...a };
  if (out.outfit === 'robe' && out.body !== 'female') out.outfit = 'tunic';
  if (out.outfit === 'robe' && !ROBE_IDS.has(out.outfitColor)) out.outfitColor = 'purple';
  if (out.outfit !== 'robe' && out.outfitColor === 'forest_green') out.outfitColor = 'forest';
  if (out.hat && !HAT_IDS.has(out.hat)) out.hat = 'purple';
  if (out.gear) {
    // Só peças conhecidas e no espaço certo (dado salvo estragado não quebra o desenho)
    const gear: Partial<Record<GearSlot, GearId>> = {};
    for (const [slot, id] of Object.entries(out.gear) as [GearSlot, GearId][]) if (GEAR[id]?.slot === slot) gear[slot] = id;
    out.gear = Object.keys(gear).length ? gear : undefined;
    if (!out.gear) delete out.gear;
  }
  return out;
}

/** Lista de camadas na ordem de desenho (de trás para frente). */
export function resolveLayers(input: Appearance): LayerSpec[] {
  const a = normalizeAppearance(input);
  const b = a.body;
  const cloth = (to: string) => ({ material: 'cloth' as const, to });
  const layers: LayerSpec[] = [
    { file: `body_${b}`, z: 10, recolor: { material: 'body', to: a.skin } },
    { file: `head_${b}`, z: 100, recolor: { material: 'body', to: a.skin } },
    { file: `eyes__${a.eyes}`, z: 105 },
    { file: `pants_${b}`, z: 20, recolor: cloth(a.legsColor) },
    // Botas do Ferreiro substituem o calçado da criação
    ...(a.gear?.botas ? [] : [{ file: `${a.feet}_${b}`, z: a.feet === 'boots' ? 25 : 15, recolor: cloth(a.feetColor) }]),
  ];
  if (a.outfit === 'robe') {
    layers.push({ file: `robe_female__${a.outfitColor}`, z: 35 }, { file: 'belt_robe_female__white', z: 70 });
  } else {
    layers.push({ file: `tunic_${b}`, z: 35, recolor: cloth(a.outfitColor) });
    if (a.outfit === 'leather') layers.push({ file: `leather_${b}`, z: 60 });
  }
  if (a.cape && !a.gear?.capa) layers.push({ file: 'cape_bg', z: 5, recolor: cloth(a.cape) }, { file: 'cape_fg', z: 85, recolor: cloth(a.cape) });
  if (a.beard) layers.push({ file: 'beard', z: 110, recolor: { material: 'hair', to: a.hairColor } });
  if (a.glasses) layers.push({ file: 'glasses__black', z: 115 });
  if (a.hair !== 'none') layers.push({ file: `hair_${a.hair}`, z: 120, recolor: { material: 'hair', to: a.hairColor } });
  // Elmo, capuz ou coroa substituem o chapéu de mago
  if (a.hat && !a.gear?.elmo) layers.push({ file: `hat_wizard__${a.hat}`, z: 130 });
  for (const [slot, id] of Object.entries(a.gear ?? {}) as [GearSlot, GearId][]) {
    layers.push({ file: `gear__${id}__${b}`, z: GEAR_Z[slot] });
    if (slot === 'capa' && CAPE_BACK.has(id)) layers.push({ file: `gear__${id}__bg__${b}`, z: 4 });
  }
  return layers.sort((x, y) => x.z - y.z);
}

export function appearanceKey(a: Appearance): string {
  return JSON.stringify(normalizeAppearance(a));
}

function pick<T>(list: readonly T[], r: () => number): T {
  return list[Math.floor(r() * list.length)]!;
}

export function randomAppearance(r: () => number = Math.random): Appearance {
  const body = pick(BODY_OPTIONS, r).id;
  const outfits = OUTFIT_OPTIONS.filter((o) => !o.only || o.only === body);
  const outfit = pick(outfits, r).id;
  return normalizeAppearance({
    body,
    skin: pick(SKIN_OPTIONS, r).id,
    eyes: pick(EYE_OPTIONS, r).id,
    hair: pick(HAIR_OPTIONS, r).id,
    hairColor: pick(HAIR_COLORS, r).id,
    beard: body === 'male' && r() < 0.3,
    outfit,
    outfitColor: outfit === 'robe' ? pick(ROBE_COLORS, r).id : pick(CLOTH_COLORS, r).id,
    legsColor: pick(CLOTH_COLORS, r).id,
    feet: pick(FOOTWEAR_OPTIONS, r).id,
    feetColor: pick(CLOTH_COLORS, r).id,
    cape: r() < 0.4 ? pick(CLOTH_COLORS, r).id : null,
    hat: r() < 0.3 ? pick(HAT_COLORS, r).id : null,
    glasses: r() < 0.2,
  });
}

/**
 * Troca as cores de uma paleta por outra, pixel a pixel (RGBA).
 * `from` e `to` são listas de cores #RRGGBB na mesma ordem (do escuro ao claro).
 */
export function recolorPixels(data: Uint8ClampedArray, from: string[], to: string[]): void {
  const map = new Map<number, [number, number, number]>();
  const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  from.forEach((f, i) => {
    const [r, g, b] = rgb(f);
    if (to[i]) map.set((r << 16) | (g << 8) | b, rgb(to[i]!));
  });
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const hit = map.get((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
    if (hit) {
      data[i] = hit[0];
      data[i + 1] = hit[1];
      data[i + 2] = hit[2];
    }
  }
}
