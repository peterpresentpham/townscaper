/** Which homes have their lamp on, and its colour. Shared by the panes and by the light that falls out of them. */
export const lampColourGLSL = `
  // How bright a window is. Homes light up one by one.
  float burningAt(float own){
    return lamplight*(1.-smoothstep(awake-.03,awake+.03,own))*(.27+.30*fract(own*41.3));
  }
  // Oil lamps, bulbs, a few pale ones, and a coloured shade here and there.
  vec3 lampColour(float own){
    float hue=fract(own*23.7), kind=fract(own*57.1);
    vec3 warm=mix(vec3(1.,.42,.10),vec3(1.,.66,.30),hue);
    vec3 shade_=hue<.4?vec3(1.,.36,.22):hue<.7?vec3(.74,.80,.36):vec3(1.,.44,.42);
    return kind<.70?warm:kind<.86?vec3(1.,.80,.56):shade_;
  }
`;

/** What hangs or stands in a window and hides part of the light. All of it follows from the number of the window. */
export const roomGLSL = `
  struct Room { float cloth, fold, shade; };
  float box_(vec2 p, vec2 half_, float aa){ vec2 d=smoothstep(half_+aa,half_-aa,abs(p)); return d.x*d.y; }
  float ball_(vec2 p, vec2 size, float aa){ return 1.-smoothstep(1.-aa/size.x,1.+aa/size.x,length(p/size)); }

  Room roomAt(vec2 uv, float own){
    Room r=Room(0.,1.,0.);
    float aa=max(.004,fwidth(uv.x)), near=1.-smoothstep(.025,.095,aa), dress=fract(own*61.3);
    float side=min(uv.x,1.-uv.x);
    if(dress<.46){
      // Linen tied back on both sides. The edges pull in at the tiebacks.
      float width=.075+.135*smoothstep(.32,1.,uv.y)+.057*(1.-smoothstep(0.,.3,uv.y));
      r.cloth=1.-smoothstep(width-aa,width+aa,side);
      r.fold=.72+.21*cos(12.*side/width)+.07*cos(26.*side/width);
    }else if(dress<.68){
      // Drawn, but for a gap.
      float gap=.035+.13*fract(own*97.), mid=.5+.16*(fract(own*131.)-.5), away=abs(uv.x-mid)-.012*sin(9.*uv.y);
      r.cloth=smoothstep(gap-aa,gap+aa,away);
      r.fold=.76+.17*cos(52.*uv.x+1.5*sin(3.*uv.y))+.06*cos(97.*uv.x);
    }else if(dress<.84){
      // A blind, let down part of the way.
      float low=.38+.42*fract(own*97.);
      r.cloth=smoothstep(low-aa,low+aa,uv.y);
      r.fold=.80+.10*cos(uv.y*88.)*near-.25*(1.-smoothstep(.0,.03,abs(uv.y-low-.012)));
    }
    r.cloth*=near;
    // Something on the sill: a plant, a lamp with a shade, books, or nothing.
    float thing=fract(own*151.7), x=.30+.40*fract(own*211.);
    vec2 p=vec2(uv.x-x,uv.y);
    if(thing<.30){
      r.shade=box_(p-vec2(0.,.05),vec2(.075-.02*(.05-p.y),.055),aa);
      for(int i=0;i<6;i++){
        float n=float(i), a=(n-2.5)*.42;
        vec2 q=p-vec2(.0,.11), dir=vec2(sin(a),cos(a));
        float up=dot(q,dir), wide=.028*sin(3.14*clamp(up/(.17+.05*cos(n*2.4+own*50.)),0.,1.));
        r.shade=max(r.shade,(1.-smoothstep(wide-.5*aa,wide+.5*aa,abs(dot(q,vec2(dir.y,-dir.x)))))*step(.001,wide));
      }
    }else if(thing<.44){
      r.shade=max(box_(p-vec2(0.,.07),vec2(.012,.08),aa),ball_(p-vec2(0.,.03),vec2(.05,.03),aa));
      float cone=.055+.06*(.27-p.y)/.13;
      r.shade=max(r.shade,.55*smoothstep(cone+aa,cone-aa,abs(p.x))*step(.14,p.y)*step(p.y,.27));
    }else if(thing<.56){
      for(int i=0;i<5;i++){
        float n=float(i), tall=.085+.045*fract(own*31.+n*.37);
        r.shade=max(r.shade,box_(p-vec2((n-2.)*.046,tall),vec2(.019,tall),aa));
      }
    }
    r.shade*=near;
    return r;
  }

  // Now and then somebody walks through the room. Out of focus, as they are well behind the pane.
  float walker(vec2 uv, float own, float clock){
    float turn=clock/(26.+22.*fract(own*17.))+fract(own*71.)*9., pass=fract(turn)*9.;
    if(pass>1. || fract(own*331.+floor(turn)*.618)>.55) return 0.;
    float way=fract(own*7.+floor(turn)*.5)<.5?1.:-1.;
    vec2 p=vec2((uv.x-.5)*way-(pass*2.2-1.1),uv.y-.012*abs(sin(pass*22.)));
    float body=(1.-smoothstep(.09,.21,abs(p.x)-.05*smoothstep(.5,.2,p.y)))*(1.-smoothstep(.44,.58,p.y));
    float head=1.-smoothstep(.07,.14,length((p-vec2(.02,.63))*vec2(1.,.8)));
    return max(body,head);
  }
`;
