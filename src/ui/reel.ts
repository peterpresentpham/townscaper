const vertex = `#version 300 es
  uniform vec2 part;
  out vec2 at;
  void main(){
    vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;
    // Fills the film. If the window has changed shape since the start, the sides are cut off.
    at=.5+(vec2(corner.x,1.-corner.y)-.5)*part;
    gl_Position=vec4(corner*2.-1.,0.,1.);
  }`;
const fragment = `#version 300 es
  precision highp float;
  uniform sampler2D picture;
  in vec2 at;
  out vec4 colour;
  void main(){ colour=vec4(texture(picture,at).rgb,1.); }`;

/**
 * A canvas that a video is recorded from. It has its own size, because that must not change halfway.
 * The copy stays on the graphics card: a 2D canvas would fetch every frame back and halve the frame rate.
 */
export function createReel(source: HTMLCanvasElement) {
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) return undefined;
  const program = gl.createProgram();
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const part = gl.getUniformLocation(program, 'part');
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return {
    canvas,
    /** Encoders want even numbers. */
    resize(longSide: number) {
      const scale = Math.min(1, longSide / Math.max(source.width, source.height)),
        even = (n: number) => 2 * Math.round((n * scale) / 2);
      canvas.width = even(source.width);
      canvas.height = even(source.height);
      gl.viewport(0, 0, canvas.width, canvas.height);
      return { width: canvas.width, height: canvas.height };
    },
    copy() {
      const film = canvas.width / canvas.height,
        seen = source.width / source.height;
      gl.uniform2f(part, Math.min(1, film / seen), Math.min(1, seen / film));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    /** Gives the memory of the picture back. */
    free() {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      canvas.width = canvas.height = 1;
    },
  };
}
