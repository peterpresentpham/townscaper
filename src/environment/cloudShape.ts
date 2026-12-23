// Shader code for the shape of the clouds, and for drawing them into a picture of the whole sky.

/** Turns a place in the picture into a direction. The way back is `cloudSpot` in skyColour.ts. */
export const pictureGLSL = `
  varying vec2 at;
  vec3 wayOf(vec2 at){
    float v=at.y*.6, up=radians(60.*v/(1.-v)), round_=(at.x-.5)*6.2831853;
    return vec3(cos(up)*cos(round_),sin(up),cos(up)*sin(round_));
  }
`;

/** The sky curves down with distance, so far clouds sink behind the horizon as real ones do. */
export const bendGLSL = `
  const float BEND=1./900.;
  // How far a ray travels before it is \`high\` above the ground, in kilometres.
  float distanceTo(float high, float rise){ return 2.*high/(rise+sqrt(rise*rise+4.*BEND*high)); }
`;

export const cloudShapeGLSL = `
  precision highp sampler3D;
  uniform sampler3D noise;
  uniform vec3 lightDir;
  uniform vec2 origin, windward;
  uniform vec4 cover;
  uniform float seconds;
  ${bendGLSL}
  // Kilometres. No cloud hangs lower than LOWEST or towers above CEILING.
  const float LOWEST=.7, CEILING=8.2, REACH=72.;
  vec3 along(vec3 d, float t){ return vec3(d.x*t,d.y*t+BEND*t*t,d.z*t); }

  // Filled in by shapeAt: how far up in its cloud a place is, and how far it stands out from the folds.
  float rising, ridge;
  float shapeAt(vec3 p, bool fine){
    vec2 q=p.xz+origin;
    // New weather comes with the wind.
    float amount=clamp(cover.x+cover.w*dot(p.xz,windward),cover.y,cover.z);
    float region=texture(noise,vec3(q/71.,.31)).a;
    float group=texture(noise,vec3(q/26.,.77)).r;
    float thick=smoothstep(.43-.3*amount,.74-.24*amount,region*.52+group*.48);
    if(thick<=.01) return 0.;
    // Every group floats at a height of its own.
    float base=LOWEST+1.1*smoothstep(.34,.66,texture(noise,vec3(q/17.,.55)).a);
    // Thick groups grow into towers, the rest stay low.
    float tall=smoothstep(.10,.75,thick)*smoothstep(.40,.64,texture(noise,vec3(q/43.,.12)).a);
    float top=mix(1.1,CEILING-LOWEST-1.1,tall*mix(1.,.3,max(0.,amount)));
    float high=p.y-base, h=high/top;
    if(h<=0.||h>=1.) return 0.;
    rising=h;
    // Round below as well as above: the billows eat into a foot that thins out slowly.
    float foot=smoothstep(-.06,.5,high);
    // Domes: the higher up, the thicker the group has to be.
    float body=1.3*(1.-exp(-1.7*thick))*foot-.42*h*h-.6*pow(h,8.);
    vec3 lift=vec3(q.x,p.y-.006*seconds,q.y);
    float billow=texture(noise,lift/7.).r;
    // Thin places dissolve altogether, or every cloud would drag a swarm of crumbs along.
    float d=body-1.32*(1.-billow)*(.64+.28*h)-.20*(1.-smoothstep(.2,.75,body));
    // The rough answer is never smaller than the fine one, or long strides would miss thin cloud.
    if(d<=-.17||!fine) return d+.17;
    float lump=texture(noise,lift/4.6).g, crumb=texture(noise,lift/1.5).g;
    ridge=.34*billow+.46*lump+.20*crumb;
    // Heads like cauliflower above, wisps torn off below.
    float curl=mix(lump*.7,1.-lump,smoothstep(.0,.45,high)), torn=mix(crumb*.8,1.-crumb,smoothstep(.1,.6,high));
    return d+.17-curl*.56-torn*.17;
  }
`;

export const cloudDrawing = `
  ${pictureGLSL}
  ${cloudShapeGLSL}
  // Long strides through clear air, short ones inside a cloud.
  const int STEPS=560;
  const float STRIDE=76., CLOSER=.15;
  // How much cloud lies between here and the light, looking further with every step.
  float throughTo(vec3 p){
    float sum=0., size=.07;
    for(int i=0;i<7;i++){
      p+=lightDir*size;
      // Far from the start the rough shape will do, less what the fine lumps would take away.
      sum+=max(0.,i<4?shapeAt(p,true):shapeAt(p,false)-.14)*size;
      size*=1.75;
    }
    return sum;
  }
  void main(){
    vec3 d=wayOf(at);
    float rise=max(0.,d.y);
    float from=distanceTo(LOWEST,rise), to=min(distanceTo(CEILING,rise),REACH);
    vec4 sum=vec4(0.);
    float clear=1.;
    float jitter=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
    // Never longer than a thin cloud, or some rows of the picture would step right over it.
    float stride=clamp((to-from)/STRIDE,.16,.40), near=stride*CLOSER, t=from+near*jitter, looked=from;
    int inside=0;
    for(int i=0;i<STEPS&&t<to;i++){
      vec3 p=along(d,t);
      if(inside==0){
        if(shapeAt(p,false)<=0.){ t+=stride; continue; }
        // Something is here: step back and look closely, but never twice at the same stretch.
        t=max(looked,t-stride+near);
        inside=7;
        continue;
      }
      float solid=shapeAt(p,true);
      inside=solid>0.?7:inside-1;
      if(solid>0.){
        float fold=smoothstep(.38,.64,ridge), up=rising;
        // Firm heads, soft and misty feet.
        float stop=exp(-min(solid,.35)*min(near,.4)*mix(26.,72.,smoothstep(.05,.4,up)));
        float shadow=throughTo(p);
        // Light bounces about inside, so deep parts dim slowly instead of going black.
        float direct=(.60*exp(-shadow*22.)+.26*exp(-shadow*6.)+.14*exp(-shadow*1.3))*(.18+.82*fold);
        // The sky lights the heads, the feet stand in the shade of all that is above them.
        float open=(.10+.90*pow(up,.7))*(.35+.65*fold);
        // The farthest melt into the mist before they reach the horizon.
        float part=clear*(1.-stop)*(1.-smoothstep(26.,64.,t));
        sum+=vec4(direct,open,t/REACH,1.)*part;
        clear*=stop;
        if(clear<.015) break;
      }
      // Hurry through the empty parts, or a long way through a cloud bank would run out of steps.
      t+=solid>0.?near:near*2.;
      looked=t;
    }
    gl_FragColor=sum;
  }
`;
