// Tests of engine.js readsFromCache: where the engine reads the large game files, the browser's cache or memory.
// CM_ASYNCIFY_READS=memory (files.json asyncifyReads) is the switch back without a rebuild (report 7ksrt3): the
// Asyncify engine then reads every file into memory, on every browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readsFromCache } from '../engine.js';

const asyncify = (asyncifyReads) => ({ chosen: { suspend: 'asyncify' }, ...(asyncifyReads === undefined ? {} : { asyncifyReads }) });

test('CM_ASYNCIFY_READS=memory: the Asyncify engine reads every file into memory, also on an iPhone', () => {
  assert.equal(readsFromCache(asyncify('memory'), { webkit: true }), false);
  assert.equal(readsFromCache(asyncify('memory'), { webkit: false }), false);
});

test('a server from before (no asyncifyReads): memory, as before', () => {
  assert.equal(readsFromCache(asyncify(undefined), { webkit: true }), false);
});

test('webkit (the default): the cache on an iPhone, iPad or Safari only; all: everywhere', () => {
  assert.equal(readsFromCache(asyncify('webkit'), { webkit: true }), true);
  assert.equal(readsFromCache(asyncify('webkit'), { webkit: false }), false);
  assert.equal(readsFromCache(asyncify('all'), { webkit: false }), true);
});

test('JSPI as before: the cache where the browser has WebAssembly.Suspending, whatever the switch says', () => {
  for (const r of ['memory', 'webkit', 'all', undefined]) {
    assert.equal(readsFromCache({ chosen: { suspend: 'jspi' }, asyncifyReads: r }, { suspending: true }), true);
    assert.equal(readsFromCache({ chosen: { suspend: 'jspi' }, asyncifyReads: r }, { suspending: false }), false);
  }
  assert.equal(readsFromCache({ chosen: { suspend: null } }, { suspending: true }), false, 'an engine of unknown kind: memory, as before');
});

test('Asyncify with webkit: a device of 2 GB or less reads from the cache too, whatever its browser', () => {
  // A Chromebook of 2 GB on Chrome 103 held all 467 MB of game files and every save in memory: its JavaScript heap stood at 2.1 to
  // 2.5 GB when its tab stopped, three times (24 and 25 December 2026).
  assert.equal(readsFromCache(asyncify('webkit'), { webkit: false, lowMemory: true }), true);
  assert.equal(readsFromCache(asyncify('memory'), { webkit: false, lowMemory: true }), false, 'the way back holds here too');
  assert.equal(readsFromCache(asyncify(undefined), { webkit: false, lowMemory: true }), false, 'a server from before');
});
