import * as THREE from 'three';
import { breathe, screenPass, whenReady } from '../render/prepare';
import { sheetNoiseGLSL } from './sheetNoise';

const SIZE = 2048;

/** Kilometres above the sea, and how wide the painted sheet is before it repeats. */
const LAYERS = { fleece: { high: 4.2, wide: 31 }, ice: { high: 9, wide: 83 } };

/**
 * The thin clouds far above the solid ones, painted once by the graphics card on a sheet that repeats.
 * Every `seed` paints another one.
 * r: combed ice, g: small fleecy clouds in rows, b: soft torn veils, a: ripples.
 */
export function createHighClouds(renderer: THREE.WebGLRenderer, seed: number) {
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
  });
  const material = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { seed: { value: seed } },
      vertexShader: 'varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: painting,
    }),
    quad = screenPass(renderer, material);
  whenReady(() => {
    renderer.setRenderTarget(target);
    quad.render(renderer);
    breathe(renderer);
    renderer.setRenderTarget(null);
    material.dispose();
    quad.dispose();
  });
  return target.texture;
}

const painting = `
  precision highp float;
  varying vec2 at;
  uniform float seed;
  ${sheetNoiseGLSL}
  void main(){
    // Combed ice: long threads that bend together, bundled into plumes that fan out at one end.
    vec2 p=at+.075*swirl(at,vec2(3.),seed+1.)+.012*swirl(at,vec2(11.),seed+5.)+.004*swirl(at,vec2(37.),seed+7.);
    float plume=smoothstep(.45,.72,cloudy(p,vec2(3.,7.),seed+11.));
    float hair=combed(p+vec2(0.,.02*plume),vec2(5.,44.),seed+17.), fine=combed(p,vec2(13.,150.),seed+23.);
    float ice=plume*smoothstep(.34,.98,hair*.68+fine*.32+.22*plume);
    ice+=.30*smoothstep(.42,.8,cloudy(p,vec2(4.,13.),seed+29.))*smoothstep(.3,.9,hair);

    // Fleece: tufts in uneven rows, dense in the middle of a field and scattered at its edge.
    vec2 q=at+.030*swirl(at,vec2(4.),seed+41.)+.006*swirl(at,vec2(24.),seed+45.);
    float field=cloudy(q,vec2(4.,5.),seed+51.);
    float rows=.5+.5*sin(6.2831853*(q.y*19.+2.6*(cloudy(at,vec2(3.),seed+55.)-.5)*4.));
    float big=tufts(q,vec2(24.,34.),seed+61.), small_=tufts(q+.004*swirl(at,vec2(60.),seed+63.),vec2(53.,71.),seed+67.);
    float torn=cloudy(q,vec2(70.,80.),seed+71.);
    float tuft=.56*big+.30*small_+.50*(torn-.5)+.16*rows;
    float fleece=smoothstep(.0,.42,tuft-1.14+1.02*smoothstep(.28,.74,field));

    // Veils: soft banks torn along the wind, with curls at their edges.
    vec2 w=at+.055*swirl(at,vec2(5.,6.),seed+81.)+.018*swirl(at,vec2(17.,19.),seed+85.);
    float bank=cloudy(w,vec2(4.,9.),seed+91.), wisps=combed(w,vec2(14.,30.),seed+97.);
    float veil=smoothstep(.44,.86,bank+.30*(wisps-.5)+.10*(cloudy(w,vec2(48.),seed+101.)-.5));

    // Ripples: fine waves across broad fields, as sand has them.
    vec2 r=at+.040*swirl(at,vec2(5.),seed+111.)+.012*swirl(at,vec2(19.),seed+113.);
    float wave=.5+.5*sin(6.2831853*(r.x*24.+r.y*61.));
    float ripple=smoothstep(.46,.74,cloudy(r,vec2(7.,6.),seed+121.))*(.45+.55*wave)*smoothstep(.36,.66,cloudy(r,vec2(40.,70.),seed+125.)+.16*(wave-.5));
    gl_FragColor=clamp(vec4(ice,fleece,veil,ripple),0.,1.);
  }
`;

/**
 * Looking the sheet up. Needs \`noise\`, \`seconds\`, \`night\`, \`dusk\`, \`evening\` and \`distanceTo\`.
 * \`highKinds\` is how much there is of ice, fleece, veil and ripples.
 */
export const highCloudsGLSL = `
  uniform sampler2D highSheet;
  uniform vec4 highKinds;
  uniform vec2 highOrigin;
  // How much of a kind there is at a place, so the sheet is never seen to repeat.
  vec2 highField(vec2 p, float depth, vec2 amount){
    return smoothstep(.58-.42*amount,.80-.42*amount,texture(noise,vec3(p,depth)).ar);
  }
  // rgb is light, a is how much of the sky behind is hidden.
  vec4 highClouds(vec3 d, float h, vec3 light, float facing){
    float low=distanceTo(${LAYERS.fleece.high.toFixed(1)},h), top=distanceTo(${LAYERS.ice.high.toFixed(1)},h);
    vec2 a=highOrigin+d.xz*low+seconds*vec2(.085,.027), b=highOrigin*.7+d.xz*top+seconds*vec2(.12,.036);
    const mat2 TURN=mat2(.88,.47,-.47,.88), LEAN=mat2(.62,-.78,.78,.62);
    vec2 u=LEAN*a/${LAYERS.fleece.wide.toFixed(1)}, v=TURN*b/${LAYERS.ice.wide.toFixed(1)};
    vec4 near=texture2D(highSheet,u), far=texture2D(highSheet,v);
    // A step towards the light: where it gets thicker, this side lies in the shade.
    vec2 ahead=texture2D(highSheet,u+LEAN*normalize(light.xz+1e-4)*.0042).gb;
    vec2 low_=near.gb*highField(a/73.,.22,highKinds.yz), high_=far.ra*highField(b/157.,.48,highKinds.xw);
    float fleece=low_.x, veil=low_.y, ice=high_.x, ripple=high_.y;
    float thick=fleece*.92+veil*.70;
    float lit=clamp(.62+1.5*dot(near.gb-ahead,vec2(.75,.8))+.35*(1.-thick),0.,1.);
    float up=.5+.5*facing, glow=max(0.,facing);

    // Thin cloud shines through, thick cloud keeps its shade.
    vec3 bright=vec3(1.18,1.17,1.15)*(1.+.5*pow(glow,10.)), shade=vec3(.60,.71,.88);
    // Near the low sun gold, then orange, rose and at last lilac on the far side of the sky.
    vec3 fire=mix(vec3(.66,.27,.40),mix(vec3(1.35,.37,.17),vec3(2.7,.98,.17),pow(up,18.)),pow(up,2.6));
    // Once the sun is down the glow turns red and leaves the low sky last.
    fire*=mix(vec3(1.),vec3(.80,.42,.62),smoothstep(0.,.45,night));
    bright=mix(bright,evening(fire),dusk);
    shade=mix(shade,evening(mix(vec3(.17,.115,.25),vec3(.32,.13,.18),pow(up,4.))),dusk);
    vec3 moonlit=vec3(.075,.10,.185)*(1.+3.*pow(glow,24.));
    bright=mix(bright,moonlit,night*night);
    shade=mix(shade,vec3(.020,.030,.066),night);
    float dark=thick*(1.-.72*lit)*mix(.8,1.,dusk);
    float cover=1.-(1.-min(1.,thick))*(1.-.62*ice)*(1.-.5*ripple);
    vec3 col=mix(bright*(.80+.28*lit),shade,dark);
    return vec4(col,cover*mix(1.,.62,night));
  }
`;
