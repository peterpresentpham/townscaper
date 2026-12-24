import * as THREE from 'three';
import { breathe, screenPass, whenReady } from '../render/prepare';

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

/** What makes one Milky Way differ from another. */
interface Shape {
  /** Where in the noise its star clouds and dust are cut from. */
  seed: THREE.Vector3;
  /** How wide the band is and how far its bright part reaches along it, as shares of the usual size. */
  size: THREE.Vector2;
  /** How far the band curves to one side, in degrees. */
  bow: number;
  /** The dark river: how far it winds, in degrees, where its bends lie, and its width. */
  river: THREE.Vector3;
  /** Above 0 the violet comes further down, below 0 the gold climbs higher. In degrees. */
  cool: number;
  /** Amount of glowing gas. */
  gas: number;
  /** A second bright cloud higher up: how far along, how far aside, and how bright. */
  knot: THREE.Vector3;
  /** The faint red cloud: how far along the band, how far aside, and how bright. */
  ember: THREE.Vector3;
}
/** The one that test pages always show. */
const usual = (): Shape => ({
  seed: new THREE.Vector3(),
  size: new THREE.Vector2(1, 1),
  bow: 0,
  river: new THREE.Vector3(1.8, 30, 1),
  cool: 0,
  gas: 1,
  knot: new THREE.Vector3(),
  ember: new THREE.Vector3(13, 25, 1),
});
/** The limits keep every one of them bright, with a golden heart and a clear dark river. */
function another(chance: () => number): Shape {
  const between = (a: number, b: number) => a + chance() * (b - a),
    side = () => (chance() < 0.5 ? -1 : 1);
  return {
    seed: new THREE.Vector3(between(0, 8), between(0, 8), between(0, 8)),
    size: new THREE.Vector2(between(0.8, 1.35), between(0.85, 1.3)),
    bow: between(-6, 6),
    river: new THREE.Vector3(between(1, 3.6), between(0, 360), between(0.7, 1.35)),
    cool: between(-7, 6),
    gas: between(0.4, 1.8),
    knot: new THREE.Vector3(between(22, 44), between(-3, 3), between(0, 0.34)),
    ember: new THREE.Vector3(between(2, 34), side() * between(18, 28), between(0, 1)),
  };
}

/** The picture is painted in this many upright strips, one per frame, so that a new one never holds up the game. */
const STRIPS = 96;

/** Glowing star clouds with dark lanes of dust. With `chance` every picture is another one. */
export function createMilkyWay(renderer: THREE.WebGLRenderer, noise: THREE.Texture, chance?: () => number) {
  const target = new THREE.WebGLRenderTarget(6144, 1408, { depthBuffer: false, type: THREE.HalfFloatType });
  target.texture.wrapS = THREE.RepeatWrapping;
  target.scissorTest = true;
  const shape = () => (chance ? another(chance) : usual());
  const uniforms = Object.fromEntries(Object.entries(shape()).map(([key, value]) => [key, { value }]));
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { ...uniforms, noise: { value: noise } },
    vertexShader: `
      varying vec2 at;
      void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      precision highp sampler3D;
      varying vec2 at;
      uniform sampler3D noise;
      uniform vec3 seed, river, knot, ember;
      uniform vec2 size;
      uniform float bow, cool, gas;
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
        vec3 q=g+seed;
        // Everything is bent by slow swirls, so nothing runs straight.
        vec3 w=q+.10*(vec3(cloudy(q*1.7),cloudy(q*1.7+.37),cloudy(q*1.7+.71))-.5);
        // Brightest at the heart. It thins out upwards, and nothing is left of it high in the sky.
        float heart=exp(-pow(along/(17.*size.y),2.)), near=exp(-pow(along/(40.*size.y),2.)), here=smoothstep(82.,22.,abs(along));
        float bend=side+9.*(cloudy(q*1.1+.2)-.5)-bow*along*along/2500.;
        float width=(2.7+2.7*near+2.6*heart)*size.x;
        float band=exp(-pow(abs(bend)/width,1.7));
        // Billowing star clouds with crisp edges.
        float clumps=smoothstep(.34,.66,cloudy(w*2.6+.4)), crumbs=smoothstep(.26,.74,cloudy(w*5.5+.15));
        float glow=band*(.10+.26*near+.24*heart)*(.30+.90*clumps*(.60+.50*crumbs));
        // A ridge of light along the middle gives it body.
        float ridge=exp(-pow(bend/(width*.55),2.));
        glow+=ridge*(.10+.42*near+.62*heart)*pow(clumps,1.4)*(.35+.95*crumbs*crumbs);
        glow+=.30*exp(-pow(along/11.,2.)-pow(bend/5.2,2.))*(.35+.9*crumbs);
        glow+=knot.z*exp(-pow((along-knot.x)/8.,2.)-pow((bend-knot.y)/4.6,2.))*(.35+.9*crumbs);

        // A dark river of dust splits it, and frays into threads on both sides.
        float path=bend+.4-river.x*sin(radians(along*5.+river.y));
        float stream=exp(-pow(path/((1.1+2.2*cloudy(w*4.3))*river.z),2.));
        float torn=smoothstep(.40,.62,cloudy(w*5.7+.6));
        float fingers=smoothstep(.50,.84,threads(w*2.6+.15))*exp(-pow(path/6.5,2.));
        float dust=clamp(stream*(.35+.95*torn)+.85*fingers*(.4+.6*torn),0.,1.);

        // Gold at the heart, rose further up, violet where it ends and along its edges.
        vec3 gold=vec3(1.42,.70,.22), rose=vec3(1.08,.48,.70), violet=vec3(.70,.36,1.36);
        float climb=abs(along)+14.*(cloudy(w*2.9+.9)-.5)+cool;
        vec3 tone=mix(gold,rose,smoothstep(7.,24.,climb));
        tone=mix(tone,violet,max(smoothstep(13.,34.,climb),.72*smoothstep(.45,1.25,abs(bend)/width)));
        // Drifts of violet between the gold and the rose.
        tone=mix(tone,violet*1.1,.60*smoothstep(.50,.68,soft(w*3.7+.55))*smoothstep(3.,16.,climb));
        // The densest clouds are nearly white, the seams of the dust glow brown.
        tone=mix(tone,mix(vec3(1.10,.86,.74),vec3(.98,.78,1.20),smoothstep(8.,26.,climb)),.34*clumps*crumbs);
        tone=mix(tone,vec3(1.05,.46,.22),.55*smoothstep(.1,.5,dust)*smoothstep(1.,.5,dust));
        vec3 col=glow*tone*(1.-.93*dust);
        // Clouds of glowing gas beside the dust, from magenta to red.
        float lit=smoothstep(.57,.76,soft(w*6.3+.77))*(.35+.8*crumbs);
        col+=gas*lit*exp(-pow(bend/6.,2.))*(near+.25)*(1.-.6*dust)*mix(mix(vec3(.62,.10,.30),vec3(.72,.12,.10),soft(q*3.+.2)),vec3(.46,.13,.62),.6*smoothstep(8.,30.,climb))*.8;
        // One faint red cloud stands apart from the band.
        vec2 off=(vec2(along,side)-ember.xy)/vec2(5.,4.2);
        col+=vec3(.26,.050,.045)*exp(-dot(off,off))*smoothstep(.36,.62,cloudy(w*6.+.3))*.9*ember.z;
        col*=here;
        // Soft light round the foot, as if the air itself glowed there.
        col+=vec3(.150,.112,.050)*exp(-pow((along+8.)/20.,2.)-pow(side/17.,2.));
        col*=smoothstep(${SIDE.toFixed(1)},${(SIDE * 0.7).toFixed(1)},abs(side));
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const quad = screenPass(renderer, material),
    wide = target.width / STRIPS;
  let done = 0;
  /** Paints the next strip, if there is one left. */
  function work() {
    if (done >= STRIPS) return;
    target.scissor.set(done * wide, 0, wide, target.height);
    renderer.setRenderTarget(target);
    quad.render(renderer);
    renderer.setRenderTarget(null);
    done++;
  }
  const finish = () => {
    while (done < STRIPS) {
      work();
      breathe(renderer);
    }
  };
  whenReady(finish);
  return {
    texture: target.texture,
    /** Starts on another picture. Only while nobody sees it, as the old one is painted over. */
    renew() {
      if (!chance) return;
      for (const [key, value] of Object.entries(shape())) uniforms[key].value = value;
      done = 0;
    },
    work,
    /** Paints all that is left at once. */
    finish,
  };
}
export type MilkyWay = ReturnType<typeof createMilkyWay>;
