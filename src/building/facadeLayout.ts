import type { Cell } from '../core/cell';
import { hash } from '../core/grid';
import type { Town } from '../core/town';
import { paintFor } from './paint';
import { CORNER_CUT, isCut, wallFrame } from './walls';

// Half width an opening needs beside its axis, including sill, shutters, awning or doorstep.
const ROOM = { window: 0.42, wide: 0.6, door: 0.63 };
const LAMP_GAP = 0.62; // smallest offset that leaves the lamp clear between door and window

/** Outline of a window. `twin` is two small arches under one, as in Venice. */
export type Shape = 'square' | 'arch' | 'point' | 'twin' | 'round';
/** Height of the straight part, below any arch. A round window keeps the height of a square one. */
const SPRING: Record<Shape, number> = { square: 0.76, arch: 0.6, point: 0.48, twin: 0.6, round: 0.76 };
/** Every house keeps to one kind of window. */
function shapeOf(i: number): Shape {
  const n = hash(i, 131);
  return n < 0.42 ? 'square' : n < 0.68 ? 'arch' : n < 0.84 ? 'point' : 'twin';
}

export const isStreet = (c?: Cell) => c?.t === 'road' || c?.t === 'bridge';

export function frontOf(town: Town, i: number, f: number): number {
  // mặt tiền: ưu tiên đường, rồi kênh, rồi đất trống
  let best = 0,
    top = -1;
  for (let d = 0; d < 4; d++) {
    const c = town.at(i, d);
    const base = !c || town.hasAt(i, d, f) ? 0 : isStreet(c) ? 20 : c.t === 'water' ? 10 : 5;
    const score = base + +town.hasAt(i, d + 1, f) + +town.hasAt(i, d + 3, f);
    if (score > top) {
      top = score;
      best = d;
    }
  }
  return best;
}

// World units in the rigid axes of each wall. All positions use the bottom of
// the opening as their datum. No random stream is consumed by the layout.
export function floorLayout(town: Town, i: number, f: number) {
  const front = f ? -1 : frontOf(town, i, f);
  const tone = town.cells[i].rooms[f] ?? 0,
    usual = shapeOf(i);
  const phase = Math.floor(hash(i, 91) * 7);
  const faces = [];
  for (let d = 0; d < 4; d++) {
    if (town.hasAt(i, d, f)) continue;
    const entrance = d === front;
    const style = f ? (phase + d * 2 + f * (i % 2 ? 3 : 4)) % 7 : -1;
    const clear = f > 0 && !town.hasAt(i, d, f - 1);
    const frame = wallFrame(town.warpOf(i), d);
    // Visible stretch of wall between bevelled corners.
    const from = -frame.length / 2 + (isCut(town, i, d + 3, f) ? CORNER_CUT : 0),
      to = frame.length / 2 - (isCut(town, i, d, f) ? CORNER_CUT : 0);
    const axis = (from + to) / 2,
      half = (to - from) / 2;
    const wanted = f ? style === 2 || hash(i, d, 42) > 0.62 : hash(i, d, f, 4) > 0.54 || entrance;
    const offset = f ? 0.7 : 0.72;
    const wide = style === 1 || style === 6 || style === 3;
    const room = entrance ? ROOM.door : wide ? ROOM.wide : ROOM.window;
    const spread = Math.min(offset, half - room);
    // Narrow walls carry one centred opening instead of squeezing in two.
    const pair = wanted && spread >= (entrance ? LAMP_GAP : room + 0.03);
    // `x` is the nominal slot. It seeds the variation, independent of wall length.
    const plain = style === 3 && clear; // an awning needs a straight top
    const porthole = f > 0 && !pair && !clear && style === 4 && hash(i, d, f, 132) < 0.7;
    const shape: Shape = porthole ? 'round' : plain ? 'square' : usual;
    const openings = (pair ? [-offset, offset] : [0]).map((x) => {
      const door = entrance && x <= 0;
      const width = door ? 0.88 : 0.56;
      return {
        x: axis + Math.sign(x) * spread,
        y: door ? 0.14 : f ? 0.68 : 0.93,
        door,
        width,
        height: door ? 1.32 : SPRING[shape],
        shape: door ? ('arch' as Shape) : shape,
        paint: paintFor(tone, i, door),
        shutters:
          shape !== 'square' && shape !== 'arch'
            ? false
            : f
              ? style === 1 || style === 6
              : !pair && hash(i, d, f, 2) < 0.54,
        /** Which windows light up first in the evening: the lowest. */
        glow: hash(i, d, f, x * (f ? 10 : 100)),
      };
    });
    const accent = openings[Math.floor(hash(i, d, f, 17) * openings.length)];
    const balcony = style === 2 && clear;
    const planter = style === 0 || style === 5 || (balcony && hash(i, f) < 0.54);
    faces.push({
      d,
      frame,
      from,
      to,
      balconyWidth: Math.min(2.34, to - from - 0.1),
      entrance,
      openings,
      accent,
      balcony,
      planter,
      awning: style === 3 && clear,
      lampX: openings[0].x + (pair ? Math.min(0.78, spread + 0.08) : 0.78),
    });
  }
  return faces;
}

export type FaceLayout = ReturnType<typeof floorLayout>[number];
export type Opening = FaceLayout['openings'][number];
