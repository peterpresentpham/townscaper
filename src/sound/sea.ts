import { between, chance, filter, gain, hiss, pan, swell, type Stage } from './stage';

/** One wave: it gathers, breaks, and runs back with a hiss. */
function wave({ ctx, pink, white, hall }: Stage, out: AudioNode, t: number, loud: number) {
  const rise = between(1.3, 2.4),
    fall = between(2.6, 4.2),
    length = rise + fall + 1.5,
    to = pan(ctx, between(-0.75, 0.75), out);
  const body = gain(ctx, 0, to, gain(ctx, 0.15, hall)),
    tone = filter(ctx, 'lowpass', 240, 0.4, body);
  tone.frequency.setValueAtTime(240, t);
  tone.frequency.linearRampToValueAtTime(between(800, 1300), t + rise);
  tone.frequency.setTargetAtTime(260, t + rise, fall / 3);
  swell(body.gain, t, 0.34 * loud, rise, fall * 1.3);
  hiss(ctx, pink, tone, t, length);
  const foam = gain(ctx, 0, to);
  swell(foam.gain, t + rise * 0.7, 0.03 * loud, rise * 0.5, fall * 1.6);
  hiss(ctx, white, filter(ctx, 'bandpass', between(3200, 4600), 0.5, foam), t + rise * 0.7, length);
}
/** A little water slapping against the quay. */
function lap({ ctx, pink }: Stage, out: AudioNode, t: number, loud: number) {
  const g = gain(ctx, 0, pan(ctx, between(-0.5, 0.5), out)),
    tone = filter(ctx, 'bandpass', between(320, 620), 2.4, g);
  tone.frequency.setValueAtTime(tone.frequency.value * 0.7, t);
  tone.frequency.linearRampToValueAtTime(tone.frequency.value * 1.35, t + 0.16);
  swell(g.gain, t, loud * between(0.12, 0.34), between(0.04, 0.09), between(0.3, 0.6));
  hiss(ctx, pink, tone, t, 0.9);
}

/** The sea all round the town: a low murmur, waves that come and go, and ripples close by. */
export function createSea(stage: Stage, out: AudioNode) {
  const { ctx, pink } = stage,
    murmur = gain(ctx, 0, out);
  hiss(ctx, pink, filter(ctx, 'lowpass', 480, 0.3, filter(ctx, 'highpass', 110, 0.3, murmur)), ctx.currentTime);
  let nextWave = 0,
    nextLap = 0;
  return {
    /** `rough` is how wild the sea is and `close` how near the water the ear is, both from 0 to 1. */
    tick(t: number, ahead: number, rough: number, close: number) {
      murmur.gain.setTargetAtTime(0.05 + 0.16 * rough + 0.05 * close, t, 1.2);
      if (nextWave < t + ahead) {
        const at = Math.max(t, nextWave);
        wave(stage, out, at, (0.42 + 0.7 * rough + 0.3 * close) * between(0.6, 1));
        nextWave = at + between(3.2, 6.8) * (1 - 0.45 * rough);
      }
      if (nextLap < t + ahead) {
        const at = Math.max(t, nextLap);
        if (close > 0.05) lap(stage, out, at, close);
        // Often two in a row.
        nextLap = at + (chance() < 0.35 ? between(0.22, 0.4) : between(0.8, 2.6));
      }
    },
  };
}
