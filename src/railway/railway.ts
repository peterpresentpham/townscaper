import * as THREE from 'three';
import type { Air } from '../environment/lighting';
import { Kit, type Materials } from '../render/kit';
import type { Surroundings } from '../render/surfaces';
import { ALIGHTING, createAlighting } from './alighting';
import { buildCarriage } from './carriage';
import { CAR } from './style';
import { ghostPaint } from './ghost';
import { buildPoles, buildWires, markAlong, RAIL_TOP } from './line';
import { railwayGlass, railwayPaint, smooth } from './paint';
import { seats, shadows, summon } from './passengers';
import { passing } from './passing';
import { createSpray } from './spray';
import { buildStation } from './station';
import { createTimetable, placeAt, speedAt, stirAt, SPEED } from './timetable';
import { placeOn, spotAt } from './track';

/** Milliseconds in which the travellers gather, once they have been modelled. */
const GATHER = 1200;
const CARS = 3,
  /** From the middle of one carriage to the middle of the next. */
  PITCH = CAR.length + 0.55,
  HALF = ((CARS - 1) * PITCH + CAR.length) / 2;

/**
 * A train that crosses the open sea behind the town twice a day. The line is only there while it
 * passes: poles and wires come out of nothing before it and vanish after it.
 */
export function createRailway(scene: THREE.Scene, town: Materials, around: Surroundings) {
  const lasting = { solid: railwayPaint(around, town.solid), glow: town.glow, water: railwayGlass(around, town.solid) },
    fleeting = { ...town, solid: railwayPaint(around, town.solid, 'line') };
  const build = (k: Kit, mats: Materials) => {
    const group = k.build(mats);
    // The shadow map only covers the town.
    for (const m of group.children) m.castShadow = m.receiveShadow = false;
    smooth(group);
    scene.add(group);
    return group;
  };
  const poles = build(buildPoles(), fleeting),
    wires = build(buildWires(), fleeting),
    station = build(buildStation(), { ...town, solid: railwayPaint(around, town.solid, 'station') });
  for (const group of [poles, wires]) markAlong(group);
  const spray = createSpray(around),
    ghost = ghostPaint(around, town.solid),
    alighting = createAlighting(scene, around, town.solid);
  let boarded = 0;
  const cars = Array.from({ length: CARS }, (_, n) => {
    const k = new Kit(330 + n);
    buildCarriage(k, n === 0 ? 1 : n === CARS - 1 ? -1 : 0);
    const car = build(k, lasting);
    // Only the panes are left to draw after the travellers.
    for (const mesh of car.children as THREE.Mesh[]) if (mesh.material === lasting.water) mesh.renderOrder = 3;
    spray.dress(car, n === 0);
    return car;
  });
  void summon([...cars.map((_, n) => seats(350 + n)), ...ALIGHTING]).then((pairs) => {
    cars.forEach((car, n) => {
      const guests = shadows(pairs[n], ghost);
      guests.position.y = RAIL_TOP;
      car.add(guests);
    });
    alighting.board(pairs.slice(CARS));
    boarded = performance.now();
  });
  const timetable = createTimetable();
  return {
    timetable,
    /** False while the sea takes its mirror image: hides what it does not show. */
    show(on: boolean) {
      wires.visible = on && timetable.trip !== null;
      ghost.mirror(!on);
      alighting.mirror(!on);
    },
    /** What there is to hear of the train, or null while the line is empty. */
    get heard() {
      const { trip } = timetable;
      if (trip === null) return null;
      const place = placeAt(trip),
        { x, z } = spotAt(place);
      return {
        trip,
        place,
        speed: speedAt(trip),
        cars: cars.map((_, n) => ((CARS - 1) / 2 - n) * PITCH),
        at: new THREE.Vector3(x, 1, z),
      };
    },
    /** True while a train is on the line. */
    get running() {
      return timetable.trip !== null;
    },
    update(passed: number, hour: number | null, seconds: number, { day, weather }: Air) {
      timetable.update(passed, hour);
      const { trip } = timetable;
      for (const group of [poles, wires, station, ...cars]) group.visible = trip !== null;
      if (trip === null) {
        passing.train.value.setW(0);
        return alighting.update(null, seconds);
      }
      const place = placeAt(trip);
      cars.forEach((car, n) => placeOn(car, place + ((CARS - 1) / 2 - n) * PITCH, CAR.bogies));
      passing.train.value.set(place + HALF, place - HALF, stirAt(trip), 1);
      alighting.update(trip, seconds);
      ghost.seconds.value = seconds;
      ghost.there.value = boarded ? Math.min(1, (performance.now() - boarded) / GATHER) : 0;
      spray.update(seconds, speedAt(trip) / SPEED, day.night, day.dusk, weather.overcast);
    },
  };
}
