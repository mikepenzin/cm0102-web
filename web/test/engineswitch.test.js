// Tests of the engine switch (engine.js forcedEngine, pickEngine, readsFromCache): ?engine=asyncify, or localStorage
// cm0102-engine = asyncify, makes a browser with JSPI run the Asyncify build, to test its cache reads on an iPhone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forcedEngine, pickEngine, readsFromCache } from '../engine.js';

const both = { engines: [{ base: '/engine/', suspend: 'jspi', version: 'j1' }, { base: '/engine/asyncify/', suspend: 'asyncify', version: 'a1' }] };
const jspiOnly = { engines: [both.engines[0]] };

test('forcedEngine: the address, the stored value, the address wins', () => {
  assert.equal(forcedEngine('', null), null);
  assert.equal(forcedEngine('?engine=asyncify', null), 'asyncify');
  assert.equal(forcedEngine('?a=1&engine=Asyncify', null), 'asyncify');
  assert.equal(forcedEngine('', 'asyncify'), 'asyncify');
  assert.equal(forcedEngine('?engine=jspi', 'asyncify'), null);
  assert.equal(forcedEngine('?engine=', 'asyncify'), null);
  assert.equal(forcedEngine('?engine=nonsense', null), null);
  assert.equal(forcedEngine('', 'off'), null);
});

test('pickEngine: without the option nothing changes', () => {
  assert.equal(pickEngine(both, true, null).suspend, 'jspi');
  assert.equal(pickEngine(both, false, null).suspend, 'asyncify');
  assert.equal(pickEngine(both, true, null).forced, undefined);
});

test('pickEngine: forced takes the Asyncify build in a browser with JSPI, marked forced', () => {
  const e = pickEngine(both, true, 'asyncify');
  assert.equal(e.suspend, 'asyncify');
  assert.equal(e.base, '/engine/asyncify/');
  assert.equal(e.forced, 'asyncify');
});

test('pickEngine: forced with no Asyncify build offered is the normal choice', () => {
  assert.equal(pickEngine(jspiOnly, true, 'asyncify').suspend, 'jspi');
  assert.equal(pickEngine(jspiOnly, true, 'asyncify').forced, undefined);
});

test('readsFromCache: a forced Asyncify engine reads from the cache, on a computer and with asyncifyReads memory', () => {
  const forced = (r) => ({ chosen: { suspend: 'asyncify', forced: 'asyncify' }, ...(r ? { asyncifyReads: r } : {}) });
  for (const r of [undefined, 'memory', 'webkit', 'all']) {
    assert.equal(readsFromCache(forced(r), { webkit: false, suspending: true }), true, String(r));
    assert.equal(readsFromCache(forced(r), { webkit: true, suspending: true }), true, String(r));
  }
  // not forced: as before
  assert.equal(readsFromCache({ chosen: { suspend: 'asyncify' }, asyncifyReads: 'webkit' }, { webkit: false }), false);
  assert.equal(readsFromCache({ chosen: { suspend: 'asyncify' }, asyncifyReads: 'webkit' }, { webkit: true }), true);
});
