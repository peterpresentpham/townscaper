import type { Vector3 } from 'three';
import { between, chance, filter, gain, hiss, pan, pick, swell, type Samples, type Stage } from './stage';
import { keep } from './workshop';

/** Small things at the quay by night, after recordings of harbours: rigging, ropes, and water under the stones. */

/** A rope slaps a wooden mast: a click that holds every pitch, and a few notes of the mast. */
export function tap(sampleRate: number): Samples {
  const data = new Float32Array(Math.round(0.22 * sampleRate));
  for (const [hertz, loud, ms] of [
    [221, 0.13, 60],
    [452, 0.1, 45],
    [1470, 0.2, 42],
    [1640, 0.18, 38],
    [2600, 0.24, 34],
    [4390, 0.24, 28],
  ]) {
    const step = (2 * Math.PI * hertz * between(0.95, 1.05)) / sampleRate;
    for (let i = 0; i < data.length; i++)
      data[i] += loud * Math.sin(step * i) * Math.exp((-2303 * i) / (ms * sampleRate));
  }
  for (let i = 0; i < 0.02 * sampleRate; i++)
    data[i] += 0.45 * (chance() * 2 - 1) * Math.exp(-i / (0.003 * sampleRate));
  return [data];
}
/** A wet rope under strain gives way in small jerks, faster and faster. Each jerk rings for some 25 ms. */
export function creak(sampleRate: number): Samples {
  const data = new Float32Array(Math.round(2.4 * sampleRate)),
    jerks = 9 + Math.floor(chance() * 8),
    voice = between(0.8, 1.1);
  let at = 0.01;
  for (let n = 0; n < jerks; n++) {
    const u = n / jerks,
      loud = Math.sin(Math.PI * (0.15 + 0.8 * u)) * between(0.5, 1),
      from = Math.round(at * sampleRate);
    for (const [hertz, strength] of [
      [355, 0.22],
      [1060, 0.3],
      [1373, 0.34],
      [1620, 0.2],
    ]) {
      const step = (2 * Math.PI * hertz * voice * (1 + 0.12 * u) * between(0.985, 1.015)) / sampleRate;
      for (let i = 0; i < 0.06 * sampleRate && from + i < data.length; i++)
        data[from + i] += loud * strength * Math.sin(step * i) * Math.exp(-i / (0.011 * sampleRate));
    }
    for (let i = 0; i < 0.012 * sampleRate; i++)
      data[from + i] += 0.16 * loud * (chance() * 2 - 1) * Math.exp(-i / (0.003 * sampleRate));
    at += between(0.11, 0.17) * (1 - 0.65 * u);
  }
  return [data];
}

/** Water that knocks in the hollows under the quay: deep, and round at the edges. */
export function gulp({ ctx, pink }: Stage, out: AudioNode, t: number, side: number, loud: number) {
  const to = pan(ctx, side, out),
    air = gain(ctx, 0, to),
    body = gain(ctx, 0, to),
    long = between(0.16, 0.34),
    o = ctx.createOscillator();
  swell(air.gain, t, 0.7 * loud, 0.05, long * 2);
  hiss(ctx, pink, filter(ctx, 'lowpass', between(420, 900), 0.4, air), t, long * 3);
  // The pocket of air gets smaller, so its note climbs.
  const hertz = between(92, 150);
  o.frequency.setValueAtTime(hertz, t);
  o.frequency.linearRampToValueAtTime(hertz * between(1.2, 1.6), t + long);
  swell(body.gain, t, 0.12 * loud, 0.03, long);
  o.connect(body);
  o.start(t);
  o.stop(t + long * 2);
}

function play(
  { ctx, hall }: Stage,
  out: AudioNode,
  t: number,
  name: 'tap' | 'creak',
  { side, near }: { side: number; near: number },
  loud: number,
) {
  const source = ctx.createBufferSource(),
    level = gain(ctx, loud * near, out, gain(ctx, 0.2, hall));
  source.playbackRate.value = between(0.93, 1.07);
  source.connect(pan(ctx, side, filter(ctx, 'lowpass', 1800 + 8000 * near, 0.2, level)));
  void keep(ctx, 4, name).then((buffer) => {
    source.buffer = buffer;
    source.start(Math.max(t, ctx.currentTime));
  });
}
export const slap = (stage: Stage, out: AudioNode, t: number, at = { side: 0, near: 0.6 }) => {
  // The rope swings with the boat and often strikes twice or three times.
  const times = 1 + Math.floor(chance() * 3);
  let when = t;
  for (let n = 0; n < times; n++) {
    play(stage, out, when, 'tap', at, 0.75 ** n * between(0.35, 0.6));
    when += between(0.17, 0.34);
  }
};
export const strain = (stage: Stage, out: AudioNode, t: number, at = { side: 0, near: 0.6 }) =>
  play(stage, out, t, 'creak', at, between(0.16, 0.3));

type Hear = (spot: Vector3, reach: number) => { side: number; near: number };
/** The quay after dark. By day all this is still there, but only just. */
export function createQuay(stage: Stage, out: AudioNode) {
  let nextTap = 0,
    nextCreak = 0,
    nextGulp = 0;
  const own = gain(stage.ctx, 0, out),
    // The echo must fade with the rest.
    echo = gain(stage.ctx, 0, stage.hall),
    inner = { ...stage, hall: echo };
  return {
    /** `force` is that of the wind, `close` how near the water the ear is, both from 0 to 1. */
    tick(t: number, ahead: number, boats: Vector3[], hear: Hear, night: number, force: number, close: number) {
      for (const g of [own, echo]) g.gain.setTargetAtTime(0.22 + 0.78 * night, t, 1.5);
      if (nextTap < t + ahead) {
        const at = Math.max(t, nextTap);
        if (boats.length) slap(inner, own, at, hear(pick(boats), 13));
        nextTap = at + between(1.6, 7) / (0.7 + 1.8 * force);
      }
      if (nextCreak < t + ahead) {
        const at = Math.max(t, nextCreak);
        if (boats.length && nextCreak) strain(inner, own, at, hear(pick(boats), 10));
        nextCreak = at + between(9, 24) / (0.8 + force);
      }
      if (nextGulp < t + ahead) {
        const at = Math.max(t, nextGulp);
        gulp(inner, own, at, between(-0.6, 0.6), (0.35 + 0.65 * close) * between(0.4, 1));
        nextGulp = at + (chance() < 0.4 ? between(0.25, 0.5) : between(1.1, 3.6));
      }
    },
  };
}
