import { fileName, type Keepsake } from './keepsake';
import { words } from './language';
import { createReel } from './reel';
import { listen } from '../sound/speaker';

/** Longest side of the video in pixels, and how much data it may use for each pixel of each frame. */
const LONG_SIDE = 1920,
  RATE = 60,
  BITS = 0.055;
/** A video stops by itself after this many seconds: until it is saved, all of it is kept in memory. */
const LONGEST = 120;
/** MP4 plays everywhere, so it goes first. Browsers that cannot write it make WebM. */
const KINDS = [
  'video/mp4;codecs=avc1.640033,mp4a.40.2',
  'video/mp4;codecs=avc1.640033,opus',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm',
];

/** Records what the game shows, with its sound but without buttons or cursor. */
export function createRecorder(canvas: HTMLCanvasElement, keepsake: Keepsake, toast: (text: string) => void) {
  const el = (id: string) => document.getElementById(id)!;
  const buttons = [el('record'), el('recordHere')],
    stopper = el('recordStop'),
    clock = el('recordTime');
  const kind = 'MediaRecorder' in window ? KINDS.find((k) => MediaRecorder.isTypeSupported(k)) : undefined;
  let reel: ReturnType<typeof createReel>;
  let recorder: MediaRecorder | undefined,
    seconds = 0,
    last = 0;

  function tell() {
    const whole = Math.floor(seconds);
    const text = `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
    if (clock.textContent !== text) clock.textContent = text;
  }
  function start() {
    reel ??= createReel(canvas);
    if (!reel) throw new Error('No canvas to record from');
    const { free } = reel,
      { width, height } = reel.resize(LONG_SIDE);
    const stream = reel.canvas.captureStream(RATE),
      ear = listen();
    stream.addTrack(ear.track);
    const parts: Blob[] = [];
    let broken = false;
    const film = new MediaRecorder(stream, {
      mimeType: kind,
      videoBitsPerSecond: Math.round(width * height * RATE * BITS),
    });
    film.ondataavailable = ({ data }) => {
      if (data.size) parts.push(data);
    };
    film.onerror = () => {
      broken = true;
    };
    film.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      ear.stop();
      free();
      if (recorder === film) recorder = undefined;
      showState();
      const type = film.mimeType.split(';')[0];
      if (broken || !parts.length) toast(words().toast.noVideo);
      else keepsake.show(new File(parts, fileName(type.endsWith('mp4') ? 'mp4' : 'webm'), { type }));
    };
    seconds = 0;
    last = performance.now();
    film.start(1000);
    recorder = film;
    showState();
  }
  function stop() {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }
  function toggle() {
    if (recorder) return stop();
    try {
      start();
    } catch {
      recorder = undefined;
      showState();
      toast(words().toast.noVideo);
    }
  }
  function showState() {
    for (const button of buttons) button.ariaPressed = String(!!recorder);
    stopper.hidden = !recorder;
    document.body.classList.toggle('filming', !!recorder);
    tell();
  }
  for (const button of buttons) {
    button.hidden = !kind;
    button.onclick = toggle;
  }
  stopper.onclick = stop;
  if (kind)
    addEventListener('keydown', (e) => {
      if (e.code === 'KeyV' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggle();
    });
  // A hidden tab draws nothing. Leave that time out instead of filming a frozen picture.
  document.addEventListener('visibilitychange', () => {
    if (recorder?.state === 'recording' && document.hidden) recorder.pause();
    else if (recorder?.state === 'paused' && !document.hidden) {
      last = performance.now();
      recorder.resume();
    }
  });
  return {
    get running() {
      return !!recorder;
    },
    /** Call right after a frame is drawn: the browser wipes the canvas soon after. */
    frame() {
      if (recorder?.state !== 'recording') return;
      const now = performance.now();
      // Fast screens draw more often than the video needs.
      if (now - last < 900 / RATE) return;
      reel?.copy();
      seconds += (now - last) / 1000;
      last = now;
      tell();
      if (seconds >= LONGEST) stop();
    },
  };
}
