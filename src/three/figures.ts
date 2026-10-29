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
import { C, cap, cone, cyl, fur, joint, limb, profile, put, rbox, sph, std, tint, tor } from "./art";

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
  const irisMesh = put(g, sph(w * 0.74, 20), std(iris, { rough: 0.3, env: 1 }), 0, 0, w * 0.44);
  irisMesh.scale.set(1, 1, 0.6);
  const pupil = put(g, sph(w * 0.36, 16), std(0x17110e, { rough: 0.24 }), 0, 0, w * 0.60);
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
    new THREE.SphereGeometry(w * 1.05, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.46),
    skin,
  );
  lid.position.set(0, w * 0.09, 0);
  lid.rotation.x = -0.17;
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
  const jaw = put(head, sph(0.09, 30), skin, 0, -0.05, 0.014);
  jaw.scale.set(0.93, 0.84, 0.96);
  put(head, sph(0.028, 20), skin, 0, -0.1, 0.045).scale.set(1.15, 0.74, 0.86);
  // cheekbones: the planes that catch the key light
  for (const sx of [-1, 1]) {
    put(head, sph(0.036, 20), skin, sx * 0.052, -0.032, 0.058).scale.set(1.0, 0.86, 0.78);
  }

  for (const sx of [-1, 1]) {
    const ear = put(head, sph(0.026, 20), skin, sx * 0.1, -0.004, -0.004);
    ear.scale.set(0.4, 1.0, 0.78);
    const inner = put(head, sph(0.016, 16), skinDeep, sx * 0.104, -0.004, 0.002);
    inner.scale.set(0.3, 0.62, 0.62);
    const blush = put(head, sph(0.028, 18), std(0xd98f80, { rough: 0.9, opacity: 0.2 }), sx * 0.068, -0.046, 0.078);
    blush.scale.set(1.05, 0.6, 0.22);
    blush.castShadow = false;
    // a whisper of shadow in the socket, so the eye sits in the face
    const sock = put(
      head,
      sph(0.032, 18),
      std(tint(spec.skin, -0.05).getHex(), { rough: 0.8, opacity: 0.5 }),
      sx * 0.042,
      0.01,
      0.077,
    );
    sock.scale.set(1.15, 0.72, 0.34);
    sock.castShadow = false;
  }

  const eyes = [
    eye(head, 0.038, 0.004, 0.079, spec.eyes ?? 0x5b7a52, skin, 1.0),
    eye(head, -0.038, 0.004, 0.079, spec.eyes ?? 0x5b7a52, skin, 1.0),
  ];
  for (const sx of [-1, 1]) {
    const brow = put(head, rbox(0.048, 0.009, 0.013, 0.0045), std(spec.hair, { rough: 0.92 }), sx * 0.039, 0.049, 0.085);
    brow.rotation.z = sx * 0.16;
    brow.rotation.x = 0.22;
  }

  // nose: a soft ridge running from the brow to a rounded tip
  const nose = put(head, limb(0.011, 0.015, 0.05, 18, 0.1), skin, 0, -0.058, 0.096);
  nose.rotation.x = -0.06;
  put(head, sph(0.0125, 18), skin, 0, -0.036, 0.103).scale.set(1.05, 0.92, 1.0);
  for (const sx of [-1, 1]) {
    put(head, sph(0.008, 14), skin, sx * 0.0105, -0.038, 0.098).scale.set(1, 0.85, 0.9);
    const n = put(head, sph(0.0026, 10), std(0x8a5b4c, { rough: 0.9 }), sx * 0.0095, -0.042, 0.1);
    n.castShadow = false;
  }

  // lips: small, closed, a touch darker than the skin
  const lipMat = std(tint(spec.skin, -0.09).getHex(), { rough: 0.7, env: 0.6 });
  for (const sx of [-1, 1]) {
    put(head, sph(0.0125, 16), lipMat, sx * 0.009, -0.057, 0.0905).scale.set(1.35, 0.4, 0.58);
  }
  put(head, sph(0.0165, 18), lipMat, 0, -0.0655, 0.0895).scale.set(1.4, 0.44, 0.6);
  const mouthLine = new THREE.Mesh(tor(0.0135, 0.0024, Math.PI * 0.62, 16), std(0x8e4f49, { rough: 0.7 }));
  mouthLine.position.set(0, -0.0615, 0.0935);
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
    // a heavy, rounded bob: crown, back mass, a curtain each side and a fringe
    const crown = put(
      head,
      new THREE.SphereGeometry(0.111, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.6),
      hairMat,
      0,
      0.012,
      -0.012,
    );
    crown.scale.set(1.05, 1.07, 1.06);
    // a solid shell over the back half, so no scalp shows between the masses
    const shell = put(
      head,
      new THREE.SphereGeometry(0.113, 34, 24, Math.PI, Math.PI, 0, Math.PI * 0.96),
      hairMat,
      0,
      0.006,
      -0.006,
    );
    shell.scale.set(1.04, 1.06, 1.04);
    const back = put(head, sph(0.098, 28), hairMat, 0, -0.024, -0.046);
    back.scale.set(1.03, 1.06, 0.9);
    const nape = put(head, sph(0.085, 26), hairMat, 0, -0.088, -0.03);
    nape.scale.set(1.0, 0.62, 0.8);
    for (const sx of [-1, 1]) {
      const side = put(head, limb(0.034, 0.046, 0.165, 22, 0.06), hairMat, sx * 0.085, -0.165, 0.002);
      side.rotation.z = sx * 0.05;
      side.rotation.x = -0.03;
      side.scale.z = 0.92;
    }
    const f1 = put(head, rbox(0.125, 0.048, 0.07, 0.03), hairMat, -0.01, 0.07, 0.062);
    f1.rotation.z = -0.1;
    f1.rotation.x = 0.2;
    const f2 = put(head, rbox(0.07, 0.052, 0.062, 0.026), hairMat, 0.058, 0.074, 0.05);
    f2.rotation.z = 0.55;
    f2.rotation.x = 0.1;
    const f3 = put(head, rbox(0.055, 0.05, 0.058, 0.024), hairDeep, -0.066, 0.06, 0.05);
    f3.rotation.z = -0.55;
  } else {
    const crown = put(
      head,
      new THREE.SphereGeometry(0.108, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat,
      0,
      0.012,
      -0.012,
    );
    crown.scale.set(1.04, 1.05, 1.04);
    const shell = put(
      head,
      new THREE.SphereGeometry(0.111, 34, 24, Math.PI, Math.PI, 0, Math.PI * 0.94),
      hairMat,
      0,
      0.004,
      -0.006,
    );
    shell.scale.set(1.04, 1.05, 1.04);
    const back = put(head, sph(0.096, 26), hairMat, 0, -0.022, -0.042);
    back.scale.set(1.0, 0.95, 0.86);
    // a swept quiff, so the hair has direction rather than a helmet rim
    const quiff = put(head, sph(0.055, 22), hairMat, 0.004, 0.082, 0.046);
    quiff.scale.set(1.35, 0.92, 1.15);
    quiff.rotation.z = 0.16;
    for (const sx of [-1, 1]) {
      const temple = put(head, rbox(0.022, 0.062, 0.05, 0.01), hairMat, sx * 0.092, 0.002, 0.016);
      temple.rotation.z = sx * 0.06;
      put(head, rbox(0.03, 0.03, 0.04, 0.012), hairDeep, sx * 0.07, 0.056, 0.06);
    }
  }

  /* ------------------------------------------------------------ animation */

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
