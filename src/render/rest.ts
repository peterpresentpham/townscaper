import * as THREE from 'three';

/** Frames still drawn after the last change, long enough for new clouds to fade in. */
const LINGER = 180;
/** Anything a player does. */
export const SIGNS = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'wheel',
  'keydown',
  'keyup',
  'click',
  'resize',
  'focus',
];

/** Rounding makes a camera at rest tremble by far less than this, and no pixel can show it. */
const TREMBLE = 1e-9;
export const same = (a: THREE.Matrix4, b: THREE.Matrix4) =>
  a.elements.every((n, i) => Math.abs(n - b.elements[i]) < TREMBLE);

/** With motion off, a picture that nobody touches stays the same. There is no need to draw it again. */
export function createRest(camera: THREE.PerspectiveCamera) {
  const view = new THREE.Matrix4(),
    lens = new THREE.Matrix4();
  let left = LINGER;
  const wake = () => {
    left = LINGER;
  };
  for (const sign of SIGNS) addEventListener(sign, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', wake);
  return {
    wake,
    /** Call once a frame. True when the picture on screen is still right. */
    resting() {
      if (!same(view, camera.matrixWorld) || !same(lens, camera.projectionMatrix)) {
        view.copy(camera.matrixWorld);
        lens.copy(camera.projectionMatrix);
        wake();
      }
      return left-- <= 0;
    },
  };
}
