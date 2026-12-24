import * as THREE from 'three';
import { hash } from '../core/grid';
import { gustGLSL, wind } from './wind';

/** Chimneys that can smoke at once, and the puffs that follow each other out of one. */
const CHIMNEYS = 48,
  PUFFS = 7;

/** Thin smoke over the roofs, in one draw call. */
export function createSmoke(scene: THREE.Scene) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  const roots = new THREE.InstancedBufferAttribute(new Float32Array(CHIMNEYS * PUFFS * 4), 4);
  geometry.setAttribute('root', roots);
  geometry.instanceCount = 0;
  const uniforms = { wind, seconds: { value: 0 }, tint: { value: new THREE.Color() }, strength: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      attribute vec4 root;
      uniform float seconds;
      uniform vec4 wind;
      varying vec2 at;
      varying float life;
      ${gustGLSL}
      void main(){
        at=position.xy*2.;
        life=fract(seconds*.085+root.w);
        vec3 p=root.xyz;
        // The harder it blows, the lower and the longer the plume.
        p.y+=1.9*life*(1.-.45*wind.z);
        p.xz+=wind.xy*(.7+2.4*wind.z*(.6+.8*gustAt(root.xz)))*life*life;
        p.xz+=vec2(.1*sin(5.*life+root.x+.4*seconds),.08*sin(4.*life+root.z));
        vec4 eye=viewMatrix*vec4(p,1.);
        eye.xy+=position.xy*(.2+.75*life);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float strength;
      varying vec2 at;
      varying float life;
      void main(){
        float a=1.-smoothstep(.1,1.,length(at));
        gl_FragColor=vec4(tint,.3*strength*a*smoothstep(0.,.12,life)*(1.-life));
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 150;
  scene.add(mesh);
  const DAY = new THREE.Color(0.86, 0.88, 0.92),
    NIGHT = new THREE.Color(0.09, 0.11, 0.17);
  return {
    layout(chimneys: THREE.Vector3[]) {
      const used = chimneys.slice(0, CHIMNEYS);
      used.forEach((p, c) => {
        const start = hash(Math.round(p.x * 10), Math.round(p.z * 10), 9);
        for (let n = 0; n < PUFFS; n++) roots.setXYZW(c * PUFFS + n, p.x, p.y, p.z, start + n / PUFFS);
      });
      roots.needsUpdate = true;
      geometry.instanceCount = used.length * PUFFS;
    },
    update(seconds: number, night: number, dusk: number, rain: number) {
      uniforms.seconds.value = seconds;
      uniforms.tint.value.copy(DAY).lerp(NIGHT, night);
      uniforms.tint.value.g *= 1 - 0.14 * dusk * (1 - night);
      uniforms.tint.value.b *= 1 - 0.22 * dusk * (1 - night);
      uniforms.strength.value = 1 - 0.7 * rain;
    },
    /** Smoke is left out of the mirror in the sea. */
    show(on: boolean) {
      mesh.visible = on && geometry.instanceCount > 0;
    },
  };
}
