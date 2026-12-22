import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Flock } from './flock';

export function birdwatch(
  flock: Flock,
  camera: THREE.PerspectiveCamera,
  orbit: OrbitControls,
  toast: (s: string) => void,
) {
  const el = (id: string) => document.getElementById(id)!;
  const saved = { pos: new THREE.Vector3(), target: new THREE.Vector3(), near: 0, min: 0, angle: 0 };
  const offset = new THREE.Vector3();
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
  function choose(i: number) {
    index = (i + flock.birds.length) % flock.birds.length;
    const bird = flock.birds[index];
    el('birdName').textContent = 'Hải âu ' + (index + 1) + ' / ' + flock.birds.length;
    const distance = bird.sitting ? 2.05 : 3.15;
    const angle = bird.rotation.y + (bird.rotation.y > 0 ? -0.84 : 0.84);
    offset
      .set(Math.sin(angle), bird.sitting ? 0.41 : 0.36, Math.cos(angle))
      .setLength(distance / Math.min(1, camera.aspect));
    orbit.target.copy(bird.pos);
    camera.position.copy(orbit.target).add(offset);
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
        toast('Xây một bến hoặc căn nhà để đón hải âu');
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
    choose(i);
  }
  function follow(motion: boolean) {
    if (index < 0) return;
    if (!flock.active) {
      exit();
      return;
    }
    const b = flock.birds[index];
    offset.subVectors(b.pos, orbit.target);
    camera.position.add(offset);
    orbit.target.copy(b.pos);
    orbit.update();
    clearSight(b.pos);
    const action = b.ridge >= 0 ? 'Cất cánh' : 'Đậu mái';
    el('birdPause').hidden = !motion;
    el('birdResume').hidden = motion;
    const status = motion ? b.status : 'Tạm dừng';
    if (el('birdAction').textContent !== action) el('birdAction').textContent = action;
    if (el('birdState').textContent !== status) el('birdState').textContent = status;
  }
  function resume() {
    if (el('motion').ariaPressed === 'false') el('motion').click();
  }
  function action() {
    if (index < 0) return;
    resume();
    if (!flock.toggle(index)) toast('Chưa có sống mái trống để đậu');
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
    toast('Đàn chim tung cánh');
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
