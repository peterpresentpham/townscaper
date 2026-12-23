import { filter, gain, hiss } from './stage';
import { sound, wake } from './speaker';

/** D, E, G, A, B: the music keeps to these notes too, so building always fits in. */
const SCALE = [0, 2, 5, 7, 9, 12, 14, 17];

/** A plucked string for every storey that goes up or comes down. */
export function pluck(step: number, soft = false): void {
  if (!sound.on) return;
  const { ctx, out, hall } = wake();
  const t = ctx.currentTime,
    f = 293.7 * 2 ** (SCALE[Math.max(0, step) % SCALE.length] / 12);
  const both = gain(ctx, 1, out, gain(ctx, 0.35, hall));
  for (const [mul, vol, len] of [
    [1, 0.16, 0.7],
    [2.01, 0.06, 0.35],
    [3, 0.03, 0.18],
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
