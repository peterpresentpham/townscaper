/** Noise for painted sheets that repeat: every function comes back to its start after `period` cells. */
export const sheetNoiseGLSL = `
  vec2 roll(vec2 cell, vec2 period, float seed){
    uvec3 v=uvec3(uvec2(mod(cell,period)),uint(seed))*1664525u+1013904223u;
    v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
    v^=v>>16u;
    v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
    return vec2(v.xy)/4294967295.;
  }
  // Smooth noise round .5 that repeats after \`period\` cells.
  float drift(vec2 p, vec2 period, float seed){
    p*=period;
    vec2 c=floor(p), f=p-c, u=f*f*f*(f*(f*6.-15.)+10.), o=vec2(0.,1.);
    float a=dot(roll(c,period,seed)*2.-1.,f), b=dot(roll(c+o.yx,period,seed)*2.-1.,f-o.yx),
      g=dot(roll(c+o.xy,period,seed)*2.-1.,f-o.xy), h=dot(roll(c+o.yy,period,seed)*2.-1.,f-o.yy);
    return .5+.75*mix(mix(a,b,u.x),mix(g,h,u.x),u.y);
  }
  float cloudy(vec2 p, vec2 period, float seed){
    float sum=0., w=.5;
    for(int i=0;i<6;i++){ sum+=w*(drift(p,period,seed)-.5); period*=2.; w*=.52; seed+=1.; }
    return .5+sum;
  }
  // The same, but folded into sharp crests like brushed hair.
  float combed(vec2 p, vec2 period, float seed){
    float sum=0., w=.5;
    for(int i=0;i<5;i++){ float n=1.-abs(2.*drift(p,period,seed)-1.)*1.6; sum+=w*n; period*=vec2(1.6,2.); period=floor(period); w*=.6; seed+=1.; }
    return sum/1.15;
  }
  vec2 swirl(vec2 p, vec2 period, float seed){ return vec2(cloudy(p,period,seed),cloudy(p,period,seed+31.))-.5; }
  // Round tufts of different sizes.
  float tufts(vec2 p, vec2 period, float seed){
    p*=period;
    vec2 c=floor(p), f=p-c;
    float most=0.;
    for(int x=-1;x<2;x++) for(int y=-1;y<2;y++){
      vec2 o=vec2(x,y), r=roll(c+o,period,seed), d=o+r-f;
      most=max(most,1.-dot(d,d)*(.8+1.6*fract(r.x*7.+r.y*5.)));
    }
    return most;
  }
`;
