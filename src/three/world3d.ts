/**
 * The homestead, built as a real 3D place.
 *
 * Layout is a simple readable map: the farmhouse with its porch to the north-
 * west, the garden and barn to the north-east, the coop and its pen to the
 * south-west, the pond to the south-east, and a wide meadow between them. Every
 * building is a keep-out volume for Kari, so the world is walked, not clipped
 * through.
 */
import * as THREE from "three";
import { C, cap, cone, cyl, joint, mergeStatic, put, rbox, sph, std, tor } from "./art";

export interface Obstacle {
  kind: "rect" | "circle";
  x: number;
  z: number;
  w?: number;
  d?: number;
  r?: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Spot {
  x: number;
  y: number;
  z: number;
}

export interface Homestead {
  root: THREE.Group;
  obstacles: Obstacle[];
  bounds: Bounds;
  spots: Record<string, Spot>;
  pen: { x: number; z: number; r: number };
  flames: THREE.Object3D[];
  cakeTop: Spot;
  /** Porch deck (0.67 m) or meadow (0 m) under a given point. */
  groundAt(x: number, z: number): number;
  setHour(v: number): void;
  update(dt: number, t: number): void;
}

const HOUSE = { x: -9, z: -12 };
const PORCH = { x: HOUSE.x + 0.1, z: HOUSE.z + 6.85, halfW: 5.7, halfD: 1.95, h: 0.67 };
const COOP = { x: -16, z: 2 };
const BARN = { x: 16, z: -12 };
const POND = { x: 12, z: 9 };
const PEN = { x: -16, z: 10.5, r: 3.6 };
const GARDEN = { x: 4, z: -12 };

function glowMat(color: number, intensity = 1.4) {
  return std(color, { rough: 0.4, emissive: color, emissiveIntensity: intensity });
}

/* ------------------------------------------------------------------- trees */

function addTree(root: THREE.Object3D, x: number, z: number, scale: number, seed: number, obstacles: Obstacle[]) {
  const tree = joint(root, x, 0, z);
  const trunk = put(tree, cyl(0.16 * scale, 0.34 * scale, 2.9 * scale, 14), std(C.woodDark, { rough: 0.95 }), 0, 1.45 * scale, 0);
  trunk.rotation.z = 0.04 * Math.sin(seed);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + seed;
    const br = put(tree, cap(0.09 * scale, 1.1 * scale, 12), std(C.woodDark, { rough: 0.95 }), Math.cos(a) * 0.45 * scale, 2.6 * scale, Math.sin(a) * 0.45 * scale);
    br.rotation.z = Math.cos(a) * 0.7;
    br.rotation.x = Math.sin(a) * 0.7;
  }
  const blobs = 10;
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * Math.PI * 2 + seed * 1.7;
    const rr = (i === 0 ? 0 : 0.95 + Math.sin(seed + i * 1.7) * 0.62) * scale;
    const yy = (3.5 + (i === 0 ? 0.8 : Math.sin(seed * 2 + i * 2.3) * 0.82)) * scale;
    const tone = i % 3 === 0 ? C.foliageLight : i % 3 === 1 ? C.foliage : C.foliageDeep;
    const leaf = put(tree, new THREE.SphereGeometry((1.02 + Math.sin(seed + i * 2) * 0.32) * scale, 18, 12), std(tone, { rough: 0.95 }), Math.cos(a) * rr, yy, Math.sin(a) * rr);
    leaf.scale.set(1 + Math.sin(i) * 0.12, 0.78 + Math.cos(i * 1.4) * 0.1, 1 + Math.cos(i * 0.8) * 0.12);
    leaf.rotation.set(a * 0.6, a, Math.sin(i) * 0.3);
  }
  obstacles.push({ kind: "circle", x, z, r: 0.55 * scale });
  // a couple of fallen leaves, so the ground reads as autumn without any texture
  for (let i = 0; i < 3; i++) {
    const leaf = put(root, new THREE.SphereGeometry(0.12, 10, 8), std(i % 2 ? C.flowerB : C.roof, { rough: 1 }), x + Math.cos(seed + i * 2) * 1.4, 0.03, z + Math.sin(seed + i * 2) * 1.4);
    leaf.scale.set(1, 0.12, 1.6);
    leaf.rotation.y = seed + i;
  }
}

function addBush(root: THREE.Object3D, x: number, z: number, scale: number, seed: number) {
  const bush = joint(root, x, 0, z);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + seed;
    const b = put(bush, new THREE.SphereGeometry((0.55 + Math.sin(seed + i) * 0.1) * scale, 18, 12), std(i % 2 ? C.foliage : C.foliageDeep, { rough: 0.95 }), Math.cos(a) * 0.35 * scale, 0.38 * scale, Math.sin(a) * 0.3 * scale);
    b.scale.set(1, 0.8, 1);
  }
}

/* ------------------------------------------------------------------ fences */

function addFence(root: THREE.Object3D, points: Array<[number, number]>, colour = C.woodLight, height = 0.9) {
  const mat = std(colour, { rough: 0.9 });
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, z1] = points[i];
    const [x2, z2] = points[i + 1];
    const len = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(1, Math.round(len / 1.25));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      put(root, rbox(0.13, height, 0.13, 0.03), mat, px, height / 2, pz);
    }
    const midX = (x1 + x2) / 2;
    const midZ = (z1 + z2) / 2;
    const angle = Math.atan2(z2 - z1, x2 - x1);
    for (const hy of [height * 0.42, height * 0.78]) {
      const rail = put(root, rbox(len, 0.09, 0.07, 0.03), mat, midX, hy, midZ);
      rail.rotation.y = -angle;
    }
  }
}

/* ------------------------------------------------------------------ houses */

function addFarmhouse(root: THREE.Object3D, obstacles: Obstacle[]): { table: THREE.Group; tableTop: Spot } {
  const h = joint(root, HOUSE.x, 0, HOUSE.z);

  put(h, rbox(15.6, 0.5, 10.6, 0.12), std(C.stoneDark, { rough: 0.95 }), 0, 0.25, 0);
  const walls = put(h, rbox(15, 4.3, 10, 0.14), std(C.house, { rough: 0.9 }), 0, 2.65, 0);
  walls.receiveShadow = true;

  // roof: ridge along z, so the front reads as a proper gable
  const roofMat = std(C.roof, { rough: 0.88 });
  for (const sx of [-1, 1]) {
    const slab = put(h, rbox(8.3, 0.3, 11.6, 0.08), roofMat, sx * 3.86, 6.02, 0);
    slab.rotation.z = sx * -0.312;
  }
  put(h, rbox(0.46, 0.26, 11.6, 0.09), std(C.roofDark, { rough: 0.9 }), 0, 7.3, 0);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-7.5, 0);
  gableShape.lineTo(7.5, 0);
  gableShape.lineTo(0, 2.42);
  gableShape.closePath();
  for (const sz of [-1, 1]) {
    const g = new THREE.Mesh(new THREE.ExtrudeGeometry(gableShape, { depth: 0.32, bevelEnabled: false }), std(C.houseTrim, { rough: 0.9 }));
    g.position.set(0, 4.8, sz * 4.85);
    g.rotation.y = sz > 0 ? 0 : Math.PI;
    g.castShadow = true;
    g.receiveShadow = true;
    h.add(g);
  }
  // round attic window, centred in the gable
  const attic = put(h, cyl(0.62, 0.62, 0.16, 28), std(C.houseTrim, { rough: 0.85 }), 0, 5.95, 5.22);
  attic.rotation.x = Math.PI / 2;
  const atticGlass = put(h, cyl(0.48, 0.48, 0.1, 28), glowMat(C.window, 0.5), 0, 5.95, 5.3);
  atticGlass.rotation.x = Math.PI / 2;
  atticGlass.castShadow = false;
  for (const rot of [0, Math.PI / 2]) {
    const bar = put(h, rbox(0.09, 0.98, 0.09, 0.02), std(C.houseTrim, { rough: 0.85 }), 0, 5.95, 5.32);
    bar.rotation.z = rot;
  }

  // chimney
  put(h, rbox(1.1, 2.4, 1.1, 0.06), std(0xb26549, { rough: 0.95 }), 4.4, 6.6, -1.2);
  put(h, rbox(1.3, 0.24, 1.3, 0.05), std(C.stoneDark, { rough: 0.95 }), 4.4, 7.9, -1.2);

  // door
  put(h, rbox(1.5, 2.55, 0.14, 0.05), std(C.houseTrim, { rough: 0.85 }), 0.2, 1.55, 5.05);
  put(h, rbox(1.24, 2.3, 0.18, 0.05), std(0x6f8a76, { rough: 0.7 }), 0.2, 1.48, 5.1);
  put(h, sph(0.075, 16), std(C.gold, { rough: 0.3, metal: 0.8 }), 0.68, 1.5, 5.22);
  const doorGlass = put(h, rbox(0.72, 0.72, 0.06, 0.04), glowMat(C.window, 0.7), 0.2, 2.05, 5.2);
  doorGlass.castShadow = false;

  // windows with sage shutters and flower boxes
  for (const wx of [-4.6, -2.4, 3.6]) {
    put(h, rbox(2.05, 2.05, 0.16, 0.06), std(C.houseTrim, { rough: 0.85 }), wx, 2.65, 5.04);
    const pane = put(h, rbox(1.68, 1.68, 0.1, 0.05), glowMat(C.window, 0.75), wx, 2.65, 5.12);
    pane.castShadow = false;
    for (const sx of [-1, 1]) put(h, rbox(0.24, 2.3, 0.12, 0.05), std(C.shutter, { rough: 0.85 }), wx + sx * 1.18, 2.65, 5.1);
    put(h, rbox(0.08, 1.7, 0.08, 0.03), std(C.houseTrim, { rough: 0.85 }), wx, 2.65, 5.19);
    put(h, rbox(1.7, 0.08, 0.08, 0.03), std(C.houseTrim, { rough: 0.85 }), wx, 2.65, 5.19);
    const box = put(h, rbox(1.9, 0.32, 0.4, 0.06), std(C.woodDark, { rough: 0.9 }), wx, 1.55, 5.24);
    box.castShadow = true;
    for (let i = 0; i < 5; i++) {
      const f = put(h, sph(0.16, 12), std(i % 2 ? C.flowerA : C.flowerC, { rough: 0.85 }), wx - 0.68 + i * 0.34, 1.8, 5.24);
      f.scale.set(1, 0.7, 1);
      put(h, cyl(0.03, 0.03, 0.16, 8), std(C.foliageDeep, { rough: 1 }), wx - 0.68 + i * 0.34, 1.68, 5.24);
    }
  }

  // porch
  put(h, rbox(11.4, 0.34, 3.8, 0.1), std(C.wood, { rough: 0.9 }), 0, 0.5, 6.85);
  for (const px of [-5.2, -1.8, 1.8, 5.2]) {
    put(h, cyl(0.14, 0.16, 2.5, 14), std(C.houseTrim, { rough: 0.85 }), px, 1.9, 8.4);
  }
  const porchRoof = put(h, rbox(12, 0.3, 4.2, 0.08), std(C.roof, { rough: 0.9 }), 0, 3.25, 6.85);
  porchRoof.rotation.x = 0.05;
  // railing
  for (const sx of [-1, 1]) {
    put(h, rbox(4.4, 0.11, 0.12, 0.04), std(C.houseTrim, { rough: 0.85 }), sx * 3.5, 1.4, 8.42);
    put(h, rbox(4.4, 0.1, 0.11, 0.04), std(C.houseTrim, { rough: 0.85 }), sx * 3.5, 0.72, 8.42);
    for (let i = 0; i < 7; i++) {
      put(h, rbox(0.07, 0.72, 0.07, 0.028), std(C.houseTrim, { rough: 0.85 }), sx * 1.7 + i * 0.55, 1.02, 8.42);
    }
  }
  // steps
  put(h, rbox(3.4, 0.18, 0.7, 0.05), std(C.stone, { rough: 0.95 }), 0.2, 0.36, 9.2);
  put(h, rbox(3.8, 0.18, 0.8, 0.05), std(C.stone, { rough: 0.95 }), 0.2, 0.17, 9.85);
  // porch lamp
  put(h, cyl(0.05, 0.05, 0.4, 8), std(C.woodDark, { rough: 0.8 }), 1.85, 3.1, 8.5);
  const lamp = put(h, sph(0.17, 16), glowMat(0xffd9a0, 1.5), 1.85, 2.86, 8.5);
  lamp.castShadow = false;
  const lampLight = new THREE.PointLight(0xffc98a, 7, 8, 2);
  lampLight.position.set(1.85, 2.9, 8.6);
  h.add(lampLight);

  // bench (Frank's spot)
  const bench = joint(h, -3.3, 0.62, 7.3);
  put(bench, rbox(2.1, 0.14, 0.6, 0.05), std(C.woodLight, { rough: 0.9 }), 0, 0, 0);
  const back = put(bench, rbox(2.1, 0.7, 0.12, 0.05), std(C.woodLight, { rough: 0.9 }), 0, 0.4, -0.26);
  back.rotation.x = -0.12;
  for (const sx of [-1, 1]) {
    put(bench, rbox(0.12, 0.42, 0.5, 0.04), std(C.woodDark, { rough: 0.9 }), sx * 0.85, -0.2, 0);
  }

  // the cake table on the porch
  const table = joint(h, 3.1, 0.62, 7.2);
  put(table, rbox(2.4, 0.12, 1.3, 0.06), std(C.woodLight, { rough: 0.88 }), 0, 0, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      put(table, cyl(0.07, 0.06, 0.62, 10), std(C.woodDark, { rough: 0.9 }), sx * 1.0, -0.36, sz * 0.45);
    }
  }
  // a cloth, a lasagna plate, and the cake stand
  const cloth = put(table, rbox(2.5, 0.02, 1.4, 0.01), std(C.cream, { rough: 0.95 }), 0, 0.07, 0);
  cloth.castShadow = false;
  put(table, cyl(0.36, 0.34, 0.04, 24), std(0xf4f1e6, { rough: 0.4 }), -0.7, 0.11, 0.1);
  const lasagna = put(table, rbox(0.44, 0.1, 0.36, 0.03), std(0xd8a24a, { rough: 0.7 }), -0.7, 0.17, 0.1);
  lasagna.rotation.y = 0.2;
  put(table, sph(0.19, 16), std(0xc4503c, { rough: 0.65 }), -0.7, 0.22, 0.1).scale.set(1, 0.35, 1);
  put(table, sph(0.13, 16), std(0xf2e3b8, { rough: 0.7 }), -0.78, 0.24, 0.14).scale.set(1, 0.3, 1);

  obstacles.push({ kind: "rect", x: HOUSE.x, z: HOUSE.z, w: 15.6, d: 10.4 });
  return { table, tableTop: { x: HOUSE.x + 3.1, y: 1.4, z: HOUSE.z + 7.2 } };
}

/* --------------------------------------------------------------- the cake */

function addCake(table: THREE.Group, flames: THREE.Object3D[]): Spot {
  const stand = joint(table, 0.78, 0.08, -0.05);
  put(stand, cyl(0.46, 0.4, 0.08, 28), std(0xd9cfbc, { rough: 0.4 }), 0, 0.04, 0);
  put(stand, cyl(0.08, 0.1, 0.18, 12), std(0xd9cfbc, { rough: 0.4 }), 0, 0.16, 0);

  const tiers: Array<[number, number, number, number]> = [
    [0.62, 0.34, 0.3, 0xf7e9cf],
    [0.48, 0.28, 0.62, 0xf3ddc2],
    [0.34, 0.24, 0.9, 0xfaf1dd],
  ];
  for (const [r, hh, y, colour] of tiers) {
    put(stand, cyl(r, r, hh, 36), std(colour, { rough: 0.8 }), 0, y, 0);
    const frosting = put(stand, tor(r * 0.98, 0.045, Math.PI * 2, 36), std(0xfdf6e9, { rough: 0.6 }), 0, y + hh / 2, 0);
    frosting.rotation.x = Math.PI / 2;
    // piped dots around the base of each tier
    const dots = Math.round(r * 22);
    for (let i = 0; i < dots; i++) {
      const a = (i / dots) * Math.PI * 2;
      put(stand, sph(0.045, 10), std(0xfdf6e9, { rough: 0.6 }), Math.cos(a) * (r - 0.02), y + hh / 2 - 0.02, Math.sin(a) * (r - 0.02));
    }
  }

  // 41 candles, ringed over the two upper tiers
  const candleColours = [0xe8a7b4, 0x9fc0d8, 0xf2d98b, 0xb7a5d6, 0xcbe0a8];
  let made = 0;
  const place = (radius: number, count: number, y: number, level: number) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + level * 0.4;
      const cx = Math.cos(a) * radius;
      const cz = Math.sin(a) * radius;
      put(stand, cyl(0.022, 0.022, 0.18, 10), std(candleColours[made % candleColours.length], { rough: 0.6 }), cx, y + 0.09, cz);
      const flame = joint(stand, cx, y + 0.2, cz);
      flame.userData.dynamic = true; // toggled when a candle is blown out
      const f = put(flame, cone(0.028, 0.09, 12), glowMat(0xffc46a, 2.4), 0, 0.02, 0);
      f.castShadow = false;
      flames.push(flame);
      made++;
    }
  };
  place(0.22, 11, 0.98, 0);
  place(0.4, 18, 0.76, 1);
  place(0.55, 12, 0.47, 2);
  const cakeLight = new THREE.PointLight(0xffb469, 5, 6, 2);
  cakeLight.position.set(0, 1.3, 0);
  stand.add(cakeLight);
  return { x: 0.78 + Math.cos(0) * 0.1, y: 1.1, z: -0.05 };
}

/* ----------------------------------------------------------------- garden */

/** Weathered board tones: sun-bleached pine through greyed oak. */
const TIMBER = [0xcbb08a, 0xa88d66, 0xbfa079, 0x94795a, 0xd3bb97];
const timberMat = (i: number) => std(TIMBER[Math.abs(i) % TIMBER.length], { rough: 0.94 });

/** A stem with a few leaves, used for the taller kitchen-garden plants. */
function stemWithLeaves(parent: THREE.Object3D, x: number, z: number, h: number, leafTone: number) {
  put(parent, cyl(0.018, 0.026, h, 8), std(0x5f7d45, { rough: 0.95 }), x, h / 2, z);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2;
    const leaf = put(parent, sph(0.11, 10), std(leafTone, { rough: 0.95 }), x + Math.cos(a) * 0.13, h * (0.45 + i * 0.16), z + Math.sin(a) * 0.13);
    leaf.scale.set(1.2, 0.34, 0.8);
    leaf.rotation.y = a;
    leaf.castShadow = false;
  }
}

function addGarden(root: THREE.Object3D, obstacles: Obstacle[]) {
  const g = joint(root, GARDEN.x, 0, GARDEN.z);
  const width = 9.4;
  const depth = 7.4;
  const halfW = width / 2;
  const halfD = depth / 2;

  const bedW = 7.8;
  const bedD = 0.98;
  const bedTop = 0.46;

  /*
   * The beds: plank boxes, three courses of weathered boards with a post at
   * each corner, soil sitting below the rim. Flat slabs of brown read as a
   * painted rectangle on the lawn; boards with edges and their own tones read
   * as something someone built.
   */
  for (let r = 0; r < 4; r++) {
    const cz = -2.2 + r * 1.45;
    // soil, inset so the board rim shows
    put(g, rbox(bedW - 0.16, 0.46, bedD - 0.16, 0.03), std(C.soil, { rough: 1 }), 0, 0.23, cz);
    for (let s = 0; s < 3; s++) {
      const y = 0.1 + s * 0.16;
      for (const sz of [-1, 1]) {
        const b = put(g, rbox(bedW, 0.155, 0.06, 0.02), timberMat(r + s + (sz > 0 ? 0 : 2)), (r % 2 ? 0.03 : -0.03), y, cz + sz * (bedD / 2 + 0.03));
        b.receiveShadow = true;
        b.castShadow = false;
      }
      for (const sx of [-1, 1]) {
        put(g, rbox(0.06, 0.155, bedD - 0.06, 0.02), timberMat(r + s + 3), sx * (bedW / 2 + 0.03), y, cz).castShadow = false;
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        put(g, rbox(0.1, 0.54, 0.1, 0.025), std(0x8d7554, { rough: 0.95 }), sx * (bedW / 2 + 0.03), 0.27, cz + sz * (bedD / 2 + 0.03));
      }
    }
  }

  /* stone slabs down the paths, so the garden is walked rather than waded */
  for (let r = 0; r < 3; r++) {
    const pz = -1.47 + r * 1.45;
    for (let i = 0; i < 6; i++) {
      const slab = put(g, rbox(0.62, 0.08, 0.5, 0.03), std(i % 2 ? C.stone : C.stoneDark, { rough: 1 }), -3.3 + i * 1.32, 0.04, pz + (i % 2 ? 0.06 : -0.05));
      slab.rotation.y = (i % 3 - 1) * 0.06;
      slab.castShadow = false;
    }
  }

  /* the crops */
  for (let r = 0; r < 4; r++) {
    const cz = -2.2 + r * 1.45;
    for (let i = 0; i < 6; i++) {
      const cx = -3.05 + i * 1.22;
      if (r === 0) {
        // cabbages, with marigolds down the front edge
        const head = put(g, sph(0.2, 16), std(C.foliageLight, { rough: 0.9 }), cx, bedTop + 0.2, cz);
        head.scale.set(1, 0.88, 1);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + i;
          const leaf = put(g, sph(0.15, 12), std(k % 2 ? C.foliage : C.foliageDeep, { rough: 0.95 }), cx + Math.cos(a) * 0.15, bedTop + 0.12, cz + Math.sin(a) * 0.15);
          leaf.scale.set(1.2, 0.42, 0.92);
          leaf.castShadow = false;
        }
        if (i % 2 === 0) {
          for (const sx of [-0.34, 0.34]) {
            put(g, sph(0.075, 10), std(i % 4 === 0 ? 0xe8a13c : 0xf0c75f, { rough: 0.9 }), cx + sx, bedTop + 0.16, cz + bedD / 2 - 0.12);
          }
        }
      } else if (r === 1) {
        // carrots: only the feathery tops show
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          const top = put(g, sph(0.055, 10), std(k % 2 ? 0x6f9a58 : 0x5f8a4a, { rough: 0.95 }), cx + Math.cos(a) * 0.09, bedTop + 0.16, cz + Math.sin(a) * 0.09);
          top.scale.set(1, 1.6, 0.7);
          top.rotation.z = Math.cos(a) * 0.6;
          top.castShadow = false;
        }
      } else if (r === 2) {
        // tomatoes on stakes, tied with pale twine
        if (i % 2 === 1) {
          stemWithLeaves(g, cx, cz, 1.05, C.foliage);
          put(g, cyl(0.022, 0.024, 1.15, 8), std(C.woodLight, { rough: 0.95 }), cx + 0.05, 0.6, cz);
          for (let k = 0; k < 4; k++) {
            const a = k * 1.6;
            const fruit = put(g, sph(0.075, 10), std(k % 2 ? 0xc9553f : 0xd76a4a, { rough: 0.7 }), cx + Math.cos(a) * 0.17, bedTop + 0.26 + k * 0.15, cz + Math.sin(a) * 0.15);
            fruit.scale.set(1, 0.9, 1);
          }
          // twine tying the stem to the stake
          for (let k = 0; k < 2; k++) {
            put(g, rbox(0.05, 0.02, 0.05, 0.008), std(0xcdb897, { rough: 1 }), cx + 0.05, bedTop + 0.36 + k * 0.4, cz).castShadow = false;
          }
        } else {
          // lettuce: a pale rosette
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            const leaf = put(g, sph(0.13, 10), std(k % 2 ? 0xa8c47a : 0x93b168, { rough: 0.95 }), cx + Math.cos(a) * 0.1, bedTop + 0.11, cz + Math.sin(a) * 0.1);
            leaf.scale.set(1.1, 0.5, 0.8);
            leaf.rotation.y = a;
            leaf.castShadow = false;
          }
        }
      } else if (i === 1 || i === 4) {
        /*
         * A pumpkin is a ring of lobes, squat and ribbed. One smooth orange
         * sphere is a peach, and that is exactly what it looked like.
         */
        const tone = i === 1 ? 0xcb772c : 0xd98d3c;
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2;
          const lobe = put(g, sph(0.2, 14), std(k % 2 ? tone : 0xb9661f, { rough: 0.82 }), cx + Math.cos(a) * 0.16, bedTop + 0.12, cz + 0.04 + Math.sin(a) * 0.16);
          lobe.scale.set(1, 0.6, 1.12);
          lobe.rotation.y = a;
          lobe.castShadow = k === 0;
        }
        put(g, sph(0.2, 14), std(tone, { rough: 0.82 }), cx, bedTop + 0.12, cz + 0.04).scale.set(1.1, 0.6, 1.05);
        put(g, cyl(0.035, 0.05, 0.13, 8), std(0x6f7a45, { rough: 0.9 }), cx, bedTop + 0.27, cz + 0.04);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + i;
          const leaf = put(g, sph(0.2, 10), std(k % 2 ? C.foliageDeep : C.foliage, { rough: 0.95 }), cx + Math.cos(a) * 0.44, bedTop + 0.07, cz + Math.sin(a) * 0.26);
          leaf.scale.set(1.25, 0.2, 1);
          leaf.rotation.y = a;
          leaf.castShadow = false;
        }
      } else {
        // marrows and a trailing vine over the boards
        const m = put(g, sph(0.16, 16), std(0x8fae62, { rough: 0.85 }), cx, bedTop + 0.14, cz + 0.05);
        m.scale.set(1.9, 0.72, 0.9);
        m.rotation.y = i;
        for (let k = 0; k < 2; k++) {
          const leaf = put(g, sph(0.17, 10), std(C.foliage, { rough: 0.95 }), cx + (k ? 0.3 : -0.3), bedTop + 0.08, cz + 0.14);
          leaf.scale.set(1.2, 0.26, 1);
          leaf.castShadow = false;
        }
      }
    }
  }

  /* bean teepees at the ends of the beds */
  for (const [tx, tz] of [
    [3.55, -0.75],
    [-3.55, 2.15],
  ] as const) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const pole = put(g, cyl(0.035, 0.045, 1.55, 8), std(C.woodLight, { rough: 0.95 }), tx + Math.cos(a) * 0.26, 0.77, tz + Math.sin(a) * 0.26);
      pole.rotation.z = -Math.cos(a) * 0.17;
      pole.rotation.x = Math.sin(a) * 0.17;
      for (let k = 0; k < 3; k++) {
        const leaf = put(g, sph(0.12, 10), std(k % 2 ? C.foliage : C.foliageLight, { rough: 0.95 }), tx + Math.cos(a) * (0.2 + k * 0.02), 0.45 + k * 0.34, tz + Math.sin(a) * (0.2 + k * 0.02));
        leaf.scale.set(1.1, 0.42, 0.9);
        leaf.rotation.y = a + k;
        leaf.castShadow = false;
      }
    }
  }

  /* sunflowers, staked and planted along the north fence */
  for (const sx of [-1, 1]) {
    const stem = put(g, cyl(0.045, 0.055, 2.0, 10), std(C.foliageDeep, { rough: 0.95 }), sx * 3.9, 1.0, 2.9);
    stem.rotation.z = sx * 0.06;
    const flower = put(g, cyl(0.34, 0.34, 0.1, 20), std(0xe8c46b, { rough: 0.8 }), sx * 3.85, 2.05, 2.9);
    flower.rotation.x = Math.PI / 2;
    put(g, cyl(0.2, 0.2, 0.14, 18), std(0x7a5636, { rough: 0.9 }), sx * 3.85, 2.05, 2.95).rotation.x = Math.PI / 2;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const petal = put(g, sph(0.17, 12), std(0xf0c75f, { rough: 0.85 }), sx * 3.85 + Math.cos(a) * 0.36, 2.05 + Math.sin(a) * 0.36, 2.92);
      petal.scale.set(1, 0.55, 0.4);
      petal.rotation.z = a;
    }
  }

  /* the scarecrow: the one thing that says this plot is worked */
  const scare = joint(g, -2.15, 0, -3.15);
  put(scare, cyl(0.06, 0.075, 1.75, 10), std(C.woodDark, { rough: 0.95 }), 0, 0.87, 0);
  const arms = put(scare, rbox(1.3, 0.09, 0.09, 0.03), std(C.woodDark, { rough: 0.95 }), 0, 1.3, 0);
  arms.rotation.z = 0.05;
  put(scare, rbox(0.54, 0.58, 0.32, 0.09), std(0x8d9a70, { rough: 0.95 }), 0, 1.3, 0);
  for (const sx of [-1, 1]) {
    put(scare, rbox(0.44, 0.17, 0.17, 0.07), std(0x8d9a70, { rough: 0.95 }), sx * 0.4, 1.3, 0);
    // straw at the cuffs and collar
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const tuft = put(scare, cone(0.035, 0.16, 6), std(C.hay, { rough: 1 }), sx * 0.62 + Math.cos(a) * 0.03, 1.28 + Math.sin(a) * 0.05, Math.cos(a) * 0.04);
      tuft.rotation.z = sx * 1.5;
      tuft.castShadow = false;
    }
    put(scare, sph(0.03, 10), std(C.ink, { rough: 0.6 }), sx * 0.065, 1.78, 0.145);
  }
  const sack = put(scare, sph(0.17, 18), std(0xcdb897, { rough: 1 }), 0, 1.72, 0);
  sack.scale.set(1, 1.06, 0.94);
  put(scare, rbox(0.1, 0.02, 0.02, 0.01), std(0x7d5c44, { rough: 0.9 }), 0, 1.66, 0.15);
  // the hat: brim and crown, tipped back
  const hat = joint(scare, 0, 1.86, 0);
  hat.rotation.z = -0.1;
  put(hat, cyl(0.35, 0.35, 0.035, 20), std(C.hay, { rough: 1 }), 0, 0, 0);
  put(hat, cyl(0.19, 0.22, 0.18, 18), std(0xd8c088, { rough: 1 }), 0, 0.09, 0);
  put(hat, tor(0.2, 0.02, Math.PI * 2, 16), std(0x8d6a4a, { rough: 0.9 }), 0, 0.04, 0).rotation.x = Math.PI / 2;

  /* props: rain barrel, pots, a watering can and a basket of the day's picking */
  const barrel = joint(g, -4.15, 0, -3.2);
  put(barrel, cyl(0.4, 0.35, 1.2, 20), std(0xa98459, { rough: 0.95 }), 0, 0.6, 0);
  for (const y of [0.22, 0.62, 0.98]) {
    const hoop = put(barrel, tor(0.4, 0.022, Math.PI * 2, 20), std(0x7a6a52, { rough: 0.6, metal: 0.3 }), 0, y, 0);
    hoop.rotation.x = Math.PI / 2;
  }
  put(barrel, cyl(0.43, 0.43, 0.07, 20), std(0xb98f60, { rough: 0.95 }), 0, 1.23, 0);
  put(barrel, sph(0.06, 10), std(0x8a7355, { rough: 0.9 }), 0, 1.29, 0);
  put(barrel, cyl(0.035, 0.035, 0.18, 8), std(0x8a8f90, { rough: 0.4, metal: 0.6 }), 0.22, 0.9, 0.34).rotation.z = 0.5;

  const can = joint(g, 3.0, 0, 3.05);
  put(can, cyl(0.17, 0.15, 0.34, 16), std(0x8a9a8e, { rough: 0.55 }), 0, 0.17, 0);
  const spout = put(can, cyl(0.045, 0.025, 0.46, 10), std(0x8a9a8e, { rough: 0.55 }), 0.22, 0.3, 0);
  spout.rotation.z = -0.95;
  const handle = put(can, tor(0.13, 0.018, Math.PI, 12), std(0x8a9a8e, { rough: 0.55 }), 0, 0.34, 0);
  handle.rotation.y = Math.PI / 2;

  for (const [px, pz, s] of [
    [4.15, 3.15, 1],
    [4.35, 2.8, 0.72],
    [-4.3, 3.05, 0.85],
  ] as const) {
    const pot = put(g, cyl(0.2 * s, 0.14 * s, 0.3 * s, 14), std(0xb9704f, { rough: 0.92 }), px, 0.15 * s, pz);
    put(g, cyl(0.21 * s, 0.21 * s, 0.05 * s, 14), std(0xc07d5b, { rough: 0.9 }), px, 0.3 * s, pz);
    const tuft = put(g, sph(0.2 * s, 12), std(C.foliage, { rough: 0.95 }), px, 0.4 * s, pz);
    tuft.scale.set(1, 0.5, 1);
    pot.castShadow = true;
  }

  const basket = joint(g, 1.9, 0, 3.1);
  put(basket, cyl(0.26, 0.2, 0.24, 14), std(0xb98b5e, { rough: 1 }), 0, 0.12, 0);
  const rim = put(basket, tor(0.26, 0.03, Math.PI * 2, 16), std(0xa87c50, { rough: 1 }), 0, 0.24, 0);
  rim.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    put(basket, sph(0.09, 12), std(i % 2 ? 0xc9553f : 0xd98233, { rough: 0.75 }), Math.cos(i * 2.1) * 0.1, 0.27, Math.sin(i * 2.1) * 0.1);
  }

  /* fence with a gate on the south side */
  addFence(g, [
    [-halfW, halfD],
    [-halfW, -halfD],
    [halfW, -halfD],
    [halfW, -0.9],
  ]);
  addFence(g, [
    [halfW, 0.9],
    [halfW, halfD],
    [-1.1, halfD],
  ]);
  addFence(g, [
    [1.1, halfD],
    [-halfW, halfD],
  ]);
  /*
   * The gate: a framed leaf on two hinges, standing open. A gap with a bar over
   * it is a doorway; a gate has stiles, a brace and a latch you can see.
   */
  const gate = joint(g, -1.1, 0, halfD);
  gate.rotation.y = -0.92;
  const gw = 2.15;
  const gh = 0.94;
  for (const xs of [0.06, gw - 0.06]) {
    put(gate, rbox(0.09, gh, 0.09, 0.02), std(0x8d7554, { rough: 0.95 }), xs, gh / 2, 0);
  }
  for (const y of [0.16, gh * 0.55, gh - 0.06]) {
    put(gate, rbox(gw - 0.12, 0.085, 0.075, 0.02), timberMat(Math.round(y * 10)), gw / 2, y, 0);
  }
  const brace = put(gate, rbox(Math.hypot(gw - 0.2, gh * 0.75), 0.075, 0.06, 0.02), std(C.woodLight, { rough: 0.95 }), gw / 2, gh * 0.5, 0.02);
  brace.rotation.z = Math.atan2(gh * 0.7, gw - 0.2);
  for (let i = 0; i < 6; i++) {
    put(gate, rbox(0.07, gh - 0.1, 0.05, 0.02), timberMat(i + 1), 0.3 + i * 0.32, gh / 2, 0.01);
  }
  // hinges on the post, and a latch on the far stile
  for (const y of [0.24, gh - 0.16]) {
    put(gate, rbox(0.16, 0.07, 0.11, 0.02), std(0x5f6467, { rough: 0.5, metal: 0.6 }), 0.02, y, 0);
  }
  put(gate, rbox(0.22, 0.06, 0.06, 0.02), std(0x5f6467, { rough: 0.5, metal: 0.6 }), gw - 0.02, gh * 0.55, 0.06);
  put(gate, sph(0.045, 10), std(0x5f6467, { rough: 0.5, metal: 0.6 }), gw - 0.02, gh * 0.55 + 0.06, 0.1);

  obstacles.push({ kind: "rect", x: GARDEN.x - 4.7, z: GARDEN.z, w: 0.3, d: depth });
  obstacles.push({ kind: "rect", x: GARDEN.x + 4.7, z: GARDEN.z, w: 0.3, d: depth });
  obstacles.push({ kind: "rect", x: GARDEN.x, z: GARDEN.z - 3.7, w: width, d: 0.3 });
  obstacles.push({ kind: "rect", x: GARDEN.x - 2.9, z: GARDEN.z + 3.7, w: 3.6, d: 0.3 });
  obstacles.push({ kind: "rect", x: GARDEN.x + 2.9, z: GARDEN.z + 3.7, w: 3.6, d: 0.3 });
}

/* ------------------------------------------------------------------- coop */

function addCoop(root: THREE.Object3D, obstacles: Obstacle[]) {
  const c = joint(root, COOP.x, 0, COOP.z);
  const W = 5.0;
  const D = 4.2;
  const wallH = 2.45;
  const baseY = 0.28;
  const wallTop = baseY + wallH;
  const dark = std(0x7a6248, { rough: 1 });

  /* footing: laid stone, not a poured slab */
  put(c, rbox(W + 0.3, 0.28, D + 0.3, 0.05), std(C.stoneDark, { rough: 0.95 }), 0, 0.14, 0);
  for (let i = 0; i < 8; i++) {
    const t = i / 7 - 0.5;
    const s = put(c, rbox(0.36 + (i % 3) * 0.06, 0.19, 0.24, 0.05), std(i % 2 ? C.stone : C.stoneDark, { rough: 0.95 }), t * (W - 0.2), 0.15, D / 2 + 0.08);
    s.rotation.y = t * 0.18;
    s.castShadow = false;
  }

  /* the shell, dark, so no gap between boards ever shows daylight */
  put(c, rbox(W - 0.1, wallH, D - 0.1, 0.08), dark, 0, baseY + wallH / 2, 0);

  /*
   * Board-and-batten siding: every board its own tone and its own hair of
   * height, so the wall catches light unevenly the way weathered pine does.
   * One smooth box is what the coop used to be, and it read as painted plastic.
   */
  const pitch = 0.335;
  const nX = Math.floor((W - 0.1) / pitch);
  for (let i = 0; i < nX; i++) {
    const x = -((nX - 1) / 2) * pitch + i * pitch;
    for (const sz of [-1, 1]) {
      const board = put(c, rbox(0.3, wallH, 0.07, 0.018), timberMat(i + (sz > 0 ? 0 : 2)), x, baseY + wallH / 2 + ((i % 3) - 1) * 0.007, sz * (D / 2 + 0.02));
      board.receiveShadow = true;
      // the dark shell behind casts the same silhouette, so the boards need not
      // each be drawn again into the shadow map
      board.castShadow = false;
    }
  }
  const nZ = Math.floor((D - 0.1) / pitch);
  for (let i = 0; i < nZ; i++) {
    const z = -((nZ - 1) / 2) * pitch + i * pitch;
    for (const sx of [-1, 1]) {
      const b = put(c, rbox(0.3, wallH, 0.07, 0.018), timberMat(i + 3), sx * (W / 2 + 0.02), baseY + wallH / 2 + ((i % 3) - 1) * 0.007, z);
      b.rotation.y = Math.PI / 2;
      b.castShadow = false;
    }
  }

  /* corner posts, top plate and sill */
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      put(c, rbox(0.16, wallH + 0.1, 0.16, 0.03), std(0x8b7352, { rough: 0.95 }), sx * (W / 2 + 0.04), baseY + wallH / 2 + 0.05, sz * (D / 2 + 0.04));
    }
  }
  for (const sz of [-1, 1]) {
    put(c, rbox(W + 0.24, 0.14, 0.15, 0.03), std(0x8b7352, { rough: 0.95 }), 0, wallTop + 0.03, sz * (D / 2 + 0.05));
    put(c, rbox(W + 0.24, 0.12, 0.14, 0.03), std(0x9a8161, { rough: 0.95 }), 0, baseY + 0.02, sz * (D / 2 + 0.05));
  }
  for (const sx of [-1, 1]) {
    put(c, rbox(0.15, 0.14, D + 0.24, 0.03), std(0x8b7352, { rough: 0.95 }), sx * (W / 2 + 0.05), wallTop + 0.03, 0);
    put(c, rbox(0.14, 0.12, D + 0.24, 0.03), std(0x9a8161, { rough: 0.95 }), sx * (W / 2 + 0.05), baseY + 0.02, 0);
  }

  /* roof: two slopes of overlapping courses on a dark deck, with a ridge cap */
  const roofHalf = 2.95;
  const rise = 1.05;
  const angle = Math.atan2(rise, roofHalf);
  const slopeLen = Math.hypot(roofHalf, rise);
  const eaveY = wallTop + 0.12;
  for (const sx of [-1, 1]) {
    const slope = joint(c, (sx * roofHalf) / 2, eaveY + rise / 2, 0);
    slope.rotation.z = -sx * angle;
    put(slope, rbox(slopeLen, 0.17, D + 0.5, 0.05), std(0x6a5340, { rough: 0.95 }), 0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const t = i / 5 - 0.5;
      const plate = put(slope, rbox(slopeLen / 4.9, 0.075, D + 0.54, 0.02), std(i % 2 ? 0xb0603f : 0x9d5335, { rough: 0.92 }), t * slopeLen * 0.84, 0.1, 0);
      plate.castShadow = i === 2;
    }
    // a barge board down each gable edge
    for (const sz of [-1, 1]) {
      put(slope, rbox(slopeLen, 0.1, 0.1, 0.02), std(0x8b7352, { rough: 0.95 }), 0, -0.04, sz * (D / 2 + 0.28));
    }
  }
  const cap = put(c, rbox(0.38, 0.38, D + 0.6, 0.04), std(0x7d4229, { rough: 0.92 }), 0, eaveY + rise + 0.02, 0);
  cap.rotation.z = Math.PI / 4;

  /* gable ends, filled in so the roof is not a hollow shell from behind */
  const gable = new THREE.Shape();
  gable.moveTo(-W / 2, 0);
  gable.lineTo(W / 2, 0);
  gable.lineTo(0, rise + 0.06);
  gable.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gable, { depth: 0.1, bevelEnabled: false });
  for (const sz of [-1, 1]) {
    const wall = new THREE.Mesh(gableGeo, timberMat(sz > 0 ? 1 : 4));
    wall.position.set(0, wallTop, sz * (D / 2 - 0.06));
    wall.castShadow = true;
    wall.receiveShadow = true;
    c.add(wall);
  }
  // a louvred vent in the gable: a coop full of hens has to breathe
  put(c, rbox(0.56, 0.46, 0.06, 0.02), std(0x6f5a3f, { rough: 0.95 }), 0, wallTop + 0.44, D / 2 + 0.01);
  for (let i = 0; i < 4; i++) {
    put(c, rbox(0.5, 0.06, 0.05, 0.01), std(0x9a8161, { rough: 0.95 }), 0, wallTop + 0.28 + i * 0.1, D / 2 + 0.05).rotation.x = 0.6;
  }
  put(c, rbox(0.62, 0.07, 0.09, 0.02), std(0x8b7352, { rough: 0.95 }), 0, wallTop + 0.68, D / 2 + 0.05);

  /* pop hole: framed, with the sliding door pushed up on its track */
  const holeW = 0.98;
  const holeH = 1.1;
  const holeY = baseY + holeH / 2;
  put(c, rbox(holeW, holeH, 0.18, 0.04), std(0x2b1f17, { rough: 1 }), 0, holeY, D / 2 + 0.01);
  const inner = put(c, rbox(holeW - 0.2, holeH - 0.18, 0.34, 0.04), std(0x1b1310, { rough: 1 }), 0, holeY, D / 2 - 0.16);
  inner.castShadow = false;
  for (const sx of [-1, 1]) {
    put(c, rbox(0.1, holeH + 0.2, 0.1, 0.02), std(0x8b7352, { rough: 0.95 }), sx * (holeW / 2 + 0.05), holeY, D / 2 + 0.06);
  }
  put(c, rbox(holeW + 0.24, 0.1, 0.1, 0.02), std(0x8b7352, { rough: 0.95 }), 0, holeY + holeH / 2 + 0.07, D / 2 + 0.06);
  // the door itself, hinged at the top of the hole and propped open, so it
  // doubles as a hood over the entrance
  const hatch = joint(c, 0, holeY + holeH / 2 - 0.02, D / 2 + 0.05);
  hatch.rotation.x = 1.12;
  put(hatch, rbox(holeW + 0.14, holeH + 0.08, 0.06, 0.02), std(0xa98e6b, { rough: 0.95 }), 0, (holeH + 0.08) / 2, 0);
  for (let i = 0; i < 3; i++) {
    put(hatch, rbox(holeW + 0.1, 0.05, 0.02, 0.01), std(0x8b7352, { rough: 0.95 }), 0, 0.24 + i * 0.36, 0.045).castShadow = false;
  }
  put(hatch, sph(0.035, 10), std(0x5f6467, { rough: 0.5, metal: 0.6 }), 0, 0.1, 0.05);

  /* ramp: cleated, railed, and long enough for a hen to walk down */
  const ramp = joint(c, 0, baseY + 0.02, D / 2 + 0.05);
  ramp.rotation.x = 0.145;
  put(ramp, rbox(1.06, 0.07, 1.92, 0.03), timberMat(3), 0, 0, 0.96);
  for (let i = 0; i < 5; i++) {
    put(ramp, rbox(1.0, 0.045, 0.07, 0.02), std(0x9a8161, { rough: 0.95 }), 0, 0.055, 0.32 + i * 0.34);
  }
  for (const sx of [-1, 1]) {
    put(ramp, rbox(0.06, 0.11, 1.92, 0.02), std(0x8b7352, { rough: 0.95 }), sx * 0.53, 0.055, 0.96);
  }

  /* window with four panes, trim and a shutter */
  const wx = -1.55;
  const wy = 1.85;
  put(c, rbox(0.98, 0.98, 0.1, 0.03), std(C.houseTrim, { rough: 0.9 }), wx, wy, D / 2 + 0.04);
  put(c, rbox(0.8, 0.8, 0.06, 0.02), glowMat(0xffdfa8, 0.35), wx, wy, D / 2 + 0.1);
  for (const [ox, oy, sw, sh] of [
    [0, 0, 0.05, 0.8],
    [0, 0, 0.8, 0.05],
  ] as const) {
    put(c, rbox(sw, sh, 0.05, 0.02), std(C.houseTrim, { rough: 0.9 }), wx + ox, wy + oy, D / 2 + 0.13);
  }
  for (const sx of [-1, 1]) {
    put(c, rbox(0.1, 1.14, 0.12, 0.02), std(0x8b7352, { rough: 0.95 }), wx + sx * 0.55, wy, D / 2 + 0.06);
  }
  put(c, rbox(1.28, 0.1, 0.12, 0.02), std(0x8b7352, { rough: 0.95 }), wx, wy + 0.55, D / 2 + 0.06);
  put(c, rbox(1.28, 0.1, 0.12, 0.02), std(0x8b7352, { rough: 0.95 }), wx, wy - 0.55, D / 2 + 0.06);
  const shutter = put(c, rbox(0.46, 1.02, 0.06, 0.02), std(0x7f9166, { rough: 0.9 }), wx + 0.86, wy, D / 2 + 0.07);
  for (let i = 0; i < 4; i++) {
    put(c, rbox(0.44, 0.03, 0.02, 0.01), std(0x6d7f56, { rough: 0.9 }), shutter.position.x, wy - 0.36 + i * 0.24, D / 2 + 0.1);
  }

  /*
   * The nest boxes, banked on the east wall where an egg can be collected from
   * outside without walking through the coop. Three compartments, each with its
   * own sloped lid, a dark mouth, and straw spilling over the lip.
   */
  const nbX = W / 2 + 0.02;
  const nb = joint(c, nbX, 0, -0.35);
  put(nb, rbox(0.66, 0.09, 2.1, 0.03), std(0x8b7352, { rough: 0.95 }), 0.3, 0.74, 0); // shelf
  put(nb, rbox(0.12, 0.92, 2.1, 0.03), timberMat(1), 0.06, 1.2, 0); // back
  for (let i = 0; i < 4; i++) {
    put(nb, rbox(0.6, 0.72, 0.07, 0.02), timberMat(i), 0.32, 1.14, -1.02 + i * 0.68); // dividers
  }
  for (let i = 0; i < 3; i++) {
    const bz = -0.68 + i * 0.68;
    put(nb, rbox(0.06, 0.5, 0.56, 0.02), std(0x241a15, { rough: 1 }), 0.62, 1.14, bz); // the mouth
    const straw = put(nb, sph(0.17, 12), std(C.hay, { rough: 1 }), 0.56, 0.92, bz);
    straw.scale.set(0.9, 0.42, 1);
    straw.castShadow = false;
    // a hinged lid over each box, tipped back
    const lid = put(nb, rbox(0.72, 0.06, 0.64, 0.02), timberMat(i + 2), 0.3, 1.62, bz);
    lid.rotation.z = 0.22;
    put(nb, rbox(0.5, 0.14, 0.6, 0.03), std(0x8b7352, { rough: 0.95 }), 0.18, 1.5, bz).castShadow = false;
    put(nb, sph(0.032, 10), std(0x5f6467, { rough: 0.5, metal: 0.6 }), 0.66, 1.5, bz + 0.22);
  }
  const canopy = put(nb, rbox(0.78, 0.08, 2.24, 0.03), std(0x9d5335, { rough: 0.92 }), 0.3, 1.7, 0);
  canopy.rotation.z = 0.16;
  put(nb, rbox(0.09, 0.09, 2.24, 0.02), std(0x8b7352, { rough: 0.95 }), 0.66, 1.62, 0);
  // landing perch under the box mouths
  put(nb, cyl(0.045, 0.045, 2.16, 10), std(C.woodDark, { rough: 0.95 }), 0.78, 0.66, 0).rotation.x = Math.PI / 2;
  for (const bz of [-1, 1]) {
    put(nb, rbox(0.34, 0.06, 0.06, 0.02), std(0x8b7352, { rough: 0.95 }), 0.7, 0.63, bz * 0.85);
  }

  /* a rain barrel under the eave, and a crate of straw by the door */
  const barrel = joint(c, -W / 2 - 0.42, 0, -1.5);
  put(barrel, cyl(0.36, 0.32, 1.05, 18), std(0x9a7a52, { rough: 0.95 }), 0, 0.53, 0);
  for (const y of [0.2, 0.86]) {
    put(barrel, tor(0.365, 0.026, Math.PI * 2, 18), std(0x6b6f70, { rough: 0.5, metal: 0.5 }), 0, y, 0).rotation.x = Math.PI / 2;
  }
  const spout = put(c, cyl(0.05, 0.05, 1.3, 10), std(0x6b6f70, { rough: 0.5, metal: 0.5 }), -W / 2 - 0.4, wallTop + 0.28, -1.5);
  spout.rotation.x = 0.6;
  const crate = joint(c, 1.5, 0, D / 2 + 0.62);
  for (const [cx, cz, sx2, sz2] of [
    [0, 0.26, 0.66, 0.06],
    [0, -0.26, 0.66, 0.06],
    [0.3, 0, 0.06, 0.58],
    [-0.3, 0, 0.06, 0.58],
  ] as const) {
    put(crate, rbox(sx2, 0.42, sz2, 0.02), timberMat(4), cx, 0.21, cz);
  }
  put(crate, rbox(0.62, 0.04, 0.54, 0.02), std(0x9a8161, { rough: 1 }), 0, 0.06, 0);
  for (let i = 0; i < 3; i++) {
    const hay = put(crate, sph(0.12, 10), std(C.hay, { rough: 1 }), -0.16 + i * 0.16, 0.4, 0);
    hay.scale.set(1, 0.7, 1);
    hay.castShadow = false;
  }

  /*
   * The run: a fenced yard off the coop, with mesh between the rails, a proper
   * gate with a latch, a dust bath, a covered feeder, a drinker and a perch.
   */
  const penC = { x: PEN.x - COOP.x, z: PEN.z - COOP.z };
  const runX = 4.4;
  const runZ0 = penC.z - 4.0;
  const runZ1 = penC.z + 4.6;
  for (const sx of [-1, 1]) {
    const x = penC.x + sx * runX;
    addFence(c, [
      [x, runZ0],
      [x, runZ1],
    ]);
    // top rail, and mesh between the rails
    const topRail = put(c, rbox(0.1, 0.1, runZ1 - runZ0, 0.03), std(C.woodDark, { rough: 0.9 }), x, 1.02, (runZ0 + runZ1) / 2);
    topRail.castShadow = true;
    const span = Math.floor((runZ1 - runZ0) / 0.34);
    for (let i = 0; i < span; i++) {
      const mz = runZ0 + 0.18 + i * 0.34;
      const bar = put(c, rbox(0.02, 0.85, 0.02, 0.008), std(0x8a9186, { rough: 0.6 }), x, 0.5, mz);
      bar.castShadow = false;
    }
  }
  // the end wall behind the coop
  addFence(c, [
    [penC.x - runX, penC.z + 4.6],
    [penC.x + runX, penC.z + 4.6],
  ]);

  /* gate: hinged on the left post, standing open the way it always is */
  const gate = joint(c, penC.x - 1.25, 0, runZ1);
  gate.rotation.y = 0.95;
  const gw = 2.5;
  for (const xs of [0.07, gw - 0.07]) {
    put(gate, rbox(0.1, 1.15, 0.1, 0.02), std(0x8b7352, { rough: 0.95 }), xs, 0.6, 0);
  }
  for (const y of [0.2, 0.66, 1.08]) {
    put(gate, rbox(gw - 0.14, 0.09, 0.08, 0.02), timberMat(Math.round(y * 12)), gw / 2, y, 0);
  }
  const brace = put(gate, rbox(Math.hypot(gw - 0.24, 0.85), 0.08, 0.06, 0.02), std(C.woodLight, { rough: 0.95 }), gw / 2, 0.62, 0.03);
  brace.rotation.z = Math.atan2(0.8, gw - 0.24);
  for (let i = 0; i < 7; i++) {
    put(gate, rbox(0.075, 1.0, 0.05, 0.02), timberMat(i + 1), 0.34 + i * 0.3, 0.6, 0.02).castShadow = false;
  }
  for (const y of [0.3, 0.98]) {
    put(gate, rbox(0.18, 0.075, 0.12, 0.02), std(0x5f6467, { rough: 0.5, metal: 0.6 }), 0.03, y, 0);
  }
  put(gate, rbox(0.24, 0.06, 0.06, 0.02), std(0x5f6467, { rough: 0.5, metal: 0.6 }), gw - 0.03, 0.66, 0.07);
  put(gate, sph(0.05, 10), std(0x5f6467, { rough: 0.5, metal: 0.6 }), gw - 0.03, 0.72, 0.11);

  /* dust bath: dry earth scratched into a hollow */
  const bath = joint(c, penC.x - 2.3, 0, penC.z - 1.6);
  // overlapping flat pads rather than one disc: a dust bath is a hollow they
  // have scratched in the dirt, not a plate set on the lawn
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    const pad = put(bath, sph(0.66, 14), std(i % 2 ? 0xc0ab88 : 0xb5a07d, { rough: 1 }), Math.cos(a) * 0.34, 0.035, Math.sin(a) * 0.26);
    pad.scale.set(1.1, 0.1, 0.86);
    pad.rotation.y = a;
    pad.castShadow = false;
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 1.9;
    const ridge = put(bath, sph(0.26, 10), std(i % 2 ? 0xcbb693 : 0xd2bf9c, { rough: 1 }), Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.38);
    ridge.scale.set(1.35, 0.16, 0.5);
    ridge.rotation.y = a;
    ridge.castShadow = false;
  }

  /* feeder: a hopper under a little roof, so the feed keeps dry */
  const feed = joint(c, penC.x + 2.3, 0, penC.z - 0.9);
  put(feed, rbox(0.92, 0.14, 0.54, 0.03), timberMat(2), 0, 0.07, 0); // tray
  put(feed, rbox(0.52, 0.44, 0.36, 0.05), std(0x9a8161, { rough: 1 }), 0, 0.34, 0); // hopper
  put(feed, rbox(0.56, 0.04, 0.4, 0.01), std(0xd7bb7a, { rough: 1 }), 0, 0.57, 0).castShadow = false; // the feed itself
  const roof = put(feed, rbox(0.6, 0.07, 0.46, 0.03), std(0x9d5335, { rough: 0.92 }), 0, 0.6, 0);
  roof.rotation.z = 0.08; // a sloped lid, so rain runs off
  for (const sx of [-1, 1]) {
    put(feed, rbox(0.36, 0.03, 0.06, 0.01), std(0xd7bb7a, { rough: 1 }), sx * 0.28, 0.15, 0.12).castShadow = false;
  }

  /* drinker: a dish with the reservoir bell inverted over it */
  const drink = joint(c, penC.x + 1.9, 0, penC.z + 1.9);
  put(drink, cyl(0.22, 0.19, 0.07, 18), std(0x7e8f8a, { rough: 0.4 }), 0, 0.035, 0);
  put(drink, cyl(0.19, 0.17, 0.09, 18), std(0x6f7f7a, { rough: 0.4 }), 0, 0.1, 0);
  put(drink, cyl(0.13, 0.18, 0.28, 18), std(0x8a9a94, { rough: 0.35 }), 0, 0.27, 0);
  put(drink, cyl(0.14, 0.14, 0.04, 18), std(0x8a9a94, { rough: 0.35 }), 0, 0.42, 0);
  put(drink, sph(0.035, 10), std(0x8a9a94, { rough: 0.35 }), 0, 0.45, 0);

  /* the run floor is bare, scuffed earth, not lawn with props on it */
  const dirt = std(0x77683f, { rough: 1 });
  put(c, rbox(7.3, 0.035, 7.5, 0.2), dirt, penC.x, 0.017, penC.z + 0.7).receiveShadow = true;
  // break the straight edges with soft spits of earth, and lay a few patches of
  // a slightly different tone inside so the floor is not one flat colour
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spit = put(c, sph(0.7 + (i % 3) * 0.22, 18), dirt, penC.x + Math.cos(a) * 3.55, 0.016, penC.z + 0.7 + Math.sin(a) * 3.65);
    spit.scale.set(1.2, 0.03, 1.1);
    spit.rotation.y = a;
    spit.castShadow = false;
    spit.receiveShadow = true;
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2.3;
    const tone = put(c, sph(0.85 + (i % 3) * 0.3, 18), std(i % 2 ? 0x72643c : 0x7c6d44, { rough: 1 }), penC.x + Math.cos(a) * (1.2 + (i % 4) * 0.5), 0.02, penC.z + 0.7 + Math.sin(a) * (1.4 + (i % 3) * 0.6));
    tone.scale.set(1.15, 0.02, 1);
    tone.rotation.y = a;
    tone.castShadow = false;
    tone.receiveShadow = true;
  }

  /*
   * A shelter at the top of the run: boarded back and sides, open to the south,
   * with the roof falling forward to two short posts. Four bare posts and a flat
   * slab read as a pergola, not somewhere a hen would keep out of the rain.
   */
  const shed = joint(c, penC.x - 1.4, 0, penC.z - 2.2);
  put(shed, rbox(2.96, 1.5, 0.1, 0.03), std(0x6f5a3f, { rough: 0.98 }), 0, 0.75, -0.92);
  for (let i = 0; i < 6; i++) {
    put(shed, rbox(0.42, 1.44, 0.07, 0.02), timberMat(i), -1.25 + i * 0.5, 0.74, -0.85);
  }
  for (const sx of [-1, 1]) {
    put(shed, rbox(0.1, 1.5, 1.85, 0.03), timberMat(sx + 2), sx * 1.44, 0.75, 0);
    put(shed, rbox(0.12, 1.02, 0.12, 0.03), std(C.woodDark, { rough: 0.9 }), sx * 1.4, 0.51, 0.86);
  }
  const lean = joint(shed, 0, 1.26, 0);
  lean.rotation.x = -0.28;
  put(lean, rbox(3.24, 0.08, 2.2, 0.03), std(0x7a4a33, { rough: 0.92 }), 0, 0, 0);
  for (let i = 0; i < 4; i++) {
    put(lean, rbox(3.24, 0.05, 0.44, 0.02), std(i % 2 ? 0xb0603f : 0xa3563a, { rough: 0.92 }), 0, 0.06, -0.8 + i * 0.55);
  }

  /* a perch in the middle of the run, and straw kicked about */
  const perch = joint(c, penC.x, 0, penC.z + 3.4);
  for (const sx of [-1, 1]) {
    put(perch, rbox(0.09, 0.7, 0.09, 0.02), std(C.woodDark, { rough: 0.9 }), sx * 0.85, 0.35, 0);
  }
  put(perch, cyl(0.055, 0.055, 1.9, 10), std(C.woodLight, { rough: 0.9 }), 0, 0.72, 0).rotation.z = Math.PI / 2;
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const straw = put(c, sph(0.1, 8), std(C.hay, { rough: 1 }), penC.x + Math.cos(a) * (0.8 + i * 0.22), 0.03, penC.z + Math.sin(a) * (1.4 + i * 0.3));
    straw.scale.set(1.6, 0.16, 0.5);
    straw.rotation.y = a;
    straw.castShadow = false;
  }

  obstacles.push({ kind: "rect", x: COOP.x, z: COOP.z, w: 5.4, d: 4.8 });
  obstacles.push({ kind: "rect", x: COOP.x, z: COOP.z + 3.4, w: 1.3, d: 2.2 });
}

/* ------------------------------------------------------------------- barn */

function addBarn(root: THREE.Object3D, obstacles: Obstacle[]): Spot {
  const b = joint(root, BARN.x, 0, BARN.z);
  put(b, rbox(9.4, 0.3, 7.4, 0.08), std(C.stoneDark, { rough: 0.95 }), 0, 0.15, 0);
  put(b, rbox(9.0, 4.6, 7.0, 0.12), std(C.barn, { rough: 0.9 }), 0, 2.6, 0);
  for (const sx of [-1, 1]) {
    const slab = put(b, rbox(5.25, 0.28, 8.1, 0.08), std(C.roofDark, { rough: 0.9 }), sx * 2.42, 5.62, 0);
    slab.rotation.z = sx * -0.44;
  }
  put(b, rbox(0.36, 0.26, 8.1, 0.08), std(C.roof, { rough: 0.9 }), 0, 6.76, 0);
  // big double doors
  for (const sx of [-1, 1]) {
    const door = put(b, rbox(2.2, 3.4, 0.18, 0.06), std(0x7e4230, { rough: 0.9 }), sx * 1.12, 1.75, 3.55);
    for (const k of [-1, 1]) put(b, rbox(0.08, 3.4, 0.08, 0.03), std(C.woodLight, { rough: 0.9 }), sx * 1.12 + k * 0.7, 1.75, 3.66);
    door.castShadow = true;
  }
  put(b, cyl(0.07, 0.07, 0.12, 8), std(C.gold, { rough: 0.3, metal: 0.8 }), -0.2, 1.7, 3.7).rotation.x = Math.PI / 2;
  // hay
  const hay = std(C.hay, { rough: 1 });
  const balePositions: Array<[number, number, number, number]> = [
    [5.6, 0.8, 1.6, 0],
    [5.6, 0.8, 0.1, 0.3],
    [5.6, 2.1, 0.9, 0.1],
    [5.4, 0.8, 3.0, 0],
    [3.6, 0.8, 4.0, 0.4],
  ];
  for (const [hx, hy, hz, rot] of balePositions) {
    const bale = put(b, cyl(0.78, 0.78, 1.25, 26), hay, hx, hy, hz);
    bale.rotation.z = Math.PI / 2;
    bale.rotation.y = rot;
    for (let i = 0; i < 3; i++) {
      const ring = put(b, tor(0.8, 0.03, Math.PI * 2, 26), std(0xc9ac63, { rough: 1 }), hx, hy, hz);
      ring.rotation.y = rot + Math.PI / 2;
      ring.position.x += (i - 1) * 0.34;
      ring.scale.set(1, 1, 0.8);
    }
  }
  // the feather wand, stuck in a bale
  const wand = joint(b, 6.1, 1.68, 2.3);
  const stick = put(wand, cyl(0.026, 0.03, 1.15, 8), std(C.woodDark, { rough: 0.7 }), 0, 0.2, 0);
  stick.rotation.z = -0.24;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const feather = put(wand, sph(0.13, 12), std(i % 2 ? C.flowerC : 0xd8c0e8, { rough: 0.9 }), -0.36 + Math.cos(a) * 0.22, 0.9 + Math.sin(a) * 0.18, Math.sin(a) * 0.16);
    feather.scale.set(0.35, 1.5, 0.5);
    feather.rotation.z = a;
  }
  obstacles.push({ kind: "rect", x: BARN.x, z: BARN.z, w: 9.4, d: 7.4 });
  obstacles.push({ kind: "circle", x: BARN.x + 5.6, z: BARN.z + 2.2, r: 2.0 });
  return { x: BARN.x + 6.1, y: 2.4, z: BARN.z + 2.3 };
}

/* ------------------------------------------------------------------- pond */

function addPond(root: THREE.Object3D, obstacles: Obstacle[]) {
  const p = joint(root, POND.x, 0, POND.z);
  const bank = put(p, cyl(5.6, 5.2, 0.3, 48), std(0xc8b89a, { rough: 1 }), 0, 0.14, 0);
  bank.scale.set(1, 1, 0.86);
  const waterMat = std(C.water, { rough: 0.12, metal: 0.25, env: 1.6, opacity: 1 });
  const water = put(p, new THREE.CircleGeometry(4.9, 64), waterMat, 0, 0.32, 0);
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = false;
  const deep = put(p, new THREE.CircleGeometry(3.0, 48), std(C.waterDeep, { rough: 0.16, metal: 0.2, env: 1.2, opacity: 0.55 }), 0, 0.325, 0);
  deep.rotation.x = -Math.PI / 2;
  deep.castShadow = false;

  // ripples: thin rings that slowly expand and fade
  const ripples: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 });
    const ring = new THREE.Mesh(tor(1, 0.012, Math.PI * 2, 40), mat);
    ring.userData.dynamic = true; // expands and fades every frame
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.335;
    p.add(ring);
    ripples.push({ mesh: ring, phase: i * 0.33 });
  }

  // lily pads
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const pad = put(p, sph(0.4, 18), std(0x79a163, { rough: 0.9 }), Math.cos(a) * (1.6 + (i % 3) * 0.9), 0.35, Math.sin(a) * 1.4);
    pad.scale.set(1, 0.06, 1);
  }
  // reeds at the north-west edge
  for (let i = 0; i < 16; i++) {
    const a = 2.2 + (i / 16) * 1.5;
    const rr = 4.2 + (i % 3) * 0.4;
    const hh = 0.9 + (i % 4) * 0.22;
    const stalk = put(p, cyl(0.022, 0.03, hh, 8), std(0x6c8a4f, { rough: 1 }), Math.cos(a) * rr, hh / 2 + 0.2, Math.sin(a) * rr);
    stalk.rotation.z = Math.cos(a) * 0.1;
    const tip = put(p, cap(0.05, 0.12, 10), std(0x8a6a3c, { rough: 1 }), Math.cos(a) * rr, hh + 0.24, Math.sin(a) * rr);
    tip.rotation.z = 0.12;
    const blade = put(p, cone(0.08, 0.7, 8), std(0x5f7f45, { rough: 1 }), Math.cos(a) * rr + 0.12, 0.55, Math.sin(a) * rr);
    blade.rotation.z = 0.5;
    blade.scale.set(1, 1, 0.35);
  }
  // stones
  for (let i = 0; i < 6; i++) {
    const a = 0.3 + (i / 6) * Math.PI * 2;
    const rock = put(p, sph(0.34 + (i % 3) * 0.1, 12), std(i % 2 ? C.stone : C.stoneDark, { rough: 0.95 }), Math.cos(a) * 5.1, 0.2, Math.sin(a) * 4.4);
    rock.scale.set(1.3, 0.7, 1);
    rock.rotation.y = a;
  }
  obstacles.push({ kind: "circle", x: POND.x, z: POND.z, r: 5.0 });

  return {
    update(t: number) {
      for (const r of ripples) {
        const k = (t * 0.26 + r.phase) % 1;
        const s = 0.6 + k * 3.6;
        r.mesh.scale.set(s, s, 1);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.18 * (1 - k);
      }
      water.position.y = 0.32 + Math.sin(t * 0.9) * 0.008;
    },
  };
}

/* ------------------------------------------------------------------- paths */

function addPath(root: THREE.Object3D, from: [number, number], to: [number, number], bend = 0.2) {
  const steps = Math.max(6, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.85));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const nx = -Math.sin((to[0] - from[0]) * 0.1);
    const wobble = Math.sin(t * Math.PI) * bend * 2.4 + Math.sin(i * 3.3) * 0.08;
    const x = from[0] + (to[0] - from[0]) * t + nx * wobble;
    const z = from[1] + (to[1] - from[1]) * t + wobble * 0.4;
    const stone = put(root, rbox(0.66 + (i % 2) * 0.1, 0.08, 0.54, 0.08), std(i % 3 === 0 ? C.stone : C.stoneDark, { rough: 0.98 }), x, 0.04, z);
    stone.rotation.y = Math.sin(i * 2.2) * 0.26;
    stone.receiveShadow = true;
  }
}

/* -------------------------------------------------------------------- main */

export function buildHomestead(): Homestead {
  const root = new THREE.Group();
  const obstacles: Obstacle[] = [];
  const flames: THREE.Object3D[] = [];
  const spots: Record<string, Spot> = {};

  /* lighting: one warm key with soft shadows, a cool sky bounce, a gentle fill */
  const hemi = new THREE.HemisphereLight(0xdfeeff, 0x6d7d4e, 0.34);
  root.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0cf, 2.35);
  sun.position.set(19, 26, 15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -26;
  sun.shadow.camera.right = 26;
  sun.shadow.camera.top = 26;
  sun.shadow.camera.bottom = -26;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2.2;
  root.add(sun);
  // bounce fill from the shady side: faces need shaping, not just ambient
  const fill = new THREE.DirectionalLight(0xffe9d6, 0.42);
  fill.position.set(-13, 11, -21);
  root.add(fill);
  root.add(sun.target);

  /* ground: gentle rolling meadow, coloured per-vertex, no texture at all */
  const size = 150;
  const geo = new THREE.PlaneGeometry(size, size, 150, 150);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const far = Math.max(0, Math.hypot(x, z) - 24) / 40;
    const h =
      Math.sin(x * 0.22) * Math.cos(z * 0.19) * 0.18 +
      Math.sin(x * 0.07 + 1.3) * 0.35 +
      Math.cos(z * 0.09 - 0.4) * 0.28;
    pos.setY(i, h * Math.min(1, far * 1.6) + Math.sin(x * 0.9) * 0.006);
  }
  geo.computeVertexNormals();
  const colours = new Float32Array(pos.count * 3);
  const cA = new THREE.Color(C.grass);
  const cB = new THREE.Color(C.grassDeep);
  const cC = new THREE.Color(C.grassLight);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n =
      (Math.sin(x * 0.31 + 0.7) + Math.cos(z * 0.27 - 1.1) + Math.sin((x + z) * 0.13)) / 3 +
      Math.sin(x * 0.9 - z * 0.7) * 0.14 +
      Math.sin(x * 2.3 + z * 1.7) * 0.07 +
      Math.cos(x * 4.1 - z * 3.3) * 0.035;
    tmp.copy(cA);
    if (n > 0.06) tmp.lerp(cC, Math.min(0.85, (n - 0.06) * 2.1));
    else if (n < -0.05) tmp.lerp(cB, Math.min(0.85, (-n - 0.05) * 2.1));
    colours[i * 3] = tmp.r;
    colours[i * 3 + 1] = tmp.g;
    colours[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  ground.receiveShadow = true;
  root.add(ground);

  const house = addFarmhouse(root, obstacles);
  addCake(house.table, flames);
  addGarden(root, obstacles);
  addCoop(root, obstacles);
  const wandSpot = addBarn(root, obstacles);
  const pond = addPond(root, obstacles);

  addPath(root, [HOUSE.x + 0.2, HOUSE.z + 9.6], [GARDEN.x - 1, GARDEN.z + 4.6], 0.1);
  addPath(root, [HOUSE.x + 0.2, HOUSE.z + 9.6], [COOP.x + 1.6, PEN.z + 4.6], 0.25);
  addPath(root, [GARDEN.x - 1.6, GARDEN.z + 5], [POND.x - 4.6, POND.z - 3.4], 0.3);
  addPath(root, [HOUSE.x + 6, HOUSE.z + 10], [BARN.x - 3, BARN.z + 5.5], 0.15);

  addTree(root, 5.2, 12.4, 1.02, 1.3, obstacles);
  addTree(root, 21.0, 3.5, 1.0, 2.9, obstacles);
  addTree(root, -19.5, -3.0, 0.92, 4.2, obstacles);
  addTree(root, 3.5, 15.5, 0.85, 5.7, obstacles);
  addTree(root, -20.5, 14.0, 1.05, 7.1, obstacles);
  addTree(root, 22.0, -20.0, 1.2, 8.4, obstacles);
  addBush(root, -4.4, 8.6, 1.1, 1.1);
  addBush(root, 1.2, 9.4, 0.9, 3.4);
  addBush(root, 14.4, -3.4, 1.0, 5.2);
  addBush(root, -5.5, -5.2, 0.85, 7.7);
  addBush(root, 8.5, 3.2, 0.95, 9.3);

  /* wildflower clumps, clean little colour notes in the grass */
  const rnd = (n: number) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  /* grass tufts: three blades each, scattered off the paths */
  for (let i = 0; i < 120; i++) {
    const x = (rnd(i + 7) - 0.5) * 44;
    const z = (rnd(i + 57) - 0.5) * 40;
    if (Math.abs(x - HOUSE.x) < 9 && Math.abs(z - HOUSE.z) < 9) continue;
    if (Math.hypot(x - POND.x, z - POND.z) < 5.4) continue;
    if (Math.abs(x - GARDEN.x) < 5.4 && Math.abs(z - GARDEN.z) < 4.4) continue;
    const tuft = joint(root, x, 0, z);
    tuft.rotation.y = rnd(i + 3) * Math.PI;
    for (let k = 0; k < 3; k++) {
      const blade = put(tuft, cone(0.05, 0.28 + rnd(i * 3 + k) * 0.16, 6), std(k % 2 ? C.grassDeep : C.foliageDeep, { rough: 1 }), (k - 1) * 0.09, 0.12, 0);
      blade.rotation.z = (k - 1) * 0.32;
      blade.castShadow = false;
      blade.receiveShadow = false;
    }
  }

  for (let i = 0; i < 90; i++) {
    const x = (rnd(i) - 0.5) * 42;
    const z = (rnd(i + 50) - 0.5) * 38;
    if (Math.hypot(x - HOUSE.x, z - HOUSE.z) < 11) continue;
    if (Math.hypot(x - POND.x, z - POND.z) < 5.6) continue;
    if (Math.abs(x - GARDEN.x) < 5.4 && Math.abs(z - GARDEN.z) < 4.4) continue;
    const colour = [C.flowerA, C.flowerB, C.flowerC, 0xfdf8ee][i % 4];
    const flower = put(root, sph(0.1, 8), std(colour, { rough: 0.9 }), x, 0.12, z);
    flower.scale.set(1, 0.6, 1);
    flower.castShadow = false;
    flower.receiveShadow = false;
    put(root, cyl(0.014, 0.014, 0.14, 6), std(C.foliageDeep, { rough: 1 }), x, 0.07, z).castShadow = false;
  }

  /* butterflies, purely for life */
  const butterflies: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const b = joint(root, (rnd(i + 90) - 0.5) * 26, 0.9, (rnd(i + 120) - 0.5) * 22);
    b.userData.dynamic = true;
    const wingMat = std([C.flowerB, C.flowerA, 0xfdf8ee][i % 3], { rough: 0.8, emissive: 0x332211, emissiveIntensity: 0.1 });
    for (const sx of [-1, 1]) {
      const w = put(b, sph(0.09, 10), wingMat, sx * 0.07, 0, 0);
      w.scale.set(1, 0.28, 1.3);
      w.castShadow = false;
    }
    butterflies.push(b);
  }

  /* clouds */
  const clouds: THREE.Object3D[] = [];
  const cloudMat = std(0xffffff, { rough: 1, emissive: 0xdfe9f2, emissiveIntensity: 0.18, env: 0.2 });
  for (let i = 0; i < 7; i++) {
    const c = joint(root, (rnd(i + 9) - 0.5) * 90, 24 + rnd(i + 3) * 10, -20 + rnd(i + 33) * 70);
    c.userData.dynamic = true;
    const puffs = 3 + Math.floor(rnd(i + 4) * 3);
    for (let k = 0; k < puffs; k++) {
      const r = 2.2 + rnd(i * 7 + k) * 2.6;
      const puff = put(c, new THREE.SphereGeometry(r, 16, 12), cloudMat, (k - puffs / 2) * 2.6, rnd(i + k) * 1.2, rnd(k + i * 3) * 1.6);
      puff.scale.set(1.2, 0.72, 1);
      puff.castShadow = false;
    }
    clouds.push(c);
  }

  /* sky dome */
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(0x9fd0e8) },
      bottom: { value: new THREE.Color(0xfbe9d2) },
      sunTint: { value: new THREE.Color(0xffe6bd) },
      mixAmt: { value: 0 },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 bottom; uniform vec3 sunTint; uniform float mixAmt; varying vec3 vP;
      void main(){
        float h = clamp(vP.y / 90.0, 0.0, 1.0);
        vec3 c = mix(bottom, top, pow(h, 0.72));
        c = mix(c, sunTint, mixAmt * (1.0 - h) * 0.55);
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 20), skyMat);
  sky.castShadow = false;
  sky.receiveShadow = false;
  root.add(sky);

  /* spots the game places characters on */
  spots.porch = { x: HOUSE.x + 0.2, y: 0, z: HOUSE.z + 10.6 };
  spots.start = { x: -6.5, y: 0, z: 1.2 };
  spots.table = { x: house.tableTop.x, y: house.tableTop.y, z: house.tableTop.z };
  spots.lasagna = { x: HOUSE.x + 3.1 - 0.7, y: 0.8, z: HOUSE.z + 7.2 + 0.1 };
  spots.bench = { x: HOUSE.x - 3.3, y: 0.68, z: HOUSE.z + 7.3 };
  spots.gardenSun = { x: GARDEN.x - 0.6, y: 0.16, z: GARDEN.z + 1.2 };
  spots.gardenFence = { x: GARDEN.x + 4.7, y: 0.95, z: GARDEN.z + 2.6 };
  spots.meadowCharles = { x: 6.5, y: 0, z: 1.2 };
  spots.meadowMax = { x: 8.4, y: 0, z: 3.0 };
  spots.meadowElla = { x: -3.0, y: 0, z: 5.2 };
  spots.reeds = { x: POND.x + Math.cos(2.7) * 4.1, y: 0.36, z: POND.z + Math.sin(2.7) * 4.1 };
  spots.wand = wandSpot;
  spots.coop = { x: COOP.x, y: 0, z: COOP.z + 4.2 };
  spots.pen = { x: PEN.x, y: 0, z: PEN.z };
  spots.henSpread = { x: -3.5, y: 0, z: 8.0 };
  spots.finaleKari = { x: HOUSE.x + 0.2, y: PORCH.h, z: HOUSE.z + 7.0 };
  spots.finaleEric = { x: HOUSE.x + 4.6, y: PORCH.h, z: HOUSE.z + 6.7 };
  spots.cakeTop = { x: HOUSE.x + 3.1 + 0.78, y: 1.62, z: HOUSE.z + 7.2 - 0.05 };

  // Everything above is scenery that never moves, so bake it down: the whole
  // homestead becomes a handful of meshes instead of a few thousand.
  mergeStatic(root);

  return {
    root,
    obstacles,
    bounds: { minX: -23, maxX: 23, minZ: -19, maxZ: 18 },
    spots,
    pen: { x: PEN.x, z: PEN.z, r: PEN.r },
    flames,
    cakeTop: spots.cakeTop,
    groundAt(x: number, z: number) {
      if (Math.abs(x - PORCH.x) < PORCH.halfW && Math.abs(z - PORCH.z) < PORCH.halfD) return PORCH.h;
      // the steps, so walking up to the porch is a ramp rather than a jolt
      if (Math.abs(x - (HOUSE.x + 0.2)) < 1.9 && z > PORCH.z + PORCH.halfD && z < HOUSE.z + 10.2) {
        const t = 1 - (z - (PORCH.z + PORCH.halfD)) / 1.4;
        return PORCH.h * Math.max(0, Math.min(1, t));
      }
      return 0;
    },
    setHour(v: number) {
      // 0 = bright late afternoon, 1 = the lamps are on and the sun is low
      const warm = new THREE.Color(0xffd9a8).lerp(new THREE.Color(0xffb47a), v);
      sun.color.copy(warm);
      sun.intensity = 1.85 - v * 0.55;
      hemi.intensity = 0.42 - v * 0.14;
      fill.intensity = 0.18 - v * 0.06;
      skyMat.uniforms.mixAmt.value = v;
      (skyMat.uniforms.top.value as THREE.Color).set(0x9fd0e8).lerp(new THREE.Color(0x87b4d8), v);
      (skyMat.uniforms.bottom.value as THREE.Color).set(0xfbe9d2).lerp(new THREE.Color(0xffd3a4), v);
      (skyMat.uniforms.sunTint.value as THREE.Color).set(0xffe6bd).lerp(new THREE.Color(0xffb179), v);
    },
    update(dt: number, t: number) {
      pond.update(t);
      for (const [i, b] of butterflies.entries()) {
        const ph = t * (0.7 + i * 0.13) + i * 1.9;
        b.position.y = 0.85 + Math.sin(ph * 1.7) * 0.32;
        b.position.x += Math.sin(ph * 1.1) * dt * 0.9;
        b.position.z += Math.cos(ph * 1.3) * dt * 0.9;
        b.rotation.y = ph * 1.4;
      }
      for (const [i, c] of clouds.entries()) {
        c.position.x += dt * (0.16 + i * 0.02);
        if (c.position.x > 60) c.position.x = -60;
      }
    },
  };
}
