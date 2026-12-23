import { Clay, type Skin } from './sculpt';
import {
  TRIM,
  BRIGHT,
  FOLD,
  both,
  person,
  arm,
  resting,
  coat,
  lap,
  brim,
  fedora,
  flatCap,
  knot,
  cloche,
  scarf,
  handbag,
  longCoat,
  legs,
  suitcase,
  type Parts,
} from './wardrobe';

/** Size of the cells the clay is cut into. Smaller ones show more and cost more triangles. */
const CELL = { body: 0.024, head: 0.0145 };
/** Depth of the folds in the cloth. */
const FOLDS = 0.0035;

const makers = {
  /** Upright, in a heavy overcoat and a felt hat, hands in his lap. */
  gentleman(p: Parts) {
    person(p, { nod: 0.1, look: 0.06 }, fedora, () => (coat(p.body), resting(p.body)));
    lap(p.body);
  },
  /** Asleep: the hat has sunk over the face. */
  sleeper(p: Parts) {
    person(
      p,
      { lean: 0.1, nod: 0.46, look: -0.1, tilt: 0.16 },
      (c) => fedora(c, 0.1),
      () => (coat(p.body), resting(p.body)),
    );
    lap(p.body);
  },
  /** In a kimono, hair in a knot, a wrapped bundle on her knees. */
  lady(p: Parts) {
    const c = p.body;
    person(p, { nod: 0.2, look: 0.16, slight: true }, knot, () => {
      // Two crossed edges at the neck, and a broad sash with its bow behind.
      c.limb([0.066, 0.585, 0.02], [-0.045, 0.39, 0.108], 0.022, 0.02, { melt: 0.008, tint: TRIM });
      c.limb([-0.066, 0.585, 0.02], [0.035, 0.39, 0.112], 0.024, 0.022, { melt: 0.008, tint: FOLD });
      c.limb([-0.05, 0.598, -0.055], [0.05, 0.598, -0.055], 0.022, 0.022, { melt: 0.012, tint: TRIM });
      c.ball([0, 0.27, 0], [0.154, 0.075, 0.132], { melt: 0.008, tint: TRIM });
      c.box([0, 0.31, -0.15], [0.09, 0.075, 0.035], 0.03, { melt: 0.012, tint: TRIM });
      both((s) => {
        arm(c, s, [s * 0.2, 0.29, 0.05], [s * 0.115, 0.23, 0.25], true);
        // Wide sleeves hang from her wrists.
        c.ball([s * 0.16, 0.18, 0.15], [0.034, 0.1, 0.095], { melt: 0.04 });
      });
    });
    lap(c, 0.36);
    // A square of cloth round a box, tied on top with two ears.
    c.box([0, 0.225, 0.27], [0.115, 0.07, 0.09], 0.045, { melt: 0.01, tint: TRIM });
    c.ball([0, 0.302, 0.27], [0.028, 0.024, 0.026], { melt: 0.02, tint: BRIGHT });
    both((s) => c.ball([s * 0.055, 0.328, 0.27], [0.05, 0.02, 0.026], { melt: 0.012, tint: BRIGHT }, [0, 0, s * 0.5]));
  },
  /** A bell-shaped hat, bobbed hair and a scarf. She looks out of the window. */
  traveller(p: Parts) {
    const c = p.body;
    person(p, { nod: -0.02, look: 0.62, tilt: -0.06, slight: true }, cloche, () => {
      scarf(c);
      resting(c, true);
    });
    lap(c, 0.24);
    handbag(c, [-0.02, 0.215, 0.3]);
  },
  /** An old man bent over his stick. */
  elder(p: Parts) {
    const c = p.body;
    person(p, { lean: 0.26, nod: 0.12, look: -0.14 }, flatCap, () => {
      coat(c);
      c.ball([0, 0.46, -0.075], [0.15, 0.12, 0.075], { melt: 0.06 });
      both((s) => arm(c, s, [s * 0.22, 0.29, 0.1], [s * 0.022, 0.235 + s * 0.02, 0.33]));
    });
    lap(c);
    c.cord(
      [
        [0, 0.17, 0.47],
        [0, -0.1, 0.495],
        [0, -0.4, 0.525],
      ],
      0.012,
      TRIM,
    );
    c.ball([0, 0.185, 0.46], [0.026, 0.024, 0.05], { melt: 0.01, tint: TRIM });
  },
  /** A worker in a cap, hands on his knees, looking down the carriage. */
  worker(p: Parts) {
    const c = p.body;
    person(p, { lean: 0.09, nod: 0.04, look: -0.5 }, flatCap, () => {
      both((s) => c.limb([s * 0.066, 0.604, 0], [s * 0.026, 0.548, 0.084], 0.024, 0.02, { melt: 0.01, tint: FOLD }));
      c.limb([0, 0.53, 0.112], [0, 0.14, 0.13], 0.008, 0.008, { melt: 0.02, groove: true });
      c.box([-0.09, 0.41, 0.106], [0.036, 0.034, 0.012], 0.01, { melt: 0.006, tint: FOLD });
      both((s) => arm(c, s, [s * 0.235, 0.29, 0.05], [s * 0.112, 0.19, 0.29]));
    });
  },
  /** A child in a straw hat with a satchel, hands on the edge of the seat. */
  child(p: Parts) {
    const c = p.body;
    person(
      p,
      { nod: -0.08, look: 0.34, slight: true },
      (h) => {
        // Rounder cheeks and more head for the body.
        h.ball([0, 0.775, -0.01], [0.092, 0.095, 0.1], { melt: 0.02 });
        h.ball([0, 0.727, 0.024], [0.07, 0.066, 0.066], { melt: 0.03 });
        h.turned([0, 0.82, 0], [-0.14, 0, 0], () => {
          brim(h, 0.826, 0.19, 0.012, 0.006, FOLD);
          h.ball([0, 0.845, -0.004], [0.106, 0.028, 0.112], { melt: 0.004, tint: TRIM });
          h.ball([0, 0.875, -0.004], [0.102, 0.062, 0.108], { melt: 0.006, tint: FOLD });
        });
      },
      () => {
        both((s) => c.limb([s * 0.064, 0.6, 0], [s * 0.022, 0.55, 0.082], 0.024, 0.022, { melt: 0.01, tint: TRIM }));
        c.cord(
          [
            [0.13, 0.55, -0.03],
            [0.1, 0.5, 0.11],
            [0, 0.36, 0.132],
            [-0.12, 0.2, 0.12],
            [-0.19, 0.12, 0.05],
          ],
          0.011,
          TRIM,
        );
        both((s) => arm(c, s, [s * 0.215, 0.29, -0.01], [s * 0.165, 0.09, 0.17], true));
      },
    );
    c.box([-0.215, 0.09, 0.03], [0.036, 0.075, 0.1], 0.024, { melt: 0.008, tint: TRIM });
  },
  /** On his feet by the door: one hand in a strap, a suitcase in the other. */
  standing(p: Parts) {
    person(p, { lean: 0, nod: 0.12, look: 0.2, standing: true }, fedora, () => {
      coat(p.body);
      arm(p.body, 1, [0.265, 0.68, 0.06], [0.235, 0.95, 0.08]);
      arm(p.body, -1, [-0.24, 0.2, -0.02], [-0.262, -0.07, 0.03]);
    });
    longCoat(p.body);
    legs(p.body);
    suitcase(p.body);
  },
  /** Gets off with his suitcase. */
  leaver(p: Parts) {
    person(p, { lean: 0.05, nod: 0.06, standing: true }, fedora, () => {
      coat(p.body);
      arm(p.body, 1, [0.235, 0.22, -0.04], [0.225, -0.03, 0.07]);
      arm(p.body, -1, [-0.24, 0.2, -0.02], [-0.262, -0.07, 0.03]);
    });
    longCoat(p.body);
    legs(p.body);
    suitcase(p.body);
  },
  /** Gets off in a long coat and a scarf, both hands round a handbag. */
  visitor(p: Parts) {
    const c = p.body;
    person(p, { lean: 0.04, nod: 0.1, look: 0.12, slight: true, standing: true }, cloche, () => {
      scarf(c);
      both((s) => arm(c, s, [s * 0.2, 0.25, 0.03], [s * 0.045, 0.14, 0.19], true));
    });
    longCoat(c, 0.92);
    legs(c);
    handbag(c, [0, 0.03, 0.2]);
  },
};
export type Figure = keyof typeof makers;

/** The skins of one figure, with cells `coarse` times as large as usual. */
export function sculpt(who: Figure, coarse = 1): Skin[] {
  const parts = { body: new Clay(FOLDS), head: new Clay() };
  makers[who](parts);
  return [...parts.body.bake(CELL.body * coarse), ...parts.head.bake(CELL.head * coarse)];
}
