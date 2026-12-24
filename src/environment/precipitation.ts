import * as THREE from 'three';
import { wind } from './wind';
import { rng } from '../render/kit';

/**
 * The view is filled in bands, from right before the lens to the horizon. Each is twice as deep as the one before.
 * `depth` counts in distances to what the player looks at, `drops` is how many belong to the band. Only about
 * one in twelve of them is in the picture, the others wait around it.
 */
const BANDS = [
  { depth: 0.25, drops: 2500 },
  { depth: 0.5, drops: 8000 },
  { depth: 1, drops: 16000 },
  { depth: 2, drops: 18000 },
  { depth: 4, drops: 16000 },
  { depth: 8, drops: 10000 },
];
const DROPS = BANDS.reduce((sum, band) => sum + band.drops, 0);
/** A band shows from NEAR to FAR times its depth. It fades in and out where its neighbours fade out and in. */
const NEAR = 0.7,
  FAR = 2,
  MIDDLE = (NEAR + FAR) / 2;

/** Rain and snow in one draw call each. They fall everywhere the camera looks, and grow with the distance. */
export function createPrecipitation(scene: THREE.Scene) {
  const random = rng(4471);
  const seeds = new Float32Array(DROPS * 4).map(() => random());
  // Bands are mixed, so that a light shower thins out all of them alike.
  const depths = new Float32Array(BANDS.flatMap(({ depth, drops }) => Array<number>(drops).fill(depth)));
  for (let i = DROPS - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [depths[i], depths[j]] = [depths[j], depths[i]];
  }
  const corners = new THREE.PlaneGeometry(1, 1);

  /** How fast the wind drives the rain sideways, and how far it has driven it so far. */
  const lean = new THREE.Vector2(),
    blown = new THREE.Vector2();
  let last = 0;

  function layer(snow: boolean) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = corners.index;
    geometry.setAttribute('position', corners.attributes.position);
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
    geometry.setAttribute('depth', new THREE.InstancedBufferAttribute(depths, 1));
    const uniforms = {
      ahead: { value: new THREE.Vector3() },
      /** Distance to what the player looks at. */
      reach: { value: 1 },
      /** Size of the drops and of their steps. */
      size: { value: 1 },
      /** Side of the box that holds a band, in depths of the band. */
      side: { value: 1 },
      seconds: { value: 0 },
      pixel: { value: new THREE.Vector2() },
      dim: { value: 1 },
      lean: { value: lean },
      blown: { value: blown },
      /** Sunlight on the drops, and where it comes from. */
      sunlit: { value: 0 },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
    };
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms,
      defines: snow ? { SNOW: 1 } : {},
      vertexShader: `
        attribute vec4 seed;
        attribute float depth;
        uniform vec3 ahead;
        uniform float reach, size, side, seconds;
        uniform vec2 pixel, lean, blown;
        uniform float sunlit;
        uniform vec3 sunDir;
        varying vec2 at;
        varying float fade, spark;
        void main(){
          at=position.xy*2.;
          #ifdef SNOW
            vec3 fall=vec3(.5*lean.x,-.085-.05*seed.w,.5*lean.y);
            vec2 carried=.5*blown;
          #else
            vec3 fall=vec3(lean.x,-1.25-.35*seed.w,lean.y);
            vec2 carried=blown;
          #endif
          float deep=depth*reach, box=side*deep, small=inversesqrt(depth);
          // Wrap in world space, so the drops stay put while the view moves.
          vec3 middle=cameraPosition+ahead*deep*${MIDDLE.toFixed(3)};
          vec3 p=fract(seed.xyz+vec3(carried.x,fall.y*seconds,carried.y)*size/box-middle/box)-.5;
          fade=1.-smoothstep(.44,.5,max(abs(p.x),max(abs(p.y),abs(p.z))));
          p=middle+p*box;
          #ifdef SNOW
            p.xz+=.012*size*sin(vec2(1.3,1.7)*seconds+seed.xy*40.);
          #endif
          // Drops in sunshine glitter, most of all in front of the sun. Each one only for a moment.
          float before=pow(max(0.,dot(normalize(p-cameraPosition),sunDir)),6.);
          spark=sunlit*(.35+1.9*before)*(.35+1.3*pow(.5+.5*sin(seconds*(5.+7.*seed.x)+seed.y*60.),6.));
          float far=dot(p-cameraPosition,ahead)/deep;
          fade*=smoothstep(${NEAR.toFixed(2)},${(FAR / 2).toFixed(2)},far)*(1.-smoothstep(${(2 * NEAR).toFixed(2)},${FAR.toFixed(2)},far))*min(1.,.55+.45*small);
          #ifdef SNOW
            gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
            gl_Position.xy+=at*pixel*max(.8,(1.3+2.4*seed.w)*small)*gl_Position.w;
          #else
            vec4 head=projectionMatrix*viewMatrix*vec4(p,1.);
            vec4 tail=projectionMatrix*viewMatrix*vec4(p-normalize(fall)*size*(.018+.016*seed.w)/small,1.);
            vec2 along=normalize((tail.xy/tail.w-head.xy/head.w)/pixel+vec2(0.,1e-4));
            gl_Position=mix(head,tail,position.y+.5);
            gl_Position.xy+=vec2(-along.y,along.x)*at.x*max(.6,.75*small)*pixel*gl_Position.w;
          #endif
        }`,
      fragmentShader: `
        uniform float dim;
        varying vec2 at;
        varying float fade, spark;
        void main(){
          #ifdef SNOW
            float a=(1.-smoothstep(.45,1.,length(at)))*.92;
            gl_FragColor=vec4(vec3(1.05,1.1,1.16)*dim,a*fade);
          #else
            float a=.34*(1.-at.x*at.x)*(1.-.75*abs(at.y));
            gl_FragColor=vec4(mix(vec3(.78,.9,.98)*dim,vec3(1.9,1.65,1.25),min(1.,spark)),min(1.,a*(1.+1.6*spark))*fade);
          #endif
        }`,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 200;
    scene.add(mesh);
    return { mesh, geometry, uniforms };
  }
  const rain = layer(false),
    snow = layer(true);
  const levels = { rain: 0, snow: 0 };
  const ahead = new THREE.Vector3();

  return {
    /** `distance` is how far the camera is from what the player looks at. */
    update(
      amount: { rain: number; snow: number },
      seconds: number,
      camera: THREE.PerspectiveCamera,
      distance: number,
      buffer: THREE.Vector2,
      night: number,
      sun: { power: number; direction: THREE.Vector3 },
    ) {
      const { x, y, z } = wind.value;
      lean.set(x, y).multiplyScalar(0.05 + 0.36 * z);
      blown.addScaledVector(lean, Math.max(0, seconds - last));
      last = seconds;
      levels.rain = amount.rain;
      levels.snow = amount.snow;
      const { aspect } = camera,
        grown = Math.max(0.6, 0.46 * aspect),
        size = Math.max(6, distance * grown),
        tall = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * FAR;
      camera.getWorldDirection(ahead);
      for (const [part, level] of [
        [rain, amount.rain],
        [snow, amount.snow],
      ] as const) {
        part.geometry.instanceCount = Math.round(DROPS * level);
        const u = part.uniforms;
        u.ahead.value.copy(ahead);
        u.size.value = size;
        u.reach.value = size / grown;
        // Wide enough for the far corners of the band, whichever way the camera points.
        u.side.value = 2.2 * Math.hypot(FAR - MIDDLE, tall, tall * aspect);
        u.seconds.value = seconds;
        // Clip space is two units wide. Keep streaks equally wide on dense screens.
        u.pixel.value.set(2 / buffer.x, 2 / buffer.y).multiplyScalar(Math.max(1, buffer.y / 900));
        u.dim.value = 1 - 0.72 * night;
        u.sunlit.value = sun.power;
        u.sunDir.value.copy(sun.direction);
      }
    },
    /** Drops are left out of the mirror in the sea. */
    show(on: boolean) {
      rain.mesh.visible = on && levels.rain > 0.004;
      snow.mesh.visible = on && levels.snow > 0.004;
    },
  };
}
