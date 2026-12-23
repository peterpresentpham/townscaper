import { crafts } from './crafts';
import type { Samples } from './stage';
import type { Name } from './workshop';

interface Order {
  id: number;
  name: Name;
  wish: never[];
}
addEventListener('message', ({ data: { id, name, wish } }: MessageEvent<Order>) => {
  const made = (crafts[name] as (...wish: never[]) => Samples | Record<string, Samples>)(...wish);
  // Handed over instead of copied.
  const lists = Object.values(made).flat() as Samples;
  postMessage({ id, made }, { transfer: lists.map((list) => list.buffer) });
});
