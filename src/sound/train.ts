import { CAR } from '../railway/style';
import { SPEED } from '../railway/timetable';
import { chance, filter, gain, hiss, pan, type Stage } from './stage';

/** Length of one rail: the wheels knock where two of them meet. */
const RAIL = 12.5;
/** From the middle of a truck to each of its axles. */
const AXLE = 0.78;
/** Seconds into the trip at which the horn sounds: out of the haze, and before leaving. */
const HORNS = [-27, 3.4];

/** Where the train is: way along the line, speed, and how it reaches the ear. */
export interface TrainHeard {
  trip: number;
  place: number;
  speed: number;
  /** Middles of the carriages, counted from the middle of the train. */
  cars: number[];
  side: number;
  /** From 0, out of earshot, to 1, right beside it. */
  near: number;
}

/** Two notes of an old air horn, soft because it is far out at sea. */
export function horn({ ctx, hall }: Stage, out: AudioNode, t: number, long: number) {
  const g = gain(ctx, 0, gain(ctx, 0.5, out), hall),
    tone = filter(ctx, 'lowpass', 1500, 0.6, g);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.13, t + 0.12);
  g.gain.setValueAtTime(0.13, t + long);
  g.gain.linearRampToValueAtTime(0, t + long + 0.35);
  // G and B with a D above, the home chord of the music.
  for (const [pitch, loud] of [
    [392, 0.5],
    [493.9, 0.4],
    [587.3, 0.22],
  ]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    // The pitch gives a little as the air comes and goes.
    o.frequency.setValueAtTime(pitch * 0.975, t);
    o.frequency.linearRampToValueAtTime(pitch, t + 0.18);
    o.frequency.setValueAtTime(pitch, t + long);
    o.frequency.linearRampToValueAtTime(pitch * 0.965, t + long + 0.35);
    o.connect(gain(ctx, loud, tone));
    o.start(t);
    o.stop(t + long + 0.4);
  }
}
/** The conductor's bell. */
export function bell({ ctx, hall }: Stage, out: AudioNode, t: number) {
  for (const [pitch, loud, long] of [
    [1568, 0.1, 1.3],
    [3180, 0.045, 0.7],
    [4730, 0.02, 0.35],
  ]) {
    const o = ctx.createOscillator(),
      g = gain(ctx, 0, out, gain(ctx, 0.4, hall));
    o.frequency.value = pitch;
    g.gain.setValueAtTime(loud, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g);
    o.start(t);
    o.stop(t + long);
  }
}
function knock({ ctx, pink, hall }: Stage, out: AudioNode, t: number, loud: number) {
  const g = gain(ctx, 0, out, gain(ctx, 0.25, hall));
  g.gain.setValueAtTime(loud, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  hiss(ctx, pink, filter(ctx, 'bandpass', 760 + 260 * chance(), 1.6, g), t, 0.1);
  const thud = ctx.createOscillator(),
    low = gain(ctx, 0, out);
  thud.frequency.setValueAtTime(128, t);
  thud.frequency.exponentialRampToValueAtTime(62, t + 0.1);
  low.gain.setValueAtTime(loud * 0.55, t);
  low.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  thud.connect(low);
  thud.start(t);
  thud.stop(t + 0.15);
}

/** The train across the sea: rolling wheels, humming motors, water thrown aside, rail joints, horn and bell. */
export function createTrain(stage: Stage, out: AudioNode) {
  const { ctx, brown, pink } = stage,
    now = ctx.currentTime;
  const side = pan(ctx, 0, out),
    // Air swallows the high notes of what is far away.
    air = filter(ctx, 'lowpass', 900, 0.2, side),
    ear = gain(ctx, 0, air);
  const rumble = gain(ctx, 0, ear),
    water = gain(ctx, 0, ear),
    hum = gain(ctx, 0, ear);
  hiss(ctx, brown, filter(ctx, 'lowpass', 260, 0.5, filter(ctx, 'highpass', 65, 0.4, rumble)), now);
  hiss(ctx, pink, filter(ctx, 'bandpass', 1500, 0.35, water), now);
  const motors = [1, 1.5].map((times) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 40;
    o.connect(filter(ctx, 'lowpass', 420, 1, gain(ctx, times === 1 ? 0.6 : 0.3, hum)));
    o.start(now);
    return { o, times };
  });
  let last: { trip: number; place: number } | undefined;
  return {
    /** `ahead` is how far in the future single sounds are placed, so none comes too late. */
    tick(t: number, ahead: number, train: TrainHeard | null) {
      if (!train) {
        if (last) ear.gain.setTargetAtTime(0, t, 0.6);
        last = undefined;
        return;
      }
      const { trip, place, speed, cars, near } = train,
        pace = speed / SPEED;
      side.pan.setTargetAtTime(train.side * 0.85, t, 0.15);
      ear.gain.setTargetAtTime(near, t, 0.25);
      air.frequency.setTargetAtTime(700 + 9000 * near ** 1.2, t, 0.25);
      rumble.gain.setTargetAtTime(0.3 * pace, t, 0.2);
      water.gain.setTargetAtTime(0.42 * pace ** 1.6, t, 0.25);
      // Loudest while it pulls away.
      const pulling = trip > 0 ? 1 : 0.55;
      hum.gain.setTargetAtTime(0.055 * pulling * Math.min(1, pace * 5) * (1 - 0.45 * pace), t, 0.2);
      for (const { o, times } of motors) o.frequency.setTargetAtTime((46 + 190 * pace) * times, t, 0.12);

      // After a jump in time there is nothing to catch up on.
      if (last && trip > last.trip && place - last.place < RAIL / 2) {
        for (const car of cars)
          for (const truck of [-CAR.bogies / 2, CAR.bogies / 2])
            for (const axle of [-AXLE, AXLE]) {
              const off = car + truck + axle,
                joint = Math.floor((place + off) / RAIL) * RAIL - off;
              if (joint <= last.place) continue;
              const late = (place - joint) / (place - last.place);
              knock(stage, ear, t + ahead - late * (trip - last.trip), 0.8 * (0.3 + 0.7 * pace));
            }
        for (const [n, at] of HORNS.entries())
          if (last.trip < at && trip >= at) {
            if (n) bell(stage, ear, t + ahead);
            if (n) bell(stage, ear, t + ahead + 0.42);
            // Heard further than the wheels.
            const to = gain(ctx, 0.35 + 0.65 * near, side);
            horn(stage, to, t + ahead + (n ? 1.1 : 0), n ? 0.35 : 1.3);
            if (!n) horn(stage, to, t + ahead + 1.9, 0.5);
          }
      }
      last = { trip, place };
    },
  };
}
