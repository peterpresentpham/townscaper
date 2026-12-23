import { waterline } from '../environment/sea';
import { createBloom } from './bloom';
import { createSunShafts, type Sunlight } from './sunShafts';
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Dùng lại chiều sâu của cảnh để vẽ viền và bóng ở các khe, không dựng lại phố.
export function createFinish(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    samples: 2,
    depthTexture: new THREE.DepthTexture(1, 1),
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
  });
  const glow = createBloom(renderer, target.texture.type);
  const shafts = createSunShafts(renderer, camera, target);
  const quad = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: {
        high: { value: true },
        night: { value: 0 },
        murk: { value: new THREE.Vector3(1, 2, 0) },
        small: { value: glow.small },
        medium: { value: glow.medium },
        wide: { value: glow.wide },
        shafts: { value: shafts.texture },
        shaftLight: { value: new THREE.Color() },
        paint: { value: target.texture },
        depthMap: { value: target.depthTexture },
        waterHeight: { value: waterline },
        eye: { value: camera.matrixWorld },
        inverseProjection: { value: camera.projectionMatrixInverse },
        pixel: { value: new THREE.Vector2() },
      },
      depthTest: false,
      depthWrite: false,
      vertexShader: `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
    `,
      fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D paint, depthMap,small,medium,wide,shafts;
      uniform vec3 shaftLight;
      uniform bool high;
      uniform float night;
      uniform vec3 murk;
      uniform mat4 inverseProjection,eye;
      uniform float waterHeight;
      uniform vec2 pixel;
      float rawDistance(vec2 uv){
        float z = texture2D(depthMap, uv).r * 2. - 1.;
        return 1. / (inverseProjection[2].w * z + inverseProjection[3].w);
      }
      // The sea is cut off by the far plane, just below the sky. Flatten everything out
      // there into one backdrop, or the cut is mistaken for an edge and drawn as a line.
      float backdrop;
      float distanceAt(vec2 uv){ return min(rawDistance(uv), backdrop); }
      void main(){
        float far = 1. / (inverseProjection[2].w + inverseProjection[3].w);
        backdrop = .8 * far;
        float raw = rawDistance(vUv);
        float d = min(raw, backdrop);
        float unit = 2. * inverseProjection[1].y * d * pixel.y;
        // At grazing angles the continuous water surface spans many depth units per
        // pixel. Reconstruct its height to keep ink on architecture, not the horizon.
        vec3 viewRay=(inverseProjection*vec4(vUv*2.-1.,1.,1.)).xyz;
        float rise=(mat3(eye)*viewRay).y;
        float worldY=eye[3].y + raw*rise;
        bool seaPixel=abs(worldY-waterHeight)<.004+.00012*raw;
        // Depth is sampled off the pixel centre, by up to .7 px at some window sizes. Accept that
        // error only where every neighbour is water too, so quays keep their outline.
        vec2 riseStep=2.*vec2(eye[0].y*inverseProjection[0].x, eye[1].y*inverseProjection[1].y);
        float slack=1.8*inverseProjection[1].y*pixel.y;
        // Walking puts the near plane very close, which rounds far depths coarsely.
        float nearPlane=1./(inverseProjection[3].w-inverseProjection[2].w);
        float rounding=4e-7*abs(rise)/nearPlane;
        bool openWater=abs(worldY-waterHeight)<.004+slack*raw+rounding*raw*raw;
        float closeUp=1.-smoothstep(.003,.013,unit);
        float ink = 0., shade = 0., fold=0.;
        // Cặp mẫu đối xứng triệt tiêu độ dốc trên mặt phẳng.
        int taps=high?16:8;
        for(int i=0; i<16; i++){
          if(i>=taps)break;
          float a = float(i)*2.39996323;
          vec2 dir = vec2(cos(a), sin(a)) * pixel;
          if(i<4 && !seaPixel){
            vec2 near=vec2(rawDistance(vUv+dir*1.12),rawDistance(vUv-dir*1.12));
            vec2 height=eye[3].y+near*(rise+vec2(1.,-1.)*1.12*dot(riseStep,dir));
            openWater=openWater && all(lessThan(abs(height-waterHeight),.004+slack*near+rounding*near*near));
            float aDepth=min(near.x,backdrop)-d;
            float bDepth=min(near.y,backdrop)-d;
            ink=max(ink,max(aDepth,bDepth));
            // Signed slope change identifies sharp creases without a normal pass.
            fold=max(fold,abs(atan(aDepth/unit)+atan(bDepth/unit)));
          }
          // Distribute samples inside the footprint instead of stacking them on its rim.
          float fraction=(float(i)+.55)/float(taps);
          float radius=min(1.18,unit*mix(64.,26.,closeUp));
          float r=max(1.5*unit,radius*fraction);
          vec2 offset = dir * r / unit;
          vec2 border=min(vUv,1.-vUv);
          if(any(greaterThan(abs(offset),border))) continue;
          vec2 delta = d - vec2(distanceAt(vUv + offset), distanceAt(vUv - offset));
          vec2 slope = delta / sqrt(delta * delta + r*r);
          slope *= 1. - smoothstep(.7, 2., max(abs(delta.x), abs(delta.y)));
          shade += max(0., slope.x + slope.y - .08)*(1.-.72*fraction*closeUp);
        }
        shade *= 1. - smoothstep(.7, .78, raw / far);
        vec4 painted = texture2D(paint, vUv);
        vec3 c = painted.rgb;
        // Spray, and things not quite there yet, leave less than 1: ink and shade fade with it.
        float inked = clamp(painted.a, 0., 1.);
        shade *= inked;
        if(high && closeUp>0.){
          vec3 crossSum=texture2D(paint,vUv+vec2(pixel.x,0.)).rgb+texture2D(paint,vUv-vec2(pixel.x,0.)).rgb
            +texture2D(paint,vUv+vec2(0.,pixel.y)).rgb+texture2D(paint,vUv-vec2(0.,pixel.y)).rgb;
          c+=clamp(c-.25*crossSum,-.16*c,.16*c)*.48*closeUp;
        }
        c *= exp(-shade * (high?vec3(.113,.097,.078):vec3(.148,.12,.096)));
        float contour=openWater?0.:max(smoothstep(3.*unit,9.*unit,ink),.48*smoothstep(.8,1.6,fold));
        contour*=inked*inked;
        // Outlines sink into the mist together with the walls they belong to.
        contour*=1.-murk.z*smoothstep(murk.x,murk.y,raw);
        if(high){
          vec3 halo=.39*texture2D(small,vUv).rgb+.37*texture2D(medium,vUv).rgb+.24*texture2D(wide,vUv).rgb;
          c+=halo*mix(.16,.54,night)*(1.-.62*closeUp);
          if(shaftLight.r>0.){
            // Screen the light in, so a bright sky is not burnt out.
            vec3 stream=shaftLight*texture2D(shafts,vUv).r;
            // Walls in front of the sun keep their colour instead of looking see-through.
            stream*=mix(.28,1.,step(.999999,texture2D(depthMap,vUv).r));
            c+=stream/(1.+.6*c);
          }
          vec2 edge=vUv-.5;
          c*=1.-.37*dot(edge,edge);
          c+=vec3(.003,.004,.008)*(1.-smoothstep(0.,.24,max(c.r,c.g)));
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        // Tone map first so bright trim retains a fine coloured contour.
        gl_FragColor.rgb*=1.-contour*vec3(.73,.67,.54)*mix(1.,.76,night);
        #include <colorspace_fragment>
      }
    `,
    }),
  );
  const size = new THREE.Vector2();
  return (
    scene: THREE.Scene,
    high: boolean,
    night: number,
    fog: { near: number; far: number },
    mist: number,
    sunlight: Sunlight,
    mark?: (pass: string) => void,
  ) => {
    const u = (quad.material as THREE.ShaderMaterial).uniforms;
    u.high.value = high;
    u.night.value = night;
    u.murk.value.set(fog.near, fog.far, Math.min(1, mist * 4));
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    (quad.material as THREE.ShaderMaterial).uniforms.pixel.value.set(1 / size.x, 1 / size.y);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    mark?.('bloom');
    if (high) {
      glow.render(target, night);
      u.shaftLight.value.copy(shafts.render(sunlight));
    }
    mark?.('finish');
    renderer.setRenderTarget(null);
    quad.render(renderer);
  };
}
