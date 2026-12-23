import type { Crafts } from './crafts';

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
