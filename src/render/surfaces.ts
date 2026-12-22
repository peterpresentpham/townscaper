import * as THREE from 'three';

export enum Surface {
  Plain,
  Lime,
  Tile,
  Stone,
  Paving,
  Leaf,
  Glass,
  LitGlass,
}

/** Rain and snow on every outdoor surface, from 0 to 1. Shared by the town and its plants. */
export const coating = { wet: { value: 0 }, frost: { value: 0 } };
/** Goes after the normal is known. `kept` is the share of the surface that weather can reach. */
const coat = (kept: string) => `
  if(wet+frost>0.){
    float upward=dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));
    float open=${kept};
    diffuseColor.rgb*=1.-.3*wet*open*(.55+.45*smoothstep(0.,.8,upward));
    roughnessFactor=mix(roughnessFactor,.42,.8*wet*open*smoothstep(.2,.9,upward));
    float settled=open*smoothstep(1.-1.05*frost,1.35-.95*frost,upward);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.93),.94*settled);
    roughnessFactor=mix(roughnessFactor,.9,settled);
  }`;
export function weathered(shader: THREE.WebGLProgramParametersWithUniforms, kept = '1.') {
  shader.uniforms.wet = coating.wet;
  shader.uniforms.frost = coating.frost;
  shader.fragmentShader =
    'uniform float wet, frost;\n' +
    shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + coat(kept));
}

// Keep one draw call per solid batch. Each triangle carries its own local pattern coordinates.
export function surfaceMaterial() {
  const solid = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.96,
    side: THREE.DoubleSide,
  });
  solid.userData.lamplight = { value: 0 };
  solid.userData.wind = { value: 0 };
  solid.onBeforeCompile = (shader) => {
    shader.uniforms.lamplight = solid.userData.lamplight;
    shader.uniforms.wind = solid.userData.wind;
    shader.vertexShader =
      'uniform float wind; attribute vec3 pattern; varying vec3 detail;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n detail=pattern; if(pattern.z>4.5 && pattern.z<5.5) transformed.x+=.036*position.y*sin(1.6*wind+.75*position.z+.6*position.x);',
      );
    shader.fragmentShader =
      `
      uniform float lamplight;
      varying vec3 detail;
      float pigment(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float kind=detail.z;
      if(kind>5.5){
        vec2 uv=detail.xy;
        float band=uv.y-.32*uv.x+.24*normalize(vViewPosition).x;
        float aa=max(fwidth(band),.002);
        float glint=smoothstep(.39-aa,.39+aa,band)-smoothstep(.47-aa,.47+aa,band);
        glint+=.55*(smoothstep(.51-aa,.51+aa,band)-smoothstep(.53-aa,.53+aa,band));
        float sky=smoothstep(.12,.94,uv.y);
        diffuseColor.rgb*=.52+sky;
        totalEmissiveRadiance+=vec3(.065,.135,.18)*(.14+.75*sky+.46*glint)/(1.+lamplight);
        // Pleated linen behind the pane. The edges pull in at the tiebacks.
        float side=min(uv.x,1.-uv.x);
        float width=.075+.135*smoothstep(.32,1.,uv.y)+.057*(1.-smoothstep(0.,.3,uv.y));
        float edgeAA=max(.003,fwidth(side));
        float fabric=(1.-smoothstep(width-edgeAA,width+edgeAA,side))*(1.-smoothstep(.025,.095,edgeAA));
        float fold=.72+.21*cos(12.*side/width)+.07*cos(26.*side/width);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.47,.4)*fold,.78*fabric);
        totalEmissiveRadiance+=vec3(.145,.115,.083)*fabric*fold;
        if(kind>6.5) totalEmissiveRadiance+=lamplight*(1.-.32*fabric)*mix(vec3(1.,.44,.09),vec3(1.,.85,.46),uv.y);
      }else if(kind>.5 && kind<4.5){
        bool wall=kind<1.5, tile=kind>1.5 && kind<2.5;
        vec2 p=detail.xy/(wall?vec2(.4,.2625):tile?vec2(.4,1.):kind<3.5?vec2(.73,.36):vec2(.58,.46));
        vec2 footprint=max(fwidth(p),vec2(.0001));
        float fade=1.-smoothstep(.25,1.,max(footprint.x,footprint.y));
        p.x+=mod(floor(p.y),2.)*.5;
        float fleck=pigment(floor(p))-.5;
        // A real joint has width in world units. Screen derivatives only soften its edges.
        vec2 dist=min(fract(p),1.-fract(p));
        vec2 seams=dist/max(footprint,vec2(.001));
        float mortar=1.-smoothstep(.03,.82,min(seams.x,seams.y));
        float line=1.-smoothstep(.05,1.,seams.y);
        float closeDetail=1.-smoothstep(.028,.16,max(footprint.x,footprint.y));
        vec2 width=tile?vec2(.009,.032):vec2(.009,.014);
        vec2 edge=1.-smoothstep(width-.6*footprint,width+.6*footprint,dist);
        mortar=mix(mortar,max(edge.x,edge.y),closeDetail);
        line=mix(line,edge.y,closeDetail);
        float grain=(pigment(floor(detail.xy*27.))-.5)*.026*closeDetail;
        grain+=closeDetail*(pigment(floor(detail.xy*112.))-.5)*.032;
        vec2 local=fract(p);
        float bevel=(1.-smoothstep(.0,.10,local.y))-smoothstep(.87,1.,local.y);
        if(tile){
          float curve=sin(local.x*3.14159);
          float lip=smoothstep(.72,.96,local.y)*(1.-edge.y);
          float overlap=smoothstep(.65,1.,local.y);
          diffuseColor.rgb*=1.+fade*(.16*bevel+.14*(curve-.55)-.15*overlap+.11*lip);
          diffuseColor.rgb*=1.-fade*vec3(.46,.53,.41)*line;
          diffuseColor.rgb+=vec3(.045,.021,.006)*fade*(.5+fleck);
        }else if(wall){
          // Continuous cool bounce at street level, independent of floor boundaries.
          float base=1.-smoothstep(.15,3.65,detail.y);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.64,.81),base);
          diffuseColor.rgb+=vec3(.005,.009,.026)*base;
          float wash=pigment(floor(p*vec2(.46,.34)))-.5;
          diffuseColor.rgb*=1.+fade*(.09*wash+.115*fleck-.042*mortar);
          diffuseColor.rgb=max(vec3(.001),diffuseColor.rgb+vec3(.016,.011,.015)*fade*fleck);
        }else if(kind<4.5){
          diffuseColor.rgb*=1.+fade*(.17*bevel+.18*fleck-.15*mortar);
        }
        diffuseColor.rgb*=1.+fade*(fleck*(wall?.13:.25)+grain-
           (wall?0.:tile?.11*mortar:.16*mortar));
      }
    `,
      );
    weathered(shader, 'step(detail.z,5.5)');
  };
  return solid;
}
