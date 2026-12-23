import * as THREE from 'three';
import { S } from '../core/grid';
import { Kit, type Tint } from '../render/kit';
import type { Piece } from '../render/piece';
import { Surface } from '../render/surfaces';
import type { FaceLayout, Opening } from './facadeLayout';
import { shade } from './paint';
import { C } from './pieces';

// One contour for the wall cut, the reveal and every moulding. CCW in the wall plane.
function contour(o: Opening, extra = 0) {
  const r = o.width / 2 + extra;
  const path: THREE.Vector2[] = [];
  const arc = (x: number, y: number, radius: number, from: number, to: number, steps: number) => {
    for (let n = 0; n <= steps; n++) {
      const a = from + ((to - from) * n) / steps;
      path.push(new THREE.Vector2(x + radius * Math.cos(a), y + radius * Math.sin(a)));
    }
  };
  if (o.shape === 'round') {
    arc(0, o.height / 2, r, 0, (2 * Math.PI * 19) / 20, 19);
    return path;
  }
  path.push(new THREE.Vector2(-r, -extra), new THREE.Vector2(r, -extra));
  if (o.shape === 'square') path.push(new THREE.Vector2(r, o.height + extra), new THREE.Vector2(-r, o.height + extra));
  else if (o.shape === 'point') {
    // Each side is an arc drawn from the foot of the other.
    const radius = o.width + extra,
      top = Math.acos(o.width / 2 / radius);
    arc(-o.width / 2, o.height, radius, 0, top, 6);
    arc(o.width / 2, o.height, radius, Math.PI - top, Math.PI, 6);
  } else arc(0, o.height, r, 0, Math.PI, o.door ? 20 : 12);
  return path;
}
/** Height of the highest point of an opening. */
const topOf = (o: Opening) =>
  o.shape === 'square'
    ? o.height
    : o.shape === 'round'
      ? (o.height + o.width) / 2
      : o.height + o.width * (o.shape === 'point' ? 0.866 : 0.5);

export function piercedWall(k: Kit, face: FaceLayout, height: number, color: string, darken: Tint) {
  const { from, to, frame } = face;
  const h = S / 2,
    toCell = S / frame.length;
  const shape = new THREE.Shape();
  shape.moveTo(from, 0);
  shape.lineTo(to, 0);
  shape.lineTo(to, height);
  shape.lineTo(from, height);
  shape.closePath();
  for (const o of face.openings) {
    const center = new THREE.Vector2(o.x, o.y);
    shape.holes.push(new THREE.Path(contour(o).map((p) => p.add(center))));
  }
  const angle = (face.d * Math.PI) / 2;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  k.add(new THREE.ShapeGeometry(shape), color, {
    surface: Surface.Lime,
    jitter: 0,
    tint: (col, x, y) => darken(col, c * x * toCell + s * h, y - height / 2, c * h - s * x * toCell),
  });
}

// Sweep a profile from outside to inside. Each band shares its boundary with the next.
function surround(k: Kit, o: Opening, bands: [number, number, string][]) {
  let prev = contour(o, bands[0][0]),
    z = bands[0][1];
  for (const [expand, depth, color] of bands.slice(1)) {
    const ring = contour(o, expand);
    const positions: number[] = [];
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const a = prev[i],
        b = prev[j],
        c = ring[j],
        d = ring[i];
      positions.push(a.x, a.y, z, b.x, b.y, z, c.x, c.y, depth, a.x, a.y, z, c.x, c.y, depth, d.x, d.y, depth);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    k.add(geo, color, { jitter: 0 });
    prev = ring;
    z = depth;
  }
}

function recessedWindow(k: Kit, o: Opening, ratio: number) {
  const back = -o.width * ratio;
  const w = o.width - 0.052;
  surround(k, o, [
    [0.059, -0.003, ''],
    [0.059, 0.026, '#ab8061'],
    [0.045, 0.042, '#ffebca'],
    [0.006, 0.042, C.cream],
    [0, 0.032, '#ead3b4'],
    [0, back + 0.018, '#b5987c'],
    [-0.026, back + 0.018, '#f9e7cc'],
    [-0.026, back, '#74554c'],
  ]);
  const pane = new THREE.ShapeGeometry(new THREE.Shape(contour(o, -0.026)));
  const low = o.shape === 'round' ? (o.height - o.width) / 2 : 0,
    top = topOf(o);
  const at = pane.attributes.position,
    uv = pane.attributes.uv;
  for (let n = 0; n < at.count; n++) uv.setXY(n, at.getX(n) / w + 0.5, (at.getY(n) - low) / (top - low));
  k.add(pane, '#234561', { p: [0, 0, back], surface: Surface.LitGlass });
  const z = back + 0.019,
    tall = top - low - 0.03;
  if (o.shape === 'twin') {
    // Two small arches on a slim column, with a ring of stone above.
    k.add(new THREE.CylinderGeometry(0.026, 0.03, o.height - 0.08, 8), C.cream, { p: [0, o.height / 2 - 0.04, z] });
    k.box(0.09, 0.04, 0.05, [0, o.height - 0.07, z], C.cream);
    for (const x of [-0.132, 0.132])
      k.add(new THREE.TorusGeometry(0.128, 0.02, 4, 8, Math.PI), C.cream, { p: [x, o.height - 0.06, z] });
    k.add(new THREE.TorusGeometry(0.062, 0.018, 4, 10), C.cream, { p: [0, o.height + 0.15, z] });
  } else {
    k.box(0.031, tall, 0.036, [0, (top + low) / 2, z], C.cream);
    const bar = o.shape === 'square' ? o.height * 0.54 : o.shape === 'round' ? o.height / 2 : o.height;
    k.box(w, 0.034, 0.04, [0, bar, back + 0.022], C.cream);
    if (o.shape === 'arch' || o.shape === 'point') k.box(w, 0.028, 0.036, [0, bar * 0.5, back + 0.02], C.cream);
  }
  if (o.shape !== 'round') {
    k.beam(0.78, 0.073, 0.246, [0, -0.022, 0.098], '#ffefcf', 0.014);
    k.box(0.673, 0.043, 0.16, [0, -0.078, 0.068], '#ceb394');
  }
  if (o.shutters)
    for (const sign of [-1, 1]) {
      const x = sign * 0.457;
      k.box(0.208, 0.77, 0.052, [x, 0.38, 0.028], shade(o.paint, 0.62), { surface: Surface.Gloss });
      k.box(0.163, 0.68, 0.012, [x, 0.38, 0.058], o.paint, { surface: Surface.Gloss });
    }
}

function recessedDoor(k: Kit, o: Opening) {
  const z = -0.122;
  surround(k, o, [
    [0.108, -0.003, ''],
    [0.108, 0.046, '#b99676'],
    [0.09, 0.068, '#fff1d5'],
    [0.018, 0.068, C.cream],
    [0, 0.047, '#e2c8a5'],
    [0, z, '#957563'],
  ]);
  k.add(new THREE.ShapeGeometry(new THREE.Shape(contour(o))), '#203c56', { p: [0, 0, z] });
  const gloss = { surface: Surface.Gloss };
  k.box(o.width, o.height, 0.036, [0, o.height / 2, z + 0.02], shade(o.paint, 0.6), gloss);
  const panel = o.paint;
  for (const sign of [-1, 1]) {
    for (const y of [0.36, 0.95]) {
      k.box(0.33, 0.51, 0.032, [sign * 0.194, y, z + 0.045], panel, gloss);
      k.box(0.25, 0.426, 0.018, [sign * 0.194, y, z + 0.066], shade(o.paint, 0.78), gloss);
    }
    k.rod([0, o.height, z + 0.025], [sign * 0.311, o.height + 0.311, z + 0.025], 0.017, C.cream);
  }
  k.box(o.width, 0.051, 0.065, [0, o.height, z + 0.034], C.cream);
  k.beam(o.width + 0.38, 0.14, 0.51, [0, -0.07, 0.116], C.stone, 0.02);
  k.box(0.066, 0.19, 0.014, [0.32, 0.633, -0.039], '#bc763c');
}

export function skirting(k: Kit, face: FaceLayout) {
  const door = face.openings.find((o) => o.door);
  const segment = (a: number, b: number) => k.box(b - a, 0.24, 0.08, [(a + b) / 2, 0.12, 0], C.cream);
  if (!door) return segment(face.from, face.to);
  segment(face.from, door.x - door.width / 2 - 0.108);
  segment(door.x + door.width / 2 + 0.108, face.to);
}

// Templates are independent of the grid. Each stamp is placed rigidly, in
// the cell's existing solid batch. The key includes every dimension used above.
const templates = new Map<string, Piece>();
export function insert(k: Kit, o: Opening, ratio: number) {
  const key = [o.door, o.shape, o.width, o.height, o.shutters, o.paint, ratio].join('/');
  let model = templates.get(key);
  if (!model) {
    model = Kit.template((local) => (o.door ? recessedDoor(local, o) : recessedWindow(local, o, ratio)));
    templates.set(key, model);
  }
  k.stamp(model, o.glow);
}
