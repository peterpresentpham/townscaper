import type { Crafts } from './crafts';
import { chance, toBuffer, type Samples } from './stage';

export type Name = keyof Crafts;
type Wish<N extends Name> = Parameters<Crafts[N]>;
type Made<N extends Name> = ReturnType<Crafts[N]>;

let worker: Worker | undefined,
  orders = 0;
const waiting = new Map<number, (made: never) => void>();

/** Has a sound made on another thread, so that the picture never waits for it. */
export function order<N extends Name>(name: N, ...wish: Wish<N>) {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { id, made } }) => {
      waiting.get(id)?.(made as never);
      waiting.delete(id);
    };
  }
  const id = orders++;
  worker.postMessage({ id, name, wish });
  return new Promise<Made<N>>((done) => waiting.set(id, done));
}

/** Crafts that take the sample rate and give one finished sound. */
type Single = { [N in Name]: Crafts[N] extends (rate: number, ...rest: never[]) => Samples ? N : never }[Name];
type Rest<N extends Single> = Wish<N> extends [number, ...infer R] ? R : never;
const kept = new WeakMap<BaseAudioContext, Map<string, Promise<AudioBuffer>>>();
/** One of a few versions of a sound. Each is made once and then kept, as making it takes a moment. */
export function keep<N extends Single>(ctx: BaseAudioContext, takes: number, name: N, ...rest: Rest<N>) {
  let all = kept.get(ctx);
  if (!all) kept.set(ctx, (all = new Map()));
  const key = [name, ...rest, Math.floor(chance() * takes)].join();
  let buffer = all.get(key);
  if (!buffer) {
    const wish = [ctx.sampleRate, ...rest] as unknown as Wish<N>;
    all.set(key, (buffer = order(name, ...wish).then((made) => toBuffer(ctx, made as Samples))));
  }
  return buffer;
}
