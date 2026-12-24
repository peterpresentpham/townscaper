import type { Kit } from '../render/kit';
import { Surface } from '../render/surfaces';
import { door, lampAt, pane, roof } from './bodywork';
import { buildCabin } from './cabin';
import { RAIL_TOP } from './line';
import { buildPlough, buildTruck, buildUnderframe } from './running';
import { Shell, type End } from './shell';
import { CAR, DOOR, LINING, Y, color, forward, paint, turned } from './style';
import { GAUGE } from './track';

const NOSE: End = { deep: 0.74, round: 0.56 },
  JOINT: End = { deep: 0.16, round: 0.32 };

/** Everything that only the end of a train has: windscreens, lamps, a name board and the plough. */
function cabEnd(k: Kit, shell: Shell, end: number) {
  const middle = end > 0 ? shell.front : shell.back,
    x = (end * shell.length) / 2;
  shell.bar(middle - 0.42, middle + 0.42, Y.lintel + 0.06, Y.eaves - 0.09, 0, 0.05, color.brass, paint);
  shell.strip(middle - 0.38, middle + 0.38, Y.lintel + 0.085, Y.eaves - 0.115, 0.056, 0.056, color.lens, {
    surface: Surface.Lamp,
    jitter: 0,
  });
  for (const n of [-1, 0, 1])
    shell.strip(
      middle + n * 0.2 - 0.06,
      middle + n * 0.2 + 0.06,
      Y.lintel + 0.115,
      Y.eaves - 0.145,
      0.06,
      0.06,
      color.board,
    );
  // Lining on the nose drops to a point in the middle.
  for (const side of [-1, 1])
    k.rod([x + end * 0.012, Y.belt - 0.12, side * 0.62], [x + end * 0.03, Y.floor + 0.2, 0], 0.018, color.line, {
      jitter: 0,
      surface: Surface.Gloss,
    });
  turned(
    k,
    [
      [0.001, 0.05],
      [0.13, 0.045],
      [0.15, 0.0],
    ],
    color.brass,
    [x + end * 0.01, Y.belt - 0.3, 0],
    forward(end),
    20,
  );
  const lens = end > 0 ? color.lens : color.tail;
  lampAt(k, [x - end * 0.38, Y.eaves + 0.43, 0], end, 0.21, end > 0 ? color.lens : '#5a3a36');
  for (const z of [-0.78, 0.78]) lampAt(k, [x - end * 0.02, Y.floor + 0.24, z], end, 0.105, lens);
  k.rod([x - end * 0.5, Y.eaves + 0.26, 0], [x - end * 0.42, Y.eaves + 0.36, 0], 0.04, color.dark);
  for (const z of [-0.98, 0.98])
    k.rod([x - end * 0.06, Y.floor + 0.12, z], [x - end * 0.06, Y.belt + 0.05, z], 0.017, color.brass);
  // Coupling and hoses.
  k.box(0.34, 0.14, 0.18, [x + end * 0.12, Y.skirt - 0.06, 0], color.dark);
  for (const z of [-0.34, 0.34]) k.rod([x, Y.skirt, z], [x + end * 0.13, Y.skirt - 0.24, z], 0.025, color.dark);
  if (end > 0) buildPlough(k, x - 0.02, shell.width, Y.skirt - 0.12);
}

/** The two doors of one side that can slide, towards the back and the front end, each in a kit of its own. */
export type Leaves = Record<-1 | 1, Kit>;

/**
 * One carriage, standing on the rails and looking along +x. `cab` says which end, if any, has a driver.
 * With `leaves` the doors on the -z side, where the platform is, are drawn there and can slide.
 */
export function buildCarriage(k: Kit, cab: -1 | 0 | 1, leaves?: Leaves) {
  const { length, width } = CAR;
  k.at([0, RAIL_TOP, 0], 0, () => {
    const shellOn = (kit: Kit) => new Shell(kit, length, width, cab > 0 ? NOSE : JOINT, cab < 0 ? NOSE : JOINT),
      shell = shellOn(k);
    // What stays closed between two heights, given the openings along the outline.
    const holes: [number, number][] = [],
      doorways: [number, number][] = [];
    for (const side of [-1, 1]) {
      for (const x of [-1, 1] as const) {
        const u = shell.on(side, x * DOOR.x),
          leaf = side < 0 && leaves?.[x];
        if (leaf) leaf.at([0, RAIL_TOP, 0], 0, () => door(shell, u, shellOn(leaf)));
        else door(shell, u);
        doorways.push([u - DOOR.half, u + DOOR.half]);
      }
      const panes = 7,
        pitch = 0.72;
      for (let n = 0; n < panes; n++) {
        const u = shell.on(side, (n - (panes - 1) / 2) * pitch);
        pane(shell, u, 0.6);
        holes.push([u - 0.3, u + 0.3]);
      }
    }
    if (cab) {
      const middle = cab > 0 ? shell.front : shell.back;
      for (const [off, wide] of [
        [-0.74, 0.54],
        [0, 0.72],
        [0.74, 0.54],
      ]) {
        pane(shell, middle + off, wide, Y.sill, Y.lintel);
        holes.push([middle + off - wide / 2, middle + off + wide / 2]);
      }
    }
    const between = (open: [number, number][], draw: (from: number, to: number) => void) => {
      const sorted = [...open].sort((a, b) => a[0] - b[0]);
      sorted.forEach(([, end], i) => draw(end, i + 1 < sorted.length ? sorted[i + 1][0] : sorted[0][0] + shell.around));
    };
    between(doorways, (a, b) => {
      shell.strip(a, b, Y.skirt, Y.floor, -0.03, 0.012, color.lower, paint);
      shell.strip(a, b, Y.floor, Y.belt, 0.012, 0, color.lower, paint);
      shell.lining(a, b, Y.floor, Y.sill, LINING, color.wood, { surface: Surface.Indoor });
      shell.bar(a, b, Y.belt, Y.sill, 0, 0.045, color.line, paint);
      shell.bar(a, b, Y.belt - 0.075, Y.belt - 0.055, 0, 0.012, color.line, paint);
      shell.bar(a, b, Y.floor + 0.07, Y.floor + 0.09, 0.008, 0.022, color.line, paint);
    });
    between([...holes, ...doorways], (a, b) => {
      shell.strip(a, b, Y.sill, Y.lintel, 0, 0, color.upper, paint);
      shell.lining(a, b, Y.sill, Y.lintel, LINING, color.wood, { surface: Surface.Indoor });
    });
    shell.strip(0, shell.around, Y.lintel, Y.eaves, 0, 0, color.upper, paint);
    shell.lining(0, shell.around, Y.lintel, Y.eaves, LINING, color.upper, { surface: Surface.Indoor });
    shell.bar(0, shell.around, Y.lintel + 0.02, Y.lintel + 0.05, 0, 0.03, color.line, paint);
    roof(k, shell, cab);
    buildCabin(k, length - 1, width, Y.floor, Y.eaves - 0.04);
    buildUnderframe(k, length, width, Y.floor);
    for (const x of [-1, 1]) {
      buildTruck(k, (x * CAR.bogies) / 2, GAUGE);
      // A step under each door.
      for (const z of [-1, 1])
        k.box(0.72, 0.035, 0.22, [x * DOOR.x, Y.skirt - 0.16, z * (width / 2 - 0.04)], color.wood);
    }
    for (const end of [-1, 1] as const) {
      if (cab === end) cabEnd(k, shell, end);
      // Folded bellows between two carriages.
      else
        for (let n = 0; n < 5; n++)
          k.box(
            0.035,
            1.8 - (n % 2) * 0.1,
            1.06 - (n % 2) * 0.1,
            [end * (length / 2 + 0.03 + n * 0.055), Y.floor + 0.92, 0],
            color.dark,
          );
    }
  });
}
