import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Flock } from './flock';
import { resting } from './bird';
import { angleTo } from './motion';
import { LOOKS } from './plumage';
import { translated, words } from '../ui/language';

/** Seconds the camera takes to reach another bird. */
const TRAVEL = 1.1;
/** After the player has turned the view, it stops following the bird's turns for this long. */
const HANDS_ON = 4;

export function birdwatch(
  flock: Flock,
  camera: THREE.PerspectiveCamera,
  orbit: OrbitControls,
  toast: (s: string) => void,
) {
  const el = (id: string) => document.getElementById(id)!;
  const saved = { pos: new THREE.Vector3(), target: new THREE.Vector3(), near: 0, min: 0, angle: 0 };
  const offset = new THREE.Vector3(),
    from = { pos: new THREE.Vector3(), target: new THREE.Vector3() },
    aim = new THREE.Vector3(),
    lens = new THREE.Vector3();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let travel = 1,
    heading = 0,
    handled = 0;
  orbit.addEventListener('start', () => (handled = HANDS_ON));
  let index = -1;
  const savedButtons = { ...orbit.mouseButtons };
  const savedTouches = { ...orbit.touches };
  let walls: THREE.Mesh[] = [];
  const ray = new THREE.Raycaster();
  function clearSight(bird: THREE.Vector3) {
    offset.subVectors(camera.position, bird);
    const length = offset.length();
    ray.far = length + 0.15;
    // Keep the bird in frame when the camera would enter a neighbouring tower.
    for (let n = 0; n < 8; n++) {
      ray.set(bird, offset.normalize());
      if (!ray.intersectObjects(walls, false).length) break;
      const elevation = Math.min(1.53, Math.asin(offset.y) + 0.2);
      const heading = Math.atan2(offset.x, offset.z);
      offset.setFromSphericalCoords(1, Math.PI / 2 - elevation, heading);
      camera.position.copy(bird).addScaledVector(offset, length);
      camera.lookAt(bird);
    }
  }
  /** Aims a little below the bird, so that it stands clear of the card at the bottom. */
  function frame(bird: THREE.Vector3, distance: number) {
    aim.copy(bird);
    aim.y -= 0.05 * distance;
    return aim;
  }
  function introduce() {
    if (index < 0) return;
    const { names, kinds } = words().birds;
    el('birdName').textContent = names[index];
    el('birdKind').textContent = kinds[LOOKS[flock.birds[index].look].kind];
  }
  translated(introduce);
  function choose(i: number, cut = false) {
    index = (i + flock.birds.length) % flock.birds.length;
    const bird = flock.birds[index];
    const look = LOOKS[bird.look];
    introduce();
    el('birdCount').textContent = `${index + 1}/${flock.birds.length}`;
    el('birdBadge').style.setProperty('--back', look.colours[1]);
    el('birdBadge').style.setProperty('--head', look.colours[2]);
    el('birdBadge').style.setProperty('--bill', look.colours[3]);
    const rests = resting(bird);
    from.pos.copy(camera.position);
    from.target.copy(orbit.target);
    travel = cut || calm ? 1 : 0;
    heading = bird.rotation.y;
    handled = 0;
    const distance = rests ? 1.9 : 3.3;
    const angle = bird.rotation.y + (bird.rotation.y > 0 ? -0.84 : 0.84);
    offset.set(Math.sin(angle), rests ? 0.36 : 0.42, Math.cos(angle)).setLength(distance / Math.min(1, camera.aspect));
    orbit.target.copy(frame(bird.pos, offset.length()));
    camera.position.copy(orbit.target).add(offset);
    lens.copy(offset);
    orbit.saveState();
    orbit.reset();
    camera.updateMatrixWorld();
  }
  function exit() {
    if (index < 0) return;
    index = -1;
    document.body.classList.remove('watching');
    el('birds').ariaPressed = 'false';
    orbit.target.copy(saved.target);
    camera.position.copy(saved.pos);
    camera.near = saved.near;
    orbit.minDistance = saved.min;
    orbit.maxPolarAngle = saved.angle;
    orbit.zoomToCursor = true;
    Object.assign(orbit.mouseButtons, savedButtons);
    Object.assign(orbit.touches, savedTouches);
    orbit.saveState();
    orbit.reset();
    camera.updateMatrixWorld();
  }
  function start(i: number) {
    if (index < 0) {
      if (!flock.active) {
        toast(words().toast.noBirds);
        return;
      }
      saved.pos.copy(camera.position);
      saved.target.copy(orbit.target);
      saved.min = orbit.minDistance;
      saved.angle = orbit.maxPolarAngle;
      saved.near = camera.near;
      camera.near = 0.05;
      orbit.minDistance = 1.15;
      orbit.maxPolarAngle = Math.PI * 0.495;
      Object.assign(savedButtons, orbit.mouseButtons);
      Object.assign(savedTouches, orbit.touches);
      orbit.mouseButtons.LEFT = orbit.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
      orbit.touches.ONE = THREE.TOUCH.ROTATE;
      orbit.zoomToCursor = false;
      document.body.classList.add('watching');
      el('birds').ariaPressed = 'true';
      el('hint').hidden = true;
    }
    choose(i, true);
  }
  function follow(motion: boolean, dt: number) {
    if (index < 0) return;
    if (!flock.active) {
      exit();
      return;
    }
    const b = flock.birds[index];
    handled = Math.max(0, handled - dt);
    if (travel >= 1) {
      // Let the bird pull ahead a little, as a person with a camera would.
      frame(b.pos, camera.position.distanceTo(orbit.target)).sub(orbit.target);
      const lag = motion ? 1 - Math.exp(-16 * dt) : 1;
      offset.copy(aim).multiplyScalar(aim.length() > 3 ? 1 : lag);
      camera.position.add(offset);
      orbit.target.add(offset);
      // Swing round with the bird, unless the player is choosing the angle.
      const swing = angleTo(heading, b.rotation.y);
      const share = resting(b) || handled > 0 ? 0 : 0.8 * swing * (1 - Math.exp(-1.6 * dt));
      heading = resting(b) || handled > 0 ? b.rotation.y : heading + share / 0.8;
      lens.subVectors(camera.position, orbit.target).applyAxisAngle(camera.up, share);
      camera.position.copy(orbit.target).add(lens);
    } else {
      // Fly over to the chosen bird, which may be moving itself.
      travel = Math.min(1, travel + dt / TRAVEL);
      const t = travel * travel * (3 - 2 * travel);
      orbit.target.lerpVectors(from.target, frame(b.pos, lens.length()), t);
      camera.position.lerpVectors(from.pos, aim.add(lens), t);
      camera.position.y += Math.sin(Math.PI * t) * Math.min(2.5, 0.12 * from.target.distanceTo(b.pos));
    }
    orbit.update();
    if (travel >= 1) clearSight(orbit.target);
    const text = words().birds;
    const action = b.perch ? text.rise : text.settle;
    el('birdPause').hidden = !motion;
    el('birdResume').hidden = motion;
    const status = text.status[motion ? b.status : 'paused'];
    if (el('birdActionText').textContent !== action) el('birdActionText').textContent = action;
    document.getElementById('birdBar')!.classList.toggle('resting', !!b.perch);
    if (el('birdState').textContent !== status) el('birdState').textContent = status;
  }
  function resume() {
    if (el('motion').ariaPressed === 'false') el('motion').click();
  }
  function action() {
    if (index < 0) return;
    resume();
    if (!flock.toggle(index)) toast(words().toast.noPerch);
  }
  const screen = new THREE.Vector3();
  function tap(e: PointerEvent) {
    if (index < 0) return;
    let closest = -1,
      min = Infinity;
    for (const [i, b] of flock.birds.entries()) {
      screen.copy(b.pos).project(camera);
      if (Math.abs(screen.z) > 1) continue;
      const distance = Math.hypot(
        ((screen.x + 1) * innerWidth) / 2 - e.clientX,
        ((1 - screen.y) * innerHeight) / 2 - e.clientY,
      );
      const radius = (innerHeight * camera.projectionMatrix.elements[5] * 0.14) / b.pos.distanceTo(camera.position);
      if (distance < Math.max(17, radius) && distance < min) {
        min = distance;
        closest = i;
      }
    }
    if (closest === index) action();
    else if (closest >= 0) choose(closest);
  }
  el('birdResume').onclick = resume;
  el('birdPause').onclick = () => el('motion').click();
  el('birdBack').onclick = () => choose(index - 1);
  el('birdNext').onclick = () => choose(index + 1);
  el('birdAction').onclick = action;
  el('birdClose').onclick = exit;
  el('scatter').onclick = () => {
    resume();
    flock.scatter();
  };
  return {
    start,
    exit,
    follow,
    tap,
    setWalls(meshes: THREE.Mesh[]) {
      walls = meshes;
    },
    get active() {
      return index >= 0;
    },
  };
}
