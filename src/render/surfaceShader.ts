import { skyInGLSL } from '../environment/skyColour';

/** A lit pane keeps its own number between `LitGlass` and this far above it. */
export const GLOW_SPAN = 0.45;

export const surfaceVertex = (code: string) =>
  'uniform float wind; attribute vec3 pattern; varying vec3 detail, spot;\n' +
  code.replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
      detail=pattern;
      if(pattern.z>4.5 && pattern.z<5.5) transformed.x+=.036*position.y*sin(1.6*wind+.75*position.z+.6*position.x);
      if(pattern.z>8.5) transformed.xz+=vec2(.8,.6)*.10*(1.-pattern.y)*(sin(1.7*wind+2.*position.x+1.3*position.z)+.4*sin(3.1*wind+5.*position.x));
      spot=(modelMatrix*vec4(transformed,1.)).xyz;`,
  );

const declarations = `
  precision highp sampler3D;
  uniform float lamplight, awake;
  uniform sampler3D noise;
  varying vec3 detail, spot;
  #ifdef OPEN_AIR
    ${skyInGLSL}
  #endif
  float pigment(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float soft(vec3 p){ return texture(noise,p).a; }
  // Rows of blocks. xy: place inside the block, z: joint, w: a chance of its own for each block.
  vec4 blocks(vec2 p, vec2 joint, vec2 blur){
    p.x+=mod(floor(p.y),2.)*.5;
    vec2 at=fract(p), dist=min(at,1.-at);
    vec2 seam=1.-smoothstep(joint-.6*blur,joint+.6*blur,dist);
    return vec4(at,max(seam.x,seam.y),pigment(floor(p)));
  }
`;

// Runs once the painted colour is known. "tilt" is the slope of the round tiles along the pattern axes.
const colour = `
  float kind=detail.z, shine=0., fabric=0., burning=0.;
  vec2 tilt=vec2(0.);
  vec2 blur=max(fwidth(detail.xy),vec2(.0001));
  bool glass=kind>5.5 && kind<7.5;
  if(glass){
    vec2 uv=detail.xy;
    float sky=smoothstep(.12,.94,uv.y);
    diffuseColor.rgb*=.52+sky;
    // Pleated linen behind the pane. The edges pull in at the tiebacks.
    float side=min(uv.x,1.-uv.x);
    float width=.075+.135*smoothstep(.32,1.,uv.y)+.057*(1.-smoothstep(0.,.3,uv.y));
    float edgeAA=max(.003,fwidth(side));
    fabric=(1.-smoothstep(width-edgeAA,width+edgeAA,side))*(1.-smoothstep(.025,.095,edgeAA));
    float fold=.72+.21*cos(12.*side/width)+.07*cos(26.*side/width);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.47,.4)*fold,.78*fabric);
    totalEmissiveRadiance+=vec3(.145,.115,.083)*fabric*fold;
    #ifndef OPEN_AIR
      totalEmissiveRadiance+=vec3(.065,.135,.18)*(.14+.75*sky)/(1.+lamplight);
    #endif
    if(kind>6.5){
      // Homes light up one by one, each with a lamp of its own colour.
      float own=(kind-7.)/${GLOW_SPAN.toFixed(2)}, hue=fract(own*23.7);
      burning=lamplight*(1.-smoothstep(awake-.03,awake+.03,own))*(.30+.26*fract(own*41.3));
      vec3 low=mix(vec3(1.,.27,.04),vec3(1.,.46,.13),hue), high=mix(vec3(1.,.52,.13),vec3(1.,.80,.44),hue);
      totalEmissiveRadiance+=burning*(1.-.32*fabric)*mix(low,high,uv.y);
    }
  }else if(kind>7.5 && kind<8.5){
    shine=1.;
  }else if(kind>.5 && kind<1.5){
    // Clean, even paint. Walls only cool down a little towards the street, whatever the floor.
    float base=1.-smoothstep(.15,3.65,detail.y);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.79,.89),base);
  }else if(kind>.5 && kind<2.5){
    // Round tiles. Every row lies on the one below and rises towards its lower lip.
    vec2 p=detail.xy/vec2(.4,1.), foot=blur/vec2(.4,1.);
    float fade=1.-smoothstep(.22,.8,max(foot.x,foot.y));
    vec2 at=fract(p);
    float own=pigment(floor(p))-.5, other=pigment(floor(p)+37.)-.5;
    float arch=sin(3.14159*at.x);
    float valley=1.-smoothstep(.0,.34+foot.x,min(at.x,1.-at.x));
    float under=smoothstep(.70-foot.y,1.,at.y), lip=1.-smoothstep(.02,.13+foot.y,at.y);
    tilt=fade*vec2(.62*cos(3.14159*at.x),-.045);
    diffuseColor.rgb*=1.+fade*(.30*own+.10*arch-.05);
    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.12,.98,.84),vec3(.84,.80,.88),step(0.,other)),fade*min(1.,3.*abs(other)-.45)*step(.15,abs(other)));
    diffuseColor.rgb*=1.-fade*(.50*valley+.46*under)+fade*.20*lip*arch;
    shine=.16;
  }else if(kind>.5 && kind<4.5){
    bool stone=kind<3.5;
    vec2 size=stone?vec2(.73,.36):vec2(.58,.46);
    vec2 foot=blur/size;
    vec4 b=blocks(detail.xy/size,vec2(.012,.022),foot);
    float fade=1.-smoothstep(.25,1.,max(foot.x,foot.y));
    diffuseColor.rgb*=1.+fade*(.22*(b.w-.5)-.42*b.z);
    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.05,1.,.93),vec3(.93,.98,1.06),b.w),fade);
    // Stones the waves reach are darker and shine.
    float wetLine=stone?1.-smoothstep(-1.15,-.85,spot.y):0.;
    diffuseColor.rgb*=1.-.25*wetLine;
    shine=.55*wetLine;
  }
`;

const light = `
  roughnessFactor=mix(roughnessFactor,.42,shine);
  if(tilt!=vec2(0.)){
    // Slopes along the pattern, turned into a slope across the face.
    vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition);
    vec2 ux=dFdx(detail.xy), uy=dFdy(detail.xy);
    float area=dot(px,cross(py,normal));
    vec3 along=cross(py,normal), across=cross(normal,px);
    // Seen edge-on, a face has no usable slope. Dividing there would give a broken, black pixel.
    if(abs(area)>.02*length(px)*length(py)+1e-12){
      vec3 slope=(tilt.x*(along*ux.x+across*uy.x)+tilt.y*(along*ux.y+across*uy.y))/area;
      normal=normalize(normal-slope*min(1.,2./max(length(slope),1e-4)));
    }
  }
  #ifdef OPEN_AIR
    vec3 facing=inverseTransformDirection(normal,viewMatrix), sightline=normalize(spot-cameraPosition);
    if(glass){
      // Old panes are never quite flat.
      vec3 wobble=vec3(soft(spot*.9),soft(spot*.9+.37),soft(spot*.9+.71))-.5;
      vec3 pane=normalize(facing+.09*wobble);
      vec3 bounce=reflect(sightline,pane);
      vec3 level=normalize(vec3(bounce.x,abs(bounce.y)+.02,bounce.z));
      vec3 seen=skyIn(level,seaMist(level,dusk,night));
      // Below the horizon a window shows the water.
      seen=mix(seen*vec3(.42,.62,.66),seen,smoothstep(-.06,.03,bounce.y));
      float glance=1.-abs(dot(sightline,pane));
      float strength=.20+.75*pow(glance,3.);
      strength*=(1.-.45*fabric)*1./(1.+1.6*burning);
      diffuseColor.rgb*=1.-strength;
      totalEmissiveRadiance+=seen*strength;
      roughnessFactor=.16;
    }
  #endif
`;

export const surfaceFragment = (code: string) =>
  declarations +
  code
    .replace('#include <color_fragment>', '#include <color_fragment>' + colour)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + light);
