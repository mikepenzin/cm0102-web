// The memory check before the download (memcheck.js): what it asks is what the engine takes at its start (the layout
// of src/recomp_rt/rt_layout.h, host/web.c WEB_START, and -sINITIAL_MEMORY of web/web.cmake), and it runs in a Worker
// that is ended at once, with the page as the way back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CHECK_IN_WORKER, ENGINE_MAX_PAGES, ENGINE_NEED_MB, ENGINE_NEED_PAGES, PAGE, memoryCheck, probeMemory } from '../memcheck.js';

const read = (p) => readFileSync(fileURLToPath(new URL(`../../${p}`, import.meta.url)), 'utf8');

// The compact layout's numbers out of the C header: a #define's value, with the other names in it worked out.
function layout() {
  const text = read('src/recomp_rt/rt_layout.h');
  const at = text.indexOf('#if RT_LAYOUT_COMPACT');
  const compact = text.slice(at, text.indexOf('#else', at));
  const defs = Object.fromEntries([...(`${text.slice(0, at)}\n${compact}`).matchAll(/^#define (RT_\w+) +([^/\n]+)/gm)]
    .map((m) => [m[1], m[2].trim()]));
  const value = (name) => Function(`return ${defs[name].replace(/RT_\w+/g, (n) => `(${value(n)})`).replace(/(0x[0-9a-fA-F]+|\d+)u\b/g, '$1')}`)();
  return { value };
}

test('the check asks for what the engine takes at its start: the layout, the link option and the page agree', () => {
  const { value } = layout();
  const web = read('src/recomp_rt/host/web.c');
  assert.match(web, /#define WEB_SLACK \(64u << 20\)/);
  assert.match(web, /#define WEB_START \(\(uint64_t\)RT_HEAP_BASE \+ 2 \* WEB_SLACK\)/);
  const start = value('RT_HEAP_BASE') + 2 * (64 << 20);
  assert.equal(ENGINE_NEED_PAGES * PAGE, start, 'memcheck.js ENGINE_NEED_PAGES against rt_layout.h RT_HEAP_BASE and host/web.c WEB_START');
  const cmake = read('web/web.cmake');
  const compact = cmake.slice(cmake.indexOf('if(CM0102_LAYOUT_IS_COMPACT)'), cmake.indexOf('else()', cmake.indexOf('if(CM0102_LAYOUT_IS_COMPACT)')));
  assert.equal(Number(/CM0102_WEB_INITIAL_MEMORY (\d+)/.exec(compact)[1]), start, 'web.cmake -sINITIAL_MEMORY');
  assert.equal(Number(/CM0102_WEB_GLOBAL_BASE (\d+)/.exec(compact)[1]), value('RT_HOST_FROM'), 'web.cmake -sGLOBAL_BASE');
  assert.equal(ENGINE_NEED_MB, 896);
  assert.equal(Number.isInteger(ENGINE_NEED_PAGES), true);
  assert.equal(ENGINE_MAX_PAGES, 65536);
});

test('the compact layout: its regions follow each other above the game stack, the engine\'s own below it', () => {
  const { value } = layout();
  assert.equal(value('RT_HOST_FROM'), 0x01000000);
  assert.equal(value('RT_HOST_TO'), 0x10000000);                      // the game stack (win/main.c)
  assert.match(read('src/recomp_rt/win/main.c'), /#define GAME_STACK_BASE 0x10000000u\n#define GAME_STACK_SIZE 0x01000000u/);
  assert.equal(value('RT_STATIC_BASE'), 0x11000000);
  assert.equal(value('RT_ZONE_BASE'), value('RT_STATIC_BASE') + value('RT_STATIC_SIZE'));
  assert.equal(value('RT_HOST_FN_BASE'), value('RT_ZONE_BASE') + value('RT_ZONE_SIZE'));
  assert.equal(value('RT_HEAP_BASE'), 0x30000000, 'the heap: 1 GB below the desktop\'s, a multiple of 512 MB');
  assert.equal(value('RT_HOST_FN_BASE') + 0x1000 <= value('RT_HEAP_BASE'), true);
  assert.equal(value('RT_ZONE_SIZE'), 0x10000000, 'the zone: 256 MB (64 MB is the owner\'s decision)');
});

// A stand-in for the Worker: it runs the source it is given, as a Worker would.
function fakeWorker({ refuse = null, silent = false, broken = false, log = [] } = {}) {
  return (source) => {
    const w = { terminated: false, onmessage: null, onerror: null,
      terminate() { this.terminated = true; log.push('terminated'); },
      postMessage(data) {
        log.push('asked');
        if (silent) return;
        setTimeout(() => {
          if (broken) { this.onerror?.({ message: 'no script' }); return; }
          const WebAssembly = { Memory: function Memory(d) { log.push(d); if (refuse) throw new RangeError(refuse); } };
          let answer;
          Function('WebAssembly', 'postMessage', `let onmessage; ${source}; onmessage({ data: ${JSON.stringify(data)} });`)(WebAssembly, (m) => { answer = m; });
          if (!this.terminated) this.onmessage?.({ data: answer });
        });
      } };
    log.push(w);
    return w;
  };
}

test('the check runs in a Worker with the engine\'s start size and maximum, and ends the Worker', async () => {
  const log = [];
  const r = await memoryCheck({ makeWorker: fakeWorker({ log }), probe: () => { throw new Error('not in the page'); } });
  assert.deepEqual(r, { error: null, how: 'worker' });
  assert.deepEqual(log.find((x) => x?.initial), { initial: ENGINE_NEED_PAGES, maximum: ENGINE_MAX_PAGES });
  assert.equal(log[0].terminated, true);
  assert.equal(CHECK_IN_WORKER, true);
});

test('a browser that refuses the memory: the Worker\'s answer is its words', async () => {
  const r = await memoryCheck({ makeWorker: fakeWorker({ refuse: 'could not allocate memory' }), probe: () => null });
  assert.deepEqual(r, { error: 'could not allocate memory', how: 'worker' });
});

test('no Worker, a Worker that fails or one that never answers: the check in the page', async () => {
  const asked = [];
  const probe = (initial, maximum) => { asked.push([initial, maximum]); return 'refused in the page'; };
  assert.deepEqual(await memoryCheck({ makeWorker: () => { throw new Error('no Worker'); }, probe }), { error: 'refused in the page', how: 'page' });
  assert.deepEqual(await memoryCheck({ makeWorker: fakeWorker({ broken: true }), probe }), { error: 'refused in the page', how: 'page' });
  const log = [];
  assert.deepEqual(await memoryCheck({ makeWorker: fakeWorker({ silent: true, log }), probe, wait: 20 }), { error: 'refused in the page', how: 'page' });
  assert.equal(log[0].terminated, true, 'the silent Worker is ended');
  assert.deepEqual(asked, [[ENGINE_NEED_PAGES, ENGINE_MAX_PAGES], [ENGINE_NEED_PAGES, ENGINE_MAX_PAGES], [ENGINE_NEED_PAGES, ENGINE_MAX_PAGES]]);
  assert.deepEqual(await memoryCheck({ inWorker: false, makeWorker: () => { throw new Error('not asked'); }, probe: () => null }), { error: null, how: 'page' });
});

test('an iPhone or iPad: a memory of one page with the engine\'s maximum, in the page, and no Worker', async () => {
  const asked = [];
  const r = await memoryCheck({ light: true, makeWorker: () => { throw new Error('no Worker for the light check'); },
    probe: (initial, maximum) => { asked.push([initial, maximum]); return null; } });
  assert.deepEqual(r, { error: null, how: 'light' });
  assert.deepEqual(asked, [[1, ENGINE_MAX_PAGES]]);
});

test('probeMemory: null when the memory is given, the error\'s words when not', () => {
  assert.equal(probeMemory(1, 2), null);
  assert.match(probeMemory(3, 2), /\w/);             // an initial size over the maximum: every engine refuses it
});
