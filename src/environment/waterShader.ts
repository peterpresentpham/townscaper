import { FAR_FROM_POST, FAR_FROM_SHORE } from './coast';
import { milkyWayGLSL } from './milkyWay';
import { nightLensGLSL } from './nightLens';
import { skyInGLSL } from './skyColour';
import { wakeGLSL } from '../railway/passing';
import { WAVE_TILE } from './waves';

/** Depth of the water out to the horizon: behind everything else, but in front of the sky. */
const OPEN_SEA_DEPTH = 0.99999;

export const waterVertex = `
  #include <common>
  #include <shadowmap_pars_vertex>
  varying vec3 world;
  varying vec4 clip;
  void main(){
    vec4 worldPosition=modelMatrix*vec4(position,1.);
    vec3 transformedNormal=normalMatrix*normal;
    #include <shadowmap_vertex>
    world=worldPosition.xyz;
    clip=projectionMatrix*viewMatrix*vec4(world,1.);
    gl_Position=clip;
    // Water past the last depth plane would be cut off, and leave a bare strip below the horizon.
    #ifdef OPEN_SEA
      gl_Position.z=clip.w*${(2 * OPEN_SEA_DEPTH - 1).toFixed(6)};
    #endif
  }`;

export const waterFragment = `
  precision highp sampler3D;
  #include <common>
  #include <bsdfs>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  uniform float tide,rain,fogged,chop,coastExtent,direct;
  uniform vec2 anchors[3],fogRange;
  uniform sampler2D reflection,coast,waveMap,skyMirror;
  uniform sampler3D noise;
  uniform mat3 starFrame;
  ${skyInGLSL}
  ${nightLensGLSL}
  ${milkyWayGLSL}
  ${wakeGLSL}
  varying vec3 world;
  varying vec4 clip;
  vec2 scatter(vec2 cell){
    vec3 q=fract(cell.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.xx+q.yz)*q.zy);
  }
  // One drop lands in each cell, somewhere new every time its ring has faded.
  float drops(vec2 p,float rate){
    vec2 cell=floor(p);
    float clock=tide*rate+scatter(cell).x*7.;
    vec2 centre=.25+.5*scatter(cell+floor(clock)*17.);
    float life=fract(clock);
    float width=max(.035,1.4*fwidth(p.x));
    float ring=1.-smoothstep(0.,width,abs(length(p-cell-centre)-.25*life));
    return ring*(1.-life)*step(scatter(cell+floor(clock)*31.).y,rain);
  }
  // The same patch of waves at three sizes and angles, so no repeat can be seen.
  vec3 wavesAt(vec2 p){
    const mat2 A=mat2(.80,.60,-.60,.80), B=mat2(.92,-.39,.39,.92);
    vec3 mid=texture2D(waveMap,p/${WAVE_TILE.toFixed(1)}).xyz;
    vec3 fine=texture2D(waveMap,A*p/9.3+.37).xyz;
    vec3 wide=texture2D(waveMap,B*p/83.+.71).xyz;
    return vec3(mid.xy*.62+(fine.xy*A)*.62+(wide.xy*B)*.13, mid.z*.75+wide.z*.25+fine.z*.35);
  }
  // A bright path of glints under the sun or the moon. Far water spreads the light wider.
  float glints(vec3 n, vec3 view, vec3 light, float rough){
    float lined=max(0.,dot(n,normalize(view+light))), r=rough*rough;
    float f=lined*lined*(r-1.)+1.;
    return r/(3.14159*f*f)*smoothstep(-.03,.06,light.y);
  }
  void main(){
    vec2 uv=.5+.5*clip.xy/clip.w, p=world.xz;
    vec3 toEye=cameraPosition-world;
    float away=length(toEye), lit=1.-night, fair=1.-overcast;
    vec3 view=toEye/away;
    // Under cloud, in fog and in deep twilight, light comes from everywhere and shadows fade.
    float sun=mix(1.,getShadowMask(),direct);
    // Shadows of the clouds wander over the open sea and leave the town in the sun.
    vec2 drift=p+vec2(1.9,.7)*tide;
    float cloudy=.6*texture(noise,vec3(drift/900.,.31)).a+.4*texture(noise,vec3(drift/260.,.77)).r;
    float shaded=smoothstep(.46,.62,cloudy)*smoothstep(26.,80.,length(p))*(1.-overcast);
    sun*=1.-.72*shaded*(1.-night);
    vec3 near=texture2D(coast,p/coastExtent+.5).rgb;
    float offshore=near.r*${FAR_FROM_SHORE.toFixed(1)};
    float shelf=pow(1.-smoothstep(0.,11.,offshore),1.4);

    // Gusts leave darker, rougher patches wandering over the bay. Water by the quays stays calmer.
    float gust=texture(noise,vec3(p/210.+vec2(.006,.003)*tide,.21)).a;
    float force=chop*mix(.55,1.45,smoothstep(.36,.66,gust))*(1.-.45*shelf);
    // A basin with land on most sides is calm, and out in the bay the sea runs higher.
    force*=(1.-.62*smoothstep(.34,.72,near.b))*(1.+.30*smoothstep(14.,70.,length(p)));
    vec3 wave=wavesAt(p);
    vec2 slope=wave.xy*force;
    // The train parts the water. Everything here is measured along the line, \`u\` back from its nose.
    vec2 away_, at=vec2(0.);
    float wash=0., there=0.;
    vec3 lamps=vec3(0.);
    if(train.w>0.){
      at=trackAt(p,away_);
      float u=train.x-at.x, a=abs(at.y), long_=train.x-train.y;
      float clear_=1.-hazeAt(p.xxy);
      there=presentAt(at.x,0.)*clear_;
      vec2 rings=lullSlope(at);
      slope+=rings.y*away_+rings.x*vec2(away_.y,-away_.x);
      if(trainMood.x>.004) lamps=trainLightAt(at,u,long_)*clear_*(.18+1.15*smoothstep(-.7,1.1,wave.z+.8*slope.x/max(.02,force)));
      if(train.z>.004 && u>-3. && u<170. && a<64.){
        float h=wakeAt(u,a,long_), e=.06+.004*away;
        vec2 rise=vec2(wakeAt(u+e,a,long_)-h,wakeAt(u,a+e,long_)-h)/e;
        vec2 onward=vec2(away_.y,-away_.x);
        // Far out it sinks into the haze with the train, and it runs out behind it without an end to be seen.
        float stir=train.z*clear_*(1.-smoothstep(110.,170.,u));
        slope+=stir*(rise.y*away_*sign(at.y)-rise.x*onward);
        // Foam: on the ridges close to the train, beside the wheels, and in the lane it leaves behind.
        float lane=exp(-max(0.,u-long_)/34.)*smoothstep(.0,2.,u);
        wash=stir*(1.5*exp(-max(0.,u)/13.)*smoothstep(.10,.30,h)
          +lane*(1.-smoothstep(1.1,1.9+.035*max(0.,u),a))+.5*lane*exp(-pow((a-1.35-.03*u)/.45,2.)));
      }
    }
    vec3 n=normalize(vec3(-slope.x,1.,-slope.y));

    float straight=max(0.,dot(view,n));
    float fresnel=.03+.97*pow(1.-straight,5.);
    vec3 horizon=seaMist(-view,dusk,night);
    vec3 bounce=reflect(-view,n);
    // Far away a pixel holds many waves, and their slopes cancel out in the picture of the waves. But the sides
    // turned towards us still show the higher, bluer sky.
    float blurred=smoothstep(120.,600.,away);
    bounce.y=max(.006,abs(bounce.y))+blurred*(.10+1.6*force);
    bounce=normalize(bounce);
    vec3 above=textureLod(skyMirror,cloudSpot(bounce),0.).rgb;
    if(galaxy>.01){
      float here;
      vec3 s=throughLens(bounce,here);
      above+=milkyWayAt(s*starFrame)*here*smoothstep(0.,.3,s.y)*galaxy*night*fair*.42;
    }

    // Clear turquoise over the shelf round the town, deep blue farther out.
    float deep=smoothstep(.15,.9,view.y);
    vec3 open=mix(vec3(.022,.225,.300),vec3(.008,.125,.215),deep);
    vec3 shallow=vec3(.10,.66,.56);
    vec3 body=mix(open,shallow,.92*shelf);
    body=mix(body,body*vec3(1.25,.66,.80)+vec3(.050,.012,.045),dusk);
    body=mix(body,vec3(.006,.026,.055)+vec3(.004,.030,.040)*shelf,night);
    body=mix(body,haze*vec3(.22,.40,.42),.62*overcast);
    // Rails lie a hand's breadth under water, bent by the waves above them.
    if(there>.004 && abs(at.y)<4.){
      vec2 bent=p-view.xz/max(view.y,.12)*.17+slope*.5, aside_;
      vec4 rails=railsAt(trackAt(bent,aside_));
      vec3 seen=mix(rails.yzw*mix(vec3(1.),vec3(1.05,.72,.86),dusk)*mix(1.,.10,night),body,.34);
      body=mix(body,seen,rails.x*there*smoothstep(.04,.22,view.y)*(1.-smoothstep(70.,150.,away)));
    }
    // Light shines through the crests.
    body*=1.+.13*wave.z*smoothstep(.02,.12,force);
    body+=vec3(.02,.16,.13)*max(0.,wave.z-.4)*force*3.*lit*fair;
    body*=mix(vec3(.50,.60,.70),vec3(1.),sun);
    // Sunlight drawn into a bright net on the sand.
    // Inside a branch the card cannot tell how far apart pixels are, so it is worked out before.
    vec2 dx=dFdx(p), dy=dFdy(p);
    if(shelf>.004 && lit*fair*sun>0.){
      float net=abs(textureGrad(waveMap,p/7.1+.13,dx/7.1,dy/7.1).z
        +.8*textureGrad(waveMap,p.yx/9.7-.29,dx.yx/9.7,dy.yx/9.7).z);
      body+=vec3(.20,.36,.27)*shelf*shelf*pow(1.-min(1.,net),5.)*sun*lit*fair*(1.-.6*dusk);
    }

    vec3 sea=mix(body,above,fresnel+.10*(1.-fresnel));

    // The town upside down. It swims with the waves in front of it.
    vec2 right=normalize(vec2(viewMatrix[0].x,viewMatrix[2].x)), ahead=vec2(right.y,-right.x);
    vec2 sway=vec2(dot(n.xz,right)*.10,dot(n.xz,ahead)*.22)*(.35+.65*straight)*min(1.,26./away+.25);
    vec4 echo=texture2D(reflection,vec2(1.-uv.x,uv.y)+sway);
    float mirror=.25+.52*pow(1.-straight,2.2);
    // The reflected roof can be much farther away than the water sample.
    // Fade only beyond the island so portrait views retain the full silhouette.
    mirror*=1.-smoothstep(40.,170.,away-length(cameraPosition.xz));
    sea=mix(sea,echo.rgb/max(echo.a,.01)*.86,mirror*echo.a);

    float rough=.055+.5*force+.10*smoothstep(20.,160.,away);
    vec3 warm=mix(vec3(1.,.90,.72),vec3(1.5,.60,.20),dusk);
    // Under a closed sky nothing glitters.
    if(fair>.001){
      vec2 tiny=vec2(textureGrad(waveMap,p/3.7,dx/3.7,dy/3.7).x,textureGrad(waveMap,p/3.1+.5,dx/3.1,dy/3.1).y);
      vec3 spark=normalize(n+vec3(tiny.x,0.,tiny.y)*force*.8);
      if(lit*sun>0.) sea+=warm*min(5.,glints(spark,view,sunDir,rough))*(.05+fresnel)*lit*fair*sun*mix(.8,.62,dusk);
      if(night>0.) sea+=vec3(.55,.68,.95)*min(3.,glints(spark,view,moonDir,rough*.8))*(.04+.6*fresnel)*night*fair*.34;
    }

    sea+=lamps*(1.-.4*fogged);

    // Foam: a lace along the walls, thin lines rolling in, and white caps when it blows.
    // Out in calm water there is none of it.
    float lumps=.5, crumbs=.5;
    if(offshore<8. || near.g<1. || force>.10 || wash>0.){
      lumps=texture(noise,vec3(p/5.3,tide*.011)).g;
      crumbs=texture(noise,vec3(p/2.1,tide*.017+.4)).b;
    }
    float lace=1.-smoothstep(.30,.56,.55*lumps+.45*crumbs);
    float lap=.16*sin(tide*1.1+gust*60.+p.x*.5)+.14*wave.z;
    float edge=(1.-smoothstep(.30,1.05,offshore+lap+.9*(lumps-.5)))*(.22+.78*lace);
    // The same round every post, and a ring that spreads from it now and then.
    if(near.g<1.){
      float post=near.g*${FAR_FROM_POST.toFixed(1)}, wide=fract(tide*.22+gust*3.);
      edge=max(edge,(1.-smoothstep(.36,.86,post+.7*lap+.55*(lumps-.5)))*(.45+.55*lace));
      edge=max(edge,.34*(1.-wide)*(1.-smoothstep(.03,.10,abs(post-.45-1.2*wide+.12*(lumps-.5))))*smoothstep(2.,1.6,post));
    }
    float roll=smoothstep(.72,.98,sin((offshore+1.1*(lumps-.5)+.25*wave.z)*2.3+tide*.8))
      *smoothstep(.5,1.3,offshore)*(1.-smoothstep(2.6,6.2,offshore));
    float caps=smoothstep(1.15,2.3,wave.z+1.2*(lumps-.5))*smoothstep(.10,.20,force);
    float foam=clamp(.90*edge+.50*roll*lace+.75*caps*(.3+.7*lace),0.,1.);
    foam*=1.-smoothstep(60.,150.,away);
    foam=max(foam,min(1.,wash*(.25+1.1*lace))*(1.-smoothstep(110.,215.,length(p))));
    vec3 white=mix(mix(vec3(.80,.93,.92),vec3(1.05,.70,.62),dusk),vec3(.10,.15,.23),night);
    white=mix(white,haze*1.15,.7*overcast)*mix(.62,1.,sun);
    sea=mix(sea,white,foam);

    if(rain>.001){
      float fine=1.-smoothstep(.03,.13,fwidth(p.x*1.7)+fwidth(p.y*1.7));
      sea+=(drops(p*1.7,1.5)+drops(p*2.6+4.3,1.9))*fine*(haze*.55+.02);
    }
    for(int i=0;i<3;i++){
      float radius=length(p-anchors[i]);
      float ring=cos(radius*12.-tide*1.96+wave.z*.6);
      sea+=vec3(.11,.21,.22)*smoothstep(.8,1.,ring)*(1.-smoothstep(.45,1.48,radius))*(1.-night*.88);
    }
    // The far sea melts into the sky.
    // By the angle, only a thin line right at the horizon does. Seen from above, a wide one would be a bare strip.
    // The higher the camera, the clearer the edge of the sea.
    float aloft=smoothstep(4.,22.,toEye.y);
    float low=(1.-smoothstep(.004,mix(.05,.032,aloft),abs(view.y)))*mix(1.,.62,aloft);
    sea=mix(sea,horizon,low*smoothstep(60.,230.,length(p)));
    if(fogged>.001) sea=mix(sea,haze,smoothstep(fogRange.x,fogRange.y,away)*min(1.,fogged*4.));
    gl_FragColor=vec4(sea,1.);
  }`;
