import { horizonGLSL } from './sky';
import * as THREE from 'three';
import { S, type Town } from '../core/town';

export const waterline = -1.4;
const extent = 64;
export function createSea(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const mirror = new THREE.PerspectiveCamera();
  const target = new THREE.WebGLRenderTarget(512, 512);
  const mask = document.createElement('canvas');
  mask.width = mask.height = 1024;
  const ctx = mask.getContext('2d')!;
  const coast = new THREE.CanvasTexture(mask);
  coast.flipY = false;
  const uniforms = {
    tide: { value: 0 },
    anchors: { value: Array.from({ length: 3 }, () => new THREE.Vector2(500, 500)) },
    dark: { value: 0 },
    reflection: { value: target.texture },
    coast: { value: coast },
    dusk: { value: 0 },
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
      uniform float tide,dark,dusk;
      uniform vec2 anchors[3];
      uniform sampler2D reflection,coast;
      ${horizonGLSL}
      varying vec3 world;
      varying vec4 clip;
      void main(){
        vec2 uv=.5+.5*clip.xy/clip.w;
        vec2 p=world.xz;
        float t=tide*.56;
        float r=sin(p.x*1.7+t+sin(p.y*.72))+sin(p.y*3.6-t*.72+p.x*.64);
        float w=sin(p.y*8.+t+r)+cos(p.x*2.3-p.y*4.3+t*.58)+sin(p.y*3.2+p.x);
        float nearShore=texture2D(coast,p/64.+.5).r;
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
        vec2 sunBearing=normalize(vec2(8.,-38.));
        vec2 facing=-view.xz/max(.001,length(view.xz));
        float alignment=dot(facing,sunBearing);
        float stripe=pow(max(0.,alignment+.0018*r),82.);
        float skyGlow=.25+.75*smoothstep(-.25,.95,alignment);
        sea=mix(sea,mix(vec3(.062,.088,.183),vec3(.72,.29,.198),depth*depth*skyGlow),dusk*.91);
        sea+=dusk*stripe*vec3(.62,.23,.062)*(.14+.68*uv.y)*(.68+.13*w)*sun;
        float wave=sin(p.x*.75+t+sin(p.y*.52))+cos(p.y*.68-t*.83);
        float shimmer=sin(p.y*14.+p.x*3.2+t*1.6+wave*2.+sin(p.x*4.1+t))+r;
        float cloud=sin(p.x*.16+t*.11+wave*.1)*sin(p.y*.22+t*.16);
        vec3 shallows=vec3(.028,.29,.295);
        sea=mix(sea,shallows,.32*(1.-dark)*(.5+.5*cloud));
        sea*=1.+.028*wave+.012*shimmer;
        sea*=mix(vec3(.44,.56,.67),vec3(1.),sun);
        sea+=vec3(.14,.2,.21)*fresnel*(1.-dark*.8);
        sea+=vec3(.86,.94,.88)*sun*(1.-dark*.95)*smoothstep(2.78,3.,shimmer)*(.24+.21*cloud+dusk*stripe*1.46);
        float caustic=abs(sin(p.x*3.1+t+sin(p.y*2.))+sin(p.y*3.8+t*.62+.68*r));
        sea+=vec3(.11,.26,.21)*nearShore*(1.-smoothstep(.01,.22,caustic))*sun*(1.-dark);
        vec3 mist=seaMist(-view,dusk,dark);
        sea=mix(sea,mist,.80*grazing);

        sea+=vec3(.22,.42,.34)*(nearShore*.49+band*.065+smoothstep(2.84,3.,w)*.54)*(1.-dark*.85);
        for(int i=0;i<3;i++){
          float radius=length(p-anchors[i]);
          float ring=cos(radius*12.-t*3.5+r*.55);
          sea+=vec3(.11,.21,.22)*smoothstep(.8,1.,ring)*(1.-smoothstep(.45,1.48,radius))*(1.-dark*.88);
        }
        float haze=1.-smoothstep(.0,.16,abs(view.y));
        float farSea=smoothstep(44.,190.,length(world.xz));
        sea=mix(sea,mist,haze*farSea);
        // The reflected roof can be much farther away than the water sample.
        // Fade only beyond the island so portrait views retain the full silhouette.
        strength*=1.-smoothstep(40.,170.,length(world-cameraPosition)-length(cameraPosition.xz));
        sea=sea*(1.-strength*echo.a)+strength*.68*echo.rgb;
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
    ctx.clearRect(0, 0, 1024, 1024);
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
        const u = (x / extent + 0.5) * 1024,
          v = (z / extent + 0.5) * 1024;
        if (a === -1 && b === -1) ctx.moveTo(u, v);
        else ctx.lineTo(u, v);
      }
      ctx.closePath();
    });
    ctx.shadowBlur = 13;
    ctx.shadowColor = 'white';
    ctx.fill();
    coast.needsUpdate = true;
    dirty = true;
  }
  function draw(now: number, night: number, sunset: boolean, moving: boolean) {
    uniforms.tide.value = now * 0.001;
    uniforms.dark.value = night;
    uniforms.dusk.value = sunset ? 1 - night : 0;
    camera.updateMatrixWorld();
    if (
      !dirty &&
      !moving &&
      mirror.far === camera.far &&
      mirror.fov === camera.fov &&
      last.equals(camera.matrixWorld) &&
      lastDark === night &&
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
