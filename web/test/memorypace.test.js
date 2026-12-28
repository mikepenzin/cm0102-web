// A large save read at the pace of its reader (a tester's iPhone, 27 December 2026): WebKit's blob.stream() reads a file ahead, so packing a save of 210 MB
// and working out its fingerprint took 870 MB more in the tab. In Chromium a stored file is never cut: that can close the whole tab (partsfile.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';

const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const as = (t, userAgent) => { const was = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', { value: { userAgent }, configurable: true }); t.after(() => Object.defineProperty(globalThis, 'navigator', was)); };
const bytes = Buffer.alloc((9 << 20) + 5, 'a save '), whole = createHash('sha256').update(bytes).digest('hex');
// A stored file that notes how it is read.
const kept = () => { const b = new Blob([bytes]), how = { streams: 0, cuts: [] };
  return { how, size: b.size, stream() { how.streams++; return b.stream(); }, slice(from, to) { how.cuts.push(to - from); return b.slice(from, to); }, arrayBuffer: () => b.arrayBuffer() }; };
// The page's worker, run here: its source comes as a Blob URL.
function worker(t, { silent = false } = {}) {
  const was = [globalThis.Worker, URL.createObjectURL], made = [];
  URL.createObjectURL = (b) => b;
  globalThis.Worker = class {
    constructor(src) { made.push(this); this.ready = src.text().then((s) => { const me = {}; new Function('me', 'postMessage', `let onmessage; ${s}; me.on = onmessage;`)(me, (data) => this.onmessage({ data })); return me; }); }
    async postMessage(data) { if (!silent) (await this.ready).on({ data }); }
    terminate() { this.ended = true; }
  };
  t.after(() => { [globalThis.Worker, URL.createObjectURL] = was; });
  return made;
}
const fresh = (n) => import(`../sha256.js?${n}`);       // a page of its own: the module keeps its worker

test('WebKit: a save is packed in pieces, each read when it is wanted', async (t) => {
  as(t, SAFARI);
  const { steady, packed } = await import('../disk.js'), f = kept();
  const { blob } = await packed(() => steady(f).pipeThrough(new CompressionStream('gzip')));
  assert.ok(gunzipSync(Buffer.from(await blob.arrayBuffer())).equals(bytes));
  assert.deepEqual([f.how.streams, Math.max(...f.how.cuts) <= 4 << 20], [0, true]);
});
test('a stored file that was cut short on the disk is not packed as a short save', async (t) => {
  as(t, SAFARI);
  const { steady, packed } = await import('../disk.js'), f = { ...kept(), size: bytes.length + 1000 };
  await assert.rejects(packed(() => steady(f).pipeThrough(new CompressionStream('gzip'))), (e) => e.again && e.notPacked && /ends early/.test(e.message));
});
test('Chromium: it is packed from its own stream, never cut', async (t) => {
  as(t, CHROME);
  const { steady } = await import('../disk.js'), f = kept();
  assert.equal((await new Response(steady(f)).arrayBuffer()).byteLength, bytes.length);
  assert.deepEqual(f.how, { streams: 1, cuts: [] });
});
test('the fingerprint: the same in both, in pieces in WebKit and never cut in Chromium', async (t) => {
  worker(t);
  as(t, SAFARI);
  const one = kept();
  assert.equal(await (await fresh('safari')).fingerprint(one), whole);
  assert.deepEqual([one.how.streams, Math.max(...one.how.cuts) <= 4 << 20], [0, true]);
  as(t, CHROME);
  const two = kept(), page = await fresh('chrome');
  assert.equal(await page.fingerprint(two), whole);
  assert.equal(await page.fingerprint({ blobs: [two], size: two.size }), whole, 'a kept save, as its parts');
  assert.deepEqual(two.how, { streams: 2, cuts: [] });
});
test('a worker that never answers: no fingerprint after 5 minutes, and the save goes up without one', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const made = worker(t, { silent: true }), page = await fresh('silent');
  let said = 'nothing yet';
  page.fingerprint(kept()).then((x) => { said = x; });
  await Promise.resolve();
  t.mock.timers.tick(299e3);
  await Promise.resolve();
  assert.equal(said, 'nothing yet');
  t.mock.timers.tick(2e3);
  await new Promise((r) => setImmediate(r));
  assert.equal(said, null);
  assert.ok(made[0].ended, 'it is ended, and the next save gets a new one');
  page.fingerprint(kept());
  assert.equal(made.length, 2);
});
