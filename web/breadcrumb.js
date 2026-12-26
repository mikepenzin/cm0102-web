// The memory breadcrumb of a visit (web/README.md, "The page around the game"). iPhones close a tab that uses too much
// memory with no word to the page (lastvisit.js); one player's save was 448.5 MB after 10 seasons. So while the game
// loads and runs, the visit mark keeps the page's memory numbers, written every few seconds and at each change of
// phase, and the next visit's sudden-stop report carries the last of them: the memory at the moment of the stop.
// Numbers and the phase only: no save name, no path, no account (lastvisit.js crumb keeps only these fields).
// Diagnostics, not a feature: no features.js key.
import { opensToWrite } from './midsave.js';
import { ENGINE_NEED_PAGES, PAGE } from './memcheck.js';

export const PHASES = ['download', 'initialising', 'in game', 'saving', 'loading save', 'editor open', 'editor writing'];
// The fields of a breadcrumb, each a number but the phase.
// players, editorBytes: the data set or save open in the editor (players) and the bytes the editor writes (Squad Hub).
// tab: the whole tab's memory, where the browser measures it (tabMemory).
export const CRUMB_FIELDS = ['wasm', 'heapTop', 'hostTop', 'hostRoom', 'jsUsed', 'jsLimit', 'tab', 'loaded', 'writing', 'players', 'editorBytes', 'phase', 'at'];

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
export function memoryCrumb({ module = null, perf = globalThis.performance, phase, loaded, writing, players, editorBytes, tab, now = Date.now() } = {}) {
  const out = {};
  const put = (k, v) => { const n = num(v); if (n !== undefined && (n > 0 || k === 'at')) out[k] = n; };
  try { put('wasm', module?.HEAPU8?.buffer?.byteLength ?? (typeof module?._rt_web_memory_size === 'function' ? module._rt_web_memory_size() >>> 0 : undefined)); } catch { /* no engine yet */ }
  try { if (typeof module?._rt_web_heap_mark === 'function') put('heapTop', module._rt_web_heap_mark() >>> 0); } catch { /* an older engine */ }
  // The engine's own heap and its room (host/web.c: 240 MB in the compact layout; past it the game stops).
  try { if (typeof module?._rt_web_host_top === 'function') { put('hostTop', module._rt_web_host_top() >>> 0); put('hostRoom', module._rt_web_host_room() >>> 0); } } catch { /* an older engine */ }
  const m = perf?.memory;
  put('jsUsed', m?.usedJSHeapSize);
  put('jsLimit', m?.jsHeapSizeLimit);
  put('tab', tab);                                    // the whole tab, where measured (tabMemory)
  // The save loaded: the engine notes it (rt_web_save_loaded, host/web.c, from its load 0x82a9c0); else the caller's.
  let fromEngine;
  try { if (typeof module?._rt_web_save_loaded === 'function') fromEngine = module._rt_web_save_loaded() >>> 0; } catch { /* an older engine */ }
  put('loaded', fromEngine || loaded);
  put('writing', writing);
  put('players', players);
  put('editorBytes', editorBytes);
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

// The engine's memory figures of a breadcrumb as the words of a log line (crumbLines, memoryNowLine).
const memoryParts = (c) => {
  const parts = [];
  if (c.wasm) parts.push(`engine memory ${mb(c.wasm)}`);
  if (c.heapTop) parts.push(`guest heap high-water ${mb(c.heapTop)}`);
  if (c.hostTop) parts.push(`engine's own heap ${mb(c.hostTop)}${c.hostRoom ? ` of ${mb(c.hostRoom)}` : ''}`);
  if (c.jsUsed) parts.push(`JavaScript heap ${Math.round(c.jsUsed / 1048576)}${c.jsLimit ? ` of ${Math.round(c.jsLimit / 1048576)}` : ''} MB`);
  if (c.tab) parts.push(`the tab ${Math.round(c.tab / 1048576)} MB`);
  return parts;
};

// The line for an engine that ended with no error at all (Firefox, a browser that dropped the run: the triage of 10
// December 2026, 3a): the memory at that moment, numbers only, so the report says whether memory was high.
export function memoryNowLine({ module = null, perf = globalThis.performance } = {}) {
  const parts = memoryParts(memoryCrumb({ module, perf }));
  return `page: memory when the engine ended: ${parts.length ? parts.join(', ') : 'no numbers (the browser told none)'}`;
}

// The line of the sudden-stop report for the last visit's breadcrumb (none: no line).
export function crumbLines(stop, now = Date.now()) {
  const c = cleanCrumb(stop?.crumb);
  if (!Object.keys(c).some((k) => k !== 'at' && k !== 'phase')) return [];
  const parts = memoryParts(c);
  if (c.loaded) parts.push(`save loaded ${mb(c.loaded)}`);
  if (c.writing) parts.push(`save being written ${mb(c.writing)}`);
  if (c.players) parts.push(`${c.players} players in the editor`);
  if (c.editorBytes) parts.push(`editor writing ${mb(c.editorBytes)}`);
  const when = c.at ? `, ${Math.round((now - c.at) / 1000)} s before this visit` : '';
  return [`page: memory at the last breadcrumb (${c.phase ?? 'unknown phase'}${when}): ${parts.join(', ')}`];
}

// The line of the sudden-stop report when the stop was most likely iOS closing the tab for its memory: an iPhone or iPad,
// in the foreground (a stop in the background is the system freeing memory for another app), and the engine's memory
// at MEMORY_STOP or over it at the last breadcrumb: the engine had its memory (memcheck.js: 896 MB from its start,
// growing with the game; up to 0.8.1 a reserve of 1,856 MB once the game ran, and this mark 1,024 MB). iOS says nothing
// to the page (report 7ksrt3, 8 December 2026: Chrome on an iPhone, the Asyncify engine, a new game stopped after
// "Initialising Leagues"). The engine's memory is not all the tab used: "probably".
export const MEMORY_STOP = ENGINE_NEED_PAGES * PAGE;
export function memoryStopLines(stop) {
  const c = cleanCrumb(stop?.crumb);
  if (!stop || stop.away || !/^(iPhone|iPad)$/.test(String(stop.device)) || !(c.wasm >= MEMORY_STOP)) return [];
  return [`page: probably closed by iOS for memory: a stop in the foreground on an ${stop.device}, the engine's memory ${mb(c.wasm)} at the last breadcrumb`];
}

// An Android phone's visit that was in the background when the page was last alive: the phone closed the tab to free
// memory (triage of 10 December 2026, 3b). iPhones and iPads have their own line (memoryStopLines).
export const closedInBackground = (stop) => Boolean(stop?.android && stop.away && !stop.closed);   // closed: told by an earlier visit (lastvisit.js)

// The download breadcrumb (loader.js, the start): what the start did last before the engine ran, kept with the visit
// mark and written at once at each change (a phase, a large file begun or done, the trial compile) and at most once a
// second for the bytes, so the report of a stop during the download or the engine's start says where it was (the
// owner's iPhone, 9 December 2026: restarts in the first download, then "stopped while starting the engine" with an
// empty log). Numbers, the phase, and the paths of game files being fetched (the server's list: no player's data).
// Inside "user folder" (10 December 2026, an iPhone's Asyncify start that died there in a loop): the vault opened, its
// restore, the user folder read from the browser's storage, the cloud saves. "files into memory": the game files read
// whole when the engine's reads are not hooked (they come while the user folder is read: intoMemory says how much).
export const DL_PHASES = ['download', 'engine load', 'files install', 'files into memory', 'user folder', 'vault open', 'vault restore',
  'user folder read', 'cloud saves', 'engine main'];
export const COMPILE_STATES = ['running', 'done', 'skipped', 'failed'];
const DL_NUMS = ['got', 'total', 'done', 'files', 'conns', 'at', 'intoMemory', 'vaultFiles', 'vaultBytes', 'stored', 'readFiles', 'readBytes'];
const gamePath = (p) => typeof p === 'string' && /^[\w .()/+-]{1,120}$/.test(p) && !p.includes('..');

// Only the download breadcrumb's own fields: numbers, a phase of DL_PHASES, a compile state, and at most 8 files in
// flight ({ path, got, size }).
export function cleanDownload(d) {
  const out = {};
  if (!d || typeof d !== 'object') return out;
  if (DL_PHASES.includes(d.phase)) out.phase = d.phase;
  if (COMPILE_STATES.includes(d.compile)) out.compile = d.compile;
  if (typeof d.hooked === 'boolean') out.hooked = d.hooked;
  for (const k of DL_NUMS) if (num(d[k]) !== undefined) out[k] = d[k];
  if (Array.isArray(d.open)) {
    const open = d.open.filter((f) => gamePath(f?.path)).slice(0, 8)
      .map((f) => ({ path: f.path, got: num(f.got) ?? 0, size: num(f.size) ?? 0 }));
    if (open.length) out.open = open;
  }
  return out;
}

// The lines of the sudden-stop report for the last visit's download breadcrumb (none: no line).
export function downloadLines(stop, now = Date.now()) {
  const d = cleanDownload(stop?.dl);
  if (!d.phase) return [];
  const parts = [`phase ${d.phase}`];
  if (d.total) parts.push(`${mb(d.got ?? 0)} of ${mb(d.total)}`);
  if (d.files) parts.push(`${d.done ?? 0} of ${d.files} files`);
  if (d.conns) parts.push(`${d.conns} connection${d.conns > 1 ? 's' : ''}`);
  if (d.compile) parts.push(`trial compile ${d.compile}`);
  if (typeof d.hooked === 'boolean') parts.push(`the engine's reads ${d.hooked ? 'hooked' : 'not hooked'}`);
  if (d.intoMemory) parts.push(`${mb(d.intoMemory)} of game files coming into memory`);
  if (d.vaultFiles !== undefined || d.vaultBytes) parts.push(`the vault's restore: ${d.vaultFiles ?? 0} files, ${mb(d.vaultBytes ?? 0)}`);
  if (d.stored) parts.push(`the browser's storage before the user folder was read: ${mb(d.stored)}`);
  if (d.readFiles !== undefined || d.readBytes) parts.push(`the user folder read: ${d.readFiles ?? 0} files, ${mb(d.readBytes ?? 0)}`);
  const when = d.at ? `, ${Math.round((now - d.at) / 1000)} s before this visit` : '';
  const lines = [`page: the start at the last download breadcrumb${when}: ${parts.join(', ')}`];
  for (const f of d.open ?? []) lines.push(`page:   in flight: ${f.path}, ${mb(f.got)} of ${mb(f.size)}`);
  return lines;
}

// How long after the last close of a save file the page counts the save as over, with an engine that does not tell
// (no rt_web_saving): one save opens temp_save_file.sav about 138 times (review C48).
export const QUIET_MS = 3000;

// The breadcrumb of the running page. visit: the mark (lastvisit.js); module(): the engine's Module, or null. The
// phase is "saving" for the whole save: the engine's flag (rt_web_saving, season.c's wrap of save_game_data 0x82e430),
// else from the first write open of a .sav to QUIET_MS after its last close. The mark is written when the phase changes
// and on the timer (tick), not at each open or close of a save's file.
// onPhase(phase): the phase changed.
export function createCrumbTracker({ visit, module = () => null, now = () => Date.now(), log = () => {}, tab = () => undefined, onPhase = () => {} }) {
  let writing = null, open = false, lastClose = 0, phase = null, editor = null, readSize = 0;
  const engineSaving = () => {
    const m = module();
    try { return typeof m?._rt_web_saving === 'function' ? Boolean(m._rt_web_saving()) : null; } catch { return null; }
  };
  const saving = () => {
    const e = engineSaving();
    if (e !== null) return e;
    return open || (lastClose > 0 && now() - lastClose < QUIET_MS);
  };
  // The save the engine reads while the game says "Loading game data": the size of the last .sav opened for reading.
  const loadingSave = () => readSize > 0 && /^(Loading game data|Processing)/i.test(String(visit.currentStep));
  const phaseNow = () => {
    if (saving()) return 'saving';
    if (editor?.phase) return editor.phase;
    return loadingSave() ? 'loading save' : phaseOf(visit.currentStep, false);
  };
  const write = () => {
    if (!visit.active) return;
    const s = saving();
    if (!s) writing = null;
    if (!loadingSave() && visit.currentStep === 'in the game') readSize = 0;
    const was = phase;
    phase = phaseNow();
    if (phase !== was) onPhase(phase);
    if (phase === 'loading save' && was !== phase) log(`page: loading a save of ${mb(readSize)}`);
    let size;
    const m = module();
    if (s && writing) { try { size = m?.FS?.stat(writing).size; } catch { /* gone */ } }
    visit.crumb(memoryCrumb({ module: m, phase, writing: size, loaded: phase === 'loading save' ? readSize : undefined,
      players: editor?.players, editorBytes: editor?.bytes, tab: tab(), now: now() }));
  };
  const onChange = () => { if (visit.active && phaseNow() !== phase) write(); };
  return {
    tick: write,                                       // the timer (every 5 s)
    saving,                                            // a save is being written now (the reload of bigset.js and the year ledger, yearbook.js, wait)
    phaseMayChange: onChange,                          // a step of the visit
    // The editor (Squad Hub): { phase: 'editor open' | 'editor writing', players, bytes }, or null when it is closed.
    editor(state) { editor = state && PHASES.includes(state.phase) ? state : null; write(); },
    opened(path, flags) {                              // an open of a file by the engine
      if (typeof path !== 'string' || !/\.sav$/i.test(path)) return;
      if (!opensToWrite(flags)) {                      // a save read: its size, for the phase "loading save"
        try { readSize = module()?.FS?.stat(path).size || 0; } catch { readSize = 0; }
        return;
      }
      writing = path;
      open = true;
      onChange();
    },
    closed(path) { if (writing && path === writing) { open = false; lastClose = now(); onChange(); } },
  };
}

// The lines of the page's life, in the log (and, once written, the mark's tail): what the page did when the system
// closed it or sent it to the background. event: 'pagehide', 'visibilitychange' (hidden or visible) or 'freeze'; ms: the
// time since the page started (performance.now()). Numbers and words of the page, nothing of the player.
export function lifecycleLine(event, ms, detail = '') {
  return `page: ${event}${detail ? ` (${detail})` : ''} ${Math.round(ms / 1000)} s after the page started`;
}

// The device's memory in GB (navigator.deviceMemory: Chrome and Edge give it; Safari does not).
export function deviceMemoryLine(nav = globalThis.navigator) {
  const gb = nav?.deviceMemory;
  return `page: device memory ${typeof gb === 'number' && gb > 0 ? `${gb} GB` : 'not given'}`;
}

// A device that tells it has 2 GB of memory or less (navigator.deviceMemory: Chrome and Edge; rounded down to a power of two):
// the engine's reserve may not fit there (a Chromebook of 2 GB on Chrome 103, triage of 10 December 2026, 3c).
export function lowMemoryDevice(nav = globalThis.navigator) {
  const gb = nav?.deviceMemory;
  return typeof gb === 'number' && gb > 0 && gb <= 2;
}

// ---- What the page did last before a sudden stop (docs/research/2026-12-18-sudden-stops.md) ----
// A report of a stop had the log of up to 10 s before it and the memory, not whether the game was at work or waiting
// for the player, nor the game's day: two Android stops at the same point of a save could not be told apart from a
// player looking at the news. The heartbeat now carries these numbers and the day.

// The end of a save's load as the engine logs it ("Loading game data took 2.0 s", "Processing, Please Wait ... took
// 4.4 s"): the step's name, else null. The page's line of the memory after a load (loader.js logLoadMemory) waited for
// "Processing, Please Wait took", which the engine never writes, so it came only after Loading game data.
export function loadDoneStep(stage) {
  const m = /^(Loading game data|Processing, Please Wait)(?: \.\.\.)? took [\d.]+ s$/.exec(String(stage));
  return m ? m[1] : null;
}

// The game's day of a progress line ("Saturday 4th March 2006 (Afternoon) took 4.0 s"): "Saturday 4th March 2006
// (Afternoon)", else null. Only a weekday, a day, a month, a year and the part of the day: no name, no path.
const GAME_DAY = /^([\p{L}]{3,12} \d{1,2}[\p{L}]{0,3}\.? [\p{L}]{3,12} \d{4}(?: \([\p{L} ]{3,20}\))?)(?: took [\d.]+ s)?$/u;
export function gameDayOf(stage) {
  return GAME_DAY.exec(String(stage))?.[1] ?? null;
}

// The heartbeat's fields as the report's line: workAgo, inputAgo (seconds before the heartbeat: the engine's last
// work between two sleeps, loader.js stoppableSleep; the player's last input), gameDay (gameDayOf). At work: its last
// work less than WORKING_S before. Numbers and the day only; nothing else is said.
const WORKING_S = 2;
export function activityLines(stop) {
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined);
  const work = n(stop?.workAgo), input = n(stop?.inputAgo);
  const day = typeof stop?.gameDay === 'string' && gameDayOf(stop.gameDay) === stop.gameDay ? stop.gameDay : null;
  const parts = [];
  if (work !== undefined) parts.push(`the game was ${work < WORKING_S ? 'at work' : 'waiting for the player'} (its last work ${Math.round(work)} s before)`);
  if (input !== undefined) parts.push(`the player's last input ${Math.round(input)} s before`);
  if (!parts.length && !day) return [];
  const dayPart = day ? `the last game day in the log: ${day}` : '';
  return [parts.length ? `page: at the last heartbeat ${parts.join(', ')}${day ? `; ${dayPart}` : ''}` : `page: at the last heartbeat: ${dayPart}`];
}

// The whole tab's memory, where the browser measures it: performance.measureUserAgentSpecificMemory, Chromium 89 and
// later, only in a cross-origin-isolated page (COOP and COEP headers), which this site is not (18 December 2026): so
// today nothing, and the breadcrumb keeps the JavaScript heap only (performance.memory, Chromium: Chrome, Edge, Opera,
// Chrome on Android; not Firefox or Safari). Never called where it cannot answer: a measure waits for a collection
// (seconds).
const canMeasure = ({ isolated, perf }) => Boolean(isolated && typeof perf?.measureUserAgentSpecificMemory === 'function');
export function tabMemoryHow({ isolated = globalThis.crossOriginIsolated === true, perf = globalThis.performance } = {}) {
  if (canMeasure({ isolated, perf })) return 'the whole tab (measureUserAgentSpecificMemory)';
  if (perf?.memory) return 'the JavaScript heap only (Chrome)';
  return 'none (this browser tells none)';
}
export async function tabMemory({ isolated = globalThis.crossOriginIsolated === true, perf = globalThis.performance } = {}) {
  if (!canMeasure({ isolated, perf })) return undefined;
  try { const r = await perf.measureUserAgentSpecificMemory(); return num(r?.bytes); } catch { return undefined; }
}
