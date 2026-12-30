// The page's own temporary files (disk.js) in WebKit, 28 December 2026: a file written with createWritable leaves a whole copy in WebKit's temporary
// folder, which no page can delete, and its room is counted many times over (web/README.md). So a packed save goes in parts into IndexedDB there.
// In a real WebKit: vault-keep-check.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { fakeIdb } from './idb-fake.mjs';

const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const CHROME_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0';
let pages = 0;
// A page in that browser: its folder of the page's own (opened: the files written there), its IndexedDB, and a disk.js of its own.
async function page(t, userAgent, idb = fakeIdb(), locks = undefined) {
  const opened = [], files = new Map();
  class Handle {
    constructor(name) { this.name = name; }
    async createWritable() { opened.push(this.name); const parts = []; return new WritableStream({ write: (c) => { parts.push(c.slice()); }, close: () => { files.set(this.name, new Blob(parts)); } }); }
    async getFile() { return files.get(this.name); }
  }
  const dir = { getDirectoryHandle: async () => dir, getFileHandle: async (name) => new Handle(name), removeEntry: async (name) => { files.delete(name); }, async* entries() { for (const n of files.keys()) yield [n, { kind: 'file' }]; } };
  for (const [name, value] of [['navigator', { userAgent, locks, storage: { getDirectory: async () => dir } }], ['FileSystemFileHandle', Handle], ['indexedDB', idb]]) {
    const was = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t.after(() => { if (was) Object.defineProperty(globalThis, name, was); else delete globalThis[name]; });
  }
  return { opened, files, idb, kept: () => [...idb.raw('parts')?.keys() ?? []], disk: await import(`../disk.js?page=${++pages}`) };
}
const save = randomBytes(9 << 20), gz = () => new Blob([save]).stream().pipeThrough(new CompressionStream('gzip'));
const same = async (blob) => gunzipSync(Buffer.from(await blob.arrayBuffer())).equals(save);

for (const [who, agent] of [['Safari', SAFARI], ['Chrome on an iPhone, WebKit too', CHROME_IOS]])
  test(`${who}: a packed save makes no file of createWritable, and nothing stays of it once it is sent`, async (t) => {
    const p = await page(t, agent);
    for (let i = 0; i < 3; i++) {
      const f = await p.disk.packed(gz);
      assert.equal(f.onDisk, true, 'not in the page\'s memory');
      assert.ok(await same(f.blob));
      assert.equal(p.kept().length, 3, 'in parts of 4 MB');
      await f.done();
      assert.deepEqual(p.kept(), []);
    }
    assert.deepEqual(p.opened, []);
  });
for (const [who, agent] of [['Chromium', CHROME], ['Firefox', FIREFOX]])
  test(`${who}: as before, a file of its own folder`, async (t) => {
    const p = await page(t, agent), f = await p.disk.packed(gz);
    assert.ok(f.onDisk && await same(f.blob));
    assert.equal(p.opened.length, 1);
    assert.deepEqual(p.kept(), []);
    await f.done();
    assert.equal(p.files.size, 0);
  });
test('Safari on a full disk, or with no IndexedDB: packed in the page\'s memory, and no part stays', async (t) => {
  const full = await page(t, SAFARI);
  const [first] = [await full.disk.packed(gz)];
  await first.done();
  full.idb.faults.puts = 1;
  const f = await full.disk.packed(gz);
  assert.deepEqual([f.onDisk, await same(f.blob), full.kept(), full.opened], [false, true, [], []]);
  const none = await page(t, SAFARI, fakeIdb({ fails: true })), g = await none.disk.packed(gz);
  assert.deepEqual([g.onDisk, await same(g.blob), none.opened], [false, true, []]);
});
test('Safari closed its storage meanwhile (a phone back on the tab): it is opened again', async (t) => {
  const p = await page(t, SAFARI);
  await (await p.disk.packed(gz)).done();
  p.idb.closeAll();
  const f = await p.disk.packed(gz);
  assert.deepEqual([f.onDisk, await same(f.blob)], [true, true]);
});
// The browser's locks: those of a tab that is closed are gone (held.delete).
const fakeLocks = () => { const held = new Set(); return { held, request: async (name, fn) => { held.add(name); await fn({ name }); held.delete(name); }, query: async () => ({ held: [...held].map((name) => ({ name })) }) }; };
test('Safari: the parts of a tab closed in the middle go at the next start, at once; those of an open tab stay', async (t) => {
  const locks = fakeLocks(), idb = fakeIdb(), closed = await page(t, SAFARI, idb, locks);
  await closed.disk.packed(gz);
  const [lock] = locks.held;
  assert.ok(lock, 'the tab is known as open');
  const open = await page(t, SAFARI, idb, locks), f = await open.disk.packed(gz);
  assert.equal(open.kept().length, 6);
  assert.equal(await open.disk.sweepDisk(), 0, 'both are open');
  locks.held.delete(lock);
  assert.equal(await open.disk.sweepDisk(), 1);
  assert.ok(open.kept().length === 3 && await same(f.blob));
});
test('Safari without the browser\'s locks: such parts go after an hour, those of an hour or less stay (another tab\'s work)', async (t) => {
  const p = await page(t, SAFARI), now = Date.now();
  await (await p.disk.packed(gz)).done();
  for (const [ago, id] of [[2 * 3600e3, 'old'], [60e3, 'new']]) for (const i of [0, 1]) p.idb.raw('parts').set(`${now - ago}-${id}:00000${i}`, { blob: new Blob(['x']) });
  assert.equal(await p.disk.sweepDisk(), 1, 'one file');
  assert.deepEqual(p.kept().map((k) => k.split('-')[1]), ['new:000000', 'new:000001']);
});
