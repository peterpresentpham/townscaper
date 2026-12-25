import type * as THREE from 'three';

/** A finger may slide this many pixels and still be a tap. A mouse holds still. */
const SLOP = { touch: 12, mouse: 6 };
/** Milliseconds a finger has to rest before it takes aim. */
const REST = 300;
/** A tap looks at the picture this far round its middle, in pixels: about the part of a finger that presses. */
const TIP = 9;
/** Looks taken round the middle, and how many of them the middle itself is worth. */
const ROUND = 8,
  MIDDLE = 3;
/** The magnifier: its width in pixels, how much larger it shows things, and how far above the finger it hangs. */
const WIDTH = 128,
  ZOOM = 1.6,
  ABOVE = 104;
/** Space left between the magnifier and the edge of the screen. */
const EDGE = 8;
/** Pixels a cell should measure on a touch screen when the game opens, about a centimetre. */
const CELL = 62;
/** The opening view comes closer by no more than this, or most of a wide town would lie outside it. */
const CLOSER = 0.74;

export type Spot = { clientX: number; clientY: number };
type Pressed = Spot & { pointerType: string };

export const slopOf = ({ pointerType }: Pressed) => (pointerType === 'touch' ? SLOP.touch : SLOP.mouse);

/** What most of a fingertip lies on, as nobody hits a single pixel. `key` says which finds are the same. */
export function underFinger<T>(at: Spot, find: (at: Spot) => T | null, key: (found: T) => string): T | null {
  const votes = new Map<string, { found: T; count: number }>();
  const look = (x: number, y: number, count: number) => {
    const found = find({ clientX: at.clientX + x, clientY: at.clientY + y });
    if (!found) return;
    const name = key(found),
      vote = votes.get(name);
    if (vote) vote.count += count;
    else votes.set(name, { found, count });
  };
  look(0, 0, MIDDLE);
  for (let n = 0; n < ROUND; n++) {
    const turn = (n / ROUND) * 2 * Math.PI;
    look(TIP * Math.cos(turn), TIP * Math.sin(turn), 1);
  }
  let best: { found: T; count: number } | undefined;
  // The middle came first, so it wins a draw.
  for (const vote of votes.values()) if (!best || vote.count > best.count) best = vote;
  return best?.found ?? null;
}

/** A short buzz, on phones that can. */
export function buzz(pattern: number | number[]) {
  navigator.vibrate?.(pattern);
}

/** The share of its distance at which the camera should open the game, so that cells are large enough to hit. */
export function openingShare(camera: THREE.PerspectiveCamera, distance: number, cell: number) {
  if (!matchMedia('(pointer: coarse)').matches) return 1;
  const pixels = (cell * innerHeight) / (2 * Math.tan((camera.fov * Math.PI) / 360) * distance);
  return Math.min(1, Math.max(CLOSER, pixels / CELL));
}

/**
 * Taking aim: a finger that rests shows what it would do, magnified and clear of the finger. It may then slide to
 * the right place. `begin` is called when aim is taken. Lifting the finger is up to the caller.
 */
export function createAim(canvas: HTMLCanvasElement, begin: (at: Spot) => void) {
  const lens = document.createElement('canvas'),
    pen = lens.getContext('2d')!;
  lens.id = 'lens';
  lens.hidden = true;
  lens.ariaHidden = 'true';
  lens.width = lens.height = Math.round(WIDTH * Math.min(2, devicePixelRatio));
  canvas.after(lens);
  let timer = 0,
    at: Spot | null = null,
    aiming = false;

  function place({ clientX: x, clientY: y }: Spot) {
    const half = WIDTH / 2,
      room = (v: number, size: number) => Math.min(size - half - EDGE, Math.max(half + EDGE, v));
    // Under the upper edge there is no room above the finger, so there it goes to the side.
    const above = y - ABOVE - half >= EDGE,
      side = x < innerWidth / 2 ? ABOVE : -ABOVE;
    const left = room(above ? x : x + side, innerWidth),
      top = room(above ? y - ABOVE : y, innerHeight);
    lens.style.transform = `translate(${left - half}px, ${top - half}px)`;
  }
  return {
    get aiming() {
      return aiming;
    },
    /** A finger has come down. */
    press(e: Pressed) {
      this.stop();
      if (e.pointerType !== 'touch') return;
      at = { clientX: e.clientX, clientY: e.clientY };
      timer = window.setTimeout(() => {
        if (!at) return;
        aiming = true;
        place(at);
        buzz(8);
        begin(at);
      }, REST);
    },
    move(e: Spot) {
      if (!at) return;
      at = { clientX: e.clientX, clientY: e.clientY };
      if (aiming) place(at);
    },
    /** The finger has lifted, or does something else now. */
    stop() {
      clearTimeout(timer);
      at = null;
      aiming = false;
      lens.hidden = true;
    },
    /**
     * Call right after a frame is drawn: the browser wipes the canvas soon after. `edges` are lines round the marked
     * room, x, y of both ends of each. The graphics card draws them too thin to be seen on a phone.
     */
    show(edges: number[]) {
      if (!aiming || !at) return;
      const scale = canvas.width / innerWidth,
        part = (WIDTH / ZOOM) * scale,
        size = lens.width;
      pen.fillStyle = '#81bcc3';
      pen.fillRect(0, 0, size, size);
      pen.drawImage(canvas, at.clientX * scale - part / 2, at.clientY * scale - part / 2, part, part, 0, 0, size, size);
      const zoom = size / (WIDTH / ZOOM),
        { clientX, clientY } = at;
      pen.beginPath();
      for (let n = 0; n < edges.length; n += 2) {
        const x = (edges[n] - clientX) * zoom + size / 2,
          y = (edges[n + 1] - clientY) * zoom + size / 2;
        if (n % 4) pen.lineTo(x, y);
        else pen.moveTo(x, y);
      }
      pen.lineCap = 'round';
      pen.lineWidth = size * 0.034;
      pen.strokeStyle = '#1b3a4dcc';
      pen.stroke();
      pen.lineWidth = size * 0.018;
      pen.strokeStyle = '#fffaf0';
      pen.stroke();
      pen.beginPath();
      pen.arc(size / 2, size / 2, size * 0.03, 0, 2 * Math.PI);
      pen.stroke();
      lens.hidden = false;
    },
  };
}
