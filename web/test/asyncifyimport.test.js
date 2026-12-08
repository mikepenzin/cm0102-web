// Tests of vault.js asyncifyImport: an import of the Asyncify engine (its open and read) that waits for the browser's
// cache. A stand-in of Emscripten 7's Asyncify (libasync.js handleSleep): a wait unwinds the engine's stack, and when it
// ends the stack is rewound, which calls the import again with the same arguments; that call must give the answer of
// the wait, and must not do the import's work a second time (an open would open the file twice).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asyncifyImport } from '../vault.js';

// The engine's side: call(imp, args) calls the import as the instrumented wasm does and gives a promise of its answer.
function fakeAsyncify() {
  const A = { State: { Normal: 0, Unwinding: 1, Rewinding: 2 }, state: 0, currData: null, value: 0, rewind: null };
  A.handleSleep = (start) => {
    if (A.state === A.State.Normal) {
      let reached = false, after = false;
      start((v = 0) => {
        A.value = v; reached = true;
        if (!after) return;
        A.state = A.State.Rewinding;
        A.rewind();
      });
      after = true;
      if (!reached) { A.state = A.State.Unwinding; A.currData = {}; }
    } else if (A.state === A.State.Rewinding) {
      A.state = A.State.Normal; A.currData = null;
    } else throw new Error(`invalid state ${A.state}`);
    return A.value;
  };
  A.call = (imp, args) => new Promise((resolve) => {
    const r = imp(...args);
    if (A.state !== A.State.Unwinding) { resolve(r); return; }
    A.state = A.State.Normal;                      // the stack is put away; the page runs on
    A.rewind = () => resolve(imp(...args));        // rewound: the same call again
  });
  return A;
}

test('an answer at once: no unwind, the work done once', async () => {
  const A = fakeAsyncify();
  let runs = 0;
  const imp = asyncifyImport(A, (x) => { runs++; return x + 1; }, -1);
  assert.equal(await A.call(imp, [41]), 42);
  assert.equal(runs, 1);
  assert.equal(A.state, A.State.Normal);
  assert.equal(A.currData, null);
});

test('a wait: the stack unwinds, and the rewound call gives the answer without doing the work again', async () => {
  const A = fakeAsyncify();
  let runs = 0;
  const imp = asyncifyImport(A, (x) => { runs++; return new Promise((ok) => setTimeout(() => ok(x * 2), 5)); }, -1);
  assert.equal(await A.call(imp, [21]), 42);
  assert.equal(runs, 1);
  assert.equal(A.state, A.State.Normal);
  assert.equal(A.currData, null);
  // and the next call works as the first
  assert.equal(await A.call(imp, [5]), 10);
  assert.equal(runs, 2);
});

test('a wait that fails gives the failed answer (an error code), not an exception into the engine', async () => {
  const A = fakeAsyncify();
  const imp = asyncifyImport(A, () => Promise.reject(new Error('the cache said no')), 29);
  assert.equal(await A.call(imp, []), 29);
  assert.equal(A.state, A.State.Normal);
});

test('an answer of 0 after a wait is 0 (an open gives fd 0 never, a read gives 0 for done)', async () => {
  const A = fakeAsyncify();
  const imp = asyncifyImport(A, () => Promise.resolve(0), 29);
  assert.equal(await A.call(imp, []), 0);
});

// vault.instantiate on the Asyncify engine: an engine built before 8 December 2026 gives no Asyncify, so the page does
// not hook it (every game file comes into memory, loader.js); a new one gets plain functions (not Suspending) as its
// open and read.
test('instantiate: no Asyncify from the engine, no hook; with it, the open and read are wrapped', async () => {
  const { createVault } = await import('../vault.js');
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => new Promise(() => {});           // the engine's download never comes: the hook is what counts
  try {
    const vault = createVault({ FS: {}, idb: null });
    const imports = () => { const env = { __syscall_openat: () => 3, fd_read: () => 0 }; return { env, wasi_snapshot_preview1: env }; };
    const old = imports();
    assert.equal(vault.instantiate(old, () => {}, '/x.wasm', { asyncify: () => undefined }), false);
    assert.equal(old.env.__syscall_openat(), 3, 'an old engine keeps its own open');
    const A = fakeAsyncify();
    const fresh = imports();
    assert.equal(vault.instantiate(fresh, () => {}, '/x.wasm', { asyncify: () => A }), true);
    assert.notEqual(fresh.env.__syscall_openat(), undefined);
    assert.equal(typeof fresh.env.fd_read, 'function');
    assert.equal(fresh.wasi_snapshot_preview1.fd_read, fresh.env.fd_read);
    assert.ok(!(typeof WebAssembly.Suspending === 'function' && fresh.env.fd_read instanceof WebAssembly.Suspending));
  } finally { globalThis.fetch = realFetch; }
});
