import { between, chance, filter, gain, pan, pick, type Stage } from './stage';

/** A chord: its bass note and the notes above it, as MIDI numbers. All of them belong to G major. */
interface Chord {
  bass: number;
  notes: number[];
}
const G = { bass: 43, notes: [59, 62, 66, 69] },
  B = { bass: 35, notes: [57, 62, 66] },
  Em = { bass: 40, notes: [59, 62, 66, 67] },
  C = { bass: 36, notes: [59, 62, 64, 67] },
  D = { bass: 38, notes: [57, 62, 64, 67] },
  Am = { bass: 45, notes: [59, 60, 64, 67] };
/** Four chords go round; each lasts two bars. */
const ROUNDS: Record<'day' | 'dusk' | 'night', Chord[][]> = {
  day: [
    [G, Em, C, D],
    [G, B, C, D],
    [C, G, Am, D],
  ],
  dusk: [
    [C, D, B, Em],
    [Em, C, G, D],
  ],
  night: [
    [Em, C, G, D],
    [Am, Em, C, B],
  ],
};
/** Notes for the melody, the same five that building plays. */
const TUNE = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83];
/** Beats of a bar on which the melody may play. */
const RHYTHMS = [
  [0, 1.5, 3],
  [0, 2],
  [0, 1, 2.5],
  [0.5, 1.5, 3],
  [0, 3],
  [1, 2, 3],
];
const BEATS = 4,
  /** Bars in a piece, before the last chord. */
  BARS = 16;
/** Seconds of sea and wind alone between two pieces, and before the first. */
const QUIET: [number, number] = [28, 70],
  FIRST = 5;

const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** A felt piano: soft hammers, and high notes that fade sooner. */
function key({ ctx }: Stage, wave: PeriodicWave, to: AudioNode, t: number, midi: number, loud: number) {
  const f = hertz(midi),
    long = Math.min(7, 5.2 * 2 ** ((52 - midi) / 20)),
    g = gain(ctx, 0, pan(ctx, (midi - 64) / 55, to)),
    felt = filter(ctx, 'lowpass', 600, 0.2, g);
  felt.frequency.setValueAtTime(Math.min(5200, f * (3 + 6 * loud)), t);
  felt.frequency.setTargetAtTime(f * 1.6 + 120, t, 0.5);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(loud, t + 0.009);
  g.gain.setTargetAtTime(loud * 0.42, t + 0.009, 0.16);
  g.gain.setTargetAtTime(0, t + 0.45, long / 4.2);
  // Two strings to a note, never quite in tune.
  for (const off of [-1.6, 1.6]) {
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave);
    o.frequency.value = f;
    o.detune.value = off;
    o.connect(gain(ctx, 0.5, felt));
    o.start(t);
    o.stop(t + long + 0.6);
  }
}
/** Warm air under the piano. */
function pad({ ctx }: Stage, to: AudioNode, t: number, seconds: number, notes: number[], loud: number) {
  const g = gain(ctx, 0, to),
    tone = filter(ctx, 'lowpass', 620, 0.3, g);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(loud, t + seconds * 0.45);
  g.gain.setValueAtTime(loud, t + seconds * 0.8);
  g.gain.linearRampToValueAtTime(0, t + seconds * 1.35);
  for (const midi of notes)
    for (const off of [-5, 4]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = hertz(midi);
      o.detune.value = off;
      o.connect(gain(ctx, 0.5 / notes.length, pan(ctx, off / 9, tone)));
      o.start(t);
      o.stop(t + seconds * 1.35);
    }
}

type Mood = keyof typeof ROUNDS;
interface Figure {
  rhythm: number[];
  /** Steps through the scale from one note to the next. */
  steps: number[];
}
function compose(mood: Mood) {
  const figure = (): Figure => {
    const rhythm = pick(RHYTHMS);
    return { rhythm, steps: rhythm.map(() => pick([-2, -1, -1, 1, 1, 2])) };
  };
  // A small idea, an answer to it, and something else: heard again, they become a tune.
  const [idea, answer, other] = [figure(), figure(), figure()];
  const form = [idea, answer, idea, undefined, idea, answer, other, undefined];
  return {
    mood,
    chords: pick(ROUNDS[mood]),
    form,
    /** Seconds in a beat. */
    beat: 60 / (mood === 'night' ? between(54, 60) : mood === 'dusk' ? between(58, 64) : between(64, 71)),
    /** At night the tune lies higher and thinner, like a music box. */
    register: mood === 'night' ? 6 : mood === 'dusk' ? 3 : 4,
  };
}

/** Quiet piano pieces, made up on the spot, with long rests for the sea in between. */
export function createMusic(stage: Stage, out: AudioNode, first = FIRST) {
  const { ctx, hall } = stage;
  const wave = ctx.createPeriodicWave(
    new Float32Array(9),
    new Float32Array([0, 1, 0.42, 0.16, 0.11, 0.045, 0.03, 0.012, 0.01]),
  );
  const all = gain(ctx, 0, out, gain(ctx, 0.5, hall));
  let piece: ReturnType<typeof compose> | undefined,
    bar = 0,
    next = -1,
    step = 4;

  function play(t: number, { chords, form, beat, register, mood }: NonNullable<typeof piece>) {
    const last = bar >= BARS,
      chord = last ? (mood === 'night' ? Em : G) : chords[Math.floor(bar / 2) % chords.length];
    const swell = 0.85 + 0.15 * Math.sin((Math.PI * bar) / BARS);
    const loose = () => between(-0.012, 0.018);
    if (bar % 2 === 0) pad(stage, all, t, beat * BEATS * 2, chord.notes.slice(0, 3), 0.075);
    key(stage, wave, all, t + 0.02, chord.bass + (bar % 2 ? 12 : 0), 0.13 * swell);
    if (last) {
      chord.notes.forEach((n, i) => key(stage, wave, all, t + 0.05 + i * 0.13, n, 0.085));
      key(stage, wave, all, t + 0.75, 79, 0.07);
      return;
    }
    // Broken chords, a little different each time.
    [1, 2, 3].forEach((at, i) => {
      if (chance() < 0.16) return;
      const n = chord.notes[(i + (bar % 2)) % chord.notes.length];
      key(stage, wave, all, t + at * beat + loose(), n, between(0.045, 0.065) * swell);
    });
    // The first two bars belong to the chords alone.
    const figure = bar < 2 ? undefined : form[bar % form.length];
    if (!figure) return;
    // Set out from the note of the chord that lies closest.
    const tones = TUNE.map((n, i) => ({ i, fits: chord.notes.some((c) => (n - c) % 12 === 0) })).filter((n) => n.fits);
    step = tones.reduce((a, b) => (Math.abs(b.i - step - 0.1) < Math.abs(a.i - step - 0.1) ? b : a)).i;
    figure.rhythm.forEach((at, i) => {
      if (i) step = Math.max(0, Math.min(TUNE.length - 1, step + figure.steps[i]));
      key(stage, wave, all, t + at * beat + loose(), TUNE[step], between(0.1, 0.13) * swell * (i ? 0.88 : 1));
    });
    // Drift back to the middle of the register for this mood.
    step += Math.sign(register - step);
  }
  return {
    /** Three slow chords for the train that comes in. Whatever is playing makes way for them. */
    greet(t: number) {
      piece = undefined;
      const chords = [
        [48, 64, 67, 71, 74],
        [50, 62, 66, 69, 76],
        [43, 59, 62, 67, 69, 78],
      ];
      chords.forEach((notes, n) => {
        const at = t + n * 2.6;
        pad(stage, all, at, 3.2, notes.slice(1, 4), 0.06);
        // Rolled from the bottom up, as with one hand.
        notes.forEach((midi, i) => key(stage, wave, all, at + i * 0.11, midi, (i ? 0.085 : 0.12) - 0.006 * i));
      });
      next = t + chords.length * 2.6 + between(...QUIET);
    },
    /** `level` is how loud the music may be now, from 0 to 1. */
    tick(t: number, ahead: number, level: number, night: number, dusk: number) {
      all.gain.setTargetAtTime(level, t, 0.8);
      if (next < 0) next = t + first;
      // Turned off, or woken from a long sleep: start afresh later instead of rushing after the time lost.
      if (level <= 0 || next < t - 1) {
        piece = undefined;
        next = t + first;
        return;
      }
      if (next > t + ahead) return;
      if (!piece) {
        piece = compose(night > 0.6 ? 'night' : dusk > 0.45 ? 'dusk' : 'day');
        bar = 0;
        step = piece.register;
      }
      play(next, piece);
      next += piece.beat * BEATS;
      if (++bar > BARS) {
        piece = undefined;
        next += between(...QUIET);
      }
    },
  };
}
