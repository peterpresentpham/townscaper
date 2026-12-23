import * as THREE from 'three';
import type { AddOptions, Kit } from '../render/kit';

interface Point {
  x: number;
  z: number;
  /** Which way is out. */
  nx: number;
  nz: number;
  /** Way along the outline up to here. */
  at: number;
}
/** How a carriage ends: how deep the curve is, and how round. 0 would be a flat end with sharp corners. */
export interface End {
  deep: number;
  round: number;
}

/**
 * The walls of a carriage follow one outline seen from above, and everything on them is a strip along it:
 * panels, windows, mouldings. So all of it bends round the ends together.
 * The outline starts at the back of the +z side, runs forward to +x, round the front and back again.
 */
export class Shell {
  private readonly points: Point[] = [];
  readonly around: number;
  /** Where the middle of the front and of the back end lies along the outline. */
  readonly front: number;
  readonly back: number;
  /** Half the length of the straight sides, on the front half and on the back half. */
  private readonly ahead: number;
  private readonly behind: number;

  constructor(
    private readonly kit: Kit,
    readonly length: number,
    readonly width: number,
    front: End,
    back: End,
  ) {
    this.ahead = length / 2 - front.deep;
    this.behind = length / 2 - back.deep;
    const ring: [number, number][] = [];
    const curve = (end: End, side: number) => {
      const from = side > 0 ? this.ahead : this.behind,
        steps = 22;
      for (let n = 0; n <= steps; n++) {
        const a = (n / steps) * Math.PI,
          c = Math.sin(a) ** end.round,
          s = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** end.round;
        ring.push([side * (from + end.deep * c), (side * width * s) / 2]);
      }
    };
    curve(front, 1);
    curve(back, -1);
    ring.unshift(ring[ring.length - 1]);
    let at = 0;
    ring.forEach(([x, z], i) => {
      if (i) at += Math.hypot(x - ring[i - 1][0], z - ring[i - 1][1]);
      this.points.push({ x, z, nx: 0, nz: 0, at });
    });
    const last = ring.length - 1;
    this.points.forEach((p, i) => {
      const [ax, az] = ring[i ? i - 1 : last - 1],
        [bx, bz] = ring[i < last ? i + 1 : 1],
        long = Math.hypot(bx - ax, bz - az) || 1;
      p.nx = -(bz - az) / long;
      p.nz = (bx - ax) / long;
    });
    this.around = at;
    const half = (side: number) => {
      const tip = this.points.reduce((best, p) => (side * p.x > side * best.x + 1e-6 ? p : best));
      return tip.at;
    };
    this.front = half(1);
    this.back = half(-1);
  }
  /** The place along the outline of a point `x` on the +z side, or on the other one. */
  on(side: number, x: number) {
    const straight = this.ahead + this.behind;
    if (side > 0) return x + this.behind;
    const start = this.points.find((p) => p.at > straight && p.z < 0 && Math.abs(p.z + this.width / 2) < 1e-6)!;
    return start.at + (this.ahead - x);
  }
  private place(u: number, out: number, y: number): [number, number, number] {
    const at = ((u % this.around) + this.around) % this.around;
    let i = this.points.findIndex((p) => p.at >= at);
    if (i < 1) i = 1;
    const a = this.points[i - 1],
      b = this.points[i],
      k = (at - a.at) / (b.at - a.at || 1),
      mix = (p: number, q: number) => p + (q - p) * k;
    return [mix(a.x, b.x) + mix(a.nx, b.nx) * out, y, mix(a.z, b.z) + mix(a.nz, b.nz) * out];
  }
  /** Places between two ends at which the outline bends, with both ends. */
  private stops(from: number, to: number) {
    const inside: number[] = [];
    for (const turn of [0, this.around])
      for (const p of this.points) if (p.at + turn > from + 1e-4 && p.at + turn < to - 1e-4) inside.push(p.at + turn);
    return [from, ...inside, to];
  }
  private faces(list: number[], color: string, o: AddOptions) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    this.kit.add(g, color, { jitter: 0, ...o });
  }
  /** A band along the outline. It may lean: `low` and `high` say how far out its two edges are. */
  strip(
    from: number,
    to: number,
    y0: number,
    y1: number,
    low: number,
    high: number,
    color: string,
    o: AddOptions = {},
  ) {
    const list: number[] = [],
      stops = this.stops(from, to);
    for (let i = 1; i < stops.length; i++) {
      const a = this.place(stops[i - 1], low, y0),
        b = this.place(stops[i], low, y0),
        c = this.place(stops[i], high, y1),
        d = this.place(stops[i - 1], high, y1);
      list.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    this.faces(list, color, o);
  }
  /** The same band seen from inside the carriage. */
  lining(from: number, to: number, y0: number, y1: number, out: number, color: string, o: AddOptions = {}) {
    this.strip(from, to, y1, y0, out, out, color, o);
  }
  /** A raised or sunken bar: front, top, underside and, unless it runs all the way round, its ends. */
  bar(from: number, to: number, y0: number, y1: number, foot: number, out: number, color: string, o: AddOptions = {}) {
    this.strip(from, to, y0, y1, out, out, color, o);
    this.strip(from, to, y1, y1, out, foot, color, o);
    this.strip(from, to, y0, y0, foot, out, color, o);
    if (to - from > this.around - 1e-3) return;
    this.jamb(from, y0, y1, foot, out, -1, color, o);
    this.jamb(to, y0, y1, foot, out, 1, color, o);
  }
  /** An upright face across the wall, closing the side of an opening. `way` is 1 if it looks along the outline. */
  jamb(
    u: number,
    y0: number,
    y1: number,
    inner: number,
    outer: number,
    way: number,
    color: string,
    o: AddOptions = {},
  ) {
    const [a, b] = way > 0 ? [outer, inner] : [inner, outer];
    const p = this.place(u, a, y0),
      q = this.place(u, b, y0),
      r = this.place(u, b, y1),
      s = this.place(u, a, y1);
    this.faces([...p, ...q, ...r, ...p, ...r, ...s], color, o);
  }
  /** Rings that close in over the carriage. Each step is [share of the outline that is left, height]. */
  dome(steps: [number, number][], color: string, o: AddOptions = {}, stretch = 1) {
    const list: number[] = [];
    // The ends close in as far as the sides do, not in proportion to the length.
    const ring = ([share, y]: [number, number]) =>
      this.points.map(({ x, z }) => {
        const inward = (this.width / 2) * (1 - share) * stretch;
        return [x - Math.sign(x) * Math.min(Math.abs(x), inward), y, z * share];
      });
    for (let n = 1; n < steps.length; n++) {
      const low = ring(steps[n - 1]),
        high = ring(steps[n]);
      for (let i = 1; i < low.length; i++)
        list.push(...low[i - 1], ...low[i], ...high[i], ...low[i - 1], ...high[i], ...high[i - 1]);
    }
    this.faces(list, color, o);
  }
}
