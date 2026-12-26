// The handles of a kept save's parts (vault.js holdParts): held from its first read until its parts go. Chromium ended the
// tab otherwise (docs/research/2026-12-26-first-minute-memory.md, section 1; the browser itself: parts-held-check.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHolder, isChromium } from '../vault.js';

// Message channels that note what they hold and whether they were closed.
const channels = () => {
  const all = [];
  class Channel {
    constructor() { this.has = null; this.closed = 0; all.push(this); this.port1 = { postMessage: (m) => { this.has = m; }, close: () => { this.closed++; } }; this.port2 = { close: () => { this.closed++; } }; }
  }
  return { all, Channel, open: () => all.filter((c) => !c.closed).map((c) => c.has) };
};
const a = new Blob(['a']), b = new Blob(['b']), c = new Blob(['c']);

test('a read holds the parts; the next read of the same parts holds its own, then lets the ones before go', () => {
  const { all, Channel, open } = channels(), h = createHolder({ on: true, Channel });
  h.hold('one', [a, b]);
  assert.deepEqual(open(), [[a, b]]);
  h.hold('one', [b, c]);
  assert.deepEqual(open(), [[b, c]]);
  assert.equal(all[0].closed, 2, 'both ends of the first are closed');
  h.hold('two', [c]);
  assert.equal(h.size, 2);
});

test('parts that go are let go at once, one save or all of them', () => {
  const { Channel, open } = channels(), h = createHolder({ on: true, Channel });
  h.hold('one', [a]); h.hold('two', [b]); h.hold('three', [c]);
  h.letGo('two'); h.letGo('never there');
  assert.deepEqual(open(), [[a], [c]]);
  h.letGoAll();
  assert.deepEqual(open(), []);
  assert.equal(h.size, 0);
});

test('off (Safari, Firefox), without message channels, and with nothing to hold: nothing is made', () => {
  const { all, Channel } = channels();
  createHolder({ on: false, Channel }).hold('one', [a]);
  createHolder({ on: true, Channel: null }).hold('one', [a]);
  createHolder({ on: true, Channel }).hold('one', []);
  assert.equal(all.length, 0);
});

test('a browser that cannot hold them reads as before', () => {
  class Refuses { constructor() { throw new Error('no'); } }
  const h = createHolder({ on: true, Channel: Refuses });
  h.hold('one', [a]);
  assert.equal(h.size, 0);
});

test('it is on in the browsers made from Chromium, and in no other', () => {
  const chrome = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
  for (const ua of [chrome, `${chrome} Edg/137.0.0.0`, chrome.replace('Chrome/', 'HeadlessChrome/'), chrome.replace('Chrome/', 'SamsungBrowser/28.0 Chrome/')]) assert.equal(isChromium(ua), true, ua);
  for (const ua of ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/137.0.0.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', undefined]) assert.equal(isChromium(ua), false, String(ua));
});
