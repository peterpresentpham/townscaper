/** The slowest rhythm that still looks smooth, in milliseconds from one picture to the next. */
const SLOWEST = 18;
/** Ticks of the screen are judged in groups of this many. */
const GROUP = 90;
/** More late pictures than this share of them are seen as stutter. */
const LATE = 0.06;
/** Groups in a row that were ready with time to spare before a faster rhythm is tried. */
const READY = 4;
/** After a try that failed, wait this many times longer for the next one, up to `PATIENCE` groups. */
const BACKOFF = 4,
  PATIENCE = 256;

/**
 * Decides on which ticks of the screen a picture is drawn. A screen of 120 Hz ticks every 8 ms. When a picture
 * takes 12, some would stay for one tick and others for two, and the eye sees that as stutter. It is smoother to
 * draw on every second tick, always. On a screen of 60 Hz every tick is used.
 */
export function createPace() {
  let every = 1,
    tick = 0,
    last = 0,
    screen = 0,
    seen = 0,
    late = 0,
    tight = 0,
    calm = 0,
    needed = READY;
  /** The shortest gaps between ticks tell how fast the screen is, even while pictures are late. */
  let gaps: number[] = [];
  const restart = () => {
    seen = late = tight = 0;
    gaps = [];
  };
  function judge() {
    gaps.sort((a, b) => a - b);
    const short = gaps[Math.floor(GROUP * 0.1)];
    // Moved to another screen, or the browser saves power.
    if (!screen || short < screen * 0.8 || gaps[0] > screen * 1.4) screen = short;
    const slowest = Math.max(1, Math.floor(SLOWEST / screen)),
      share = late / seen;
    if (share > LATE) {
      calm = 0;
      if (every < slowest) {
        every++;
        // The faster rhythm has just failed. Do not try it again too soon.
        needed = Math.min(PATIENCE, needed * BACKOFF);
      }
    } else calm = tight / seen > LATE / every ? 0 : calm + 1;
    if (every > slowest) every = slowest;
    restart();
  }
  return {
    get every() {
      return every;
    },
    /**
     * Call on every tick. True when it is time for a picture. `spare` says that the last one was done early.
     * `least` is the time there should at least be from one picture to the next, see ease.ts.
     */
    due(now: number, spare: () => boolean, least = 0) {
      const gap = now - last;
      last = now;
      const wanted = screen ? Math.round(least / screen) : 0;
      if (wanted > every) {
        // Fewer pictures than the card could do tell nothing about how many it can.
        tick = (tick + 1) % wanted;
        return tick === 0;
      }
      // Back from another tab, or something else held up the page for a moment.
      if (gap > 250) restart();
      else {
        gaps.push(gap);
        seen++;
        if (screen && gap > screen * 1.5) late++;
        if (every > 1 && tick === 1 && !spare()) tight++;
        if (seen >= GROUP) judge();
      }
      if (every > 1 && calm >= needed) {
        every--;
        calm = 0;
      }
      tick = (tick + 1) % every;
      return tick === 0;
    },
  };
}

/** Tells whether the graphics card has finished what it was last given, without waiting for it. */
export function createFence(gl: WebGL2RenderingContext) {
  let sync: WebGLSync | null = null;
  return {
    set() {
      if (sync) gl.deleteSync(sync);
      sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    },
    done: () => !sync || gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED,
  };
}
