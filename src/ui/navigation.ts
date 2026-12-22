import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

type Pointer = { x: number; y: number; button: number; tap: boolean };
const movement = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight'];
const clamp = THREE.MathUtils.clamp;

export function navigation(
  camera: THREE.PerspectiveCamera,
  orbit: OrbitControls,
  canvas: HTMLCanvasElement,
  land: (e: PointerEvent) => THREE.Vector3 | null,
  changed: (free: boolean) => void,
) {
  const start = camera.position.clone();
  const fov = camera.fov,
    near = camera.near,
    streetFov = 64;
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const keys = new Set<string>();
  const pointers = new Map<number, Pointer>();
  const delta = new THREE.Vector3(),
    forward = new THREE.Vector3(),
    right = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  let walls: THREE.Mesh[] = [];
  let free = false;

  function clear() {
    keys.clear();
    pointers.clear();
  }

  // Keep the target at roughly the same apparent size with the wider street lens.
  function enterView() {
    const distance = orbit.getDistance();
    const ratio = Math.tan(THREE.MathUtils.degToRad(fov / 2)) / Math.tan(THREE.MathUtils.degToRad(streetFov / 2));
    const travel = Math.min(distance * (1 - ratio), distance - 9);
    ray.set(camera.position, camera.getWorldDirection(forward));
    ray.far = travel + 4;
    const obstacle = ray.intersectObjects(walls, false)[0];
    const advance = obstacle ? Math.min(travel, obstacle.distance - 4) : travel;
    camera.position.addScaledVector(forward, Math.max(0, advance));
    camera.position.y = Math.max(0.38, camera.position.y);
  }

  function setFree(value: boolean) {
    if (free === value) return;
    clear();
    free = value;
    orbit.enabled = !free;
    if (free) {
      start.copy(camera.position);
      angles.setFromQuaternion(camera.quaternion, 'YXZ');
      enterView();
    } else {
      // Consume any remaining orbit inertia without changing the saved framing.
      const savedTarget = orbit.target.clone();
      orbit.enableDamping = false;
      orbit.update();
      orbit.enableDamping = true;
      orbit.target.copy(savedTarget);
      camera.position.copy(start);
      camera.lookAt(orbit.target);
    }
    camera.fov = free ? streetFov : fov;
    camera.near = free ? 0.045 : near;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    changed(free);
  }

  function look(yaw: number, pitch: number) {
    angles.y += yaw;
    angles.x = clamp(angles.x + pitch, -1.54, 1.54);
    camera.quaternion.setFromEuler(angles);
  }

  function axes() {
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    right.crossVectors(forward, camera.up);
  }

  // Sweep the path against the same distorted building volumes used for picking.
  // Keep a small clearance, then slide along the wall instead of freezing diagonally.
  function move(step: THREE.Vector3) {
    const position = camera.position;
    const limit = orbit.maxDistance;
    step.y = clamp(position.y + step.y, 0.38, limit) - position.y;
    step.x = clamp(position.x + step.x, -limit, limit) - position.x;
    step.z = clamp(position.z + step.z, -limit, limit) - position.z;
    for (let i = 0; i < 2 && step.lengthSq() > 1e-10; i++) {
      const length = step.length();
      ray.set(position, step.normalize());
      ray.far = length + 0.32;
      const hit = ray.intersectObjects(walls, false)[0];
      if (!hit?.face) {
        position.addScaledVector(step, length);
        break;
      }
      const travel = Math.max(0, hit.distance - 0.32);
      position.addScaledVector(step, travel);
      step.multiplyScalar(length - travel).projectOnPlane(hit.face.normal);
    }
    position.y = Math.max(0.38, position.y);
  }

  const scale = () => clamp(camera.position.y * 0.55, 1.4, 36);
  function dolly(amount: number) {
    move(camera.getWorldDirection(delta).multiplyScalar(amount * scale()));
  }
  function pan(dx: number, dy: number) {
    axes();
    delta.copy(right).multiplyScalar(-dx);
    delta.y = dy;
    move(delta.multiplyScalar((2 * scale()) / canvas.clientHeight));
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!free) return;
    canvas.setPointerCapture(e.pointerId);
    for (const p of pointers.values()) p.tap = false;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button, tap: !pointers.size });
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (p.tap && Math.hypot(dx, dy) < 5) return;
    p.tap = false;
    if (pointers.size === 2) {
      const other = [...pointers.values()].find((v) => v !== p)!;
      const distance = Math.hypot(other.x - p.x, other.y - p.y);
      const next = Math.hypot(other.x - e.clientX, other.y - e.clientY);
      pan(dx * 0.5, dy * 0.5);
      if (distance > 12 && next > 12) dolly(2 * Math.log(next / distance));
    } else if (pointers.size === 1) {
      if (p.button === 0) {
        const sensitivity = Math.PI / Math.min(canvas.clientWidth, canvas.clientHeight);
        look(-dx * sensitivity, -dy * sensitivity);
      } else pan(dx, dy);
    }
    p.x = e.clientX;
    p.y = e.clientY;
  });
  canvas.addEventListener('pointerup', (e) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!p?.tap || p.button !== 0 || Math.hypot(e.clientX - p.x, e.clientY - p.y) >= 5) return;
    camera.updateMatrixWorld();
    const spot = land(e);
    if (!spot) return;
    camera.position.copy(spot);
    look(0, 0.12 - angles.x);
  });
  canvas.addEventListener('lostpointercapture', (e) => pointers.delete(e.pointerId));
  canvas.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!free) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
      dolly(clamp(-e.deltaY * unit * (e.ctrlKey ? 0.025 : 0.003), -1, 1));
    },
    { passive: false },
  );

  window.addEventListener('blur', clear);
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !movement.includes(e.code)) return;
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  const held = (code: string) => Number(keys.has(code));
  function update(dt: number) {
    if (!free) orbit.update();
    const x = held('KeyD') - held('KeyA');
    const z = held('KeyW') - held('KeyS');
    const y = held('KeyE') - held('KeyQ');
    if (!x && !y && !z) return;
    axes();
    delta.copy(right).multiplyScalar(x).addScaledVector(forward, z);
    delta.y = y;
    const speed = free ? Math.max(3.6, scale() * 1.6) : Math.max(5, orbit.getDistance() * 0.36);
    delta.setLength(speed * dt * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.5 : 1));
    if (free) move(delta);
    else {
      orbit.target.add(delta);
      camera.position.add(delta);
    }
  }

  return {
    get free() {
      return free;
    },
    setFree,
    update,
    setWalls(meshes: THREE.Mesh[]) {
      walls = meshes;
    },
  };
}
