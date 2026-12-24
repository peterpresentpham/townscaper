/** Where rain gathers on the street. Needs `noise`, `wet` and `frost`. 1 in a puddle, 0 on the stones around it. */
export const puddleGLSL = `
  float hollowAt(vec2 p){
    return .62*texture(noise,vec3(p.x*.083,.31,p.y*.083)).a+.38*texture(noise,vec3(p.x*.29,.77,p.y*.29)).a;
  }
  // Stones next to a puddle soak up water and turn dark.
  float soakedAt(vec2 p){ return smoothstep(-.09,0.,hollowAt(p)-mix(.80,.505,sqrt(wet)))*smoothstep(.02,.15,wet)*(1.-frost); }
  // They grow with the rain, and shrink towards their middle as the street dries.
  float puddleAt(vec2 p, float soft_){
    if(wet<=.02) return 0.;
    float edge=mix(.80,.505,sqrt(wet));
    return smoothstep(edge-.012,edge+.012+soft_,hollowAt(p))*(1.-frost)*smoothstep(.02,.15,wet);
  }
`;
