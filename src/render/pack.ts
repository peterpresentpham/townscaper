import * as THREE from 'three';
import type { Piece } from './piece';

const PARTS = ['position', 'normal', 'color', 'pattern'] as const;

/** Whether two corners agree in one list of numbers. */
const equal = (list: Float32Array, a: number, b: number) =>
  list[a] === list[b] && list[a + 1] === list[b + 1] && list[a + 2] === list[b + 2];

/**
 * Joins loose triangles into one geometry. The two triangles of a rectangle keep one copy of the corners
 * they have in common, so the graphics card reads about a third less and draws exactly the same.
 */
export function pack(pieces: Piece[]): THREE.BufferGeometry {
  let corners = 0;
  for (const piece of pieces) corners += piece.position.length / 3;
  const index = new Uint32Array(corners),
    // Where each corner that is kept comes from, counted within its own piece.
    source = new Uint32Array(corners),
    ends: number[] = [];
  let kept = 0,
    read = 0;
  for (const { position, normal, color, pattern } of pieces) {
    const count = position.length / 3;
    for (let v = 0; v < count; v++) {
      const second = v % 6 > 2;
      let twin = -1;
      if (second)
        for (let w = v - (v % 6), end = w + 3; w < end; w++)
          if (
            equal(position, 3 * v, 3 * w) &&
            equal(normal, 3 * v, 3 * w) &&
            equal(color, 3 * v, 3 * w) &&
            equal(pattern, 3 * v, 3 * w)
          ) {
            twin = w;
            break;
          }
      if (twin < 0) {
        source[kept] = 3 * v;
        index[read + v] = kept++;
      } else index[read + v] = index[read + twin];
    }
    read += count;
    ends.push(kept);
  }
  const packed = new THREE.BufferGeometry();
  for (const name of PARTS) {
    const out = new Float32Array(kept * 3);
    let n = 0;
    pieces.forEach((piece, i) => {
      const from = piece[name];
      for (; n < ends[i]; n++) {
        const at = source[n];
        out[3 * n] = from[at];
        out[3 * n + 1] = from[at + 1];
        out[3 * n + 2] = from[at + 2];
      }
    });
    packed.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  packed.setIndex(new THREE.BufferAttribute(kept < 65536 ? new Uint16Array(index) : index, 1));
  return packed;
}
