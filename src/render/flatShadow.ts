const COORD = 'vDirectionalShadowCoord[ i ]',
  START = '#include <normal_fragment_begin>';

/**
 * Three.js moves a point a little off its wall before it looks up the shadow, along the normal of each corner.
 * Walls carry no normals, so that the faces of a box can share their corners. This does the same for each pixel,
 * along the direction its face has anyway. Goes after `thriftyLight`, which writes the lights out.
 */
export function flatShadow(fragment: string) {
  if (!fragment.includes(COORD) || !fragment.includes(START)) throw new Error('Three.js has changed its shadows');
  return (
    `#if NUM_DIR_LIGHT_SHADOWS > 0
      uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
    #endif
    ` +
    fragment
      .replace(
        START,
        `${START}
        #ifdef FLAT_SHADED
          vec3 offWall = inverseTransformDirection( normal * faceDirection, viewMatrix );
        #else
          vec3 offWall = vec3( 0. );
        #endif`,
      )
      .replace(
        COORD,
        `${COORD} + directionalShadowMatrix[ i ] * vec4( offWall * directionalLightShadow.shadowNormalBias, 0. )`,
      )
  );
}
