import type { Vec3 } from './kit';

/** A wall keeps the number of its house between `Lime` and this far above it. */
export const HOUSE_SPAN = 0.4;

/** Share of the houses whose plaster has come off in places. */
const WORN = 0.24;

const linear = (...rgb: Vec3) => `vec3(${rgb.map((n) => n.toFixed(3)).join()})`;
const BRICK = linear(0.36, 0.13, 0.075),
  MORTAR = linear(0.42, 0.34, 0.26),
  MOSS = linear(0.085, 0.15, 0.04),
  SHELLS = linear(0.62, 0.6, 0.52);

/**
 * What sun, rain and salt water do to walls and quays. All of it fades out from afar, where it would only
 * make the clean colours of the town look dirty. Needs `soft`, `blocks` and `pigment`.
 */
export const agingGLSL = `
  // 1 close by, 0 where a pixel covers more than the marks are wide.
  float closeTo(vec3 at){ vec3 w=fwidth(at); return 1.-smoothstep(.010,.042,max(w.x,max(w.y,w.z))); }

  vec3 agedWall(vec3 paint, vec3 at, vec2 along, vec2 blur, float house){
    float near=closeTo(at);
    if(near<=0.) return paint;
    vec3 shift=vec3(house*7.3,0.,house*3.1);
    vec4 spread=texture(noise,at*.17+shift);
    float broad=spread.a-.5, cloudy=1.3*(spread.g-.42);
    // Rain runs straight down, so its marks are long and narrow.
    float runs=soft(vec3(at.x*.9,at.y*.055,at.z*.9)+shift)-.5;
    // Lime wash dries in lighter and darker clouds, and pales where the sun gets at it.
    vec3 chalk=mix(paint,vec3(dot(paint,vec3(.3,.5,.2))),.13)*1.10+.006;
    vec3 c=mix(paint,chalk,near*clamp(.32+1.5*broad+.035*(at.y-4.),0.,1.));
    c*=1.+near*(.30*cloudy+.20*runs);
    // Damp climbs up from the street.
    float rim=.62+1.5*cloudy+.9*runs;
    float damp=near*(1.-smoothstep(rim-.42,rim+.20,at.y))*step(0.,at.y);
    c*=mix(vec3(1.),vec3(.76,.80,.78),damp);

    float worn=fract(house*61.7);
    if(worn<${WORN.toFixed(2)}){
      // Plaster comes off low down first, in patches with a broken edge.
      float bare=soft(at*.21+shift+.37)-.010*at.y-.690;
      if(bare>-.09) bare+=.10*(soft(at*1.9+shift)-.5)+.035*(soft(at*5.3)-.5);
      float thin=max(fwidth(bare),.002);
      float gone=near*smoothstep(-thin,thin,bare);
      vec4 b=blocks(along/vec2(.27,.095),vec2(.028,.075),blur/vec2(.27,.095));
      vec3 brick=${BRICK}*(.72+.62*b.w);
      brick=mix(brick,paint*.75,step(.86,b.w)*.5);
      brick=mix(brick,${MORTAR},b.z*.8);
      // The coat of plaster is thick: it throws a little shade and shows a pale edge.
      brick*=1.-.45*(1.-smoothstep(0.,.018,bare));
      c=mix(c,c*1.12+.03,near*smoothstep(-.016,-.004,bare)*(1.-gone));
      c=mix(c,brick,gone);
    }
    return c;
  }

  // Stone by the sea. "wetness" tells how dark and shiny the water has left it.
  vec3 soakedStone(vec3 paint, vec3 at, out float wetness){
    float lump=soft(at*.55)-.5, fine=.7*soft(at*2.1)+.3*soft(at*6.7)-.5;
    float high=at.y+.22*lump+.10*fine;
    wetness=1.-smoothstep(-1.04,-.86,high);
    vec3 c=paint*mix(vec3(1.),vec3(.60,.63,.66),wetness);
    float near=closeTo(at);
    // Salt dries white where the highest waves end.
    float salt=smoothstep(-.90,-.80,high)*(1.-smoothstep(-.78,-.60,high));
    c+=.050*near*salt*(1.+1.6*fine);
    // Weed grows as high as the tide, further up in the cracks.
    float weed=1.-smoothstep(-1.12,-1.00,high+.34*fine);
    vec3 green=${MOSS}*(.75+1.7*max(0.,fine+.35));
    c=mix(c,green,.80*weed);
    // Barnacles sit in groups just over the water.
    vec2 spot_=vec2(at.x+at.z,at.y+.31*(at.x-at.z))*21.;
    vec2 cell=floor(spot_);
    float own=pigment(cell), r=length(fract(spot_)-.3-.4*vec2(own,fract(own*17.)));
    float crowd=smoothstep(.02,.16,lump+.5*fine)*(1.-smoothstep(-1.12,-.96,at.y));
    float shell=(1.-smoothstep(.13,.24,r))*step(own,.62)*crowd*near*near;
    return mix(c,${SHELLS}*(.55+.5*fract(own*7.))*(.6+.4*smoothstep(.0,.09,r)),.85*shell);
  }
`;
