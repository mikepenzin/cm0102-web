// A save goes to the cloud from a disk that is full (account.js gzip): it is packed into a file of the browser's own on that
// same disk (disk.js toDisk), which the browser refuses in the middle. A file of its own: disk.js finds its folder once.
// On a real full disk: smalldisk-check.cjs.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { createCloudSync } from '../account.js';
import { pack } from '../report.js';
import { useVault } from '../saves.js';
import { fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

// The browser's own folder, with room for so many bytes. As Chromium's on a full disk: the file opens, a write is refused.
let room = 0;
const files = new Map();
class Handle {
  constructor(name) { this.name = name; }
  async createWritable() {
    const parts = [];
    let size = 0;
    return new WritableStream({
      write: (chunk) => { size += chunk.byteLength; if (size > room) throw new DOMException('The operation failed because it would cause the application to exceed its storage quota.', 'QuotaExceededError'); parts.push(chunk); },
      close: () => { files.set(this.name, new Blob(parts)); },
    });
  }
  async getFile() { return files.get(this.name); }
}
globalThis.FileSystemFileHandle = Handle;
const dir = { getDirectoryHandle: async () => dir, getFileHandle: async (name) => new Handle(name), removeEntry: async (name) => { files.delete(name); } };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: '', storage: { getDirectory: async () => dir } } });

// Chromium also writes a Blob it makes from a stream on that disk (measured on a real one: "Failed to fetch").
Response.prototype.blob = async () => { throw new TypeError('Failed to fetch'); };

const realFetch = globalThis.fetch, RealCompression = globalThis.CompressionStream;
afterEach(() => { globalThis.fetch = realFetch; globalThis.CompressionStream = RealCompression; files.clear(); });

// The server and the store: an empty cloud; sent has the unpacked bytes that came, by name.
function cloudOf() {
  const sent = new Map(), json = (o) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url, 'http://page'), name = decodeURIComponent(u.pathname.split('/').pop());
    if (u.pathname === '/api/saves') return json({ saves: [], maxSaves: 30, store: 's1' });
    if (u.searchParams.get('direct') === 'put') return json({ direct: true, url: `https://store/${encodeURIComponent(name)}`, headers: {}, key: 'incoming/1-aaaaaaaaaaaa.gz' });
    if (u.host === 'store') { sent.set(name, gunzipSync(Buffer.from(await new Response(opts.body).arrayBuffer()))); return new Response(''); }
    return json({ etag: '"E1"', size: 10, rawSize: 10, saved: 1 });
  };
  return sent;
}
const career = () => Buffer.concat([fakeSaveBytes(50), randomBytes(300000)]);           // random: it does not pack
const visit = (saves) => {
  const FS = memFS(), lines = [];
  for (const [name, bytes] of Object.entries(saves)) FS.writeFile(`/user/${name}`, bytes);
  return { FS, lines, sync: createCloudSync({ FS, sync: () => {}, log: (l) => lines.push(l), toast: () => {}, account: 'a@example.com' }) };
};

for (const [what, free] of [['no room at all', 0], ['room for a part of it', 100000]]) {
  test(`a full disk (${what}): the save goes to the cloud all the same, whole`, async () => {
    room = free;
    const bytes = career(), sent = cloudOf(), { sync, lines } = visit({ 'Career.sav': bytes });
    const jobs = await sync.run({ replace: false });
    assert.ok(jobs, lines.join('\n'));
    assert.deepEqual([...jobs.failed], []);
    assert.ok(sent.get('Career.sav')?.equals(bytes));
    assert.equal(files.size, 0, 'nothing is left on the disk');
  });
}

test('a save that cannot be packed, on the disk or in memory: it waits, the others go, and it is not called a lost connection', async () => {
  room = 0;
  const bytes = career(), sent = cloudOf(), { sync, lines } = visit({ 'Career.sav': bytes, 'Mine.sav': fakeSaveBytes(51) });
  // Packing Mine.sav (the first job: the smaller one) fails at every try.
  let first = null;
  globalThis.CompressionStream = class {
    constructor(kind) {
      const real = new RealCompression(kind);
      this.writable = real.writable;
      this.readable = real.readable;
      first ??= 0;
      if (first++ < 2) this.readable = new ReadableStream({ pull(c) { c.error(new DOMException('no memory', 'NotReadableError')); } });
    }
  };
  const jobs = await sync.run({ replace: false });
  assert.ok(jobs, `the sync failed as a whole: the page says "no connection"\n${lines.join('\n')}`);
  assert.deepEqual([...jobs.failed], ['Mine.sav']);
  assert.deepEqual([...jobs.notSent], ['Mine.sav'], 'the page does not say that the cloud did not take it: it was not asked');
  assert.ok(sent.get('Career.sav')?.equals(bytes));
});

test('a save whose record the browser deleted does not hold up the others', async () => {
  room = 1 << 30;
  const bytes = career(), sent = cloudOf(), { FS, sync, lines } = visit({ 'Career.sav': bytes, 'Gone.sav': fakeSaveBytes(51) });
  const look = FS.lookupPath;
  FS.lookupPath = (path) => (path === '/user/Gone.sav' ? { node: { vault: 'out' } } : look(path));       // its contents are in the storage only
  useVault({ active: false, blob: async () => { throw new Error('the browser\'s storage no longer has Gone.sav'); } });
  try {
    const jobs = await sync.run({ replace: false });
    assert.ok(jobs, `the sync ended there: ${lines.at(-1)}`);
    assert.deepEqual([...jobs.failed], ['Gone.sav']);
    assert.ok(sent.get('Career.sav')?.equals(bytes));
  } finally { useVault(null); }
});

test('the save of an error report on a full disk is packed all the same, and its share is counted from the start again', async () => {
  room = 100000;
  const bytes = career(), counted = [];
  const packed = await pack(new Blob([bytes]), (n) => counted.push(n));
  assert.ok(gunzipSync(Buffer.from(await packed.blob.arrayBuffer())).equals(bytes));
  assert.equal(counted.at(-1), bytes.length);
  assert.equal(files.size, 0, 'nothing is left on the disk');
});

test('a sync that failed as a whole says whether it had no connection', async () => {
  const { sync } = visit({ 'Career.sav': fakeSaveBytes(50) });
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  assert.equal(await sync.run({ replace: false }), null);
  assert.equal(sync.noConnection, true);
  globalThis.fetch = async () => new Response('{}', { status: 503 });
  assert.equal(await sync.run({ replace: false }), null);
  assert.equal(sync.noConnection, false, 'the server answered');
});

test('while a save is packed in memory the page can still draw and take a click', async () => {
  room = 0;
  const { sync } = visit({ 'Career.sav': fakeSaveBytes(50) });
  cloudOf();
  // The second packing, in memory, is slow: 100 pieces of 5 ms, each there at once, as a large save's are.
  let packings = 0;
  globalThis.CompressionStream = class {
    constructor(kind) {
      const real = new RealCompression(kind);
      this.writable = real.writable;
      const out = real.readable.getReader();
      let n = packings++ ? 0 : 100;
      this.readable = new ReadableStream({ async pull(c) {
        if (n++ < 100) { for (const end = performance.now() + 5; performance.now() < end;); c.enqueue(new Uint8Array(0)); return; }
        const { done, value } = await out.read();
        if (done) c.close(); else c.enqueue(value);
      } });
    }
  };
  let last = performance.now(), longest = 0;
  const tick = setInterval(() => { const now = performance.now(); longest = Math.max(longest, now - last); last = now; }, 1);
  try { assert.deepEqual([...(await sync.run({ replace: false })).failed], []); } finally { clearInterval(tick); }
  assert.ok(longest < 200, `the page stood still for ${Math.round(longest)} ms`);
});
