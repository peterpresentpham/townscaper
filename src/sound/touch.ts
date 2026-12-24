import type { Work } from './masonry';
import { between, filter, gain, hiss, pan } from './stage';
import { sound, wake } from './speaker';
import { keep } from './workshop';

/** D, E, G, A, B: the music keeps to these notes too, so building always fits in. */
const SCALE = [0, 2, 5, 7, 9, 12, 14, 17];

/** A plucked string for every storey that goes up or comes down. `side` runs from -1, left, to 1, right. */
export function pluck(step: number, soft = false, side = 0): void {
  if (!sound.on) return;
  const { ctx, out, hall } = wake();
  const t = ctx.currentTime,
    f = 293.7 * 2 ** (SCALE[Math.max(0, step) % SCALE.length] / 12);
  const both = pan(ctx, side, gain(ctx, 1, out, gain(ctx, 0.35, hall)));
  for (const [mul, vol, len] of [
    [1, 0.085, 0.7],
    [2.01, 0.032, 0.35],
    [3, 0.016, 0.18],
  ]) {
    const o = ctx.createOscillator(),
      g = gain(ctx, 0, both);
    o.type = 'triangle';
    o.frequency.setValueAtTime(f * mul * 1.02, t);
    o.frequency.exponentialRampToValueAtTime(f * mul, t + 0.05);
    g.gain.setValueAtTime(vol * (soft ? 0.4 : 1), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    o.start(t);
    o.stop(t + len);
  }
}

/** How loud each kind of work is, and how many versions of it there are. */
const LOUD: Record<Work, number> = { brick: 0.4, slab: 0.36, rubble: 0.34, pour: 0.42 },
  TAKES = 4;
/** Seconds between two sounds of work, for a road that is drawn in one go. */
const REST = 0.07;
let last = -1;
/** The sound of the work itself. `side` runs from -1, left, to 1, right, and `near` from 0 to 1. */
export function work(what: Work, side = 0, near = 1): void {
  if (!sound.on) return;
  const { ctx, out, hall } = wake(),
    asked = ctx.currentTime;
  if (asked - last < REST && asked >= last) return;
  last = asked;
  const source = ctx.createBufferSource(),
    level = gain(ctx, LOUD[what] * (0.55 + 0.45 * near), out, gain(ctx, 0.12, hall));
  source.playbackRate.value = between(0.94, 1.07);
  source.connect(pan(ctx, side, filter(ctx, 'lowpass', 4000 + 12000 * near, 0.2, level)));
  void keep(ctx, TAKES, 'lay', what).then((buffer) => {
    // Too late is worse than not at all.
    if (ctx.currentTime - asked > 0.15) return;
    source.buffer = buffer;
    source.start();
  });
}
/** Has the first versions made while the page loads. */
export function gather(ctx: BaseAudioContext): void {
  for (const what of Object.keys(LOUD) as Work[])
    for (let n = 0; n < 2 * TAKES; n++) void keep(ctx, TAKES, 'lay', what);
}

/** The two clicks of a camera shutter. */
export function shutter(): void {
  if (!sound.on) return;
  const { ctx, out, white } = wake();
  for (const [wait, pitch, loud] of [
    [0, 2600, 0.22],
    [0.075, 1700, 0.16],
  ]) {
    const start = ctx.currentTime + wait,
      g = gain(ctx, 0, out);
    g.gain.setValueAtTime(loud, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);
    hiss(ctx, white, filter(ctx, 'bandpass', pitch, 1, g), start, 0.05);
  }
}
