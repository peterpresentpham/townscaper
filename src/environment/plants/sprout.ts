import * as THREE from 'three';
import { hash } from '../../core/grid';
import { weld } from '../../render/weld';

export const V = THREE.Vector3;
export type V3 = THREE.Vector3;
export const UP = new V(0, 1, 0);
/** Angle between neighbouring leaves on a stem. */
export const GOLDEN = 2.39996;

const colours = new Map<string, THREE.Color>();
export function colour(hex: string) {
  let c = colours.get(hex);
  if (!c) colours.set(hex, (c = new THREE.Color(hex)));
  return c;
}
/** Two directions square to `dir` and to each other. */
export function across(dir: V3): [V3, V3] {
  const a = new V(0, 0, 0).crossVectors(dir, Math.abs(dir.y) > 0.9 ? new V(1, 0, 0) : UP).normalize();
  return [a, new V().crossVectors(a, dir).normalize()];
}

/**
 * Collects the triangles of one plant. The far version makes the same random draws and only
 * leaves shapes out, so a plant keeps its outline when it changes detail.
 */
export class Sprout {
  private position: number[] = [];
  private normal: number[] = [];
  private paint: number[] = [];
  private draws = 0;
  constructor(
    private seed: number,
    readonly near: boolean,
  ) {}
  /** A fixed random number from 0 to 1. */
  rand() {
    return hash(this.seed, this.draws++, 211);
  }
  /** Draws a part whose far version needs fewer random numbers, without upsetting what comes after it. */
  apart(draw: () => void) {
    const from = this.draws;
    draw();
    this.draws = from + 400;
  }
  /** Adds something to a plant without changing a single draw of what comes after. */
  extra(draw: () => void) {
    const from = this.draws;
    this.draws = from + 100000;
    draw();
    this.draws = from;
  }
  between(a: number, b: number) {
    return a + (b - a) * this.rand();
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rand() * list.length)];
  }

  private corner(p: V3, n: V3, c: THREE.Color, light: number) {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.paint.push(c.r * light, c.g * light, c.b * light);
  }

  /** A folded leaf from `base` along `dir`. `normal` decides how it takes the light, not which way it lies. */
  leaf(base: V3, dir: V3, width: number, hex: string, normal: V3, light = 1, curl = 0.14) {
    const c = colour(hex);
    const side = new V().crossVectors(dir, normal);
    if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
    side.normalize();
    const length = dir.length();
    const mid = base
      .clone()
      .addScaledVector(dir, 0.46)
      .addScaledVector(normal, curl * length);
    const tip = base
      .clone()
      .add(dir)
      .addScaledVector(normal, -0.4 * curl * length);
    const left = mid
        .clone()
        .addScaledVector(side, -width)
        .addScaledVector(normal, 0.3 * width),
      right = mid
        .clone()
        .addScaledVector(side, width)
        .addScaledVector(normal, 0.3 * width);
    const nl = normal.clone().addScaledVector(side, 0.45).normalize(),
      nr = normal.clone().addScaledVector(side, -0.45).normalize();
    const root = 0.74 * light,
      end = 1.16 * light;
    if (this.near) {
      this.corner(base, nr, c, root);
      this.corner(right, nr, c, light);
      this.corner(mid, nr, c, 0.9 * light);
      this.corner(mid, nr, c, 0.9 * light);
      this.corner(right, nr, c, light);
      this.corner(tip, nr, c, end);
      this.corner(base, nl, c, root);
      this.corner(mid, nl, c, 0.9 * light);
      this.corner(left, nl, c, light);
      this.corner(mid, nl, c, 0.9 * light);
      this.corner(tip, nl, c, end);
      this.corner(left, nl, c, light);
    } else {
      this.corner(base, nr, c, root);
      this.corner(right, nr, c, light);
      this.corner(tip, nr, c, end);
      this.corner(base, nl, c, root);
      this.corner(tip, nl, c, end);
      this.corner(left, nl, c, light);
    }
  }

  /** One petal pointing along `out`, lifted towards `face`. Paler or darker towards its rim. */
  petal(center: V3, out: V3, face: V3, length: number, width: number, lift: number, inner: string, rim: string) {
    const side = new V().crossVectors(out, face).normalize();
    const at = (along: number, sideways: number, up: number) =>
      center
        .clone()
        .addScaledVector(out, along * length)
        .addScaledVector(side, sideways * width)
        .addScaledVector(face, up * length);
    const a = colour(inner),
      b = colour(rim);
    const n = face
      .clone()
      .addScaledVector(out, -0.55 * lift)
      .normalize();
    const root = at(0.06, 0, 0),
      left = at(0.58, -1, 0.62 * lift),
      right = at(0.58, 1, 0.62 * lift);
    const flat = Math.sqrt(Math.max(0.1, 1 - 0.6 * lift * lift));
    const tl = at(0.97 * flat, -0.46, lift),
      tr = at(0.97 * flat, 0.46, lift);
    this.corner(root, n, a, 0.9);
    this.corner(right, n, b, 0.95);
    this.corner(left, n, b, 0.95);
    this.corner(left, n, b, 0.95);
    this.corner(right, n, b, 0.95);
    this.corner(tr, n, b, 1.08);
    if (!this.near) return;
    this.corner(left, n, b, 0.95);
    this.corner(tr, n, b, 1.08);
    this.corner(tl, n, b, 1.08);
  }

  /** A stem or a branch through `points`, with a radius at each of them. */
  tube(points: V3[], radii: number[], hex: string, sides = this.near ? 7 : 4) {
    const c = colour(hex);
    const rings = points.map((p, i) => {
      const dir = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]);
      const [a, b] = across(dir.normalize());
      return Array.from({ length: sides }, (_, s) => {
        const t = (s * 2 * Math.PI) / sides;
        const n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t));
        return { n, p: p.clone().addScaledVector(n, radii[i]) };
      });
    });
    for (let i = 0; i + 1 < rings.length; i++)
      for (let s = 0; s < sides; s++) {
        const [a, b] = [rings[i][s], rings[i][(s + 1) % sides]],
          [d, e] = [rings[i + 1][s], rings[i + 1][(s + 1) % sides]];
        for (const { p, n } of [a, b, e, a, e, d]) this.corner(p, n, c, 0.92 + 0.12 * (s % 2));
      }
  }

  ball(center: V3, size: number, hex: string, squash = 1) {
    const g = new THREE.IcosahedronGeometry(1, this.near ? 2 : 1);
    const at = g.attributes.position,
      c = colour(hex);
    for (let i = 0; i < at.count; i++) {
      const n = new V().fromBufferAttribute(at, i);
      this.corner(new V(n.x, n.y * squash, n.z).multiplyScalar(size).add(center), n, c, 0.92 + 0.16 * n.y);
    }
    g.dispose();
  }

  /** Keeps a crown out of the houses beside it. */
  confine(radius: number) {
    const p = this.position;
    for (let i = 0; i < p.length; i += 3) {
      const r = Math.hypot(p[i], p[i + 2]);
      if (r <= radius) continue;
      const k = (radius + 0.15 * (r - radius)) / r;
      p[i] *= k;
      p[i + 2] *= k;
    }
  }

  build() {
    const [position, normal, color] = [this.position, this.normal, this.paint].map((list) => new Float32Array(list));
    return weld({ position, normal, color });
  }
}
