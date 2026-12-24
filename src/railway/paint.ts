import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { skyInGLSL } from '../environment/skyColour';
import { surfaceMaterial, type Surroundings } from '../render/surfaces';
import { HAZE, hazeGLSL, passing, presenceGLSL } from './passing';
import { STATION_X } from './track';

/** Faces that meet at less than this, in radians, are one curved surface. */
const CREASE = 0.55;

/** Runs before the lights are added up. `facing` and `sightline` come from the town's own shader. */
const finish = `
  if(detail.z>.1 && detail.z<.3){
    // The cabin: dim by day, warm once the lamps are lit.
    totalEmissiveRadiance+=(diffuseColor.rgb*.75+.10*smoothstep(.05,.14,diffuseColor.r))*vec3(1.,.70,.36)*lamplight*.42;
    diffuseColor.rgb*=.5;
  }else if(detail.z>=.3 && detail.z<.5){
    totalEmissiveRadiance+=diffuseColor.rgb*(.10+.95*lamplight);
  }else if(detail.z>7.5 && detail.z<8.5){
    // Varnish: the sky lies on it, strongest where the body curves away.
    vec3 bounce=reflect(sightline,facing);
    vec3 level=normalize(vec3(bounce.x,abs(bounce.y)+.02,bounce.z));
    vec3 seen=skyIn(level,seaMist(level,dusk,night));
    seen=mix(seen*vec3(.40,.58,.62),seen,smoothstep(-.08,.06,bounce.y));
    float glance=pow(1.-min(1.,abs(dot(sightline,facing))),4.);
    float coatOf=.055+.62*glance;
    totalEmissiveRadiance+=seen*coatOf;
    diffuseColor.rgb*=1.-coatOf;
    roughnessFactor=.30;
  }
`;

/**
 * The surface of the town, but it melts into the same colour as the far sea and the sky behind it.
 * The usual fog has a colour of its own, which would leave the train as a grey shape on the horizon.
 * What is `fleeting` comes out of thin air and goes back into it: the line and its station are
 * only there around the train. What is `melting` lets through what lies behind it as the haze takes it.
 */
export function railwayPaint(around: Surroundings, town: THREE.Material, way?: 'line' | 'station' | 'melting') {
  const paint = surfaceMaterial(around),
    dress = paint.onBeforeCompile;
  // Lamplight and wind are the same as in town.
  Object.assign(paint.userData, town.userData);
  paint.flatShading = false;
  paint.transparent = !!way;
  if (way) {
    if (way !== 'melting') paint.defines = { ...paint.defines, FLEETING: '' };
    if (way === 'station') paint.defines = { ...paint.defines, STATION: '' };
    // Leaves in the picture how much of it is there, so that its outlines come and go with it.
    paint.blending = THREE.CustomBlending;
    paint.blendSrcAlpha = THREE.OneFactor;
    paint.blendDstAlpha = THREE.ZeroFactor;
  }
  paint.onBeforeCompile = (shader, renderer) => {
    dress.call(paint, shader, renderer);
    shader.uniforms.train = passing.train;
    shader.fragmentShader =
      'uniform float mist;\n' +
      presenceGLSL +
      hazeGLSL +
      shader.fragmentShader
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + finish)
        .replace(
          '#include <fog_fragment>',
          `#ifdef FLEETING
          // Rises from the water, and shines a little while it is not yet quite there.
          // The poles carry their way along the line. The station needs that number for its stones and tiles.
          #ifdef STATION
            float along=${STATION_X.toFixed(1)}-spot.x;
          #else
            float along=detail.x;
          #endif
          float there=presentAt(along,2.6*(spot.y+1.4));
          if(there<.004) discard;
          gl_FragColor.rgb+=mix(vec3(1.,.86,.62),vec3(.42,.55,.95),night)*there*(1.-there)*(1.6-night);
          gl_FragColor.a=there;
        #endif
        gl_FragColor.rgb=mix(gl_FragColor.rgb,seaMist(normalize(spot-cameraPosition),dusk,night),hazeAt(spot));
        // It melts away, and its outlines and its mirror image with it.
        gl_FragColor.a*=1.-hazeAt(spot);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,smoothstep(fogNear,fogFar,vFogDepth)*min(1.,mist*4.));`,
        );
  };
  return paint;
}

/**
 * Lets a carriage melt into whatever is behind it, be it sky, cloud or open sea. Only its nearest side may
 * show through the haze, so its depth is drawn first. Close by, the solid carriage is drawn as ever.
 */
export function createMelting(around: Surroundings, town: THREE.Material) {
  const paint = railwayPaint(around, town, 'melting'),
    depth = new THREE.MeshBasicMaterial({
      transparent: true,
      colorWrite: false,
      // A hair behind the paint, which is worked out by another shader.
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
  /** Returns what to call when the carriage has moved. */
  return (car: THREE.Group, solid: THREE.Material, long: number) => {
    const body = (car.children as THREE.Mesh[]).filter((mesh) => mesh.material === solid),
      melting = body.flatMap(({ geometry }) =>
        [depth, paint].map((material, n) => {
          const mesh = new THREE.Mesh(geometry, material);
          // Before the poles, the travellers and the panes.
          mesh.renderOrder = n - 2;
          return mesh;
        }),
      );
    car.add(...melting);
    return () => {
      const hazy = Math.hypot(car.position.x, car.position.z) + long / 2 > HAZE.from;
      for (const mesh of body) mesh.visible = !hazy;
      for (const mesh of melting) mesh.visible = hazy;
    };
  };
}

/** Clear window glass: the cabin shows through it, and the sky lies on it. */
export function railwayGlass(around: Surroundings, town: THREE.Material) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { ...around.air, lamplight: town.userData.lamplight },
    vertexShader: `
      varying vec3 world, out_;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        out_=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world, out_;
      uniform float lamplight;
      ${skyInGLSL}
      ${hazeGLSL}
      void main(){
        vec3 view=normalize(world-cameraPosition), n=normalize(out_);
        vec3 bounce=reflect(view,n);
        vec3 level=normalize(vec3(bounce.x,abs(bounce.y)+.02,bounce.z));
        vec3 seen=skyIn(level,seaMist(level,dusk,night));
        // Below the horizon the pane shows the sea, which has no clouds in it.
        seen=mix(seaMist(level,dusk,night)*vec3(.40,.58,.62),seen,smoothstep(-.06,.05,bounce.y));
        float glance=pow(1.-min(1.,abs(dot(view,n))),3.);
        float mirror=(.13+.72*glance)/(1.+.22*lamplight);
        // A low sun flares up in the panes.
        float flare=pow(max(0.,dot(bounce,sunDir)),260.)*(1.-overcast)*(1.-night)*smoothstep(-.06,.02,sunDir.y);
        vec3 tint=vec3(.05,.09,.10);
        float dark=.20/(1.+lamplight), a=mirror+dark*(1.-mirror);
        vec3 col=(seen*mirror+tint*dark*(1.-mirror))/a+vec3(1.,.78,.5)*flare*5.;
        float far=hazeAt(world);
        gl_FragColor=vec4(mix(col,seaMist(view,dusk,night),far),clamp(a+flare,0.,1.)*(1.-far));
      }`,
  });
}

/** Rounds off what was built from flat pieces, but keeps the edges of boxes and boards sharp. */
export function smooth(group: THREE.Group) {
  for (const mesh of group.children as THREE.Mesh[]) {
    const flat = mesh.geometry;
    mesh.geometry = toCreasedNormals(flat, CREASE);
    flat.dispose();
  }
}
