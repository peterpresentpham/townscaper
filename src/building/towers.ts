// What stands on top of a house with no neighbour on its highest floor.
import * as THREE from 'three';
import { S, hash } from '../core/grid';
import type { Town } from '../core/town';
import type { Kit, Vec3 } from '../render/kit';
import { Surface } from '../render/surfaces';
import { planter, potted, railing, terrace } from './facades';
import { BLOSSOM, climber } from './life';
import { C } from './pieces';

const Q = Math.PI / 2;
const GOLD = '#ffb843',
  COPPER = '#4f9f8d',
  SLATE = '#54749a',
  CLAY = '#c2614a';

const sides = (k: Kit, fn: () => void) => {
  for (let d = 0; d < 4; d++) k.at([0, 0, 0], d * Q, fn);
};
function finial(k: Kit, y: number, tall = 0.5) {
  k.rod([0, y, 0], [0, y + tall, 0], 0.04, C.iron);
  k.add(new THREE.SphereGeometry(0.12, 10, 8), GOLD, { p: [0, y + tall, 0] });
}

function clockTower(k: Kit, color: string) {
  k.box(S + 0.12, 0.16, S + 0.12, [0, 0.07, 0], C.cream);
  k.box(2.34, 1.5, 2.34, [0, 0.84, 0], color);
  sides(k, () => {
    for (const [radius, z, c] of [
      [0.57, 1.19, C.iron],
      [0.48, 1.24, C.cream],
    ] as const)
      k.add(new THREE.CylinderGeometry(radius, radius, 0.08, 20), c, { p: [0, 0.87, z], r: [Q, 0, 0] });
    k.clock([0, 0.87, 1.3]);
    // The hands were once part of the house. Their random draws stay, so that the rest keeps its shades.
    k.r();
    k.r();
  });
  k.box(2.65, 0.14, 2.65, [0, 1.6, 0], C.cream);
  k.add(new THREE.ConeGeometry(1.94, 1.76, 4), '#347b80', { p: [0, 2.52, 0], r: [0, Math.PI / 4, 0] });
  k.add(new THREE.SphereGeometry(0.14, 8, 6), GOLD, { p: [0, 3.45, 0] });
}

/** An open arch on each side, with the bell hanging in the middle. */
function belfry(k: Kit, color: string) {
  const half = 1.13,
    thick = 0.26;
  k.box(S + 0.12, 0.16, S + 0.12, [0, 0.07, 0], C.cream);
  const side = new THREE.Shape();
  side.moveTo(-half, 0);
  side.lineTo(half, 0);
  side.lineTo(half, 1.6);
  side.lineTo(-half, 1.6);
  side.closePath();
  const arch = new THREE.Path();
  arch.moveTo(-0.56, 0.42);
  arch.lineTo(-0.56, 0.86);
  arch.absarc(0, 0.86, 0.56, Math.PI, 0, true);
  arch.lineTo(0.56, 0.42);
  arch.closePath();
  side.holes.push(arch);
  sides(k, () => {
    k.add(new THREE.ExtrudeGeometry(side, { depth: thick, bevelEnabled: false, curveSegments: 9 }), color, {
      p: [0, 0.14, half - thick],
      surface: Surface.Lime,
      jitter: 0,
    });
    k.beam(1.34, 0.09, 0.2, [0, 0.54, half], C.cream, 0.02);
  });
  k.rod([-1, 1.5, 0], [1, 1.5, 0], 0.05, C.wood);
  const bell = [
    [0.02, 0.5],
    [0.15, 0.47],
    [0.21, 0.32],
    [0.25, 0.14],
    [0.36, 0],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  k.add(new THREE.LatheGeometry(bell, 14), '#dda13e', { p: [0, 0.95, 0], surface: Surface.Gloss });
  k.add(new THREE.SphereGeometry(0.075, 8, 6), C.iron, { p: [0, 0.95, 0] });
  k.bell([0, 0.95, 0]);
  k.box(2.62, 0.13, 2.62, [0, 1.8, 0], C.cream);
  k.add(new THREE.ConeGeometry(1.9, 1.35, 4, 1, true), CLAY, {
    p: [0, 2.53, 0],
    r: [0, Math.PI / 4, 0],
    surface: Surface.Tile,
  });
  finial(k, 3.18, 0.34);
}

function dome(k: Kit, color: string) {
  k.box(S + 0.12, 0.16, S + 0.12, [0, 0.07, 0], C.cream);
  k.add(new THREE.CylinderGeometry(1.24, 1.24, 0.95, 16), color, { p: [0, 0.62, 0], jitter: 0 });
  for (let n = 0; n < 8; n++)
    k.at([0, 0.62, 0], (n * Math.PI) / 4 + Math.PI / 8, () => {
      k.box(0.36, 0.58, 0.05, [0, 0, 1.22], C.cream);
      k.box(0.25, 0.47, 0.05, [0, 0, 1.24], '#2b4a68', { surface: Surface.Gloss });
    });
  k.add(new THREE.CylinderGeometry(1.38, 1.32, 0.13, 16), C.cream, { p: [0, 1.15, 0] });
  const profile = Array.from({ length: 9 }, (_, n) => {
    const a = (n / 8) * Q;
    return new THREE.Vector2(1.25 * Math.cos(a) + 0.001, 1.2 * Math.sin(a));
  });
  k.add(new THREE.LatheGeometry(profile, 16), COPPER, { p: [0, 1.2, 0], jitter: 0, surface: Surface.Gloss });
  for (let n = 0; n < 8; n++)
    k.at([0, 1.2, 0], (n * Math.PI) / 4, () => {
      for (let s = 0; s < 7; s++) {
        const [a, b] = [profile[s], profile[s + 1]];
        k.rod([0, a.y, a.x], [0, b.y, b.x], 0.035, '#7cc0ab');
      }
    });
  k.add(new THREE.CylinderGeometry(0.24, 0.27, 0.36, 8), C.cream, { p: [0, 2.52, 0] });
  k.add(new THREE.ConeGeometry(0.33, 0.36, 8), COPPER, { p: [0, 2.87, 0] });
  finial(k, 3.02, 0.24);
}

function spire(k: Kit, color: string) {
  k.box(S + 0.12, 0.16, S + 0.12, [0, 0.07, 0], C.cream);
  k.box(2.3, 0.75, 2.3, [0, 0.5, 0], color, { surface: Surface.Lime, jitter: 0 });
  k.box(2.52, 0.12, 2.52, [0, 0.92, 0], C.cream);
  sides(k, () => {
    k.add(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 16), C.cream, { p: [0, 0.52, 1.16], r: [Q, 0, 0] });
    k.add(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 16), '#2b4a68', { p: [0, 0.52, 1.17], r: [Q, 0, 0] });
    k.box(0.3, 0.34, 0.3, [1.07, 1.13, 1.07], C.cream);
    k.add(new THREE.ConeGeometry(0.25, 0.5, 4), SLATE, { p: [1.07, 1.55, 1.07], r: [0, Math.PI / 4, 0] });
  });
  k.add(new THREE.ConeGeometry(1.2, 2.35, 8, 1, true), SLATE, {
    p: [0, 2.15, 0],
    r: [0, Math.PI / 8, 0],
    surface: Surface.Tile,
    jitter: 0,
  });
  finial(k, 3.28, 0.3);
}

/** A lawn in the sky, with a bower at the back. */
function roofGarden(k: Kit, tone: number) {
  k.box(S + 0.08, 0.17, S + 0.08, [0, 0.07, 0], C.cream);
  k.box(S - 0.2, 0.1, S - 0.2, [0, 0.18, 0], '#78b973');
  k.box(0.62, 0.03, 2.2, [0, 0.24, 0.35], '#dcc7a4');
  railing(k);
  for (const x of [-1.05, 1.05]) for (const z of [-1.1, -0.1]) k.rod([x, 0.2, z], [x, 1.55, z], 0.045, C.cream);
  for (const x of [-1.05, 1.05]) k.box(0.08, 0.09, 1.4, [x, 1.58, -0.6], C.cream);
  for (let n = 0; n < 5; n++) k.box(2.5, 0.06, 0.07, [0, 1.65, -1.15 + n * 0.275], C.cream);
  const bloom = BLOSSOM[tone % BLOSSOM.length];
  for (let n = 0; n < 150; n++) {
    const spot: Vec3 = [
      2.5 * (hash(n, tone, 5) - 0.5),
      1.68 + 0.09 * hash(n, tone, 6) - 0.32 * hash(n, tone, 7) ** 6,
      -1.2 + 1.2 * hash(n, tone, 8),
    ];
    climber(k, spot, [-1.2 + 0.9 * hash(n, tone, 9), 6.3 * hash(n, tone, 10), 0], n % 4 ? undefined : bloom, n);
  }
  k.box(1.1, 0.07, 0.34, [0, 0.5, -0.95], '#a56745');
  for (const x of [-0.42, 0.42]) k.box(0.07, 0.27, 0.28, [x, 0.34, -0.95], C.iron);
  for (const x of [-1.05, 1.05]) planter(k, x, 0.32, 1.22);
  potted(k, 1.05, 0.23, 0.5);
  potted(k, -1.05, 0.23, 0.5);
}

/** A lighthouse. */
function beacon(k: Kit) {
  k.box(S + 0.24, 0.21, S + 0.24, [0, 0, 0], C.cream);
  sides(k, () => {
    for (let j = -2; j <= 2; j++) k.box(0.057, 0.62, 0.057, [j * 0.64, 0.4, S / 2], C.iron);
    k.box(S + 0.06, 0.065, 0.065, [0, 0.7, S / 2], C.iron);
  });
  k.add(new THREE.CylinderGeometry(0.97, 1.12, 0.42, 8), C.iron, { p: [0, 0.31, 0] });
  k.add(new THREE.CylinderGeometry(0.88, 0.88, 1.02, 8), '#ffde82', { p: [0, 1, 0], glow: true });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    k.box(0.095, 1.06, 0.095, [0.89 * Math.sin(a), 1, 0.89 * Math.cos(a)], C.iron);
  }
  k.add(new THREE.CylinderGeometry(0.24, 1.22, 0.75, 8), '#cf4841', { p: [0, 1.86, 0] });
  k.rod([0, 2.2, 0], [0, 2.98, 0], 0.045, C.iron);
  k.add(new THREE.SphereGeometry(0.13, 8, 6), '#ffbc42', { p: [0, 3, 0] });
  k.lamp([0, 1.1, 0]);
}

/** Lighthouses are rare and keep to the open sea. Most yellow towers there become one. */
function isLighthouse(town: Town, i: number, tone: number) {
  const open = [0, 1, 2, 3].filter((d) => {
    const c = town.at(i, d);
    return !c || (c.t === 'water' && !c.rooms.length);
  }).length;
  return open >= 2 && hash(i, 82) < (tone === 1 ? 0.6 : 0.12);
}

const CROWNS = {
  terrace: (k: Kit, _color: string, _tone: number) => terrace(k),
  garden: (k: Kit, _color: string, tone: number) => roofGarden(k, tone),
  lighthouse: (k: Kit) => beacon(k),
  belfry,
  clock: clockTower,
  dome,
  spire,
};
export type Crown = keyof typeof CROWNS;
/** What stands on top of a tower that has no neighbours at storey `f`. */
export function crownOf(town: Town, i: number, f: number, tone: number): Crown {
  const kind = hash(i, 83);
  if (f < 3) return kind < 0.68 ? 'terrace' : 'garden';
  if (isLighthouse(town, i, tone)) return 'lighthouse';
  if (kind < 0.26) return 'belfry';
  if (kind < 0.49) return 'clock';
  if (kind < 0.71) return 'dome';
  if (kind < 0.92) return 'spire';
  return 'garden';
}
export function crown(k: Kit, town: Town, i: number, f: number, tone: number) {
  CROWNS[crownOf(town, i, f, tone)](k, C.walls[tone], tone);
}
