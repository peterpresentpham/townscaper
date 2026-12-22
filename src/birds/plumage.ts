// The shape and the colours of a gull. The bill points to +z, the wings are modelled stretched out flat.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from '../core/grid';

/** Which joint moves a vertex. The vertex shader in gull.ts knows the same numbers. */
export enum Bone {
  Trunk,
  Wing,
  /** Wings lying closed along the back, a shape of their own. */
  Closed,
  Leg,
  Tail,
}
/** Parts of the plumage that have a colour of their own. */
enum Zone {
  Body,
  Mantle,
  Head,
  Bill,
  Leg,
  Wing,
  Primary,
  Mirror,
  Edge,
  Under,
  Eye,
  Ring,
  Spot,
  Tail,
}
export const ZONES = 14;

export interface Look {
  kind: 'silver' | 'black' | 'brown' | 'young';
  size: number;
  /** How strongly the feathers are mottled. */
  speckle: number;
  /** In the order of `Zone`. */
  colours: string[];
}
export const LOOKS: Look[] = [
  {
    kind: 'silver',
    size: 0.95,
    speckle: 0,
    // prettier-ignore
    colours: ['#fbfaf4', '#9db0bf', '#ffffff', '#f6b32f', '#eba596', '#a6b8c5', '#2b3240', '#ffffff', '#ffffff', '#eef2f3', '#1b2029', '#f0b63a', '#dc412c', '#ffffff'],
  },
  {
    kind: 'black',
    size: 1.06,
    speckle: 0,
    // prettier-ignore
    colours: ['#fdfcf7', '#414c5b', '#ffffff', '#f7b32c', '#f2b43c', '#4a5665', '#20252f', '#ffffff', '#ffffff', '#dde4e8', '#1b2029', '#d9563a', '#dc412c', '#ffffff'],
  },
  {
    kind: 'brown',
    size: 0.8,
    speckle: 0,
    // prettier-ignore
    colours: ['#fdfbf6', '#b7c6d0', '#54382a', '#b8332b', '#c63d30', '#bccad3', '#2a2e39', '#f4f6f6', '#ffffff', '#e6ecef', '#17120f', '#ffffff', '#b8332b', '#ffffff'],
  },
  {
    kind: 'young',
    size: 0.89,
    speckle: 0.42,
    // prettier-ignore
    colours: ['#e4d9c6', '#a8937a', '#ece3d3', '#4b4344', '#dba99d', '#a18c74', '#3b332f', '#6d5d50', '#efe6d6', '#d2c5b0', '#1b1a1c', '#b7a78f', '#4b4344', '#a08a72'],
  },
];

/** Where a wing joins the back, and how far along it the wrist sits. */
export const SHOULDER = new THREE.Vector3(0.05, 0.05, 0.05),
  WRIST = 0.3;
/** From the middle of the body down to the soles. */
export const STANDING = 0.19;
/** Top of the legs. */
export const HIP = new THREE.Vector3(0.036, -0.055, -0.005);

/** Along the body: z, height of the middle, half width, half height. */
const TRUNK = [
  [-0.262, 0.024, 0.02, 0.012],
  [-0.215, 0.014, 0.044, 0.034],
  [-0.14, 0.004, 0.071, 0.063],
  [-0.05, -0.004, 0.088, 0.084],
  [0.04, -0.004, 0.091, 0.089],
  [0.115, 0.008, 0.076, 0.078],
  [0.17, 0.026, 0.055, 0.06],
  [0.215, 0.038, 0.047, 0.051],
  [0.255, 0.046, 0.049, 0.051],
  [0.292, 0.047, 0.047, 0.047],
  [0.325, 0.042, 0.037, 0.035],
  [0.35, 0.035, 0.022, 0.02],
];
function trunkAt(z: number) {
  const past = TRUNK.findIndex((r) => r[0] > z);
  const n = past < 0 ? TRUNK.length - 2 : Math.max(0, past - 1);
  const [a, b, c, d] = [TRUNK[Math.max(0, n - 1)], TRUNK[n], TRUNK[n + 1], TRUNK[Math.min(TRUNK.length - 1, n + 2)]];
  const t = THREE.MathUtils.clamp((z - b[0]) / (c[0] - b[0]), 0, 1);
  // Catmull-Rom, so that the outline has no corners.
  return [1, 2, 3].map(
    (k) =>
      0.5 *
      (2 * b[k] +
        (c[k] - a[k]) * t +
        (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
        (3 * (b[k] - c[k]) + d[k] - a[k]) * t ** 3),
  );
}
const { smoothstep, lerp } = THREE.MathUtils;

type Row = [number, number, number];
type Paint = (u: number, v: number) => [zone: Zone, shade?: number];

export function plumage(near: boolean) {
  const pieces: THREE.BufferGeometry[] = [];
  let feathers = 0;

  /** A sheet through a grid of points. `u` runs along the rows, `v` across them. */
  function sheet(
    rows: Row[][],
    bone: Bone,
    paint: Paint,
    weight: (p: Row, u: number, v: number) => number = () => 0,
    ring = false,
  ) {
    const g = new THREE.BufferGeometry();
    const xyz: number[] = [],
      part: number[] = [],
      shade: number[] = [],
      index: number[] = [];
    const across = rows[0].length,
      seed = feathers++;
    rows.forEach((row, i) =>
      row.forEach((p, j) => {
        const u = i / (rows.length - 1),
          v = j / (ring ? across : across - 1);
        const [zone, light = 1] = paint(u, v);
        xyz.push(...p);
        part.push(bone, weight(p, u, v), zone, hash(seed, i, j, 3));
        shade.push(light, light, light);
        if (i + 1 === rows.length || (!ring && j + 1 === across)) return;
        const a = i * across + j,
          b = i * across + ((j + 1) % across);
        index.push(a, b, a + across, b, b + across, a + across);
      }),
    );
    g.setIndex(index);
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    g.setAttribute('part', new THREE.Float32BufferAttribute(part, 4));
    g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
    g.computeVertexNormals();
    pieces.push(g);
  }

  // ---------- Body, neck and head in one skin ----------
  const turns = near ? 18 : 9,
    steps = near ? 34 : 13;
  const bend = (z: number) => smoothstep(z, 0.12, 0.235);
  const around = (z: number, [y, w, h]: number[]): Row[] =>
    Array.from({ length: turns }, (_, j) => {
      const a = (-j * 2 * Math.PI) / turns;
      return [w * Math.sin(a), y + h * Math.cos(a), z];
    });
  const span = Array.from({ length: steps + 1 }, (_, i) => lerp(TRUNK[0][0], 0.35, i / steps));
  sheet(
    span.map((z) => around(z, trunkAt(z))),
    Bone.Trunk,
    (u, v) => {
      const z = lerp(TRUNK[0][0], 0.35, u),
        up = Math.cos(v * 2 * Math.PI);
      if (z > 0.185 + 0.03 * up) return [Zone.Head];
      if (up > 0.35 && z > -0.2 && z < 0.13) return [Zone.Mantle];
      return [Zone.Body, 0.94 + 0.06 * up];
    },
    ([, , z]) => bend(z),
    true,
  );

  // ---------- Bill, with a hooked tip and the gape as a dark line ----------
  const bill = [
    [0.34, 0.034, 0.0185, 0.018],
    [0.365, 0.032, 0.0145, 0.016],
    [0.392, 0.0295, 0.0115, 0.0138],
    [0.412, 0.027, 0.0092, 0.0135],
    [0.427, 0.0225, 0.0058, 0.0105],
    [0.434, 0.016, 0.0015, 0.003],
  ];
  sheet(
    bill.map(([z, ...r]) => around(z, r)),
    Bone.Trunk,
    (u, v) => {
      const up = Math.cos(v * 2 * Math.PI);
      if (up < -0.3 && u > 0.5 && u < 0.7) return [Zone.Spot];
      return [Zone.Bill, Math.abs(up) < 0.12 ? 0.62 : 0.94 + 0.1 * up];
    },
    () => 1,
    true,
  );
  for (const s of [-1, 1]) {
    const eye = (r: number, x: number, zone: Zone) => {
      const n = near ? 10 : 6;
      const rows = Array.from({ length: near ? 5 : 3 }, (_, i, all = near ? 4 : 2) =>
        Array.from({ length: n }, (_, j): Row => {
          const a = (i / all) * (Math.PI / 2),
            t = (s * j * 2 * Math.PI) / n;
          return [
            s * (x + 0.55 * r * Math.sin(a)),
            0.055 + r * Math.cos(a) * Math.sin(t),
            0.297 + r * Math.cos(a) * Math.cos(t),
          ];
        }),
      );
      sheet(
        rows,
        Bone.Trunk,
        () => [zone],
        () => 1,
        true,
      );
    };
    if (near) eye(0.0125, 0.0425, Zone.Ring);
    eye(0.0098, 0.0445, Zone.Eye);
    if (near) {
      // A glint in the eye.
      const at: Row[][] = [0, 1].map((i) =>
        [0, 1].map((j): Row => [s * 0.0503, 0.0575 + 0.0028 * i, 0.2985 + 0.0028 * j * s]),
      );
      sheet(
        at,
        Bone.Trunk,
        () => [Zone.Mirror, 1.5],
        () => 1,
      );
    }
  }

  // ---------- Stretched wings ----------
  /** One feather from root to tip, a little hollow, narrow at the quill and round at the end. */
  function feather(
    root: Row,
    tip: Row,
    width: number,
    bone: Bone,
    zone: (t: number) => Zone,
    weight = 0,
    light = 1,
    flip = 1,
    blunt = 0.62,
  ) {
    const n = near ? 6 : 3;
    const [dx, dz] = [tip[0] - root[0], tip[2] - root[2]],
      length = Math.hypot(dx, dz);
    const side: [number, number] = [(-dz / length) * flip, (dx / length) * flip];
    const rows = Array.from({ length: n + 1 }, (_, i): Row[] => {
      const t = i / n;
      const w =
        width *
        (0.45 + 0.55 * smoothstep(t, 0, 0.3)) *
        Math.sqrt(Math.max(0.015, 1 - smoothstep(t, blunt, blunt + 0.41) ** 2));
      const c = root.map((r, k) => lerp(r, tip[k], t));
      return [-1, 0, 1].map((e): Row => [
        c[0] + side[0] * w * e,
        c[1] - 0.09 * w * Math.abs(e),
        c[2] + side[1] * w * e,
      ]);
    });
    sheet(
      rows,
      bone,
      (t, v) => [zone(t), light * (v === 0.5 ? 0.93 : v ? 1.03 : 0.97)],
      () => weight,
    );
  }
  const lift = (d: number) => 0.014 * Math.sin((Math.PI * Math.min(d, 0.6)) / 0.6);
  const front = (d: number) =>
    d < WRIST ? 0.052 + 0.03 * smoothstep(d, 0.05, WRIST) : 0.082 - 0.13 * ((d - WRIST) / 0.39) ** 1.5;
  for (const s of [-1, 1]) {
    const x = (d: number) => s * (SHOULDER.x - 0.012 + d);
    // Coverts: the smooth front half of the wing, thick at the leading edge.
    const cells = near ? 16 : 6,
      deep = near ? 7 : 4;
    for (const under of [false, true]) {
      const rows = Array.from({ length: cells + 1 }, (_, i) => {
        const d = (0.6 * i) / cells;
        const chord = (d < WRIST ? 0.115 : 0.115 - 0.085 * smoothstep(d, WRIST, 0.6)) * (d < 0.02 ? 0.95 : 1);
        const thick = 0.017 * (1 - 0.72 * (d / 0.6));
        return Array.from({ length: deep }, (_, j): Row => {
          const c = j / (deep - 1);
          const foil = thick * Math.sqrt(Math.max(0, c)) * (1 - 0.86 * c) * 2.1;
          return [x(d), SHOULDER.y + lift(d) + (under ? -0.35 * foil - 0.0025 : foil), front(d) - c * chord];
        });
      });
      if ((s === 1) === under) rows.forEach((r) => r.reverse());
      const reversed = (s === 1) === under;
      sheet(rows, Bone.Wing, (_, v) => {
        const c = reversed ? 1 - v : v;
        if (under) return [Zone.Under, 0.95 + 0.05 * c];
        // Rows of small feathers show as soft bands.
        return [Zone.Wing, c < 0.1 ? 1.12 : 0.95 + 0.09 * Math.cos(c * 15)];
      });
    }
    const flight = near ? 13 : 5;
    for (let n = 0; n < flight; n++) {
      const d = 0.012 + (WRIST + 0.02) * ((n + 0.5) / flight),
        back = -0.112 + 0.012 * Math.sin((n / flight) * 3);
      const width = (WRIST / flight) * 0.86;
      const y = SHOULDER.y + lift(d) + 0.003 * (n % 2);
      const light = n % 2 ? 0.96 : 1.02;
      feather(
        [x(d), y, front(d) - 0.07],
        [x(d - 0.008), y - 0.006, back],
        width,
        Bone.Wing,
        (t) => (t > 0.74 ? Zone.Edge : Zone.Wing),
        0,
        light,
        s,
        0.84,
      );
      feather(
        [x(d), y - 0.005, front(d) - 0.06],
        [x(d - 0.008), y - 0.01, back + 0.002],
        width,
        Bone.Wing,
        () => Zone.Under,
        0,
        light,
        -s,
        0.84,
      );
    }
    const hand = near ? 10 : 6;
    for (let n = 0; n < hand; n++) {
      const k = n / (hand - 1); // 0 next to the arm, 1 at the front of the wing
      const d = WRIST + 0.02 + 0.2 * k,
        reach = 0.352 + 0.352 * k ** 0.86,
        z = -0.112 + 0.012 * Math.sin(k * 3) + 0.062 * k ** 2.2;
      const y = SHOULDER.y + lift(d) - 0.0035 * n * 0.5;
      feather(
        [x(d), y, front(d) - 0.028],
        [x(reach), y - 0.012, z],
        near ? 0.0185 : 0.029,
        Bone.Wing,
        (t) => {
          if (t > 0.93) return Zone.Mirror;
          if (k > 0.72 && t > 0.7 && t < 0.86) return Zone.Mirror;
          return t > 0.92 - 0.52 * k ? Zone.Primary : k > 0.55 ? Zone.Primary : Zone.Wing;
        },
        0,
        n % 2 ? 0.92 : 1.05,
        s,
      );
    }
  }

  // ---------- Closed wings: a shell over each flank, long black tips crossing above the tail ----------
  for (const s of [-1, 1]) {
    const rows = near ? 20 : 8,
      cols = near ? 8 : 4;
    const shell = Array.from({ length: rows + 1 }, (_, i) => {
      const u = i / rows,
        z = 0.135 - 0.385 * u;
      const [y, w, h] = trunkAt(Math.max(z, -0.2));
      const open = Math.sin(Math.PI * Math.min(1, 0.12 + u * 1.1)) ** 0.5 || 0;
      const row = Array.from({ length: cols }, (_, j): Row => {
        const v = j / (cols - 1);
        const from = lerp(0.95, 0.24, smoothstep(u, 0, 0.35)),
          to = from + 1.42 * open * (1 - 0.35 * smoothstep(u, 0.55, 1));
        const a = lerp(from, to, v),
          out = 1.05 + 0.1 * Math.sin(Math.PI * u) + 0.05 * Math.sin(Math.PI * v);
        const rise = 0.016 * smoothstep(u, 0.6, 1);
        return [s * (w * out + 0.004) * Math.sin(a), y + (h * out + 0.004) * Math.cos(a) + rise, z];
      });
      return s === 1 ? row : row.reverse();
    });
    sheet(shell, Bone.Closed, (u, v) => {
      const c = s === 1 ? v : 1 - v;
      // A white crescent where the inner feathers end.
      if (u > 0.72 && u < 0.82) return [Zone.Edge];
      return [
        u >= 0.82 ? Zone.Primary : Zone.Wing,
        0.94 + 0.08 * Math.cos(20 * u + 4 * c) * smoothstep(u, 0.15, 0.4) + (c > 0.9 ? 0.1 : 0),
      ];
    });
    for (let n = 0; n < (near ? 5 : 2); n++)
      feather(
        [s * (0.047 - 0.006 * n), 0.055 + 0.004 * n, -0.17],
        [s * (0.002 + 0.007 * n) * -1, 0.052 + 0.004 * n, -0.415 + 0.03 * n],
        0.017,
        Bone.Closed,
        (t) => (t > 0.94 ? Zone.Mirror : Zone.Primary),
        0,
        n % 2 ? 0.9 : 1.06,
        s,
      );
  }

  // ---------- Tail ----------
  const tail = near ? 9 : 5;
  for (let n = 0; n < tail; n++) {
    const k = (2 * n) / (tail - 1) - 1;
    feather(
      [0.012 * k, 0.026 - 0.003 * Math.abs(k), -0.205],
      [0.018 * k, 0.026, -0.37 + 0.012 * k * k],
      near ? 0.02 : 0.03,
      Bone.Tail,
      () => Zone.Tail,
      k,
      n % 2 ? 0.95 : 1.02,
    );
  }

  // ---------- Legs with webbed feet ----------
  for (const s of [-1, 1]) {
    const leg = [
      [HIP.y + 0.02, 0.011, -0.004],
      [HIP.y - 0.03, 0.0085, -0.012],
      [HIP.y - 0.052, 0.0055, -0.013],
      [HIP.y - 0.066, 0.0066, -0.011],
      [HIP.y - 0.125, 0.0052, 0.002],
    ];
    const n = near ? 7 : 4;
    sheet(
      leg.map(([y, r, z]) =>
        Array.from({ length: n }, (_, j): Row => {
          const a = (j * 2 * Math.PI) / n;
          return [s * HIP.x + r * Math.sin(a), y, HIP.z + z + r * Math.cos(a)];
        }),
      ),
      Bone.Leg,
      (u) => [u < 0.2 ? Zone.Body : Zone.Leg],
      undefined,
      true,
    );
    const sole = HIP.y - 0.129,
      heel = HIP.z + 0.002;
    const toes = [-0.55, 0, 0.55].map((a): Row => [s * HIP.x + 0.058 * Math.sin(a), sole, heel + 0.06 * Math.cos(a)]);
    const web = (a: Row, b: Row): Row => [(a[0] + b[0]) / 2, sole + 0.001, lerp(heel, (a[2] + b[2]) / 2, 0.86)];
    const edge = [toes[0], web(toes[0], toes[1]), toes[1], web(toes[1], toes[2]), toes[2]];
    sheet([edge.map((): Row => [s * HIP.x, sole + 0.009, heel - 0.006]), edge], Bone.Leg, (_, v) => [
      Zone.Leg,
      (v * 4) % 2 ? 0.86 : 1.06,
    ]);
  }
  return mergeGeometries(pieces);
}
