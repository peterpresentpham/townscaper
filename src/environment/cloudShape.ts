// Shader code for the shape of the clouds, and for drawing them into a picture of the whole sky.

/** Turns a place in the picture into a direction. The way back is `cloudSpot` in skyColour.ts. */
export const pictureGLSL = `
  varying vec2 at;
  vec3 wayOf(vec2 at){
    float v=at.y/1.5, up=radians(45.*v/(1.-v)), round_=(at.x-.5)*6.2831853;
    return vec3(cos(up)*cos(round_),sin(up),cos(up)*sin(round_));
  }
`;

export const cloudShapeGLSL = `
  precision highp sampler3D;
  uniform sampler3D noise;
  uniform vec3 lightDir;
  uniform vec2 origin;
  uniform float seconds, overcast;
  // Kilometres. No cloud hangs lower than LOWEST or towers above CEILING.
  const float LOWEST=.7, CEILING=7.4, REACH=72.;
  // The sky curves down with distance, so far clouds sink behind the horizon as real ones do.
  const float BEND=1./900.;
  // How far a ray travels before it is \`high\` above the ground.
  float distanceTo(float high, float rise){ return 2.*high/(rise+sqrt(rise*rise+4.*BEND*high)); }
  vec3 along(vec3 d, float t){ return vec3(d.x*t,d.y*t+BEND*t*t,d.z*t); }

  // How far the last fine sample stands out from the folds around it.
  float ridge;
  float shapeAt(vec3 p, bool fine){
    vec2 q=p.xz+origin+vec2(.055,.021)*seconds;
    float region=texture(noise,vec3(q/71.,.31)).a;
    float group=texture(noise,vec3(q/26.,.77)).r;
    float cover=smoothstep(.43-.3*overcast,.74-.24*overcast,region*.52+group*.48);
    if(cover<=.01) return 0.;
    // Every group floats at a height of its own.
    float base=LOWEST+1.1*smoothstep(.34,.66,texture(noise,vec3(q/17.,.55)).a);
    // Thick groups grow into towers, the rest stay low.
    float tall=smoothstep(.12,.8,cover)*smoothstep(.40,.66,texture(noise,vec3(q/43.,.12)).a);
    float top=mix(1.05,CEILING-LOWEST-1.1,tall*mix(1.,.3,max(0.,overcast)));
    float high=p.y-base, h=high/top;
    if(h<=0.||h>=1.) return 0.;
    // Round below as well as above: the billows eat into a foot that thins out slowly.
    float foot=smoothstep(-.06,.62,high);
    float body=min(1.,cover*1.7)*foot*(1.-pow(h,3.5));
    vec3 lift=vec3(q.x,p.y-.02*seconds,q.y);
    float billow=texture(noise,lift/8.).r;
    float d=body-1.25*(1.-billow)*(.62+.38*h);
    // The rough answer is never smaller than the fine one, or long strides would miss thin cloud.
    if(d<=-.17||!fine) return d+.17;
    float lump=texture(noise,lift/3.4).g, crumb=texture(noise,lift/1.25).b;
    ridge=smoothstep(.36,.70,.40*billow+.42*lump+.18*crumb);
    return d+.17-(1.-lump)*.42-(1.-crumb)*.13;
  }
`;

export const cloudDrawing = `
  ${pictureGLSL}
  ${cloudShapeGLSL}
  // Long strides through clear air, short ones inside a cloud.
  const int STEPS=520;
  const float STRIDE=76., CLOSER=.16;
  float throughTo(vec3 p){
    // How much cloud lies between here and the light, looking further with every step.
    float sum=0., size=.16;
    for(int i=0;i<6;i++){
      p+=lightDir*size;
      // Far from the start the rough shape will do, less what the fine lumps would take away.
      sum+=max(0.,i<3?shapeAt(p,true):shapeAt(p,false)-.12)*size;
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
        float fold=ridge;
        float stop=exp(-min(solid,.35)*min(near,.4)*34.);
        float shadow=throughTo(p);
        // Light bounces about inside, so deep parts dim slowly instead of going black.
        float direct=(.70*exp(-shadow*10.)+.21*exp(-shadow*3.)+.09*exp(-shadow*.8))*(.30+.70*fold);
        float height=clamp((p.y-LOWEST)/4.4,0.,1.);
        float open=(.18+.82*pow(height,.6))*(.42+.58*fold);
        float haze=1.-exp(-t/36.);
        // The farthest melt into the mist before they reach the horizon.
        float part=clear*(1.-stop)*(1.-smoothstep(26.,64.,t));
        sum+=vec4(direct,open,haze,1.)*part;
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
