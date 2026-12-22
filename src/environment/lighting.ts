import * as THREE from 'three';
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
}

const HAZE = {
  day: new THREE.Color(0.47, 0.57, 0.62),
  dusk: new THREE.Color(0.56, 0.37, 0.33),
  night: new THREE.Color(0.02, 0.033, 0.06),
};
const GREY = new THREE.Color('#c6d0da'),
  GROUND_GREY = new THREE.Color('#a9adb6'),
  FLASH = new THREE.Color(0.75, 0.85, 1.1);

type Parts = {
  sun: THREE.DirectionalLight;
  sky: THREE.HemisphereLight;
  lamps: THREE.PointLight[];
  mats: { solid: THREE.Material; glow: THREE.MeshBasicMaterial };
  fog: THREE.Fog;
  background: THREE.Color;
};

/** Turns the time of day and the weather into light on the town. */
export function createLighting({ sun, sky, lamps, mats, fog, background }: Parts, air: Air) {
  const dark = new THREE.Color();
  return (ultra: boolean, clear: { near: number; far: number }, distance: number) => {
    const { night, dusk, strength } = air.day;
    const { overcast, rain, storm, mist, wet, frost, flash } = air.weather;
    const blend = (c: THREE.Color, day: string, low: string, late: string) =>
      c.set(day).lerp(dark.set(low), dusk).lerp(dark.set(late), night);
    const level = (day: number, low: number, late: number) => {
      const lit = day + (low - day) * dusk;
      return lit + (late - lit) * night;
    };
    // Heavy cloud by day: people switch their lamps on.
    const gloom = (1 - night) * Math.min(1, 0.6 * rain + 0.5 * storm);

    air.haze.copy(HAZE.day).lerp(HAZE.dusk, dusk).lerp(HAZE.night, night);
    air.haze.multiplyScalar(1 - 0.3 * rain - 0.25 * storm).lerp(FLASH, 0.35 * flash);

    blend(sun.color, '#fff1d9', '#ffba79', '#8ea8e0').lerp(GREY, 0.5 * overcast * (1 - night));
    sun.intensity = level(ultra ? 3.95 : 3.4, ultra ? 3.95 : 3.4, 1.5) * strength * (1 - 0.86 * overcast);
    const cloudy = overcast * (1 - night);
    blend(sky.color, '#cae4ff', '#c5b2ed', '#5a6da8').lerp(GREY, 0.6 * cloudy);
    blend(sky.groundColor, '#ccc4dc', '#ed997b', '#3a2a2a').lerp(GROUND_GREY, 0.7 * cloudy);
    const ambient = ultra ? 1.57 : 1.74;
    sky.intensity = level(ambient, ambient, 2) * (1 + cloudy * (0.62 - 0.3 * rain - 0.2 * storm)) + 2.6 * flash;

    const full = ultra ? 3.4 : 1.7;
    mats.solid.userData.lamplight.value = Math.max(level(0, 1.35, full), gloom);
    mats.glow.color.setScalar(Math.max(level(0.24, 1.75, full), 1.5 * gloom));
    for (const lamp of lamps) lamp.intensity = Math.max(level(0, 2, 5), 1.8 * gloom);

    coating.wet.value = wet;
    coating.frost.value = frost;

    background.set('#bde6ed').lerp(dark.set('#1d2a44'), night);
    fog.color.copy(background).lerp(air.haze, Math.min(1, mist * 4));
    // Mist is measured from what the player looks at, so it feels the same at every zoom.
    fog.near = clear.near * Math.pow((0.6 * distance) / clear.near, mist);
    fog.far = clear.far * Math.pow((1.5 * distance + 30) / clear.far, mist);
    air.fog = fog;
  };
}
