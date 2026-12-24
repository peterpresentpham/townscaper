import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Milliseconds after which the game starts anyway. Whatever is still missing then holds up the first pictures. */
const PATIENCE = 20_000;

/** Shaders the graphics card is still working on, and what is to be painted as soon as they are done. */
let building: Promise<unknown>[] = [],
  waiting: (() => void)[] = [],
  ready = false;
const nowhere = new THREE.Camera();
let blank: THREE.WebGLRenderTarget | undefined;

/**
 * A pass over a whole picture. Its shader is sent to the graphics card at once, without waiting for it: the card
 * builds many at the same time, while the first use of an unfinished one stops the page until it is done.
 * A shader for the canvas differs from one for a picture, so `onCanvas` has to say which it is.
 */
export function screenPass(renderer: THREE.WebGLRenderer, material: THREE.Material, onCanvas = false) {
  const pass = new FullScreenQuad(material);
  if (!ready) {
    const before = renderer.getRenderTarget();
    blank ??= new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    renderer.setRenderTarget(onCanvas ? null : blank);
    building.push(renderer.compileAsync(new THREE.Mesh(new THREE.PlaneGeometry(), material), nowhere));
    renderer.setRenderTarget(before);
  }
  return pass;
}

/** Paints something once the shaders are there, in the order asked for. From then on, at once. */
export function whenReady(paint: () => void) {
  if (ready) paint();
  else waiting.push(paint);
}

/** Call before the first picture, with everything else that has to be there by then. */
export async function prepared(...others: Promise<unknown>[]) {
  await Promise.race([Promise.all([...building, ...others]), new Promise((done) => setTimeout(done, PATIENCE))]);
  ready = true;
  for (const paint of waiting) paint();
  building = [];
  waiting = [];
  blank?.dispose();
}
