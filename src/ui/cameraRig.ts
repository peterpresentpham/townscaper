import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MAP_SIZE } from '../core/config';
import { S } from '../core/grid';
import { waterline } from '../environment/sea';
import { grabber, type Spot, type Surface } from './grab';

/** What dragging with the main button or one finger does. The other button or two fingers do the opposite. */
export type DragMode = 'turn' | 'move';

/** Lowest height of the camera while building, just above the waves. */
export const seaEye = waterline + 0.65;
/** Lowest height of the camera over a quay or a street. */
const STREET_EYE = 0.6;
/** How far past the grid the view may be dragged. */
const MARGIN = 2 * S;
/** Extra room for dragging a distant view, as a share of its distance. */
const FAR_MARGIN = 0.25;
/** Steepest look upwards, measured from straight down. */
const MAX_POLAR = Math.PI * 0.78;
/** How fast the view returns when it leaves the town, per second. */
const RETURN_SPEED = 10;
/** Gap kept to a wall when the camera is pulled out of a building. */
const CLEARANCE = 0.15;
/** Never pull the camera closer to the target than this. */
const CLOSEST_PULL = 1.5;
/** Where to look for a building to turn around, as fractions of the screen, middle first. */
const STEPS = [0.1, 0.3, 0.5, 0.7, 0.9];
const fromMiddle = ([x, y]: number[]) => Math.hypot(x - 0.5, y - 0.5);
const LOOKOUT = STEPS.flatMap((x) => STEPS.map((y) => [x, y])).sort((a, b) => fromMiddle(a) - fromMiddle(b));

/**
 * Keeps the orbit target on things the player can see. The target sets the pan speed, the closest
 * zoom and the pivot, so a target left floating in the air makes the town unreachable.
 */
export function cameraRig(
  camera: THREE.PerspectiveCamera,
  orbit: OrbitControls,
  canvas: HTMLCanvasElement,
  surface: (e: Spot) => Surface | null,
  active: () => boolean,
  painting: () => boolean,
) {
  const bounds = new THREE.Box3(new THREE.Vector3(0, waterline, 0), new THREE.Vector3());
  const forward = new THREE.Vector3(),
    shift = new THREE.Vector3();
  const pointers = new Map<number, Spot>();
  const grab = grabber(camera);
  const move = new THREE.Vector3(),
    wanted = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  /** Offset from the drawn camera back to the one the controls work with. */
  const pulled = new THREE.Vector3();
  let walls: THREE.Mesh[] = [];
  let grounds: THREE.Mesh[] = [];
  let bounded = true;
  let mode: DragMode = 'turn';

  orbit.zoomToCursor = true;
  // The rig drags the town itself. OrbitControls only turns and zooms.
  orbit.enablePan = false;
  orbit.mouseButtons = { LEFT: null, MIDDLE: null, RIGHT: THREE.MOUSE.ROTATE };
  setTouches();

  /** How far from the middle of the map the view may turn round a point that is `distance` away. */
  const roomFor = (distance: number) => (MAP_SIZE * S) / 2 + MARGIN + FAR_MARGIN * distance;
  function fitBounds() {
    const half = roomFor(orbit.getDistance());
    bounds.min.x = bounds.min.z = -half;
    bounds.max.x = bounds.max.z = half;
  }

  /** One finger paints with the street and canal tools, so two fingers always move the view there. */
  function setTouches() {
    const turning = !painting() && mode === 'turn';
    orbit.touches.ONE = turning ? THREE.TOUCH.ROTATE : null;
    orbit.touches.TWO = turning || painting() ? THREE.TOUCH.DOLLY_PAN : THREE.TOUCH.DOLLY_ROTATE;
  }

  /** Undo the last pull, so the controls keep the distance the player chose. */
  function restore() {
    camera.position.add(pulled);
    pulled.set(0, 0, 0);
  }

  /** Bring the camera in front of a building it has ended up inside, as if the walls were solid. */
  function pullOut() {
    if (camera.position.y > bounds.max.y) return;
    const distance = shift.subVectors(camera.position, orbit.target).length();
    shift.normalize();
    ray.far = distance;
    // Only faces turned towards the ray are hit: outwards gives the way in, inwards the way out.
    ray.set(orbit.target, shift);
    const entries = ray.intersectObjects(walls, false).reverse();
    if (!entries.length) return;
    ray.set(camera.position, shift.negate());
    const exits = new Map(ray.intersectObjects(walls, false).map((h) => [h.object, distance - h.distance]));
    let limit = distance;
    // Rooms touch each other, so leaving one may mean entering the next.
    for (const { object, distance: entry } of entries)
      if (entry < limit && (exits.get(object) ?? distance) >= limit - 0.02) limit = entry;
    if (limit === distance || limit - CLEARANCE < CLOSEST_PULL) return;
    pulled.copy(shift).multiplyScalar(limit - CLEARANCE - distance);
    camera.position.sub(pulled);
  }

  /** Slide the target along the line of sight to the depth of a point. The picture stays put. */
  function anchor(point: THREE.Vector3) {
    fitBounds();
    camera.getWorldDirection(forward);
    let near = orbit.minDistance,
      far = orbit.maxDistance;
    for (const axis of ['x', 'y', 'z'] as const) {
      if (Math.abs(forward[axis]) < 1e-6) continue;
      const a = (bounds.min[axis] - camera.position[axis]) / forward[axis];
      const b = (bounds.max[axis] - camera.position[axis]) / forward[axis];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    if (near > far) return;
    const depth = THREE.MathUtils.clamp(shift.subVectors(point, camera.position).dot(forward), near, far);
    orbit.target.copy(camera.position).addScaledVector(forward, depth);
  }

  /** The building under the pointer or, over open sea, the one nearest the middle of the screen. */
  function pivot(e: Spot) {
    const under = surface(e);
    if (under?.solid) return under;
    for (const [x, y] of LOOKOUT) {
      const found = surface({ clientX: x * innerWidth, clientY: y * innerHeight });
      if (found?.solid) return found;
    }
    return null;
  }

  /** End the glide left over from the last turn, without moving the view. */
  function stopGlide() {
    wanted.copy(camera.position);
    move.copy(orbit.target);
    orbit.enableDamping = false;
    orbit.update();
    orbit.enableDamping = true;
    camera.position.copy(wanted);
    orbit.target.copy(move);
    camera.lookAt(orbit.target);
  }
  function startDrag(e: Spot) {
    // Aim with the camera as last drawn, before taking back any pull.
    const spot = surface(e);
    restore();
    if (!spot) return;
    if (spot.solid) anchor(spot.point);
    stopGlide();
    grab.start(e, spot);
  }
  function startTurn(e: Spot) {
    const spot = pivot(e);
    restore();
    if (spot) anchor(spot.point);
  }
  const begin = (action: DragMode, e: Spot) => (action === 'move' ? startDrag(e) : startTurn(e));
  function drag(e: Spot) {
    grab.pull(e, move);
    if (!move.lengthSq()) return;
    fitBounds();
    // Stop at the edge of the bay, and let go of the overshoot so the way back responds at once.
    bounds.clampPoint(wanted.copy(orbit.target).add(move), shift).sub(orbit.target);
    const cut = shift.distanceToSquared(move) > 1e-10;
    orbit.target.add(shift);
    camera.position.add(shift);
    if (cut) grab.regrab(e);
  }
  const middle = () => {
    const [a, b] = [...pointers.values()];
    return { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 };
  };

  // Capture runs before OrbitControls reads the same event.
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!active()) return;
      // Zooming in heads for the pointer. Zooming out backs straight away, or the town would drift
      // into a corner after a few times in and out.
      orbit.zoomToCursor = e.deltaY < 0;
      const spot = orbit.zoomToCursor ? surface(e) : null;
      restore();
      if (spot) anchor(spot.point);
    },
    { capture: true, passive: true },
  );
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!active()) return;
      pointers.set(e.pointerId, e);
      grab.stop();
      const other = mode === 'turn' ? 'move' : 'turn';
      if (e.pointerType === 'touch') {
        orbit.zoomToCursor = true;
        if (pointers.size === 1 && !painting()) begin(mode, e);
        else if (pointers.size === 2) begin(painting() ? 'move' : other, middle());
        return;
      }
      const modified = e.shiftKey || e.ctrlKey || e.metaKey;
      let action: DragMode | null = modified ? other : mode;
      // The left button is taken while painting, so the others keep one fixed job each.
      if (painting()) action = [null, 'move' as const, 'turn' as const][e.button];
      else if (e.button === 1) action = 'move';
      else if (e.button === 2) action = other;
      // OrbitControls swaps turning and panning while a modifier key is held.
      const turn = action !== 'turn' ? null : modified ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
      orbit.mouseButtons.LEFT = orbit.mouseButtons.RIGHT = turn;
      if (action) begin(action, e);
    },
    { capture: true },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
      if (!active()) return;
      restore();
      if (grab.holding && pointers.size) drag(pointers.size === 2 ? middle() : e);
    },
    { capture: true },
  );
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(type, (e) => {
      if (pointers.delete(e.pointerId)) grab.stop();
    });

  /** Let the camera orbit right down to the water, and no further. */
  function limitOrbit() {
    const cosine = (seaEye - orbit.target.y) / orbit.getDistance();
    orbit.maxPolarAngle = Math.min(MAX_POLAR, Math.acos(THREE.MathUtils.clamp(cosine, -1, 1)));
  }

  /** Quays are solid: the camera may only go down to the waves over open water. */
  function lowest() {
    if (camera.position.y >= STREET_EYE) return seaEye;
    ray.far = Infinity;
    ray.set(shift.copy(camera.position).setY(STREET_EYE), down);
    const ground = ray.intersectObjects(grounds, false)[0];
    return ground && ground.point.y > seaEye ? STREET_EYE : seaEye;
  }

  /** Call after the controls have moved the camera. */
  function settle(dt: number) {
    if (bounded) {
      fitBounds();
      bounds.clampPoint(orbit.target, shift).sub(orbit.target);
      if (shift.lengthSq() > 1e-8) {
        shift.multiplyScalar(1 - Math.exp(-dt * RETURN_SPEED));
        orbit.target.add(shift);
        camera.position.add(shift);
      }
    }
    const floor = lowest();
    if (camera.position.y < floor) {
      // Lift only the camera. Lifting the target as well would push the view up a little every time.
      camera.position.y = floor;
      camera.lookAt(orbit.target);
    }
    if (bounded) pullOut();
  }

  return {
    restore,
    /** Drops what a finger is dragging, once that finger does something else. */
    letGo: () => grab.stop(),
    limitOrbit,
    /** Whether the view may stay with this target, seen from so far away. */
    holds: ({ x, z }: THREE.Vector3, distance: number) => Math.max(Math.abs(x), Math.abs(z)) <= roomFor(distance),
    settle,
    /** Call after the tool changes. */
    setTouches,
    get mode() {
      return mode;
    },
    setMode(next: DragMode) {
      mode = next;
      setTouches();
    },
    setSolids(buildings: THREE.Mesh[], land: THREE.Mesh[]) {
      walls = buildings;
      grounds = land;
    },
    /** Height of the tallest building: the view never drifts above it, even after undo. */
    setTop(y: number) {
      bounds.max.y = Math.max(y, seaEye);
    },
    /** Measured test angles may look anywhere. */
    release() {
      bounded = false;
    },
  };
}
