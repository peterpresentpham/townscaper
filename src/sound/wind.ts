import { between, chance, filter, gain, hiss, type Stage } from './stage';

/** Wind: air that hums low, and whistles round the towers when it blows hard. */
export function createWind({ ctx, pink, hall }: Stage, out: AudioNode) {
  const now = ctx.currentTime;
  const breath = gain(ctx, 0, out),
    tone = filter(ctx, 'bandpass', 320, 0.7, breath);
  hiss(ctx, pink, tone, now);
  const whistle = gain(ctx, 0, out, gain(ctx, 0.3, hall)),
    pitch = filter(ctx, 'bandpass', 760, 9, whistle);
  hiss(ctx, pink, pitch, now);
  let next = 0;
  return {
    /** `force` runs from 0, a calm day, to 1, a storm. */
    tick(t: number, force: number) {
      if (t < next) return;
      // Every gust has its own strength, pitch and length.
      const gust = chance() ** 1.4,
        slow = between(0.9, 2.4);
      breath.gain.setTargetAtTime((0.05 + 0.42 * force) * (0.45 + 0.75 * gust), t, slow);
      tone.frequency.setTargetAtTime(230 + 170 * gust + 260 * force * gust, t, slow);
      whistle.gain.setTargetAtTime(0.22 * Math.max(0, force - 0.35) * gust, t, slow);
      pitch.frequency.setTargetAtTime(560 + 520 * gust, t, slow * 1.2);
      next = t + between(1.6, 4.4);
    },
  };
}
