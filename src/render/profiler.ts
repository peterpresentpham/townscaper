import type { WebGLRenderer } from 'three';

type Metrics = Record<string, number>;

// Only instantiated by ?sample&profile in development or a benchmark build.
// CPU timestamps measure submission. GPU queries are collected later, never waited on.
export function createProfiler(renderer: WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const pending: { query: WebGLQuery; sample: Metrics; key: string }[] = [];
  const frames: Metrics[] = [];
  let row: Metrics | undefined;
  let running = false,
    previous = 0,
    pass = '',
    calls = 0,
    tris = 0,
    start = 0;
  let query: WebGLQuery | null = null;
  let editStart = 0,
    syncMs = 0,
    buildMs = 0;
  function poll() {
    if (!timer || !pending.length) return;
    const invalid = gl.getParameter(timer.GPU_DISJOINT_EXT);
    while (pending.length) {
      const item = pending[0];
      if (!invalid && !gl.getQueryParameter(item.query, gl.QUERY_RESULT_AVAILABLE)) break;
      if (!invalid) item.sample[item.key] = gl.getQueryParameter(item.query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(item.query);
      pending.shift();
    }
  }
  function mark(next?: string) {
    if (!row) return;
    const info = renderer.info.render;
    if (pass) {
      if (query) {
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        pending.push({ query, sample: row, key: pass + 'GpuMs' });
        query = null;
      }
      row[pass + 'CpuMs'] = performance.now() - start;
      row[pass + 'Calls'] = info.calls - calls;
      row[pass + 'Triangles'] = info.triangles - tris;
    }
    pass = next ?? '';
    if (!pass) return;
    calls = info.calls;
    tris = info.triangles;
    if (timer && pending.length < 64) {
      query = gl.createQuery();
      if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    }
    start = performance.now();
  }
  return {
    gpu: !!timer,
    start() {
      frames.length = 0;
      previous = editStart = syncMs = buildMs = 0;
      running = true;
    },
    stop() {
      running = false;
    },
    read() {
      poll();
      return frames;
    },
    synced(at: number, built: number) {
      if (!running) return;
      editStart ||= at;
      syncMs += performance.now() - at;
      buildMs += built;
    },
    begin(now: number) {
      poll();
      if (!running) return;
      row = previous ? { frameMs: now - previous } : {};
      previous = now;
    },
    elapsed(key: string, at: number) {
      if (row) row[key] = performance.now() - at;
    },
    mark,
    end(shadow: boolean) {
      if (!row) return;
      mark();
      if (editStart) {
        Object.assign(row, { syncMs, buildMs, editToSubmitMs: performance.now() - editStart });
        editStart = syncMs = buildMs = 0;
      }
      const { render, memory } = renderer.info;
      Object.assign(row, {
        shadow: +shadow,
        mirror: +(row.mirrorCalls > 0),
        calls: render.calls,
        triangles: render.triangles,
        geometries: memory.geometries,
        textures: memory.textures,
      });
      frames.push(row);
      row = undefined;
    },
  };
}
