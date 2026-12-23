import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Pixels along one side of a tile. */
export const TILE = 16;

/** Where the sea lies, how far a pixel is and what counts as water. Shared with `finish.ts`, so both always agree. */
export const depthGLSL = `
  uniform sampler2D depthMap;
  uniform mat4 inverseProjection,eye;
  uniform float waterHeight;
  float distanceOf(float depth){
    float z = depth * 2. - 1.;
    return 1. / (inverseProjection[2].w * z + inverseProjection[3].w);
  }
  float farPlane(){ return 1. / (inverseProjection[2].w + inverseProjection[3].w); }
  float riseAt(vec2 uv){ return (mat3(eye)*(inverseProjection*vec4(uv*2.-1.,1.,1.)).xyz).y; }
  bool isWater(float raw, float rise){ return abs(eye[3].y + raw*rise-waterHeight)<.004+.00012*raw; }
`;

/**
 * Finds the parts of the picture with nothing but open water, or nothing but sky, as far around as shade in the
 * gaps can reach. Neither an outline nor shade can turn up there, so nobody has to look for them.
 * On a flat plane the two samples on opposite sides always cancel out.
 */
export function createCalm(renderer: THREE.WebGLRenderer, uniforms: Record<string, THREE.IUniform>, reach: number) {
  const [found, spread] = [0, 1].map(
    () =>
      new THREE.WebGLRenderTarget(1, 1, {
        depthBuffer: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      }),
  );
  const pass = (fragmentShader: string, own: Record<string, THREE.IUniform>) =>
    new FullScreenQuad(
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: own,
        vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader,
      }),
    );
  // r: all of the tile is water, g: all of it is sky.
  const look = pass(
    `
    ${depthGLSL}
    void main(){
      ivec2 size=textureSize(depthMap,0), from=ivec2(gl_FragCoord.xy)*${TILE};
      float far=farPlane();
      bool water=true, sky=true;
      for(int y=0;y<${TILE};y++) for(int x=0;x<${TILE};x++){
        ivec2 at=from+ivec2(x,y);
        if(at.x>=size.x||at.y>=size.y) continue;
        float raw=distanceOf(texelFetch(depthMap,at,0).r);
        // Shade fades out from here on, and what lies behind is flattened into one backdrop.
        water=water && raw<.7*far && isWater(raw,riseAt((vec2(at)+.5)/vec2(size)));
        sky=sky && raw>=.8*far;
        if(!water && !sky){ gl_FragColor=vec4(0.); return; }
      }
      gl_FragColor=vec4(water,sky,0.,1.);
    }`,
    uniforms,
  );
  const tiles = Math.ceil(reach / TILE);
  const widen = pass(
    `
    uniform sampler2D found;
    void main(){
      ivec2 last=textureSize(found,0)-1, here=ivec2(gl_FragCoord.xy);
      vec2 all_=vec2(1.);
      for(int y=-${tiles};y<=${tiles};y++) for(int x=-${tiles};x<=${tiles};x++)
        all_=min(all_,texelFetch(found,clamp(here+ivec2(x,y),ivec2(0),last),0).rg);
      gl_FragColor=vec4(all_,0.,1.);
    }`,
    { found: { value: found.texture } },
  );
  return {
    /** One pixel for each tile. r is above .5 where all is water, g where all is sky. */
    texture: spread.texture,
    render(width: number, height: number) {
      for (const [pass, target] of [
        [look, found],
        [widen, spread],
      ] as const) {
        target.setSize(Math.ceil(width / TILE), Math.ceil(height / TILE));
        renderer.setRenderTarget(target);
        pass.render(renderer);
      }
    },
  };
}
