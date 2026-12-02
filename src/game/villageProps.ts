/**
 * Vida da vila em voxel 3D (blocos), no mesmo estilo das árvores e cercas: plantações, pomar, objetos de rua
 * (barris, caixotes, feno, poço, bancos, barracas, placas, canteiros, espantalho, cocho, galinheiro, celeiro,
 * moinho) e bichos que andam sozinhos (vacas, ovelhas, porcos, galinhas e patos).
 *
 * Tudo é desenhado por código (sem arte de terceiros). As posições vêm do mapa (villageMap.ts: `props`, `herds`,
 * tiles CROP e ORCHARD). Os bichos são só visuais: não bloqueiam ninguém.
 */
import * as THREE from 'three';
import { TILE, type AnimalKind, type Herd, type Prop, type VillageMap } from './villageMap';

type Animated = (time: number, dt: number) => void;

const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, emissive?: string) {
  const key = `${color}|${emissive ?? ''}`;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity: 0.8 } : {}) });
    mats.set(key, m);
  }
  return m;
}
const boxGeo = new THREE.BoxGeometry(1, 1, 1);

/** Bloco colorido com o centro da base em (x, y, z). */
function box(parent: THREE.Object3D, w: number, h: number, d: number, color: string, x: number, y: number, z: number, emissive?: string) {
  const m = new THREE.Mesh(boxGeo, mat(color, emissive));
  m.scale.set(w, h, d);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const hash = (a: number, b = 0) => {
  const h = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return h - Math.floor(h);
};

/* ───────────────────────── plantações e pomar ───────────────────────── */

/** Plantas em cada casa de plantação: trigo, repolho e cenoura alternando por fileira (instanciado). */
export function buildCrops(map: VillageMap, scene: THREE.Scene) {
  const kinds = [
    { stalk: '#d9b54a', top: '#f0d070', h: 0.55, w: 0.08 }, // trigo
    { stalk: '#3e8a3a', top: '#7cc65a', h: 0.28, w: 0.3 }, // repolho
    { stalk: '#4f9a3c', top: '#ff8a3d', h: 0.32, w: 0.1 }, // cenoura (rama verde, pontinha laranja no chão)
  ];
  const lists = kinds.map(() => [] as THREE.Matrix4[]);
  const tops = kinds.map(() => [] as THREE.Matrix4[]);
  const q = new THREE.Quaternion();
  map.tiles.forEach((row, y) => row.forEach((t, x) => {
    if (t !== TILE.CROP) return;
    const k = Math.floor(y / 2) % kinds.length;
    const kd = kinds[k]!;
    for (let i = 0; i < 3; i++) {
      const px = x + 0.2 + i * 0.3 + (hash(x, y + i) - 0.5) * 0.08;
      const pz = y + 0.5 + (hash(y, x + i) - 0.5) * 0.25;
      const h = kd.h * (0.8 + hash(x + i, y) * 0.4);
      lists[k]!.push(new THREE.Matrix4().compose(new THREE.Vector3(px, h / 2, pz), q, new THREE.Vector3(kd.w, h, kd.w)));
      const th = k === 2 ? 0.08 : 0.12;
      tops[k]!.push(new THREE.Matrix4().compose(new THREE.Vector3(px, k === 2 ? 0.04 : h, pz), q, new THREE.Vector3(k === 1 ? kd.w * 1.1 : 0.14, th, k === 1 ? kd.w * 1.1 : 0.14)));
    }
  }));
  const add = (list: THREE.Matrix4[], color: string) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(boxGeo, mat(color), list.length);
    list.forEach((mx, i) => m.setMatrixAt(i, mx));
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  };
  kinds.forEach((kd, i) => {
    add(lists[i]!, kd.stalk);
    add(tops[i]!, kd.top);
  });
}

/** Árvores do pomar: tronco, copa em blocos e frutas vermelhas, amarelas ou laranja. */
export function buildOrchard(map: VillageMap, scene: THREE.Scene) {
  const fruitColors = ['#d12b4a', '#f2c94c', '#ff8a3d'];
  map.tiles.forEach((row, y) => row.forEach((t, x) => {
    if (t !== TILE.ORCHARD) return;
    const g = new THREE.Group();
    const r = hash(x, y);
    box(g, 0.22, 0.9, 0.22, '#6b4423', 0, 0, 0);
    box(g, 1.2, 0.75, 1.2, '#3f8a3a', 0, 0.85, 0);
    box(g, 0.85, 0.5, 0.85, '#4fa344', 0, 1.55, 0);
    box(g, 0.5, 0.3, 0.5, '#5bb54d', 0.1, 2.0, 0.05);
    const fruit = fruitColors[Math.floor(r * 3)]!;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + r;
      box(g, 0.13, 0.13, 0.13, fruit, Math.cos(a) * 0.62, 0.95 + (i % 2) * 0.45, Math.sin(a) * 0.62);
    }
    g.position.set(x + 0.5, 0, y + 0.5);
    g.rotation.y = r * Math.PI;
    scene.add(g);
  }));
}

/* ───────────────────────── objetos de rua ───────────────────────── */

const WOOD = '#7a4f28';
const WOOD_D = '#5a3a1e';
const WOOD_L = '#9a6a3a';
const STONE = '#8c877d';
const STONE_D = '#6e6a62';

function makeProp(p: Prop, animated: Animated[]): THREE.Group {
  const g = new THREE.Group();
  const cx = p.w / 2;
  const cz = p.h / 2;
  switch (p.kind) {
    case 'barrel': {
      box(g, 0.5, 0.7, 0.5, p.variant ? '#6b4423' : WOOD, cx, 0, cz);
      for (const y of [0.12, 0.5]) box(g, 0.54, 0.07, 0.54, '#3a3f4b', cx, y, cz);
      box(g, 0.42, 0.04, 0.42, WOOD_L, cx, 0.7, cz);
      break;
    }
    case 'crate': {
      box(g, 0.62, 0.55, 0.62, WOOD_L, cx, 0, cz);
      box(g, 0.66, 0.08, 0.66, WOOD_D, cx, 0, cz);
      box(g, 0.66, 0.08, 0.66, WOOD_D, cx, 0.47, cz);
      box(g, 0.08, 0.55, 0.66, WOOD_D, cx, 0, cz);
      break;
    }
    case 'hay': {
      box(g, 0.8, 0.5, 0.6, '#e3c35a', cx, 0, cz);
      box(g, 0.82, 0.06, 0.62, '#b8932e', cx, 0.15, cz);
      box(g, 0.82, 0.06, 0.62, '#b8932e', cx, 0.33, cz);
      break;
    }
    case 'well': {
      box(g, 0.95, 0.5, 0.95, STONE, cx, 0, cz);
      box(g, 0.7, 0.04, 0.7, '#2a5a9a', cx, 0.48, cz, '#1d4f9a');
      for (const dx of [-0.38, 0.38]) box(g, 0.1, 1.0, 0.1, WOOD_D, cx + dx, 0.5, cz);
      box(g, 1.1, 0.12, 0.7, '#8e2a1f', cx, 1.45, cz);
      box(g, 0.8, 0.06, 0.06, WOOD, cx, 1.15, cz);
      const bucket = box(g, 0.18, 0.18, 0.18, WOOD_L, cx, 0.75, cz);
      animated.push((t) => { bucket.position.y = 0.84 + Math.sin(t * 0.8) * 0.12; });
      break;
    }
    case 'bench': {
      box(g, 0.9, 0.08, 0.36, WOOD_L, cx, 0.3, cz);
      box(g, 0.9, 0.3, 0.06, WOOD, cx, 0.38, cz - 0.17);
      for (const dx of [-0.38, 0.38]) box(g, 0.08, 0.3, 0.3, WOOD_D, cx + dx, 0, cz);
      break;
    }
    case 'stall': {
      const awn = p.variant ? ['#2f6fb0', '#e8e1c8'] : ['#d12b4a', '#f4f1e8'];
      box(g, p.w * 0.95, 0.55, 0.7, WOOD, cx, 0, cz);
      for (const dx of [-p.w / 2 + 0.12, p.w / 2 - 0.12]) box(g, 0.08, 1.3, 0.08, WOOD_D, cx + dx, 0.55, cz - 0.3);
      for (let i = 0; i < 6; i++) box(g, (p.w * 1.05) / 6, 0.08, 0.95, awn[i % 2]!, cx - (p.w * 1.05) / 2 + ((p.w * 1.05) / 6) * (i + 0.5), 1.8, cz - 0.05);
      // Mercadorias em cima do balcão
      const goods = p.variant ? ['#f2c94c', '#ff8a3d', '#d12b4a'] : ['#7cc65a', '#d12b4a', '#cfe6ff'];
      goods.forEach((c, i) => box(g, 0.2, 0.16, 0.2, c, cx - 0.5 + i * 0.5, 0.55, cz));
      break;
    }
    case 'sign': {
      box(g, 0.1, 1.1, 0.1, WOOD_D, cx, 0, cz);
      const a = box(g, 0.7, 0.2, 0.06, WOOD_L, cx + 0.2, 0.85, cz);
      const b = box(g, 0.6, 0.18, 0.06, WOOD_L, cx - 0.18, 0.6, cz + 0.02);
      a.rotation.y = p.variant ? 0.5 : -0.3;
      b.rotation.y = p.variant ? -0.4 : 0.5;
      break;
    }
    case 'planter': {
      box(g, 0.8, 0.3, 0.8, STONE_D, cx, 0, cz);
      box(g, 0.68, 0.06, 0.68, '#5a3a1e', cx, 0.3, cz);
      const flowers = p.variant ? ['#ff6b81', '#ffd36b', '#ffffff'] : ['#b066ff', '#5ab0ff', '#ffd36b'];
      for (let i = 0; i < 5; i++) {
        const ax = cx - 0.25 + (i % 3) * 0.25;
        const az = cz - 0.15 + Math.floor(i / 3) * 0.3;
        box(g, 0.04, 0.22, 0.04, '#3e8a3a', ax, 0.36, az);
        box(g, 0.12, 0.1, 0.12, flowers[i % 3]!, ax, 0.56, az);
      }
      break;
    }
    case 'scarecrow': {
      box(g, 0.1, 1.5, 0.1, WOOD_D, cx, 0, cz);
      box(g, 1.1, 0.1, 0.1, WOOD_D, cx, 1.0, cz);
      box(g, 0.45, 0.55, 0.3, '#8e2a1f', cx, 0.75, cz);
      box(g, 0.3, 0.3, 0.3, '#e3c35a', cx, 1.35, cz);
      box(g, 0.5, 0.08, 0.5, '#6b4423', cx, 1.62, cz);
      box(g, 0.28, 0.2, 0.28, '#6b4423', cx, 1.7, cz);
      for (const dx of [-0.55, 0.55]) box(g, 0.14, 0.14, 0.14, '#e3c35a', cx + dx, 0.95, cz);
      break;
    }
    case 'trough': {
      box(g, p.w * 0.9, 0.35, 0.5, WOOD, cx, 0, cz);
      box(g, p.w * 0.8, 0.05, 0.38, p.variant ? '#e3c35a' : '#3a78c2', cx, 0.32, cz);
      break;
    }
    case 'coop': {
      box(g, p.w * 0.85, 0.9, p.h * 0.75, '#e6d5ad', cx, 0.25, cz);
      for (const [dx, dz] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]] as const) box(g, 0.1, 0.25, 0.1, WOOD_D, cx + dx, 0, cz + dz);
      const roofA = box(g, p.w * 0.95, 0.1, p.h * 0.5, '#8e2a1f', cx, 1.2, cz - 0.3);
      const roofB = box(g, p.w * 0.95, 0.1, p.h * 0.5, '#8e2a1f', cx, 1.2, cz + 0.3);
      roofA.rotation.x = 0.45;
      roofB.rotation.x = -0.45;
      box(g, 0.3, 0.35, 0.05, '#2a1c12', cx, 0.35, cz + p.h * 0.38);
      box(g, 0.12, 0.5, 0.5, WOOD_L, cx + 0.15, 0, cz + p.h * 0.55).rotation.x = -0.6;
      break;
    }
    case 'barn': {
      // Celeiro vermelho com faixas brancas, porta grande em X e telhado de duas águas (degraus de blocos)
      const d = p.h * 0.9;
      box(g, p.w, 2.2, d, '#a8382c', cx, 0, cz);
      box(g, p.w + 0.04, 0.1, d + 0.04, '#f4f1e8', cx, 0, cz);
      const fz = cz + d / 2 + 0.03;
      box(g, 1.8, 1.7, 0.06, '#7a2a20', cx, 0, fz);
      box(g, 1.8, 0.1, 0.07, '#f4f1e8', cx, 1.6, fz);
      const x1 = box(g, 2.3, 0.1, 0.07, '#f4f1e8', cx, 0.8, fz);
      const x2 = box(g, 2.3, 0.1, 0.07, '#f4f1e8', cx, 0.8, fz);
      x1.rotation.z = 0.75;
      x2.rotation.z = -0.75;
      // Empena (triângulo de frente) em degraus e telhado cinza em degraus por cima
      for (let i = 0; i < 4; i++) {
        const w = p.w * (1 - i * 0.24);
        box(g, w, 0.38, d, '#a8382c', cx, 2.2 + i * 0.38, cz);
        box(g, w + 0.3, 0.12, d + 0.3, '#5a5550', cx, 2.2 + i * 0.38 + 0.36, cz);
      }
      box(g, 0.6, 0.5, 0.06, '#f4f1e8', cx, 2.45, fz);
      box(g, 0.42, 0.34, 0.07, '#2a1c12', cx, 2.53, fz);
      break;
    }
    case 'windmill': {
      // Torre de pedra afunilando, telhado e pás que giram
      box(g, 2.2, 1.4, 2.2, STONE, cx, 0, cz);
      box(g, 1.8, 1.4, 1.8, '#9a958b', cx, 1.4, cz);
      box(g, 1.4, 1.2, 1.4, STONE, cx, 2.8, cz);
      box(g, 1.7, 0.5, 1.7, '#8e2a1f', cx, 4.0, cz);
      box(g, 1.1, 0.5, 1.1, '#8e2a1f', cx, 4.5, cz);
      box(g, 0.6, 0.9, 0.06, '#2a1c12', cx, 0, cz + 1.12);
      box(g, 0.4, 0.4, 0.06, '#ffd36b', cx, 2.3, cz + 0.92, '#ffb347');
      const hub = new THREE.Group();
      hub.position.set(cx, 3.6, cz + 0.95);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI) / 2;
        box(arm, 0.12, 2.0, 0.08, WOOD_D, 0, 0.1, 0);
        box(arm, 0.5, 1.5, 0.04, '#e8e1c8', 0.3, 0.55, 0);
        hub.add(arm);
      }
      box(hub, 0.3, 0.3, 0.2, WOOD_D, 0, -0.15, 0);
      g.add(hub);
      animated.push((t) => { hub.rotation.z = t * 0.6; });
      break;
    }
  }
  return g;
}

/** Objetos grandes (celeiro, moinho) devolvidos para ficarem translúcidos com o herói atrás, como os prédios. */
export function buildProps(map: VillageMap, scene: THREE.Scene, animated: Animated[]): { g: THREE.Group; p: Prop }[] {
  const big: { g: THREE.Group; p: Prop }[] = [];
  for (const p of map.props) {
    const g = makeProp(p, animated);
    g.position.set(p.x, 0, p.y);
    scene.add(g);
    if (p.kind === 'barn' || p.kind === 'windmill') {
      // Material próprio: ficar translúcido não pode afetar outros objetos da mesma cor
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.material = (m.material as THREE.MeshStandardMaterial).clone();
      });
      big.push({ g, p });
    }
  }
  return big;
}

/* ───────────────────────── bichos ───────────────────────── */

type Model = { root: THREE.Group; legs: THREE.Object3D[]; head: THREE.Object3D | null; size: number; speed: number };

function legsAt(g: THREE.Group, color: string, w: number, h: number, xs: number[], zs: number[]): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  for (const x of xs) for (const z of zs) {
    const pivot = new THREE.Group();
    pivot.position.set(x, h, z);
    box(pivot, w, h, w, color, 0, -h, 0);
    g.add(pivot);
    out.push(pivot);
  }
  return out;
}

function makeAnimal(kind: AnimalKind, r: number): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let legs: THREE.Object3D[] = [];
  let head: THREE.Object3D | null = null;
  const headGroup = (x: number, y: number, z: number) => {
    const h = new THREE.Group();
    h.position.set(x, y, z);
    body.add(h);
    return h;
  };
  switch (kind) {
    case 'cow': {
      const spots = r > 0.5;
      box(body, 1.1, 0.55, 0.6, spots ? '#f4f1e8' : '#8a5a3a', 0, 0.45, 0);
      if (spots) {
        box(body, 0.35, 0.3, 0.62, '#2a2420', -0.2, 0.6, 0);
        box(body, 0.25, 0.2, 0.62, '#2a2420', 0.3, 0.5, 0);
      }
      legs = legsAt(body, spots ? '#f4f1e8' : '#6b4423', 0.14, 0.45, [-0.4, 0.4], [-0.2, 0.2]);
      head = headGroup(0.6, 0.75, 0);
      box(head, 0.35, 0.38, 0.4, spots ? '#f4f1e8' : '#8a5a3a', 0.12, -0.15, 0);
      box(head, 0.12, 0.2, 0.36, '#f2a6a6', 0.32, -0.15, 0);
      for (const z of [-0.24, 0.24]) box(head, 0.06, 0.12, 0.06, '#e8e1c8', 0.1, 0.22, z);
      for (const z of [-0.12, 0.12]) box(head, 0.03, 0.06, 0.06, '#111', 0.3, 0.05, z);
      return { root, legs, head, size: 1, speed: 0.45 };
    }
    case 'sheep': {
      box(body, 0.75, 0.5, 0.55, '#f2efe6', 0, 0.32, 0);
      box(body, 0.6, 0.15, 0.45, '#ffffff', 0, 0.82, 0);
      legs = legsAt(body, '#2a2420', 0.1, 0.32, [-0.25, 0.25], [-0.15, 0.15]);
      head = headGroup(0.42, 0.62, 0);
      box(head, 0.26, 0.3, 0.28, '#2a2420', 0.08, -0.18, 0);
      box(head, 0.3, 0.12, 0.34, '#f2efe6', 0.02, 0.08, 0);
      return { root, legs, head, size: 0.8, speed: 0.4 };
    }
    case 'pig': {
      box(body, 0.75, 0.42, 0.48, '#f2a6b0', 0, 0.22, 0);
      legs = legsAt(body, '#e08a96', 0.12, 0.22, [-0.25, 0.25], [-0.13, 0.13]);
      head = headGroup(0.42, 0.42, 0);
      box(head, 0.28, 0.3, 0.36, '#f2a6b0', 0.05, -0.15, 0);
      box(head, 0.08, 0.14, 0.18, '#e07a88', 0.22, -0.12, 0);
      for (const z of [-0.12, 0.12]) box(head, 0.08, 0.1, 0.08, '#e08a96', 0.02, 0.13, z);
      box(body, 0.06, 0.1, 0.06, '#e08a96', -0.42, 0.5, 0);
      return { root, legs, head, size: 0.75, speed: 0.5 };
    }
    case 'chicken': {
      const brown = r > 0.6;
      box(body, 0.32, 0.26, 0.24, brown ? '#b8742e' : '#f4f1e8', 0, 0.16, 0);
      box(body, 0.12, 0.16, 0.18, brown ? '#8a5a2a' : '#e8e1c8', -0.2, 0.3, 0);
      legs = legsAt(body, '#f2c94c', 0.04, 0.16, [0], [-0.06, 0.06]);
      head = headGroup(0.14, 0.4, 0);
      box(head, 0.15, 0.17, 0.14, brown ? '#b8742e' : '#f4f1e8', 0.02, -0.05, 0);
      box(head, 0.06, 0.05, 0.05, '#f2a03a', 0.11, 0.02, 0);
      box(head, 0.08, 0.06, 0.04, '#d12b4a', 0.02, 0.1, 0);
      return { root, legs, head, size: 0.5, speed: 0.9 };
    }
    case 'duck': {
      box(body, 0.36, 0.18, 0.24, '#f4f1e8', 0, 0, 0);
      box(body, 0.1, 0.1, 0.18, '#e8e1c8', -0.2, 0.12, 0);
      head = headGroup(0.16, 0.18, 0);
      box(head, 0.14, 0.18, 0.13, r > 0.5 ? '#2f7a3a' : '#f4f1e8', 0, 0, 0);
      box(head, 0.1, 0.04, 0.08, '#f2a03a', 0.1, 0.06, 0);
      return { root, legs: [], head, size: 0.5, speed: 0.35 };
    }
  }
}

/** Altura da água (o plano do lago fica um pouco acima do chão). */
const DUCK_Y = 0.13;

const ANIMAL_SCALE: Record<AnimalKind, number> = { cow: 0.62, sheep: 0.6, pig: 0.6, chicken: 0.7, duck: 0.75 };

type Beast = Model & { kind: AnimalKind; herd: Herd; x: number; z: number; tx: number; tz: number; wait: number; phase: number; peckT: number };

/** Bichos andando sozinhos: param, escolhem um ponto do cercado, vão até lá; galinhas bicam o chão, patos boiam. */
export function buildAnimals(map: VillageMap, scene: THREE.Scene, animated: Animated[]) {
  const beasts: Beast[] = [];
  let n = 0;
  for (const herd of map.herds) {
    for (let i = 0; i < herd.count; i++) {
      n++;
      const r = hash(n, herd.area.x);
      const m = makeAnimal(herd.kind, r);
      const a = herd.area;
      const x = a.x + 0.3 + hash(n, 1) * (a.w - 0.6);
      const z = a.y + 0.3 + hash(n, 2) * (a.h - 0.6);
      // Bichos na escala dos bonecos (vaca da altura do herói, galinha pela canela)
      m.root.scale.setScalar(ANIMAL_SCALE[herd.kind]);
      const b: Beast = { ...m, kind: herd.kind, herd, x, z, tx: x, tz: z, wait: hash(n, 3) * 3, phase: r * 10, peckT: 0 };
      b.root.position.set(x, herd.kind === 'duck' ? DUCK_Y : 0, z);
      scene.add(b.root);
      beasts.push(b);
    }
  }
  animated.push((time, dt) => {
    for (const b of beasts) {
      const a = b.herd.area;
      const dx = b.tx - b.x;
      const dz = b.tz - b.z;
      const d = Math.hypot(dx, dz);
      let walking = false;
      if (b.wait > 0) {
        b.wait -= dt;
        if (b.wait <= 0) {
          b.tx = a.x + 0.3 + Math.random() * (a.w - 0.6);
          b.tz = a.y + 0.3 + Math.random() * (a.h - 0.6);
        }
      } else if (d < 0.05) {
        b.wait = 1 + Math.random() * (b.kind === 'chicken' ? 2 : 5);
        b.peckT = b.kind === 'chicken' ? 1.2 : b.kind === 'duck' ? 0 : 1.8;
      } else {
        walking = true;
        const step = Math.min(d, b.speed * dt);
        b.x += (dx / d) * step;
        b.z += (dz / d) * step;
        // Vira para onde anda (o modelo olha para +X)
        const want = Math.atan2(-dz, dx);
        let diff = want - b.root.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        b.root.rotation.y += diff * Math.min(1, dt * 6);
      }
      const bob = walking ? Math.abs(Math.sin(time * 9 * b.speed + b.phase)) * 0.04 : 0;
      b.root.position.set(b.x, (b.kind === 'duck' ? DUCK_Y + Math.sin(time * 2 + b.phase) * 0.02 : 0) + bob, b.z);
      for (let i = 0; i < b.legs.length; i++) b.legs[i]!.rotation.z = walking ? Math.sin(time * 10 * b.speed + b.phase + (i % 2) * Math.PI) * 0.6 : 0;
      if (b.head) {
        b.peckT = Math.max(0, b.peckT - dt);
        // Parado: abaixa a cabeça para comer/bicar (galinha bica rápido)
        const eat = !walking && b.peckT > 0 ? (b.kind === 'chicken' ? Math.max(0, Math.sin(time * 14)) * 0.9 : 0.5) : 0;
        b.head.rotation.z = -eat;
      }
    }
  });
}
