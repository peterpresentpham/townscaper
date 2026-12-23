// Bodies, clothes and luggage, from which `figures.ts` puts the travellers together.
import type { Vec3 } from '../render/kit';
import type { Clay } from './sculpt';

/** How somebody holds the body, in radians. */
interface Pose {
  /** Bent forward from the hips. */
  lean?: number;
  /** Head down, turned to the left, and tilted to the side. */
  nod?: number;
  look?: number;
  tilt?: number;
  /** Narrow shoulders and waist. */
  slight?: boolean;
  standing?: boolean;
}
/** What is modelled apart: the head is small and needs finer cells. The collar hides where they meet. */
export interface Parts {
  body: Clay;
  head: Clay;
}
/** Shades of the clay: a fold that catches light, and things worn on top or carried. */
export const FOLD = 0.35,
  TRIM = 0.7,
  BRIGHT = 1;
const NECK: Vec3 = [0, 0.6, -0.01];
export const both = (make: (side: number) => void) => [-1, 1].forEach(make);

/**
 * Somebody in a coat, looking along +z. The hips of a seated person rest at height 0, the floor is .41 below.
 * `dress` adds what goes with the head, `carry` what goes with the upper body.
 */
export function person({ body: c, head }: Parts, pose: Pose, dress: (c: Clay) => void, carry: () => void) {
  const { lean = 0.04, nod = 0.08, look = 0, tilt = 0, slight = false, standing = false } = pose,
    w = slight ? 0.88 : 1;
  c.turned([0, 0, 0], [lean, 0, 0], () => {
    c.ball([0, 0.1, -0.015], [0.18 * w, 0.14, 0.135], { melt: 0.06 });
    c.ball([0, 0.27, -0.005], [0.16 * w, 0.18, 0.12], { melt: 0.07 });
    c.ball([0, 0.42, -0.012], [0.182 * w, 0.15, 0.124], { melt: 0.07 });
    c.limb([-0.145 * w, 0.512, -0.018], [0.145 * w, 0.512, -0.018], 0.06, 0.06, { melt: 0.06 });
    c.limb([0, 0.52, -0.02], [0, 0.6, -0.012], 0.062, 0.047, { melt: 0.06 });
    carry();
  });
  head.turned([0, 0, 0], [lean, 0, 0], () => {
    head.limb([0, 0.57, -0.015], [0, 0.68, 0], 0.046, 0.042, { melt: 0.03 });
    head.turned(NECK, [nod, look, tilt], () => {
      // Skull, face and chin. No eyes and no mouth, only the turn of a cheek and a nose from the side.
      head.ball([0, 0.775, -0.012], [0.077, 0.088, 0.094], { melt: 0.02 });
      head.ball([0, 0.722, 0.022], [0.056, 0.07, 0.062], { melt: 0.045 });
      head.ball([0, 0.678, 0.045], [0.028, 0.02, 0.026], { melt: 0.03 });
      head.ball([0, 0.738, 0.086], [0.009, 0.022, 0.014], { melt: 0.022 }, [-0.35, 0, 0]);
      both((s) => head.ball([s * 0.077, 0.738, -0.012], [0.01, 0.025, 0.017], { melt: 0.01 }));
      dress(head);
    });
  });
  if (standing) return;
  both((s) => {
    c.limb([s * 0.088, 0.075, 0.02], [s * 0.1, 0.085, 0.375], 0.086, 0.066, { melt: 0.05 });
    c.limb([s * 0.1, 0.07, 0.385], [s * 0.1, -0.31, 0.365], 0.06, 0.044, { melt: 0.03 });
    shoe(c, [s * 0.103, -0.372, 0.41]);
  });
}
const shoe = (c: Clay, [x, y, z]: Vec3) => {
  c.ball([x, y, z], [0.042, 0.036, 0.1], { melt: 0.02, tint: FOLD }, [0.08, 0, 0]);
  c.ball([x, y - 0.012, z - 0.07], [0.034, 0.026, 0.036], { melt: 0.02, tint: FOLD });
};
/** A sleeve with a cuff, and a hand. */
export function arm(c: Clay, side: number, elbow: Vec3, hand: Vec3, slight = false) {
  const from: Vec3 = [side * (slight ? 0.15 : 0.172), 0.5, -0.015],
    toward = (t: number): Vec3 => [0, 1, 2].map((n) => elbow[n] + (hand[n] - elbow[n]) * t) as Vec3;
  c.limb(from, elbow, 0.06, 0.05, { melt: 0.035 });
  c.limb(elbow, toward(0.8), 0.052, 0.045, { melt: 0.02 });
  c.ball(toward(1), [0.032, 0.026, 0.042], { melt: 0.01, tint: FOLD });
}
/** Hands lying one over the other in the lap. */
export const resting = (c: Clay, slight = false) =>
  both((s) => arm(c, s, [s * (slight ? 0.2 : 0.226), 0.28, 0.02], [s * 0.04, 0.19 + s * 0.01, 0.215], slight));

/** An open coat: a raised collar, lapels, the line where it closes, and buttons. */
export function coat(c: Clay) {
  both((s) => {
    c.limb([s * 0.072, 0.605, -0.03], [s * 0.056, 0.56, 0.066], 0.026, 0.022, { melt: 0.012, tint: FOLD });
    c.limb([s * 0.06, 0.55, 0.076], [s * 0.014, 0.385, 0.114], 0.026, 0.014, { melt: 0.01, tint: FOLD });
  });
  c.limb([-0.055, 0.612, -0.052], [0.055, 0.612, -0.052], 0.028, 0.028, { melt: 0.014, tint: FOLD });
  c.limb([0, 0.385, 0.122], [0.004, 0.12, 0.13], 0.008, 0.008, { melt: 0.02, groove: true });
  for (const y of [0.33, 0.24]) c.ball([0.026, y, 0.12], [0.012, 0.012, 0.01], { melt: 0.004, tint: BRIGHT });
}
/** Cloth over the knees. `hem` is how far a skirt hangs down in front, in soft folds. */
export function lap(c: Clay, hem = 0) {
  c.ball([0, 0.075, 0.17], [0.175, 0.08, 0.25], { melt: 0.05 });
  if (!hem) return;
  c.limb([-0.075, 0.045, 0.365], [0.075, 0.045, 0.365], 0.084, 0.084, { melt: 0.06 });
  c.sheet(
    [
      [0.145, 0.07],
      [0.158, 0],
      [0.156, -hem / 2],
      [0.166, -hem],
      [0.15, -hem + 0.004],
    ],
    [0, 0, 0.352],
    0,
    (p, turn) => {
      p.multiplyScalar(1 + 0.045 * Math.sin(7 * turn) * Math.max(0, -p.y / hem)).setY(p.y);
      p.z *= 0.58;
    },
  );
}
/** A brim, given its half width, how far the sides roll up and how far the front dips. */
export const brim = (c: Clay, y: number, wide: number, roll: number, dip: number, tint = 0) =>
  c.sheet(
    [
      [0.07, 0.004],
      [wide * 0.75, 0],
      [wide, 0.002],
      [wide * 1.01, 0.007],
      [wide, 0.012],
      [wide * 0.75, 0.011],
      [0.07, 0.014],
    ],
    [0, y, 0],
    tint,
    (p, turn) => {
      const out = Math.max(0, (Math.hypot(p.x, p.z) - 0.08) / (wide - 0.08));
      p.y += out * (roll * Math.sin(turn) ** 2 - dip * Math.max(0, Math.cos(turn)) ** 2);
      p.z *= 1.1;
    },
  );
/** A felt hat with a ribbon, pinched at the top. */
export function fedora(c: Clay, tip = 0.05) {
  c.turned([0, 0.8, 0], [tip, 0, 0], () => {
    brim(c, 0.807, 0.158, 0.024, 0.02);
    c.ball([0, 0.822, -0.004], [0.094, 0.026, 0.106], { melt: 0.005, tint: TRIM });
    c.ball([0, 0.87, -0.004], [0.09, 0.066, 0.104], { melt: 0.006 });
    c.limb([0, 0.952, -0.06], [0, 0.945, 0.07], 0.02, 0.018, { melt: 0.035, groove: true });
    both((s) => c.ball([s * 0.086, 0.912, 0.075], [0.024, 0.035, 0.03], { melt: 0.03, groove: true }));
  });
}
export const flatCap = (c: Clay) => {
  c.ball([0, 0.838, -0.012], [0.112, 0.042, 0.126], { melt: 0.012 }, [0.12, 0, 0]);
  c.ball([0, 0.816, 0.098], [0.072, 0.015, 0.05], { melt: 0.01, tint: FOLD }, [0.3, 0, 0]);
  c.ball([0, 0.88, -0.012], [0.014, 0.009, 0.014], { melt: 0.006, tint: TRIM });
};
/** Hair gathered in a low knot, with a pin through it. */
export const knot = (c: Clay) => {
  c.ball([0, 0.79, -0.028], [0.09, 0.088, 0.094], { melt: 0.012, tint: 0.15 });
  c.ball([0, 0.735, -0.125], [0.052, 0.048, 0.042], { melt: 0.014, tint: 0.15 });
  both((s) => c.limb([s * 0.045, 0.845, 0.05], [s * 0.078, 0.765, 0.012], 0.024, 0.018, { melt: 0.014, tint: 0.15 }));
  c.cord(
    [
      [-0.09, 0.77, -0.135],
      [0, 0.744, -0.137],
      [0.09, 0.718, -0.135],
    ],
    0.004,
    BRIGHT,
  );
};

/** A bell-shaped hat over bobbed hair. */
export const cloche = (h: Clay) => {
  h.ball([0, 0.76, -0.022], [0.094, 0.092, 0.092], { melt: 0.012, tint: 0.15 });
  h.ball([0, 0.835, -0.01], [0.102, 0.078, 0.11], { melt: 0.006 });
  h.turned([0, 0.8, 0], [0.14, 0, 0], () => brim(h, 0.795, 0.128, -0.02, 0.014));
  h.ball([0, 0.822, -0.008], [0.106, 0.02, 0.114], { melt: 0.004, tint: TRIM });
  h.ball([0.102, 0.835, 0.02], [0.014, 0.028, 0.028], { melt: 0.006, tint: BRIGHT });
};
export const scarf = (c: Clay) => {
  c.ball([0, 0.592, 0.004], [0.098, 0.044, 0.092], { melt: 0.014, tint: TRIM }, [0.2, 0, 0.08]);
  c.limb([0.05, 0.57, 0.08], [0.066, 0.36, 0.118], 0.032, 0.038, { melt: 0.012, tint: TRIM });
};
export const handbag = (c: Clay, [x, y, z]: Vec3) => {
  c.box([x, y, z], [0.08, 0.052, 0.034], 0.024, { melt: 0.006, tint: TRIM });
  const handle = [
    [-0.045, 0.045],
    [-0.03, 0.095],
    [0, 0.115],
    [0.03, 0.095],
    [0.045, 0.045],
  ];
  c.cord(
    handle.map(([a, b]): Vec3 => [x + a, y + b, z]),
    0.007,
    BRIGHT,
  );
};
/** The lower half of a coat that hangs to the knees and falls in folds. */
export const longCoat = (c: Clay, wide = 1) =>
  c.sheet(
    [
      [0.155, 0.16],
      [0.178, 0.04],
      [0.186, -0.15],
      [0.205, -0.35],
      [0.222, -0.5],
      [0.2, -0.495],
    ],
    [0, 0, -0.01],
    0,
    (p, turn) => {
      const fall = Math.max(0, 0.1 - p.y) / 0.6,
        out = wide * (1 + 0.07 * fall * Math.sin(9 * turn + 0.6 * Math.sin(2 * turn)));
      p.set(p.x * out, p.y, p.z * out * 0.78);
    },
  );
export const legs = (c: Clay) =>
  both((s) => {
    c.limb([s * 0.075, 0, 0], [s * 0.08, -0.79, 0], 0.064, 0.047, { melt: 0.01 });
    shoe(c, [s * 0.085, -0.842, 0.04]);
  });
export const suitcase = (c: Clay) => {
  c.box([-0.268, -0.31, 0.03], [0.06, 0.15, 0.22], 0.022, { melt: 0.004, tint: TRIM });
  for (const z of [-0.09, 0.15]) c.box([-0.268, -0.31, z], [0.068, 0.158, 0.018], 0.008, { melt: 0.003, tint: FOLD });
  const handle = [
    [-0.16, -0.04],
    [-0.1, -0.02],
    [-0.09, 0.03],
    [-0.1, 0.08],
    [-0.16, 0.1],
  ];
  c.cord(
    handle.map(([y, z]): Vec3 => [-0.268, y, z]),
    0.011,
    BRIGHT,
  );
};
