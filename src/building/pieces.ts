import { Surface } from '../render/surfaces';
import * as THREE from 'three';
import type { Kit, Tint } from '../render/kit';

export const C = {
  walls: ['#e95651', '#ffbc48', '#608dc7', '#ffedc9', '#39b997', '#f38c62', '#b2ce69', '#ac86c1', '#e38aa6', '#55878b'],
  cream: '#fff4db',
  stone: '#8a9ba6',
  iron: '#284361',
  wood: '#80544a',
};

export function wall(k: Kit, w: number, h: number, d: number, color: string, tint?: Tint) {
  k.box(w, h, d, [0, h / 2, -d / 2], color, {
    surface: Surface.Lime,
    tint,
    jitter: 0,
  });
}

// Cửa lõm với khung vòm và bậu đá.
export function arch(k: Kit, door = false, lit = false) {
  const w = door ? 0.88 : 0.61,
    h = door ? 1.32 : 0.75;
  function layer(r: number, z: number, color: string, glow = false) {
    const s = new THREE.Shape();
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.lineTo(r, h);
    s.absarc(0, h, r, 0, Math.PI, false);
    s.closePath();
    if (z < 0.05) {
      const opening = new THREE.Path();
      const inner = w / 2;
      opening.moveTo(-inner, 0.02);
      opening.lineTo(-inner, h);
      opening.absarc(0, h, inner, Math.PI, 0, true);
      opening.lineTo(inner, 0.02);
      s.holes.push(opening);
      k.add(new THREE.ExtrudeGeometry(s, { depth: 0.107, curveSegments: 22, bevelEnabled: false }), color, {
        p: [0, 0, 0.006],
      });
    } else k.add(new THREE.ShapeGeometry(s, 22), color, { p: [0, 0, z], glow });
  }
  layer(w / 2 + 0.096, 0.032, C.cream);
  layer(w / 2, 0.063, lit ? '#ffbb51' : '#243858', lit);
  k.box(w + 0.27, 0.09, 0.21, [0, 0.02, 0.075], C.cream);
  k.box(w, 0.047, 0.04, [0, h, 0.08], C.cream);
  if (door) {
    k.box(w - 0.1, h - 0.1, 0.05, [0, h / 2, 0.085], '#285268');
    for (const x of [-0.17, 0.17])
      for (const y of [0.35, 0.95]) {
        k.box(0.29, 0.49, 0.038, [x, y, 0.12], '#376774');
        k.box(0.224, 0.415, 0.02, [x, y, 0.136], '#244558');
      }
    for (const sign of [-1, 1]) k.rod([0, h, 0.09], [sign * 0.3, h + 0.29, 0.09], 0.019, C.cream);
    k.add(new THREE.SphereGeometry(0.053, 16, 12), '#ffc14e', { p: [0.25, 0.66, 0.175] });
    k.box(w + 0.42, 0.14, 0.35, [0, -0.07, 0.16], C.stone);
  } else k.box(0.04, h, 0.04, [0, h / 2, 0.08], C.cream);
}

export function balcony(k: Kit, w = 2.34) {
  k.box(w, 0.13, 0.47, [0, 0, 0.22], C.cream);
  for (let i = 0; i <= 8; i++) k.box(0.032, 0.52, 0.032, [w * (i / 8 - 0.5), 0.3, 0.43], C.iron);
  k.box(w + 0.04, 0.05, 0.05, [0, 0.56, 0.43], C.iron);
  k.beam(w + 0.055, 0.036, 0.079, [0, 0.6, 0.43], '#a26946', 0.009);
  k.box(w, 0.025, 0.033, [0, 0.156, 0.43], C.iron);
  for (const x of [-w * 0.36, w * 0.36]) k.rod([x, -0.255, 0.028], [x, -0.053, 0.35], 0.03, C.iron);
  for (const s of [-1, 1]) k.box(0.05, 0.05, 0.43, [(s * w) / 2, 0.56, 0.22], C.iron);
}
