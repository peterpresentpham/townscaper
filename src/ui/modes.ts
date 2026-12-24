import type { Ride } from '../railway/ride';
import { addLayer } from './layers';

/** Building is what the game is about. Out of it one can walk about freely, or sit in the train. */
export type Mode = 'build' | 'walk' | 'ride';
interface Walk {
  readonly free: boolean;
  setFree: (free: boolean) => void;
}

/** One place that knows what the player is doing, and how to get back from it. */
export function createModes(walk: Walk, ride: Ride) {
  const body = document.body.classList;
  const modes = {
    get now(): Mode {
      return ride.on ? 'ride' : walk.free ? 'walk' : 'build';
    },
    /** True while the player walks or rides, and cannot build. */
    get away() {
      return ride.on || walk.free;
    },
    toggleWalk() {
      if (!ride.on) walk.setFree(!walk.free);
    },
    /** With the interface out of the way, for looking and for pictures. Goes along with every mode. */
    togglePhoto: () => body.toggle('photo'),
  };
  addLayer('photo', { open: () => body.contains('photo'), close: modes.togglePhoto });
  addLayer('ride', { open: () => ride.on, close: ride.getOff });
  addLayer('walk', { open: () => walk.free, close: () => walk.setFree(false) });
  return modes;
}
export type Modes = ReturnType<typeof createModes>;
