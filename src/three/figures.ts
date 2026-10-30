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
import { C, batchRigid, cap, cone, cyl, fur, joint, limb, profile, put, rbox, sph, std, tint, tor } from "./art";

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
  /** The joint hierarchy: carry the movement and yaw on this. */
  root: THREE.Group;
  name: string;
  species: Species;
  update(dt: number, m: Motion): void;
  /** A found figure wears a little ribbon collar. */
  setFound(on: boolean): void;
  /** Height in metres, so the camera and labels can be placed sensibly. */
  metres: number;
  /**
   * Adds the figure to the scene. Body parts are batched into skinned meshes,
   * which have to sit beside the rig rather than under it, so this is the only
   * correct way to place a figure.
   */
  attach(parent: THREE.Object3D): void;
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

/**
 * One eye. A small sclera with a large iris, a hooded upper lid that crops the
 * eyeball into an almond, a lash line and a single catchlight. The lid is most
 * of what separates a stylised face from a doll's face.
 */
function eye(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  iris: number,
  skin: THREE.Material,
  size = 1,
) {
  const g = joint(parent, x, y, z);
  const w = 0.0215 * size;
  const white = put(g, sph(w, 20), eyeWhite, 0, 0, 0);
  white.scale.set(1, 1.06, 0.68);
  const irisMesh = put(g, sph(w * 0.6, 20), std(iris, { rough: 0.3, env: 1 }), 0, 0, w * 0.46);
  irisMesh.scale.set(1, 1, 0.6);
  const pupil = put(g, sph(w * 0.3, 16), std(0x17110e, { rough: 0.24 }), 0, 0, w * 0.62);
  pupil.scale.set(1, 1, 0.55);
  const glint = put(
    g,
    sph(w * 0.13, 10),
    std(0xffffff, { rough: 0.06, emissive: 0xffffff, emissiveIntensity: 0.6 }),
    w * 0.24,
    w * 0.28,
    w * 0.68,
  );
  glint.scale.set(1, 1, 0.6);
  glint.castShadow = false;
  // upper lid: a skin dome tipped forward, cropping the eye into an almond
  const lid = new THREE.Mesh(
    new THREE.SphereGeometry(w * 1.05, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.38),
    skin,
  );
  lid.position.set(0, w * 0.075, 0);
  lid.rotation.x = -0.08;
  lid.scale.set(1.0, 1.04, 0.94);
  g.add(lid);
  // the lower lid is a shallow crescent; it catches the key light
  const lower = new THREE.Mesh(
    new THREE.SphereGeometry(w * 1.04, 22, 12, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.36),
    skin,
  );
  lower.scale.set(1.0, 1.0, 0.92);
  g.add(lower);
  const line = put(g, tor(w * 1.0, w * 0.07, Math.PI * 0.86, 18), lash, 0, w * 0.03, w * 0.02);
  line.rotation.z = Math.PI * 1.06;
  line.rotation.x = 0.22;
  line.castShadow = false;
  return g;
}

/** A hand: a rounded palm, a slab of fingers and a thumb that sits forward. */
function hand(parent: THREE.Object3D, sx: number, mat: THREE.Material) {
  const g = joint(parent);
  const palm = put(g, rbox(0.064, 0.078, 0.04, 0.019), mat, 0, -0.036, 0.004);
  palm.rotation.x = 0.05;
  const fingers = put(g, rbox(0.06, 0.054, 0.034, 0.015), mat, 0, -0.082, 0.01);
  fingers.rotation.x = 0.14;
  const thumb = put(g, cap(0.013, 0.036, 14), mat, sx * 0.031, -0.052, 0.012);
  thumb.rotation.z = -sx * 0.55;
  thumb.rotation.x = 0.2;
  return g;
}

/** A shoe: a soft upper, a darker sole and a rounded toe. */
function shoe(parent: THREE.Object3D, upper: THREE.Material, sole: THREE.Material, sx: number) {
  const g = joint(parent, 0, 0, 0.03);
  const body_ = put(g, rbox(0.104, 0.072, 0.225, 0.034), upper, 0, 0.044, 0.028);
  body_.rotation.y = sx * 0.04;
  put(g, rbox(0.11, 0.028, 0.238, 0.013), sole, 0, 0.012, 0.028);
  const toe = put(g, sph(0.05, 20), upper, 0, 0.042, 0.135);
  toe.scale.set(1.02, 0.82, 0.85);
  return g;
}

export function makeHuman(specIn: Partial<HumanSpec> & { name: string; metres: number }): Figure {
  const spec: HumanSpec = { ...defaultHuman, ...specIn };
  const root = new THREE.Group();
  const body = joint(root);
  const build = spec.build;

  const shirtMat = std(spec.shirt, { rough: 0.9, env: 0.4 });
  const shirtDeep = std(tint(spec.shirt, -0.07).getHex(), { rough: 0.9, env: 0.4 });
  const pantsMat = std(spec.pants, { rough: 0.92, env: 0.3 });
  const pantsDeep = std(tint(spec.pants, -0.07).getHex(), { rough: 0.92, env: 0.3 });
  const shoeMat = std(spec.shoes, { rough: 0.55, env: 0.8 });
  const soleMat = std(tint(spec.shoes, -0.1).getHex(), { rough: 0.8, env: 0.4 });
  const skin = skinMat(spec.skin);
  const skinDeep = std(tint(spec.skin, -0.07).getHex(), { rough: 0.74, env: 0.5 });
  const cream = std(C.cream, { rough: 0.92, env: 0.35 });

  const hipY = 0.885;
  const kneeY = 0.475;
  const shoulderY = 1.315;
  const headY = 1.545;

  /* ---------------------------------------------------------------- legs */

  const legs: THREE.Group[] = [];
  const knees: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const hip = joint(body, sx * 0.09 * build, hipY, 0);
    const thigh = put(hip, limb(0.088, 0.063, 0.41), pantsMat, 0, -0.41, 0);
    thigh.scale.z = 0.94;
    const knee = joint(hip, 0, -(hipY - kneeY), 0);
    const calf = put(knee, limb(0.059, 0.042, 0.385), pantsMat, 0, -0.385, 0);
    calf.scale.z = 0.94;
    // trouser cuff, so the leg ends in fabric rather than a taper
    const cuff = put(knee, cyl(0.047, 0.05, 0.03, 20), pantsDeep, 0, -0.374, 0);
    cuff.castShadow = false;
    const foot = shoe(knee, shoeMat, soleMat, sx);
    foot.position.y = -0.385;
    legs.push(hip);
    knees.push(knee);
  }

  /* --------------------------------------------------------------- torso */

  // hips: a soft lathed trouser shape, so the shirt hem falls over a body and
  // not over a box
  const pelvis = put(
    body,
    profile([
      [0.03, 0.775],
      [0.108, 0.792],
      [0.143, 0.832],
      [0.15, 0.885],
      [0.139, 0.945],
      [0.118, 0.975],
    ]),
    pantsMat,
    0,
    0,
    0,
  );
  pelvis.scale.set(build, 1, 0.9);

  const torso = put(
    body,
    profile([
      [0.02, 0.93],
      [0.128, 0.942],
      [0.139, 0.982],
      [0.127, 1.035],
      [0.137, 1.1],
      [0.151, 1.17],
      [0.162, 1.24],
      [0.168, 1.3],
      [0.162, 1.337],
      [0.139, 1.36],
      [0.098, 1.378],
      [0.056, 1.39],
    ]),
    shirtMat,
    0,
    0,
    0,
  );
  torso.scale.set(build, 1, 0.7);
  // shirt hem: a soft band where the top meets the trousers
  const hem = put(body, tor(0.134, 0.015, Math.PI * 2, 26), shirtDeep, 0, 0.958, 0);
  hem.rotation.x = Math.PI / 2;
  hem.scale.set(build * 1.02, 0.7, 1);

  // neckline: a real collar with a V of shirt under it
  put(body, limb(0.056, 0.05, 0.072, 18, 0.04), skin, 0, 1.348, 0).scale.z = 0.9;
  const collar = put(body, tor(0.066, 0.013, Math.PI * 2, 22), shirtDeep, 0, 1.372, 0.002);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(build * 1.06, 0.86, 1);
  if (spec.innerShirt !== undefined) {
    const v = put(
      body,
      rbox(0.068, 0.072, 0.024, 0.012),
      std(spec.innerShirt, { rough: 0.9 }),
      0,
      1.318,
      0.096,
    );
    v.rotation.x = -0.14;
  }

  /* cardigan: an open front, buttons down the placket, ribbed cuffs */
  if (spec.innerShirt !== undefined) {
    for (const sx of [-1, 1]) {
      const seam = put(body, rbox(0.013, 0.38, 0.018, 0.006), shirtDeep, sx * 0.026 * build, 1.14, 0.104);
      seam.rotation.x = -0.02;
      seam.castShadow = false;
    }
    for (let i = 0; i < 3; i++) {
      const btn = put(body, sph(0.0095, 14), cream, 0, 1.238 - i * 0.06, 0.112);
      btn.scale.z = 0.55;
      btn.castShadow = false;
    }
  }

  /* apron, for the one guarding the cake */
  if (spec.apron) {
    const apron = put(body, rbox(0.315 * build, 0.52, 0.038, 0.05), cream, 0, 1.0, 0.132);
    apron.rotation.x = -0.02;
    const bib = put(body, rbox(0.2, 0.17, 0.03, 0.03), cream, 0, 1.28, 0.116);
    bib.rotation.x = -0.08;
    for (const sx of [-1, 1]) {
      const strap = put(body, limb(0.014, 0.016, 0.19, 12, 0), cream, sx * 0.075, 1.2, 0.125);
      strap.rotation.x = -0.28;
      strap.rotation.z = sx * 0.22;
    }
    const tie = put(body, tor(0.15 * build, 0.016, Math.PI * 2), cream, 0, 1.24, 0.012);
    tie.rotation.x = Math.PI / 2;
    tie.scale.set(1.07, 0.72, 1);
    const pocket = put(body, rbox(0.15, 0.11, 0.022, 0.02), std(0xe9dcc2, { rough: 0.95 }), 0, 0.9, 0.155);
    pocket.rotation.x = -0.05;
    // a smudge of flour, from the story
    const flour = put(body, sph(0.05, 18), std(0xfdf8ee, { rough: 1 }), 0.07, 1.06, 0.153);
    flour.scale.set(1.2, 0.75, 0.1);
    flour.castShadow = false;
  }

  /* ---------------------------------------------------------------- arms */

  const sleeveMat = spec.sleeve === "long" ? shirtMat : skin;
  const arms: THREE.Group[] = [];
  const forearms: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const shoulder = joint(body, sx * 0.164 * build, shoulderY, 0);
    shoulder.rotation.z = sx * 0.045;
    // the sleeve starts inside the shoulder line, so arm and torso are one form
    const upper = put(shoulder, limb(0.049, 0.042, 0.285, 22, 0.05), sleeveMat, 0, -0.285, 0);
    upper.scale.z = 0.95;
    const elbow = joint(shoulder, 0, -0.285, 0);
    const fore = put(
      elbow,
      limb(0.04, 0.031, 0.255, 22, 0.04),
      spec.sleeve === "long" ? shirtMat : skin,
      0,
      -0.255,
      0,
    );
    fore.scale.z = 0.95;
    if (spec.sleeve === "long") {
      const cuff = put(elbow, tor(0.032, 0.008, Math.PI * 2, 18), shirtDeep, 0, -0.246, 0);
      cuff.rotation.x = Math.PI / 2;
      cuff.castShadow = false;
    }
    const h = hand(elbow, sx, skin);
    h.position.set(0, -0.255, 0);
    arms.push(shoulder);
    forearms.push(elbow);
  }

  /* ---------------------------------------------------------------- head */

  const head = joint(body, 0, headY + 0.006, 0);

  // one ovoid skull, with the jaw tucked into the lower third
  const skull = put(head, sph(0.105, 36), skin, 0, 0.01, -0.002);
  skull.scale.set(1.0, 1.12, 1.02);
  const jaw = put(head, sph(0.09, 30), skin, 0, -0.044, 0.014);
  jaw.scale.set(0.93, 0.8, 0.96);
  // cheekbones, kept inside the face so they shade it rather than bump it
  for (const sx of [-1, 1]) {
    put(head, sph(0.024, 20), skin, sx * 0.048, -0.028, 0.04).scale.set(1.0, 0.82, 0.6);
  }

  for (const sx of [-1, 1]) {
    const ear = put(head, sph(0.026, 20), skin, sx * 0.1, -0.004, -0.008);
    ear.scale.set(0.4, 1.0, 0.78);
    const inner = put(head, sph(0.016, 16), skinDeep, sx * 0.104, -0.004, -0.002);
    inner.scale.set(0.3, 0.62, 0.62);
  }

  const eyes = [
    eye(head, 0.042, 0.004, 0.086, spec.eyes ?? 0x5b7a52, skin, 1.02),
    eye(head, -0.042, 0.004, 0.086, spec.eyes ?? 0x5b7a52, skin, 1.02),
  ];
  for (const e of eyes) e.userData.dynamic = true; // they blink, so they stay unbatched
  // brows sit below the hairline and proud of the fringe, a good deal darker
  // than the hair, so a blonde still reads as having brows
  const browMat = std(tint(spec.hair, -0.32).getHex(), { rough: 0.92 });
  for (const sx of [-1, 1]) {
    const brow = put(head, rbox(0.04, 0.0075, 0.011, 0.0035), browMat, sx * 0.042, 0.029, 0.0985);
    brow.rotation.z = sx * 0.12;
    brow.rotation.x = 0.2;
  }

  // nose: a narrow ridge and one small tip, so it shades the face instead of
  // sitting on it as a stack of beads
  const nose = put(head, limb(0.008, 0.012, 0.05, 16, 0.08), skin, 0, -0.054, 0.0935);
  nose.rotation.x = -0.05;
  put(head, sph(0.0105, 18), skin, 0, -0.032, 0.1).scale.set(1.05, 0.92, 1.0);
  for (const sx of [-1, 1]) {
    const n = put(head, sph(0.0022, 10), std(0x8a5b4c, { rough: 0.9 }), sx * 0.0068, -0.0365, 0.0985);
    n.castShadow = false;
  }

  // mouth: one soft lip mass with a line through it, not two stacked bars
  const lipMat = std(tint(spec.skin, -0.2).getHex(), { rough: 0.7, env: 0.6 });
  put(head, sph(0.019, 20), lipMat, 0, -0.06, 0.0905).scale.set(1.42, 0.34, 0.55);
  put(head, sph(0.0165, 18), lipMat, 0, -0.0645, 0.0905).scale.set(1.36, 0.26, 0.55);
  const mouthLine = new THREE.Mesh(tor(0.0115, 0.0021, Math.PI * 0.5, 16), std(0x8a4a44, { rough: 0.7 }));
  mouthLine.position.set(0, -0.0596, 0.0934);
  mouthLine.rotation.z = Math.PI + Math.PI * 0.19;
  mouthLine.rotation.x = 0.25;
  head.add(mouthLine);

  if (spec.beard) {
    const beard = put(head, sph(0.084, 26), std(spec.hair, { rough: 1 }), 0, -0.062, 0.024);
    beard.scale.set(0.96, 0.78, 0.9);
    const stache = put(head, rbox(0.056, 0.02, 0.028, 0.01), std(spec.hair, { rough: 1 }), 0, -0.052, 0.087);
    stache.rotation.x = 0.16;
    for (const sx of [-1, 1]) {
      put(head, rbox(0.02, 0.062, 0.048, 0.01), std(spec.hair, { rough: 1 }), sx * 0.083, -0.032, 0.03);
    }
  }

  /* ----------------------------------------------------------------- hair */

  const hairMat = std(spec.hair, { rough: 0.88, env: 0.5 });
  const hairDeep = std(tint(spec.hair, -0.07).getHex(), { rough: 0.9, env: 0.45 });
  if (spec.hairStyle === "bob") {
    // The hair cap stops above the eyebrows; the fringe sweeps across the
    // forehead and the curtains hang outside the cheeks. Nothing crosses the
    // face itself.
    const crown = put(
      head,
      new THREE.SphereGeometry(0.112, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.44),
      hairMat,
      0,
      0.012,
      -0.006,
    );
    crown.scale.set(1.05, 1.08, 1.06);
    // the back half is a solid shell, so no scalp shows through
    const shell = put(
      head,
      new THREE.SphereGeometry(0.113, 34, 24, Math.PI, Math.PI, 0, Math.PI * 0.96),
      hairMat,
      0,
      0.004,
      -0.008,
    );
    shell.scale.set(1.04, 1.06, 1.04);
    const back = put(head, sph(0.1, 28), hairMat, 0, -0.03, -0.05);
    back.scale.set(1.02, 1.04, 0.88);
    const nape = put(head, sph(0.086, 26), hairMat, 0, -0.092, -0.03);
    nape.scale.set(1.0, 0.6, 0.78);
    // curtains: thin, outside the face, ending at the jaw
    for (const sx of [-1, 1]) {
      const side = put(head, limb(0.024, 0.032, 0.145, 22, 0.05), hairMat, sx * 0.101, -0.145, -0.008);
      side.rotation.z = sx * 0.04;
      side.rotation.x = -0.02;
      side.scale.z = 0.9;
    }
    // fringe: one sweep across the forehead, thickening to one side
    // the fringe has to sit proud of the crown rim, or the hairline reads as a
    // hard band across the forehead
    const f1 = put(head, rbox(0.132, 0.058, 0.052, 0.026), hairMat, -0.01, 0.052, 0.088);
    f1.rotation.z = -0.09;
    f1.rotation.x = 0.42;
    const f2 = put(head, rbox(0.076, 0.062, 0.05, 0.024), hairMat, 0.056, 0.05, 0.076);
    f2.rotation.z = 0.5;
    f2.rotation.x = 0.3;
    const f3 = put(head, rbox(0.062, 0.058, 0.048, 0.022), hairDeep, -0.062, 0.046, 0.078);
    f3.rotation.z = -0.5;
    f3.rotation.x = 0.3;
  } else {
    const crown = put(
      head,
      new THREE.SphereGeometry(0.109, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.42),
      hairMat,
      0,
      0.012,
      -0.008,
    );
    crown.scale.set(1.04, 1.06, 1.04);
    const shell = put(
      head,
      new THREE.SphereGeometry(0.111, 34, 24, Math.PI, Math.PI, 0, Math.PI * 0.94),
      hairMat,
      0,
      0.004,
      -0.008,
    );
    shell.scale.set(1.04, 1.05, 1.04);
    const back = put(head, sph(0.096, 26), hairMat, 0, -0.028, -0.044);
    back.scale.set(1.0, 0.95, 0.86);
    // a swept quiff, standing up off the hairline
    const quiff = put(head, sph(0.05, 22), hairMat, 0.004, 0.088, 0.036);
    quiff.scale.set(1.4, 0.9, 1.2);
    quiff.rotation.z = 0.14;
    for (const sx of [-1, 1]) {
      const temple = put(head, rbox(0.02, 0.05, 0.045, 0.01), hairMat, sx * 0.097, 0.006, 0.004);
      temple.rotation.z = sx * 0.05;
      put(head, rbox(0.026, 0.022, 0.034, 0.01), hairDeep, sx * 0.072, 0.052, 0.055);
    }
  }

  /* ------------------------------------------------------------ animation */

  let phase = 0;
  let blinkIn = 2 + Math.random() * 2.5;
  let blink = 0;

  const metres = fitHeight(root, spec.metres);

  const skinned = batchRigid(root);

  return {
    root,
    name: spec.name,
    species: "human",
    metres,
    attach(parent: THREE.Object3D) {
      parent.add(root);
      for (const m of skinned) parent.add(m);
    },
    setFound() {
      /* people are never "found" */
    },
    update(dt: number, m: Motion) {
      const sp = Math.max(0, Math.min(1, m.speed));
      const walk = m.moving ? Math.max(0.22, sp) : 0;
      phase += dt * (6.2 + walk * 4.6) * walk;
      const sw = Math.sin(phase);
      const amp = 0.6 * walk;

      legs[0].rotation.x = sw * amp;
      legs[1].rotation.x = -sw * amp;
      knees[0].rotation.x = Math.max(0, -sw) * 0.85 * walk;
      knees[1].rotation.x = Math.max(0, sw) * 0.85 * walk;
      arms[0].rotation.x = -sw * amp * 0.72;
      arms[1].rotation.x = sw * amp * 0.72;
      forearms[0].rotation.x = 0.08 + Math.max(0, sw) * 0.32 * walk;
      forearms[1].rotation.x = 0.08 + Math.max(0, -sw) * 0.32 * walk;

      const breathe = Math.sin(m.t * 1.7) * 0.5 + 0.5;
      torso.scale.y = 1 + breathe * 0.012;
      torso.position.y = breathe * 0.004;
      head.position.y = headY + Math.abs(sw) * 0.012 * walk + breathe * 0.003;
      head.rotation.z = Math.sin(phase) * 0.02 * walk;
      body.position.y = Math.abs(Math.sin(phase)) * 0.016 * walk;
      head.rotation.y = Math.sin(m.t * 0.6) * 0.06 * (1 - walk);

      blinkIn -= dt;
      if (blinkIn <= 0) {
        blink = 0.11;
        blinkIn = 2.4 + Math.random() * 3.2;
      }
      blink = Math.max(0, blink - dt);
      const open = blink > 0 ? 0.12 : 1;
      for (const e of eyes) e.scale.y = open;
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

  /* ---------------------------------------------------------------- coat */

  // A tabby is stripes over a body, not a handful of patches on the spine:
  // bands wrap the ribs, a dark line runs the spine, and the chest/paws are pale.
  if (spec.pattern === "tabby") {
    // The trunk is an ellipsoid, so a stripe has to shrink as it moves toward
    // the ends or it stands out of the coat like a hoop.
    for (const z of [-0.115, -0.04, 0.035, 0.11]) {
      const f = Math.sqrt(Math.max(0.06, 1 - Math.pow(z / 0.171, 2)));
      const ring = put(body, sph(0.1148, 26), dark, 0, 0.002, z);
      ring.scale.set(0.952 * f, 0.936 * f, 0.055);
      ring.castShadow = false;
    }
    const dorsal = put(body, sph(0.1, 24), dark, 0, 0.078, -0.015);
    dorsal.scale.set(0.3, 0.24, 1.55);
    dorsal.castShadow = false;
    const chestPatch = put(body, sph(0.062, 20), light, 0, -0.052, 0.145);
    chestPatch.scale.set(0.85, 0.5, 0.45);
    chestPatch.castShadow = false;
  }
  // A tuxedo is black with a white shirt front, chin, belly and socks.
  if (tuxedo) {
    const bib = put(body, sph(0.078), light, 0, 0.006, 0.148);
    bib.scale.set(0.78, 1.05, 0.45);
    bib.castShadow = false;
    const belly = put(body, sph(0.082), light, 0, -0.072, 0.02);
    belly.scale.set(0.72, 0.34, 1.35);
    belly.castShadow = false;
  }
  // A seal point is a pale body with dark points, and a cream chest.
  if (point) {
    const chestPatch = put(body, sph(0.07, 20), light, 0, -0.04, 0.142);
    chestPatch.scale.set(0.88, 0.62, 0.5);
    chestPatch.castShadow = false;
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
    // the mask has to sit on the face, not inside the skull, or a seal point
    // reads as a plain white cat
    const mask = put(head, sph(0.082), dark, 0, -0.006, 0.05);
    mask.scale.set(0.98, 0.82, 0.72);
    mask.castShadow = false;
    const brow = put(head, sph(0.05), dark, 0, 0.052, 0.062);
    brow.scale.set(1.2, 0.5, 0.7);
    brow.castShadow = false;
  }
  if (persian) {
    skull.scale.set(1.1, 0.96, 0.92);
    const flat = put(head, sph(0.06), light, 0, -0.02, 0.062);
    flat.scale.set(1.2, 0.85, 0.62);
    for (const sx of [-1, 1]) {
      const grump = put(head, rbox(0.042, 0.01, 0.012, 0.004), fur(spec.dark), sx * 0.03, 0.052, 0.082);
      grump.rotation.z = -sx * 0.3;
      grump.castShadow = false;
    }
    // long fur under the chin, so the ruff reads as a mane
    const mane = put(head, sph(0.07, 22), light, 0, -0.05, 0.03);
    mane.scale.set(1.15, 0.72, 0.95);
    mane.castShadow = false;
  }
  // forehead and cheek striping: the "M" a tabby is known by
  if (spec.pattern === "tabby") {
    for (const [dx, tilt] of [[-0.024, 0.34], [0, 0], [0.024, -0.34]] as const) {
      const mark = put(head, rbox(0.011, 0.042, 0.012, 0.004), dark, dx, 0.062, 0.042);
      mark.rotation.z = tilt;
      mark.rotation.x = 0.5;
      mark.castShadow = false;
    }
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const cheek = put(head, rbox(0.03, 0.008, 0.01, 0.003), dark, sx * 0.062, -0.008 - i * 0.017, 0.05);
        cheek.rotation.z = sx * 0.2;
        cheek.castShadow = false;
      }
    }
  }
  // tuxedo: a white chin and a narrow blaze up the nose bridge
  if (tuxedo) {
    put(head, sph(0.032, 20), light, 0, -0.046, 0.072).scale.set(1.2, 0.55, 0.7);
    const blaze = put(head, rbox(0.016, 0.05, 0.01, 0.004), light, 0, 0.016, 0.088);
    blaze.rotation.x = 0.3;
    blaze.castShadow = false;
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
    if (spec.pattern === "tabby") {
      for (let i = 0; i < 2; i++) {
        const cuff = new THREE.Mesh(tor(0.0295, 0.0055, Math.PI * 2, 14), dark);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = -0.055 - i * 0.032;
        cuff.castShadow = false;
        hip.add(cuff);
      }
    }
    const pawColour = point ? dark : tuxedo ? light : base;
    const paw = put(hip, sph(0.036), pawColour, 0, -0.145, 0.02);
    paw.scale.set(1, 0.68, 1.35);
    if (tuxedo) {
      const sock = new THREE.Mesh(tor(0.0305, 0.007, Math.PI * 2, 14), light);
      sock.rotation.x = Math.PI / 2;
      sock.position.y = -0.113;
      sock.castShadow = false;
      hip.add(sock);
    }
    legs.push(hip);
  }

  /* tail */
  const tailRoot = joint(pivot, 0, 0.34, -0.18);
  tailRoot.rotation.x = 1.15;
  const tailJoints: THREE.Group[] = [];
  let parent: THREE.Object3D = tailRoot;
  for (let i = 0; i < 4; i++) {
    const seg = joint(parent, 0, 0, i === 0 ? 0 : -0.075);
    const r = 0.025 - i * 0.0022;
    const mesh = put(seg, cap(persian ? r + 0.008 : r, 0.07, 14), point ? dark : base, 0, 0, -0.038);
    mesh.rotation.x = Math.PI / 2;
    if (spec.pattern === "tabby" && (i === 1 || i === 2)) {
      const band = new THREE.Mesh(tor(r + 0.0006, 0.004, Math.PI * 2, 16), dark);
      band.rotation.x = Math.PI / 2;
      band.position.z = -0.038;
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
  collar.userData.dynamic = true; // shown and hidden, never batched
  body.add(collar);

  let gait = Math.random() * 6;
  let sitNow = 0;
  const metres = fitHeight(root, spec.metres);

  const skinned = batchRigid(root);

  return {
    root,
    name: spec.name,
    species: "cat",
    metres,
    attach(parent: THREE.Object3D) {
      parent.add(root);
      for (const m of skinned) parent.add(m);
    },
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
  /** Plumage over the barrel. */
  body: number;
  /** Folded wing. */
  saddle: number;
  /** Tail feathers. */
  tail: number;
  /** The neck cape — the layered collar that makes a hen a hen. */
  hackle: number;
  /** Trailing primaries, hanging off the back of the wing. */
  primary: number;
  /** Breast and belly. */
  breast: number;
  variant: HenVariant;
  metres: number;
}

export const HEN_SPECS: Record<string, HenSpec> = {
  henrietta: { name: "Henrietta", body: 0xf3efe6, saddle: 0x3a3330, tail: 0x2f2a27, hackle: 0x35302c, primary: 0x6f6961, breast: 0xfbf8f1, variant: "black-white", metres: 0.42 },
  nugget: { name: "Nugget", body: 0xe8c477, saddle: 0xd0a052, tail: 0xbc8e40, hackle: 0xf2d9a2, primary: 0xb08642, breast: 0xf4dfaa, variant: "golden", metres: 0.4 },
  biscuit: { name: "Biscuit", body: 0x4a423d, saddle: 0x39312d, tail: 0x2c2824, hackle: 0x5b534c, primary: 0x272320, breast: 0x35302b, variant: "black", metres: 0.41 },
  pip: { name: "Pip", body: 0x413a36, saddle: 0x332c28, tail: 0x282422, hackle: 0x535048, primary: 0x242120, breast: 0x322d29, variant: "black", metres: 0.37 },
  dumpling: { name: "Dumpling", body: 0x3d3632, saddle: 0x302a26, tail: 0x262221, hackle: 0x4f4a43, primary: 0x221f1d, breast: 0x2e2925, variant: "black", metres: 0.42 },
  maple: { name: "Maple", body: 0xeccb83, saddle: 0xd6a95c, tail: 0xc39748, hackle: 0xf6e0b5, primary: 0xba9049, breast: 0xf7e4bd, variant: "golden", metres: 0.4 },
  cheddar: { name: "Cheddar", body: 0xb49a9e, saddle: 0x9c8186, tail: 0x8b7075, hackle: 0xc9b5b8, primary: 0x866c71, breast: 0xcfbdbf, variant: "lavender", metres: 0.4 },
  waffles: { name: "Waffles", body: 0xae9498, saddle: 0x967b80, tail: 0x866b70, hackle: 0xc2adb0, primary: 0x81666b, breast: 0xc8b5b7, variant: "lavender", metres: 0.4 },
  rambo: { name: "Rambo", body: 0x8c3f2f, saddle: 0x76342a, tail: 0x24282a, hackle: 0xd58a3f, primary: 0x1f2325, breast: 0x9c4a35, variant: "rooster", metres: 0.5 },
};

/**
 * The barrel: tail root at -Y, breast at +Y. Lathed and laid flat, so the flank
 * is one continuous egg instead of the two spheres it used to be.
 */
const HEN_BODY: Array<[number, number]> = [
  [0.012, -0.2],
  [0.039, -0.192],
  [0.062, -0.17],
  [0.075, -0.128],
  [0.083, -0.064],
  [0.0845, 0.0],
  [0.081, 0.06],
  [0.071, 0.112],
  [0.053, 0.148],
  [0.026, 0.17],
];

/**
 * One feather blade along +Y: broad and round at the base, tapering to a
 * point. Every wing, tail and hackle feather is one of these, so the plumage is
 * built from the same unit and reads as feathers instead of spikes.
 */
const blade = (len: number, w: number, tip = 0.0035) => limb(tip, w, len, 12, 0.04);

/**
 * The folded wing's silhouette, seen flat: shoulder at +Y, trailing point at
 * -Y, deepest at the shoulder. Laid on the flank below with the broad face
 * outward, it gives the wing its mass; the feather blades along its edge give
 * it structure.
 */
const HEN_WING_PANEL: Array<[number, number]> = [
  [0.012, 0.058],
  [0.03, 0.038],
  [0.043, 0.008],
  [0.05, -0.03],
  [0.046, -0.066],
  [0.031, -0.098],
  [0.011, -0.118],
];

let wingPanelGeo: THREE.BufferGeometry | null = null;
function wingPanel(): THREE.BufferGeometry {
  if (!wingPanelGeo) {
    wingPanelGeo = profile(HEN_WING_PANEL, 26);
    // stand it on the flank: the profile's axis runs fore-aft, its radius
    // becomes the wing's height
    wingPanelGeo.rotateX(Math.PI / 2);
  }
  return wingPanelGeo;
}

const combCache = new Map<string, THREE.BufferGeometry>();

/**
 * A single comb: one scalloped crest plate standing on the crown. Building it
 * from separate spheres gave a row of red beads, which is what a comb is not.
 */
function combPlate(lobes: number, peak: number): THREE.BufferGeometry {
  const key = `${lobes}:${peak}`;
  const hit = combCache.get(key);
  if (hit) return hit;

  const back = -0.032;
  const front = 0.03;
  const base = -0.012;
  const step = (front - back) / lobes;
  const shape = new THREE.Shape();
  shape.moveTo(back, base);
  shape.lineTo(front, base + 0.004);
  // the top edge, drawn back to front: one upward arc per lobe, with a notch
  // where each pair meets
  for (let i = lobes - 1; i >= 0; i--) {
    const cx = back + step * (i + 0.5);
    const r = step / 2;
    const h = peak * (0.44 + 0.56 * Math.sin((Math.PI * (i + 0.5)) / lobes));
    shape.absarc(cx, base + h - r, r, 0, Math.PI, false);
  }
  shape.closePath();

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelSize: 0.0016,
    bevelThickness: 0.0015,
    bevelSegments: 2,
    curveSegments: 6,
  });
  // stand it up along the crown: the plate's thickness becomes the X axis
  g.rotateY(-Math.PI / 2);
  combCache.set(key, g);
  return g;
}

export function makeHen(spec: HenSpec): Figure {
  const bodyMat = fur(spec.body, 0.92);
  const wingMat = fur(spec.saddle, 0.9);
  // the coverts are a shade off the wing, not a different colour: a hen shows
  // her layered feathers in tone, and anything stronger reads as a cow patch
  const covertMat = fur(tint(spec.saddle, 0.05).getHex(), 0.9);
  const tailMat = fur(spec.tail, 0.92);
  const hackleMat = fur(spec.hackle, 0.88);
  const primaryMat = fur(spec.primary, 0.9);
  const breastMat = fur(spec.breast, 0.94);
  const combMat = std(C.comb, { rough: 0.55 });
  const beakMat = std(C.beak, { rough: 0.42 });
  const legMat = std(0xd9a751, { rough: 0.5 });
  const clawMat = std(0x6b5945, { rough: 0.45 });
  const earMat = std(0xf1e3d1, { rough: 0.7 });
  const eyeMat = std(0x241c16, { rough: 0.22, env: 1 });
  const glintMat = std(0xffffff, { rough: 0.15, env: 1 });

  const root = new THREE.Group();
  const pivot = joint(root);
  const rooster = spec.variant === "rooster";
  const build = rooster ? 1.12 : 1;

  // Half-width of the barrel at a point along its length. Every feather that
  // lies against the flank asks this first, so plumage sits on the surface
  // instead of sinking into it (a buried wing is invisible) or floating off it.
  const flankAt = (z: number) => {
    let r = HEN_BODY[0][0];
    for (let i = 1; i < HEN_BODY.length; i++) {
      const [r1, z1] = HEN_BODY[i];
      const [r0, z0] = HEN_BODY[i - 1];
      if (z >= z0 && z <= z1) {
        r = r0 + ((r1 - r0) * (z - z0)) / (z1 - z0);
        break;
      }
      if (z < z0) r = r0;
      if (z > z1) r = r1;
    }
    return r * 0.8;
  };

  /* legs — a feathered thigh under the plumage, a scaled shank, four toes */
  const legs: Array<{ hip: THREE.Group; shank: THREE.Group; foot: THREE.Group }> = [];
  for (const sx of [-1, 1]) {
    // set wide enough that the far leg clears the body's silhouette; legs tucked
    // under a wide barrel are invisible from the side, and then the walk is too
    const hip = joint(pivot, sx * 0.052 * build, 0.196 * build, 0.012);
    const thigh = put(hip, limb(0.019, 0.042, 0.07, 14, 0.06), bodyMat, 0, -0.07, 0);
    thigh.rotation.x = -0.08;
    const shank = joint(hip, 0, -0.074, 0.004);
    put(shank, limb(0.0098, 0.013, 0.098, 12, 0.02), legMat, 0, -0.098, 0);
    const foot = joint(shank, 0, -0.101, 0.002);
    // three toes forward and one behind, splayed, each tipped with a claw
    for (const [yaw, len] of [
      [-0.44, 0.048],
      [0, 0.055],
      [0.44, 0.046],
    ] as const) {
      const toe = joint(foot, 0, 0, 0);
      toe.rotation.y = yaw;
      const t = put(toe, limb(0.0055, 0.0085, len, 10, 0), legMat, 0, 0, 0);
      t.rotation.x = THREE.MathUtils.degToRad(86);
      t.scale.set(1, 1, 0.6);
      const claw = put(toe, cone(0.0045, 0.011, 8), clawMat, 0, 0.001, len + 0.003);
      claw.rotation.x = Math.PI / 2;
      claw.castShadow = false;
    }
    const back = joint(foot, 0, 0, 0);
    back.rotation.y = Math.PI + 0.1;
    const bt = put(back, limb(0.0048, 0.0075, 0.024, 8, 0), legMat, 0, 0, 0);
    bt.rotation.x = THREE.MathUtils.degToRad(86);
    bt.scale.set(1, 1, 0.68);
    legs.push({ hip, shank, foot });
  }

  /* the barrel */
  const body = joint(pivot, 0, 0.258 * build, 0);
  body.rotation.x = 0.12;
  const barrel = put(body, profile(HEN_BODY, 26), bodyMat, 0, 0, 0);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(0.8, 1, 1.03);

  // a paler breast plate, pressed onto the front of the ribs
  const breast = put(body, sph(0.078, 24), breastMat, 0, -0.026, 0.082);
  breast.scale.set(0.8, 0.9, 0.4);
  breast.castShadow = false;

  /*
   * folded wings: three layers of feather blades lying flat against the flank,
   * the way a folded wing actually sits. One smooth lens read as a dark sticker
   * painted on the ribs; blades give a scalloped trailing edge and tone.
   */
  const wings: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const wing = joint(body, 0, 0.014, 0.03);
    // the wing panel: mass, laid on the flank and swept in at the tail end so
    // it follows the body's taper
    const panel = put(wing, wingPanel(), wingMat, sx * (flankAt(0) + 0.004), 0.004, 0);
    panel.rotation.y = sx * 0.22;
    panel.scale.set(0.2, 1, 1);
    // the coverts: a lighter plate over the shoulder half, in steps
    const coverts = put(wing, wingPanel(), covertMat, sx * (flankAt(0) + 0.009), 0.012, 0.034);
    coverts.rotation.y = sx * 0.2;
    coverts.scale.set(0.14, 0.5, 0.46);
    coverts.castShadow = false;
    // primaries: blades trailing off the back edge, the feathers a hen shows
    // when she folds her wing
    for (let i = 0; i < 4; i++) {
      const t = i / 3 - 0.5;
      const p = put(wing, blade(0.058, 0.011), primaryMat, sx * (flankAt(-0.08) + 0.008), -0.006 + t * 0.022, -0.062);
      p.rotation.x = -Math.PI / 2 - 0.2 + Math.abs(t) * 0.22;
      p.rotation.y = sx * 0.18;
      p.scale.set(0.2, 1, 1);
      p.castShadow = false;
    }
    wings.push(wing);
  }

  /*
   * tail: a fan of broad feathers standing up off the rump. The blades overlap
   * laterally so the fan is one surface; the short covert row covers the join
   * where the tail leaves the back.
   */
  const tail = joint(body, 0, 0.08, -0.15);
  tail.rotation.x = -0.72;
  // A folded tail is a vertical fan: thin across the bird, broad fore-and-aft.
  // Flattened the other way it vanishes to a blade's edge when seen from the
  // side, which is most of the time.
  const fanLen = rooster ? 0.2 : 0.145;
  for (let i = 0; i < 6; i++) {
    const t = i / 5 - 0.5;
    const centre = 1 - Math.abs(t) * 0.46;
    const f = put(tail, blade(fanLen * (0.72 + centre * 0.28), rooster ? 0.021 : 0.017), i % 2 === 0 ? tailMat : covertMat, t * 0.013, 0, t * 0.006);
    f.scale.set(0.2, 1, 1);
    f.rotation.x = Math.abs(t) * 0.18;
    f.rotation.z = -t * 0.08;
    f.castShadow = Math.abs(t) < 0.3;
  }
  // the covert row across the base of the fan
  for (let i = 0; i < 4; i++) {
    const t = i / 3 - 0.5;
    const f = put(tail, blade(fanLen * 0.46, 0.016), covertMat, t * 0.013, -0.008, 0.016);
    f.scale.set(0.2, 1, 1);
    f.rotation.x = 0.22 + Math.abs(t) * 0.1;
    f.castShadow = false;
  }
  if (rooster) {
    // the sickles: long feathers arching back over the fan. As a chain of thin
    // segments they read as antennae, so they are blades in the tail plane.
    for (let i = 0; i < 5; i++) {
      const t = i / 4 - 0.5;
      const s = put(tail, blade(0.2 - Math.abs(t) * 0.05, 0.019), tailMat, t * 0.014, 0.012, 0.014);
      s.scale.set(0.18, 1, 1);
      s.rotation.x = -0.5 - Math.abs(t) * 0.12;
      s.rotation.z = -t * 0.05;
      s.castShadow = Math.abs(t) < 0.3;
    }
  }
  // the tuft of coverts where the tail leaves the back
  const tuft = put(body, sph(0.038, 20), covertMat, 0, 0.072, -0.126);
  tuft.scale.set(1.1, 0.62, 0.9);

  /*
   * neck and head. A hen's neck is long and held upright with the head thrust
   * forward on top, so there is a real column of neck between the shoulders and
   * the skull rather than a head bolted to the barrel.
   */
  const neck = joint(body, 0, 0.082, 0.058);
  neck.rotation.x = 0.26;
  put(neck, limb(0.028, 0.05, 0.108, 18, 0.05), bodyMat, 0, 0, 0);

  // the hackle: long pointed feathers hanging off the neck over the shoulders,
  // in two overlapping rows. Anything smoother than this reads as a collar.
  const cape = put(
    neck,
    profile(
      [
        [0.031, 0.084],
        [0.036, 0.062],
        [0.041, 0.04],
        [0.045, 0.02],
        [0.047, 0.006],
      ],
      20,
    ),
    hackleMat,
    0,
    0,
    0,
  );
  cape.castShadow = false;
  // a fringe of short tips around the cape's rim. Long blades here read as
  // quills stuck in the breast, so these only break the cone's edge.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = 0.043;
    const f = put(neck, blade(0.017, 0.014), hackleMat, Math.sin(a) * r, 0.012, Math.cos(a) * r);
    f.rotation.y = a;
    f.rotation.x = 2.94;
    f.scale.set(1, 1, 0.5);
    f.castShadow = false;
  }

  const head = joint(neck, 0, 0.108, 0.004);
  const headRest = head.position.clone();
  // the skull is modelled at a small scale and grown here, so the head can be
  // sized against the body in one number
  const skullGroup = joint(head);
  skullGroup.scale.setScalar(1.24);
  const skull = put(skullGroup, sph(0.041, 26), bodyMat, 0, 0.028, 0.008);
  skull.scale.set(0.86, 1.0, 1.06);
  const cheek = put(skullGroup, sph(0.033, 20), bodyMat, 0, 0.016, 0.021);
  cheek.scale.set(0.9, 0.7, 0.92);
  cheek.castShadow = false;

  const beak = put(skullGroup, cone(0.0155, 0.03, 16), beakMat, 0, 0.025, 0.05);
  beak.rotation.x = Math.PI / 2 + 0.08;
  beak.scale.set(1, 1, 0.75);
  const lowerBeak = put(skullGroup, cone(0.0105, 0.019, 14), beakMat, 0, 0.006, 0.046);
  lowerBeak.rotation.x = Math.PI / 2 + 0.2;
  lowerBeak.scale.set(1, 1, 0.5);

  // comb: one scalloped crest standing on the crown
  const comb = put(skullGroup, combPlate(rooster ? 6 : 5, rooster ? 0.042 : 0.028), combMat, 0, 0.062, -0.004);
  comb.rotation.x = -0.1;
  comb.scale.set(1, rooster ? 1.3 : 1, 1);

  // wattles: teardrops hanging from under the jaw, not balls on the cheek
  for (const sx of [-1, 1]) {
    const wattle = put(
      skullGroup,
      profile(
        [
          [0.0015, -0.044],
          [0.006, -0.038],
          [0.0105, -0.026],
          [0.0118, -0.01],
          [0.0085, 0.0],
          [0.0025, 0.004],
        ],
        16,
      ),
      combMat,
      sx * 0.0072,
      -0.004,
      0.03,
    );
    wattle.rotation.z = sx * 0.14;
    wattle.rotation.x = -0.14;
  }

  for (const sx of [-1, 1]) {
    // pale ear lobe behind the eye — hens advertise their egg colour here
    const ear = put(skullGroup, sph(0.0105, 16), earMat, sx * 0.033, 0.018, 0.012);
    ear.scale.set(0.24, 0.95, 1.15);
    ear.castShadow = false;
    const eye = put(skullGroup, sph(0.0094, 18), eyeMat, sx * 0.03, 0.038, 0.035);
    eye.scale.set(0.62, 1, 1);
    put(skullGroup, sph(0.003, 12), glintMat, sx * 0.032, 0.043, 0.0415).castShadow = false;
  }

  const collar = new THREE.Group();
  const band = new THREE.Mesh(tor(0.05, 0.0075, Math.PI * 2, 20), std(C.rust, { rough: 0.6 }));
  band.rotation.x = Math.PI / 2;
  collar.add(band);
  collar.position.set(0, 0.05, 0);
  collar.visible = false;
  collar.userData.dynamic = true; // shown and hidden, never batched
  neck.add(collar);

  let gait = Math.random() * 5;
  const seed = Math.random() * 6;
  const metres = fitHeight(root, spec.metres);
  const restY = body.position.y;

  const skinned = batchRigid(root);

  return {
    root,
    name: spec.name,
    species: "hen",
    metres,
    attach(parent: THREE.Object3D) {
      parent.add(root);
      for (const m of skinned) parent.add(m);
    },
    setFound(on: boolean) {
      collar.visible = on;
    },
    update(dt: number, m: Motion) {
      const sp = Math.max(0, Math.min(1, m.speed));
      const walking = sp > 0.03;
      gait += dt * (2.6 + sp * 10) * (walking ? 1 : 0);
      const sw = Math.sin(gait);
      const bob = Math.abs(Math.sin(gait));

      /*
       * The walk. A hen plants a foot well forward, holds it while the body
       * passes over it, then snatches it up with a sharp hock bend and swings it
       * through. Both feet are never off the ground, and the body rocks twice
       * per stride, which is what gives a chicken its waddle.
       */
      for (const [i, leg] of legs.entries()) {
        const ph = gait + (i === 0 ? 0 : Math.PI);
        const swing = Math.cos(ph); // +1 foot forward, -1 foot trailing
        const lift = Math.max(0, -Math.sin(ph)); // the swing half of the stride
        const plant = Math.max(0, Math.sin(ph));
        leg.hip.rotation.x = -swing * 0.5 * sp;
        leg.shank.rotation.x = (-0.85 * lift + 0.14) * sp;
        leg.foot.rotation.x = (lift * 0.5 - plant * 0.16) * sp;
      }

      // the barrel rides up over each stance foot and rolls side to side
      body.position.y = restY + bob * 0.011 * sp;
      body.rotation.z = sw * 0.085 * sp;
      body.rotation.x = 0.12 + 0.07 * sp;
      body.rotation.y = -sw * 0.045 * sp;

      /*
       * The head carriage: it is held still against the body bob and then
       * thrusts forward on each step. This is the motion that says "chicken"
       * more than any other, so it gets both the neck angle and the head's
       * position along the neck.
       */
      const thrust = Math.cos(gait * 2 + 0.5);
      neck.rotation.x = 0.26 - thrust * 0.1 * sp;
      neck.rotation.y = Math.sin(m.t * 0.8 + seed) * 0.22 * (1 - sp);
      head.position.z = headRest.z + thrust * 0.011 * sp;
      head.position.y = headRest.y - bob * 0.006 * sp;
      head.rotation.x = thrust * 0.16 * sp;
      head.rotation.z = -sw * 0.05 * sp;
      head.rotation.y = Math.sin(m.t * 0.55 + seed * 2) * 0.32 * (1 - sp);

      // the wings lift a touch when she hurries and settle flat when she stops
      for (const [i, wing] of wings.entries()) {
        const sx = i === 0 ? -1 : 1;
        wing.rotation.z = -sx * (0.1 + sp * 0.12) + Math.sin(m.t * 1.4 + i) * 0.014 * (1 - sp);
        wing.rotation.x = sp * 0.1 - Math.abs(sw) * 0.04 * sp;
      }
      tail.rotation.x = -1.0 + sp * 0.12;
      tail.rotation.z = sw * 0.07 * sp;
      tail.rotation.y = Math.sin(m.t * 0.9 + seed) * 0.07 * (1 - sp);

      if (sp < 0.05) {
        // pecking: the whole neck drops, the head snaps down, and it comes back
        // up a beat later — a slow neck dip is the tell that says "not a bird"
        const p = Math.max(0, Math.sin(m.t * 0.55 + seed) - 0.74) / 0.26;
        const peck = p * p * (3 - 2 * p);
        neck.rotation.x += peck * 1.45;
        head.rotation.x += peck * 0.5 - peck * peck * 0.3;
        body.position.y -= peck * 0.045;
        body.rotation.x += peck * 0.14;
        // a scratch and a look-around between pecks
        const look = Math.max(0, Math.sin(m.t * 0.33 + seed * 3) - 0.9) / 0.1;
        head.rotation.y += look * 0.5 * (1 - peck);
        head.rotation.z += look * 0.16 * (1 - peck);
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

  // One lathed torso from tail root to neck: a level back, a deep chest and a
  // tucked waist. Four overlapping spheres made a row of bubbles; this is a
  // single surface, so the topline reads as one animal.
  // profile runs from the tail root to the neck; the torso is lathed from it
  const DOG_PROFILE: Array<[number, number]> = [
    [0.045, -0.315],
    [0.086, -0.305],
    [0.116, -0.27],
    [0.125, -0.19],
    [0.113, -0.1],
    [0.134, 0.0],
    [0.148, 0.09],
    [0.139, 0.17],
    [0.111, 0.225],
    [0.062, 0.248],
  ];
  const torso = put(body, profile(DOG_PROFILE), base, 0, 0, 0);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(0.92, 1, 1.0);
  const radiusAt = (z: number) => {
    for (let i = 1; i < DOG_PROFILE.length; i++) {
      const [r0, y0] = DOG_PROFILE[i - 1];
      const [r1, y1] = DOG_PROFILE[i];
      if (z <= y1) {
        const t = Math.min(1, Math.max(0, (z - y0) / (y1 - y0)));
        return r0 + (r1 - r0) * t;
      }
    }
    return DOG_PROFILE[DOG_PROFILE.length - 1][0];
  };

  // brindle: brush strokes on the flanks, following the ribs. Passed around the
  // whole barrel they read as hoops, so they stay on the sides where a coat
  // actually shows them.
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = -0.19 + i * 0.055 + (i % 3) * 0.012;
      const r = radiusAt(z);
      const stroke = put(body, sph(0.05, 18), dark, sx * r * 0.92, 0.008 + (i % 2) * 0.02, z);
      stroke.scale.set(0.16, 0.62 + (i % 3) * 0.16, 0.16 + (i % 4) * 0.02);
      stroke.rotation.z = sx * (0.1 + (i % 4) * 0.18);
      stroke.rotation.y = sx * (0.1 + (i % 2) * 0.2);
      stroke.castShadow = false;
    }
  }
  // pale chest bib, standing on the front of the ribs so it reads at a glance
  const bib = put(body, rbox(0.115, 0.17, 0.022, 0.04), light, 0, -0.035, 0.212);
  bib.rotation.x = -0.3;
  bib.castShadow = false;

  // neck: one tapered column out of the shoulders, not a ball on the withers
  const neck = joint(body, 0, 0.03, 0.185);
  neck.rotation.x = 0.62;
  put(neck, limb(0.068, 0.092, 0.21, 22, 0.05), base, 0, 0, 0);
  // a wide, flat ruff at the base blends the neck into the shoulders, so the
  // topline has no step in it
  const ruff = put(body, sph(0.09, 24), light, 0, 0.045, 0.185);
  ruff.scale.set(1.0, 0.55, 0.6);
  ruff.castShadow = false;

  const head = joint(body, 0, 0.18, 0.33);
  const skull = put(head, sph(0.09, 30), base, 0, 0.004, -0.004);
  skull.scale.set(0.98, 1.02, 1.06);
  // a stop between the forehead and the muzzle, the way a dog's face breaks
  const stop = put(head, sph(0.056, 24), base, 0, 0.028, 0.048);
  stop.scale.set(1.0, 0.78, 0.8);
  stop.castShadow = false;
  const muzzle = put(head, cap(0.045, 0.055, 18), base, 0, -0.028, 0.088);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.scale.set(1.0, 1.0, 0.9);
  const jaw = put(head, sph(0.043, 22), light, 0, -0.055, 0.085);
  jaw.scale.set(1.0, 0.55, 1.1);
  const nose = put(head, sph(0.025, 20), std(0x2f2622, { rough: 0.5 }), 0, -0.024, 0.137);
  nose.scale.set(1.15, 0.85, 0.85);
  const mouth = put(head, tor(0.027, 0.0055, Math.PI * 0.7, 14), std(0x5a4438, { rough: 0.8 }), 0, -0.052, 0.104);
  mouth.rotation.z = Math.PI + Math.PI * 0.15;
  mouth.rotation.x = 0.5;
  mouth.castShadow = false;

  for (const sx of [-1, 1]) {
    const socket = put(head, sph(0.026, 20), std(0xf4e7d3, { rough: 0.5 }), sx * 0.046, 0.03, 0.06);
    socket.scale.set(1, 0.92, 0.5);
    socket.castShadow = false;
    const eye = put(head, sph(0.0195, 20), std(0x4a3524, { rough: 0.3, env: 0.9 }), sx * 0.047, 0.03, 0.068);
    eye.scale.set(1, 0.95, 0.6);
    put(head, sph(0.0095, 16), std(0x141010, { rough: 0.3 }), sx * 0.048, 0.03, 0.078).castShadow = false;
    put(head, sph(0.0038, 12), std(0xffffff, { rough: 0.2 }), sx * 0.041, 0.037, 0.081).castShadow = false;
    const brow = put(head, rbox(0.038, 0.01, 0.015, 0.005), dark, sx * 0.044, 0.058, 0.068);
    brow.rotation.z = -sx * 0.18;
    brow.castShadow = false;
    // floppy ear, hanging forward from the skull
    const earRoot = joint(head, sx * 0.08, 0.046, -0.018);
    earRoot.rotation.z = sx * 0.2;
    earRoot.rotation.x = -0.22;
    const ear = put(earRoot, limb(0.038, 0.03, 0.13, 18, 0.05), dark, 0, -0.13, 0);
    ear.scale.z = 0.5;
    const inner = put(earRoot, limb(0.024, 0.018, 0.09, 14, 0), pink, 0, -0.1, 0.012);
    inner.scale.z = 0.36;
    inner.castShadow = false;
  }

  /* legs: upper, forearm, paw — the gait reads as a trot */
  const legs: THREE.Group[] = [];
  const forearms: THREE.Group[] = [];
  const spots: Array<[number, number, number]> = [
    [0.1, 0.45, 0.135],
    [-0.1, 0.45, 0.135],
    [0.105, 0.45, -0.17],
    [-0.105, 0.45, -0.17],
  ];
  for (const [x, y, z] of spots) {
    const hip = joint(pivot, x, y, z);
    put(hip, limb(0.048, 0.058, 0.185, 18, 0.08), base, 0, -0.185, 0);
    const elbow = joint(hip, 0, -0.19, 0);
    put(elbow, limb(0.036, 0.046, 0.16, 18, 0.05), base, 0, -0.16, 0);
    const paw = put(elbow, sph(0.042, 20), light, 0, -0.166, 0.016);
    paw.scale.set(1, 0.62, 1.25);
    legs.push(hip);
    forearms.push(elbow);
  }

  /* tail: up and happily wagging */
  const tailRoot = joint(pivot, 0, 0.575, -0.265);
  tailRoot.rotation.x = 1.28;
  const tailJoints: THREE.Group[] = [];
  let parent: THREE.Object3D = tailRoot;
  for (let i = 0; i < 3; i++) {
    const seg = joint(parent, 0, 0, i === 0 ? 0 : -0.075);
    const mesh = put(seg, cap(0.034 - i * 0.004, 0.08, 16), i === 2 ? light : base, 0, 0, -0.04);
    mesh.rotation.x = Math.PI / 2;
    tailJoints.push(seg);
    parent = seg;
  }

  const collar = new THREE.Group();
  const band = new THREE.Mesh(tor(0.076, 0.012, Math.PI * 2, 26), std(C.rust, { rough: 0.55 }));
  band.rotation.x = Math.PI / 2;
  band.scale.set(1.0, 0.9, 1);
  collar.add(band);
  put(collar, sph(0.019), std(C.gold, { rough: 0.25, metal: 0.7 }), 0, 0, 0.076).castShadow = false;
  collar.position.set(0, 0.108, 0.252);
  collar.rotation.x = -(Math.PI / 2 - 0.62);
  body.add(collar);

  let gait = 0;
  const metres = fitHeight(root, spec.metres);

  const skinned = batchRigid(root);

  return {
    root,
    name: spec.name,
    species: "dog",
    metres,
    attach(parent: THREE.Object3D) {
      parent.add(root);
      for (const m of skinned) parent.add(m);
    },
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
