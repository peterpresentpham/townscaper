import type { Vector3 } from 'three';
import { between, chance, filter, gain, pan, type Samples, type Stage } from './stage';
import { keep } from './workshop';

/**
 * A church bell, measured from a recording: its notes against the one the ear names, their strength in decibels,
 * and seconds until a thousandth is left. A bell has a minor third in it, which is why these sound a little sad.
 */
const NOTES: [number, number, number][] = [
  [0.503, -7, 13],
  [0.99, -5, 9],
  [1.198, 0, 8.5],
  [1.5, -20, 5],
  [2.005, -3, 9.5],
  [2.51, -13, 5],
  [2.99, -5, 7.5],
  [4.1, -7, 5.5],
  [5.31, -11, 3.2],
  [6.6, -16, 1.6],
];
/** Seconds a bell rings on. */
const RINGS = 9;
/** E4 and B4: with their minor thirds, G and D, they lie in the key of the music. */
export const TOWER = 329.6,
  SMALL = 493.9;

export function ring(sampleRate: number, pitch: number): Samples {
  const data = new Float32Array(Math.round(RINGS * sampleRate));
  for (const [times, db, seconds] of NOTES) {
    // Cast by hand, so each note is really two that beat against each other.
    for (const off of [0, between(0.3, 0.9)]) {
      const step = (2 * Math.PI * (pitch * times + off)) / sampleRate,
        fade = Math.exp(-6.9 / (seconds * sampleRate));
      let level = 0.11 * (off ? 0.45 : 1) * 10 ** (db / 20);
      for (let i = 0; i < data.length && level > 1e-6; i++) {
        data[i] += level * Math.sin(step * i);
        level *= fade;
      }
    }
  }
  // The clapper.
  let knock = 0.12,
    dull = 0;
  for (let i = 0; knock > 1e-4; i++) {
    dull += (chance() * 2 - 1 - dull) * 0.35;
    data[i] += knock * dull;
    knock *= Math.exp(-1 / (0.006 * sampleRate));
  }
  const soft = 0.002 * sampleRate,
    end = 0.5 * sampleRate;
  for (let i = 0; i < soft; i++) data[i] *= i / soft;
  for (let i = 0; i < end; i++) data[data.length - 1 - i] *= i / end;
  return [data];
}

/** One stroke. It carries far over the water, and only the bright notes get lost on the way. */
export function toll(stage: Stage, out: AudioNode, t: number, pitch: number, side = 0, near = 0.5, loud = 1) {
  const { ctx, hall } = stage,
    far = 0.3 + 0.7 * near,
    level = gain(ctx, loud * far, out, gain(ctx, 0.75 - 0.4 * near, hall)),
    source = ctx.createBufferSource();
  source.connect(pan(ctx, side * 0.8, filter(ctx, 'lowpass', 1500 + 7000 * near, 0.2, level)));
  void keep(ctx, 1, 'ring', pitch).then((buffer) => {
    source.buffer = buffer;
    source.start(Math.max(t, ctx.currentTime));
  });
}

/** Seconds between two strokes of the clock. */
export const STROKE = 1.55;
/** The clock strikes at these hours: once for each hour on its face. */
const STRIKES = [0, 6, 12, 18];
/** The bell tower rings in the morning and before sunset. */
const PEALS = [8, 17];
/** A longer step than this, in hours, is a jump and not the time going by. */
const JUMP = 0.5;

/** True when the clock went past `at` on its way from `last` to `hour`. */
export function passed(at: number, last: number, hour: number) {
  const step = (hour - last + 24) % 24,
    to = (at - last + 24) % 24;
  return step > 0 && step < JUMP && to > 0 && to <= step;
}
export const strokes = (hour: number) => ((hour + 11) % 12) + 1;

/** Two bells that swing, the small one faster, so that they drift apart and meet again. */
export function peal(stage: Stage, out: AudioNode, t: number, side = 0, near = 0.5) {
  for (const [pitch, swing, times, loud] of [
    [TOWER, 1.72, 8, 0.8],
    [SMALL, 1.37, 9, 0.5],
  ])
    for (let n = 0; n < times; n++) {
      // They swing up to full strength and are left to come to rest.
      const strength = loud * Math.sin((Math.PI * (n + 1)) / (times + 1)) ** 0.6;
      toll(stage, out, t + (pitch === SMALL ? 0.9 : 0) + n * swing + between(-0.02, 0.02), pitch, side, near, strength);
    }
}

export interface Towers {
  clocks: Vector3[];
  bells: Vector3[];
}
type Hear = (spot: Vector3, reach: number) => { side: number; near: number };
/** The towers of the town tell the time. Of each kind only the one nearest to the ear is heard. */
export function createBells(stage: Stage, out: AudioNode) {
  let last: number | undefined,
    cast = false;
  return {
    tick(t: number, ahead: number, hour: number, { clocks, bells }: Towers, hear: Hear) {
      const nearest = (spots: Vector3[]) => spots.map((s) => hear(s, 20)).sort((a, b) => b.near - a.near)[0];
      const before = last ?? hour;
      last = hour;
      // Cast them in time, so that the first stroke is not late.
      if (!cast && (clocks.length || bells.length)) {
        cast = true;
        for (const pitch of [TOWER, SMALL]) void keep(stage.ctx, 1, 'ring', pitch);
      }
      const clock = STRIKES.find((at) => passed(at, before, hour));
      if (clock !== undefined && clocks.length) {
        const { side, near } = nearest(clocks);
        for (let n = 0; n < strokes(clock); n++) toll(stage, out, t + ahead + n * STROKE, TOWER, side, near, 0.8);
      }
      if (bells.length && PEALS.some((at) => passed(at, before, hour))) {
        const { side, near } = nearest(bells);
        peal(stage, out, t + ahead, side, near);
      }
    },
  };
}
