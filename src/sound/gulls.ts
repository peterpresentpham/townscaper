import { between, chance, filter, gain, pan, toBuffer, type Samples, type Stage } from './stage';
import { order } from './workshop';

/**
 * One cry, measured from recordings of herring gulls: its pitch along the way, how strong each overtone is, and
 * how it breaks. A gull's voice is clear and strained, with the first overtone louder than the note itself.
 */
interface Cry {
  /** Seconds. */
  long: number;
  /** Pitch in hertz at points from 0, the start, to 1, the end. */
  pitch: [number, number][];
  /** Strength of the note and its overtones, in decibels. */
  tones: number[];
  /** Up to this point the voice is broken: rough, and with notes in between. */
  broken?: number;
}
const CRIES = {
  /** The single "kyow" of a gull that flies past. */
  kyow: {
    long: 0.46,
    pitch: [
      [0, 1220],
      [0.05, 1600],
      [0.1, 1730],
      [0.2, 1690],
      [0.32, 1560],
      [0.6, 1490],
      [0.88, 1450],
      [1, 1150],
    ],
    tones: [-8, 0, -11, -27, -34],
    broken: 0.05,
  },
  /** The long scream that opens the long call. */
  scream: {
    long: 0.64,
    pitch: [
      [0, 1500],
      [0.04, 1840],
      [0.22, 1740],
      [0.45, 1780],
      [0.6, 1830],
      [0.75, 1745],
      [0.9, 1840],
      [1, 1500],
    ],
    tones: [-16, 0, -31, -42],
    broken: 0.03,
  },
  /** One of the yelps that follow it. */
  yelp: {
    long: 0.2,
    pitch: [
      [0, 860],
      [0.15, 960],
      [0.35, 1130],
      [0.5, 1200],
      [0.65, 1160],
      [0.82, 1010],
      [1, 800],
    ],
    tones: [-7, -3, 0, -20, -30, -30],
    broken: 0.38,
  },
  /** One "ha" of the low chuckle. */
  ha: {
    long: 0.095,
    pitch: [
      [0, 285],
      [0.35, 325],
      [0.65, 318],
      [1, 270],
    ],
    tones: [-24, -12, -3, 0, -5, -4, -11, -16, -20],
    broken: 0.12,
  },
} satisfies Record<string, Cry>;
type CryName = keyof typeof CRIES;

/** Pitch between the measured points, without corners. */
function pitchAt(points: Cry['pitch'], u: number) {
  const n = Math.max(
    1,
    points.findIndex(([at]) => at >= u),
  );
  const [a, b] = [points[n - 1], points[n]],
    v = (u - a[0]) / (b[0] - a[0]);
  return a[1] + (b[1] - a[1]) * v * v * (3 - 2 * v);
}
export function sing(sampleRate: number, name: CryName): Samples {
  const { long, pitch, tones, broken = 0 }: Cry = CRIES[name],
    length = Math.round(long * sampleRate),
    data = new Float32Array(length),
    levels = tones.map((db) => 10 ** (db / 20));
  let turn = 0,
    drift = 0,
    wander = 0,
    breath = 0,
    smooth = 0;
  for (let i = 0; i < length; i++) {
    const u = i / length;
    // No throat holds a note quite still.
    if (i % 220 === 0) drift = between(-1, 1);
    wander += (drift - wander) * 0.004;
    const f = pitchAt(pitch, u) * (1 + 0.012 * wander);
    turn += (2 * Math.PI * f) / sampleRate;
    const rough = broken ? Math.max(0, Math.min(1, (broken - u) / (0.25 * broken) + 0.5)) : 0;
    let v = 0;
    for (let n = 0; n < levels.length; n++) {
      // High overtones come in a little later and leave earlier.
      const shape = Math.sin(Math.PI * Math.min(1, Math.max(0, u * 0.96 + 0.03))) ** (0.12 * n);
      v += levels[n] * shape * Math.sin(turn * (n + 1) + n * 1.3);
      // While it is broken the voice also sounds halfway between its overtones.
      if (rough) v += rough * 0.42 * levels[n] * Math.sin(turn * (n + 0.5) + n * 2.1);
    }
    breath += (chance() * 2 - 1 - breath) * 0.42;
    smooth += (breath - smooth) * 0.12;
    const air = breath - smooth;
    v = v * (1 + 0.1 * wander - 0.25 * rough * chance()) + air * (0.05 + 0.75 * rough);
    data[i] = 0.42 * v * Math.min(1, i / (0.009 * sampleRate), (length - i) / (0.028 * sampleRate));
  }
  return [data];
}
/** Every cry is sung a few times and kept, as singing takes a moment. */
const TAKES = 3;
const sung = new WeakMap<BaseAudioContext, Map<string, Promise<AudioBuffer>>>();
function take(ctx: BaseAudioContext, name: CryName) {
  let all = sung.get(ctx);
  if (!all) sung.set(ctx, (all = new Map()));
  const key = name + Math.floor(chance() * TAKES);
  let buffer = all.get(key);
  if (!buffer) all.set(key, (buffer = order('sing', ctx.sampleRate, name).then((made) => toBuffer(ctx, made))));
  return buffer;
}

/** What a gull may say. */
export type Call = 'kyow' | 'long' | 'chuckle';
function someCall(): Call {
  const dice = chance();
  return dice < 0.6 ? 'kyow' : dice < 0.85 ? 'long' : 'chuckle';
}
/** Returns how long it takes. */
export function cry(stage: Stage, out: AudioNode, t: number, side: number, loud: number, call = someCall()) {
  const { ctx, hall } = stage,
    // Each bird has its own voice.
    voice = between(0.92, 1.09),
    level = gain(ctx, 1, out, gain(ctx, 0.14, hall)),
    // Far away the sharp edge is gone.
    to = pan(ctx, side, filter(ctx, 'lowpass', 2600 + 9000 * Math.min(1, loud), 0.3, level));
  let when = t;
  function say(name: CryName, strength: number, pitch = 1) {
    const source = ctx.createBufferSource();
    const start = when,
      speed = voice * pitch * between(0.985, 1.015);
    source.playbackRate.value = speed;
    source.connect(gain(ctx, loud * strength, to));
    void take(ctx, name).then((buffer) => {
      source.buffer = buffer;
      source.start(Math.max(start, ctx.currentTime));
    });
    when += CRIES[name].long / speed;
  }
  if (call === 'kyow') {
    const times = 1 + Math.floor(chance() * 2.6);
    for (let n = 0; n < times; n++) {
      say('kyow', 0.9 - 0.12 * n, 1 - 0.02 * n);
      when += between(0.3, 0.75);
    }
  } else if (call === 'long') {
    say('scream', 0.8);
    when += 0.05;
    const yelps = 7 + Math.floor(chance() * 4);
    for (let n = 0; n < yelps; n++) {
      const u = n / yelps;
      say('yelp', 1 - 0.45 * u ** 2, 1.05 - 0.09 * u);
      // They follow each other ever more slowly.
      when += 0.045 + 0.13 * u ** 2 + between(0, 0.015);
    }
  } else {
    const times = 3 + Math.floor(chance() * 3);
    for (let n = 0; n < times; n++) {
      say('ha', 0.85 - 0.1 * n, 1 - 0.015 * n);
      when += between(0.015, 0.03);
    }
  }
  return when - t;
}
