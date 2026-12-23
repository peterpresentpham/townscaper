import * as THREE from 'three';

/** Loose triangles with everything the town material reads, three numbers to a corner. */
export interface Piece {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  pattern: Float32Array;
}
/** The corners of a shape before it is placed. */
export interface Outline {
  position: Float32Array;
  uv?: ArrayLike<number>;
}

/** Three.js objects are slow to make, and a town has a hundred thousand pieces: these work on bare numbers. */
export function outlineOf(g: THREE.BufferGeometry): Outline {
  const at = g.attributes.position.array,
    uv = g.getAttribute('uv')?.array;
  if (!g.index) return { position: new Float32Array(at), uv };
  const index = g.index.array,
    position = new Float32Array(index.length * 3),
    flat = uv && new Float32Array(index.length * 2);
  for (let i = 0; i < index.length; i++) {
    const from = index[i];
    position[3 * i] = at[3 * from];
    position[3 * i + 1] = at[3 * from + 1];
    position[3 * i + 2] = at[3 * from + 2];
    if (!flat) continue;
    flat[2 * i] = uv[2 * from];
    flat[2 * i + 1] = uv[2 * from + 1];
  }
  return { position, uv: flat };
}

const cube = outlineOf(new THREE.BoxGeometry(1, 1, 1));
/** The same corners as `THREE.BoxGeometry`. */
export function boxOutline(w: number, h: number, d: number): Outline {
  const position = new Float32Array(cube.position.length);
  for (let i = 0; i < position.length; i += 3) {
    position[i] = cube.position[i] * w;
    position[i + 1] = cube.position[i + 1] * h;
    position[i + 2] = cube.position[i + 2] * d;
  }
  return { position, uv: cube.uv };
}

const rods = new Map<number, Float32Array>();
/** The same corners as a `THREE.CylinderGeometry` with six sides. */
export function rodOutline(radius: number, length: number): Outline {
  let one = rods.get(radius);
  if (!one) rods.set(radius, (one = outlineOf(new THREE.CylinderGeometry(radius, radius, 1, 6)).position));
  const position = one.slice();
  for (let i = 1; i < position.length; i += 3) position[i] *= length;
  return { position };
}

/** Moves corners in place. Only for matrices that turn, stretch and shift. */
export function transform(at: Float32Array, { elements: e }: THREE.Matrix4) {
  for (let i = 0; i < at.length; i += 3) {
    const x = at[i],
      y = at[i + 1],
      z = at[i + 2];
    at[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
    at[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    at[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
}

/** One normal for each loose triangle, the same numbers as computeVertexNormals but much faster. */
export function flatNormals(at: ArrayLike<number>) {
  const out = new Float32Array(at.length);
  for (let j = 0; j < at.length; j += 9) {
    const cx = at[j + 6] - at[j + 3],
      cy = at[j + 7] - at[j + 4],
      cz = at[j + 8] - at[j + 5],
      ax = at[j] - at[j + 3],
      ay = at[j + 1] - at[j + 4],
      az = at[j + 2] - at[j + 5];
    const x = Math.fround(cy * az - cz * ay),
      y = Math.fround(cz * ax - cx * az),
      z = Math.fround(cx * ay - cy * ax);
    const scale = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    for (let v = j; v < j + 9; v += 3) {
      out[v] = x * scale;
      out[v + 1] = y * scale;
      out[v + 2] = z * scale;
    }
  }
  return out;
}

export function joinPieces(pieces: Piece[]): Piece {
  const join = (name: keyof Piece) => {
    const out = new Float32Array(pieces.reduce((n, p) => n + p[name].length, 0));
    let n = 0;
    for (const p of pieces) {
      out.set(p[name], n);
      n += p[name].length;
    }
    return out;
  };
  return { position: join('position'), normal: join('normal'), color: join('color'), pattern: join('pattern') };
}
