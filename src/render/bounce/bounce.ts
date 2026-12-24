import * as THREE from 'three';
import type { Light } from './relight';
import { bounceUniforms as uniforms, townUniforms, type Volume } from './shader';
import { BLOCK, type Shape } from './voxels';
import type { Answer, Order } from './worker';

/** New light is asked for once the sun has moved this far, or a colour by this share. */
const TURN = THREE.MathUtils.degToRad(3),
  SHADE = 0.03;
/** Seconds in which new light comes in: as the day goes by, and after something was built or the hour was set. */
const SLOW = 2.5,
  QUICK = 0.35;
/** Seconds in which it first shows after the game has opened. */
const OPENING = 0.8;
/** A colour that moves by more than this at once was not the day going by. */
const JUMP = 0.25;

/** With this much sun on the ground, shade is as deep as in nature. With the lesser amount `LIFT` of it is given back. */
const SUNNY = [0.9, 2.4] as const,
  LIFT = 0.6;

type Lamps = { sun: THREE.DirectionalLight; sky: THREE.HemisphereLight };
const rgb = (c: THREE.Color, power: number) => [c.r * power, c.g * power, c.b * power] as const;

/** How much of its brightness the most changed colour has gained or lost. */
function changed(a: Light, b: Light) {
  const full = Math.max(...a.up, ...a.down, ...a.sun, 1e-3);
  return Math.max(
    ...(['sun', 'up', 'down'] as const).flatMap((part) => a[part].map((n, k) => Math.abs(n - b[part][k]) / full)),
  );
}

/**
 * Light that walls, streets and the sea pass on to each other. A worker keeps a coarse copy of the town and
 * works the light out on a grid. The shaders look it up there.
 * `wake` is called when a new result needs to be drawn.
 */
export function createBounce({ sun, sky }: Lamps, wake: () => void) {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
    waiting = new Map<number, Shape | null>(),
    known = new Set<number>(),
    way = new THREE.Vector3();
  /** The light last asked for, and the strength of the sky at that time. */
  let asked: { light: Light; strength: number } | undefined,
    busy = false,
    ready = false,
    seconds = QUICK;
  const strengths = new WeakMap<Volume, number>();

  worker.onmessage = ({ data }: MessageEvent<Answer | null>) => {
    busy = false;
    wake();
    if (!data) {
      ready = false;
      uniforms.bounceOn.value = 0;
      return;
    }
    // The picture that has faded out is free for the new one.
    const { bounceOld: old, bounceNew: now, bounceOldMap: oldMap, bounceNewMap: nowMap } = uniforms;
    [old.value, now.value] = [now.value, old.value];
    const next = now.value,
      [x, y, z] = data.size,
      { image } = next.map;
    if (image.width !== x || image.height !== 3 * y || image.depth !== z) {
      next.map.dispose();
      next.map = new THREE.Data3DTexture(data.texels, x, 3 * y, z);
      next.map.type = THREE.HalfFloatType;
      next.map.minFilter = next.map.magFilter = THREE.LinearFilter;
    } else next.map.image.data = data.texels;
    next.map.needsUpdate = true;
    next.min.fromArray(data.min);
    next.size.set(x, y, z).multiplyScalar(BLOCK);
    if (data.town) {
      townUniforms.townMap.value.dispose();
      const map = (townUniforms.townMap.value = new THREE.Data3DTexture(data.town, x, y, z));
      map.minFilter = map.magFilter = THREE.LinearFilter;
      map.needsUpdate = true;
      townUniforms.townMin.value.copy(next.min);
      townUniforms.townSize.value.copy(next.size);
    }
    strengths.set(next, asked!.strength);
    oldMap.value = old.value.map;
    nowMap.value = next.map;
    uniforms.bounceFade.value = ready ? 0 : 1;
    ready = true;
  };

  const lightNow = (): Light => {
    way.subVectors(sun.position, sun.target.position).normalize();
    return {
      direction: [way.x, way.y, way.z],
      sun: rgb(sun.color, sun.intensity),
      up: rgb(sky.color, sky.intensity),
      down: rgb(sky.groundColor, sky.intensity),
    };
  };
  return {
    /** Tells what one part of the town looks like now. Its meshes stand where they are drawn. */
    place(id: number, group: THREE.Group, paint: THREE.Material) {
      const mesh = group.children.find((m): m is THREE.Mesh => m instanceof THREE.Mesh && m.material === paint);
      if (!mesh && !known.has(id)) return;
      if (mesh) known.add(id);
      else known.delete(id);
      const { attributes, index } = mesh?.geometry ?? {};
      waiting.set(
        id,
        attributes && index
          ? {
              position: attributes.position.array.slice() as Float32Array,
              color: attributes.color.array.slice() as Float32Array,
              index: index.array.slice() as Uint16Array,
            }
          : null,
      );
    },
    /** Call once a frame, after the sun and the sky are set. */
    update(dt: number) {
      const { bounceFade: fade, bounceOld: old, bounceNew: now } = uniforms;
      fade.value = Math.min(1, fade.value + dt / seconds);
      if (ready) uniforms.bounceOn.value = Math.min(1, uniforms.bounceOn.value + dt / OPENING);
      // Lightning and passing clouds show at once, before the worker has caught up.
      for (const { value } of [old, now]) value.gain = sky.intensity / (strengths.get(value) ?? sky.intensity);
      const light = lightNow();
      uniforms.bounceLift.value = LIFT * (1 - THREE.MathUtils.smoothstep(light.sun[0] * way.y, ...SUNNY));
      if (busy || fade.value < 1) return;
      const change = asked ? changed(asked.light, light) : 1,
        turn = asked ? way.angleTo(new THREE.Vector3(...asked.light.direction)) : 0;
      if (!waiting.size && change < SHADE && turn < TURN) return;
      seconds = waiting.size || change > JUMP ? QUICK : SLOW;
      const order: Order = { shapes: [...waiting], light };
      waiting.clear();
      busy = true;
      asked = { light, strength: sky.intensity };
      worker.postMessage(order, {
        transfer: order.shapes.flatMap(([, s]) => (s ? [s.position.buffer, s.color.buffer, s.index.buffer] : [])),
      });
    },
  };
}
