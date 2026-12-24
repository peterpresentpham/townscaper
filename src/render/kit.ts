import { hash } from '../core/grid';
import { Foliage, type Plant } from '../environment/garden';
import { HOUSE_SPAN } from './aging';
import { GLOW_SPAN } from './surfaceShader';
import type { Footprint } from './contact';
import { pack } from './pack';
import { boxOutline, joinPieces, outlineOf, rodOutline, transform, type Outline, type Piece } from './piece';
import { finishOf, Surface, surfaceMaterial, type Surroundings } from './surfaces';
// Bộ gom hình: mọi mảnh ghép đẩy hình khối có màu đỉnh vào đây, cuối cùng gộp thành 2 mesh.
import * as THREE from 'three';

export type Vec3 = [number, number, number];
export type Tint = (c: THREE.Color, x: number, y: number, z: number) => void;
export type Materials = Record<'solid' | 'glow' | 'water', THREE.Material>;
export type Warp = (x: number, z: number) => [number, number];
export function makeMaterials(around?: Surroundings) {
  const water = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.48,
    side: THREE.DoubleSide,
  });
  return {
    solid: surfaceMaterial(around),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    water,
  };
}
export interface AddOptions {
  p?: Vec3;
  r?: Vec3;
  s?: Vec3;
  surface?: Surface;
  jitter?: number; // độ lệch màu ngẫu nhiên
  water?: boolean;
  glow?: boolean; // phát sáng (đèn, cửa sổ)
  tint?: Tint; // chỉnh màu theo từng đỉnh
  matrix?: THREE.Matrix4; // thay cho p/r/s
  courses?: Vec3; // [eave, ridge, rows]: shared tile rows for every slope of a roof
}

export function rng(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const V = (a: Vec3) => new THREE.Vector3(...a);
const isZero = (a: Vec3) => !a[0] && !a[1] && !a[2];

// Reading a colour from text is slow, and the town uses the same few hundred again and again.
const read = new Map<string, THREE.Color>();
function paint(color: string) {
  let c = read.get(color);
  if (!c) read.set(color, (c = new THREE.Color(color)));
  return c;
}
const own = new THREE.Matrix4(),
  base = new THREE.Color(),
  dab = new THREE.Color();

/** A window that lights the ground in front of it. `own` is the number that tells when its lamp is on. */
export interface Pane {
  spot: THREE.Vector3;
  facing: number;
  own: number;
  wet: boolean;
  /** Where the ground in front of it ends. */
  reach: number;
}
/** The foot of a window sill on an outer wall. `own` is a fixed number from 0 to 1. */
export interface Sill {
  spot: THREE.Vector3;
  facing: number;
  own: number;
}
/** A place a cat likes. With `to`, it strolls from `spot` to there and back. */
export interface Nook {
  spot: THREE.Vector3;
  facing: number;
  rest: 'lie' | 'sit';
  to?: THREE.Vector3;
}
/** Four corners of a paved floor under the open sky, seen from above against the clock. */
export type Slab = THREE.Vector3[];
/** The edge of a roof that rain runs off. */
export interface Eave {
  from: THREE.Vector3;
  to: THREE.Vector3;
}
/** The middle of a clock face. */
export interface Clock {
  spot: THREE.Vector3;
  facing: number;
}

export class Kit {
  readonly r: () => number;
  readonly lamps: THREE.Vector3[] = [];
  readonly panes: Pane[] = [];
  readonly sills: Sill[] = [];
  readonly eaves: Eave[] = [];
  readonly nooks: Nook[] = [];
  /** Streets and bridges, where puddles form. */
  readonly slabs: Slab[] = [];
  /** Things that stand on the ground, for the shade under them. */
  readonly footprints: Footprint[] = [];
  /** Clock faces, which get their hands from `createClocks`. */
  readonly clocks: Clock[] = [];
  /** Bells in open towers, which ring. */
  readonly bells: THREE.Vector3[] = [];
  /** Tops of the chimneys that smoke. */
  readonly chimneys: THREE.Vector3[] = [];
  /** Tops where a bird can stand, each with the way it looks out. */
  readonly perches: { spot: THREE.Vector3; facing: number }[] = [];
  private readonly plants: Foliage[] = [];
  private readonly solid: Piece[] = [];
  private readonly glow: Piece[] = [];
  private readonly water: Piece[] = [];
  private m = new THREE.Matrix4();

  constructor(
    private readonly seed = 1,
    private warp?: Warp,
  ) {
    this.r = rng(seed);
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.r() * list.length)];
  }

  // Vẽ trong hệ toạ độ con
  at([x, y, z]: Vec3, ry: number, fn: () => void): void {
    const old = this.m;
    this.m = old.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    fn();
    this.m = old;
  }
  get height() {
    return this.m.elements[13];
  }
  // Draw in the rigid axes of one wall, so windows and trim keep their true size.
  on(place: Warp, y: number, fn: () => void): void {
    const { m, warp } = this;
    this.m = new THREE.Matrix4().makeTranslation(0, y, 0);
    this.warp = place;
    fn();
    this.m = m;
    this.warp = warp;
  }
  add(geo: THREE.BufferGeometry, color: string, options?: AddOptions): void {
    this.put(outlineOf(geo), color, options);
  }
  /** Paints and places a shape. Takes over its corners. */
  private put(
    { position: at, uv }: Outline,
    color: string,
    {
      p = [0, 0, 0],
      r = [0, 0, 0],
      s = [1, 1, 1],
      surface: wanted = Surface.Plain,
      jitter = 0.05,
      glow = false,
      water = false,
      tint,
      matrix,
      courses,
    }: AddOptions = {},
  ): void {
    const surface = finishOf(color, wanted);
    base.copy(paint(color)).multiplyScalar(1 + (this.r() - 0.5) * 2 * jitter);
    const col = new Float32Array(at.length);
    for (let i = 0; i < col.length; i += 3) {
      dab.copy(base);
      tint?.(dab, at[i], at[i + 1], at[i + 2]);
      col[i] = dab.r;
      col[i + 1] = dab.g;
      col[i + 2] = dab.b;
    }
    if (matrix) own.copy(matrix);
    else if (isZero(r)) own.makeScale(...s).setPosition(...p);
    else own.compose(V(p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(s));
    transform(at, own);
    transform(at, this.m);
    const pattern = this.patternOf(at, uv, surface, courses);
    (water ? this.water : glow ? this.glow : this.solid).push(this.finish(at, col, pattern));
  }

  /** Two numbers that place a corner in the pattern of its surface, and the surface itself. */
  private patternOf(at: Float32Array, uv: Outline['uv'], surface: Surface, courses?: Vec3) {
    const pattern = new Float32Array(at.length);
    if (surface === Surface.Plain) return pattern;
    if (surface === Surface.Glass || surface === Surface.LitGlass || surface === Surface.Cloth) {
      for (let i = 0; i < at.length; i += 3) {
        pattern[i] = uv?.[(2 * i) / 3] ?? 0;
        pattern[i + 1] = uv?.[(2 * i) / 3 + 1] ?? 0;
        pattern[i + 2] = surface;
      }
      return pattern;
    }
    // Normalize courses per roof, including the sloped halves at junctions.
    let eave = Infinity,
      ridge = -Infinity;
    if (courses) {
      eave = courses[0] + this.m.elements[13];
      ridge = courses[1] + this.m.elements[13];
    } else if (surface === Surface.Tile) {
      for (let i = 1; i < at.length; i += 3) {
        eave = Math.min(eave, at[i]);
        ridge = Math.max(ridge, at[i]);
      }
    }
    const paving = surface === Surface.Paving,
      tile = surface === Surface.Tile;
    // Offset by whole tile widths to vary pigments without moving seams.
    const shift = tile || surface === Surface.Lime ? (this.seed % 47) * 3.2 : 0;
    const kind = surface === Surface.Lime ? surface + HOUSE_SPAN * hash(this.seed, 71) : surface;
    for (let j = 0; j < at.length; j += 9) {
      // Which way the triangle faces: the cross product of two of its sides.
      const bx = at[j + 3] - at[j],
        by = at[j + 4] - at[j + 1],
        bz = at[j + 5] - at[j + 2],
        cx = at[j + 6] - at[j],
        cy = at[j + 7] - at[j + 1],
        cz = at[j + 8] - at[j + 2];
      const alongX = paving || Math.abs(cx * by - cy * bx) > Math.abs(cy * bz - cz * by);
      for (let v = j; v < j + 9; v += 3) {
        let height = paving ? at[v + 2] : at[v + 1];
        if (tile) height = ((courses?.[2] ?? 6) * (height - eave)) / Math.max(0.001, ridge - eave);
        pattern[v] = (alongX ? at[v] : at[v + 2]) + shift;
        pattern[v + 1] = height;
        pattern[v + 2] = kind;
      }
    }
    return pattern;
  }

  // Cache only rigid parts with local UVs (plain trim and glass). Wall and roof
  // patterns still need to be computed after placement in cell coordinates.
  static template(draw: (kit: Kit) => void) {
    const kit = new Kit(73);
    draw(kit);
    return joinPieces(kit.solid);
  }
  /** `glow`, from 0 to 1, gives the lit panes their own hour and colour. */
  stamp(template: Piece, glow = 0) {
    const at = template.position.slice(),
      pattern = template.pattern.slice();
    transform(at, this.m);
    for (let i = 2; i < pattern.length; i += 3)
      if (pattern[i] === Surface.LitGlass) pattern[i] = Surface.LitGlass + GLOW_SPAN * glow;
    this.solid.push(this.finish(at, template.color, pattern));
  }
  /** Bends the corners to the grid. */
  private finish(at: Float32Array, color: Float32Array, pattern: Float32Array): Piece {
    if (this.warp)
      for (let i = 0; i < at.length; i += 3) {
        const [x, z] = this.warp(at[i], at[i + 2]);
        at[i] = x;
        at[i + 2] = z;
      }
    return { position: at, color, pattern };
  }
  box(w: number, h: number, d: number, p: Vec3, color: string, o: AddOptions = {}): void {
    this.put(boxOutline(w, h, d), color, { p, ...o });
  }
  // Eight-sided cross-section along X for stone sills, eaves and handrails.
  beam(w: number, h: number, d: number, p: Vec3, color: string, bevel: number): void {
    const a = h / 2,
      b = d / 2,
      r = Math.min(a, b, bevel);
    const loop = [
      [-a + r, -b],
      [a - r, -b],
      [a, -b + r],
      [a, b - r],
      [a - r, b],
      [-a + r, b],
      [-a, b - r],
      [-a, -b + r],
    ];
    const vertices: number[] = [],
      indices: number[] = [];
    for (const x of [-w / 2, w / 2]) for (const [y, z] of loop) vertices.push(x, y, z);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      indices.push(i, j, j + 8, i, j + 8, i + 8);
      if (i > 0 && i < 7) indices.push(0, j, i, 8, i + 8, j + 8);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    this.add(geo, color, { p });
  }
  rod(a: Vec3, b: Vec3, rad: number, color: string, o: AddOptions = {}): void {
    const A = V(a),
      B = V(b),
      d = B.clone().sub(A),
      len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    this.put(rodOutline(rad, len), color, {
      ...o,
      matrix: new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)),
    });
  }
  private spot(p: Vec3) {
    const v = V(p).applyMatrix4(this.m);
    if (this.warp) [v.x, v.z] = this.warp(v.x, v.z);
    return v;
  }
  lamp(p: Vec3): void {
    this.lamps.push(this.spot(p));
  }
  /** A resting place for birds that looks out along +z. */
  perch([x, y, z]: Vec3): void {
    this.perches.push(this.facing([x, y, z]));
  }
  /** A place, and which way +z points there. */
  private facing([x, y, z]: Vec3) {
    const spot = this.spot([x, y, z]),
      out = this.spot([x, y, z + 0.2]).sub(spot);
    return { spot, facing: Math.atan2(out.x, out.z) };
  }
  eave(from: Vec3, to: Vec3): void {
    this.eaves.push({ from: this.spot(from), to: this.spot(to) });
  }
  /** Paving at height 0, so wide along x and so deep along z. */
  slab(wide: number, deep: number): void {
    const [x, z] = [wide / 2, deep / 2];
    this.slabs.push([this.spot([-x, 0, z]), this.spot([x, 0, z]), this.spot([x, 0, -z]), this.spot([-x, 0, -z])]);
  }
  /** A place for a cat that looks out along +z. */
  nook(p: Vec3, rest: Nook['rest'], to?: Vec3): void {
    this.nooks.push({ ...this.facing(p), rest, to: to && this.spot(to) });
  }
  /** Where rain drips from a sill onto the wall under it. Same axes as `pane`. */
  sill(p: Vec3, own: number): void {
    this.sills.push({ ...this.facing(p), own });
  }
  /** A window, drawn with its lower edge at `p` and looking out along +z over the street or the water. */
  pane(p: Vec3, own: number, wet: boolean, reach = Infinity): void {
    this.panes.push({ ...this.facing(p), own, wet, reach });
  }
  /** A clock face that looks out along +z. */
  clock(p: Vec3): void {
    this.clocks.push(this.facing(p));
  }
  bell(p: Vec3): void {
    this.bells.push(this.spot(p));
  }
  /** Something `wide` by `deep` stands here. */
  stands(p: Vec3, wide: number, deep = wide): void {
    const { spot, facing } = this.facing(p);
    this.footprints.push({ spot, wide, deep, turn: facing });
  }
  chimney(p: Vec3): void {
    this.chimneys.push(this.spot(p));
  }

  /** What grows depends on the place, unless `kind` asks for one plant. */
  plant(type: Plant, p: Vec3, kind?: number) {
    const center = V(p).applyMatrix4(this.m);
    const edge = V(p)
      .add(new THREE.Vector3(0.5, 0, 0))
      .applyMatrix4(this.m);
    for (const v of [center, edge]) if (this.warp) [v.x, v.z] = this.warp(v.x, v.z);
    edge.sub(center);
    const spot = center.toArray().map((v) => Math.round(v * 8));
    const plant = new Foliage(type, spot, kind);
    plant.position.copy(center);
    plant.rotation.set(0, Math.atan2(-edge.z, edge.x), 0, 'YXZ');
    if (type === 'flowers') plant.scale.x = edge.length() * 2;
    else plant.scale.setScalar((type === 'tree' ? 1 : 0.88) + 0.16 * hash(...spot, 302));
    this.plants.push(plant);
  }
  build(mats: Materials): THREE.Group {
    const group = new THREE.Group();
    for (const key of ['solid', 'glow', 'water'] as const) {
      if (!this[key].length) continue;
      const mesh = new THREE.Mesh(pack(this[key]), mats[key]);
      mesh.castShadow = key === 'solid';
      mesh.receiveShadow = key !== 'glow';
      group.add(mesh);
    }
    for (const plant of this.plants) group.add(plant);
    return group;
  }
}
