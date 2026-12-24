import * as THREE from 'three';
import type { Pane } from '../render/kit';
import { lampColourGLSL } from '../render/windows';
import { waterline } from './sea';

/** Windows that can cast light at once. The town has fewer than this near the ground, but for a full map. */
const MOST = 6000;
/** A window lights the ground as far out as it is high, times this. Further up there is less left of it. */
const THROW = 1.35,
  LONGEST = 5.2;

/**
 * Light that falls from the windows onto the street and the water, in one draw call. It follows the same lamps
 * as the panes themselves: `own` tells when each home puts its light on, and what colour it has.
 */
export function createWindowGlow(scene: THREE.Scene, solid: THREE.Material) {
  const shape = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
    pane = new THREE.InstancedBufferAttribute(new Float32Array(4 * MOST), 4);
  shape.setAttribute('pane', pane);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // Light on the ground, not a thing of its own: what stands in alpha, for the ink lines, stays.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    uniforms: { lamplight: solid.userData.lamplight, awake: solid.userData.awake, seconds: { value: 0 } },
    vertexShader: `
      // x: own number of the window, y: strength, z: 1 over water, w: share of the light before the ground ends.
      attribute vec4 pane;
      varying vec4 lamp;
      varying vec2 at, spot;
      void main(){
        at=vec2(position.x*2.,position.z);
        lamp=pane;
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        spot=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      uniform float lamplight, awake, seconds;
      varying vec4 lamp;
      varying vec2 at, spot;
      ${lampColourGLSL}
      void main(){
        if(at.y>lamp.w) discard;
        // Narrow and sharp at the wall, wider and softer further out.
        float wide=mix(.30,.92,at.y), soft=mix(.10,.55,at.y);
        float beam=1.-smoothstep(wide-soft,wide,abs(at.x));
        // The post in the middle of the window leaves a faint line.
        beam*=1.-.35*(1.-at.y)*(1.-smoothstep(.02,.06+.10*at.y,abs(at.x)));
        float a=beam*smoothstep(0.,.16,at.y)*pow(max(0.,1.-at.y),1.5)*lamp.y;
        if(lamp.z>.5) a*=.62+.38*sin(8.*spot.x+3.*sin(2.3*spot.y+seconds)+1.6*seconds)*sin(6.5*spot.y-1.2*seconds);
        gl_FragColor=vec4(lampColour(lamp.x)*burningAt(lamp.x)*a*.40,1.);
      }`,
  });
  const mesh = new THREE.InstancedMesh(shape, material, MOST);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  const at = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    foot = new THREE.Vector3(),
    size = new THREE.Vector3();
  return {
    layout(panes: Pane[]) {
      mesh.count = Math.min(MOST, panes.length);
      for (let n = 0; n < mesh.count; n++) {
        const { spot, facing, own, wet, reach } = panes[n],
          // Clear of the street, which lies at 0.
          ground = wet ? waterline + 0.02 : 0.012,
          long = Math.min(LONGEST, THROW * (spot.y + 0.4 - ground));
        foot.set(spot.x, ground, spot.z);
        size.set(0.56 + 0.62 * long, 1, long);
        mesh.setMatrixAt(n, at.compose(foot, turn.setFromAxisAngle(up, facing), size));
        pane.setXYZW(n, own, Math.min(1, 1.9 / (spot.y + 0.4 - ground)), Number(wet), Math.min(2, reach / long));
      }
      mesh.instanceMatrix.needsUpdate = pane.needsUpdate = true;
    },
    update(seconds: number) {
      material.uniforms.seconds.value = seconds;
    },
    /** Left out of the mirror in the sea. */
    show(on: boolean) {
      mesh.visible = on && mesh.count > 0 && material.uniforms.lamplight.value > 0.02;
    },
  };
}
