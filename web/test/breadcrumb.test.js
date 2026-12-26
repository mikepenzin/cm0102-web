// Tests of the memory breadcrumb (breadcrumb.js, lastvisit.js crumb): what the page had in memory when the system
// closed the tab. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mountVisitMark } from '../lastvisit.js';
import { memoryCrumb, crumbLines, phaseOf, createCrumbTracker, memoryStopLines, MEMORY_STOP, lifecycleLine, deviceMemoryLine, cleanDownload, downloadLines, memoryNowLine, closedInBackground, lowMemoryDevice } from '../breadcrumb.js';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
const MB = 1024 * 1024;
const engine = { HEAPU8: { buffer: { byteLength: 1920 * MB } }, _rt_web_heap_mark: () => 0x4f000000 };
const perf = { memory: { usedJSHeapSize: 80 * MB, totalJSHeapSize: 100 * MB, jsHeapSizeLimit: 4096 * MB } };

test('the breadcrumb holds the memory numbers, the sizes of the saves and the phase', () => {
  const c = memoryCrumb({ module: engine, perf, phase: 'in game', loaded: 448.5 * MB, writing: 12 * MB, now: 5000 });
  assert.deepEqual(c, { wasm: 1920 * MB, heapTop: 0x4f000000, jsUsed: 80 * MB, jsLimit: 4096 * MB, loaded: 448.5 * MB,
    writing: 12 * MB, phase: 'in game', at: 5000 });
  // A browser without performance.memory, an engine without the heap export, no save: those numbers are left out.
  assert.deepEqual(memoryCrumb({ module: { HEAPU8: { buffer: { byteLength: 64 * MB } } }, perf: {}, phase: 'download', now: 1 }),
    { wasm: 64 * MB, phase: 'download', at: 1 });
  assert.deepEqual(memoryCrumb({ module: null, phase: 'download', now: 2 }), { phase: 'download', at: 2 });
  // The engine of the site exports no HEAPU8: it tells its memory and the save it loaded itself (host/web.c).
  assert.deepEqual(memoryCrumb({ module: { _rt_web_memory_size: () => 1920 * MB, _rt_web_save_loaded: () => 40 * MB }, perf: {}, phase: 'in game', loaded: 1, now: 3 }),
    { wasm: 1920 * MB, loaded: 40 * MB, phase: 'in game', at: 3 });
});

test('the phases: download, initialising, in game, saving', () => {
  assert.equal(phaseOf('downloading the game files'), 'download');
  assert.equal(phaseOf('reading the game files'), 'download');
  assert.equal(phaseOf('starting'), 'initialising');
  assert.equal(phaseOf('starting the engine'), 'initialising');
  assert.equal(phaseOf('sending saves to the cloud'), 'in game');
  assert.equal(phaseOf('Loading game data'), 'initialising');
  assert.equal(phaseOf('Initialising game data'), 'initialising');
  assert.equal(phaseOf('in the game'), 'in game');
  assert.equal(phaseOf('in the game', true), 'saving');
});

test('the breadcrumb is written into the visit mark at once', () => {
  const s = store();
  const v = mountVisitMark({ storage: s, now: () => 1000 });
  v.crumb({ phase: 'download', at: 1 });
  assert.equal(s.m.size, 0, 'nothing before the game starts loading');
  v.begin({ step: 'downloading the game files' });
  v.crumb(memoryCrumb({ module: engine, perf, phase: 'download', now: 1000 }));
  const kept = JSON.parse(s.m.get('cm0102-visit'));
  assert.equal(kept.crumb.wasm, 1920 * MB);
  assert.equal(kept.crumb.phase, 'download');
  // A later step and the heartbeat keep the last breadcrumb.
  v.step('Loading game data');
  v.alive(['a line'], { ran: 5 });
  assert.equal(JSON.parse(s.m.get('cm0102-visit')).crumb.phase, 'download');
});

test('the breadcrumb survives a reload: the next visit reads it with the sudden stop', () => {
  const s = store();
  let t = 1_000_000;
  const first = mountVisitMark({ storage: s, now: () => t });
  first.begin({ step: 'in the game', device: 'iPhone', engine: 'jspi' });
  first.crumb(memoryCrumb({ module: engine, perf: {}, phase: 'saving', loaded: 448.5 * MB, writing: 300 * MB, now: t }));
  t += 60_000;                                              // the system closes the tab: no pagehide
  const next = mountVisitMark({ storage: s, now: () => t });
  const stop = next.takeLastStop();
  assert.deepEqual(stop.crumb, { wasm: 1920 * MB, heapTop: 0x4f000000, loaded: 448.5 * MB, writing: 300 * MB, phase: 'saving', at: 1_000_000 });
});

test('the breadcrumb goes with the sudden-stop report, in plain numbers', () => {
  const stop = { step: 'in the game', crumb: { wasm: 1920 * MB, heapTop: 0x4f000000, jsUsed: 80 * MB, jsLimit: 4096 * MB,
    loaded: 448.5 * MB, writing: 300 * MB, phase: 'saving', at: 1_000_000 }, seenAt: 1_010_000 };
  const lines = crumbLines(stop, 1_100_000);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^page: memory at the last breadcrumb \(saving, 100 s before this visit\): /);
  for (const part of ['engine memory 1920 MB', 'guest heap high-water 1264 MB', 'JavaScript heap 80 of 4096 MB', 'save loaded 448.5 MB', 'save being written 300 MB'])
    assert.ok(lines[0].includes(part), part);
  assert.deepEqual(crumbLines({ step: 'in the game' }, 1), [], 'no breadcrumb, no line');
});

test('the breadcrumb holds no personal data: only its numbers and the phase', () => {
  const s = store();
  const v = mountVisitMark({ storage: s, now: () => 7 });
  v.begin({ step: 'in the game' });
  // Whatever is passed, only the known fields as numbers, and the phase as one of its four words, are kept.
  v.crumb({ wasm: 5, phase: 'in game', at: 7, save: 'Arsenal 2011-07-01.sav', email: 'me@example.com', loaded: '448 MB', name: 'Mike' });
  const kept = JSON.parse(s.m.get('cm0102-visit')).crumb;
  assert.deepEqual(kept, { wasm: 5, phase: 'in game', at: 7 });
  v.crumb({ wasm: 5, phase: 'Arsenal 2011-07-01.sav', at: 7 });
  assert.deepEqual(JSON.parse(s.m.get('cm0102-visit')).crumb, { wasm: 5, at: 7 }, 'a phase that is not one of the four is dropped');
  const text = JSON.stringify(memoryCrumb({ module: engine, perf, phase: 'in game', loaded: 1, writing: 2, now: 3 }));
  assert.ok(!/sav|@|\//.test(text), text);
});

// Review C48: a save opens temp_save_file.sav about 138 times. The phase stays "saving" for the whole save (the
// engine's save flag, rt_web_saving: season.c's wrap of save_game_data 0x82e430), and the mark is written on a change
// of phase and on the timer only, not at each open.
test('a save keeps the phase "saving" from its start to its end, and writes the mark only on a change and the timer', () => {
  const s = store();
  let t = 1000, engineSaving = 0;
  const visit = mountVisitMark({ storage: s, now: () => t });
  let writes = 0;
  const real = s.setItem;
  s.setItem = (k, v) => { writes++; return real(k, v); };
  const module = { _rt_web_memory_size: () => 1920 * MB, _rt_web_saving: () => engineSaving, FS: { stat: () => ({ size: 5 * MB }) } };
  const tracker = createCrumbTracker({ visit, module: () => module, now: () => t });
  visit.begin({ step: 'in the game' });
  tracker.tick();
  assert.equal(JSON.parse(s.m.get('cm0102-visit')).crumb.phase, 'in game');
  writes = 0;
  engineSaving = 1;
  const phases = [];
  for (let i = 0; i < 138; i++) {
    tracker.opened('/user/temp_save_file.sav', 'w');
    phases.push(JSON.parse(s.m.get('cm0102-visit')).crumb.phase);
    tracker.closed('/user/temp_save_file.sav');
    phases.push(JSON.parse(s.m.get('cm0102-visit')).crumb.phase);
  }
  assert.ok(phases.every((p) => p === 'saving'), 'saving from the first open to the last close');
  assert.ok(writes <= 2, `${writes} writes of the mark in the save's 276 opens and closes`);
  t += 5000;
  tracker.tick();                                           // the timer, during the save
  const during = JSON.parse(s.m.get('cm0102-visit')).crumb;
  assert.equal(during.phase, 'saving');
  assert.equal(during.writing, 5 * MB, 'the save being written');
  engineSaving = 0;                                         // the save ends
  t += 5000;
  tracker.tick();
  const after = JSON.parse(s.m.get('cm0102-visit')).crumb;
  assert.equal(after.phase, 'in game');
  assert.equal(after.writing, undefined);
});

test('an engine without the save flag: saving from a write open to a quiet second after the last close', () => {
  const s = store();
  let t = 1000;
  const visit = mountVisitMark({ storage: s, now: () => t });
  const tracker = createCrumbTracker({ visit, module: () => ({ FS: { stat: () => ({ size: MB }) } }), now: () => t });
  visit.begin({ step: 'in the game' });
  tracker.opened('/user/temp_save_file.sav', 'w');
  tracker.closed('/user/temp_save_file.sav');
  t += 200;
  tracker.opened('/user/temp_save_file.sav', 'w');
  tracker.closed('/user/temp_save_file.sav');
  assert.equal(JSON.parse(s.m.get('cm0102-visit')).crumb.phase, 'saving', 'between two opens of one save');
  t += 5000;
  tracker.tick();
  assert.equal(JSON.parse(s.m.get('cm0102-visit')).crumb.phase, 'in game', 'after a quiet period');
});

// Report 7ksrt3 (8 December 2026): an iPhone's tab stopped in the foreground while a new game was created, with no word
// to the page. A stop in the foreground on an iPhone or iPad, with the engine's memory at its start size or over it at
// the last breadcrumb (896 MB since the compact layout, memcheck.js; that report's engine had 1,856 MB), gets a line with
// that number; the engine has it from its start, so it says nothing of the cause.
test('a stop in the foreground on an iPhone with the engine at its memory: a line with the number, and no cause', () => {
  const crumb = { wasm: 896 * 1048576, heapTop: 150 * 1048576, phase: 'initialising', at: 1000 };
  const [line] = memoryStopLines({ step: 'Initialising Leagues', device: 'iPhone', crumb });
  assert.match(line, /a stop on screen on an iPhone, the engine's memory/);
  assert.doesNotMatch(line, /closed by|for memory/);
  assert.match(line, /896 MB/);
  assert.deepEqual(memoryStopLines({ step: 'x', device: 'iPad', crumb }).length, 1);
  assert.equal(MEMORY_STOP, 896 * 1048576);
  // An engine of 0.8.1 (1,856 MB), and a large game whose memory grew: the line too.
  assert.match(memoryStopLines({ step: 'x', device: 'iPhone', crumb: { ...crumb, wasm: 1856 * 1048576 } })[0], /1856 MB/);
});

test('no such line in the background, below the engine\'s memory, without a breadcrumb, or off an iPhone or iPad', () => {
  const crumb = { wasm: 896 * 1048576, phase: 'in game', at: 1 };
  assert.deepEqual(memoryStopLines({ step: 'x', device: 'iPhone', away: true, crumb }), []);
  assert.deepEqual(memoryStopLines({ step: 'x', device: 'iPhone', crumb: { wasm: 640 * 1048576, at: 1 } }), []);
  assert.deepEqual(memoryStopLines({ step: 'x', device: 'iPhone' }), []);
  assert.deepEqual(memoryStopLines({ step: 'x', crumb }), []);
  assert.deepEqual(memoryStopLines(null), []);
});

// Stop logging (8 December 2026): the editor, a save loading, the page's life and the device's memory.
const crumbOf = (s) => JSON.parse(s.m.get('cm0102-visit')).crumb;

test('the editor: the phase "editor open" and "editor writing", with the players and the bytes written', () => {
  const s = store();
  const visit = mountVisitMark({ storage: s, now: () => 1000 });
  const tracker = createCrumbTracker({ visit, module: () => ({ _rt_web_memory_size: () => 1920 * MB }), now: () => 1000 });
  visit.begin({ step: 'in the game' });
  tracker.editor({ phase: 'editor open', players: 152000 });
  assert.deepEqual([crumbOf(s).phase, crumbOf(s).players, crumbOf(s).editorBytes], ['editor open', 152000, undefined]);
  tracker.editor({ phase: 'editor writing', players: 152000, bytes: 41 * MB });
  assert.deepEqual([crumbOf(s).phase, crumbOf(s).players, crumbOf(s).editorBytes], ['editor writing', 152000, 41 * MB]);
  tracker.editor(null);                                     // the editor closed
  assert.equal(crumbOf(s).phase, 'in game');
  assert.equal(crumbOf(s).players, undefined);
  tracker.editor({ phase: 'Arsenal.sav', players: 1 });     // a phase of no known word is no editor
  assert.equal(crumbOf(s).phase, 'in game');
  // The report line has both numbers.
  const line = crumbLines({ crumb: { wasm: 1920 * MB, phase: 'editor writing', players: 152000, editorBytes: 41 * MB, at: 1 } }, 1)[0];
  assert.match(line, /\(editor writing[^)]*\)/);
  assert.ok(line.includes('152000 players in the editor') && line.includes('editor writing 41 MB'), line);
});

test('a save loading: the phase "loading save" with its size, and one log line at the load', () => {
  const s = store(), logged = [];
  let step = 'starting the engine';
  const visit = mountVisitMark({ storage: s, now: () => 1000 });
  const module = { _rt_web_memory_size: () => 1920 * MB, FS: { stat: () => ({ size: 448.5 * MB }) } };
  const tracker = createCrumbTracker({ visit, module: () => module, now: () => 1000, log: (l) => logged.push(l) });
  visit.begin({ step });
  visit.step('Loading game data');
  tracker.opened('/user/Arsenal 2011.sav', 'r');            // the engine reads the save
  tracker.tick();
  tracker.tick();
  assert.equal(crumbOf(s).phase, 'loading save');
  assert.equal(crumbOf(s).loaded, 448.5 * MB);
  assert.deepEqual(logged, ['page: loading a save of 448.5 MB'], 'once, without the save\'s name');
  visit.step('in the game');
  tracker.phaseMayChange();
  assert.equal(crumbOf(s).phase, 'in game');
  tracker.opened('/user/Arsenal 2011.sav', 'r');            // the page reads a save later (the cloud sync): not a load
  tracker.tick();
  assert.equal(crumbOf(s).phase, 'in game');
  assert.equal(logged.length, 1);
});

test('the page\'s life and the device\'s memory in the log: numbers and words, no player data', () => {
  assert.equal(lifecycleLine('pagehide', 123456), 'page: pagehide 123 s after the page started');
  assert.equal(lifecycleLine('visibilitychange', 5400, 'hidden'), 'page: visibilitychange (hidden) 5 s after the page started');
  assert.equal(lifecycleLine('freeze', 0), 'page: freeze 0 s after the page started');
  assert.equal(deviceMemoryLine({ deviceMemory: 4 }), 'page: device memory 4 GB');
  assert.equal(deviceMemoryLine({}), 'page: device memory not given');
  assert.equal(deviceMemoryLine({ deviceMemory: 0 }), 'page: device memory not given');
  assert.equal(deviceMemoryLine(null), 'page: device memory not given');
});

// The download breadcrumb (breadcrumb.js cleanDownload, downloadLines; lastvisit.js download): where the start was when
// the tab stopped, before the game ran (the owner's iPhone, 9 December 2026).
test('the download breadcrumb keeps its own fields only, and the report says where the start was', () => {
  const d = cleanDownload({ phase: 'download', got: 300 * MB, total: 467 * MB, done: 250, files: 1700, conns: 2, compile: 'skipped',
    at: 1000, email: 'someone@example.com', open: [{ path: 'Data/language.ldb', got: 120 * MB, size: 204 * MB, extra: 1 }, { path: '../x', got: 1, size: 2 }] });
  assert.deepEqual(d, { phase: 'download', compile: 'skipped', got: 300 * MB, total: 467 * MB, done: 250, files: 1700, conns: 2, at: 1000,
    open: [{ path: 'Data/language.ldb', got: 120 * MB, size: 204 * MB }] });
  assert.deepEqual(cleanDownload({ phase: 'somewhere', compile: 'maybe' }), {});
  assert.deepEqual(downloadLines({ dl: d }, 11000), [
    'page: the start at the last download breadcrumb, 10 s before this visit: phase download, 300 MB of 467 MB, 250 of 1700 files, 2 connections, trial compile skipped',
    'page:   in flight: Data/language.ldb, 120 MB of 204 MB',
  ]);
  assert.deepEqual(downloadLines({ dl: { phase: 'engine load', conns: 6, compile: 'done' } }), [
    'page: the start at the last download breadcrumb: phase engine load, 6 connections, trial compile done']);
  assert.deepEqual(downloadLines({}), []);
  assert.deepEqual(downloadLines(null), []);
});

test('the download breadcrumb stays with the visit mark through its steps, and goes when taken off', () => {
  const s = store();
  let t = 0;
  const now = () => t;
  const a = mountVisitMark({ storage: s, now, id: 'a' });
  a.download({ phase: 'download' });                   // before begin: nothing is marked
  assert.equal(s.getItem('cm0102-visit'), null);
  a.begin({ step: 'downloading the game files', device: 'iPhone' });
  a.download({ phase: 'download', got: 5 * MB, total: 467 * MB, conns: 2, compile: 'skipped' });
  a.step('starting the engine');
  a.download({ phase: 'engine load', got: 467 * MB, total: 467 * MB, conns: 2, compile: 'skipped' });
  t = 1000;
  const stop = mountVisitMark({ storage: s, now, id: 'b' }).takeLastStop();
  assert.equal(stop.step, 'starting the engine');
  assert.deepEqual(stop.dl, { phase: 'engine load', compile: 'skipped', got: 467 * MB, total: 467 * MB, conns: 2 });
  // Taken off (the game runs): the mark has no download breadcrumb.
  const c = mountVisitMark({ storage: s, now, id: 'c' });
  c.begin({ step: 'downloading the game files' });
  c.download({ phase: 'download' });
  c.download(null);
  assert.equal(JSON.parse(s.getItem('cm0102-visit')).dl, undefined);
});

// The start's steps inside "user folder" (10 December 2026: an iPhone's Asyncify start died there in a loop): the
// sub-step, whether the engine's reads are hooked, the game files coming into memory, the vault's restore and the user
// folder read, numbers only.
test('the download breadcrumb names the user folder\'s sub-steps and what came into memory', () => {
  const MB = 1048576;
  const d = cleanDownload({ phase: 'user folder read', hooked: false, intoMemory: 466 * MB, vaultFiles: 2, vaultBytes: 900 * MB,
    stored: 1400 * MB, readFiles: 3, readBytes: 1300 * MB, conns: 2, at: 1000, name: 'Harbour City.sav' });
  assert.deepEqual(d, { phase: 'user folder read', hooked: false, conns: 2, at: 1000, intoMemory: 466 * MB, vaultFiles: 2,
    vaultBytes: 900 * MB, stored: 1400 * MB, readFiles: 3, readBytes: 1300 * MB });
  assert.deepEqual(downloadLines({ dl: d }, 3000), [
    'page: the start at the last download breadcrumb, 2 s before this visit: phase user folder read, 2 connections, the engine\'s reads not hooked, 466 MB of game files coming into memory, the vault\'s restore: 2 files, 900 MB, the browser\'s storage before the user folder was read: 1400 MB, the user folder read: 3 files, 1300 MB',
  ]);
  for (const phase of ['files into memory', 'vault open', 'vault restore', 'user folder read', 'cloud saves']) assert.equal(cleanDownload({ phase }).phase, phase);
  assert.equal(cleanDownload({ hooked: 'yes' }).hooked, undefined);
  assert.match(downloadLines({ dl: { phase: 'vault open', hooked: true } })[0], /the engine's reads hooked/);
});

test('memoryNowLine: the numbers of the moment the engine ended with no error (Firefox), numbers only', () => {
  assert.equal(memoryNowLine({ module: engine, perf }), 'page: memory when the engine ended: engine memory 1920 MB, guest heap high-water 1264 MB, JavaScript heap 80 of 4096 MB');
  assert.equal(memoryNowLine({ module: engine, perf: {} }), 'page: memory when the engine ended: engine memory 1920 MB, guest heap high-water 1264 MB', 'Firefox has no performance.memory');
  assert.equal(memoryNowLine({ module: null, perf: {} }), 'page: memory when the engine ended: no numbers (the browser told none)');
  assert.equal(memoryNowLine({ module: { get HEAPU8() { throw new Error('gone'); } }, perf: {} }), 'page: memory when the engine ended: no numbers (the browser told none)', 'a dead engine does not throw');
});

test('closedInBackground: an Android visit that was in the background when it stopped', () => {
  assert.equal(closedInBackground({ step: 'in the game', away: true, android: true }), true);
  assert.equal(closedInBackground({ step: 'in the game', android: true }), false, 'in front: a real stop');
  assert.equal(closedInBackground({ step: 'in the game', away: true }), false, 'a computer: no such word');
  assert.equal(closedInBackground({ step: 'in the game', away: true, device: 'iPhone' }), false, 'iOS has its own line');
  assert.equal(closedInBackground(null), false);
});

test('the visit mark keeps that the device was an Android phone, and that it went to the background', () => {
  const storage = store(), a = mountVisitMark({ storage, id: 'a' });
  a.begin({ step: 'in the game', android: true });
  a.away(true);
  const last = mountVisitMark({ storage, id: 'b' }).takeLastStop();
  assert.equal(closedInBackground(last), true);
});

test('lowMemoryDevice: a device that tells 2 GB or less (ChromeOS Chrome 103: 2 GB), not one that tells nothing', () => {
  assert.equal(lowMemoryDevice({ deviceMemory: 2 }), true);
  assert.equal(lowMemoryDevice({ deviceMemory: 0.5 }), true);
  assert.equal(lowMemoryDevice({ deviceMemory: 4 }), false);
  assert.equal(lowMemoryDevice({}), false, 'Safari and Firefox tell none: no warning');
  assert.equal(lowMemoryDevice({ deviceMemory: 0 }), false, 'zero is no answer');
  assert.equal(lowMemoryDevice(null), false);
});

test('the tracker tells whether the game is saving now (the year ledger waits for it): the engine\'s flag, else the open save', () => {
  let flag = 1;
  const visit = { active: false, currentStep: 'in the game', crumb() {} };
  assert.equal(createCrumbTracker({ visit, module: () => ({ _rt_web_saving: () => flag }) }).saving(), true);
  flag = 0;
  assert.equal(createCrumbTracker({ visit, module: () => ({ _rt_web_saving: () => flag }) }).saving(), false);
  let t = 0;
  const old = createCrumbTracker({ visit, module: () => ({}), now: () => t });
  assert.equal(old.saving(), false);
  old.opened('/user/a.sav', 'w');
  assert.equal(old.saving(), true);
  old.closed('/user/a.sav');
  t = 10000;
  assert.equal(old.saving(), false);
});

// The engine's own heap and its room (host/web.c rt_web_host_top, rt_web_host_room; the compact layout gives it
// 240 MB, and past them the game stops): in the breadcrumb, so a stop's report shows the margin.
test('the breadcrumb has the engine\'s own heap and its room, and the report line says both', () => {
  const module = { _rt_web_memory_size: () => 896 * MB, _rt_web_heap_mark: () => 106 * MB, _rt_web_host_top: () => 176 * MB, _rt_web_host_room: () => 240 * MB };
  const c = memoryCrumb({ module, perf: {}, phase: 'in game', now: 5 });
  assert.equal(c.hostTop, 176 * MB);
  assert.equal(c.hostRoom, 240 * MB);
  const [line] = crumbLines({ crumb: c }, 5);
  assert.match(line, /engine's own heap 176 MB of 240 MB/);
  // An engine built before these calls: the breadcrumb is as it was.
  const older = memoryCrumb({ module: { _rt_web_memory_size: () => 1920 * MB }, perf: {}, phase: 'in game', now: 5 });
  assert.equal('hostTop' in older, false);
});
