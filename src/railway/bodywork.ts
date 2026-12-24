import type { Kit, Vec3 } from '../render/kit';
import { Surface } from '../render/surfaces';
import { Shell } from './shell';
import { DOOR, LINING, Y, color, forward, paint, turned } from './style';

/** An opening with a wooden sash, a small upper pane and clear glass, set into the wall. */
export function pane(shell: Shell, middle: number, wide: number, low: number = Y.sill, high: number = Y.lintel) {
  const a = middle - wide / 2,
    b = middle + wide / 2,
    deep = -0.075,
    sash = 0.032;
  shell.strip(a, b, low, low, 0, deep, color.upper, paint);
  shell.strip(a, b, high, high, deep, 0, color.upper, paint);
  shell.jamb(a, low, high, deep, 0, 1, color.upper, paint);
  shell.jamb(b, low, high, deep, 0, -1, color.upper, paint);
  const wood = { surface: Surface.Gloss, jitter: 0.02 };
  const split = low + (high - low) * 0.82;
  for (const [y0, y1] of [
    [low, low + sash * 1.4],
    [split - sash / 2, split + sash / 2],
    [high - sash, high],
  ])
    shell.bar(a, b, y0, y1, deep - 0.03, deep + 0.03, color.sash, wood);
  for (const u of [a, b - sash]) shell.strip(u, u + sash, low, high, deep + 0.03, deep + 0.03, color.sash, wood);
  shell.strip(a, b, low, high, deep, deep, color.glass, { water: true });
}

/** A door in its frame. One that slides has a `leaf` of its own to be drawn on, and leaves an opening behind. */
export function door(shell: Shell, middle: number, leaf = shell) {
  const a = middle - DOOR.half,
    b = middle + DOOR.half,
    deep = -0.06,
    wood = { surface: Surface.Gloss, jitter: 0.03 };
  shell.jamb(a, Y.floor, Y.belt, deep, 0, 1, color.lower, paint);
  shell.jamb(a, Y.belt, Y.lintel, deep, 0, 1, color.upper, paint);
  shell.jamb(b, Y.floor, Y.belt, deep, 0, -1, color.lower, paint);
  shell.jamb(b, Y.belt, Y.lintel, deep, 0, -1, color.upper, paint);
  shell.strip(a, b, Y.lintel, Y.lintel, deep, 0, color.upper, paint);
  const low = Y.belt + 0.02,
    high = Y.lintel - 0.12,
    rail = 0.11;
  leaf.strip(a, b, Y.floor, low, deep, deep, color.wood, wood);
  leaf.strip(a, b, high, Y.lintel, deep, deep, color.wood, wood);
  for (const u of [a, b - rail]) leaf.strip(u, u + rail, low, high, deep, deep, color.wood, wood);
  leaf.strip(a + rail, b - rail, low, high, deep - 0.025, deep - 0.025, color.glass, { water: true });
  // Two sunken panels, a kick plate and a handle.
  for (const [u0, u1] of [
    [a + 0.09, middle - 0.03],
    [middle + 0.03, b - 0.09],
  ])
    leaf.bar(u0, u1, Y.floor + 0.22, Y.belt - 0.1, deep, deep + 0.022, color.sash, wood);
  leaf.bar(a, b, Y.floor, Y.floor + 0.11, deep, deep + 0.012, color.brass, paint);
  leaf.bar(b - 0.09, b - 0.05, Y.belt - 0.05, Y.belt + 0.12, deep, deep + 0.05, color.brass, paint);
  if (leaf !== shell) {
    // The wall is as thick as the frame and the lining together, and so nearly is the leaf.
    const back = LINING + 0.005;
    for (const [u, way] of [
      [a, 1],
      [b, -1],
    ]) {
      shell.jamb(u, Y.floor, Y.lintel, LINING, deep, way, color.wood, wood);
      leaf.jamb(u, Y.floor, Y.lintel, back, deep, -way, color.wood, wood);
    }
    shell.strip(a, b, Y.lintel, Y.lintel, LINING, deep, color.wood, wood);
    shell.strip(a, b, Y.floor, Y.floor, 0, LINING, color.brass, paint);
  }
  // Gutter over the door, handrails beside it.
  shell.bar(a - 0.12, b + 0.12, Y.eaves - 0.13, Y.eaves - 0.09, 0, 0.06, color.upper, paint);
  for (const u of [a - 0.07, b + 0.05])
    shell.bar(u, u + 0.022, Y.belt - 0.35, Y.lintel - 0.2, 0.03, 0.055, color.brass, paint);
}

/** Two storeys of roof: a wide lower one, and a narrow one with little windows that lights the cabin. */
export function roof(k: Kit, shell: Shell, cab: number) {
  const tar = { jitter: 0, surface: Surface.Gloss };
  shell.bar(0, shell.around, Y.eaves - 0.05, Y.eaves + 0.03, 0, 0.085, color.upper, paint);
  const y = Y.eaves + 0.03;
  shell.dome(
    [
      [1.07, y],
      [1.03, y + 0.07],
      [0.93, y + 0.16],
      [0.78, y + 0.235],
      [0.6, y + 0.285],
      [0.3, y + 0.31],
      [0.02, y + 0.32],
    ],
    color.roof,
    tar,
  );
  const foot = y + 0.24,
    head = y + 0.5;
  const upper = new Shell(
    k,
    shell.length - (cab ? 2.2 : 1.5),
    1.08,
    { deep: 0.4, round: 0.7 },
    { deep: 0.4, round: 0.7 },
  );
  upper.strip(0, upper.around, foot, foot + 0.07, 0, 0, color.upper, paint);
  upper.strip(0, upper.around, head - 0.03, head, 0, 0, color.upper, paint);
  const panes = Math.round(upper.around / 0.42);
  for (let n = 0; n < panes; n++) {
    const u = (n / panes) * upper.around,
      wide = upper.around / panes;
    upper.strip(u, u + 0.09, foot + 0.07, head - 0.03, 0, 0, color.upper, paint);
    upper.strip(u + 0.09, u + wide, foot + 0.07, head - 0.03, -0.03, -0.03, '#ffd58e', {
      surface: Surface.Lamp,
      jitter: 0.06,
    });
  }
  upper.bar(0, upper.around, head, head + 0.035, 0, 0.07, color.roof, tar);
  upper.dome(
    [
      [1.13, head + 0.035],
      [1.0, head + 0.09],
      [0.7, head + 0.135],
      [0.02, head + 0.155],
    ],
    color.roof,
    tar,
  );
  // Ventilators like little torpedoes, in two rows.
  const from = -shell.length / 2 + 1.1,
    count = 6;
  for (let n = 0; n < count; n++)
    for (const side of [-1, 1]) {
      const p: Vec3 = [from + (n * (shell.length - 2.2)) / (count - 1), y + 0.33, side * 0.82];
      k.rod([p[0], p[1] - 0.12, p[2]], [p[0], p[1], p[2]], 0.035, color.vent);
      const body: [number, number][] = [
        [0, -0.2],
        [0.05, -0.18],
        [0.085, -0.1],
        [0.085, 0.1],
        [0.05, 0.18],
        [0, 0.2],
      ];
      turned(k, body, color.vent, p, forward(1), 12);
    }
}

export function lampAt(k: Kit, p: Vec3, end: number, size: number, lens: string) {
  const cup: [number, number][] = [
    [0.02, -0.55],
    [0.45, -0.45],
    [0.85, -0.12],
    [1, 0.3],
    [1.1, 0.34],
    [1.1, 0.44],
    [0.9, 0.44],
    [0.86, 0.34],
  ];
  const scaled = cup.map(([r, y]) => [r * size, y * size] as [number, number]);
  turned(k, scaled, color.brass, p, forward(end), 22);
  const glass: [number, number][] = [
    [0.88 * size, 0.36 * size],
    [0.6 * size, 0.47 * size],
    [0.001, 0.52 * size],
  ];
  turned(k, glass, lens, p, forward(end), 22, Surface.Lamp);
}
