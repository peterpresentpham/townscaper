import * as THREE from 'three';
import { hazeGLSL } from './passing';
import { RAIL_TOP } from './line';
import { CAR, Y } from './style';

/** How far the beam reaches, and how wide it is at its end. */
const LONG = 26,
  WIDE = 5.2;

/** The beam of the headlamp. In clear air it is hardly seen, in mist and rain it stands out. */
export function createHeadlamp(front: THREE.Group) {
  const uniforms = { power: { value: 0 }, seconds: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Only adds light. What stands in alpha, for the ink lines, stays.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    uniforms,
    vertexShader: `
      varying vec3 world, out_;
      varying float along;
      void main(){
        along=uv.y;
        world=(modelMatrix*vec4(position,1.)).xyz;
        out_=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      uniform float power, seconds;
      varying vec3 world, out_;
      varying float along;
      ${hazeGLSL}
      void main(){
        // Soft at its sides, where the line of sight only brushes it.
        float through=abs(dot(normalize(world-cameraPosition),normalize(out_)));
        float a=pow(through,1.7)*pow(max(0.,1.-along),2.2)*smoothstep(0.,.03,along);
        a*=smoothstep(${(RAIL_TOP + 0.2).toFixed(2)},${(RAIL_TOP + 0.9).toFixed(2)},world.y);
        gl_FragColor=vec4(vec3(1.,.86,.60)*a*power*.32*(1.-hazeAt(world)),1.);
      }`,
  });
  const shape = new THREE.CylinderGeometry(WIDE / 2, 0.16, LONG, 40, 1, true).rotateZ(-Math.PI / 2);
  const cone = new THREE.Mesh(shape, material);
  // Tilted down a little, onto the rails ahead.
  cone.rotation.z = -0.045;
  cone.position.set(CAR.length / 2 + LONG / 2 - 0.3, RAIL_TOP + Y.eaves + 0.43 - 0.045 * (LONG / 2), 0);
  cone.renderOrder = 110;
  front.add(cone);
  return {
    /** `lamps` is 0 by day and 1 at night. */
    update(seconds: number, lamps: number, mist: number, rain: number) {
      uniforms.power.value = lamps * Math.min(1.6, 0.22 + 1.2 * mist + 0.7 * rain);
      uniforms.seconds.value = seconds;
      cone.visible = uniforms.power.value > 0.004;
    },
  };
}
