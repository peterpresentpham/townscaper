import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** The picture goes all the way along the band, and this many degrees to each side of it. */
const SIDE = 45;

/** Reading the picture. x points at the bright middle of the band, z at its pole. */
export const milkyWayGLSL = `
  uniform sampler2D milkyWay;
  vec3 milkyWayAt(vec3 g){
    float side=degrees(asin(clamp(g.z,-1.,1.)))/${SIDE.toFixed(1)};
    if(abs(side)>=1.) return vec3(0.);
    return textureLod(milkyWay,vec2(atan(g.y,g.x)/6.2831853+.5,side*.5+.5),0.).rgb;
  }
`;

/** Glowing star clouds with dark lanes of dust, drawn once. */
export function drawMilkyWay(renderer: THREE.WebGLRenderer, noise: THREE.Texture) {
  const target = new THREE.WebGLRenderTarget(4096, 1024, { depthBuffer: false, type: THREE.HalfFloatType });
  target.texture.wrapS = THREE.RepeatWrapping;
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { noise: { value: noise } },
    vertexShader: `
      varying vec2 at;
      void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      precision highp sampler3D;
      varying vec2 at;
      uniform sampler3D noise;
      float soft(vec3 p){ return texture(noise,p).a; }
      float cloudy(vec3 p){
        return .42*soft(p)+.27*soft(p*2.3+.31)+.17*soft(p*5.1+.67)+.09*soft(p*11.3+.13)+.05*soft(p*23.7+.51);
      }
      // Thin bright threads where the noise crosses its middle.
      float threads(vec3 p){
        return 1.-(.5*abs(soft(p)-.5)+.3*abs(soft(p*2.2+.4)-.5)+.2*abs(soft(p*4.7+.8)-.5))*5.;
      }
      void main(){
        float along=(at.x-.5)*360., side=(at.y*2.-1.)*${SIDE.toFixed(1)};
        vec3 g=vec3(cos(radians(side))*cos(radians(along)),cos(radians(side))*sin(radians(along)),sin(radians(side)));
        float middle=exp(-pow(along/34.,2.)), near=exp(-pow(along/95.,2.));
        float bend=side+7.*(cloudy(g*.8+.2)-.5);
        float width=mix(3.6,5.2,near)+3.2*middle;
        float band=exp(-pow(abs(bend)/width,1.55));
        float heart=exp(-pow(along/10.,2.)-pow(side/4.8,2.));
        float clumps=smoothstep(.30,.70,cloudy(g*3.1+.4));
        float grain=.75+.5*soft(g*31.);
        float glow=band*(.16+.84*near)*(.42+.80*clumps)*grain+.60*heart*(.7+.4*clumps);

        // A dark river of dust splits the bright half, with fingers reaching out of it.
        float path=bend-.5-1.5*sin(radians(along*4.+20.));
        float river=exp(-pow(path/(1.3+1.3*cloudy(g*4.1)),2.))*smoothstep(150.,40.,abs(along-15.));
        float fingers=smoothstep(.52,.86,threads(g*2.3+.15))*exp(-pow(path/5.,2.));
        float dust=clamp(river*(.55+.9*cloudy(g*7.3+.6))+.8*fingers*near,0.,1.);
        glow*=1.-.88*dust;

        vec3 cool=vec3(.40,.56,1.12), warm=vec3(1.12,.80,.66);
        vec3 col=glow*mix(cool,warm,clamp(.85*heart+.55*middle*band+.5*dust*near,0.,1.));
        // A few rosy clouds of glowing gas beside the dust.
        float gas=smoothstep(.62,.84,soft(g*5.7+.77))*band*near;
        col+=gas*vec3(.30,.07,.20);
        col*=smoothstep(${SIDE.toFixed(1)},${(SIDE * 0.7).toFixed(1)},abs(side));
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const quad = new FullScreenQuad(material);
  renderer.setRenderTarget(target);
  quad.render(renderer);
  renderer.setRenderTarget(null);
  quad.dispose();
  material.dispose();
  return target.texture;
}
