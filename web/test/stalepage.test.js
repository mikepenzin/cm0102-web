// A page from the service worker's kept copy after a deploy (release.js reloadForNewer): its files.json is the old
// release's, the server's game files are the new one's, and the start failed on "261848 of 261854 bytes" however often
// it tried (reports of 7 December 2026, after the 0.8.1 deploy). It loads again once, from the server. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STALE_KEY, reloadForNewer } from '../release.js';

const memory = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('a page of an older release than the server loads again once; then not again for a while', async () => {
  const store = memory();
  let reloads = 0;
  const reload = () => { reloads++; };
  const get = async () => ({ release: 'new' });
  assert.equal(await reloadForNewer({ current: 'old', get, reload, store, now: 1000 }), true, 'an older page loads again');
  assert.equal(reloads, 1);
  assert.ok(store.m.has(STALE_KEY), 'and remembers it');
  assert.equal(await reloadForNewer({ current: 'old', get, reload, store, now: 1000 + 60e3 }), false, 'no loop: not again a minute later');
  assert.equal(reloads, 1);
  assert.equal(await reloadForNewer({ current: 'old', get, reload, store, now: 1000 + 11 * 60e3 }), true, 'a later deploy, later on: again');
});

test('the same release, no answer, no release of its own or no storage: no reload', async () => {
  let reloads = 0;
  const reload = () => { reloads++; };
  assert.equal(await reloadForNewer({ current: 'r1', get: async () => ({ release: 'r1' }), reload, store: memory() }), false, 'the same release: the file failed for another reason');
  assert.equal(await reloadForNewer({ current: 'r1', get: async () => { throw new Error('offline'); }, reload, store: memory() }), false, 'no answer');
  assert.equal(await reloadForNewer({ current: 'r1', get: async () => null, reload, store: memory() }), false, 'a server without one');
  assert.equal(await reloadForNewer({ current: null, get: async () => ({ release: 'r2' }), reload, store: memory() }), false, 'a page that knows no release');
  const broken = { getItem: () => null, setItem: () => { throw new Error('no storage'); } };
  assert.equal(await reloadForNewer({ current: 'r1', get: async () => ({ release: 'r2' }), reload, store: broken }), false, 'no guard against a loop: no reload');
  assert.equal(reloads, 0);
});
