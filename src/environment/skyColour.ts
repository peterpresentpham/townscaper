// Shader code for the colour of the sky, shared by everything that shows or reflects it.
import { bendGLSL } from './cloudShape';

// The sky, the sea and the clouds far away all fade into the same colour at the horizon.
export const horizonGLSL = `
  uniform vec3 sunSide, haze;
  uniform float overcast, blush, drama;
  // Some evenings are golden, others crimson.
  vec3 evening(vec3 c) { return c*(1.+blush*vec3(.05,-.20,.16)); }
  vec3 seaMist(vec3 direction, float dusk, float night) {
    float west = .5+.5*dot(direction, sunSide);
    vec3 amber = mix(vec3(.40,.235,.33), vec3(1.02,.36,.10), pow(west,5.));
    // The strongest sunsets burn orange along the sea.
    amber = evening(amber)*mix(vec3(1.),vec3(1.10,.80,.52),drama);
    vec3 clear = mix(mix(vec3(.37,.60,.72)+vec3(.20,.13,.04)*pow(west,6.), amber, dusk), vec3(.034,.066,.125), night);
    return mix(clear, haze, .85*overcast);
  }
`;

/** The clear sky. Needs `sunDir`, `dusk`, `night`, `galaxy` and the horizon above. */
export const airGLSL = `
  vec3 airAt(vec3 d, float h){
    float up=1.-pow(1.-h,2.6), west=.5+.5*dot(normalize(d+vec3(0.,1e-4,0.)),sunSide);
    // Pale and bright low down, through azure, to a deep blue overhead that is deepest away from the sun.
    vec3 day=mix(vec3(.27,.57,.86),vec3(.028,.145,.50),up);
    day*=.86+.20*(.5+.5*dot(d,sunDir))+.08*(1.-up);
    // After the glow at the horizon come rose, violet and the first deep blue.
    vec3 rose=mix(vec3(.47,.23,.38),vec3(1.02,.31,.20),west*west);
    vec3 violet=mix(vec3(.17,.14,.38),vec3(.38,.17,.38),west);
    vec3 low=mix(rose,violet,smoothstep(.06,.30,h));
    low=mix(low,vec3(.05,.075,.27),smoothstep(.25,.85,h));
    // And the darker the sky above them, the brighter they seem.
    low*=mix(vec3(1.),mix(vec3(1.06,.74,.52),vec3(.62,.52,.62),smoothstep(.03,.34,h)),drama);
    vec3 dark=mix(vec3(.020,.043,.105),vec3(.004,.010,.038),up);
    return mix(mix(day,evening(low),dusk),dark*(1.-.4*galaxy),night);
  }
`;

/** Colours of the solid clouds. The sea uses it too, for their reflection. */
export const cloudColourGLSL = `
  uniform float sunPower;
  // c is the light in the cloud, already divided by how solid it is.
  vec3 cloudColour(vec3 c, float solid, float facing, vec3 air, float dusk, float night){
    // Day: cool blue folds under warm white tops.
    vec3 shade=mix(vec3(.105,.165,.285),vec3(.33,.45,.66),c.g);
    vec3 light=vec3(1.20,1.09,.93);
    // Low sun: violet folds, rose flanks, gold towards the sun.
    float west=.5+.5*facing;
    shade=mix(shade,mix(vec3(.105,.085,.25),vec3(.31,.17,.40),c.g)*(1.-.42*drama),dusk);
    vec3 low=mix(vec3(1.9,.62,.33),vec3(2.2,.74,.20),west*west)*(1.-night);
    // Once the sun is down its last light reaches the clouds from below, and turns from gold to crimson.
    low=mix(low,vec3(2.3,.42,.22),.75*smoothstep(0.,.32,night));
    light=mix(light,evening(low),dusk);
    shade=mix(shade,mix(vec3(.013,.021,.052),vec3(.045,.066,.135),c.g),night);
    light=mix(light,vec3(.20,.27,.45),night);
    // Little direct light is left while the moon takes over from the sun.
    light*=.12+.88*sunPower;
    // In front of the light we see the shaded side, away from it the bright one.
    vec3 col=shade*(1.-.36*pow(west,4.)*(1.-night))+light*c.r*mix(1.12-.44*west*west,.80+.85*pow(west,3.),dusk*(1.-night));
    // Thin edges in front of the light burn bright: the silver lining.
    col+=light*(.5*pow(max(0.,facing),4.)+1.7*pow(max(0.,facing),24.))*(1.-solid)*solid*(2.6+dusk);
    vec3 grey=haze*mix(.30+1.15*c.g+.9*c.r,.06+1.75*c.g+1.1*c.r,smoothstep(.75,1.,overcast));
    col=mix(col,grey,.88*overcast);
    return mix(col,air,(1.-exp(-c.b*1.25))*.9);
  }
`;

/** Reading the finished picture. Shared by the sky and by its reflection in the sea. */
export const cloudsGLSL = `
  uniform sampler2D cloudsBefore, cloudsAfter;
  uniform float cloudFade;
  uniform vec4 cloudShift;
  ${bendGLSL}
  // More rows near the horizon, where the clouds are small and the camera looks most.
  vec2 cloudSpot(vec3 d){
    float up=degrees(asin(clamp(d.y,0.,1.)));
    return vec2(atan(d.z,d.x)/6.2831853+.5, up/(up+60.)/.6);
  }
  // Where the cloud now seen in this direction, \`far\` kilometres away, stood when the picture was drawn.
  vec3 blownFrom(vec3 d, float far, vec2 shift){
    vec2 flat_=d.xz*far+shift;
    float high=d.y*far+BEND*far*far;
    return normalize(vec3(flat_.x,high-BEND*dot(flat_,flat_),flat_.y));
  }
  // Where a direction lies in a picture that shows only an \`area\` of the sky.
  vec2 spotIn(vec4 area, vec2 at){
    vec2 k=at-area.xy;
    // Round the back the sky goes on from the other side.
    if(area.z<1.) k.x=fract(k.x+.5*(1.-area.z))-.5*(1.-area.z);
    return k/area.zw;
  }
  // In the picture b is the distance alone, and clear air has that of the nearest cloud.
  vec4 pictured(sampler2D picture, vec4 area, vec3 d, float far, vec2 shift){
    vec4 c=textureLod(picture,spotIn(area,cloudSpot(blownFrom(d,far,shift))),0.);
    return vec4(c.rg,c.b*c.a,c.a);
  }
  // The smallest copy of a picture that distances are read from: each step halves it.
  const float SOFTEST=6.;
  // A picture tells how far away its clouds are, but only at the place where they stood back then.
  // So guess the place, read the distance there, and guess again. \`far\` comes in and goes out better.
  // \`edge\` is 1 at the outline of a firm cloud, and 0 inside it and in a thin veil.
  vec4 blown(sampler2D picture, vec4 area, vec3 d, vec2 shift, int guesses, inout float far, out float edge){
    edge=0.;
    vec2 aside=vec2(.0009,.003)*(area.z<1.?vec2(.5):vec2(1.));
    if(area.z>=1.){
      // The picture of the whole sky is up to two spans old or early, and the wind carries near clouds a long way
      // in that time. With the exact distances, neighbours at the outline of a cloud would be carried to quite
      // different places, and the sky would tear. So the further they go, the softer the distances are read.
      float wide=float(textureSize(picture,0).x)/6.2831853, blur=0.;
      vec2 at;
      for(int i=0;i<guesses;i++){
        at=cloudSpot(blownFrom(d,far,shift));
        blur=clamp(log2(1.+wide*length(shift)/max(far,.7)),0.,SOFTEST);
        far=mix(far,textureLod(picture,at,blur).b*72.,i==0?1.:.7);
      }
      at=cloudSpot(blownFrom(d,far,shift));
      edge=smoothstep(.04,.30,abs(textureLod(picture,at+aside,0.).a-textureLod(picture,at-aside,0.).a));
      return pictured(picture,area,d,far,shift);
    }
    // Close by, the wind carries a cloud so far that guessing may end anywhere, and neighbouring pixels would
    // show a spray of dots. There the line of sight is followed outwards to the first cloud it meets.
    if(length(shift)>.05*far){
      float t=distanceTo(.7,max(0.,d.y)), was=1e3;
      for(int i=0;i<14;i++){
        float gap=textureLod(picture,spotIn(area,cloudSpot(blownFrom(d,t,shift))),0.).b*72.-t;
        if(gap<=0.){ far=i==0?t:mix(t/1.19,t,was/(was-gap)); break; }
        was=gap;
        t*=1.19;
      }
    }
    for(int i=0;i<guesses;i++){
      vec2 at=cloudSpot(blownFrom(d,far,shift));
      vec2 one=textureLod(picture,spotIn(area,at+aside),0.).ba, other=textureLod(picture,spotIn(area,at-aside),0.).ba;
      far=mix(far,(one.x+other.x)*36.,i==0?1.:.7);
      edge=smoothstep(.04,.30,abs(one.y-other.y));
    }
    return pictured(picture,area,d,far,shift);
  }
  uniform sampler2D closeBefore, closeAfter;
  uniform vec4 closeAreaBefore, closeAreaAfter, closeShift;
  uniform float closeFade;
  const vec4 ALL=vec4(0.,0.,1.,1.);
  // 1 inside the part of the sky a close picture shows, fading out towards its rim.
  float within(vec4 area, vec2 at){
    if(area.z<=0.) return 0.;
    vec2 k=spotIn(area,at), rim=smoothstep(vec2(0.),vec2(.11,.05),k)*(1.-smoothstep(vec2(.89,.95),vec2(1.),k));
    return rim.x*(area.y<=0.?1.-smoothstep(.95,1.,k.y):rim.y);
  }
  // How solid the cloud is in each of the four pictures, whether its outline is here, and how much each
  // picture counts. The first two show the part in view, the others the whole sky. For \`carved\` in sky.ts.
  vec4 solidThen, edgeThen, share;
  // r: direct light, g: light from the sky, b: distance, all times a: how solid it is.
  vec4 cloudsAt(vec3 d, int guesses, out float far){
    float start=min(60.,distanceTo(1.7,max(0.,d.y)));
    vec2 at=cloudSpot(d);
    share.xy=vec2(1.-closeFade,closeFade)*vec2(within(closeAreaBefore,at),within(closeAreaAfter,at));
    share.zw=(1.-share.x-share.y)*vec2(1.-cloudFade,cloudFade);
    solidThen=edgeThen=vec4(0.);
    vec4 sum=vec4(0.), fars=vec4(start), c;
    if(share.x>.002){ c=blown(closeBefore,closeAreaBefore,d,closeShift.xy,guesses,fars.x,edgeThen.x); solidThen.x=c.a; sum+=c*share.x; }
    if(share.y>.002){ c=blown(closeAfter,closeAreaAfter,d,closeShift.zw,guesses,fars.y,edgeThen.y); solidThen.y=c.a; sum+=c*share.y; }
    if(share.z>.002){ c=blown(cloudsBefore,ALL,d,cloudShift.xy,guesses,fars.z,edgeThen.z); solidThen.z=c.a; sum+=c*share.z; }
    if(share.w>.002){ c=blown(cloudsAfter,ALL,d,cloudShift.zw,guesses,fars.w,edgeThen.w); solidThen.w=c.a; sum+=c*share.w; }
    vec4 count=share*(solidThen+.001);
    far=dot(fars,count)/dot(vec4(1.),count);
    return sum;
  }
  // For reflections: takes every cloud for a low one, which no ripple or window pane gives away.
  vec4 cloudsAt(vec3 d){
    float far=min(60.,distanceTo(1.7,max(0.,d.y)));
    return mix(pictured(cloudsBefore,ALL,d,far,cloudShift.xy),pictured(cloudsAfter,ALL,d,far,cloudShift.zw),cloudFade);
  }
`;

/** The sky with its clouds in one direction, as a mirror would show it. Needs all of the above. */
export const skyInGLSL = `
  uniform float night, dusk, galaxy;
  uniform vec3 sunDir, moonDir;
  ${horizonGLSL}
  ${airGLSL}
  ${cloudsGLSL}
  ${cloudColourGLSL}
  /* high clouds */
  vec3 skyIn(vec3 d, vec3 horizon){
    float h=d.y;
    vec3 col=mix(horizon,airAt(d,h),smoothstep(0.,.17,h));
    col=mix(col,haze*(.8+.3*smoothstep(.12,.88,h)),.85*overcast);
    #ifdef HIGH_CLOUDS
      col+=auroraAt(d)*night*(1.-overcast);
      vec3 lamp=mix(sunDir,moonDir,night);
      vec4 high=highClouds(d,h,lamp,dot(d,normalize(lamp+vec3(0.,1e-3,0.))));
      col=mix(col,high.rgb,high.a*(1.-overcast)*smoothstep(.012,.075,h));
    #endif
    vec4 c=cloudsAt(d);
    if(c.a>.01){
      float toLight=dot(d,normalize(mix(sunDir,moonDir,night)+vec3(0.,1e-3,0.)));
      col=mix(col,cloudColour(c.rgb/c.a,c.a,toLight,horizon,dusk,night),c.a*mix(.9,.42,smoothstep(.12,.6,h)));
    }
    return col;
  }
`;
