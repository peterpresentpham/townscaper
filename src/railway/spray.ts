import * as THREE from 'three';
import { rng } from '../render/kit';
import type { Surroundings } from '../render/surfaces';
import { CAR } from './style';
import { dropPaint, mistPaint, sheetPaint } from './splash';

/** How many drops and puffs of mist the plough throws up, and the wheels of one carriage. */
const DROPS = { plough: 4200, wheels: 1000 },
  MIST = { plough: 170, wheels: 60 };
/** Sheets of water on each side of the plough, and the points in one of them. */
const SHEETS = 3,
  ACROSS = 36,
  ALONG = 46;

const DAY = new THREE.Color(0.95, 1.02, 1.04),
  DUSK = new THREE.Color(1.08, 0.8, 0.74),
  NIGHT = new THREE.Color(0.17, 0.23, 0.36);

/** Water in the air: sheets that peel off the plough, the drops they break into, and mist. */
export function createSpray(around: Surroundings) {
  const uniforms = {
    ...around.air,
    noise: around.noise,
    seconds: { value: 0 },
    /** From 0 at rest to 1 at full speed. */
    power: { value: 0 },
    tint: { value: new THREE.Color() },
  };
  const sheet = sheetPaint(uniforms),
    drop = dropPaint(uniforms),
    mist = mistPaint(uniforms);

  function sheets() {
    const corners: number[] = [],
      index: number[] = [];
    for (let layer = SHEETS; layer >= 1; layer--)
      for (const side of [-1, 1]) {
        const start = corners.length / 3;
        for (let i = 0; i <= ACROSS; i++)
          for (let j = 0; j <= ALONG; j++) corners.push(i / ACROSS, j / ALONG, side * layer);
        for (let i = 0; i < ACROSS; i++)
          for (let j = 0; j < ALONG; j++) {
            const a = start + i * (ALONG + 1) + j,
              b = a + ALONG + 1;
            index.push(a, b, a + 1, b, b + 1, a + 1);
          }
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
    geometry.setIndex(index);
    return new THREE.Mesh(geometry, sheet);
  }
  /** Small squares that face the viewer, all in one draw call. */
  function scatter(
    paint: THREE.Material,
    plough: number,
    wheels: number,
    sizeOf: (chance: number) => number,
    seed: number,
  ) {
    const random = rng(seed),
      root: number[] = [],
      wild: number[] = [];
    for (let n = 0; n < plough + wheels; n++) {
      const axle = (random() < 0.5 ? 1 : -1) * (CAR.bogies / 2) + (random() < 0.5 ? 0.78 : -0.78);
      root.push(
        n < plough ? random() ** 0.7 : 10 + axle + (random() - 0.5) * 0.4,
        random(),
        sizeOf(random()),
        n % 2 ? 1 : -1,
      );
      wild.push(random(), random(), random());
    }
    const quad = new THREE.PlaneGeometry(1, 1),
      geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.attributes.position);
    geometry.setAttribute('root', new THREE.InstancedBufferAttribute(new Float32Array(root), 4));
    geometry.setAttribute('wild', new THREE.InstancedBufferAttribute(new Float32Array(wild), 3));
    geometry.instanceCount = plough + wheels;
    return new THREE.Mesh(geometry, paint);
  }
  return {
    /** Hangs the spray on a carriage. The first one also has the plough. */
    dress(car: THREE.Group, first: boolean) {
      const parts = [
        scatter(mist, first ? MIST.plough : 0, MIST.wheels, (c) => 0.55 + 0.75 * c, first ? 81 : 82),
        ...(first ? [sheets()] : []),
        scatter(drop, first ? DROPS.plough : 0, DROPS.wheels, (c) => 0.009 + 0.026 * c ** 5, first ? 71 : 72),
      ];
      parts.forEach((mesh, n) => {
        // The shaders move the corners, so the usual test for being in view would be wrong.
        mesh.frustumCulled = false;
        mesh.renderOrder = 120 + n;
        car.add(mesh);
      });
    },
    update(seconds: number, power: number, night: number, dusk: number, overcast: number) {
      uniforms.seconds.value = seconds;
      uniforms.power.value = power;
      uniforms.tint.value
        .copy(DAY)
        .lerp(DUSK, dusk)
        .multiplyScalar(1 - 0.35 * overcast)
        .lerp(NIGHT, night);
    },
  };
}
