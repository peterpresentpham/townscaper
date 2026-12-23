import { between, chance, filter, gain, hiss, toBuffer, type Samples, type Stage } from './stage';
import { order } from './workshop';

/**
 * Rain is thousands of tiny blows, and each blow sounds at every pitch at once. That is what the ear tells
 * it by: ringing drops or a steady rush below 5 kHz are heard as a stream instead.
 */
interface Shower {
  /** Seconds before it repeats. No two layers are equally long, so the whole never does. */
  seconds: number;
  /** Drops a second. */
  rate: number;
  /** How long a blow lasts, in milliseconds, for the smallest and the largest drops. */
  blow: [number, number];
  /** How much larger drops stand out. 1 is hardly, 6 a lot. */
  contrast: number;
  /** Loudness and length, in milliseconds, of the spray a large drop throws up. */
  splash: [number, number];
  /** From 0, a dull surface such as cloth, to 1, a hard one such as tiles. */
  hard: [number, number];
}
const LAYERS = {
  /** All the drops too far away to be heard one by one. */
  far: { seconds: 5.3, rate: 2600, blow: [0.25, 1.1], contrast: 2, splash: [0, 0], hard: [0.25, 0.7] },
  /** Drops on the roofs and stones close by. */
  near: { seconds: 7.9, rate: 150, blow: [0.35, 2.2], contrast: 5, splash: [0.12, 8], hard: [0.18, 0.8] },
  /** Heavy drops on awnings, decks and boats. */
  heavy: { seconds: 6.7, rate: 32, blow: [2.5, 7], contrast: 2.5, splash: [0.05, 12], hard: [0.03, 0.12] },
} satisfies Record<string, Shower>;

export function shower(sampleRate: number, layer: keyof typeof LAYERS): Samples {
  const { seconds, rate, blow, contrast, splash, hard } = LAYERS[layer],
    length = Math.round(seconds * sampleRate),
    ms = sampleRate / 1000,
    left = new Float32Array(length),
    right = new Float32Array(length);
  for (let n = 0; n < rate * seconds; n++) {
    const start = Math.floor(chance() * length),
      size = chance() ** contrast,
      loud = 0.06 + 0.94 * size,
      side = chance() * Math.PI * 0.5,
      toLeft = loud * Math.cos(side),
      toRight = loud * Math.sin(side),
      fade = Math.exp(-1 / (ms * (blow[0] + (blow[1] - blow[0]) * size))),
      open = between(...hard),
      spray = splash[0] * size,
      thin = spray ? Math.exp(-1 / (ms * splash[1])) : 0;
    let hit = 1,
      mist = spray,
      dull = 0;
    // It starts at full strength: a soft start would take the blow out of it.
    for (let i = start; hit + mist > 0.004; i++) {
      const w = chance() * 2 - 1;
      dull += (w - dull) * open;
      const v = dull * hit + w * mist,
        at = i % length;
      left[at] += v * toLeft;
      right[at] += v * toRight;
      hit *= fade;
      mist *= thin;
    }
  }
  return [left, right];
}

/** Rain on the town. The heavier it gets, the more drops melt into one sound. */
export function createRain(stage: Stage, out: AudioNode) {
  const { ctx } = stage;
  let layers: Record<keyof typeof LAYERS, GainNode> | undefined,
    next = 0,
    gust = 1;
  function build() {
    const layer = (name: keyof typeof LAYERS, low: number, high: number) => {
      const level = gain(ctx, 0, out);
      void order('shower', ctx.sampleRate, name).then((made) =>
        hiss(ctx, toBuffer(ctx, made), tone(low, high, level), ctx.currentTime),
      );
      return level;
    };
    return { far: layer('far', 160, 5200), near: layer('near', 180, 8000), heavy: layer('heavy', 80, 3000) };
  }
  const tone = (low: number, high: number, to: AudioNode) =>
    filter(ctx, 'highpass', low, 0.4, filter(ctx, 'lowpass', high, 0.3, to));
  return {
    tick(t: number, rain: number) {
      // Making the drops takes a moment, so wait for the first shower.
      if (!layers && rain < 0.004) return;
      layers ??= build();
      if (t >= next) {
        gust = between(0.82, 1.15);
        next = t + between(1.5, 4);
      }
      const some = Math.min(1, rain * 6);
      layers.far.gain.setTargetAtTime(0.62 * rain ** 1.2 * gust, t, 0.9);
      layers.near.gain.setTargetAtTime(0.85 * some * (0.35 + 0.65 * rain) * gust, t, 0.7);
      layers.heavy.gain.setTargetAtTime(1.5 * rain ** 1.5 * gust, t, 0.7);
    },
  };
}
