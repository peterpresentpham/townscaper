import * as THREE from 'three';
import { rng } from '../render/kit';

// Both shaders approach the same colour at grazing angles.
export const horizonGLSL = `
  vec3 seaMist(vec3 direction, float dusk, float night) {
    float west = max(0., dot(direction, normalize(vec3(8.,0.,-38.))));
    vec3 amber = mix(vec3(.47,.235,.255), vec3(1.26,.55,.22), pow(west,4.));
    return mix(mix(vec3(.118,.325,.386), amber, dusk), vec3(.028,.058,.112), night);
  }
`;

export function createSky(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  // Sample a small repeating noise volume by direction, avoiding longitude seams and polar distortion.
  const random = rng(9204);
  const voxels = new Uint8Array(64 ** 3);
  for (let i = 0; i < voxels.length; i++) voxels[i] = random() * 256;
  const volume = new THREE.Data3DTexture(voxels, 64, 64, 64);
  volume.format = THREE.RedFormat;
  volume.wrapS = volume.wrapT = volume.wrapR = THREE.RepeatWrapping;
  volume.magFilter = volume.minFilter = THREE.LinearFilter;
  volume.needsUpdate = true;
  const uniforms = {
    field: { value: volume },
    inverseProjection: { value: camera.projectionMatrixInverse },
    eye: { value: camera.matrixWorld },
    seconds: { value: 0 },
    night: { value: 0 },
    dusk: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 sight;
      uniform mat4 inverseProjection, eye;
      void main() {
        sight = mat3(eye) * (inverseProjection * vec4(position.xy, .5, 1.)).xyz;
        gl_Position = vec4(position.xy, 1., 1.);
      }
    `,
    fragmentShader: `
      varying vec3 sight;
      uniform highp sampler3D field;
      uniform float seconds, night, dusk;
      ${horizonGLSL}
      float noiseAt(vec3 p) {
        vec3 f=fract(p);
        p=floor(p)+f*f*(3.-2.*f);
        return texture(field,(p+.5)/64.).r;
      }
      float vapour(vec3 p) {
        mat3 turn=mat3(.8,.6,0., -.48,.64,.6, .36,-.48,.8);
        float total=0., weight=.51;
        for(int i=0;i<6;i++) {
          total+=weight*noiseAt(p);
          p=turn*p*2.08+vec3(4.6,13.1,7.2);
          weight*=.5;
        }
        return total;
      }
      float flattenedLayer(vec3 d, vec3 wind) {
        vec3 p=d*vec3(4.,23.,4.)-wind*1.64;
        return smoothstep(.47,.87,.65*noiseAt(p)+.35*noiseAt(p*2.65));
      }
      void main(){
        vec3 d=normalize(sight);
        float h=max(0.,d.y);
        float bank=smoothstep(0.,.21,h);
        float zenith=smoothstep(.12,.88,h);
        vec3 lightDir=normalize(mix(vec3(-34.,38.,13.),vec3(8.,3.,-38.),dusk));
        float facing=max(0.,dot(d,lightDir));
        vec3 blue=mix(vec3(.302,.58,.726),vec3(.08,.285,.63),zenith);
        vec3 violet=mix(vec3(.72,.35,.34),vec3(.14,.12,.33),zenith);
        vec3 air=mix(mix(blue,violet,dusk),mix(vec3(.013,.03,.083),vec3(.003,.008,.034),zenith),night);
        vec3 col=mix(seaMist(d,dusk,night),air,bank);
        col+=vec3(1.,.79,.52)*(1.-night)*smoothstep(.0,.055,h)*(.23*pow(facing,12.)+1.6*pow(facing,300.));
        vec3 wind=vec3(.034,.001,.013)*seconds;
        vec3 p=d*vec3(5.6,9.4,5.6)+vec3(12.45,4.2,31.7)-wind;
        float wisps=flattenedLayer(d,wind);
        float density=vapour(p);
        float cover=smoothstep(.455,.504,density)*smoothstep(.023,.19,h);
        float shine=clamp(.45+3.8*(density-vapour(p+lightDir*.24)),0.,1.);
        float rim=1.-smoothstep(.48,.53,density);
        vec3 shade=mix(vec3(.29,.49,.57),vec3(.34,.19,.28),dusk);
        vec3 lit=mix(vec3(1.26,1.4,1.36),vec3(1.75,.72,.33),dusk);
        vec3 clouds=mix(shade,lit,clamp(.54*shine+.47*rim,0.,1.));
        clouds=mix(clouds,vec3(.026,.046,.095)+vec3(.037,.052,.082)*shine,night);
        col=mix(col,lit,.16*wisps*bank*(1.-night));
        col=mix(col,clouds,cover*.86);
        // Tiny groups of stars remain fixed as the cloud bank moves.
        if(night>.001 && h>.015) {
          vec3 cell=d*82.;
          vec3 seed=floor(cell);
          vec3 scatter=vec3(noiseAt(seed),noiseAt(seed+7.),noiseAt(seed+17.))-.5;
          float radius=length(fract(cell)-.5-.6*scatter);
          float point=1.-smoothstep(.012,.103,radius);
          col+=vec3(.57,.66,.89)*point*night*bank*(1.-cover);
        }
        gl_FragColor=vec4(col,1.);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 100;
  scene.add(mesh);
  return {
    mesh,
    update(time: number, night: number, sunset: boolean) {
      uniforms.seconds.value = time;
      uniforms.night.value = night;
      uniforms.dusk.value = Number(sunset);
    },
  };
}
