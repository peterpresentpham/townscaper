import * as THREE from 'three';
import type { Vec3 } from '../render/kit';

/** One lump of clay: how far a point is from it, how softly it melts into the rest, and how light it is. */
interface Lump {
  far: (x: number, y: number, z: number) => number;
  melt: number;
  tint: number;
  /** Cuts a groove instead of adding. */
  groove: boolean;
}
interface Touch {
  melt?: number;
  tint?: number;
  groove?: boolean;
}
/** Points this many cells apart are looked at first, to skip all that is empty or deep inside. */
const BLOCK = 4;
/** The distance to a stretched ball is only a guess, so stay this much on the safe side. */
const SAFE = 1.8;

/**
 * Models a figure from lumps that melt into each other, like clay. So a sleeve grows out of a shoulder,
 * without the seams that separate parts would show.
 */
export class Clay {
  private lumps: Lump[] = [];
  private frame = new THREE.Matrix4();
  private low = new THREE.Vector3(Infinity, Infinity, Infinity);
  private high = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  private shade = 0;
  private sheets: Skin[] = [];

  /** `ripple` is how deep the folds of the cloth are. */
  constructor(private ripple = 0) {}

  /** Everything added inside `make` is turned round `pivot`. */
  turned(pivot: Vec3, [x, y, z]: Vec3, make: () => void) {
    const before = this.frame.clone(),
      to = new THREE.Vector3(...pivot);
    this.frame
      .multiply(new THREE.Matrix4().makeTranslation(to))
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z)))
      .multiply(new THREE.Matrix4().makeTranslation(to.negate()));
    make();
    this.frame = before;
    return this;
  }
  /** A ball, stretched along each axis and then turned. */
  ball(at: Vec3, [a, b, c]: Vec3, touch: Touch = {}, turn: Vec3 = [0, 0, 0]) {
    const place = this.frame
        .clone()
        .multiply(new THREE.Matrix4().makeTranslation(...at))
        .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn))),
      m = place.clone().invert().elements;
    this.reach(new THREE.Vector3().setFromMatrixPosition(place), Math.max(a, b, c));
    return this.add(touch, (x, y, z) => {
      const u = (m[0] * x + m[4] * y + m[8] * z + m[12]) / a,
        v = (m[1] * x + m[5] * y + m[9] * z + m[13]) / b,
        w = (m[2] * x + m[6] * y + m[10] * z + m[14]) / c,
        near = Math.sqrt(u * u + v * v + w * w),
        steep = Math.sqrt((u / a) ** 2 + (v / b) ** 2 + (w / c) ** 2);
      return steep < 1e-6 ? -Math.min(a, b, c) : (near * (near - 1)) / steep;
    });
  }
  /** A round limb from one point to another, thick at one end and thin at the other. */
  limb(from: Vec3, to: Vec3, thick: number, thin = thick, touch: Touch = {}) {
    const a = new THREE.Vector3(...from).applyMatrix4(this.frame),
      b = new THREE.Vector3(...to).applyMatrix4(this.frame),
      way = b.clone().sub(a),
      long = way.lengthSq() || 1;
    this.reach(a, thick);
    this.reach(b, thin);
    return this.add(touch, (x, y, z) => {
      const dx = x - a.x,
        dy = y - a.y,
        dz = z - a.z,
        t = Math.min(1, Math.max(0, (dx * way.x + dy * way.y + dz * way.z) / long));
      return Math.hypot(dx - way.x * t, dy - way.y * t, dz - way.z * t) - thick - (thin - thick) * t;
    });
  }
  /** A box with rounded edges. `half` is half its size along each axis. */
  box(at: Vec3, half: Vec3, round: number, touch: Touch = {}) {
    const place = this.frame.clone().multiply(new THREE.Matrix4().makeTranslation(...at)),
      m = place.clone().invert().elements;
    this.reach(new THREE.Vector3().setFromMatrixPosition(place), Math.hypot(...half));
    return this.add(touch, (x, y, z) => {
      const u = Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]) - half[0] + round,
        v = Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) - half[1] + round,
        w = Math.abs(m[2] * x + m[6] * y + m[10] * z + m[14]) - half[2] + round;
      return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(0, Math.max(u, v, w)) - round;
    });
  }
  /** Too thin for clay: a sheet turned round an upright axis, such as a brim. `bend` pushes its points about. */
  sheet(profile: [number, number][], at: Vec3, tint = 0, bend?: (p: THREE.Vector3, turn: number) => void) {
    const shape = new THREE.LatheGeometry(
        new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r, y, 0)))
          .getPoints(profile.length * 2)
          .map(({ x, y }) => new THREE.Vector2(Math.max(0, x), y)),
        40,
      ),
      spots = shape.getAttribute('position'),
      p = new THREE.Vector3();
    if (bend)
      for (let i = 0; i < spots.count; i++) {
        p.fromBufferAttribute(spots, i);
        bend(p, Math.atan2(p.x, p.z));
        spots.setXYZ(i, p.x, p.y, p.z);
      }
    if (bend) shape.computeVertexNormals();
    return this.keep(shape.translate(...at), tint);
  }
  /** Too thin for clay: a stick, a strap or a handle along some points. */
  cord(points: Vec3[], thick: number, tint = 0) {
    const way = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.keep(new THREE.TubeGeometry(way, points.length * 5, thick, 8), tint);
  }
  private keep(shape: THREE.BufferGeometry, tint: number) {
    shape.applyMatrix4(this.frame);
    const position = [...shape.getAttribute('position').array],
      normal = [...shape.getAttribute('normal').array],
      index = [...shape.getIndex()!.array];
    this.sheets.push({ position, normal, index, tint: Array<number>(position.length / 3).fill(tint) });
    return this;
  }
  private reach(at: THREE.Vector3, by: number) {
    this.low.min(at.clone().subScalar(by));
    this.high.max(at.clone().addScalar(by));
  }
  private add({ melt = 0.03, tint = 0, groove = false }: Touch, far: Lump['far']) {
    this.lumps.push({ far, melt, tint, groove });
    return this;
  }
  /** The lumps that matter within `reach` of a place. */
  private near(x: number, y: number, z: number, reach: number) {
    const far = this.lumps.map((lump) => lump.far(x, y, z)),
      least = Math.min(...far.filter((_, n) => !this.lumps[n].groove));
    return this.lumps.filter(({ groove, melt }, n) => far[n] < (groove ? reach : least + 2 * reach) + melt);
  }
  /** Distance to the surface, below 0 inside. Leaves the tint of that place in `shade`. */
  private at(x: number, y: number, z: number, lumps = this.lumps) {
    let d = 1e3,
      tint = 0;
    for (const lump of lumps) {
      const e = lump.far(x, y, z);
      if (lump.groove) {
        const h = Math.max(0, lump.melt - Math.abs(d + e)) / lump.melt;
        d = Math.max(d, -e) + h * h * lump.melt * 0.25;
        continue;
      }
      const part = Math.min(1, Math.max(0, 0.5 + (0.5 * (d - e)) / lump.melt));
      d += (e - d) * part - lump.melt * part * (1 - part);
      tint += (lump.tint - tint) * part;
    }
    this.shade = tint;
    return d + this.ripple * Math.sin(21 * x + 5 * Math.sin(9 * y + 4 * z)) * Math.sin(16 * y - 11 * z + 3 * x);
  }

  /** The skin of the figure as triangles, with a corner in every cell the surface runs through. */
  bake(cell: number): Skin[] {
    const from = this.low.clone().subScalar(cell * 2),
      count = (n: 'x' | 'y' | 'z') => Math.ceil((this.high[n] - from[n]) / cell / BLOCK + 1) * BLOCK + 1,
      [nx, ny, nz] = [count('x'), count('y'), count('z')],
      field = new Float32Array(nx * ny * nz).fill(1),
      spot = (i: number, j: number, k: number) => i + nx * (j + ny * k);
    const half = (BLOCK * cell) / 2,
      skip = half * Math.sqrt(3) * SAFE,
      lists = new Map<number, Lump[]>();
    for (let k = 0; k < nz - 1; k += BLOCK)
      for (let j = 0; j < ny - 1; j += BLOCK)
        for (let i = 0; i < nx - 1; i += BLOCK) {
          const centre = [from.x + i * cell + half, from.y + j * cell + half, from.z + k * cell + half] as const,
            lumps = this.near(...centre, skip),
            middle = this.at(...centre, lumps),
            far = Math.abs(middle) > skip;
          if (!far) lists.set(spot(i, j, k), lumps);
          for (let c = k; c <= k + BLOCK; c++)
            for (let b = j; b <= j + BLOCK; b++)
              for (let a = i; a <= i + BLOCK; a++) {
                const n = spot(a, b, c);
                if (!far) {
                  if (field[n] === 1 || Math.abs(field[n]) === FAR)
                    field[n] = this.at(from.x + a * cell, from.y + b * cell, from.z + c * cell, lumps);
                } else if (field[n] === 1) field[n] = Math.sign(middle) * FAR;
              }
        }
    const corner = new Int32Array(nx * ny * nz).fill(-1),
      position: number[] = [],
      normal: number[] = [],
      tint: number[] = [],
      index: number[] = [];
    for (let k = 0; k < nz - 1; k++)
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          let [x, y, z, hits] = [0, 0, 0, 0];
          for (const [a, b] of EDGES) {
            const p = field[spot(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))],
              q = field[spot(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))];
            if (p < 0 === q < 0) continue;
            const t = p / (p - q);
            x += (a & 1) + ((b & 1) - (a & 1)) * t;
            y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
            hits++;
          }
          if (!hits) continue;
          corner[spot(i, j, k)] = position.length / 3;
          x = from.x + (i + x / hits) * cell;
          y = from.y + (j + y / hits) * cell;
          z = from.z + (k + z / hits) * cell;
          const lumps = lists.get(spot(i - (i % BLOCK), j - (j % BLOCK), k - (k % BLOCK))),
            e = cell * 0.35,
            n = new THREE.Vector3(
              this.at(x + e, y, z, lumps) - this.at(x - e, y, z, lumps),
              this.at(x, y + e, z, lumps) - this.at(x, y - e, z, lumps),
              this.at(x, y, z + e, lumps) - this.at(x, y, z - e, lumps),
            ).normalize(),
            off = this.at(x, y, z, lumps);
          position.push(x - n.x * off, y - n.y * off, z - n.z * off);
          normal.push(n.x, n.y, n.z);
          tint.push(this.shade);
        }
    // Every edge that crosses the surface gets a face between the four cells round it.
    const step = [1, nx, nx * ny];
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const here = spot(i, j, k);
          for (let axis = 0; axis < 3; axis++) {
            const inside = field[here] < 0;
            if (inside === field[here + step[axis]] < 0) continue;
            const u = step[(axis + 1) % 3],
              v = step[(axis + 2) % 3],
              [a, b, c, d] = [corner[here - u - v], corner[here - v], corner[here], corner[here - u]];
            if (inside) index.push(a, b, c, a, c, d);
            else index.push(a, c, b, a, d, c);
          }
        }
    return [{ position, normal, tint, index }, ...this.sheets];
  }
}
const FAR = 9;
/** Pairs of corners of a cell, numbered by their bits: x is 1, y is 2, z is 4. */
const EDGES = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((a) => [1, 2, 4].filter((b) => !(a & b)).map((b) => [a, a | b]));
/** Triangles with a shade for each corner. */
export interface Skin {
  position: number[];
  normal: number[];
  tint: number[];
  index: number[];
}
