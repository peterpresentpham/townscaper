import * as THREE from 'three';
import type { Sunlight } from '../render/sunShafts';
import { coating } from '../render/surfaces';
import type { Daylight } from './daylight';
import type { Weather } from './weather';

/** Values shared by the sky, the sea and the fog, so all three meet in the same colour. */
export interface Air {
  day: Daylight;
  weather: Weather;
  /** Colour of cloud and mist, in linear light. */
  haze: THREE.Color;
  /** Distances where mist starts and becomes solid. */
  fog: { near: number; far: number };
  /** How much the weather darkens the day, from 0 to 1. People then switch their lamps on. */
  gloom: number;
}

const HAZE = {
  day: new THREE.Color(0.47, 0.57, 0.62),
  dusk: new THREE.Color(0.56, 0.37, 0.33),
  night: new THREE.Color(0.02, 0.033, 0.06),
};
const GREY = new THREE.Color('#c6d0da'),
  GROUND_GREY = new THREE.Color('#a9adb6'),
  FLASH = new THREE.Color(0.75, 0.85, 1.1),
  AURORA = new THREE.Color(0.16, 0.62, 0.42);

type Parts = {
  sun: THREE.DirectionalLight;
  sky: THREE.HemisphereLight;
  lamps: THREE.PointLight[];
  mats: { solid: THREE.Material; glow: THREE.MeshBasicMaterial };
  fog: THREE.Fog;
  background: THREE.Color;
};

/** Share of homes with a light on, by the hour: supper, late evening, deep night, the early risers. */
const AWAKE = [
  [0, 0.26],
  [2, 0.14],
  [4.5, 0.14],
  [6, 0.4],
  [8, 0.45],
  [16, 0.45],
  [19.5, 0.74],
  [22, 0.62],
  [24, 0.26],
];
function awakeAt(hour: number) {
  const n = Math.max(
    1,
    AWAKE.findIndex(([h]) => h >= hour),
  );
  const [a, b] = [AWAKE[n - 1], AWAKE[n]];
  return a[1] + ((hour - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
}

/** The share of sunlight or moonlight that still comes straight through, and casts shadows. */
export function directLight({ overcast, mist }: Weather) {
  return (1 - 0.86 * overcast) * (1 - 0.65 * THREE.MathUtils.smoothstep(mist, 0.3, 1));
}

/** Turns the time of day and the weather into light on the town. */
export function createLighting({ sun, sky, lamps, mats, fog, background }: Parts, air: Air) {
  const dark = new THREE.Color();
  return (ultra: boolean, clear: { near: number; far: number }, distance: number, hour: number) => {
    const { night, dusk, strength } = air.day;
    const { overcast, storm, mist, wet, frost, flash, aurora } = air.weather,
      // A shower in sunshine darkens nothing.
      rain = air.weather.rain * Math.min(1, overcast / 0.6);
    const blend = (c: THREE.Color, day: string, low: string, late: string) =>
      c.set(day).lerp(dark.set(low), dusk).lerp(dark.set(late), night);
    const level = (day: number, low: number, late: number) => {
      const lit = day + (low - day) * dusk;
      return lit + (late - lit) * night;
    };
    // Thick fog, not the thin mist that comes with rain and snow.
    const thick = THREE.MathUtils.smoothstep(mist, 0.3, 1);
    // Heavy cloud or fog by day: people switch their lamps on.
    const gloom = (air.gloom = (1 - night) * Math.min(1, 0.6 * rain + 0.5 * storm + 0.5 * thick));

    air.haze.copy(HAZE.day).lerp(HAZE.dusk, dusk).lerp(HAZE.night, night);
    air.haze.multiplyScalar(1 - 0.3 * rain - 0.25 * storm).lerp(FLASH, 0.35 * flash);

    blend(sun.color, '#fff1d9', '#ffba79', '#8ea8e0').lerp(GREY, 0.5 * overcast * (1 - night));
    sun.intensity = level(ultra ? 3.95 : 3.4, ultra ? 3.95 : 3.4, 1.5) * strength * directLight(air.weather);
    const cloudy = overcast * (1 - night);
    blend(sky.color, '#cae4ff', '#c5b2ed', '#5a6da8').lerp(GREY, 0.6 * cloudy);
    blend(sky.groundColor, '#ccc4dc', '#ed997b', '#3a2a2a').lerp(GROUND_GREY, 0.7 * cloudy);
    const ambient = ultra ? 1.57 : 1.74;
    sky.intensity =
      level(ambient, ambient, 2) * (1 + cloudy * (0.62 - 0.3 * rain - 0.2 * storm) + 0.3 * thick * (1 - night)) +
      2.6 * flash;

    // Northern lights shine down on the town, faint and green.
    sky.color.lerp(AURORA, 0.38 * aurora * night * (1 - overcast));

    const full = ultra ? 3.4 : 1.7;
    mats.solid.userData.lamplight.value = Math.max(level(0, 1.35, full), gloom);
    mats.solid.userData.awake.value = awakeAt(hour);
    mats.glow.color.setScalar(Math.max(level(0.24, 1.75, full), 1.5 * gloom));
    for (const lamp of lamps) lamp.intensity = Math.max(level(0, 2, 5), 1.8 * gloom);

    coating.wet.value = wet;
    coating.frost.value = frost;
    coating.rain.value = air.weather.rain;

    background.set('#bde6ed').lerp(dark.set('#1d2a44'), night);
    fog.color.copy(background).lerp(air.haze, Math.min(1, mist * 4));
    // Mist is measured from what the player looks at, so it feels the same at every zoom.
    fog.near = clear.near * Math.pow((0.6 * distance) / clear.near, mist);
    fog.far = clear.far * Math.pow((1.5 * distance + 30) / clear.far, mist);
    air.fog = fog;
  };
}

/** What is left of the sun for shafts of light: none at night, in cloud or in mist. */
export function sunlight({ day, weather }: Air): Sunlight {
  const power = (1 - day.night) * (1 - weather.overcast) * (1 - weather.mist);
  return { direction: day.sun, power, dusk: day.dusk };
}
