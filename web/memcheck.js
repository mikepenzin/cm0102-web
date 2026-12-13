// The memory the engine takes at its start, and the check that the browser gives it, before anything is downloaded
// (loader.js requirements). Pure but for the Worker, for the test.
//
// The engine (the compact layout, src/recomp_rt/rt_layout.h; docs/web-port/memory-reserve.md) starts with 896 MB:
// its -sINITIAL_MEMORY (web/web.cmake) and what host/web.c wants before the game's first instruction (WEB_START: the
// heap's base 0x30000000 and 128 MB). It grows from there with the game's heap. Up to 0.8.1 it took 1,920 MB at the
// start, and this check asked for 1,856 MB. web/test/memcheck.test.js fails when this number, the layout's and the
// link option do not agree. An engine built with -DCM0102_COMPACT_LAYOUT=OFF needs 0x78000000 / PAGE here.
export const PAGE = 65536;
export const ENGINE_NEED_PAGES = 0x38000000 / PAGE;    // 896 MB
export const ENGINE_MAX_PAGES = 65536;                 // -sMAXIMUM_MEMORY=4GB
export const ENGINE_NEED_MB = Math.round(ENGINE_NEED_PAGES * PAGE / 1048576);

// The check runs in a Worker that is ended as soon as it has answered: its memory goes with it at once. Made in the
// page, the check's memory lived until the browser's collector took it (about a second in a measured run), and Chrome
// on Windows counts every page of a WebAssembly memory against the tab from the moment it is made, written or not.
// false: in the page, as before.
export const CHECK_IN_WORKER = true;
const WORKER_WAIT_MS = 5000;                           // a Worker that has not answered by then: the check in the page

// The check itself: a memory of the engine's start size and maximum, dropped at once. null when the browser gave it,
// else the error's words. It has no name from outside itself: its text is the Worker's source.
export function probeMemory(initial, maximum) {
  try { new WebAssembly.Memory({ initial, maximum }); return null; } catch (e) { return String(e?.message ?? e); }
}

const blobWorker = (source) => new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));

// { error, how }: error is null or the browser's words; how is 'light', 'worker' or 'page' (for the log).
// light (an iPhone or iPad): a memory of one page with the engine's maximum, in the page: a second large memory before
// the download costs a tab there what iOS counts (the owner's go, 10 December 2026); the engine's own refusal later
// gets the same words (loader.js memoryRefused).
export function memoryCheck({ light = false, inWorker = CHECK_IN_WORKER, makeWorker = blobWorker, probe = probeMemory,
  wait = WORKER_WAIT_MS } = {}) {
  if (light) return Promise.resolve({ error: probe(1, ENGINE_MAX_PAGES), how: 'light' });
  const inPage = () => ({ error: probe(ENGINE_NEED_PAGES, ENGINE_MAX_PAGES), how: 'page' });
  if (!inWorker) return Promise.resolve(inPage());
  return new Promise((resolve) => {
    let worker = null, timer = null, done = false;
    const end = (result) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { worker?.terminate(); } catch { /* gone already */ }
      resolve(result ?? inPage());                     // no answer of the Worker: the check in the page
    };
    try {
      worker = makeWorker(`onmessage = (e) => postMessage({ error: (${probeMemory})(e.data[0], e.data[1]) });`);
      worker.onmessage = (e) => end({ error: e.data?.error ?? null, how: 'worker' });
      worker.onerror = () => end(null);
      timer = setTimeout(() => end(null), wait);
      worker.postMessage([ENGINE_NEED_PAGES, ENGINE_MAX_PAGES]);
    } catch {
      end(null);                                       // no Worker here (an old browser, a blocked blob: address)
    }
  });
}

// ---- WebKit's uncollected memories (docs/web-port/ios-reload-memory.md) ----
// WebKit frees a WebAssembly memory when its collector finds it unused, not when its page goes: after a reload, the
// engine's memory of the page before (and of the pages before that) is still in the tab's process, and on an iPhone
// or iPad, where a process has 16 GB of address space for such memories, the next engine is refused ("Out of memory")
// with no collection first (WasmMemory.cpp, Memory::tryCreate: a memory that is not shared is mapped without one).
// A shared memory is different: when its reservation is refused, WebKit collects everything, at once, and tries again
// (tryAllocate: collectSync). So after the engine was refused, the page asks for a shared memory of one page with a
// large maximum: there is no room for it either, WebKit collects, and the engine's old memories are freed.
//   'refused': not given, after the collection: nothing is left of the try.
//   'reserved': given (after the collection, or because there was room): its reservation of maxPages is dropped here
//     and goes at a later collection, so each try asks for less (NUDGE_PAGES).
//   'unsupported': this browser makes no shared memory.
export const NUDGE_PAGES = [65536, 32768, 16384];      // 4 GB, 2 GB, 1 GB
export function nudgeCollection(maxPages = NUDGE_PAGES[0], Memory = globalThis.WebAssembly?.Memory) {
  try {
    new Memory({ initial: 1, maximum: maxPages, shared: true });
    return 'reserved';
  } catch (e) {
    return e instanceof RangeError ? 'refused' : 'unsupported';
  }
}

// The engine's memory grows with the game (memory.grow, from the engine's own script). In WebKit without its "fast
// memory" (an iPhone or iPad) a grow maps a whole new memory and copies, again with no collection first: a refused
// grow is answered with the nudge and tried once more, before the engine hears of it ("the browser gave no more
// memory"). The nudge asks for the least (1 GB): what stays of it when it is given is in the way of the grow that
// follows. The engine's script asks for up to three sizes in one resize (Emscripten's emscripten_resize_heap), so one
// refused resize can be three nudges and six grows; it is the path that ends the game otherwise.
// Returns what puts the browser's own grow back. told(delta, nudge, given): for the log.
export function growAfterCollection(Memory = globalThis.WebAssembly?.Memory, { nudge = nudgeCollection, told = () => {} } = {}) {
  const real = Memory?.prototype?.grow;
  if (typeof real !== 'function') return () => {};
  const grow = function grow(delta) {
    try { return real.call(this, delta); } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      const how = nudge(NUDGE_PAGES.at(-1), Memory);
      try {
        const was = real.call(this, delta);
        told(delta, how, true);
        return was;
      } catch (again) { told(delta, how, false); throw again; }
    }
  };
  Memory.prototype.grow = grow;
  return () => { if (Memory.prototype.grow === grow) Memory.prototype.grow = real; };
}

// For the log of an out-of-memory box: the largest memory the browser still gives, of the sizes asked (MB, largest
// first). Each try is a memory of that size with no room to grow, dropped at once. It tells a process whose address
// space is all but used up (64 MB at most) from one that only lacks one large piece.
// 768, 640 and 576: how near the engine's 896 MB the browser still comes (the owner's iPhone gave 512 when that was the
// most asked, 12 December 2026).
export const PROBE_MB = [768, 640, 576, 512, 256, 128, 64];
export function largestMemory(sizes = PROBE_MB, Memory = globalThis.WebAssembly?.Memory) {
  const asked = [];
  for (const mb of sizes) {
    asked.push(mb);
    try { new Memory({ initial: mb * 16, maximum: mb * 16 }); return { mb, asked }; } catch { /* refused: the next size */ }
  }
  return { mb: 0, asked };
}

// The same, asked in a Worker that is ended as soon as it has answered (review C113): a memory the probe is given goes
// with the Worker, where one made in the page would stay until a collection, in the way of the next start. A Worker is
// of the page's process, so its answer is the page's. No Worker here, or no answer in time: not asked at all (how
// 'none', mb null); the probe is never made in the page.
export function largestMemoryNow({ sizes = PROBE_MB, makeWorker = blobWorker, wait = 2000 } = {}) {
  return new Promise((resolve) => {
    let worker = null, timer = null, done = false;
    const end = (result) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { worker?.terminate(); } catch { /* gone already */ }
      resolve(result ?? { mb: null, asked: [], how: 'none' });
    };
    try {
      worker = makeWorker(`onmessage = (e) => postMessage((${largestMemory})(e.data));`);
      worker.onmessage = (e) => end({ mb: e.data?.mb ?? null, asked: e.data?.asked ?? [], how: 'worker' });
      worker.onerror = () => end(null);
      timer = setTimeout(() => end(null), wait);
      worker.postMessage(sizes);
    } catch {
      end(null);
    }
  });
}
