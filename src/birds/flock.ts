import type { Footprint } from '../render/contact';
import { wind } from '../environment/wind';
import * as THREE from 'three';
import { waterline } from '../environment/sea';
import { rng } from '../render/kit';
import { FLOCK_SIZE, newBird, resting, type Bird } from './bird';
import { gullBatch } from './gull';
import { chooseGate, glidePath, type Perch } from './landing';
import { angleTo, moveBody, turnTo } from './motion';
import { LOOKS, STANDING } from './plumage';
import { loadGulls } from './sculpted';
import { createSkyline } from './skyline';

const V = THREE.Vector3;
const { clamp, damp } = THREE.MathUtils;
/** Usual flying speed, in world units a second. */
const PACE = 4.3;
/** Birds of a feather: loose groups that share a way round the town. */
const GROUPS = 3;
/** Clear air kept above roofs, and above the waves when skimming them. */
const CLEARANCE = 1.05,
  SKIM = 0.4;
/** A resting gull this close to building work flies off. */
const STARTLE = 5.1;
/** Share of the flock that may rest at once by day. */
const RESTING = 0.45;
/** Middle of the body above the water while swimming. */
const FLOAT = 0.045;
/** Units a second by which a storm carries off a bird in the air, and the force of the wind that counts as fresh. */
const DRIFT = 1.3,
  FRESH = 0.3;
/** Stands for the cell of a perch outside the town. */
const GUEST = 1e6;
/** Wider than this on screen, in pixels, a bird is drawn with every feather. */
const CLOSE = 70;

/** `onReady` is called once the birds can be seen. */
export function createFlock(scene: THREE.Scene, onReady: () => void) {
  const sizes = LOOKS.map((l) => l.size);
  const birds = Array.from({ length: FLOCK_SIZE }, (_, i) => newBird(i, sizes));
  // They think and move from the start, and show as soon as their shape has arrived.
  let near: ReturnType<typeof gullBatch> | undefined, far: typeof near;
  void loadGulls().then((shape) => {
    near = gullBatch(scene, FLOCK_SIZE, shape.near);
    far = gullBatch(scene, FLOCK_SIZE, shape.far);
    onReady();
  });
  const random = rng(8117);
  const skyline = createSkyline(waterline);
  const center = new V(),
    size = new V(),
    before = new V();
  let perches: Perch[] = [],
    /** Places that are only there for a while, such as the poles beside the train. */
    guests: Perch[] = [],
    boats: THREE.Vector3[] = [];
  let active = false,
    ceiling = 0,
    time = 0;
  const leaders = Array.from({ length: GROUPS }, (_, g) => ({ pos: new V(), yaw: 0, angle: g * 2.1 }));
  const reach = () => Math.max(7, 0.34 * (size.x + size.z)) + 2.5;

  // ---------- Decisions ----------
  function takeoff(b: Bird, from?: THREE.Vector3) {
    if (resting(b) || b.mode === 'final') {
      b.climb = 2.4;
      b.speed = 1.5;
      b.burst = 1.5 + 0.5 * random();
      // Leave towards open air, away from whatever startled it.
      let best = Infinity,
        way = b.rotation.y;
      for (let n = 0; n < 12; n++) {
        const yaw = b.rotation.y + (n * Math.PI) / 6;
        const wall = Math.max(0, skyline.ahead(b.pos.x, b.pos.z, yaw, 6, 1.6) - b.pos.y);
        const towards = from ? Math.cos(angleTo(yaw, Math.atan2(from.x - b.pos.x, from.z - b.pos.z))) : 0;
        const cost = 2 * wall + 1.6 * towards + 0.35 * Math.abs(angleTo(b.rotation.y, yaw));
        if (cost < best) [best, way] = [cost, yaw];
      }
      b.goal.set(b.pos.x + 9 * Math.sin(way), b.pos.y + 4, b.pos.z + 9 * Math.cos(way));
    } else b.burst = Math.max(b.burst, 0.9);
    b.mode = 'cruise';
    b.perch = b.path = undefined;
    b.timer = 12 + 14 * random();
  }

  const taken = (p: Perch) => birds.some((o) => o.perch && o.perch.spot.distanceToSquared(p.spot) < 0.3);
  function headFor(b: Bird, perch: Perch) {
    b.perch = perch;
    const { gate, yaw } = chooseGate(b.pos, perch.spot, skyline);
    b.gate.copy(gate);
    b.approach = yaw;
    b.mode = 'gate';
    b.timer = 13;
  }
  function land(b: Bird) {
    const free = perches.filter((p) => !taken(p));
    if (!free.length) return false;
    // One of the closest few, so that the flock does not always fill the same roofs.
    free.sort((p, q) => p.spot.distanceTo(b.pos) - q.spot.distanceTo(b.pos));
    headFor(b, free[Math.floor(random() ** 1.6 * Math.min(6, free.length))]);
    return true;
  }
  /** Finds open water beside the town, away from the boats. */
  function settleOnWater(b: Bird) {
    for (let n = 0; n < 14; n++) {
      const a = 6.28 * random(),
        r = 0.55 + 0.4 * random();
      const x = center.x + (size.x * r + 1.5) * Math.sin(a),
        z = center.z + (size.z * r + 1.5) * Math.cos(a);
      const dry = [0, 1, 2, 3].some(
        (d) => skyline.at(x + 1.3 * Math.sin(d * 1.57), z + 1.3 * Math.cos(d * 1.57)) > waterline,
      );
      const spot = new V(x, waterline, z);
      if (dry || boats.some((p) => p.distanceToSquared(spot) < 6)) continue;
      const perch: Perch = { cell: -1, spot };
      if (taken(perch)) continue;
      headFor(b, perch);
      return true;
    }
    return false;
  }
  function decide(b: Bird, night: number) {
    const resters = birds.filter((o) => o.perch).length;
    b.timer = 9 + 9 * random();
    if (night > 0.68) {
      if (!land(b)) settleOnWater(b);
      return;
    }
    const dice = random();
    if (dice < 0.42 && resters < RESTING * FLOCK_SIZE) {
      if (dice < 0.12 ? settleOnWater(b) : land(b)) return;
    }
    if (dice < 0.62) {
      b.mode = 'soar';
      const a = 6.28 * random();
      b.gate.set(center.x + 0.3 * size.x * Math.sin(a), 0, center.z + 0.3 * size.z * Math.cos(a));
      b.timer = 14 + 10 * random();
    } else if (dice < 0.8) {
      // A long low run beside the town.
      b.mode = 'skim';
      const a = Math.atan2(b.pos.x - center.x, b.pos.z - center.z) + (random() < 0.5 ? 1.5 : -1.5);
      const r = reach() + 3;
      b.gate.set(center.x + r * Math.sin(a), waterline + SKIM, center.z + r * Math.cos(a));
      b.timer = 9;
    } else b.mode = 'cruise';
  }

  // ---------- Flying ----------
  function lead(dt: number) {
    leaders.forEach((l, g) => {
      const way = g % 2 ? -1 : 1,
        r = reach() * (0.86 + 0.24 * Math.sin(0.11 * time + 2.2 * g)) + 1.4 * g;
      l.angle += (way * PACE * dt) / r;
      const x = center.x + r * Math.sin(l.angle) + 2 * Math.sin(0.23 * time + g),
        z = center.z + r * Math.cos(l.angle) + 2 * Math.sin(0.19 * time + 2 * g);
      const high = [ceiling + 1.6, 2.6 + 0.62 * ceiling, 2.2 + 0.3 * ceiling][g];
      l.pos.set(x, high + 0.7 * Math.sin(0.31 * time + 3 * g), z);
      l.yaw = l.angle + (way * Math.PI) / 2;
    });
  }
  function aim(b: Bird, i: number, dt: number) {
    if (b.burst > 0.5) return;
    if (b.mode === 'soar') {
      const a = Math.atan2(b.pos.x - b.gate.x, b.pos.z - b.gate.z) + 0.85,
        r = 3 + 0.5 * (i % 4);
      b.gate.y = Math.max(b.gate.y, b.pos.y);
      b.gate.y = Math.min(ceiling + 8, b.gate.y + 0.55 * dt);
      b.goal.set(b.gate.x + r * Math.sin(a), b.gate.y, b.gate.z + r * Math.cos(a));
    } else if (b.mode === 'skim' || b.mode === 'gate') b.goal.copy(b.gate);
    else {
      const l = leaders[i % GROUPS],
        rank = Math.floor(i / GROUPS),
        side = (rank % 2 ? -1 : 1) * 1.15 * Math.ceil(rank / 2),
        behind = 3.2 - 1.25 * rank;
      b.goal.set(
        l.pos.x + behind * Math.sin(l.yaw) + side * Math.cos(l.yaw),
        l.pos.y + 0.5 * Math.sin(0.7 * time + 2 * i),
        l.pos.z + behind * Math.cos(l.yaw) - side * Math.sin(l.yaw),
      );
    }
  }
  const TURNS = [0, 0.45, -0.45, 0.95, -0.95, 1.6, -1.6];
  function fly(b: Bird, dt: number) {
    let dx = b.goal.x - b.pos.x,
      dz = b.goal.z - b.pos.z;
    const distance = Math.hypot(dx, dz);
    for (const o of birds) {
      // Room for the wings of the others.
      if (o === b || resting(o)) continue;
      const d2 = o.pos.distanceToSquared(b.pos);
      if (d2 > 3.2) continue;
      const push = (2.6 * (3.2 - d2)) / Math.max(0.2, d2);
      dx += (b.pos.x - o.pos.x) * push;
      dz += (b.pos.z - o.pos.z) * push;
    }
    const wanted = Math.atan2(dx, dz);
    // Go round what cannot be climbed over in time.
    const margin = b.mode === 'skim' ? SKIM : CLEARANCE,
      sight = 3 + 1.4 * b.speed;
    let yaw = wanted,
      floor = -Infinity,
      best = Infinity;
    for (const turn of TURNS) {
      const top = skyline.ahead(b.pos.x, b.pos.z, wanted + turn, Math.min(sight, distance + 2), 0.8);
      const cost =
        Math.abs(turn) +
        0.55 * Math.max(0, top + margin - b.pos.y) +
        0.12 * Math.abs(angleTo(b.rotation.y, wanted + turn));
      if (cost < best) {
        best = cost;
        yaw = wanted + turn;
        floor = top + margin;
      }
    }
    turnTo(b, yaw, b.burst > 0 ? 3.4 : 1.55, dt);
    const here = skyline.at(b.pos.x, b.pos.z);
    const high = Math.max(b.goal.y, floor, here + 0.6);
    const rise = b.burst > 0.4 ? 2.5 : clamp(1.1 * (high - b.pos.y), -1.9, 2.4);
    b.climb = damp(b.climb, rise, 2.6, dt);
    let pace = PACE + (b.mode === 'soar' ? -0.7 : b.mode === 'skim' ? 0.9 : 0);
    if (b.mode === 'cruise' && b.burst <= 0)
      pace += clamp(0.3 * (distance * Math.cos(angleTo(b.rotation.y, wanted)) - 3), -0.9, 1.9);
    // Height buys speed and climbing costs it.
    pace -= 0.45 * b.climb;
    b.speed = damp(b.speed, clamp(pace, 2.6, 7), 1.5, dt);
    b.velocity.set(b.speed * Math.sin(b.rotation.y), b.climb, b.speed * Math.cos(b.rotation.y));
    // Birds up in the air are carried along by the wind.
    if (b.mode === 'soar' || b.mode === 'cruise') {
      const { x, y, z } = wind.value;
      b.velocity.x += DRIFT * z * x;
      b.velocity.z += DRIFT * z * y;
    }
    b.pos.addScaledVector(b.velocity, dt);
    // Never through a roof, not even one that has just been built.
    if (b.pos.y < here + 0.35) b.pos.y = Math.min(here + 0.35, b.pos.y + 5 * dt);
  }
  const restingHeight = (b: Bird) => (b.perch!.cell < 0 ? FLOAT : STANDING) * b.size;

  function step(b: Bird, i: number, dt: number, night: number) {
    b.timer -= dt;
    b.burst = Math.max(0, b.burst - dt);
    if (b.mode === 'perched' || b.mode === 'afloat') {
      if (b.timer <= 0 && night < 0.6) {
        takeoff(b);
        return;
      }
      b.speed = b.climb = 0;
      b.velocity.set(0, 0, 0);
      const { spot, facing } = b.perch!;
      if (b.mode === 'afloat') {
        // Ride the waves and drift about.
        b.rotation.y += 0.12 * Math.sin(0.4 * time + i) * dt;
        spot.x += 0.05 * Math.sin(b.rotation.y) * dt;
        spot.z += 0.05 * Math.cos(b.rotation.y) * dt;
        b.pos.set(spot.x, spot.y + restingHeight(b) + 0.022 * Math.sin(1.9 * time + 2 * i), spot.z);
        b.rotation.z = 0.05 * Math.sin(1.4 * time + i);
      } else {
        const { x, y, z } = wind.value;
        if (facing !== undefined) b.turning = clamp(3 * angleTo(b.rotation.y, facing), -2.4, 2.4);
        // In a fresh wind a gull turns its bill into it.
        else if (z > FRESH) b.turning = clamp(2 * angleTo(b.rotation.y, Math.atan2(-x, -y)), -1.2, 1.2);
        else b.turning = 0;
        b.rotation.y += b.turning * dt;
        b.pos.copy(spot);
        b.pos.y += restingHeight(b);
      }
      return;
    }
    if (b.mode === 'final') {
      b.clock += dt;
      before.copy(b.pos);
      b.path!.at(b.clock, b.pos);
      if (dt > 0) {
        b.velocity.subVectors(b.pos, before).divideScalar(dt);
        b.speed = Math.hypot(b.velocity.x, b.velocity.z);
        b.climb = b.velocity.y;
        if (b.speed > 0.35) turnTo(b, Math.atan2(b.velocity.x, b.velocity.z), 5, dt);
      }
      if (b.clock < b.path!.seconds) return;
      b.path = undefined;
      b.mode = b.perch!.cell < 0 ? 'afloat' : 'perched';
      b.timer = 14 + 22 * random();
      b.gaze.time = 0.7;
      return;
    }
    const wantsRoost = night > 0.68 && b.mode !== 'gate' && b.burst <= 0;
    if (b.timer <= 0 || wantsRoost) decide(b, night);
    if (b.mode === 'skim' && Math.hypot(b.gate.x - b.pos.x, b.gate.z - b.pos.z) < 2.5) b.mode = 'cruise';
    if (b.mode === 'gate') {
      const away = Math.hypot(b.gate.x - b.pos.x, b.gate.z - b.pos.z);
      if (away < 2.2 || (away < 5 && b.timer < 4)) {
        const spot = before.copy(b.perch!.spot);
        spot.y += restingHeight(b);
        b.path = glidePath(b.pos, b.velocity, spot, b.approach, skyline);
        b.clock = 0;
        b.mode = 'final';
        return;
      }
    }
    aim(b, i, dt);
    fly(b, dt);
  }

  // ---------- The town has changed ----------
  function layout(boxes: THREE.Box3[], spots: Perch[], moored: THREE.Vector3[]) {
    const bounds = new THREE.Box3();
    const solid = boxes.filter((box) => !box.isEmpty());
    for (const box of solid) bounds.union(box);
    const first = !active;
    active = !bounds.isEmpty();
    perches = spots;
    boats = moored;
    if (!active) return;
    skyline.rebuild(solid, bounds);
    bounds.getCenter(center);
    bounds.getSize(size);
    ceiling = bounds.max.y;
    if (first) {
      lead(0);
      birds.forEach((old, i) => {
        const b = Object.assign(old, newBird(i, sizes));
        const l = leaders[i % GROUPS],
          rank = Math.floor(i / GROUPS);
        b.pos.set(l.pos.x - 1.4 * rank * Math.sin(l.yaw), l.pos.y + 0.3 * rank, l.pos.z - 1.4 * rank * Math.cos(l.yaw));
        b.rotation.y = l.yaw;
        // Some are already at rest, the first one on a roof.
        if (i % 4 !== 0) return;
        const free = perches.filter((p) => !taken(p));
        const perch = i ? free[Math.floor(random() * free.length)] : free[0];
        if (!perch) return;
        b.perch = perch;
        b.mode = 'perched';
        b.pose.fold = b.pose.neck = 1;
        b.rotation.set(-0.2, perch.facing ?? [-1.1, 0.84, 2.2, 0.2][i / 4], 0);
        b.pose.legs = 0.2;
        b.pose.headPitch = 0.17;
        b.pos.copy(perch.spot);
        b.pos.y += restingHeight(b);
        b.timer = 9 + 6 * i;
      });
      return;
    }
    for (const b of birds) {
      if (b.perch) {
        const now =
          b.perch.cell < 0
            ? skyline.at(b.perch.spot.x, b.perch.spot.z) <= waterline && b.perch
            : [...perches, ...guests].find((p) => p.spot.distanceToSquared(b.perch!.spot) < 0.01);
        if (now) b.perch = now;
        else {
          const sat = resting(b);
          takeoff(b, sat ? b.perch.spot : undefined);
        }
      }
      // A new floor can fill the place of a bird. Clear it at once, even with the animation paused.
      const top = skyline.at(b.pos.x, b.pos.z);
      if (!resting(b) && b.mode !== 'final' && b.pos.y < top + 0.1) b.pos.y = top + 0.4;
    }
  }

  function animate(dt: number, night: number, camera: THREE.PerspectiveCamera) {
    if (active) {
      time += dt;
      if (dt > 0) {
        lead(dt);
        birds.forEach((b, i) => {
          step(b, i, dt, night);
          moveBody(b, dt, time, night, random);
        });
      }
      for (const b of birds) {
        const pixels =
          (innerHeight * camera.projectionMatrix.elements[5] * 0.72) / Math.max(0.1, b.pos.distanceTo(camera.position));
        (pixels > CLOSE ? near : far)?.add(b.pos, b.rotation, b.look, b.size, b.pose);
      }
    }
    near?.flush();
    far?.flush();
  }
  return {
    birds,
    layout,
    animate,
    /** Where birds stand on something solid, for the shade at their feet. */
    landed: (): Footprint[] =>
      birds.flatMap((b) =>
        b.mode === 'perched' && b.perch!.cell >= 0
          ? [{ spot: b.perch!.spot, wide: 0.02, deep: 0.16 * b.size, turn: b.rotation.y }]
          : [],
      ),
    /** Calls the nearest birds in the air to places that will soon be gone again. */
    invite(spots: THREE.Vector3[]) {
      guests = spots.map((spot, n) => ({ cell: GUEST, spot, facing: 1.2 * n }));
      for (const perch of guests) {
        const free = birds.filter((b) => !b.perch && b.burst <= 0);
        const b = free.sort((p, q) => p.pos.distanceTo(perch.spot) - q.pos.distanceTo(perch.spot))[0];
        if (!b) return;
        headFor(b, perch);
        // It is a long way out to sea.
        b.timer = 40;
      }
    },
    /** Those places are about to go: up and away. */
    dismiss(from: THREE.Vector3) {
      for (const b of birds) if (b.perch?.cell === GUEST) takeoff(b, from);
      guests = [];
    },
    /** Sends up the birds near a point. */
    scatter(point: THREE.Vector3) {
      for (const b of birds) if (b.pos.distanceTo(point) < STARTLE) takeoff(b, point);
    },
  };
}
