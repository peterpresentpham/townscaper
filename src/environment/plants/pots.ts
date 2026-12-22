// Plants for pots. They grow from the rim of the pot, at y = 0, and stay under 1.2 high.
import { blossom, rose } from './flowers';
import { GOLDEN, UP, V, type Sprout } from './sprout';

const BOX = ['#2f7a3f', '#469246', '#63a94d', '#286c3c'];

/** Leaves over a clipped shape. `outline` gives the radius from the foot to the top. */
function clipped(s: Sprout, foot: number, height: number, outline: (t: number) => number, count: number) {
  const rows = Array.from({ length: 8 }, (_, n) => n / 7);
  s.tube(
    rows.map((t) => new V(0, foot + height * t, 0)),
    rows.map((t) => 0.86 * outline(t)),
    '#23623a',
    s.near ? 11 : 7,
  );
  for (let n = 0; n < count; n++) {
    const t = (n + s.rand()) / count,
      turn = n * GOLDEN,
      green = s.pick(BOX),
      k = s.between(0.8, 1.2);
    if (!s.near && n % 3) continue;
    const e = 0.02;
    const slope = (outline(Math.min(1, t + e)) - outline(Math.max(0, t - e))) / (2 * e * height);
    const face = new V(Math.cos(turn), -slope, Math.sin(turn)).normalize();
    const p = new V(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(0.88 * outline(t)).setY(foot + height * t);
    const dir = face
      .clone()
      .multiplyScalar(0.05)
      .add(new V(0.035 * Math.sin(turn * 3), 0.04, 0.035 * Math.cos(turn * 3)));
    s.leaf(p, dir.multiplyScalar(k), s.near ? 0.017 : 0.034, green, face, 0.8 + 0.28 * t);
  }
}
const round = (r: number) => (t: number) => r * Math.sqrt(Math.max(0.002, 1 - (2 * t - 1) ** 2));
const stem = (s: Sprout, height: number) =>
  s.tube([new V(), new V(0.012, height / 2, 0), new V(0, height, 0)], [0.03, 0.025, 0.022], '#80604a');

function standard(s: Sprout) {
  stem(s, 0.55);
  clipped(s, 0.45, 0.56, round(0.28), 520);
}
function cone(s: Sprout) {
  clipped(s, 0.02, 1.08, (t) => 0.27 * (1 - t) + 0.012, 520);
}
function spiral(s: Sprout) {
  s.tube([new V(), new V(0, 1.02, 0)], [0.035, 0.02], '#80604a', 6);
  const count = 760;
  for (let n = 0; n < count; n++) {
    const t = n / count,
      turn = t * 6.28 * 3.6,
      r = 0.22 * (1 - 0.82 * t);
    const thick = 0.085 * (1 - 0.6 * t),
      around = n * GOLDEN,
      green = s.pick(BOX);
    if (!s.near && n % 2) continue;
    const c = new V(r * Math.cos(turn), 0.06 + 1.0 * t, r * Math.sin(turn));
    const out = new V(Math.cos(turn), 0, Math.sin(turn));
    const face = out.multiplyScalar(Math.cos(around)).addScaledVector(UP, Math.sin(around)).normalize();
    s.leaf(
      c.addScaledVector(face, thick * 0.7),
      face.clone().multiplyScalar(0.06),
      s.near ? 0.02 : 0.036,
      green,
      face,
      0.9 + 0.15 * face.y,
    );
  }
}
function roseTree(s: Sprout) {
  stem(s, 0.6);
  clipped(s, 0.48, 0.5, round(0.25), 330);
  const c = s.pick([
    ['#b3152f', '#ea4a55'],
    ['#ee7f86', '#ffc9c4'],
    ['#efd9b0', '#fffaf0'],
  ]);
  for (let n = 0; n < 17; n++) {
    const y = 1 - (1.7 * (n + 0.5)) / 17,
      r = Math.sqrt(1 - y * y);
    const face = new V(r * Math.cos(n * GOLDEN), y, r * Math.sin(n * GOLDEN));
    rose(s, new V(0, 0.73, 0).addScaledVector(face, 0.27), face, 0.074, c);
  }
}
function lemonTree(s: Sprout) {
  stem(s, 0.5);
  clipped(s, 0.4, 0.62, (t) => 0.3 * Math.sin(Math.PI * Math.pow(0.03 + 0.94 * t, 0.8)) ** 0.7, 430);
  for (let n = 0; n < 11; n++) {
    const y = 0.8 - (1.4 * n) / 11,
      r = Math.sqrt(1 - y * y),
      face = new V(r * Math.cos(n * GOLDEN), y, r * Math.sin(n * GOLDEN));
    s.ball(new V(0, 0.7, 0).addScaledVector(face, 0.29), 0.045, '#ffd638', 1.2);
    blossom(s, new V(0, 0.7, 0).add(new V(-face.z, face.y, face.x).multiplyScalar(0.3)), face, 0.035, [
      '#f7e9b8',
      '#ffffff',
    ]);
  }
}
function agave(s: Sprout) {
  for (let n = 0; n < 30; n++) {
    const t = n / 30,
      turn = n * GOLDEN;
    const up = 0.12 + 0.95 * t,
      out = new V(Math.cos(turn), 0, Math.sin(turn));
    const dir = out
      .clone()
      .multiplyScalar(Math.cos(up))
      .add(new V(0, Math.sin(up), 0))
      .multiplyScalar(0.46 - 0.1 * t);
    const face = new V(0, 1, 0).addScaledVector(out, -0.3).normalize();
    s.leaf(new V(0, 0.01, 0), dir, 0.042, s.pick(['#6fa58c', '#86b89a', '#5b9480']), face, 0.8 + 0.3 * t, 0.06);
  }
}
function fan(s: Sprout) {
  // A dwarf fan palm: every leaf is a hand of narrow fingers.
  for (let n = 0; n < 13; n++) {
    const turn = n * GOLDEN,
      up = s.between(0.55, 1.35);
    const out = new V(Math.cos(turn) * Math.cos(up), Math.sin(up), Math.sin(turn) * Math.cos(up));
    const hand = out.clone().multiplyScalar(s.between(0.38, 0.62));
    s.tube([new V(), hand], [0.012, 0.007], '#7ea24d', 4);
    const side = new V().crossVectors(out, UP).normalize(),
      green = s.pick(['#4f9b45', '#6cb04c', '#3d8746']);
    for (let j = -4; j <= 4; j++) {
      if (!s.near && j % 2) continue;
      const a = j * 0.3;
      const dir = out
        .clone()
        .multiplyScalar(Math.cos(a))
        .addScaledVector(side, Math.sin(a))
        .multiplyScalar(0.28 - 0.012 * Math.abs(j));
      s.leaf(
        hand,
        dir,
        s.near ? 0.018 : 0.034,
        green,
        new V(0.3 * out.x, 1, 0.3 * out.z).normalize(),
        1 - 0.03 * Math.abs(j),
        0.03,
      );
    }
  }
}

const POTS = [standard, cone, spiral, roseTree, lemonTree, agave, fan];
export const POT_KINDS = POTS.length;
export const pot = (s: Sprout, kind: number) => POTS[kind % POT_KINDS](s);
