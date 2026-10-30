/**
 * The look of the homestead.
 *
 * Everything is built from smooth primitives — capsules, spheres, rounded
 * boxes — with matte, untextured materials and a soft studio environment. That
 * is the whole trick behind the Sims-like read: no visible texture detail, no
 * flat-shaded facets, generous roundness, and lighting that wraps around a
 * shape instead of stamping an outline on it.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** A warm, clean palette: painted-wood farmhouse colours, meadow greens. */
export const C = {
  // world
  grass: 0x7fa95a,
  grassDeep: 0x62894a,
  grassLight: 0x9cc074,
  soil: 0x6d4b38,
  stone: 0xb5a894,
  stoneDark: 0x9b8e7b,
  wood: 0xb08355,
  woodDark: 0x8a6440,
  woodLight: 0xd9b98c,
  house: 0xe4d2b6,
  houseTrim: 0xf7eedb,
  roof: 0xa8573f,
  roofDark: 0x8c4633,
  shutter: 0x7f9166,
  window: 0xffe4ad,
  barn: 0xb86a4c,
  coop: 0xd8a86b,
  water: 0x6fb6bd,
  waterDeep: 0x4a92a1,
  hay: 0xdcc073,
  foliage: 0x6f9a58,
  foliageLight: 0x86b067,
  foliageDeep: 0x577f46,
  flowerA: 0xe8a7b4,
  flowerB: 0xf2d98b,
  flowerC: 0xb7a5d6,
  sky: 0xbfe2f2,
  skyLow: 0xfbe9d2,
  sun: 0xfff2d0,
  shadow: 0x2c1f18,

  // people
  skin: 0xf0c3a3,
  skinDeep: 0xd9a381,
  hairBlonde: 0xcfa463,
  hairBrown: 0x6a4632,
  denim: 0x5d7392,
  denimDark: 0x4c5f79,
  cream: 0xf7e9cf,
  rust: 0xc4694a,
  rustDark: 0xa04f35,
  sage: 0x7f9166,
  gold: 0xe8c46b,
  ink: 0x2a1a14,

  // animals
  orange: 0xe08a45,
  orangeDeep: 0xb96a2f,
  black: 0x3a3330,
  white: 0xf6f0e6,
  gray: 0x9a9691,
  brown: 0x8d6444,
  brownDeep: 0x654630,
  ivory: 0xece0cd,
  brindle: 0x9a6a42,
  comb: 0xc0433c,
  beak: 0xe3a33f,
} as const;

export interface MatOpts {
  rough?: number;
  metal?: number;
  emissive?: number;
  emissiveIntensity?: number;
  opacity?: number;
  env?: number;
  side?: THREE.Side;
}

const mats = new Map<string, THREE.MeshStandardMaterial>();

/** Matte-ish standard material, cached so the cast shares its surfaces. */
export function std(color: number, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${o.rough ?? 0.82}|${o.metal ?? 0}|${o.emissive ?? 0}|${o.emissiveIntensity ?? 1}|${o.opacity ?? 1}|${o.env ?? 0.55}|${o.side ?? 0}`;
  const hit = mats.get(key);
  if (hit) return hit;
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: o.rough ?? 0.82,
    metalness: o.metal ?? 0,
    envMapIntensity: o.env ?? 0.55,
    side: o.side ?? THREE.FrontSide,
  });
  if (o.emissive !== undefined) {
    m.emissive = new THREE.Color(o.emissive);
    m.emissiveIntensity = o.emissiveIntensity ?? 1;
  }
  if (o.opacity !== undefined && o.opacity < 1) {
    m.transparent = true;
    m.opacity = o.opacity;
    m.depthWrite = false;
  }
  mats.set(key, m);
  return m;
}

/** Velvet-fur material: same smooth read, but it catches a little more light. */
export const fur = (color: number, rough = 0.95) => std(color, { rough, env: 0.35 });
export const metal = (color: number) => std(color, { rough: 0.35, metal: 0.85, env: 1 });

/**
 * Collapses every static mesh under `root` into one mesh per material and
 * shadow-flag combination.
 *
 * The homestead is assembled from a few thousand small parts — every board,
 * every leaf, every finger of fence — which is lovely to build and expensive to
 * draw: each one is a draw call in the colour pass and another in the shadow
 * pass. Nothing here moves, so they can be baked down into a handful of meshes
 * with no visual difference at all.
 *
 * Anything with `userData.dynamic` (and its children) is left alone: the candle
 * flames, the butterflies, the clouds and the pond ripples are all animated per
 * frame. Transparent materials are also skipped, since they rely on draw order.
 */
export function mergeStatic(root: THREE.Object3D): { before: number; after: number } {
  root.updateMatrixWorld(true);

  const dynamic = new Set<THREE.Object3D>();
  root.traverse((o) => {
    if (o.userData && o.userData.dynamic) dynamic.add(o);
  });
  const isDynamic = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (dynamic.has(p)) return true;
    return false;
  };

  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<
    string,
    { mat: THREE.Material; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[]; cast: boolean; receive: boolean }
  >();
  let before = 0;

  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    before += 1;
    if (isDynamic(m)) return;
    const mat = m.material as THREE.Material;
    // transparent parts rely on their own draw order, so they stay as they are
    if (mat.transparent) return;

    const geo = m.geometry.clone();
    // primitives disagree about which attributes they carry; a shared set of
    // position/normal/uv is what lets a cylinder merge with a lathe
    if (!geo.getAttribute("normal")) geo.computeVertexNormals();
    const pos = geo.getAttribute("position");
    if (!geo.getAttribute("uv") && pos) {
      geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    }
    for (const name of Object.keys(geo.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "uv") geo.deleteAttribute(name);
    }
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, m.matrixWorld));

    // Bucket by material *and* by a coarse patch of ground. One giant mesh per
    // material would never be frustum-culled — the whole world would be drawn
    // even when you are looking at the porch — so parts are grouped by where
    // they stand and each patch culls on its own.
    const wp = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);
    const cell = `${Math.floor(wp.x / 24)},${Math.floor(wp.z / 24)}`;
    const key = `${mat.uuid}|${m.castShadow ? 1 : 0}|${m.receiveShadow ? 1 : 0}|${cell}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { mat, geos: [], meshes: [], cast: m.castShadow, receive: m.receiveShadow };
      buckets.set(key, bucket);
    }
    bucket.geos.push(geo);
    bucket.meshes.push(m);
  });

  for (const bucket of buckets.values()) {
    // a lone mesh is already a single draw call
    if (bucket.geos.length < 2) {
      for (const g of bucket.geos) g.dispose();
      continue;
    }
    // mergeGeometries refuses a mix of indexed and non-indexed inputs
    if (bucket.geos.some((g) => !g.index) && bucket.geos.some((g) => g.index)) {
      for (let i = 0; i < bucket.geos.length; i++) {
        if (bucket.geos[i].index) {
          const flat = bucket.geos[i].toNonIndexed();
          bucket.geos[i].dispose();
          bucket.geos[i] = flat;
        }
      }
    }
    const merged = mergeGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    if (!merged) continue;

    const mesh = new THREE.Mesh(merged, bucket.mat);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    root.add(mesh);
    // the merged copy is in place, so the parts it replaces can go
    for (const m of bucket.meshes) m.removeFromParent();
  }

  let after = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) after += 1;
  });
  return { before, after };
}

/**
 * Bakes a finished figure into rigid-skinned meshes: every part is weighted
 * 100% to the joint it hangs from, and all the parts sharing a material across
 * the whole figure collapse into one SkinnedMesh.
 *
 * A figure is built as forty-odd little meshes, one per eye, ear, button and
 * cheek, each a draw call and another in the shadow pass. Because the rig is
 * rigid — no bending skins, just joints that rotate — the same geometry can be
 * stitched into a handful of meshes with a single bone index per vertex, and
 * the animation is bit-for-bit what it was.
 *
 * The returned meshes must be added to the scene as siblings of `root`, not
 * children: skinning works from each bone's world matrix, and a mesh that moves
 * with the same parent as the bones would be transformed twice.
 *
 * Meshes flagged `userData.dynamic` are left alone — blinking eyes and ribbon
 * collars are animated on the mesh itself, not through a joint.
 */
export function batchRigid(root: THREE.Object3D): THREE.SkinnedMesh[] {
  root.updateMatrixWorld(true);

  const bones: THREE.Object3D[] = [];
  const boneIndex = new Map<THREE.Object3D, number>();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) return;
    boneIndex.set(o, bones.length);
    bones.push(o);
  });

  const buckets = new Map<
    string,
    { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean }
  >();
  const baked: THREE.Mesh[] = [];
  const isDynamic = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) {
      if (p.userData && p.userData.dynamic) return true;
    }
    return false;
  };

  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    if (isDynamic(m)) return;
    const mat = m.material as THREE.Material;
    if (mat.transparent) return;

    let bone = m.parent;
    while (bone && !boneIndex.has(bone)) bone = bone.parent;
    if (!bone) return;
    const index = boneIndex.get(bone)!;

    const geo = m.geometry.clone();
    if (!geo.getAttribute("normal")) geo.computeVertexNormals();
    const pos = geo.getAttribute("position");
    if (!geo.getAttribute("uv") && pos) {
      geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    }
    for (const name of Object.keys(geo.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "uv") geo.deleteAttribute(name);
    }
    // bind pose: figures are built at the origin, so world space is local space
    geo.applyMatrix4(m.matrixWorld);

    const count = geo.getAttribute("position").count;
    const si = new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4);
    const sw = new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4);
    for (let i = 0; i < count; i++) {
      si.setX(i, index);
      sw.setX(i, 1);
    }
    geo.setAttribute("skinIndex", si);
    geo.setAttribute("skinWeight", sw);

    const key = `${mat.uuid}|${m.castShadow ? 1 : 0}|${m.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { mat, geos: [], cast: m.castShadow, receive: m.receiveShadow };
      buckets.set(key, bucket);
    }
    bucket.geos.push(geo);
    baked.push(m);
  });

  if (buckets.size === 0) return [];

  // the rig's joints are plain groups, not Bone instances: Skeleton only ever
  // reads their world matrices, so the cast is safe
  const skeleton = new THREE.Skeleton(bones as THREE.Bone[]);
  const bind = new THREE.Matrix4(); // identity: vertices are already in world space
  const skinned: THREE.SkinnedMesh[] = [];

  for (const bucket of buckets.values()) {
    let geos = bucket.geos;
    if (geos.length > 1 && geos.some((g) => !g.index) && geos.some((g) => g.index)) {
      geos = geos.map((g) => {
        if (!g.index) return g;
        const flat = g.toNonIndexed();
        g.dispose();
        return flat;
      });
    }
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (geos.length > 1) for (const g of geos) g.dispose();
    if (!merged) continue;

    const mesh = new THREE.SkinnedMesh(merged, bucket.mat);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    mesh.bind(skeleton, bind);
    skinned.push(mesh);
  }

  // the figure's own meshes are now inside the skinned batches
  for (const m of baked) m.removeFromParent();

  return skinned;
}

/**
 * Soft studio reflections. Without this, a smooth matte sphere reads as flat
 * cardboard; with it, every curve picks up a gentle gradient exactly like the
 * clay characters in a modern life sim.
 */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new RoomEnvironment();
  const tex = pmrem.fromScene(scene, 0.045).texture;
  scene.dispose();
  pmrem.dispose();
  return tex;
}

const geos = new Map<string, THREE.BufferGeometry>();
function memo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const hit = geos.get(key);
  if (hit) return hit;
  const g = make();
  geos.set(key, g);
  return g;
}

export const sph = (r: number, seg = 28) =>
  memo(`s:${r}:${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))));

export const cap = (r: number, len: number, seg = 20) =>
  memo(`c:${r}:${len}:${seg}`, () => new THREE.CapsuleGeometry(r, len, 6, seg));

export const box = (w: number, h: number, d: number) =>
  memo(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));

export const rbox = (w: number, h: number, d: number, r = 0.04, seg = 4) =>
  memo(`rb:${w}:${h}:${d}:${r}:${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2)));

export const cyl = (rt: number, rb: number, h: number, seg = 24) =>
  memo(`cy:${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1));

/**
 * A limb segment lathed from one joint radius to the next, with soft muscle
 * swell in the middle and rounded ends. A capsule with a ball at each hinge
 * reads as a toy; a continuous taper reads as an arm.
 * Built along +Y from 0 to `len`, so a hanging limb is placed at y = -len.
 */
export const limb = (rTop: number, rBottom: number, len: number, seg = 22, swell = 0.1) =>
  memo(`lb:${rTop}:${rBottom}:${len}:${seg}:${swell}`, () => {
    const pts: THREE.Vector2[] = [];
    const n = 20;
    const cap = Math.min(0.5, (Math.min(rTop, rBottom) * 1.05) / len);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const base = rBottom + (rTop - rBottom) * t;
      const r = base * (1 + Math.sin(t * Math.PI) * swell);
      let k = 1;
      if (t < cap) k = Math.sqrt(Math.max(0, 1 - Math.pow(1 - t / cap, 2)));
      else if (t > 1 - cap) k = Math.sqrt(Math.max(0, 1 - Math.pow((t - (1 - cap)) / cap, 2)));
      pts.push(new THREE.Vector2(Math.max(0.0001, r * k), t * len));
    }
    return new THREE.LatheGeometry(pts, seg);
  });

/** A lathed surface of revolution from an explicit profile, used for torsos. */
export function profile(points: Array<[number, number]>, seg = 28): THREE.BufferGeometry {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)),
    seg,
  );
}

export const cone = (r: number, h: number, seg = 20) =>
  memo(`co:${r}:${h}:${seg}`, () => new THREE.ConeGeometry(r, h, seg, 1));

export const tor = (r: number, tube: number, arc = Math.PI * 2, seg = 24) =>
  memo(`t:${r}:${tube}:${arc}:${seg}`, () => new THREE.TorusGeometry(r, tube, 8, seg, arc));

/**
 * Adds a mesh to a parent at a position, with the shadow flags every solid
 * object in this scene wants.
 */
export function put(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** A pivot you can animate; the mesh inside does not have to sit at its origin. */
export function joint(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function shadowsOn(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return root;
}

/** Slightly random, stable-to-look-at colour variation for foliage. */
export function tint(color: number, amount: number): THREE.Color {
  const c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount)));
  return c;
}
