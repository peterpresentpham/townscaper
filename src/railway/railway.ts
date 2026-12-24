import * as THREE from 'three';
import type { Air } from '../environment/lighting';
import { waterline } from '../environment/sea';
import { Kit, type Materials } from '../render/kit';
import type { Surroundings } from '../render/surfaces';
import { ALIGHTING, createAlighting } from './alighting';
import { buildCarriage } from './carriage';
import { CAR, DOOR } from './style';
import { ghostPaint } from './ghost';
import { createHeadlamp } from './headlamp';
import { buildPoles, buildWires, markAlong, RAIL_TOP } from './line';
import { createMelting, railwayGlass, railwayPaint, smooth } from './paint';
import { seats, shadows, summon } from './passengers';
import { passing } from './passing';
import { createSpray } from './spray';
import { buildStation } from './station';
import { calmAt, createTimetable, doorsAt, lullAt, placeAt, speedAt, stirAt, SPEED, WAIT } from './timetable';
import { placeOn, spotAt, STATION_X, TRACK_Z } from './track';

/** How far a running carriage rolls and pitches, in radians, and how far it bobs. */
const SWAY = { roll: 0.0085, pitch: 0.0016, bob: 0.011 };
/** Numbers from which the travellers of each carriage are drawn: this for the first, one more for the next. */
export const GUESTS = 350;
/** Milliseconds in which the travellers gather, once they have been modelled. */
const GATHER = 1200;
const CARS = 3,
  /** From the middle of one carriage to the middle of the next. */
  PITCH = CAR.length + 0.55,
  HALF = ((CARS - 1) * PITCH + CAR.length) / 2;
/** Room round the middle of a carriage for the carriage, its bow wave and the headlamp glass. */
const AROUND = new THREE.Vector3(PITCH / 2 + 3, 6, 6);
/** Seconds after the stop for which somebody may still walk on the platform. */
const LINGERS = 20;

/**
 * A train that crosses the open sea behind the town every few days. The line is only there while it
 * passes: poles and wires come out of nothing before it and vanish after it.
 */
export function createRailway(scene: THREE.Scene, town: Materials, around: Surroundings, day = 0) {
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
    alighting = createAlighting(scene, around, { ...town, solid: railwayPaint(around, town.solid, 'station') });
  const meltingOf = createMelting(around, town.solid),
    melt: (() => void)[] = [];
  /** The doors that open at the platform, with the way each one slides. */
  const doors: { mesh: THREE.Object3D; way: number }[] = [];
  let boarded = 0;
  const cars = Array.from({ length: CARS }, (_, n) => {
    const k = new Kit(330 + n);
    // Only the middle one stands wholly at the platform.
    const leaves = n === 1 ? { [-1]: new Kit(340), 1: new Kit(341) } : undefined;
    buildCarriage(k, n === 0 ? 1 : n === CARS - 1 ? -1 : 0, leaves);
    const car = build(k, lasting);
    if (leaves)
      for (const way of [-1, 1] as const) {
        const leaf = build(leaves[way], lasting),
          parts = [...leaf.children];
        scene.remove(leaf);
        car.add(...parts);
        doors.push(...parts.map((mesh) => ({ mesh, way })));
      }
    // Only the panes are left to draw after the travellers.
    for (const mesh of car.children as THREE.Mesh[]) if (mesh.material === lasting.water) mesh.renderOrder = 3;
    spray.dress(car, n === 0);
    melt.push(meltingOf(car, lasting.solid, PITCH));
    return car;
  });
  void summon([...cars.map((_, n) => seats(GUESTS + n)), ...ALIGHTING]).then((pairs) => {
    cars.forEach((car, n) => {
      const guests = shadows(pairs[n], ghost);
      guests.position.y = RAIL_TOP;
      car.add(guests);
    });
    alighting.board(pairs.slice(CARS));
    boarded = performance.now();
  });
  const headlamp = createHeadlamp(cars[0]),
    sightline = new THREE.Raycaster(),
    hull = new THREE.Box3(
      new THREE.Vector3(-PITCH / 2, RAIL_TOP, -CAR.width / 2),
      new THREE.Vector3(PITCH / 2, RAIL_TOP + 3.4, CAR.width / 2),
    ),
    toCar = new THREE.Matrix4();
  const room = new THREE.Box3(),
    platform = new THREE.Vector3(STATION_X, waterline, TRACK_Z);
  const timetable = createTimetable(day);
  return {
    timetable,
    cars,
    /** Whether this line of sight meets the train. */
    meets(ray: THREE.Ray) {
      if (timetable.trip === null) return false;
      return cars.some((car) => {
        sightline.ray.copy(ray).applyMatrix4(toCar.copy(car.matrixWorld).invert());
        return sightline.ray.intersectsBox(hull);
      });
    },
    /** The room that moving parts take up now: the train, its spray and the people beside it. */
    get bounds() {
      if (timetable.trip === null) return null;
      room.makeEmpty();
      for (const car of cars) room.expandByPoint(car.position);
      room.min.y = waterline;
      room.max.y = waterline;
      if (timetable.trip > -WAIT && timetable.trip < LINGERS) room.expandByPoint(platform);
      room.expandByVector(AROUND);
      room.min.y = waterline - 0.5;
      return room;
    },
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
        passing.trainMood.value.set(0, 0);
        return alighting.update(null, seconds, 0);
      }
      const place = placeAt(trip),
        pace = speedAt(trip) / SPEED,
        lamps = Math.min(1, (town.solid.userData.lamplight as { value: number }).value / 2);
      cars.forEach((car, n) => {
        placeOn(car, place + ((CARS - 1) / 2 - n) * PITCH, CAR.bogies);
        // Each one follows the bumps of the line a moment after the one before.
        const t = seconds - n * 0.9;
        car.rotation.order = 'YXZ';
        car.rotation.x = SWAY.roll * pace * (Math.sin(t * 2.1) + 0.45 * Math.sin(t * 5.3 + 1));
        car.rotation.z = SWAY.pitch * pace * Math.sin(t * 3.4 + 2);
        car.position.y = SWAY.bob * pace * Math.sin(t * 4.7);
        melt[n]();
      });
      const open = doorsAt(trip);
      for (const { mesh, way } of doors) mesh.position.x = way * DOOR.slides * open;
      passing.train.value.set(place + HALF, place - HALF, stirAt(trip) * calmAt(trip), 1);
      passing.trainMood.value.set(lamps, lullAt(trip));
      headlamp.update(seconds, lamps, weather.mist, weather.rain);
      alighting.update(trip, seconds, weather.rain);
      ghost.seconds.value = seconds;
      ghost.there.value = boarded ? Math.min(1, (performance.now() - boarded) / GATHER) : 0;
      spray.update(seconds, pace, day.night, day.dusk, weather.overcast);
    },
  };
}
