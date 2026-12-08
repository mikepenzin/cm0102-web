// The memory breadcrumb of a visit (web/README.md, "The page around the game"). iPhones close a tab that uses too much
// memory with no word to the page (lastvisit.js); one player's save was 448.5 MB after 10 seasons. So while the game
// loads and runs, the visit mark keeps the page's memory numbers, written every few seconds and at each change of
// phase, and the next visit's sudden-stop report carries the last of them: the memory at the moment of the stop.
// Numbers and the phase only: no save name, no path, no account (lastvisit.js crumb keeps only these fields).
// Diagnostics, not a feature: no features.js key.

export const PHASES = ['download', 'initialising', 'in game', 'saving'];
// The fields of a breadcrumb, each a number but the phase.
export const CRUMB_FIELDS = ['wasm', 'heapTop', 'jsUsed', 'jsLimit', 'loaded', 'writing', 'phase', 'at'];

// The phase of the visit mark's step (lastvisit.js): saving while the game writes a save.
export function phaseOf(step, saving = false) {
  if (saving) return 'saving';
  if (/^(downloading|reading) the game files/i.test(String(step))) return 'download';
  if (step === 'in the game' || /cloud/.test(String(step))) return 'in game';     // the cloud sync runs in the game
  return 'initialising';
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined);

// A breadcrumb now. module: the engine's Module (or null before it exists); perf: performance (Chrome has .memory);
// loaded, writing: the bytes of the save loaded last and of a save being written (0 or none: left out).
export function memoryCrumb({ module = null, perf = globalThis.performance, phase, loaded, writing, now = Date.now() } = {}) {
  const out = {};
  const put = (k, v) => { const n = num(v); if (n !== undefined && (n > 0 || k === 'at')) out[k] = n; };
  try { put('wasm', module?.HEAPU8?.buffer?.byteLength ?? (typeof module?._rt_web_memory_size === 'function' ? module._rt_web_memory_size() >>> 0 : undefined)); } catch { /* no engine yet */ }
  try { if (typeof module?._rt_web_heap_mark === 'function') put('heapTop', module._rt_web_heap_mark() >>> 0); } catch { /* an older engine */ }
  const m = perf?.memory;
  put('jsUsed', m?.usedJSHeapSize);
  put('jsLimit', m?.jsHeapSizeLimit);
  // The save loaded: the engine notes it (rt_web_save_loaded, host/web.c, from its load 0x82a9c0); else the caller's.
  let fromEngine;
  try { if (typeof module?._rt_web_save_loaded === 'function') fromEngine = module._rt_web_save_loaded() >>> 0; } catch { /* an older engine */ }
  put('loaded', fromEngine || loaded);
  put('writing', writing);
  if (PHASES.includes(phase)) out.phase = phase;
  put('at', now);
  return out;
}

// Only the breadcrumb's own fields, numbers, and a phase of the four (what lastvisit.js keeps).
export function cleanCrumb(c) {
  const out = {};
  if (!c || typeof c !== 'object') return out;
  for (const k of CRUMB_FIELDS) {
    if (k === 'phase') { if (PHASES.includes(c.phase)) out.phase = c.phase; } else if (num(c[k]) !== undefined) out[k] = c[k];
  }
  return out;
}

const mb = (b) => `${Math.round((b / 1048576) * 10) / 10} MB`;

// The line of the sudden-stop report for the last visit's breadcrumb (none: no line).
export function crumbLines(stop, now = Date.now()) {
  const c = cleanCrumb(stop?.crumb);
  if (!Object.keys(c).some((k) => k !== 'at' && k !== 'phase')) return [];
  const parts = [];
  if (c.wasm) parts.push(`engine memory ${mb(c.wasm)}`);
  if (c.heapTop) parts.push(`guest heap high-water ${mb(c.heapTop)}`);
  if (c.jsUsed) parts.push(`JavaScript heap ${Math.round(c.jsUsed / 1048576)}${c.jsLimit ? ` of ${Math.round(c.jsLimit / 1048576)}` : ''} MB`);
  if (c.loaded) parts.push(`save loaded ${mb(c.loaded)}`);
  if (c.writing) parts.push(`save being written ${mb(c.writing)}`);
  const when = c.at ? `, ${Math.round((now - c.at) / 1000)} s before this visit` : '';
  return [`page: memory at the last breadcrumb (${c.phase ?? 'unknown phase'}${when}): ${parts.join(', ')}`];
}

// The line of the sudden-stop report when the stop was most likely iOS closing the tab for its memory: an iPhone or iPad,
// in the foreground (a stop in the background is the system freeing memory for another app), and the engine's memory
// over MEMORY_STOP at the last breadcrumb. iOS says nothing to the page (report 7ksrt3, 8 December 2026: Chrome on an
// iPhone, the Asyncify engine, a new game stopped after "Initialising Leagues"). The engine's memory is its reserve
// (1,856 MB once the game runs, web/README.md, Browser requirements), not what the tab used: "probably".
export const MEMORY_STOP = 1024 * 1048576;
export function memoryStopLines(stop) {
  const c = cleanCrumb(stop?.crumb);
  if (!stop || stop.away || !/^(iPhone|iPad)$/.test(String(stop.device)) || !(c.wasm > MEMORY_STOP)) return [];
  return [`page: probably closed by iOS for memory: a stop in the foreground on an ${stop.device}, the engine's memory ${mb(c.wasm)} at the last breadcrumb`];
}

// How long after the last close of a save file the page counts the save as over, with an engine that does not tell
// (no rt_web_saving): one save opens temp_save_file.sav about 138 times (review C48).
export const QUIET_MS = 3000;

// The breadcrumb of the running page. visit: the mark (lastvisit.js); module(): the engine's Module, or null. The
// phase is "saving" for the whole save: the engine's flag (rt_web_saving, season.c's wrap of save_game_data 0x82e430),
// else from the first write open of a .sav to QUIET_MS after its last close. The mark is written when the phase changes
// and on the timer (tick), not at each open or close of a save's file.
export function createCrumbTracker({ visit, module = () => null, now = () => Date.now() }) {
  let writing = null, open = false, lastClose = 0, phase = null;
  const engineSaving = () => {
    const m = module();
    try { return typeof m?._rt_web_saving === 'function' ? Boolean(m._rt_web_saving()) : null; } catch { return null; }
  };
  const saving = () => {
    const e = engineSaving();
    if (e !== null) return e;
    return open || (lastClose > 0 && now() - lastClose < QUIET_MS);
  };
  const write = () => {
    if (!visit.active) return;
    const s = saving();
    if (!s) writing = null;
    phase = phaseOf(visit.currentStep, s);
    let size;
    const m = module();
    if (s && writing) { try { size = m?.FS?.stat(writing).size; } catch { /* gone */ } }
    visit.crumb(memoryCrumb({ module: m, phase, writing: size, now: now() }));
  };
  const onChange = () => { if (visit.active && phaseOf(visit.currentStep, saving()) !== phase) write(); };
  return {
    tick: write,                                       // the timer (every 5 s)
    phaseMayChange: onChange,                          // a step of the visit
    opened(path, flags) {                              // an open of a file by the engine
      if (typeof path !== 'string' || !/\.sav$/i.test(path)) return;
      const writes = typeof flags === 'string' ? /[wa+]/.test(flags) : (flags & 3) !== 0;
      if (!writes) return;
      writing = path;
      open = true;
      onChange();
    },
    closed(path) { if (writing && path === writing) { open = false; lastClose = now(); onChange(); } },
  };
}
