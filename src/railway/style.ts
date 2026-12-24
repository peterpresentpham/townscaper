import * as THREE from 'three';
import type { Kit, Vec3 } from '../render/kit';
import { Surface } from '../render/surfaces';

export const CAR = { length: 9.6, width: 2.4, bogies: 6 };
/** Doors: how far from the middle of the carriage, half their width, and how far one slides into the wall. */
export const DOOR = { x: CAR.length / 2 - 1.5, half: 0.43, slides: 0.8 };
/** How deep the inner lining of the walls lies. */
export const LINING = -0.1;
/** Heights above the rail. */
export const Y = { skirt: 0.7, floor: 0.84, belt: 1.56, sill: 1.64, lintel: 2.56, eaves: 2.86 };
export const color = {
  upper: '#f4e4bf',
  lower: '#14606b',
  line: '#e0a94a',
  wood: '#8c4a28',
  sash: '#7a3f22',
  roof: '#4a525e',
  vent: '#6b747e',
  brass: '#d8a748',
  dark: '#23282f',
  glass: '#ffffff',
  lens: '#fff0c8',
  tail: '#ff4a32',
  board: '#1d3b45',
};
export const paint = { surface: Surface.Gloss, jitter: 0 };

export const turned = (
  k: Kit,
  profile: [number, number][],
  tone: string,
  p: Vec3,
  r: Vec3,
  sides = 18,
  surface = Surface.Gloss,
) =>
  k.add(
    new THREE.LatheGeometry(
      profile.map(([a, b]) => new THREE.Vector2(a, b)),
      sides,
    ),
    tone,
    { p, r, surface, jitter: 0 },
  );
/** Turns the axis of a turned part from upright to forward or back. */
export const forward = (end: number): Vec3 => [0, 0, (-end * Math.PI) / 2];
