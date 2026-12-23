import { gather, type Guest } from './crowd';

// Modelling the travellers takes half a second, so it is done on the side while the game opens.
addEventListener('message', ({ data }: MessageEvent<Guest[][]>) => {
  const made = gather(data);
  postMessage(made, { transfer: made.flat().flatMap((crowd) => Object.values(crowd).map((list) => list.buffer)) });
});
