import * as THREE from 'three';
import { cloudlight, type Clouds } from './clouds';
import { createCoast } from './coast';
import { createSkyMirror } from './skyMirror';
import type { SkyMood } from './skyMood';
import { waterFragment, waterVertex } from './waterShader';
import { createWaves } from './waves';
import { directLight, type Air } from './lighting';
import type { Pt } from '../core/grid';
import type { Town } from '../core/town';
import { passing } from '../railway/passing';

export const waterline = -1.4;
/** Steepness of the waves on a still day, on a breezy one, and what a storm adds. */
/** Size of the mirror image: a share of the canvas, and the most pixels across. */
const DETAIL = { usual: { share: 0.5, most: 1250 }, fine: { share: 0.8, most: 2000 } };
/** The finer one is for cameras this close to the water, and stays until they have gone this high. */
const NEAR_WATER = { come: 4, go: 6 };
/** Width of the water out to the horizon. From the highest camera its end lies within a pixel or two of it. */
const OPEN_SEA = 100_000;
const CHOP = { still: 0.022, breezy: 0.062, storm: 0.1 };
export function createSea(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  clouds: Clouds,
  mood: SkyMood,
) {
  const mirror = new THREE.PerspectiveCamera();
  const target = new THREE.WebGLRenderTarget(512, 512);
  const coast = createCoast();
  const waves = createWaves(renderer);
  const uniforms = {
    ...clouds.uniforms,
    ...clouds.rays,
    ...clouds.high,
    ...mood.uniforms,
    seconds: { value: 0 },
    tide: { value: 0 },
    anchors: { value: Array.from({ length: 3 }, () => new THREE.Vector2(500, 500)) },
    night: { value: 0 },
    chop: { value: CHOP.still },
    waveMap: { value: waves.texture },
    noise: { value: clouds.noise },
    galaxy: { value: 0 },
    aurora: { value: new THREE.Vector2() },
    sunDir: { value: new THREE.Vector3() },
    moonDir: { value: new THREE.Vector3() },
    reflection: { value: target.texture },
    ...coast.uniforms,
    ...passing,
    dusk: { value: 0 },
    sunSide: { value: new THREE.Vector3() },
    haze: { value: new THREE.Color() },
    overcast: { value: 0 },
    sunPower: { value: 1 },
    rain: { value: 0 },
    /** How strong shadows are. */
    direct: { value: 1 },
    fogged: { value: 0 },
    fogRange: { value: new THREE.Vector2(1, 2) },
  };
  const skyMirror = createSkyMirror(renderer, uniforms);
  const look = {
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      ...uniforms,
      skyMirror: { value: skyMirror.texture },
    },
    vertexShader: waterVertex,
    fragmentShader: waterFragment,
  };
  const material = new THREE.ShaderMaterial(look);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  mesh.position.y = waterline;
  // After the town, so no water is worked out where a house hides it.
  mesh.renderOrder = 50;
  // Along the waterline both lie at the same depth. The wall wins, as when it was drawn last.
  material.depthFunc = THREE.LessDepth;
  // The same water again out to the horizon. It only shows where the camera sees no farther.
  const openSea = new THREE.Mesh(
    new THREE.PlaneGeometry(OPEN_SEA, OPEN_SEA).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ ...look, defines: { OPEN_SEA: '' } }),
  );
  openSea.material.depthFunc = THREE.LessDepth;
  openSea.receiveShadow = true;
  openSea.frustumCulled = false;
  openSea.renderOrder = mesh.renderOrder + 1;
  mesh.add(openSea);
  scene.add(mesh);
  const last = new THREE.Matrix4(),
    dir = new THREE.Vector3();
  const corner = new THREE.Vector3();
  let fine = false,
    dirty = true,
    lastDark = -1;
  /** `feet` are the posts that stand in the water. */
  function updateCoast(town: Town, feet: Pt[]) {
    coast.update(town, feet);
    dirty = true;
  }
  /** The picture of the mirror gets finer near the water, where each ripple is large on screen. */
  function sizeOf() {
    const height = camera.position.y - waterline;
    if (height < NEAR_WATER.come) fine = true;
    else if (height > NEAR_WATER.go) fine = false;
    const { share, most } = fine ? DETAIL.fine : DETAIL.usual,
      { width, height: tall } = renderer.domElement,
      scale = Math.min(share, most / width);
    return [Math.ceil(width * scale), Math.ceil(tall * scale)];
  }
  /** The part of the mirror that shows `box`: left, top, width and height. Null if it does not show it at all. */
  function partOf(box: THREE.Box3) {
    const { width, height } = target;
    let [left, right, bottom, top] = [1, -1, 1, -1];
    for (let n = 0; n < 8; n++) {
      corner.set(box[n & 1 ? 'max' : 'min'].x, box[n & 2 ? 'max' : 'min'].y, box[n & 4 ? 'max' : 'min'].z);
      corner.applyMatrix4(mirror.matrixWorldInverse);
      // Partly behind the camera: its outline cannot be told.
      if (corner.z > -mirror.near) return [0, 0, width, height] as const;
      corner.applyMatrix4(mirror.projectionMatrix);
      left = Math.min(left, corner.x);
      right = Math.max(right, corner.x);
      bottom = Math.min(bottom, corner.y);
      top = Math.max(top, corner.y);
    }
    const pixel = (v: number, size: number) => Math.round(THREE.MathUtils.clamp((v + 1) / 2, 0, 1) * size);
    const x = Math.max(0, pixel(left, width) - 2),
      y = Math.max(0, pixel(-top, height) - 2),
      wide = Math.min(width, pixel(right, width) + 2) - x,
      tall = Math.min(height, pixel(-bottom, height) + 2) - y;
    return left > 1 || right < -1 || bottom > 1 || top < -1 || wide <= 0 || tall <= 0
      ? null
      : ([x, y, wide, tall] as const);
  }
  /**
   * `moving` asks for a whole new mirror image. In between, only what `busy` holds is drawn anew: the train runs
   * every frame, while boats and leaves can wait.
   */
  function draw(
    now: number,
    { day, weather, haze, fog }: Air,
    galaxy: number,
    moving: boolean,
    busy: THREE.Box3 | null = null,
  ) {
    const { night } = day;
    uniforms.tide.value = now * 0.001;
    waves.update(now * 0.001);
    passing.lens.value = camera.projectionMatrix.elements[5];
    uniforms.night.value = night;
    uniforms.dusk.value = day.dusk;
    uniforms.sunDir.value.copy(day.sun);
    uniforms.moonDir.value.copy(day.moon);
    uniforms.galaxy.value = galaxy;
    uniforms.seconds.value = now / 1000;
    const breeze = Math.min(1, mood.breeze + 0.4 * weather.rain) * (1 - 0.7 * weather.mist);
    uniforms.chop.value = CHOP.still + (CHOP.breezy - CHOP.still) * breeze + CHOP.storm * weather.storm;
    uniforms.sunSide.value.copy(day.sun).setY(0).normalize();
    uniforms.haze.value.copy(haze);
    uniforms.overcast.value = weather.overcast;
    uniforms.sunPower.value = cloudlight(day.night);
    uniforms.rain.value = weather.rain;
    uniforms.direct.value = day.strength * directLight(weather);
    uniforms.fogged.value = weather.mist;
    uniforms.fogRange.value.set(fog.near, fog.far);
    skyMirror.update(now);
    camera.updateMatrixWorld();
    const [width, height] = sizeOf();
    const still =
      !dirty &&
      !moving &&
      target.width === width &&
      target.height === height &&
      mirror.far === camera.far &&
      mirror.fov === camera.fov &&
      last.equals(camera.matrixWorld) &&
      Math.abs(lastDark - night) < 0.01 &&
      mirror.aspect === camera.aspect;
    if (still) {
      const part = busy && partOf(busy);
      if (part) reflect(part);
      return;
    }
    last.copy(camera.matrixWorld);
    lastDark = night;
    dirty = false;
    target.setSize(width, height);
    mirror.copy(camera);
    mirror.position.y = 2 * waterline - camera.position.y;
    camera.getWorldDirection(dir);
    dir.y *= -1;
    mirror.up.set(0, -1, 0);
    mirror.lookAt(dir.add(mirror.position));
    reflect([0, 0, width, height]);
  }
  /** Draws one part of the mirror image. Houses outside of it are left out before the card hears of them. */
  function reflect([x, y, wide, tall]: readonly [number, number, number, number]) {
    const { width, height } = target;
    target.viewport.set(x, height - y - tall, wide, tall);
    target.scissor.copy(target.viewport);
    target.scissorTest = true;
    mirror.setViewOffset(width, height, x, y, wide, tall);
    const background = scene.background,
      shadow = renderer.shadowMap.needsUpdate;
    scene.background = null;
    mesh.visible = false;
    renderer.shadowMap.needsUpdate = false;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(target);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    mirror.clearViewOffset();
    renderer.shadowMap.needsUpdate = shadow;
    mesh.visible = true;
    scene.background = background;
  }
  function moorings(positions: THREE.Vector3[]) {
    uniforms.anchors.value.forEach((anchor, i) => anchor.set(positions[i]?.x ?? 500, positions[i]?.z ?? 500));
  }
  /** The water mirrors the lights of the night, which belong to the sky and are made after the sea. */
  function mirrorNight({ milkyWay, starFrame, nightLens, nightView, aurora }: Record<string, THREE.IUniform>) {
    Object.assign(material.uniforms, { milkyWay, starFrame, nightLens, nightView });
    uniforms.aurora.value = aurora.value as THREE.Vector2;
  }
  return { draw, swell: waves.swell, updateCoast, moorings, mirrorNight };
}
