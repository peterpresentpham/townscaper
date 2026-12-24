// The joints and the colours of a gull. Its shape is made by gull.py, which uses the same numbers.
import * as THREE from 'three';

/** Which joint moves a vertex. The vertex shader in gull.ts knows the same numbers. */
export enum Bone {
  Trunk,
  Wing,
  /** Wings lying closed along the back, a shape of their own. */
  Closed,
  Leg,
  Tail,
}
/** Parts of the plumage that have a colour of their own. */
export enum Zone {
  Body,
  Mantle,
  Head,
  Bill,
  Leg,
  Wing,
  Primary,
  Mirror,
  Edge,
  Under,
  Eye,
  Ring,
  Spot,
  Tail,
}
export const ZONES = 14;

export interface Look {
  size: number;
  /** How strongly the feathers are mottled. */
  speckle: number;
  /** In the order of `Zone`. */
  colours: string[];
}
export const LOOKS: Look[] = [
  // Herring gull.
  {
    size: 0.95,
    speckle: 0,
    // prettier-ignore
    colours: ['#fbfaf4', '#9db0bf', '#ffffff', '#f6b32f', '#eba596', '#a6b8c5', '#2b3240', '#ffffff', '#ffffff', '#eef2f3', '#1b2029', '#f0b63a', '#dc412c', '#ffffff'],
  },
  // Black-backed gull.
  {
    size: 1.06,
    speckle: 0,
    // prettier-ignore
    colours: ['#fdfcf7', '#414c5b', '#ffffff', '#f7b32c', '#f2b43c', '#4a5665', '#20252f', '#ffffff', '#ffffff', '#dde4e8', '#1b2029', '#d9563a', '#dc412c', '#ffffff'],
  },
  // Brown-headed gull.
  {
    size: 0.8,
    speckle: 0,
    // prettier-ignore
    colours: ['#fdfbf6', '#b7c6d0', '#54382a', '#b8332b', '#c63d30', '#bccad3', '#2a2e39', '#f4f6f6', '#ffffff', '#e6ecef', '#17120f', '#ffffff', '#b8332b', '#ffffff'],
  },
  // Young gull, still mottled.
  {
    size: 0.89,
    speckle: 0.42,
    // prettier-ignore
    colours: ['#e4d9c6', '#a8937a', '#ece3d3', '#4b4344', '#dba99d', '#a18c74', '#3b332f', '#6d5d50', '#efe6d6', '#d2c5b0', '#1b1a1c', '#b7a78f', '#4b4344', '#a08a72'],
  },
];

/** Where a wing joins the back, and how far along it the wrist sits. */
export const SHOULDER = new THREE.Vector3(0.05, 0.05, 0.05),
  WRIST = 0.3;
/** From the middle of the body down to the soles. */
export const STANDING = 0.19;
/** Top of the legs. */
export const HIP = new THREE.Vector3(0.036, -0.055, -0.005);
