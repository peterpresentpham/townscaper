import * as THREE from 'three';
import type { Air } from './lighting';
import { waterline } from './sea';

/** Lamps higher than this do not reach the water. */
const REACH = 3.4;
const MOST = 160;

/** Warm pools of lamplight on the water, in one draw call. The quays hide the part that falls on land. */
export function createLampGlow(scene: THREE.Scene) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { level: { value: 0 }, seconds: { value: 0 } },
    vertexShader: `
      varying vec2 at, spot;
      void main(){
        at=position.xz*2.;
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        spot=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      uniform float level, seconds;
      varying vec2 at, spot;
      void main(){
        float d=length(at);
        float ripple=.8+.2*sin(9.*spot.x+3.*sin(2.1*spot.y+seconds)+1.7*seconds)*sin(7.*spot.y-1.3*seconds);
        float a=pow(max(0.,1.-d),2.)*ripple*level;
        gl_FragColor=vec4(vec3(1.,.52,.17)*a*.34,1.);
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, MOST);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  const at = new THREE.Matrix4();
  return {
    layout(lamps: THREE.Vector3[]) {
      const low = lamps.filter((l) => l.y < REACH).slice(0, MOST);
      low.forEach((l, n) => mesh.setMatrixAt(n, at.makeScale(6.4, 1, 6.4).setPosition(l.x, waterline + 0.02, l.z)));
      mesh.count = low.length;
      mesh.instanceMatrix.needsUpdate = true;
    },
    /** The lamps come on at dusk, and on a gloomy day. */
    update(seconds: number, { day, gloom }: Air) {
      material.uniforms.seconds.value = seconds;
      material.uniforms.level.value = Math.max(day.night, 0.45 * day.dusk, 0.36 * gloom);
    },
    show(on: boolean) {
      mesh.visible = on && mesh.count > 0 && material.uniforms.level.value > 0.01;
    },
  };
}
