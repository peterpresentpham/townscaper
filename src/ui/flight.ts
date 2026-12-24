import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Seconds a flight takes. */
const LASTS = 2.6;

/** Carries the camera to another view in one smooth move. Any touch of the player ends it. */
export function createFlight(camera: THREE.PerspectiveCamera, orbit: OrbitControls, canvas: HTMLCanvasElement) {
  const from = { eye: new THREE.Vector3(), target: new THREE.Vector3() },
    to = { eye: new THREE.Vector3(), target: new THREE.Vector3() };
  const start = new THREE.Vector3(),
    end = new THREE.Vector3(),
    middle = new THREE.Vector3();
  let gone = Infinity,
    round = false;
  const stop = () => {
    gone = Infinity;
  };
  for (const sign of ['pointerdown', 'wheel'] as const) canvas.addEventListener(sign, stop, { passive: true });
  function circle(u: number) {
    start.subVectors(from.eye, middle);
    end.subVectors(to.eye, middle);
    const at = Math.atan2(start.z, start.x),
      turn = Math.atan2(end.z, end.x) - at,
      way = at + Math.atan2(Math.sin(turn), Math.cos(turn)) * u,
      far = THREE.MathUtils.lerp(Math.hypot(start.x, start.z), Math.hypot(end.x, end.z), u);
    camera.position.set(
      middle.x + Math.cos(way) * far,
      THREE.MathUtils.lerp(from.eye.y, to.eye.y, u),
      middle.z + Math.sin(way) * far,
    );
  }
  return {
    stop,
    /** With a `centre` the camera swings round it, so it never crosses the town. */
    go(eye: THREE.Vector3, target: THREE.Vector3, centre?: THREE.Vector3) {
      round = !!centre;
      if (centre) middle.copy(centre);
      from.eye.copy(camera.position);
      from.target.copy(orbit.target);
      to.eye.copy(eye);
      to.target.copy(target);
      gone = 0;
    },
    /** Call before the controls move the camera. */
    update(dt: number) {
      if (gone >= LASTS) return;
      gone = Math.min(LASTS, gone + dt);
      const u = THREE.MathUtils.smootherstep(gone, 0, LASTS);
      orbit.target.lerpVectors(from.target, to.target, u);
      if (round) circle(u);
      else {
        camera.position.lerpVectors(from.eye, to.eye, u);
        // Over the roofs, not through them.
        camera.position.y += 9 * Math.sin(Math.PI * u);
      }
      if (gone >= LASTS) gone = Infinity;
    },
  };
}
