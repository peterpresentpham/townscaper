import * as THREE from 'three';
import type { Sill } from './kit';

/** How far the marks run down, and how much wider than the sill they are drawn. */
const LONG = [0.42, 0.95] as const,
  WIDE = 0.84;
/** Clear of the wall behind. */
const LIFT = 0.006;

/** Marks the rain has left on the walls under the window sills, in one draw call. */
export function createStains(scene: THREE.Scene) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    // Darkens what is there. The alpha of the picture, for the ink lines, stays.
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    vertexShader: `
      attribute float own;
      varying vec2 at;
      varying float mine;
      void main(){
        at=vec2(position.x+.5,-position.y);
        mine=own;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 at;
      varying float mine;
      float roll(float n){ return fract(sin(n*91.7+mine*413.)*4375.5); }
      void main(){
        float sum=0., px=fwidth(at.x);
        // Water drips from both ends of a sill, and now and then from the middle.
        for(int i=0;i<7;i++){
          float n=float(i), a=roll(n), b=roll(n+20.);
          float x=n<2.?.09+.82*n+.03*(a-.5):n<4.?.12+.76*(n-2.)+.10*(a-.5):.14+.72*a;
          float reach=n<4.?.55+.45*b:.18+.42*b, wide=(n<2.?.026:.013)+.012*b;
          float bend=x+.008*sin(9.*at.y+6.*a);
          float line=1.-smoothstep(wide*.2,wide+px,abs(at.x-bend)*(1.+.5*at.y));
          sum+=line*(n<4.?1.:.6)*pow(max(0.,1.-at.y/reach),.8);
        }
        float a=min(1.,sum)*smoothstep(0.,.03,at.y)*(1.-smoothstep(.02,.09,px));
        gl_FragColor=vec4(mix(vec3(1.),vec3(.70,.71,.70),a*(.55+.45*roll(9.))),1.);
      }`,
  });
  const shape = () => new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0);
  let mesh = new THREE.InstancedMesh(shape(), material, 0);
  const at = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    spot = new THREE.Vector3(),
    size = new THREE.Vector3();
  return {
    layout(sills: Sill[]) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
      mesh = new THREE.InstancedMesh(shape(), material, sills.length);
      mesh.frustumCulled = false;
      const own = new Float32Array(sills.length);
      sills.forEach((sill, n) => {
        own[n] = sill.own;
        size.set(WIDE, LONG[0] + (LONG[1] - LONG[0]) * ((sill.own * 7.7) % 1), 1);
        spot.set(Math.sin(sill.facing), 0, Math.cos(sill.facing)).multiplyScalar(LIFT).add(sill.spot);
        mesh.setMatrixAt(n, at.compose(spot, turn.setFromAxisAngle(up, sill.facing), size));
      });
      mesh.geometry.setAttribute('own', new THREE.InstancedBufferAttribute(own, 1));
      if (sills.length) scene.add(mesh);
    },
    show(on: boolean) {
      mesh.visible = on;
    },
  };
}
