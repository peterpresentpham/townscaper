import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Town } from '../core/town';
import { addLayer } from './layers';
import { words } from './language';

/** Radians and zoom of one press of a key. */
const TURN = 0.12,
  ZOOM = 0.88;
/** The view follows once the chosen place is this close to the edge of the picture, from 0 in the middle to 1. */
const NEAR_EDGE = 0.62;
const WAYS: Record<string, [number, number]> = {
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

interface Hands {
  town: Town;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  canvas: HTMLCanvasElement;
  /** False while the player walks or rides. */
  ready: () => boolean;
  center: (i: number) => [number, number];
  /** Height of the top of a cell. */
  topOf: (i: number) => number;
  /** Shows the frame round the chosen place, or takes it away. */
  mark: (i: number | null) => void;
  /** Uses the tool in hand on the cell, or takes something down. */
  use: (i: number, down: boolean) => void;
}

/** Playing without a mouse: arrows choose a place, Enter uses the tool, Delete takes down. */
export function createKeyboard({ town, camera, controls, canvas, ready, center, topOf, mark, use }: Hands) {
  const said = document.getElementById('said')!,
    look = new THREE.Vector3(),
    place = new THREE.Vector3();
  let at: number | null = null;
  const leave = () => {
    at = null;
    mark(null);
  };
  const tell = () => {
    if (at === null) return;
    const { t, rooms } = town.cells[at],
      floors = rooms.length;
    said.textContent = floors ? words().place.house(floors) : words().place[t];
  };
  /** The cell nearest to what the camera looks at. */
  function middle() {
    const { x, z } = controls.target;
    let best = 0,
      least = Infinity;
    town.cells.forEach((_, i) => {
      const [a, b] = center(i),
        far = Math.hypot(a - x, b - z);
      if (far < least) [best, least] = [i, far];
    });
    return best;
  }
  function go([right, ahead]: [number, number]) {
    if (at === null) {
      at = middle();
      return;
    }
    camera.getWorldDirection(look).setY(0).normalize();
    const wantX = look.x * ahead - look.z * right,
      wantZ = look.z * ahead + look.x * right,
      [x, z] = center(at);
    let best = -1,
      fit = 0.3;
    for (let way = 0; way < 4; way++) {
      const next = town.near(at, way);
      if (next < 0) continue;
      const [a, b] = center(next),
        long = Math.hypot(a - x, b - z),
        same = ((a - x) * wantX + (b - z) * wantZ) / long;
      if (same > fit) [best, fit] = [next, same];
    }
    if (best >= 0) at = best;
  }
  function follow() {
    if (at === null) return;
    const [x, z] = center(at);
    place.set(x, topOf(at), z);
    const seen = place.clone().project(camera);
    if (Math.max(Math.abs(seen.x), Math.abs(seen.y)) < NEAR_EDGE) return;
    const step = place.sub(controls.target).setY(0).multiplyScalar(0.35);
    controls.target.add(step);
    camera.position.add(step);
  }
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !ready()) return;
    // Buttons and menus keep their own keys.
    if (document.activeElement !== document.body && document.activeElement !== canvas) return;
    const way = WAYS[e.key];
    if (way && e.shiftKey) {
      controls.rotateLeft(TURN * way[0]);
      controls.rotateUp(TURN * way[1]);
    } else if (way) {
      go(way);
      follow();
      mark(at);
      tell();
    } else if (e.key === '+' || e.key === '=') controls.dollyIn(ZOOM);
    else if (e.key === '-') controls.dollyOut(ZOOM);
    else if (at !== null && ['Enter', ' ', 'Delete', 'Backspace'].includes(e.key)) {
      if (!e.repeat) {
        use(at, e.key === 'Delete' || e.key === 'Backspace');
        mark(at);
        tell();
      }
    } else return;
    e.preventDefault();
  });
  // The mouse takes over again.
  canvas.addEventListener('pointermove', () => (at = null));
  addLayer('pointer', { open: () => at !== null, close: leave });
}
