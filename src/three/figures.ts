/**
 * The cast, as 3D models.
 *
 * Every figure is a smooth clay build: capsule limbs with rounded joints, an
 * ellipsoid ribcage, a skull with a slightly squared jaw, and eyes large enough
 * to carry expression at the camera distance the game uses. No textures are
 * mapped anywhere — colour lives in the materials, so surfaces stay perfectly
 * clean at any zoom, the way a modern life-sim character does.
 */
import * as THREE from "three";
import { C, cap, cone, cyl, fur, joint, put, rbox, sph, std, tor } from "./art";

export interface Motion {
  /** 0..1 of top walking speed. */
  speed: number;
  moving: boolean;
  /** Seconds since the figure was made — drives idle breathing and blinks. */
  t: number;
  /** 0..1, settles a cat onto its haunches. */
  sit?: number;
}

export type Species = "human" | "cat" | "hen" | "dog";

export interface Figure {
  root: THREE.Group;
  name: string;
  species: Species;
  update(dt: number, m: Motion): void;
  /** A found figure wears a little ribbon collar. */
  setFound(on: boolean): void;
  /** Height in metres, so the camera and labels can be placed sensibly. */
  metres: number;
}

function fitHeight(root: THREE.Group, metres: number): number {
  const box = new THREE.Box3().setFromObject(root);
  const h = Math.max(0.02, box.max.y - box.min.y);
  const s = metres / h;
  for (const child of root.children) {
    child.scale.multiplyScalar(s);
    child.position.multiplyScalar(s);
  }
  // Sit the figure exactly on the ground: the root stays at the feet.
  const grounded = new THREE.Box3().setFromObject(root);
  for (const child of root.children) child.position.y -= grounded.min.y;
  return metres;
}

/* ------------------------------------------------------------------ people */

export interface HumanSpec {
  name: string;
  metres: number;
  build: number;
  skin: number;
  hair: number;
  hairStyle: "bob" | "short";
  shirt: number;
  pants: number;
  shoes: number;
  sleeve: "long" | "short";
  apron?: boolean;
  beard?: boolean;
  innerShirt?: number;
  eyes?: number;
}

const defaultHuman: Omit<HumanSpec, "name" | "metres"> = {
  build: 1,
  skin: C.skin,
  hair: C.hairBrown,
  hairStyle: "short",
  shirt: C.sage,
  pants: C.denim,
  shoes: C.woodDark,
  sleeve: "long",
};

const skinMat = (c: number) => std(c, { rough: 0.72, env: 0.5 });
const eyeWhite = std(0xfdfaf4, { rough: 0.35, env: 0.8 });
const lash = std(0x2f2320, { rough: 0.6 });

/** One eye: sclera, iris, pupil, catchlight, and a hooded upper lid. */
function eye(parent: THREE.Object3D, x: number, y: number, z: number, iris: number, skin: THREE.Material, size = 1) {
  const g = joint(parent, x, y, z);
  const white = put(g, sph(0.0295 * size), eyeWhite, 0, 0, 0);
  white.scale.set(1, 1.02, 0.72);
  const irisMesh = put(g, sph(0.0172 * size), std(iris, { rough: 0.4, env: 0.9 }), 0, 0, 0.018 * size);
  irisMesh.scale.set(1, 1, 0.55);
  const pupil = put(g, sph(0.0088 * size), std(0x1b1512, { rough: 0.3 }), 0, 0, 0.0225 * size);
  pupil.scale.set(1, 1, 0.5);
  const glint = put(g, sph(0.0038 * size), std(0xffffff, { rough: 0.1, emissive: 0xffffff, emissiveIntensity: 0.35 }), 0.008 * size, 0.009 * size, 0.0245 * size);
  glint.scale.set(1, 1, 0.6);
  // The eyelid is a shallow cap of skin: it crops the round eyeball into an
  // almond, which is most of what makes a face read as stylised rather than toy.
  const lid = new THREE.Mesh(
    new THREE.SphereGeometry(0.0312 * size, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
    skin,
  );
  lid.position.set(0, 0, 0);
  lid.scale.set(1.02, 1.05, 0.8);
  lid.castShadow = false;
  lid.receiveShadow = false;
  g.add(lid);
  const line = put(g, tor(0.03 * size, 0.0022 * size, Math.PI * 0.75, 16), lash, 0, 0.002 * size, 0.002 * size);
  line.rotation.z = Math.PI + Math.PI * 0.12;
  line.rotation.x = 0.18;
  line.castShadow = false;
  return g;
}

export function makeHuman(specIn: Partial<HumanSpec> & { name: string; metres: number }): Figure {
  const spec: HumanSpec = { ...defaultHuman, ...specIn };
  const root = new THREE.Group();
  const body = joint(root);
  const build = spec.build;

  const hipY = 0.8;
  const shoulderY = 1.215;
  const headY = 1.478;

  const shirtMat = std(spec.shirt, { rough: 0.86 });
  const pantsMat = std(spec.pants, { rough: 0.88 });
  const shoeMat = std(spec.shoes, { rough: 0.6, env: 0.7 });
  const skin = skinMat(spec.skin);

  // torso: two ellipsoids, so the waist narrows and the shoulders widen
  const pelvis = put(body, rbox(0.3 * build, 0.21, 0.21, 0.09), pantsMat, 0, 0.85, 0);
  pelvis.rotation.y = 0.02;
  const torso = put(body, sph(0.19), shirtMat, 0, 1.1, 0);
  torso.scale.set(0.9 * build, 1.31, 0.71);
  const waist = put(body, sph(0.15), shirtMat, 0, 0.96, 0);
  waist.scale.set(0.85 * build, 1.06, 0.66);
  const belt = put(body, tor(0.144 * build, 0.014, Math.PI * 2, 24), std(0x6a5138, { rough: 0.7 }), 0, 0.905, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.02, 0.8, 1);



  if (spec.apron) {
    const apron = put(body, rbox(0.34 * build, 0.6, 0.05, 0.05), std(C.cream, { rough: 0.95 }), 0, 1.02, 0.135);
    apron.rotation.x = -0.03;
    const tie = put(body, tor(0.165 * build, 0.015, Math.PI * 2), std(C.cream, { rough: 0.95 }), 0, 1.0, 0.02);
    tie.rotation.x = Math.PI / 2;
    tie.scale.set(1.06, 0.92, 1);
    put(body, rbox(0.2, 0.18, 0.03, 0.03), std(C.cream, { rough: 0.95 }), 0, 1.29, 0.12);
    const pocket = put(body, rbox(0.14, 0.1, 0.02, 0.02), std(0xe9dcc2, { rough: 0.95 }), 0, 0.88, 0.16);
    pocket.rotation.x = -0.06;
    // a smudge of flour on the apron, from the story
    const flour = put(body, sph(0.055), std(0xfdf8ee, { rough: 1 }), 0.07, 1.12, 0.163);
    flour.scale.set(1.2, 0.8, 0.12);
  }

  put(body, cyl(0.054, 0.062, 0.12, 20), skin, 0, 1.352, 0);
  const collar = put(body, tor(0.072, 0.019, Math.PI * 2), std(C.cream, { rough: 0.9 }), 0, 1.318, 0);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.15, 0.86, 1);

  /* head */
  const head = joint(body, 0, headY, 0);
  const skull = put(head, sph(0.124), skin, 0, 0, 0);
  skull.scale.set(1.0, 1.04, 0.95);
  const jaw = put(head, sph(0.099), skin, 0, -0.062, 0.014);
  jaw.scale.set(0.92, 0.8, 0.94);
  for (const sx of [-1, 1]) {
    const ear = put(head, sph(0.03), skin, sx * 0.121, -0.006, -0.012);
    ear.scale.set(0.45, 1.0, 0.85);
    const blush = put(head, sph(0.032), std(0xdc8d7d, { rough: 0.9, opacity: 0.3 }), sx * 0.076, -0.04, 0.092);
    blush.scale.set(1.1, 0.7, 0.28);
    blush.castShadow = false;
  }

  const eyes = [
    eye(head, 0.049, 0.012, 0.096, spec.eyes ?? 0x5b7a52, skin, 1.16),
    eye(head, -0.049, 0.012, 0.096, spec.eyes ?? 0x5b7a52, skin, 1.16),
  ];
  for (const sx of [-1, 1]) {
    const brow = put(head, rbox(0.06, 0.012, 0.015, 0.005), std(spec.hair, { rough: 0.9 }), sx * 0.049, 0.069, 0.101);
    brow.rotation.z = -sx * 0.11;
    brow.rotation.x = 0.14;
  }
  const nose = put(head, sph(0.019), skin, 0, -0.026, 0.116);
  nose.scale.set(0.92, 0.86, 1.15);
  const smile = new THREE.Mesh(tor(0.03, 0.0056, Math.PI * 0.8, 18), std(0xa9605a, { rough: 0.7 }));
  smile.position.set(0, -0.06, 0.106);
  smile.rotation.z = Math.PI + Math.PI * 0.1;
  smile.rotation.x = 0.2;
  head.add(smile);

  if (spec.beard) {
    const beard = put(head, sph(0.078), std(spec.hair, { rough: 1 }), 0, -0.062, 0.022);
    beard.scale.set(0.96, 0.78, 0.86);
  }

  /* hair */
  const hairMat = std(spec.hair, { rough: 0.9, env: 0.45 });
  if (spec.hairStyle === "bob") {
    const crown = put(head, new THREE.SphereGeometry(0.131, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat, 0, 0.006, -0.006);
    crown.scale.set(1.0, 1.0, 1.0);
    const back = put(head, sph(0.1), hairMat, 0, -0.036, -0.062);
    back.scale.set(1.0, 0.98, 0.6);
    for (const sx of [-1, 1]) {
      const side = put(head, cap(0.026, 0.085, 14), hairMat, sx * 0.112, -0.05, -0.004);
      side.rotation.z = sx * 0.04;
      side.scale.set(1, 1, 0.85);
    }
    const fringe = put(head, rbox(0.142, 0.052, 0.06, 0.026), hairMat, 0.008, 0.081, 0.08);
    fringe.rotation.z = 0.13;
    const sideSweep = put(head, rbox(0.078, 0.082, 0.055, 0.024), hairMat, -0.075, 0.068, 0.066);
    sideSweep.rotation.z = -0.38;
  } else {
    put(head, new THREE.SphereGeometry(0.13, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat, 0, 0.006, -0.006).scale.set(1.03, 1.0, 1.02);
    const quiff = put(head, sph(0.068), hairMat, 0.012, 0.1, 0.05);
    quiff.scale.set(1.4, 1.25, 1.0);
    quiff.rotation.z = 0.22;
    for (const sx of [-1, 1]) {
      put(head, rbox(0.024, 0.062, 0.05, 0.012), hairMat, sx * 0.112, -0.014, 0.02);
    }
    const nape = put(head, sph(0.09), hairMat, 0, -0.03, -0.06);
    nape.scale.set(1.0, 0.85, 0.72);
  }

  /* arms */
  const sleeveMat = spec.sleeve === "long" ? shirtMat : skin;
  const arms: THREE.Group[] = [];
  const forearms: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const shoulder = joint(body, sx * 0.186 * build, shoulderY, 0);
    shoulder.rotation.z = sx * 0.09;
    put(shoulder, cap(0.056, 0.155, 18), shirtMat, 0, -0.09, 0);
    const elbow = joint(shoulder, 0, -0.21, 0);
    put(elbow, cap(0.046, 0.16, 18), sleeveMat, 0, -0.075, 0);
    put(elbow, sph(0.048), sleeveMat, 0, 0, 0);
    const hand = put(elbow, sph(0.05), skin, 0, -0.19, 0.008);
    hand.scale.set(0.95, 1.12, 0.8);
    if (spec.sleeve === "long") {
      const cuff = put(elbow, tor(0.044, 0.009, Math.PI * 2, 16), std(C.cream, { rough: 0.9 }), 0, -0.165, 0);
      cuff.rotation.x = Math.PI / 2;
    }
    arms.push(shoulder);
    forearms.push(elbow);
  }

  /* legs */
  const legs: THREE.Group[] = [];
  const knees: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const hip = joint(body, sx * 0.105 * build, hipY, 0);
    put(hip, cap(0.076, 0.24, 18), pantsMat, 0, -0.17, 0);
    const knee = joint(hip, 0, -0.38, 0);
    put(knee, sph(0.061), pantsMat, 0, 0.015, 0);
    put(knee, cap(0.057, 0.23, 18), pantsMat, 0, -0.155, 0);
    const foot = put(knee, rbox(0.125, 0.09, 0.27, 0.038), shoeMat, 0, -0.344, 0.04);
    foot.rotation.y = sx * 0.05;
    legs.push(hip);
    knees.push(knee);
  }

  let phase = 0;
  let blinkIn = 2 + Math.random() * 2.5;
  let blink = 0;

  const metres = fitHeight(root, spec.metres);

  return {
    root,
    name: spec.name,
    species: "human",
    metres,
    setFound() {
      /* people are never "found" */
    },
    update(dt: number, m: Motion) {
      const sp = Math.max(0, Math.min(1, m.speed));
      const walk = m.moving ? Math.max(0.22, sp) : 0;
      phase += dt * (6.2 + walk * 4.6) * walk;
      const sw = Math.sin(phase);
      const amp = 0.62 * walk;

      legs[0].rotation.x = sw * amp;
      legs[1].rotation.x = -sw * amp;
      knees[0].rotation.x = Math.max(0, -sw) * 0.85 * walk;
      knees[1].rotation.x = Math.max(0, sw) * 0.85 * walk;
      arms[0].rotation.x = -sw * amp * 0.72;
      arms[1].rotation.x = sw * amp * 0.72;
      forearms[0].rotation.x = 0.12 + Math.max(0, sw) * 0.35 * walk;
      forearms[1].rotation.x = 0.12 + Math.max(0, -sw) * 0.35 * walk;

      const breathe = Math.sin(m.t * 1.7) * 0.012;
      torso.scale.y = 1.42 + breathe;
      torso.scale.x = 1.02 * build + breathe * 0.5;
      head.position.y = headY + Math.abs(sw) * 0.012 * walk - breathe * 0.1;
      head.rotation.z = Math.sin(phase) * 0.02 * walk;
      body.position.y = Math.abs(Math.sin(phase)) * 0.016 * walk;
      head.rotation.y = Math.sin(m.t * 0.6) * 0.06 * (1 - walk);

      blinkIn -= dt;
      if (blinkIn <= 0) {
        blink = 0.11;
        blinkIn = 2.4 + Math.random() * 3.2;
      }
      blink = Math.max(0, blink - dt);
      const lid = blink > 0 ? 0.12 : 1;
      for (const e of eyes) e.scale.y = lid;
    },
  };
}

/* -------------------------------------------------------------------- cats */

export type CatPattern = "tabby" | "tuxedo" | "solid" | "point" | "persian";

export interface CatSpec {
  name: string;
  base: number;
  dark: number;
  light: number;
  pattern: CatPattern;
  metres: number;
  eyes?: number;
}

/** The seven cats, with coats matched to the story's album. */
export const CAT_SPECS: Record<string, CatSpec> = {
  garfield: { name: "Garfield", base: C.orange, dark: C.orangeDeep, light: 0xf3c08a, pattern: "tabby", metres: 0.36, eyes: 0x9aa83f },
  frank: { name: "Frank", base: 0xe6dccb, dark: 0xc8b9a1, light: 0xf6efe2, pattern: "persian", metres: 0.34, eyes: 0xc98a3a },
  pheoby: { name: "Pheoby", base: C.ivory, dark: 0x4a3a32, light: 0xf7f1e4, pattern: "point", metres: 0.34, eyes: 0x5a86c4 },
  charles: { name: "Charles", base: C.black, dark: 0x1f1b19, light: C.white, pattern: "tuxedo", metres: 0.34, eyes: 0x8aa53f },
  max: { name: "Max", base: C.black, dark: 0x1f1b19, light: C.white, pattern: "tuxedo", metres: 0.35, eyes: 0x8aa53f },
  ella: { name: "Ella", base: C.gray, dark: 0x6f6b67, light: 0xcec8c0, pattern: "tabby", metres: 0.33, eyes: 0x7fa05a },
  pree: { name: "Pree Pree", base: C.brown, dark: 0x4c3423, light: 0xcaa27c, pattern: "tabby", metres: 0.24, eyes: 0xb7a13f },
};

export function makeCat(spec: CatSpec): Figure {
  const base = fur(spec.base);
  const dark = fur(spec.dark);
  const light = fur(spec.light);
  const pink = std(0xd9928e, { rough: 0.8 });
  const point = spec.pattern === "point";
  const tuxedo = spec.pattern === "tuxedo";
  const persian = spec.pattern === "persian";

  const root = new THREE.Group();
  const pivot = joint(root);
  const body = joint(pivot, 0, 0.3, 0);

  const trunk = put(body, sph(0.114, 26), base, 0, 0, 0);
  trunk.scale.set(0.94, 0.92, 1.5);
  const chest = put(body, sph(0.096), base, 0, -0.004, 0.13);
  chest.scale.set(1.0, 0.98, 0.92);
  const rump = put(body, sph(0.1), base, 0, 0.01, -0.14);
  rump.scale.set(1.04, 1.0, 0.95);
  for (const sx of [-1, 1]) {
    const haunch = put(body, sph(0.072), base, sx * 0.048, 0.0, -0.145);
    haunch.scale.set(0.78, 0.95, 1.0);
    const scapula = put(body, sph(0.058), base, sx * 0.042, 0.018, 0.115);
    scapula.scale.set(0.72, 0.95, 1.0);
    haunch.castShadow = false;
    scapula.castShadow = false;
  }

  // coat markings are soft patches, never rings: the body stays one animal
  if (spec.pattern === "tabby" || point) {
    for (const [y, z, sx, sy] of [
      [0.086, -0.085, 0.9, 0.2],
      [0.092, 0.0, 1.0, 0.22],
      [0.086, 0.085, 0.9, 0.2],
    ] as const) {
      const band = put(body, sph(0.072), dark, 0, y, z);
      band.scale.set(sx, sy, 0.5);
      band.castShadow = false;
    }
  }
  if (tuxedo) {
    const bib = put(body, sph(0.078), light, 0, 0.006, 0.148);
    bib.scale.set(0.78, 1.05, 0.45);
    bib.castShadow = false;
  }
  if (persian) {
    const ruff = put(body, sph(0.088), light, 0, 0.0, 0.132);
    ruff.scale.set(1.16, 1.0, 0.66);
  }

  /* head */
  const head = joint(body, 0, 0.115, 0.185);
  const skull = put(head, sph(0.092), base, 0, 0, 0);
  skull.scale.set(1.06, 0.96, 0.99);
  const muzzle = put(head, sph(0.036), point ? dark : light, 0, -0.03, 0.076);
  muzzle.scale.set(1.18, 0.66, 0.9);
  const nose = put(head, sph(0.013), pink, 0, -0.016, 0.108);
  nose.scale.set(1.1, 0.8, 0.8);
  if (point) {
    const mask = put(head, sph(0.076), dark, 0, -0.008, 0.032);
    mask.scale.set(0.96, 0.8, 0.6);
    mask.castShadow = false;
  }
  if (persian) {
    skull.scale.set(1.1, 0.96, 0.92);
    const flat = put(head, sph(0.06), light, 0, -0.02, 0.062);
    flat.scale.set(1.2, 0.85, 0.62);
    const grump = put(head, rbox(0.05, 0.01, 0.012, 0.004), fur(spec.dark), 0.026, 0.05, 0.084);
    grump.rotation.z = 0.18;
    grump.castShadow = false;
  }
  for (const sx of [-1, 1]) {
    const ear = put(head, cone(0.043, 0.082, 18), point ? dark : base, sx * 0.055, 0.072, -0.008);
    ear.rotation.z = sx * 0.22;
    ear.rotation.x = -0.12;
    const inner = put(head, cone(0.026, 0.055, 14), pink, sx * 0.057, 0.07, 0.012);
    inner.rotation.z = sx * 0.22;
    inner.rotation.x = -0.12;
    inner.castShadow = false;

    const eyeGroup = joint(head, sx * 0.041, 0.02, 0.063);
    const ball = put(eyeGroup, sph(0.024, 20), std(spec.eyes ?? 0x9aa83f, { rough: 0.35, env: 0.9 }), 0, 0, 0);
    ball.scale.set(1, 0.95, 0.6);
    const pupil = put(eyeGroup, rbox(0.0055, 0.026, 0.007, 0.002), std(0x15100e, { rough: 0.4 }), 0, 0, 0.0135);
    pupil.castShadow = false;
    put(eyeGroup, sph(0.0032), std(0xffffff, { rough: 0.1 }), sx * -0.006, 0.007, 0.015).castShadow = false;

    const pad = put(head, sph(0.021), point ? dark : light, sx * 0.026, -0.041, 0.086);
    pad.scale.set(1.2, 0.8, 0.6);
    pad.castShadow = false;
  }

  /* one smooth limb per paw, so sitting folds them instead of snapping them */
  const legs: THREE.Group[] = [];
  const legSpots: Array<[number, number, number]> = [
    [0.058, 0.24, 0.125],
    [-0.058, 0.24, 0.125],
    [0.066, 0.24, -0.12],
    [-0.066, 0.24, -0.12],
  ];
  for (const [x, y, z] of legSpots) {
    const hip = joint(pivot, x, y, z);
    put(hip, cap(0.029, 0.12, 14), point ? dark : base, 0, -0.07, 0);
    const paw = put(hip, sph(0.036), tuxedo || point ? light : base, 0, -0.145, 0.02);
    paw.scale.set(1, 0.68, 1.35);
    legs.push(hip);
  }

  /* tail */
  const tailRoot = joint(pivot, 0, 0.34, -0.18);
  tailRoot.rotation.x = 1.15;
  const tailJoints: THREE.Group[] = [];
  let parent: THREE.Object3D = tailRoot;
  for (let i = 0; i < 4; i++) {
    const seg = joint(parent, 0, 0, i === 0 ? 0 : -0.075);
    const r = 0.024 - i * 0.0035;
    const mesh = put(seg, cap(r, 0.055, 14), point ? dark : base, 0, 0, -0.045);
    mesh.rotation.x = Math.PI / 2;
    if (i === 1 || i === 2) {
      const band = new THREE.Mesh(tor(r + 0.002, 0.006, Math.PI * 2, 16), dark);
      band.rotation.x = Math.PI / 2;
      band.position.z = -0.045;
      band.castShadow = false;
      seg.add(band);
    }
    tailJoints.push(seg);
    parent = seg;
  }

  const collar = new THREE.Group();
  const band = new THREE.Mesh(tor(0.062, 0.011, Math.PI * 2, 22), std(C.rust, { rough: 0.6 }));
  band.rotation.x = Math.PI / 2;
  collar.add(band);
  const bell = put(collar, sph(0.015), std(C.gold, { rough: 0.25, metal: 0.7 }), 0, -0.013, 0.062);
  bell.castShadow = false;
  collar.position.set(0, 0.075, 0.16);
  collar.rotation.x = -0.55;
  collar.visible = false;
  body.add(collar);

  let gait = Math.random() * 6;
  let sitNow = 0;
  const metres = fitHeight(root, spec.metres);

  return {
    root,
    name: spec.name,
    species: "cat",
    metres,
    setFound(on: boolean) {
      collar.visible = on;
    },
    update(dt: number, m: Motion) {
      const sp = Math.max(0, Math.min(1, m.speed));
      gait += dt * (2 + sp * 9) * (sp > 0.03 ? 1 : 0);
      const sw = Math.sin(gait);
      const amp = 0.55 * sp;
      const target = m.sit ?? 0;
      sitNow += (target - sitNow) * Math.min(1, dt * 6);

      if (sitNow > 0.35) {
        // a loaf: the cat settles onto its belly, paws tucked, tail wrapped
        legs[0].rotation.x = 1.5 * sitNow;
        legs[1].rotation.x = 1.5 * sitNow;
        legs[2].rotation.x = -1.5 * sitNow;
        legs[3].rotation.x = -1.5 * sitNow;
      } else {
        legs[0].rotation.x = sw * amp;
        legs[1].rotation.x = -sw * amp;
        legs[2].rotation.x = -sw * amp * 0.9;
        legs[3].rotation.x = sw * amp * 0.9;
      }

      pivot.position.y = -0.135 * sitNow;
      body.position.y = 0.3 - 0.02 * sitNow;
      body.rotation.x = -0.1 * sitNow;
      head.rotation.x = 0.12 * sitNow + 0.06 * Math.sin(gait * 2) * sp;
      tailRoot.rotation.x = 1.15 + 0.1 * sitNow;
      tailRoot.rotation.y = Math.sin(m.t * 1.2 + gait * 0.2) * 0.3 + 1.05 * sitNow;
      tailJoints[0].rotation.x = -0.12 - 0.1 * Math.sin(m.t * 1.1);
      tailJoints[1].rotation.y = Math.sin(m.t * 1.6 + 1) * 0.22;
      tailJoints[2].rotation.y = Math.sin(m.t * 2.0 + 2) * 0.26;
      tailJoints[3].rotation.y = Math.sin(m.t * 2.4 + 3) * 0.24;
      head.rotation.y = Math.sin(m.t * 0.7 + gait * 0.1) * 0.16 * (1 - sp);
      chest.scale.y = 0.98 + Math.sin(m.t * 2.2) * 0.012 * (1 - sp);
    },
  };
}
/* -------------------------------------------------------------------- hens */

export type HenVariant = "black-white" | "golden" | "black" | "lavender" | "rooster";

export interface HenSpec {
  name: string;
  body: number;
  saddle: number;
  tail: number;
  variant: HenVariant;
  metres: number;
}

export const HEN_SPECS: Record<string, HenSpec> = {
  henrietta: { name: "Henrietta", body: 0xf3efe6, saddle: 0x3a3330, tail: 0x2f2a27, variant: "black-white", metres: 0.42 },
  nugget: { name: "Nugget", body: 0xe8c477, saddle: 0xd2a254, tail: 0xc29446, variant: "golden", metres: 0.4 },
  biscuit: { name: "Biscuit", body: 0x4a423d, saddle: 0x3b3430, tail: 0x332d29, variant: "black", metres: 0.41 },
  pip: { name: "Pip", body: 0x413a36, saddle: 0x332d29, tail: 0x2c2724, variant: "black", metres: 0.37 },
  dumpling: { name: "Dumpling", body: 0x3d3632, saddle: 0x2f2926, tail: 0x282322, variant: "black", metres: 0.42 },
  maple: { name: "Maple", body: 0xeccb83, saddle: 0xd6a95c, tail: 0xc99b4e, variant: "golden", metres: 0.4 },
  cheddar: { name: "Cheddar", body: 0xb49a9e, saddle: 0x9c8186, tail: 0x8d7378, variant: "lavender", metres: 0.4 },
  waffles: { name: "Waffles", body: 0xae9498, saddle: 0x967b80, tail: 0x876d72, variant: "lavender", metres: 0.4 },
  rambo: { name: "Rambo", body: 0x8c3f2f, saddle: 0x5d3a2b, tail: 0x2f2a27, variant: "rooster", metres: 0.5 },
};

export function makeHen(spec: HenSpec): Figure {
  const bodyMat = fur(spec.body, 0.9);
  const saddleMat = fur(spec.saddle, 0.9);
  const tailMat = fur(spec.tail, 0.92);
  const combMat = std(C.comb, { rough: 0.6 });
  const beakMat = std(C.beak, { rough: 0.45 });
  const legMat = std(0xd7a34e, { rough: 0.55 });

  const root = new THREE.Group();
  const pivot = joint(root);
  const rooster = spec.variant === "rooster";

  /* legs — thin and clean, with three splayed toes */
  const feet: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const leg = joint(pivot, sx * 0.055, 0.17, 0.01);
    put(leg, cyl(0.011, 0.011, 0.15, 10), legMat, 0, -0.075, 0);
    const foot = put(leg, rbox(0.048, 0.016, 0.07, 0.008), legMat, 0, -0.152, 0.022);
    foot.rotation.x = 0.04;
    feet.push(leg);
  }

  const body = joint(pivot, 0, 0.35, 0);
  const trunk = put(body, sph(0.145), bodyMat, 0, 0, 0);
  trunk.scale.set(1.0, 0.98, 1.3);
  const breast = put(body, sph(0.12), bodyMat, 0, -0.006, 0.085);
  breast.scale.set(1.0, 0.95, 0.95);
  const back = put(body, sph(0.115), saddleMat, 0, 0.03, -0.05);
  back.scale.set(0.94, 0.92, 1.1);

  for (const sx of [-1, 1]) {
    const wing = put(body, sph(0.092), saddleMat, sx * 0.125, 0.004, -0.01);
    wing.scale.set(0.42, 0.95, 1.45);
    wing.rotation.z = sx * 0.16;
    wing.rotation.x = -0.08;
  }

  /* tail fan */
  const tail = joint(body, 0, 0.045, -0.165);
  tail.rotation.x = -0.72;
  const featherCount = rooster ? 5 : 3;
  for (let i = 0; i < featherCount; i++) {
    const t = (i / (featherCount - 1)) * 2 - 1;
    const f = put(tail, cone(rooster ? 0.05 : 0.038, rooster ? 0.26 : 0.16, 14), i === 0 ? tailMat : saddleMat, t * 0.05, 0.06, 0);
    f.rotation.z = -t * 0.55;
    f.rotation.x = -0.1;
    f.scale.set(1, 1, 0.4);
  }

  /* head on a short neck */
  const head = joint(body, 0, 0.16, 0.055);
  put(head, cap(0.042, 0.07, 14), bodyMat, 0, -0.055, -0.01).rotation.x = 0.3;
  const skull = put(head, sph(0.082), bodyMat, 0, 0.012, 0.012);
  skull.scale.set(1.0, 1.0, 1.04);
  const beak = put(head, cone(0.028, 0.065, 16), beakMat, 0, -0.004, 0.088);
  beak.rotation.x = Math.PI / 2;
  beak.scale.set(1, 1, 0.8);
  const combCount = rooster ? 5 : 3;
  for (let i = 0; i < combCount; i++) {
    const comb = put(head, sph(rooster ? 0.023 : 0.018), combMat, (i - (combCount - 1) / 2) * 0.026, 0.084 + (i === Math.floor(combCount / 2) ? 0.012 : 0), 0.005);
    comb.scale.set(0.9, 1.25, 0.7);
  }
  const wattle = put(head, sph(0.019), combMat, 0, -0.05, 0.055);
  wattle.scale.set(0.9, 1.2, 0.7);
  for (const sx of [-1, 1]) {
    const eye = put(head, sph(0.0125), std(0x221c18, { rough: 0.35 }), sx * 0.05, 0.02, 0.058);
    eye.scale.set(1, 1, 0.7);
    put(head, sph(0.0045), std(0xffffff, { rough: 0.2 }), sx * 0.052, 0.026, 0.068).castShadow = false;
  }
  if (rooster) {
    const neckRuff = put(body, sph(0.1), saddleMat, 0, 0.075, 0.02);
    neckRuff.scale.set(0.9, 0.8, 0.9);
  }

  const collar = new THREE.Group();
  const band = new THREE.Mesh(tor(0.055, 0.009, Math.PI * 2, 20), std(C.rust, { rough: 0.6 }));
  band.rotation.x = Math.PI / 2;
  collar.add(band);
  collar.position.set(0, 0.09, 0.05);
  collar.visible = false;
  body.add(collar);

  let gait = Math.random() * 5;
  const metres = fitHeight(root, spec.metres);

  return {
    root,
    name: spec.name,
    species: "hen",
    metres,
    setFound(on: boolean) {
      collar.visible = on;
    },
    update(dt: number, m: Motion) {
      const sp = Math.max(0, Math.min(1, m.speed));
      gait += dt * (3 + sp * 10) * (sp > 0.03 ? 1 : 0);
      const sw = Math.sin(gait);
      feet[0].rotation.x = sw * 0.6 * sp;
      feet[1].rotation.x = -sw * 0.6 * sp;
      body.position.y = 0.35 + Math.abs(Math.sin(gait * 2)) * 0.012 * sp;
      body.rotation.z = Math.sin(gait) * 0.07 * sp;
      body.rotation.x = -0.06 * sp;
      // the head stays level while the body waddles: the single most chicken-y tell
      head.rotation.x = 0.06 * sp + Math.sin(gait * 2) * 0.05 * sp;
      head.rotation.y = Math.sin(m.t * 0.9) * 0.16 * (1 - sp);
      head.position.z = 0.055 + Math.sin(gait) * 0.012 * sp;
      tail.rotation.z = Math.sin(gait * 0.5 + 1) * 0.05;
      if (sp < 0.05) {
        // peck, now and then
        const peck = Math.max(0, Math.sin(m.t * 1.6 + gait) - 0.86) * 3.4;
        head.rotation.x += peck;
      }
    },
  };
}

/* --------------------------------------------------------------------- dog */

export interface DogSpec {
  name: string;
  base: number;
  dark: number;
  light: number;
  metres: number;
}

export const BELMA: DogSpec = {
  name: "Belma",
  base: C.brindle,
  dark: 0x6a4629,
  light: 0xd8b489,
  metres: 0.58,
};

export function makeDog(spec: DogSpec): Figure {
  const base = fur(spec.base, 0.92);
  const dark = fur(spec.dark, 0.94);
  const light = fur(spec.light, 0.9);
  const pink = std(0xc98d84, { rough: 0.7 });

  const root = new THREE.Group();
  const pivot = joint(root);
  const body = joint(pivot, 0, 0.55, 0);

  // deep chest, tucked waist, rounded rump: a working dog's silhouette
  const rib = put(body, sph(0.148), base, 0, 0, 0);
  rib.scale.set(0.96, 0.94, 1.32);
  const chest = put(body, sph(0.142), base, 0, -0.012, 0.135);
  chest.scale.set(1.0, 1.08, 0.9);
  const waist = put(body, sph(0.11), base, 0, 0.03, -0.2);
  waist.scale.set(0.94, 0.9, 1.05);
  const rump = put(body, sph(0.118), base, 0, 0.02, -0.26);
  rump.scale.set(1.0, 0.98, 0.9);

  // brindle: soft darker veils over the ribs, plus a pale chest blaze
  for (let i = 0; i < 5; i++) {
    const veil = put(body, sph(0.086), dark, 0.0, 0.055, -0.21 + i * 0.105);
    veil.scale.set(1.02, 0.52, 0.12);
    veil.rotation.y = 0.08 * i;
    veil.castShadow = false;
  }
  const blaze = put(body, sph(0.07), light, 0, -0.02, 0.215);
  blaze.scale.set(0.7, 1.0, 0.32);
  blaze.castShadow = false;

  const neck = joint(body, 0, 0.11, 0.16);
  neck.rotation.x = -0.78;
  put(neck, cap(0.072, 0.16, 16), base, 0, 0.075, 0);
  const ruff = put(neck, sph(0.085), light, 0, 0.06, 0.02);
  ruff.scale.set(0.9, 0.9, 0.8);

  const head = joint(body, 0, 0.315, 0.235);
  const skull = put(head, sph(0.093), base, 0, 0, 0);
  skull.scale.set(0.98, 1.0, 1.08);
  const forehead = put(head, sph(0.06), base, 0, 0.035, 0.03);
  forehead.scale.set(0.95, 0.85, 0.95);
  forehead.castShadow = false;
  const muzzle = put(head, cap(0.052, 0.075, 18), base, 0, -0.024, 0.1);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.scale.set(1.0, 1.0, 0.8);
  const jaw = put(head, sph(0.045), light, 0, -0.058, 0.105);
  jaw.scale.set(1.0, 0.55, 1.12);
  const nose = put(head, sph(0.026), std(0x2f2622, { rough: 0.5 }), 0, -0.026, 0.155);
  nose.scale.set(1.15, 0.85, 0.85);
  const mouth = put(head, tor(0.028, 0.006, Math.PI * 0.7, 14), std(0x5a4438, { rough: 0.8 }), 0, -0.055, 0.122);
  mouth.rotation.z = Math.PI + Math.PI * 0.15;
  mouth.rotation.x = 0.5;
  mouth.castShadow = false;

  for (const sx of [-1, 1]) {
    const eye = put(head, sph(0.021), std(0x4a3524, { rough: 0.3, env: 0.9 }), sx * 0.046, 0.03, 0.078);
    eye.scale.set(1, 0.92, 0.6);
    put(head, sph(0.0075), std(0x141010, { rough: 0.3 }), sx * 0.047, 0.03, 0.09).castShadow = false;
    put(head, sph(0.004), std(0xffffff, { rough: 0.2 }), sx * 0.04, 0.038, 0.094).castShadow = false;
    const brow = put(head, rbox(0.04, 0.011, 0.016, 0.005), dark, sx * 0.046, 0.062, 0.078);
    brow.rotation.z = -sx * 0.18;
    brow.castShadow = false;
    // floppy ear, hanging forward from the skull
    const earRoot = joint(head, sx * 0.084, 0.05, -0.02);
    earRoot.rotation.z = sx * 0.2;
    earRoot.rotation.x = -0.22;
    const ear = put(earRoot, cap(0.04, 0.09, 16), dark, 0, -0.058, 0);
    ear.scale.set(1, 1, 0.5);
    const inner = put(earRoot, cap(0.024, 0.05, 14), pink, 0, -0.055, 0.013);
    inner.scale.set(1, 1, 0.38);
    inner.castShadow = false;
  }

  /* legs: upper, forearm, paw — the gait reads as a trot */
  const legs: THREE.Group[] = [];
  const forearms: THREE.Group[] = [];
  const spots: Array<[number, number, number]> = [
    [0.104, 0.45, 0.155],
    [-0.104, 0.45, 0.155],
    [0.112, 0.45, -0.185],
    [-0.112, 0.45, -0.185],
  ];
  for (const [x, y, z] of spots) {
    const hip = joint(pivot, x, y, z);
    put(hip, cap(0.054, 0.15, 16), base, 0, -0.085, 0);
    const elbow = joint(hip, 0, -0.19, 0);
    put(elbow, cap(0.041, 0.13, 16), base, 0, -0.075, 0);
    const paw = put(elbow, sph(0.05), light, 0, -0.163, 0.018);
    paw.scale.set(1, 0.68, 1.25);
    legs.push(hip);
    forearms.push(elbow);
  }

  /* tail: up and happily wagging */
  const tailRoot = joint(pivot, 0, 0.66, -0.33);
  tailRoot.rotation.x = 1.35;
  const tailJoints: THREE.Group[] = [];
  let parent: THREE.Object3D = tailRoot;
  for (let i = 0; i < 3; i++) {
    const seg = joint(parent, 0, 0, i === 0 ? 0 : -0.1);
    const mesh = put(seg, cap(0.034 - i * 0.007, 0.085, 14), i === 2 ? light : base, 0, 0, -0.055);
    mesh.rotation.x = Math.PI / 2;
    tailJoints.push(seg);
    parent = seg;
  }

  const collar = new THREE.Group();
  const band = new THREE.Mesh(tor(0.09, 0.014, Math.PI * 2, 26), std(C.rust, { rough: 0.55 }));
  band.rotation.x = Math.PI / 2;
  band.scale.set(1.0, 0.9, 1);
  collar.add(band);
  put(collar, sph(0.024), std(C.gold, { rough: 0.25, metal: 0.7 }), 0, -0.018, 0.088).castShadow = false;
  collar.position.set(0, 0.12, 0.15);
  collar.rotation.x = -0.6;
  body.add(collar);

  let gait = 0;
  const metres = fitHeight(root, spec.metres);

  return {
    root,
    name: spec.name,
    species: "dog",
    metres,
    setFound() {
      /* Belma is always on your side */
    },
    update(dt: number, m: Motion) {
      const sp = Math.max(0, Math.min(1, m.speed));
      gait += dt * (2.4 + sp * 8) * (sp > 0.03 ? 1 : 0);
      const sw = Math.sin(gait);
      const amp = 0.62 * sp;
      legs[0].rotation.x = sw * amp;
      legs[3].rotation.x = sw * amp;
      legs[1].rotation.x = -sw * amp;
      legs[2].rotation.x = -sw * amp;
      forearms[0].rotation.x = Math.max(0, -sw) * 0.5 * sp;
      forearms[3].rotation.x = Math.max(0, -sw) * 0.5 * sp;
      forearms[1].rotation.x = Math.max(0, sw) * 0.5 * sp;
      forearms[2].rotation.x = Math.max(0, sw) * 0.5 * sp;

      body.position.y = 0.55 + Math.abs(Math.sin(gait)) * 0.02 * sp;
      body.rotation.z = Math.sin(gait) * 0.045 * sp;
      head.rotation.x = -0.05 * sp + Math.sin(m.t * 1.4) * 0.04;
      head.rotation.y = Math.sin(m.t * 0.8) * 0.14 * (1 - sp);
      tailRoot.rotation.y = Math.sin(m.t * 9) * (0.36 + sp * 0.2);
      tailJoints[1].rotation.y = Math.sin(m.t * 9 - 0.4) * 0.24;
      tailJoints[2].rotation.y = Math.sin(m.t * 9 - 0.8) * 0.22;
    },
  };
}

/* ------------------------------------------------------------------ helpers */

/** Kari, as she appears on the porch with her cardigan and endless patience. */
export function makeKari(): Figure {
  return makeHuman({
    name: "Kari",
    metres: 1.66,
    build: 0.94,
    skin: C.skin,
    hair: C.hairBlonde,
    hairStyle: "bob",
    shirt: C.rust,
    innerShirt: C.cream,
    pants: C.denim,
    shoes: 0x7d5a44,
    sleeve: "long",
    eyes: 0x5b7a52,
  });
}

/** Eric, tall and apron-ed, guarding the cake. */
export function makeEric(): Figure {
  return makeHuman({
    name: "Eric",
    metres: 1.83,
    build: 1.06,
    skin: 0xd9a381,
    hair: C.hairBrown,
    hairStyle: "short",
    shirt: 0x5f7d84,
    innerShirt: C.cream,
    pants: C.denimDark,
    shoes: 0x4c3b2c,
    sleeve: "long",
    apron: true,
    beard: true,
    eyes: 0x4a6b8a,
  });
}
