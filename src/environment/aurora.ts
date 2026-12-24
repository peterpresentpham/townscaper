import * as THREE from 'three';

/**
 * Northern lights: three curtains one behind the other. They are not marched through: each is a wavy wall, and
 * the place where the line of sight meets it is worked out directly. So their folds and rays stay sharp.
 * Needs `noise` and `seconds`.
 */
export const auroraGLSL = `
  // x: strength, y: bearing of the middle of the curtains.
  uniform vec2 aurora;
  float foldsAt(float u, float wall){
    return (texture(noise,vec3(u*.017+wall*.37,seconds*.0011,wall*.21)).a-.5)*12.
      +(texture(noise,vec3(u*.06,.5+wall*.31,seconds*.0023)).a-.5)*3.6;
  }
  vec3 auroraAt(vec3 d){
    if(aurora.x<.004 || d.y<.004) return vec3(0.);
    vec2 way=vec2(cos(aurora.y),sin(aurora.y));
    float ahead=dot(d.xz,way), side=dot(d.xz,vec2(-way.y,way.x));
    // Only that half of the sky has them, and they thin out towards its sides.
    float here=smoothstep(.12,.55,ahead/length(d.xz));
    if(here<=0.) return vec3(0.);
    vec3 sum=vec3(0.);
    for(int i=0;i<3;i++){
      float wall=float(i), away=6.+3.4*wall, s=away/ahead, u=side*s;
      for(int n=0;n<5;n++){ s=mix(s,(away+foldsAt(u,wall))/ahead,.7); u=side*s; }
      float lean=(foldsAt(u+.15,wall)-foldsAt(u-.15,wall))/.3;
      // Seen along a fold there is more light in the line of sight.
      float deep=clamp(.75/max(.2,abs(ahead-lean*side)),.6,2.4);
      float foot=.62+.5*texture(noise,vec3(u*.035,.27+wall*.3,seconds*.002)).a;
      float up=d.y*s-foot;
      // Rays: thin upright threads that wander sideways, some of them shooting up high.
      float thread=texture(noise,vec3(u*.23+seconds*.004,seconds*.011,wall*.43)).a;
      float fine=texture(noise,vec3(u*.9-seconds*.006,.3+seconds*.017,wall*.29)).a;
      float ray=smoothstep(.26,.80,.72*thread+.28*fine);
      // Whole stretches of a curtain brighten and fade.
      float awake=smoothstep(.36,.62,texture(noise,vec3(u*.021+7.*wall,.6,seconds*.0042)).a);
      // How high they reach changes only slowly along the curtain, or it would look like a bar code.
      float reach=texture(noise,vec3(u*.075,.8+wall*.19,seconds*.006)).a;
      float tall=.40+2.6*smoothstep(.36,.68,reach)*(.35+.65*ray);
      float body=smoothstep(-.03,.10,up)*exp(-max(0.,up)/tall);
      vec3 hue=mix(vec3(.10,.95,.46),vec3(.08,.55,.75),smoothstep(.25,1.1,up));
      hue=mix(hue,vec3(.50,.16,.88),smoothstep(.7,2.4,up));
      // The lower border blushes where the light is strongest.
      hue=mix(hue,vec3(.95,.30,.55),.55*ray*(1.-smoothstep(.0,.16,up)));
      sum+=hue*body*(.22+1.05*ray)*awake*deep*(1.-.24*wall);
    }
    // They light the thin air around them.
    vec3 glow=vec3(.05,.30,.20)*.16*exp(-abs(d.y-.16)*7.);
    return (sum*.62+glow)*aurora.x*here*smoothstep(.004,.05,d.y);
  }
`;

export function createAurora() {
  const uniforms = { aurora: { value: new THREE.Vector2() } };
  return {
    uniforms,
    /** They stand where the player looks when they begin, and then stay in that part of the sky. */
    update(strength: number, bearing: number) {
      const { value } = uniforms.aurora;
      if (value.x <= 0 && strength > 0) value.y = bearing;
      value.x = strength;
    },
  };
}
