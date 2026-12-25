import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { gullBatch } from '../birds/gull';
import { moveBody } from '../birds/motion';
import { createCatBatches } from '../cats/cat';
import { Way } from '../cats/sculpted';
import { loadGulls } from '../birds/sculpted';
import { buildCell } from '../building/cells';
import { DetailCache, FacadeDetail } from '../building/facadeDetail';
import { createClocks } from '../building/clocks';
import { createPiers } from '../building/piers';
import { CELLS } from '../core/grid';
import { createClouds } from '../environment/clouds';
import { daylightAt } from '../environment/daylight';
import { Foliage } from '../environment/garden';
import { createLampGlow } from '../environment/lampGlow';
import { createDrips } from '../environment/drips';
import { createPuddles } from '../environment/puddles';
import { createPuddleGlow } from '../environment/puddleGlow';
import { createWindowGlow } from '../environment/windowGlow';
import { createContacts } from '../render/contact';
import { createStains } from '../render/stains';
import { createLighting, sunlight, type Air } from '../environment/lighting';
import { createPrecipitation } from '../environment/precipitation';
import { blow } from '../environment/wind';
import { createSea, waterline } from '../environment/sea';
import { createSky } from '../environment/sky';
import { createSkyMood } from '../environment/skyMood';
import { createSmoke } from '../environment/smoke';
import { createWeather, type WeatherKind } from '../environment/weather';
import { createRailway } from '../railway/railway';
import { placeAt } from '../railway/timetable';
import { spotAt } from '../railway/track';
import { createBounce } from '../render/bounce/bounce';
import { CANVAS, createFinish } from '../render/finish';
import { prepared } from '../render/prepare';
import { Kit, makeMaterials, rng } from '../render/kit';
import { createFence, createPace } from '../render/pace';
import { shadowFocus } from '../render/shadowFocus';
import type { Board, Category, Spot } from './boards';

/** As in the game: window depth, lens, fog and how far the sun stands off. */
const DEPTH = 0.14,
  LENS = 23,
  FOG = { near: 70, far: 160 },
  SUN = 54;
const NOWHERE = new THREE.Vector3(0, -1000, 0);
/** More birds than any board shows. */
const BIRDS = 8;

interface View {
  panes: Kit['panes'];
  clocks: Kit['clocks'];
  footprints: Kit['footprints'];
  sills: Kit['sills'];
  eaves: Kit['eaves'];
  slabs: Kit['slabs'];
  group: THREE.Group;
  detail?: FacadeDetail;
  lamps: THREE.Vector3[];
  chimneys: THREE.Vector3[];
}

/** The world of the game with only one board of things in it. Same sky, sea, light and paint as the game itself. */
export function createStudio(holder: HTMLElement) {
  const renderer = new THREE.WebGLRenderer(CANVAS),
    canvas = renderer.domElement;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  holder.prepend(canvas);
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(LENS, 1, 0.1, 250);
  const draw = createFinish(renderer, camera);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, maxPolarAngle: 1.9, minDistance: 0.8, maxDistance: 200 });
  const sun = new THREE.DirectionalLight(),
    ambient = new THREE.HemisphereLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const shadows = shadowFocus(sun, camera, renderer);
  const mood = createSkyMood(false),
    clouds = createClouds(renderer, mood),
    sea = createSea(renderer, scene, camera, clouds, mood),
    sky = createSky(renderer, scene, camera, clouds, mood, { galaxy: 'always', varied: true });
  sea.mirrorNight(sky.uniforms);
  const around = { noise: { value: clouds.noise }, air: sky.uniforms },
    mats = makeMaterials(around);
  const lamps = Array.from({ length: 8 }, () => new THREE.PointLight('#ff9a45', 0, 9, 1.6));
  const piers = createPiers(scene, mats),
    smoke = createSmoke(scene),
    glow = createLampGlow(scene),
    windowGlow = createWindowGlow(scene, mats.solid),
    contacts = createContacts(scene),
    stains = createStains(scene),
    puddles = createPuddles(scene, mats.solid, around.noise, around.air, lamps),
    puddleGlow = createPuddleGlow(scene, mats.solid, around.noise),
    drips = createDrips(scene),
    clocks = createClocks(scene),
    railway = createRailway(scene, mats, around),
    precipitation = createPrecipitation(scene),
    details = new DetailCache(),
    random = rng(5);
  let flock: ReturnType<typeof gullBatch> | undefined;
  const catBatches = createCatBatches(scene, 8, () => {});
  void loadGulls().then((shape) => {
    flock = gullBatch(scene, BIRDS, shape.near);
  });
  const background = new THREE.Color(),
    fog = new THREE.Fog(background, FOG.near, FOG.far);
  scene.background = background;
  scene.fog = fog;
  scene.add(sun, ambient, ...lamps);
  const bounce = createBounce({ sun, sky: ambient }, () => {});
  const weather = createWeather('clear', sky.strike);
  weather.update(1, true);
  const air: Air = { day: daylightAt(10), weather: weather.now, haze: new THREE.Color(), fog, gloom: 0 };
  const light = createLighting({ sun, sky: ambient, lamps, mats, fog, background }, air);

  const views: View[] = [],
    nothing = new THREE.Group();
  let board: Board | undefined,
    hour = 10,
    time = 0,
    /** Keeps the train where it is, for a close look. */
    held = true,
    /** Lets the train drive off, as somebody on the shore would see it. */
    ashore = false,
    showing = true;
  const trainAt = new THREE.Vector3(),
    moved = new THREE.Vector3(),
    pixels = new THREE.Vector2();
  const width = () => holder.clientWidth,
    height = () => holder.clientHeight;

  function clear() {
    for (const { group, detail } of views) {
      details.release(detail);
      scene.remove(group);
      // Plants share their shapes with all others of their kind.
      for (const m of group.children) if (m instanceof THREE.Mesh && !(m instanceof Foliage)) m.geometry.dispose();
    }
    views.length = 0;
  }
  function placeSun() {
    sun.position.copy(air.day.light).setLength(SUN + 14);
    shadows.rebuild(
      views.map((v) => v.group),
      14,
    );
    renderer.shadowMap.needsUpdate = true;
  }
  const lampSpots = () => views.flatMap((v) => v.lamps);
  function placeLamps() {
    const all = lampSpots().sort((a, b) => a.distanceToSquared(controls.target) - b.distanceToSquared(controls.target));
    lamps.forEach((lamp, n) => {
      // Switching a lamp off would have every shader built anew, so those to spare wait out of reach.
      lamp.position.copy(all[n] ?? NOWHERE);
    });
  }
  function setHour(next: number) {
    hour = next;
    air.day = daylightAt(hour % 24);
    placeSun();
  }
  function setWeather(kind: WeatherKind) {
    weather.choose(kind);
    weather.update(1, true);
  }
  function whereIsTrain(to: THREE.Vector3) {
    const { x, z } = spotAt(placeAt(railway.timetable.trip ?? 0));
    return to.set(x, 0, z);
  }
  function setTrip(trip: number, follow = !ashore) {
    railway.timetable.set(trip);
    whereIsTrain(moved).sub(trainAt);
    if (follow) for (const v of [controls.target, camera.position]) v.add(moved);
    whereIsTrain(trainAt);
  }

  function show(category: Category, version: number, irregular: boolean) {
    clear();
    board = category.make({ version, irregular, mats });
    const { town, props = [], boats = [] } = board;
    for (let i = 0; i < CELLS; i++) {
      if (town.cells[i].t === 'water' && !town.cells[i].rooms.length) {
        bounce.place(i, nothing, mats.solid);
        continue;
      }
      const kit = new Kit(i * 31 + 7, town.warpOf(i)),
        detail = town.cells[i].rooms.length ? new FacadeDetail(DEPTH) : undefined;
      buildCell(kit, town, i, () => {}, DEPTH, detail);
      const group = kit.build(mats);
      bounce.place(i, group, mats.solid);
      views.push({
        group,
        detail,
        lamps: kit.lamps,
        chimneys: kit.chimneys,
        panes: kit.panes,
        clocks: kit.clocks,
        footprints: kit.footprints,
        sills: kit.sills,
        eaves: kit.eaves,
        slabs: kit.slabs,
      });
    }
    for (const prop of props)
      views.push({
        group: prop as THREE.Group,
        lamps: [],
        chimneys: [],
        panes: [],
        clocks: [],
        footprints: [],
        sills: [],
        eaves: [],
        slabs: [],
      });
    for (const { group } of views) scene.add(group);
    sea.updateCoast(town, piers(town));
    sea.moorings(boats);
    smoke.layout(views.flatMap((v) => v.chimneys));
    glow.layout(lampSpots());
    windowGlow.layout(views.flatMap((v) => v.panes));
    clocks.layout(views.flatMap((v) => v.clocks.map((clock) => ({ clock, house: v.group }))));
    contacts.layout(views.flatMap((v) => v.footprints));
    stains.layout(views.flatMap((v) => v.sills));
    puddles.layout(views.flatMap((v) => v.slabs));
    drips.layout(views.flatMap((v) => v.eaves));
    puddleGlow.layout(
      views.flatMap((v) => v.panes),
      views.flatMap((v) => v.lamps),
    );
    railway.timetable.set(board.train ? 0 : null);
    whereIsTrain(trainAt);
    placeSun();
    return board;
  }

  /** Looks at a thing from the front and a little above. */
  function frame(target: THREE.Vector3, size: number, level = false) {
    const far = (size * 0.6) / Math.tan((LENS * Math.PI) / 360) / Math.min(1, camera.aspect);
    controls.target.copy(target);
    camera.position
      .set(0.42, level ? 0.06 : 0.42, 1)
      .setLength(far)
      .add(target);
    controls.update();
    placeLamps();
  }
  function focus(spot: Spot) {
    ashore = !!spot.fixed;
    if (spot.trip !== undefined) setTrip(spot.trip, false);
    if (spot.look) {
      weather.show(spot.look.event);
      weather.flashOnly(spot.look.flash);
      setWeather(spot.look.weather);
      if (spot.look.then) weather.choose(spot.look.then);
      setHour(spot.look.hour);
      camera.position.fromArray(spot.look.eye);
      controls.target.fromArray(spot.look.target);
      controls.update();
      placeLamps();
      return;
    }
    const target = new THREE.Vector3(...spot.at);
    if (spot.trip && !spot.fixed) target.x += trainAt.x - spotAt(0).x;
    if (spot.trip && !spot.fixed) target.z += trainAt.z - spotAt(0).z;
    frame(target, spot.size, spot.level);
  }
  function overview() {
    if (!board) return;
    const [first] = board.spots;
    if (board.train || first.look || board.spots.length === 1) return focus(first);
    const box = new THREE.Box3();
    for (const { at, size } of board.spots)
      box.expandByPoint(moved.set(...at).addScalar(size / 2)).expandByPoint(moved.set(...at).addScalar(-size / 2));
    const size = box.getSize(new THREE.Vector3());
    frame(box.getCenter(new THREE.Vector3()), Math.max(size.x / Math.max(1, camera.aspect) + 3, size.y + size.z * 0.5));
  }

  function resize() {
    const w = width(),
      h = height();
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 2), 2.5, Math.sqrt(5400000 / (w * h))));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  // The page around it can change without the window changing.
  new ResizeObserver(resize).observe(holder);
  resize();

  /** Called after every picture, to move the labels. */
  let after = () => {};
  const pace = createPace(),
    fence = createFence(renderer.getContext() as WebGL2RenderingContext);
  let last = performance.now();
  const picture = (now: number) => {
    if (!pace.due(now, fence.done)) return;
    // The first picture can carry a time from before the page was ready.
    const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!showing || !board) return;
    time += dt;
    controls.update();
    camera.position.y = Math.max(waterline + 0.25, camera.position.y);
    camera.updateMatrixWorld();
    for (const { group } of views)
      for (const m of group.children)
        if (m instanceof Foliage && m.updateDetail(camera, height())) renderer.shadowMap.needsUpdate = true;
    for (const bird of board.birds ?? []) {
      moveBody(bird, dt, time, 0, random);
      flock?.add(bird.pos, bird.rotation, bird.look, bird.size, bird.pose);
    }
    flock?.flush();
    for (const { place, turn, coat, pose } of board.cats ?? []) {
      pose.clock += dt;
      if (pose.way === Way.Walking) Object.assign(pose, { stride: 1, gait: 2 * Math.PI * 0.95 * time });
      catBatches.add(place, turn, 1, coat, pose, camera);
    }
    catBatches.flush();
    details.update(camera, views, mats, width(), height());
    shadows.focus();
    weather.update(dt);
    const distance = controls.getDistance();
    // A wide board is seen from further off. The haze stays behind it.
    const near = Math.max(FOG.near, 1.4 * distance);
    light(true, { near, far: near + FOG.far - FOG.near }, distance, hour);
    bounce.update(dt);
    windowGlow.update(time);
    drips.update(time, air.day.night, camera, renderer.domElement.height);
    smoke.update(time, air.day.night, air.day.dusk, air.weather.rain);
    glow.update(time, air);
    clocks.update(hour % 24);
    renderer.getDrawingBufferSize(pixels);
    precipitation.update(air.weather, time, camera, distance, pixels, air.day.night, sunlight(air));
    blow(time, mood.breeze, air.weather);
    const trip = railway.timetable.trip;
    if (board.train && trip !== null && !held) {
      railway.update(dt, null, time, air);
      setTrip(railway.timetable.trip ?? trip);
      if (railway.timetable.trip === null) held = true;
    } else railway.update(0, null, time, air);
    sky.update(time, air);
    const extras = [sky, precipitation, railway, smoke, glow, windowGlow, contacts, stains, puddles, puddleGlow, drips];
    for (const e of extras) e.show(false);
    sea.draw(time * 1000, air, sky.galaxy, true);
    for (const e of extras) e.show(true);
    draw(scene, true, air.day.night, fog, air.weather.mist, sunlight(air));
    fence.set();
    after();
  };
  void prepared().then(() => renderer.setAnimationLoop(picture));

  return {
    camera,
    show,
    focus,
    overview,
    setHour,
    setWeather,
    setTrip,
    renewGalaxy: sky.renewGalaxy,
    get night() {
      return air.day.night;
    },
    get hour() {
      return hour;
    },
    get weather() {
      return weather.kind;
    },
    get trip() {
      return railway.timetable.trip;
    },
    get held() {
      return held;
    },
    run(on: boolean) {
      held = !on;
    },
    /** Stops drawing while the page shows something else. */
    pause(on: boolean) {
      showing = !on;
      if (!on) resize();
    },
    onFrame(call: () => void) {
      after = call;
    },
  };
}
export type Studio = ReturnType<typeof createStudio>;
