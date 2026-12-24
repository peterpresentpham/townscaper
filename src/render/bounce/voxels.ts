/** Side of one block of the light grid. A storey is a little over two blocks high. */
export const BLOCK = 0.8;

/** Corners and colours of one mesh, as `pack` leaves them. */
export interface Shape {
  position: Float32Array;
  color: Float32Array;
  index: Uint16Array | Uint32Array;
}
/** The surface inside each block a mesh touches: x, y, z of the block, area, then red, green and blue times area. */
export type Splat = Float32Array;
export const SPLAT = 7;

/** Keys stay unique for blocks up to 512 away from the middle. */
const HALF = 512,
  WIDE = 1024;

/** Spreads the triangles of a mesh over the blocks they pass through. */
export function splat({ position, color, index }: Shape): Splat {
  const slots = new Map<number, number>(),
    out: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const a = 3 * index[i],
      b = 3 * index[i + 1],
      c = 3 * index[i + 2];
    const [ax, ay, az] = [position[a], position[a + 1], position[a + 2]],
      [ux, uy, uz] = [position[b] - ax, position[b + 1] - ay, position[b + 2] - az],
      [vx, vy, vz] = [position[c] - ax, position[c + 1] - ay, position[c + 2] - az];
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx,
      double = Math.hypot(nx, ny, nz);
    if (double < 1e-6) continue;
    const longest = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)),
      steps = Math.max(1, Math.ceil(longest / (0.5 * BLOCK))),
      area = double / (steps * steps),
      // A wall on the border of two blocks belongs to the one behind it.
      inwards = 0.02 / double;
    for (let row = 0; row < steps; row++)
      // Upright and upside-down triangles take turns, so that every sample stands for the same area.
      for (let n = 0; n < 2 * (steps - row) - 1; n++) {
        const third = n % 2 ? 2 / 3 : 1 / 3,
          s = ((n >> 1) + third) / steps,
          t = (row + third) / steps;
        const x = Math.floor((ax + ux * s + vx * t - nx * inwards) / BLOCK),
          y = Math.floor((ay + uy * s + vy * t - ny * inwards) / BLOCK),
          z = Math.floor((az + uz * s + vz * t - nz * inwards) / BLOCK),
          key = x + HALF + WIDE * (z + HALF + WIDE * (y + HALF));
        let at = slots.get(key);
        if (at === undefined) {
          slots.set(key, (at = out.length));
          out.push(x, y, z, 0, 0, 0, 0);
        }
        out[at + 3] += area / 2;
        for (let k = 0; k < 3; k++) out[at + 4 + k] += (area / 2) * color[a + k];
      }
  }
  return new Float32Array(out);
}
