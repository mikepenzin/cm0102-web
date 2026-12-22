// The cause of an error report (causes.mjs): made-up reports only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAUSE_RULES, causeOf, publicLabel } from '../causes.mjs';

const auto = (message, log = [], where = 'fail') => causeOf({ message, log, where, key: 'reports/2026-12-22/1-aaaaaa.json' });
const stopped = (what, ...frames) => auto(`The game stopped: ${what}`, ['recomp: progress: x', ...frames.map((f) => `page: at ${f}`)]);
const chrome = (fn, n = 1) => `cm0102_recomp.wasm.${fn} (https://site.example/engine/cm0102_recomp.wasm:wasm-function[${n}]:0x${n}abc)`;
const firefox = (fn, n = 1) => `${fn}@https://site.example/engine-asyncify/cm0102_recomp.wasm:wasm-function[${n}]:0x${n}def`;
const safari = (fn) => `cm0102_recomp.wasm.${fn}@[wasm code]`;

test('the original\'s error box: its file and line, wherever it was called from', () => {
  const box = (s, at, code = 70) => auto(`The game ended with code ${code}: The game stopped on an error of its own: "v3.9.68 ${s}" (at ${at}). Send to the developer`);
  const a = box('league..cpp 3215', '0x685ebe'), b = box('league..cpp 3215', '0x685ebe', 3);
  assert.equal(a.kind, 'box');
  assert.equal(a.known, true);
  assert.equal(a.id, b.id);
  assert.match(a.label, /league\.cpp 3215/);
  assert.notEqual(a.id, box('league..cpp 3214', '0x685e5e').id);
  assert.notEqual(a.id, box('Cup..cpp 3215', '0x51a261').id);
  assert.equal(a.v, CAUSE_RULES);
  assert.match(a.id, /^[0-9a-f]{16}$/);
});

test('a crash: the kind of trap and the game function, the same in every browser and in both engines', () => {
  const c = stopped('RuntimeError: memory access out of bounds', chrome('f_0051cb90', 7), chrome('f_0051c800', 8));
  const f = stopped('RuntimeError: index out of bounds', firefox('f_0051cb90', 99), firefox('f_0051f890'));
  const s = stopped('RuntimeError: Out of bounds memory access (evaluating \'x(y)\')', safari('f_0051cb90'));
  assert.equal(c.kind, 'crash');
  assert.equal(c.known, true);
  assert.equal(c.id, f.id);
  assert.equal(c.id, s.id);
  assert.match(c.label, /0x51cb90/);
});

test('the same text at another address, and another trap at the same address, are other causes', () => {
  const a = stopped('RuntimeError: memory access out of bounds', chrome('f_0051cb90'));
  assert.notEqual(a.id, stopped('RuntimeError: memory access out of bounds', chrome('f_007163f0')).id);
  assert.notEqual(a.id, stopped('RuntimeError: unreachable', chrome('f_0051cb90')).id);
  assert.notEqual(a.id, stopped('RuntimeError: memory access out of bounds', chrome('season_draw_cup'), chrome('f_0051cb90')).id, 'in our own function that the game function called');
  assert.equal(a.id, stopped('RuntimeError: memory access out of bounds', chrome('rt_call'), chrome('memcpy'), chrome('f_0051cb90')).id, 'the runtime\'s helpers are not the place');
});

test('a stop that is no known trap keeps its own words beside the address', () => {
  const a = stopped('TypeError: x is null', chrome('f_0051cb90')), b = stopped('TypeError: y is not a function', chrome('f_0051cb90'));
  assert.equal(a.known, true);
  assert.notEqual(a.id, b.id);
  assert.notEqual(stopped('Aborted(Assertion failed: one)', chrome('f_0051cb90')).id, stopped('Aborted(Assertion failed: two)', chrome('f_0051cb90')).id);
  assert.equal(stopped('TypeError: x is null').known, false);
  assert.equal(stopped('TypeError: x is null', 'run (https://site.example/loader.js:5:5)').kind, 'page');
});

test('a crash without an address in its log is a class, not a cause', () => {
  const a = stopped('RuntimeError: memory access out of bounds');
  assert.equal(a.kind, 'crash');
  assert.equal(a.known, false);
  assert.notEqual(a.id, stopped('RuntimeError: memory access out of bounds', chrome('f_0051cb90')).id);
});

test('only the stack of the stop counts, not one of an error long before it', () => {
  const log = [`page: at ${chrome('f_00401000')}`, ...Array.from({ length: 30 }, (_, i) => `recomp: progress: ${i}`)];
  assert.equal(auto('The game stopped: RuntimeError: unreachable', log).known, false);
  log.push(`page: at ${chrome('f_00402000')}`);
  assert.match(auto('The game stopped: RuntimeError: unreachable', log).label, /0x402000/);
});

test('a bad call: the address it came from', () => {
  const at = (from, day) => auto('The game ended with code 70: Help, Engine log says why.', [`recomp: bad call to 0x${day} from ${from}, day ${day} of 2003; ecx 0`]);
  assert.equal(at('0x48e1b5', 42).kind, 'badcall');
  assert.equal(at('0x48e1b5', 42).id, at('0x48e1b5', 189).id);
  assert.notEqual(at('0x48e1b5', 42).id, at('0x48e1b6', 42).id);
});

test('memory: the game\'s heap, the browser\'s memory and the build\'s heap are three causes, by no size', () => {
  const end = (line) => auto('The game ended with code 70: Help, Engine log says why.', [line]);
  const heap = end('recomp: heap full'), gave = end('recomp: the browser gave no more memory: the game needs 1500 MB'), own = end('recomp: the browser build\'s own heap is full: 64 MB more at 0x100 would pass its end at 0x200');
  assert.deepEqual([heap, gave, own].map((c) => c.kind), ['memory', 'memory', 'memory']);
  assert.equal(new Set([heap.id, gave.id, own.id]).size, 3);
  assert.equal(gave.id, end('recomp: the browser gave no more memory: the game needs 900 MB').id);
  assert.equal(gave.id, auto('The game ended with code 70: the browser gave no more memory: the game needs 700 MB').id);
  assert.equal(auto('The game did not start: RangeError: Array buffer allocation failed').id, auto('The game did not start: RangeError: Out of memory').id);
});

test('an end whose reason is not in the report is a class', () => {
  assert.equal(auto('The game ended with code 70: Help, Engine log says why.', ['recomp: progress: x']).known, false);
  assert.equal(auto('The game stopped: the engine\'s run ended with undefined and no error').known, false);
});

test('sudden stops: one class with no cause known', () => {
  const a = auto('sudden stop: the last visit stopped while in the game', [], 'sudden stop');
  const b = auto('sudden stop: the last visit stopped while downloading the game files (in the background)', [], 'sudden stop');
  assert.deepEqual([a.kind, a.known, a.id], ['stop', false, b.id]);
});

test('page errors: by title, text and place; numbers, files, addresses and names do not matter', () => {
  const p = (m, ...log) => auto(m, log);
  const a = p('A game file could not be read: The game file Data/club.dat did not come: HTTP 503');
  assert.equal(a.kind, 'page');
  assert.equal(a.id, p('A game file could not be read: The game file Data/staff.dat did not come: HTTP 503').id);
  assert.notEqual(a.id, p('A game file could not be read: The game file Data/club.dat did not come: HTTP 404').id, 'the server\'s answer is part of it');
  assert.equal(p('The server does not answer: TypeError: Failed to fetch').id, p('The server does not answer: TypeError: Load failed').id);
  assert.equal(p('The server does not answer: TypeError: Failed to fetch').id, p('The server does not answer: TypeError: NetworkError when attempting to fetch resource.').id);
  const at = (fn, file, line) => p('The page did not start: TypeError: x is null. Load the page again', `page: at ${fn} (https://site.example/${file}?v=1:${line}:5)`);
  assert.equal(at('start', 'loader.js', 10).id, at('start', 'loader.js', 900).id);
  assert.notEqual(at('start', 'loader.js', 10).id, at('start', 'vault.js', 10).id, 'the same text in another place');
  assert.equal(at('start', 'loader.js', 10).id, p('The page did not start: TypeError: x is null. Load the page again', 'page: at start@https://site.example/loader.js:77:1').id);
});

test('a label holds no name of a save, address or number that varies', () => {
  const c = auto('The save did not load: /user/Leeds 2003.sav at https://site.example/a/b?token=12345 for a@example.org, 123456 bytes, 0123456789abcdef0123');
  assert.doesNotMatch(c.label, /Leeds|https?:|example\.org|123456|0123456789/);
  assert.ok(c.label.length <= 200);
});

test('this browser cannot run the game: by its reason', () => {
  const a = auto('blocked: This browser has no WebGL 2.', [], 'requirements'), b = auto('blocked: This browser is too old.', [], 'requirements');
  assert.equal(a.kind, 'device');
  assert.notEqual(a.id, b.id);
});

test('a report from Help is on its own; one sent from the error box joins the cause of the box', () => {
  const note = (key) => causeOf({ message: 'No error box: sent from Help', where: 'Help; page x', sent: true, key, log: [`page: at ${chrome('f_0051cb90')}`] });
  assert.equal(note('reports/2026-12-22/1-a.json').kind, 'note');
  assert.equal(note('reports/2026-12-22/1-a.json').known, false);
  assert.notEqual(note('reports/2026-12-22/1-a.json').id, note('reports/2026-12-22/2-b.json').id);
  const log = [`page: at ${chrome('f_0051cb90')}`], message = 'The game stopped: RuntimeError: unreachable';
  assert.equal(causeOf({ message, log, sent: true, where: 'the error box; page x', key: 'k' }).id, auto(message, log).id);
});

test('without the log, a report that needs it says so', () => {
  assert.equal(causeOf({ message: 'The game stopped: RuntimeError: unreachable', key: 'k' }).needsLog, true);
  assert.equal(causeOf({ message: 'The game ended with code 70: "v3.9.68 league..cpp 3215" (at 0x1)', key: 'k' }).needsLog, undefined);
  assert.equal(causeOf({ message: 'sudden stop: the last visit stopped while in the game', key: 'k' }).needsLog, undefined);
  assert.equal(causeOf({ message: 'No error box: sent from Help', sent: true, key: 'k' }).needsLog, undefined);
});

test('any text gives a cause, fast', () => {
  for (const m of [undefined, null, '', 'x'.repeat(500), '/'.repeat(500), '((((', `${'a.'.repeat(250)}`]) {
    const t = performance.now(), c = causeOf({ message: m, log: Array(60).fill('/'.repeat(400)), key: 'k' });
    assert.match(c.id, /^[0-9a-f]{16}$/);
    assert.ok(performance.now() - t < 200);
  }
});

// C252: what loader.js logs: its glue, onAbort (which makes the stack itself), and the start's stack as one text.
const js = (fn, file, line = 10) => `${fn} (https://site.example/${file}?v=1:${line}:5)`;
const glue = (fn) => js(fn, 'engine/cm0102_recomp.js');
const aborted = 'the engine stopped itself (abort) without a message. Send to the developer: the log says where.';

test('a trap in our own engine code: its function is the place, never the glue or the page under it', () => {
  const oob = (...fns) => stopped('RuntimeError: memory access out of bounds', ...fns.map((f) => chrome(f)), glue('callMain'), js('start', 'loader.js'));
  const a = oob('store_mount', 'main'), b = oob('audio_open', 'main');
  assert.deepEqual([a.kind, a.known, b.known], ['crash', true, true]);
  assert.notEqual(a.id, b.id);
  assert.match(a.label, /in store_mount$/);
  assert.equal(a.id, oob('memcpy', 'store_mount', 'main').id, 'a helper on top is not the place');
  assert.notEqual(oob('rt_die', 'rt_file_open', 'main').id, oob('rt_die', 'rt_audio_mix', 'main').id, 'two faults that end in one helper');
  assert.equal(oob('wasm-function[12]').known, false, 'a stack with no names is a class');
});

test('an abort without a message: by the function that aborted, else a class', () => {
  const abort = (...fns) => stopped(aborted, 'Error: abort', js('Object.onAbort', 'loader.js'), glue('abort'), ...fns.map((f) => chrome(f)), glue('callMain'), js('start', 'loader.js'));
  assert.notEqual(abort('store_mount').id, abort('audio_open').id);
  assert.equal(abort('store_mount').known, true);
  assert.deepEqual([abort().known, abort().kind], [false, 'crash']);
  assert.match(abort('_emscripten_x', 'f_0051cb90').label, /0x51cb90/);
});

test('the page did not start: the place is in the start\'s own line of the log; with none it is a class', () => {
  const at = (stack) => auto('The page did not start: x is null. Load the page again; if it stays, send the Engine log from Help.', ['page: ready', `page: the start stopped: ${stack}`]);
  const cards = at('TypeError: x is null     at mountCards (https://site.example/cards.js?v=1:10:5)     at start (https://site.example/loader.js?v=1:9:9)');
  const vault = at('TypeError: x is null     at open (https://site.example/vault.js?v=1:10:5)     at start (https://site.example/loader.js?v=1:9:9)');
  assert.equal(cards.known, true);
  assert.match(cards.label, /cards\.js mountCards/);
  assert.notEqual(cards.id, vault.id);
  assert.equal(cards.id, at('TypeError: x is null mountCards@https://site.example/cards.js?v=2:99:1 start@https://site.example/loader.js:9:9').id, 'Safari and Firefox');
  assert.equal(at('TypeError: x is null').known, false);
  assert.equal(auto('The page did not start: something of ours').known, false);
});

test('a page error in the browser\'s words alone, or with no words, is a class', () => {
  assert.equal(auto('The save did not load: TypeError: x is undefined').known, false);
  assert.equal(auto('The save did not load: undefined is not an object (evaluating \'a.b\')').known, false);
  assert.equal(auto('').known, false);
  assert.equal(auto('The game stopped:').known, false);
  assert.equal(auto('The server does not answer: TypeError: Failed to fetch').known, true, 'no connection is a cause');
  assert.equal(auto('The save did not load: TypeError: x is undefined', [`page: at ${js('load', 'saves.js')}`]).known, true);
});

// C253
test('words before a path stay, and an errno is a part of the cause', () => {
  const p = (m) => auto(m);
  assert.notEqual(p('Storage: could not write Data/club.dat').id, p('Storage: could not read Data/club.dat').id);
  assert.equal(p('Storage: could not write Data/club.dat').id, p('Storage: could not write Data/staff.dat').id);
  const e = p('The engine did not load: The server did not give engine/cm0102_recomp.wasm');
  assert.match(e.label, /The server did not give \(file\)/);
  assert.notEqual(e.id, p('The engine did not load: The browser refused engine/cm0102_recomp.wasm').id);
  assert.notEqual(p('Not saved: ErrnoError: errno 28').id, p('Not saved: ErrnoError: errno 44').id);
  assert.match(p('Not saved: ErrnoError: errno 28').label, /errno 28/);
});

test('Firefox\'s words for a bad table index are the other browsers\'', () => {
  assert.equal(stopped('RuntimeError: table index is out of bounds', chrome('f_0051cb90')).id, stopped('RuntimeError: table index out of bounds', firefox('f_0051cb90')).id);
});

test('a notice names no function a report made up', () => {
  assert.equal(publicLabel(stopped('RuntimeError: unreachable', chrome('some_words'), chrome('f_0051cb90'))), 'Crash, unreachable, in 0x51cb90');
  assert.equal(publicLabel(stopped('RuntimeError: unreachable', chrome('some_words'))), 'a crash of the game');
});
