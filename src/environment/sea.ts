import * as THREE from 'three';
import type { Clouds } from './clouds';
import { createCoast } from './coast';
import { createSkyMirror } from './skyMirror';
import type { SkyMood } from './skyMood';
import { waterFragment, waterVertex } from './waterShader';
import { createWaves } from './waves';
import type { Air } from './lighting';
import type { Pt } from '../core/grid';
import type { Town } from '../core/town';
import { passing } from '../railway/passing';

export const waterline = -1.4;
/** Steepness of the waves on a still day, on a breezy one, and what a storm adds. */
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
    blush: mood.uniforms.blush,
    tide: { value: 0 },
    anchors: { value: Array.from({ length: 3 }, () => new THREE.Vector2(500, 500)) },
    night: { value: 0 },
    chop: { value: CHOP.still },
    waveMap: { value: waves.texture },
    noise: { value: clouds.noise },
    galaxy: { value: 0 },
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
    fogged: { value: 0 },
    fogRange: { value: new THREE.Vector2(1, 2) },
  };
  const skyMirror = createSkyMirror(renderer, uniforms);
  const material = new THREE.ShaderMaterial({
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      ...uniforms,
      skyMirror: { value: skyMirror.texture },
    },
    vertexShader: waterVertex,
    fragmentShader: waterFragment,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  mesh.position.y = waterline;
  // After the town, so no water is worked out where a house hides it.
  mesh.renderOrder = 50;
  // Along the waterline both lie at the same depth. The wall wins, as when it was drawn last.
  material.depthFunc = THREE.LessDepth;
  scene.add(mesh);
  const last = new THREE.Matrix4(),
    dir = new THREE.Vector3();
  let dirty = true,
    lastDark = -1;
  /** `feet` are the posts that stand in the water. */
  function updateCoast(town: Town, feet: Pt[]) {
    coast.update(town, feet);
    dirty = true;
  }
  function draw(now: number, { day, weather, haze, fog }: Air, galaxy: number, moving: boolean) {
    const { night } = day;
    uniforms.tide.value = now * 0.001;
    waves.update(now * 0.001);
    uniforms.night.value = night;
    uniforms.dusk.value = day.dusk;
    uniforms.sunDir.value.copy(day.sun);
    uniforms.moonDir.value.copy(day.moon);
    uniforms.galaxy.value = galaxy;
    const wind = Math.min(1, mood.breeze + 0.4 * weather.rain) * (1 - 0.7 * weather.mist);
    uniforms.chop.value = CHOP.still + (CHOP.breezy - CHOP.still) * wind + CHOP.storm * weather.storm;
    uniforms.sunSide.value.copy(day.sun).setY(0).normalize();
    uniforms.haze.value.copy(haze);
    uniforms.overcast.value = weather.overcast;
    uniforms.sunPower.value = day.strength;
    uniforms.rain.value = weather.rain;
    uniforms.fogged.value = weather.mist;
    uniforms.fogRange.value.set(fog.near, fog.far);
    skyMirror.update(now);
    camera.updateMatrixWorld();
    if (
      !dirty &&
      !moving &&
      mirror.far === camera.far &&
      mirror.fov === camera.fov &&
      last.equals(camera.matrixWorld) &&
      Math.abs(lastDark - night) < 0.01 &&
      mirror.aspect === camera.aspect
    )
      return;
    last.copy(camera.matrixWorld);
    lastDark = night;
    dirty = false;
    const scale = Math.min(0.5, 1250 / renderer.domElement.width);
    target.setSize(Math.ceil(renderer.domElement.width * scale), Math.ceil(renderer.domElement.height * scale));
    mirror.copy(camera);
    mirror.position.y = 2 * waterline - camera.position.y;
    camera.getWorldDirection(dir);
    dir.y *= -1;
    mirror.up.set(0, -1, 0);
    mirror.lookAt(dir.add(mirror.position));
    const background = scene.background,
      shadow = renderer.shadowMap.needsUpdate;
    scene.background = null;
    mesh.visible = false;
    renderer.shadowMap.needsUpdate = false;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(target);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    renderer.shadowMap.needsUpdate = shadow;
    mesh.visible = true;
    scene.background = background;
  }
  function moorings(positions: THREE.Vector3[]) {
    uniforms.anchors.value.forEach((anchor, i) => anchor.set(positions[i]?.x ?? 500, positions[i]?.z ?? 500));
  }
  /** The water mirrors the Milky Way, which belongs to the sky and is made after the sea. */
  function mirrorNight({ milkyWay, starFrame, nightLens }: Record<string, THREE.IUniform>) {
    Object.assign(material.uniforms, { milkyWay, starFrame, nightLens });
  }
  return { draw, updateCoast, moorings, mirrorNight };
}
