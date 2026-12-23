import * as THREE from 'three';
import type { Clouds } from './clouds';
import type { Air } from './lighting';
import { createMilkyWay } from './milkyWay';
import { chance, createNightSky, nightGLSL, type NightPlan } from './nightSky';
import { airGLSL, cloudColourGLSL, cloudsGLSL, horizonGLSL } from './skyColour';
import type { SkyMood } from './skyMood';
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
  const uniforms = {
    ...clouds.uniforms,
    ...clouds.rays,
    ...nightSky.uniforms,
    ...mood.uniforms,
    noise: { value: clouds.noise },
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
      uniform sampler3D noise;
      uniform float seconds, night, dusk, mist, rainbow, ice, scales, galaxy;
      uniform sampler2D raysBefore, raysAfter;
      uniform vec3 sunDir, moonDir;
      uniform vec2 cloudGrain;
      uniform mat4 inverseProjection;
      ${horizonGLSL}
      ${cloudsGLSL}
      ${cloudColourGLSL}
      ${nightGLSL}
      ${airGLSL}
      // High ice clouds: long combed streaks far above the rest.
      float streaks(vec3 d, float h){
        vec2 p=d.xz/(h+.11)+seconds*vec2(.0056,.0018);
        p=mat2(.86,.51,-.51,.86)*p;
        p+=.22*(texture(noise,vec3(p*.09,.1)).ra-.5);
        float comb=texture(noise,vec3(p*vec2(.055,.42),.35)).a*.6+texture(noise,vec3(p*vec2(.16,1.3),.6)).a*.4;
        float patch_=smoothstep(.47,.68,texture(noise,vec3(p*.05,.85)).a);
        return patch_*smoothstep(.40,.72,comb)*smoothstep(.02,.2,h);
      }
      vec3 raysAt(vec2 spot){
        return mix(textureLod(raysBefore,spot,0.),textureLod(raysAfter,spot,0.),cloudFade).rgb;
      }
      // Small high clouds in rows, thickest in the middle of a patch and torn at its edge.
      vec2 scalesAt(vec3 d, float h){
        vec2 p=d.xz/(h+.09)+seconds*vec2(.0084,.0026);
        p=mat2(.62,-.78,.78,.62)*p;
        float field=texture(noise,vec3(p*.045,.22)).a;
        p+=.35*(texture(noise,vec3(p*.12,.4)).ra-.5);
        float cell=texture(noise,vec3(p*vec2(.34,.20),.66)).r*.62+texture(noise,vec3(p*vec2(.62,.42),.18)).g*.38;
        float there=smoothstep(.50,.66,field)*smoothstep(.05,.24,h);
        float body=smoothstep(.62-.22*there,.86-.22*there,cell)*there;
        return vec2(body,smoothstep(.5,.85,cell));
      }
      // The clouds with their finest curls, cut at the place where the cloud really is. So they stay
      // crisp at any zoom and travel along with it.
      vec4 carved(vec3 d, vec3 light){
        float far;
        vec4 c=cloudsAt(d,3,far);
        if(c.a<.004) return vec4(0.);
        c.rgb/=c.a;
        far=c.b*72.;
        vec3 spot=vec3(d.x*far+cloudGrain.x,d.y*far+BEND*far*far,d.z*far+cloudGrain.y);
        // Curls smaller than a pixel would only flicker.
        float near=1.-smoothstep(9.,34.,far), nearer=1.-smoothstep(3.,14.,far);
        float curl=texture(noise,spot/1.2).b, crumb=texture(noise,spot/.4).b;
        float turned=curl-texture(noise,(spot+light*.035)/1.2).b, fine_=crumb-texture(noise,(spot+light*.012)/.4).b;
        float bump=near*(curl-.45)*.75+nearer*(crumb-.45)*.4;
        // Only the rim gives way, the middle of a cloud stays whole.
        c.a=smoothstep(.10,.80,c.a+bump*4.*c.a*(1.-c.a));
        c.r*=clamp(1.+near*turned*.3+nearer*fine_*.15,.6,1.4);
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
          vec3 s=throughLens(d);
          vec3 lights=galaxyAt(s)*smoothstep(.0,.20,s.y)+streakAt(d);
          col+=lights*night*fair;
          vec3 moon=moonAt(d,moonDir);
          col+=moon*night*(1.-.95*overcast)*low;
        }
        vec2 fleece=scales>.01&&h>.03?scalesAt(d,h)*vec2(min(1.,scales)*fair*(1.-.6*night),1.):vec2(0.);
        vec3 wool=mix(mix(vec3(.62,.76,.93),vec3(1.5,1.45,1.36),fleece.y),
          evening(mix(vec3(.50,.27,.47),mix(vec3(1.15,.45,.42),vec3(1.9,.72,.24),pow(.5+.5*sunFacing,2.)),fleece.y)),dusk);
        col=mix(col,mix(wool,vec3(.05,.07,.13),night),fleece.x*.72);
        float thin=streaks(d,h)*min(1.,ice)*fair*(1.-.75*night);
        vec3 iceLight=mix(vec3(1.25,1.3,1.35),mix(vec3(.95,.42,.52),vec3(1.9,.8,.36),pow(.5+.5*sunFacing,2.)),dusk);
        col=mix(col,mix(iceLight,vec3(.07,.09,.16),night),thin*(.5+.25*max(0.,ice-1.)));
        col+=warm*lit*fair*low*(9.*smoothstep(.99930,.9997,sunFacing)+1.6*pow(facing,900.));

        // Colours of the rainbow lie around the point opposite the sun.
        float ring=(acos(clamp(dot(d,-sunDir),-1.,1.))-.66)/.07;
        vec3 bow=max(vec3(0.),1.-abs(vec3(ring)-vec3(.82,.5,.2))*vec3(3.4,3.,3.4));

        if(solid>.001){
          float toLight=mix(sunFacing,dot(d,moonDir),night);
          vec3 cloud=cloudColour(c.rgb,solid,toLight,horizon,dusk,night);
          col=mix(col,cloud,solid);
        }
        // Sunbeams. The first fan out from the sun through the gaps between clouds.
        vec2 spot=cloudSpot(d);
        vec3 rays=raysAt(spot);
        float up=smoothstep(-.12,.03,sunDir.y)*lit*fair*low;
        float fan=smoothstep(.25,1.,rays.r);
        col+=mix(vec3(1.,.88,.66),vec3(1.3,.55,.20),dusk)*up*fan*fan*mix(.20*pow(facing,9.),.42*pow(facing,6.),dusk);
        // Fine streaks round the sun itself, slowly turning into one another.
        vec3 side=normalize(cross(sunDir,vec3(0.,1.,.001))), top=cross(side,sunDir);
        vec2 round_=normalize(vec2(dot(d,side),dot(d,top))+1e-5);
        float streak=.6*texture(noise,vec3(round_*.30+.41,seconds*.004)).g+.4*texture(noise,vec3(round_*.52+.63,.5+seconds*.006)).b;
        streak=smoothstep(.36,.84,streak);
        col+=warm*up*fan*streak*(.30*pow(facing,16.)+.13*pow(facing,5.))*(1.-.5*dusk);
        // The others fall from the clouds to the sea, bright against the shadows between them.
        float steep=up*smoothstep(.10,.34,sunDir.y)*min(1.,rays.b*2.2)*smoothstep(0.,.06,h);
        if(steep>.005){
          float around=0.;
          for(int i=1;i<=3;i++){
            vec2 aside=vec2(.012*float(i*i),0.);
            around+=raysAt(spot+aside).g+raysAt(spot-aside).g;
          }
          // A sky without shadows has no visible beams either.
          float broken=1.-around/6., beam=rays.g*rays.g;
          col*=1.-.58*steep*(1.-beam)*(.45+.55*facing);
          col+=warm*steep*beam*smoothstep(.04,.55,broken)*(.12+.95*pow(facing,3.));
        }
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
  const size = new THREE.Vector2();
  return {
    uniforms,
    get galaxy() {
      return nightSky.uniforms.galaxy.value;
    },
    renewGalaxy: nightSky.renew,
    /** The mirror of the sea draws the town alone. */
    show(on: boolean) {
      mesh.visible = on;
      stars.points.visible = on && uniforms.night.value > 0.01;
    },
    update(time: number, air: Air) {
      const { day, weather, haze } = air;
      mood.update(time, day.night);
      nightSky.update(time, day.night, camera);
      clouds.update(time, air, nightSky.uniforms.galaxy.value);
      stars.update(renderer.getDrawingBufferSize(size).y);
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
      uniforms.sunPower.value = day.strength * (1 - 0.55 * nightSky.uniforms.galaxy.value);
      uniforms.mist.value = weather.mist;
      uniforms.rainbow.value = weather.rainbow;
    },
  };
}
