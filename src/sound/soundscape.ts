import * as THREE from 'three';
import type { Air } from '../environment/lighting';
import type { Sky, Weather } from '../environment/weather';
import type { Bird } from '../birds/bird';
import { createBells, type Towers } from './bells';
import { createGullVoices } from './flockVoices';
import { createMusic } from './music';
import { createQuay } from './quay';
import { createSea } from './sea';
import { createRain } from './rain';
import { strike } from './thunder';
import { createWind } from './wind';
import { awake, prepare, sound } from './speaker';
import { branch, chance, type Stage } from './stage';
import { gather } from './touch';
import { createTrain, type TrainHeard } from './train';

/** Seconds between two looks at the scene, and how far ahead single sounds are placed. */
const PULSE = 0.1,
  AHEAD = 0.18;
/** Seconds of the trip at which the piano greets the train: as it rolls in, a little before it stands. */
const GREETING = -8;
/** How loud each part is in the mix. */
export const MIX = {
  sea: 0.8,
  wind: 0.5,
  rain: 0.4,
  thunder: 0.38,
  gulls: 0.27,
  train: 0.8,
  bells: 0.6,
  quay: 0.7,
  music: 0.75,
};
/** The game looks through a long lens. Things sound as near as they look: like through a lens this wide, in degrees. */
const EAR = 60;
const { clamp, smoothstep, degToRad } = THREE.MathUtils;

/** How wild the sea sounds, from 0 to 1. `low` is 1 for an ear just above the water. */
export const roughness = ({ rain, storm }: Pick<Weather, 'rain' | 'storm'>, low: number) =>
  clamp(0.12 + 0.2 * low + 0.25 * rain + 0.5 * storm, 0, 1);
/** How hard the wind blows, from 0 to 1. */
export const windForce = ({ overcast, rain, storm, snow, mist }: Sky, low: number) =>
  clamp(0.12 + 0.12 * overcast + 0.18 * rain + 0.55 * storm + 0.3 * snow + 0.1 * (1 - low), 0, 1) * (1 - 0.45 * mist);

/** The train as `railway.ts` tells of it. */
export interface TrainScene extends Omit<TrainHeard, 'side' | 'near'> {
  at: THREE.Vector3;
}
export interface Scene {
  camera: THREE.PerspectiveCamera;
  /** Distance from the camera to what it looks at. */
  distance: number;
  air: Air;
  birds: Bird[];
  train: TrainScene | null;
  /** The hour of the game, and the towers that tell it. */
  hour: number;
  towers: Towers;
  boats: THREE.Vector3[];
}

const lensOf = ({ fov }: THREE.PerspectiveCamera) => Math.tan(degToRad(fov / 2)) / Math.tan(degToRad(EAR / 2));
const right = new THREE.Vector3(),
  way = new THREE.Vector3();
/** Where a place is heard: left or right, and how near, from 0 to 1. `reach` is where it is half as loud. */
function heardAt(camera: THREE.PerspectiveCamera, spot: THREE.Vector3, reach: number) {
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  way.subVectors(spot, camera.position);
  const far = way.length() * lensOf(camera);
  return { side: clamp(way.dot(right) / Math.max(1, far), -1, 1), near: 1 / (1 + (far / reach) ** 1.5) };
}

/** All parts on one stage. Apart from the page, so that tests can play it faster than real time. */
export function buildSoundscape(stage: Stage) {
  const part = (name: keyof typeof MIX) => branch(stage, MIX[name]).stage;
  const play = <T>(name: keyof typeof MIX, create: (stage: Stage, out: AudioNode) => T) => {
    const own = part(name);
    return create(own, own.out);
  };
  const sea = play('sea', createSea),
    wind = play('wind', createWind),
    rain = play('rain', createRain),
    gulls = play('gulls', createGullVoices),
    train = play('train', createTrain),
    bells = play('bells', createBells),
    quay = play('quay', createQuay),
    music = play('music', createMusic),
    storm = part('thunder');
  let lastTrip: number | undefined;
  return {
    tick(t: number, { camera, distance, air, birds, train: seen, hour, towers, boats }: Scene, playing = sound.music) {
      const { weather, day } = air,
        lens = lensOf(camera);
      const hear = (spot: THREE.Vector3, reach: number) => heardAt(camera, spot, reach);
      const low = 1 - smoothstep(camera.position.y, 1, 30),
        close = clamp(1.25 - (distance * lens) / 22, 0, 1) * (0.45 + 0.55 * low);
      sea.tick(t, AHEAD, roughness(weather, low), close);
      const force = windForce(weather, low);
      wind.tick(t, force);
      rain.tick(t, weather.rain);
      gulls.tick(t, AHEAD, birds, hear, Math.max(day.night, 0.85 * weather.storm, 0.5 * weather.rain));
      train.tick(t, AHEAD, seen && { ...seen, ...hear(seen.at, 16) });
      bells.tick(t, AHEAD, hour, towers, hear);
      quay.tick(t, AHEAD, boats, hear, day.night * (1 - 0.6 * weather.storm), force, close);
      const trip = seen?.trip;
      if (playing && trip !== undefined && lastTrip !== undefined && lastTrip < GREETING && trip >= GREETING)
        music.greet(t + AHEAD);
      lastTrip = trip;
      // Rain and thunder take the stage. The piano steps back.
      music.tick(t, AHEAD, playing ? 1 - 0.35 * weather.rain - 0.35 * weather.storm : 0, day.night, day.dusk);
    },
    strike: (t: number, far: number) => strike(storm, storm.out, t, far),
  };
}

/** Plays the scene for as long as the page is open. `read` tells what it looks like now. */
export function createSoundscape(read: () => Scene) {
  void prepare().then((ctx) => ctx && gather(ctx));
  let playing: { stage: Stage; scape: ReturnType<typeof buildSoundscape> } | undefined;
  // Its own clock: with motion off the picture stands still, but the sea is still heard.
  setInterval(() => {
    const stage = awake();
    if (!stage || !sound.on) return;
    playing ??= { stage, scape: buildSoundscape(stage) };
    playing.scape.tick(stage.ctx.currentTime, read());
  }, PULSE * 1000);
  return {
    /** Where the player hears what they build. */
    hear: (camera: THREE.PerspectiveCamera, spot: THREE.Vector3) => heardAt(camera, spot, 24),
    /** Call when lightning flashes. `far` 0 is right overhead, 1 is at its furthest. */
    thunder(far = chance()) {
      if (playing && sound.on && awake()) playing.scape.strike(playing.stage.ctx.currentTime, far);
    },
  };
}
