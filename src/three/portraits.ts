/**
 * Album portraits, rendered from the actual 3D models.
 *
 * Each figure is posed in a throwaway scene lit like a photo booth, rendered to
 * a small transparent canvas, and handed back as a data URL. It means the album
 * can never drift out of sync with the cast: if a cat's coat changes in the
 * world, its card changes with it.
 */
import * as THREE from "three";
import { studioEnvironment } from "./art";
import type { Figure } from "./figures";

export interface PortraitJob {
  key: string;
  fig: Figure;
  sit?: boolean;
}

export function makePortraits(jobs: PortraitJob[]): Map<string, string> {
  const out = new Map<string, string>();
  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(320, 320, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 40);

  const key = new THREE.DirectionalLight(0xfff4e2, 2.6);
  key.position.set(1.6, 2.2, 2.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd9b0, 1.5);
  rim.position.set(-2.0, 1.4, -1.6);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xe8f2ff, 0xb6a184, 0.85));

  for (const job of jobs) {
    const { root, metres } = job.fig;
    const home = root.parent;
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0.42, 0);
    job.fig.update(0.016, { speed: 0, moving: false, t: 0.9, sit: job.sit ? 1 : 0 });
    scene.add(root);

    const dist = metres * 2.15 + 0.25;
    const centre = metres * 0.52;
    const tall = job.fig.species === "human";
    camera.fov = tall ? 26 : 30;
    camera.position.set(metres * 0.16, centre + metres * 0.16, dist);
    camera.lookAt(0, centre * 0.98, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    out.set(job.key, canvas.toDataURL("image/png"));
    scene.remove(root);
    if (home) home.add(root);
  }

  renderer.dispose();
  scene.environment?.dispose();
  return out;
}
