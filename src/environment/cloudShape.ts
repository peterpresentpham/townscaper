// Shader code for the shape of the clouds, and for drawing them into a picture of the sky.
import { MAP } from './cloudMap';

/** How solid a cloud in the picture has to be before it shows, and to be shown as wholly solid. */
export const FIRM = [0.1, 0.8];

/** Turns a place in the picture into a direction. The way back is `cloudSpot` in skyColour.ts. */
export const pictureGLSL = `
  varying vec2 at;
  // The part of the sky this picture shows: where it starts, and its size. All of it is 0, 0, 1, 1.
  uniform vec4 area;
  vec3 wayOf(vec2 at){
    at=area.xy+at*area.zw;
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
  uniform sampler3D noise, domes;
  uniform sampler2D cloudMap;
  vec3 lightDir;
  uniform vec2 origin, windward;
  // Set by whoever draws: how grey it is, see cover in clouds.ts.
  vec4 cover;
  uniform float seconds;
  // How much there is of the clouds on the map. They thin out as a whole, and never lose their outline.
  float presence;
  ${bendGLSL}
  // Kilometres. No cloud hangs lower than LOWEST or towers above CEILING.
  const float LOWEST=.7, CEILING=8.4, REACH=72.;
  vec3 along(vec3 d, float t){ return vec3(d.x*t,d.y*t+BEND*t*t,d.z*t); }

  // The state of the sky that is drawn, and a second one it is on the way to. The value of towards is how far it has come.
  uniform vec3 lightThen[2];
  uniform vec4 coverThen[2];
  uniform float presenceThen[2], towards;
  const mat3 SLANT=mat3(.74,-.33,.58,.54,.80,-.25,-.38,.50,.78);
  // Filled in by shapeAt: how far up in its cloud a place is, and how far it stands out from the folds.
  float rising, ridge;
  // How firm the cloud is, from 0 to 1. New clouds gather from a thin veil, and old ones thin out before they go.
  float firm;
  // How much of its substance a soft cloud has, next to a firm one.
  float body;
  // Small clouds are as dense as large ones, although everything in them is thinner.
  float dense;
  // How fine the clouds here are, next to the largest. Small ones need short steps.
  float grain;
  // In clear air, at least how many kilometres it is to the next cloud.
  float vacant;
  // Grey weather is one closed layer. x: how deep inside its outline, y: how thick it is.
  vec2 deckAt(vec2 q, vec2 place){
    // It comes with the wind.
    float grey=clamp(cover.x+cover.w*dot(place,windward),cover.y,cover.z);
    float amount=grey-.9*pow(1.-grey,3.);
    float spread=texture(noise,vec3(q/71.,.31)).a*.52+texture(noise,vec3(q/26.,.77)).r*.48;
    float side=(spread-.545+.27*amount)*50.;
    float change=cover.z-cover.y, passed=clamp((grey-cover.y)/max(change,1e-3),0.,1.);
    float turning=min(1.,change*3.)*(1.-pow(abs(2.*passed-1.),6.));
    firm=mix(1.,smoothstep(0.,6.,side),turning);
    firm*=firm;
    float tall=smoothstep(.42,.57,texture(noise,vec3(q/43.,.12)).a)*mix(1.,.3,grey);
    // No tower stands alone in a sky that is only half grey.
    tall*=smoothstep(.45,.75,grey);
    return vec2(side,mix(1.6,6.5,tall*(1.-exp(-.75*max(side,0.)))));
  }
  // Above 0 inside a cloud. Below 0 it tells roughly how near the next cloud is.
  float shapeAt(vec3 p, bool fine){
    // Everything hangs on the place in the wind, never on the place of the camera: a cloud sails
    // past as it is. The wind is stronger higher up, so towers lean.
    vec2 q=p.xz+origin+windward*.12*p.y;
    vec3 lift=vec3(q.x,p.y-.007*seconds,q.y);
    // No outline runs straight, neither along nor up.
    vec2 bent=q+(texture(noise,lift*SLANT/9.).ra-.5)*mix(.25,1.1,smoothstep(.3,3.,p.y));
    vec4 map=textureLod(cloudMap,bent/${MAP.wide.toFixed(1)},0.);
    float side=(map.g-.5)*${(2 * MAP.side).toFixed(1)}, full=map.r*${MAP.top.toFixed(1)}, scale=map.a, torn=map.b;
    firm=presence;
    if(cover.z>.01){
      float mine=firm;
      vec2 deck=deckAt(bent,p.xz);
      // One turns into the other little by little. A sudden change of height or size would tear the cloud apart.
      float layer=max(smoothstep(-.7,.7,deck.x-side),smoothstep(0.,.7,deck.x)*smoothstep(0.,.3,firm-mine));
      side=mix(side,deck.x,layer);
      full=mix(full,deck.y*(1.-exp(-1.8*max(deck.x,0.))),layer);
      scale=mix(scale,1.,layer);
      torn=mix(torn,.35,layer);
      firm=mix(mine,firm,layer);
    }
    vacant=max(0.,-side-1.05);
    grain=mix(.2,.9,scale);
    if(side<=0.||firm<.004) return min(side,0.)*.2-.1;
    // Every group floats at a height of its own.
    vec2 place=texture(noise,vec3(q/17.,.55)).ra;
    float high=p.y-LOWEST-.45*smoothstep(.30,.70,place.y);
    if(high<=0.) return high*.6-.05;
    if(high>=full) return (full-high)*.6-.05;
    // Everything about a small cloud is smaller, or nothing would be left of it.
    float fit=mix(.16,1.,scale), roof=(full-high)/fit, wall=side*1.15/fit, gap=wall-roof;
    float deep=3.2*(1.-exp(-.85*max(0.,.5*(wall+roof-sqrt(gap*gap+.06)))));
    dense=pow(fit,-.6);
    rising=clamp(mix(high/full,high/(.5+3.6*scale),.45),0.,1.);
    // Heads on heads on heads, each a good deal smaller than the last. The blocks of noise are laid at a
    // slant, so no level slice through them ever comes back.
    float up=smoothstep(0.,.55*fit,high), wide=smoothstep(.15,.7,scale);
    float big=texture(domes,SLANT*lift/14.).r, medium=0.;
    // Two fixed sizes, mixed. A size that changes from place to place would tear the noise to dust, so far
    // from the middle of its block.
    if(wide<1.) medium+=(1.-wide)*texture(domes,lift*SLANT/4.6).g;
    if(wide>0.) medium+=wide*texture(domes,lift*SLANT/8.5).g;
    // They are only ever cut out, never added, or loose crumbs would float round every cloud.
    float d=deep-up*((.95-big)*2.*wide+(.95-medium)*mix(1.7,2.1,wide));
    // The foot is nearly level, but hollowed out here and there, and thins out softly.
    d=min(d,high/fit*2.2-.05-(.92-medium)*.9);
    // The rough answer is never smaller than the fine one, or long strides would miss thin cloud.
    if(d<=0.||!fine) return d*fit*.6;
    // Some clouds are firm, others soft and torn. Towers are always firm at the head.
    float soft=clamp(torn+.7*(place.x-.5),0.,1.)*(1.-.75*wide*rising);
    body=mix(1.,.16,soft);
    float small_=0.;
    if(wide<1.) small_+=(1.-wide)*texture(domes,SLANT*lift/2.3).b;
    if(wide>0.) small_+=wide*texture(domes,SLANT*lift/4.3).b;
    // The smallest heads, a hundred metres across. Without them a large cloud close by is a ball of cotton wool.
    float tiny=texture(domes,lift.zxy*SLANT/1.45).b;
    ridge=.18*big+.36*medium+.26*small_+.20*tiny;
    float cut=mix(1.25*(1.-small_)+.36*(1.-tiny),.35*(1.-small_)+.25*(1.-tiny),soft);
    // Threads of steam. Firm clouds have some at the rim as well, most of all low down on the sides.
    cut+=mix(.22*(1.-.85*rising),1.35,soft)*(1.-texture(domes,lift*SLANT/3.1).a);
    return (d-cut*mix(.5,1.,up)*mix(.8,1.,wide))*fit*.6;
  }
`;

export const cloudDrawing = `
  ${pictureGLSL}
  ${cloudShapeGLSL}
  // Long strides through clear air, short ones inside a cloud.
  const int STEPS=560;
  const float STRIDE=76., CLOSER=.15;
  // How much cloud lies between here and the light, looking further with every step.
  // Also finds which way the face of the cloud leans here: \`lit\` is 1 towards the light and 0 away from it.
  float throughTo(vec3 p, float here, out float lit){
    float sum=0., size=.07;
    // Nearer than two cells of the noise, the cells themselves would show as fine lines.
    lit=smoothstep(-.62,.70,(here-shapeAt(p+lightDir*.13,true))/.13);
    for(int i=0;i<7;i++){
      p+=lightDir*size;
      // Far from the start the rough shape will do, less what the fine lumps would take away.
      sum+=max(0.,i<3?shapeAt(p,true):shapeAt(p,false)-.14)*size;
      size*=1.75;
    }
    return sum;
  }
  vec4 drawn(){
    vec3 d=wayOf(at);
    float rise=max(0.,d.y);
    float from=distanceTo(LOWEST,rise), to=min(distanceTo(CEILING,rise),REACH);
    vec4 sum=vec4(0.);
    // Where the ray came nearest to a cloud, so the clear air beside a cloud travels along with it.
    float clear=1., nearest=-1e3, beside=min(60.,distanceTo(1.7,rise));
    float jitter=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
    // Never longer than a thin cloud, or some rows of the picture would step right over it.
    float stride=clamp((to-from)/STRIDE,.16,.40), near=stride*CLOSER, t=from+near*jitter, looked=from;
    int inside=0, ago=0;
    bool outside=true;
    float shade=0., lit=1., last=stride, pace=near;
    for(int i=0;i<STEPS&&t<to;i++){
      vec3 p=along(d,t);
      if(inside==0){
        float rough=shapeAt(p,false);
        if(rough>nearest){ nearest=rough; beside=t; }
        // Far from any group of clouds the strides grow longer.
        if(rough<=0.){ last=max(stride*grain,vacant*.8); t+=last; continue; }
        // Something is here: step back and look closely, but never twice at the same stretch.
        t=max(looked,t-min(last,stride)+near*grain);
        ago=0;
        inside=7;
        continue;
      }
      float solid=shapeAt(p,true);
      if(solid>0.&&outside){
        // Find where the ray really went in. Starting at any step along it would cut the cloud into terraces.
        float open_=looked, shut=t;
        for(int k=0;k<4;k++){ float half_=.5*(open_+shut); if(shapeAt(along(d,half_),true)>0.) shut=half_; else open_=half_; }
        t=shut;
        p=along(d,t);
        solid=max(shapeAt(p,true),1e-4);
        ago=0;
      }
      outside=solid<=0.;
      inside=solid>0.?7:inside-1;
      if(solid>0.){
        float fold=smoothstep(.62,.93,ridge), up=rising;
        // Firm heads, soft and misty feet.
        float thick=min(solid,.35)*mix(26.,72.,smoothstep(.05,.4,up))*body*dense*max(0.,firm-.004);
        // Short steps where they count: at the face of the cloud, and none that hides much at once.
        // Soft clouds have no fine edges that a longer step could miss.
        pace=near*mix(.5,1.,grain)*mix(2.,1.,smoothstep(.2,.8,body));
        pace*=clamp(.5/(thick*pace+1e-3),.28,1.)*mix(1.6,mix(.45,1.,smoothstep(0.,.05,solid)),clear);
        float stop=exp(-thick*min(pace,.4));
        // The shade changes far more slowly than the shape: one look serves a few steps.
        float weight=pow(body,.45), here=dense;
        if(ago--<=0){ shade=throughTo(p,solid,lit)*here; ago=clear>.6?1:3; }
        float shadow=weight*shade;
        // Light bounces about inside, so deep parts dim slowly instead of going black.
        float direct=(.62*exp(-shadow*44.)+.26*exp(-shadow*10.)+.12*exp(-shadow*1.8))*(.40+.60*fold)*mix(.42,1.12,lit);
        // The sky lights the heads, the feet stand in the shade of all that is above them.
        float open=(.10+.90*smoothstep(0.,.75,up))*(.22+.78*fold);
        // The farthest melt into the mist before they reach the horizon.
        float part=clear*(1.-stop)*(1.-smoothstep(26.,64.,t));
        sum+=vec4(direct,open,t/REACH,1.)*part;
        clear*=stop;
        if(clear<.015) break;
      }
      // Hurry through the empty parts, or a long way through a cloud bank would run out of steps.
      t+=solid>0.?pace:near*2.*grain;
      looked=t;
    }
    float solid=sum.a;
    return vec4(sum.rg,mix(beside/REACH,sum.b/max(solid,1e-4),smoothstep(0.,.1,solid)),solid);
  }
  float firmed(float a){ return smoothstep(${FIRM[0].toFixed(2)},${FIRM[1].toFixed(2)},a); }
  void main(){
    lightDir=lightThen[0]; cover=coverThen[0]; presence=presenceThen[0];
    vec4 c=drawn();
    if(towards>0.){
      lightDir=lightThen[1]; cover=coverThen[1]; presence=presenceThen[1];
      vec4 e=drawn();
      // The sky firms up every picture for itself before it mixes them, see \`carved\` in sky.ts. So mix what will
      // come of that, and keep whatever leads there.
      float a=firmed(c.a)*(1.-towards), b=firmed(e.a)*towards, sum=a+b;
      float kept=${(FIRM[1] - FIRM[0]).toFixed(2)}*(.5-sin(asin(1.-2.*min(1.,sum))/3.))+${FIRM[0].toFixed(2)}*min(1.,sum*20.);
      // Light and distance belong to whichever cloud is more solid here.
      float more=(b+1e-4*towards)/(sum+1e-4);
      c=vec4(mix(c.rg/max(c.a,1e-3),e.rg/max(e.a,1e-3),more)*kept,mix(c.b,e.b,more),kept);
    }
    gl_FragColor=c;
  }
`;
