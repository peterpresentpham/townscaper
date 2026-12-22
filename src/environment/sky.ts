import * as THREE from 'three';
import { rng } from '../render/kit';
import type { Air } from './lighting';

// Both shaders approach the same colour at grazing angles.
export const horizonGLSL = `
  uniform vec3 sunSide, haze;
  uniform float overcast;
  vec3 seaMist(vec3 direction, float dusk, float night) {
    float west = max(0., dot(direction, sunSide));
    vec3 amber = mix(vec3(.47,.235,.255), vec3(1.26,.55,.22), pow(west,4.));
    vec3 clear = mix(mix(vec3(.118,.325,.386), amber, dusk), vec3(.028,.058,.112), night);
    return mix(clear, haze, .85*overcast);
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
    sunSide: { value: new THREE.Vector3() },
    haze: { value: new THREE.Color() },
    overcast: { value: 0 },
    mist: { value: 0 },
    rainbow: { value: 0 },
    sunDir: { value: new THREE.Vector3() },
    moonDir: { value: new THREE.Vector3() },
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
      uniform float seconds, night, dusk, mist, rainbow;
      uniform vec3 sunDir, moonDir;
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
        // Pass overhead while sun and moon change places, where the two would cancel out.
        vec3 lightDir=normalize(mix(sunDir,moonDir,night)+vec3(0.,4.*night*(1.-night),0.));
        float facing=max(0.,dot(d,sunDir));
        vec3 blue=mix(vec3(.302,.58,.726),vec3(.08,.285,.63),zenith);
        vec3 violet=mix(vec3(.72,.35,.34),vec3(.14,.12,.33),zenith);
        vec3 air=mix(mix(blue,violet,dusk),mix(vec3(.013,.03,.083),vec3(.003,.008,.034),zenith),night);
        vec3 col=mix(seaMist(d,dusk,night),air,bank);
        col=mix(col,haze*(.8+.3*zenith),.8*overcast*bank);
        col+=vec3(1.,.79,.52)*(1.-night)*(1.-.92*overcast)*smoothstep(.0,.055,h)*(.23*pow(facing,12.)+1.6*pow(facing,300.));
        float moonlit=dot(d,moonDir);
        col+=vec3(.62,.72,.95)*night*(1.-.95*overcast)*smoothstep(0.,.055,h)*
          (.9*smoothstep(.99955,.9997,moonlit)+.10*pow(max(0.,moonlit),220.));
        // Colours of the rainbow lie around the point opposite the sun.
        float ring=(acos(clamp(dot(d,-sunDir),-1.,1.))-.66)/.07;
        vec3 bow=max(vec3(0.),1.-abs(vec3(ring)-vec3(.82,.5,.2))*vec3(3.4,3.,3.4));
        col+=bow*rainbow*(1.-night)*.34*smoothstep(0.,.05,h);
        vec3 wind=vec3(.034,.001,.013)*seconds;
        vec3 p=d*vec3(5.6,9.4,5.6)+vec3(12.45,4.2,31.7)-wind;
        float wisps=flattenedLayer(d,wind);
        float density=vapour(p);
        float cover=smoothstep(.455-.2*overcast,.504-.13*overcast,density)*smoothstep(.023,.19,h);
        float shine=clamp(.45+3.8*(density-vapour(p+lightDir*.24)),0.,1.);
        float rim=1.-smoothstep(.48,.53,density);
        vec3 shade=mix(vec3(.29,.49,.57),vec3(.34,.19,.28),dusk);
        vec3 lit=mix(vec3(1.26,1.4,1.36),vec3(1.75,.72,.33),dusk);
        vec3 clouds=mix(shade,lit,clamp(.54*shine+.47*rim,0.,1.));
        clouds=mix(clouds,vec3(.026,.046,.095)+vec3(.037,.052,.082)*shine,night);
        clouds=mix(clouds,haze*(.62+.62*shine),.88*overcast);
        col=mix(col,lit,.16*wisps*bank*(1.-night)*(1.-overcast));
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
        col=mix(col,haze,mist*(1.-.5*smoothstep(.05,.8,h)));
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
    update(time: number, { day, weather, haze }: Air) {
      uniforms.seconds.value = time;
      uniforms.night.value = day.night;
      uniforms.dusk.value = day.dusk;
      uniforms.sunDir.value.copy(day.sun);
      uniforms.moonDir.value.copy(day.moon);
      uniforms.sunSide.value.copy(day.sun).setY(0).normalize();
      uniforms.haze.value.copy(haze);
      uniforms.overcast.value = weather.overcast;
      uniforms.mist.value = weather.mist;
      uniforms.rainbow.value = weather.rainbow;
    },
  };
}
