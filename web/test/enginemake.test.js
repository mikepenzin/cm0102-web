// The engine made again after the browser refused its memory (vault.js makeEngine), the nudge that has WebKit collect
// (memcheck.js nudgeCollection) and the grow tried once more after it (growAfterCollection):
// docs/web-port/ios-reload-memory.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MEMORY_WAITS, OUT_OF_MEMORY, makeEngine } from '../vault.js';
import { NUDGE_PAGES, growAfterCollection, nudgeCollection } from '../memcheck.js';

const refusal = () => new RangeError('Out of memory');
// A stand-in WebAssembly: `streamed` and `fromBytes` are lists of answers (an Error is thrown), taken in turn.
const fakeWasm = ({ streamed = [], fromBytes = [] }) => {
  const calls = [];
  const next = (list, kind) => { calls.push(kind); const a = list.shift(); return a instanceof Error ? Promise.reject(a) : Promise.resolve(a); };
  return { calls, instantiateStreaming: () => next(streamed, 'streamed'), instantiate: () => next(fromBytes, 'bytes') };
};
const made = { instance: { exports: {} } };
const quiet = { get: () => null, bytes: async () => new ArrayBuffer(8) };

test('the engine is made at once: one try, no wait, no nudge', async () => {
  const wasm = fakeWasm({ streamed: [made] }), slept = [], nudged = [];
  assert.equal(await makeEngine('/e.wasm', {}, { ...quiet, wasm, sleep: async (ms) => slept.push(ms), nudge: (n) => nudged.push(n) }), made);
  assert.deepEqual([wasm.calls, slept, nudged], [['streamed'], [], []]);
});

test('a refusal of memory: a collection is asked for, the page waits and makes the engine again, streamed, never from its bytes', async () => {
  const wasm = fakeWasm({ streamed: [refusal(), refusal(), made] }), slept = [], nudged = [], told = [], log = [];
  const r = await makeEngine('/e.wasm', {}, { ...quiet, wasm, log: (l) => log.push(l), waiting: (n, ms) => told.push([n, ms]),
    sleep: async (ms) => slept.push(ms), nudge: (n) => { nudged.push(n); return 'reserved'; } });
  assert.equal(r, made);
  assert.deepEqual(wasm.calls, ['streamed', 'streamed', 'streamed']);
  assert.deepEqual(slept, MEMORY_WAITS.slice(0, 2));
  assert.deepEqual(nudged, [0, 1]);
  assert.deepEqual(told, [[1, MEMORY_WAITS[0]], [2, MEMORY_WAITS[1]]]);
  assert.match(log[0], /refused the engine's memory \(Out of memory\), try 1 of 4: a collection asked for \(reserved\), again in 0\.5 s/);
  assert.match(log.at(-1), /given at try 3/);
});

test('refused at every try while the nudge is given or not there: the last refusal is thrown, after the three waits', async () => {
  for (const answer of ['unsupported', 'reserved']) {
    const wasm = fakeWasm({ streamed: [refusal(), refusal(), refusal(), refusal()] }), slept = [];
    await assert.rejects(makeEngine('/e.wasm', {}, { ...quiet, wasm, sleep: async (ms) => slept.push(ms), nudge: () => answer }), /Out of memory/);
    assert.deepEqual(slept, [500, 1000, 2000]);
    assert.equal(wasm.calls.length, 4);
  }
});

test('the nudge refused (the browser collected) and the engine refused again: nothing more to free, so no more tries', async () => {
  const wasm = fakeWasm({ streamed: [refusal(), refusal(), made] }), slept = [], nudged = [], log = [];
  await assert.rejects(makeEngine('/e.wasm', {}, { ...quiet, wasm, log: (l) => log.push(l), sleep: async (ms) => slept.push(ms),
    nudge: (n) => { nudged.push(n); return 'refused'; } }), /Out of memory/);
  assert.deepEqual([wasm.calls.length, slept, nudged], [2, [500], [0]]);
  assert.match(log.at(-1), /collected and still refuses the engine's memory: no more tries/);
});

test('largestMemory: the first size the browser gives, of those asked', async () => {
  const { largestMemory } = await import('../memcheck.js');
  const asked = [];
  const Memory = function Memory(d) { asked.push(d); if (d.initial > 2048) throw new RangeError('Out of memory'); };
  assert.deepEqual(largestMemory([512, 256, 128, 64], Memory), { mb: 128, asked: [512, 256, 128] });
  assert.deepEqual(asked.map((d) => [d.initial, d.maximum]), [[8192, 8192], [4096, 4096], [2048, 2048]]);
  assert.deepEqual(largestMemory([64], function Memory() { throw new RangeError('no'); }), { mb: 0, asked: [64] });
});

test('a streamed instantiate that fails for another reason: from the bytes, as before, with no wait', async () => {
  const wasm = fakeWasm({ streamed: [new TypeError('Incorrect response MIME type')], fromBytes: [made] }), slept = [];
  assert.equal(await makeEngine('/e.wasm', {}, { ...quiet, wasm, sleep: async (ms) => slept.push(ms) }), made);
  assert.deepEqual([wasm.calls, slept], [['streamed', 'bytes'], []]);
  // A compile failure from the bytes is thrown as it is; WebKit's "Out of executable memory" is one (not the memory).
  const jit = fakeWasm({ streamed: [new RangeError('Out of executable memory')], fromBytes: [new RangeError('Out of executable memory')] });
  await assert.rejects(makeEngine('/e.wasm', {}, { ...quiet, wasm: jit, sleep: async (ms) => slept.push(ms) }), /executable/);
  assert.deepEqual([jit.calls, slept], [['streamed', 'bytes'], []]);
  assert.equal(OUT_OF_MEMORY.test('Out of executable memory'), false);
});

test('the memory refused from the bytes too (the streamed try failed for another reason first): waited for and made again', async () => {
  const wasm = fakeWasm({ streamed: [new TypeError('no stream'), made], fromBytes: [refusal()] }), slept = [];
  assert.equal(await makeEngine('/e.wasm', {}, { ...quiet, wasm, sleep: async (ms) => slept.push(ms), nudge: () => 'reserved' }), made);
  assert.deepEqual([wasm.calls, slept], [['streamed', 'bytes', 'streamed'], [500]]);
});

test('nudgeCollection: a shared memory of one page with the maximum asked for; what became of it', () => {
  const asked = [];
  const Given = function Memory(d) { asked.push(d); };
  assert.equal(nudgeCollection(NUDGE_PAGES[0], Given), 'reserved');
  assert.deepEqual(asked, [{ initial: 1, maximum: 65536, shared: true }]);
  assert.equal(nudgeCollection(4, function Memory() { throw new RangeError('Out of memory'); }), 'refused');
  assert.equal(nudgeCollection(4, function Memory() { throw new TypeError('shared memory is not here'); }), 'unsupported');
  assert.equal(nudgeCollection(4, null), 'unsupported');             // no WebAssembly.Memory at all
  assert.equal(nudgeCollection(2), 'reserved');            // this engine's own: a shared memory of two pages at most
  assert.deepEqual(NUDGE_PAGES, [65536, 32768, 16384]);
});

test('growAfterCollection: a refused grow is tried once more after the nudge; a given one is untouched', () => {
  const calls = [];
  let refuse = 0;
  class Memory { grow(delta) { calls.push(delta); if (refuse-- > 0) throw new RangeError('Out of memory'); return 7; } }
  const real = Memory.prototype.grow, told = [], nudged = [];
  const undo = growAfterCollection(Memory, { nudge: (pages) => { nudged.push(pages); return 'refused'; }, told: (...a) => told.push(a) });
  const m = new Memory();
  assert.equal(m.grow(16), 7);
  assert.deepEqual([calls, nudged, told], [[16], [], []]);
  refuse = 1;
  assert.equal(m.grow(32), 7);
  assert.deepEqual([calls, nudged, told], [[16, 32, 32], [NUDGE_PAGES.at(-1)], [[32, 'refused', true]]]);
  refuse = 2;
  assert.throws(() => m.grow(64), /Out of memory/);
  assert.deepEqual(told.at(-1), [64, 'refused', false]);
  // Another error is not a refusal of memory: thrown as it is, no nudge.
  Memory.prototype.grow = real;
  class Odd { grow() { throw new TypeError('not a number'); } }
  growAfterCollection(Odd, { nudge: () => { throw new Error('not asked'); } });
  assert.throws(() => new Odd().grow('x'), TypeError);
  undo();
  assert.equal(growAfterCollection(undefined)(), undefined);
});

test('growAfterCollection on this engine\'s own WebAssembly.Memory: a grow works as before, and past the maximum it throws as before', () => {
  const undo = growAfterCollection(WebAssembly.Memory, { nudge: () => 'unsupported' });
  try {
    const m = new WebAssembly.Memory({ initial: 1, maximum: 3 });
    assert.equal(m.grow(1), 1);
    assert.equal(m.buffer.byteLength, 2 * 65536);
    assert.throws(() => m.grow(5), RangeError);
  } finally { undo(); }
});

// Review C113: the probe's memories are made in a Worker that is ended at once, never in the page.
test('largestMemoryNow: asked in a Worker that is ended when it has answered; no Worker or no answer: not asked at all', async () => {
  const { largestMemoryNow, largestMemory } = await import('../memcheck.js');
  const made = [];
  const fakeWorker = ({ answer = true } = {}) => (source) => {
    const w = { source, terminated: false, onmessage: null, onerror: null, terminate() { w.terminated = true; },
      postMessage(sizes) { if (answer) queueMicrotask(() => w.onmessage({ data: { mb: 256, asked: sizes.slice(0, 5) } })); } };
    made.push(w);
    return w;
  };
  assert.deepEqual(await largestMemoryNow({ makeWorker: fakeWorker() }), { mb: 256, asked: [768, 640, 576, 512, 256], how: 'worker' });
  assert.equal(made[0].terminated, true);
  assert.ok(made[0].source.includes(String(largestMemory)), 'the Worker runs largestMemory itself');
  assert.deepEqual(await largestMemoryNow({ makeWorker: fakeWorker({ answer: false }), wait: 20 }), { mb: null, asked: [], how: 'none' });
  assert.equal(made[1].terminated, true, 'the silent Worker is ended');
  assert.deepEqual(await largestMemoryNow({ makeWorker: () => { throw new Error('no Worker'); } }), { mb: null, asked: [], how: 'none' });
});
