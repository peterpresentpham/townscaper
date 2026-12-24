import { buildStage, gain, guard, type Stage } from './stage';
import { order } from './workshop';

const KEYS = { on: 'bay-sound', music: 'bay-music' };
function saved(key: string) {
  try {
    return localStorage.getItem(key) !== 'off';
  } catch {
    return true;
  }
}
/** What the player wants to hear. */
export const sound = { on: saved(KEYS.on), music: saved(KEYS.music) };

let ctx: AudioContext | undefined, speaker: GainNode, stage: Stage | undefined;

function open() {
  if (ctx) return ctx;
  ctx = new AudioContext();
  speaker = gain(ctx, sound.on ? 1 : 0, ctx.destination);
  return ctx;
}
/** Gets all ready while the page loads, or the first click would hold up the picture. It stays silent until then. */
export async function prepare() {
  if (!sound.on) return;
  const ctx = open(),
    made = await order('basics', ctx.sampleRate);
  stage ??= buildStage(ctx, guard(ctx, speaker), made);
  return ctx;
}

/** Browsers only allow sound after a click or a key. Call this from one. */
export function wake() {
  const ctx = open();
  stage ??= buildStage(ctx, guard(ctx, speaker));
  if (!document.hidden && ctx.state !== 'running') void ctx.resume();
  return stage;
}
/** The stage, once the browser lets it sound. */
export const awake = () => (ctx?.state === 'running' ? stage : undefined);

for (const sign of ['pointerup', 'click', 'touchend', 'keydown'])
  addEventListener(sign, () => sound.on && ctx?.state !== 'running' && wake(), { capture: true, passive: true });
// Nobody wants to look for the tab that is still singing.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void ctx?.suspend();
  else if (ctx) void ctx.resume();
});

export function choose(what: keyof typeof KEYS, value: boolean) {
  sound[what] = value;
  try {
    localStorage.setItem(KEYS[what], value ? 'on' : 'off');
  } catch {}
  if (what === 'on' && ctx) speaker.gain.setTargetAtTime(value ? 1 : 0, ctx.currentTime, 0.12);
}
/** The sound of the game as a track for a video, until `stop` is called. */
export function listen() {
  wake();
  const ear = ctx!.createMediaStreamDestination();
  speaker.connect(ear);
  return { track: ear.stream.getAudioTracks()[0], stop: () => speaker.disconnect(ear) };
}
