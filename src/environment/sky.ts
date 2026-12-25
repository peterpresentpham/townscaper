import * as THREE from 'three';
import { cloudlight, type Clouds } from './clouds';
import { FIRM } from './cloudShape';
import { highCloudsGLSL } from './highClouds';
import type { Air } from './lighting';
import { createLightning } from './lightning';
import { createMeteors } from './meteors';
import { createMilkyWay } from './milkyWay';
import { createBowPlace } from './rainbow';
import { chance, createNightSky, nightGLSL, type NightPlan } from './nightSky';
import { airGLSL, cloudColourGLSL, cloudsGLSL, horizonGLSL } from './skyColour';
import { facing } from './nightLens';
import type { SkyMood } from './skyMood';
import { sunbeamsGLSL } from './skyRays';
import { createStars } from './stars';

export function createSky(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  clouds: Clouds,
  mood: SkyMood,
  plan: NightPlan,
) {
  const nightSky = createNightSky(createMilkyWay(renderer, clouds.noise, plan.varied ? chance : undefined), plan);
  const bow = createBowPlace(),
    lightning = createLightning(scene, chance);
  const uniforms = {
    ...clouds.uniforms,
    ...clouds.high,
    ...clouds.rays,
    ...nightSky.uniforms,
    ...mood.uniforms,
    noise: { value: clouds.noise },
    domes: clouds.domes,
    inverseProjection: { value: camera.projectionMatrixInverse },
    eye: { value: camera.matrixWorld },
    seconds: { value: 0 },
    night: { value: 0 },
    dusk: { value: 0 },
    sunSide: { value: new THREE.Vector3() },
    haze: { value: new THREE.Color() },
    overcast: { value: 0 },
    sunPower: { value: 1 },
    mist: { value: 0 },
    rainbow: { value: 0 },
    bowSun: { value: bow.sun },
    spark: { value: lightning.spark },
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
      precision highp sampler3D;
      varying vec3 sight;
      uniform sampler3D noise, domes;
      uniform float seconds, night, dusk, mist, rainbow, galaxy;
      uniform vec3 bowSun;
      uniform vec4 spark;
      uniform vec3 sunDir, moonDir;
      uniform vec2 cloudGrain;
      uniform mat4 inverseProjection;
      ${horizonGLSL}
      ${cloudsGLSL}
      ${cloudColourGLSL}
      ${nightGLSL}
      ${airGLSL}
      ${highCloudsGLSL}
      ${sunbeamsGLSL}
      // x: curls, y: wisps, z: which side of the curls is lit, w: crumbs. All repeat within REPEAT in clouds.ts.
      vec4 curlsAt(vec3 d, float far, vec3 light){
        vec3 spot=vec3(d.x*far+cloudGrain.x,d.y*far+BEND*far*far,d.z*far+cloudGrain.y);
        vec2 curl=texture(noise,spot/1.2).ba;
        return vec4(curl.x,texture(domes,spot.zxy/2.4).a,curl.x-texture(noise,(spot+light*.035)/1.2).b,texture(domes,spot.yzx/.8).a);
      }
      // The clouds with their finest curls, cut at the place where the cloud really is. So they stay
      // crisp at any zoom and travel along with it.
      vec4 carved(vec3 d, vec3 light){
        float far;
        vec4 c=cloudsAt(d,3,far);
        if(c.a<.004) return vec4(0.);
        c.rgb/=c.a;
        far=c.b*72.;
        // Curls smaller than a pixel would only flicker.
        float near=1.-smoothstep(9.,34.,far), nearer=1.-smoothstep(3.,14.,far);
        // The curls are looked up on two shells, one before the cloud and one behind it. At the exact distance
        // they would follow every bulge, and draw rings round it like the lines on a map.
        float shell=log2(max(far,.5)), part=fract(shell);
        vec4 fine_=mix(curlsAt(d,exp2(floor(shell)),light),curlsAt(d,exp2(floor(shell)+1.),light),part);
        float bump=near*((fine_.x-.45)*.6+(fine_.y-.5)*.8)+nearer*(fine_.w-.45)*.5;
        // Only the rim gives way, the middle of a cloud stays whole. Each picture needs this on its own:
        // a cloud that is still fading in is half solid all over, and would be engraved all over.
        // The same goes for a thin veil.
        c.a=dot(smoothstep(${FIRM[0].toFixed(2)},${FIRM[1].toFixed(2)},solidThen+bump*4.*solidThen*(1.-solidThen)*edgeThen),share);
        // A closed grey sky is smoother.
        near*=1.-.65*overcast;
        nearer*=1.-.65*overcast;
        c.r*=clamp(1.+near*(fine_.z*.3+(fine_.x-.45)*.15)+nearer*(fine_.w-.45)*.15,.5,1.5);
        c.g*=clamp(1.+near*(fine_.x-.45)*.2+nearer*(fine_.w-.45)*.12,.6,1.4);
        return c;
      }
      void main(){
        vec3 d=normalize(sight);
        float h=max(0.,d.y);
        d=normalize(vec3(d.x,h,d.z));
        float fair=1.-overcast, sunFacing=dot(d,sunDir), lit=1.-night;
        vec3 horizon=seaMist(d,dusk,night);
        // Without a moon the deep night reaches further down.
        vec3 air=mix(horizon,airAt(d,h),mix(smoothstep(0.,.17,h),1.-exp(-h*17.),night*galaxy));
        air=mix(air,haze*(.8+.3*smoothstep(.12,.88,h)),.85*overcast*smoothstep(0.,.17,h));

        vec4 c=carved(d,normalize(mix(sunDir,moonDir,night)));
        float solid=c.a*smoothstep(0.,.03,h);

        vec3 col=air;
        float low=smoothstep(-.02,.03,d.y);
        vec3 warm=mix(vec3(1.,.86,.62),vec3(1.3,.46,.13),dusk);
        float facing=max(0.,sunFacing);
        // The air itself glows round the sun, ever brighter towards it.
        col+=warm*lit*fair*low*(.02*pow(facing,4.)+.11*pow(facing,22.)+.42*pow(facing,150.));
        if(night>.001 && h>.004){
          float here;
          vec3 s=throughLens(d,here);
          vec3 lights=galaxyAt(s)*here*smoothstep(.0,.20,s.y)+auroraAt(d);
          col+=lights*night*fair;
          vec3 moon=moonAt(d,moonDir);
          col+=moon*night*(1.-.95*overcast)*low;
        }
        vec4 high=highClouds(d,h,mix(sunDir,moonDir,night),mix(sunFacing,dot(d,moonDir),night));
        col=mix(col,high.rgb,high.a*fair*smoothstep(.012,.075,h));
        col+=warm*lit*fair*low*(9.*smoothstep(.99930,.9997,sunFacing)+1.6*pow(facing,900.));

        // Colours of the rainbow lie around the point opposite the sun, see rainbow.ts.
        float ring=(acos(clamp(dot(d,-bowSun),-1.,1.))-.66)/.07;
        vec3 bow=max(vec3(0.),1.-abs(vec3(ring)-vec3(.82,.5,.2))*vec3(3.4,3.,3.4));

        if(solid>.001){
          float toLight=mix(sunFacing,dot(d,moonDir),night);
          vec3 cloud=cloudColour(c.rgb,solid,toLight,horizon,dusk,night);
          col=mix(col,cloud,solid);
        }
        // Lightning lights the clouds round it, most of all where they are thin.
        if(spark.w>.002){
          float off=acos(clamp(dot(d,spark.xyz),-1.,1.));
          col+=vec3(.50,.56,.95)*spark.w*(.55*exp(-off*off*60.)+.22*exp(-off*off*9.))*(.35+.9*mix(.5,c.r,solid))*smoothstep(0.,.05,h);
        }
        col=sunbeams(col,d,h,warm,facing,low);
        col+=bow*rainbow*lit*.34*smoothstep(0.,.05,h);
        col=mix(col,haze,mist*(1.-.5*smoothstep(.05,.8,h)));
        gl_FragColor=vec4(col,1.);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 100;
  scene.add(mesh);
  const veil = { value: 1 },
    { seconds, night, moonDir } = uniforms;
  const stars = createStars(scene, clouds, { ...nightSky.uniforms, seconds, night, moonDir, veil });
  const meteors = createMeteors(scene, clouds, { night, veil, moonDir }, chance);
  const size = new THREE.Vector2();
  let last = 0;
  return {
    uniforms,
    get galaxy() {
      return nightSky.uniforms.galaxy.value;
    },
    get galaxyTonight() {
      return nightSky.galaxyTonight;
    },
    renewGalaxy: nightSky.renew,
    /** Call when it flashes. */
    strike: lightning.strike,
    /** The mirror of the sea draws the town alone. */
    show(on: boolean) {
      mesh.visible = on;
      stars.points.visible = on && uniforms.night.value > 0.01;
      meteors.show(on);
      lightning.show(on);
    },
    update(time: number, air: Air) {
      const { day, weather, haze } = air;
      mood.update(time, day.night);
      nightSky.update(time, day.night, camera, weather);
      // A shower wants an open sky, as the Milky Way does.
      clouds.update(time, air, Math.max(nightSky.uniforms.galaxy.value, weather.meteors * day.night), camera);
      renderer.getDrawingBufferSize(size);
      stars.update(size.y);
      const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
      const passed = THREE.MathUtils.clamp(time - last, 0, 0.1);
      meteors.update(passed, day.night, weather.meteors, facing(camera), half, size);
      lightning.update(passed, facing(camera), half, size);
      last = time;
      veil.value = (1 - weather.overcast) * (1 - weather.mist);
      uniforms.seconds.value = time;
      uniforms.night.value = day.night;
      uniforms.dusk.value = day.dusk;
      uniforms.sunDir.value.copy(day.sun);
      uniforms.moonDir.value.copy(day.moon);
      uniforms.sunSide.value.copy(day.sun).setY(0).normalize();
      uniforms.haze.value.copy(haze);
      uniforms.overcast.value = weather.overcast;
      // Hardly any moonlight reaches the clouds on a Milky Way night.
      uniforms.sunPower.value = cloudlight(day.night) * (1 - 0.55 * nightSky.uniforms.galaxy.value);
      uniforms.mist.value = weather.mist;
      uniforms.rainbow.value = bow.update(passed, weather.rainbow, day.sun);
    },
  };
}
