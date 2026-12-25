import { FacadeDetail, DetailCache } from './building/facadeDetail';
import { createProfiler } from './render/profiler';
import { createFlock } from './birds/flock';
import { createClowder } from './cats/clowder';
import { createClouds } from './environment/clouds';
import { createSky } from './environment/sky';
import { createSkyMood } from './environment/skyMood';
import { navigation } from './ui/navigation';
import { cameraRig, seaEye, type DragMode } from './ui/cameraRig';
import { Foliage } from './environment/garden';
import { shadowFocus } from './render/shadowFocus';
import { createClocks } from './building/clocks';
import { createPiers } from './building/piers';
import { createHarbor } from './environment/harbor';
import { blow } from './environment/wind';
import { createRailway, GUESTS } from './railway/railway';
import { createRide } from './railway/ride';
import { createRoost } from './railway/roost';
import { buzz, createAim, openingShare, slopOf, underFinger } from './ui/fingers';
import { createFlight } from './ui/flight';
import { createHints } from './ui/hints';
import { createKeyboard } from './ui/keyboard';
import { createModes } from './ui/modes';
import { createPalette } from './ui/palette';
import { createNewsBar } from './ui/newsBar';
import { bearingOf, skyView, townSide } from './ui/skyView';
import { createTrainBar } from './ui/trainBar';
import { createLoading } from './ui/loading';
import { createKeepsake } from './ui/keepsake';
import { createRecorder } from './ui/recorder';
import { createSnapshot } from './ui/snapshot';
import { setupUI } from './ui/ui';
import { createSea, waterline } from './environment/sea';
import { CANVAS, createFinish } from './render/finish';
import { createEase } from './render/ease';
import { createFence, createPace } from './render/pace';
import { prepared } from './render/prepare';
import { createRest } from './render/rest';
import { createBounce } from './render/bounce/bounce';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FEATURE_COUNT, buildCell, floorY, type Feature } from './building/cells';
import { Kit, makeMaterials } from './render/kit';
import { C } from './building/pieces';
import { createSoundscape } from './sound/soundscape';
import { choose, sound, wake } from './sound/speaker';
import type { Towers } from './sound/bells';
import type { Work } from './sound/masonry';
import { pluck, work } from './sound/touch';
import { words } from './ui/language';
import { weatherButton } from './ui/weatherButton';
import { createDaylight, height } from './environment/daylight';
import { facing } from './environment/nightLens';
import { WONDERS, wondersOf, type News, type Wonder } from './environment/wonders';
import { createSmoke } from './environment/smoke';
import { createLampGlow } from './environment/lampGlow';
import { createDrips } from './environment/drips';
import { createPuddles } from './environment/puddles';
import { createPuddleGlow } from './environment/puddleGlow';
import { createWindowGlow } from './environment/windowGlow';
import { createContacts } from './render/contact';
import { createStains } from './render/stains';
import { createWeather, CHOICES } from './environment/weather';
import { createLighting, sunlight, type Air } from './environment/lighting';
import { createPrecipitation } from './environment/precipitation';
import { MAX_FLOORS } from './core/config';
import { CELLS, S, cellAt, cellX, cellZ } from './core/grid';
import { Town, type Tool } from './core/town';
import { createBoundary } from './render/boundary';

function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Thiếu phần tử #${id}`);
  return el as T;
}
const sample = new URLSearchParams(location.search).has('sample');
const debug = import.meta.env.DEV || import.meta.env.MODE === 'benchmark';
const profiling = debug && sample && new URLSearchParams(location.search).has('profile');
const facadeTest = debug && sample ? new URLSearchParams(location.search).get('facade') : null;
const facadeDepth = facadeTest === 'legacy' ? 0 : facadeTest === 'shallow' ? 0.08 : 0.14;
const loading = createLoading(!sample);
await loading.shown();
const KEY = 'vinh-may',
  town = new Town();
let tool: Tool = 'house',
  color = 0;

// ---------- Cảnh ----------
const renderer = new THREE.WebGLRenderer(CANVAS),
  canvas = renderer.domElement;

renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(canvas);
canvas.dataset.label = 'canvas';
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(23, 1, 0.5, 250);
const draw = createFinish(renderer, camera);
// Gulls and cats arrive on their own time and wake it, so it has to be there before them.
const rest = createRest(camera);
renderer.info.autoReset = false;
const profiler = profiling ? createProfiler(renderer) : undefined;
let step = 0,
  spin = 0;
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, maxPolarAngle: Math.PI / 2, minDistance: 7, maxDistance: 135 });
const sun = new THREE.DirectionalLight(),
  sky = new THREE.HemisphereLight();
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.radius = 2.5;
sun.shadow.normalBias = 0.024;
sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 32, bottom: -32, near: 1, far: 100 });
const shadows = shadowFocus(sun, camera, renderer);
// Test pages always show the same sky, unless they ask for a new one.
const varied = !sample || location.search.includes('varied');
const skyMood = createSkyMood(varied);
const clouds = createClouds(renderer, skyMood);
const sea = createSea(renderer, scene, camera, clouds, skyMood);
const atmosphere = createSky(
  renderer,
  scene,
  camera,
  clouds,
  skyMood,
  // Test pages show the Milky Way only when asked, so their pictures can be compared.
  {
    galaxy: !sample ? 'sometimes' : location.search.includes('galaxy') ? 'always' : 'never',
    varied,
    shower: () => weather.at(21).event === 'meteors',
  },
);
sea.mirrorNight(atmosphere.uniforms);
const around = { noise: { value: clouds.noise }, air: atmosphere.uniforms };
const mats = makeMaterials(around);
const rebuildPiers = createPiers(scene, mats);
const lights = Array.from({ length: 8 }, () => new THREE.PointLight('#ff9a45', 0, 9, 1.6));
const smoke = createSmoke(scene),
  lampGlow = createLampGlow(scene),
  windowGlow = createWindowGlow(scene, mats.solid),
  contacts = createContacts(scene),
  stains = createStains(scene),
  puddles = createPuddles(scene, mats.solid, around.noise, around.air, lights),
  puddleGlow = createPuddleGlow(scene, mats.solid, around.noise),
  drips = createDrips(scene),
  clocks = createClocks(scene);
const harbor = createHarbor(scene, mats),
  /** What the soundscape has to know of the town. */
  towers: Towers = { clocks: [], bells: [] };
let boats: THREE.Vector3[] = [];
/** The day of the round of trains on which the last visit ended. */
function savedRound() {
  try {
    return sample ? 0 : Number(localStorage.getItem('bay-train'));
  } catch {
    return 0;
  }
}
const railway = createRailway(scene, mats, around, savedRound());
const flock = createFlock(scene, () => rest.wake()),
  clowder = createClowder(scene, () => rest.wake());
let ultra = true;
try {
  ultra = localStorage.getItem('bay-ultra') !== 'off';
} catch {}
$('ultra').ariaPressed = String(ultra);
$('ultra').onclick = () => {
  ultra = !ultra;
  $('ultra').ariaPressed = String(ultra);
  try {
    localStorage.setItem('bay-ultra', ultra ? 'on' : 'off');
  } catch {}
  resize();
  renderer.shadowMap.needsUpdate = true;
  toast(words().toast[ultra ? 'ultra' : 'standard']);
};
let motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let elapsed = 0,
  lastEcho = 0;
$('motion').ariaPressed = String(motion);
$('motion').onclick = () => {
  motion = !motion;
  $('motion').ariaPressed = String(motion);
};
const bg = new THREE.Color();
scene.background = bg;
const fog = (scene.fog = new THREE.Fog(bg, 70, 160));
scene.add(sun, sky, ...lights);
const bounce = createBounce({ sun, sky }, () => rest.wake());

const query = new URLSearchParams(location.search);
let savedHour = NaN,
  savedDay = '';
try {
  savedHour = parseFloat(localStorage.getItem('bay-hour') ?? '');
  savedDay = localStorage.getItem('bay-weather') ?? '';
} catch {}
// The day always runs in the game. Test pages stand still at the time they ask for.
const testHour = sample && query.has('hour') ? Number(query.get('hour')) : undefined;
const startMode = !sample ? 'auto' : query.has('night') ? 'night' : query.has('sunset') ? 'dusk' : 'day';
// Carry on from where the last visit stopped, so a reload does not turn night back into morning, or rain into snow.
const startHour = !sample && savedHour >= 0 && savedHour < 24 ? savedHour : undefined;
const daylight = createDaylight(testHour === undefined ? startMode : 'auto', testHour ?? startHour);
if (sample) skyMood.choose(query.get('sky') ?? '');
const testWeather = CHOICES.find((c) => c === query.get('weather'));
const weather = createWeather(
  sample ? (testWeather ?? 'clear') : 'auto',
  (flash) => {
    atmosphere.strike(flash);
    // A bolt comes down close by. Veins crawl far up in the clouds.
    soundscape.thunder({ sheet: undefined, veins: 0.6, bolt: 0.05 }[flash]);
  },
  daylight.hour,
  savedDay,
);
const event = query.get('event');
if (sample && (event === 'aurora' || event === 'meteors')) weather.show(event);
const air: Air = { day: daylight.now, weather: weather.now, haze: new THREE.Color(), fog, gloom: 0 };
/** Fog distances in clear weather. */
const clearFog = { near: 70, far: 160 };
const applyLight = createLighting({ sun, sky, lamps: lights, mats, fog, background: bg }, air);
const precipitation = createPrecipitation(scene);
const buffer = new THREE.Vector2(),
  viewed = new THREE.Vector3();
/** The shadows are redrawn each time the sun has moved this far. */
const SHADOW_STEP = THREE.MathUtils.degToRad(0.15);
/** While walking, the weather is centred this far ahead. */
const WALK_FOCUS = 14;
const shadowDir = new THREE.Vector3();
/** Distance of the light from a flat town. */
const SUN_DIST = Math.hypot(34, 38, 13);
let townTop = 2,
  spread = 0;
/** Towns wider than this need the light, the fog and the zoom to reach further. */
const USUAL_RADIUS = 32;
function placeSun(): void {
  shadowDir.copy(air.day.light);
  sun.position.copy(shadowDir).setLength(SUN_DIST + townTop + 1.5 * spread);
  shadows.rebuild(
    views.map((v) => v.group),
    townTop + 2,
  );
  renderer.shadowMap.needsUpdate = true;
}
function updateSky(dt: number, passed = 0, instant = false): void {
  daylight.update(dt, testHour === undefined ? passed : 0, instant);
  weather.update(dt, instant, passed, daylight.mode === 'auto' ? daylight.hour : null);
  if (air.day.light.angleTo(shadowDir) > SHADOW_STEP) placeSun();
  if (away()) camera.getWorldDirection(viewed).multiplyScalar(WALK_FOCUS).add(camera.position);
  else viewed.copy(controls.target);
  const distance = viewed.distanceTo(camera.position);
  applyLight(ultra, clearFog, distance, daylight.hour);
  smoke.update(elapsed, air.day.night, air.day.dusk, air.weather.rain);
  lampGlow.update(elapsed, air);
  renderer.getDrawingBufferSize(buffer);
  precipitation.update(air.weather, elapsed, camera, distance, buffer, air.day.night, sunlight(air));
}

// ---------- Dựng từng ô ----------
// proxy: khối vô hình để dò chuột. f = tầng (-1 là mặt đất), roof = bấm đâu cũng tính là bấm lên mái
interface Proxy {
  mesh: THREE.Mesh;
  i: number;
  f: number;
  roof: boolean;
}
const details = new DetailCache();
interface View {
  detail?: FacadeDetail;
  group: THREE.Group;
  /** The room its houses and plants take up. */
  box: THREE.Box3;
  proxies: Proxy[];
  lamps: THREE.Vector3[];
  panes: Kit['panes'];
  clocks: Kit['clocks'];
  bells: Kit['bells'];
  footprints: Kit['footprints'];
  sills: Kit['sills'];
  eaves: Kit['eaves'];
  slabs: Kit['slabs'];
  nooks: Kit['nooks'];
  chimneys: THREE.Vector3[];
  perches: Kit['perches'];
  features: Feature[];
  ridge?: THREE.Vector3;
}
const views: View[] = [],
  pops = new Map<number, { t: number; from: number }>(),
  center = (i: number) => town.warpOf(i)(0, 0);
const topOf = (i: number) => floorY(town.cells[i].rooms.length);
function warpedBox(i: number, y0: number, y1: number, taper = 1): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(S, y1 - y0, S).translate(0, (y0 + y1) / 2, 0),
    p = g.attributes.position,
    w = town.warpOf(i),
    mid = (y0 + y1) / 2;
  for (let v = 0; v < p.count; v++) {
    const s = p.getY(v) > mid ? taper : 1,
      [x, z] = w(p.getX(v) * s, p.getZ(v) * s);
    p.setX(v, x);
    p.setZ(v, z);
  }
  g.computeBoundingSphere();
  return g;
}
function buildView(i: number): void {
  const old = views[i];
  if (old) {
    details.release(old.detail);
    for (const proxy of old.proxies) proxy.mesh.geometry.dispose();
    scene.remove(old.group);
    for (const m of old.group.children) if (m instanceof THREE.Mesh && !(m instanceof Foliage)) m.geometry.dispose();
  }
  let ridge: THREE.Vector3 | undefined;
  const warp = town.warpOf(i),
    kit = new Kit(i * 31 + 7, warp),
    detail = facadeDepth && town.cells[i].rooms.length ? new FacadeDetail(facadeDepth) : undefined,
    features = buildCell(
      kit,
      town,
      i,
      (y) => {
        const [x, z] = warp(0, 0);
        ridge = new THREE.Vector3(x, y, z);
      },
      facadeDepth,
      detail,
    ),
    group = kit.build(mats),
    proxies: Proxy[] = [];
  bounce.place(i, group, mats.solid);
  // Most of the map is open sea: keep those empty groups out of the scene.
  if (group.children.length) scene.add(group);
  const add = (g: THREE.BufferGeometry, f: number, roof = false) =>
    proxies.push({ mesh: new THREE.Mesh(g), i, f, roof });
  const base = town.cells[i].t === 'water' ? waterline : 0;
  add(warpedBox(i, base - 0.12, base + 0.03), -1);
  for (let f = 0; f < town.cells[i].rooms.length; f++)
    if (town.has(i, f)) {
      add(warpedBox(i, floorY(f), floorY(f + 1)), f);
      if (!town.has(i, f + 1))
        add(
          warpedBox(
            i,
            floorY(f + 1),
            floorY(f + 1) + (f >= 3 && town.grid[i].neighbors.every((n) => !town.has(n, f)) ? 3.15 : 1.28),
            0.48,
          ),
          f,
          true,
        );
    }
  views[i] = {
    detail,
    group,
    box: new THREE.Box3().setFromObject(group),
    proxies,
    lamps: kit.lamps,
    panes: kit.panes,
    clocks: kit.clocks,
    bells: kit.bells,
    footprints: kit.footprints,
    sills: kit.sills,
    eaves: kit.eaves,
    slabs: kit.slabs,
    nooks: kit.nooks,
    chimneys: kit.chimneys,
    perches: kit.perches,
    features,
    ridge,
  };
}
let shown: string[] = [];
const keyOf = (i: number) => Number(town.irregular) + JSON.stringify(town.cells[i]);
function sync(announce = false): void {
  const syncStart = profiler ? performance.now() : 0;
  // chỉ dựng lại ô đã đổi và các ô chịu ảnh hưởng (mái nhìn xa 2 ô)
  const dirty = new Set<number>(),
    before = new Set(views.flatMap((v) => v.features));
  for (let i = 0; i < CELLS; i++) {
    if (shown[i] === keyOf(i)) continue;
    for (const group of town.grid[i].corners) for (const n of group) dirty.add(n);
  }
  $('grid').ariaPressed = String(town.irregular);
  const buildStart = profiler ? performance.now() : 0;
  dirty.forEach(buildView);
  const built = profiler ? performance.now() - buildStart : 0;
  const walls = views.flatMap((v) => v.proxies.filter((p) => p.f >= 0).map((p) => p.mesh));
  nav.setWalls(walls);
  rig.setSolids(
    walls,
    views.flatMap((v) => v.proxies.filter((p) => p.f < 0).map((p) => p.mesh)),
  );
  const feet = rebuildPiers(town);
  shown = town.cells.map((_, i) => keyOf(i));
  const found = new Set(views.flatMap((v) => v.features));
  if (announce)
    for (const f of found)
      if (!before.has(f)) {
        toast(words().created(words().features[f], found.size, FEATURE_COUNT));
        [0, 2, 4].forEach((s, n) => setTimeout(() => pluck(s + 3), 120 + n * 110));
      }
  sea.updateCoast(town, feet);
  boats = harbor.layout(town);
  sea.moorings(boats);
  smoke.layout(views.flatMap((v) => v.chimneys));
  lampGlow.layout(views.flatMap((v) => v.lamps));
  windowGlow.layout(views.flatMap((v) => v.panes));
  clocks.layout(views.flatMap((v) => v.clocks.map((clock) => ({ clock, house: v.group }))));
  towers.clocks = views.flatMap((v) => v.clocks.map((c) => c.spot));
  towers.bells = views.flatMap((v) => v.bells);
  contacts.layout(views.flatMap((v) => v.footprints));
  stains.layout(views.flatMap((v) => v.sills));
  puddles.layout(views.flatMap((v) => v.slabs));
  drips.layout(views.flatMap((v) => v.eaves));
  clowder.layout(views.flatMap((v) => v.nooks));
  puddleGlow.layout(
    views.flatMap((v) => v.panes),
    views.flatMap((v) => v.lamps),
  );
  flock.layout(
    views.map((v) => v.box),
    [
      ...views.flatMap((v, cell) => (v.ridge ? [{ cell, spot: v.ridge }] : [])),
      ...views.flatMap((v, cell) => v.perches.map((p) => ({ cell, ...p }))),
    ],
    boats,
  );
  fitHeight();
  renderer.shadowMap.needsUpdate = true;
  placeLights();
  profiler?.synced(syncStart, built);
}
let framingLimit = 135;
function fitHeight(): void {
  // vùng đổ bóng, sương và tầm zoom nới theo ngôi nhà cao nhất
  const h = Math.max(0, ...town.cells.map((_, i) => topOf(i))) + 2,
    cam = sun.shadow.camera;
  rig.setTop(h);
  townTop = h;
  let radius = 0;
  town.cells.forEach((cell, i) => {
    if (cell.t !== 'water' || cell.rooms.length) radius = Math.max(radius, Math.hypot(...center(i)) + S);
  });
  spread = Math.max(0, radius - USUAL_RADIUS);
  placeSun();
  cam.far = 100 + h * 2 + 3 * spread;
  cam.updateProjectionMatrix();
  // A temporary extra floor must not permanently move the depth planes after undo.
  const range = Math.max(framingLimit, 135 + h * 2 + 3 * spread);
  controls.maxDistance = Math.max(controls.maxDistance, range);
  clearFog.near = range + h + 2 * spread;
  clearFog.far = clearFog.near + 90;
  camera.far = clearFog.far + 180 + h * 6;
  camera.updateProjectionMatrix();
}
let lift = 0;
function follow(i: number, f: number): void {
  // xây gần mép trên màn hình thì camera tự nâng lên một tầng
  const [x, z] = center(i),
    y = floorY(f + 1) + 1.2;
  if (new THREE.Vector3(x, y, z).project(camera).y > 0.6)
    lift = Math.max(0, Math.min(lift + floorY(f + 1) - floorY(f), y - controls.target.y));
}
const lightFocus = new THREE.Vector3(Infinity, 0, 0);
const NOWHERE = new THREE.Vector3(0, -1000, 0);
function placeLights(): void {
  // 8 đèn thật dành cho chỗ người chơi đang nhìn
  const t = lightFocus.copy(away() ? camera.position : controls.target),
    all = views.flatMap((v) => v.lamps).sort((a, b) => a.distanceToSquared(t) - b.distanceToSquared(t));
  lights.forEach((l, i) => {
    // Lamps to spare wait out of reach. Switching them off would have every shader built anew.
    l.position.copy(all[i] ?? NOWHERE);
  });
}
function save(): void {
  const s = town.encode();
  let kept = false;
  try {
    if (!sample) {
      localStorage.setItem(KEY, s);
      kept = true;
    }
  } catch {
    /* trình duyệt chặn lưu trữ: địa chỉ giữ phố thay */
  }
  // A town that is saved needs no place in the address.
  history.replaceState(null, '', kept ? location.pathname + location.search : '#' + s);
  $<HTMLButtonElement>('undo').disabled = !town.canUndo;
  $<HTMLButtonElement>('redo').disabled = !town.canRedo;
  $<HTMLButtonElement>('clear').disabled = town.isEmpty;
}

// ---------- Hiệu ứng ----------
const dustGeo = new THREE.IcosahedronGeometry(0.16, 0),
  dustMat = new THREE.MeshStandardMaterial({ color: '#d8c096', roughness: 1 });
const dust: { m: THREE.Mesh; v: THREE.Vector3; t: number }[] = [];
function puff(i: number, y: number): void {
  const w = town.warpOf(i);
  for (let n = 0; n < 14; n++) {
    const a = (n / 14) * Math.PI * 2,
      [x, z] = w(Math.cos(a) * S * 0.5, Math.sin(a) * S * 0.5),
      m = new THREE.Mesh(dustGeo, dustMat);
    m.position.set(x, y + 0.15, z);
    scene.add(m);
    // eslint-disable-next-line no-restricted-properties -- dust is a passing effect, not part of the town
    dust.push({ m, v: new THREE.Vector3(Math.cos(a) * 1.6, 1 + Math.random(), Math.sin(a) * 1.6), t: 0 });
  }
}
let toastTimer = 0;
function toast(text: string): void {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('on'), 2600);
}

// ---------- Trỏ và bấm ----------
const seaPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -waterline);
const ray = new THREE.Raycaster(),
  ptr = new THREE.Vector2();
// The shader depends on what a shape holds, so start with one like those to come.
const cursor = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry()),
  new THREE.LineBasicMaterial({ depthTest: true, depthWrite: false, transparent: true, opacity: 0.78 }),
);
const fill = new THREE.Mesh(
  new THREE.BoxGeometry(),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false }),
);
cursor.renderOrder = 3;
fill.renderOrder = 2;
cursor.frustumCulled = fill.frustumCulled = false;
cursor.visible = fill.visible = false;
scene.add(cursor, fill);
const boundary = createBoundary(scene);

type Face = 0 | 1 | 2 | 3 | 'top' | 'bottom';
interface Hit {
  i: number;
  f: number;
  face: Face;
} // f = -1: mặt đất
const FACES: readonly Face[] = [1, 3, 'top', 'bottom', 0, 2]; // thứ tự mặt của BoxGeometry: +x -x +y -y +z -z
function trace(e: { clientX: number; clientY: number }, groundOnly = false) {
  ptr.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  ray.setFromCamera(ptr, camera);
  const all = views.flatMap((v) => v.proxies).filter((p) => p.f < 0 || !groundOnly); // đang vẽ thì nhìn xuyên nhà xuống đất
  const hit = ray.intersectObjects(
      all.map((p) => p.mesh),
      false,
    )[0],
    p = all.find((q) => q.mesh === hit?.object);
  if (!hit || !p) return null;
  return { p, hit };
}
function pick(e: { clientX: number; clientY: number }): Hit | null {
  const result = trace(e, painting());
  if (!result) return null;
  const { p, hit } = result;
  return { i: p.i, f: p.f, face: p.roof || p.f < 0 ? 'top' : FACES[Math.floor((hit.faceIndex ?? 4) / 2)] };
}
/** Bấm vào mặt nào thì phòng mới mọc ra phía đó. */
function target(h: Hit): { i: number; f: number } {
  if (h.face === 'top') return { i: h.i, f: h.f + 1 };
  if (h.face === 'bottom') return { i: h.i, f: h.f - 1 };
  return { i: town.near(h.i, h.face), f: h.f };
}
function hover(h: Hit | null): void {
  // khung phòng sắp xây, hoặc phòng sắp dỡ (màu đỏ)
  let at = h ? { i: h.i, f: h.f } : null;
  if (h && tool === 'house') {
    at = target(h);
    const c = town.cells[at.i];
    if (!c || at.f < 0 || at.f >= MAX_FLOORS || town.has(at.i, at.f) || (at.f === 0 && c.t === 'bridge')) at = null;
  }
  cursor.visible = fill.visible = !!at;
  boundary.show(town, h ? h.i : -1);
  if (!at) return;
  const y = town.cells[at.i].t === 'water' ? waterline : 0;
  const g = at.f < 0 ? warpedBox(at.i, y + 0.04, y + 0.12) : warpedBox(at.i, floorY(at.f) + 0.03, floorY(at.f + 1), 1);
  cursor.geometry.dispose();
  fill.geometry.dispose();
  cursor.geometry = new THREE.EdgesGeometry(g);
  fill.geometry = g;
  const tone = tool === 'erase' ? '#ff5a3c' : '#fff3c4';
  cursor.material.color.set(tone);
  fill.material.color.set(tone);
}
function done(i: number, f: number, note: number, what: Work): void {
  hints.hide();
  const [x, z] = center(i),
    spot = new THREE.Vector3(x, floorY(Math.max(0, f + 1)), z);
  if (motion) flock.scatter(spot);
  sync(true);
  puff(i, floorY(Math.max(0, f)));
  const { side, near } = soundscape.hear(camera, spot);
  work(what, side, near);
  pluck(note, what === 'rubble', side);
}
function build(h: Hit): void {
  const { i, f } = target(h),
    before = topOf(Math.max(0, i)),
    why = town.build(i, f, color);
  if (why !== null) {
    if (why) toast(words().refusals[why](MAX_FLOORS));
    return;
  }
  follow(i, f);
  done(i, f, f + 3, 'brick');
  pops.set(i, { t: 0, from: topOf(i) > before ? Math.max(0.4, before / topOf(i)) : 0.95 });
}
function erase(h: Hit): void {
  const why = h.f < 0 ? town.setBase(h.i, 'erase') : town.removeRoom(h.i, h.f);
  if (why === null) {
    done(h.i, h.f, 0, 'rubble');
    if (topOf(h.i)) pops.set(h.i, { t: 0, from: 0.95 });
  }
}
function paint(i: number): void {
  if (painting() && town.setBase(i, tool as 'road' | 'water') === null)
    done(i, 0, (cellX(i) + cellZ(i)) % 5, tool === 'water' ? 'pour' : 'slab');
}
function paintTo(from: number, to: number): void {
  // kéo nhanh vẫn liền mạch: đi từng ô kề cạnh
  if (from < 0) {
    paint(to);
    return;
  }
  town.path(from, to).forEach(paint);
}
const painting = () => tool === 'road' || tool === 'water';
let down: { x: number; y: number; button: number; moved: boolean; last: number; before: string } | null = null;
const touches = new Set<number>();
const nav = navigation(
  camera,
  controls,
  canvas,
  (e) => {
    const result = trace(e);
    if (!result || result.p.f >= 0 || town.has(result.p.i, 0)) {
      toast(words().toast.walkWhere);
      return null;
    }
    const i = result.p.i;
    // Stand beside the planter, not inside the tree at the middle of a courtyard.
    const garden = views[i].features.some((f) => f === 'courtyard' || f === 'garden');
    const [x, z] = garden ? town.warpOf(i)(-1.04, 0.8) : center(i);
    return new THREE.Vector3(x, 1.35, z);
  },
  (free) => {
    if (down && painting()) finish();
    touches.clear();
    aim.stop();
    down = null;
    lift = 0;
    hover(null);
    document.body.classList.toggle('exploring', free);
    $('explore').ariaPressed = String(free);
    hints.hide();
    placeLights();
  },
);
const rig = cameraRig(
  camera,
  controls,
  canvas,
  (e) => {
    // Bridges and arches have no building volume, so look at the drawn walls too.
    const block = trace(e)?.hit;
    const shape = ray.intersectObjects(
      views.flatMap((v) => v.group.children.filter((m) => !(m instanceof Foliage))),
      false,
    )[0];
    const hit = shape && (!block || shape.distance < block.distance) ? shape : block;
    const point = hit?.point ?? ray.ray.intersectPlane(seaPlane, new THREE.Vector3());
    if (!point) return null;
    return { point, wall: Math.abs(hit?.face?.normal.y ?? 1) < 0.5, solid: point.y > seaEye };
  },
  () => !away(),
  painting,
);
/** Seat of the player in the train, once they have got on. */
const ride = createRide(camera, canvas, railway.cars[1], GUESTS + 1, (on) => {
  if (down && painting()) finish();
  touches.clear();
  aim.stop();
  down = null;
  lift = 0;
  controls.enabled = !on && !nav.free;
  document.body.classList.toggle('riding', on);
  hover(null);
});
const aim = createAim(canvas, (at) => {
  // The finger points now, so the view stands still until it lifts.
  controls.enabled = false;
  rig.letGo();
  hints.hide();
  rest.wake();
  hover(pick(at));
});
/** The edges of the marked room, as they lie on the screen: x, y of both ends of each. */
function outline(): number[] {
  const corners = cursor.geometry.getAttribute('position'),
    corner = new THREE.Vector3();
  return Array.from({ length: corners.count }, (_, n) => {
    corner.fromBufferAttribute(corners, n).applyMatrix4(cursor.matrixWorld).project(camera);
    return [((corner.x + 1) / 2) * innerWidth, ((1 - corner.y) / 2) * innerHeight];
  }).flat();
}
/** What a finger or the mouse means. After aiming it is exactly the spot that was shown. */
function meant(e: PointerEvent): Hit | null {
  if (e.pointerType !== 'touch' || aim.aiming) return pick(e);
  return underFinger(e, pick, (h) => {
    const { i, f } = tool === 'house' ? target(h) : h;
    return i + ':' + f;
  });
}
const modes = createModes(nav, ride),
  away = () => modes.away;
const flight = createFlight(camera, controls, canvas);
/** Goes down to the water beside the line, where the whole train passes by. */
function watchTrain(): void {
  nav.setFree(false);
  rig.restore();
  flight.go(TRAIN_VIEW.eye, TRAIN_VIEW.target);
}
/** Turns the view to a wonder in the sky, past the houses and not over them. */
function watchSky(what: Wonder): void {
  nav.setFree(false);
  rig.restore();
  const houses = views.map((v) => v.box).filter((_, i) => town.cells[i].t !== 'water' || town.cells[i].rooms.length),
    box = houses.reduce((all, house) => all.union(house), new THREE.Box3());
  const { aurora, nightLens, bowSun } = atmosphere.uniforms,
    // A rainbow keeps its place while the sun moves on.
    sun = what === 'rainbow' ? bowSun.value : air.day.sun;
  const bearing = bearingOf(what, facing(camera), {
    aurora: aurora.value,
    lens: nightLens.value.x,
    sun,
  });
  const { eye, target } = skyView(camera, houses, what, bearing, townSide(what, bearing, sun), rig.holds);
  flight.go(eye, target, box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3()));
}
/** What the news tells of. Test pages stay quiet, unless they ask for one with `news`. */
function comingUp(): News[] {
  const asked = WONDERS.find((what) => what === query.get('news'));
  if (sample) return asked ? [{ what: asked, here: false }] : [];
  return wondersOf({
    hour: daylight.hour,
    at: weather.at,
    auto: weather.choice === 'auto',
    now: weather.now,
    sun: (hour) => Math.sin(THREE.MathUtils.degToRad(height(hour))),
    galaxy: { tonight: atmosphere.galaxyTonight, level: atmosphere.galaxy },
  });
}
const newsBar = createNewsBar(watchSky);
const trainBar = createTrainBar(ride, watchTrain),
  roost = createRoost(flock);
$('explore').onclick = modes.toggleWalk;
$('overview').onclick = frameTown;

canvas.addEventListener('pointerdown', (e) => {
  if (away()) return;
  touches.add(e.pointerId);
  if (touches.size > 1) {
    if (aim.aiming) hover(null);
    aim.stop();
    if (down && painting()) {
      // The first finger of a two-finger drag has already painted a cell: take it back.
      const slip = !down.moved && town.encode() !== down.before;
      finish();
      if (slip) travel(town.undo());
    }
    down = null;
    return;
  }
  down = {
    x: e.clientX,
    y: e.clientY,
    button: e.shiftKey && e.button === 0 ? 1 : e.button,
    moved: false,
    last: -1,
    before: town.encode(),
  };
  if (!painting()) aim.press(e);
  if (down.button === 0 && painting()) {
    down.last = pick(e)?.i ?? -1;
    if (down.last >= 0) paint(down.last);
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (away()) return;
  if (down && !aim.aiming && Math.hypot(e.clientX - down.x, e.clientY - down.y) > slopOf(e)) {
    down.moved = true;
    aim.stop();
  }
  aim.move(e);
  const rotating = down?.moved && !(down.button === 0 && painting());
  const h = rotating ? null : pick(e);
  hover(h);
  if (down?.button === 0 && painting() && h && h.i !== down.last) {
    paintTo(down.last, h.i);
    down.last = h.i;
  }
});
function finish(): void {
  town.commit();
  save();
}
canvas.addEventListener('pointerup', (e) => {
  if (away()) return;
  touches.delete(e.pointerId);
  if (!touches.size) controls.enabled = true;
  if (!down) return;
  if (!down.moved && down.button === 1) {
    const result = trace(e);
    if (result) {
      lift = 0;
      camera.position.sub(controls.target).add(result.hit.point);
      controls.target.copy(result.hit.point);
      controls.update();
      hover(null);
      placeLights();
    }
  } else if (!down.moved && !(down.button === 0 && painting())) {
    const h = meant(e);
    if (!h && ride.open(railway.timetable.trip) && railway.meets(ray.ray)) ride.getOn();
    if (h) {
      const before = town.encode();
      if (down.button === 2 || tool === 'erase') erase(h);
      else if (tool === 'house') build(h);
      if (e.pointerType === 'touch' && town.encode() !== before) buzz(tool === 'erase' ? [10, 40, 10] : 14);
      hover(pick(e));
    }
  }
  down = null;
  aim.stop();
  finish();
  if (e.pointerType === 'touch') hover(null);
});
canvas.addEventListener('pointercancel', (e) => {
  if (away()) return;
  touches.delete(e.pointerId);
  if (!touches.size) controls.enabled = true;
  if (down) finish();
  if (aim.aiming) hover(null);
  aim.stop();
  down = null;
});
canvas.addEventListener('pointerleave', () => hover(null));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
controls.addEventListener('end', placeLights);

// ---------- Giao diện ----------
/** Low over the water in front of the station, clear of the town. */
const TRAIN_VIEW = { eye: new THREE.Vector3(37, -0.1, -29), target: new THREE.Vector3(-4, 1.7, -52) };
const TOOLS: Tool[] = ['house', 'road', 'water', 'erase'];
const hints = createHints();
function setTool(t: Tool): void {
  tool = t;
  for (const x of TOOLS) $(x).ariaPressed = String(x === t);
  $('colors').hidden = t !== 'house';
  hints.tell(t);
  rig.setTouches();
}
const DRAG_KEY = 'bay-drag';
function setDrag(mode: DragMode, announce = true): void {
  rig.setMode(mode);
  $('turn').ariaPressed = String(mode === 'turn');
  $('move').ariaPressed = String(mode === 'move');
  document.body.classList.toggle('moving', mode === 'move');
  if (!announce) return;
  try {
    localStorage.setItem(DRAG_KEY, mode);
  } catch {}
  toast(words().toast[mode]);
}
$('turn').onclick = () => setDrag('turn');
$('move').onclick = () => setDrag('move');
const palette = createPalette(C.walls, setColor);
function setColor(n: number): void {
  color = n;
  palette.show(n);
}
for (const t of TOOLS) $(t).onclick = () => setTool(t);
const travel = (ok: boolean) => {
  if (ok) {
    const changedGrid = $('grid').ariaPressed !== String(town.irregular);
    sync();
    if (changedGrid) frameTown();
    save();
    hover(null);
  }
};
$('undo').onclick = () => travel(town.undo());
$('redo').onclick = () => travel(town.redo());
$('clear').onclick = () => {
  town.clear();
  sync();
  save();
  // The camera may be far out or close to a house that is gone. Start again from the middle.
  frameTown();
  toast(words().toast.cleared);
};
weatherButton($('weather'), weather);
const soundscape = createSoundscape(() => ({
  camera,
  distance: away() ? 1 : controls.getDistance(),
  air,
  birds: flock.birds,
  train: railway.heard,
  hour: daylight.clock,
  towers,
  boats,
}));
for (const [id, what] of [
  ['sound', 'on'],
  ['music', 'music'],
] as const) {
  $(id).ariaPressed = String(sound[what]);
  $(id).onclick = () => {
    choose(what, !sound[what]);
    $(id).ariaPressed = String(sound[what]);
    if (sound.on) wake();
  };
}
$('share').onclick = () => {
  save();
  const link = new URL(location.href);
  link.hash = town.encode();
  navigator.clipboard.writeText(link.href).then(
    () => toast(words().toast.copied),
    () => {
      // Put it in the address bar, to be copied from there.
      history.replaceState(null, '', link);
      toast(words().toast.notCopied);
    },
  );
};
addEventListener('keydown', (e) => {
  if (ride.on) return;
  if (!e.metaKey && !e.ctrlKey && !e.altKey) {
    if (e.code === 'KeyF') {
      if (!e.repeat) $('explore').click();
      return;
    }
    if (e.code === 'KeyB') {
      if (!e.repeat) frameView(true);
      return;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      frameTown();
      return;
    }
  }
  if (nav.free) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    travel(e.shiftKey ? town.redo() : town.undo());
  } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.code === 'KeyR') {
    if (!e.repeat) setDrag(rig.mode === 'turn' ? 'move' : 'turn');
  } else if (!e.metaKey && !e.ctrlKey && TOOLS[+e.key - 1]) setTool(TOOLS[+e.key - 1]);
});
addEventListener('hashchange', () => {
  if (town.load(location.hash.slice(1))) {
    sync();
    save();
  }
});
function resize(): void {
  renderer.setPixelRatio(
    Math.min(
      ultra ? Math.max(devicePixelRatio, 2) : devicePixelRatio,
      ultra ? 2.5 : 2,
      Math.sqrt((ultra ? 5400000 : 2500000) / (innerWidth * innerHeight)),
    ),
  );
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', () => {
  const ratio = camera.aspect;
  resize();
  if (Math.abs(Math.log(ratio / camera.aspect)) > 0.45 && !away()) frameView(camera.position.y <= seaEye + 0.05);
});

// ---------- Bắt đầu ----------
let stored: string | null = null;
try {
  if (!sample) stored = localStorage.getItem(KEY);
} catch {
  /* không có lưu trữ */
}
if (!town.load(location.hash.slice(1)) && !(stored && town.load(stored))) {
  town.starter();
  try {
    // A smaller VITE_MAP_SIZE can leave the saved town without room. Put it aside instead of writing over it.
    if (stored) localStorage.setItem(KEY + '-truoc', stored);
  } catch {}
}
resize();
function frameTown() {
  frameView(false);
}
function frameView(coast: boolean) {
  flight.stop();
  nav.setFree(false);
  rig.restore();
  const azimuth = controls.getAzimuthalAngle();
  const corners: THREE.Vector3[] = [];
  lift = 0;
  hover(null);
  const bounds = new THREE.Box3();
  town.cells.forEach((cell, i) => {
    if (cell.t === 'water' && !cell.rooms.length) return;
    if (coast) {
      // Include parapets, lighthouse lanterns and roof ornaments above the last floor.
      const box = new THREE.Box3().setFromObject(views[i].group);
      if (box.isEmpty()) return;
      bounds.union(box);
      for (const x of [box.min.x, box.max.x])
        for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, box.max.y, z));
      return;
    }
    for (const sign of [-1, 1])
      for (const other of [-1, 1]) {
        const [x, z] = town.warpOf(i)((sign * S) / 2, (other * S) / 2);
        const corner = new THREE.Vector3(x, sign < 0 ? waterline : topOf(i) + 1.4, z);
        bounds.expandByPoint(corner);
      }
  });
  bounds.getCenter(controls.target);
  controls.target.y *= 0.76;
  const span = bounds.getSize(new THREE.Vector3());
  let distance = Math.max(
    40,
    (Math.max(span.x + 0.4 * span.z, 15) * 2.95) / camera.aspect,
    (span.z * 0.58 + span.y * 0.84) * 3.45,
  );
  // The near corner of a wide town spreads out of the picture, so step back further.
  distance += 1.3 * Math.max(0, Math.max(span.x, span.z) / 2 - USUAL_RADIUS);
  if (coast) {
    // Fit the skyline along the current bearing, leaving space for its reflection.
    const back = new THREE.Vector3(Math.sin(azimuth), 0, Math.cos(azimuth));
    const right = new THREE.Vector3(back.z, 0, -back.x);
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const halfWidth = tangent * camera.aspect * 0.84;
    // Reserve headroom above the highest projected roof, including near towers.
    const slope = Math.tan(Math.atan(0.8 * tangent) + Math.atan(0.4 * tangent));
    controls.target.y = seaEye;
    let leftEdge = 0,
      rightEdge = 0;
    distance = 18;
    for (const corner of corners) {
      const offset = corner.sub(controls.target);
      const depth = offset.dot(back);
      const lateral = offset.dot(right);
      leftEdge = Math.max(leftEdge, depth - lateral / halfWidth);
      rightEdge = Math.max(rightEdge, depth + lateral / halfWidth);
      distance = Math.max(distance, depth + Math.max(2, offset.y / slope));
    }
    distance = Math.max(distance, (leftEdge + rightEdge) / 2);
    controls.target.addScaledVector(right, ((rightEdge - leftEdge) * halfWidth) / 2);
    let rise = 0;
    for (const offset of corners) {
      rise = Math.max(rise, offset.y / (distance - offset.dot(back)));
    }
    controls.target.y += distance * Math.tan(Math.atan(rise) / 3);
    camera.position.copy(controls.target).addScaledVector(back, distance);
    camera.position.y = seaEye;
  } else {
    camera.position.set(-0.43, 0.7, 1).setLength(distance).add(controls.target);
  }
  framingLimit = Math.max(135, distance * 1.3);
  fitHeight();
  rig.limitOrbit();
  controls.saveState();
  controls.reset();
  camera.updateMatrixWorld();
}
frameTown();
{
  const share = openingShare(camera, controls.getDistance(), S);
  camera.position.sub(controls.target).multiplyScalar(share).add(controls.target);
  controls.update();
  camera.updateMatrixWorld();
}
setupUI(frameTown, modes);
createKeyboard({
  town,
  camera,
  controls,
  canvas,
  ready: () => !away(),
  center,
  topOf,
  mark: (i) => hover(i === null ? null : { i, f: town.cells[i].rooms.length - 1, face: 'top' }),
  use(i, takeDown) {
    const top: Hit = { i, f: town.cells[i].rooms.length - 1, face: 'top' };
    if (takeDown || tool === 'erase') erase(top);
    else if (tool === 'house') build(top);
    else paint(i);
    finish();
  },
});
canvas.tabIndex = 0;
canvas.setAttribute('role', 'application');
$('coast').onclick = () => frameView(true);
$('grid').onclick = () => {
  town.irregular = !town.irregular;
  pops.clear();
  sync();
  finish();
  hover(null);
  frameTown();
  toast(words().toast[town.irregular ? 'irregular' : 'regular']);
};
setTool('house');
setColor(0);
let savedDrag: string | null = null;
try {
  savedDrag = localStorage.getItem(DRAG_KEY);
} catch {}
setDrag(savedDrag === 'move' ? 'move' : 'turn', false);
const t0 = performance.now();
sync();
save();
updateSky(0, 0, true);
const bootMs = performance.now() - t0;
// Everything is built side by side while the loading screen shows, instead of one by one during the first picture.
await prepared(draw.warm(scene, [new THREE.Mesh(dustGeo, dustMat)]));

/** The world moves on by no more than this many seconds in one picture. Rests between pictures are shorter. */
const LONGEST = 0.1;
/** Something rare moves in the sky. The Milky Way stands still, and comes on most clear nights. */
let rare = false;
let prev = performance.now(),
  shownSecond = -1;
const pace = createPace(),
  ease = createEase(camera),
  fence = createFence(renderer.getContext() as WebGL2RenderingContext);
const keepsake = createKeepsake(),
  snapshot = createSnapshot(canvas, keepsake, toast),
  recorder = createRecorder(canvas, keepsake, toast);
renderer.setAnimationLoop((now) => {
  if (loading.holds(fence.done)) return;
  // Tests step through frames by hand, so there every frame counts.
  if (motion || loading.open || snapshot.waiting || recorder.running) rest.wake();
  else if (!profiling && rest.resting()) {
    prev = now;
    return;
  }
  const special =
    rare || ride.on || railway.timetable.trip !== null || recorder.running || snapshot.waiting || loading.open;
  if (!profiling && !pace.due(now, fence.done, ease(special))) return;
  profiler?.begin(now);
  // The first frame can carry a time from before the game finished loading.
  const dt = step || THREE.MathUtils.clamp((now - prev) / 1000, 0, LONGEST);
  const advancing = motion || step > 0;
  const passed = advancing ? step || Math.max(0, (now - prev) / 1000) : 0;
  step = 0;
  if (spin) controls.rotateLeft(spin * dt);
  prev = now;
  for (const [i, p] of pops) {
    // nhà nảy lên khi đặt
    p.t += dt / 0.45;
    const done = p.t >= 1,
      s = done ? 1 : 1 - (1 - p.from) * Math.exp(-6 * p.t) * Math.cos(p.t * 11),
      xz = done ? 1 : 1 + (1 - s) * 0.12,
      [x, z] = center(i),
      g = views[i].group;
    g.scale.set(xz, s, xz);
    g.position.set(x * (1 - xz), 0, z * (1 - xz));
    renderer.shadowMap.needsUpdate = true;
    if (done) pops.delete(i);
  }
  for (let n = dust.length; n--;) {
    const d = dust[n];
    d.t += dt / 0.6;
    d.v.y -= dt * 3;
    d.m.position.addScaledVector(d.v, dt);
    d.m.scale.setScalar(Math.max(0, 1 - d.t));
    if (d.t >= 1) {
      scene.remove(d.m);
      dust.splice(n, 1);
    }
  }
  if (lift > 0) {
    const up = Math.min(lift, Math.max(0.002, lift * dt * 12));
    lift -= up;
    controls.target.y += up;
    camera.position.y += up;
  }

  const birdsAt = profiler ? performance.now() : 0;
  // Gulls look for a roof at night, and in a storm.
  flock.animate(advancing ? dt : 0, Math.max(air.day.night, 0.7 * air.weather.storm), camera);
  clowder.animate(advancing ? dt : 0, air.weather, camera);
  profiler?.elapsed('birdsMs', birdsAt);
  if (!ride.on) {
    if (!nav.free) {
      rig.restore();
      flight.update(dt);
      rig.limitOrbit();
    }
    nav.update(dt);
    if (!nav.free) rig.settle(dt);
  }
  if (lightFocus.distanceToSquared(away() ? camera.position : controls.target) > 1) placeLights();
  const plantsAt = profiler ? performance.now() : 0;
  for (const view of views)
    for (const m of view.group.children)
      if (m instanceof Foliage && m.updateDetail(camera, innerHeight)) renderer.shadowMap.needsUpdate = true;
  profiler?.elapsed('plantsMs', plantsAt);
  // Keep the placement preview light when it covers most of a close-up.
  const proximity = THREE.MathUtils.smoothstep(controls.getDistance(), 11, 35);
  fill.material.opacity = tool === 'erase' ? 0.28 : 0.063 + 0.195 * proximity;
  cursor.material.opacity = 0.44 + 0.34 * proximity;
  if (aim.aiming) {
    // A finger looks for it on a small screen, often in full sun.
    fill.material.opacity = 0.62;
    fill.material.color.set(tool === 'erase' ? '#ff5a3c' : C.walls[color]);
    cursor.material.opacity = 1;
  }
  shadows.focus();
  const detailAt = profiler ? performance.now() : 0;
  details.update(camera, views, mats, innerWidth, innerHeight);
  profiler?.elapsed('facadeMs', detailAt);
  renderer.info.reset();
  const shown = !snapshot.waiting && !recorder.running && !document.body.classList.contains('photo');
  const visible = cursor.visible && shown,
    edge = boundary.line.visible && shown;
  cursor.visible = fill.visible = boundary.line.visible = false;
  if (advancing) elapsed += dt;
  // With motion off the sky stands still, but a new choice still shows at once.
  updateSky(advancing ? dt : 0, passed, !advancing);
  clocks.update(daylight.clock, pops.size > 0);
  bounce.update(dt);
  if (Math.floor(elapsed) !== shownSecond) {
    shownSecond = Math.floor(elapsed);
    try {
      if (!sample) {
        // Rounded down, so that the last moment of a day does not become hour 24.
        localStorage.setItem('bay-hour', String(Math.floor(daylight.hour * 100) / 100));
        localStorage.setItem('bay-weather', weather.day);
        localStorage.setItem('bay-train', String(railway.timetable.day));
      }
    } catch {}
  }
  blow(elapsed, skyMood.breeze, air.weather);
  harbor.animate(elapsed, sea.swell);
  railway.update(passed, daylight.mode === 'auto' ? daylight.hour : null, elapsed, air);
  ride.update(railway.timetable.trip, elapsed);
  trainBar(railway.timetable.trip, railway.timetable.soon);
  const news = comingUp();
  rare = news.some(({ what, here }) => here && what !== 'galaxy');
  newsBar(dt, news);
  roost(railway.timetable.trip, air.day.night);
  const refresh = elapsed - lastEcho > 0.12;
  if (refresh) lastEcho = elapsed;
  // Leave the mirror background transparent so the sea shader can blend the horizon.
  atmosphere.update(elapsed, air);
  windowGlow.update(elapsed);
  drips.update(elapsed, air.day.night, camera, renderer.domElement.height);
  contacts.birds([...flock.landed(), ...clowder.resting()]);
  atmosphere.show(false);
  const shadow = renderer.shadowMap.needsUpdate;
  profiler?.mark('mirror');
  precipitation.show(false);
  railway.show(false);
  smoke.show(false);
  lampGlow.show(false);
  windowGlow.show(false);
  contacts.show(false);
  stains.show(false);
  puddles.show(false);
  puddleGlow.show(false);
  drips.show(false);
  sea.draw(
    elapsed * 1000,
    air,
    atmosphere.galaxy,
    refresh || pops.size > 0 || renderer.shadowMap.needsUpdate,
    railway.bounds,
  );
  profiler?.mark('main');
  atmosphere.show(true);
  precipitation.show(true);
  railway.show(true);
  smoke.show(true);
  lampGlow.show(true);
  windowGlow.show(true);
  contacts.show(true);
  stains.show(true);
  puddles.show(true);
  puddleGlow.show(true);
  drips.show(true);
  cursor.visible = fill.visible = visible;
  boundary.line.visible = edge;
  draw(scene, ultra, air.day.night, fog, air.weather.mist, sunlight(air), profiler?.mark);
  fence.set();
  aim.show(aim.aiming && cursor.visible ? outline() : []);
  snapshot.take();
  recorder.frame();
  loading.drawn();
  profiler?.end(shadow);
});

function setTestView(eye: number[], target: number[], fov = 23) {
  rig.release();
  controls.minDistance = 0.3;
  controls.target.fromArray(target);
  camera.position.fromArray(eye);
  camera.fov = fov;
  camera.near = 0.04;
  camera.updateProjectionMatrix();
  controls.update();
  camera.updateMatrixWorld();
}

// Reopen a measured angle without touching the saved town or normal controls.
if (profiling) {
  const pose = new URLSearchParams(location.search).get('pose')?.split(',').map(Number);
  if (pose?.length === 6 && pose.every((n) => Number.isFinite(n) && Math.abs(n) < 1000))
    setTestView(pose.slice(0, 3), pose.slice(3));
}

if (debug)
  Object.assign(window, {
    pho: {
      bench: profiler && {
        ...profiler,
        detail: () => ({
          built: details.builds,
          cached: details.cached,
          transitions: details.transitions,
          active: views.flatMap((v, i) => (v.detail?.mesh?.visible ? [i] : [])),
        }),
        spin: (speed: number) => {
          spin = speed;
        },
        step: (seconds = 1 / 60) => {
          step = seconds;
        },
        view: setTestView,
        state: () => ({
          code: town.encode(),
          eye: camera.position.toArray(),
          target: controls.target.toArray(),
          fov: camera.fov,
          near: camera.near,
          elapsed,
          nightNow: air.day.night,
          sunset: daylight.mode === 'dusk',
          hour: daylight.hour,
          weather: { kind: weather.kind, ...weather.now },
          ultra,
          dpr: devicePixelRatio,
          viewport: [innerWidth, innerHeight],
          buffer: [canvas.width, canvas.height],
          memory: { ...renderer.info.memory },
          gpuTimer: profiler.gpu,
        }),
        edit: (action: 'add' | 'remove' | 'undo' | 'redo' | 'grid', i = 0) => {
          if (action === 'undo' || action === 'redo') town[action]();
          else {
            if (action === 'grid') town.irregular = !town.irregular;
            else if (action === 'add') town.build(i, town.cells[i].rooms.length, 1);
            else town.removeRoom(i, town.cells[i].rooms.length - 1);
            town.commit();
          }
          sync();
        },
      },
      // cho kiểm thử tự động
      project: (x: number, z: number, y: number, dx = 0, dz = 0) => {
        const [a, b] = town.warpOf(cellAt(x, z))(dx * S, dz * S),
          v = new THREE.Vector3(a, y, b).project(camera);
        return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
      },
      hit: (x: number, y: number) => {
        const h = pick({ clientX: x, clientY: y });
        return h && { x: cellX(h.i), z: cellZ(h.i), f: h.f, face: h.face };
      },
      cell: (x: number, z: number) => town.cells[cellAt(x, z)],
      features: () => [...new Set(views.flatMap((v) => v.features))],
      stats: () => ({
        bootMs: Math.round(bootMs),
        tris: renderer.info.render.triangles,
        calls: renderer.info.render.calls,
      }),
      birds: () =>
        flock.birds.map((b) => ({
          pos: b.pos.toArray(),
          ridge: b.perch?.cell ?? -1,
          fold: b.pose.fold,
        })),
      night: () => air.day.night,
      setTime: daylight.choose,
      train: railway.timetable.set,
      rotate: (angle: number) => {
        controls.rotateLeft(angle);
        controls.update();
      },
      direction: () => camera.getWorldDirection(new THREE.Vector3()).toArray(),
      focus: () => controls.target.toArray(),
      camera: () => camera.position.toArray().map((n) => +n.toFixed(1)),
    },
  });
