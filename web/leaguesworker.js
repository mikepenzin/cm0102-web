// The engine with no picture, in a Worker: one run that makes a saved game and ends (leaguesrun.js; the runs are in
// src/recomp_rt/win/leagues_run.c). The Worker's end gives back all of the engine's memory.
//
// It is sent { engine, files, env, settings, save, want }: the addresses of the engine's two files; the game files with
// their addresses; the engine's environment; the text of settings.txt; the saved game to load ({ name, bytes }) or null;
// the names of the saves wanted. It answers { log } for each line, { started } with the times, and at the end
// { files, code, memory } or { error }.
'use strict';

// The engine is linked for a page: SDL draws into a canvas of a document. This one takes the pictures and drops them (no
// WebGL, so SDL draws them itself, into an array).
const nothing = () => {};
const drawing = { createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData: nothing };
const makeCanvas = () => ({ width: 800, height: 600, clientWidth: 800, clientHeight: 600, id: 'canvas', style: {}, addEventListener: nothing, removeEventListener: nothing,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }), getContext: (kind) => (kind === '2d' ? drawing : null), toDataURL: () => 'data:,' });
const canvas = makeCanvas();
Object.assign(self, { window: self, innerWidth: 800, innerHeight: 600, scrollX: 0, scrollY: 0, devicePixelRatio: 1, screen: { width: 800, height: 600, addEventListener: nothing },
  document: { addEventListener: nothing, removeEventListener: nothing, querySelector: () => canvas, getElementById: () => canvas, createElement: makeCanvas,
    body: { style: {} }, documentElement: { style: {} }, title: '', hidden: false, visibilityState: 'visible' } });

const say = (m, transfer) => self.postMessage(m, transfer ?? []);
const CACHE = 'cm0102-game-files';                    // loader.js: the game files that the page keeps

// What a run reads whole. The language database (204 MB, of which it reads 512 bytes) and the pictures stay outside until
// they are read.
const NEEDED = (f) => f.size > 0 && f.size < 65536 || /^(cm0102\.exe|hall_of_fame\.bin|Seasons\/.*|Data\/.*\.(dat|lng|cfg|mbr|fnt))$/i.test(f.path);

// A game file out of the page's cache, whole or in parts (gameparts.js), as a Response; null: from the server.
async function fromCache(f, cache) {
  try {
    const file = await (await import('/gameparts.js')).keptFile(cache, f.url, f.size);
    return file && new Response(file instanceof Blob ? file : file.stream());
  } catch { return null; }
}
async function bytesOf(f, cache) {
  const kept = await fromCache(f, cache);
  const r = kept ?? await fetch(f.url);
  if (!r.ok) throw new Error(`${f.path}: HTTP ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length !== f.size) throw new Error(`${f.path}: ${bytes.length} of ${f.size} bytes`);
  return bytes;
}

// The start of the language database: all that a run reads of it.
const HEAD = (f) => /^Data\/language\.ldb$/i.test(f.path);
async function headOf(f, cache, n = 65536) {
  const stop = new AbortController(), r = await fromCache(f, cache) ?? await fetch(f.url, { signal: stop.signal });
  if (!r.ok) throw new Error(`${f.path}: HTTP ${r.status}`);
  const reader = r.body.getReader(), out = new Uint8Array(Math.min(n, f.size));
  for (let at = 0; at < out.length;) {
    const { done, value } = await reader.read();
    if (done) throw new Error(`${f.path}: ${at} of ${f.size} bytes`);
    const part = value.subarray(0, out.length - at);
    out.set(part, at); at += part.length;
  }
  stop.abort(); reader.cancel().catch(() => {});
  return out;
}

// A file that is not in memory, with the first bytes of it (head) or none. A read past them asks the server for the whole
// file, and waits: a Worker may.
function outside(FS, path, f, head = null) {
  FS.writeFile(path, new Uint8Array(0));
  const { node } = FS.lookupPath(path);
  node.usedBytes = f.size;                             // what stat and a seek to the end tell
  let have = head ?? new Uint8Array(0);
  node.stream_ops = { ...node.stream_ops, read(stream, buffer, offset, length, position) {
    const to = Math.min(f.size, position + length);
    if (position >= to) return 0;
    if (to > have.length) {
      const x = new XMLHttpRequest();
      x.open('GET', f.url, false); x.responseType = 'arraybuffer'; x.send();
      have = new Uint8Array(x.response ?? 0);
      say({ outside: f.path, bytes: have.length });
      if (x.status !== 200 || have.length !== f.size) throw new Error(`${f.path}: HTTP ${x.status}, ${have.length} of ${f.size} bytes`);
    }
    buffer.set(have.subarray(position, to), offset);
    return to - position;
  } };
}

self.onmessage = async ({ data: job }) => {
  const t0 = performance.now(), secs = () => (performance.now() - t0) / 1000;
  let memory = null, M;
  const fail = (e) => say({ error: String(e?.message ?? e), stack: e?.stack ?? null });
  self.addEventListener('unhandledrejection', (e) => { if (e.reason?.name !== 'ExitStatus') fail(e.reason); });
  try {
    const cache = await self.caches?.open(CACHE).catch(() => null);
    const inside = new Map(), heads = new Map();
    let bytes = 0;
    for (const f of job.files) if (NEEDED(f)) { inside.set(f.path, await bytesOf(f, cache)); bytes += f.size; } else if (HEAD(f)) heads.set(f.path, await headOf(f, cache));
    const filesAt = secs();
    self.Module = M = {
      canvas,
      arguments: ['--game', '/game', '-seed', '1'],
      locateFile: (name) => (name.endsWith('.wasm') ? job.engine.wasm : name),
      print: (line) => say({ log: line }), printErr: (line) => say({ log: line }),
      instantiateWasm(imports, receive) {
        const made = (r) => { memory = r.instance.exports.memory; receive(r.instance); };
        WebAssembly.instantiateStreaming(fetch(job.engine.wasm), imports).catch(async () => WebAssembly.instantiate(await (await fetch(job.engine.wasm)).arrayBuffer(), imports)).then(made, fail);
        return {};
      },
      preRun: [() => {
        const { FS } = M;
        for (const f of job.files) {
          const path = `/game/${f.path}`;
          FS.mkdirTree(path.slice(0, path.lastIndexOf('/')));
          if (inside.has(f.path)) FS.writeFile(path, inside.get(f.path), { canOwn: true }); else outside(FS, path, f, heads.get(f.path));
        }
        inside.clear();
        FS.mkdirTree('/user');
        FS.writeFile('/user/settings.txt', job.settings);
        if (job.save) FS.writeFile(`/user/${job.save.name}`, job.save.bytes, { canOwn: true });
        Object.assign(M.ENV, { HOME: '/user', RECOMP_USER_DIR: '/user', RECOMP_NO_BOX: '1', SDL_AUDIODRIVER: 'dummy' }, job.env);
      }],
      onRuntimeInitialized() {
        say({ started: { files: filesAt, bytes, engine: secs() } });
        Promise.resolve(M.callMain(M.arguments)).catch((e) => { if (e?.name !== 'ExitStatus') fail(e); });
      },
      onAbort: fail,
      onExit(code) {
        const files = {};
        for (const name of job.want) { try { files[name] = M.FS.readFile(`/user/${name}`); } catch { /* not written */ } }
        say({ files, code, memory: memory?.buffer.byteLength ?? 0, seconds: secs() }, Object.values(files).map((b) => b.buffer));
      },
    };
    self.importScripts(job.engine.js);
  } catch (e) { fail(e); }
};
