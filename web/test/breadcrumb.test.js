// Tests of the memory breadcrumb (breadcrumb.js, lastvisit.js crumb): what the page had in memory when the system
// closed the tab. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mountVisitMark } from '../lastvisit.js';
import { memoryCrumb, crumbLines, phaseOf } from '../breadcrumb.js';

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
