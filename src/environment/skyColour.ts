// Shader code for the colour of the sky, shared by everything that shows or reflects it.
import { bendGLSL } from './cloudShape';

// The sky, the sea and the clouds far away all fade into the same colour at the horizon.
export const horizonGLSL = `
  uniform vec3 sunSide, haze;
  uniform float overcast, blush;
  // Some evenings are golden, others crimson.
  vec3 evening(vec3 c) { return c*(1.+blush*vec3(.05,-.20,.16)); }
  vec3 seaMist(vec3 direction, float dusk, float night) {
    float west = .5+.5*dot(direction, sunSide);
    vec3 amber = mix(vec3(.40,.235,.33), vec3(1.02,.36,.10), pow(west,5.));
    amber = evening(amber);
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
    vec3 shade=mix(vec3(.125,.20,.33),vec3(.40,.56,.80),c.g);
    vec3 light=vec3(1.42,1.27,1.05);
    // Low sun: violet folds, rose flanks, gold towards the sun.
    float west=.5+.5*facing;
    shade=mix(shade,mix(vec3(.105,.085,.25),vec3(.42,.26,.50),c.g),dusk);
    vec3 low=mix(vec3(2.,.74,.36),vec3(2.4,.88,.20),west*west)*(1.-night)*(1.-night);
    light=mix(light,evening(low),dusk);
    shade=mix(shade,mix(vec3(.013,.021,.052),vec3(.045,.066,.135),c.g),night);
    light=mix(light,vec3(.20,.27,.45),night);
    // Little direct light is left while the moon takes over from the sun.
    light*=.12+.88*sunPower;
    // In front of the light we see the shaded side, away from it the bright one.
    vec3 col=shade*(1.-.36*pow(west,4.)*(1.-night))+light*c.r*(1.12-.44*west*west);
    // Thin edges in front of the light burn bright: the silver lining.
    col+=light*(.5*pow(max(0.,facing),4.)+1.7*pow(max(0.,facing),24.))*(1.-solid)*solid*(2.6+dusk);
    vec3 grey=haze*mix(.30+1.15*c.g+.9*c.r,.06+1.75*c.g+1.1*c.r,smoothstep(.75,1.,overcast));
    col=mix(col,grey,.88*overcast);
    return mix(col,air,(1.-exp(-c.b*2.))*.9);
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
  // Clear air counts as a low cloud, so the wind blows evenly across the edges.
  float farOf(vec2 sum, vec3 d){ return (sum.x*72.+.03*min(60.,distanceTo(1.7,max(0.,d.y))))/(sum.y+.03); }
  const vec2 ASIDE=vec2(.0009,.003);
  // A picture tells how far away its clouds are, but only at the place where they stood back then.
  // So guess the place, read the distance there, and guess again. \`far\` comes in and goes out better.
  vec4 blown(sampler2D picture, vec3 d, vec2 shift, int guesses, inout float far){
    for(int i=0;i<guesses;i++){
      vec2 at=cloudSpot(blownFrom(d,far,shift));
      vec2 sum=(textureLod(picture,at+ASIDE,0.).ba+textureLod(picture,at-ASIDE,0.).ba)*.5;
      far=mix(far,farOf(sum,d),i==0?1.:.7);
    }
    return textureLod(picture,cloudSpot(blownFrom(d,far,shift)),0.);
  }
  // r: direct light, g: light from the sky, b: distance, all times a: how solid it is.
  vec4 cloudsAt(vec3 d, int guesses, out float far){
    float a=min(60.,distanceTo(1.7,max(0.,d.y))), b=a;
    vec4 old=blown(cloudsBefore,d,cloudShift.xy,guesses,a), new_=blown(cloudsAfter,d,cloudShift.zw,guesses,b);
    float x=old.a*(1.-cloudFade), y=new_.a*cloudFade;
    far=(a*x+b*y+.001*b)/(x+y+.001);
    return mix(old,new_,cloudFade);
  }
  // For reflections: takes every cloud for a low one, which no ripple or window pane gives away.
  vec4 cloudsAt(vec3 d){
    float far=min(60.,distanceTo(1.7,max(0.,d.y)));
    return mix(textureLod(cloudsBefore,cloudSpot(blownFrom(d,far,cloudShift.xy)),0.),
      textureLod(cloudsAfter,cloudSpot(blownFrom(d,far,cloudShift.zw)),0.),cloudFade);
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
  vec3 skyIn(vec3 d, vec3 horizon){
    float h=d.y;
    vec3 col=mix(horizon,airAt(d,h),smoothstep(0.,.17,h));
    col=mix(col,haze*(.8+.3*smoothstep(.12,.88,h)),.85*overcast);
    vec4 c=cloudsAt(d);
    if(c.a>.01){
      float toLight=dot(d,normalize(mix(sunDir,moonDir,night)+vec3(0.,1e-3,0.)));
      col=mix(col,cloudColour(c.rgb/c.a,c.a,toLight,horizon,dusk,night),c.a*mix(.9,.42,smoothstep(.12,.6,h)));
    }
    return col;
  }
`;
