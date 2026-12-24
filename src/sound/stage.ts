/** What every sound needs: where to go, an echo, and noise to carve wind, waves and rain from. */
export interface Stage {
  ctx: BaseAudioContext;
  /** Straight to the ear. */
  out: AudioNode;
  /** The same, by way of a wide open space. Send only a part of a sound here. */
  hall: AudioNode;
  /** Noise with ever more weight on the low notes. All of them loop without a seam. */
  white: AudioBuffer;
  pink: AudioBuffer;
  brown: AudioBuffer;
}

// eslint-disable-next-line no-restricted-properties -- for the ear only, never shapes the town
export const chance = () => Math.random();
export const between = (a: number, b: number) => a + chance() * (b - a);
export const pick = <T>(list: readonly T[]) => list[Math.floor(chance() * list.length)];

/** A finished sound: one list for each ear, or a single one. */
export type Samples = Float32Array<ArrayBuffer>[];
export function toBuffer(ctx: BaseAudioContext, samples: Samples) {
  const buffer = ctx.createBuffer(samples.length, samples[0].length, ctx.sampleRate);
  samples.forEach((side, n) => buffer.copyToChannel(side, n));
  return buffer;
}

/** Seconds of noise before it repeats, and of the blend that hides the seam. */
const LOOP = 7,
  SEAM = 0.5;
/** Seconds the echo takes to die away. */
const ECHO = 3.4;

function noise(sampleRate: number, next: () => () => number): Samples {
  const length = Math.round(LOOP * sampleRate),
    seam = Math.round(SEAM * sampleRate);
  return [0, 1].map(() => {
    const data = new Float32Array(length),
      sample = next();
    for (let i = 0; i < length; i++) data[i] = sample();
    // The end runs on into the beginning.
    for (let i = 0; i < seam; i++) {
      const u = (i / seam) * (Math.PI / 2);
      data[i] = data[i] * Math.sin(u) + sample() * Math.cos(u);
    }
    return data;
  });
}
const white = () => () => chance() * 2 - 1;
/** Paul Kellet's filter: every octave is equally loud. */
function pink() {
  let a = 0,
    b = 0,
    c = 0;
  return () => {
    const w = chance() * 2 - 1;
    a = 0.99765 * a + w * 0.099046;
    b = 0.963 * b + w * 0.2965164;
    c = 0.57 * c + w * 1.0526913;
    return (a + b + c + w * 0.1848) * 0.16;
  };
}
function brown() {
  let last = 0;
  return () => {
    last = (last + 0.02 * (chance() * 2 - 1)) / 1.002;
    return last * 5;
  };
}
function echo(sampleRate: number): Samples {
  const length = Math.round(ECHO * sampleRate);
  return [0, 1].map(() => {
    const data = new Float32Array(length);
    let dull = 0;
    for (let i = 0; i < length; i++) {
      const u = i / length;
      // High notes die first, as they do in open air.
      dull += (chance() * 2 - 1 - dull) * (0.6 * (1 - u) ** 2 + 0.04);
      data[i] = dull * (1 - u) ** 3.2 * Math.min(1, i / (0.012 * sampleRate));
    }
    return data;
  });
}
/** The noises and the echo, which take a moment to make. */
export const basics = (sampleRate: number) => ({
  echo: echo(sampleRate),
  white: noise(sampleRate, white),
  pink: noise(sampleRate, pink),
  brown: noise(sampleRate, brown),
});

/**
 * Rounds off peaks, such as thunder on top of rain, before they clip. Below `KNEE` nothing is touched.
 * A compressor would not do: browsers make everything else louder along with it.
 */
/** How loud the whole game is. */
const LOUDNESS = 1.6;
export function guard(ctx: BaseAudioContext, to: AudioNode) {
  const KNEE = 0.6,
    RANGE = 4,
    curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 2048 - 1) * RANGE,
      over = Math.abs(x) - KNEE;
    curve[i] = over <= 0 ? x : Math.sign(x) * (KNEE + (0.97 - KNEE) * Math.tanh(over / (0.97 - KNEE)));
  }
  const shaper = ctx.createWaveShaper();
  shaper.curve = curve;
  shaper.connect(to);
  return gain(ctx, LOUDNESS / RANGE, shaper);
}

export function buildStage(ctx: BaseAudioContext, speaker: AudioNode, made = basics(ctx.sampleRate)): Stage {
  const hall = ctx.createConvolver();
  hall.buffer = toBuffer(ctx, made.echo);
  hall.connect(speaker);
  return {
    ctx,
    out: speaker,
    hall,
    white: toBuffer(ctx, made.white),
    pink: toBuffer(ctx, made.pink),
    brown: toBuffer(ctx, made.brown),
  };
}

// ---------- Parts that most sounds are made of ----------
export function gain(ctx: BaseAudioContext, value: number, ...to: AudioNode[]) {
  const g = ctx.createGain();
  g.gain.value = value;
  for (const node of to) g.connect(node);
  return g;
}
export function filter(ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, q: number, to: AudioNode) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  f.connect(to);
  return f;
}
export function pan(ctx: BaseAudioContext, side: number, to: AudioNode) {
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, side));
  p.connect(to);
  return p;
}
/** Noise from a random place in the loop. Without `seconds` it never stops. */
export function hiss(ctx: BaseAudioContext, buffer: AudioBuffer, to: AudioNode, start: number, seconds?: number) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(to);
  source.start(start, chance() * buffer.duration);
  if (seconds !== undefined) source.stop(start + seconds);
  return source;
}
/** Swells up to `peak` and dies away again. */
export function swell(param: AudioParam, start: number, peak: number, attack: number, release: number) {
  param.setValueAtTime(0, start);
  param.linearRampToValueAtTime(peak, start + attack);
  param.setTargetAtTime(0, start + attack, release / 5);
}

/** A stage for one part of the mix. `level` sets how loud it is, its echo included. */
export function branch(stage: Stage, loud: number) {
  const { ctx } = stage,
    out = gain(ctx, loud, stage.out),
    hall = gain(ctx, loud, stage.hall);
  return {
    stage: { ...stage, out, hall } as Stage,
    level(value: number, ease = 0.03) {
      for (const node of [out, hall]) node.gain.setTargetAtTime(value, ctx.currentTime, ease);
    },
    cut() {
      for (const node of [out, hall]) node.disconnect();
    },
  };
}
export type Branch = ReturnType<typeof branch>;
