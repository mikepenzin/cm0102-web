// The cause of an error report (causes.mjs): made-up reports only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAUSE_RULES, causeOf } from '../causes.mjs';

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
