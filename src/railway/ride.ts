import * as THREE from 'three';
import { RAIL_TOP } from './line';
import { seats } from './passengers';
import { Y } from './style';
import { RIDE } from './timetable';

/** Eyes of somebody on the bench, above the floor, leaning forward, and how far they are from the middle of the carriage. */
const EYES = 1.06,
  ASIDE = 0.3;
/** Height of view in degrees, on a wide and on a tall screen. */
const VIEW = { wide: 50, tall: 72 };
/** How far one can turn round on the bench, in radians. */
const TURN = 1.25,
  NOD = 0.55;
/** Seconds of the curtain that falls while one gets on and off. */
const CURTAIN = 0.45;
const { clamp } = THREE.MathUtils;

/** The free place on the bench nearest to the middle, on the side that looks towards the town. */
function freeSeat(seed: number) {
  const taken = seats(seed)
    .filter(({ at }) => at[2] > 0.3)
    .map(({ at }) => at[0]);
  let best = 0,
    room = -Infinity;
  for (let x = -2.2; x <= 2.2; x += 0.1) {
    const gap = Math.min(...taken.map((t) => Math.abs(t - x)), 1) - 0.12 * Math.abs(x);
    if (gap > room) [best, room] = [x, gap];
  }
  return best;
}

/**
 * Riding along: the player sits on a bench of the middle carriage and looks out over the bay to the town.
 * Dragging turns the head. The ride ends before the haze closes in.
 */
export function createRide(
  camera: THREE.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  car: THREE.Object3D,
  seed: number,
  changed: (on: boolean) => void,
) {
  const curtain = document.createElement('div');
  curtain.className = 'curtain';
  curtain.style.transitionDuration = `${CURTAIN}s`;
  document.body.append(curtain);
  const seat = new THREE.Vector3(freeSeat(seed), RAIL_TOP + Y.floor + EYES, ASIDE),
    head = new THREE.Euler(0, 0, 0, 'YXZ'),
    turned = new THREE.Quaternion(),
    before = { position: new THREE.Vector3(), way: new THREE.Quaternion(), fov: 0, near: 0 };
  let on = false,
    moving: ReturnType<typeof setTimeout> | undefined,
    yaw = 0,
    pitch = 0,
    held: { id: number; x: number; y: number } | undefined;

  /** Lets the curtain fall, does `then` behind it, and lifts it again. */
  function behind(then: () => void) {
    clearTimeout(moving);
    curtain.classList.add('down');
    moving = setTimeout(() => {
      then();
      moving = setTimeout(() => {
        moving = undefined;
        curtain.classList.remove('down');
      }, 60);
    }, CURTAIN * 1000);
  }
  function getOn() {
    if (on || moving) return;
    behind(() => {
      on = true;
      yaw = 0;
      pitch = -0.03;
      before.position.copy(camera.position);
      before.way.copy(camera.quaternion);
      before.fov = camera.fov;
      before.near = camera.near;
      camera.near = 0.05;
      changed(true);
    });
  }
  function getOff() {
    if (!on || moving) return;
    behind(() => {
      on = false;
      held = undefined;
      camera.position.copy(before.position);
      camera.quaternion.copy(before.way);
      camera.fov = before.fov;
      camera.near = before.near;
      camera.updateProjectionMatrix();
      changed(false);
    });
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!on || held) return;
    canvas.setPointerCapture(e.pointerId);
    held = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!on || held?.id !== e.pointerId) return;
    const turn = 2.2 / Math.min(innerWidth, innerHeight);
    yaw = clamp(yaw + (e.clientX - held.x) * turn, -TURN, TURN);
    pitch = clamp(pitch + (e.clientY - held.y) * turn, -NOD, NOD);
    held.x = e.clientX;
    held.y = e.clientY;
  });
  for (const type of ['pointerup', 'pointercancel'] as const)
    canvas.addEventListener(type, (e) => {
      if (held?.id === e.pointerId) held = undefined;
    });

  return {
    get on() {
      return on;
    },
    /** Whether the train is near enough to get on. */
    open: (trip: number | null) => trip !== null && trip > RIDE.from && trip < RIDE.to - 6,
    getOn,
    getOff,
    /** Call after the train has moved. */
    update(trip: number | null, seconds: number) {
      if (!on) return;
      if (trip === null || trip > RIDE.to) getOff();
      car.updateMatrixWorld();
      camera.position.copy(seat).applyMatrix4(car.matrixWorld);
      // The seat gives a little under every sleeper.
      camera.position.y += 0.004 * Math.sin(seconds * 7.3) + 0.003 * Math.sin(seconds * 11.9);
      camera.quaternion.setFromRotationMatrix(car.matrixWorld);
      camera.quaternion.multiply(turned.setFromEuler(head.set(pitch, yaw, 0)));
      camera.fov = camera.aspect < 1 ? VIEW.tall : VIEW.wide;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
}
export type Ride = ReturnType<typeof createRide>;
