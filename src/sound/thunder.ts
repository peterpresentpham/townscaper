import { between, chance, filter, gain, toBuffer, type Samples, type Stage } from './stage';
import { order } from './workshop';

/**
 * Lightning is a crooked channel kilometres long, and all of it bangs at the same moment. What makes thunder is
 * that each piece is at another distance: the nearest is heard first, the rest rolls in over seconds. Where a
 * stretch of the channel lies across the line of sight, its bangs arrive together and make a clap.
 */
const SOUND = 340;
/** Metres to the foot of the channel, right overhead and at its furthest. */
const NEAREST = 260,
  FURTHEST = 2600;
/** Metres: how high the channel reaches, its straight stretches, and the small pieces those are made of. */
const HEIGHT = 4200,
  STRETCH = [60, 260] as const,
  PIECE = 2.5,
  /** Metres from one side branch to the next. */
  FORK = 420;
/** How fast it gets fainter with distance. Less than in truth: the ear, too, turns a loud bang down. */
const FAINTER = 0.75,
  /** Seconds by which the air blurs the moment a bang arrives. It grows on the way. */
  SCATTER = 0.05;
/** Seconds that are kept. The last ones fade out. */
const LONGEST = 9,
  FADE = 3;
/** Air swallows high notes: at this many metres all above 1 Hz is gone, at a thousandth all above 1 kHz. */
const CLEAR = 2.3e6,
  BRIGHTEST = 8500;

/** A clap of thunder from a channel that starts `foot` metres away. */
export function roll(sampleRate: number, foot: number): Samples {
  const length = Math.round(LONGEST * sampleRate),
    sides = [new Float32Array(length), new Float32Array(length)];
  /** The shock of one piece: a jump up, a straight fall below zero, a jump back. */
  function shock(seconds: number, loud: number, side: number) {
    const start = Math.round(seconds * sampleRate),
      long = Math.round(sampleRate * 0.001 * (1 + 8 * chance() ** 1.6));
    if (start < 0 || start + long >= length) return;
    const left = loud * Math.cos(side),
      right = loud * Math.sin(side);
    for (let i = 0; i < long; i++) {
      const v = 1 - (2 * i) / long;
      sides[0][start + i] += v * left;
      sides[1][start + i] += v * right;
    }
  }
  // The same channel flashes a few times in a row, each time weaker.
  const flashes = [0];
  while (flashes.length < 4 && chance() < 0.7) flashes.push(flashes.at(-1)! + between(0.035, 0.09));

  const bangs: { far: number; loud: number; side: number }[] = [];
  /** Follows a channel or a branch of it for some metres. `climb` is how steeply it goes up on the whole. */
  function follow(at: number[], metres: number, climb: number, strength: number) {
    const way = [0, 1, 0];
    let left = 0,
      side = between(0.35, 1.2);
    for (let gone = 0; gone < metres; gone += PIECE) {
      if (left <= 0) {
        left = between(...STRETCH);
        way[0] = between(-0.8, 1);
        way[1] = climb + between(-0.5, 0.5);
        way[2] = between(-1, 1);
        const size = Math.hypot(...way);
        for (let n = 0; n < 3; n++) way[n] /= size;
        side = Math.max(0.2, Math.min(1.37, side + between(-0.35, 0.35)));
      }
      left -= PIECE;
      for (let n = 0; n < 3; n++) at[n] += way[n] * PIECE + between(-1.2, 1.2);
      const far = Math.hypot(...at),
        // Loudest straight across the channel, faint along it.
        along = Math.abs(at[0] * way[0] + at[1] * way[1] + at[2] * way[2]) / far;
      bangs.push({
        far,
        loud: strength * (0.2 + 0.8 * (1 - along ** 2)) * (foot / far) ** FAINTER * chance() ** 2,
        side,
      });
      if (chance() < PIECE / FORK && metres > 1000) follow([...at], between(200, 900), between(-0.5, 0.4), 0.7);
    }
  }
  follow([foot, 0, 0], HEIGHT, 0.75, 1);
  const first = bangs.reduce((least, { far }) => Math.min(least, far), Infinity);
  for (const { far, loud, side } of bangs) {
    const straight = (far - first) / SOUND,
      late = straight + SCATTER * (1 + 5 * straight) * chance() ** 2;
    flashes.forEach((wait, n) => shock(late + wait, loud * 0.75 ** n, side));
    // Some of it comes back from clouds and sea.
    if (chance() < 0.55) shock(late + between(0.15, 2.8), loud * between(0.15, 0.5), between(0.2, 1.37));
  }

  let power = 0;
  for (const data of sides) {
    let a = 0,
      b = 0;
    for (let i = 0; i < length; i++) {
      const seconds = i / sampleRate,
        high = Math.min(BRIGHTEST, CLEAR / (foot + SOUND * seconds)),
        open = 1 - Math.exp((-2 * Math.PI * high) / sampleRate);
      a += (data[i] - a) * open;
      b += (a - b) * Math.min(1, open * 2.5);
      data[i] = b * Math.min(1, (LONGEST - seconds) / FADE);
      if (seconds < 1) power += data[i] ** 2;
    }
  }
  // Single peaks are rounded off, so the whole can be as loud as thunder should be.
  const most = 2.6 * Math.sqrt(power / sampleRate / 2);
  for (const data of sides) for (let i = 0; i < length; i++) data[i] = Math.tanh(data[i] / most);
  return sides;
}

/** `far` 0 is right overhead: the air tears, then it rolls away. At 1 there is only a long low grumble. */
export function strike({ ctx, hall }: Stage, out: AudioNode, now: number, far: number) {
  const source = ctx.createBufferSource(),
    level = gain(ctx, 1.6 - 0.7 * far, out, gain(ctx, 0.08, hall));
  source.connect(filter(ctx, 'highpass', 38, 0.5, level));
  // Light is here at once, the sound takes its time. Not as long as in truth, or nobody would link the two.
  const start = now + 0.12 + 2.6 * far;
  void order('roll', ctx.sampleRate, NEAREST + (FURTHEST - NEAREST) * far ** 1.3).then((made) => {
    source.buffer = toBuffer(ctx, made);
    source.start(Math.max(start, ctx.currentTime));
  });
}
