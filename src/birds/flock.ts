import * as THREE from 'three';
import { gullBatch } from './gull';

const V = THREE.Vector3;
const { clamp, smoothstep, damp } = THREE.MathUtils;
const count = 7;
const flight = () => ({
  pos: new V(),
  velocity: new V(),
  next: new V(),
  rotation: new THREE.Euler(0, 0, 0, 'YXZ'),
  ridge: -1,
  sitting: false,
  fold: 0,
  panic: 0,
  rest: 0,
  phase: 0,
  status: 'Lượn gió',
});
type Gull = ReturnType<typeof flight>;

export function createFlock(scene: THREE.Scene) {
  const birds = Array.from({ length: count }, flight);
  const near = gullBatch(scene, count, true),
    far = gullBatch(scene, count, false);
  const center = new V(),
    size = new V(),
    goal = new V(),
    away = new V();
  const perches = new Map<number, THREE.Vector3>();
  const buildings: THREE.Box3[] = [];
  const sight = new THREE.Ray();
  const point = new V();
  // Test a short corridor ahead. A distant tower should not force the entire
  // flock to climb vertically when leaving a low roof.
  function highestAhead(b: Gull, destination: THREE.Vector3, ignore = -1) {
    sight.origin.copy(b.pos);
    sight.origin.y = 0;
    sight.direction.subVectors(destination, b.pos);
    sight.direction.y = 0;
    const range = Math.min(10, sight.direction.length());
    sight.direction.normalize();
    let highest = 0;
    buildings.forEach((box, i) => {
      if (i === ignore || box.max.y <= highest) return;
      if (
        box.containsPoint(sight.origin) ||
        (sight.intersectBox(box, point) && point.distanceToSquared(sight.origin) <= range * range)
      )
        highest = box.max.y;
    });
    return highest;
  }
  let active = false,
    ceiling = 0,
    time = 0,
    orbit = 0;
  const scale = (i: number) => 0.88 + 0.055 * (i % 4);
  function takeoff(b: Gull, i: number) {
    if (b.sitting || b.fold > 0.45) {
      b.velocity.set(0, 2.5, 0);
    }
    b.sitting = false;
    b.ridge = -1;
    b.panic = 2.3 + 0.17 * i;
    b.rest = 11 + i;
  }
  function land(b: Gull) {
    let score = Infinity;
    for (const [i, spot] of perches) {
      if (birds.some((other) => other.ridge === i)) continue;
      const cost = spot.distanceTo(b.pos) + 0.7 * (ceiling - spot.y);
      if (cost < score) {
        b.ridge = i;
        score = cost;
      }
    }
    if (b.ridge >= 0) b.panic = 0;
    return b.ridge >= 0;
  }
  function scatter(point?: THREE.Vector3) {
    birds.forEach((b, i) => {
      if (!point || b.pos.distanceToSquared(point) < 26) takeoff(b, i);
    });
  }
  function layout(boxes: THREE.Box3[], ridges: (THREE.Vector3 | undefined)[]) {
    const bounds = new THREE.Box3();
    buildings.length = 0;
    boxes.forEach((box) => {
      bounds.union(box);
      if (!box.isEmpty()) {
        box.expandByScalar(0.33);
        box.min.y = Math.min(0, box.min.y);
      }
      buildings.push(box);
    });
    const first = !active;
    active = !bounds.isEmpty();
    perches.clear();
    if (!active) return;
    bounds.getCenter(center);
    bounds.getSize(size);
    ceiling = bounds.max.y;
    ridges.forEach((spot, i) => {
      if (spot) perches.set(i, spot);
    });
    birds.forEach((b, i) => {
      if (first) {
        Object.assign(b, flight());
        b.pos.set(center.x + (i - 3) * 1.72, ceiling + 1.35 + 0.38 * (i % 3), center.z + size.z * 0.47 + 1 + (i % 2));
        b.velocity.set(3, 0, -0.43);
        b.rotation.y = 1.72;
        b.phase = i * 1.78;
        b.rest = 5 + i * 2.4;
        if (i < 2 && land(b)) {
          b.sitting = true;
          b.velocity.setScalar(0);
          b.fold = 1;
          b.pos.copy(perches.get(b.ridge)!);
          b.pos.y += 0.19 * scale(i);
          b.rotation.y = i === 0 ? -1.1 : 0.84;
        }
      } else if (b.ridge >= 0) {
        const spot = perches.get(b.ridge);
        if (!spot || (b.sitting && spot.distanceToSquared(b.pos) > 0.08)) takeoff(b, i);
      }
      // A new floor can take the entire space formerly occupied by a perched bird.
      // Clear that volume immediately, even when animation is paused.
      if (!b.sitting && b.ridge < 0) {
        for (const box of buildings) {
          if (!box.containsPoint(b.pos)) continue;
          b.pos.y = box.max.y + 0.5;
          b.fold = 0;
          takeoff(b, i);
        }
      }
    });
  }

  // A moving formation around the waterfront, with local alignment and separation.
  // Compute all target velocities before moving any bird.
  function steer(b: Gull, i: number, dt: number, night: number) {
    b.rest -= dt;
    b.panic = Math.max(0, b.panic - dt);
    if (b.sitting && b.rest <= 0 && night < 0.6) takeoff(b, i);
    if (b.sitting) return;
    if (
      b.ridge < 0 &&
      b.panic <= 0 &&
      (b.rest <= 0 || night > 0.68) &&
      (night > 0.68 || birds.filter((o) => o.ridge >= 0).length < 3)
    ) {
      if (!land(b)) b.rest = 4;
    }
    const spot = perches.get(b.ridge);
    if (spot) {
      // Approach above the roof line. Only descend inside the clear ridge column.
      goal.copy(spot);
      const dist = Math.hypot(goal.x - b.pos.x, goal.z - b.pos.z);
      goal.y += 0.19 * scale(i);
      const obstacle = highestAhead(b, spot, b.ridge);
      const clearance = Math.max(0, obstacle + 1.1 - goal.y);
      goal.y += Math.max(clearance * smoothstep(dist, 0.16, 1.5), Math.min(dist * 0.68, 6));
      if (dist < 0.055 && Math.abs(b.pos.y - goal.y) < 0.045) {
        b.sitting = true;
        b.pos.copy(goal);
        b.velocity.setScalar(0);
        b.rest = 9 + i * 1.4;
        return;
      }
      b.next.subVectors(goal, b.pos).multiplyScalar(2.25).clampLength(0, 4.8);
      if (dist > 1.5 && b.pos.y < obstacle + 0.68) b.next.set(0, 3.4, 0);
      return;
    }
    const a = orbit + (i - 3) * 0.148 + 0.044 * Math.sin(time * 0.82 + i);
    const rx = Math.max(6, size.x * 0.57) + 1.3 * Math.sin(time * 0.37 + i * 3);
    const rz = Math.max(5, size.z * 0.57) + 1.5 * Math.sin(time * 0.39 + i);
    goal.set(
      center.x + rx * Math.sin(a),
      ceiling + 2.22 + 0.92 * Math.sin(2 * a + i * 0.71) + 0.32 * Math.sin(time * 0.82 + i),
      center.z + rz * Math.cos(a) + 1.63 * Math.sin(2 * a),
    );
    const obstacle = highestAhead(b, goal);
    // Rise sharply only for an obstruction directly ahead, otherwise climb
    // while flying towards the flock.
    if (b.pos.y < obstacle + 0.72) {
      b.next.set(0, 3.6, 0);
      return;
    }
    goal.y = Math.max(obstacle + 1.25, goal.y - (ceiling - obstacle) * 0.48);
    b.next.subVectors(goal, b.pos).multiplyScalar(0.94);
    b.next.x += 3.5 * Math.cos(a);
    b.next.z -= 3.5 * Math.sin(a);
    for (const other of birds) {
      if (other === b || other.ridge >= 0) continue;
      away.subVectors(b.pos, other.pos);
      const d = away.lengthSq();
      if (d < 4.4) b.next.addScaledVector(away, (4.4 - d) / Math.max(d, 0.12));
      if (d < 16) b.next.lerp(other.velocity, 0.048);
    }
    if (b.panic > 0) {
      const kick = Math.min(1, b.panic);
      b.next.x += Math.sin(i * 2.4) * kick * 5;
      b.next.z += Math.cos(i * 2.4) * kick * 5;
      b.next.y += 3.2 * kick;
    }
    b.next.clampLength(2.5, b.panic > 0 ? 6.6 : 4.7);
    if (b.pos.y < obstacle + 1.25) b.next.y = Math.max(0.8, b.next.y);
  }
  function animate(dt: number, night: number, camera: THREE.PerspectiveCamera) {
    if (active) {
      time += dt;
      orbit += (dt * 3.4) / Math.max(6, (size.x + size.z) * 0.285);
      if (dt > 0) birds.forEach((b, i) => steer(b, i, dt, night));
      birds.forEach((b, i) => {
        const v = b.velocity;
        if (!b.sitting) {
          v.lerp(b.next, 1 - Math.exp(-(b.ridge >= 0 ? 6 : 2.8) * dt));
          b.pos.addScaledVector(v, dt);
        }
        const speed = Math.hypot(v.x, v.z);
        const yaw = speed > 0.2 ? Math.atan2(v.x, v.z) : b.rotation.y;
        const turn = Math.atan2(Math.sin(yaw - b.rotation.y), Math.cos(yaw - b.rotation.y));
        b.rotation.y += turn * (1 - Math.exp(-5 * dt));
        b.rotation.z = damp(b.rotation.z, clamp(-turn * 1.46, -0.66, 0.66), 4, dt);
        b.rotation.x = damp(b.rotation.x, clamp(-v.y * 0.105, -0.38, 0.19), 6, dt);
        const target = perches.get(b.ridge);
        const landing = target && b.pos.distanceToSquared(target) < 0.22;
        b.fold = damp(b.fold, b.sitting ? 1 : landing ? 0.44 : 0, 7, dt);
        const flap = b.sitting
          ? 0
          : b.panic > 0 || b.ridge >= 0
            ? 1
            : smoothstep(Math.sin(time * 1.18 + i * 1.74) + 0.27 * v.y, -0.25, 0.55);
        b.phase += dt * (b.panic > 0 ? 18 : 12 + i * 0.31);
        const stroke = flap * 0.94 * Math.sin(b.phase) + 0.04 * Math.sin(time * 1.5 + i);
        const flex = flap * 0.46 * Math.max(0, Math.cos(b.phase));
        const turnHead = (b.sitting ? 0.6 : 0.11) * Math.sin(time * 1.55 + i) * Math.cos(time * 0.82);
        b.status = b.sitting
          ? 'Đậu trên mái'
          : b.panic > 0
            ? 'Cất cánh'
            : b.ridge >= 0
              ? 'Hạ cánh'
              : flap > 0.4
                ? 'Vỗ cánh'
                : 'Lượn gió';
        const pixels =
          (innerHeight * camera.projectionMatrix.elements[5] * 0.72) / Math.max(0.1, b.pos.distanceTo(camera.position));
        (pixels > 154 ? near : far).add(b.pos, b.rotation, scale(i), stroke, flex, b.fold, turnHead);
      });
    }
    near.flush();
    far.flush();
  }
  return {
    birds,
    layout,
    animate,
    scatter,
    get active() {
      return active;
    },
    toggle(i: number) {
      const b = birds[i];
      if (b.ridge >= 0) {
        takeoff(b, i);
        return true;
      }
      return land(b);
    },
  };
}
export type Flock = ReturnType<typeof createFlock>;
