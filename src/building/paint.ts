import * as THREE from 'three';
import { hash } from '../core/grid';

const P = {
  green: '#2f7d6b',
  navy: '#2d5c8a',
  teal: '#2a8a94',
  red: '#b9433f',
  white: '#e9e4d2',
  mustard: '#d99a35',
  plum: '#7b4a78',
  brown: '#8a5a3c',
};
/** Doors and shutters that go well with each wall colour, in the order of `C.walls`. */
const MATCHES = [
  [P.white, P.navy, P.teal],
  [P.green, P.navy, P.red],
  [P.white, P.mustard, P.red],
  [P.teal, P.red, P.navy, P.green],
  [P.white, P.mustard, P.brown],
  [P.teal, P.navy, P.white],
  [P.green, P.white, P.plum],
  [P.white, P.mustard, P.teal],
  [P.green, P.navy, P.white],
  [P.white, P.red, P.mustard],
];
/** One colour for all shutters of a house, and another for its door. */
export function paintFor(tone: number, i: number, door: boolean) {
  const list = MATCHES[tone] ?? MATCHES[0];
  return list[(Math.floor(hash(i, 137) * list.length) + +door) % list.length];
}

const shades = new Map<string, string>();
/** The same paint, darker below 1 and lighter above. */
export function shade(color: string, amount: number) {
  const key = color + amount;
  let out = shades.get(key);
  if (!out) {
    out = '#' + new THREE.Color(color).multiplyScalar(amount).getHexString();
    shades.set(key, out);
  }
  return out;
}
