/**
 * Vida da vila em voxel 3D (blocos), no mesmo estilo das árvores e cercas: plantações, pomar, objetos de rua
 * (barris, caixotes, feno, poço, bancos, barracas, placas, canteiros, espantalho, cocho, galinheiro, celeiro,
 * moinho).
 *
 * Os bichos (vacas, ovelhas, porcos, galinhas e patos) não são blocos: são sprites em pixel art, no mesmo
 * formato dos bonecos (folha de 3 quadros por 4 direções, plano inclinado em direção à câmera).
 *
 * O resto é desenhado por código. As posições vêm do mapa (villageMap.ts: `props`, `herds`,
 * tiles CROP e ORCHARD). Os bichos são só visuais: não bloqueiam ninguém.
 */
import * as THREE from 'three';
import { TILE, type AnimalKind, type FacingDir, type Herd, type Prop, type PropKind, type VillageMap } from './villageMap';
import barrelArt from '../assets/ui/vila/barril.png';
import crateArt from '../assets/ui/vila/caixote.png';
import hayArt from '../assets/ui/vila/fardo_feno.png';
import wellArt from '../assets/ui/vila/poco.png';
import benchArt from '../assets/ui/vila/banco.png';
import stallArt from '../assets/ui/vila/barraca.png';
import signArt from '../assets/ui/vila/placa.png';
import planterArt from '../assets/ui/vila/canteiro.png';
import scarecrowArt from '../assets/ui/vila/espantalho.png';
import troughArt from '../assets/ui/vila/cocho.png';
import coopArt from '../assets/ui/vila/galinheiro.png';
import barnArt from '../assets/ui/vila/celeiro.png';
import windmillArt from '../assets/ui/vila/moinho.png';
import cowSheet from '../assets/ui/bichos/vaca.png';
import sheepSheet from '../assets/ui/bichos/ovelha.png';
import pigSheet from '../assets/ui/bichos/porco.png';
import chickenSheet from '../assets/ui/bichos/galinha.png';
import duckSheet from '../assets/ui/bichos/pato.png';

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

/** Mesma inclinação dos bonecos (`TILT` em village3d.ts): o sprite se deita um pouco em direção à câmera. */
const TILT = -0.32;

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


/** Arte de cada objeto da vila (pixel art do time, importada por `tools/import_gpt_art.py`). */
const PROP_ART: Record<PropKind, string> = {
  barrel: barrelArt, crate: crateArt, hay: hayArt, well: wellArt, bench: benchArt, stall: stallArt,
  sign: signArt, planter: planterArt, scarecrow: scarecrowArt, trough: troughArt, coop: coopArt,
  barn: barnArt, windmill: windmillArt,
};

/** Quanto o objeto passa da área que ocupa no mapa: o telhado do celeiro e as pás do moinho avançam no ar. */
const PROP_BLEED: Partial<Record<PropKind, number>> = { barn: 1.25, windmill: 1.3, stall: 1.15, coop: 1.15 };

const propImages = new Map<PropKind, HTMLImageElement>();
const propMaterials = new Map<PropKind, THREE.MeshStandardMaterial>();
function propMaterial(kind: PropKind): { material: THREE.MeshStandardMaterial; image: HTMLImageElement } {
  let img = propImages.get(kind);
  if (!img) {
    img = new Image();
    img.src = PROP_ART[kind];
    propImages.set(kind, img);
  }
  let material = propMaterials.get(kind);
  if (!material) {
    const t = new THREE.Texture(img);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    if (img.complete) t.needsUpdate = true;
    else img.addEventListener('load', () => { t.needsUpdate = true; }, { once: true });
    // `transparent` junto com o recorte porque o prédio grande fica translúcido quando o herói passa atrás.
    material = new THREE.MeshStandardMaterial({
      map: t, alphaTest: 0.5, transparent: true, side: THREE.DoubleSide, roughness: 1,
      emissiveMap: t, emissive: new THREE.Color(0.55, 0.55, 0.6),
    });
    propMaterials.set(kind, material);
  }
  return { material, image: img };
}

/**
 * Objeto da vila como um plano em pé, no mesmo estilo dos bonecos e dos bichos. A largura vem da área que ele
 * ocupa no mapa e a altura sai da proporção do desenho, que só se conhece quando a imagem carrega.
 */
function makeProp(p: Prop): THREE.Group {
  const g = new THREE.Group();
  const { material, image } = propMaterial(p.kind);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.rotation.x = TILT;
  mesh.castShadow = true;
  g.add(mesh);
  const fit = () => {
    const w = p.w * (PROP_BLEED[p.kind] ?? 1);
    const h = image.naturalWidth ? (w * image.naturalHeight) / image.naturalWidth : w;
    mesh.scale.set(w, h, 1);
    // Os pés do desenho ficam no chão, e o objeto nasce no meio da área que ocupa.
    mesh.position.set(p.w / 2, h / 2 - 0.03, p.h / 2);
  };
  if (image.complete) fit();
  else image.addEventListener('load', fit, { once: true });
  return g;
}

export function buildProps(map: VillageMap, scene: THREE.Scene): { g: THREE.Group; p: Prop }[] {
  const big: { g: THREE.Group; p: Prop }[] = [];
  for (const p of map.props) {
    const g = makeProp(p);
    g.position.set(p.x, 0, p.y);
    scene.add(g);
    if (p.kind === 'barn' || p.kind === 'windmill') {
      // Material próprio: ficar translúcido não pode afetar os outros objetos do mesmo tipo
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

/** Altura da água (o plano do lago fica um pouco acima do chão). */
const DUCK_Y = 0.13;

/** Folha de cada bicho: 3 quadros de caminhada por 4 direções, na ordem baixo, esquerda, direita, cima. */
const ANIMAL_SHEET: Record<AnimalKind, string> = { cow: cowSheet, sheep: sheepSheet, pig: pigSheet, chicken: chickenSheet, duck: duckSheet };
/**
 * Lado do plano de cada bicho, em tiles (o herói tem 0,95). É o lado do quadro, não a altura do bicho: de
 * perfil a vaca ocupa a largura toda e pouco mais da metade da altura, então o número é maior do que ela
 * parece em tela. Calibrado olhando o pasto: vaca pelo peito do herói, galinha pela canela.
 */
const ANIMAL_SIZE: Record<AnimalKind, number> = { cow: 1.05, sheep: 0.84, pig: 0.8, chicken: 0.58, duck: 0.58 };
const ANIMAL_SPEED: Record<AnimalKind, number> = { cow: 0.45, sheep: 0.4, pig: 0.5, chicken: 0.9, duck: 0.35 };
/** Linha da folha por direção, igual à dos bonecos (`ROW` em village3d.ts). */
const SHEET_ROW: Record<FacingDir, number> = { down: 0, left: 1, right: 2, up: 3 };
const WALK_CYCLE = [0, 1, 2, 1];

/** Uma imagem por espécie, compartilhada por todos os bichos dela; cada bicho ganha a sua textura para ter o
 * próprio quadro. */
const sheetImages = new Map<AnimalKind, HTMLImageElement>();
function sheetOf(kind: AnimalKind): THREE.Texture {
  let img = sheetImages.get(kind);
  if (!img) {
    img = new Image();
    img.src = ANIMAL_SHEET[kind];
    sheetImages.set(kind, img);
  }
  const t = new THREE.Texture(img);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1 / 3, 1 / 4);
  if (img.complete) t.needsUpdate = true;
  else img.addEventListener('load', () => { t.needsUpdate = true; }, { once: true });
  return t;
}

type Beast = {
  mesh: THREE.Mesh; texture: THREE.Texture; shadow: THREE.Mesh;
  kind: AnimalKind; herd: Herd; size: number; speed: number;
  x: number; z: number; tx: number; tz: number;
  facing: FacingDir; step: number; wait: number; phase: number;
};

/** Bichos andando sozinhos: param, escolhem um ponto do cercado, vão até lá. Só visuais, não bloqueiam ninguém. */
export function buildAnimals(map: VillageMap, scene: THREE.Scene, animated: Animated[]) {
  const shadowGeo = new THREE.CircleGeometry(0.16, 12);
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.26, depthWrite: false });
  const beasts: Beast[] = [];
  let n = 0;
  for (const herd of map.herds) {
    for (let i = 0; i < herd.count; i++) {
      n++;
      const a = herd.area;
      const x = a.x + 0.3 + hash(n, 1) * (a.w - 0.6);
      const z = a.y + 0.3 + hash(n, 2) * (a.h - 0.6);
      const size = ANIMAL_SIZE[herd.kind];
      const texture = sheetOf(herd.kind);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({
        map: texture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1,
        emissiveMap: texture, emissive: new THREE.Color(0.55, 0.55, 0.6),
      }));
      mesh.rotation.x = TILT;
      mesh.castShadow = true;
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.setScalar(size / 0.6);
      scene.add(mesh, shadow);
      beasts.push({
        mesh, texture, shadow, kind: herd.kind, herd, size, speed: ANIMAL_SPEED[herd.kind],
        x, z, tx: x, tz: z, facing: 'down', step: hash(n, 4), wait: hash(n, 3) * 3, phase: hash(n, herd.area.x) * 10,
      });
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
      } else {
        walking = true;
        const move = Math.min(d, b.speed * dt);
        b.x += (dx / d) * move;
        b.z += (dz / d) * move;
        // A direção do sprite segue o eixo em que ele mais anda, senão ele fica trocando de lado à toa.
        b.facing = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'right' : 'left') : (dz > 0 ? 'down' : 'up');
        b.step = (b.step + dt * b.speed * 2.6) % 1;
      }
      // Parado fica no quadro do meio, que é o de pé firme nas quatro direções.
      const col = walking ? WALK_CYCLE[Math.floor(b.step * 4) % 4]! : 1;
      b.texture.offset.set(col / 3, 1 - (SHEET_ROW[b.facing] + 1) / 4);
      const float = b.kind === 'duck' ? DUCK_Y + Math.sin(time * 2 + b.phase) * 0.02 : 0;
      const bob = walking ? Math.abs(Math.sin(time * 9 * b.speed + b.phase)) * 0.03 : 0;
      b.mesh.position.set(b.x, b.size / 2 + float + bob - 0.03, b.z);
      b.shadow.position.set(b.x, float + 0.02, b.z + 0.04);
    }
  });
}
