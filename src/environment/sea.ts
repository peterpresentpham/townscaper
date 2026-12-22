import { horizonGLSL } from './sky';
import * as THREE from 'three';
import type { Air } from './lighting';
import { S } from '../core/grid';
import type { Town } from '../core/town';

export const waterline = -1.4;
/** World units covered by the picture of the coast, and its pixels. A wide town needs more of both. */
const COAST = { extent: 64, pixels: 1024 },
  WIDE_PIXELS = 2048;
/** Clear water kept around the town in that picture. */
const COAST_MARGIN = 5;
export function createSea(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const mirror = new THREE.PerspectiveCamera();
  const target = new THREE.WebGLRenderTarget(512, 512);
  const mask = document.createElement('canvas');
  mask.width = mask.height = COAST.pixels;
  const ctx = mask.getContext('2d')!;
  const coast = new THREE.CanvasTexture(mask);
  coast.flipY = false;
  const uniforms = {
    tide: { value: 0 },
    anchors: { value: Array.from({ length: 3 }, () => new THREE.Vector2(500, 500)) },
    dark: { value: 0 },
    reflection: { value: target.texture },
    coast: { value: coast },
    coastExtent: { value: COAST.extent },
    dusk: { value: 0 },
    sunSide: { value: new THREE.Vector3() },
    haze: { value: new THREE.Color() },
    overcast: { value: 0 },
    rain: { value: 0 },
    fogged: { value: 0 },
    fogRange: { value: new THREE.Vector2(1, 2) },
  };
  const material = new THREE.ShaderMaterial({
    lights: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...uniforms },
    vertexShader: `
      #include <common>
      #include <shadowmap_pars_vertex>
      varying vec3 world;
      varying vec4 clip;
      void main(){
        vec4 worldPosition=modelMatrix*vec4(position,1.);
        vec3 transformedNormal=normalMatrix*normal;
        #include <shadowmap_vertex>
        world=worldPosition.xyz;
        clip=projectionMatrix*viewMatrix*vec4(world,1.);
        gl_Position=clip;
      }`,
    fragmentShader: `
      #include <common>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      uniform float tide,dark,dusk,rain,fogged;
      uniform vec2 anchors[3],fogRange;
      uniform sampler2D reflection,coast;
      uniform float coastExtent;
      ${horizonGLSL}
      varying vec3 world;
      varying vec4 clip;
      vec2 scatter(vec2 cell){
        vec3 q=fract(cell.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.xx+q.yz)*q.zy);
      }
      // One drop lands in each cell, somewhere new every time its ring has faded.
      float drops(vec2 p,float rate){
        vec2 cell=floor(p);
        float clock=tide*rate+scatter(cell).x*7.;
        vec2 centre=.25+.5*scatter(cell+floor(clock)*17.);
        float life=fract(clock);
        float width=max(.035,1.4*fwidth(p.x));
        float ring=1.-smoothstep(0.,width,abs(length(p-cell-centre)-.25*life));
        return ring*(1.-life)*step(scatter(cell+floor(clock)*31.).y,rain);
      }
      void main(){
        vec2 uv=.5+.5*clip.xy/clip.w;
        vec2 p=world.xz;
        float t=tide*.56;
        float r=sin(p.x*1.7+t+sin(p.y*.72))+sin(p.y*3.6-t*.72+p.x*.64);
        float w=sin(p.y*8.+t+r)+cos(p.x*2.3-p.y*4.3+t*.58)+sin(p.y*3.2+p.x);
        float nearShore=texture2D(coast,p/coastExtent+.5).r;
        float band=smoothstep(.09,.155,nearShore+.014*r)-smoothstep(.155,.26,nearShore+.014*r);
        float depth=clamp(.18+uv.y*.66+.05*sin(p.x*.18+p.y*.24)+.012*r,0.,1.);
        vec3 sea=mix(mix(vec3(.024,.12,.17),vec3(.17,.44,.48),depth),
                     mix(vec3(.009,.025,.064),vec3(.043,.103,.17),depth),dark);
        vec3 view=normalize(cameraPosition-world);
        float grazing=1.-smoothstep(.01,.21,abs(view.y));
        vec2 lookup=vec2(1.-uv.x,uv.y)+vec2(r*.0025,w*.0016)*(1.-.72*grazing);
        vec4 echo=texture2D(reflection,lookup);
        float fresnel=pow(1.-abs(view.y),3.);
        float strength=.23+.18*smoothstep(0.,.4,uv.y)+.23*fresnel;
        float sun=getShadowMask();
        vec2 sunBearing=sunSide.xz;
        vec2 facing=-view.xz/max(.001,length(view.xz));
        float alignment=dot(facing,sunBearing);
        float stripe=pow(max(0.,alignment+.0018*r),82.);
        float skyGlow=.25+.75*smoothstep(-.25,.95,alignment);
        sea=mix(sea,mix(vec3(.062,.088,.183),vec3(.72,.29,.198),depth*depth*skyGlow),dusk*.91);
        sea=mix(sea,haze*(.2+.42*depth),.72*overcast);
        sea+=(1.-.95*overcast)*dusk*stripe*vec3(.62,.23,.062)*(.14+.68*uv.y)*(.68+.13*w)*sun;
        float wave=sin(p.x*.75+t+sin(p.y*.52))+cos(p.y*.68-t*.83);
        float shimmer=sin(p.y*14.+p.x*3.2+t*1.6+wave*2.+sin(p.x*4.1+t))+r;
        float cloud=sin(p.x*.16+t*.11+wave*.1)*sin(p.y*.22+t*.16);
        vec3 shallows=vec3(.028,.29,.295);
        sea=mix(sea,shallows,.32*(1.-dark)*(1.-.7*overcast)*(.5+.5*cloud));
        sea*=1.+.028*wave+.012*shimmer;
        sea*=mix(vec3(.44,.56,.67),vec3(1.),sun);
        sea+=vec3(.14,.2,.21)*fresnel*(1.-dark*.8);
        sea+=vec3(.86,.94,.88)*(1.-.9*overcast)*sun*(1.-dark*.95)*smoothstep(2.78,3.,shimmer)*(.24+.21*cloud+dusk*stripe*1.46);
        float caustic=abs(sin(p.x*3.1+t+sin(p.y*2.))+sin(p.y*3.8+t*.62+.68*r));
        sea+=vec3(.11,.26,.21)*nearShore*(1.-smoothstep(.01,.22,caustic))*sun*(1.-dark);
        vec3 mist=seaMist(-view,dusk,dark);
        sea=mix(sea,mist,.80*grazing);

        sea+=vec3(.22,.42,.34)*(nearShore*.49+band*.065+smoothstep(2.84,3.,w)*.54)*(1.-dark*.85);
        float away=length(world-cameraPosition);
        if(rain>.001){
          float fine=1.-smoothstep(.03,.13,fwidth(p.x*1.7)+fwidth(p.y*1.7));
          sea+=(drops(p*1.7,1.5)+drops(p*2.6+4.3,1.9))*fine*(haze*.55+.02);
        }
        for(int i=0;i<3;i++){
          float radius=length(p-anchors[i]);
          float ring=cos(radius*12.-t*3.5+r*.55);
          sea+=vec3(.11,.21,.22)*smoothstep(.8,1.,ring)*(1.-smoothstep(.45,1.48,radius))*(1.-dark*.88);
        }
        float low=1.-smoothstep(.0,.16,abs(view.y));
        float farSea=smoothstep(44.,190.,length(world.xz));
        sea=mix(sea,mist,low*farSea);
        // The reflected roof can be much farther away than the water sample.
        // Fade only beyond the island so portrait views retain the full silhouette.
        strength*=1.-smoothstep(40.,170.,length(world-cameraPosition)-length(cameraPosition.xz));
        sea=sea*(1.-strength*echo.a)+strength*.68*echo.rgb;
        if(fogged>.001) sea=mix(sea,haze,smoothstep(fogRange.x,fogRange.y,away)*min(1.,fogged*4.));
        gl_FragColor=vec4(sea,1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  mesh.position.y = waterline;
  scene.add(mesh);
  const last = new THREE.Matrix4(),
    dir = new THREE.Vector3();
  let dirty = true,
    lastDark = -1;
  function updateCoast(town: Town) {
    let reach = 0;
    town.cells.forEach((cell, i) => {
      if (cell.t === 'bridge' || cell.t === 'water') return;
      for (const v of town.warpOf(i)(0, 0)) reach = Math.max(reach, Math.abs(v));
    });
    const extent = Math.max(COAST.extent, 2 * (reach + S + COAST_MARGIN)),
      pixels = extent > COAST.extent ? WIDE_PIXELS : COAST.pixels;
    if (mask.width !== pixels) {
      mask.width = mask.height = pixels;
      // The card keeps the first size it was given, so let go of that copy.
      coast.dispose();
    }
    uniforms.coastExtent.value = extent;
    ctx.clearRect(0, 0, pixels, pixels);
    ctx.fillStyle = 'white';
    ctx.beginPath();
    town.cells.forEach((cell, i) => {
      if (cell.t === 'bridge' || cell.t === 'water') return;
      const warp = town.warpOf(i);
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const [x, z] = warp((a * S) / 2, (b * S) / 2);
        const u = (x / extent + 0.5) * pixels,
          v = (z / extent + 0.5) * pixels;
        if (a === -1 && b === -1) ctx.moveTo(u, v);
        else ctx.lineTo(u, v);
      }
      ctx.closePath();
    });
    ctx.shadowBlur = (13 * pixels * COAST.extent) / (COAST.pixels * extent);
    ctx.shadowColor = 'white';
    ctx.fill();
    coast.needsUpdate = true;
    dirty = true;
  }
  function draw(now: number, { day, weather, haze, fog }: Air, moving: boolean) {
    const { night } = day;
    uniforms.tide.value = now * 0.001;
    uniforms.dark.value = night;
    uniforms.dusk.value = day.dusk * (1 - night);
    uniforms.sunSide.value.copy(day.sun).setY(0).normalize();
    uniforms.haze.value.copy(haze);
    uniforms.overcast.value = weather.overcast;
    uniforms.rain.value = weather.rain;
    uniforms.fogged.value = weather.mist;
    uniforms.fogRange.value.set(fog.near, fog.far);
    camera.updateMatrixWorld();
    if (
      !dirty &&
      !moving &&
      mirror.far === camera.far &&
      mirror.fov === camera.fov &&
      last.equals(camera.matrixWorld) &&
      Math.abs(lastDark - night) < 0.01 &&
      mirror.aspect === camera.aspect
    )
      return;
    last.copy(camera.matrixWorld);
    lastDark = night;
    dirty = false;
    const scale = Math.min(0.5, 1250 / renderer.domElement.width);
    target.setSize(Math.ceil(renderer.domElement.width * scale), Math.ceil(renderer.domElement.height * scale));
    mirror.copy(camera);
    mirror.position.y = 2 * waterline - camera.position.y;
    camera.getWorldDirection(dir);
    dir.y *= -1;
    mirror.up.set(0, -1, 0);
    mirror.lookAt(dir.add(mirror.position));
    const background = scene.background,
      shadow = renderer.shadowMap.needsUpdate;
    scene.background = null;
    mesh.visible = false;
    renderer.shadowMap.needsUpdate = false;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(target);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    renderer.shadowMap.needsUpdate = shadow;
    mesh.visible = true;
    scene.background = background;
  }
  function moorings(positions: THREE.Vector3[]) {
    uniforms.anchors.value.forEach((anchor, i) => anchor.set(positions[i]?.x ?? 500, positions[i]?.z ?? 500));
  }
  return { draw, updateCoast, moorings };
}
