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
