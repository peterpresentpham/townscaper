import * as THREE from 'three';
import { Bone, HIP, LOOKS, SHOULDER, WRIST, ZONES } from './plumage';

/** How one gull holds itself. Angles are in radians. */
export interface Pose {
  /** Lift of the arm at the shoulder, and of the hand against the arm. */
  arm: number;
  hand: number;
  /** How far the hand is drawn back. */
  sweep: number;
  /** 0 with open wings, 1 with closed ones. */
  fold: number;
  headYaw: number;
  headPitch: number;
  /** 0 straight down, about 1.5 tucked under the tail, below zero reaching forward. */
  legs: number;
  /** 0 narrow, 1 fanned out. */
  tail: number;
  /** 0 with the neck stretched for flight, 1 upright. */
  neck: number;
  /** Bend of the wing tips against the air. */
  flex: number;
}
export const newPose = (): Pose => ({
  arm: 0.1,
  hand: -0.15,
  sweep: 0.4,
  fold: 0,
  headYaw: 0,
  headPitch: 0,
  legs: 1.5,
  tail: 0,
  neck: 0,
  flex: 0,
});

const vec = (v: THREE.Vector3) =>
  `vec3(${v
    .toArray()
    .map((n) => n.toFixed(4))
    .join(',')})`;
/** How far up and back the head goes when the neck stands upright. */
const NECK = { up: 0.07, back: 0.052 };
const skeleton = `
  attribute vec4 part, wingPose, bodyPose, manner;
  uniform vec3 colours[${ZONES * LOOKS.length}];
  uniform float speckles[${LOOKS.length}];
  mat3 aboutX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
  mat3 aboutY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  // Moves a point and its normal by the joint it belongs to.
  void perform(inout vec3 p, inout vec3 n){
    if(part.x<${Bone.Trunk}.5){
      float w=part.y;
      if(w<=0.) return;
      vec3 neck=vec3(0.,.03,.185);
      mat3 turn=aboutY(w*bodyPose.x)*aboutX(w*bodyPose.y);
      p=neck+turn*(p-neck)+w*manner.y*vec3(0.,${NECK.up},${-NECK.back});
      n=turn*n;
    }else if(part.x<${Bone.Wing}.5){
      if(wingPose.w>.62){ p=vec3(0.); return; }
      float side=sign(p.x), closing=smoothstep(0.,.62,wingPose.w);
      vec3 root=${vec(SHOULDER)};
      float along=max(0.,abs(p.x)-root.x+.012), arm=min(along,${WRIST.toFixed(2)}), hand=along-arm;
      float bent=smoothstep(${(WRIST - 0.06).toFixed(2)},${(WRIST + 0.07).toFixed(2)},along);
      // The arm reaches slightly forward and the hand trails, which gives gulls their angled wings.
      float up1=wingPose.x*(1.-.6*closing), up2=up1+wingPose.y;
      float back1=mix(-.16,1.05,closing), back2=back1+wingPose.z+1.25*closing;
      vec3 d1=vec3(cos(up1)*cos(back1),sin(up1),-cos(up1)*sin(back1));
      vec3 d2=vec3(cos(up2)*cos(back2),sin(up2),-cos(up2)*sin(back2));
      float back=mix(back1,back2,bent), up=mix(up1,up2,bent);
      vec3 out3=normalize(mix(d1,d2,bent));
      vec3 chord=vec3(sin(back),0.,cos(back));
      vec3 over=normalize(cross(chord,out3));
      vec3 local=vec3(0.,p.y-root.y,p.z-root.z);
      // The hand keeps its feathers spread while it swings back.
      vec3 q=root+d1*arm+d2*hand+(over*local.y+chord*local.z)*(1.-.35*closing);
      q.y+=manner.z*hand*hand*1.6;
      vec3 m=vec3(n.x*side,n.y,n.z);
      m=out3*m.x+over*m.y+chord*m.z;
      p=vec3(q.x*side,q.y,q.z);
      n=vec3(m.x*side,m.y,m.z);
    }else if(part.x<${Bone.Closed}.5){
      float shown=smoothstep(.45,.75,wingPose.w);
      p=shown>0.?mix(vec3(p.x*.8,p.y-.02,p.z*.8),p,shown):vec3(0.);
    }else if(part.x<${Bone.Leg}.5){
      vec3 hip=vec3(sign(p.x)*${HIP.x.toFixed(3)},${HIP.y.toFixed(3)},${HIP.z.toFixed(3)});
      mat3 swing=aboutX(bodyPose.z);
      p=hip+swing*(p-hip);
      n=swing*n;
      p.y+=.018*smoothstep(.6,1.4,bodyPose.z);
    }else{
      vec3 stem=vec3(0.,.026,-.2);
      mat3 fan=aboutY(-part.y*(.1+.5*bodyPose.w));
      p=stem+fan*(p-stem);
      n=fan*n;
    }
  }
`;

function gullMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, side: THREE.DoubleSide });
  material.forceSinglePass = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.colours = { value: LOOKS.flatMap((l) => l.colours.map((c) => new THREE.Color(c))) };
    shader.uniforms.speckles = { value: LOOKS.map((l) => l.speckle) };
    shader.vertexShader =
      skeleton +
      shader.vertexShader
        .replace(
          '#include <color_vertex>',
          `#include <color_vertex>
          int look=int(manner.x+.5);
          vColor.rgb*=colours[look*${ZONES}+int(part.z+.5)]*(1.-speckles[look]*part.w*step(.5,abs(part.z-3.))*step(.5,abs(part.z-4.)));`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          '#include <beginnormal_vertex>\n vec3 posed=position; perform(posed,objectNormal);',
        )
        .replace('#include <begin_vertex>', 'vec3 transformed=posed;');
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      `#include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS > 0
        // Pale feathers let the sun through.
        reflectedLight.directDiffuse+=.09*saturate(-dot(normal,directLight.direction))*directLight.color*diffuseColor.rgb;
      #endif`,
    );
  };
  return material;
}

/** All gulls of one level of detail, in one draw call. */
export function gullBatch(scene: THREE.Scene, count: number, geometry: THREE.BufferGeometry) {
  const attribute = (name: string) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const wing = attribute('wingPose'),
    body = attribute('bodyPose'),
    manner = attribute('manner');
  const mesh = new THREE.InstancedMesh(geometry, gullMaterial(), count);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  const root = new THREE.Object3D();
  let used = 0;
  return {
    add(position: THREE.Vector3, rotation: THREE.Euler, look: number, size: number, p: Pose) {
      root.position.copy(position);
      root.rotation.copy(rotation);
      root.scale.setScalar(size);
      root.updateMatrix();
      mesh.setMatrixAt(used, root.matrix);
      wing.setXYZW(used, p.arm, p.hand, p.sweep, p.fold);
      body.setXYZW(used, p.headYaw, p.headPitch, p.legs, p.tail);
      manner.setXYZW(used, look, p.neck, p.flex, 0);
      used++;
    },
    flush() {
      mesh.visible = used > 0;
      mesh.count = used;
      if (used) for (const a of [mesh.instanceMatrix, wing, body, manner]) a.needsUpdate = true;
      used = 0;
    },
  };
}
