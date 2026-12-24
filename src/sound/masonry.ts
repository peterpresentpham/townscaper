import { between, chance, type Samples } from './stage';

/**
 * Bricks, paving stones, rubble and water running into a canal, after recordings of the real things. Stone hardly
 * rings: a few low notes that die within a tenth of a second, under a short crack that holds every pitch.
 */
interface Hit {
  /** Notes of the stone: pitch in hertz, strength, and milliseconds until a tenth is left. */
  notes: [number, number, number][];
  /** The crack: strength, milliseconds, and from 0, dull, to 1, sharp. */
  crack: [number, number, number];
}
const BRICK: Hit = {
  notes: [
    [318, 0.35, 75],
    [614, 0.65, 70],
    [867, 0.6, 55],
    [1390, 0.75, 35],
    [2331, 1.1, 26],
    [3400, 0.9, 20],
  ],
  crack: [1.1, 13, 0.62],
};
const SLAB: Hit = {
  notes: [
    [108, 0.6, 120],
    [167, 0.9, 150],
    [215, 1, 140],
    [393, 0.6, 95],
    [544, 0.7, 80],
    [1150, 1.1, 55],
    [2100, 0.6, 30],
  ],
  crack: [0.95, 30, 0.4],
};

const decay = (sampleRate: number, ms: number) => Math.exp((-2.303 * 1000) / (ms * sampleRate));
function strike(data: Float32Array, sampleRate: number, at: number, loud: number, { notes, crack }: Hit, pitch = 1) {
  const from = Math.round(at * sampleRate);
  for (const [hertz, strength, ms] of notes) {
    // No two stones are cut alike.
    const step = (2 * Math.PI * hertz * pitch * between(0.94, 1.06)) / sampleRate,
      fade = decay(sampleRate, ms * between(0.8, 1.2));
    let level = loud * strength * between(0.6, 1) * 0.3;
    for (let i = 0; level > 1e-4 && from + i < data.length; i++) {
      data[from + i] += level * Math.sin(step * i);
      level *= fade;
    }
  }
  const [strength, ms, sharp] = crack,
    fade = decay(sampleRate, ms);
  let level = loud * strength,
    dull = 0;
  for (let i = 0; level > 1e-4 && from + i < data.length; i++) {
    dull += (chance() * 2 - 1 - dull) * sharp;
    data[from + i] += level * dull;
    level *= fade;
  }
}
/** Grit that is rubbed between two stones: many tiny cracks. */
function grit(data: Float32Array, sampleRate: number, at: number, seconds: number, loud: number) {
  for (let n = 0; n < seconds * 420; n++) {
    const u = chance();
    strike(data, sampleRate, at + u * seconds, loud * chance() ** 3 * Math.sin(Math.PI * u), {
      notes: [],
      crack: [1, between(0.8, 3), 0.5],
    });
  }
}
/** Rings of air that close under water, each a short note that slides up. */
function bubble(data: Float32Array, sampleRate: number, at: number, loud: number) {
  const from = Math.round(at * sampleRate),
    hertz = 380 * 2.6 ** chance(),
    length = between(0.025, 0.07) * sampleRate,
    slide = between(0.1, 0.45);
  let turn = 0;
  for (let i = 0; i < length && from + i < data.length; i++) {
    const u = i / length;
    turn += (2 * Math.PI * hertz * (1 + slide * u)) / sampleRate;
    data[from + i] += loud * Math.sin(turn) * Math.min(1, u * 12) * (1 - u) ** 2;
  }
}

const MAKES = {
  /** A brick is set down on one edge, then lies flat in its mortar. */
  brick(data: Float32Array, rate: number) {
    grit(data, rate, 0, 0.05, 0.1);
    strike(data, rate, 0.02, 0.5, BRICK, 1.08);
    strike(data, rate, between(0.075, 0.1), 0.8, BRICK);
    grit(data, rate, 0.1, 0.12, 0.12);
  },
  /** A paving stone drops into the sand and settles. */
  slab(data: Float32Array, rate: number) {
    strike(data, rate, 0.005, 0.95, SLAB);
    strike(data, rate, between(0.06, 0.09), 0.35, SLAB, 1.25);
    grit(data, rate, 0.04, 0.22, 0.16);
  },
  /** A wall comes down: bricks tumble, ever fewer and softer. */
  rubble(data: Float32Array, rate: number) {
    let at = 0.005;
    for (let n = 0; n < 7; n++) {
      strike(data, rate, at, 0.75 * 0.8 ** n * between(0.6, 1), n % 3 ? BRICK : SLAB, between(0.8, 1.25));
      at += between(0.04, 0.11);
    }
    grit(data, rate, 0.02, 0.6, 0.15);
  },
  /** Water runs into a new canal: a rush, then bubbles. */
  pour(data: Float32Array, rate: number) {
    let low = 0,
      lower = 0,
      soft = 0;
    for (let i = 0; i < data.length; i++) {
      const u = i / data.length,
        white = chance() * 2 - 1,
        swell = Math.min(1, u / 0.12) * (1 - u) ** 1.5;
      low += (white - low) * 0.13;
      lower += (low - lower) * 0.04;
      soft += (white - soft) * 0.6;
      data[i] += swell * (1.1 * (low - lower) + 0.018 * soft);
    }
    const seconds = data.length / rate;
    for (let n = 0; n < 34; n++) {
      const u = chance() ** 1.3;
      bubble(data, rate, u * 0.85 * seconds, 0.34 * (1 - 0.7 * u) * between(0.3, 1));
    }
  },
};
const LONG = { brick: 0.4, slab: 0.5, rubble: 0.95, pour: 1.3 } satisfies Record<keyof typeof MAKES, number>;
export type Work = keyof typeof MAKES;

export function lay(sampleRate: number, work: Work): Samples {
  const data = new Float32Array(Math.round(LONG[work] * sampleRate));
  MAKES[work](data, sampleRate);
  // The last bit fades, or the cut would be heard as a click.
  const end = 0.02 * sampleRate;
  for (let i = 0; i < end; i++) data[data.length - 1 - i] *= i / end;
  return [data];
}
