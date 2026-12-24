import { blossom, flowerBed } from './flowers';
import { GOLDEN, UP, V, across, type Sprout, type V3 } from './sprout';

/** Height of the lawn a tree stands on, and how far its crown may reach towards the houses. */
const GROUND = 0.25,
  REACH = 1.08;
/** Broad leaves on each twig that line the inside of a crown. */
const LINING = 8;

/** How a tree with branches grows. Lengths are world units, angles are in radians from the parent. */
interface Habit {
  trunk: number;
  thick: number;
  bark: string;
  /** Bend of the trunk. */
  twist: number;
  /** Limbs from the trunk, boughs from a limb, twigs from a bough. */
  forks: [number, number, number];
  /** Share of the trunk below the first limb. */
  bare: number;
  limb: number;
  angle: number;
  /** Pull towards the sky, or towards the ground below zero. */
  rise: number;
  leaf: [length: number, width: number];
  leaves: number;
  greens: string[];
  /** Share of leaves replaced by blossom, and its colours. */
  bloom?: [share: number, size: number, inner: string, rim: string];
  fruit?: [count: number, size: number, colour: string];
  /** Flattens the crown, as on a stone pine. */
  flat?: number;
}

const HABITS: Record<string, Habit> = {
  oak: {
    trunk: 1.25,
    thick: 0.105,
    bark: '#7d5a42',
    twist: 0.1,
    forks: [9, 4, 3],
    bare: 0.5,
    limb: 0.66,
    angle: 1.0,
    rise: 0.16,
    leaf: [0.145, 0.042],
    leaves: 22,
    greens: ['#3f8a3c', '#5ba343', '#79b84a', '#2f7440'],
  },
  linden: {
    trunk: 1.6,
    thick: 0.085,
    bark: '#8a6b52',
    twist: 0.05,
    forks: [12, 3, 3],
    bare: 0.4,
    limb: 0.52,
    angle: 0.8,
    rise: 0.26,
    leaf: [0.125, 0.048],
    leaves: 23,
    greens: ['#7fbb45', '#9bcc55', '#63a544', '#b3d964'],
  },
  cherry: {
    trunk: 0.95,
    thick: 0.09,
    bark: '#6b4640',
    twist: 0.16,
    forks: [8, 4, 3],
    bare: 0.62,
    limb: 0.8,
    angle: 0.85,
    rise: 0.1,
    leaf: [0.11, 0.03],
    leaves: 18,
    greens: ['#8fb457', '#a7683f'],
    bloom: [0.86, 0.062, '#e8639a', '#ffcbdf'],
  },
  pear: {
    trunk: 1.35,
    thick: 0.075,
    bark: '#76604f',
    twist: 0.08,
    forks: [9, 4, 3],
    bare: 0.45,
    limb: 0.6,
    angle: 0.66,
    rise: 0.3,
    leaf: [0.12, 0.036],
    leaves: 17,
    greens: ['#74b04b', '#93c45a'],
    bloom: [0.66, 0.056, '#f3dfb4', '#ffffff'],
  },
  jacaranda: {
    trunk: 1.2,
    thick: 0.085,
    bark: '#7a6455',
    twist: 0.14,
    forks: [8, 4, 3],
    bare: 0.6,
    limb: 0.74,
    angle: 1.02,
    rise: 0.13,
    leaf: [0.13, 0.026],
    leaves: 18,
    greens: ['#6fa64c', '#86b85c'],
    bloom: [0.78, 0.062, '#6d4fc2', '#b99cf2'],
  },
  orange: {
    trunk: 0.95,
    thick: 0.07,
    bark: '#86654a',
    twist: 0.07,
    forks: [10, 4, 3],
    bare: 0.55,
    limb: 0.54,
    angle: 0.95,
    rise: 0.2,
    leaf: [0.125, 0.038],
    leaves: 21,
    greens: ['#2f7f3d', '#42943f', '#5fae48'],
    bloom: [0.06, 0.04, '#f5e6b0', '#ffffff'],
    fruit: [17, 0.062, '#ff9420'],
  },
  olive: {
    trunk: 0.9,
    thick: 0.12,
    bark: '#8d7c69',
    twist: 0.3,
    forks: [8, 4, 3],
    bare: 0.55,
    limb: 0.7,
    angle: 0.95,
    rise: 0.12,
    leaf: [0.13, 0.02],
    leaves: 26,
    greens: ['#7f9f70', '#a3ba8c', '#668a62', '#bccaa4'],
  },
  maple: {
    trunk: 1.2,
    thick: 0.085,
    bark: '#6f5146',
    twist: 0.1,
    forks: [10, 4, 3],
    bare: 0.48,
    limb: 0.64,
    angle: 0.95,
    rise: 0.18,
    leaf: [0.115, 0.046],
    leaves: 23,
    greens: ['#e2562b', '#f58a2e', '#cf3b2e', '#f9b23c'],
  },
  pine: {
    trunk: 1.95,
    thick: 0.095,
    bark: '#96613f',
    twist: 0.14,
    forks: [10, 4, 3],
    bare: 0.8,
    limb: 0.74,
    angle: 1.18,
    rise: 0.1,
    leaf: [0.15, 0.012],
    leaves: 34,
    greens: ['#2f7a48', '#478f4d', '#63a556'],
    flat: 0.55,
  },
};

/** A branch that bends a little at every step. Returns the points it passes. */
function bough(s: Sprout, from: V3, dir: V3, length: number, wander: number, rise: number, steps = 4) {
  const points = [from.clone()],
    heading = dir.clone().normalize();
  for (let n = 0; n < steps; n++) {
    heading.x += s.between(-wander, wander);
    heading.z += s.between(-wander, wander);
    heading.y += rise;
    heading.normalize();
    points.push(points[n].clone().addScaledVector(heading, length / steps));
  }
  return points;
}
const along = (points: V3[], t: number) => {
  const u = Math.min(0.9999, t) * (points.length - 1),
    n = Math.floor(u);
  return points[n].clone().lerp(points[n + 1], u - n);
};
const heading = (points: V3[], t: number) => {
  const n = Math.min(points.length - 2, Math.floor(t * (points.length - 1)));
  return points[n + 1].clone().sub(points[n]).normalize();
};
const thin = (from: number, to: number, count: number) =>
  Array.from({ length: count }, (_, n) => from + ((to - from) * n) / (count - 1));
function fork(dir: V3, turn: number, angle: number) {
  const [a, b] = across(dir);
  return dir
    .clone()
    .multiplyScalar(Math.cos(angle))
    .addScaledVector(a, Math.sin(angle) * Math.cos(turn))
    .addScaledVector(b, Math.sin(angle) * Math.sin(turn));
}

function branching(s: Sprout, h: Habit) {
  const root = new V(0, GROUND - 0.05, 0);
  const trunk = bough(s, root, new V(s.between(-0.1, 0.1), 1, s.between(-0.1, 0.1)), h.trunk, h.twist, 0.12, 6);
  const radii = thin(h.thick, 0.45 * h.thick, trunk.length);
  radii[0] *= 1.5; // the foot of the trunk spreads
  s.tube(trunk, radii, h.bark, s.near ? 9 : 5);

  // First every twig, so that the light can follow the shape of the whole crown.
  const twigs: V3[][] = [];
  const squash = h.flat ?? 1;
  const [limbs, boughs, ends] = h.forks;
  for (let l = 0; l < limbs; l++) {
    const t = h.bare + ((1 - h.bare) * (l + 0.6 * s.rand())) / limbs;
    const inner = l === limbs - 1;
    const dir = fork(heading(trunk, t), l * GOLDEN + s.rand(), inner ? 0.25 : h.angle * s.between(0.8, 1.15));
    dir.y *= squash;
    const limb = bough(s, along(trunk, t), dir, h.limb * s.between(0.8, 1.15), 0.2, h.rise * squash);
    s.tube(limb, thin(0.5 * h.thick, 0.2 * h.thick, limb.length), h.bark, s.near ? 6 : 3);
    for (let b = 0; b <= boughs; b++) {
      const u = b === boughs ? 1 : 0.32 + (0.62 * (b + s.rand())) / boughs;
      const way = fork(heading(limb, u), b * GOLDEN + 6 * s.rand(), b === boughs ? 0.15 : s.between(0.6, 1.05));
      way.y *= squash;
      const arm = bough(s, along(limb, u), way, h.limb * s.between(0.38, 0.56), 0.24, h.rise * squash, 3);
      if (s.near) s.tube(arm, thin(0.19 * h.thick, 0.08 * h.thick, arm.length), h.bark, 4);
      for (let e = 0; e < ends; e++) {
        const v = 0.3 + (0.7 * (e + 1)) / ends;
        const end = fork(heading(arm, v), e * GOLDEN + 6 * s.rand(), e === ends - 1 ? 0.2 : 0.8);
        end.y *= squash;
        twigs.push(bough(s, along(arm, v), end, s.between(0.17, 0.28), 0.25, 0.5 * h.rise, 2));
      }
    }
  }
  const middle = new V();
  for (const t of twigs) middle.addScaledVector(t[1], 1 / twigs.length);
  const size = Math.max(...twigs.map((t) => t[2].distanceTo(middle)));
  const low = middle.y - size * squash;

  /** Dark in the heart of the crown and under it, bright where the sky can see it. */
  const openAt = (p: V3) => {
    const deep = Math.min(1, p.distanceTo(middle) / size),
      high = (p.y - low) / (2 * size * squash);
    return (0.42 + 0.64 * deep * deep) * (0.74 + 0.44 * high);
  };
  const lightAt = (p: V3) => openAt(p) * s.between(0.9, 1.14);
  const faceAt = (p: V3, out: V3) =>
    p
      .clone()
      .sub(middle)
      .divideScalar(size)
      .add(new V(0, 0.4, 0))
      .addScaledVector(out, 0.35)
      .normalize();
  for (const twig of twigs)
    for (let n = 0; n < h.leaves; n++) {
      const t = (n + s.rand()) / h.leaves,
        p = along(twig, t);
      const out = fork(heading(twig, t), n * GOLDEN, s.between(0.6, 1.35));
      const face = faceAt(p, out),
        light = lightAt(p);
      const flower = h.bloom && s.rand() < h.bloom[0];
      const green = s.pick(h.greens),
        k = s.between(0.75, 1.2);
      if (!s.near && n % 3) continue;
      const big = s.near ? 1 : 1.62;
      if (flower && h.bloom)
        blossom(s, p.clone().addScaledVector(out, 0.07 * k), face.lerp(out, 0.45).normalize(), h.bloom[1] * k * big, [
          h.bloom[2],
          h.bloom[3],
        ]);
      else {
        out.y -= 0.18;
        s.leaf(p, out.multiplyScalar(h.leaf[0] * k * (s.near ? 1 : 1.25)), h.leaf[1] * k * big, green, face, light);
      }
    }
  // Broad leaves inside close the gaps, so the crown is a body and not a bundle of tufts.
  const slim = Math.min(0.3, Math.max(0.13, (0.95 * h.leaf[1]) / h.leaf[0])),
    // A tree in full bloom is lined with its own flowers' colour.
    inside = h.bloom && h.bloom[0] > 0.5 ? [h.bloom[2], h.bloom[3]] : h.greens;
  s.extra(() => {
    for (const twig of twigs)
      for (let n = 0; n < LINING; n++) {
        const p = along(twig, (n + 0.5) / LINING).lerp(middle, 0.1 + 0.16 * s.rand()),
          out = fork(UP, n * GOLDEN + 6 * s.rand(), s.between(0.7, 1.7)),
          green = s.pick(inside);
        if (!s.near && n % 2) continue;
        const long = (s.near ? 1 : 1.35) * s.between(0.115, 0.165);
        s.leaf(p, out.clone().multiplyScalar(long), slim * long, green, faceAt(p, out), 0.8 * openAt(p));
      }
  });
  if (h.fruit)
    for (let n = 0; n < h.fruit[0]; n++) {
      const twig = twigs[Math.floor(s.rand() * twigs.length)];
      const out = twig[2].clone().sub(middle).normalize();
      s.ball(
        twig[2]
          .clone()
          .addScaledVector(out, 0.07)
          .add(new V(0, -0.05, 0)),
        h.fruit[1],
        h.fruit[2],
      );
    }
  if (h.bloom && h.bloom[0] > 0.5)
    for (let n = 0; n < 34; n++) {
      // Fallen petals.
      const t = 6.28 * s.rand(),
        r = 0.62 * Math.sqrt(s.rand());
      const out = new V(Math.cos(n), 0, Math.sin(n));
      s.petal(
        new V(r * Math.cos(t), GROUND + 0.012, r * Math.sin(t)),
        out,
        UP,
        0.04,
        0.016,
        0.1,
        h.bloom[2],
        h.bloom[3],
      );
    }
}

function cypress(s: Sprout) {
  const height = s.between(2.5, 2.95),
    wide = s.between(0.27, 0.36);
  const outline = (t: number) => wide * Math.pow(Math.sin(Math.PI * Math.pow(0.07 + 0.93 * t, 0.62)), 0.75) + 0.012;
  const foot = GROUND + 0.16;
  s.tube([new V(0, GROUND - 0.05, 0), new V(0, foot + 0.15, 0)], [0.07, 0.055], '#7c5b45', 7);
  const core = Array.from({ length: 9 }, (_, n) => new V(0, foot + (height * n) / 8.4, 0));
  s.tube(
    core,
    core.map((_, n) => 0.74 * outline(n / 8.4)),
    '#1f5a38',
    s.near ? 10 : 6,
  );
  const count = 1500;
  for (let n = 0; n < count; n++) {
    const t = (n + s.rand()) / count,
      turn = n * GOLDEN,
      flame = 1 + 0.13 * Math.sin(5 * turn + 9 * t);
    const green = s.pick(['#2c7043', '#3d8549', '#59994f', '#256340']),
      k = s.between(0.8, 1.2),
      depth = s.between(0.72, 1.02);
    if (!s.near && n % 3) continue;
    const out = new V(Math.cos(turn), 0, Math.sin(turn));
    const p = out
      .clone()
      .multiplyScalar(outline(t) * flame * depth)
      .setY(foot + height * t);
    const dir = new V(0.045 * out.x, 0.15 * k, 0.045 * out.z);
    s.leaf(
      p,
      dir,
      s.near ? 0.022 : 0.042,
      green,
      new V(out.x, 0.3, out.z).normalize(),
      (0.55 + 0.5 * depth) * (0.85 + 0.25 * t),
    );
  }
}

function palm(s: Sprout) {
  const height = s.between(1.75, 2.25),
    lean = s.between(-0.26, 0.26),
    drift = s.between(-0.2, 0.2);
  const steps = 14;
  const trunk = Array.from({ length: steps + 1 }, (_, n) => {
    const t = n / steps;
    return new V(lean * t * t, GROUND - 0.05 + height * t, drift * t * t);
  });
  // Old leaf scars ring the trunk.
  s.tube(
    trunk,
    trunk.map((_, n) => (n ? 0.068 - 0.018 * (n / steps) : 0.1) * (n % 2 ? 1.12 : 0.95)),
    '#a07c58',
    s.near ? 9 : 5,
  );
  const top = trunk[steps];
  const fronds = 15;
  for (let f = 0; f < fronds; f++) {
    const turn = f * GOLDEN + 0.4 * s.rand(),
      young = f / fronds; // the last ones stand upright in the middle
    const out = new V(Math.cos(turn), 0, Math.sin(turn)),
      side = new V(-out.z, 0, out.x);
    const length = s.between(0.86, 1.04),
      up = 0.18 + 0.85 * young,
      fall = 0.95 - 0.35 * young;
    const at = (t: number) =>
      top
        .clone()
        .addScaledVector(out, length * t * (1 - 0.32 * young))
        .add(new V(0, length * (up * t - fall * t * t) + 0.02, 0));
    s.tube([0, 0.3, 0.6, 1].map(at), [0.018, 0.013, 0.009, 0.003], '#8fae4c', 4);
    const pairs = 19;
    for (let n = 1; n < pairs; n++) {
      const t = n / pairs,
        green = s.pick(['#4b9a3f', '#6bb347', '#3a8543', '#8cc654']);
      if (!s.near && n % 2) continue;
      const long = 0.33 * Math.sin(Math.PI * Math.pow(0.08 + 0.92 * t, 0.7)) + 0.05;
      const ahead = at(Math.min(1, t + 0.05))
        .sub(at(t))
        .normalize();
      for (const sign of [-1, 1]) {
        const dir = side
          .clone()
          .multiplyScalar(sign * 0.82)
          .addScaledVector(ahead, 0.6)
          .add(new V(0, -0.24, 0))
          .normalize()
          .multiplyScalar(long);
        const face = new V(0.25 * sign * side.x, 1, 0.25 * sign * side.z).addScaledVector(out, 0.25).normalize();
        s.leaf(at(t), dir, s.near ? 0.017 : 0.034, green, face, 0.8 + 0.3 * t, 0.05);
      }
    }
  }
  for (let n = 0; n < 5; n++) {
    const t = n * 1.26;
    s.ball(
      top.clone().add(new V(0.085 * Math.cos(t), -0.06, 0.085 * Math.sin(t))),
      0.055,
      n % 2 ? '#a8742f' : '#86a53a',
    );
  }
}

function willow(s: Sprout) {
  const trunk = bough(s, new V(0, GROUND - 0.05, 0), new V(0.1, 1, 0), 1.45, 0.14, 0.12, 6);
  const radii = thin(0.105, 0.05, trunk.length);
  radii[0] *= 1.4;
  s.tube(trunk, radii, '#7f6a50', s.near ? 8 : 5);
  const limbs = 14;
  for (let l = 0; l < limbs; l++) {
    const t = 0.62 + (0.38 * l) / limbs;
    const dir = fork(UP, l * GOLDEN, s.between(0.35, 1.1));
    const limb = bough(s, along(trunk, t), dir, s.between(0.5, 0.75), 0.14, -0.3);
    s.tube(limb, thin(0.036, 0.012, limb.length), '#7f6a50', s.near ? 5 : 3);
    for (let n = 0; n < 30; n++) {
      // Leaves hide the bare arch of the limb.
      const p = along(limb, n / 30),
        way = fork(UP, n * GOLDEN, 1.25).multiplyScalar(0.13),
        green = s.pick(['#a3cb5b', '#86b84a', '#b9d870']);
      s.leaf(p, way, s.near ? 0.02 : 0.03, green, new V(way.x, 0.5, way.z).normalize(), 1.05);
    }
    for (let n = 0; n < 7; n++) {
      const from = along(limb, n === 6 ? 1 : 0.12 + (0.88 * (n + s.rand())) / 7);
      const out = new V(from.x, 0, from.z).normalize();
      const length = Math.min(from.y - GROUND - 0.28, s.between(0.75, 1.45)),
        swing = s.between(0.08, 0.2);
      const at = (u: number) =>
        from
          .clone()
          .addScaledVector(out, swing * Math.sin(1.9 * u))
          .add(new V(0, 0.07 * Math.sin(3 * u) - length * u * u ** 0.2, 0));
      s.tube([0, 0.33, 0.66, 1].map(at), [0.007, 0.006, 0.005, 0.003], '#9aa54b', 3);
      const leaves = 26;
      for (let j = 0; j < leaves; j++) {
        const u = (j + s.rand()) / leaves,
          turn = j * GOLDEN,
          green = s.pick(['#86b84a', '#a3cb5b', '#6ea545', '#b9d870']);
        if (!s.near && j % 3) continue;
        const way = new V(0.05 * Math.cos(turn), -0.12, 0.05 * Math.sin(turn));
        const face = new V(out.x + 0.4 * Math.cos(turn), 0.45, out.z + 0.4 * Math.sin(turn)).normalize();
        s.leaf(at(u), way, s.near ? 0.016 : 0.036, green, face, 0.74 + 0.36 * (1 - u) + 0.1 * Math.cos(turn));
      }
    }
  }
}

const TREES: ((s: Sprout) => void)[] = [
  ...Object.values(HABITS).map((habit) => (s: Sprout) => branching(s, habit)),
  cypress,
  palm,
  willow,
];
export const TREE_KINDS = TREES.length;

export function tree(s: Sprout, kind: number) {
  TREES[kind % TREE_KINDS](s);
  s.confine(REACH);
  flowerBed(s, GROUND);
}
