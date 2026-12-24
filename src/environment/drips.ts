import * as THREE from 'three';
import { hash } from '../core/grid';
import type { Eave } from '../render/kit';
import { coating } from '../render/surfaces';

/** Places along an eave where water runs off, to a unit of length. */
const DENSITY = 3.2;
/** Pull of the earth, in units a second squared. */
const PULL = 6.5;

/** Water that runs off the roofs while it rains, and drips for a while after, in one draw call. */
export function createDrips(scene: THREE.Scene) {
  const uniforms = {
    seconds: { value: 0 },
    amount: { value: 0 },
    dim: { value: 1 },
    pixel: { value: 0.001 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    uniforms,
    vertexShader: `
      attribute vec3 edge;
      attribute vec2 seed;
      uniform float seconds, amount, pixel;
      varying vec2 at;
      varying float fade;
      void main(){
        at=vec2(position.x*2.,position.y+.5);
        float clock=seconds/(1.5+1.3*seed.y)+seed.x*9., life=fract(clock)*(1.5+1.3*seed.y);
        float chance=fract(sin(floor(clock)*12.9898+seed.x*78.233)*43758.5453);
        // A drop swells under the tile first, then falls.
        float falling=max(0.,life-.35), drop=.5*${PULL.toFixed(1)}*falling*falling;
        vec3 p=edge;
        p.y-=drop;
        fade=step(chance,amount)*smoothstep(0.,.3,life)*step(-1.4,p.y);
        float tall=.035+.028*${PULL.toFixed(1)}*falling;
        vec4 seen=projectionMatrix*viewMatrix*vec4(p+vec3(0.,(position.y+.5)*tall,0.),1.);
        // Never thinner than a pixel, but fainter instead.
        float wide=max(.016,pixel*seen.w);
        fade*=.016/wide*min(1.,.4+.6*.016/wide);
        seen.x+=position.x*wide*projectionMatrix[0][0];
        gl_Position=fade>0.?seen:vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform float dim;
      varying vec2 at;
      varying float fade;
      void main(){
        float a=(1.-at.x*at.x)*smoothstep(0.,.12,at.y)*(1.-.8*at.y);
        gl_FragColor=vec4(vec3(.80,.90,.97)*dim,.75*a*fade);
      }`,
  });
  let mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, 0);
  return {
    layout(eaves: Eave[]) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
      const edge: number[] = [],
        seed: number[] = [];
      for (const { from, to } of eaves) {
        const many = Math.round(from.distanceTo(to) * DENSITY);
        for (let n = 0; n < many; n++) {
          const t = (n + 0.5) / many,
            p = from.clone().lerp(to, t);
          edge.push(p.x, p.y, p.z);
          seed.push(
            hash(Math.round(9 * p.x), Math.round(9 * p.z), n, 5),
            hash(Math.round(9 * p.x), Math.round(9 * p.z), n, 6),
          );
        }
      }
      const geometry = new THREE.PlaneGeometry(1, 1);
      geometry.setAttribute('edge', new THREE.InstancedBufferAttribute(new Float32Array(edge), 3));
      geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 2));
      mesh = new THREE.InstancedMesh(geometry, material, seed.length / 2);
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      if (seed.length) scene.add(mesh);
    },
    /** `tall` is the height of the picture in pixels. */
    update(seconds: number, night: number, camera: THREE.PerspectiveCamera, tall: number) {
      uniforms.seconds.value = seconds;
      const { rain, wet, frost } = coating;
      uniforms.amount.value = Math.max(0.95 * rain.value, 0.3 * wet.value) * (1 - frost.value);
      uniforms.dim.value = 1 - 0.62 * night;
      uniforms.pixel.value = 2 / (tall * camera.projectionMatrix.elements[5]);
    },
    show(on: boolean) {
      mesh.visible = on && uniforms.amount.value > 0.01;
    },
  };
}
