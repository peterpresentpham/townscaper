import { GOLDEN, UP, V, across, type Sprout, type V3 } from './sprout';

type Head = (s: Sprout, at: V3, face: V3, size: number, colours: readonly string[]) => void;
type Leaves = 'round' | 'blade' | 'fine' | 'broad';
interface Flower {
  head: Head;
  leaves: Leaves;
  /** Lowest and highest stem. */
  stem: [number, number];
  size: number;
  count: number;
  /** Pairs of inner and outer petal colours. A window box keeps to one or mixes two. */
  colours: [string, string][];
  trails?: boolean;
}

function ring(s: Sprout, at: V3, face: V3, n: number, size: number, width: number, lift: number, c: readonly string[]) {
  const [a, b] = across(face),
    turn = 6.28 * s.rand();
  for (let i = 0; i < n; i++) {
    const t = turn + (i * 2 * Math.PI) / n;
    const out = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t));
    s.petal(at, out, face, size * s.between(0.92, 1.06), size * width, lift, c[0], c[1]);
  }
}
const raised = (at: V3, face: V3, d: number) => at.clone().addScaledVector(face, d);

const daisy: Head = (s, at, face, size, c) => {
  ring(s, at, face, s.near ? 13 : 7, size, s.near ? 0.17 : 0.3, 0.1, c);
  s.ball(raised(at, face, 0.08 * size), 0.27 * size, '#f7b928', 0.7);
};
const sunflower: Head = (s, at, face, size, c) => {
  ring(s, at, face, s.near ? 15 : 8, size, s.near ? 0.16 : 0.28, 0.16, c);
  if (s.near) ring(s, raised(at, face, 0.03 * size), face, 11, 0.8 * size, 0.15, 0.3, c);
  s.ball(raised(at, face, 0.03 * size), 0.42 * size, '#6b3f22', 0.6);
};
const poppy: Head = (s, at, face, size, c) => {
  ring(s, at, face, 5, size, 0.56, 0.5, c);
  s.ball(raised(at, face, 0.14 * size), 0.17 * size, '#33302f');
};
const tulip: Head = (s, at, face, size, c) => {
  ring(s, at, face, 3, size, 0.42, 1.5, c);
  ring(s, at, face, 3, 0.94 * size, 0.42, 1.75, c);
};
const rose: Head = (s, at, face, size, c) => {
  ring(s, at, face, 5, size, 0.5, 0.35, c);
  ring(s, raised(at, face, 0.1 * size), face, 5, 0.74 * size, 0.42, 0.75, c);
  if (s.near) ring(s, raised(at, face, 0.16 * size), face, 4, 0.5 * size, 0.33, 1.15, [c[0], c[0]]);
  s.ball(raised(at, face, 0.36 * size), 0.17 * size, c[0]);
};
const marigold: Head = (s, at, face, size, c) => {
  for (let n = 0; n < (s.near ? 4 : 2); n++)
    ring(s, raised(at, face, 0.1 * n * size), face, 9 - n, size * (1 - 0.2 * n), 0.24, 0.2 + 0.3 * n, c);
};
const petunia: Head = (s, at, face, size, c) => {
  ring(s, at, face, 5, size, 0.52, 0.3, c);
  s.ball(raised(at, face, 0.05 * size), 0.13 * size, '#fff0b8');
};
/** A round head of many small florets, as on a geranium or a hydrangea. */
const cluster: Head = (s, at, face, size, c) => {
  const [a, b] = across(face),
    n = s.near ? 19 : 8;
  for (let i = 0; i < n; i++) {
    const up = 1 - (1.25 * (i + 0.5)) / n,
      flat = Math.sqrt(1 - up * up);
    const out = face
      .clone()
      .multiplyScalar(up)
      .addScaledVector(a, flat * Math.cos(i * GOLDEN))
      .addScaledVector(b, flat * Math.sin(i * GOLDEN));
    ring(s, raised(at, out, 0.78 * size), out, s.near ? 4 : 3, size * (s.near ? 0.36 : 0.6), 0.52, 0.12, c);
  }
};
/** Florets up a stem, as on lavender or a lupin. */
const spike: Head = (s, at, face, size, c) => {
  const [a, b] = across(face),
    n = s.near ? 20 : 9;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const out = a
      .clone()
      .multiplyScalar(Math.cos(i * GOLDEN))
      .addScaledVector(b, Math.sin(i * GOLDEN));
    const p = raised(at, face, size * 2.3 * (t - 0.4));
    const aim = out.clone().addScaledVector(face, 0.8).normalize();
    s.petal(p, aim, out, size * (0.62 - 0.3 * t), size * 0.25, 0.2, c[0], c[1]);
  }
};

const FLOWERS: Flower[] = [
  {
    head: cluster, // geranium
    leaves: 'round',
    stem: [0.13, 0.23],
    size: 0.062,
    count: 11,
    colours: [
      ['#c9143a', '#f0425a'],
      ['#e0528f', '#ff9dc2'],
      ['#f3dfe0', '#ffffff'],
    ],
  },
  {
    head: daisy,
    leaves: 'fine',
    stem: [0.12, 0.23],
    size: 0.07,
    count: 14,
    colours: [
      ['#efe9da', '#ffffff'],
      ['#e58fb4', '#ffd0e2'],
      ['#f2c233', '#ffe36e'],
    ],
  },
  {
    head: tulip,
    leaves: 'blade',
    stem: [0.17, 0.27],
    size: 0.074,
    count: 12,
    colours: [
      ['#d1263c', '#f4584f'],
      ['#f0a11f', '#ffd44a'],
      ['#b65bb8', '#e5a3e4'],
      ['#f5b7c4', '#fff1f0'],
    ],
  },
  {
    head: spike, // lavender
    leaves: 'fine',
    stem: [0.17, 0.27],
    size: 0.05,
    count: 20,
    colours: [
      ['#5d48b5', '#9c86ea'],
      ['#8a4fc0', '#c79af0'],
    ],
  },
  {
    head: petunia,
    leaves: 'broad',
    stem: [0.07, 0.16],
    size: 0.066,
    count: 9,
    trails: true,
    colours: [
      ['#7a1f8c', '#c95fd6'],
      ['#c8215f', '#ff77a8'],
      ['#4a4fc4', '#93a2ff'],
      ['#f0dce6', '#ffffff'],
    ],
  },
  {
    head: rose,
    leaves: 'broad',
    stem: [0.13, 0.22],
    size: 0.068,
    count: 10,
    colours: [
      ['#b3152f', '#e63f4c'],
      ['#ee7f86', '#ffc4bd'],
      ['#f1c66b', '#fff0c0'],
    ],
  },
  {
    head: marigold,
    leaves: 'fine',
    stem: [0.09, 0.17],
    size: 0.06,
    count: 15,
    colours: [
      ['#e2600d', '#ff9c2b'],
      ['#eea312', '#ffd84d'],
    ],
  },
  {
    head: cluster, // hydrangea
    leaves: 'broad',
    stem: [0.11, 0.18],
    size: 0.094,
    count: 8,
    colours: [
      ['#4b7fd6', '#a3c8ff'],
      ['#9a6fd0', '#dcc0ff'],
      ['#e07fa8', '#ffd3e4'],
    ],
  },
  {
    head: poppy,
    leaves: 'fine',
    stem: [0.14, 0.26],
    size: 0.07,
    count: 12,
    colours: [
      ['#c41f16', '#ff5a36'],
      ['#ee7a1c', '#ffb65c'],
    ],
  },
  {
    head: sunflower,
    leaves: 'broad',
    stem: [0.2, 0.3],
    size: 0.088,
    count: 8,
    colours: [['#ee9a12', '#ffd23b']],
  },
];
const GREENS: Record<Leaves, string[]> = {
  round: ['#3f8f45', '#5aa94c', '#2f7a42'],
  blade: ['#4c9a57', '#6fb765', '#38824d'],
  fine: ['#6a9d63', '#88b573', '#4f8a57'],
  broad: ['#2f7d42', '#4b9a48', '#6cb353'],
};

function foliage(s: Sprout, root: V3, kind: Leaves, reach: number) {
  const n = { round: 8, blade: 4, fine: 9, broad: 7 }[kind];
  for (let i = 0; i < n; i++) {
    const t = i * GOLDEN + 6 * s.rand(),
      high = s.between(0.35, 1),
      green = s.pick(GREENS[kind]),
      skip = !s.near && i % 2 === 1;
    if (skip) continue;
    const out = new V(Math.cos(t), 0, Math.sin(t));
    const face = new V(0.35 * out.x, 1, 0.35 * out.z + 0.3).normalize();
    if (kind === 'blade')
      s.leaf(root, new V(0.05 * out.x, reach * (0.55 + 0.4 * high), 0.05 * out.z), 0.02, green, out, 1, 0.1);
    else if (kind === 'fine')
      s.leaf(root, new V(0.07 * out.x, reach * 0.75 * high, 0.07 * out.z), s.near ? 0.008 : 0.014, green, face, 1);
    else {
      const p = root.clone().add(new V(0.03 * out.x, reach * 0.55 * high, 0.03 * out.z));
      const l = kind === 'round' ? 0.085 : 0.11;
      s.leaf(
        p,
        new V(l * out.x, 0.2 * l, l * out.z),
        l * (kind === 'round' ? 0.52 : 0.32),
        green,
        face,
        0.7 + 0.35 * high,
      );
    }
  }
}

/** One plant with its leaves, stem and flower. */
function plant(s: Sprout, root: V3, f: Flower, c: readonly string[], scale = 1, lean = 0.3) {
  const height = scale * s.between(...f.stem);
  const t = 6.28 * s.rand();
  const top = root.clone().add(new V(0.03 * Math.cos(t), height, 0.03 * Math.sin(t) + 0.02));
  foliage(s, root, f.leaves, height);
  const bend = root
    .clone()
    .lerp(top, 0.5)
    .add(new V(0.008, 0, -0.008));
  s.tube([root, bend, top], [0.006, 0.005, 0.004], '#4d8c48', s.near ? 5 : 3);
  // Flowers look up and outwards, each a little differently.
  const face = new V(s.between(-0.5, 0.5), f.head === spike ? 3 : f.head === tulip ? 2.4 : 0.8, lean * s.between(1, 4));
  const size = scale * f.size * s.between(0.85, 1.15);
  s.apart(() => f.head(s, top, face.normalize(), size, c));
}

function trail(s: Sprout, x: number, f?: Flower, c?: readonly string[]) {
  const length = s.between(0.16, 0.34),
    side = s.between(-0.09, 0.09);
  const at = (t: number) =>
    new V(x + side * t, 0.03 + 0.05 * Math.sin(3 * t) - length * t * t, 0.07 + 0.1 * Math.sqrt(t));
  const points = [0, 0.33, 0.66, 1].map(at);
  s.tube(points, [0.006, 0.005, 0.004, 0.002], '#4a8a45', 3);
  for (let i = 0; i < 9; i++) {
    const p = at((i + 0.6) / 9),
      out = new V(i % 2 ? 0.05 : -0.05, -0.022, 0.018);
    s.leaf(p, out, 0.019, s.pick(GREENS.broad), new V(0, 0.35, 1).normalize(), s.between(0.8, 1.1));
    if (f && c && i % 3 === 1)
      s.apart(() => f.head(s, p.clone().add(new V(0, 0, 0.02)), new V(0, 0.3, 1).normalize(), 0.8 * f.size, c));
  }
}

/** Fills a window box 0.8 wide, with the street on the +z side. */
export function windowBox(s: Sprout, variant: number) {
  const f = FLOWERS[variant % FLOWERS.length];
  const first = s.pick(f.colours),
    second = s.rand() < 0.45 ? s.pick(f.colours) : first;
  for (let n = 0; n < f.count; n++) {
    const x = 0.76 * ((n + s.between(0.25, 0.75)) / f.count - 0.5);
    plant(s, new V(x, 0, n % 2 ? s.between(-0.07, -0.01) : s.between(0.015, 0.075)), f, n % 2 ? second : first);
  }
  const hangs = f.trails || s.rand() < 0.4;
  if (hangs) for (let n = 0; n < 6; n++) trail(s, 0.72 * ((n + s.rand()) / 6 - 0.5), f.trails ? f : undefined, first);
}

/** Grass and mixed flowers on the square bed under a tree. */
export function flowerBed(s: Sprout, y: number) {
  const kinds = [s.pick(FLOWERS), s.pick(FLOWERS), s.pick(FLOWERS)];
  const spot = () => {
    const edge = s.between(0.34, 0.62),
      along = s.between(-0.62, 0.62);
    const side = Math.floor(4 * s.rand());
    return side < 2 ? new V(along, y, side ? edge : -edge) : new V(side === 2 ? edge : -edge, y, along);
  };
  for (let n = 0; n < 90; n++) {
    const p = spot(),
      h = s.between(0.06, 0.15),
      lean = s.between(-0.05, 0.05),
      green = s.pick(['#5fae4b', '#84c455', '#469248']);
    if (s.near || n % 3 === 0) s.leaf(p, new V(lean, h, -lean * 0.7), s.near ? 0.009 : 0.02, green, UP, 0.95, 0.05);
  }
  for (let n = 0; n < 15; n++) {
    const f = kinds[n % 3];
    plant(s, spot(), f, f.colours[n % f.colours.length], 0.95, 0.05);
  }
}

/** A small open blossom for trees, roses on a stem and climbers. */
export function blossom(s: Sprout, at: V3, face: V3, size: number, c: readonly string[]) {
  s.apart(() => ring(s, at, face, s.near ? 5 : 3, size, s.near ? 0.45 : 0.75, 0.25, c));
}
export { rose };
