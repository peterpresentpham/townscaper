// Tiếng gảy dây ngắn theo thang ngũ cung, tổng hợp bằng WebAudio.
let ctx: AudioContext | undefined;
const SCALE = [0, 2, 5, 7, 9, 12, 14, 17];
export const sound = { on: true };
/** Everything that sounds goes through here, so a video can listen in. */
let speaker: GainNode | undefined;
/** Browsers only allow sound after a click or a key. Call this from one. */
function wake(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    speaker = ctx.createGain();
    speaker.connect(ctx.destination);
  }
  void ctx.resume();
  return ctx;
}
/** The sound of the game as a track for a video, until `stop` is called. */
export function listen() {
  const ear = wake().createMediaStreamDestination();
  speaker!.connect(ear);
  return { track: ear.stream.getAudioTracks()[0], stop: () => speaker!.disconnect(ear) };
}
export function pluck(step: number, soft = false): void {
  if (!sound.on) return;
  const ctx = wake();
  const t = ctx.currentTime,
    f = 293.7 * 2 ** (SCALE[Math.max(0, step) % SCALE.length] / 12);
  for (const [mul, vol, len] of [
    [1, 0.16, 0.7],
    [2.01, 0.06, 0.35],
    [3, 0.03, 0.18],
  ]) {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f * mul * 1.02, t);
    o.frequency.exponentialRampToValueAtTime(f * mul, t + 0.05);
    g.gain.setValueAtTime(vol * (soft ? 0.4 : 1), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(speaker!);
    o.start(t);
    o.stop(t + len);
  }
}

/** The two clicks of a camera shutter. */
export function shutter(): void {
  if (!sound.on) return;
  const ctx = wake();
  for (const [wait, pitch, loud] of [
    [0, 2600, 0.22],
    [0.075, 1700, 0.16],
  ]) {
    const start = ctx.currentTime + wait,
      source = noise(ctx, 0.05),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    filter.type = 'bandpass';
    filter.frequency.value = pitch;
    gain.gain.setValueAtTime(loud, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);
    source.connect(filter).connect(gain).connect(speaker!);
    source.start(start);
  }
}

// Tiếng mưa: nhiễu trắng lặp lại, lọc bớt tần số cao.
let rainGain: GainNode | undefined;
function noise(audio: AudioContext, seconds: number) {
  const buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
  const data = buffer.getChannelData(0);
  // eslint-disable-next-line no-restricted-properties -- noise for the ear only
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  return source;
}
/** Call often: the level follows the shower. Silent until the first click lets the page play sound. */
export function rainfall(level: number): void {
  if (!ctx || (!rainGain && level < 0.01)) return;
  if (!rainGain) {
    const source = noise(ctx, 3),
      filter = ctx.createBiquadFilter();
    source.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = 1500;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    source.connect(filter).connect(rainGain).connect(speaker!);
    source.start();
  }
  rainGain.gain.setTargetAtTime(sound.on ? level * 0.05 : 0, ctx.currentTime, 0.3);
}
export function thunder(): void {
  if (!ctx || !sound.on) return;
  // eslint-disable-next-line no-restricted-properties -- noise for the ear only
  const start = ctx.currentTime + 0.6 + Math.random() * 1.6,
    source = noise(ctx, 3),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(260, start);
  filter.frequency.exponentialRampToValueAtTime(60, start + 2.6);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.32, start + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.8);
  source.connect(filter).connect(gain).connect(speaker!);
  source.start(start);
}
