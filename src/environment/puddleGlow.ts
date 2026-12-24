import * as THREE from 'three';
import type { Pane } from '../render/kit';
import { puddleGLSL } from '../render/puddles';
import { coating } from '../render/surfaces';
import { lampColourGLSL } from '../render/windows';
import { wind } from './wind';

/** Size of a pane and of a lamp, as it shows in a puddle. */
const PANE = [0.52, 0.86] as const,
  LAMP = 0.42;
/** A window high up is seen in puddles this far to the side of it, a lamp this far around it. */
const ASIDE = 1.5,
  AROUND = 2.6;

/**
 * Lit windows and lamps in the puddles, in one draw call. Each hangs upside down under the street, and is drawn
 * only where the line of sight to it goes through a puddle.
 */
export function createPuddleGlow(scene: THREE.Scene, solid: THREE.Material, noise: THREE.IUniform) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Light on the ground: what stands in alpha, for the ink lines, stays.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    uniforms: {
      lamplight: solid.userData.lamplight,
      awake: solid.userData.awake,
      wet: coating.wet,
      frost: coating.frost,
      rain: coating.rain,
      noise,
      wind,
    },
    vertexShader: `
      // x: own number, y: 1 for a lamp, z: how far the ground goes on.
      attribute vec3 light;
      uniform float awake;
      varying vec3 what, spot, foot, out_;
      varying vec2 at;
      void main(){
        at=position.xy*2.;
        what=light;
        foot=instanceMatrix[3].xyz;
        out_=normalize(instanceMatrix[2].xyz);
        vec4 p=instanceMatrix*vec4(position*1.5,1.);
        if(light.y>.5){
          vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
          p.xyz=foot+(right*position.x+vec3(0.,1.,0.)*position.y)*${(1.5 * LAMP).toFixed(3)};
        }
        p.y=-p.y;
        spot=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
        // Dark windows, and those that look the other way, leave nothing to draw.
        if(light.y<.5 && (light.x>awake+.03 || dot(cameraPosition-foot,out_)<0.)) gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      precision highp sampler3D;
      uniform float lamplight, awake, wet, frost, rain;
      uniform vec4 wind;
      uniform sampler3D noise;
      varying vec3 what, spot, foot, out_;
      varying vec2 at;
      uniform mat4 projectionMatrix;
      ${puddleGLSL}
      ${lampColourGLSL}
      void main(){
        // Where the line of sight meets the street.
        vec3 ray=spot-cameraPosition;
        float t=-cameraPosition.y/ray.y;
        if(cameraPosition.y<.02 || t<=0. || t>=1.) discard;
        vec3 ground=cameraPosition+ray*t;
        vec2 from=ground.xz-foot.xz;
        float ahead=dot(from,out_.xz), aside=abs(dot(from,vec2(out_.z,-out_.x)));
        float there=what.y>.5
          ? 1.-smoothstep(${(0.6 * AROUND).toFixed(2)},${AROUND.toFixed(2)},length(from))
          : smoothstep(.02,.1,ahead)*(1.-smoothstep(${(0.7 * ASIDE).toFixed(2)},${ASIDE.toFixed(2)},aside));
        there*=step(ahead,what.z);
        float pool=there>0.?puddleAt(ground.xz,.02):0.;
        if(pool<=.01) discard;
        // The water trembles, so edges run up and down more than sideways.
        float shiver=texture(noise,vec3(ground.xz*2.1,wind.w*.21)).a-.5, slow=texture(noise,vec3(ground.xz*.9,wind.w*.13+.4)).a-.5;
        vec2 q=abs(at*1.5+(.4+.6*rain)*vec2(1.1*shiver,1.7*slow));
        float shape;
        vec3 light;
        if(what.y>.5){
          shape=exp(-5.*dot(q,q)); light=vec3(1.,.74,.42)*1.5;
        }else{
          shape=(1.-smoothstep(.72,1.18,q.x))*(1.-smoothstep(.72,1.18,q.y));
          shape*=1.-.5*(1.-smoothstep(.05,.14,q.x));
          light=lampColour(what.x)*burningAt(what.x)*1.5;
        }
        float glance=1.-abs(normalize(ray).y);
        light*=(what.y>.5?lamplight*.5:1.)*(.25+.75*glance*glance);
        gl_FragColor=vec4(light*shape*pool,1.);
        vec4 flat_=projectionMatrix*viewMatrix*vec4(ground+vec3(0.,.01,0.),1.);
        gl_FragDepth=.5+.5*flat_.z/flat_.w;
      }`,
  });
  let mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, 0);
  const at = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    spot = new THREE.Vector3(),
    size = new THREE.Vector3(...PANE, 1),
    one = new THREE.Vector3(1, 1, 1);
  return {
    layout(panes: Pane[], lamps: THREE.Vector3[]) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
      const dry = panes.filter((p) => !p.wet),
        many = dry.length + lamps.length,
        light = new Float32Array(3 * many);
      mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, many);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      dry.forEach((p, n) => {
        spot.copy(p.spot);
        spot.y += PANE[1] / 2;
        mesh.setMatrixAt(n, at.compose(spot, turn.setFromAxisAngle(up, p.facing), size));
        light.set([p.own, 0, Math.min(99, p.reach)], 3 * n);
      });
      lamps.forEach((lamp, n) => {
        mesh.setMatrixAt(dry.length + n, at.compose(lamp, turn.identity(), one));
        light.set([0, 1, 99], 3 * (dry.length + n));
      });
      mesh.geometry.setAttribute('light', new THREE.InstancedBufferAttribute(light, 3));
      if (many) scene.add(mesh);
    },
    show(on: boolean) {
      mesh.visible = on && coating.wet.value > 0.02 && solid.userData.lamplight.value > 0.02;
    },
  };
}
