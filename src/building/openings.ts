import * as THREE from 'three';
import { C } from './pieces';
import { Surface } from '../render/surfaces';
import { Kit, type Tint } from '../render/kit';
import type { FaceLayout, Opening } from './facadeLayout';
import { S } from '../core/grid';

// One contour for the wall cut, the reveal and every moulding. CCW in the wall plane.
function contour(o: Opening, extra = 0) {
  const r = o.width / 2 + extra;
  const path = [new THREE.Vector2(-r, -extra), new THREE.Vector2(r, -extra)];
  if (o.door) {
    for (let n = 0; n <= 20; n++) {
      const a = (n * Math.PI) / 20;
      path.push(new THREE.Vector2(r * Math.cos(a), o.height + r * Math.sin(a)));
    }
  } else path.push(new THREE.Vector2(r, o.height + extra), new THREE.Vector2(-r, o.height + extra));
  return path;
}

export function piercedWall(k: Kit, face: FaceLayout, height: number, color: string, shade: Tint) {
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
    tint: (col, x, y) => shade(col, c * x * toCell + s * h, y - height / 2, c * h - s * x * toCell),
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
  const w = o.width - 0.052,
    h = o.height - 0.052;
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
  k.add(new THREE.PlaneGeometry(w, h), '#234561', {
    p: [0, o.height / 2, back],
    surface: o.lit ? Surface.LitGlass : Surface.Glass,
  });
  k.box(0.031, h, 0.036, [0, o.height / 2, back + 0.019], C.cream);
  k.box(w, 0.034, 0.04, [0, o.height * 0.54, back + 0.022], C.cream);
  k.beam(0.78, 0.073, 0.246, [0, -0.022, 0.098], '#ffefcf', 0.014);
  k.box(0.673, 0.043, 0.16, [0, -0.078, 0.068], '#ceb394');
  if (o.shutters)
    for (const sign of [-1, 1]) {
      const x = sign * 0.457;
      k.box(0.208, 0.77, 0.052, [x, 0.38, 0.028], '#245862');
      k.box(0.163, 0.68, 0.012, [x, 0.38, 0.058], '#397769');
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
  k.box(o.width, o.height, 0.036, [0, o.height / 2, z + 0.02], '#214858');
  const panel = '#538c89';
  for (const sign of [-1, 1]) {
    for (const y of [0.36, 0.95]) {
      k.box(0.33, 0.51, 0.032, [sign * 0.194, y, z + 0.045], panel);
      k.box(0.25, 0.426, 0.018, [sign * 0.194, y, z + 0.066], '#356775');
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
const templates = new Map<string, THREE.BufferGeometry>();
export function insert(k: Kit, o: Opening, ratio: number) {
  const key = [o.door, o.width, o.height, o.lit, o.shutters, ratio].join('/');
  let model = templates.get(key);
  if (!model) {
    model = Kit.template((local) => (o.door ? recessedDoor(local, o) : recessedWindow(local, o, ratio)));
    templates.set(key, model);
  }
  k.stamp(model);
}
